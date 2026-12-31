// @ts-check
'use strict';
// test/bun-check.test.js -- the Bun check (unit 11) beyond its join (see
// test/bun-check-table.test.js): the arguments it refuses and the ones that
// make a run partial (part B1, questions 4, 5, 13), the report path a project
// configuration names (question 6), how the runner accepts the check's run
// (questions 1 to 3), and the life of the run folder (D118; question 2).
//
// The runs are real: fixtures/bun-check/drive.js makes each project in the
// system's temporary folder and starts Bun and the check there.
const test = require('node:test');
const assert = require('node:assert');
const check = require('../bun-check.js');
const { drive } = require('../fixtures/bun-check/client.js');

// --- The arguments -------------------------------------------------------------

/** @param {string[]} args */
const refusedArg = (args) => check.parseArguments(args).refused;

test('the arguments the check refuses, each with its reason and a fix that keeps a full run inside the check', () => {
  for (const arg of ['--watch', '--hot', '--reporter=junit', '--reporter-outfile=x.xml', '--dots', '--rerun-each=2',
    '--concurrent', '--bail', '--bail=2', '--cwd=sub', '--help', '-h', '--version', '-v', '--test-worker', '--config', '-c', '--',
    '--frobnicate', '-x', '--todo=yes']) {
    const r = refusedArg([arg]);
    assert.ok(r, `${arg} is refused`);
    assert.strictEqual(r.arg, JSON.stringify(arg));
    // Part A2 row 37: the fix never sends a full run around the check: a
    // fix that names bun test names a name filter (-t) or its help.
    if (r.fix.includes('bun test')) assert.match(r.fix, /-t |--help/, `${arg}: ${r.fix}`);
  }
  assert.match(refusedArg(['--watch'])?.fix ?? '', /^Use bun test --watch -t "<Feature> :: <Scenario>" while working: a filtered run is not a full run, so it needs no check\.$/);
  assert.match(refusedArg(['--timeout'])?.why ?? '', /with no value after it/);
});

test('the arguments the check passes on, and the ones that make a run partial (a name filter, test paths, a subset of files)', () => {
  for (const args of [[], ['--timeout=100'], ['--timeout', '100'], ['--parallel'], ['--parallel=2'], ['--isolate'], ['--randomize'],
    ['--seed=1'], ['--todo'], ['-u'], ['--coverage'], ['--retry=1'], ['--preload=./x.js'], ['--preload', './x.js'], ['--config=alt.toml'],
    ['--max-concurrency=2'], ['--no-orphans']]) {
    const r = check.parseArguments(args);
    assert.strictEqual(r.refused, null, args.join(' '));
    assert.strictEqual(r.partial, false, args.join(' '));
  }
  for (const args of [['-t', 'x'], ['-t=x'], ['--test-name-pattern=x'], ['--test-name-pattern', 'x'], ['test/a.test.js'],
    ['--parallel', 'test/'], ['--shard=1/2'], ['--changed'], ['--changed=main'], ['--path-ignore-patterns=x'], ['--only']]) {
    const r = check.parseArguments(args);
    assert.strictEqual(r.refused, null, args.join(' '));
    assert.strictEqual(r.partial, true, args.join(' '));
  }
  // The value of an option is not a test path.
  assert.strictEqual(check.parseArguments(['--timeout', '100']).partial, false);
  assert.strictEqual(check.parseArguments(['--config=alt.toml']).config, 'alt.toml');
});

// --- The report path a configuration names ----------------------------------------

test('every form of a report path Bun 1.4.4 reads is read; the others name none', () => {
  const forms = {
    '[test.reporter]\njunit = "reports/r.xml"\n': 'reports/r.xml',
    '[test]\nreporter.junit = "reports/r.xml"\n': 'reports/r.xml',
    '[test]\nreporter = { junit = "reports/r.xml" }\n': 'reports/r.xml',
    'test.reporter.junit = "reports/r.xml"\n': 'reports/r.xml',
    '[test.reporter]\n"junit" = "reports/r.xml"\n': 'reports/r.xml',
    "[test.reporter]\njunit = 'reports/r.xml' # a comment\n": 'reports/r.xml',
    '[ test . reporter ]\njunit = "a\\u0062c.xml"\n': 'abc.xml',
    '# no report\n[test]\npreload = [\n  "./a.js", # one\n  "./b.js",\n]\ncoverage = true\ntimeout = 5_000\n[install]\nexact = true\n': null,
    '[test.reporter]\ndots = true\n': null,
    '[run]\nshell = "bun"\n[test.reporter]\njunit = """r.xml"""\n': 'r.xml',
    'title = "x"\nwhen = 1979-05-27 07:32:00Z\n[define]\n"process.env.X" = "\'1\'"\n': null,
    '': null,
  };
  for (const [text, want] of Object.entries(forms)) assert.strictEqual(check.reportPathFromConfig(text), want, text);
});

test('a configuration the check cannot read is refused, never guessed', () => {
  for (const text of ['[test.reporter\njunit = "x"\n', '[test]\nreporter = "junit"\n', '[test.reporter]\njunit = 3\n',
    '[test.reporter]\njunit = "a"\njunit = "b"\n', '[test.reporter.junit]\npath = "x"\n', '[test]\nreporter = { junit = ["x"] }\n',
    '[test.reporter]\njunit = "x\n', 'key = "bad \\q escape"\n']) {
    assert.throws(() => check.reportPathFromConfig(text), check.ConfigError, text);
  }
});

// --- Runs ------------------------------------------------------------------------

// Each run starts Bun, and some start it several times: a time limit of its own on Bun.
const SLOW = { timeout: 120000 };
const COUNTER = 'Feature: counter\n  Scenario: the counter is saved\n    Given a bound step\n';
const LEDGER = 'Feature: ledger\n  Scenario: the ledger is closed\n    Given a bound step\n';
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
/**
 * A test file that runs one feature folder with a manifest; the folder's one
 * feature file is named after the folder, or counter.feature in "features".
 * @param {string} folder @param {string} manifest @param {string} [more] code after the call
 */
const suite = (folder, manifest, more = '') => "const path = require('node:path');\nconst gnt = require('$INDEX');\n"
  + `gnt.runFeatures(path.join(__dirname, ${JSON.stringify(folder)}), { ${folder === 'features' ? 'counter' : folder}: (reg) => { reg.define(/^a bound step$/, () => {}); } }, `
  + `{ manifest: path.join(__dirname, ${JSON.stringify(manifest)}) });\n${more}`;

test('a full run through the check: placed; a run of bun test alone: no-bun-check, the older manifest kept', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': suite('features', 'run-manifest.ndjson'), 'run-manifest.ndjson': SEED },
    actions: [{ do: 'bun' }, { do: 'check' }], read: ['run-manifest.ndjson'] });
  const [alone, checked] = r.results;
  assert.notStrictEqual(alone.status, 0, alone.out);
  assert.match(alone.out, /error\[no-bun-check\]: on Bun the manifest run-manifest\.ndjson is put in place only by the check that follows the tests, and this full run found no check: GNT_BUN_RUN is not set\. Run the tests through gnt-bun-test/);
  assert.strictEqual(alone.files['run-manifest.ndjson'], SEED);
  assert.deepStrictEqual(alone.tree, ['counter.test.js', 'features/counter.feature', 'run-manifest.ndjson'], 'without a check nothing is written (D130)');
  assert.strictEqual(checked.status, 0, checked.out);
  assert.match(String(checked.files['run-manifest.ndjson']), /"title":"the counter is saved","status":"passed"/);
  assert.deepStrictEqual(checked.tree, ['counter.test.js', 'features/counter.feature', 'run-manifest.ndjson']);
  assert.deepStrictEqual(checked.tmp, [], 'the run folder is removed');
});

// Unit 28b (the review's F7): every other test of the check runs it with the reporter's host variables empty
// (fixtures/child-env.js). A user's CI looks like this one: GITHUB_ACTIONS=true, CI=true, and no coding agent's
// variable, so Bun prints its annotation lines. The check reads Bun's report file, not that print: it places the
// manifest and ends with Bun's own code, 0 for a pass and 1 for a failing scenario.
test('under GitHub Actions (GITHUB_ACTIONS=true, CI=true, no agent variable) the check places the manifest and ends with Bun\'s code', SLOW, () => {
  const ON_CI = { GITHUB_ACTIONS: 'true', CI: 'true', CLAUDECODE: '', AGENT: '', REPL_ID: '' };
  const two = 'Feature: counter\n  Scenario: the counter is saved\n    Given a bound step\n  Scenario: the counter is shown\n    Given another step\n';
  /** @param {string} another the body of the second step */
  const testFile = (another) => "const path = require('node:path');\nconst gnt = require('$INDEX');\n"
    + `gnt.runFeatures(path.join(__dirname, 'features'), { counter: (reg) => { reg.define(/^a bound step$/, () => {}); reg.define(/^another step$/, () => { ${another} }); } }, `
    + "{ manifest: path.join(__dirname, 'run-manifest.ndjson') });\n";
  for (const [another, code, status] of /** @type {[string, number, string][]} */ ([['', 0, 'passed'], ["throw new Error('red');", 1, 'failed']])) {
    const [run] = drive({ files: { 'features/counter.feature': two, 'counter.test.js': testFile(another), 'run-manifest.ndjson': SEED },
      actions: [{ do: 'check', env: ON_CI }], read: ['run-manifest.ndjson', 'run-manifest.ndjson.pending'] }).results;
    assert.match(run.out, /^::group::/m, `Bun printed for GitHub Actions (the host variables reached it):\n${run.out}`);
    assert.doesNotMatch(run.out, /error\[[a-z0-9-]+\]/, run.out);
    assert.strictEqual(run.status, code, run.out);
    assert.strictEqual(run.files['run-manifest.ndjson'], '{"run-manifest":1}\n'
      + '{"file":"features/counter.feature","title":"the counter is saved","status":"passed"}\n'
      + `{"file":"features/counter.feature","title":"the counter is shown","status":"${status}"}\n`, run.out);
    assert.strictEqual(run.files['run-manifest.ndjson.pending'], null, 'the pending file is gone once placed');
  }
});

test('under --parallel each test file is accepted and each manifest placed (part B1, question 1)', SLOW, () => {
  const r = drive({ files: { 'counter/counter.feature': COUNTER, 'ledger/ledger.feature': LEDGER,
    'counter.test.js': suite('counter', 'counter/run-manifest.ndjson'), 'ledger.test.js': suite('ledger', 'ledger/run-manifest.ndjson') },
  actions: [{ do: 'check', args: ['--parallel=2', '--parallel-delay=0'] }], read: ['counter/run-manifest.ndjson', 'ledger/run-manifest.ndjson'] });
  const [run] = r.results;
  assert.strictEqual(run.status, 0, run.out);
  assert.match(String(run.files['counter/run-manifest.ndjson']), /the counter is saved/);
  assert.match(String(run.files['ledger/run-manifest.ndjson']), /the ledger is closed/);
});

test('a bun test that a test of a checked run starts inherits GNT_BUN_RUN and is not adopted: red with no-bun-check', SLOW, () => {
  // The nested project sits beside the checked one, so the outer run does not discover it.
  const nested = "const { test } = require('bun:test');\nconst { spawnSync } = require('node:child_process');\nconst fs = require('node:fs');\n"
    + "test('a nested bun test', () => {\n"
    + "  const env = { ...process.env }; delete env.NODE_TEST_CONTEXT;\n"
    + "  const viaBun = Bun.spawnSync(['bun', 'test'], { cwd: '$PROJECT/../nested', env }).exitCode;\n"
    + "  const r = spawnSync('bun', ['test'], { cwd: '$PROJECT/../nested', encoding: 'utf8' });\n"
    + "  fs.writeFileSync('$PROJECT/../nested.json', JSON.stringify({ inherited: !!process.env.GNT_BUN_RUN, viaBun, status: r.status, out: r.stdout + r.stderr }));\n"
    + '});\n';
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': suite('features', 'run-manifest.ndjson'), 'outer.test.js': nested,
    '../nested/features/counter.feature': COUNTER, '../nested/counter.test.js': suite('features', 'run-manifest.ndjson') },
  actions: [{ do: 'check' }], read: ['../nested.json', 'run-manifest.ndjson', '../nested/run-manifest.ndjson', '../nested/run-manifest.ndjson.pending'] });
  const [run] = r.results;
  assert.strictEqual(run.status, 0, run.out);
  const seen = JSON.parse(String(run.files['../nested.json']));
  assert.strictEqual(seen.inherited, true, 'the nested run inherits the variable');
  assert.notStrictEqual(seen.viaBun, 0, 'started by Bun.spawn: red');
  assert.notStrictEqual(seen.status, 0, seen.out);
  assert.match(seen.out, /error\[no-bun-check\]: .*GNT_BUN_RUN is not set, or does not name a check that is running\./);
  assert.strictEqual(run.files['../nested/run-manifest.ndjson'], null, 'the nested run placed nothing');
  assert.strictEqual(run.files['../nested/run-manifest.ndjson.pending'], null, 'and wrote no pending file under the outer run\'s id');
  assert.match(String(run.files['run-manifest.ndjson']), /the counter is saved/, 'the outer run is placed');
});

test('a preload of the project that clears GNT_BUN_RUN before the check\'s own: no-bun-check; one that clears it after: holds', SLOW, () => {
  const clear = "delete process.env.GNT_BUN_RUN;\n";
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': suite('features', 'run-manifest.ndjson'),
    'clear.js': clear, 'bunfig.toml': '[test]\npreload = ["./clear.js"]\n' },
  actions: [{ do: 'check' }, { do: 'remove', paths: ['bunfig.toml'] }, { do: 'check', args: ['--preload=./clear.js'] }], read: ['run-manifest.ndjson'] });
  const [before, after] = r.results;
  assert.notStrictEqual(before.status, 0, before.out);
  assert.match(before.out, /error\[no-bun-check\]: .*GNT_BUN_RUN is not set\. Run the tests through gnt-bun-test; if you did, a setup file or preload has cleared GNT_BUN_RUN from the environment\./);
  assert.strictEqual(before.files['run-manifest.ndjson'], null);
  assert.strictEqual(after.status, 0, after.out);
  assert.match(String(after.files['run-manifest.ndjson']), /the counter is saved/);
});

test('a refused argument: no test runs, the check ends with 1 and says why', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': suite('features', 'run-manifest.ndjson', "require('node:fs').writeFileSync(path.join(__dirname, 'ran'), '');\n") },
    actions: [{ do: 'check', args: ['--watch'] }, { do: 'check', args: ['--rerun-each=2'] }] });
  for (const run of r.results) {
    assert.strictEqual(run.status, 1, run.out);
    assert.match(run.out, /^gherkin-node-test: error\[bun-check-argument\]: gnt-bun-test was given "--[a-z-]+(=2)?", .* No test ran\. /m);
    assert.deepStrictEqual(run.tree, ['counter.test.js', 'features/counter.feature'], 'no test file was loaded (it would write the file "ran")');
  }
});

test('a partial run under the check (a name filter, a test path): green, nothing written, nothing placed', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': suite('features', 'run-manifest.ndjson'), 'run-manifest.ndjson': SEED },
    actions: [{ do: 'check', args: ['-t', 'the counter is saved'] }, { do: 'check', args: ['./counter.test.js'] }], read: ['run-manifest.ndjson'] });
  for (const run of r.results) {
    assert.strictEqual(run.status, 0, run.out);
    assert.strictEqual(run.files['run-manifest.ndjson'], SEED);
    assert.deepStrictEqual(run.tree, ['counter.test.js', 'features/counter.feature', 'run-manifest.ndjson']);
    assert.deepStrictEqual(run.tmp, []);
  }
});

test('the system\'s temporary folder inside the project: bun-start-failed, nothing runs', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': suite('features', 'run-manifest.ndjson'), 'tmp/.keep': '' },
    actions: [{ do: 'check', env: { TMPDIR: '$PROJECT/tmp', TEMP: '$PROJECT/tmp', TMP: '$PROJECT/tmp' } }] });
  const [run] = r.results;
  assert.strictEqual(run.status, 1, run.out);
  assert.match(run.out, /error\[bun-start-failed\]: the check could not start: the system's temporary folder .*[\\/]tmp is inside the project, and Bun's report must be kept outside it\. Point TMPDIR \(TEMP on Windows\) at a writable folder outside the project\./);
  assert.deepStrictEqual(run.tree, ['counter.test.js', 'features/counter.feature', 'tmp/.keep']);
});

test('a configuration the check cannot read: bun-start-failed, naming the file and the line', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': suite('features', 'run-manifest.ndjson'), 'bunfig.toml': '[test]\nreporter = "junit"\n' },
    actions: [{ do: 'check' }] });
  assert.strictEqual(r.results[0].status, 1);
  assert.match(r.results[0].out, /error\[bun-start-failed\]: the check could not start: it could not read where bunfig\.toml sends Bun's report: line 2: test\.reporter is not a table\. Write the report path in bunfig\.toml as \[test\.reporter\] junit = "<path>", or leave it out\./);
});

// The first review's F3: a setting of the project's Bun configuration that
// does what a refused argument does (measured on Bun 1.4.4: of concurrentTestGlob,
// concurrent, rerunEach, bail, reporter.dots, retry, randomize, onlyFailures,
// pathIgnorePatterns and maxConcurrency, only concurrentTestGlob changes how
// the tests of a run are run in a way the check refuses as an argument).
test('a configuration that runs the tests of a file at once (concurrentTestGlob) is refused, in each form', () => {
  for (const [text, line] of /** @type {[string, number][]} */ ([['[test]\nconcurrentTestGlob = "**/*.test.js"\n', 2],
    ['test.concurrentTestGlob = ["a.test.js"]\n', 1], ['[run]\nx = 1\n\n[test]\nconcurrentTestGlob = \'*.js\'\n', 5],
    ['test = { concurrentTestGlob = "x" }\n', 1], ['[test.concurrentTestGlob]\nx = 1\n', 1]])) {
    assert.deepStrictEqual(check.readBunConfig(text).refused, { key: 'test.concurrentTestGlob', line }, text);
  }
  assert.strictEqual(check.readBunConfig('[test]\nconcurrent = true\nrerunEach = 2\nbail = 1\n').refused, null);
  assert.strictEqual(check.readBunConfig('[run]\nconcurrentTestGlob = "x"\n').refused, null, 'only the test table\'s key');
});

test('a configuration that runs the tests of a file at once, or Bun options from BUN_OPTIONS: bun-check-argument, no test runs (the first review\'s F3, F4)', SLOW, () => {
  const files = { 'features/counter.feature': COUNTER, 'run-manifest.ndjson': SEED,
    'counter.test.js': suite('features', 'run-manifest.ndjson', "require('node:fs').writeFileSync(path.join(__dirname, 'ran'), '');\n") };
  const r = drive({ files, actions: [{ do: 'write', files: { 'bunfig.toml': '[test]\nconcurrentTestGlob = "**/*.test.js"\n' } }, { do: 'check' },
    { do: 'remove', paths: ['bunfig.toml'] }, { do: 'check', env: { BUN_OPTIONS: '--test-name-pattern=saved' } }], read: ['run-manifest.ndjson'] });
  const [glob, options] = r.results;
  for (const run of [glob, options]) {
    assert.strictEqual(run.status, 1, run.out);
    assert.strictEqual(run.files['run-manifest.ndjson'], SEED);
    assert.ok(!run.tree.includes('ran'), `no test file was loaded:\n${run.out}`);
    assert.deepStrictEqual(run.tmp, []);
  }
  assert.match(glob.out, /^gherkin-node-test: error\[bun-check-argument\]: gnt-bun-test was given "concurrentTestGlob" in bunfig\.toml \(line 2\), which runs the tests of a file at once, so the runner cannot tell which scenario was running when a failure came \(D18, D67\)\. No test ran\. Remove concurrentTestGlob from bunfig\.toml\.$/m);
  assert.match(options.out, /^gherkin-node-test: error\[bun-check-argument\]: gnt-bun-test was given BUN_OPTIONS="--test-name-pattern=saved", which Bun adds to the arguments of every bun command, so the check cannot tell whether the run is full or where Bun writes its report\. No test ran\. Unset BUN_OPTIONS for the check, and give the check its arguments on its command line\.$/m);
});

const STARTED = "const { test, afterAll } = require('bun:test');\nconst fs = require('node:fs');\n"
  + "test('a slow plain test', async () => { fs.writeFileSync('$PROJECT/started', ''); await new Promise((r) => setTimeout(r, 1500)); });\n";

// Unit 28 (the first CI run, Windows): there the run did not go on. Neither its file "finished" nor a pending file
// appeared in the 60 s the driver waits, and the earlier manifest was unchanged: the system ended Bun with the check
// that started it. Unit 28b (the review's F6): judged there by that known outcome, the safety a user relies on:
// the run did not finish, no pending file, the earlier manifest unchanged. The run folder is not judged there (not
// seen in the log). The driver waits its 60 s for "finished" before it reads, so the Windows branch takes about a
// minute. DECIDED IN THE FIX ROUND (unit 28b): one test with a branch rather than a second test skipped elsewhere,
// so the title and the DESIGN.md row that name it stay as they are. A question for the owner.
test('a check killed with SIGKILL while Bun runs: the run goes on, its pending file stays as its record, nothing is placed, and the run folder is left (a declared limit)', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'run-manifest.ndjson': SEED, 'a.test.js': STARTED,
    'counter.test.js': suite('features', 'run-manifest.ndjson', "require('bun:test').afterAll(() => { require('node:fs').writeFileSync(path.join(__dirname, 'finished'), ''); });\n") },
  actions: [{ do: 'check-killed' }], read: ['run-manifest.ndjson', 'run-manifest.ndjson.pending'] });
  const [run] = r.results;
  assert.strictEqual(run.files['run-manifest.ndjson'], SEED, run.out);
  if (process.platform === 'win32') {
    // The system ends Bun with its killed check: the run does not go on.
    assert.ok(!run.tree.includes('finished'), `the run went on after its check was killed:\n${run.out}`);
    assert.strictEqual(run.files['run-manifest.ndjson.pending'], null, run.out);
    return;
  }
  assert.ok(run.tree.includes('finished'), `the run did not go on:\n${run.out}`);
  assert.match(String(run.files['run-manifest.ndjson.pending']), /^\{"run-manifest-pending":1,"run":"[0-9a-f-]{36}","sha256":"[0-9a-f]{64}"\}\n\{"run-manifest":1\}\n/);
  assert.strictEqual(run.tmp.filter((n) => n.startsWith('gnt-bun-')).length, 1, `left: ${run.tmp}`);
});

test('a check stopped with SIGINT while Bun runs: Bun is stopped, nothing is placed, the run folder is removed, the check ends with 130', { ...SLOW, skip: process.platform === 'win32' ? 'Windows has no POSIX signals: SIGINT ends the process outright and no exit status of 130 is made (not judged here: no Windows host)' : false }, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'run-manifest.ndjson': SEED, 'a.test.js': STARTED,
    'counter.test.js': suite('features', 'run-manifest.ndjson') },
  actions: [{ do: 'check-killed', signal: 'SIGINT' }], read: ['run-manifest.ndjson'] });
  const [run] = r.results;
  assert.strictEqual(run.status, 130, run.out);
  assert.strictEqual(run.files['run-manifest.ndjson'], SEED);
  assert.deepStrictEqual(run.tmp, []);
});

// Held on Windows (D93, first review F6): the row links `node_modules/.bin/gnt-bun-test` to a .js file, which needs the link
// privilege and which Bun on Windows may not run as a bin; not judged there.
test('the documented way: "test": "gnt-bun-test" in package.json, run with bun run test, through the installed bin (part A6)', { ...SLOW, skip: process.platform === 'win32' ? 'symbolic links need a privilege on Windows, and a bare .js bin link is a POSIX form (not judged here: no Windows host)' : false }, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': suite('features', 'run-manifest.ndjson'),
    'package.json': JSON.stringify({ name: 'a-project', private: true, scripts: { test: 'gnt-bun-test' } }) },
  actions: [
    // The package as npm installs it: the package folder, and its bin linked into node_modules/.bin.
    { do: 'link', links: { 'node_modules/gherkin-node-test': '$ROOT', 'node_modules/.bin/gnt-bun-test': '../gherkin-node-test/bun-check.js' } },
    { do: 'bun run', args: ['test'] },
  ], read: ['run-manifest.ndjson'] });
  const [run] = r.results;
  assert.strictEqual(run.status, 0, run.out);
  assert.match(String(run.files['run-manifest.ndjson']), /"title":"the counter is saved","status":"passed"/);
  assert.deepStrictEqual(run.tmp, []);
});

test('a run the runner withheld (a timer still pending) and said why: the check adds no line of its own, places nothing, ends red', SLOW, () => {
  const pending = "const path = require('node:path');\nconst gnt = require('$INDEX');\n"
    + "gnt.runFeatures(path.join(__dirname, 'features'), { counter: (reg) => { reg.define(/^a bound step$/, () => { setTimeout(() => {}, 60000).unref(); }); } }, "
    + "{ manifest: path.join(__dirname, 'run-manifest.ndjson') });\n";
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': pending, 'run-manifest.ndjson': SEED },
    actions: [{ do: 'check' }], read: ['run-manifest.ndjson'] });
  const [run] = r.results;
  assert.notStrictEqual(run.status, 0, run.out);
  const lines = run.out.split('\n').filter((l) => /error\[[a-z-]+\]/.test(l) && !l.includes('    at '));
  assert.ok(lines.length > 0 && lines.every((l) => l.includes('error[pending-timer]')), `only the runner's own reason:\n${run.out}`);
  assert.strictEqual(run.files['run-manifest.ndjson'], SEED);
});

test('a failing check of the runner\'s own (an unused definition), no row failed: the check places nothing and says so, as Node does, and ends with Bun\'s 1', SLOW, () => {
  const unused = "const path = require('node:path');\nconst gnt = require('$INDEX');\n"
    + "gnt.runFeatures(path.join(__dirname, 'features'), { counter: (reg) => { reg.define(/^a bound step$/, () => {}); reg.define(/^an unused step$/, () => {}); } }, "
    + "{ manifest: path.join(__dirname, 'run-manifest.ndjson') });\n";
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': unused, 'run-manifest.ndjson': SEED },
    actions: [{ do: 'check' }], read: ['run-manifest.ndjson'] });
  const [run] = r.results;
  assert.strictEqual(run.status, 1, run.out);
  assert.match(run.out, /\(fail\) counter :: every definition has a consumer/);
  // D185 (unit 35): a red call places its manifest only if a row of it reads `failed`.
  assert.strictEqual(run.files['run-manifest.ndjson'], SEED);
  assert.match(run.out, /^gherkin-node-test: the manifest run-manifest\.ndjson was withheld: the run is red and no row of it reads failed\. /m);
});

// The first review's F1: work a passing scenario left behind fails while the
// next scenario runs, and that scenario then fails at its own step too. Bun
// pins the first failure (the left work's) on the running test and moves on;
// the scenario's own failure comes after, and the runner records the row
// `failed`. The row and the report both say "failed", but not the same
// failure: Node, which sees the left work fail outside a step, places no
// manifest (D28), so the check must not either (D82).
test('a failure Bun pins on a scenario that also failed at its own step, with another message: bun-report-disagrees, nothing placed', SLOW, () => {
  const feature = 'Feature: counter\n  Scenario: the counter is saved\n    Given a counter step\n'
    + '  Scenario: the counter is read\n    Given a counter step\n  Scenario: the counter is shown\n    Given a counter step\n';
  const steps = "let n = 0;\nconst sleep = (ms) => new Promise((r) => setTimeout(r, ms));\n"
    + "const counter = (reg) => { reg.define(/^a counter step$/, async () => {\n  n += 1;\n"
    + "  if (n === 1) setTimeout(() => { throw new Error('late work of the counter is saved'); }, 30);\n"
    + "  if (n === 2) { await sleep(150); throw new Error('the counter is read fails at its own step'); }\n"
    + "  if (n === 3) await sleep(400);\n}); };\n";
  const testFile = "const path = require('node:path');\nconst gnt = require('$INDEX');\n" + steps
    + "gnt.runFeatures(path.join(__dirname, 'features'), { counter }, { manifest: path.join(__dirname, 'run-manifest.ndjson') });\n";
  const r = drive({ files: { 'features/counter.feature': feature, 'counter.test.js': testFile, 'run-manifest.ndjson': SEED },
    actions: [{ do: 'check' }], read: ['run-manifest.ndjson', 'run-manifest.ndjson.pending'] });
  const [run] = r.results;
  // The runner recorded the scenario as failed at its own step ...
  assert.match(String(run.files['run-manifest.ndjson.pending']), /"title":"the counter is read","status":"failed"/, run.out);
  // ... Bun's report pinned the left work's failure on it, and the check says so.
  assert.strictEqual(run.status, 1, run.out);
  assert.match(run.out, /error\[bun-report-disagrees\]: the report shows a failure for "counter :: the counter is read" in counter\.test\.js with the message "late work of the counter is saved", and the runner recorded that scenario failing with "the counter is read fails at its own step"\. /);
  assert.strictEqual(run.files['run-manifest.ndjson'], SEED, 'no manifest is placed (D28, D82)');
  assert.deepStrictEqual(run.tmp, []);
});

// The rule behind F1's comparison, against Bun itself: where the runner
// records a failure's message (bunFailureMessage), Bun's report shows that
// message exactly; where it records null, the case is one Bun rewrites.
test('the message the runner records for a failure is the one Bun\'s report shows, for every case it records', SLOW, () => {
  const cases = "const { test, expect } = require('bun:test');\nconst assert = require('node:assert');\nconst fs = require('node:fs');\n"
    + "const { bunCheck } = require('$INDEX');\n"
    + 'const cases = {\n'
    + "  plain: () => { throw new Error('plain'); },\n"
    + "  lines: () => { throw new Error('line one\\nline two\\r\\nthree\\tTab \"<&\\'>\"'); },\n"
    + "  long: () => { throw new Error('x'.repeat(20000)); },\n"
    + "  typed: () => { throw new TypeError('typed'); },\n"
    + "  assert: () => { assert.deepStrictEqual({ a: 1, b: [1, 2] }, { a: 2, b: [1, 3] }); },\n"
    + '  expect: () => { expect({ a: 1 }).toEqual({ a: 2 }); },\n'
    + "  control: () => { throw new Error('nul\\u0000esc\\u001b[31m'); },\n"
    + "  lone: () => { throw new Error('lone \\ud800'); },\n"
    + "  empty: () => { throw new Error(''); },\n"
    + "  aggregate: () => { throw new AggregateError([new Error('a')], 'agg'); },\n"
    + "  string: () => { throw 'a string'; },\n"
    + '  object: () => { throw { a: 1 }; },\n'
    + '};\nconst recorded = {};\n'
    + "for (const [k, f] of Object.entries(cases)) test(k, () => { try { f(); } catch (e) { recorded[k] = bunCheck.bunFailureMessage(e);"
    + " fs.writeFileSync('$PROJECT/../recorded.json', JSON.stringify(recorded)); throw e; } });\n";
  const r = drive({ files: { 'cases.test.js': cases }, actions: [{ do: 'report' }], read: ['../recorded.json'] });
  const [run] = r.results;
  const recorded = JSON.parse(String(run.files['../recorded.json']));
  const shown = Object.fromEntries(check.parseJunit(String(run.report)).map((c) => [c.name, c]));
  assert.strictEqual(Object.keys(recorded).length, 12, run.out);
  for (const [k, message] of Object.entries(recorded)) {
    assert.strictEqual(shown[k].result, 'failure', k);
    if (message !== null) assert.strictEqual(shown[k].message ?? '', message, k);
  }
  // Every case Bun shows as thrown is recorded; the ones it rewrites are null.
  // The second read's F1-1: an empty message is recorded as '' (Bun shows
  // none), not as the null that means "cannot tell".
  assert.strictEqual(recorded.empty, '');
  assert.deepStrictEqual(Object.entries(recorded).filter(([, m]) => m === null).map(([k]) => k).sort(),
    ['aggregate', 'control', 'lone', 'object', 'string']);
});

// --- The second read's findings (unit 11) -------------------------------------------

test('second read F1-1: a scenario that fails with an empty message, beside another failure that lands on it: bun-report-disagrees, the older manifest kept', SLOW, () => {
  const steps = "const path = require('node:path');\nconst gnt = require('$INDEX');\n"
    + "gnt.runFeatures(path.join(__dirname, 'features'), { counter: (reg) => {\n"
    + "  reg.define(/^step 1$/, () => { setTimeout(() => { throw new Error('late work of first'); }, 30); });\n"
    + "  reg.define(/^step 2$/, async () => { await new Promise((r) => setTimeout(r, 150)); throw new Error(); });\n"
    + "  reg.define(/^step 3$/, async () => { await new Promise((r) => setTimeout(r, 400)); });\n"
    + "} }, { manifest: path.join(__dirname, 'run-manifest.ndjson') });\n";
  const feature = 'Feature: counter\n  Scenario: first\n    Given step 1\n  Scenario: second\n    Given step 2\n  Scenario: third\n    Given step 3\n';
  const r = drive({ files: { 'features/counter.feature': feature, 'counter.test.js': steps, 'run-manifest.ndjson': SEED },
    actions: [{ do: 'check' }], read: ['run-manifest.ndjson'] });
  const [run] = r.results;
  assert.notStrictEqual(run.status, 0, run.out);
  assert.match(run.out, /error\[bun-report-disagrees\]: the report shows a failure for "counter :: second" in counter\.test\.js with the message "late work of first", and the runner recorded that scenario failing with ""/);
  assert.strictEqual(run.files['run-manifest.ndjson'], SEED);
});

test('second read 1.1 to 1.3, 1.5: CRLF after a multi-line quote, a byte-order mark, a table under test.reporter that is not junit, a code point out of range', () => {
  assert.strictEqual(check.reportPathFromConfig('[test.reporter]\r\njunit = """\r\nreports/r.xml"""\r\n'), 'reports/r.xml');
  assert.strictEqual(check.reportPathFromConfig("[test.reporter]\r\njunit = '''\r\nreports/r.xml'''\r\n"), 'reports/r.xml');
  assert.strictEqual(check.reportPathFromConfig('\uFEFF[test.reporter]\njunit = "r.xml"\n'), 'r.xml');
  assert.strictEqual(check.reportPathFromConfig('\uFEFF[test]\ntimeout = 5000\n'), null);
  assert.strictEqual(check.reportPathFromConfig('[test.reporter]\njunit = "r.xml"\n[test.reporter.other]\nx = 1\n'), 'r.xml');
  assert.throws(() => check.reportPathFromConfig('[test.reporter.junit]\npath = "x"\n'), check.ConfigError);
  for (const text of ['x = "\\U00110000"\n', 'x = "\\ud800"\n']) assert.throws(() => check.reportPathFromConfig(text), check.ConfigError, text);
});

test('second read 1.4: an empty --config=, a report path that is empty or a folder: a named refusal, never a stack trace', SLOW, () => {
  const r = drive({ files: { 'features/counter.feature': COUNTER, 'counter.test.js': suite('features', 'run-manifest.ndjson'), 'reports/.keep': '' },
    actions: [{ do: 'check', args: ['--config='] }, { do: 'write', files: { 'bunfig.toml': '[test.reporter]\njunit = ""\n' } }, { do: 'check' },
      { do: 'write', files: { 'bunfig.toml': '[test.reporter]\njunit = "reports"\n' } }, { do: 'check' }], read: ['run-manifest.ndjson'] });
  const [empty, none, folder] = r.results;
  assert.match(empty.out, /error\[bun-check-argument\]: gnt-bun-test was given "--config=", with no value after it/, empty.out);
  assert.match(none.out, /error\[bun-report-missing\]/, none.out);
  assert.match(folder.out, /error\[bun-report-missing\]/, folder.out);
  for (const run of r.results) {
    assert.notStrictEqual(run.status, 0);
    assert.doesNotMatch(run.out, /\n\s+at /, run.out);
    assert.strictEqual(run.files['run-manifest.ndjson'], null);
  }
});

test('second read 8.4: a temporary folder inside the project whose name begins with two dots is inside it', () => {
  // The folders are made by a node process of its own: the Deno lane may write only inside the repository.
  const script = "const fs = require('node:fs'), os = require('node:os'), path = require('node:path');\n"
    + `const { isInside } = require(${JSON.stringify(require.resolve('../bun-check.js'))});\n`
    + "const base = fs.mkdtempSync(path.join(os.tmpdir(), 'gnt-inside-'));\n"
    + "try { fs.mkdirSync(path.join(base, '..tmp')); fs.mkdirSync(path.join(base, 'sibling'));\n"
    + "  console.log(JSON.stringify([isInside(path.join(base, '..tmp'), base), isInside(path.join(base, 'sibling'), base), isInside(base, path.join(base, 'sibling'))]));\n"
    + "} finally { fs.rmSync(base, { recursive: true, force: true }); }\n";
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = require('node:child_process').spawnSync('node', ['-e', script], { encoding: 'utf8', env });
  assert.strictEqual(r.status, 0, r.stderr);
  assert.deepStrictEqual(JSON.parse(r.stdout), [true, true, false]);
});
