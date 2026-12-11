// @ts-check
'use strict';
// test/verdict-oracle.test.js -- the oracle of the D43 scenario ("Steps that
// return or await all their work get one verdict on every runtime"): the
// function that reads one scenario's verdict out of a runtime's report. The
// scenario runs it on real runs, where no scenario is skipped; this file keeps
// the case a real run of that fixture never shows (the first review of unit 15,
// F1): a scenario Bun skipped or marked todo is not a pass (Bun's JUnit writes
// <skipped /> inside the <testcase>).
const test = require('node:test');
const assert = require('node:assert');
const { verdictOf } = require('../fixtures/verdict/spawn');

test('the oracle reads a skipped or todo testcase of Bun\'s JUnit as skip, never as pass', () => {
  const xml = '<testsuite>\n'
    + '<testcase name="Verdict :: plain pass" classname="x" time="0">\n<skipped />\n</testcase>\n'
    + '<testcase name="Verdict :: pass after awaiting a timer" classname="x" time="0">\n<skipped message="TODO" />\n</testcase>\n'
    + '<testcase name="Verdict :: fails at its step" classname="x" time="0">\n<failure type="AssertionError" />\n</testcase>\n'
    + '<testcase name="Verdict :: fails by a returned rejection" classname="x" time="0" />\n'
    + '</testsuite>\n';
  assert.deepStrictEqual(
    ['plain pass', 'pass after awaiting a timer', 'fails at its step', 'fails by a returned rejection'].map((t) => verdictOf(xml, t)),
    ['skip', 'skip', 'fail', 'pass']);
});
