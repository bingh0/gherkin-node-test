// @ts-check
'use strict';
// A suite of one feature directory, described by the Givens of host-needs.feature
// and host-skips-in-the-verdict.feature, built from code in a folder of its own
// (fixtures/needs/spawn.js) and run on Node, Bun, Deno and vitest each (D153).
// Used by test/steps/host-needs.steps.js and host-skips-in-the-verdict.steps.js:
// the Givens fill `w.suite`, a When runs it, and each Then holds on every
// runtime. The manifest is the place every runtime shows a scenario that ran
// and passed (vitest shows no console line of a passing test).
const assert = require('node:assert');
const { runCase, RUNTIMES, ROOT } = require('../../fixtures/needs/spawn');
const { skipBody, SEED } = require('../../fixtures/needs/skipcase');

const INDEX = JSON.stringify(`${ROOT}/index.js`);
const MANIFEST = 'features/run-manifest.ndjson';
const EXPLAINED = 'These scenarios start a sandbox, and this host cannot make one.';

/**
 * @typedef {{ title: string, tags: string[], sentences: string[], file: string }} Scn
 * @typedef {{ name: string, answer: string, explanation: string, line: number | null }} Decl
 * @typedef {{ decls: Decl[], scenarios: Scn[], featureTags: string[], featureTitle: string, outlineRows: number, everyNeedMet: boolean,
 *   everyUnmet?: boolean, besideBoth?: boolean, skipsOwn?: string, skipsAll?: boolean, noManifest?: boolean, seedManifest?: boolean, runBuilder?: (w: any) => any, shards?: any, noCode: Set<string>, codeOf: string[], fails: Set<string>, dirFeatures: number, taggedFeature: number | null, hostAnswers: Record<string, string> }} Suite
 */

/** @param {any} w @returns {Suite} */
function suite(w) {
  w.suite ??= { decls: [], scenarios: [], featureTags: [], featureTitle: 'Sandboxed runs', outlineRows: 0, everyNeedMet: false,
    noCode: new Set(), codeOf: [], fails: new Set(), dirFeatures: 0, taggedFeature: null, hostAnswers: {} };
  return w.suite;
}

/** @param {Suite} s @param {string} title @returns {Scn} */
function scenario(s, title) {
  let sc = s.scenarios.find((x) => x.title === title);
  if (!sc) { sc = { title, tags: [], sentences: ['a thing'], file: 'sandbox.feature' }; s.scenarios.push(sc); }
  return sc;
}

/** @param {Suite} s @param {string} name @param {string} [answer] @param {string} [explanation] @param {number | null} [line] */
function declare(s, name, answer = 'true', explanation = EXPLAINED, line = null) {
  s.decls.push({ name, answer, explanation, line });
}

/** The needs.js text: each declaration on its own line, from `line` when it names one. @param {Suite} s */
function needsText(s) {
  const lines = ["'use strict';", `const { need } = require(${INDEX});`, 'module.exports = ['];
  for (const d of s.decls) {
    while (d.line !== null && lines.length < d.line - 1) lines.push('');
    lines.push(`  need(${JSON.stringify(d.name)}, ${JSON.stringify(d.explanation)}, () => ${d.answer}),`);
  }
  lines.push('];');
  return `${lines.join('\n')}\n`;
}

/**
 * D165 (unit 18): a run in which every scenario is unmet places no manifest, so a suite that its Givens leave with no
 * scenario that runs on this host (each scenario carries a need tag the host lacks, or @skip, or @todo) gets one plain
 * scenario in a feature file of its own beside the others, so that the manifest the sentence reads is placed. The Givens
 * of a scenario that says "every scenario of the suite carries a tag naming the need" (`everyUnmet`) build a suite in
 * which nothing runs, and get none: that run is the red one. The sentences are unchanged; only the suite gains a scenario.
 * @param {Suite} s @returns {boolean}
 */
function needsRunnableBeside(s) {
  if (s.everyUnmet) return false;
  if (s.besideBoth) return true; // the two hosts of one scenario run the same suite
  const lacking = new Set(s.decls.filter((d) => d.answer === 'false').map((d) => d.name));
  if (lacking.size === 0) return false;
  /** @param {string} t */
  const lackingNeed = (t) => t.startsWith('@needs:') && lacking.has(t.slice('@needs:'.length));
  /** @param {string[]} tags */
  const held = (tags) => tags.some((t) => lackingNeed(t) || t === '@skip' || t === '@todo');
  const featureHeld = held(s.featureTags);
  if (s.scenarios.length === 0 && s.outlineRows === 0) return false; // buildCase adds a scenario that runs
  // the outline's rows carry the need "sandbox" (see featureFiles) unless the feature's own tag does
  const outlineHeld = s.outlineRows === 0 || featureHeld || lacking.has('sandbox');
  const nothingRuns = outlineHeld && (featureHeld || s.scenarios.every((sc) => held(sc.tags)));
  const someUnmet = featureHeld || (s.outlineRows > 0 && outlineHeld) || s.scenarios.some((sc) => sc.tags.some(lackingNeed));
  return nothingRuns && someUnmet;
}

/** @param {Suite} s @returns {Record<string, string>} the feature files */
function featureFiles(s) {
  /** @type {Record<string, string>} */
  const out = {};
  const files = [...new Set(s.scenarios.map((x) => x.file))];
  if (files.length === 0) files.push('sandbox.feature');
  for (const file of files) {
    const mine = s.scenarios.filter((x) => x.file === file);
    let text = `${s.featureTags.map((t) => `${t}\n`).join('')}Feature: ${s.featureTitle}\n`;
    for (const sc of mine) {
      if (sc.tags.length > 0) text += `  ${sc.tags.join(' ')}\n`;
      text += `  Scenario: ${sc.title}\n${sc.sentences.map((x, i) => `    ${i === 0 ? 'Given' : 'And'} ${x}\n`).join('')}`;
    }
    if (s.outlineRows > 0) {
      text += `  ${s.featureTags.length > 0 ? '' : '@needs:sandbox'}\n  Scenario Outline: a sandboxed row <n>\n    Given a thing\n    Examples:\n      | n |\n`
        + Array.from({ length: s.outlineRows }, (_, i) => `      | ${i + 1} |\n`).join('');
    }
    out[file] = text;
  }
  if (needsRunnableBeside(s)) out['beside.feature'] = 'Feature: Beside\n  Scenario: a plain scenario runs\n    Given a thing\n';
  return out;
}

/** @param {Suite} s the definer of the feature `sandbox` */
function definerText(s) {
  // Only what a scenario or an outline row says (and `codeOf`): a definition nothing says is a red check of the
  // runner's own, and a run red for one places no manifest where no row failed (D185).
  const sentences = new Set([...(s.outlineRows > 0 ? ['a thing'] : []), ...s.scenarios.flatMap((x) => x.sentences), ...s.codeOf]);
  const defs = [...sentences].filter((x) => !s.noCode.has(x)).map((x) => {
    const body = s.fails.has(x) ? "{ throw new Error('the steps fail'); }" : '{}';
    return `reg.define(/^${x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$/, () => ${body});`;
  });
  const beside = needsRunnableBeside(s) ? ", beside: (reg) => { reg.define(/^a thing$/, () => {}); }" : '';
  return `{ sandbox: (reg) => { ${defs.join(' ')} }${beside} }`;
}

/**
 * The test file for the whole directory. With `skipsOwn` (unit 13), the test file turns that scenario into a skipped
 * test itself, through a wrapper around the runtime's own test function (skipcase.js), the one a project writes.
 * @param {Suite} s @param {import('../../fixtures/needs/spawn').Runtime} [rt]
 */
function bodyText(s, rt) {
  const opts = [s.decls.length > 0 ? "needs: require('./needs.js')" : '', s.noManifest ? '' : `manifest: ${JSON.stringify(MANIFEST)}`, s.everyNeedMet ? 'everyNeedMet: true' : ''].filter(Boolean);
  // Unit 13b (D161): the test file skips the whole call, its scenarios and its checks: `describe.skip` where the call still runs
  // (vitest), a wrapper that skips every title where it would never run (Node: the callback of describe.skip is not run; Bun: it runs but its end hook does not, so the run is red by the check's own line: see the F4 pin in test/untagged-skip.test.js).
  if (s.skipsAll) return skipBody(/** @type {any} */ (rt), { shape: rt === 'vitest' ? 'describe' : 'wrapper', match: [''], definers: definerText(s), opts: `{ ${opts.join(', ')} }` });
  if (s.skipsOwn !== undefined) return skipBody(/** @type {any} */ (rt), { shape: 'wrapper', match: [s.skipsOwn], definers: definerText(s), opts: `{ ${opts.join(', ')} }` });
  return `runFeatures('features', ${definerText(s)}, { ${opts.join(', ')} });\n`;
}

/** @param {Suite} s @param {import('../../fixtures/needs/spawn').Runtime} [rt] @returns {import('../../fixtures/needs/spawn').Case} */
function buildCase(s, rt) {
  // A suite with no scenario at all still holds the one the project's other scenarios stand beside.
  if (s.scenarios.length === 0 && s.outlineRows === 0) scenario(s, 'the counter is saved');
  /** @type {Record<string, string>} */
  const files = s.decls.length > 0 ? { 'needs.js': needsText(s) } : {};
  if (s.seedManifest) files[MANIFEST] = SEED; // an earlier full run's manifest, on disk before this run
  return { features: featureFiles(s), files, body: bodyText(s, rt), read: s.skipsOwn !== undefined || s.skipsAll || s.seedManifest ? [MANIFEST, `${MANIFEST}.pending`] : [MANIFEST] };
}

/** @param {string} rt @param {string | undefined} filter */
const filterArgs = (rt, filter) => (filter === undefined ? [] : rt === 'Node' ? [`--test-name-pattern=${filter}`] : rt === 'Deno' ? ['--filter', filter] : ['-t', filter]);

/**
 * Run the suite on the four runtimes.
 * @param {any} w @param {{ filter?: string, case?: import('../../fixtures/needs/spawn').Case, runtimes?: import('../../fixtures/needs/spawn').Runtime[], caseFor?: (rt: string) => import('../../fixtures/needs/spawn').Case }} [how]
 */
function runSuite(w, how = {}) {
  const c = how.case ?? (how.caseFor ? /** @type {any} */ (null) : buildCase(suite(w), undefined));
  w.runs = (how.runtimes ?? RUNTIMES).map((rt) => ({ rt, ...runCase(rt, { ...(how.caseFor ? how.caseFor(rt) : (suite(w).skipsOwn !== undefined || suite(w).skipsAll) && !how.case ? buildCase(suite(w), rt) : c), args: filterArgs(rt, how.filter) }) }));
}

/**
 * The rows of the run's manifest. A run in which every scenario is unmet places none (D165): the rows are then [].
 * (Unit 12 read the rows of such a Bun run from the check's pending file; since D165 that file is not left either.)
 * @param {{ rt?: string, out?: string, read: Record<string, string | null>, pending?: Record<string, string | null> }} r
 * @returns {{ title: string, status: string, file: string }[]}
 */
function rowsOf(r) {
  const text = r.read[MANIFEST];
  if (!text) return [];
  return text.trim().split('\n').slice(1).map((l) => JSON.parse(l));
}

/** @param {any} w @param {(r: any) => void} each */
const onEach = (w, each) => { for (const r of w.runs) each(r); };

/** @param {{ rt: string, out: string, read: Record<string, string | null> }} r @param {string} title @param {string} status */
function assertRow(r, title, status) {
  const row = rowsOf(r).find((x) => x.title === title);
  assert.ok(row, `${r.rt}: no manifest row for ${JSON.stringify(title)}:\n${r.read[MANIFEST]}\n${r.out}`);
  assert.strictEqual(row.status, status, `${r.rt}: ${JSON.stringify(row)}`);
}

/** The A7 line of a scenario. @param {string} out @param {string} title @param {string} need */
const reportsUnmet = (out, title, need) => new RegExp(`: unmet: "[^"]*${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}" was not run on this host\\. (It needs [a-z-]+: [^\\n]*?\\. )*It needs ${need}: `).test(out);

/**
 * The vitest case of three feature files, one test file each (D53); the need is declared in each test file's call.
 * @param {any} w
 */
function vitestShards(w) {
  const s = suite(w);
  /** @type {Record<string, string>} */ const features = {};
  /** @type {Record<string, string>} */ const entries = {};
  for (let i = 1; i <= 3; i += 1) {
    features[`f${i}.feature`] = `Feature: F${i}\n${s.taggedFeature === i ? '  @needs:sandbox\n' : ''}  Scenario: s${i}\n    Given a thing\n`;
    entries[`f${i}`] = `runFeatures('features', { f${i}: (reg) => { reg.define(/^a thing$/, () => {}); } }, { only: ['f${i}'], needs: require('./needs.js')${s.everyNeedMet ? ', everyNeedMet: true' : ''} });\n`;
  }
  const c = buildCase(s);
  return { features, entries, files: c.files, body: '', read: c.read };
}

/** @param {import('../../index.js').StepRegistry} reg what both feature files say alike */
function defineShared(reg) {
  reg.define(/^the project declares the need "([a-z-]+)" once, with its explanation and its check, which answers (yes|no) on this host$/, (w, name, answer) => {
    declare(suite(w), name, answer === 'yes' ? 'true' : 'false');
  });
  reg.define(/^the scenario "([^"]+)"(?: in "([^"]+)")? carries a tag naming the need "([a-z-]+)"$/, (w, title, file, name) => {
    const sc = scenario(suite(w), title);
    sc.tags.push(`@needs:${name}`);
    if (file) sc.file = file;
  });
  reg.define(/^the scenario "([^"]+)" carries no need tag(?: and passes)?$/, (w, title) => { scenario(suite(w), title); });
  reg.define(/^a feature directory of 3 feature files on vitest, one test file per feature file$/, (w) => { suite(w).dirFeatures = 3; });
  reg.define(/^the project declares the need "([a-z-]+)" for the directory, once, with its explanation and its check(?:, which answers (yes|no) on this host)?$/, (w, name, answer) => {
    declare(suite(w), name, answer === 'no' ? 'false' : 'true');
  });
  reg.define(/^only the feature run by the (first|second|third) test file carries a tag naming "([a-z-]+)"$/, (w, which, _name) => {
    suite(w).taggedFeature = ['first', 'second', 'third'].indexOf(which) + 1;
    suite(w).runBuilder = vitestShards;
  });
  reg.define(/^the suite runs on this host$/, (w) => { runSuite(w); });
  reg.define(/^a full run (?:of the suite )?ends(?: on this host)?$/, (w) => { runSuite(w); });
  reg.define(/^the full run completes$/, (w) => { runSuite(w, w.suite?.runBuilder ? { case: w.suite.runBuilder(w), runtimes: ['vitest'] } : {}); });
  reg.define(/^the system receives a failure code from the process(?:, as it does when a filter runs nothing)?$/, (w) => {
    onEach(w, (r) => assert.ok(typeof r.status === 'number' && r.status !== 0, `${r.rt} must end with a failure code; got ${r.status}:\n${r.out}`));
  });
  reg.define(/^the system receives a success code from the process$/, (w) => {
    onEach(w, (r) => assert.strictEqual(r.status, 0, `${r.rt} must end with a success code:\n${r.out}`));
  });
  reg.define(/^the run reports "([^"]+)" as not run on this host(?:, giving "([a-z-]+)" as the reason)?$/, (w, title, need) => {
    onEach(w, (r) => {
      assert.ok(reportsUnmet(r.out, title, need ?? '[a-z-]+'), `${r.rt} must report ${title} as not run on this host:\n${r.out}`);
      assertRow(r, title, 'unmet');
    });
  });
}

module.exports = { defineShared, suite, scenario, declare, runSuite, buildCase, rowsOf, onEach, assertRow, reportsUnmet, RUNTIMES, MANIFEST, EXPLAINED, filterArgs, runCase, ROOT };
