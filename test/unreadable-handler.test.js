// @ts-check
'use strict';
// test/unreadable-handler.test.js — unit 3 of 0.13.0: the guard reads a handler's
// real source (D10, D12), refuses at definition a handler whose parameters cannot be
// read (D11), and offers only the fixes that resolve a mismatch (D34). The scenarios
// are bound in test/steps/step-code-the-runner-reads.steps.js; this file holds what
// they do not reach: every shape of handler a project writes, the refusal in a real
// process of each runtime, and the guard's edges.
const { test } = require(process.versions.bun ? 'bun:test' : 'node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { bindRunner, parseFeature, executeSteps, StepRegistry } = require('../index');
const { ROOT } = require('./steps/world');
const { describesMore, describesFewer } = require('../fixtures/handlers/describing');
const { NODE_TEST } = require('../fixtures/child-env');

const isBun = !!process.versions.bun;
const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);
const ADD = /^I add (\d+)$/;

let runs = 0;

/**
 * The verdict on one definition, through runFeatures and a stub runner: the
 * refusal raised at definition (shown by running the runner's own test), or the
 * failures of the run.
 * @param {RegExp | string} pattern @param {any} handler @param {string} sentence
 * @returns {Promise<{ refusal: string | null, failures: string[] }>}
 */
async function verdictOf(pattern, handler, sentence) {
  // A scratch folder of this test's own, not the shared one (`outPath`): an
  // older step of features/run-manifest.feature ("opting out writes nothing")
  // lists and stats that folder before and after its run, and a folder made
  // or removed here in between turned it red (the gate of unit 12).
  const dir = path.join(ROOT, 'fixtures', '.manifest-out', 'unreadable-handler', `unreadable-${process.pid}-${runs++}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'shape.feature'), `Feature: Shape\n\n  Scenario: one\n    Given ${sentence}\n`);
  /** @type {(() => any)[]} */
  const bodies = [];
  const t = /** @type {any} */ ((/** @type {string} */ _title, /** @type {() => any} */ fn) => { bodies.push(fn); });
  t.skip = () => {};
  t.todo = () => {};
  /** @type {string | null} */
  let refusal = null;
  try {
    bindRunner(t).runFeatures(dir, { shape: (reg) => { reg.define(pattern, handler); } });
  } catch (e) { refusal = String(/** @type {any} */ (e)?.message); }
  /** @type {string[]} */
  const failures = [];
  for (const b of bodies) {
    try { await b(); } catch (e) { failures.push(String(/** @type {any} */ (e)?.message)); }
  }
  fs.rmSync(dir, { recursive: true, force: true });
  return { refusal, failures };
}

/**
 * accepted | guard | unreadable: <kind>
 * @param {{ refusal: string | null, failures: string[] }} v
 */
function verdictName(v) {
  if (v.refusal) {
    const m = v.refusal.match(/: error\[unreadable-handler\]: the handler of .+? is (.+?)\. (?:Its parameters cannot be read|A step cannot call a class)/);
    assert.ok(m, v.refusal);
    assert.deepStrictEqual(v.failures, [v.refusal], 'the refusal is shown by the runner\'s own test');
    return `unreadable: ${m[1]}`;
  }
  if (v.failures.length === 0) return 'accepted';
  assert.strictEqual(v.failures.length, 1, v.failures.join('\n'));
  assert.match(v.failures[0], / produced \d+ argument\(s\) but definition | defaults parameter "/);
  return 'guard';
}

// Every shape of handler the contract must judge (the blast radius of D11, D12),
// with the verdict the contract gives it. `sentence` is "I add 5" (one value) unless
// a shape needs a sentence with none.
/** @type {{ shape: string, make: () => any, verdict: string, pattern?: RegExp | string, sentence?: string }[]} */
const SHAPES = [
  { shape: 'an arrow', make: () => (/** @type {any} */ _w, /** @type {string} */ _n) => {}, verdict: 'accepted' },
  { shape: 'a bare arrow, no value', make: () => (0, eval)('w => {}'), verdict: 'accepted', pattern: 'ready', sentence: 'ready' },
  { shape: 'an async bare arrow, no value', make: () => (0, eval)('async w => {}'), verdict: 'accepted', pattern: 'ready', sentence: 'ready' },
  { shape: 'a bare arrow, one value', make: () => (0, eval)('w => {}'), verdict: 'guard' },
  { shape: 'an async arrow', make: () => async (/** @type {any} */ _w, /** @type {string} */ _n) => {}, verdict: 'accepted' },
  { shape: 'a function expression', make: () => function add(/** @type {any} */ _w, /** @type {string} */ _n) {}, verdict: 'accepted' },
  { shape: 'an async function', make: () => async function add(/** @type {any} */ _w, /** @type {string} */ _n) {}, verdict: 'accepted' },
  { shape: 'a generator', make: () => function* gen(/** @type {any} */ _w, /** @type {string} */ _n) {}, verdict: 'accepted' },
  { shape: 'an async generator', make: () => async function* gen(/** @type {any} */ _w, /** @type {string} */ _n) {}, verdict: 'accepted' },
  { shape: 'a method taken off an object', make: () => ({ add(/** @type {any} */ _w, /** @type {string} */ _n) {} }).add, verdict: 'accepted' },
  { shape: 'an async generator method', make: () => ({ async *add(/** @type {any} */ _w, /** @type {string} */ _n) {} }).add, verdict: 'accepted' },
  { shape: 'a method whose string key holds a parenthesis', make: () => ({ 'I add (\\d+)'(/** @type {any} */ _w, /** @type {string} */ _n) {} })['I add (\\d+)'], verdict: 'accepted' },
  { shape: 'a method whose string key holds an arrow', make: () => ({ 'a => b'(/** @type {any} */ _w, /** @type {string} */ _n) {} })['a => b'], verdict: 'accepted' },
  { shape: 'a method whose computed key is a call', make: () => ({ [String('x')](/** @type {any} */ _w, /** @type {string} */ _n) {} }).x, verdict: 'accepted' },
  { shape: 'a method taken off a class', make: () => class C { add(/** @type {any} */ _w, /** @type {string} */ _n) {} }.prototype.add, verdict: 'accepted' },
  { shape: 'a class static method', make: () => class C { static add(/** @type {any} */ _w, /** @type {string} */ _n) {} }.add, verdict: 'accepted' },
  { shape: 'a getter, no value', make: () => Object.getOwnPropertyDescriptor({ get g() { return 1; } }, 'g')?.get, verdict: 'accepted', pattern: 'ready', sentence: 'ready' },
  { shape: 'a getter, one value', make: () => Object.getOwnPropertyDescriptor({ get g() { return 1; } }, 'g')?.get, verdict: 'guard' },
  { shape: 'an arrow with destructured parameters', make: () => (/** @type {any} */ { count }, /** @type {string} */ _n) => count, verdict: 'accepted' },
  { shape: 'a destructured parameter whose own default holds a comma', make: () => (0, eval)("(w, { a = ',', b } = {}) => {}"), verdict: 'guard' },
  { shape: 'a destructured parameter with defaults inside it only', make: () => (0, eval)("(w, [a = ',', b]) => {}"), verdict: 'accepted' },
  { shape: 'an arrow with a defaulted parameter', make: () => (0, eval)('(w, n = 1) => {}'), verdict: 'guard' },
  { shape: 'comments around the parameter list', make: () => (0, eval)('(function /* ( */ add /* => */ (w, /* ) */ n) {})'), verdict: 'accepted' },
  { shape: 'a function made by new Function', make: () => new Function('w', 'n', ''), verdict: 'accepted' },
  { shape: 'a helper returning a new function with the rest form', make: () => ((/** @type {Function} */ f) => (/** @type {any} */ w, /** @type {any[]} */ ...a) => f(w, ...a))(() => {}), verdict: 'accepted' },
  { shape: 'a helper returning a new function that takes only the world', make: () => ((/** @type {Function} */ f) => (/** @type {any} */ w) => f(w))(() => {}), verdict: 'guard' },
  { shape: 'a helper that binds', make: () => ((/** @type {Function} */ f) => f.bind(null))((/** @type {any} */ _w, /** @type {string} */ _n) => {}), verdict: 'unreadable: a bound function' },
  { shape: 'a bound method', make: () => { const o = { add(/** @type {any} */ _w, /** @type {string} */ _n) {} }; return o.add.bind(o); }, verdict: 'unreadable: a bound function' },
  { shape: 'a Proxy', make: () => new Proxy((/** @type {any} */ _w, /** @type {string} */ _n) => {}, {}), verdict: 'unreadable: a Proxy' },
  { shape: 'a Proxy of a bound function', make: () => new Proxy(((/** @type {any} */ _w, /** @type {string} */ _n) => {}).bind(null), {}), verdict: 'unreadable: a Proxy' },
  { shape: 'a native function', make: () => Math.max, verdict: 'unreadable: a native function' },
  { shape: 'a native method', make: () => console.log, verdict: 'unreadable: a native function' },
  { shape: 'a class', make: () => class K { constructor(/** @type {any} */ _w, /** @type {string} */ _n) {} }, verdict: 'unreadable: a class' },
  { shape: 'a class with no constructor', make: () => class K {}, verdict: 'unreadable: a class' },
  // Unit 37 (E36): a method NAMED class is no class (0.12.1 accepted it).
  { shape: 'a method named class', make: () => ({ class(/** @type {any} */ _w, /** @type {string} */ _n) {} }).class, verdict: 'accepted' },
  { shape: 'a method named class, a space before its parameter list', make: () => (0, eval)('({ class (w, n) {} }).class'), verdict: 'accepted' },
  { shape: 'a method whose name starts with class', make: () => (0, eval)('({ class$(w, n) {} }).class$'), verdict: 'accepted' },
  { shape: 'a class with a comment before its name', make: () => (0, eval)('(class/*x*/A {})'), verdict: 'unreadable: a class' },
  // Unit 37, declared limit (E36): a comment between the method's name and its bracket is still refused.
  { shape: 'a method named class with a comment before its bracket (declared limit)', make: () => (0, eval)('({ class /*x*/ (w, n) {} }).class'), verdict: 'unreadable: a class' },
  { shape: 'a plain function whose string mentions native code', make: () => (/** @type {any} */ _w, /** @type {string} */ n) => n === '[native code]', verdict: 'accepted' },
  { shape: 'a plain function whose body reads as the native form', make: () => (0, eval)('(function f(w, n) { return "{ [native code] }"; })'), verdict: 'accepted' },
  { shape: 'a handler that describes itself with more parameters', make: describesMore, verdict: 'guard' },
  { shape: 'a handler that describes itself with fewer parameters', make: () => describesFewer(() => {}), verdict: 'accepted' },
  // Regular-expression literals in the parameter list or a computed key (fix round
  // after the first review, F1 and F3): read as the language reads them.
  { shape: 'a destructured parameter whose own default is a regular expression holding a quote', make: () => (0, eval)("(w, { re = /'/ }) => {}"), verdict: 'accepted' },
  { shape: 'a destructured parameter whose own default is a regular expression holding a parenthesis, before a second parameter', make: () => (0, eval)('(w, { re = /\\)/ }, n) => {}'), verdict: 'guard' },
  { shape: 'a destructured parameter whose own default is a regular expression with a slash in a class', make: () => (0, eval)("(w, { re = /[/']/ }) => {}"), verdict: 'accepted' },
  { shape: 'a method whose computed key is a regular expression', make: () => ({ [/\(/.source](/** @type {any} */ _w, /** @type {string} */ _n) {} })['\\('], verdict: 'accepted' },
  { shape: 'a method whose computed key is a regular expression after a line comment', make: () => (0, eval)("({ [ // a key\n /\\(/.source](w, n) {} })['\\\\(']"), verdict: 'accepted' },
  { shape: 'a defaulted parameter whose default is a regular expression holding a quote', make: () => (0, eval)("(w, n = /'/) => {}"), verdict: 'guard' },
  { shape: 'a defaulted parameter whose default is a regular expression holding a comment opener', make: () => (0, eval)('(w, n = /\\/*/) => {}'), verdict: 'guard' },
  { shape: 'divisions in destructuring defaults, one per line', make: () => (0, eval)("(w, { a = 4 / 2,\n b = (1) / 2,\n c = [1][0] / 2,\n d = '1' / 2,\n e = a / 2 }) => {}"), verdict: 'accepted' },
  { shape: 'a comment before a rest parameter', make: () => (0, eval)('(w, /* the values */ ...args) => {}'), verdict: 'accepted', pattern: 'ready', sentence: 'ready' },
  // Second read, triage (unit 3): each of these was reproduced red before its fix.
  { shape: 'a division after a number with a trailing dot', make: () => (0, eval)('(w, { a = 1. / 2\n }) => {}'), verdict: 'accepted' },
  { shape: 'a division after a property named like a keyword', make: () => (0, eval)('(w, { a = ({ in: 4 }).in / 2\n }) => {}'), verdict: 'accepted' },
  { shape: 'a division after a postfix increment', make: () => (0, eval)('(w, { n = 1, a = n++ / 2\n }) => {}'), verdict: 'accepted' },
  { shape: 'a division after a closing brace', make: () => (0, eval)('(w, { a = {} / 2\n }) => {}'), verdict: 'accepted' },
  { shape: 'a trailing-dot division before a second division and a second parameter', make: () => (0, eval)('(w, { a = 1. / 2 }, extra = { b: 3 / 4 }) => {}'), verdict: 'guard' },
  { shape: 'a regular expression after a keyword', make: () => (0, eval)("(w, { re = typeof /'/ }) => {}"), verdict: 'accepted' },
  { shape: 'a nested template literal in a default', make: () => (0, eval)('(w, { a = `${`)`}` }, extra) => {}'), verdict: 'guard' },
  { shape: 'a trailing comma in the parameter list', make: () => (0, eval)('(w, n,) => {}'), verdict: 'accepted' },
  { shape: 'a function whose name holds a braced unicode escape', make: () => (0, eval)('(function f\\u{61}(w, n) {})'), verdict: 'accepted' },
  { shape: 'a method whose name holds a braced unicode escape', make: () => (0, eval)('({ \\u{61}(w, n) {} }).a'), verdict: 'accepted' },
  { shape: 'a bare arrow whose parameter holds a braced unicode escape', make: () => (0, eval)('(w\\u{61} => {})'), verdict: 'accepted', pattern: 'ready', sentence: 'ready' },
  { shape: 'a line comment ended by a carriage return before the list', make: () => (0, eval)('(function f // c\r(w, n) {})'), verdict: 'accepted' },
  { shape: 'a line comment ended by U+2028 before the list', make: () => (0, eval)('(function f // c (w, n) {})'), verdict: 'accepted' },
  { shape: 'a line comment ended by a carriage return inside the list', make: () => (0, eval)('(w, // c\r n, extra\n) => {}'), verdict: 'guard', pattern: 'ready', sentence: 'ready' },
  { shape: 'an HTML-like comment opener before the list', make: () => (0, eval)('(function f <!-- (\n(w, n) {})'), verdict: 'accepted' },
  { shape: 'an HTML-like comment opener hiding a rest parameter', make: () => (0, eval)('(w, <!-- , ...args\n n, extra) => {}'), verdict: 'guard' },
  { shape: 'an HTML-like comment closer at the start of a line hiding a rest parameter', make: () => (0, eval)('(w,\n--> , ...args\n n, extra) => {}'), verdict: 'guard' },
  { shape: 'a bound method whose name holds a parenthesis', make: () => { const o = { 'f(w, n)'(/** @type {any} */ _w, /** @type {string} */ _n) {} }; return o['f(w, n)'].bind(o); }, verdict: 'unreadable: a bound function' },
];

for (const s of SHAPES) {
  test(`handler shape: ${s.shape} is ${s.verdict}`, async () => {
    const v = await verdictOf(s.pattern ?? ADD, s.make(), s.sentence ?? 'I add 5');
    assert.strictEqual(verdictName(v), s.verdict, JSON.stringify(v));
  });
}

test('a source in which no parameter list is found is refused as "a function whose source cannot be read", never let through', () => {
  // No function the engine prints reaches this branch once the scanner knows
  // regular-expression literals, so the source is fed by hand (fix round, F2).
  const { signatureOfSource } = require('../index').handlerReading;
  for (const src of ['function f', 'async', '=> {}', '(w, n']) {
    assert.deepStrictEqual(signatureOfSource(src), { unreadable: 'a function whose source cannot be read' }, src);
  }
  assert.deepStrictEqual(signatureOfSource('(w, n) => {}'), { rest: false, dflt: null, dfltAt: -1, declared: 1 });
});

test('a class is refused with a sentence that is true of it: a step cannot call a class', async () => {
  const v = await verdictOf(ADD, class K { constructor(/** @type {any} */ _w, /** @type {string} */ _n) {} }, 'I add 5');
  assert.ok(v.refusal?.includes(': error[unreadable-handler]: the handler of /^I add (\\d+)$/ is a class. '
    + 'A step cannot call a class, so the guard cannot check that it takes what the sentence produces. '
    + 'Pass a plain function, such as (w, amount) => { ... }.'), String(v.refusal));
});

test('a handler that is not a function is accepted at definition and fails when the step runs, as in 0.12.1', async () => {
  const v = await verdictOf(ADD, undefined, 'I add 5');
  assert.strictEqual(v.refusal, null);
  assert.strictEqual(v.failures.length, 1);
  assert.match(v.failures[0], /is not a function/);
});

test('an exact-string pattern is named in double quotes; a refusal of the pattern comes first', async () => {
  const v = await verdictOf('I add five', Math.max, 'I add five');
  assert.ok(v.refusal?.includes(': error[unreadable-handler]: the handler of "I add five" is a native function. '), String(v.refusal));
  const both = await verdictOf(/I add (\d+)$/, Math.max, 'I add 5');
  assert.ok(both.refusal?.includes(': error[whole-sentence]: '), String(both.refusal));
});

test('D12: the real source is read even when Function.prototype.toString is replaced after the runner loaded', async () => {
  const original = Function.prototype.toString;
  // eslint-disable-next-line no-extend-native
  Function.prototype.toString = function lie() { return '(world, amount) => {}'; };
  /** @type {{ refusal: string | null, failures: string[] }} */
  let v;
  try {
    v = await verdictOf(ADD, (/** @type {any} */ _w) => {}, 'I add 5');
  } finally {
    // eslint-disable-next-line no-extend-native
    Function.prototype.toString = original;
  }
  assert.strictEqual(verdictName(v), 'guard');
});

test('D34: a data table left over is offered the one fix that resolves it; no refusal offers the rest form', async () => {
  const reg = new StepRegistry();
  reg.define(/^the table$/, (/** @type {any} */ _w) => {});
  reg.define(/^I add (\d+) with$/, (/** @type {any} */ _w) => {});
  reg.define(/^I set (\d+)$/, (/** @type {any} */ _w, _n = 1) => {});
  const table = [['a'], ['1']];
  /** @param {any} step */
  const failure = async (step) => {
    try { await executeSteps([step], reg); } catch (e) { return String(/** @type {any} */ (e)?.message); }
    assert.fail('the guard must refuse');
  };
  const onlyTable = await failure({ keyword: 'Given', text: 'the table', line: 1, table });
  assert.ok(onlyTable.endsWith('— its data table would be silently dropped; take the value plainly: the data table as the last parameter'), onlyTable);
  const both = await failure({ keyword: 'Given', text: 'I add 5 with', line: 1, table });
  assert.ok(both.endsWith('; take the value plainly, one parameter per value the sentence produces'), both);
  const dflt = await failure({ keyword: 'Given', text: 'I set 5', line: 1 });
  assert.ok(dflt.includes('defaults parameter "_n"') && dflt.includes('; take the value plainly, declaring "_n" with no default, or make that part of the pattern produce no value'), dflt);
  for (const m of [onlyTable, both, dflt]) {
    assert.ok(!m.includes('...') && !/\brest\b/.test(m), m);
  }
});

test('D34: every fix a refusal offers resolves the mismatch it names, shown by applying it', async () => {
  const table = [['a'], ['1']];
  /** @param {RegExp} pattern @param {any} handler @param {any} step @returns {Promise<string | null>} */
  const outcome = async (pattern, handler, step) => {
    const reg = new StepRegistry();
    reg.define(pattern, handler);
    try { await executeSteps([step], reg); } catch (e) { return String(/** @type {any} */ (e)?.message); }
    return null;
  };
  const tail = (/** @type {string | null} */ m) => String(m).slice(String(m).lastIndexOf('; ') + 2);
  const noValue = 'make that part of the pattern produce no value with a non-capturing group (?:…)';
  const ready = { keyword: 'Given', text: 'ready', line: 1 };
  const add = { keyword: 'Given', text: 'I add 5', line: 1 };
  const tabled = { keyword: 'Given', text: 'the table', line: 1, table };
  const addTabled = { keyword: 'Given', text: 'I add 5 with', line: 1, table };
  const twoTabled = { keyword: 'Given', text: 'I add 5 and 6 with', line: 1, table };

  // A default on a sentence that produces no value: no value reaches it, no group can drop it.
  const none = await outcome(/^ready$/, (/** @type {any} */ _w, _extra = 1) => {}, ready);
  assert.ok(String(none).includes('defaults parameter "_extra"') && !String(none).includes('non-capturing') && !String(none).includes('declaring'), String(none));
  assert.ok(tail(none).startsWith('remove the parameter, or capture in the pattern what it should receive'), String(none));
  assert.strictEqual(await outcome(/^ready$/, (/** @type {any} */ _w) => {}, ready), null);
  // The same past the values the sentence produces.
  const past = await outcome(ADD, (/** @type {any} */ _w, _a, _b = 1) => {}, add);
  assert.ok(tail(past) === 'remove the parameter, or capture in the pattern what it should receive', String(past));
  // A defaulted world: only taking it plainly resolves it.
  const world = await outcome(ADD, (_w = {}, /** @type {any} */ _n) => {}, add);
  assert.ok(tail(world) === 'take it plainly, declaring "_w" with no default', String(world));
  assert.strictEqual(await outcome(ADD, (/** @type {any} */ _w, /** @type {any} */ _n) => {}, add), null);
  // A defaulted data table: no part of the pattern produces it.
  const dtable = await outcome(/^the table$/, (/** @type {any} */ _w, _t = null) => {}, tabled);
  assert.ok(tail(dtable) === 'take the value plainly, declaring "_t" with no default', String(dtable));
  assert.strictEqual(await outcome(/^the table$/, (/** @type {any} */ _w, /** @type {any} */ _t) => {}, tabled), null);
  // A capture and a data table left over by a handler of the world only: the table stays whatever the pattern says.
  const both = await outcome(/^I add (\d+) with$/, (/** @type {any} */ _w) => {}, addTabled);
  assert.ok(tail(both) === 'take the value plainly, one parameter per value the sentence produces', String(both));
  assert.strictEqual(await outcome(/^I add (?:\d+) with$/, (/** @type {any} */ _w) => {}, addTabled) === null, false, 'the fix this once offered does not resolve it');
  assert.strictEqual(await outcome(/^I add (\d+) with$/, (/** @type {any} */ _w, /** @type {any} */ _n, /** @type {any} */ _t) => {}, addTabled), null);
  // Two captures and a data table, one parameter: dropping the captures resolves it.
  const two = await outcome(/^I add (\d+) and (\d+) with$/, (/** @type {any} */ _w, /** @type {any} */ _n) => {}, twoTabled);
  assert.ok(tail(two) === `take the value plainly, one parameter per value the sentence produces, or ${noValue}`, String(two));
  assert.strictEqual(await outcome(/^I add (?:\d+) and (?:\d+) with$/, (/** @type {any} */ _w, /** @type {any} */ _n) => {}, twoTabled), null);
});

test('D11: a stateful flag is refused before an unreadable handler', async () => {
  const v = await verdictOf(/^I add (\d+)$/g, Math.max, 'I add 5');
  assert.ok(v.refusal?.includes(': error[stateful-flag]: '), String(v.refusal));
});

// --- In a real process of the runtime running this suite (D11, D148) ----------

/** @param {string} rel @param {Record<string, string>} [extra] */
function spawnHere(rel, extra = {}) {
  const env = { ...process.env, NO_COLOR: '1', ...extra };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const file = path.join(ROOT, rel);
  const args = isDeno ? ['test', '--no-check', '--allow-read', '--allow-env', file] : isBun ? ['test', file] : [...NODE_TEST, file];
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', env });
  return { status: r.status, out: r.stdout + r.stderr };
}

for (const [handler, kind] of [['bound', 'a bound function'], ['proxy', 'a Proxy'], ['native', 'a native function']]) {
  test(`D11: a ${handler} handler is refused at load, after a test of the file's own, red with its name and place`, () => {
    const rel = 'fixtures/refusal/cases/unreadable-handler.fixture.js';
    const line = fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').findIndex((l) => l.includes('reg.define(/^I add')) + 1;
    assert.ok(line > 0);
    const r = spawnHere(rel, { GNT_FIXTURE_HANDLER: handler });
    assert.ok(typeof r.status === 'number' && r.status !== 0, r.out);
    assert.ok(r.out.includes(`${rel}:${line}: error[unreadable-handler]: the handler of /^I add (\\d+)$/ is ${kind}. `
      + 'Its parameters cannot be read, so the guard cannot check that it takes what the sentence produces. '
      + 'Pass a plain function, such as (w, amount) => { ... }.'), r.out);
    assert.ok(r.out.includes('gnt-fixture: reached the unreadable handler'), r.out);
    assert.ok(!r.out.includes('gnt-fixture: defined the unreadable handler'), r.out);
    assert.ok(!r.out.includes('gnt-fixture: the test file loaded past the runFeatures call'), r.out);
  });
}

test('D11, D148: a refusal the definer catches still ends red, saying the refusal', () => {
  const r = spawnHere('fixtures/refusal/cases/unreadable-handler.fixture.js', { GNT_FIXTURE_HANDLER: 'bound', GNT_FIXTURE_CATCH: '1' });
  assert.ok(typeof r.status === 'number' && r.status !== 0, r.out);
  assert.ok(r.out.includes('gnt-fixture: caught the refusal'), r.out);
  assert.ok(r.out.includes('error[unreadable-handler]: the handler of /^I add (\\d+)$/ is a bound function. '), r.out);
});

test('D11: a handler that reaches the guard unchecked, through a replaced lookup, is refused when the step runs, naming no place', () => {
  const r = spawnHere('fixtures/refusal/cases/unreadable-at-run.fixture.js');
  assert.ok(typeof r.status === 'number' && r.status !== 0, r.out);
  assert.ok(r.out.includes('error[unreadable-handler]: the handler of /^I add (\\d+)$/ is a native function. '), r.out);
  assert.ok(r.out.includes('The place of this definition could not be found.'), r.out);
  assert.ok(!r.out.includes('gnt-fixture: the unread handler ran'), r.out);
});

// vitest runs on Node: this case is spawned from the Node lane only.
if (!isBun && !isDeno) test('D11 on vitest: a bound handler is refused at load, after a test of the spec\'s own', () => {
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const rel = 'fixtures/refusal/unreadable-handler.vitest-spec.mjs';
  const line = fs.readFileSync(path.join(ROOT, rel), 'utf8').split('\n').findIndex((l) => l.includes('reg.define(/^I add')) + 1;
  const r = spawnSync('node', [path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--config',
    path.join(ROOT, 'fixtures', 'refusal', 'vitest.config.mjs'), path.join(ROOT, rel)], { cwd: ROOT, encoding: 'utf8', env });
  const out = r.stdout + r.stderr;
  assert.ok(typeof r.status === 'number' && r.status !== 0, out);
  assert.ok(out.includes(`${rel}:${line}: error[unreadable-handler]: the handler of /^I add (\\d+)$/ is a bound function. `), out);
  assert.ok(!out.includes('gnt-fixture: the test file loaded past the runFeatures call'), out);
});

// --- D71 ----------------------------------------------------------------------

test('D71, the unreadable-handler row: the steps before the release notes pass with the outline\'s own step code', async () => {
  const file = path.join(ROOT, 'scope', '0.13', 'features', 'how-a-refusal-arrives.feature');
  const parsed = parseFeature(fs.readFileSync(file, 'utf8'), file);
  const row = parsed.scenarios.find((s) => s.name.startsWith('A refusal added in 0.13.0 carries its short fixed name: a handler whose parameters cannot be read ['));
  assert.ok(row);
  const last = row.steps[row.steps.length - 1];
  assert.strictEqual(last.text, 'a reader of the upgrade section of the release notes finds that same name beside that refusal');
  const reg = new StepRegistry();
  require('./steps/how-a-refusal-arrives.steps')(reg);
  assert.strictEqual(reg.find(last.text), null, 'the release-notes step is not bound');
  const world = await executeSteps([...parsed.background, ...row.steps.slice(0, -1)], reg, /** @type {any} */ ({}));
  assert.ok(world.failures.includes('error[unreadable-handler]: the handler of /^I add (\\d+)$/ is a bound function. '), world.failures);
});
