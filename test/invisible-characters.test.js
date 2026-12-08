// @ts-check
'use strict';
// test/invisible-characters.test.js — the refused characters (D15, D16, D65,
// D137, D143): the fixed list, a table of every character in every place a
// character can stand, a table of texts that must be read, and the three
// doors a parser refusal reaches the user by (parseFeature, lintFeature,
// runFeatures). The scenarios of scope/0.13/features/invisible-characters.feature
// are bound in test/steps/invisible-characters.steps.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseFeature, lintFeature, bindRunner, StepRegistry, executeSteps, GherkinSyntaxError, refusedCharacters } = require('../index');
const cases = require('../fixtures/invisible-characters/cases.js');
const { NODE_TEST } = require('../fixtures/child-env');

const { REFUSED_CHARACTERS, findRefusedCharacter } = refusedCharacters;
const ROOT = path.join(__dirname, '..');
const CASES_DIR = path.join(ROOT, 'fixtures', 'invisible-characters');

// The list, read out of the rulings themselves: the text of D150 is the list,
// character number by character number, and D16 names four more (U+2028,
// U+2029, U+FEFF away from the start, and a carriage return in words). Read
// from scope/0.13/features/DOCKET.md, so the code is compared with the ruling
// and not with a second copy typed by the builder.
const DOCKET = fs.readFileSync(path.join(ROOT, 'scope', '0.13', 'features', 'DOCKET.md'), 'utf8');

/** @param {string} id @param {string} field @returns {string} the text of one field of one docket entry */
function docketField(id, field) {
  const lines = DOCKET.split('\n');
  const at = lines.findIndex((l) => l.startsWith(`${id} `));
  assert.ok(at >= 0, `${id} is in the docket`);
  for (let i = at + 1; i < lines.length && lines[i].startsWith('  '); i += 1) {
    if (lines[i].trim().startsWith(`${field}:`)) return lines[i];
  }
  throw new Error(`${id} has no ${field}`);
}

/** @param {string} text @returns {number[]} every `U+XXXX` and every `U+XXXX` to `U+YYYY`, expanded */
function numbersIn(text) {
  const out = [];
  for (const m of text.matchAll(/`U\+([0-9A-F]+)`(?: to `U\+([0-9A-F]+)`)?/g)) {
    const from = parseInt(m[1], 16);
    const to = m[2] ? parseInt(m[2], 16) : from;
    for (let c = from; c <= to; c += 1) out.push(c);
  }
  return out;
}

const D150 = numbersIn(docketField('D150', 'trig'));
const D16 = [...numbersIn(docketField('D16', 'trig')), 0x000D];
const LISTED = [...new Set([...D150, ...D16])].sort((x, y) => x - y);
// What D150 says is not refused (its resp), read the same way.
const NOT_REFUSED = numbersIn(docketField('D150', 'resp'));

// The names, from two independent sources and not from the code. The 46 of
// unit 5 are written out by hand (from the Unicode character database, version
// 15: 42 are the Unicode names; U+000D, U+0085, U+001B and U+009B have no
// Unicode name and take their formal control aliases). The control characters
// of D150 are written out by hand a second time below, from the formal aliases
// (ISO 6429). Every other name is read from fixtures/invisible-characters/names.tsv,
// made from the Unicode character database (version 15.0), not from index.js.
// The code's own table and the generated case files are checked against these,
// never against themselves, so a renamed character cannot slip through by
// regenerating the files.
const OLD_NAMES = new Map([
  [0x000D, 'CARRIAGE RETURN'], [0x0085, 'NEXT LINE'], [0x001B, 'ESCAPE'], [0x009B, 'CONTROL SEQUENCE INTRODUCER'],
  [0x00A0, 'NO-BREAK SPACE'], [0x00AD, 'SOFT HYPHEN'], [0x034F, 'COMBINING GRAPHEME JOINER'],
  [0x061C, 'ARABIC LETTER MARK'], [0x1680, 'OGHAM SPACE MARK'], [0x180E, 'MONGOLIAN VOWEL SEPARATOR'],
  [0x2000, 'EN QUAD'], [0x2001, 'EM QUAD'], [0x2002, 'EN SPACE'], [0x2003, 'EM SPACE'],
  [0x2004, 'THREE-PER-EM SPACE'], [0x2005, 'FOUR-PER-EM SPACE'], [0x2006, 'SIX-PER-EM SPACE'],
  [0x2007, 'FIGURE SPACE'], [0x2008, 'PUNCTUATION SPACE'], [0x2009, 'THIN SPACE'], [0x200A, 'HAIR SPACE'],
  [0x200B, 'ZERO WIDTH SPACE'], [0x200C, 'ZERO WIDTH NON-JOINER'], [0x200D, 'ZERO WIDTH JOINER'],
  [0x200E, 'LEFT-TO-RIGHT MARK'], [0x200F, 'RIGHT-TO-LEFT MARK'],
  [0x2028, 'LINE SEPARATOR'], [0x2029, 'PARAGRAPH SEPARATOR'],
  [0x202A, 'LEFT-TO-RIGHT EMBEDDING'], [0x202B, 'RIGHT-TO-LEFT EMBEDDING'], [0x202C, 'POP DIRECTIONAL FORMATTING'],
  [0x202D, 'LEFT-TO-RIGHT OVERRIDE'], [0x202E, 'RIGHT-TO-LEFT OVERRIDE'], [0x202F, 'NARROW NO-BREAK SPACE'],
  [0x205F, 'MEDIUM MATHEMATICAL SPACE'],
  [0x2060, 'WORD JOINER'], [0x2061, 'FUNCTION APPLICATION'], [0x2062, 'INVISIBLE TIMES'],
  [0x2063, 'INVISIBLE SEPARATOR'], [0x2064, 'INVISIBLE PLUS'],
  [0x2066, 'LEFT-TO-RIGHT ISOLATE'], [0x2067, 'RIGHT-TO-LEFT ISOLATE'], [0x2068, 'FIRST STRONG ISOLATE'],
  [0x2069, 'POP DIRECTIONAL ISOLATE'], [0x3000, 'IDEOGRAPHIC SPACE'], [0xFEFF, 'ZERO WIDTH NO-BREAK SPACE'],
]);

// The control characters of D150 (U+0000 to U+001F, U+007F, U+0080 to U+009F), by their formal aliases.
const C0 = ['NULL', 'START OF HEADING', 'START OF TEXT', 'END OF TEXT', 'END OF TRANSMISSION', 'ENQUIRY', 'ACKNOWLEDGE', 'ALERT',
  'BACKSPACE', 'CHARACTER TABULATION', 'LINE FEED', 'LINE TABULATION', 'FORM FEED', 'CARRIAGE RETURN', 'SHIFT OUT', 'SHIFT IN',
  'DATA LINK ESCAPE', 'DEVICE CONTROL ONE', 'DEVICE CONTROL TWO', 'DEVICE CONTROL THREE', 'DEVICE CONTROL FOUR',
  'NEGATIVE ACKNOWLEDGE', 'SYNCHRONOUS IDLE', 'END OF TRANSMISSION BLOCK', 'CANCEL', 'END OF MEDIUM', 'SUBSTITUTE', 'ESCAPE',
  'INFORMATION SEPARATOR FOUR', 'INFORMATION SEPARATOR THREE', 'INFORMATION SEPARATOR TWO', 'INFORMATION SEPARATOR ONE'];
const C1 = ['PADDING CHARACTER', 'HIGH OCTET PRESET', 'BREAK PERMITTED HERE', 'NO BREAK HERE', 'INDEX', 'NEXT LINE',
  'START OF SELECTED AREA', 'END OF SELECTED AREA', 'CHARACTER TABULATION SET', 'CHARACTER TABULATION WITH JUSTIFICATION',
  'LINE TABULATION SET', 'PARTIAL LINE FORWARD', 'PARTIAL LINE BACKWARD', 'REVERSE LINE FEED', 'SINGLE SHIFT TWO',
  'SINGLE SHIFT THREE', 'DEVICE CONTROL STRING', 'PRIVATE USE ONE', 'PRIVATE USE TWO', 'SET TRANSMIT STATE', 'CANCEL CHARACTER',
  'MESSAGE WAITING', 'START OF GUARDED AREA', 'END OF GUARDED AREA', 'START OF STRING', 'SINGLE GRAPHIC CHARACTER INTRODUCER',
  'SINGLE CHARACTER INTRODUCER', 'CONTROL SEQUENCE INTRODUCER', 'STRING TERMINATOR', 'OPERATING SYSTEM COMMAND',
  'PRIVACY MESSAGE', 'APPLICATION PROGRAM COMMAND'];

/** @type {Map<number, string>} */
const NAMES = new Map();
for (const c of LISTED) {
  if (c < 0x20) NAMES.set(c, C0[c]);
  else if (c === 0x7F) NAMES.set(c, 'DELETE');
  else if (c >= 0x80 && c < 0xA0) NAMES.set(c, C1[c - 0x80]);
}
for (const line of fs.readFileSync(path.join(CASES_DIR, 'names.tsv'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue;
  const [u, name] = line.split('\t');
  NAMES.set(parseInt(u.slice(2), 16), name);
}
// Unicode has not assigned U+2065; the name is the build's own choice (marked in index.js, reported for the owner).
NAMES.set(0x2065, 'RESERVED INVISIBLE CODE POINT');

test('the ruling\'s list is read: D150 holds the numbers the build is told it holds (a guard on the reader)', () => {
  // Hand-checked counts, so a reader that silently dropped a range cannot make the comparison below pass.
  assert.strictEqual(D150.length, 232, 'D150 names 232 characters');
  assert.strictEqual(new Set(D150).size, D150.length, 'D150 names no number twice');
  assert.strictEqual(LISTED.length, 236, 'with the four of D16 the list holds 236');
  assert.deepStrictEqual(D16.filter((c) => !D150.includes(c)).sort((x, y) => x - y), [0x000D, 0x2028, 0x2029, 0xFEFF], 'D16 adds four');
  assert.strictEqual(NOT_REFUSED.length, 16 + 240, 'D150 says the 256 variation selectors are not refused');
  for (const c of NOT_REFUSED) assert.ok(!LISTED.includes(c), cases.hex(c));
  for (const c of [0x09, 0x0A]) assert.ok(!LISTED.includes(c), `${cases.hex(c)} stays as D15 and D16 rule it`);
});

test('the names of unit 5 are the 46 hand-written ones, still named so', () => {
  assert.strictEqual(OLD_NAMES.size, 46);
  for (const [c, name] of OLD_NAMES) assert.strictEqual(NAMES.get(c), name, cases.hex(c));
  assert.deepStrictEqual(new Map(REFUSED_CHARACTERS.filter(([c]) => OLD_NAMES.has(c))), OLD_NAMES);
});

test('the list in the code is the ruling\'s list, both ways, and every name is the independent one', () => {
  assert.deepStrictEqual(REFUSED_CHARACTERS.map(([c]) => c), LISTED, 'same numbers, same order');
  assert.deepStrictEqual(new Map(REFUSED_CHARACTERS), new Map(LISTED.map((c) => [c, NAMES.get(c)])));
  for (const c of LISTED) assert.ok(NAMES.has(c), `${cases.hex(c)} has an independent name`);
  // And the scan: each number is refused and no other, over every code point.
  const listed = new Set(LISTED);
  // The whole range of code points (second read, finding 9.3: an earlier scan skipped U+3200 to U+FDFF and most of two planes).
  for (let c = 0; c <= 0x10FFFF; c += 1) {
    if (c >= 0xD800 && c < 0xE000) continue;
    // The line feed is the line end; U+000D with no line feed after it, and U+FEFF away from the start, are refused where they stand here; the tab and the line feed are in no place of the list.
    if (c === 0x0A) continue;
    assert.strictEqual(findRefusedCharacter(`a${String.fromCodePoint(c)}b`) !== null, listed.has(c), cases.hex(c));
  }
});

test('every name printed in the generated case files and in each case is the hand-written one', () => {
  const header = 'a character a reader cannot see for what it is. Nothing from this file runs. '
    + 'Remove or replace it; a text that needs it names it by its number and builds it in step code.';
  for (const r of cases.refusedCases()) {
    const want = `counter.feature:${r.line}: error[invisible-character]: column ${r.column} holds ${cases.hex(r.code)} ${NAMES.get(r.code)}, ${header}`;
    assert.strictEqual(r.message, want, `${cases.hex(r.code)} ${r.place}`);
  }
  const rows = fs.readFileSync(path.join(CASES_DIR, 'refused.tsv'), 'utf8').trimEnd().split('\n');
  assert.strictEqual(rows.length, cases.refusedCases().length);
  for (const row of rows) {
    const [u, place, , line, column, message] = row.split('\t');
    const code = parseInt(u.slice(2), 16);
    assert.strictEqual(message, `counter.feature:${line}: error[invisible-character]: column ${column} holds ${u} ${NAMES.get(code)}, ${header}`, `${u} ${place}`);
  }
});

test('the list holds exactly the numbers of the rulings, once each, each with a name', () => {
  assert.deepStrictEqual(REFUSED_CHARACTERS.map(([c]) => c).sort((a, b) => a - b), [...LISTED].sort((a, b) => a - b));
  assert.strictEqual(new Set(REFUSED_CHARACTERS.map(([c]) => c)).size, REFUSED_CHARACTERS.length);
  assert.ok(Object.isFrozen(REFUSED_CHARACTERS));
  for (const [, name] of REFUSED_CHARACTERS) assert.match(name, /^[A-Z0-9][A-Z0-9 -]*$/, 'a name is ASCII capitals, as Unicode writes it');
});

test('the generated case files are up to date (run: node fixtures/invisible-characters/cases.js)', () => {
  for (const [file, text] of Object.entries(cases.tables())) {
    assert.strictEqual(fs.readFileSync(path.join(CASES_DIR, file), 'utf8'), text,
      `${file} differs from what fixtures/invisible-characters/cases.js builds. Read the difference first: regenerate (node fixtures/invisible-characters/cases.js) only if the change is intended, and the hand-written names above still agree`);
  }
});

test('the table covers every listed character in every place, and the second mark for U+FEFF alone', () => {
  const rows = cases.refusedCases();
  const places = cases.PLACES.map((p) => p.place);
  assert.strictEqual(places.length, 9, 'the seven places of D16, one after an astral character and one after a tab');
  for (const code of LISTED) {
    const mine = rows.filter((r) => r.code === code && places.includes(r.place)).map((r) => r.place).sort();
    const want = places.filter((p) => p !== 'second-mark' || code === 0xFEFF).sort();
    assert.deepStrictEqual(mine, want, cases.hex(code));
  }
});

test('every character of the list in every place is refused with its line, column and character', () => {
  for (const r of cases.refusedCases()) {
    const what = `${cases.hex(r.code)} ${r.place}`;
    /** @type {any} */
    let e = null;
    try { parseFeature(r.text, 'counter.feature'); } catch (err) { e = err; }
    assert.ok(e instanceof GherkinSyntaxError, `${what}: a GherkinSyntaxError`);
    assert.strictEqual(e.rule, 'invisible-character', what);
    assert.strictEqual(e.line, r.line, `${what}: line`);
    assert.strictEqual(e.column, r.column, `${what}: column`);
    assert.strictEqual(e.codePoint, r.code, `${what}: character`);
    assert.strictEqual(e.message, r.message, what);
    // The scan agrees with the parser.
    assert.deepStrictEqual(findRefusedCharacter(r.text), { line: r.line, column: r.column, codePoint: r.code }, what);
    // The lint door: the same rule, line and text, without the place and the name.
    const found = lintFeature(r.text, 'counter.feature');
    assert.deepStrictEqual(found, [{
      rule: 'invisible-character', severity: 'error', line: r.line,
      message: r.message.slice(`counter.feature:${r.line}: error[invisible-character]: `.length),
    }], what);
    // Strict mode changes nothing about it.
    assert.deepStrictEqual(lintFeature(r.text, 'counter.feature', { strict: true }), found, what);
  }
});

test('the extra rows: the character wins over an earlier syntax error; carriage-return forms', () => {
  const extras = cases.extraCases();
  assert.deepStrictEqual(extras.map((x) => x.place), ['after-syntax-error', 'after-skipped-mark', 'first-of-two', 'first-of-two-reversed', 'after-crlf',
    'mark-at-line-2-column-1', 'line-1-column-1', 'after-combining-accent',
    'after-two-astral-selectors', 'after-astral-in-step', 'after-astral-in-tag-line', 'cr-cr-lf', 'lf-cr', 'cr-after-last-line-feed']);
  const early = extras[0];
  /** @type {any} */ let own = null;
  try { parseFeature(early.text.replace('\u200B', ''), 'counter.feature'); } catch (e) { own = e; }
  assert.ok(own instanceof GherkinSyntaxError && own.rule === 'dialect' && own.line < early.line,
    'without the character the file is refused for a syntax error on an earlier line');
  assert.strictEqual(findRefusedCharacter(early.text)?.line, early.line);
});

test('runFeatures raises the refusal out of the test file through the frame, for every place', async () => {
  const representatives = [0x2028, 0x000D, 0xFEFF, 0x001B, 0x009B, 0x202E, 0x200B, 0x00A0, 0x3000, 0x0000, 0x0008, 0x3164, 0x2800, 0xE0041, 0x1BCA0, 0x1D173, 0x180B, 0x206A, 0xFFF9, 0x007F];
  for (const r of cases.refusedCases().filter((c) => representatives.includes(c.code))) {
    const what = `${cases.hex(r.code)} ${r.place}`;
    const { file, raised, registered, remove } = cases.loadThroughRunFeatures(r.text);
    try {
      assert.ok(raised instanceof Error, what);
      // The same words as the parser's, with the place the frame gives.
      assert.strictEqual(raised.message, `${file}:${r.line}: ${r.message.slice(`counter.feature:${r.line}: `.length)}`, what);
      assert.deepStrictEqual(registered.map((x) => x.title), ['refused: invisible-character'], `${what}: nothing from the file runs`);
      await assert.rejects(async () => registered[0].fn(), (e) => e === raised, what);
    } finally { remove(); }
  }
});

test('runFeatureFile delivers the refusal as the runner\'s own failing test, then raises it (D148)', async () => {
  const row = cases.refusedCases().find((c) => c.code === 0x200B && c.place === 'step');
  /** @type {{ title: string, fn: () => any }[]} */
  const registered = [];
  const t = /** @type {any} */ (Object.assign((/** @type {string} */ title, /** @type {() => any} */ fn) => {
    registered.push({ title, fn });
  }, { skip() {}, todo() {} }));
  const dir = cases.scratchDir();
  try {
    fs.writeFileSync(path.join(dir, 'counter.feature'), /** @type {any} */ (row).text);
    /** @type {any} */ let raised = null;
    try { bindRunner(t).runFeatureFile(path.join(dir, 'counter.feature'), new StepRegistry()); } catch (e) { raised = e; }
    assert.ok(raised instanceof Error, 'it raises');
    assert.deepStrictEqual(registered.map((x) => x.title), ['refused: invisible-character'], 'and registers the runner\'s own failing test');
    await assert.rejects(async () => registered[0].fn(), (e) => e === raised);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('texts that must be read: the same title, no refusal from the parser, the lint or runFeatures', () => {
  for (const a of cases.acceptedCases()) {
    assert.strictEqual(findRefusedCharacter(a.text), null, a.label);
    const parsedText = parseFeature(a.text, 'counter.feature');
    assert.strictEqual(parsedText.feature, a.title, a.label);
    assert.deepStrictEqual(parsedText.scenarios.map((sc) => [sc.name, sc.steps.map((st) => st.text)]), [[a.scenario, [a.step]]], a.label);
    assert.deepStrictEqual(lintFeature(a.text, 'counter.feature').filter((f) => f.rule === 'invisible-character'), [], a.label);
    const { raised, registered, remove } = cases.loadThroughRunFeatures(a.text);
    remove();
    assert.strictEqual(raised, null, a.label);
    assert.ok(registered.length > 0 && registered.every((x) => !x.title.startsWith('refused:')), a.label);
  }
});

test('characters next to the list are not refused (the list is fixed, not read from the runtime)', () => {
  const near = [0x0009, 0x0020, 0x00A1, 0x00AC, 0x00AE, 0x0430, 0x034E, 0x0350, 0x180A, 0x1FFF, 0x2010, 0x2030,
    0x2070, 0x205E, 0x2FFF, 0x3001, 0xFE0E, 0xFE0F, 0xFEFE, 0xFF00, 0x1F600, 0xE0000, 0xE0002, 0xE001F, 0xE0080,
    0xE0100, 0xE01EF, 0xE01F0, 0x0021, 0x007E, 0x115E, 0x1161, 0x17B3, 0x17B6, 0x3163, 0x3165, 0x27FF, 0x2801,
    0xFFA1, 0xFFF8, 0xFFFC, 0xFFFD, 0x1BC9F, 0x1BCA4, 0x1D172, 0x1D17B, 0x070E, 0x0710];
  const listed = new Set(LISTED);
  for (const code of near) {
    assert.ok(!listed.has(code), cases.hex(code));
    assert.strictEqual(findRefusedCharacter(`Feature: a${String.fromCodePoint(code)}b\n`), null, cases.hex(code));
  }
});

test('D150: the variation selectors are read, in every place, as the ruling says', () => {
  for (const code of [0xFE00, 0xFE0E, 0xFE0F, 0xE0100, 0xE01EF]) {
    for (const p of cases.PLACES.filter((x) => x.only === undefined)) {
      const text = cases.fileWith(String.fromCodePoint(code), p.line, p.column, { prefix: p.prefix });
      assert.strictEqual(findRefusedCharacter(text), null, `${cases.hex(code)} ${p.place}`);
      const parsed = parseFeature(text, 'counter.feature');
      assert.strictEqual(parsed.feature, 'Counter', `${cases.hex(code)} ${p.place}`);
      // Both steps are read. The one exception is a selector placed before the
      // keyword of a step line (after-tab): it is no white space, so the line
      // is no step and the lint says so (second read, finding 1.2).
      const steps = parsed.scenarios[0].steps.length;
      assert.strictEqual(steps, p.place === 'after-tab' ? 1 : 2, `${cases.hex(code)} ${p.place}: steps read`);
      const dropped = lintFeature(text).filter((f) => f.rule === 'dropped-prose').length;
      assert.strictEqual(dropped, p.place === 'after-tab' ? 1 : 0, `${cases.hex(code)} ${p.place}: dropped prose`);
    }
  }
  // An emoji with U+FE0F in a scenario title keeps the title whole.
  const heart = 'Feature: Counter\n  Scenario: Heart ❤️\n    Given the counter is 5\n';
  assert.deepStrictEqual(parseFeature(heart, 'counter.feature').scenarios.map((s) => s.name), ['Heart ❤️']);
});

test('a carriage return is refused only when no line feed follows it', () => {
  assert.strictEqual(findRefusedCharacter('Feature: a\r\nScenario: b\r\n'), null);
  assert.deepStrictEqual(findRefusedCharacter('Feature: a\r\r\n'), { line: 1, column: 11, codePoint: 0x0D });
  assert.deepStrictEqual(findRefusedCharacter('Feature: a\r'), { line: 1, column: 11, codePoint: 0x0D });
  assert.deepStrictEqual(findRefusedCharacter('Feature: a\n\rx'), { line: 2, column: 1, codePoint: 0x0D });
});

test('the leading byte-order mark is skipped but counts as column 1; a second is column 2', () => {
  assert.strictEqual(findRefusedCharacter('\uFEFFFeature: a'), null);
  assert.deepStrictEqual(findRefusedCharacter('\uFEFF\uFEFFFeature: a'), { line: 1, column: 2, codePoint: 0xFEFF });
  assert.deepStrictEqual(findRefusedCharacter('\uFEFFFeature:\u200B a'), { line: 1, column: 10, codePoint: 0x200B });
  assert.deepStrictEqual(findRefusedCharacter('Feature: a\n\uFEFF'), { line: 2, column: 1, codePoint: 0xFEFF });
  assert.strictEqual(parseFeature('\uFEFFFeature: Counter\n  Scenario: a\n    Given b\n').feature, 'Counter');
});

test('the column counts code points, not UTF-16 units: an emoji before the character is one column', () => {
  assert.deepStrictEqual(findRefusedCharacter('Feature: \u{1F600}\u200B'), { line: 1, column: 11, codePoint: 0x200B });
});

test('a refusal is told from any other parser error by its rule, without matching on wording', () => {
  /** @type {any} */ let refused = null;
  /** @type {any} */ let other = null;
  try { parseFeature('Feature: a\u200B\n'); } catch (e) { refused = e; }
  try { parseFeature('Feature: a\n'); } catch (e) { other = e; }
  assert.ok(refused instanceof GherkinSyntaxError && other instanceof GherkinSyntaxError);
  assert.strictEqual(refused.rule, 'invisible-character');
  assert.notStrictEqual(other.rule, 'invisible-character');
});

test('the first refused character in file order is the one named', () => {
  assert.deepStrictEqual(findRefusedCharacter('Feature: a\u00A0\n  # \u202E\n'), { line: 1, column: 11, codePoint: 0xA0 });
});

test('every feature file of this repository is read, whatever git does not ignore', () => {
  // Every .feature file a user or a tool would meet: tracked or not yet
  // tracked, in any folder (features/, scope/, plugins/, test/, fixtures/).
  // Skipped: what .gitignore ignores (fixtures/.manifest-out, the scratch the
  // suite writes into; node_modules), and nothing else. The scratch folder is
  // proved empty of feature files by the next test.
  const r = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '*.feature'], { cwd: ROOT, encoding: 'utf8' });
  if (r.error || r.status !== 0) throw new Error(`git ls-files failed: ${r.error?.message ?? r.stderr}`);
  const files = r.stdout.split('\0').filter((f) => f && fs.existsSync(path.join(ROOT, f)));
  assert.ok(files.length > 50, `found ${files.length} feature files`);
  assert.ok(files.some((f) => f.startsWith('plugins/')), 'plugins/ is covered');
  assert.ok(files.some((f) => f.startsWith('scope/0.13/features/')), 'the 0.13 contract is covered');
  for (const f of files) assert.strictEqual(refusalOfFeatureFile(path.join(ROOT, f)), null, f);
});

// The check of the test above, for one file: judge the BYTES first (as the
// runner does, D149), and only then the characters. Reading with 'utf8' here
// would put a replacement character where bad bytes were, and pass them.
function refusalOfFeatureFile(file) {
  const read = refusedCharacters.decodeFeature(fs.readFileSync(file));
  if ('bad' in read) return { notUtf8: read.bad };
  return findRefusedCharacter(read.text);
}

test('the repository-wide check judges bytes: a file with a bad byte is not passed', () => {
  const dir = cases.scratchDir();
  try {
    const good = path.join(dir, 'good.feature');
    const badFile = path.join(dir, 'bad.feature');
    fs.writeFileSync(good, 'Feature: Probe\n  Scenario: s\n    Given a step\n');
    fs.writeFileSync(badFile, Buffer.concat([Buffer.from('Feature: Probe\n  Scenario: s\n    Given a'), Buffer.from([0xA0]), Buffer.from(' step\n')]));
    assert.strictEqual(refusalOfFeatureFile(good), null);
    assert.ok(refusalOfFeatureFile(badFile), 'a feature file holding the byte 0xA0 is found');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// The whole 0.13 suite runs inside this test and grows with every unit: its own time limit, since Bun's default is five seconds.
// The gate of unit 12: the suite took 70 s before host needs and 141 s with them on a loaded machine, past the 120 s it had.
test('the suite\'s own steps write into the scratch folder and leave no feature file behind', { timeout: 600_000 }, () => {
  const base = path.join(ROOT, 'fixtures', '.manifest-out');
  fs.mkdirSync(base, { recursive: true });
  const scratch = fs.mkdtempSync(path.join(base, 'scratch-check-'));
  let own = null;
  try {
    // Proof that the steps wrote here at all: the folder's modification time
    // is set far back, and must move when they create and remove their runs.
    const old = new Date('2001-01-01T00:00:00Z');
    fs.utimesSync(scratch, old, old);
    // The child asks for a manifest, as the 0.13 entry file does. It places its account in a folder of its own, so that a whole-suite
    // run has one writer of the committed manifest (the parent's run of the entry file) and the two runs share no fixed path.
    own = fs.mkdtempSync(path.join(base, 'child-own-'));
    const env = { ...process.env, GNT_INVISIBLE_SCRATCH: scratch, GNT_CHILD_MANIFEST: path.join(own, 'run-manifest.ndjson') };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const r = spawnSync('node', [...NODE_TEST, path.join(ROOT, 'test', 'features-0.13.test.js')], { cwd: ROOT, encoding: 'utf8', env });
    // The gate of unit 15: the inner run was red once in seven whole-suite runs and the tail of its output did not name the
    // test that failed. The message now carries the inner run's failing lines first, then the tail.
    const failing = String(r.stdout).split('\n').filter((l) => /^\s*(\u2716|not ok)|AssertionError|error\[/.test(l)).join('\n').slice(0, 4000);
    assert.strictEqual(r.status, 0, `the 0.13 suite must pass (exit ${r.status}, signal ${r.signal}):\n${failing}\n...\n${String(r.stdout).slice(-1500)}\n${String(r.stderr ?? '').slice(-800)}`);
    assert.ok(fs.statSync(scratch).mtimeMs > old.getTime() + 1000, 'the steps wrote into the scratch folder (it was used)');
    assert.deepStrictEqual(fs.readdirSync(scratch, { recursive: true }), [], 'the steps remove every folder they write');
    assert.ok(fs.existsSync(path.join(own, 'run-manifest.ndjson')), 'the child placed its account in its own scratch');
  } finally { fs.rmSync(scratch, { recursive: true, force: true }); if (own) fs.rmSync(own, { recursive: true, force: true }); }
});

test('the two generated tables are kept with LF line ends by .gitattributes (not run on Windows here)', () => {
  const attrs = fs.readFileSync(path.join(ROOT, '.gitattributes'), 'utf8').split('\n');
  assert.ok(attrs.some((l) => l.trim() === 'fixtures/invisible-characters/*.tsv text eol=lf'), 'a checkout with core.autocrlf keeps the tables byte-exact');
});

test('D71, the three character rows: the steps before the release notes pass with the outline\'s own step code', async () => {
  // The outline is held in the debt register (its last step reads release
  // notes a later unit writes), so its rows are never run by the feature
  // suite. Every step before the last is run here, as for the global flag in
  // test/refusal-frame.test.js, so the rows' holds() are executed.
  const file = path.join(ROOT, 'scope', '0.13', 'features', 'how-a-refusal-arrives.feature');
  const parsed = parseFeature(fs.readFileSync(file, 'utf8'), file);
  for (const refusal of ['a feature file holding an invisible character',
    'a feature file holding a character that begins a terminal control code',
    'a feature file holding a character that reverses the order of its text']) {
    const row = parsed.scenarios.find((sc) => sc.name.startsWith(`A refusal added in 0.13.0 carries its short fixed name: ${refusal} [`));
    assert.ok(row, refusal);
    const reg = new StepRegistry();
    require('./steps/how-a-refusal-arrives.steps')(reg);
    const world = await executeSteps([...parsed.background, ...row.steps.slice(0, -1)], reg, /** @type {any} */ ({}));
    assert.ok(world.failures.includes('error[invisible-character]: column 11 holds U+'), `${refusal}: ${world.failures}`);
  }
});
