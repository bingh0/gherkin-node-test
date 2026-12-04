// @ts-check
// The step lint's rest-form sighting, the two negatives that the 0.13 scenarios
// do not state (D33): a spread in a call, an array or a constructor is not a
// rest parameter, and a helper, a spy or a cast that takes a rest is not a step
// callback. Each test has a positive control in the same text, so a scan that
// reads nothing cannot pass it. A rest form is written in two pieces inside
// every string: the lint reads source text, and a whole rest form in a string
// would be a finding of its own.
const { test } = require(process.versions.bun ? 'bun:test' : 'node:test');
const assert = require('node:assert');
const { lintStepDefinitionSource } = require('../index');

const S = '.' + '..';

/** @param {string} text @returns {string[]} the rules fired, in order */
const rules = (text) => lintStepDefinitionSource(text, 'steps.js').map((f) => f.rule);

test('a spread in a call, an array or a constructor is not a rest parameter', () => {
  const spreads = [
    `reg.define(/^takes anything$/, (w) => { run(w, ${S}list); });`,
    `const all = [${S}first, ${S}second];`,
    `if (check(${S}list)) { done(); }`,
    `const made = new Thing(${S}list);`,
  ].join('\n');
  assert.deepStrictEqual(rules(spreads), [], 'the spreads are not parameter lists');
  // Control: the same call shape with a rest parameter is sighted.
  assert.deepStrictEqual(rules(`reg.define(/^takes anything$/, (w, ${S}args) => { use(args); });`),
    ['rest-signature'], 'the control rest form is sighted');
});

test('a helper, a spy or a cast that takes a rest is not a step callback', () => {
  const helpers = [
    `const git = (cwd: string, ${S}args: string[]): string => run(args);`,
    `function raw<T>(sql: string, ${S}params: unknown[]): T[] {`,
    `  return all(sql, params);`,
    `}`,
    `console.error = (${S}seen: unknown[]) => { log(seen); };`,
    `const bound = (fn as (${S}a: unknown[]) => unknown).bind(target);`,
  ].join('\n');
  assert.deepStrictEqual(rules(helpers), [], 'none of the helpers is a step callback');
  // Control: a define wrapper taking the same rest is sighted.
  assert.deepStrictEqual(rules(`reg.define(/^takes anything$/, (w: World, ${S}args: string[]) => { use(args); });`),
    ['rest-signature'], 'the control step callback is sighted');
});

// --- The shapes of real step code (first review F2, F4, F6) -------------------
// Real step code ends its statement at the body's opening brace, so the `(` of
// `.define(` is never closed inside the statement the scan sees; a one-line
// fixture with an empty body does not have that shape.

/** @param {string} text @returns {number} how many rest-signature findings */
const sighted = (text) => lintStepDefinitionSource(text, 'steps.js').filter((f) => f.rule === 'rest-signature').length;

test('a define whose body spans lines is sighted, typed or without the world', () => {
  const typed = `reg.define(/^x (\\d+)$/, async (w: World, ${S}args: string[]) => {\n  go(args);\n});`;
  const bare = `reg.define(/^x (\\d+)$/,\n  (${S}args) => {\n    go(args);\n  });`;
  assert.strictEqual(sighted(typed), 1, 'typed, body on following lines');
  assert.strictEqual(sighted(bare), 1, 'without the world, callback on its own line');
  assert.strictEqual(sighted(`reg.define(/^x$/, (\n  w: World,\n  ${S}args: string[]\n) => {\n  go(args);\n});`), 1,
    'each parameter on its own line');
});

test('a pattern that holds a parenthesis or a quote does not hide the callback', () => {
  assert.strictEqual(sighted(`reg.define(/^say "(hi)" \\(now\\)$/, (w: World, ${S}args: string[]) => {\n  go(args);\n});`), 1,
    'escaped parenthesis and quote in the pattern');
  assert.strictEqual(sighted(`type Step = (w: World, sep: ')', ${S}args: string[]) => void;`), 1,
    'a parenthesis inside a quoted type');
  assert.strictEqual(sighted(`type Step = (w: World, sep: '\\')', ${S}args: string[]) => void;`), 1,
    'an escaped quote inside a quoted type');
});

test('a wrapper function that types its callback as a step callback is sighted', () => {
  assert.strictEqual(sighted(`function defineTable(re: RegExp, fn: (w: World, ${S}rows: string[]) => void) {`), 1,
    'RegExp first, callback typed');
  assert.strictEqual(sighted(`function defineTable(re: RegExp | string, fn: (w: World, ${S}rows: string[]) => void) {`), 1,
    'RegExp | string pattern');
  assert.strictEqual(sighted(`function defineTable(re: RegExp, fn: (w: World) => void) {`), 0,
    'control: a typed callback without a rest is quiet');
});

test('a type alias of a step callback is sighted, plain or with a generic parameter', () => {
  assert.strictEqual(sighted(`export type Step<W> = (w: W, ${S}args: string[]) => void;`), 1, 'generic alias (no default: a default is the declared limit)');
  assert.strictEqual(sighted(`type Step = (w: World, ${S}args: string[]) => void;`), 1, 'plain alias');
  assert.strictEqual(sighted(`type Step = (w: World) => void;`), 0, 'control: no rest, quiet');
});

test('a destructured world followed by a rest is sighted, typed or not', () => {
  assert.strictEqual(sighted(`reg.define(/^x (\\d+)$/, ({ page }, ${S}args) => {\n  go(args);\n});`), 1, 'untyped');
  assert.strictEqual(sighted(`reg.define(/^x (\\d+)$/, ({ page }: World, ${S}args: string[]) => {\n  go(args);\n});`), 1,
    'typed');
  assert.strictEqual(sighted(`reg.define(/^x (\\d+)$/, ({ page }, ${S}[first, second]) => {\n  go(first);\n});`), 1,
    'a destructured rest holding a comma');
  assert.strictEqual(sighted(`reg.define(/^x (\\d+)$/, ({ page }) => {\n  go(page);\n});`), 0, 'control: no rest');
});

test('a return type annotation and the function keyword do not hide the rest', () => {
  assert.strictEqual(sighted(`reg.define(/^x$/, (w: World, ${S}args: string[]): void => {\n  go(args);\n});`), 1,
    'return type');
  assert.strictEqual(sighted(`reg.define(/^x$/, function (${S}args) {\n  go(args);\n});`), 1, 'function keyword, no world');
});

// --- Second read, claim 3.1: a comma inside a generic type is no parameter break

test('a rest typed with a generic that holds a comma is sighted', () => {
  assert.strictEqual(sighted(`reg.define(/^x (\\d+)$/, (w: World, ${S}args: Record<string, string>[]) => {})`), 1,
    'a define callback');
  assert.strictEqual(sighted(`type TableStep = (w: World, ${S}args: Map<string, number>[]) => void`), 1,
    'a wrapper type');
  assert.strictEqual(sighted(`reg.define(/^x (\\d+)$/, (w: World, ${S}args: { a: string, b: number }[]) => { go(args); });`), 1,
    'an object type that holds a comma');
});

// --- D167: a rest form declared through a JSDoc wrapper type -------------------
// The census of real projects (unit 14's review) holds two such types, both in
// one consumer: a `@returns` and a `@param` whose type is a step definer,
// `(pattern: RegExp, fn: (w, ...args: string[]) => ...) => void`. Each test
// below is written in the shape of the real step code: the doc block, then the
// line it documents. Every line of a block starts with a quote, so that this
// file is no JSDoc block to the lint it tests.

/** @param {string[]} lines source lines @returns {string} */
const src = (lines) => lines.join('\n');
const WRAP = `(pattern: RegExp, fn: (w: Record<string, any>, ${S}args: string[]) => void | Promise<void>) => void`;

test('D167: a @returns whose type is a step definer is sighted, with its line (the census shape)', () => {
  const text = src([
    '/**',
    ' * Strings-only step definer.',
    ' * @param {import(\'gherkin-node-test\').StepRegistry} reg',
    ` * @returns {${WRAP}}`,
    ' */',
    'function stringSteps(reg) {',
    '  return (pattern, fn) => { reg.define(pattern, fn); };',
    '}',
  ]);
  const found = lintStepDefinitionSource(text, 'world.js').filter((f) => f.rule === 'rest-signature');
  assert.deepStrictEqual(found.map((f) => f.line), [4], 'one finding, on the tag line');
  assert.match(found[0].message, /^world\.js:4: rest-form step callback/);
});

test('D167: a @param whose type is a step definer is sighted (the census shape)', () => {
  const text = src([
    '/**',
    ` * @param {${WRAP}} define`,
    ' * @param {Record<string, any>} h the helpers',
    ' */',
    'module.exports = (define, h) => {',
    '  define(/^a thing$/, (w) => { h.go(w); });',
    '};',
  ]);
  assert.strictEqual(sighted(text), 1);
  // control: the same block with a callback that has no rest is quiet
  assert.strictEqual(sighted(text.replace(`${S}args: string[]`, 'arg: string')), 0, 'control: no rest');
});

test('D167: @type and @param read the same wrapper type, with RegExp or RegExp | string first', () => {
  assert.strictEqual(sighted(src([
    `/** @type {${WRAP}} */`,
    'const defineTable = makeDefiner(reg);',
  ])), 1, '@type, one line');
  assert.strictEqual(sighted(src([
    '/**',
    ` * @param {(re: RegExp | string, fn: (w: World, ${S}rows: string[][]) => void) => void} define`,
    ' */',
    'function declare(define) {',
  ])), 1, '@param, RegExp | string');
  assert.strictEqual(sighted(src([
    `/** @type {(re: RegExp, fn: (w: World, row: string) => void) => void} */`,
    'const defineTable = makeDefiner(reg);',
  ])), 0, 'control: @type without a rest is quiet');
});

test('D167: a @typedef of a step callback type is sighted, plain or the house spelling with a generic rest', () => {
  assert.strictEqual(sighted(`/** @typedef {(w: World, ${S}args: string[]) => void} TableStep */`), 1, 'one line, no code after');
  assert.strictEqual(sighted(src([
    '/**',
    ' * @template [W=Record<string, any>]',
    ' * @template {(string | DataTable)[]} [A=(string | DataTable)[]]',
    ` * @typedef {(world: W & { defer(fn: (world: W) => (void | Promise<void>)): void }, ${S}args: A) => (void | Promise<void>)} StepFn`,
    ' */',
    'module.exports = {};',
  ])), 1, 'nested parentheses, a generic default on @template, a rest typed by a type parameter');
  assert.strictEqual(sighted('/** @typedef {(w: World, arg: string) => void} TableStep */'), 0, 'control: no rest');
});

test('D167: a @callback whose @param is a rest gives the callback a rest parameter', () => {
  const text = src([
    '/**',
    ' * @callback TableStep',
    ' * @param {World} w',
    ` * @param {${S}string} args`,
    ' * @returns {void}',
    ' */',
    'module.exports = {};',
  ]);
  const found = lintStepDefinitionSource(text, 'steps.js').filter((f) => f.rule === 'rest-signature');
  assert.deepStrictEqual(found.map((f) => f.line), [4], 'the @param line is the finding');
  // control: the same block with an ordinary parameter is quiet; a rest @param with no @callback in its block is no step
  assert.strictEqual(sighted(text.replace(`{${S}string}`, '{string}')), 0, 'control: no rest');
  assert.strictEqual(sighted(src(['/**', ` * @param {${S}string} names`, ' */', 'function join(...names) {'])), 0, 'a plain function with a rest @param, no @callback');
});

test('D167: a marker with a reason sanctions a JSDoc sighting; one with nothing to sanction is stale', () => {
  const block = (/** @type {string[]} */ extra) => src([
    '/**',
    ` * @typedef {(w: World, ${S}args: string[]) => void} TableStep`,
    ...extra,
    ' */',
    'module.exports = {};',
  ]);
  assert.deepStrictEqual(rules(block([' * step-lint: allow rest-signature -- the table step takes whatever its row holds'])), [],
    'sanctioned: no finding, and the marker is not stale');
  assert.deepStrictEqual(rules(block([])), ['rest-signature'], 'control: without the marker it is sighted');
  assert.deepStrictEqual(rules(src(['// step-lint: allow rest-signature -- nothing here', 'const a = 1;'])), ['stale-marker'],
    'control: a marker over a statement with no rest is stale');
});

test('D167: the marker is the block\'s own: one above the block does not sanction it, and is stale', () => {
  const text = src([
    '// step-lint: allow rest-signature -- written above the block, which is not where a JSDoc sighting is sanctioned',
    `/** @typedef {(w: World, ${S}args: string[]) => void} TableStep */`,
    'module.exports = {};',
  ]);
  assert.deepStrictEqual(rules(text), ['stale-marker', 'rest-signature']);
});

test('D167: a marker without a reason sanctions nothing, in a block as everywhere', () => {
  assert.deepStrictEqual(rules(src([
    '/**',
    ` * @typedef {(w: World, ${S}args: string[]) => void} TableStep`,
    ' * step-lint: allow rest-signature',
    ' */',
  ])), ['rest-signature']);
});

// First review of unit 20, F2: the finding says where its marker goes; a reader
// who writes exactly that is sanctioned.
test('D167: the marker a JSDoc finding names, written as the message gives it inside the block, sanctions the block', () => {
  const block = (/** @type {string[]} */ extra) => src([
    '/**',
    ` * @typedef {(w: World, ${S}args: string[]) => void} TableStep`,
    ...extra,
    ' */',
    'module.exports = {};',
  ]);
  const [finding] = lintStepDefinitionSource(block([]), 'steps.js');
  const named = /Record the ruling[^:]*: (\S.*?) -- <why/.exec(finding.message);
  assert.ok(named, `the message names a marker: ${finding.message}`);
  assert.match(finding.message, /inside this JSDoc block/, 'and says where it goes');
  // Second read, 1.2: the line is built from what the message says, prefix included.
  const prefix = /begins with `([^`]*)`/.exec(finding.message);
  assert.ok(prefix, `the message names the line's beginning: ${finding.message}`);
  assert.deepStrictEqual(rules(block([`${prefix[1]}${named[1]} -- the table step takes whatever its row holds`])), [],
    'the marker the message names, in the block, sanctions it');
  // A statement's finding keeps the old words: its marker is a // line above the code.
  const [stmt] = lintStepDefinitionSource(`reg.define(/^a$/, (w, ${S}args) => {});\n`, 'steps.js');
  assert.match(stmt.message, /Record the ruling: \/\/ step-lint: allow rest-signature -- /);
});

// First review of unit 20, F8: a marker in a block that declares a wrapper type
// also sanctions the wrapper's own rest-form code right below it, as before the
// unit; and it is not stale when that code has no rest.
test('D167: one marker in a block sanctions the block and the rest-form statement directly below it', () => {
  const marker = ' * step-lint: allow rest-signature -- the wrapper takes whatever arrives';
  const decl = ` * @param {(re: RegExp, fn: (w: W, ${S}args: string[]) => void) => void} define`;
  assert.deepStrictEqual(rules(src(['/**', marker, decl, ' */',
    `const defineTable = (re, fn) => reg.define(re, (w, ${S}args) => fn(w, ${S}args));`])), [],
    'the block and the code under it are one ruling');
  assert.deepStrictEqual(rules(src(['/**', marker, decl, ' */', 'const defineTable = (re, fn) => reg.define(re, fn);'])), [],
    'no stale marker when the code under the block has no rest');
  assert.deepStrictEqual(rules(src(['/**', decl, ' */',
    `const defineTable = (re, fn) => reg.define(re, (w, ${S}args) => fn(w, ${S}args));`])), ['rest-signature', 'rest-signature'],
    'control: without the marker both are sighted');
});

// First review of unit 20, F4: the marker's own branches.
test('D167: a marker in a block followed by a blank line is the block\'s: sanctioned, and not stale', () => {
  assert.deepStrictEqual(rules(src([
    '/**',
    ' * step-lint: allow rest-signature -- the alias of the table step',
    ` * @typedef {(w: World, ${S}args: string[]) => void} TableStep`,
    ' */',
    '',
    'module.exports = {};',
  ])), [], 'the blank line after the block does not orphan the marker');
});

test('D167: a marker of another rule in the block does not sanction the rest sighting', () => {
  const text = src([
    '/**',
    ' * step-lint: allow unearned-absence -- not this rule',
    ` * @typedef {(w: World, ${S}args: string[]) => void} TableStep`,
    ' */',
    '',
    'module.exports = {};',
  ]);
  assert.deepStrictEqual(rules(text), ['stale-marker', 'rest-signature'], 'still sighted, and the other rule\'s marker is still stale');
  assert.deepStrictEqual(rules(text.replace('unearned-absence', 'rest-signature')), [], 'control: the same marker of this rule sanctions');
});

test('D167: a marker on the opener line of the block sanctions it', () => {
  assert.deepStrictEqual(rules(src([
    '/** step-lint: allow rest-signature -- on the opener line',
    ` * @typedef {(w: World, ${S}args: string[]) => void} TableStep`,
    ' */',
    '',
    'module.exports = {};',
  ])), []);
  assert.deepStrictEqual(rules(src([
    '/** step-lint: allow rest-signature',
    ` * @typedef {(w: World, ${S}args: string[]) => void} TableStep`,
    ' */',
  ])), ['rest-signature'], 'control: no reason sanctions nothing');
});

test('D167: @return, the synonym of @returns, is read like it', () => {
  assert.strictEqual(sighted(src(['/**', ` * @return {(re: RegExp, fn: (w: W, ${S}args: string[]) => void) => void}`, ' */', 'function mk() {'])), 1);
});

// --- The declared limit of D167: spellings no real project uses are not read ---
// Each is a test of a limit: it shows the spelling is NOT sighted, so that a
// later widening is a decision and not an accident. The JSDoc forms first, then
// the spellings of unit 14's hand-over. A project that writes one of them is
// told so by the README sentence, not by the lint.

test('limit (D167): a bare function type in @type, @param or @returns is not read: it cannot be told from a helper', () => {
  // control: the same function type inside the wrapper type is sighted
  assert.strictEqual(sighted(src(['/**', ` * @param {(re: RegExp, fn: (${S}args: any[]) => void) => void} define`, ' */', 'function onceDone(define) {'])), 1, 'control');
  assert.strictEqual(sighted(src(['/**', ` * @param {(${S}args: any[]) => void} callback`, ' */', 'function onceDone(callback) {'])), 0, '@param');
  assert.strictEqual(sighted(src([`/** @type {(cwd: string, ${S}args: string[]) => string} */`, 'const git = makeGit();'])), 0, '@type');
  assert.strictEqual(sighted(src(['/**', ` * @returns {(w: World, ${S}args: string[]) => void}`, ' */', 'function pick() {'])), 0, '@returns');
});

test('limit (D167): a JSDoc type that spans lines is not read', () => {
  // control: the same type on one line is sighted
  assert.strictEqual(sighted(src(['/**', ` * @param {(pattern: RegExp, fn: (w: World, ${S}args: string[]) => void) => void} define`, ' */', 'module.exports = (define) => {'])), 1, 'control');
  assert.strictEqual(sighted(src([
    '/**',
    ` * @param {(pattern: RegExp,`,
    ` *   fn: (w: World, ${S}args: string[]) => void) => void} define`,
    ' */',
    'module.exports = (define) => {',
  ])), 0);
});

test('limit (D167): a type alias broken after the equals sign, as a formatter writes a long one, is not read', () => {
  assert.strictEqual(sighted(src(['type TableStep =', `  (w: World, ${S}args: string[]) => void;`])), 0);
});

test('limit (D167): a type alias with a generic default is not read', () => {
  assert.strictEqual(sighted(`type Step<W = World> = (w: W, ${S}args: string[]) => void;`), 0);
});

test('limit (D167): a callable object type and an interface call signature are not read', () => {
  assert.strictEqual(sighted(`type Step = { (w: World, ${S}args: string[]): void };`), 0, 'callable object type');
  assert.strictEqual(sighted(`interface Step { (w: World, ${S}args: string[]): void }`), 0, 'interface call signature');
});

test('limit (D167): a wrapper with an optional callback, or with the pattern as string | RegExp, is not read', () => {
  assert.strictEqual(sighted(`function defineTable(re: RegExp, fn?: (w: World, ${S}rows: string[]) => void) {`), 0, 'optional callback');
  assert.strictEqual(sighted(`function defineTable(re: string | RegExp, fn: (w: World, ${S}rows: string[]) => void) {`), 0, 'string | RegExp');
});

test('limit (D167): a bare define( call, a typed step function declared apart and a bracket call are not read', () => {
  assert.strictEqual(sighted(`define(/^x$/, (${S}args) => {\n  go(args);\n});`), 0, 'bare define( call, a definer taken as a parameter');
  assert.strictEqual(sighted(`export function addStep(w: World, ${S}args: string[]) {\n  go(args);\n}`), 0, 'typed step function declared apart');
  assert.strictEqual(sighted(`reg['define'](/^x$/, (w: World, ${S}args: string[]) => {\n  go(args);\n});`), 0, 'bracket call');
});

test('limit (D167): a return type that holds parentheses hides the rest', () => {
  assert.strictEqual(sighted(`reg.define(/^x$/, (w: World, ${S}args: string[]): (void | Promise<void>) => {\n  go(args);\n});`), 0);
});

// --- Second read of unit 20 -----------------------------------------------

// 2.1: a brace inside a quoted type did not end or open the JSDoc type; the
// TypeScript twin is sighted.
test('D167: a quoted brace in a JSDoc type does not hide the rest', () => {
  assert.strictEqual(sighted(src([
    `/** @typedef {(w: World, delim: '}', ${S}args: string[]) => void} CloseStep */`,
    `/** @typedef {(w: World, delim: '{', ${S}args: string[]) => void} OpenStep */`,
    'module.exports = {};',
  ])), 2);
});

// 3.1: a marker on the opener line, in a block with no rest form, is stale like
// the marker of any other line of the block.
test('D167: a marker on the opener line of a block that holds no rest form is stale', () => {
  assert.deepStrictEqual(rules(src([
    '/** step-lint: allow rest-signature -- the ruling outlived its rest',
    ' * @typedef {(w: World, arg: string) => void} TableStep',
    ' */',
    '',
    'module.exports = {};',
  ])), ['stale-marker']);
});

test('D167: in a block with no rest form, the opener marker and a marker of a later line are each stale once', () => {
  const findings = lintStepDefinitionSource(src([
    '/** step-lint: allow rest-signature -- first',
    ' * step-lint: allow rest-signature -- second',
    ' * @typedef {(w: World, arg: string) => void} TableStep',
    ' */',
    '',
    'module.exports = {};',
  ]), 'steps.js').map((f) => `${f.rule}@${f.line}`);
  assert.deepStrictEqual(findings, ['stale-marker@1', 'stale-marker@2']);
});

// Declared limits found by the second read (D167): not read, pinned so that a
// later widening is a decision.
test('limit (D167): the synonyms @arg and @argument are not read', () => {
  const type = `(re: RegExp, fn: (w: W, ${S}a: string[]) => void) => void`;
  assert.strictEqual(sighted(src(['/**', ` * @param {${type}} define`, ' */', 'f();'])), 1, 'control');
  assert.strictEqual(sighted(src(['/**', ` * @arg {${type}} define`, ' */', 'f();'])), 0, '@arg');
  assert.strictEqual(sighted(src(['/**', ` * @argument {${type}} define`, ' */', 'f();'])), 0, '@argument');
});

test('limit (D167): an inline cast in the middle of a line is not read', () => {
  assert.strictEqual(sighted(`const x = /** @type {(re: RegExp, fn: (w: W, ${S}a: string[]) => void) => void} */ (y);`), 0);
});

test('limit (D167): a marker written with // inside a block does not sanction it', () => {
  const block = (/** @type {string} */ marker) => src(['/**', marker, ` * @typedef {(w: World, ${S}a: string[]) => void} T`, ' */', '', 'm();']);
  assert.deepStrictEqual(rules(block(' * step-lint: allow rest-signature -- why')), [], 'control: the one way');
  assert.ok(rules(block(' * // step-lint: allow rest-signature -- why')).includes('rest-signature'));
});

test('limit (D167): a second tag on a line is not read (JSDoc reads a tag at the start of a line)', () => {
  const type = `(re: RegExp, fn: (w: World, ${S}a: string[]) => void) => void`;
  assert.strictEqual(sighted(`/** @param {StepRegistry} reg @returns {${type}} */\nfunction mk(reg) {}`), 0);
  assert.strictEqual(sighted(`/** @returns {${type}} */\nfunction mk(reg) {}`), 1, 'control: the same tag first on its line');
});

test('limit (D167): @property, @satisfies, the Closure function type, and a wrapper with a leading parameter or a generic callback are not read', () => {
  const cb = `(w: World, ${S}a: string[]) => void`;
  assert.strictEqual(sighted(src(['/**', ' * @typedef {Object} Helpers', ` * @property {(re: RegExp, fn: ${cb}) => void} defineTable`, ' */'])), 0, '@property');
  assert.strictEqual(sighted(`/** @satisfies {(re: RegExp, fn: ${cb}) => void} */\nconst d = (re, fn) => reg.define(re, fn);`), 0, '@satisfies');
  assert.strictEqual(sighted(`/** @typedef {function(World, ${S}string): void} ClosureStep */`), 0, 'Closure function type');
  assert.strictEqual(sighted(src(['/**', ` * @param {(reg: StepRegistry, re: RegExp, fn: ${cb}) => void} add`, ' */', 'function f(add) {}'])), 0, 'leading parameter');
  assert.strictEqual(sighted(src(['/**', ` * @param {(re: RegExp, fn: <A extends string[]>(w: W, ${S}a: A) => void) => void} add`, ' */', 'function f(add) {}'])), 0, 'generic callback');
});

test('limit (D167): a block opener inside a non-JSDoc comment or a backslash-continued string is read as a block (loud)', () => {
  const type = `{(w: World, ${S}a: string[]) => void}`;
  assert.strictEqual(sighted(`/*\n/** @typedef ${type} Commented */\n*/`), 1, 'non-JSDoc comment');
  assert.strictEqual(sighted(`const d = '\\\n/** @typedef ${type} InString */';`), 1, 'backslash-continued string');
});

test('limit (D167, unit 14\'s Q6): a step signature broken over lines is not read', () => {
  assert.strictEqual(sighted(`reg.define(/^x$/, async ({\n  page,\n}, ${S}args) => {\n  go(args);\n});`), 0);
  assert.strictEqual(sighted(`reg.define(/^x$/, async (w, ${S}args) => {\n  go(args);\n});`), 1, 'control: the same on one line');
});
