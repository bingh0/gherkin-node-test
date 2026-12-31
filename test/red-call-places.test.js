// @ts-check
'use strict';
// test/red-call-places.test.js -- unit 35 (D185): a call whose own account is red when it comes to place its
// manifest places it only if a row of it reads `failed`; a call is not red for another call's failure. Where the
// manifest is withheld for this reason alone, one notice says so. Every row is a real run of the runtime it names.
const test = require('node:test');
const { assert, path, fs, url, ROOT, SKIP, SEED, RUNTIMES, project, runnerLines, read, isVitest } = require('../fixtures/manifest-words/project');

/** @param {string} shown */
const notice = (shown) => `gherkin-node-test: the manifest ${shown} was withheld: the run is red and no row of it reads failed. `
  + 'A manifest already in that place is not this run\'s.';
const WITHHELD = /was withheld: the run is red and no row of it reads failed/;

const PASSING = 'Feature: counter\n\n  Scenario: one passes\n    Given a step\n\n  @skip\n  Scenario: one is skipped\n    Given a step\n';
const FAILING = `${PASSING}\n  Scenario: one fails\n    Given a failing step\n`;
const STEPS = "reg.define(/^a step$/, () => {});";
const FAILING_STEPS = `${STEPS} reg.define(/^a failing step$/, () => { throw new Error('no'); });`;
// The check used on every runtime: a definition no scenario consumes.
const UNUSED = "reg.define(/^nothing says this$/, () => {});";

/** @param {Record<string, any>} dir */
const rows = (dir) => read(path.join(/** @type {any} */ (dir), 'm.ndjson')).split('\n').filter(Boolean).slice(1).map((l) => JSON.parse(l).status);

for (const rt of RUNTIMES) {
  test(`D185 on ${rt}: a call red for a check of the runner's own, no row failed, places nothing and says so once`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: PASSING, steps: `${STEPS} ${UNUSED}` }]);
    try {
      fs.writeFileSync(path.join(p.dir, 'm.ndjson'), SEED);
      const r = p.run();
      assert.strictEqual(r.status, 1, r.out);
      assert.match(r.out, /unused step definition\(s\)/);
      assert.strictEqual(read(path.join(p.dir, 'm.ndjson')), SEED, r.out);
      assert.deepStrictEqual(runnerLines(r.out).filter((l) => WITHHELD.test(l)), [notice('m.ndjson')], r.out);
      // D132: the pending file stays, the record of what the run saw.
      assert.match(read(path.join(p.dir, 'm.ndjson.pending')), /^\{"run-manifest-pending":1,/);
    } finally { p.rm(); }
  });

  test(`D185 on ${rt}: the same call with a failed scenario places its manifest, and no notice is said`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: FAILING, steps: `${FAILING_STEPS} ${UNUSED}` }]);
    try {
      fs.writeFileSync(path.join(p.dir, 'm.ndjson'), SEED);
      const r = p.run();
      assert.strictEqual(r.status, 1, r.out);
      assert.deepStrictEqual(rows(/** @type {any} */ (p.dir)).sort(), ['failed', 'passed', 'skipped'], r.out);
      assert.doesNotMatch(r.out, WITHHELD);
      assert.ok(!fs.existsSync(path.join(p.dir, 'm.ndjson.pending')), r.out);
    } finally { p.rm(); }
  });

  // D152: two calls in one run, one red for a check of its own with no failed row, the other whole and green.
  test(`D185 on ${rt}: of two calls, the red one places nothing and the green one places its manifest`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project(rt, [
      { name: 'red', feature: PASSING.replace('counter', 'red'), steps: `${STEPS} ${UNUSED}` },
      { name: 'green', feature: PASSING.replace('counter', 'green') },
    ], { manifest: (n) => `${n}.ndjson` });
    try {
      for (const n of ['red', 'green']) fs.writeFileSync(path.join(p.dir, `${n}.ndjson`), SEED);
      const r = p.run();
      assert.strictEqual(r.status, 1, r.out);
      assert.strictEqual(read(path.join(p.dir, 'red.ndjson')), SEED, r.out);
      assert.match(read(path.join(p.dir, 'green.ndjson')), /"title":"one passes","status":"passed"/, r.out);
      assert.deepStrictEqual(runnerLines(r.out).filter((l) => WITHHELD.test(l)), [notice('red.ndjson')], r.out);
    } finally { p.rm(); }
  });
}

// Every check of the runner's own that does not raise a refusal, each through its own door.
/** @type {[string, { feature?: string, steps?: string, options?: string }, RegExp][]} */
const DOORS = [
  ['a duplicate title', { feature: `${PASSING}\n  Scenario: one passes\n    Given a step\n` }, /duplicate scenario title/],
  ['a committed @only', { feature: PASSING.replace('  Scenario: one passes', '  @only\n  Scenario: one passes') }, /@only is not supported/],
  ['a stale wip entry', { options: "wip: ['counter']" }, /is fully bound/],
  ['a stale wip scenario', { options: "wip: [{ feature: 'counter', scenarios: ['one passes'] }]" }, /are fully bound/],
  ['a wip title that names nothing', { options: "wip: [{ feature: 'counter', scenarios: ['nobody'] }]" }, /no matching Scenario/],
  ['an unbound step no entry holds', { feature: `${PASSING}\n  Scenario: not bound\n    Given no definition\n` }, /unbound steps would register as TODO/],
  ['a wip entry with no feature file', { options: "wip: ['nobody']" }, /wip entries with no matching \.feature/],
];
for (const [what, call, said] of DOORS) {
  test(`D185: ${what} withholds the manifest of a run with no failed row`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project('Node', [{ name: 'counter', feature: PASSING, ...call }]);
    try {
      fs.writeFileSync(path.join(p.dir, 'm.ndjson'), SEED);
      const r = p.run();
      assert.strictEqual(r.status, 1, r.out);
      assert.match(r.out, said);
      assert.strictEqual(read(path.join(p.dir, 'm.ndjson')), SEED, r.out);
      assert.deepStrictEqual(runnerLines(r.out).filter((l) => WITHHELD.test(l)), [notice('m.ndjson')], r.out);
    } finally { p.rm(); }
  });
}

// Where something else withholds it, that thing says why, and the notice is not said.
test('D185: beside a failure outside a step (D28), whose line names the manifest, the notice is not said', { skip: SKIP, timeout: 120000 }, () => {
  const p = project('Node', [{ name: 'counter', feature: PASSING,
    steps: `${UNUSED} reg.define(/^a step$/, () => { setImmediate(() => { throw new Error('later'); }); });` }]);
  try {
    fs.writeFileSync(path.join(p.dir, 'm.ndjson'), SEED);
    const r = p.run();
    assert.strictEqual(r.status, 1, r.out);
    assert.match(r.out, /error\[failure-outside-step\]: .*the manifest m\.ndjson was withheld: no row is guessed/);
    assert.strictEqual(read(path.join(p.dir, 'm.ndjson')), SEED, r.out);
    assert.doesNotMatch(r.out, WITHHELD);
  } finally { p.rm(); }
});

test('D185: an unused need is a refusal of its own, and the notice is not said beside it', { skip: SKIP, timeout: 120000 }, () => {
  const index = JSON.stringify(path.join(__dirname, '..', 'index.js'));
  const p = project('Node', [{ name: 'counter', feature: PASSING,
    options: `needs: [require(${index}).need('sandbox', 'These scenarios start a sandbox of their own.', () => true)]` }]);
  try {
    fs.writeFileSync(path.join(p.dir, 'm.ndjson'), SEED);
    const r = p.run();
    assert.strictEqual(r.status, 1, r.out);
    assert.match(r.out, /error\[unused-need\]/);
    assert.strictEqual(read(path.join(p.dir, 'm.ndjson')), SEED, r.out);
    assert.doesNotMatch(r.out, WITHHELD);
  } finally { p.rm(); }
});

// D165 before D185 (first review, F1): a run in which every scenario is unmet places nothing whatever else is red, and
// gets no notice.
for (const rt of RUNTIMES) {
  test(`D185 on ${rt}: a red call in which every scenario is unmet gets no notice and writes no pending file`, { skip: SKIP, timeout: 120000 }, () => {
    const index = path.join(ROOT, 'index.js');
    const p = project(rt, [{
      name: 'counter',
      feature: 'Feature: counter\n\n  @needs:x\n  Scenario: one\n    Given a step\n',
      steps: `${STEPS} ${UNUSED}`,
      before: isVitest(rt) ? `import gnt from ${JSON.stringify(url.pathToFileURL(index).href)};` : `const gnt = require(${JSON.stringify(index)});`,
      options: "needs: [gnt.need('x', 'These need x.', () => false)]",
    }]);
    try {
      fs.writeFileSync(path.join(p.dir, 'm.ndjson'), SEED);
      const r = p.run();
      assert.notStrictEqual(r.status, 0, r.out);
      assert.strictEqual(read(path.join(p.dir, 'm.ndjson')), SEED, r.out);
      assert.doesNotMatch(r.out, WITHHELD);
      assert.ok(!fs.existsSync(path.join(p.dir, 'm.ndjson.pending')), r.out);
    } finally { p.rm(); }
  });
}

// A sharded folder is judged as one: a failed check of either shard, a failed row of either.
/** @param {string} name @param {string} [more] a second scenario */
const half = (name, more = '') => `Feature: ${name}\n\n  Scenario: ${name} passes\n    Given a step\n${more}`;
const SHARDS = { folder: () => 'fx' };
/** @type {[string, string, string, boolean][]} what, the steps of shard a, of shard b, whether b has a failed row */
const HALVES = [
  ['a red check in the first shard only withholds', `${STEPS} ${UNUSED}`, STEPS, false],
  ['a red check in the second shard only withholds', STEPS, `${STEPS} ${UNUSED}`, false],
  ['a failed row in the second shard places the manifest the first one\'s check made red', `${STEPS} ${UNUSED}`, FAILING_STEPS, true],
];
for (const [what, a, b, fails] of HALVES) {
  test(`D185 on two shards: ${what}`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project('shard', [
      { name: 'a', feature: half('a'), steps: a },
      { name: 'b', feature: half('b', fails ? '\n  Scenario: b fails\n    Given a failing step\n' : ''), steps: b },
    ], SHARDS);
    try {
      fs.writeFileSync(path.join(p.dir, 'm.ndjson'), SEED);
      const r = p.run();
      assert.strictEqual(r.status, 1, r.out);
      if (fails) {
        assert.deepStrictEqual(rows(/** @type {any} */ (p.dir)).sort(), ['failed', 'passed', 'passed'], r.out);
        assert.doesNotMatch(r.out, WITHHELD);
      } else {
        assert.strictEqual(read(path.join(p.dir, 'm.ndjson')), SEED, r.out);
        assert.deepStrictEqual(runnerLines(r.out).filter((l) => WITHHELD.test(l)), [notice('m.ndjson')], r.out);
      }
    } finally { p.rm(); }
  });
}

// "For this reason alone": a timer still pending at the end withholds first, so the notice is not said beside its line.
for (const rt of /** @type {const} */ (['Node', 'Deno'])) {
  test(`D185 on ${rt}: beside a pending timer, which withholds the manifest itself, the notice is not said`, { skip: SKIP, timeout: 120000 }, () => {
    const p = project(rt, [{ name: 'counter', feature: PASSING,
      steps: `${UNUSED} reg.define(/^a step$/, () => { setTimeout(() => {}, 400); });` }]);
    try {
      fs.writeFileSync(path.join(p.dir, 'm.ndjson'), SEED);
      const r = p.run();
      assert.strictEqual(r.status, 1, r.out);
      assert.match(r.out, /error\[pending-timer\]/);
      assert.strictEqual(read(path.join(p.dir, 'm.ndjson')), SEED, r.out);
      assert.doesNotMatch(r.out, WITHHELD);
    } finally { p.rm(); }
  });
}

// Watch mode places at each re-run, with no end of the process to wait for: the judgement is made there too. A
// stand-in: the reporter's own `place`, told it is watching.
// Not on Deno: the reporter runs in vitest's Node process, and this stand-in writes in the system's temporary folder,
// which the repository's Deno lane may not write.
test('D185 (a stand-in): in watch mode the reporter withholds a red manifest with no failed row, and places one with', { skip: (/** @type {any} */ (globalThis)).Deno?.version?.deno ? 'the reporter runs in vitest\'s Node process' : false }, async () => {
  const { default: Reporter } = await import(url.pathToFileURL(path.join(ROOT, 'vitest-reporter.mjs')).href);
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'gnt-u35-watch-')));
  const said = [];
  const print = console.error;
  console.error = (/** @type {unknown} */ line) => said.push(String(line));
  try {
    const reporter = new Reporter();
    reporter.vitest = { config: { watch: true } };
    const m = path.join(dir, 'm.ndjson');
    fs.writeFileSync(m, SEED);
    reporter.place(m, [{ file: 'a.feature', title: 'one', status: 'passed' }], true, dir, () => {});
    assert.strictEqual(read(m), SEED);
    assert.deepStrictEqual(said, [notice('m.ndjson')]);
    reporter.place(m, [{ file: 'a.feature', title: 'one', status: 'failed' }], true, dir, () => {});
    assert.match(read(m), /"status":"failed"/);
    assert.strictEqual(said.length, 1);
  } finally { console.error = print; fs.rmSync(dir, { recursive: true, force: true }); }
});

// D176 (unit 36): on Deno an exit with 0 from an end hook no longer leaves a run whose check failed at 0 (it did: a
// declared limit of unit 35). D185 judges the call's own account, which is red: the manifest is withheld and says so.
test('D185 and D176 on Deno: an exit with 0 after a failed check ends red with early-exit, with the manifest withheld and the notice', { skip: SKIP, timeout: 120000 }, () => {
  const p = project('Deno', [{ name: 'counter', feature: PASSING.replace(/\n  @skip[\s\S]*$/, ''), steps: `${STEPS} ${UNUSED}` }]);
  try {
    // The hook after the call, so that it runs after the runner's own.
    fs.appendFileSync(path.join(p.dir, 'counter.run.entry.js'), "require('node:test').after(() => { process.exit(0); });\n");
    fs.writeFileSync(path.join(p.dir, 'm.ndjson'), SEED);
    const r = p.run();
    assert.strictEqual(r.status, 1, r.out);
    assert.match(r.out, /error\[early-exit\]: the process ended early, with code 0, after the runner's own check "[^"\n]+" had failed\./);
    assert.strictEqual(read(path.join(p.dir, 'm.ndjson')), SEED, r.out);
    assert.deepStrictEqual(runnerLines(r.out).filter((l) => WITHHELD.test(l)), [notice('m.ndjson')], r.out);
  } finally { p.rm(); }
});
