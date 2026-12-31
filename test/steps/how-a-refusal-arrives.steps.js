// @ts-check
'use strict';
// Steps for scope/0.13/features/how-a-refusal-arrives.feature.
//
// D9 ("on <runtime>"): each row spawns the runtime it names, whatever runtime
// runs this suite: `node --test`, `bun test`, `deno test` or vitest (on node),
// over a fixture in fixtures/refusal/. A host without that runtime fails the
// row loudly; nothing is skipped. The fixture's own source is read to check it
// is the test file the sentences describe, and to find the line the refusal
// must name.
//
// D71: table-driven. A row binds when NAMED_REFUSALS holds its runner and
// refusal; every other row stays unbound and is held in the debt register
// (test/features-0.13.test.js). The step about the release notes' upgrade
// section is left unbound on purpose: those notes are written in a later unit,
// so the outline stays in the register until they exist.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { bindRunner } = require('../../index.js');
const { ROOT } = require('./world');
const invisible = require('../../fixtures/invisible-characters/cases.js');
const manifestIntegrity = require('./manifest-integrity.steps');
const { NODE_TEST } = require('../../fixtures/child-env');

/** @typedef {'Node' | 'Bun' | 'Deno' | 'vitest'} Runtime */

const FIXTURES = path.join(ROOT, 'fixtures', 'refusal');
const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
// The two lines each fixture prints: just before the refused definition, and
// just after the definition that follows it.
const REACHED_MARK = 'gnt-fixture: reached the global-flag definition';
const AFTER_MARK = 'gnt-fixture: defined the pattern after it';
// ... and its last line, after the runFeatures call.
const PAST_MARK = 'gnt-fixture: the test file loaded past the runFeatures call';

/**
 * The fixture for one row: `own` registers a test of its own first.
 * @param {Runtime} runtime @param {boolean} own @returns {string} absolute path
 */
function fixtureFor(runtime, own) {
  return path.join(FIXTURES, `${own ? 'own' : 'none'}.${runtime === 'vitest' ? 'vitest-spec.mjs' : 'fixture.js'}`);
}

/**
 * Run one fixture on the named runtime, from the repository root (the place a
 * refusal names is relative to the working directory).
 * @param {Runtime} runtime @param {string} file
 * @returns {{ status: number | null, out: string }}
 */
function runOn(runtime, file) {
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  /** @type {[string, string[]]} */
  const [cmd, args] = runtime === 'Node' ? ['node', [...NODE_TEST, file]]
    : runtime === 'Bun' ? ['bun', ['test', file]]
      : runtime === 'Deno' ? ['deno', ['test', '--no-check', '--allow-read', file]]
        : ['node', [VITEST_BIN, 'run', '--config', path.join(FIXTURES, 'vitest.config.mjs'), file]];
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env });
  if (r.error) throw new Error(`cannot run ${runtime} on this host (${cmd}): ${r.error.message}`);
  return { status: r.status, out: r.stdout + r.stderr };
}

/**
 * How each runtime shows a refusal raised out of a test file while it loads
 * (D148): Node, Bun and vitest as the failed test file (they discard the
 * file's registered tests), Deno as the runner's own failing test (it
 * swallows the error). `entry` finds the failed entry; `said` is what stands
 * before the refusal's text where the runtime prints the error.
 * @type {Record<Runtime, { entry: (file: string) => RegExp, said: string }>}
 */
const SHOWN = {
  // Node names the file as it was given on the command line (here absolute,
  // with the platform's separators: on Windows, backslashes; not run here).
  Node: { entry: (f) => new RegExp(`^✖ \\S*${f.split('/').map(escape).join('[\\\\/]')} \\(`, 'm'), said: 'Error: ' },
  Bun: { entry: () => /^# Unhandled error between tests$/m, said: 'error: ' },
  Deno: { entry: () => /^refused: stateful-flag => /m, said: 'error: Error: ' },
  vitest: { entry: (f) => new RegExp(`^ FAIL  ${escape(f)} \\[ ${escape(f)} \\]$`, 'm'), said: 'Error: ' },
};

/** @param {string} s */
function escape(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/**
 * Run a suite holding a refusal in-process through a stub runner: the refusal
 * is raised out of the runFeatures call (D148) after the runner's own test is
 * registered; that test is run here, which shows the refusal on the record.
 * Resolves to the failure text the step author reads.
 * @param {string} dir @param {Record<string, (reg: any) => void>} definers
 * @returns {Promise<string>}
 */
async function refusedInProcess(dir, definers) {
  /** @type {(() => any)[]} */
  const bodies = [];
  const t = /** @type {any} */ (Object.assign((/** @type {string} */ _title, /** @type {() => any} */ fn) => {
    bodies.push(fn);
  }, { skip() {}, todo() {} }));
  let raised = '';
  try {
    bindRunner(t).runFeatures(dir, definers);
  } catch (e) { raised = String(/** @type {any} */ (e)?.message); }
  let shown = '';
  try { await bodies[0](); } catch (e) { shown = String(/** @type {any} */ (e)?.message); }
  assert.strictEqual(shown, raised, 'the registered test fails with the refusal raised');
  return raised;
}

/**
 * The same, for a definer that makes the refusal in the counter fixture.
 * @param {(reg: import('../../index.js').StepRegistry) => void} define
 * @returns {Promise<string>}
 */
function refusalOf(define) {
  return refusedInProcess(path.join(FIXTURES, 'counter'), { counter: define });
}

/**
 * D71, one row per refusal this build makes. `holds` builds a suite holding
 * the refusal and runs it in-process (the D9 rows prove the four runtimes);
 * it resolves to the failure text the step author reads.
 * @type {{ runner: string, refusal: string, name: string, holds: () => Promise<string> }[]}
 */
const NAMED_REFUSALS = [
  {
    runner: 'the JavaScript runner',
    refusal: 'a pattern carrying the global flag',
    name: 'stateful-flag',
    holds: () => refusalOf((reg) => {
      reg.define(/^the counter is (\d+)$/g, () => {});
      reg.define(/^I add (\d+)$/, () => {});
    }),
  },
  {
    runner: 'either runner',
    refusal: 'two feature files in one folder that declare the same feature name',
    name: 'duplicate-feature-name',
    holds: () => refusedInProcess(path.join(ROOT, 'fixtures', 'names', 'samename'), {}),
  },
  {
    runner: 'either runner',
    refusal: 'two scenarios that would share one test name',
    name: 'duplicate-test-name',
    holds: () => refusedInProcess(path.join(ROOT, 'fixtures', 'names', 'sharedtest'), {}),
  },
  {
    // The Rust runner's half of this row is the Rust build's.
    runner: 'either runner',
    refusal: 'a pattern not written in the whole-sentence form',
    name: 'whole-sentence',
    holds: () => refusalOf((reg) => {
      reg.define(/the counter is (\d+)$/, () => {});
      reg.define(/^I add (\d+)$/, () => {});
    }),
  },
  {
    // D11: a bound function as the handler of "I add", in the counter fixture.
    runner: 'the JavaScript runner',
    refusal: 'a handler whose parameters cannot be read',
    name: 'unreadable-handler',
    holds: () => refusalOf((reg) => {
      reg.define(/^the counter is (\d+)$/, (w, n) => { w.count = Number(n); });
      reg.define(/^I add (\d+)$/, ((/** @type {any} */ w, /** @type {string} */ n) => { w.count += Number(n); }).bind(null));
    }),
  },
  {
    // D13, D14: the definer looks a sentence up, then defines another pattern.
    runner: 'the JavaScript runner',
    refusal: 'a step defined after the runner has looked up a sentence',
    name: 'late-definition',
    holds: () => refusalOf((reg) => {
      reg.define(/^the counter is (\d+)$/, (w, n) => { w.count = Number(n); });
      reg.find('the counter is 0');
      reg.define(/^I add (\d+)$/, (w, n) => { w.count += Number(n); });
    }),
  },
  // D134 (unit 7). The JavaScript runner's half: on vitest the reporter places
  // a sharded folder's manifest after the tests, and a process ended with 0
  // in between is red with this name. The Rust runner's half is its build's.
  {
    runner: 'either runner',
    refusal: 'a full run that ends with no manifest in place where one was asked for',
    name: 'unplaced-manifest',
    holds: manifestIntegrity.holds['unplaced-manifest'],
  },
  // D132 (unit 7): a file under the pending name without the runner's mark,
  // refused at load and shown by the runner's own failing test.
  {
    runner: 'either runner',
    refusal: "a file under a pending file's name that does not carry the runner's mark",
    name: 'foreign-pending-file',
    holds: manifestIntegrity.holds['foreign-pending-file'],
  },
  // D15, D16, D65, D137: one name, `invisible-character`, for all three rows
  // (the character a reader cannot see, the one that begins a terminal control
  // code, the one that reverses the order of its text; D143). In-process: the
  // file is read by runFeatures, which raises the refusal out of the test file
  // after registering the runner's own test; that test shows the refusal.
  ...[
    ['a feature file holding an invisible character', 0x200B],
    ['a feature file holding a character that begins a terminal control code', 0x001B],
    ['a feature file holding a character that reverses the order of its text', 0x202E],
  ].map(([refusal, code]) => ({
    runner: 'either runner',
    refusal: String(refusal),
    name: 'invisible-character',
    holds: async () => {
      const { text } = invisible.refusedCases().find((c) => c.code === code && c.place === 'step');
      const run = invisible.loadThroughRunFeatures(text);
      try {
        assert.ok(run.raised, 'runFeatures must refuse the file');
        assert.strictEqual(run.registered.length, 1, 'only the runner\'s own test is registered');
        let shown = '';
        try { await run.registered[0].fn(); } catch (e) { shown = String(/** @type {any} */ (e)?.message); }
        assert.strictEqual(shown, run.raised.message, 'the registered test fails with the refusal raised');
        return run.raised.message;
      } finally { run.remove(); }
    },
  })),
  // Unit 10: each spawns a real Deno process over fixtures/pending/ (a step of
  // "the counter is saved" leaves a timer of 60 s; or starts a Node-kind
  // worker, which Deno cannot report on); the run's output is the failure.
  {
    runner: 'the JavaScript runner',
    refusal: 'a step that leaves a timer pending when its test file ends',
    name: 'pending-timer',
    holds: () => {
      const r = require('../../fixtures/pending/spawn').run('Deno', { TIMER_IN: 'saved' });
      assert.notStrictEqual(r.status, 0, r.out);
      return r.out;
    },
  },
  {
    runner: 'the JavaScript runner',
    refusal: 'a step that starts a worker of a kind the runtime cannot report on',
    name: 'unreported-worker',
    holds: () => {
      const r = require('../../fixtures/pending/spawn').run('Deno', { WORKER: 'node' });
      assert.notStrictEqual(r.status, 0, r.out);
      return r.out;
    },
  },
];

// Unit 12 (host needs): each row builds a small suite from code and runs it on
// Node (the four runtimes are proved in test/host-needs-runtimes.test.js).
const needsSuite = require('../../fixtures/needs/spawn');
const NEEDS_FILE = (/** @type {string} */ call) => `'use strict';\nconst { need } = require(${JSON.stringify(`${ROOT}/index.js`)});\nmodule.exports = [\n${call}\n];\n`;
const TAGGED_FEATURE = 'Feature: Sandboxed\n  narrative\n  @needs:sandbox\n  Scenario: a sandboxed run is confined\n    Given a thing\n';
/** @param {string} features @param {string} needsCall @param {string} body */
const needsRow = (features, needsCall, body) => () => {
  const r = needsSuite.runCase('Node', { features: { 'sandbox.feature': features }, files: { 'needs.js': NEEDS_FILE(needsCall) },
    body: `const definers = { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } };\n${body}` });
  assert.notStrictEqual(r.status, 0, r.out);
  return Promise.resolve(r.out);
};
const SAID = 'These scenarios start a sandbox, and this host cannot make one.';
NAMED_REFUSALS.push(
  { runner: 'either runner', refusal: 'a need tag naming a need the project has not declared', name: 'undeclared-need',
    holds: needsRow(TAGGED_FEATURE, '', "runFeatures('features', definers, { needs: require('./needs.js') });") },
  { runner: 'either runner', refusal: 'a need declared with no explanation', name: 'unexplained-need',
    holds: needsRow(TAGGED_FEATURE, "  need('sandbox', undefined, () => true),", "runFeatures('features', definers, { needs: require('./needs.js') });") },
  { runner: 'either runner', refusal: 'a need whose check raises an error', name: 'undecided-need',
    holds: needsRow(TAGGED_FEATURE, "  need('sandbox', " + JSON.stringify(SAID) + ", () => { throw new Error('no probe'); }),", "runFeatures('features', definers, { needs: require('./needs.js') });") },
  { runner: 'either runner', refusal: 'a tag that is nearly a need tag', name: 'near-miss-need-tag',
    holds: needsRow(TAGGED_FEATURE.replace('@needs:sandbox', '@need:sandbox'), '', "runFeatures('features', definers, { needs: require('./needs.js') });") },
  { runner: 'either runner', refusal: 'a need declared a second time', name: 'duplicate-need',
    holds: needsRow(TAGGED_FEATURE, "  need('sandbox', " + JSON.stringify(SAID) + ", () => true),\n  need('sandbox', " + JSON.stringify(SAID) + ", () => true),", "runFeatures('features', definers, { needs: require('./needs.js') });") },  { runner: 'either runner', refusal: 'a host said to have every need that lacks one', name: 'host-lacks-need',
    holds: needsRow(TAGGED_FEATURE, "  need('sandbox', " + JSON.stringify(SAID) + ", () => false),", "runFeatures('features', definers, { needs: require('./needs.js'), everyNeedMet: true });") },
  { runner: 'either runner', refusal: 'a need tag on every scenario, where this host lacks the need', name: 'all-unmet',
    holds: needsRow(TAGGED_FEATURE, "  need('sandbox', " + JSON.stringify(SAID) + ", () => false),", "runFeatures('features', definers, { needs: require('./needs.js') });") },
  // Unit 13 (D39): on Node here; the four runtimes are proved in test/untagged-skip.test.js.
  { runner: 'the JavaScript runner', refusal: 'a scenario the test file itself skips, with no need tag', name: 'untagged-skip',
    holds: () => {
      const { skipBody, DEFINE } = require('../../fixtures/needs/skipcase');
      const r = needsSuite.runCase('Node', { features: { 'sandbox.feature': 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n  Scenario: the counter is saved\n    Given a thing\n' },
        body: skipBody('Node', { shape: 'wrapper', definers: DEFINE, opts: "{ manifest: 'features/run-manifest.ndjson' }" }) });
      assert.notStrictEqual(r.status, 0, r.out);
      return Promise.resolve(r.out);
    } },
);

/** @param {string[]} words */
const oneOf = (words) => `(${[...new Set(words)].map(escape).join('|')})`;

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  // --- D9 --------------------------------------------------------------------

  reg.define(/^a test file for the JavaScript runner that registers a test of its own$/, (w) => {
    w.own = true;
  });

  reg.define(/^a test file for the JavaScript runner that registers no test of its own before its definitions$/, (w) => {
    w.own = false;
  });

  reg.define(
    /^(?:then|it) defines a pattern carrying the global flag, `(\/.+\/g)`, followed by a pattern for "I add" followed by a number, `(\/.+\/)`$/,
    (w, refused, later) => {
      w.refused = refused;
      w.later = later;
    });

  reg.define(/^the suite runs on (Node|Bun|Deno|vitest)$/, (w, runtime) => {
    const file = fixtureFor(/** @type {Runtime} */ (runtime), w.own);
    // The fixture must be the test file the sentences describe: it defines the
    // refused pattern, then the later one, and registers a test of its own
    // before them exactly when the Given says so.
    // (A checkout on Windows may write the file with CRLF line ends: read as LF.)
    const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n');
    const at = (/** @type {string} */ p) => src.findIndex((l) => l.includes(`reg.define(${p},`));
    const refusedAt = at(w.refused);
    const laterAt = at(w.later);
    assert.ok(refusedAt !== -1 && laterAt > refusedAt,
      `${file} must define ${w.refused} and then ${w.later}`);
    // The needles of the last step: the fixture prints REACHED_MARK just
    // before the refused definition and AFTER_MARK just after the later one.
    const mark = (/** @type {string} */ m) => src.findIndex((l) => l.includes(`console.log('${m}')`));
    assert.strictEqual(mark(REACHED_MARK), refusedAt - 1, `${file} prints its first mark just before ${w.refused}`);
    assert.strictEqual(mark(AFTER_MARK), laterAt + 1, `${file} prints its second mark just after ${w.later}`);
    const callEnd = src.findIndex((l, i) => i > laterAt && l === '});');
    assert.strictEqual(mark(PAST_MARK), callEnd + 1, `${file} prints its last mark just after the runFeatures call`);
    const ownAt = src.findIndex((l) => l.startsWith("test('a test of its own'"));
    assert.strictEqual(ownAt !== -1 && ownAt < refusedAt, w.own, `${file}: a test of its own registered first: ${w.own}`);
    w.runtime = runtime;
    w.place = `${path.relative(ROOT, file).split(path.sep).join('/')}:${refusedAt + 1}`;
    w.run = runOn(/** @type {Runtime} */ (runtime), file);
  });

  reg.define(/^on (Node|Bun|Deno|vitest) the system receives a failure code from the process$/, (w, runtime) => {
    assert.strictEqual(runtime, w.runtime);
    assert.ok(typeof w.run.status === 'number' && w.run.status !== 0,
      `${runtime} must exit with a failure code; got ${w.run.status}:\n${w.run.out}`);
  });

  reg.define(/^the step author sees the refusal raised at the point of the fault$/, (w) => {
    const said = `${w.place}: error[stateful-flag]: the pattern ${w.refused} carries the global flag g`;
    assert.ok(w.run.out.includes(said), `the run must say "${said}":\n${w.run.out}`);
  });

  reg.define(/^the run shows the refusal, with its name and its place$/, (w) => {
    const how = SHOWN[/** @type {Runtime} */ (w.runtime)];
    assert.match(w.run.out, how.entry(w.place.replace(/:\d+$/, '')),
      `${w.runtime} must show the failed entry:\n${w.run.out}`);
    const said = `${how.said}${w.place}: error[stateful-flag]: `;
    assert.ok(w.run.out.includes(said), `${w.runtime} must show "${said}":\n${w.run.out}`);
  });

  reg.define(/^the pattern `(\/.+\/)` is never defined, since the file does not load past the refused definition$/, (w, later) => {
    assert.strictEqual(later, w.later);
    // The first mark proves the definer ran; the second is printed when the
    // later definition returns (its place in the fixture is checked above).
    assert.ok(w.run.out.includes(REACHED_MARK), `the definer must have run:\n${w.run.out}`);
    assert.ok(!w.run.out.includes(AFTER_MARK), `${later} must never be defined:\n${w.run.out}`);
  });

  reg.define(/^nothing of the test file after the refused definition runs$/, (w) => {
    // PAST_MARK is the fixture's last line, after the runFeatures call (its
    // place is checked when the suite runs); REACHED_MARK proves the file ran.
    assert.ok(w.run.out.includes(REACHED_MARK), w.run.out);
    assert.ok(!w.run.out.includes(PAST_MARK), `the file must not run past the refused definition:\n${w.run.out}`);
  });

  // --- D71 -------------------------------------------------------------------

  // One alternative per row, runner and refusal together, so no pairing of a
  // runner from one row with a refusal from another can bind.
  reg.define(new RegExp(`^a suite for ${oneOf(NAMED_REFUSALS.map((r) => `${r.runner} that holds ${r.refusal}`))}$`),
    (w, row) => {
      w.named = NAMED_REFUSALS.find((r) => `${r.runner} that holds ${r.refusal}` === row);
    });

  reg.define(/^the suite runs$/, async (w) => {
    w.failures = await w.named.holds();
  });

  reg.define(/^the step author sees the refusal's short fixed name in its message$/, (w) => {
    assert.ok(w.failures.includes(`error[${w.named.name}]: `),
      `the refusal must carry "error[${w.named.name}]":\n${w.failures}`);
  });
};
module.exports.NAMED_REFUSALS = NAMED_REFUSALS;
