// @ts-check
'use strict';
// test/manifest-words.test.js -- unit 35: what the runner prints about a manifest. D193: after a step changed or
// removed the working folder, a line that names the manifest or its pending file prints the path as it was asked for,
// from the folder of the runFeatures call. D194: a manifest that cannot be written or placed prints
// `manifest-placing-failed` with the file system's reason at every door. Every row is a real run of the runtime it
// names.
const test = require('node:test');
const { assert, path, fs, url, ROOT, SKIP, SEED, RUNTIMES, project, read } = require('../fixtures/manifest-words/project');

const FEATURE = 'Feature: counter\n\n  Scenario: a step moves away\n    Given the working folder is changed\n';
const ONE = 'Feature: counter\n\n  Scenario: one passes\n    Given a step\n';
const PENDING_TEXT = 'not the runner\'s\n';

/**
 * The definer: its one step runs `then`, with `dir` the project's folder.
 * @param {string} then
 */
const moving = (then) => `reg.define(/^the working folder is changed$/, () => { ${then} });`;
const CHANGE = "process.chdir('elsewhere');";
// The folder the process stands in is removed under it.
const REMOVE = "fs.mkdirSync('gone-here'); process.chdir('gone-here'); fs.rmdirSync(process.cwd());";

/**
 * One run whose step does `then` and then makes the line under test.
 * @param {any} rt @param {string} steps @param {(dir: string) => void} [stage]
 */
function moved(rt, steps, stage) {
  const p = project(rt, [{ name: 'counter', feature: FEATURE, steps }], { manifest: 'out/m.ndjson' });
  fs.mkdirSync(path.join(p.dir, 'elsewhere'));
  fs.mkdirSync(path.join(p.dir, 'out'));
  fs.writeFileSync(path.join(p.dir, 'out', 'm.ndjson'), SEED);
  stage?.(p.dir);
  try {
    const r = p.run();
    assert.notStrictEqual(r.status, 0, r.out);
    // The runner's printed lines, and the lines of an error it threw (no prefix there).
    const lines = r.out.split('\n').filter((l) => l.includes('m.ndjson'))
      .map((l) => (l.includes('gherkin-node-test: ') ? l.slice(l.indexOf('gherkin-node-test: ')) : l));
    return { ...r, lines };
  } finally { p.rm(); }
}

/** A folder stands at the manifest's place: the manifest cannot be moved in. @param {string} dir */
const folderThere = (dir) => { fs.rmSync(path.join(dir, 'out', 'm.ndjson')); fs.mkdirSync(path.join(dir, 'out', 'm.ndjson')); };

/** Is this line's manifest named as asked, and by no other path? @param {string} out @param {string[]} lines @param {RegExp} said */
function asAsked(out, lines, said) {
  assert.ok(lines.some((l) => said.test(l)), `${said}\n${out}`);
  for (const l of lines) assert.doesNotMatch(l, /\.\.\/out|elsewhere\/|gone-here/, out);
}

for (const rt of RUNTIMES) {
  test(`D193 on ${rt}: after a step changed the working folder, a placing that fails names the manifest as asked`, { skip: SKIP, timeout: 120000 }, () => {
    const r = moved(rt, moving(CHANGE), folderThere);
    asAsked(r.out, r.lines, /(^gherkin-node-test: |Error: )out\/m\.ndjson: error\[manifest-placing-failed\]/);
  });

  test(`D193 on ${rt}: a step that changes the working folder and leaves a foreign file under the pending name is told of the file as asked`, { skip: SKIP, timeout: 120000 }, () => {
    const foreign = `${CHANGE} fs.writeFileSync('../out/m.ndjson.pending', ${JSON.stringify(PENDING_TEXT)});`;
    const r = moved(rt, moving(foreign));
    asAsked(r.out, r.lines, /out\/m\.ndjson\.pending: error\[foreign-pending-file\]/);
  });

  test(`D193 on ${rt}: a definer that changes the working folder at load is told of a foreign pending file as asked`, { skip: SKIP, timeout: 120000 }, () => {
    const r = moved(rt, `${CHANGE} reg.define(/^the working folder is changed$/, () => {});`,
      (dir) => fs.writeFileSync(path.join(dir, 'out', 'm.ndjson.pending'), PENDING_TEXT));
    asAsked(r.out, r.lines, /out\/m\.ndjson\.pending: error\[foreign-pending-file\]/);
  });
}

// A failure outside a step: the runner's own line on Node, Deno and vitest with the reporter. (Bun cannot report one
// through a listener, and vitest without the reporter shows its own report only.)
for (const rt of /** @type {const} */ (['Node', 'Deno', 'reporter'])) {
  test(`D193 on ${rt}: after a step changed the working folder, a failure outside a step names the withheld manifest as asked`, { skip: SKIP, timeout: 120000 }, () => {
    const r = moved(rt, moving(`${CHANGE} setImmediate(() => { throw new Error('later'); });`));
    asAsked(r.out, r.lines, /the manifest out\/m\.ndjson was withheld: no row is guessed/);
  });
}

// A working folder that is gone: the two runtimes on which asking for it then fails.
for (const rt of /** @type {const} */ (['Node', 'Deno'])) {
  test(`D193 on ${rt}: after a step removed its own working folder, a placing that fails still names the manifest`, { skip: SKIP || (process.platform === 'win32' && 'Windows does not remove the folder a process stands in'), timeout: 120000 }, () => {
    const r = moved(rt, moving(REMOVE), folderThere);
    asAsked(r.out, r.lines, /^gherkin-node-test: out\/m\.ndjson: error\[manifest-placing-failed\]/);
  });

  test(`D193 on ${rt}: after a step removed its own working folder, a failure outside a step still has the runner's line`, { skip: SKIP || (process.platform === 'win32' && 'Windows does not remove the folder a process stands in'), timeout: 120000 }, () => {
    const r = moved(rt, moving(`${REMOVE} setImmediate(() => { throw new Error('later'); });`));
    asAsked(r.out, r.lines, /the manifest out\/m\.ndjson was withheld: no row is guessed/);
  });
}

// The notice of D185 names the manifest the same way.
for (const rt of RUNTIMES) {
  test(`D193 on ${rt}: after a step changed the working folder, the notice of a red run names the manifest as asked`, { skip: SKIP, timeout: 120000 }, () => {
    const r = moved(rt, `${moving(CHANGE)} reg.define(/^nothing says this$/, () => {});`);
    asAsked(r.out, r.lines, /the manifest out\/m\.ndjson was withheld: the run is red/);
  });
}

// The folder of the call, not the folder the run was started in: the reporter and Bun's check print in a process of
// their own. The test file moves to `sub` before it makes its call.
const MOVE_FIRST = "fs.mkdirSync('sub/features-counter', { recursive: true }); fs.copyFileSync('features-counter/counter.feature', 'sub/features-counter/counter.feature'); process.chdir('sub');";
for (const rt of RUNTIMES) {
  test(`D193 on ${rt}: a call made from another folder than the run's names its manifest from the folder of the call`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: FEATURE, steps: moving(''), before: MOVE_FIRST }], { manifest: 'out/m.ndjson' });
    try {
      fs.mkdirSync(path.join(p.dir, 'sub', 'out', 'm.ndjson'), { recursive: true });
      const r = p.run();
      assert.notStrictEqual(r.status, 0, r.out);
      assert.match(r.out, /(^|gherkin-node-test: |[Ee]rror: )out\/m\.ndjson: error\[manifest-placing-failed\]/m, r.out);
      assert.doesNotMatch(r.out, /sub\/out\/m\.ndjson: error/, r.out);
    } finally { p.rm(); }
  });
}

// The reporter's lines made while it judges, from its own process.
for (const rt of /** @type {const} */ (['reporter', 'shard'])) {
  test(`D193 on ${rt}: a manifest the reporter cannot write is named from the folder of the call that asked for it`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: FEATURE, steps: moving(''), before: MOVE_FIRST }], { manifest: 'gone/m.ndjson' });
    try {
      const r = p.run();
      assert.notStrictEqual(r.status, 0, r.out);
      assert.match(r.out, /^gherkin-node-test: gone\/m\.ndjson: error\[manifest-placing-failed\]/m, r.out);
    } finally { p.rm(); }
  });
}

// Every other line a process of its own prints (the check, the reporter) or the end of the process prints, for a call
// made from `sub`: each names the manifest from there.
const NO_LINK = process.platform === 'win32' && 'a symbolic link needs a right Windows does not give by default';

/**
 * A run of a call made from `sub`. @param {any} rt @param {{ steps?: string, before?: string, manifest?: string,
 *   stage?: (dir: string) => void }} [o]
 */
function fromSub(rt, o = {}) {
  const p = project(rt, [{ name: 'counter', feature: FEATURE, steps: o.steps ?? moving(''), before: `${MOVE_FIRST} ${o.before ?? ''}` }],
    { manifest: o.manifest ?? 'out/m.ndjson' });
  fs.mkdirSync(path.join(p.dir, 'sub', 'out'), { recursive: true });
  o.stage?.(p.dir);
  try {
    const r = p.run();
    assert.notStrictEqual(r.status, 0, r.out);
    return r;
  } finally { p.rm(); }
}

/** Put a reporter of the test's own before or after the runner's. @param {string} dir @param {string} body @param {boolean} first */
function reporterBeside(dir, body, first) {
  fs.writeFileSync(path.join(dir, 'late.mjs'), `import fs from 'node:fs';\nexport default class { ${body} }\n`);
  const config = path.join(dir, 'vitest.config.mjs');
  const text = fs.readFileSync(config, 'utf8');
  const changed = first ? text.replace("'default', ", "'default', './late.mjs', ") : text.replace(/\] \} \};\n$/, ", './late.mjs'] } };\n");
  assert.notStrictEqual(changed, text);
  fs.writeFileSync(config, changed);
}

for (const rt of /** @type {const} */ (['Node', 'Deno', 'Bun'])) {
  test(`D193 on ${rt}: a foreign file that takes the pending name after the last outcome is named from the folder of the call`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: FEATURE, steps: moving(''), before: MOVE_FIRST }], { manifest: 'out/m.ndjson' });
    try {
      fs.mkdirSync(path.join(p.dir, 'sub', 'out'), { recursive: true });
      // Node and Deno: a hook after the call, so that it runs after the pending file is written. Bun's check is
      // another process, so an end hook of the test file is late enough (an exit listener no longer runs under
      // `bun test` in a file that makes no call of `node:test`: unit 39).
      const entry = path.join(p.dir, /** @type {string} */ (fs.readdirSync(p.dir).find((f) => /^counter\./.test(f))));
      // The process goes back to the run's folder after the call: the folder of the moment is not the call's.
      const write = `fs.writeFileSync(${JSON.stringify(path.join(p.dir, 'sub', 'out', 'm.ndjson.pending'))}, 'not the runner\\'s')`;
      fs.appendFileSync(entry, `process.chdir(__dirname);\n${rt === 'Bun' ? `require('bun:test').afterAll(() => ${write});` : `require('node:test').after(() => ${write});`}\n`);
      const r = p.run();
      assert.notStrictEqual(r.status, 0, r.out);
      assert.match(r.out, /^gherkin-node-test: out\/m\.ndjson\.pending: error\[foreign-pending-file\]/m, r.out);
    } finally { p.rm(); }
  });
}

test('D193 on Bun: a pending file removed before the check looks is told of from the folder of the call', { skip: SKIP, timeout: 120000 }, () => {
  const r = fromSub('Bun', { before: "require('bun:test').afterAll(() => fs.rmSync('out/m.ndjson.pending'));" });
  assert.match(r.out, /error\[unplaced-manifest\]: /, r.out);
  assert.match(r.out, /[^/]out\/m\.ndjson[^.]/, r.out);
  assert.doesNotMatch(r.out, /sub\/out\/m\.ndjson/, r.out);
});

test('D193 on Bun: two test files that share a manifest are told of it from the folder of the call', { skip: SKIP, timeout: 120000 }, () => {
  const p = project('Bun', ['a', 'b'].map((name) => ({ name, feature: `Feature: ${name}\n\n  Scenario: ${name}\n    Given a step\n`,
    before: `fs.mkdirSync('sub/features-${name}', { recursive: true }); fs.copyFileSync('features-${name}/${name}.feature', 'sub/features-${name}/${name}.feature'); process.chdir('sub');` })),
  { manifest: 'out/m.ndjson' });
  try {
    fs.mkdirSync(path.join(p.dir, 'sub', 'out'), { recursive: true });
    // One process runs both files: the second starts where the first left the working folder.
    const second = path.join(p.dir, 'b.test.js');
    fs.writeFileSync(second, fs.readFileSync(second, 'utf8').replace("fs.mkdirSync('sub/", "process.chdir(__dirname); fs.mkdirSync('sub/")
      // Spelled another way: by one spelling the runner itself refuses the second call of a process.
      .replace('manifest: "out/', 'manifest: "./out/'));
    const r = p.run();
    assert.notStrictEqual(r.status, 0, r.out);
    const line = r.out.split('\n').find((l) => l.includes('error[bun-shared-manifest]'));
    assert.match(String(line), /out\/m\.ndjson/, r.out);
    assert.doesNotMatch(String(line), /sub\/out\/m\.ndjson/, r.out);
  } finally { p.rm(); }
});

test('D193 on Bun: plain `bun test`, which has no check, names the manifest from the folder of the call', { skip: SKIP, timeout: 120000 }, () => {
  const p = project('Bun', [{ name: 'counter', feature: ONE, before: MOVE_FIRST }], { manifest: 'out/m.ndjson' });
  try {
    // The folder of the moment is not the folder of the call when the line is made.
    fs.appendFileSync(path.join(p.dir, 'counter.test.js'), 'process.chdir(__dirname);\n');
    const r = require('node:child_process').spawnSync('bun', ['test', './counter.test.js'], { cwd: p.dir, encoding: 'utf8', timeout: 100000 });
    const out = `${r.stdout}\n${r.stderr}`;
    assert.notStrictEqual(r.status, 0, out);
    assert.match(out, /error\[no-bun-check\]: /, out);
    assert.doesNotMatch(out, /sub\/out\/m\.ndjson/, out);
  } finally { p.rm(); }
});

for (const rt of /** @type {const} */ (['reporter', 'shard'])) {
  test(`D193 on ${rt}: a failure outside a step, seen by a reporter whose folder is another, names the manifest from the folder of the call`, { skip: SKIP, timeout: 120000 }, () => {
    const r = fromSub(rt, { steps: moving("setImmediate(() => { throw new Error('later'); });") });
    assert.match(r.out, /the manifest out\/m\.ndjson was withheld: no row is guessed/, r.out);
  });

  test(`D193 on ${rt}: a foreign file that takes the pending name after the judgement is named from the folder of the call`, { skip: SKIP, timeout: 120000 }, () => {
    const r = fromSub(rt, { stage: (dir) => reporterBeside(dir,
      "onInit() { process.once('exit', () => fs.writeFileSync('sub/out/m.ndjson.pending', 'x')); }", true) });
    assert.match(r.out, /^gherkin-node-test: out\/m\.ndjson\.pending: error\[foreign-pending-file\]/m, r.out);
  });

  test(`D193 on ${rt}: a manifest whose run never reaches its judgement is named from the folder of the call`, { skip: SKIP, timeout: 120000 }, () => {
    const r = fromSub(rt, { stage: (dir) => reporterBeside(dir, 'onTestRunEnd() { process.exit(0); }', true) });
    assert.match(r.out, /error\[unplaced-manifest\]: /, r.out);
    assert.doesNotMatch(r.out, /sub\/out\/m\.ndjson/, r.out);
  });

  // D193 and D194 (first review, F3): the line for a failure learned after the judgement.
  test(`D194 on ${rt}: a failure learned at the end of the run names a linked manifest as it was asked for`, { skip: SKIP || NO_LINK, timeout: 120000 }, () => {
    const r = fromSub(rt, { manifest: 'link.ndjson', stage: (dir) => {
      fs.mkdirSync(path.join(dir, 'real'));
      fs.symlinkSync(path.join('..', 'real', 'm.ndjson'), path.join(dir, 'sub', 'link.ndjson'));
      reporterBeside(dir, 'onTestRunEnd() { setTimeout(() => { process.exitCode = 3; }, 300); }', false);
    } });
    assert.match(r.out, /the exit code became 3 after the run's last test file ended\. The run is red, and the manifest link\.ndjson was withheld/, r.out);
  });
}

// D193 (first review, F5): two shards whose calls were made from two folders ask for two files by one text.
test('D193 on two shards: a disagreement about the manifest never prints two equal paths', { skip: SKIP, timeout: 120000 }, () => {
  const p = project('shard', [
    { name: 'a', feature: 'Feature: a\n\n  Scenario: a\n    Given a step\n' },
    { name: 'b', feature: 'Feature: b\n\n  Scenario: b\n    Given a step\n', before: "process.chdir('sub');" },
  ], { folder: () => 'fx' });
  try {
    fs.mkdirSync(path.join(p.dir, 'sub'));
    const second = path.join(p.dir, 'b.vitest-spec.mjs');
    fs.writeFileSync(second, fs.readFileSync(second, 'utf8').replace('runFeatures("fx"', 'runFeatures("../fx"'));
    const r = p.run();
    assert.notStrictEqual(r.status, 0, r.out);
    // Either separator: this line prints with the system's own, and no ruling gives a path in a message a form.
    assert.match(r.out, /disagree about the manifest: m\.ndjson \(a\.vitest-spec\.mjs\) vs sub[/\\]m\.ndjson \(b\.vitest-spec\.mjs\)/, r.out);
  } finally { p.rm(); }
});

// Which claim names a shared manifest does not depend on the names of the reporter's records. A stand-in: two records
// whose names sort against their test files.
// Not on Deno: the reporter runs in vitest's Node process, and this stand-in writes in the system's temporary folder,
// which the repository's Deno lane may not write.
test('D193 (a stand-in): the reporter reads claims in the order of their test files', { skip: (/** @type {any} */ (globalThis)).Deno?.version?.deno ? 'the reporter runs in vitest\'s Node process' : false }, async () => {
  const { default: Reporter } = await import(url.pathToFileURL(path.join(ROOT, 'vitest-reporter.mjs')).href);
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'gnt-u35-order-'));
  try {
    const reporter = new Reporter();
    reporter.runDir = dir;
    for (const kind of ['claims', 'parts', 'poison', 'calls', 'invoked', 'recorded']) fs.mkdirSync(path.join(dir, kind));
    const claim = (/** @type {string} */ testFile) => ({ dir, spelled: dir, feature: testFile, testFile, project: '', manifest: path.join(dir, 'm.ndjson'),
      from: path.join(dir, testFile), wip: [], ownSkips: [], needs: null, scenarios: [], checks: [] });
    fs.writeFileSync(path.join(dir, 'claims', '0.json'), JSON.stringify(claim('b')));
    fs.writeFileSync(path.join(dir, 'claims', '1.json'), JSON.stringify(claim('a')));
    let seen = [];
    reporter.groupByDirectory = (/** @type {any[]} */ claims) => { seen = claims.map((c) => c.testFile); throw new Error('far enough'); };
    await assert.rejects(reporter.onTestRunEnd([], [], 'passed'), /far enough/);
    assert.deepStrictEqual(seen, ['a', 'b']);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// A working folder that is gone before the call: both paths are absolute, and the call goes through.
for (const rt of /** @type {const} */ (['Deno', 'reporter'])) {
  test(`D193 on ${rt}: a call made from a folder that is gone runs, and places its manifest`, { skip: SKIP || (process.platform === 'win32' && 'Windows does not remove the folder a process stands in'), timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: ONE, before: "fs.mkdirSync('gone-here'); process.chdir('gone-here'); fs.rmdirSync(process.cwd());" }]);
    try {
      const entry = path.join(p.dir, /** @type {string} */ (fs.readdirSync(p.dir).find((f) => /^counter\./.test(f))));
      fs.writeFileSync(entry, fs.readFileSync(entry, 'utf8').replace('runFeatures("features-counter"', `runFeatures(${JSON.stringify(path.join(p.dir, 'features-counter'))}`)
        .replace('manifest: "m.ndjson"', `manifest: ${JSON.stringify(path.join(p.dir, 'm.ndjson'))}`));
      const r = p.run();
      assert.strictEqual(r.status, 0, r.out);
      assert.match(read(path.join(p.dir, 'm.ndjson')), /"status":"passed"/, r.out);
    } finally { p.rm(); }
  });
}

// --- D194: every door -------------------------------------------------------------------------------------------

const NO_RIGHTS = (process.platform === 'win32' || process.getuid?.() === 0) && 'needs a file system that refuses its user';

/**
 * The doors of the trial paper: what stands in the way, the manifest asked for, and the file system's code.
 * @type {[string, string, string, (dir: string) => (void | (() => void)), string | false][]}
 */
const DOORS = [
  ['a folder that does not exist', 'gone/m.ndjson', 'ENOENT', () => {}, false],
  ['a read-only folder', 'out/m.ndjson', 'EACCES', (dir) => locked(dir, 'out', 0o555), NO_RIGHTS],
  // Windows refuses the rename onto a folder with EPERM, a code the runner waits on there for about 2 seconds.
  ['a folder at the path itself', 'out/m.ndjson', process.platform === 'win32' ? 'EPERM' : 'EISDIR', (dir) => fs.mkdirSync(path.join(dir, 'out', 'm.ndjson'), { recursive: true }), false],
  ['a file where the folder should be', 'out/m.ndjson', 'ENOTDIR', (dir) => fs.writeFileSync(path.join(dir, 'out'), ''), false],
  ['a folder that may not be entered', 'out/m.ndjson', 'EACCES', (dir) => locked(dir, 'out', 0o000), NO_RIGHTS],
  ['a pending file that cannot be read', 'out/m.ndjson', 'EACCES', (dir) => {
    fs.mkdirSync(path.join(dir, 'out'));
    fs.writeFileSync(path.join(dir, 'out', 'm.ndjson.pending'), 'x', { mode: 0o000 });
  }, NO_RIGHTS],
  ['a link to itself', 'out/m.ndjson', 'ELOOP', (dir) => {
    fs.mkdirSync(path.join(dir, 'out'));
    fs.symlinkSync('m.ndjson', path.join(dir, 'out', 'm.ndjson'));
  }, process.platform === 'win32' && 'a symbolic link needs a right Windows does not give by default'],
];

/** @param {string} dir @param {string} name @param {number} mode */
function locked(dir, name, mode) {
  const folder = path.join(dir, name);
  fs.mkdirSync(folder);
  fs.chmodSync(folder, mode);
  return () => fs.chmodSync(folder, 0o755);
}

/** @param {string} shown @param {string} code */
const named = (shown, code) => new RegExp(`(^|gherkin-node-test: |[Ee]rror: )${shown.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}: error\\[manifest-placing-failed\\]: `
  + `the manifest could not be placed when the process ended: [^\\n]*${code}[^\\n]*\\. The run is red\\. Make the manifest's path one `, 'm');

for (const [what, manifest, code, stage, skip] of DOORS) {
  for (const rt of RUNTIMES) {
    test(`D194 on ${rt}: ${what} is told as manifest-placing-failed`, { skip: SKIP || skip, timeout: 120000 }, () => {
      const p = project(rt, [{ name: 'counter', feature: ONE }], { manifest });
      const undo = stage(p.dir);
      try {
        const r = p.run();
        assert.notStrictEqual(r.status, 0, r.out);
        assert.match(r.out.replace(/^ +/gm, '').replace(/^# /gm, ''), named(manifest, code), r.out);
      } finally { if (typeof undo === 'function') undo(); p.rm(); }
    });
  }
}

// A door that fails while the test file loads is raised through the frame: a `try` around the call does not end green.
for (const rt of RUNTIMES) {
  test(`D194 on ${rt}: a try around the call does not end a run green whose manifest path cannot be looked at`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: ONE, before: 'try {' }], { manifest: 'out/m.ndjson' });
    try {
      const entry = fs.readdirSync(p.dir).find((f) => /counter\./.test(f));
      fs.appendFileSync(path.join(p.dir, /** @type {string} */ (entry)), '} catch {}\n');
      fs.writeFileSync(path.join(p.dir, 'out'), '');
      const r = p.run();
      assert.notStrictEqual(r.status, 0, r.out);
      assert.match(r.out, /out\/m\.ndjson: error\[manifest-placing-failed\]/, r.out);
    } finally { p.rm(); }
  });
}

// D194, the closing round: where the last test of a call fails by itself, its failure keeps its report and the line of
// the manifest is printed beside it, not thrown.

/** Node, Deno and Bun through the check print the line themselves, once for one manifest. */
const PRINTS = /** @type {string[]} */ (['Node', 'Deno', 'Bun']);
const FAILS = "reg.define(/^a step$/, () => { throw new Error('the step fails'); });";
const UNUSED = 'reg.define(/^nothing says this$/, () => {});';
const SKIPPED = ONE.replace('  Scenario:', '  @skip\n  Scenario:');

/**
 * The calls whose last test fails: the feature `counter`, its definer, a second feature of the same call (its name
 * sorts after `counter`, so its check runs after the scenario), and what the run shows of its failures.
 * @type {[string, string, string, boolean, RegExp[]][]}
 */
const RED_LAST = [
  ['a red check that runs last', SKIPPED, `reg.define(/^a step$/, () => {}); ${UNUSED}`, false, [/unused step definition\(s\)/]],
  ['a last scenario that fails by itself', ONE, FAILS, false, [/the step fails/]],
  ['a failed scenario and then a failed check', ONE, FAILS, true, [/the step fails/, /unused step definition\(s\)/]],
];

/** Give a generated call a second feature, whose one scenario is skipped and whose definer has no consumer. @param {string} dir */
function addLater(dir) {
  fs.writeFileSync(path.join(dir, 'features-counter', 'later.feature'), SKIPPED.replace('counter', 'later'));
  const entry = path.join(dir, /** @type {string} */ (fs.readdirSync(dir).find((f) => /^counter\./.test(f))));
  const text = fs.readFileSync(entry, 'utf8');
  const changed = text.replace('{ "counter": (reg) => {', () => `{ "later": (reg) => { reg.define(/^a step$/, () => {}); ${UNUSED} }, "counter": (reg) => {`)
    .replace('only: ["counter"]', 'only: ["counter", "later"]');
  assert.notStrictEqual(changed, text);
  fs.writeFileSync(entry, changed);
}

/** The output's lines that carry the name. @param {string} out */
const namedLines = (out) => out.split('\n').filter((l) => l.includes('error[manifest-placing-failed]'));

/** @param {string} rt @param {{ status: number | null, out: string }} r @param {string} shown @param {string} code @param {RegExp[]} own */
function namedBeside(rt, r, shown, code, own) {
  assert.notStrictEqual(r.status, 0, r.out);
  for (const failure of own) assert.match(r.out, failure);
  assert.doesNotMatch(r.out, /was withheld: the run is red/, r.out);
  // vitest places from a hook or from its reporter, and names the manifest in its own report or line.
  if (!PRINTS.includes(rt)) return assert.match(r.out, /gone\/m\.ndjson: error\[manifest-placing-failed\]/, r.out);
  assert.strictEqual(r.status, 1, r.out);
  assert.match(r.out.replace(/^ +/gm, '').replace(/^# /gm, ''), named(shown, code), r.out);
  const lines = namedLines(r.out);
  assert.strictEqual(lines.length, 1, r.out);
  assert.match(lines[0], /^(# )?gherkin-node-test: /, r.out);
}

for (const [what, feature, steps, later, own] of RED_LAST) {
  for (const rt of RUNTIMES) {
    const says = PRINTS.includes(rt) ? 'names it beside the failure' : own.length === 1 && feature === SKIPPED ? 'names it' : 'names both';
    test(`D194 on ${rt}: ${what}, with a manifest that cannot be written, ${says}`, { skip: SKIP, timeout: 120000 }, () => {
      const p = project(rt, [{ name: 'counter', feature, steps }], { manifest: 'gone/m.ndjson' });
      try {
        if (later) addLater(p.dir);
        namedBeside(rt, p.run(), 'gone/m.ndjson', 'ENOENT', own);
      } finally { p.rm(); }
    });
  }

  for (const rt of /** @type {const} */ (['Node', 'Deno', 'Bun'])) {
    test(`D194 on ${rt}: ${what}, with a read-only folder, names the manifest and leaves the older one`, { skip: SKIP || NO_RIGHTS, timeout: 120000 }, () => {
      const p = project(rt, [{ name: 'counter', feature, steps }], { manifest: 'out/m.ndjson' });
      const file = path.join(p.dir, 'out', 'm.ndjson');
      fs.mkdirSync(path.dirname(file));
      fs.writeFileSync(file, SEED);
      try {
        if (later) addLater(p.dir);
        fs.chmodSync(path.dirname(file), 0o555);
        namedBeside(rt, p.run(), 'out/m.ndjson', 'EACCES', own);
        assert.strictEqual(read(file), SEED);
      } finally { fs.chmodSync(path.dirname(file), 0o755); p.rm(); }
    });
  }
}

// The row of a @todo scenario that fails as declared is no failure of its test: the error of the placing is thrown.
for (const rt of RUNTIMES) {
  test(`D194 on ${rt}: a last @todo scenario that fails as declared, with a manifest that cannot be written, is red and names it`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: ONE.replace('  Scenario:', '  @todo\n  Scenario:'), steps: FAILS }], { manifest: 'gone/m.ndjson' });
    try {
      const r = p.run();
      assert.strictEqual(r.status, 1, r.out);
      assert.match(r.out.replace(/^ +/gm, '').replace(/^# /gm, ''), named('gone/m.ndjson', 'ENOENT'), r.out);
    } finally { p.rm(); }
  });
}

// --- D194: a linked manifest -----------------------------------------------------------------------------------

// The placing moves the manifest in and then cannot remove its pending file: the test file itself refuses the unlink.
// These are the ways that place in the process of the test file; Bun's check and the reporter are in rename-retry.
const UNLINK_REFUSED = "const unlink = fs.unlinkSync; fs.unlinkSync = (f) => { if (String(f).endsWith('.pending')) "
  + "throw Object.assign(new Error('EACCES: stand-in'), { code: 'EACCES' }); return unlink(f); };";

for (const rt of /** @type {const} */ (['Node', 'Deno', 'vitest'])) {
  test(`D194 on ${rt}: a linked manifest whose pending file cannot be removed is named as it was asked for, and the pending file where it stands`, { skip: SKIP || (process.platform === 'win32' && 'a symbolic link needs a right Windows does not give by default'), timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: ONE, before: `${MOVE_FIRST} ${UNLINK_REFUSED}` }], { manifest: 'out/m.ndjson' });
    try {
      const out = path.join(p.dir, 'sub', 'out');
      const real = path.join(p.dir, 'sub', 'real', 'm.ndjson');
      fs.mkdirSync(out, { recursive: true });
      fs.mkdirSync(path.dirname(real));
      fs.writeFileSync(real, SEED);
      fs.symlinkSync(path.join('..', 'real', 'm.ndjson'), path.join(out, 'm.ndjson'));
      const r = p.run();
      assert.notStrictEqual(r.status, 0, r.out);
      assert.match(r.out, /(^|gherkin-node-test: |[Ee]rror: )out\/m\.ndjson: error\[manifest-placing-failed\]: the manifest was placed, [^\n]*: cannot remove real\/m\.ndjson\.pending: Error: EACCES: stand-in/m, r.out);
      assert.ok(fs.existsSync(`${real}.pending`), r.out);
    } finally { p.rm(); }
  });
}

// The link is out/m.ndjson and leads to real/m.ndjson, at whose place a folder stands.
for (const rt of RUNTIMES) {
  test(`D194 on ${rt}: a linked manifest that cannot be placed is named as it was asked for, and the reason carries the real path`, { skip: SKIP || (process.platform === 'win32' && 'a symbolic link needs a right Windows does not give by default'), timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: ONE }], { manifest: 'out/m.ndjson' });
    try {
      fs.mkdirSync(path.join(p.dir, 'out'));
      fs.mkdirSync(path.join(p.dir, 'real', 'm.ndjson'), { recursive: true });
      fs.symlinkSync(path.join('..', 'real', 'm.ndjson'), path.join(p.dir, 'out', 'm.ndjson'));
      const r = p.run();
      assert.notStrictEqual(r.status, 0, r.out);
      const lines = r.out.split('\n').filter((l) => l.includes('error[manifest-placing-failed]: '));
      assert.ok(lines.length > 0, r.out);
      for (const l of lines.filter((x) => x.includes('.ndjson: error'))) {
        assert.match(l, /(^\s*(# )?|gherkin-node-test: |[Ee]rror: )out\/m\.ndjson: error/, r.out);
        assert.match(l, /EISDIR[^\n]*real[\\/]m\.ndjson/, r.out);
      }
    } finally { p.rm(); }
  });
}
