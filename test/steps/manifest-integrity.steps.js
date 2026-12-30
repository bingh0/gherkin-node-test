// @ts-check
'use strict';
// Steps for scope/0.13/features/manifest-integrity.feature, the JavaScript
// runner's scenarios of unit 7 (D21, D91, D132, D134). The Bun check's
// scenarios (unit 11) are bound in bun-check.steps.js, required at the end;
// the Rust runner's rows stay in the debt register.
//
// Every run is a real subprocess, whatever runtime runs this suite: `node
// --test` and `deno test` over a generated test file (run.entry.js, passed by
// path, so no runtime's discovery takes it for a test of this repository),
// and the real vitest with the real reporter through the sharding lane's
// project builder (features/vitest/steps/shard-project.js). Each project is
// generated in fixtures/.manifest-out and removed afterwards: a feature file
// with a refused character must not sit where the repository-wide checks read.
//
// The D21 rows are proved on Node and Deno: on vitest a whole-folder call
// places by the same code in its worker (createManifestWriter), and vitest's
// own path, the reporter, is proved by the D91, D132 and D134 scenarios.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const url = require('node:url');
const vm = require('node:vm');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');
const { bindRunner, manifestFiles } = require('../../index.js');
const { runShardProject } = require('../../features/vitest/steps/shard-project.js');
const { NODE_TEST } = require('../../fixtures/child-env');

const ROOT = path.join(__dirname, '..', '..');
const INDEX = path.join(ROOT, 'index.js');
const OUT = path.join(ROOT, 'fixtures', '.manifest-out', 'manifest-integrity');
const REPORTER = url.pathToFileURL(path.join(ROOT, 'vitest-reporter.mjs')).href;
const EXIT_ZERO = path.join(ROOT, 'fixtures', 'manifest-integrity', 'exit-zero.reporter.mjs');
const MANIFEST = 'run-manifest.ndjson';
// The seed of shard-project.js, which seeds its projects with these bytes.
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';

// Two feature files with the definers of the sharding lane's `twofiles`
// table (aa, zz: "a bound step", "the outcome is visible"), so the same
// folder runs under Node, Deno and vitest.
const COUNTER = 'Feature: counter\n  Scenario: the counter is saved\n    Given a bound step\n    Then the outcome is visible\n';
const LEDGER = 'Feature: ledger\n  Scenario: the ledger is closed\n    Given a bound step\n    Then the outcome is visible\n';
const BOUND = '(reg) => { reg.define(/^a bound step$/, () => {}); reg.define(/^the outcome is visible$/, () => {}); }';

/**
 * Each case of a run, as the generated test file and feature files hold it:
 * `aa` is the definer of counter.feature (the file aa.feature), `runner` the
 * object whose runFeatures the file calls, `counter` and `ledger` the two
 * feature files' text.
 * `runtimes`: where the case is run (Node and Deno when not given).
 * `extra`: more text for the options of the runFeatures call (`needs: [...]`).
 * @typedef {{ aa?: string, runner?: string, counter?: string, ledger?: string, runtimes?: ('Node' | 'Deno')[], extra?: string }} Case
 */
/** @type {Record<string, Case>} */
const D21_CASES = {
  'a pattern of the step code is not written in the whole-sentence form':
    { aa: '(reg) => { reg.define(/a bound step$/, () => {}); reg.define(/^the outcome is visible$/, () => {}); }' },
  'a pattern of the step code, in the JavaScript runner, carries the global flag':
    { aa: '(reg) => { reg.define(/^a bound step$/g, () => {}); reg.define(/^the outcome is visible$/, () => {}); }' },
  'a handler of the step code, in the JavaScript runner, has parameters that cannot be read':
    { aa: '(reg) => { reg.define(/^a bound step$/, (() => {}).bind(null)); reg.define(/^the outcome is visible$/, () => {}); }' },
  // Unit 4's hand-off: the step defines another step and catches the refusal.
  'a step, in the JavaScript runner, is defined after the runner has looked up a sentence':
    { aa: '(reg) => { reg.define(/^a bound step$/, () => { try { reg.define(/^too late$/, () => {}); } catch { /* caught */ } }); reg.define(/^the outcome is visible$/, () => {}); }' },
  'a feature file holds an invisible character, the line separator `U+2028`':
    { counter: COUNTER.replace('a bound step', 'a bound\u2028step') },
  'a feature file holds a character that begins a terminal control code':
    { counter: COUNTER.replace('a bound step', 'a bound \u001B[31mstep') },
  'two feature files in one folder declare the same feature name':
    { ledger: LEDGER.replace('Feature: ledger', 'Feature: counter') },
  // A wrapper that skips the scenario in the test file, as a host check would.
  // Unit 12 (D21 with host needs): the need rules are refused at load, before anything is recorded.
  'a need tag names a need the project has not declared':
    { counter: COUNTER.replace('Scenario:', '@needs:sandbox\n  Scenario:'), says: 'error[undeclared-need]' },
  'a need is declared with no explanation':
    { counter: COUNTER.replace('Scenario:', '@needs:sandbox\n  Scenario:'), extra: "needs: [gnt.need('sandbox', undefined, () => true)]", says: 'error[unexplained-need]' },
  'the check of a declared need raises an error':
    { counter: COUNTER.replace('Scenario:', '@needs:sandbox\n  Scenario:'),
      says: 'error[undecided-need]',
      extra: "needs: [gnt.need('sandbox', 'These scenarios need a sandbox.', () => { throw new Error('the check broke'); })]" },
  'the test file itself, in the JavaScript runner, skips a scenario that carries no need tag':
    { runner: "gnt.bindRunner(Object.assign((n, f) => (n.includes('the counter is saved') ? test.skip(n, f) : test(n, f)), { skip: test.skip, todo: test.todo }))" },
  'something ends the process with a success code while "the counter is saved" is running':
    { aa: '(reg) => { reg.define(/^a bound step$/, () => { process.exit(0); }); reg.define(/^the outcome is visible$/, () => {}); }' },
  // Unit 10 (D156: a timer the runtime does not wait for counts too).
  'a step, in the JavaScript runner, leaves a timer pending when its test file ends':
    { aa: '(reg) => { reg.define(/^a bound step$/, () => { setTimeout(() => {}, 60000).unref(); }); reg.define(/^the outcome is visible$/, () => {}); }',
      says: 'error[pending-timer]' },
  // Unit 10 (D124): the kind Deno cannot report on; Node reports on every
  // kind, so this row runs on Deno only.
  'a step, in the JavaScript runner, starts a worker of a kind the runtime cannot report on':
    { aa: "(reg) => { reg.define(/^a bound step$/, () => { new (require('node:worker_threads').Worker)('', { eval: true }); }); reg.define(/^the outcome is visible$/, () => {}); }",
      runtimes: ['Deno'], says: 'error[unreported-worker]' },
  'the process is killed while "the counter is saved" is running':
    { aa: "(reg) => { reg.define(/^a bound step$/, () => { process.kill(process.pid, 'SIGKILL'); }); reg.define(/^the outcome is visible$/, () => {}); }" },
};

/** @param {string} s */
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** @param {string[]} words */
const oneOf = (words) => `(${words.map(escape).join('|')})`;

/**
 * Generate a project: features/aa.feature, features/zz.feature, run.entry.js,
 * and the seeded manifest beside them.
 * @param {Case} c @param {{ seed?: boolean }} [opt]
 */
function project(c, opt = {}) {
  fs.mkdirSync(OUT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(OUT, 'run-'));
  fs.mkdirSync(path.join(dir, 'features'));
  fs.writeFileSync(path.join(dir, 'features', 'aa.feature'), c.counter ?? COUNTER);
  fs.writeFileSync(path.join(dir, 'features', 'zz.feature'), c.ledger ?? LEDGER);
  const entry = "'use strict';\nconst path = require('node:path');\nconst test = require('node:test');\n"
    + `const gnt = require(${JSON.stringify(INDEX)});\n`
    + `(${c.runner ?? 'gnt'}).runFeatures(path.join(__dirname, 'features'), { aa: ${c.aa ?? BOUND}, zz: ${BOUND} }, `
    + `{ manifest: path.join(__dirname, ${JSON.stringify(MANIFEST)})${c.extra ? `, ${c.extra}` : ''} });\n`;
  // A project that does not even parse leaves the older manifest as it was
  // too, and would pass every row: the proof needs the code to be code.
  new vm.Script(entry);
  fs.writeFileSync(path.join(dir, 'run.entry.js'), entry);
  if (opt.seed !== false) fs.writeFileSync(path.join(dir, MANIFEST), SEED);
  return dir;
}

/**
 * Run a generated project's test file on Node or Deno, from the repository root.
 * @param {'Node' | 'Deno'} runtime @param {string} dir @param {string} [filter]
 * @returns {{ runtime: string, status: number | null, out: string }}
 */
function runOn(runtime, dir, filter) {
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const entry = path.join(dir, 'run.entry.js');
  /** @type {[string, string[]]} */
  const [cmd, args] = runtime === 'Node'
    ? ['node', [...NODE_TEST, ...(filter ? [`--test-name-pattern=${filter}`] : []), entry]]
    : ['deno', ['test', '--no-check', '--allow-read', '--allow-env', '--allow-run', `--allow-write=${dir}`,
      ...(filter ? ['--filter', filter] : []), entry]];
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env });
  if (r.error) throw new Error(`cannot run ${runtime} on this host (${cmd}): ${r.error.message}`);
  return { runtime, status: r.status, out: `${r.stdout}\n${r.stderr}` };
}

/**
 * A vitest project of the same two feature files, generated by the sharding
 * lane's builder: one whole-folder call, or two shards (aa, zz) of the folder.
 * @param {string} name @param {{ sharded?: boolean, red?: boolean, reporters?: string[], run?: boolean }} [opt]
 */
function vitestProject(name, opt = {}) {
  fs.mkdirSync(OUT, { recursive: true });
  const corpus = fs.mkdtempSync(path.join(OUT, 'corpus-'));
  fs.writeFileSync(path.join(corpus, 'aa.feature'), COUNTER);
  fs.writeFileSync(path.join(corpus, 'zz.feature'), LEDGER);
  // `red`: aa's scenario fails at a step (the lane's twofilesRed definers)
  const call = (/** @type {string[] | undefined} */ only) => ({ dir: opt.red ? /** @type {const} */ ('twofilesRed') : /** @type {const} */ ('twofiles'), corpus, manifest: MANIFEST, ...(only ? { only } : {}) });
  const files = opt.sharded
    ? { 'aa.vitest-spec.mjs': call(['aa']), 'zz.vitest-spec.mjs': call(['zz']) }
    : { 'all.vitest-spec.mjs': call(undefined) };
  // The process id keeps two runs of this suite at once apart (the whole suite runs it directly and, inside one test, a second time).
  const p = runShardProject(`mi-${name}-${process.pid}`, files, {
    seed: [MANIFEST], run: opt.run ?? false,
    ...(opt.reporters ? { config: { reporters: opt.reporters } } : {}),
  });
  return { ...p, corpus };
}

/** Every file under a folder, relative, sorted. @param {string} dir @returns {string[]} */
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

// What the sharding lane's harness itself writes into a vitest project on
// each run (vitest's JSON results, the pool each spec ran in) and vitest's own
// cache: not the runner's, and so not "what the run wrote".
const HARNESS = (/** @type {string} */ f) => f === 'results.json' || f.endsWith('.pool.json') || f.startsWith('node_modules/');

/** @param {string[]} dirs */
const removeAll = (dirs) => { for (const d of dirs) fs.rmSync(d, { recursive: true, force: true }); };

/**
 * D71 rows, for test/steps/how-a-refusal-arrives.steps.js: each resolves to
 * the text the reader sees.
 */
const holds = {
  // D134 on vitest: the reporter's placing follows the tests, so something
  // can end the process in between (see the D134 steps below).
  'unplaced-manifest': async () => {
    const p = vitestProject('d71-unplaced', { sharded: true, reporters: ['default', EXIT_ZERO, REPORTER] });
    try {
      const r = p.rerun([]);
      assert.notStrictEqual(r.status, 0, r.output);
      return r.output;
    } finally { removeAll([p.dir, p.corpus]); }
  },
  // D132 in-process: the runner's own failing test shows the refusal.
  'foreign-pending-file': async () => {
    const dir = project({});
    try {
      fs.writeFileSync(path.join(dir, `${MANIFEST}.pending`), 'not the runner\'s\n');
      /** @type {{ title: string, fn: () => any }[]} */
      const bodies = [];
      const t = /** @type {any} */ ((/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
      t.skip = () => {};
      t.todo = () => {};
      /** @type {any} */
      let raised = null;
      try {
        bindRunner(t).runFeatures(path.join(dir, 'features'), { aa: () => {}, zz: () => {} }, { manifest: path.join(dir, MANIFEST) });
      } catch (e) { raised = e; }
      assert.ok(raised, 'runFeatures must refuse the run');
      assert.deepStrictEqual(bodies.map((b) => b.title), ['refused: foreign-pending-file']);
      let shown = '';
      try { await bodies[0].fn(); } catch (e) { shown = String(/** @type {any} */ (e)?.message); }
      assert.strictEqual(shown, raised.message);
      return shown;
    } finally { removeAll([dir]); }
  },
};

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  // --- Shared Givens ---------------------------------------------------------

  reg.define(/^a manifest from an earlier full run is on disk$/, (w) => {
    w.seeded = true;
  });

  reg.define(/^a project that asked for a manifest, with a manifest from an earlier full run on disk$/, (w) => {
    w.seeded = true;
  });

  reg.define(/^every scenario of the suite passes$/, (w) => {
    w.case = {};
  });

  // --- D21 -------------------------------------------------------------------

  reg.define(new RegExp(`^a run in which ${oneOf(Object.keys(D21_CASES))}$`), (w, what) => {
    w.d21 = D21_CASES[what];
  });

  reg.define(/^the run ends$/, (w) => {
    if (w.d21) {
      w.runs = (w.d21.runtimes ?? ['Node', 'Deno']).map((runtime) => {
        const dir = project(w.d21);
        try {
          return { ...runOn(/** @type {'Node' | 'Deno'} */ (runtime), dir), manifest: fs.readFileSync(path.join(dir, MANIFEST), 'utf8'), says: w.d21.says };
        } finally { removeAll([dir]); }
      });
      return;
    }
    // D134, the JavaScript runner: on vitest the reporter places the manifests
    // of a sharded folder after the tests have ended; a reporter listed before
    // it ends the process with 0 in that gap.
    assert.ok(w.exitBeforePlacing, 'the run is staged by an earlier step');
    const p = vitestProject('d134-exit', { sharded: true, reporters: ['default', EXIT_ZERO, REPORTER] });
    try {
      const r = p.rerun([]);
      w.runs = [{ runtime: 'vitest', status: r.status, out: r.output, manifest: p.manifestBytes(MANIFEST) }];
      w.manifestRel = MANIFEST; // the reporter names it relative to vitest's working directory, the project
    } finally { removeAll([p.dir, p.corpus]); }
  });

  reg.define(/^a reader of the manifest finds the earlier manifest byte-for-byte as it was$/, (w) => {
    assert.ok(w.seeded);
    for (const r of w.runs) {
      assert.strictEqual(r.manifest, SEED, `${r.runtime} changed the older manifest:\n${r.out}`);
      // Second read of unit 10, 7.2: a row that names the line it expects proves
      // that the run ended for that reason, not for a crash that left the file alone.
      if (r.says) {
        assert.notStrictEqual(r.status, 0, `${r.runtime}: the run is red:\n${r.out}`);
        assert.ok(r.out.includes(r.says), `${r.runtime} prints ${r.says}:\n${r.out}`);
      }
    }
  });

  // --- D134 ------------------------------------------------------------------

  // The row reads "on vitest" since D179: on Node and on Deno an exit right after the last
  // scenario places the manifest during the exit, so the case arises on vitest only.
  reg.define(/^a suite for the JavaScript runner on vitest in which every scenario passes$/, (w) => {
    w.case = {};
  });

  reg.define(/^something ends the process with the success code 0 after the last scenario and before the manifest of this run is in its real place$/, (w) => {
    w.exitBeforePlacing = true;
  });

  reg.define(/^the system receives a failure code from the process$/, (w) => {
    for (const r of w.runs) assert.ok(typeof r.status === 'number' && r.status !== 0, `${r.runtime} must end with a failure code, got ${r.status}:\n${r.out}`);
  });

  reg.define(/^the reader of the verdict sees the run say that it ended before its manifest was placed$/, (w) => {
    for (const r of w.runs) {
      assert.ok(r.out.includes(`gherkin-node-test: error[unplaced-manifest]: the run ended before its manifest ${w.manifestRel} was placed. `
        + 'Where a manifest was asked for and none is placed, the run cannot be green. Let the process end by itself after the last scenario.'),
      `${r.runtime} must say the manifest was not placed:\n${r.out}`);
    }
  });

  reg.define(/^a reader of the manifest finds the earlier manifest unchanged in the real place$/, (w) => {
    assert.ok(w.seeded);
    for (const r of w.runs) {
      assert.strictEqual(r.manifest, SEED, `${r.runtime} changed the older manifest:\n${r.out}`);
    }
  });

  reg.define(/^a run with a name filter that matches only "the counter is saved" ends$/, (w) => {
    assert.ok(w.case && w.seeded);
    w.runs = ['Node', 'Deno'].map((runtime) => {
      const dir = project(w.case);
      try {
        return { ...runOn(/** @type {'Node' | 'Deno'} */ (runtime), dir, 'the counter is saved'), manifest: fs.readFileSync(path.join(dir, MANIFEST), 'utf8') };
      } finally { removeAll([dir]); }
    });
    for (const sharded of [false, true]) {
      const p = vitestProject(sharded ? 'd134-filter-shards' : 'd134-filter', { sharded });
      try {
        const r = p.rerun(['-t', 'the counter is saved']);
        // vitest's own results: the scenario ran and passed (its summary names no test).
        const ran = [...p.results(sharded ? 'aa.vitest-spec.mjs' : 'all.vitest-spec.mjs')].filter(([t, s]) => t.includes('the counter is saved') && s === 'passed');
        w.runs.push({ runtime: sharded ? 'vitest (shards)' : 'vitest', status: r.status, out: `${r.output}\nran: ${JSON.stringify(ran)}`, ran: ran.length, manifest: p.manifestBytes(MANIFEST) });
      } finally { removeAll([p.dir, p.corpus]); }
    }
    // The filter matched and ran the scenario on every runtime.
    for (const r of w.runs) assert.match(r.out, /the counter is saved/, `${r.runtime}:\n${r.out}`);
    for (const r of w.runs.filter((x) => x.runtime.startsWith('vitest'))) assert.strictEqual(r.ran, 1, `${r.runtime}:\n${r.out}`);
  });

  reg.define(/^the system receives a success code from the process$/, (w) => {
    for (const r of w.runs) assert.strictEqual(r.status, 0, `${r.runtime} must end with success:\n${r.out}`);
  });

  // --- D91 -------------------------------------------------------------------

  reg.define(/^a run of either runner that (finished with every scenario passed|finished with one scenario failed)$/, (w, ended) => {
    // The Rust runner's half is the Rust build's.
    w.failOne = ended === 'finished with one scenario failed';
  });

  reg.define(/^the run has ended and no later run has started$/, (w) => {
    assert.ok(w.seeded);
    const aa = w.failOne
      ? "(reg) => { reg.define(/^a bound step$/, () => { throw new Error('red, as the row says'); }); reg.define(/^the outcome is visible$/, () => {}); }"
      : BOUND;
    w.left = [];
    for (const runtime of /** @type {const} */ (['Node', 'Deno'])) {
      const dir = project({ aa });
      try {
        const before = tree(dir);
        const r = runOn(runtime, dir);
        w.left.push({ runtime, before, after: tree(dir), status: r.status, out: r.out, manifest: fs.readFileSync(path.join(dir, MANIFEST), 'utf8') });
      } finally { removeAll([dir]); }
    }
    for (const sharded of [false, true]) {
      const p = vitestProject(sharded ? 'd91-shards' : 'd91', { sharded, red: w.failOne });
      try {
        const before = tree(p.dir).filter((f) => !HARNESS(f));
        const r = p.rerun([]);
        w.left.push({ runtime: sharded ? 'vitest (shards)' : 'vitest', before, after: tree(p.dir).filter((f) => !HARNESS(f)), status: r.status, out: r.output, manifest: p.manifestBytes(MANIFEST) });
      } finally { removeAll([p.dir, p.corpus]); }
    }
  });

  reg.define(/^a reader of the project's folders finds nothing the run wrote except the manifest in its real place and, where no check has yet placed it, one temporary manifest beside it$/, (w) => {
    for (const r of w.left) {
      assert.strictEqual(r.status === 0, !w.failOne, `${r.runtime}:\n${r.out}`);
      // The run wrote its manifest (its rows, not the seed's) ...
      assert.notStrictEqual(r.manifest, SEED, `${r.runtime} placed no manifest:\n${r.out}`);
      assert.ok(r.manifest.includes('"title":"the counter is saved"'), r.manifest);
      // ... and nothing else: the same files as before the run, no pending
      // file (no check follows a run on this runtime) and no transient file.
      assert.deepStrictEqual(r.after, r.before, `${r.runtime} left something beside the manifest`);
    }
  });

  // --- D132 ------------------------------------------------------------------

  reg.define(/^the project keeps a file of its own, "scratch\.tmp", in its folder$/, (w) => {
    w.scratch = 'the project\'s own scratch file\n';
  });

  reg.define(/^an earlier run was killed more than a minute ago and left a temporary file of its own behind$/, (w) => {
    // Staged from the bytes the placing sequence writes, not by a real kill:
    // a kill between a write and its rename cannot be timed reliably (D62's
    // note). The runner's own pendingText builds the earlier run's record.
    const earlier = crypto.randomUUID();
    w.leftovers = {
      [`${MANIFEST}.pending`]: manifestFiles.pendingText(SEED, earlier),
      [`${MANIFEST}.pending.${earlier}`]: SEED,
    };
    // D172: both staged files are dated past the gate, and not far past it: "more than a minute ago".
    w.staged = new Date(Date.now() - 120000);
  });

  reg.define(/^another run of the same project wrote a temporary file of its own a moment ago and has not yet moved it into place$/, (w) => {
    // The bytes the placing sequence writes under its short-lived name, dated now.
    w.scratch = null;
    w.young = `${MANIFEST}.pending.${crypto.randomUUID()}`;
    w.leftovers = { [w.young]: SEED };
    w.staged = null;
  });

  reg.define(/^a later run starts in the same project$/, (w) => {
    w.later = [];
    /** @param {string} dir */
    const stage = (dir) => {
      if (w.scratch !== null) fs.writeFileSync(path.join(dir, 'scratch.tmp'), w.scratch);
      for (const [name, text] of Object.entries(w.leftovers)) {
        fs.writeFileSync(path.join(dir, name), text);
        if (w.staged) fs.utimesSync(path.join(dir, name), w.staged, w.staged);
      }
    };
    /** @param {string} runtime @param {string} dir @param {{ status: number | null, out: string }} r */
    const look = (runtime, dir, r) => ({ runtime, status: r.status, out: r.out,
      manifest: fs.readFileSync(path.join(dir, MANIFEST), 'utf8'),
      scratch: w.scratch === null ? null : fs.readFileSync(path.join(dir, 'scratch.tmp'), 'utf8'),
      leftovers: Object.keys(w.leftovers).filter((n) => fs.existsSync(path.join(dir, n))),
      young: w.young && fs.existsSync(path.join(dir, w.young)) ? fs.readFileSync(path.join(dir, w.young), 'utf8') : null });
    for (const runtime of /** @type {const} */ (['Node', 'Deno'])) {
      const dir = project({});
      try {
        stage(dir);
        w.later.push(look(runtime, dir, runOn(runtime, dir)));
      } finally { removeAll([dir]); }
    }
    const p = vitestProject('d132-clear', { sharded: true });
    try {
      stage(p.dir);
      const r = p.rerun([]);
      w.later.push(look('vitest (shards)', p.dir, { status: r.status, out: r.output }));
    } finally { removeAll([p.dir, p.corpus]); }
  });

  reg.define(/^a reader of the project's folders finds "scratch\.tmp" byte-for-byte as it was$/, (w) => {
    for (const r of w.later) {
      assert.strictEqual(r.status, 0, `${r.runtime}:\n${r.out}`);
      assert.strictEqual(r.scratch, w.scratch, r.runtime);
    }
  });

  // The run did clear: its own leftovers are gone, so the file spared above was spared by the rule, not by a run that
  // cleared nothing.
  reg.define(/^the reader finds no temporary file that the earlier run left$/, (w) => {
    for (const r of w.later) assert.deepStrictEqual(r.leftovers, [], `${r.runtime} left the earlier run's files`);
  });

  reg.define(/^a reader of the project's folders finds that temporary file byte-for-byte as it was$/, (w) => {
    for (const r of w.later) {
      assert.strictEqual(r.status, 0, `${r.runtime}:\n${r.out}`);
      assert.strictEqual(r.young, SEED, `${r.runtime}:\n${r.out}`);
      // The later run did place: a run that reached no clearing would spare the file too.
      assert.notStrictEqual(r.manifest, SEED, `${r.runtime} placed no manifest:\n${r.out}`);
    }
  });

  reg.define(/^a file sits under the name of a temporary manifest and does not carry the runner's mark$/, (w) => {
    w.foreign = '{"run-manifest":1}\nthe project\'s own notes, under that name by chance\n';
  });

  reg.define(/^a run that asks for that manifest starts$/, (w) => {
    w.refusedRuns = [];
    for (const runtime of /** @type {const} */ (['Node', 'Deno'])) {
      const dir = project({});
      try {
        fs.writeFileSync(path.join(dir, `${MANIFEST}.pending`), w.foreign);
        const r = runOn(runtime, dir);
        w.refusedRuns.push({ ...r, named: path.relative(ROOT, path.join(dir, `${MANIFEST}.pending`)).split(path.sep).join('/'),
          left: fs.readFileSync(path.join(dir, `${MANIFEST}.pending`), 'utf8'), manifest: fs.readFileSync(path.join(dir, MANIFEST), 'utf8') });
      } finally { removeAll([dir]); }
    }
    for (const sharded of [false, true]) {
      const p = vitestProject(sharded ? 'd132-foreign-shards' : 'd132-foreign', { sharded });
      try {
        fs.writeFileSync(path.join(p.dir, `${MANIFEST}.pending`), w.foreign);
        const r = p.rerun([]);
        w.refusedRuns.push({ runtime: sharded ? 'vitest (shards)' : 'vitest', status: r.status, out: r.output, named: `${MANIFEST}.pending`,
          left: fs.readFileSync(path.join(p.dir, `${MANIFEST}.pending`), 'utf8'), manifest: p.manifestBytes(MANIFEST) });
      } finally { removeAll([p.dir, p.corpus]); }
    }
  });

  reg.define(/^the run refuses, saying that the file under that name is not the runner's and naming the file$/, (w) => {
    for (const r of w.refusedRuns) {
      assert.ok(typeof r.status === 'number' && r.status !== 0, `${r.runtime} must be red:\n${r.out}`);
      assert.ok(r.out.includes(`${r.named}: error[foreign-pending-file]: this file has the name of the manifest's pending file `
        + 'and does not carry the runner\'s mark, so the runner does not touch it and writes no manifest. Move or remove it.'),
      `${r.runtime} must name the file and say it is not the runner's:\n${r.out}`);
    }
  });

  reg.define(/^a reader of the project's folders finds that file byte-for-byte as it was$/, (w) => {
    for (const r of w.refusedRuns) {
      assert.strictEqual(r.left, w.foreign, r.runtime);
      assert.strictEqual(r.manifest, SEED, `${r.runtime} wrote no manifest`);
    }
  });

  // --- The Bun check (unit 11) --------------------------------------------------
  require('./bun-check.steps.js')(reg);
};

module.exports.holds = holds;
