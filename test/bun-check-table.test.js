// @ts-check
'use strict';
// test/bun-check-table.test.js -- the table of the Bun check's join (unit 11;
// D82's "exact rules", D83, D94, D129, D131; part B1 of the names proposal,
// questions 8 to 12 and 17).
//
// Each row is plain data: what the pending files and the claims of a run say,
// what Bun's report says, how Bun ended, and the verdict: "agrees" (every
// manifest of the run is placed) or the names of the refusals the check
// prints (no manifest of the run is placed, D94). Every report is a real
// report: Bun writes it, here, for a test file built for the row (by
// fixtures/bun-check/drive.js, in the system's temporary folder). The
// pending files and claims are written by the runner's own code
// (manifestFiles.pendingText) for the status the row names; the status
// `unmet` (unit 12, built beside this unit) is taken as a string, as the
// row of a hand-written pending file.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const crypto = require('node:crypto');
const { manifestFiles } = require('../index.js');
const { drive } = require('../fixtures/bun-check/client.js');
const check = require('../bun-check.js');
const { childBunIs } = require('../fixtures/child-env');

/** Unit 40: Bun 1.5.0 puts a failure between tests in its report, and runs the tests of the file it came in. */
const BETWEEN_IN_REPORT = childBunIs(1, 5);

const RUN = '0b9e5f5c-3c2a-4d7e-9a51-6f0f2b7c1d10';
const OTHER_RUN = '7d4f0e11-8a6b-4c3d-b2e9-1f5a6c7d8e90';
const SCENARIO = 'counter :: the counter is saved';
const GUARD = 'step definers and wip entries map only to existing feature files';

/** One test file's text: `bun:test` and the tests given. @param {string} body */
const file = (body) => `const { test, describe, afterAll } = require('bun:test');\n${body}\n`;
const RED = 'red';
const fails = `() => { throw new Error('${RED}'); }`;
// D94: work the first test file leaves fails while the second runs. Bun's
// order of test files is its own (not the order of their names), so the test
// that runs first leaves a timer and the one that runs second waits for it.
const LEFTOVER = 'async () => { if (globalThis.leftBehind === undefined) { globalThis.leftBehind = true; '
  + "setTimeout(() => { throw new Error('work left by an earlier file'); }, 30); } else { await new Promise((r) => setTimeout(r, 300)); } }";

/**
 * The projects whose reports the rows read: one folder each, run by
 * `bun test --reporter=junit ./<folder>/`. The claimed file is always
 * <folder>/claimed.test.js.
 * @type {Record<string, Record<string, string>>}
 */
const PROJECTS = {
  pass: { 'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});`) },
  failure: { 'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, ${fails});`) },
  skipped: { 'claimed.test.js': file(`test.skip(${JSON.stringify(SCENARIO)}, () => {});`) },
  // The runner's placeholder for an unbound scenario: a todo whose body throws.
  todo: { 'claimed.test.js': file(`test.todo(${JSON.stringify(SCENARIO)}, ${fails});`) },
  absent: { 'claimed.test.js': file("test('a plain test', () => {});") },
  plainPass: { 'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});\ntest('a plain test', () => {});`) },
  plainFail: { 'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});\ntest('a plain test', ${fails});`) },
  guardPass: { 'claimed.test.js': file(`test(${JSON.stringify(GUARD)}, () => {});\ntest(${JSON.stringify(SCENARIO)}, () => {});`) },
  guardFail: { 'claimed.test.js': file(`test(${JSON.stringify(GUARD)}, ${fails});\ntest(${JSON.stringify(SCENARIO)}, () => {});`) },
  // r2: a rejection at the top level takes the whole file out of the report (before Bun 1.5.0).
  rejected: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});\nPromise.reject(new Error('at load'));`),
    // With no other test file, Bun writes no report at all (measured).
    'other.test.js': file("test('a plain test', () => {});"),
  },
  unclaimedFail: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});`),
    'other.test.js': file(`test('a plain test', ${fails});`),
  },
  between: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});`),
    'other.test.js': file("test('a plain test', () => {});\nPromise.reject(new Error('between tests'));"),
  },
  // A failure between tests beside a failing scenario: in Bun's report since 1.5.0, hidden before it (A8).
  betweenAndFailing: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, ${fails});`),
    'other.test.js': file("test('a plain test', () => {});\nPromise.reject(new Error('between tests'));"),
  },
  // A8's limit on every Bun: a test file that does not parse is in no failure of the report.
  unparsedAndFailing: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, ${fails});`),
    'other.test.js': 'const = ;\n',
  },
  // Two failures between tests in one file, and a test of the user's that has Bun's name for one.
  betweenTwice: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});`),
    'other.test.js': file("test('a plain test', () => {});\nPromise.reject(new Error('the first'));\nPromise.reject(new Error('the second'));"),
  },
  namedLikeBuns: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});`),
    'other.test.js': file(`test('(unhandled error)', ${fails});`),
  },
  // The first review's F4: a failing test before a failure between tests, in one file. The failure comes in an end hook:
  // one at load is first in Bun's report.
  failsThenBetween: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});`),
    'other.test.js': file(`test('a plain test', ${fails});\nafterAll(async () => { setTimeout(() => { throw new Error('between tests'); }, 0); await new Promise((r) => setTimeout(r, 100)); });`),
  },
  // A worker that dies (the action below adds --parallel=2): a test case of Bun's own, with no line and another name.
  crashed: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});`),
    'other.test.js': file("test('a plain test', () => { process.kill(process.pid, 'SIGKILL'); });"),
  },
  noTest: { 'claimed.test.js': '// no test\n' },
  entities: { 'claimed.test.js': file(`test(${JSON.stringify('counter :: quoted "<&\'> [1]')}, () => {});\n`
    + `test(${JSON.stringify('counter :: two\nlines [2]')}, () => {});`) },
  nested: { 'claimed.test.js': file(`describe('outer', () => { describe('inner', () => { test(${JSON.stringify(SCENARIO)}, () => {}); }); });`) },
  twoOneFailing: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});`),
    'ledger.test.js': file(`test('ledger :: the ledger is closed', ${fails});`),
  },
  leftover: {
    'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, ${LEFTOVER});`),
    'ledger.test.js': file(`test('ledger :: the ledger is closed', ${LEFTOVER});`),
  },
  prefixed: { 'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});\ntest('counter :: the ledger is closed', () => {});`) },
  unnamed: { 'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});\nafterAll(${fails});`) },
  // A plain test named exactly like a scenario of the call, after the
  // scenario's own (passing) test, failing (the first review's F6).
  // The second read's F1-1: a failure with an empty message, which Bun shows with none.
  emptyFail: { 'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => { throw new Error(''); });`) },
  twice: { 'claimed.test.js': file(`test(${JSON.stringify(SCENARIO)}, () => {});\ntest(${JSON.stringify(SCENARIO)}, ${fails});`) },
};

/** @type {Record<string, { report: string | null, status: number | null }>} */
const REPORTS = {};
/** @type {string} */
let PROJECT = '';

test.before(() => {
  /** @type {Record<string, string>} */
  const files = {};
  for (const [name, p] of Object.entries(PROJECTS)) for (const [f, text] of Object.entries(p)) files[`${name}/${f}`] = text;
  const run = drive({ files, actions: Object.keys(PROJECTS).map((name) => ({ do: 'report', args: [`./${name}/`, ...(name === 'crashed' ? ['--parallel=2'] : [])] })) });
  PROJECT = run.project;
  Object.keys(PROJECTS).forEach((name, i) => { REPORTS[name] = { report: run.results[i].report ?? null, status: run.results[i].status }; });
}, { timeout: 120000 }); // one Bun run per project: a time limit of its own on Bun

/**
 * A manifest's text for rows of [file, title, status].
 * @param {[string, string, string][]} rows
 */
const manifest = (rows) => `{"run-manifest":1}\n${rows.map(([f, t, s]) => `${JSON.stringify({ file: f, title: t, status: s })}\n`).join('')}`;

/**
 * A claim of the runner's: one test file, one manifest, its scenarios and checks.
 * @param {string} project @param {string} testFile @param {string} manifestName
 * @param {{ test: string, file: string, title: string }[]} scenarios
 * @param {string[]} [checks]
 */
function claim(project, testFile, manifestName, scenarios, checks = []) {
  return { testFile: path.join(PROJECT, project, testFile), manifest: path.join(PROJECT, manifestName),
    features: [...new Set(scenarios.map((s) => s.test.split(' :: ')[0]))], scenarios, checks };
}
const THE_SCENARIO = { test: SCENARIO, file: 'features/counter.feature', title: 'the counter is saved' };

/**
 * The input of one judgement: the claims, what each claimed test file
 * recorded (its checks' outcomes) and the pending file under each manifest.
 * @param {string} project a key of PROJECTS @param {any[]} claims
 * @param {Record<string, string>} statuses the status of each scenario's row, by test name
 * @param {{ checks?: Record<string, string>, pending?: Record<string, any>, withheld?: boolean, code?: number,
 *   failures?: Record<string, string | null> }} [over] `failures`: the message the runner recorded for each
 *   failure it saw, by test name; by default the one every failing test of PROJECTS throws (RED)
 */
function input(project, claims, statuses, over = {}) {
  const { report, status } = REPORTS[project];
  /** @type {Record<string, any>} */
  const pendings = {};
  for (const c of claims) {
    const rows = c.scenarios.map((/** @type {any} */ s) => /** @type {[string, string, string]} */ ([s.file, s.title, statuses[s.test]]));
    pendings[c.manifest] = { kind: 'file', text: manifestFiles.pendingText(manifest(rows), RUN) };
  }
  /** @param {any} c */
  const failures = (c) => ({
    ...Object.fromEntries(c.scenarios.filter((/** @type {any} */ s) => statuses[s.test] === 'failed').map((/** @type {any} */ s) => [s.test, RED])),
    ...Object.fromEntries(Object.entries(over.checks ?? {}).filter(([, v]) => v === 'failed').map(([t]) => [t, RED])),
    ...(over.failures ?? {}),
  });
  return {
    runId: RUN,
    cwd: PROJECT,
    exit: { code: over.code ?? status, signal: null },
    report: { path: path.join('/nowhere', 'report.xml'), config: null, before: null,
      after: report === null ? null : crypto.createHash('sha256').update(report).digest('hex'), text: report, folder: true },
    claims: claims.map((c, i) => ({ ...c, id: `c${i}` })),
    outcomes: Object.fromEntries(claims.map((c, i) => [`c${i}`, over.withheld ? { state: 'withheld' }
      : { state: 'pending', checks: over.checks ?? Object.fromEntries(c.checks.map((/** @type {string} */ t) => [t, 'passed'])), failures: failures(c) }])),
    pendings: { ...pendings, ...(over.pending ?? {}) },
  };
}

/**
 * Judge and compare with the row's verdict.
 * @param {any} given @param {'agrees' | string[]} verdict
 */
function expect(given, verdict) {
  const out = check.judge(given);
  const names = out.lines.map((/** @type {string} */ l) => (/error\[([a-z0-9-]+)\]/.exec(l) ?? [])[1]);
  if (verdict === 'agrees') {
    assert.deepStrictEqual(names, [], out.lines.join('\n'));
    assert.deepStrictEqual(out.place.map((/** @type {any} */ p) => p.manifest).sort(), given.claims.map((/** @type {any} */ c) => c.manifest).sort());
  } else {
    assert.deepStrictEqual([...names].sort(), [...verdict].sort(), out.lines.join('\n'));
    assert.deepStrictEqual(out.place, [], 'no manifest of a run with a refusal is placed (D94)');
    // Every line is a whole refusal line; several are sorted (part B1, question 17).
    for (const l of out.lines) assert.match(l, /^gherkin-node-test: (\S.*: )?error\[[a-z0-9-]+\]: /);
    assert.deepStrictEqual(out.lines, [...out.lines].sort());
  }
  return out;
}

// --- The status of a row against what Bun's report says ---------------------
//
// Columns: what Bun's report shows for the scenario's test. "todo" is Bun's
// `<skipped message="TODO" />`, the runner's placeholder for an unbound
// scenario; "absent" is a report with no test of that name in the claimed
// file. An @todo scenario whose debt still fails is a PASSING test (the
// inversion), so its row `todo` agrees with a pass.
const AG = 'agrees';
const DIS = ['bun-report-disagrees'];
const DIFF = ['bun-report-scenarios-differ'];
/** @type {Record<string, Record<string, 'agrees' | string[]>>} */
const STATUS_TABLE = {
  passed: { pass: AG, failure: DIS, skipped: DIS, todo: DIS, absent: DIFF },
  failed: { pass: DIS, failure: AG, skipped: DIS, todo: DIS, absent: DIFF },
  todo: { pass: AG, failure: DIS, skipped: DIS, todo: DIS, absent: DIFF },
  skipped: { pass: DIS, failure: DIS, skipped: AG, todo: DIS, absent: DIFF },
  unbound: { pass: DIS, failure: DIS, skipped: DIS, todo: AG, absent: DIFF },
  // DECIDED IN THE BUILD (unit 11): unit 12 registers an unmet scenario as a
  // skipped test on Bun, so `unmet` agrees with Bun's skip only.
  unmet: { pass: DIS, failure: DIS, skipped: AG, todo: DIS, absent: DIFF },
};

for (const [status, row] of Object.entries(STATUS_TABLE)) {
  for (const [shows, verdict] of Object.entries(row)) {
    test(`a row "${status}" against a report that shows ${shows}: ${verdict === AG ? 'agrees' : verdict.join(', ')}`, () => {
      // A failing test Bun reports ends Bun with 1; the rows where the
      // report shows a failure agree only when the row records it.
      expect(input(shows, [claim(shows, 'claimed.test.js', 'run-manifest.ndjson', [THE_SCENARIO])], { [SCENARIO]: status }), verdict);
    });
  }
}

// --- One failure or two (the first review's F1) -----------------------------------
//
// A row "failed" and Bun's failure for its test are one failure only when the
// message Bun's report shows is the one the runner recorded: work an earlier
// scenario left can fail while this one runs (Bun pins it on this test) and
// this one then fail at its own step; Node withholds that manifest (D28).

test('a row "failed" whose failure Bun shows with another message than the runner recorded: bun-report-disagrees', () => {
  const out = expect(input('failure', [claim('failure', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'failed' },
    { failures: { [SCENARIO]: 'the scenario failed at its own step' } }), DIS);
  assert.match(out.lines[0], /the report shows a failure for "counter :: the counter is saved" in failure\/claimed\.test\.js with the message "red", and the runner recorded that scenario failing with "the scenario failed at its own step"\./);
});

test('a guard test the runner recorded as failed, whose failure Bun shows with another message: bun-report-disagrees', () => {
  expect(input('guardFail', [claim('guardFail', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO], [GUARD])], { [SCENARIO]: 'passed' },
    { checks: { [GUARD]: 'failed' }, failures: { [GUARD]: 'the guard failed for its own reason' } }), DIS);
});

// The declared limit: a failure whose message Bun rewrites (bunFailureMessage
// in index.js) is recorded as null, and the check cannot tell two failures apart.
test('a row "failed" whose message the runner could not tell in advance (null): agrees, a declared limit', () => {
  expect(input('failure', [claim('failure', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'failed' },
    { failures: { [SCENARIO]: null } }), AG);
});

// The second read's F1-1: a recorded empty message ('') is a known message
// (Bun shows none), not the null of "cannot tell".
test('a row "failed" recorded with an empty message, which Bun shows as none: agrees', () => {
  expect(input('emptyFail', [claim('emptyFail', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'failed' },
    { failures: { [SCENARIO]: '' } }), AG);
});

test('a row "failed" recorded with an empty message, where Bun shows a failure with a message: bun-report-disagrees', () => {
  expect(input('failure', [claim('failure', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'failed' },
    { failures: { [SCENARIO]: '' } }), DIS);
});

// --- The rows of the task's list -----------------------------------------------

test('a plain test that passes in a claimed test file agrees', () => {
  expect(input('plainPass', [claim('plainPass', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), AG);
});

test('a plain test that fails in a claimed test file is a failure no pending file explains', () => {
  expect(input('plainFail', [claim('plainFail', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), ['bun-exit-disagrees']);
});

test('a guard test of the runner that passed agrees', () => {
  expect(input('guardPass', [claim('guardPass', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO], [GUARD])], { [SCENARIO]: 'passed' }), AG);
});

test('a guard test the runner recorded as failed agrees with its failure, and explains Bun\'s code', () => {
  expect(input('guardFail', [claim('guardFail', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO], [GUARD])], { [SCENARIO]: 'passed' },
    { checks: { [GUARD]: 'failed' } }), AG);
});

test('a guard test the runner recorded as passed, failed in the report, disagrees', () => {
  expect(input('guardFail', [claim('guardFail', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO], [GUARD])], { [SCENARIO]: 'passed' }), DIS);
});

// Unit 28 (the first CI run, Windows): the folder the check runs in may be spelled otherwise than its real path. On
// the Windows hosts of CI the temporary folder is given by a short name (RUNNER~1 for runneradmin), the check's working
// folder kept that spelling, and Bun gave the runner the test file by its real path: the join found no test of the
// claimed file in the report and refused every run. Shown here with a symbolic link, the spelling a POSIX host has.
const isDeno = typeof (/** @type {any} */ (globalThis).Deno) !== 'undefined';
const NO_SYMLINKS = process.platform === 'win32' ? 'symbolic links need a privilege on Windows (not judged here: no Windows host; the Bun check\'s own tests run there under a short name)' : false;
test('a working folder spelled otherwise than its real path (a link): the report\'s test file and the claim\'s are one file; the lines name paths from the folder', { skip: isDeno ? 'symlinks cannot be granted to a path-scoped Deno run' : NO_SYMLINKS }, () => {
  const fs = require('node:fs');
  const out = path.join(__dirname, '..', 'fixtures', '.manifest-out');
  fs.mkdirSync(out, { recursive: true });
  const base = fs.realpathSync(fs.mkdtempSync(path.join(out, 'spelling-')));
  try {
    const real = path.join(base, 'real');
    fs.mkdirSync(path.join(real, 'pass'), { recursive: true });
    fs.writeFileSync(path.join(real, 'pass', 'claimed.test.js'), '');
    const link = path.join(base, 'link');
    fs.symlinkSync(real, link, 'dir');
    const c = { ...claim('pass', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO]), testFile: path.join(real, 'pass', 'claimed.test.js'), manifest: path.join(real, 'm.ndjson') };
    // The runner names the test file by its real path; the check stands in the folder by its link.
    expect({ ...input('pass', [c], { [SCENARIO]: 'passed' }), cwd: link }, AG);
    const dis = expect({ ...input('pass', [c], { [SCENARIO]: 'failed' }), cwd: link }, DIS);
    assert.ok(dis.lines[0].includes(' in pass/claimed.test.js, and the pending file m.ndjson.pending '), dis.lines[0]);
    // And the other way about: the claim by the link, the folder by its real path.
    const byLink = { ...c, testFile: path.join(link, 'pass', 'claimed.test.js'), manifest: path.join(link, 'm.ndjson') };
    expect({ ...input('pass', [byLink], { [SCENARIO]: 'passed' }), cwd: real }, AG);
    // Unit 28b (the review's F2): a manifest by the link in a folder that is not there yet (a first run) has no real
    // path of its own; the nearest folder above that is there is made real, so the line names it from the folder.
    const firstRun = { ...byLink, manifest: path.join(link, 'out', 'm.ndjson') };
    const unplaced = check.judge({ ...input('pass', [firstRun], { [SCENARIO]: 'passed' }, { pending: { [firstRun.manifest]: { kind: 'none' } } }), cwd: real })
      .lines.filter((/** @type {string} */ l) => l.includes('error[unplaced-manifest]'));
    assert.strictEqual(unplaced.length, 1, unplaced.join('\n'));
    assert.ok(unplaced[0].includes(' pass/claimed.test.js asked for the manifest out/m.ndjson '), unplaced[0]);
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

// Unit 28b (the review's F1): only the folders are made real. A manifest or a test file that is itself a symbolic
// link is named as the runner was given it, not by its target: a refusal names the file the user named.
test('a manifest and a test file that are themselves links are named as given, not by their targets', { skip: isDeno ? 'symlinks cannot be granted to a path-scoped Deno run' : NO_SYMLINKS }, () => {
  const fs = require('node:fs');
  const out = path.join(__dirname, '..', 'fixtures', '.manifest-out');
  fs.mkdirSync(out, { recursive: true });
  const base = fs.realpathSync(fs.mkdtempSync(path.join(out, 'linked-')));
  try {
    const project = path.join(base, 'project');
    const shared = path.join(base, 'shared');
    fs.mkdirSync(project); fs.mkdirSync(shared);
    fs.writeFileSync(path.join(shared, 'run-manifest.ndjson'), '{"run-manifest":1}\n');
    fs.writeFileSync(path.join(shared, 'a.test.js'), '');
    fs.symlinkSync(path.join(shared, 'run-manifest.ndjson'), path.join(project, 'run-manifest.ndjson'));
    fs.symlinkSync(path.join(shared, 'a.test.js'), path.join(project, 'a.test.js'));
    const run = {
      runId: RUN, cwd: project, exit: { code: 0, signal: null },
      report: { path: path.join(project, 'report.xml'), config: null, before: null, after: null, text: null, folder: true },
      claims: [{ id: 'c0', testFile: path.join(project, 'a.test.js'), manifest: path.join(project, 'run-manifest.ndjson'),
        features: ['counter'], scenarios: [], checks: [] }],
      outcomes: { c0: { state: 'pending', checks: {}, failures: {} } },
      pendings: {},
    };
    const lines = check.judge(run).lines.filter((/** @type {string} */ l) => l.includes('error[unplaced-manifest]'));
    assert.strictEqual(lines.length, 1, lines.join('\n'));
    assert.ok(lines[0].includes(': a.test.js asked for the manifest run-manifest.ndjson '), lines[0]);
  } finally { fs.rmSync(base, { recursive: true, force: true }); }
});

test('a rejection at load in a claimed test file: before Bun 1.5.0 the file is absent from the report (r2), so the scenarios differ and Bun\'s code is unexplained; from 1.5.0 its tests are there, and the failure is said to have come between tests', () => {
  assert.strictEqual(REPORTS.rejected.status, 1);
  // Bun writes the name with the system's separator (measured on CI, Windows: "rejected\\other.test.js").
  assert.deepStrictEqual([...String(REPORTS.rejected.report).matchAll(/<testsuite name="([^"]+)"/g)].map((m) => m[1]).sort(),
    [...(BETWEEN_IN_REPORT ? [path.join('rejected', 'claimed.test.js')] : []), path.join('rejected', 'other.test.js')]);
  const out = expect(input('rejected', [claim('rejected', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }),
    BETWEEN_IN_REPORT ? ['bun-exit-disagrees'] : ['bun-report-scenarios-differ', 'bun-exit-disagrees']);
  if (BETWEEN_IN_REPORT) assert.ok(out.lines[0].includes(', and its report shows a failure between tests in rejected/claimed.test.js: '), out.lines[0]);
});

test('a failure in a test file that claims nothing is a failure no pending file explains (D94)', () => {
  expect(input('unclaimedFail', [claim('unclaimedFail', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), ['bun-exit-disagrees']);
});

test('a failure between tests in a file that claims nothing: Bun ends with 1, no test failed, and the line says that a failure came between tests', () => {
  assert.strictEqual(REPORTS.between.status, 1);
  const out = expect(input('between', [claim('between', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), ['bun-exit-disagrees']);
  // Unit 40: from 1.5.0 the report shows it, under Bun's own name "(unhandled error)", which is no test the user could move.
  assert.ok(out.lines[0].includes(BETWEEN_IN_REPORT ? ', and its report shows a failure between tests in between/other.test.js: ' : ': a failure came between tests, '), out.lines[0]);
  assert.ok(!out.lines[0].includes('(unhandled error)') && out.lines[0].endsWith('Find that error in Bun\'s output above and fix it.'), out.lines[0]);
});

test('two failures between tests in one file are one line', () => {
  expect(input('betweenTwice', [claim('betweenTwice', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), ['bun-exit-disagrees']);
});

test('a failing test, then a failure between tests, in one file: from Bun 1.5.0 a line for each', () => {
  const out = expect(input('failsThenBetween', [claim('failsThenBetween', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }),
    BETWEEN_IN_REPORT ? ['bun-exit-disagrees', 'bun-exit-disagrees'] : ['bun-exit-disagrees']);
  assert.ok(out.lines.some((/** @type {string} */ l) => l.includes('a failure of "a plain test" in failsThenBetween/other.test.js ')), out.lines.join('\n'));
  // Before 1.5.0 the report holds the test's failure only.
  if (!BETWEEN_IN_REPORT) return;
  assert.ok(String(REPORTS.failsThenBetween.report).indexOf('name="a plain test"') < String(REPORTS.failsThenBetween.report).indexOf('name="(unhandled error)"'), 'the failing test comes first in the report');
  assert.ok(out.lines.some((/** @type {string} */ l) => l.includes('a failure between tests in failsThenBetween/other.test.js: ')), out.lines.join('\n'));
});

test('a worker that crashed under --parallel is named as Bun names it, not as a failure between tests', { skip: process.platform === 'win32' && 'SIGKILL ends no process of its own there as here: not run' }, () => {
  assert.match(String(REPORTS.crashed.report), /<testcase name="\(worker crashed\)"(?![^>]* line=)/);
  const out = expect(input('crashed', [claim('crashed', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), ['bun-exit-disagrees']);
  assert.ok(out.lines[0].includes('a failure of "(worker crashed)" in crashed/other.test.js ') && !out.lines[0].includes('between tests in'), out.lines[0]);
});

test('a failing test that the user named as Bun names a failure between tests is named as the test it is', () => {
  const out = expect(input('namedLikeBuns', [claim('namedLikeBuns', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), ['bun-exit-disagrees']);
  assert.ok(out.lines[0].includes('shows a failure of "(unhandled error)" in namedLikeBuns/other.test.js '), out.lines[0]);
});

// A8 until Bun 1.5.0: hidden, and the manifest placed. Bun 1.5.0 reports the failure, so the check sees it.
test('a failure between tests beside a scenario that failed as recorded: from Bun 1.5.0 it is a failure no pending file explains, and nothing is placed', () => {
  assert.strictEqual(REPORTS.betweenAndFailing.status, 1);
  expect(input('betweenAndFailing', [claim('betweenAndFailing', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'failed' }),
    BETWEEN_IN_REPORT ? ['bun-exit-disagrees'] : AG);
});

// D66: a declared gap's test passes while the gap exists (part A8): a failure between tests in a file that claims
// nothing, in a run where a claimed scenario failed as its row records, is hidden: Bun's code is explained by that
// failure, and the report holds no failure for the other. Unit 40: that is so on every Bun only of a test file that does
// not parse (or imports one): Bun 1.5.0 lists it with no test, as it lists a file that registers none.
test('the declared gap (A8): a failure between tests beside a scenario that failed as recorded agrees, and the manifest is placed', () => {
  assert.strictEqual(REPORTS.unparsedAndFailing.status, 1);
  expect(input('unparsedAndFailing', [claim('unparsedAndFailing', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'failed' }), AG);
});

test('titles with entities, quotes and a newline are read as the runner wrote them', () => {
  const scenarios = [
    { test: 'counter :: quoted "<&\'> [1]', file: 'features/counter.feature', title: 'quoted "<&\'> [1]' },
    { test: 'counter :: two\nlines [2]', file: 'features/counter.feature', title: 'two\nlines [2]' },
  ];
  assert.match(String(REPORTS.entities.report), /&apos;/);
  assert.match(String(REPORTS.entities.report), /&#10;/);
  expect(input('entities', [claim('entities', 'claimed.test.js', 'm.ndjson', scenarios)],
    { [scenarios[0].test]: 'passed', [scenarios[1].test]: 'passed' }), AG);
});

test('a scenario inside describe blocks is joined by its name in its test file', () => {
  assert.match(String(REPORTS.nested.report), /classname="inner &gt; outer"/);
  expect(input('nested', [claim('nested', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), AG);
});

const LEDGER = { test: 'ledger :: the ledger is closed', file: 'features/ledger.feature', title: 'the ledger is closed' };

test('two manifests in one run, one recording its failing scenario: both agree, Bun\'s code is explained', () => {
  assert.strictEqual(REPORTS.twoOneFailing.status, 1);
  expect(input('twoOneFailing', [
    claim('twoOneFailing', 'claimed.test.js', 'counter.ndjson', [THE_SCENARIO]),
    claim('twoOneFailing', 'ledger.test.js', 'ledger.ndjson', [LEDGER]),
  ], { [SCENARIO]: 'passed', [LEDGER.test]: 'failed' }), AG);
});

test('two manifests in one run, work left by the first failing during the second: neither is placed (D94)', () => {
  assert.strictEqual(REPORTS.leftover.status, 1);
  expect(input('leftover', [
    claim('leftover', 'claimed.test.js', 'counter.ndjson', [THE_SCENARIO]),
    claim('leftover', 'ledger.test.js', 'ledger.ndjson', [LEDGER]),
  ], { [SCENARIO]: 'passed', [LEDGER.test]: 'passed' }), DIS);
});

test('a test in a claimed file named like a scenario of its call, which the pending file does not hold, differs', () => {
  expect(input('prefixed', [claim('prefixed', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), DIFF);
});

test('a test named like a scenario, twice in one claimed file (the second failing): the scenarios differ, and nothing is placed', () => {
  assert.strictEqual(REPORTS.twice.status, 1);
  assert.strictEqual([...String(REPORTS.twice.report).matchAll(/<testcase name="counter :: the counter is saved"/g)].length, 2, 'both tests are in the report');
  expect(input('twice', [claim('twice', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), DIFF);
});

test('an end hook that fails in a claimed file (r2: "(unnamed)") is a failure no pending file explains', () => {
  assert.match(String(REPORTS.unnamed.report), /name="\(unnamed\)"/);
  expect(input('unnamed', [claim('unnamed', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }), ['bun-exit-disagrees']);
});

// --- Bun's exit code ----------------------------------------------------------

test('Bun\'s code 0 with every row agreeing: agrees', () => {
  expect(input('pass', [claim('pass', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }, { code: 0 }), AG);
});

test('Bun\'s code 1 although the report shows no failure and the rows agree: a failure came between tests', () => {
  expect(input('pass', [claim('pass', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'passed' }, { code: 1 }), ['bun-exit-disagrees']);
});

test('Bun\'s code 0 although the report shows a failure the rows record: Bun\'s code is unexplained', () => {
  expect(input('failure', [claim('failure', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])], { [SCENARIO]: 'failed' }, { code: 0 }), ['bun-exit-disagrees']);
});

// --- The pending files, the claims, the report file ----------------------------

const ONE = () => [claim('pass', 'claimed.test.js', 'm.ndjson', [THE_SCENARIO])];

test('a claim with no pending file: unplaced-manifest, in the check\'s wording', () => {
  const given = input('pass', ONE(), { [SCENARIO]: 'passed' });
  given.pendings[given.claims[0].manifest] = { kind: 'none' };
  const out = expect(given, ['unplaced-manifest']);
  assert.match(out.lines[0], /^gherkin-node-test: error\[unplaced-manifest\]: pass\/claimed\.test\.js asked for the manifest m\.ndjson and wrote no pending file: /);
});

test('a claim whose run withheld its manifest (the runner said why): nothing is placed, nothing more is said', () => {
  const given = input('pass', ONE(), { [SCENARIO]: 'passed' }, { withheld: true, code: 1 });
  given.pendings[given.claims[0].manifest] = { kind: 'none' };
  const out = check.judge(given);
  assert.deepStrictEqual(out.lines, []);
  assert.deepStrictEqual(out.place, []);
  assert.strictEqual(out.withheld, true);
});

test('a pending file of another run: bun-foreign-run', () => {
  const given = input('pass', ONE(), { [SCENARIO]: 'passed' });
  given.pendings[given.claims[0].manifest] = { kind: 'file', text: manifestFiles.pendingText(manifest([['features/counter.feature', 'the counter is saved', 'passed']]), OTHER_RUN) };
  expect(given, ['bun-foreign-run']);
});

test('a pending file whose rows do not match its own SHA-256: bun-pending-file-changed', () => {
  const given = input('pass', ONE(), { [SCENARIO]: 'passed' });
  const text = manifestFiles.pendingText(manifest([['features/counter.feature', 'the counter is saved', 'failed']]), RUN);
  given.pendings[given.claims[0].manifest] = { kind: 'file', text: text.replace('"status":"failed"', '"status":"passed"') };
  expect(given, ['bun-pending-file-changed']);
});

test('a file under the pending name that is not the runner\'s: foreign-pending-file', () => {
  const given = input('pass', ONE(), { [SCENARIO]: 'passed' });
  given.pendings[given.claims[0].manifest] = { kind: 'foreign' };
  expect(given, ['foreign-pending-file']);
});

test('two test files of one run claiming one manifest: bun-shared-manifest', () => {
  const given = input('twoOneFailing', [
    claim('twoOneFailing', 'claimed.test.js', 'one.ndjson', [THE_SCENARIO]),
    claim('twoOneFailing', 'ledger.test.js', 'one.ndjson', [LEDGER]),
  ], { [SCENARIO]: 'passed', [LEDGER.test]: 'failed' });
  expect(given, ['bun-shared-manifest']);
});

test('no report written: bun-report-missing', () => {
  const given = input('pass', ONE(), { [SCENARIO]: 'passed' });
  given.report = { ...given.report, text: null, after: null };
  expect(given, ['bun-report-missing']);
});

test('a report the project names, unchanged since before the check started Bun: bun-report-unchanged', () => {
  const given = input('pass', ONE(), { [SCENARIO]: 'passed' });
  given.report = { ...given.report, config: path.join(PROJECT, 'bunfig.toml'), before: given.report.after };
  expect(given, ['bun-report-unchanged']);
});

test('zero claims: nothing is judged and nothing placed (part B1, question 14)', () => {
  const given = input('between', [], {});
  const out = check.judge(given);
  assert.deepStrictEqual(out, { lines: [], place: [], withheld: false });
});

// Unit 40: before 1.5.0 Bun wrote no report where no test file registered a test; from 1.5.0 it writes one with no test.
test('zero claims, Bun ended with 0 and its report lists no test: bun-report-missing; with a failure code nothing is said', () => {
  assert.strictEqual(REPORTS.noTest.status, 0);
  assert.strictEqual(REPORTS.noTest.report !== null, BETWEEN_IN_REPORT);
  const out = expect(input('noTest', [], {}), ['bun-report-missing']);
  if (BETWEEN_IN_REPORT) assert.match(out.lines[0], /error\[bun-report-missing\]: the report of this run lists no test: no test file of the run registered one\./);
  assert.deepStrictEqual(check.judge(input('noTest', [], {}, { code: 1 })).lines, []);
});

// As before unit 40 (the hand-over, number 2 of its choices): with no claim, what the check cannot read it does not judge.
test('zero claims, Bun ended with 0 and its report cannot be read: nothing is said', () => {
  const given = input('pass', [], {}, { code: 0 });
  given.report = { ...given.report, text: '<testsuites>' };
  assert.deepStrictEqual(check.judge(given).lines, []);
});

test('several refusals at once are all printed, sorted', () => {
  const given = input('twoOneFailing', [
    claim('twoOneFailing', 'claimed.test.js', 'counter.ndjson', [THE_SCENARIO]),
    claim('twoOneFailing', 'ledger.test.js', 'ledger.ndjson', [LEDGER]),
  ], { [SCENARIO]: 'passed', [LEDGER.test]: 'passed' });
  given.pendings[given.claims[0].manifest] = { kind: 'none' };
  expect(given, ['bun-report-disagrees', 'unplaced-manifest']);
});
