// @ts-check
'use strict';
// Steps for scope/0.13/features/whole-sentence-patterns.feature, the JavaScript
// runner's side. Each scenario builds a sub-run: a feature file in the Deno-writable
// scratch directory, a definer that defines the pattern the Given writes, and
// runFeatures through the stub runner (the refusal is raised out of the call, D148;
// the registered test that carries it is run here, which shows it on the record).
// Where a sentence says "in either runner" or "in the Rust runner", the Rust text in
// the step is read (so that the step binds) and not used: the Rust runner is another
// build. Every Then of those scenarios is proved for the JavaScript runner only.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { StepRegistry, bindRunner } = require('../../index.js');
const { outPath, ROOT } = require('./world');

const SELF = fs.readFileSync(__filename, 'utf8').split('\n');
const MAY_BE_CORRECT = 'The pattern may still be correct; it is refused because the check reads how a pattern is written, never what it means.';

/** The pattern a step writes: `/source/flags` is a regular expression, anything else an exact string. @param {string} text */
function patternOf(text) {
  const m = text.match(/^\/(.*)\/([a-z]*)$/s);
  return m ? new RegExp(m[1], m[2]) : text;
}

/** The place a refusal of the define in this file names. */
function definePlace() {
  const line = SELF.findIndex((l) => l.trimEnd().endsWith('// marker: define') && !l.includes('findIndex')) + 1;
  assert.ok(line > 0);
  return `${path.relative(process.cwd(), __filename).split(path.sep).join('/')}:${line}`;
}

/**
 * A handler that declares exactly what its pattern captures (the runner's guard
 * refuses any other), and records the call.
 * @param {RegExp | string} pattern @param {() => void} record
 */
function handlerFor(pattern, record) {
  const captures = typeof pattern === 'string' ? 0 : new RegExp(`${pattern.source}|`, pattern.flags.replace(/[gy]/g, '')).exec('')?.length - 1;
  if (captures === 0) return () => { record(); };
  if (captures === 1) return (/** @type {any} */ _w, /** @type {string} */ _a) => { record(); };
  assert.strictEqual(captures, 2, 'a pattern of at most two captures');
  return (/** @type {any} */ _w, /** @type {string} */ _a, /** @type {string} */ _b) => { record(); };
}

let runs = 0;

/**
 * Run the scenario's sub-run: one scenario per sentence, the patterns in `w.patterns`
 * defined in order, each with a handler that records which definition ran for which
 * sentence. Sets w.ran (sentence to definition numbers), w.failures (every failure
 * message of the run), w.refusal (the refusal's message, or null), w.bound.
 * @param {any} w
 */
async function runSuite(w) {
  const sentences = w.sentences ?? ['the counter is 5'];
  w.sentences = sentences;
  const dir = outPath(`whole-sentence-${process.pid}-${runs++}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'whole-sentence.feature'), `Feature: Whole sentence\n${sentences
    .map((s, i) => `\n  Scenario: sentence ${i}\n    Given ${s}\n`).join('')}`);
  /** @type {Map<string, number[]>} */
  const ran = new Map();
  let current = '';
  w.bound = -1;
  /** @type {{ title: string, fn: () => any }[]} */
  const bodies = [];
  const t = /** @type {any} */ ((/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
  t.skip = () => {};
  t.todo = () => {};
  w.refusal = null;
  try {
    bindRunner(t).runFeatures(dir, {
      'whole-sentence': (/** @type {StepRegistry} */ reg) => {
        w.registry = reg;
        try {
          for (let i = 0; i < w.patterns.length; i++) {
            reg.define(w.patterns[i], handlerFor(w.patterns[i], () => { ran.set(current, [...(ran.get(current) ?? []), i + 1]); })); // marker: define
          }
        } finally { w.bound = reg.steps.length; }
      },
    });
  } catch (e) { w.refusal = String(/** @type {any} */ (e)?.message); }
  /** @type {string[]} */
  const failures = [];
  for (const b of bodies) {
    const at = b.title.match(/:: sentence (\d+)$/);
    current = at ? sentences[Number(at[1])] : '';
    try { await b.fn(); } catch (e) { failures.push(String(/** @type {any} */ (e)?.message)); }
  }
  w.ran = ran;
  w.failures = failures;
  if (w.refusal !== null) assert.deepStrictEqual(failures, [w.refusal], 'the refusal is the one failure, and it is shown');
}

/** The accepted form a whole-sentence refusal shows, as a pattern. @param {string} message */
function shownForm(message) {
  const m = message.match(/ Write it as \/(.*?)\/([a-z]*)\. The pattern (?:may|begins)/s);
  assert.ok(m, message);
  return new RegExp(m[1], m[2]);
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  // --- Givens ----------------------------------------------------------------

  reg.define(/^a step author in either runner defines a pattern that starts with \^ and ends with \$, for "the counter is" followed by a number: `(\/.+\/)` in the JavaScript runner, `(.+)` in the Rust runner$/,
    (w, js, _rust) => { w.patterns = [patternOf(js)]; });

  reg.define(/^a step author in either runner defines a pattern for "I add" or "I subtract" followed by a number, with the bar between the two words inside a group: `(\/.+\/)` in the JavaScript runner, `(.+)` in the Rust runner$/,
    (w, js, _rust) => { w.patterns = [patternOf(js)]; });

  reg.define(/^a step author in either runner defines the exact string "([^"]+)"$/,
    (w, s) => { w.patterns = [s]; });

  reg.define(/^a feature holds the sentences "([^"]+)" and "([^"]+)"$/,
    (w, a, b) => { w.sentences = [a, b]; });

  reg.define(/^a feature holds the sentence "([^"]+)"$/,
    (w, a) => { w.sentences = [a]; });

  reg.define(/^a step author defines a pattern for "the counter is" followed by a number, written with (.+): (`\/.+\/[a-z]*`) in the JavaScript runner, (`.+`) in the Rust runner$/,
    (w, _fault, js, _rust) => {
      w.patterns = [patternOf(js.slice(1, -1))];
      w.probes = ['the counter is 5'];
      w.wrong = ['the counter is 5 today'];
      w.form = '/^the counter is (\\d+)$/'; // the same pattern, whole-sentence
    });

  reg.define(/^a step author defines a pattern meant for "I add" or "I subtract" followed by a number, with the alternation bar outside every group: `(\/.+\/)` in the JavaScript runner, `(.+)` in the Rust runner$/,
    (w, js, _rust) => {
      w.patterns = [patternOf(js)];
      w.probes = ['I add 5', 'I subtract 2'];
      w.wrong = ['I add 5 and I subtract 2', 'I subtract'];
      w.form = '/^(?:I add (\\d+)|I subtract (\\d+))$/';
    });

  reg.define(/^a step author defines two whole-sentence patterns, one for "the pairing fails" and one for "the pairing fails with the reason" followed by a reason, written as the JavaScript runner writes them: `(\/.+\/)` and `(\/.+\/)`$/,
    (w, first, second) => { w.patterns = [patternOf(first), patternOf(second)]; });

  reg.define(/^a step author in the JavaScript runner defines a pattern for "the counter is" followed by a number that carries (the global flag|the sticky flag), `(\/.+\/[gy])`$/,
    (w, flag, js) => { w.flag = flag; w.patterns = [patternOf(js)]; w.probes = ['the counter is 5']; });

  reg.define(/^a step author in the JavaScript runner defines a whole-sentence pattern for "the counter is" followed by a number, carrying the flag for ignoring case, `(\/.+\/i)`$/,
    (w, js) => { w.patterns = [patternOf(js)]; });

  // --- When ------------------------------------------------------------------

  reg.define(/^the suite runs$/, async (w) => { await runSuite(w); });

  // The Rust half of "either runner" is another build; this binds the JavaScript half.
  reg.define(/^the suite runs in either runner$/, async (w) => { await runSuite(w); });

  // --- Then: a sentence runs, or has no step code ------------------------------

  /** @param {any} w @param {string} sentence @param {number} definition */
  const ranDefinition = (w, sentence, definition) => {
    // A sub-run whose every sentence has step code has nothing else to complain of.
    if (w.sentences.every((/** @type {string} */ x) => w.ran.has(x))) assert.deepStrictEqual(w.failures, [], 'no guard of the run fails');
    assert.deepStrictEqual(w.ran.get(sentence), [definition],
      `"${sentence}" must run the code of definition ${definition}; ran ${JSON.stringify([...w.ran])}; failures: ${w.failures.join('\n')}`);
  };

  reg.define(/^the run shows "([^"]+)" running the code of that definition$/, (w, s) => { ranDefinition(w, s, 1); });

  reg.define(/^the run shows "([^"]+)" and "([^"]+)" each running the code of that definition$/, (w, a, b) => {
    ranDefinition(w, a, 1);
    ranDefinition(w, b, 1);
  });

  reg.define(/^the run shows "([^"]+)" running the code of the first definition$/, (w, s) => { ranDefinition(w, s, 1); });

  reg.define(/^the run shows "([^"]+)" running the code of the second definition$/, (w, s) => { ranDefinition(w, s, 2); });

  reg.define(/^the run names "([^"]+)" as a sentence with no step code$/, (w, s) => {
    assert.strictEqual(w.ran.get(s), undefined, `"${s}" must run no step code`);
    assert.ok(w.failures.some((f) => f.includes(`unbound steps would register as TODO (passing)`) && f.includes(`// ${s}\n`)),
      `the run must name "${s}" as unbound:\n${w.failures.join('\n')}`);
  });

  reg.define(/^the run reports no collision between the two definitions$/, (w) => {
    assert.deepStrictEqual(w.failures, [], 'every test of the run, the ambiguity guard included, passes');
    assert.strictEqual(w.refusal, null);
    assert.strictEqual(w.bound, 2);
  });

  // --- Then: a refusal --------------------------------------------------------

  reg.define(/^the step author sees a refusal that names the pattern$/, (w) => {
    assert.ok(w.refusal, 'the definition must be refused');
    assert.ok(w.refusal.includes(`: error[whole-sentence]: the pattern /${w.patterns[0].source}/${w.patterns[0].flags} is not `), w.refusal);
  });

  reg.define(/^the step author sees a refusal that names the pattern and (the global flag|the sticky flag)$/, (w, flag) => {
    assert.ok(w.refusal, 'the definition must be refused');
    const { source, flags } = w.patterns[0];
    assert.ok(w.refusal.includes(`: error[stateful-flag]: the pattern /${source}/${flags} carries ${flag} ${flags.slice(-1)}, `), w.refusal);
  });

  reg.define(/^the refusal names the file and the line where the pattern is defined$/, (w) => {
    assert.ok(w.refusal.startsWith(`${definePlace()}: error[`), `${definePlace()} expected:\n${w.refusal}`);
  });

  reg.define(/^the refusal says the pattern is not written in the whole-sentence form because it has (.+)$/, (w, fault) => {
    const said = /** @type {Record<string, string>} */ ({
      'no `^` at the start': 'it does not start with ^',
      'no `$` at the end': 'it does not end with $',
      'the multi-line flag': 'it has the multi-line flag',
      'a bar outside every group': 'it has a bar outside every group',
    })[fault];
    assert.ok(said, `a fault this step knows: ${fault}`);
    assert.ok(w.refusal.includes(`is not written in the whole-sentence form: ${said}.`), w.refusal);
  });

  reg.define(/^the refusal shows the accepted form$/, (w) => {
    // The form the scenario implies, exactly; then defined as shown, it is accepted, binds
    // the sentences the author meant, and binds no part of a longer one.
    assert.strictEqual(`/${shownForm(w.refusal).source}/${shownForm(w.refusal).flags}`, w.form);
    const fresh = new StepRegistry();
    fresh.define(shownForm(w.refusal), () => {});
    for (const s of w.probes) assert.ok(fresh.find(s), `the accepted form ${w.form} must bind "${s}"`);
    for (const s of w.wrong) assert.strictEqual(fresh.find(s), null, `the accepted form ${w.form} must not bind "${s}"`);
  });

  reg.define(/^the refusal says the pattern may still be a correct one, and that it is refused because the check reads how a pattern is written, never what it means$/, (w) => {
    assert.ok(w.refusal.endsWith(` ${MAY_BE_CORRECT}`), w.refusal);
  });

  reg.define(/^the refusal says what (the global flag|the sticky flag) would do to the step$/, (w, flag) => {
    const does = flag === 'the global flag'
      ? 'which makes a match return only the matched text and none of its groups, so a step that captures values is called without them'
      : 'which makes each match start where the last one stopped, so one sentence can match once and fail the next time';
    assert.ok(w.refusal.includes(`carries ${flag} ${flag === 'the global flag' ? 'g' : 'y'}, ${does}.`), w.refusal);
  });

  reg.define(/^the refusal says to remove (the global flag|the sticky flag)$/, (w, flag) => {
    const m = w.refusal.match(/ Remove the flag: \/(.*)\/([a-z]*)\.$/s);
    assert.ok(m, w.refusal);
    assert.ok(!m[2].includes(flag === 'the global flag' ? 'g' : 'y'), `the fix leaves ${flag} out: ${m[2]}`);
    const fresh = new StepRegistry();
    fresh.define(new RegExp(m[1], m[2]), () => {});
    for (const s of w.probes) assert.ok(fresh.find(s), `the fix must bind "${s}"`);
  });

  reg.define(/^no sentence is bound to that pattern$/, (w) => {
    assert.strictEqual(w.bound, 0, 'the refused pattern is not in the registry');
    assert.strictEqual(w.registry.steps.length, 0);
    for (const s of w.probes) assert.strictEqual(w.registry.find(s), null, `"${s}" is bound to nothing`);
  });
};
