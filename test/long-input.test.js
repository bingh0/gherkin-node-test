// @ts-check
'use strict';
// test/long-input.test.js -- the time the parser and the step lint take on a
// long line a user controls (unit 28: the alerts of CodeQL on the candidate's
// first CI run, `js/polynomial-redos`).
//
// Three patterns took time that grew with the square of a line's length
// (measured before the fix, on a line of 60,000 characters: about 2 s each;
// at 150,000, 7 to 14 s; at the 360,000 of these tests, about 38 to 40 s):
//  - the placeholders of a Scenario Outline, `<name>`, on a text of many `<`
//    and no `>`;
//  - a step file's documentation comment, read for `step-lint:` and for a
//    tag, on a line of many spaces.
// Each test gives such a line and a limit of 5 s, far above the few
// milliseconds a linear reading takes and far below the square's time, so
// that load on the machine decides nothing. Unit 28b (the review's F3): at
// 150,000 the reverted code was red at only about 1.35 times the limit, so a
// host 1.4 times faster would have passed it; at 360,000 the square's time is
// about 8 times the limit, and the linear reading still takes under 50 ms.
// Beside them, the readings are
// held to what they read before, on short texts.
const test = require('node:test');
const assert = require('node:assert');
const { parseFeature, lintStepDefinitionSource } = require('../index.js');

const N = 360000;
const LIMIT_MS = 5000;

/** @param {() => void} fn @returns {number} the milliseconds it took */
function timed(fn) {
  const t0 = process.hrtime.bigint();
  fn();
  return Number((process.hrtime.bigint() - t0) / 1000000n);
}

/** An outline of one step and one Examples row. @param {string} step @param {string[]} header @param {string[]} row */
const outline = (step, header, row) => `Feature: f\n  Scenario Outline: o\n    Given ${step}\n    Examples:\n      | ${header.join(' | ')} |\n      | ${row.join(' | ')} |\n`;

test('a Scenario Outline whose step holds very many "<" and no ">" is read in linear time', () => {
  /** @type {any} */
  let parsed;
  const ms = timed(() => { parsed = parseFeature(outline(`a thing ${'<'.repeat(N)}`, ['a'], ['1']), 'long.feature'); });
  assert.ok(ms < LIMIT_MS, `the outline took ${ms} ms`);
  assert.deepStrictEqual(parsed.outlines[0].placeholders, [], 'no placeholder: none is closed');
  assert.strictEqual(parsed.scenarios[0].steps[0].text.length, 'a thing '.length + N);
});

test('a Scenario Outline whose step holds very many placeholders is read in linear time, each replaced', () => {
  /** @type {any} */
  let parsed;
  const ms = timed(() => { parsed = parseFeature(outline(`a thing ${'<a>'.repeat(N / 3)}`, ['a'], ['1']), 'long.feature'); });
  assert.ok(ms < LIMIT_MS, `the outline took ${ms} ms`);
  assert.deepStrictEqual(parsed.outlines[0].placeholders, ['a']);
  assert.strictEqual(parsed.scenarios[0].steps[0].text, `a thing ${'1'.repeat(N / 3)}`);
});

// What a placeholder is, unchanged: from a "<" to the nearest ">" after it, with at least one character between,
// read from the left; a "<" inside it is part of its name.
for (const [step, header, row, placeholders, text] of /** @type {[string, string[], string[], string[], string][]} */ ([
  ['it is <a> and <b>', ['a', 'b'], ['1', '2'], ['a', 'b'], 'it is 1 and 2'],
  ['it is <a><a>', ['a'], ['1'], ['a'], 'it is 11'],
  ['an empty pair <> stays, <a> goes', ['a'], ['1'], ['a'], 'an empty pair <> stays, 1 goes'],
  ['a pair inside <<a>> a pair', ['<a'], ['1'], ['<a'], 'a pair inside 1> a pair'],
  ['one left open <a', ['a'], ['1'], [], 'one left open <a'],
  ['a closer alone > and <a>', ['a'], ['1'], ['a'], 'a closer alone > and 1'],
  // An empty pair is no placeholder, and reading goes on at the next "<".
  ['<> then ><a>', ['a'], ['1'], ['a'], '<> then >1'],
])) {
  test(`the placeholders of ${JSON.stringify(step)} are read as before`, () => {
    const parsed = /** @type {any} */ (parseFeature(outline(step, header, row), 'short.feature'));
    assert.deepStrictEqual(parsed.outlines[0].placeholders, placeholders);
    assert.strictEqual(parsed.scenarios[0].steps[0].text, text);
  });
}

test('a "<" left open takes the text up to the next ">" as its name, as before (and is refused: no such column)', () => {
  assert.throws(() => parseFeature(outline('an open one < stays, <a> goes', ['a'], ['1']), 'short.feature'),
    /short\.feature:2: unknown placeholder < stays, <a> \(no matching Examples column\)/);
});

test('a placeholder with no Examples column is refused as before', () => {
  assert.throws(() => parseFeature(outline('it is <a> and <b>', ['a'], ['1']), 'short.feature'),
    /short\.feature:2: unknown placeholder <b> \(no matching Examples column\)/);
});

test('a documentation comment of a step file with a very long line of spaces is read in linear time: its first line', () => {
  const ms = timed(() => { lintStepDefinitionSource(`/**${' '.repeat(N)}x */\nreg.define(/^a thing$/, (w) => {});\n`, 'long.steps.js'); });
  assert.ok(ms < LIMIT_MS, `the lint took ${ms} ms`);
});

test('a documentation comment of a step file with a very long line of spaces is read in linear time: a later line', () => {
  const ms = timed(() => { lintStepDefinitionSource(`/**\n${' '.repeat(N)}x\n */\nreg.define(/^a thing$/, (w) => {});\n`, 'long.steps.js'); });
  assert.ok(ms < LIMIT_MS, `the lint took ${ms} ms`);
});
