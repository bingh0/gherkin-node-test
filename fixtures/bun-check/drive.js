// @ts-check
'use strict';
// fixtures/bun-check/drive.js -- runs Bun projects for the tests of the Bun
// check (unit 11), in a process of its own.
//
// A full run under the check discovers its test files itself, so a project's
// test files must carry names a runtime's discovery matches (`*.test.js`).
// Such a file must never sit inside this repository, where a whole-suite run
// would take it for one of its own tests; and the Deno lane may write only
// inside the repository. So every project is made here, in the system's
// temporary folder, by this driver, which the tests start with node: the
// Deno process that starts it needs no right to write there.
//
// Input (JSON on stdin):
//   files:   { "<relative path>": "<text>" } the project; "$INDEX" in a text
//            is replaced by the absolute path of index.js, "$CHECK" by the
//            check's, "$PROJECT" by the project's folder, "$ROOT" by this
//            repository's
//   actions: a list, each run in the project folder, in order:
//     { do: 'check', args?, env?, keepVar?, watch? }  bun <the check> ...args;
//                                             with `watch`, every name created
//                                             in the project while the check
//                                             runs is returned as `created`
//     { do: 'bun', args?, env? }              bun test ...args (no check)
//     { do: 'node', args?, env? }             node ...args
//     { do: 'report', args? }                 bun test --reporter=junit (no
//                                             check); the report's text is returned
//     { do: 'check-killed', args?, env?, signal? } the check, sent `signal`
//                                             (SIGKILL when not given) once
//                                             the file "started" is in the
//                                             project; then waits for the file
//                                             "finished" (the run outlives a
//                                             killed check), up to 60 s
//     { do: 'bun run', args? }                bun run ...args (a package script)
//     { do: 'link', links }                   symbolic links: { "<relative path>": "<target>" }
//     { do: 'write', files }                  more files (same placeholders)
//     { do: 'remove', paths }                 remove files of the project
//   read:    [relative paths] read after every action (null when absent)
// Output (JSON on stdout): { project, results: [{ status, signal, out,
//   tree, files, tmp, report? }] }, where `tree` lists every file of the
//   project, `tmp` every entry left in the private temporary folder the
//   check was given (TMPDIR), and `files` the texts of `read`.
// The whole base folder (project and temporary folder) is removed at the end,
// whatever happened. Its name carries this process's id: the suite runs twice
// at once.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const INDEX = path.join(ROOT, 'index.js');
const CHECK = path.join(ROOT, 'bun-check.js');

/** @param {string} dir @returns {string[]} */
function tree(dir) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {string} */ d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p); else out.push(path.relative(dir, p).split(path.sep).join('/'));
    }
  };
  walk(dir);
  return out.sort();
}

/** Every folder under `dir`, relative to it. @param {string} dir @returns {string[]} */
function folders(dir) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {string} */ d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (!e.isDirectory()) continue;
      const p = path.join(d, e.name);
      out.push(path.relative(dir, p).split(path.sep).join('/'));
      walk(p);
    }
  };
  walk(dir);
  return out.sort();
}

/** @param {number} ms */
const sleep = (ms) => new Promise((r) => { setTimeout(r, ms); });

/**
 * Start the check and send it a signal once the run has started (the file
 * "started" is in the project). After SIGKILL, wait for the run, which
 * outlives the check, to write the file "finished"; after another signal,
 * wait for the check to end.
 * @param {string} project @param {any} a @param {NodeJS.ProcessEnv} env
 */
async function killed(project, a, env) {
  const { spawn } = require('node:child_process');
  const log = path.join(project, '..', 'check.out');
  const out = fs.openSync(log, 'w');
  const child = spawn('bun', [CHECK, ...(a.args ?? [])], { cwd: project, env, stdio: ['ignore', out, out] });
  /** @type {Promise<number | null>} */
  const ended = new Promise((r) => { child.on('exit', (code) => r(code)); });
  const until = async (/** @type {() => boolean} */ ok) => {
    for (let t = 0; t < 600 && !ok(); t += 1) await sleep(100);
    return ok();
  };
  const started = await until(() => fs.existsSync(path.join(project, 'started')));
  const signal = a.signal ?? 'SIGKILL';
  child.kill(signal);
  let status = null;
  if (signal === 'SIGKILL') {
    await until(() => fs.existsSync(path.join(project, 'finished')));
    await sleep(300); // the run's last writes after the file "finished"
  } else status = await ended;
  fs.closeSync(out);
  return { status, signal: null, stdout: `started: ${started}\n`, stderr: fs.readFileSync(log, 'utf8') };
}

/**
 * Run the check while watching the project folder: every name created in it
 * (or in a folder under it) while the check runs is recorded, so that a file
 * Bun writes into the project and something removes before the check ends is
 * still seen (the first review's F5).
 * @param {string} project @param {string[]} args @param {NodeJS.ProcessEnv} env
 */
async function watched(project, args, env) {
  const { spawn } = require('node:child_process');
  /** @type {Set<string>} */
  const created = new Set();
  const watcher = fs.watch(project, { recursive: true }, (event, name) => {
    if (event === 'rename' && name) created.add(String(name).split(path.sep).join('/'));
  });
  // What was there before the check: its files, and its folders too. Unit 28
  // (the first CI run, macOS): the system's watcher there also names a folder
  // made just before the watch began (`features`) and the watched folder
  // itself, by its own name (`project`); neither is a name the run created.
  // Narrowest choice, marked: an event that carries the watched folder's own
  // name is dropped when the project holds no entry of that name afterwards,
  // so a file of exactly that name, made and removed again inside the
  // project during the run, would not be seen.
  const before = new Set([...tree(project), ...folders(project)]);
  const self = path.basename(project);
  const child = spawn('bun', [CHECK, ...args], { cwd: project, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (d) => { stdout += d; });
  child.stderr.on('data', (d) => { stderr += d; });
  const timer = setTimeout(() => child.kill('SIGKILL'), 90000);
  /** @type {{ status: number | null, signal: string | null }} */
  const ended = await new Promise((r) => { child.on('close', (status, signal) => r({ status, signal })); });
  clearTimeout(timer);
  await sleep(200); // the watcher's last events
  watcher.close();
  // A name that was there before and is there after was replaced, not new;
  // what is left is every name the run created, kept or removed.
  return { ...ended, stdout, stderr,
    created: [...created].filter((n) => !before.has(n) && !(n === self && !fs.existsSync(path.join(project, self)))).sort() };
}

async function main() {
  const spec = JSON.parse(fs.readFileSync(0, 'utf8'));
  const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), `gnt-bcd-${process.pid}-`)));
  const project = path.join(base, 'project');
  const tmp = path.join(base, 'tmp');
  fs.mkdirSync(project);
  fs.mkdirSync(tmp);
  /** @param {string} text */
  const fill = (text) => text.split('$INDEX').join(JSON.stringify(INDEX).slice(1, -1))
    .split('$CHECK').join(JSON.stringify(CHECK).slice(1, -1))
    .split('$PROJECT').join(JSON.stringify(project).slice(1, -1))
    .split('$ROOT').join(JSON.stringify(ROOT).slice(1, -1));
  /** @param {Record<string, string>} files */
  const write = (files) => {
    for (const [rel, text] of Object.entries(files)) {
      const p = path.join(project, rel);
      fs.mkdirSync(path.dirname(p), { recursive: true });
      fs.writeFileSync(p, fill(text));
    }
  };
  const results = [];
  try {
    write(spec.files ?? {});
    for (const a of spec.actions ?? []) {
      if (a.do === 'write') { write(a.files); continue; }
      if (a.do === 'remove') { for (const p of a.paths) fs.rmSync(path.join(project, p), { force: true }); continue; }
      if (a.do === 'link') {
        for (const [rel, target] of Object.entries(a.links)) {
          fs.mkdirSync(path.dirname(path.join(project, rel)), { recursive: true });
          fs.symlinkSync(fill(String(target)), path.join(project, rel));
        }
        continue;
      }
      const env = { ...process.env, NO_COLOR: '1', TMPDIR: tmp, TEMP: tmp, TMP: tmp, // the system's temporary folder is read from TEMP, then TMP, on Windows
       
        ...Object.fromEntries(Object.entries(a.env ?? {}).map(([k, v]) => [k, fill(String(v))])) };
      delete env.NODE_TEST_CONTEXT;
      delete env.NODE_OPTIONS;
      // The process that starts this driver may itself run under a check
      // (this repository's own suite on Bun): its announcement is not this
      // project's.
      if (!a.keepVar && !(a.env && 'GNT_BUN_RUN' in a.env)) delete env.GNT_BUN_RUN;
      const reportFile = path.join(tmp, `report-${results.length}.xml`);
      /** @type {[string, string[]]} */
      const [cmd, args] = a.do === 'check' || a.do === 'check-killed' ? ['bun', [CHECK, ...(a.args ?? [])]]
        : a.do === 'bun run' ? ['bun', ['run', ...(a.args ?? [])]]
        : a.do === 'bun' ? ['bun', ['test', ...(a.args ?? [])]]
          : a.do === 'report' ? ['bun', ['test', '--reporter=junit', `--reporter-outfile=${reportFile}`, ...(a.args ?? [])]]
            : ['node', a.args ?? []];
      const r = a.do === 'check-killed' ? await killed(project, a, env)
        : a.do === 'check' && a.watch ? await watched(project, a.args ?? [], env) : spawnSync(cmd, args, { cwd: project, encoding: 'utf8', env, timeout: 90000 });
      if (r.error) throw r.error;
      /** @type {Record<string, string | null>} */
      const files = {};
      for (const rel of spec.read ?? []) {
        const p = path.join(project, rel);
        files[rel] = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
      }
      /** @type {Record<string, any>} */
      const res = { status: r.status, signal: r.signal, out: `${r.stdout}\n${r.stderr}`, tree: tree(project), files };
      if ('created' in r) res.created = r.created;
      if (a.do === 'report') {
        res.report = fs.existsSync(reportFile) ? fs.readFileSync(reportFile, 'utf8') : null;
        fs.rmSync(reportFile, { force: true });
      }
      res.tmp = fs.readdirSync(tmp).sort();
      results.push(res);
    }
  } finally {
    fs.rmSync(base, { recursive: true, force: true });
  }
  process.stdout.write(JSON.stringify({ project, results }));
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
