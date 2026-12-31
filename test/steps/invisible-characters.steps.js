// @ts-check
'use strict';
// Steps for scope/0.13/features/invisible-characters.feature.
//
// "Each runner" and "both runners": this repository holds the JavaScript
// runner only. A row is proved here on the JavaScript side, through its three
// doors (parseFeature, lintFeature, runFeatures) agreeing in the same words;
// that the Rust runner gives the same words is the Rust build's to prove, with
// the table in fixtures/invisible-characters/refused.tsv.
//
// The file each row describes is built by fixtures/invisible-characters/cases.js
// from the row's own line and column, so the rows' numbers are what is tested.
const assert = require('node:assert');
const { parseFeature, lintFeature, GherkinSyntaxError, refusedCharacters, bindRunner, StepRegistry } = require('../../index.js');
const cases = require('../../fixtures/invisible-characters/cases.js');

const { REFUSED_CHARACTERS } = refusedCharacters;
const NAME_OF = new Map(REFUSED_CHARACTERS);

// What the contract calls each place, and the line of the layout it is in.
const PLACE_LINE = /** @type {Record<string, number>} */ ({
  'in a scenario title': 3,
  'in a tag line': 2,
  'in a table cell': 6,
  'in a comment line': 7,
  'as the last character of the file': 9,
  'as a second byte-order mark after the first': 1,
});

/** @param {string} said how a row writes a character @returns {number} */
function codeOf(said) {
  if (said === 'a carriage return not followed by a line feed') return 0x0D;
  if (said === '`U+FEFF` away from the start') return 0xFEFF;
  const m = /^`U\+([0-9A-F]{4,6})`$/.exec(said);
  assert.ok(m, `cannot read the character "${said}"`);
  return parseInt(/** @type {RegExpExecArray} */ (m)[1], 16);
}

/**
 * The file a row describes.
 * @param {number} code @param {string} place @param {number} line @param {number} column
 */
function fileFor(code, place, line, column) {
  const ch = String.fromCodePoint(code);
  if (place === 'as a second byte-order mark after the first') {
    assert.strictEqual(code, 0xFEFF);
    assert.strictEqual(column, 2, 'the second mark follows the first');
    return `\uFEFF${ch}${cases.BASE.join('\n')}`;
  }
  const wanted = PLACE_LINE[place];
  if (wanted !== undefined) assert.strictEqual(line, wanted, `${place} is on line ${wanted} of the file the rows describe`);
  else assert.ok(line === 4 || line === 5, `a step is on line 4 or 5, not ${line}`);
  return cases.fileWith(ch, line, column);
}

/**
 * Read a file through the three doors.
 * @param {string} text
 * @param {(reg: any) => void} [definer]
 */
async function readThroughDoors(text, definer) {
  /** @type {any} */ let parsed = null;
  /** @type {any} */ let parseError = null;
  try { parsed = parseFeature(text, 'counter.feature'); } catch (e) { parseError = e; }
  const lint = lintFeature(text, 'counter.feature');
  const run = cases.loadThroughRunFeatures(text, definer);
  /** @type {any[]} */ const ran = [];
  try {
    // Scenarios run only where the row gives the steps a definer; otherwise
    // an unbound step would fail the run for a reason this feature is not about.
    // A scenario counts as run when its body was invoked, whatever it ended with.
    if (!run.raised && definer) for (const t of run.scenarios) { ran.push(t.title); try { await t.fn(); } catch { /* the title is the record */ } }
  } finally {
    // What the run read is in memory now: its folder goes, pass or fail.
    run.remove();
  }
  return { parsed, parseError, lint, run, ran };
}

/**
 * Read a file given as bytes through the two doors that read a file: runFeatures
 * and runFeatureFile. A catch-all step records every step text a scenario
 * would run, so a file read with a replacement character in place of a bad
 * byte would show in `seen`. parseFeature and lintFeature take text and are not
 * a door for bytes (declared in the design document).
 * @param {Buffer} bytes
 */
async function readBytesThroughDoors(bytes) {
  /** @type {string[]} */ const seen = [];
  const definer = (/** @type {any} */ reg) => reg.define(/^(.*)$/, (/** @type {any} */ _w, /** @type {string} */ text) => { seen.push(text); });
  const run = cases.loadThroughRunFeatures(/** @type {any} */ (bytes), definer);
  /** @type {any[]} */ const ran = [];
  try {
    if (!run.raised) for (const t of run.scenarios) { ran.push(t.title); try { await t.fn(); } catch { /* the title is the record */ } }
  } finally { run.remove(); }
  // The second door: runFeatureFile, with a registry that records the same way.
  const dir = cases.scratchDir();
  /** @type {{ title: string, fn: () => any }[]} */ const registered = [];
  const stub = /** @type {any} */ (Object.assign((/** @type {string} */ title, /** @type {() => any} */ fn) => { registered.push({ title, fn }); }, { skip() {}, todo() {} }));
  /** @type {any} */ let fileRaised = null;
  try {
    require('node:fs').writeFileSync(require('node:path').join(dir, 'counter.feature'), bytes);
    const reg = new StepRegistry();
    definer(reg);
    try { bindRunner(stub).runFeatureFile(require('node:path').join(dir, 'counter.feature'), reg); } catch (e) { fileRaised = e; }
    if (!fileRaised) for (const t of registered.filter((x) => !x.title.startsWith('step definers'))) { ran.push(t.title); try { await t.fn(); } catch { /* the title is the record */ } }
  } finally { require('node:fs').rmSync(dir, { recursive: true, force: true }); }
  return { run, seen, ran, fileRaised, fileRegistered: registered };
}

/** @param {any} w */
function refusalOf(w) {
  assert.ok(w.read, 'the file was read');
  assert.ok(w.read.parseError instanceof GherkinSyntaxError, 'the parser refused the file');
  return w.read.parseError;
}

const COUNTER = 'Feature: Counter\n  Scenario: Add one\n    Given the counter is 5\n      | one | two |\n      | 1   | 2   |\n';

/** @param {any[]} seen */
const counterDefiner = (seen) => (/** @type {any} */ reg) => {
  reg.define(/^the counter is (\d+)$/, (/** @type {any} */ _w, /** @type {string} */ n, /** @type {any} */ table) => {
    seen.push({ n, cells: table.raw() });
  });
};

/** What the three doors must give for COUNTER, whatever stands before it. */
async function assertReadsCounter(/** @type {string} */ text, /** @type {string} */ what) {
  /** @type {any[]} */ const seen = [];
  const read = await readThroughDoors(text, counterDefiner(seen));
  assert.strictEqual(read.parseError, null, `${what}: the parser reads it`);
  assert.strictEqual(read.parsed.feature, 'Counter', `${what}: the title has no mark before it`);
  assert.deepStrictEqual(read.parsed.scenarios.map((/** @type {any} */ s) => [s.name, s.steps.map((/** @type {any} */ x) => [x.keyword, x.text])]),
    [['Add one', [['Given', 'the counter is 5']]]], `${what}: scenario title and steps`);
  assert.strictEqual(read.run.raised, null, `${what}: runFeatures loads it`);
  assert.deepStrictEqual(read.run.scenarios.map((/** @type {any} */ t) => t.title), ['Counter :: Add one'], what);
  assert.deepStrictEqual(read.ran, ['Counter :: Add one'], `${what}: the scenario runs`);
  assert.deepStrictEqual(seen, [{ n: '5', cells: [['one', 'two'], ['1', '2']] }], `${what}: the step gets its text and cells`);
  assert.deepStrictEqual(read.lint.filter((/** @type {any} */ f) => f.severity === 'error'), [], `${what}: the lint finds no error`);
}

/**
 * The steps that the scenarios of D16, D65, D137 (invisible-characters.feature) and of D149 and D150
 * (more-refused-characters.feature) both use. A registry is given only the steps its feature uses,
 * so that the check "every definition has a consumer" holds for each.
 * @param {import('../../index.js').StepRegistry} reg
 */
function defineShared(reg) {
  reg.define(/^each runner reads the file$/, async (w) => {
    if (w.bytes) { w.readBytes = await readBytesThroughDoors(w.bytes); return; }
    // With a definer for the counter step, so that a file wrongly read would
    // run its scenario and show it in `ran`.
    w.read = await readThroughDoors(w.text, counterDefiner([]));
  });

  // D65 and D137 rows: a description, the character, the place.
  reg.define(/^a feature file "counter\.feature" holding (.+), (`U\+[0-9A-F]{4,6}`), (in a step|in a scenario title|in a comment line|in a table cell|in a tag line), at line (\d+), column (\d+)$/,
    (w, kind, said, place, line, column) => {
      w.kind = kind;
      w.code = codeOf(said);
      w.place = place;
      w.line = Number(line);
      w.column = Number(column);
      w.text = fileFor(w.code, place, w.line, w.column);
    });

  reg.define(/^the refusal names "counter\.feature", line (\d+), column (\d+) and the character found there$/, (w, line, column) => {
    const e = refusalOf(w);
    assert.strictEqual(Number(line), w.line);
    assert.strictEqual(Number(column), w.column);
    const name = /** @type {string} */ (NAME_OF.get(w.code));
    assert.ok(name, `U+${w.code.toString(16)} is on the list`);
    const said = `counter.feature:${w.line}: error[invisible-character]: column ${w.column} holds ${cases.hex(w.code)} ${name}, `;
    assert.ok(e.message.startsWith(said), `the parser must say "${said}":\n${e.message}`);
    assert.strictEqual(e.line, w.line);
    assert.strictEqual(e.column, w.column);
    assert.strictEqual(e.codePoint, w.code);
    assert.ok(w.read.run.raised.message.startsWith(`${w.read.run.file}:${w.line}: error[invisible-character]: column ${w.column} holds ${cases.hex(w.code)} ${name}, `),
      `runFeatures must name the file as given and the same line, column and character:\n${w.read.run.raised.message}`);
    assert.ok(w.read.run.file.endsWith('counter.feature'));
  });

  reg.define(/^no scenario from "counter\.feature" runs$/, async (w) => {
    if (w.readBytes) {
      const r = w.readBytes;
      assert.deepStrictEqual(r.run.registered.map((/** @type {any} */ x) => x.title), ['refused: not-utf8'], 'runFeatures registers only the runner\'s own failing test');
      await assert.rejects(async () => r.run.registered[0].fn(), (/** @type {any} */ e) => e === r.run.raised);
      await assert.rejects(async () => r.fileRegistered[0].fn(), (/** @type {any} */ e) => e === r.fileRaised);
      assert.deepStrictEqual(r.fileRegistered.map((/** @type {any} */ x) => x.title), ['refused: not-utf8'], 'runFeatureFile too');
      assert.deepStrictEqual(r.ran, [], 'no scenario ran');
      assert.deepStrictEqual(r.seen, [], 'no step text was read');
      return;
    }
    refusalOf(w);
    assert.deepStrictEqual(w.read.run.registered.map((/** @type {any} */ t) => t.title), ['refused: invisible-character'],
      'the only test registered is the runner\'s own, which fails with the refusal');
    await assert.rejects(async () => w.read.run.registered[0].fn(), (/** @type {any} */ e) => e === w.read.run.raised);
    assert.deepStrictEqual(w.read.ran, [], 'no scenario ran');
  });

  reg.define(/^both runners refuse the file in the same words as the refusal for `U\+2028` at that same place, apart from the character it names$/, async (w) => {
    const e = refusalOf(w);
    let other = null;
    try { parseFeature(fileFor(0x2028, w.place, w.line, w.column), 'counter.feature'); } catch (err) { other = err; }
    assert.ok(other instanceof GherkinSyntaxError, 'the file with U+2028 there is refused');
    const strip = (/** @type {string} */ m, /** @type {number} */ code) => m.replace(`${cases.hex(code)} ${NAME_OF.get(code)}`, '<character>');
    assert.strictEqual(strip(e.message, w.code), strip(other.message, 0x2028));
    assert.ok(strip(e.message, w.code).includes('<character>'), 'the character is named by its number and name');
    // The lint and the runner follow the parser, as in the rows above.
    assert.strictEqual(w.read.lint[0].message, e.message.slice(`counter.feature:${e.line}: error[invisible-character]: `.length));
    assert.ok(w.read.run.raised.message.endsWith(w.read.lint[0].message));
  });

  reg.define(/^both runners read the file and give the same steps, titles and cells from it$/, async (w) => {
    /** @type {any[]} */ const seen = [];
    const read = await readThroughDoors(w.text, counterDefiner(seen));
    assert.strictEqual(read.parseError, null);
    assert.deepStrictEqual(read.parsed.scenarios.map((/** @type {any} */ s) => s.name), [w.title]);
    assert.strictEqual(read.run.raised, null);
    assert.deepStrictEqual(read.ran, [`Counter :: ${w.title}`]);
    assert.deepStrictEqual(seen, [{ n: '5', cells: [['one', 'two'], ['1', '2']] }]);
    assert.deepStrictEqual(read.lint.filter((/** @type {any} */ f) => f.severity === 'error'), []);
  });
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  defineShared(reg);
  // --- D15 -------------------------------------------------------------------

  reg.define(/^a feature file whose first character is one byte-order mark, followed by a feature "Counter" holding one scenario$/, (w) => {
    w.text = `\uFEFF${COUNTER}`;
  });

  reg.define(/^a feature file "counter\.feature" holding a feature with one scenario and none of the refused characters$/, (w) => {
    w.text = COUNTER;
  });

  reg.define(/^both runners read the feature title "Counter" with no mark before it$/, async (w) => {
    assert.strictEqual(w.read.parsed.feature, 'Counter');
    assert.deepStrictEqual(w.read.lint.filter((/** @type {any} */ f) => f.rule === 'invisible-character'), []);
    assert.strictEqual(w.read.run.raised, null, 'runFeatures loads it');
    // The titles runFeatures gives the scenarios are checked in the next step.
  });

  reg.define(/^both runners give the same steps, titles and cells from (?:the file|it)$/, async (w) => {
    await assertReadsCounter(w.text, 'the file');
  });

  // --- D16, D65, D137: the file ---------------------------------------------

  reg.define(/^a feature file "counter\.feature" holding (`U\+[0-9A-F]{4}`|a carriage return not followed by a line feed|`U\+FEFF` away from the start) in the step "the counter is 5", at line (\d+), column (\d+)$/,
    (w, said, line, column) => {
      w.code = codeOf(said);
      w.place = 'in a step';
      w.line = Number(line);
      w.column = Number(column);
      w.text = fileFor(w.code, w.place, w.line, w.column);
    });

  reg.define(/^a feature file "counter\.feature" holding (`U\+[0-9A-F]{4}`|a carriage return not followed by a line feed|`U\+FEFF` away from the start) (in a scenario title|in a tag line|in a table cell|in a comment line|as the last character of the file|as a second byte-order mark after the first), at line (\d+), column (\d+)$/,
    (w, said, place, line, column) => {
      w.code = codeOf(said);
      w.place = place;
      w.line = Number(line);
      w.column = Number(column);
      w.text = fileFor(w.code, place, w.line, w.column);
    });

  reg.define(/^both runners refuse the file in the same words$/, async (w) => {
    const e = refusalOf(w);
    // The three doors give one text: the parser's own, the lint's (without the
    // place and the name) and the runner's (with the place the frame gives).
    const tail = e.message.slice(`counter.feature:${e.line}: error[invisible-character]: `.length);
    assert.deepStrictEqual(w.read.lint, [{ rule: 'invisible-character', severity: 'error', line: e.line, message: tail }]);
    assert.ok(w.read.run.raised, 'runFeatures refuses the file');
    assert.strictEqual(w.read.run.raised.message, `${w.read.run.file}:${e.line}: error[invisible-character]: ${tail}`);
    assert.match(w.read.run.raised.message, /error\[invisible-character\]: column \d+ holds U\+[0-9A-F]{4} [A-Z]/);
  });

  // --- D137: the boundary -----------------------------------------------------

  reg.define(/^a feature file "counter\.feature" whose scenario title holds the Cyrillic letter `U\+0430` where a reader sees the Latin letter "a"$/, (w) => {
    w.text = COUNTER.replace('Add one', 'Add one \u0430');
    w.title = 'Add one \u0430';
  });

};

module.exports.defineShared = defineShared;
module.exports.helpers = { COUNTER, readBytesThroughDoors };
