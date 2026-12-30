// @ts-check
'use strict';
// Unit 18, stage 2 (D163, D151): on vitest with the reporter, a manifest is placed once the WHOLE run has ended (the
// reporter's exit hook), not at the hook that tells the run's end (`onTestRunEnd`): a failure that vitest learns of
// after that hook (a worker's error that arrives late) withholds it, the run is red, an older manifest stays and no
// pending file is left. Measured: a worker that throws after its test file ended is gone before vitest's pool ends the
// run, so on an idle machine the late error is lost with it; the window is the few milliseconds under load. This
// file builds the late failure by construction: a reporter that extends the runner's and, after the runner's own
// onTestRunEnd, hands vitest an unhandled error through the same channel a worker's error takes (`state.catchError`,
// what `onUnhandledError` of the worker's rpc calls). It does not depend on load.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { runCase, writeCase, ROOT } = require('../fixtures/needs/spawn');

const MANIFEST = 'features/run-manifest.ndjson';
const PENDING = `${MANIFEST}.pending`;
const OLD = '{"run-manifest":1}\n{"file":"old.feature","title":"an older account","status":"passed"}\n';
const REPORTER = JSON.stringify(`${ROOT}/vitest-reporter.mjs`);
const LATE = `import Base from ${REPORTER};
export default class Late extends Base {
  async onTestRunEnd(...args) {
    await super.onTestRunEnd(...args);
    this.vitest.state.catchError({ name: 'Error', message: 'late failure' }, 'Unhandled Error');
  }
}
`;
const FEATURE = 'Feature: Last\n  Scenario: the last scenario\n    Given a thing\n';
const CALL = `runFeatures('features', { last: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: ${JSON.stringify(MANIFEST)} });\n`;
const LIMIT = { timeout: 280000 };

/** @param {Record<string, any>} more */
const kase = (more) => ({ features: { 'last.feature': FEATURE }, files: { [MANIFEST]: OLD, 'late-reporter.mjs': LATE }, body: CALL, read: [MANIFEST, PENDING], ...more });

test('vitest: a failure that lands after the run-end hook withholds the manifest, the older one stays, no pending file', LIMIT, () => {
  const r = runCase('vitest', kase({ reporter: 'late-reporter.mjs' }));
  assert.ok(r.status !== 0 && r.status !== null, `must be red:\n${r.out}`);
  assert.strictEqual(r.read[MANIFEST], OLD, `the older manifest stays byte for byte:\n${r.out}`);
  assert.strictEqual(r.read[PENDING], null, `no pending file is left:\n${r.out}`);
  assert.match(r.out, /error\[failure-outside-step\]: .*late failure.*features\/run-manifest\.ndjson/s, r.out);
});

test('vitest: the same run without the late failure places its manifest at the end of the run (control)', LIMIT, () => {
  const r = runCase('vitest', kase({ files: { [MANIFEST]: OLD } }));
  assert.strictEqual(r.status, 0, r.out);
  assert.match(String(r.read[MANIFEST]), /the last scenario/, r.out);
  assert.strictEqual(r.read[PENDING], null, r.out);
});

// Fix round after the first review (F1, F3, F4, F7). The real door of a failure after the run's end hook: a global setup
// whose teardown fails runs inside vitest's own close, after onTestRunEnd and before the process ends, with no injection.
// `exitcode` alone is the exit-code half of the late-failure test (the error count does not move); `throw` is vitest's own
// failure of the close.
const teardown = (body) => ({ 'teardown.mjs': `export default function setup() { return () => { ${body} }; }\n` });

for (const [name, body] of [['sets the exit code', 'process.exitCode = 1;'], ['throws', "throw new Error('the guard tripped');"],
  ['sets the exit code and throws', "process.exitCode = 1; throw new Error('the guard tripped');"]]) {
  test(`vitest: a global setup whose teardown ${name} after the run withholds the manifest, named, the older one stays`, LIMIT, () => {
    const r = runCase('vitest', kase({ files: { [MANIFEST]: OLD, ...teardown(body) }, globalSetup: 'teardown.mjs' }));
    assert.ok(r.status !== 0 && r.status !== null, `must be red:\n${r.out}`);
    assert.strictEqual(r.read[MANIFEST], OLD, `the older manifest stays byte for byte:\n${r.out}`);
    assert.strictEqual(r.read[PENDING], null, `no pending file is left:\n${r.out}`);
    // F7 (D166): the withheld line has a name, the one of a failure that came through no step
    assert.match(r.out, /error\[failure-outside-step\]: .*features\/run-manifest\.ndjson was withheld/s, r.out);
    assert.doesNotMatch(r.out, /after its judgement/, r.out);
  });
}

test('vitest: a global setup whose teardown does nothing places the manifest (control)', LIMIT, () => {
  const r = runCase('vitest', kase({ files: { [MANIFEST]: OLD, ...teardown('') }, globalSetup: 'teardown.mjs' }));
  assert.strictEqual(r.status, 0, r.out);
  assert.match(String(r.read[MANIFEST]), /the last scenario/, r.out);
});

test('vitest: a problem of one directory (the reporter\'s own red) withholds that directory only; the clean directory places (F1)', LIMIT, () => {
  // The path as a string of JavaScript (JSON.stringify): a Windows path holds backslashes.
  const needs = `const { need } = require(${JSON.stringify(`${ROOT}/index.js`)});\n`;
  const r = runCase('vitest', {
    features: {},
    files: {
      'a/features/a.feature': 'Feature: A\n  Scenario: a one\n    Given a thing\n', 'b/features/b.feature': 'Feature: B\n  Scenario: b one\n    Given a thing\n',
      'a/run-manifest.ndjson': OLD, 'b/run-manifest.ndjson': OLD,
      // the needs declare "sandbox" and no scenario of a/ uses it: the reporter's own `unused-need` for the shard directory a/
      'needs.cjs': needs + `module.exports = [ need('sandbox', 'a sandbox to run in', () => true) ];\n`,
    },
    body: '',
    entries: {
      a: `runFeatures('a/features', { a: (reg) => { reg.define(/^a thing$/, () => {}); } }, { only: ['a'], needs: require('./needs.cjs'), manifest: 'a/run-manifest.ndjson' });\n`,
      b: `runFeatures('b/features', { b: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: 'b/run-manifest.ndjson' });\n`,
    },
    read: ['a/run-manifest.ndjson', 'b/run-manifest.ndjson'],
  });
  assert.ok(r.status !== 0 && r.status !== null, `must be red (unused-need):\n${r.out}`);
  assert.match(r.out, /error\[unused-need\]/, r.out);
  assert.strictEqual(r.read['a/run-manifest.ndjson'], OLD, `a/ keeps its older manifest:\n${r.out}`);
  assert.match(String(r.read['b/run-manifest.ndjson']), /b one/, `b/ is placed:\n${r.out}`);
  assert.doesNotMatch(r.out, /withheld/, r.out);
});

// Second read of unit 18, 1.3: a late failure names the manifests that WAITED (and are withheld by it), not a directory that
// was already withheld by its own problem (unused-need): that one's line is the first, and it stays the only one.
test('vitest: a late failure does not name a directory that its own problem had already withheld', LIMIT, () => {
  const needs = `const { need } = require(${JSON.stringify(`${ROOT}/index.js`)});\nmodule.exports = [ need('sandbox', 'a sandbox to run in', () => true) ];\n`;
  const r = runCase('vitest', {
    features: {},
    reporter: 'late-reporter.mjs',
    files: {
      'late-reporter.mjs': LATE, 'needs.cjs': needs,
      'a/features/a.feature': 'Feature: A\n  Scenario: a one\n    Given a thing\n', 'b/features/b.feature': 'Feature: B\n  Scenario: b one\n    Given a thing\n',
      'a/run-manifest.ndjson': OLD, 'b/run-manifest.ndjson': OLD,
    },
    body: '',
    entries: {
      a: `runFeatures('a/features', { a: (reg) => { reg.define(/^a thing$/, () => {}); } }, { only: ['a'], needs: require('./needs.cjs'), manifest: 'a/run-manifest.ndjson' });\n`,
      b: `runFeatures('b/features', { b: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: 'b/run-manifest.ndjson' });\n`,
    },
    read: ['a/run-manifest.ndjson', 'b/run-manifest.ndjson'],
  });
  assert.ok(r.status !== 0 && r.status !== null, `must be red:\n${r.out}`);
  assert.strictEqual(r.read['a/run-manifest.ndjson'], OLD, r.out);
  assert.strictEqual(r.read['b/run-manifest.ndjson'], OLD, `b/ is withheld by the late failure:\n${r.out}`);
  assert.match(r.out, /late failure.*b\/run-manifest\.ndjson was withheld/s, r.out);
  assert.doesNotMatch(r.out, /late failure[^\n]*a\/run-manifest\.ndjson was withheld/, `a/ was withheld by its own problem, not by the late failure:\n${r.out}`);
});

// Unit 32, gate question 14 (D134: "the run is red and says why its manifest was not placed"; D28: one line, withheld and why). A
// withheld run whose pending file cannot be removed (its folder may no longer be written) still prints its line for every
// manifest, removes the other pending file and its own temporary folder; the file that stays is replaced by the next run (D132).
/**
 * Why a folder cannot be closed by its mode here, or false. Tried, not asked of `process.getuid`: on Deno that needs a permission the
 * lane does not grant, and its throw while the file loads lost the two tests below with no red.
 */
const NO_READ_ONLY = process.platform === 'win32' ? 'a folder is not made read-only by its mode on Windows' : (() => {
  const probe = path.join(ROOT, 'fixtures', '.manifest-out', `read-only-${process.pid}`);
  fs.mkdirSync(probe, { recursive: true });
  try {
    fs.chmodSync(probe, 0o555);
    fs.writeFileSync(path.join(probe, 'written'), '');
    return 'this user (root) may write a read-only folder';
  } catch { return false; } finally {
    fs.chmodSync(probe, 0o755);
    fs.rmSync(probe, { recursive: true, force: true });
  }
})();
/** A whole-directory call over `<d>/features`, which asks for `<d>/run-manifest.ndjson`. @param {string} d */
const callOver = (d) => `runFeatures('${d}/features', { ${d}: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: '${d}/run-manifest.ndjson' });\n`;
/** The feature file of that call. @param {string} d */
const fileOf = (d) => ({ [`${d}/features/${d}.feature`]: `Feature: ${d}\n  Scenario: ${d} one\n    Given a thing\n` });
/** The withheld line that names the manifest at `f`. @param {string} f */
const withheld = (f) => new RegExp(`error\\[failure-outside-step\\]: [^\\n]* ${f} was withheld`);

/** One real vitest run in the folder of a case that is kept, with its own temporary folder `tmp`. @param {string} dir @param {string[]} [args] @param {Record<string, string>} [more] */
function vitestIn(dir, args = [], more = {}) {
  const env = { ...process.env, NO_COLOR: '1', TMPDIR: path.join(dir, 'tmp'), ...more };
  for (const k of ['NODE_TEST_CONTEXT', 'NODE_OPTIONS', 'GNT_SHARD_DIR']) delete env[k];
  const r = spawnSync('node', [path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--config', 'vitest.config.mjs', ...args], { cwd: dir, encoding: 'utf8', env, timeout: 120000 });
  return { status: r.status, out: r.stdout + r.stderr };
}

for (const [name, reporter, body] of [['an exit code set by a global teardown', undefined, 'process.exitCode = 1;'], ['a late unhandled error', 'late-reporter.mjs', '']]) {
  test(`vitest: a run withheld by ${name}, one of whose pending files cannot be removed, still names every manifest and leaves nothing else behind`, { ...LIMIT, skip: NO_READ_ONLY }, () => {
    const { dir } = writeCase('vitest', {
      files: { ...fileOf('a'), ...fileOf('b'), 'a/run-manifest.ndjson': OLD, 'b/run-manifest.ndjson': OLD, 'tmp/keep': '', 'late-reporter.mjs': LATE,
        ...teardown(`if (process.env.HELD) { process.getBuiltinModule('node:fs').chmodSync(process.env.HELD, 0o555); ${body} }`) },
      body: callOver('a') + callOver('b'), globalSetup: 'teardown.mjs', reporter,
    });
    const read = (/** @type {string} */ f) => fs.readFileSync(path.join(dir, f), 'utf8');
    const pending = () => ['a', 'b'].filter((d) => fs.existsSync(path.join(dir, d, 'run-manifest.ndjson.pending')));
    try {
      // Each folder in turn. The reporter takes the manifests in the order of its claims' hashed names, which is the same in both runs
      // of one folder: so in one of the two runs the pending file that cannot be removed is the first, and the other one waits after it.
      for (const held of ['a', 'b']) {
        const r = vitestIn(dir, [], { HELD: held });
        fs.chmodSync(path.join(dir, held), 0o755);
        assert.ok(r.status !== 0 && r.status !== null, `must be red:\n${r.out}`);
        for (const d of ['a', 'b']) {
          assert.match(r.out, withheld(`${d}/run-manifest\\.ndjson`), r.out);
          assert.strictEqual(read(`${d}/run-manifest.ndjson`), OLD, `the older manifest of ${d}/ stays:\n${r.out}`);
        }
        assert.doesNotMatch(r.out, /EACCES/, `no raw stack in place of the lines:\n${r.out}`);
        assert.deepStrictEqual(pending(), [held], `only the pending file that cannot be removed stays (${held}/ held):\n${r.out}`);
        assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'tmp')).filter((n) => n.startsWith('gnt-')), [], 'the reporter\'s temporary folder is removed');
      }
      const later = vitestIn(dir, ['--reporter=default', `--reporter=${path.join(ROOT, 'vitest-reporter.mjs')}`]);
      assert.strictEqual(later.status, 0, later.out);
      assert.match(read('b/run-manifest.ndjson'), /b one/, later.out);
      assert.deepStrictEqual(pending(), [], 'the next run replaces the pending file that stayed');
    } finally {
      for (const d of ['a', 'b']) fs.chmodSync(path.join(dir, d), 0o755);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
}

// D28, D134, for a manifest path that is a link: its pending file waits beside the real file, and the line names the path the call gave.
const NO_LINK = process.platform === 'win32' ? 'a symbolic link needs a right Windows does not give by default'
  : /** @type {any} */ (globalThis).Deno?.version?.deno ? 'symlinks on Deno' : false;
test('vitest: a late unhandled error names every manifest it withholds, one whose path is a symbolic link too', { ...LIMIT, skip: NO_LINK }, () => {
  const { dir } = writeCase('vitest', {
    files: { ...fileOf('a'), ...fileOf('b'), 'real/a.ndjson': OLD, 'b/run-manifest.ndjson': OLD, 'tmp/keep': '', 'late-reporter.mjs': LATE },
    body: callOver('a') + callOver('b'), reporter: 'late-reporter.mjs',
  });
  const link = path.join(dir, 'a', 'run-manifest.ndjson');
  fs.symlinkSync(path.join('..', 'real', 'a.ndjson'), link);
  try {
    const r = vitestIn(dir);
    assert.ok(r.status !== 0 && r.status !== null, `must be red:\n${r.out}`);
    for (const d of ['a', 'b']) assert.match(r.out, withheld(`${d}/run-manifest\\.ndjson`), r.out);
    assert.strictEqual(r.out.split('error[failure-outside-step]').length - 1, 2, `one line for each manifest:\n${r.out}`);
    assert.ok(fs.lstatSync(link).isSymbolicLink(), 'the link is kept');
    assert.strictEqual(fs.readFileSync(link, 'utf8'), OLD, r.out);
    assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'real')), ['a.ndjson'], 'no pending file is left beside the real file');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
