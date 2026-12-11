// @ts-check
'use strict';
// features/vitest/steps/shard-project.js — a throwaway vitest project for the
// sharding scenarios: generated under fixtures/.manifest-out/shard/<name>, run
// by the REAL vitest the repo depends on, with the real reporter. Nothing here
// fakes vitest: the claims, parts and the manifest are exactly what a
// consumer's run produces. Runs only in the vitest CI lane (npm run
// test:sharding): the native lanes install nothing.
const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..', '..');
const OUT = path.join(ROOT, 'fixtures', '.manifest-out', 'shard');

// Step definers for the corpora the scenarios shard: fixtures/features/sharded (alpha,
// beta, gamma), fixtures/features/sharded-rich (one, two, three: every row status, an
// outline, hostile titles) and fixtures/features/twofiles (aa, zz). Written as a module
// of the generated project so every spec file imports the same definers.
const DEFS = `
const bound = (reg) => { reg.define(/^a bound step$/, () => {}); reg.define(/^the outcome is visible$/, () => {}); };
const sweep = (reg) => reg.define(/^case (?:\\d+) of two runs$/, () => {});
const todoStep = (reg) => reg.define(/^a bound step that still fails$/, () => { throw new Error('still fails, as declared'); });
export const sharded = {
  alpha: bound,
  beta: (reg) => { bound(reg); sweep(reg); },
  gamma: (reg) => { bound(reg); todoStep(reg); },
};
export const shardedRed = { ...sharded, alpha: (reg) => {
  reg.define(/^a bound step$/, () => { throw new Error('red'); }); reg.define(/^the outcome is visible$/, () => {});
} };
// alpha's SECOND scenario fails its first attempt only: the last scenario to
// run fails, so under retry the part is already written when it is re-invoked.
let alphaCalls = 0;
export const lastRed = { ...sharded, alpha: (reg) => {
  reg.define(/^a bound step$/, () => { alphaCalls += 1; if (alphaCalls === 2) throw new Error('last one red'); });
  reg.define(/^the outcome is visible$/, () => {});
} };
export const richDefs = {
  one: (reg) => { bound(reg); sweep(reg); reg.define(/^a bound step that fails$/, () => { throw new Error('red'); }); },
  two: bound,
  three: (reg) => { bound(reg); todoStep(reg); },
};
// gamma without its @todo scenario's step: that scenario is unbound, the other still runs
export const gammaBare = { gamma: bound };
// Two features whose definers collide on purpose: the same sentences, different
// behaviour, each leaving its mark in the world. Shared registries or a shared
// world would make one of them fail.
export const twoWorlds = {
  aa: (reg) => {
    reg.define(/^a bound step$/, (w) => { w.seen = 'aa'; });
    reg.define(/^the outcome is visible$/, (w) => { if (w.seen !== 'aa') throw new Error('aa saw ' + w.seen); });
  },
  zz: (reg) => {
    reg.define(/^a bound step$/, (w) => { if (w.seen !== undefined) throw new Error('zz saw ' + w.seen); w.seen = 'zz'; });
    reg.define(/^the outcome is visible$/, (w) => { if (w.seen !== 'zz') throw new Error('zz saw ' + w.seen); });
  },
};
export const twofiles = { aa: bound, zz: bound };
// aa's scenario fails at a step (the manifest integrity steps, D91)
export const twofilesRed = { aa: (reg) => { reg.define(/^a bound step$/, () => { throw new Error('red'); }); reg.define(/^the outcome is visible$/, () => {}); }, zz: bound };
const aStep = (reg) => reg.define(/^a step$/, () => {});
export const samename = { counter: aStep, tally: aStep };
export const sharedtest = { counter: aStep, totals: aStep };
export const unboundonly = {};
export const foreign = { alpha: aStep, gamma: aStep };
export const twofault = { alpha: aStep, beta: (reg) => { reg.define(/^a step$/g, () => {}); } };
export const mixed = { glow: aStep };
export const pairplus = { counter: aStep, tally: aStep, other: aStep };
export const refusedchar = { alpha: aStep, beta: aStep, gamma: aStep };
export const notutf8 = { alpha: aStep, beta: aStep, gamma: aStep };
export const pick = (defs, names) => Object.fromEntries(Object.entries(defs).filter(([k]) => names.includes(k)));
`;

// A manifest already on disk, with a timestamp from long ago: after a run, the
// bytes and the mtime say whether anything touched it.
const SEED_TEXT = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const SEED_TIME = new Date('2001-01-01T00:00:00Z');

const CORPUS = { sharded: 'fixtures/features/sharded', shardedRed: 'fixtures/features/sharded', lastRed: 'fixtures/features/sharded', gammaBare: 'fixtures/features/sharded',
  twoWorlds: 'fixtures/features/twofiles', richDefs: 'fixtures/features/sharded-rich', twofiles: 'fixtures/features/twofiles', twofilesRed: 'fixtures/features/twofiles',
  // two feature files declaring one feature name; two with one test name (D96, D145)
  samename: 'fixtures/names/samename', sharedtest: 'fixtures/names/sharedtest',
  // a folder whose only scenario has no step code (D32)
  unboundonly: 'fixtures/names/unboundonly',
  // alpha and gamma are fine; beta does not parse; broken.feature is a directory
  foreign: 'fixtures/names/foreign',
  // one scenario unbound and unlisted, one held in the register, one runnable (D32, D55)
  mixed: 'fixtures/names/mixed',
  // counter and tally declare one feature name; other has a name of its own (D96)
  pairplus: 'fixtures/names/pairplus',
  // alpha is clean but shares its feature name with beta; beta's definer has a global flag (f1)
  twofault: 'fixtures/names/twofault' };

/**
 * @typedef {{ dir: 'sharded' | 'shardedRed' | 'lastRed' | 'gammaBare' | 'twoWorlds' | 'richDefs' | 'twofiles' | 'twofilesRed' | 'samename' | 'sharedtest' | 'unboundonly' | 'foreign' | 'refusedchar' | 'notutf8' | 'twofault' | 'mixed' | 'pairplus', only?: string[], corpus?: string,
 *   definers?: string[], wip?: any[], manifest?: string, link?: string, wrap?: 'describe.skip',
 *   catchIt?: boolean, skipScenario?: string, noopScenario?: string, repeatScenario?: string, dropScenario?: string, badRunDir?: boolean }
 *   | { kind: 'plain' | 'skipUnrelated' | 'todoOwn' | 'collectError' | 'unhandled' }
 *   | { kind: 'skipTest', title: string }
 *   | { kind: 'nested', bin: string, cwd: string, report: string }} Call
 * @typedef {Call | Call[]} TestFileSpec
 *   A `runFeatures` call: `dir` names the definers table entry (and so the
 *   corpus); `only` absent = a whole-directory call; `definers` defaults to
 *   `only` (or to every definer); `manifest` is a file name inside the project;
 *   `link` runs the call through a symlink of that name to the corpus
 *   directory; `skipScenario` runs the call through a test-function wrapper
 *   that turns the matching scenarios into `test.skip` with a renamed title
 *   (what a consumer does on a host that cannot run them); `noopScenario`
 *   through one that registers the matching tests with an empty body (for both,
 *   `''` matches every test, the runner's checks included); `badRunDir` points
 *   the run-directory variable at this very process and a missing directory
 *   first. Or a fixed behaviour by `kind`. NOTHING a caller passes is ever
 *   spliced into JavaScript source: each spec file is one fixed line, the
 *   fixed runner module reads the spec's parameters from a JSON file beside it.
 */

// The fixed runner every generated spec calls. No generated text: it reads
// `<spec name>.params.json` at run time and picks definers, wrappers and
// behaviours BY NAME from the tables here.
const RUNNER = `
import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';
import { spawnSync } from 'node:child_process';
import { isMainThread } from 'node:worker_threads';
import { describe, test } from 'vitest';
import * as defs from './defs.mjs';

// One wrapper around vitest's test(): the matching titles are skipped with a
// renamed title (skipScenario) or registered with an empty body (noopScenario);
// repeatScenario registers the matching tests with repeats: 1.
const wrapperFor = (c) => (name, fn) => {
  if (c.skipScenario !== undefined && name.includes(c.skipScenario)) return test.skip(name + ' [host skip: no such host]', fn);
  if (c.noopScenario !== undefined && name.includes(c.noopScenario)) return test(name, () => {});
  if (c.dropScenario !== undefined && name.includes(c.dropScenario)) return undefined; // registers nothing at all
  if (c.repeatScenario !== undefined && name.includes(c.repeatScenario)) return test(name, { repeats: 1 }, fn);
  return test(name, fn);
};
const WRAPS = { 'describe.skip': describe.skip };

export async function run(specUrl) {
  const file = url.fileURLToPath(specUrl);
  const params = JSON.parse(fs.readFileSync(file.replace(/\\.vitest-spec\\.mjs$/, '.params.json'), 'utf8'));
  // Which pool this file really ran in: a forked child runs it on its main thread,
  // a threads pool on a worker thread.
  fs.writeFileSync(file.replace(/\\.vitest-spec\\.mjs$/, '.pool.json'), JSON.stringify({ isMainThread }));
  const load = (name) => import(url.pathToFileURL(path.join(params.root, name)).href);
  for (const c of params.calls) {
    if (c.kind === 'plain') { test('a plain unit test', () => {}); continue; }
    if (c.kind === 'skipUnrelated') { test.skip('some unrelated pending unit test', () => {}); continue; }
    if (c.kind === 'todoOwn') { test.todo('a consumer todo'); continue; }
    if (c.kind === 'skipTest') { test.skip(c.title, () => {}); continue; }
    if (c.kind === 'collectError') throw new Error('cannot collect');
    if (c.kind === 'unhandled') {
      test('an unhandled rejection', async () => {
        setTimeout(() => Promise.reject(new Error('nobody catches this')), 0);
        await new Promise((r) => setTimeout(r, 50));
      });
      continue;
    }
    if (c.kind === 'nested') {
      test('the inner run', () => {
        const r = spawnSync('node', [c.bin, 'run', '--config', 'vitest.config.mjs'], { cwd: c.cwd, encoding: 'utf8' });
        fs.writeFileSync(c.report, JSON.stringify({ status: r.status, output: r.stdout + r.stderr }));
      });
      continue;
    }
    if (c.badRunDir) process.env.GNT_SHARD_DIR = process.pid + ':/no/such/run-dir';
    const table = defs[c.dir];
    const definers = c.names ? defs.pick(table, c.names) : table;
    const wrapped = ['skipScenario', 'noopScenario', 'dropScenario', 'repeatScenario'].some((k) => c[k] !== undefined);
    const gnt = wrapped ? (await load('index.js')).default : null;
    const runner = wrapped
      ? gnt.bindRunner(Object.assign(wrapperFor(c), { skip: test.skip, todo: test.todo }))
      : await load('vitest.mjs');
    // catchIt: the spec swallows what the call raises, as user code may (D148).
    const go = () => { try { runner.runFeatures(c.target, definers, c.opts); } catch (e) { if (!c.catchIt) throw e; } };
    if (c.wrap) WRAPS[c.wrap]('wrapped', go); else go();
  }
}
`;
const SPEC = "import { run } from './runner.mjs';\nawait run(import.meta.url);\n";
const CONFIG = "import fs from 'node:fs';\nexport default JSON.parse(fs.readFileSync(new URL('./config.json', import.meta.url), 'utf8'));\n";

/**
 * Build a project and run vitest in it.
 * @param {string} name
 * @param {Record<string, TestFileSpec>} files spec file name → its call(s) (an
 *   array is several calls in one file)
 * @param {{ pool?: string, reporter?: boolean, args?: string[], projects?: string[],
 *   config?: Record<string, any>, env?: Record<string, string>, run?: boolean,
 *   seed?: string[], reporterName?: string }} [opt]
 */
function runShardProject(name, files, opt = {}) {
  const dir = path.join(OUT, name);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const reporterUrl = url.pathToFileURL(path.join(ROOT, 'vitest-reporter.mjs')).href;
  fs.writeFileSync(path.join(dir, 'defs.mjs'), DEFS);
  fs.writeFileSync(path.join(dir, 'runner.mjs'), RUNNER);
  const test = {
    include: ['*.vitest-spec.mjs'],
    pool: opt.pool || 'forks',
    // vitest's own JSON results ride along on every run: `results()` reads them
    reporters: ['default', ['json', { outputFile: 'results.json' }], ...(opt.reporter === false ? [] : [opt.reporterName || reporterUrl])],
    ...(opt.config || {}),
  };
  const projects = opt.projects
    ? { projects: opt.projects.map((n) => ({ test: { name: n, include: ['*.vitest-spec.mjs'], pool: test.pool } })) }
    : {};
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ test: { ...test, ...projects } }));
  fs.writeFileSync(path.join(dir, 'vitest.config.mjs'), CONFIG);
  for (const [file, specs] of Object.entries(files)) {
    const calls = (Array.isArray(specs) ? specs : [specs]).map((spec) => {
      if ('kind' in spec) return spec;
      const corpusDir = spec.corpus || path.join(ROOT, CORPUS[spec.dir]);
      let target = corpusDir;
      if (spec.link) {
        target = path.join(dir, spec.link);
        if (!fs.existsSync(target)) fs.symlinkSync(corpusDir, target);
      }
      return {
        dir: spec.dir, target, names: spec.definers || spec.only || null,
        opts: { ...(spec.wip ? { wip: spec.wip } : {}), ...(spec.only ? { only: spec.only } : {}),
          ...(spec.manifest ? { manifest: path.join(dir, spec.manifest) } : {}) },
        wrap: spec.wrap, skipScenario: spec.skipScenario, noopScenario: spec.noopScenario,
        repeatScenario: spec.repeatScenario, dropScenario: spec.dropScenario, badRunDir: spec.badRunDir,
      };
    });
    fs.writeFileSync(path.join(dir, file), SPEC);
    fs.writeFileSync(path.join(dir, file.replace(/\.vitest-spec\.mjs$/, '.params.json')), JSON.stringify({ root: ROOT, calls }));
  }
  for (const f of opt.seed || []) {
    fs.writeFileSync(path.join(dir, f), SEED_TEXT);
    fs.utimesSync(path.join(dir, f), SEED_TIME, SEED_TIME);
  }
  const vitestBin = path.join(path.dirname(require.resolve('vitest/package.json')), 'vitest.mjs');
  /** @param {string[]} args */
  const run = (args) => {
    const r = spawnSync('node', [vitestBin, 'run', '--config', 'vitest.config.mjs', ...args], {
      cwd: dir, encoding: 'utf8',
      env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', ...(opt.env || {}) },
    });
    const output = `${r.stdout}\n${r.stderr}`;
    return {
      status: r.status,
      output,
      // vitest's own list of failed tests: one ` FAIL  file > title` line per test
      failed: [...output.matchAll(/^ FAIL {2}(.+?)(?: \[[^\]]*\])?$/gm)].map((m) => m[1].trim()),
    };
  };
  return {
    dir,
    ...(opt.run === false ? {} : run(opt.args || [])),
    /** Run the generated project again (or, with `run: false`, for the first time). */
    rerun: run,
    /** @param {string} file @returns {string | null} */
    manifestBytes: (file) => {
      const p = path.join(dir, file);
      return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
    },
    /**
     * The run's real per-test results from vitest's own JSON reporter.
     * @param {string} file a spec file name @returns {Map<string, string>} test title → status
     */
    results: (file) => {
      const json = JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8'));
      const mod = json.testResults.find((/** @type {any} */ r) => r.name.endsWith(`/${file}`));
      return new Map(mod ? mod.assertionResults.map((/** @type {any} */ a) => [a.title, a.status]) : []);
    },
    /** Which pool each spec file really ran in: its `isMainThread` (true under forks, false under threads). */
    pools: () => Object.fromEntries(Object.keys(files).map((f) => [f,
      JSON.parse(fs.readFileSync(path.join(dir, f.replace(/\.vitest-spec\.mjs$/, '.pool.json')), 'utf8')).isMainThread])),
    /** @param {string} file the seeded manifest still has its seeded bytes and its old mtime */
    untouched: (file) => {
      const p = path.join(dir, file);
      return fs.readFileSync(p, 'utf8') === SEED_TEXT && fs.statSync(p).mtimeMs === SEED_TIME.getTime();
    },
    /** @param {string} file */
    manifestPath: (file) => path.join(dir, file),
  };
}

module.exports = { runShardProject, OUT, ROOT, DEFS };
