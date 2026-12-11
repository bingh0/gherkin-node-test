// @ts-check
'use strict';
// Steps for scope/0.13/features/step-code-the-runner-reads.feature (D10, D11, D12,
// D34). Each scenario builds a sub-run: a feature file in the Deno-writable scratch
// directory, a definer that binds the scenario's pattern to the scenario's handler,
// and runFeatures through a stub runner. A refusal at definition is raised out of
// the call (D148) after the runner's own test is registered; that test is run here,
// which shows it on the record. The guard's refusal arrives when the scenario's test
// runs. The real-process side (D11 on each runtime, D12's success code) is in
// test/unreadable-handler.test.js and fixtures/handlers/.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { bindRunner } = require('../../index.js');
const { outPath, spawnFixture } = require('./world');
const { describesMore, describesFewer } = require('../../fixtures/handlers/describing');

const SELF = fs.readFileSync(__filename, 'utf8').split('\n');
const CANNOT_READ = 'Its parameters cannot be read, so the guard cannot check that it takes what the sentence produces.';
const PASS_PLAIN = 'Pass a plain function, such as (w, amount) => { ... }.';

/** The place a refusal of the define in this file names. */
function definePlace() {
  const line = SELF.findIndex((l) => l.trimEnd().endsWith('// marker: define') && !l.includes('findIndex')) + 1;
  assert.ok(line > 0);
  return `${path.relative(process.cwd(), __filename).split(path.sep).join('/')}:${line}`;
}

/** @param {string} text `/source/flags` as a scenario writes it */
function patternOf(text) {
  const m = text.match(/^\/(.*)\/([a-z]*)$/s);
  assert.ok(m, `a regular expression: ${text}`);
  return new RegExp(m[1], m[2]);
}

/** @param {Function} fn */
const realSource = (fn) => Function.prototype.toString.call(fn);

let runs = 0;

/**
 * Run the sub-run: one scenario per sentence, `w.pattern` bound to `w.handler`.
 * Sets w.refusal (the refusal raised at definition, or null), w.bound, w.registry,
 * w.failures (every failure message of the run) and w.ran (the sentences whose
 * handler body ran, recorded by handlers that record).
 * @param {any} w
 */
async function runSuite(w) {
  const sentences = w.sentences ?? ['I add 5'];
  w.sentences = sentences;
  const dir = outPath(`step-code-${process.pid}-${runs++}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'reads.feature'), `Feature: Reads\n${sentences
    .map((s, i) => `\n  Scenario: sentence ${i}\n    Given ${s}\n`).join('')}`);
  /** @type {{ title: string, fn: () => any }[]} */
  const bodies = [];
  const t = /** @type {any} */ ((/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
  t.skip = () => {};
  t.todo = () => {};
  w.refusal = null;
  w.bound = -1;
  w.ran = w.ran ?? [];
  try {
    bindRunner(t).runFeatures(dir, {
      reads: (/** @type {import('../../index.js').StepRegistry} */ reg) => {
        w.registry = reg;
        try {
          reg.define(w.pattern, w.handler); // marker: define
        } finally { w.bound = reg.steps.length; }
      },
    });
  } catch (e) { w.refusal = String(/** @type {any} */ (e)?.message); }
  /** @type {string[]} */
  const failures = [];
  for (const b of bodies) {
    try { await b.fn(); } catch (e) { failures.push(String(/** @type {any} */ (e)?.message)); }
  }
  w.failures = failures;
  fs.rmSync(dir, { recursive: true, force: true });
  if (w.refusal !== null) assert.deepStrictEqual(failures, [w.refusal], 'the refusal is the one failure, and it is shown');
}

/**
 * The guard's refusal of a handler that does not take the one value "I add 5"
 * produces, as it reads in the run's failures.
 * @param {any} w @param {string} pattern
 */
function guardRefusal(w, pattern) {
  assert.strictEqual(w.refusal, null, 'the guard refuses when the step runs, not at definition');
  const said = `step "I add 5" produced 1 argument(s) but definition ${pattern} declares 0 parameter(s) after the world`;
  const found = w.failures.filter((/** @type {string} */ f) => f.includes(said));
  assert.strictEqual(found.length, 1, `the run must show the guard's refusal "${said}":\n${w.failures.join('\n')}`);
  return found[0];
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  // --- Givens ----------------------------------------------------------------

  reg.define(/^a step author in the JavaScript runner defines a pattern for "I add" followed by a number, `(\/[^`]+\/)`$/,
    (w, pattern) => { w.pattern = patternOf(pattern); });

  // D10. The comment is built at run time: Bun drops comments from the source it
  // keeps of a function in a file it loaded (and folds a string nothing uses),
  // which would leave nothing to test. The Given checks the text is there.
  reg.define(/^its handler is a plain function that takes only the world and not the number, `\(w\) => \{\}`, with a (comment|string) holding the text "\[native code\]"$/,
    (w, where) => {
      w.handler = where === 'comment'
        ? (0, eval)('(w /* [native code] */) => {}')
        : (/** @type {any} */ w) => { w.said = '[native code]'; };
      assert.ok(realSource(w.handler).includes('[native code]'), `the handler's real source must hold the text: ${realSource(w.handler)}`);
      assert.strictEqual(w.handler.length, 1);
    });

  reg.define(/^a feature holds the sentence "([^"]+)"$/, (w, s) => { w.sentences = [s]; });

  // D11. Each handler would take what its sentence produces, were it readable.
  reg.define(/^a step author in the JavaScript runner defines a pattern for "I add" followed by a number, `(\/[^`]+\/)`, with a (bound function|Proxy|native function) as its handler$/,
    (w, pattern, handler) => {
      w.pattern = patternOf(pattern);
      w.kind = handler;
      const plain = (/** @type {any} */ _w, /** @type {string} */ _amount) => {};
      w.handler = handler === 'bound function' ? plain.bind(null)
        : handler === 'Proxy' ? new Proxy(plain, {})
          : Math.max;
      w.probes = ['I add 5'];
    });

  // D12.
  reg.define(/^its handler takes only the world, but carries a description of its own that shows the world and an amount, "\(world, amount\)"$/,
    (w) => {
      w.handler = describesMore();
      assert.strictEqual(String(w.handler), '(world, amount) => {}');
      assert.strictEqual(w.handler.length, 1);
    });

  reg.define(/^its handler takes the world and the amount, but carries a description of its own that shows the world only, "\(world\)"$/,
    (w) => {
      w.ran = [];
      w.handler = describesFewer((/** @type {any} */ _world, amount) => { w.ran.push(`I add ${amount}`); });
      assert.strictEqual(String(w.handler), '(world) => {}');
      assert.strictEqual(w.handler.length, 2);
    });

  // D34. The handler is the one the table writes, character for character.
  reg.define(/^a step author in the JavaScript runner defines a pattern for "I add" followed by a number, `(\/[^`]+\/)`, with a handler that (takes only the world|gives its amount a default value), `([^`]+)`$/,
    (w, pattern, _mismatch, text) => {
      w.pattern = patternOf(pattern);
      /** @type {Record<string, Function>} */
      const handlers = {
        '(w) => {}': (/** @type {any} */ w) => {},
        '(w, amount = 1) => {}': (/** @type {any} */ w, amount = 1) => {},
      };
      w.handler = handlers[text];
      assert.ok(w.handler, `a handler this step knows: ${text}`);
      // Comments and white space aside (Bun drops the one and may reformat the other).
      const bare = (/** @type {string} */ x) => x.replace(/\/\*.*?\*\//g, '').replace(/\s+/g, '');
      assert.strictEqual(bare(realSource(w.handler)), bare(text));
    });

  // --- When ------------------------------------------------------------------

  reg.define(/^the suite runs$/, async (w) => { await runSuite(w); });

  // --- Then ------------------------------------------------------------------

  reg.define(/^the definition is accepted when it is made$/, (w) => {
    assert.strictEqual(w.refusal, null, `the definition must be accepted:\n${w.refusal}`);
    assert.strictEqual(w.bound, 1);
  });

  reg.define(/^the step author sees the guard's refusal naming `(\/[^`]+\/)` as a handler that does not take the value its sentence produces$/,
    (w, pattern) => { guardRefusal(w, pattern); });

  reg.define(/^the step author sees a refusal that names the pattern `(\/[^`]+\/)`$/, (w, pattern) => {
    assert.ok(w.refusal, 'the definition must be refused');
    assert.ok(w.refusal.includes(`: error[unreadable-handler]: the handler of ${pattern} is a ${w.kind}. `), w.refusal);
  });

  reg.define(/^the refusal names the file and the line where the step is defined$/, (w) => {
    assert.ok(w.refusal.startsWith(`${definePlace()}: error[unreadable-handler]: `), `${definePlace()} expected:\n${w.refusal}`);
  });

  reg.define(/^the refusal says the handler's parameters cannot be read, so the guard cannot check what it takes$/, (w) => {
    assert.ok(w.refusal.includes(` ${CANNOT_READ} `), w.refusal);
  });

  reg.define(/^the refusal says to pass a plain function$/, (w) => {
    assert.ok(w.refusal.endsWith(` ${PASS_PLAIN}`), w.refusal);
  });

  reg.define(/^no sentence is bound to that pattern$/, (w) => {
    assert.strictEqual(w.bound, 0, 'the refused pattern is not in the registry');
    assert.strictEqual(w.registry.steps.length, 0);
    for (const s of w.probes) assert.strictEqual(w.registry.find(s), null, `"${s}" is bound to nothing`);
  });

  reg.define(/^the run shows "([^"]+)" running the code of that handler$/, (w, s) => {
    assert.strictEqual(w.refusal, null, w.refusal);
    assert.deepStrictEqual(w.failures, [], 'no guard of the run fails');
    assert.deepStrictEqual(w.ran, [s], `"${s}" must run the code of that handler`);
  });

  // The same handler, in a real process of the runtime running this suite.
  reg.define(/^the system receives a success code from the process$/, () => {
    const r = spawnFixture('handlers/describes-fewer.fixture.js');
    assert.strictEqual(r.status, 0, r.out);
    assert.ok(r.out.includes('gnt-fixture: the handler that describes itself with fewer parameters added 2'), r.out);
  });

  reg.define(/^the step author sees a refusal naming two fixes: take the value plainly, or make that part of the pattern produce no value$/, (w) => {
    assert.strictEqual(w.refusal, null, 'the guard refuses when the step runs');
    assert.strictEqual(w.failures.length, 1, w.failures.join('\n'));
    w.guard = w.failures[0];
    assert.ok(w.guard.includes(`definition ${w.pattern} `), w.guard);
    assert.ok(w.guard.includes('; take the value plainly'), w.guard);
    assert.ok(w.guard.includes(', or make that part of the pattern produce no value with a non-capturing group (?:…)'), w.guard);
  });

  reg.define(/^the refusal does not offer, as a fix, the rest form that takes whatever arrives, `\(w, \.\.\.args\)`$/, (w) => {
    // Everything the refusal offers follows its last "; ", and it is these two
    // fixes, whole: nothing else is offered.
    const offered = w.guard.slice(w.guard.lastIndexOf('; ') + 2);
    assert.match(offered, /^take the value plainly(?:, one parameter per value the sentence produces|, declaring "\w+" with no default), or make that part of the pattern produce no value with a non-capturing group \(\?:…\)(?: and drop the parameter)?$/);
  });
};
