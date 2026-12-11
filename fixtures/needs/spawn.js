// @ts-check
'use strict';
// Builds a small suite in a folder of its own, from code, and runs it on a
// runtime (host needs, unit 12). Nothing here is committed as a feature file:
// a fixture that holds a refused tag would break the repository-wide checks
// that read every feature file. The folder's name carries the process id (the
// suite runs twice at once), and its files are never named like a test file
// (`run.entry.js`, `run.entry.mjs`).
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { NODE_TEST } = require('../child-env');

const ROOT = path.join(__dirname, '..', '..');
const OUT = path.join(ROOT, 'fixtures', '.manifest-out');
const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
const INDEX = path.join(ROOT, 'index.js');
const VITEST_ENTRY = path.join(ROOT, 'vitest.mjs');
const VITEST_REPORTER = path.join(ROOT, 'vitest-reporter.mjs');

/** @typedef {'Node' | 'Bun' | 'Deno' | 'vitest'} Runtime */
const RUNTIMES = /** @type {Runtime[]} */ (['Node', 'Bun', 'Deno', 'vitest']);

let counter = 0;

/**
 * THE ONE PLACE a Bun process of these tests starts (unit 12, switched at the
 * merge with unit 11). Since unit 11 a full Bun run that asked for a manifest
 * places it only through the check (gnt-bun-test, `bun-check.js`), and is red
 * with `no-bun-check` without it (D82, D130). So, as any Bun project runs
 * (D109):
 * - route 'check': a FULL run with a manifest. The project is made by the
 *   driver of unit 11 (fixtures/bun-check/drive.js) in the system's temporary
 *   folder, under a name carrying the process id, with its test files named
 *   `*.test.js` so that Bun discovers them, and the check is run with no path
 *   argument and no name filter (under the check either makes a run partial,
 *   which places nothing). The driver removes the project afterwards.
 * - route 'plain': everything else (a name filter, a run of some test files,
 *   a call with no manifest), and a row whose subject is a Bun run WITHOUT the
 *   check (`bun: 'plain'` in its case): `bun test <paths>` in the case's folder.
 * The route of each row is listed in scope/0.13/handover/unit-12.md, "The merge
 * with unit 11".
 * @param {Case} c
 * @returns {'check' | 'plain'}
 */
function bunRoute(c) {
  if (c.bun) return c.bun;
  const texts = [c.body, ...Object.values(c.entries ?? {})];
  // A call with a manifest: the option written in the call's text. NARROWEST (for review): read from the
  // case's own text, which every row of unit 12 writes as `manifest: <path>` in its runFeatures call.
  const manifest = texts.some((t) => /\bmanifest:/.test(t));
  const filtered = (c.args ?? []).some((a) => a === '-t' || a.startsWith('--test-name-pattern'));
  return manifest && !c.only && !filtered ? 'check' : 'plain';
}

/**
 * A plain `bun test` (no check). @param {string[]} args the arguments of `bun test`
 * @param {{ cwd: string, env: Record<string, string | undefined>, timeout?: number }} how
 */
function bunTest(args, how) {
  return spawnSync('bun', ['test', ...args], { cwd: how.cwd, encoding: 'utf8', env: how.env, timeout: how.timeout ?? 120000 });
}

/**
 * A full run of a case through the check, in a project the driver makes outside the repository. The test file
 * is `run.test.js` (or `<base>.test.js` for each entry), given the same prelude as a plain run.
 * @param {Case} c
 * `pending`: what is at `<path>.pending` for each path of `read` after the check (the run's record, D132), or null.
 * @returns {{ status: number | null, out: string, dir: string, read: Record<string, string | null>, pending: Record<string, string | null> }}
 */
function bunCheckCase(c) {
  const { drive } = require('../bun-check/client');
  const prelude = `const { need, runFeatures, runFeatureFile, runFeature, parseFeature } = require(${JSON.stringify(INDEX)});\n`;
  /** @type {Record<string, string>} */
  const files = {};
  for (const [name, text] of Object.entries(c.features ?? {})) files[`features/${name}`] = text;
  for (const [name, text] of Object.entries(c.files ?? {})) files[name] = text;
  if (c.entries) {
    for (const [base, body] of Object.entries(c.entries)) files[`${base}.test.js`] = prelude + body;
  } else files['run.test.js'] = prelude + c.body;
  const env = { NO_COLOR: '1', ...(c.env ?? {}) };
  const read = c.read ?? [];
  const res = drive({ files, actions: [{ do: 'check', args: c.args ?? [], env }], read: [...read, ...read.map((f) => `${f}.pending`)] });
  const r = res.results[0];
  /** @type {Record<string, string | null>} */ const placed = {};
  /** @type {Record<string, string | null>} */ const pending = {};
  for (const f of read) { placed[f] = r.files[f]; pending[f] = r.files[`${f}.pending`]; }
  return { status: r.status, out: r.out, dir: res.project, read: placed, pending };
}

/**
 * @typedef {{ features?: Record<string, string>, files?: Record<string, string>, body: string,
 *   env?: Record<string, string>, args?: string[], read?: string[], entries?: Record<string, string>, only?: string[], noReporter?: boolean, reporter?: string, globalSetup?: string,
 *   bun?: 'check' | 'plain', projects?: string[] }} Case
 * `projects` (vitest, with `entries`): the names of vitest projects that each run every entry (the test file can ask its project's name
 * through globalThis.__vitest_worker__.ctx.projectName).
 * `entries`: several test files, by base name (`counter` is `counter.entry.js`, `counter.entry.mjs` on vitest), each given
 * the prelude; they replace `body`'s file. `only`: the bases a run is limited to (all when not given): a path argument of
 * every runtime, and on vitest a file filter (the config still lists every entry, so the reporter sees a run of some files).
 */

/**
 * Write the folder of a case. @param {Runtime} runtime @param {Case} c
 * @returns {{ dir: string, entry: string }}
 */
function writeCase(runtime, c) {
  counter += 1;
  const dir = path.join(OUT, `needs-${process.pid}-${counter}`);
  fs.mkdirSync(path.join(dir, 'features'), { recursive: true });
  for (const [name, text] of Object.entries(c.features ?? {})) fs.writeFileSync(path.join(dir, 'features', name), text);
  for (const [name, text] of Object.entries(c.files ?? {})) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  const esm = runtime === 'vitest';
  const prelude = esm
    ? `import { createRequire } from 'node:module';\nimport { need, runFeatures, runFeatureFile, runFeature, parseFeature } from ${JSON.stringify(VITEST_ENTRY)};\nconst require = createRequire(import.meta.url);\n`
    : `const { need, runFeatures, runFeatureFile, runFeature, parseFeature } = require(${JSON.stringify(INDEX)});\n`;
  const entry = esm ? 'run.entry.mjs' : 'run.entry.js';
  fs.writeFileSync(path.join(dir, entry), prelude + c.body);
  const ext = esm ? '.entry.mjs' : '.entry.js';
  if (c.entries) {
    for (const [base, body] of Object.entries(c.entries)) fs.writeFileSync(path.join(dir, base + ext), prelude + body);
  }
  if (esm && c.entries && c.projects) {
    const inc = JSON.stringify(Object.keys(c.entries).map((b) => b + ext));
    fs.writeFileSync(path.join(dir, 'vitest.config.mjs'),
      `import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: { reporters: ['default', ${JSON.stringify(VITEST_REPORTER)}], projects: ${JSON.stringify(c.projects)}.map((name) => ({ test: { name, include: ${inc} } })) } });\n`);
  } else if (esm && c.entries) {
    fs.writeFileSync(path.join(dir, 'vitest.config.mjs'),
      `import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: { include: ${JSON.stringify(Object.keys(c.entries).map((b) => b + ext))}, reporters: ['default', ${JSON.stringify(c.reporter ? path.join(dir, c.reporter) : VITEST_REPORTER)}] } });\n`);
  } else if (esm) {
    // `reporter` (unit 18): the name of a file of `files` that stands for the runner's reporter (it extends it).
    // `globalSetup` (unit 18, fix round): the name of a file of `files` that is vitest's global setup (its teardown runs after the run's end hook).
    const setup = c.globalSetup ? `, globalSetup: [${JSON.stringify(path.join(dir, c.globalSetup))}]` : '';
    const reporters = c.noReporter ? '' : `, reporters: ['default', ${JSON.stringify(c.reporter ? path.join(dir, c.reporter) : VITEST_REPORTER)}]`;
    fs.writeFileSync(path.join(dir, 'vitest.config.mjs'),
      `import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: { include: ['run.entry.mjs']${setup}${reporters} } });\n`);
  }
  return { dir, entry };
}

/**
 * Run a case on a runtime. The folder is removed afterwards.
 * @param {Runtime} runtime @param {Case} c
 * @returns {{ status: number | null, out: string, dir: string, read: Record<string, string | null>, pending?: Record<string, string | null> }}
 */
function runCase(runtime, c) {
  if (runtime === 'Bun' && bunRoute(c) === 'check') return bunCheckCase(c);
  const { dir, entry } = writeCase(runtime, c);
  try {
    const env = { ...process.env, NO_COLOR: '1', ...(c.env ?? {}) };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    delete env.GNT_SHARD_DIR;
    const more = c.args ?? [];
    const ext = runtime === 'vitest' ? '.entry.mjs' : '.entry.js';
    const files = c.entries ? (c.only ?? Object.keys(c.entries)).map((b) => `./${b}${ext}`) : [`./${entry}`];
    const subset = c.entries && c.only ? files.map((f) => f.slice(2)) : [];
    /** @type {import('node:child_process').SpawnSyncReturns<string>} */
    let r;
    if (runtime === 'Bun') {
      r = bunTest([...files, ...more], { cwd: dir, env });
    } else {
      const [cmd, args] = runtime === 'Node' ? ['node', [...NODE_TEST, ...more, ...files]]
        : runtime === 'Deno' ? ['deno', ['test', '--no-check', '--allow-read', '--allow-env', '--allow-run', '--allow-write=.', ...more, ...files]]
          : ['node', [VITEST_BIN, 'run', '--config', 'vitest.config.mjs', ...more, ...subset]];
      r = spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', env, timeout: 120000 });
    }
    if (r.error) throw new Error(`cannot run ${runtime} on this host: ${r.error.message}`);
    /** @type {Record<string, string | null>} */
    const read = {};
    for (const f of c.read ?? []) {
      try { read[f] = fs.readFileSync(path.join(dir, f), 'utf8'); } catch { read[f] = null; }
    }
    return { status: r.status, out: r.stdout + r.stderr, dir, read };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** A feature file. @param {string[]} tagLines @param {string} [scenario] @param {string} [step] */
function feature(tagLines, scenario = 'a sandboxed run is confined', step = 'a thing') {
  return `Feature: Sandboxed\n${tagLines.map((l) => `  ${l}\n`).join('')}  Scenario: ${scenario}\n    Given ${step}\n`;
}

/** The standard definer for the sentence `a thing`. */
const DEFINER = `{ sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }`;

module.exports = { ROOT, RUNTIMES, runCase, writeCase, feature, DEFINER, bunTest, bunRoute };
