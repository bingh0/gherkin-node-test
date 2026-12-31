// @ts-check
'use strict';
// Steps for scope/0.13/features/more-refused-characters.feature (D149, D150).
//
// "Each runner" and "both runners": this repository holds the JavaScript
// runner only. The JavaScript half is proved here through its doors (the
// parser, the lint and runFeatures for a refused character; runFeatures and
// runFeatureFile for bytes); that the Rust runner gives the same words is the
// Rust build's to prove, with the tables in fixtures/invisible-characters/.
const assert = require('node:assert');
const cases = require('../../fixtures/invisible-characters/cases.js');
const { defineShared, helpers } = require('./invisible-characters.steps.js');

const { COUNTER } = helpers;

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  defineShared(reg);

  // --- D150: the wider list; D149: bytes that are not UTF-8 ---------------------

  reg.define(/^a feature file "counter\.feature" whose scenario title holds an emoji followed by the variation selector `U\+FE0F`$/, (w) => {
    w.title = 'Add one \u2764\uFE0F';
    w.text = COUNTER.replace('Add one', w.title);
  });

  reg.define(/^a feature file "counter\.feature" saved in an older one-byte encoding, with a no-break space as the single byte `0xA0` in the step on line (\d+)$/, (w, line) => {
    assert.strictEqual(Number(line), 4, 'the step is on line 4 of the file the rows describe');
    const text = cases.BASE.join('\n');
    const at = text.indexOf('counter is 5');
    assert.ok(at > 0 && text.slice(0, at).split('\n').length === 4, 'the step is on line 4');
    w.bytes = Buffer.concat([Buffer.from(text.slice(0, at + 'counter'.length)), Buffer.from([0xA0]), Buffer.from(text.slice(at + 'counter '.length))]);
    w.line = 4;
  });

  reg.define(/^both runners refuse the file, naming "counter\.feature" and line (\d+) and saying to save the file as UTF-8$/, (w, line) => {
    const r = w.readBytes;
    assert.ok(r, 'the file was read');
    for (const [door, raised] of [['runFeatures', r.run.raised], ['runFeatureFile', r.fileRaised]]) {
      assert.ok(raised instanceof Error, `${door} refuses the file`);
      assert.match(raised.message, new RegExp(`counter\\.feature:${line}: error\\[not-utf8\\]: `), `${door} names the file and the line`);
      assert.ok(raised.message.endsWith('Save the file as UTF-8.'), `${door} ends with its fix`);
      assert.ok(raised.message.includes('beginning with the byte 0xA0'), `${door} names the byte`);
    }
  });

  reg.define(/^neither runner reads the file with a replacement character in place of the bad byte$/, (w) => {
    const r = w.readBytes;
    assert.ok(r, 'the file was read');
    assert.deepStrictEqual(r.seen, [], 'no step text was read, so none with a replacement character');
    // The words are exactly the ASCII words of the refusal for the byte, with no replacement character in them and
    // not the refusal a replacement character would meet (U+FFFD is on no list).
    const tail = cases.notUtf8Cases()[0].message.slice('counter.feature:4: '.length);
    assert.strictEqual(r.run.raised.message, `${r.run.file}:4: ${tail}`);
    assert.ok(r.fileRaised.message.endsWith(`:4: ${tail}`), 'runFeatureFile gives the same words');
  });

};
