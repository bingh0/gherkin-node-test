// @ts-check
'use strict';
// Steps for the Bun check's scenarios of
// scope/0.13/features/manifest-integrity.feature (unit 11: D27, D82, D83, D94,
// D118, D129, D130, D131, D132). Required by manifest-integrity.steps.js,
// whose definer they extend; the steps both files share (an earlier manifest
// on disk, the codes, "the earlier manifest unchanged") read `w.runs`.
//
// Every run is real: fixtures/bun-check/drive.js makes the project in the
// system's temporary folder (a full run discovers its test files, which must
// therefore carry names Bun's discovery matches and must not sit in this
// repository) and starts `bun test` or the check (`bun bun-check.js`, the
// command gnt-bun-test) there, with a TMPDIR of its own, so that what the check
// leaves in the temporary folder can be seen. The test file of the project
// writes, at its end (an end hook registered after the runner's call), what
// a reader then finds: the manifest, the pending file and GNT_BUN_RUN.
const assert = require('node:assert');
const path = require('node:path');
const { drive } = require('../../fixtures/bun-check/client.js');
const { NODE_TEST, childBunIs } = require('../../fixtures/child-env');

const MANIFEST = 'run-manifest.ndjson';
const PENDING = `${MANIFEST}.pending`;
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const OLD_REPORT = '<?xml version="1.0" encoding="UTF-8"?>\n<testsuites name="an older run"></testsuites>\n';

// What each sentence of the generated feature files does.
const SENTENCES = /** @type {Record<string, string>} */ ({
  'a bound step': '() => {}',
  'the outcome is visible': '() => {}',
  'a step that fails': "() => { throw new Error('red, as the row says'); }",
  // D94 inside one file: work an earlier scenario leaves fails while a later one waits.
  'a step that leaves work behind': "() => { setTimeout(() => { throw new Error('work left behind'); }, 30); }",
  // Bun fails the test that is running when such work fails and goes on to
  // the next at once; the body of the test it cut off goes on and resolves
  // while the next one waits, so the runner records it (passed).
  'a step that waits a little': 'async () => { await new Promise((r) => setTimeout(r, 100)); }',
  'a step that waits': 'async () => { await new Promise((r) => setTimeout(r, 300)); }',
  // D94 across test files: Bun's order of files is its own, so the scenario
  // that runs first leaves the work and the one that runs second waits.
  // Unit 28 (the first CI run, Windows): the work was a timer of 30 ms, which there came due before the second file's
  // scenario began (Bun printed it as an "Unhandled error between tests", and failed no scenario). The work now waits
  // for the second scenario, however long the host takes to start it: it looks every 5 ms, and fails once that
  // scenario says it runs, which then goes on waiting 300 ms.
  'a step that leaves work or waits': 'async () => { if (globalThis.leftBehind === undefined) { globalThis.leftBehind = { running: false }; '
    + "const look = () => { setTimeout(() => { if (globalThis.leftBehind.running) throw new Error('work left by an earlier test file'); look(); }, 5); }; look(); } "
    + 'else { globalThis.leftBehind.running = true; await new Promise((r) => setTimeout(r, 300)); } }',
});
const FEATURES = /** @type {Record<string, string>} */ ({
  passing: 'Feature: counter\n  Scenario: the counter is shown\n    Given a bound step\n'
    + '  Scenario: the counter is saved\n    Given a bound step\n    Then the outcome is visible\n',
  failing: 'Feature: counter\n  Scenario: the counter is shown\n    Given a bound step\n'
    + '  Scenario: the counter is saved\n    Given a step that fails\n',
  leftover: 'Feature: counter\n  Scenario: the counter is reset\n    Given a step that leaves work behind\n'
    + '  Scenario: the counter is saved\n    Given a step that waits a little\n    Then the outcome is visible\n'
    + '  Scenario: the counter is shown\n    Given a step that waits\n',
});

/** A definer for a feature's text: only its sentences (an unused one is refused). @param {string} feature */
const definer = (feature) => `(reg) => { ${Object.entries(SENTENCES).filter(([s]) => feature.includes(`${s}\n`))
  .map(([s, body]) => `reg.define(/^${s}$/, ${body});`).join(' ')} }`;

/**
 * A test file that runs one feature folder and, at its end, writes what a
 * reader finds into observed-<name>.json.
 * @param {{ name: string, folder: string, feature: string, manifest: string | null, more?: string }} o
 */
function testFile(o) {
  const m = o.manifest === null ? 'null' : `path.join(__dirname, ${JSON.stringify(o.manifest)})`;
  return "const path = require('node:path');\nconst fs = require('node:fs');\nconst gnt = require('$INDEX');\n"
    + `const M = ${m};\n`
    + `gnt.runFeatures(path.join(__dirname, ${JSON.stringify(o.folder)}), { ${path.basename(o.feature, '.feature')}: ${definer(o.featureText)} }`
    + `${o.manifest === null ? '' : ', { manifest: M }'});\n`
    + 'const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null);\n'
    + "require('bun:test').afterAll(() => {\n"
    + `  fs.writeFileSync(path.join(__dirname, ${JSON.stringify(`observed-${o.name}.json`)}), JSON.stringify({ run: process.env.GNT_BUN_RUN ?? null, `
    + "manifest: M && read(M), pending: M && read(M + '.pending') }));\n"
    + `${o.more ?? ''}});\n`;
}

/**
 * The project of a scenario. `world.bun`: { feature, more, extra, config,
 * seedReport, manifest } as the Givens set them.
 * @param {any} b
 * @returns {Record<string, string>}
 */
function projectFiles(b) {
  const featureText = FEATURES[b.feature ?? 'passing'];
  /** @type {Record<string, string>} */
  const files = {
    'features/counter.feature': featureText,
    'counter.test.js': testFile({ name: 'counter', folder: 'features', feature: 'counter.feature', featureText,
      manifest: b.manifest === false ? null : MANIFEST, more: b.more }),
    ...(b.extra ?? {}),
  };
  if (b.seed) files[MANIFEST] = SEED;
  if (b.config) files['bunfig.toml'] = b.config;
  if (b.seedReport) files['reports/bun-report'] = OLD_REPORT;
  return files;
}
// The node entry of the same project, for "what Node writes" (passed by path).
const NODE_ENTRY = "const path = require('node:path');\nconst gnt = require('$INDEX');\n"
  + `gnt.runFeatures(path.join(__dirname, 'features'), { counter: ${definer(FEATURES.passing)} }, { manifest: path.join(__dirname, ${JSON.stringify(MANIFEST)}) });\n`;

// A plain test file whose top-level rejection ends Bun with 1 (r2): a failure between tests. Before Bun 1.5.0 it takes
// the file out of Bun's report; from 1.5.0 the report shows the failure, and the line names the file (unit 40).
const BETWEEN = { 'between.test.js': "const { test } = require('bun:test');\ntest('a plain test', () => {});\nPromise.reject(new Error('a failure between tests'));\n" };
// A plain test that fails: a failure no pending file explains.
const PLAIN_FAILS = { 'plain.test.js': "const { test } = require('bun:test');\ntest('a plain test', () => { throw new Error('a plain failure'); });\n" };

/** @param {any} r the driver's result @param {string} [name] */
const observed = (r, name = 'counter') => {
  const t = r.files[`observed-${name}.json`];
  assert.ok(t, `the test file ${name} wrote what it saw:\n${r.out}`);
  return JSON.parse(t);
};
/** The run id in GNT_BUN_RUN. @param {string} value */
const runIdOf = (value) => value.slice(0, value.indexOf(':'));
/** @param {string[]} tree */
const own = (tree) => tree.filter((f) => !f.startsWith('observed-'));
const MARK = /^\{"run-manifest-pending":1,"run":"([0-9a-f-]{36})","sha256":"([0-9a-f]{64})"\}\n/;

/**
 * Run the scenario's project: `actions` of the driver, reading the manifest,
 * the pending file, the configured report and what each test file observed.
 * @param {any} w @param {any[]} actions @param {string[]} [more] more files to read
 */
function runBun(w, actions, more = []) {
  const b = w.bun ?? {};
  const r = drive({ files: projectFiles(b), actions,
    read: [MANIFEST, PENDING, 'reports/bun-report', 'observed-counter.json', 'observed-ledger.json', ...more] });
  w.bunRuns = r.results;
  w.project = r.project;
  // The shared steps (codes, the earlier manifest unchanged) read w.runs.
  w.runs = r.results.filter((x) => x.files[MANIFEST] !== undefined).map((x, i) => ({ runtime: `Bun (${actions[i]?.do})`, status: x.status, out: x.out,
    manifest: x.files[MANIFEST] }));
  return r.results;
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  // --- Givens -------------------------------------------------------------------

  reg.define(/^a full run on Bun in which every scenario passes$/, (w) => {
    w.bun = { ...(w.bun ?? {}), seed: !!w.seeded, feature: 'passing' };
  });
  reg.define(/^a full run on Bun, started by the check, in which every scenario passes$/, (w) => {
    w.bun = { ...(w.bun ?? {}), seed: !!w.seeded, feature: 'passing' };
  });
  reg.define(/^a full run on Bun whose manifest under the temporary name has every row passed$/, (w) => {
    w.bun = { ...(w.bun ?? {}), seed: !!w.seeded, feature: 'passing' };
  });
  reg.define(/^a full run on Bun in which the scenario "the counter is saved" fails at a step and every other scenario passes$/, (w) => {
    w.bun = { ...(w.bun ?? {}), seed: !!w.seeded, feature: 'failing' };
  });
  reg.define(/^the Bun process ended with a success code and Bun's own report file shows no failure$/, (w) => {
    w.expect = { code: 0 };
  });
  reg.define(/^the Bun process ended with a failure code and Bun's own report file shows a failure for that scenario and for no other$/, (w) => {
    w.expect = { code: 'failure' };
  });
  // D83 rows: the run's rows all pass; what disagrees is staged.
  reg.define(/^the Bun process ended with a failure code$/, (w) => {
    w.bun.extra = { ...(w.bun.extra ?? {}), ...BETWEEN };
    w.says = childBunIs(1, 5) ? 'error[bun-exit-disagrees]: Bun ended with code 1, and its report shows a failure between tests in between.test.js: '
      : 'error[bun-exit-disagrees]: Bun ended with code 1, and its report shows no failing test that the pending files of this run explain: a failure came between tests';
  });
  reg.define(/^Bun's own report file shows a failure for the scenario "the counter is saved"$/, (w) => {
    w.bun.feature = 'leftover';
    w.says = `${w.bun.config ? 'reports/bun-report' : '<own report>'}: error[bun-report-disagrees]: the report shows a failure for "counter :: the counter is saved" in counter.test.js, `
      + `and the pending file ${PENDING} records it as passed.`;
  });
  reg.define(/^the report Bun wrote for this run at "reports\/bun-report" shows a failure for the scenario "the counter is saved"$/, (w) => {
    w.bun.feature = 'leftover';
    w.says = 'reports/bun-report: error[bun-report-disagrees]: the report shows a failure for "counter :: the counter is saved" in counter.test.js, '
      + `and the pending file ${PENDING} records it as passed.`;
  });
  reg.define(/^the project's own Bun configuration names no report file$/, (w) => {
    w.bun = { ...(w.bun ?? {}), config: null };
  });
  reg.define(/^the project's own Bun configuration names the report file "reports\/bun-report"$/, (w) => {
    w.bun = { ...(w.bun ?? {}), config: '[test.reporter]\njunit = "reports/bun-report"\n', extra: { 'reports/.keep': '' } };
  });

  // D131: what the check finds, each staged in the run itself.
  const OTHER_RUN = '7d4f0e11-8a6b-4c3d-b2e9-1f5a6c7d8e90';
  reg.define(/^the file at "reports\/bun-report" has the same `SHA-256` as it had before the check started Bun$/, (w) => {
    // An older report is there; this run ends at its last end hook, with
    // success, before Bun writes a report (measured: Bun then writes none).
    w.bun.seedReport = true;
    w.bun.more = '  process.exit(0);\n';
    w.says = 'reports/bun-report: error[bun-report-unchanged]: this report has the same SHA-256 as before the check started Bun, so this run did not write it.';
    w.fix = 'Make the report path in bunfig.toml one Bun can write.';
  });
  reg.define(/^nothing is at "reports\/bun-report", as before the check started Bun$/, (w) => {
    w.bun.more = '  process.exit(0);\n';
    w.says = 'error[bun-report-missing]: this run wrote no report at reports/bun-report, the path bunfig.toml names.';
    w.fix = 'Find in Bun\'s output above why Bun wrote no report.';
  });
  reg.define(/^the report lists a scenario "the ledger is closed" that the temporary manifest does not hold$/, (w) => {
    // DECIDED IN THE BUILD (unit 11): staged as a test of the claimed file
    // named as a scenario of its call's feature "counter" (the join's rule for
    // such a test), which the pending file does not hold.
    w.bun.more = '';
    w.bun.extraTest = "require('bun:test').test('counter :: the ledger is closed', () => {});\n";
    w.says = 'reports/bun-report: error[bun-report-scenarios-differ]: for counter.test.js, the report lists "counter :: the ledger is closed", which the pending file does not hold.';
    w.fix = 'Check that no other run writes this report at the same time, and run the tests again.';
  });
  reg.define(/^the temporary manifest carries a run id other than the one the check handed to the runner$/, (w) => {
    // Another run writes the pending file after this run's runner did.
    w.bun.more = "  const t = read(M + '.pending'); fs.writeFileSync(M + '.pending', "
      + `gnt.manifestFiles.pendingText(t.slice(t.indexOf('\\n') + 1), ${JSON.stringify(OTHER_RUN)}));\n`;
    w.says = `${PENDING}: error[bun-foreign-run]: the pending file carries the run id ${OTHER_RUN}, not this run's `;
    w.fix = 'Run the tests again, one run at a time.';
  });

  reg.define(/^a project that asked for no manifest$/, (w) => {
    w.bun = { manifest: false, feature: 'passing' };
  });

  // --- Whens ----------------------------------------------------------------------

  reg.define(/^the tests have ended and the check that follows them has not yet run$/, (w) => {
    // What a reader finds at the end of the test file, the last moment inside
    // Bun, before the check (the end hook observes; see testFile).
    runBun(w, [{ do: 'check' }]);
    // A reader at that moment: what the test file saw at its end.
    w.runs = [{ runtime: 'Bun (before the check)', status: 0, out: w.bunRuns[0].out, manifest: observed(w.bunRuns[0]).manifest }];
  });
  reg.define(/^the project runs the check that follows the tests$/, (w) => {
    if (w.parts) {
      const r = drive({ files: w.parts.files, actions: [{ do: 'check' }], read: w.parts.manifests });
      w.bunRuns = r.results;
      return;
    }
    // `watch`: every name created in the project while the check runs (D118).
    const actions = [{ do: 'check', watch: true }];
    // "byte-for-byte what Node writes": the same project under node --test.
    if (w.expect?.code === 0 && !w.bun.config) actions.push({ do: 'remove', paths: [MANIFEST] }, { do: 'node', args: [...NODE_TEST, './node.entry.js'] });
    if (actions.length > 1) w.bun.extra = { ...(w.bun.extra ?? {}), 'node.entry.js': NODE_ENTRY };
    runBun(w, actions);
  });
  reg.define(/^the check that follows the tests has ended$/, (w) => { runBun(w, [{ do: 'check' }]); });
  reg.define(/^the check that follows the tests reads the report file and the temporary manifest$/, (w) => {
    const b = w.bun;
    if (b.extraTest) {
      // The claimed test file itself holds the test (see the Given).
      const files = projectFiles(b);
      files['counter.test.js'] += b.extraTest;
      const r = drive({ files, actions: [{ do: 'check' }], read: [MANIFEST, PENDING, 'reports/bun-report', 'observed-counter.json'] });
      w.bunRuns = r.results;
      w.runs = r.results.map((x) => ({ runtime: 'Bun (check)', status: x.status, out: x.out, manifest: x.files[MANIFEST] }));
      return;
    }
    runBun(w, [{ do: 'check' }]);
  });
  reg.define(/^a full run on Bun is started without the check that follows the tests$/, (w) => {
    w.bun = { ...(w.bun ?? {}), seed: !!w.seeded };
    runBun(w, [{ do: 'bun' }]);
  });

  // --- Thens -------------------------------------------------------------------------

  reg.define(/^the manifest of this run exists only under the temporary name$/, (w) => {
    const seen = observed(w.bunRuns[0]);
    assert.strictEqual(seen.manifest, SEED, 'the real place still holds the earlier manifest');
    const mark = MARK.exec(String(seen.pending));
    assert.ok(mark, `the pending file is there, with the mark line:\n${seen.pending}`);
    assert.match(String(seen.pending).slice(mark[0].length), /^\{"run-manifest":1\}\n\{"file":"features\/counter\.feature","title":"the counter is saved","status":"passed"\}\n/m);
    // ... and the check, once it has run, places it (the run was a real one).
    assert.strictEqual(w.bunRuns[0].status, 0, w.bunRuns[0].out);
  });
  reg.define(/^a reader of that temporary manifest finds a mark saying it is the runner's, the id of its run and a `SHA-256` of its rows$/, (w) => {
    const seen = observed(w.bunRuns[0]);
    const mark = /** @type {RegExpExecArray} */ (MARK.exec(seen.pending));
    assert.strictEqual(mark[1], runIdOf(seen.run), 'the id of the run the check started');
    const rows = seen.pending.slice(mark[0].length).replace(/^\{"run-manifest":1\}\n/, '');
    assert.strictEqual(mark[2], require('node:crypto').createHash('sha256').update(rows).digest('hex'));
  });
  reg.define(/^a reader of the manifest finds the manifest of this run in its real place$/, (w) => {
    const r = w.bunRuns[0];
    assert.strictEqual(r.status, 0, r.out);
    assert.match(String(r.files[MANIFEST]), /^\{"run-manifest":1\}\n\{"file":"features\/counter\.feature","title":"the counter is saved","status":"passed"\}\n\{"file":"features\/counter\.feature","title":"the counter is shown","status":"passed"\}\n$/);
  });
  reg.define(/^that manifest is byte-for-byte what Node writes for the same results$/, (w) => {
    const [bun, node] = w.bunRuns;
    assert.strictEqual(node.status, 0, node.out);
    assert.strictEqual(bun.files[MANIFEST], node.files[MANIFEST]);
  });
  reg.define(/^a reader of the project's folders finds no temporary manifest of this run left behind$/, (w) => {
    const r = w.bunRuns[0];
    assert.deepStrictEqual(own(r.tree).filter((f) => f.includes('.pending')), [], r.out);
    assert.deepStrictEqual(r.tmp, [], 'and no run folder of the check');
  });
  reg.define(/^a reader of the manifest finds the manifest of this run in its real place, with "the counter is saved" recorded as failed$/, (w) => {
    const r = w.bunRuns[0];
    assert.strictEqual(r.files[MANIFEST], '{"run-manifest":1}\n{"file":"features/counter.feature","title":"the counter is saved","status":"failed"}\n'
      + '{"file":"features/counter.feature","title":"the counter is shown","status":"passed"}\n', r.out);
    assert.deepStrictEqual(own(r.tree).filter((f) => f.includes('.pending')), []);
    // step-lint: allow unearned-absence -- the same needle fires in this file's refusal rows ("the check says what disagreed")
    assert.doesNotMatch(r.out, /error\[/, 'the check agreed with Bun');
  });
  reg.define(/^the system receives a failure code from the check$/, (w) => {
    const r = w.bunRuns[w.bunRuns.length - 1];
    assert.ok(typeof r.status === 'number' && r.status !== 0, `the check ended with ${r.status}:\n${r.out}`);
  });
  reg.define(/^the system receives a failure code from the check, although every scenario passed$/, (w) => {
    const r = w.bunRuns[0];
    assert.ok(typeof r.status === 'number' && r.status !== 0, `the check ended with ${r.status}:\n${r.out}`);
    // Every scenario passed: the runner's own record of the run says so (read
    // at the end of the test file), and Bun failed no test.
    const rows = String(observed(r).pending).split('\n').slice(2).filter((l) => l !== '');
    assert.strictEqual(rows.length, 2, r.out);
    for (const row of rows) assert.match(row, /"status":"passed"/);
    // step-lint: allow unearned-absence -- Bun's "(fail) <name>" is asserted present by the D94 rows of this file
    assert.doesNotMatch(r.out, /\(fail\)/, 'no test failed');
  });
  reg.define(/^the check says what disagreed$/, (w) => {
    const r = w.bunRuns[0];
    if (w.says.startsWith('<own report>')) {
      // The check's own report: its path is in the run folder, outside the project.
      assert.match(r.out, new RegExp(`^gherkin-node-test: \\S*report\\.xml: ${w.says.slice('<own report>: '.length).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'm'), r.out);
    } else assert.ok(r.out.includes(`gherkin-node-test: ${w.says}`), `the check says: ${w.says}\n${r.out}`);
    assert.match(r.out, /[Nn]o manifest (was|of this run is) placed\./);
  });
  reg.define(/^while the check runs, a reader of the project's folders finds no report file from Bun$/, (w) => {
    const r = w.bunRuns[0];
    // The check had Bun write its report into the run folder that GNT_BUN_RUN
    // names, which is outside the project ...
    const folder = observed(r).run.slice(37);
    assert.ok(path.relative(w.project, folder).startsWith('..'), `${folder} is outside ${w.project}`);
    // ... and after the run the project holds only what the run wrote.
    assert.deepStrictEqual(own(r.tree), ['counter.test.js', 'features/counter.feature', MANIFEST, ...(w.bun.extra?.['node.entry.js'] ? ['node.entry.js'] : [])].sort(), r.out);
    // While the check ran, a watcher of the project's folders saw every name
    // created in them, also one created and removed again: the manifest, its
    // pending file and that file's transient name, and what the test file
    // observed; no report (the first review's F5).
    assert.ok(Array.isArray(r.created), 'the project was watched while the check ran');
    assert.ok(r.created.includes(PENDING), `the watcher saw the pending file the run wrote: ${JSON.stringify(r.created)}`);
    assert.deepStrictEqual(own(r.created).filter((f) => f !== MANIFEST && !f.startsWith(`${PENDING}`)), [], r.out);
  });
  reg.define(/^no report file that the check had Bun write for this run remains, inside the project's folders or outside them$/, (w) => {
    const r = w.bunRuns[0];
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(own(r.tree), ['counter.test.js', 'features/counter.feature', MANIFEST].sort());
    assert.deepStrictEqual(r.tmp, [], 'the temporary folder the check was given is empty: its run folder, report and all, is gone');
  });
  reg.define(/^a reader of the project's folders finds "reports\/bun-report" byte-for-byte as Bun wrote it for this run$/, (w) => {
    const r = w.bunRuns[0];
    assert.strictEqual(r.status, 0, r.out);
    const report = String(r.files['reports/bun-report']);
    assert.match(report, /<testcase name="counter :: the counter is saved"/, 'the report of this run');
    assert.match(String(r.files[MANIFEST]), /the counter is saved/, 'which the check read and agreed with');
  });
  reg.define(/^the check refuses, saying (?:that "reports\/bun-report" was not written by this run|that this run wrote no report at "reports\/bun-report"|that the report and the temporary manifest list different scenarios|that the temporary manifest belongs to another run)$/, (w) => {
    const r = w.bunRuns[0];
    assert.ok(r.out.includes(`gherkin-node-test: ${w.says}`), `the check says: ${w.says}\n${r.out}`);
  });
  reg.define(/^the reader of the check's message finds how to put it right$/, (w) => {
    const r = w.bunRuns[0];
    const line = r.out.split('\n').find((l) => l.includes(w.says.split(': error[')[1] ?? w.says));
    assert.ok(line && line.endsWith(w.fix), `the fix: ${w.fix}\n${r.out}`);
  });
  reg.define(/^the reader of the verdict sees the run say that on Bun the tests are run through the check, which puts the manifest in place$/, (w) => {
    const r = w.bunRuns[0];
    assert.ok(r.out.includes(`error[no-bun-check]: on Bun the manifest ${MANIFEST} is put in place only by the check that follows the tests, `
      + 'and this full run found no check: GNT_BUN_RUN is not set. Run the tests through gnt-bun-test;'), r.out);
  });
  reg.define(/^the reader of the verdict finds no message about the check$/, (w) => {
    const r = w.bunRuns[0];
    // step-lint: allow unearned-absence -- the same words are asserted present for a project that asked for a manifest (the scenario above it)
    assert.doesNotMatch(r.out, /gnt-bun-test|GNT_BUN_RUN|no-bun-check|check that follows/, r.out);
  });

  // --- D94: a run of several parts ------------------------------------------------------

  reg.define(/^a full run on Bun over (the test file "counter\.test\.js"|the feature folder "counter") and (?:the test file "ledger\.test\.js"|the feature folder "ledger")$/, (w, first) => {
    // DECIDED IN THE BUILD (unit 11): on Bun one test file runs one folder
    // (one call per test file), so both rows are two test files over two
    // folders with a manifest each; the folders row keeps each manifest in
    // its folder, the files row beside the test files.
    const inFolder = first.startsWith('the feature folder');
    const leftover = 'Feature: counter\n  Scenario: the counter is saved\n    Given a step that leaves work or waits\n';
    const ledger = 'Feature: ledger\n  Scenario: the ledger is closed\n    Given a step that leaves work or waits\n';
    const m = (/** @type {string} */ f) => (inFolder ? `${f}/${MANIFEST}` : `${f}-${MANIFEST}`);
    w.parts = { files: {
      'counter/counter.feature': leftover, 'ledger/ledger.feature': ledger,
      'counter.test.js': testFile({ name: 'counter', folder: 'counter', feature: 'counter.feature', featureText: leftover, manifest: m('counter') }),
      'ledger.test.js': testFile({ name: 'ledger', folder: 'ledger', feature: 'ledger.feature', featureText: ledger, manifest: m('ledger') }),
      [m('counter')]: SEED, [m('ledger')]: SEED,
    }, manifests: [m('counter'), m('ledger')] };
  });
  reg.define(/^work left by (?:the test file "counter\.test\.js"|the feature folder "counter") fails while (?:the test file "ledger\.test\.js"|the feature folder "ledger") runs, and Bun fails a scenario of (?:the test file "ledger\.test\.js"|the feature folder "ledger")$/, (w) => {
    // Staged in the steps of the Given (see SENTENCES): the file Bun runs first leaves the work.
    assert.ok(w.parts);
  });
  reg.define(/^a reader of the manifest finds the earlier manifest unchanged in the real place, with no row of this run in it, for (?:the test file "counter\.test\.js"|the feature folder "counter") or for (?:the test file "ledger\.test\.js"|the feature folder "ledger")$/, (w) => {
    const r = w.bunRuns[0];
    for (const m of w.parts.manifests) assert.strictEqual(r.files[m], SEED, `${m}:\n${r.out}`);
    // Bun failed the scenario of the file it ran second, with the work the
    // first left (whose runner also judged the timer still pending at its end).
    assert.match(r.out, /^\(fail\) (counter :: the counter is saved|ledger :: the ledger is closed)/m, r.out);
    assert.match(r.out, /error: work left by an earlier test file/, r.out);
  });

  // --- D132: the temporary manifest's name and life ----------------------------------------

  reg.define(/^two full runs on Bun of the same feature folder, one after the other, neither followed by a successful check$/, (w) => {
    // The check refuses each: a plain test of the run fails.
    w.bun = { seed: true, feature: 'passing', extra: PLAIN_FAILS };
  });
  reg.define(/^a reader looks in the project's folders after each run$/, (w) => {
    runBun(w, [{ do: 'check' }, { do: 'check' }]);
  });
  reg.define(/^the reader finds, after each run, the manifest in its real place and one temporary manifest beside it, under the same name both times$/, (w) => {
    /** @type {string[]} */
    const ids = [];
    for (const r of w.bunRuns) {
      assert.notStrictEqual(r.status, 0, r.out);
      assert.deepStrictEqual(own(r.tree).filter((f) => f.startsWith(MANIFEST)), [MANIFEST, PENDING], r.out);
      assert.strictEqual(r.files[MANIFEST], SEED);
      const mark = MARK.exec(String(r.files[PENDING]));
      assert.ok(mark);
      assert.strictEqual(mark[1], runIdOf(observed(r).run), 'the pending file of that run');
      ids.push(mark[1]);
    }
    assert.notStrictEqual(ids[0], ids[1], 'two runs, one name');
  });
  reg.define(/^a project whose feature folders "counter" and "ledger" each ask for a manifest of their own$/, (w) => {
    const counter = FEATURES.passing;
    const ledger = 'Feature: ledger\n  Scenario: the ledger is closed\n    Given a bound step\n';
    w.parts = { files: {
      'counter/counter.feature': counter, 'ledger/ledger.feature': ledger, ...PLAIN_FAILS,
      'counter.test.js': testFile({ name: 'counter', folder: 'counter', feature: 'counter.feature', featureText: counter, manifest: `counter/${MANIFEST}` }),
      'ledger.test.js': testFile({ name: 'ledger', folder: 'ledger', feature: 'ledger.feature', featureText: ledger, manifest: `ledger/${MANIFEST}` }),
    }, manifests: [`counter/${MANIFEST}`, `ledger/${MANIFEST}`] };
  });
  reg.define(/^a full run on Bun of both folders has ended and no check has yet placed either manifest$/, (w) => {
    // The check refuses (a plain test fails), so neither is placed.
    const r = drive({ files: w.parts.files, actions: [{ do: 'check' }], read: w.parts.manifests.map((m) => `${m}.pending`) });
    w.bunRuns = r.results;
  });
  reg.define(/^a reader of the project's folders finds two temporary manifests, each beside its own manifest's place, under different names$/, (w) => {
    const r = w.bunRuns[0];
    const pendings = own(r.tree).filter((f) => f.endsWith('.pending'));
    assert.deepStrictEqual(pendings, w.parts.manifests.map((m) => `${m}.pending`).sort(), r.out);
    assert.notStrictEqual(pendings[0], pendings[1]);
    for (const p of pendings) assert.match(String(r.files[p]), MARK);
  });

  reg.define(/^a full run on Bun in which "the counter is saved" was running or had run$/, (w) => {
    w.bun = { seed: true, feature: 'passing' };
  });
  reg.define(/^the check refused to place the manifest$/, (w) => {
    w.bun.extra = PLAIN_FAILS;
    w.after = 'refused';
  });
  reg.define(/^the process was killed before the check ran$/, (w) => {
    // Bun is killed at the end of the test file, after the runner wrote the
    // pending file and before the check judged.
    w.bun.more = "  process.kill(process.pid, 'SIGKILL');\n";
    w.after = 'killed';
  });
  reg.define(/^a reader looks in the project's folders before any later run starts$/, (w) => {
    runBun(w, [{ do: 'check' }]);
  });
  reg.define(/^the reader finds that run's temporary manifest still there, carrying the id of that run$/, (w) => {
    const r = w.bunRuns[0];
    assert.notStrictEqual(r.status, 0, r.out);
    const mark = MARK.exec(String(r.files[PENDING]));
    assert.ok(mark, `${PENDING} is there:\n${r.out}`);
    assert.strictEqual(mark[1], runIdOf(observed(r).run));
    assert.strictEqual(r.files[MANIFEST], SEED, 'and nothing was placed');
    if (w.after === 'killed') assert.match(r.out, /error\[bun-report-missing\]/, 'Bun was killed before it wrote its report');
  });

  reg.define(/^an earlier run on Bun was killed and left its temporary manifest behind$/, (w) => {
    w.bun = { seed: true, feature: 'passing', more: "  process.kill(process.pid, 'SIGKILL');\n" };
  });
  reg.define(/^a later run on Bun of the same feature folder has ended$/, (w) => {
    // The later run's feature file names its second scenario differently, so
    // that a row of the earlier run can be told apart; its check refuses (a
    // plain test fails), so its own pending file stays.
    const files = projectFiles(w.bun);
    const later = FEATURES.passing.replace('the counter is shown', 'the counter is listed');
    const r = drive({ files, read: [MANIFEST, PENDING, 'observed-counter.json'], actions: [
      { do: 'check' },
      { do: 'write', files: { ...PLAIN_FAILS, 'features/counter.feature': later,
        'counter.test.js': testFile({ name: 'counter', folder: 'features', feature: 'counter.feature', featureText: later, manifest: MANIFEST }) } },
      { do: 'check' },
    ] });
    w.bunRuns = r.results;
  });
  reg.define(/^a reader of the project's folders finds one temporary manifest for that manifest, carrying the id of the later run and no row of the earlier one$/, (w) => {
    const [earlier, later] = w.bunRuns;
    const before = MARK.exec(String(earlier.files[PENDING]));
    assert.ok(before, `the earlier run left its pending file:\n${earlier.out}`);
    assert.match(String(earlier.files[PENDING]), /the counter is shown/);
    assert.deepStrictEqual(own(later.tree).filter((f) => f.includes('.pending')), [PENDING], later.out);
    const after = MARK.exec(String(later.files[PENDING]));
    assert.ok(after);
    assert.strictEqual(after[1], runIdOf(observed(later).run));
    assert.notStrictEqual(after[1], before[1]);
    assert.match(String(later.files[PENDING]), /the counter is listed/);
    // step-lint: allow unearned-absence -- the same needle is asserted present in the earlier run's pending file, above
    assert.doesNotMatch(String(later.files[PENDING]), /the counter is shown/);
  });
};

module.exports.runBun = runBun;
module.exports.projectFiles = projectFiles;
