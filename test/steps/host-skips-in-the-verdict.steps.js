// @ts-check
'use strict';
// Steps for scope/0.13/features/host-skips-in-the-verdict.feature: the three
// scenarios tagged @D112 (stage one of unit 12). A project that carries no need
// tag and declares no need sees no new status and no message about needs, and
// is refused what 0.13.0 refuses as any project is. Each runs on Node, Bun,
// Deno and vitest (D153); the manifest is placed by the call itself.
//
// BUN ROWS THAT EXPECT A MANIFEST IN PLACE: since the merge with unit 11 a full
// Bun run with a manifest runs through the Bun check, which places it
// (fixtures/needs/spawn.js, bunRoute), as any Bun project's run does (D109).
const assert = require('node:assert');
const { runCase, RUNTIMES } = require('../../fixtures/needs/spawn');
const { SEED } = require('../../fixtures/needs/skipcase');
const { suite, scenario, declare, runSuite, buildCase, rowsOf, onEach, assertRow, defineShared, reportsUnmet, MANIFEST } = require('./needs-suite');

/** @param {string[]} tags */
function featureOf(tags) {
  return `Feature: A counter\n  Scenario: the counter is saved\n    Given a thing\n  ${tags.join(' ')}\n  Scenario: the counter is skipped\n    Given a thing\n`;
}

/** The statuses 0.12.1 writes. */
const OLD_STATUSES = ['passed', 'failed', 'skipped', 'todo', 'unbound'];

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  reg.define(/^a project whose feature files carry no need tag$/, (w) => {
    w.tags = [];
    w.step = 'a thing';
  });

  reg.define(/^one of its scenarios carries the tag "@skip" and the others pass$/, (w) => {
    w.tags = ['@skip'];
  });

  reg.define(/^the project's full run ends on 0\.13\.0$/, (w) => {
    w.runs = RUNTIMES.map((rt) => ({ rt, ...runCase(rt, {
      features: { 'counter.feature': featureOf(w.tags) },
      body: "runFeatures('features', { counter: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: 'features/run-manifest.ndjson' });\n",
      read: ['features/run-manifest.ndjson'],
    }) }));
  });

  reg.define(/^a reader of the manifest finds in every row a status that 0\.12\.1 also writes, and in no row the status "unmet"$/, (w) => {
    for (const r of w.runs) {
      assert.strictEqual(r.status, 0, `${r.rt}:\n${r.out}`);
      const text = r.read['features/run-manifest.ndjson'];
      assert.ok(text, `${r.rt} must place a manifest:\n${r.out}`);
      const rows = text.trim().split('\n').slice(1).map((l) => JSON.parse(l));
      assert.strictEqual(rows.length, 2, `${r.rt}: ${text}`);
      for (const row of rows) assert.ok(OLD_STATUSES.includes(row.status), `${r.rt}: ${JSON.stringify(row)}`);
      // step-lint: allow unearned-absence -- guarded: the same manifest text is read and its rows parsed just above, and the rows of the unmet scenarios assert the status positively
      assert.ok(!text.includes('unmet'), `${r.rt}: ${text}`);
      r.rows = rows;
    }
  });

  reg.define(/^the row of the "@skip" scenario reads "skipped"$/, (w) => {
    for (const r of w.runs) {
      const row = r.rows.find((/** @type {any} */ x) => x.title.endsWith('the counter is skipped'));
      assert.ok(row && row.status === 'skipped', `${r.rt}: ${JSON.stringify(r.rows)}`);
    }
  });

  reg.define(/^the reader of the verdict sees no message about host needs$/, (w) => {
    for (const r of w.runs) {
      assert.strictEqual(r.status, 0, `${r.rt}:\n${r.out}`);
      // The folder's own name carries "needs": it is taken out before reading.
      // step-lint: allow unearned-absence -- guarded: the stage-one control, test/host-needs-run.test.js, shows the same words in a run that has needs
      assert.ok(!/need|error\[|unmet/i.test(r.out.replace(/fixtures\/\.manifest-out\/needs-\d+-\d+/g, '')), `${r.rt}:\n${r.out}`);
    }
  });

  reg.define(/^one of its feature files holds the line separator `U\+2028` in a step$/, (w) => {
    w.tags = [];
    w.step = `a thing${String.fromCharCode(0x2028)}`;
  });

  reg.define(/^the project's suite runs on 0\.13\.0$/, (w) => {
    const feature = `Feature: A counter\n  Scenario: the counter is saved\n    Given ${w.step}\n`;
    const body = "runFeatures('features', { counter: (reg) => { reg.define(/^a thing$/, () => {}); } }, {});\n";
    const withTags = "const needs = [need('sandbox', 'These scenarios start a sandbox, and this host cannot make one.', () => true)];\n"
      + "runFeatures('features', { counter: (reg) => { reg.define(/^a thing$/, () => {}); } }, { needs });\n";
    w.runs = RUNTIMES.map((rt) => ({ rt, ...runCase(rt, { features: { 'counter.feature': feature }, body }) }));
    w.withNeeds = RUNTIMES.map((rt) => ({ rt, ...runCase(rt, { features: { 'counter.feature': feature }, body: withTags }) }));
  });

  reg.define(/^the system receives a failure code from the process, as it does for a project that uses need tags$/, (w) => {
    for (const set of [w.runs, w.withNeeds]) {
      for (const r of set) assert.ok(typeof r.status === 'number' && r.status !== 0, `${r.rt} must be red:\n${r.out}`);
    }
  });

  reg.define(/^the reader of the verdict sees the feature file refused$/, (w) => {
    for (const set of [w.runs, w.withNeeds]) {
      for (const r of set) {
        assert.ok(r.out.includes('features/counter.feature:3: error[invisible-character]: '), `${r.rt}:\n${r.out}`);
      }
    }
  });

  // --- Stage two: what a need does to the verdict and the manifest (every row on the four runtimes) ---
  defineShared(reg);
  reg.define(/^the reader of the verdict sees the message name "([a-z-]+)" as a need this host lacks$/, (w, name) => {
    onEach(w, (r) => assert.match(r.out, new RegExp(`error\\[all-unmet\\]: [^\\n]*need what this host lacks \\([^)]*${name}`), `${r.rt}:\n${r.out}`));
  });

  reg.define(/^the scenario "([^"]+)" in "([^"]+)" carries the tag "(@[^"]+)"$/, (w, title, file, tag) => {
    const sc = scenario(suite(w), title);
    sc.file = file;
    sc.tags.push(tag);
  });
  reg.define(/^a reader of the manifest finds a row for "([^"]+)" with three fields: the file, the title, and the status "unmet"$/, (w, title) => {
    onEach(w, (r) => {
      const row = rowsOf(r).find((x) => x.title === title);
      assert.ok(row, `${r.rt}:\n${r.read[MANIFEST]}`);
      assert.deepStrictEqual(Object.keys(row), ['file', 'title', 'status'], r.rt);
      assert.strictEqual(row.status, 'unmet', r.rt);
    });
  });
  reg.define(/^the row of "([^"]+)" has the status "([a-z]+)"$/, (w, title, status) => { onEach(w, (r) => assertRow(r, title, status)); });

  reg.define(/^the project declares the need "([a-z-]+)" once, with its explanation and its check$/, (w, name) => { declare(suite(w), name, 'true'); });
  reg.define(/^a full run ends on a host that has "([a-z-]+)" and another on a host that lacks it$/, (w, _name) => {
    const s = suite(w);
    const answers = (/** @type {string} */ a) => { for (const d of s.decls) d.answer = a; };
    s.besideBoth = true; // D165: the host that lacks the need still runs a plain scenario, so both hosts place a manifest, of one suite
    answers('true');
    runSuite(w);
    const has = w.runs;
    answers('false');
    runSuite(w);
    w.hosts = { has, lacks: w.runs };
  });
  reg.define(/^a reader compares the two manifests$/, (w) => {
    w.differ = w.hosts.has.map((/** @type {any} */ h, /** @type {number} */ i) => {
      const a = rowsOf(h);
      const b = rowsOf(w.hosts.lacks[i]);
      assert.strictEqual(a.length, b.length, `${h.rt}`);
      return { rt: h.rt, diff: a.map((x, j) => [x, b[j]]).filter(([x, y]) => JSON.stringify(x) !== JSON.stringify(y)) };
    });
  });
  reg.define(/^the reader finds them different only in the row of "([^"]+)", which has the status "unmet" on the host that lacks "([a-z-]+)"$/, (w, title, _name) => {
    for (const d of w.differ) {
      assert.strictEqual(d.diff.length, 1, `${d.rt}: ${JSON.stringify(d.diff)}`);
      assert.deepStrictEqual([d.diff[0][0].title, d.diff[0][1].title, d.diff[0][1].status], [title, title, 'unmet'], d.rt);
      assert.strictEqual(d.diff[0][0].status, 'passed', d.rt);
    }
  });

  reg.define(/^every scenario of the suite carries a tag naming the need "([a-z-]+)"$/, (w, name) => {
    const s = suite(w);
    s.everyUnmet = true; // D165: nothing runs in this suite, and the run is red (see needsRunnableBeside)
    if (s.scenarios.length === 0) scenario(s, 'a sandboxed run is confined');
    for (const sc of s.scenarios) sc.tags.push(`@needs:${name}`);
  });
  reg.define(/^the suite runs with a name filter that matches only "([^"]+)"$/, (w, title) => {
    // UNPROVEN ON BUN, a limit declared in the hand-over: with a name filter Bun runs no end-of-file hook when the one
    // test it reaches is a skipped one (the same limit name-filters.steps.js states for todo placeholders), and exits 0.
    runSuite(w, { filter: title, runtimes: ['Node', 'Deno', 'vitest'] });
  });

  reg.define(/^the scenarios "([^"]+)" and "([^"]+)" carry no need tag and pass$/, (w, a, b) => { scenario(suite(w), a); scenario(suite(w), b); });
  reg.define(/^the reader of the verdict sees "([^"]+)" reported by name with the need "([a-z-]+)"$/, (w, title, need) => {
    onEach(w, (r) => assert.ok(reportsUnmet(r.out, title, need), `${r.rt}:\n${r.out}`));
  });
  reg.define(/^a reader of the manifest finds rows for all three scenarios, the row of "([^"]+)" with the status "unmet" and the other two with the status "passed"$/, (w, title) => {
    onEach(w, (r) => {
      const rows = rowsOf(r);
      assert.strictEqual(rows.length, 3, `${r.rt}: ${r.read[MANIFEST]}`);
      for (const row of rows) assert.strictEqual(row.status, row.title === title ? 'unmet' : 'passed', `${r.rt}: ${JSON.stringify(row)}`);
    });
  });

  reg.define(/^the scenario "([^"]+)" carries a tag naming the need "([a-z-]+)" and the tag "(@[a-z]+)"$/, (w, title, name, tag) => {
    scenario(suite(w), title).tags.push(`@needs:${name}`, tag);
    w.last = title;
  });
  reg.define(/^a reader of the manifest finds its row with the status "unmet"$/, (w) => { onEach(w, (r) => assertRow(r, w.last, 'unmet')); });
  reg.define(/^the scenario's steps fail when they run$/, (w) => {
    const s = suite(w);
    const sc = s.scenarios[s.scenarios.length - 1];
    sc.sentences = ['a failing thing'];
    s.fails.add('a failing thing');
  });
  reg.define(/^a reader of the manifest finds the row of "([^"]+)" with the status "([a-z]+)"$/, (w, title, status) => { onEach(w, (r) => assertRow(r, title, status)); });

  reg.define(/^the project tells the runner(?:, in its test file,)? that this host is expected to have everything its scenarios need$/, (w) => { suite(w).everyNeedMet = true; });
  reg.define(/^the project declares the needs "([a-z-]+)" and "([a-z-]+)", each once, with its explanation and its check, and both checks answer yes on this host$/, (w, a, b) => {
    declare(suite(w), a); declare(suite(w), b);
  });
  reg.define(/^the scenario "([^"]+)" carries a tag naming "([a-z-]+)" and the scenario "([^"]+)" carries a tag naming "([a-z-]+)"$/, (w, t1, n1, t2, n2) => {
    scenario(suite(w), t1).tags.push(`@needs:${n1}`);
    scenario(suite(w), t2).tags.push(`@needs:${n2}`);
  });
  reg.define(/^the run shows both "([^"]+)" and "([^"]+)" running$/, (w, a, b) => { onEach(w, (r) => { assertRow(r, a, 'passed'); assertRow(r, b, 'passed'); }); });
  reg.define(/^the run reports no scenario as not run on this host$/, (w) => {
    // step-lint: allow unearned-absence -- guarded: reportsUnmet in needs-suite.js matches the unmet wording positively in the other rows
    onEach(w, (r) => { assert.ok(!r.out.includes('unmet'), `${r.rt}:\n${r.out}`); assert.ok(!rowsOf(r).some((x) => x.status === 'unmet'), r.rt); });
  });

  reg.define(/^the project declares the need "([a-z-]+)" once, at line (\d+) of its file "needs\.js", with its explanation and its check, which answers no on this host$/, (w, name, line) => {
    declare(suite(w), name, 'false', undefined, Number(line));
  });
  reg.define(/^the scenario "([^"]+)" carries a tag naming "([a-z-]+)"$/, (w, title, name) => { scenario(suite(w), title).tags.push(`@needs:${name}`); });
  reg.define(/^the suite runs on this host in either runner$/, (w) => { runSuite(w); });

  // --- Unit 13: a scenario the test file itself skips (D39, D110), on Node, Bun, Deno and vitest each (D153) ---
  // The test file is built from code (needs-suite.js bodyText, skipcase.js): a wrapper around the runtime's own test
  // function that calls the runtime's skip for that one scenario, bound with bindRunner, as a project writes it.
  // UNPROVEN: the Rust runner has no way to skip a scenario from a test file (D110), so no row stands for it.
  reg.define(/^a test file for the JavaScript runner that turns the scenario "([^"]+)" into a skipped test itself$/, (w, title) => {
    const s = suite(w);
    scenario(s, title);
    s.skipsOwn = title;
  });
  reg.define(/^no tag on "([^"]+)" names a need$/, (w, title) => {
    assert.deepStrictEqual(scenario(suite(w), title).tags.filter((t) => t.startsWith('@needs:')), []);
  });
  reg.define(/^a manifest from an earlier full run is on disk$/, (w) => { suite(w).seedManifest = true; });
  reg.define(/^every other scenario of the suite passes$/, (w) => { scenario(suite(w), 'the counter is saved'); });
  reg.define(/^a feature that test file runs holds the sentence "([^"]+)", which has no step code and is listed in no debt register$/, (w, sentence) => {
    const s = suite(w);
    scenario(s, 'the counter is lit').sentences = [sentence];
    s.noCode.add(sentence);
  });
  reg.define(/^the run names "([a-z]+(?: [a-z]+)+)"$/, (w, title) => {
    onEach(w, (r) => assert.ok(r.out.includes(`error[untagged-skip]: the test file skipped the scenario "Sandboxed runs :: ${title}"`), `${r.rt}:\n${r.out}`));
  });
  reg.define(/^the reader of the verdict sees the message say to declare what the scenario needs of a host$/, (w) => {
    onEach(w, (r) => assert.ok(r.out.includes('and no need tag on it names a need this host lacks. Tag it @needs:<name> and declare that need, in place of the skip in the test file.'), `${r.rt}:\n${r.out}`));
  });
  reg.define(/^a reader of the manifest finds the earlier manifest byte-for-byte as it was$/, (w) => {
    onEach(w, (r) => {
      assert.strictEqual(r.read[MANIFEST], SEED, `${r.rt}: the earlier manifest stays:\n${r.out}`);
      // no pending file is left that a later run would take as this run's (on Bun the check's own record is read)
      assert.ok(!(r.pending ? r.pending[MANIFEST] : r.read[`${MANIFEST}.pending`]), `${r.rt}: no pending file`);
    });
  });
  reg.define(/^the run also names "([^"]+)" as a sentence with no step code$/, (w, sentence) => {
    onEach(w, (r) => {
      assert.match(r.out, /unbound steps would register as TODO/, r.rt);
      assert.ok(r.out.includes(`// ${sentence}`), `${r.rt}:\n${r.out}`);
    });
  });

  reg.define(/^the run names "([a-z-]+)"$/, (w, name) => { onEach(w, (r) => assert.ok(r.out.includes(`the check of the need "${name}"`), `${r.rt}:\n${r.out}`)); });
  reg.define(/^the message names "needs\.js", line (\d+), as the declaration whose check answered no$/, (w, line) => {
    onEach(w, (r) => assert.ok(r.out.includes(`needs.js:${line}: error[host-lacks-need]: `), `${r.rt}:\n${r.out}`));
  });
  reg.define(/^every scenario with no need tag passes$/, (w) => { w.passes = true; });
  reg.define(/^the run names "([a-z-]+)" for the directory as a whole$/, (w, name) => {
    onEach(w, (r) => {
      assert.strictEqual((r.out.match(/error\[host-lacks-need\]/g) ?? []).length, 1, `${r.rt}: once for the directory:\n${r.out}`);
      assert.ok(r.out.includes(`the check of the need "${name}"`), `${r.rt}:\n${r.out}`);
    });
  });
};
