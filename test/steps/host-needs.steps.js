// @ts-check
'use strict';
// Steps for scope/0.13/features/host-needs.feature: the scenarios of stage one
// of unit 12 (the declaration, the tag, the refusals that need no run). Every
// scenario that names no runtime is run on Node, Bun, Deno and vitest each
// (D153): each When builds the suite from code in a folder of its own
// (fixtures/needs/spawn.js, never a committed feature file: a fixture holding a
// refused tag would break the checks that read every feature file) and runs it
// on each of the four; each Then holds on every one of them. "Either runner":
// this repository holds the JavaScript runner; the Rust runner's rows are in
// the debt register.
const assert = require('node:assert');
const { runCase, RUNTIMES, ROOT } = require('../../fixtures/needs/spawn');
const { suite, scenario, declare, runSuite, rowsOf, onEach: onEachRun, assertRow, reportsUnmet, defineShared, MANIFEST, EXPLAINED: SUITE_EXPLAINED } = require('./needs-suite');

const INDEX = JSON.stringify(`${ROOT}/index.js`);
const EXPLAINED = 'These scenarios start a sandbox, and this host cannot make one.';

/**
 * What a row declares of its suite.
 * @typedef {{ scenario: string, tagLine: string | null, tagLineAt: number, declared: boolean, explanation: string | undefined,
 *   answer: string, needsAt: number, twiceAt: number | null, tagNamed: string | null }} Plan
 */

/** @returns {Plan} */
function plan() {
  return { scenario: 'a sandboxed run is confined', tagLine: null, tagLineAt: 3, declared: false, explanation: EXPLAINED,
    answer: 'true', needsAt: 2, twiceAt: null, tagNamed: null };
}

/** The feature file: the tag line stands on line `tagLineAt`. @param {Plan} p */
function featureText(p) {
  const lines = ['Feature: Sandboxed runs'];
  while (lines.length < p.tagLineAt - 1) lines.push('  A line of the feature narrative.');
  if (p.tagLine) lines.push(`  ${p.tagLine}`);
  lines.push(`  Scenario: ${p.scenario}`, '    Given a thing');
  return `${lines.join('\n')}\n`;
}

/** needs.js: `need(...)` stands on line `needsAt`, and on `twiceAt` for a second. @param {Plan} p */
function needsText(p) {
  const decl = `  need('sandbox', ${p.explanation === undefined ? 'undefined' : JSON.stringify(p.explanation)}, () => ${p.answer}),`;
  const lines = ["'use strict';", `const { need } = require(${INDEX});`, 'module.exports = ['];
  while (lines.length < p.needsAt - 1) lines.push('');
  lines.push(decl);
  if (p.twiceAt !== null) {
    while (lines.length < p.twiceAt - 1) lines.push('');
    lines.push(decl);
  }
  lines.push('];');
  return `${lines.join('\n')}\n`;
}

/**
 * Run the plan on the four runtimes.
 * @param {any} w @param {{ manifest?: boolean }} [how]
 */
// A marker no runtime hides (second read, F7.3: vitest hides the console of a passing test): a file in the project folder.
const RAN = 'gnt-ran.txt';
const MARK = (/** @type {string} */ what) => `require('node:fs').appendFileSync(${JSON.stringify(RAN)}, '${what}\\n');`;
function runPlan(w, how = {}) {
  const p = /** @type {Plan} */ (w.plan);
  const opts = [p.declared ? "needs: require('./needs.js')" : '', how.manifest ? "manifest: 'features/run-manifest.ndjson'" : ''].filter(Boolean).join(', ');
  const body = `runFeatures('features', { sandbox: (reg) => { reg.define(/^a thing$/, () => { ${MARK('ran')} }); } }, { ${opts} });\n`
    + `${MARK('past')}\n`;
  w.runs = RUNTIMES.map((rt) => ({ rt, ...runCase(rt, {
    features: { 'sandbox.feature': featureText(p) },
    files: p.declared ? { 'needs.js': needsText(p) } : {},
    body,
    read: ['features/run-manifest.ndjson', RAN],
  }) }));
}

/** @param {any} w @param {(r: { rt: string, status: number | null, out: string, read: Record<string, string | null> }) => void} each */
const onEach = (w, each) => { for (const r of w.runs) each(r); };

const red = (/** @type {{ rt: string, status: number | null, out: string }} */ r) => {
  assert.ok(typeof r.status === 'number' && r.status !== 0, `${r.rt} must end with a failure code; got ${r.status}:\n${r.out}`);
};

/** @param {string} where as the feature writes it: `"needs.js", line 8` @returns {string[]} the places, `needs.js:8` */
function placesOf(where) {
  return [...where.matchAll(/"([^"]+)", line (\d+)/g)].map((m) => `${m[1]}:${m[2]}`);
}

/** The folder of a case is the working directory, so a feature file is named from `features/`. @param {string} f */
const featureAt = (f) => `features/${f}`;

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  defineShared(reg);
  reg.define(/^the project declares the need "([a-z-]+)" once, with its explanation and its check$/, (w, name) => {
    declare(suite(w), name);
    if (name !== 'sandbox') return;
    w.plan ??= plan();
    w.plan.declared = true;
  });

  reg.define(/^the project declares no need "([a-z-]+)"$/, (w, name) => {
    assert.strictEqual(name, 'sandbox');
    w.plan ??= plan();
    w.plan.declared = false;
  });

  reg.define(/^a project that declares no need and whose feature files carry no need tag$/, (w) => {
    w.plan = plan();
  });

  reg.define(/^the scenario "([^"]+)" in "([^"]+)" carries, on line (\d+), a tag naming the need "([a-z-]+)"$/, (w, title, file, line, name) => {
    w.plan ??= plan();
    Object.assign(w.plan, { scenario: title, tagLine: `@needs:${name}`, tagLineAt: Number(line), file });
  });

  reg.define(/^the scenario "([^"]+)" in "([^"]+)" carries, on line (\d+), the tag "(@[^"]*)"$/, (w, title, file, line, tag) => {
    w.plan ??= plan();
    Object.assign(w.plan, { scenario: title, tagLine: tag, tagLineAt: Number(line), file });
  });

  reg.define(/^the scenario "([^"]+)" in "([^"]+)" has, on line (\d+), the tag line "([^"]+)"$/, (w, title, file, line, tagLine) => {
    w.plan ??= plan();
    Object.assign(w.plan, { scenario: title, tagLine, tagLineAt: Number(line), file });
  });

  reg.define(/^the scenario "([^"]+)" carries the tag "(@[^"]+)"$/, (w, title, tag) => {
    if (tag === '@needs:sandbox-tool') { scenario(suite(w), title).tags.push(tag); return; }
    w.plan ??= plan();
    Object.assign(w.plan, { scenario: title, tagLine: tag });
  });

  reg.define(/^every scenario of the suite passes$/, (w) => {
    assert.ok(w.plan, 'a plan');
  });

  reg.define(/^the scenario "([^"]+)" carries a tag naming "([a-z-]+)"$/, (w, title, name) => {
    w.plan ??= plan();
    Object.assign(w.plan, { scenario: title, tagLine: `@needs:${name}` });
  });

  reg.define(/^the project declares the need "([a-z-]+)", at line (\d+) of its file "needs\.js", with (no explanation|the one-word explanation "([a-z]+)") and its check$/,
    (w, name, line, which, word) => {
      assert.strictEqual(name, 'sandbox');
      w.plan ??= plan();
      Object.assign(w.plan, { declared: true, needsAt: Number(line), explanation: which === 'no explanation' ? undefined : word });
    });

  reg.define(/^the project declares the need "([a-z-]+)" at line (\d+) of its file "needs\.js", with its explanation and its check$/, (w, name, line) => {
    assert.strictEqual(name, 'sandbox');
    w.plan ??= plan();
    Object.assign(w.plan, { declared: true, needsAt: Number(line) });
  });

  reg.define(/^the check for "([a-z-]+)" raises an error$/, (w, _name) => {
    w.plan.answer = "(() => { throw new Error('no probe'); })()";
  });

  reg.define(/^the check for "([a-z-]+)" answers "maybe" instead of yes or no$/, (w, _name) => {
    w.plan.answer = "'maybe'";
  });

  reg.define(/^the project declares "([a-z-]+)" a second time, at line (\d+) of "needs\.js"$/, (w, name, line) => {
    w.plan.twiceAt = Number(line);
  });

  reg.define(/^the suite runs$/, (w) => { runPlan(w); });
  reg.define(/^the suite runs in either runner$/, (w) => { runPlan(w); });

  reg.define(/^the reader of the verdict finds no message about needs$/, (w) => {
    // The folder's own name carries "needs": it is taken out before reading.
    // step-lint: allow unearned-absence -- guarded: the same run's refusals are asserted positively by the rows that name the need, and test/host-needs-run.test.js shows the words need and error[ in a run that has them
    onEach(w, (r) => assert.ok(!/need|error\[/i.test(r.out.replace(/gnt-needs|fixtures\/\.manifest-out\/needs-\d+-\d+/g, '')),
      `${r.rt} must say nothing about needs:\n${r.out}`));
  });

  reg.define(/^the run names "([a-z-]+)" as a need used in a feature file and not declared by the project$/, (w, name) => {
    onEach(w, (r) => assert.ok(r.out.includes(`error[undeclared-need]: the tag @needs:${name} names the need "${name}", which the needs of "features" do not declare`),
      `${r.rt}:\n${r.out}`));
  });

  reg.define(/^the message names "([^"]+)", line (\d+)$/, (w, file, line) => {
    const at = file === 'needs.js' ? file : featureAt(file);
    onEach(w, (r) => assert.ok(r.out.includes(`${at}:${line}: error[`), `${r.rt} must name ${file}, line ${line}:\n${r.out}`));
  });

  reg.define(/^the refusal names "([^"]+)", line (\d+)$/, (w, file, line) => {
    const at = file === 'needs.js' ? file : featureAt(file);
    onEach(w, (r) => assert.ok(r.out.includes(`${at}:${line}: error[`), `${r.rt} must name ${file}, line ${line}:\n${r.out}`));
  });

  reg.define(/^the author sees a refusal that names "([^"]+)" and says how a need tag is written$/, (w, part) => {
    onEach(w, (r) => {
      red(r);
      const named = `the tag ${part} looks like a need tag and is not one`;
      const word = `the word ${part} on this tag line looks like a need tag and is not one`;
      assert.ok(r.out.includes(named) || r.out.includes(word), `${r.rt} must name ${part}:\n${r.out}`);
      assert.ok(r.out.includes('Write a need tag as @needs: and the need\'s name, in lowercase letters, digits and hyphens, beginning with a letter, such as @needs:sandbox'),
        `${r.rt} must say how a need tag is written:\n${r.out}`);
      assert.ok(r.out.includes('error[near-miss-need-tag]'), r.out);
    });
  });

  reg.define(/^no scenario from "([^"]+)" runs$/, (w, _file) => {
    // the marker file is written positively on all four runtimes by test/host-needs-second-read.test.js ("F7.3")
    onEach(w, (r) => assert.ok(r.read[RAN] === null, `${r.rt} must run nothing of the file (marker file: ${r.read[RAN]}):\n${r.out}`));
  });

  reg.define(/^the project's author sees a refusal naming "([a-z-]+)" and saying a need must be explained in a sentence$/, (w, name) => {
    onEach(w, (r) => {
      red(r);
      assert.ok(new RegExp(`error\\[unexplained-need\\]: the need "${name}" (has no explanation|is explained in one word \\("[a-z]+"\\))\\. Explain it in a sentence`).test(r.out),
        `${r.rt}:\n${r.out}`);
    });
  });

  reg.define(/^the run names "([a-z-]+)"$/, (w, name) => {
    onEach(w, (r) => assert.ok(r.out.includes(`the need "${name}"`) || r.out.includes(`the check of the need "${name}"`), `${r.rt} must name ${name}:\n${r.out}`));
  });

  reg.define(/^the message names ("[^"]+", line \d+), and ("[^"]+", line \d+)$/, (w, first, second) => {
    const places = [...placesOf(first), ...placesOf(second)];
    onEach(w, (r) => {
      // The second declaration leads the message; the first is named inside it.
      assert.ok(r.out.includes(`${places[1]}: error[duplicate-need]: `), `${r.rt} must lead with ${places[1]}:\n${r.out}`);
      assert.ok(r.out.includes(`the first declaration is at ${places[0]}`), `${r.rt} must name ${places[0]}:\n${r.out}`);
    });
  });

  reg.define(/^the run neither runs "([^"]+)" nor reports it as not run on this host$/, (w, _title) => {
    onEach(w, (r) => {
      // step-lint: allow unearned-absence -- guarded: test/host-needs-second-read.test.js ("F7.3") reads the same marker file, positively, on all four runtimes
      assert.ok(!(r.read[RAN] ?? '').includes('ran'), `${r.rt} ran the scenario:\n${r.out}`);
      // step-lint: allow unearned-absence -- guarded: reportsUnmet in needs-suite.js matches the same words positively where a scenario is unmet
      assert.ok(!/unmet|not run on this host/.test(r.out), `${r.rt} reported the scenario as not run on this host:\n${r.out}`);
    });
  });

  // --- Stage two: what a need does to a run (every row on the four runtimes) ---

  reg.define(/^the project declares the need "([a-z-]+)" once, at line (\d+) of its file "needs\.js", with its explanation and its check$/, (w, name, line) => {
    declare(suite(w), name, 'true', SUITE_EXPLAINED, Number(line));
  });

  reg.define(/^no scenario carries a tag naming "([a-z-]+)"$/, (w, _name) => { scenario(suite(w), 'the counter is saved'); });

  reg.define(/^the run names "([a-z-]+)" as a need declared by the project and used by no feature file$/, (w, name) => {
    onEachRun(w, (r) => assert.ok(r.out.includes(`error[unused-need]: the needs of "features" declare "${name}"`), `${r.rt}:\n${r.out}`));
  });

  // D139: the two test files are two shards of one directory, except a name filter, which a whole-directory call carries.
  reg.define(/^the only scenario whose tag names "([a-z-]+)" is "([^"]+)", in the feature that "([a-z]+)\.test\.js" runs$/, (w, name, title, file) => {
    const s = suite(w);
    s.shards = { elevated: file, scenario: title, need: name };
  });
  reg.define(/^every scenario of the feature that "([a-z]+)\.test\.js" runs passes and none of them names "([a-z-]+)"$/, (w, file, _name) => {
    suite(w).shards.counter = file;
  });
  /** @param {any} w @param {boolean} filtered */
  const shardRun = (w, filtered) => {
    const s = suite(w);
    const e = s.shards;
    const features = {
      [`${e.elevated}.feature`]: `Feature: Elevated\n  @needs:${e.need}\n  Scenario: ${e.scenario}\n    Given a thing\n`,
      [`${e.counter}.feature`]: 'Feature: Counter\n  Scenario: the counter is saved\n    Given a thing\n',
    };
    const needs = `[need(${JSON.stringify(e.need)}, ${JSON.stringify(SUITE_EXPLAINED)}, () => true)]`;
    const defs = (/** @type {string} */ k) => `{ ${k}: (reg) => { reg.define(/^a thing$/, () => {}); } }`;
    const whole = { features, body: `runFeatures('features', { ${e.elevated}: (reg) => { reg.define(/^a thing$/, () => {}); }, ${e.counter}: (reg) => { reg.define(/^a thing$/, () => {}); } }, { needs: ${needs} });\n` };
    if (filtered) {
      // One call for the whole directory: a name filter that reaches no scenario of a test file is red by itself since 0.12.1.
      runSuite(w, { filter: 'the counter is saved', case: whole });
      return;
    }
    // NARROWED (for review): only the vitest reporter lets a directory be split over test files (`only`), so on
    // Node, Bun and Deno the test file counter.test.js calls the whole directory, and the declared need is judged in that call.
    runSuite(w, { caseFor: (rt) => (rt === 'vitest' ? { features, entries: {
      [e.elevated]: `runFeatures('features', ${defs(e.elevated)}, { only: [${JSON.stringify(e.elevated)}], needs: ${needs} });\n`,
      [e.counter]: `runFeatures('features', ${defs(e.counter)}, { only: [${JSON.stringify(e.counter)}], needs: ${needs} });\n`,
    }, only: [e.counter], body: '' } : whole) });
  };
  reg.define(/^a run of the test file "[a-z]+\.test\.js" alone ends$/, (w) => { shardRun(w, false); });
  reg.define(/^a run with a name filter that matches only "the counter is saved" ends$/, (w) => { shardRun(w, true); });
  reg.define(/^the run shows "([^"]+)" running and passing$/, (w, title) => {
    onEachRun(w, (r) => assertRow(r, title, 'passed'));
  });
  reg.define(/^the reader of the verdict finds no message about "([a-z-]+)"$/, (w, name) => {
    onEachRun(w, (r) => assert.ok(!r.out.includes(name), `${r.rt} must say nothing about ${name}:\n${r.out}`));
  });

  reg.define(/^the project declares the need "([a-z-]+)" once, with the explanation "([^"]+)" and its check, which answers no on this host$/, (w, name, explanation) => {
    declare(suite(w), name, 'false', explanation);
  });
  reg.define(/^the scenarios "([^"]+)" and "([^"]+)" each carry a tag naming "([a-z-]+)"$/, (w, a, b, name) => {
    for (const t of [a, b]) scenario(suite(w), t).tags.push(`@needs:${name}`);
  });
  reg.define(/^the reader of the verdict sees each of the two scenarios reported by name as not run on this host$/, (w) => {
    onEachRun(w, (r) => {
      for (const t of w.suite.scenarios) assert.ok(reportsUnmet(r.out, t.title, 'sandbox'), `${r.rt}: ${t.title}:\n${r.out}`);
    });
  });
  reg.define(/^beside each of them the reader sees "([a-z-]+)" and "([^"]+)"$/, (w, name, explanation) => {
    onEachRun(w, (r) => {
      const lines = r.out.split('\n').filter((/** @type {string} */ l) => l.includes(': unmet: '));
      assert.strictEqual(lines.length, 2, `${r.rt}:\n${r.out}`);
      for (const l of lines) assert.ok(l.includes(`It needs ${name}: ${explanation}`), `${r.rt}: ${l}`);
    });
  });

  reg.define(/^its sentence "([^"]+)" has no step code$/, (w, sentence) => {
    const s = suite(w);
    s.scenarios[s.scenarios.length - 1].sentences.push(sentence);
    s.noCode.add(sentence);
    w.sentence = sentence;
  });
  reg.define(/^the run names "([^"]+)" as a sentence with no step code$/, (w, sentence) => {
    onEachRun(w, (r) => assert.ok(r.out.includes(sentence) && /no step code|undefined step|unbound/i.test(r.out), `${r.rt}:\n${r.out}`));
  });
  reg.define(/^the pattern for its sentence "([^"]+)", `([^`]+)`, is used by that scenario only$/, (w, sentence, pattern) => {
    const s = suite(w);
    s.scenarios[s.scenarios.length - 1].sentences.push(sentence);
    w.pattern = pattern;
  });
  reg.define(/^the run does not name `([^`]+)` as a definition no scenario uses$/, (w, pattern) => {
    onEachRun(w, (r) => assert.ok(!r.out.includes(pattern.replace(/^\//, '').replace(/\/$/, '')) && !/(defines?|definition).*(no scenario|unused|never used)/i.test(r.out), `${r.rt}:\n${r.out}`));
  });

  reg.define(/^the feature "([^"]+)" carries a tag naming the need "([a-z-]+)" and holds (\d+) scenarios$/, (w, title, name, n) => {
    const s = suite(w);
    s.featureTitle = title;
    s.featureTags.push(`@needs:${name}`);
    for (let i = 1; i <= Number(n); i += 1) scenario(s, `scenario number ${i}`);
  });
  reg.define(/^the run reports all (\d+) scenarios of "([^"]+)" as not run on this host$/, (w, n, _title) => {
    onEachRun(w, (r) => {
      const rows = rowsOf(r);
      assert.strictEqual(rows.filter((x) => x.status === 'unmet').length, Number(n), `${r.rt}: ${r.read[MANIFEST]}`);
      assert.strictEqual((r.out.match(/: unmet: /g) ?? []).length, Number(n), `${r.rt}:\n${r.out}`);
    });
  });
  reg.define(/^a scenario outline with a three-row examples table carries a tag naming the need "([a-z-]+)"$/, (w, _name) => {
    suite(w).outlineRows = 3;
  });
  reg.define(/^the run reports all (\d+) rows of the outline as not run on this host$/, (w, n) => {
    onEachRun(w, (r) => {
      assert.strictEqual(rowsOf(r).filter((x) => x.status === 'unmet').length, Number(n), `${r.rt}: ${r.read[MANIFEST]}`);
      assert.strictEqual((r.out.match(/: unmet: /g) ?? []).length, Number(n), `${r.rt}:\n${r.out}`);
    });
  });

  reg.define(/^the project declares the needs "([a-z-]+)", "([a-z-]+)" and "([a-z-]+)", each once, with its explanation and its check$/, (w, a, b, c) => {
    for (const n of [a, b, c]) declare(suite(w), n, 'true', `These scenarios need ${n}.`);
  });
  reg.define(/^the scenario "([^"]+)" carries tags naming "([a-z-]+)", "([a-z-]+)" and "([a-z-]+)"$/, (w, title, a, b, c) => {
    scenario(suite(w), title).tags.push(`@needs:${a}`, `@needs:${b}`, `@needs:${c}`);
  });
  reg.define(/^this host has "([a-z-]+)" and lacks "([a-z-]+)" and "([a-z-]+)"$/, (w, has, a, b) => {
    for (const d of suite(w).decls) d.answer = d.name === has ? 'true' : 'false';
    assert.ok(suite(w).decls.some((d) => d.name === a) && suite(w).decls.some((d) => d.name === b));
  });
  reg.define(/^the run names "([a-z-]+)" and "([a-z-]+)" as the needs this host lacks, and not "([a-z-]+)"$/, (w, a, b, not) => {
    onEachRun(w, (r) => {
      assert.ok(r.out.includes(`It needs ${a}: `) && r.out.includes(`It needs ${b}: `), `${r.rt}:\n${r.out}`);
      // step-lint: allow unearned-absence -- guarded: the same run asserts the 'It needs <name>: ' wording positively for the lacking needs just above
      assert.ok(!r.out.includes(`It needs ${not}: `), `${r.rt}:\n${r.out}`);
    });
  });

  // --- On vitest: a directory of three feature files, one test file each (D53) ---
  reg.define(/^no test file reports "([a-z-]+)" as a need declared and used by no feature file$/, (w, name) => {
    // step-lint: allow unearned-absence -- guarded: test/host-needs-run.test.js asserts the unused-need refusal positively on the same vitest shards
    onEachRun(w, (r) => assert.ok(!r.out.includes('unused-need') && !r.out.includes(name + '" declared'), `${r.rt}:\n${r.out}`));
  });
  reg.define(/^no test file reports "([a-z-]+)" as a need used in a feature file and not declared$/, (w, _name) => {
    // step-lint: allow unearned-absence -- guarded: test/host-needs-run.test.js asserts the undeclared-need refusal positively
    onEachRun(w, (r) => assert.ok(!r.out.includes('undeclared-need'), `${r.rt}:\n${r.out}`));
  });
};
