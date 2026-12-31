'use strict';
// The generated cases for the refused characters (D15, D16, D65, D137).
//
// One module builds every feature file the scenarios and the case tables use
// from the fixed list in index.js and a list of places. `node
// fixtures/invisible-characters/cases.js` writes the three tab-separated files
// beside it, which the Rust runner can read:
//
//   refused.tsv   one row per refused character and place:
//                 U+XXXX, place, the file text as a JSON string (RFC 8259:
//                 a line feed, carriage return and tab as \n \r \t, a backspace
//                 and a form feed as \b \f (JSON.stringify's own), every
//                 other character outside printable ASCII as \uXXXX, an
//                 astral character as a surrogate pair), line, column,
//                 the exact message the parser gives for file "counter.feature"
//   not-utf8.tsv  one row per file that is not valid UTF-8 (D149): label, the
//                 file's bytes in hexadecimal, the line and the value (0xXX)
//                 of the byte where the first bad sequence begins, the exact
//                 message the runner gives for file "counter.feature"
//   accepted.tsv  one row per text that must be read: label, the file text as
//                 a JSON string, the feature title, the scenario title and the step text (as JSON strings)
//
// test/invisible-characters.test.js fails when a file here is out of date.
// A column is 1-based and counts Unicode code points; a leading byte-order
// mark that is skipped still takes column 1 of line 1.

const fs = require('node:fs');
const path = require('node:path');
const { refusedCharacters, parseFeature, bindRunner } = require('../../index.js');

const { REFUSED_CHARACTERS } = refusedCharacters;

// The lines of a file with none of the refused characters. Line numbers are
// 1-based; the places below say which line a character goes in.
const BASE = [
  'Feature: Counter', //                          1
  '  @smoke', //                                  2  tag line
  '  Scenario: Add one', //                       3  scenario title
  '    Given the counter is 5', //                4  step
  '    And the counter is 5', //                  5  step
  '      | one | two |', //                       6  table cell
  '  # a note about the counter', //              7  comment line
  '', //                                          8
  '  # the last line of the file', //             9  last line (no line feed after it)
];

/**
 * Where a character can stand: the line of BASE it goes in and the column the
 * table puts it at. `last` ends the file with the character; `secondMark` is
 * a second byte-order mark after the first (only U+FEFF has that place);
 * `afterAstral` follows an emoji, so a column in UTF-16 units or bytes would
 * differ from the one in code points.
 */
const PLACES = [
  { place: 'step', line: 4, column: 11 },
  { place: 'title', line: 3, column: 13 },
  { place: 'tag-line', line: 2, column: 5 },
  { place: 'table-cell', line: 6, column: 9 },
  { place: 'comment-line', line: 7, column: 5 },
  { place: 'last-character', line: 9, column: 33 },
  { place: 'second-mark', line: 1, column: 2, only: 0xFEFF },
  { place: 'after-astral', line: 3, column: 15, prefix: '  Scenario: \u{1F600} ab' },
  // A tab is one column (a column counts code points, not display width).
  { place: 'after-tab', line: 4, column: 4, prefix: '\t  Given the counter is 5' },
];

/**
 * A feature file holding `ch` at `line`, `column` (1-based, in code points).
 * @param {string} ch @param {number} line @param {number} column
 * @param {{ prefix?: string }} [opts] `prefix` replaces the line
 */
function fileWith(ch, line, column, opts = {}) {
  const lines = BASE.slice();
  if (opts.prefix !== undefined) lines[line - 1] = opts.prefix;
  const chars = [...lines[line - 1]];
  const isLast = line === lines.length;
  if (column - 1 > chars.length && !isLast) throw new Error(`column ${column} is past line ${line}`);
  // Only the last line may be padded: a character at the end of any other
  // line would stand before its line break (a carriage return there is part
  // of a CRLF, which is accepted).
  while (chars.length < column - 1) chars.push(' ');
  if (!isLast && column - 1 === chars.length) throw new Error(`column ${column} is the end of line ${line}`);
  chars.splice(column - 1, 0, ch);
  lines[line - 1] = chars.join('');
  return lines.join('\n');
}

/** @param {string} s @returns {string} a JSON string with every non-ASCII or control character escaped */
function jsonAscii(s) {
  return JSON.stringify(s).replace(/[^\x20-\x7E]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

/** @param {number} code */
const hex = (code) => `U+${code.toString(16).toUpperCase().padStart(4, '0')}`;

/** @param {number} code @param {number} line @param {number} column */
function messageFor(code, line, column) {
  return `counter.feature:${line}: error[invisible-character]: column ${column} holds ${hex(code)} ${REFUSED_CHARACTERS.find(([c]) => c === code)?.[1]}, `
    + 'a character a reader cannot see for what it is. Nothing from this file runs. '
    + 'Remove or replace it; a text that needs it names it by its number and builds it in step code.';
}

/**
 * Rows beyond the product of characters and places: the first refused
 * character in file order is the one named (the scan runs before the parse,
 * so a character wins over a syntax error on an earlier line), and the
 * carriage-return forms.
 * @returns {{ code: number, place: string, text: string, line: number, column: number }[]}
 */
function extraCases() {
  const base = BASE.join('\n');
  return [
    // A line the parser would refuse on its own (a tag line left with no construct after it), then a refused character on a later line.
    { code: 0x200B, place: 'after-syntax-error', text: BASE.map((l, i) => (i === 2 ? '  Scenariox: Add one' : i === 4 ? '    And the counter\u200B is 5' : l)).join('\n'), line: 5, column: 20 },
    // A skipped leading mark does not hide a refused character later on line 1, which is one column further on.
    { code: 0x200B, place: 'after-skipped-mark', text: `\uFEFFFeature:\u200B Counter\n${BASE.slice(1).join('\n')}`, line: 1, column: 10 },
    // The first refused character in file order is named, whatever its number: a no-break space, then a bidirectional control.
    { code: 0x00A0, place: 'first-of-two', text: BASE.map((l, i) => (i === 0 ? 'Feature: Counter\u00A0' : i === 6 ? '  # \u202E a note' : l)).join('\n'), line: 1, column: 17 },
    { code: 0x202E, place: 'first-of-two-reversed', text: BASE.map((l, i) => (i === 1 ? '  @s\u202Emoke' : i === 3 ? '    Given the\u00A0counter is 5' : l)).join('\n'), line: 2, column: 5 },
    // After a CRLF line break (the column restarts at 1 after the line feed).
    { code: 0x200B, place: 'after-crlf', text: BASE.map((l, i) => (i === 2 ? '  Scenario: \u200BAdd one' : l)).join('\r\n'), line: 3, column: 13 },
    // U+FEFF as the first character of line 2 (only a mark at the start of the file is skipped).
    { code: 0xFEFF, place: 'mark-at-line-2-column-1', text: BASE.map((l, i) => (i === 1 ? `\uFEFF${l}` : l)).join('\n'), line: 2, column: 1 },
    // A refused character that is not the mark, at line 1, column 1.
    { code: 0x200B, place: 'line-1-column-1', text: `\u200B${base}`, line: 1, column: 1 },
    // A combining accent before the character: two code points, two columns.
    { code: 0x200B, place: 'after-combining-accent', text: BASE.map((l, i) => (i === 2 ? '  Scenario: Cafe\u0301\u200B ab' : l)).join('\n'), line: 3, column: 18 },
    // D150: a column after characters outside the basic plane counts each as ONE (not two UTF-16 units, not four bytes). Accepted astral characters (an emoji, the variation selectors of the supplement) stand before a refused astral one.
    { code: 0xE0041, place: 'after-two-astral-selectors', text: BASE.map((l, i) => (i === 2 ? '  Scenario: \u{1F600}\u{E0100}\u{E01EF}\u{E0041} ab' : l)).join('\n'), line: 3, column: 16 },
    { code: 0x1D173, place: 'after-astral-in-step', text: BASE.map((l, i) => (i === 3 ? '    Given \u{1F600}\u{1F44D}\u{1D173}counter' : l)).join('\n'), line: 4, column: 13 },
    { code: 0x1BCA0, place: 'after-astral-in-tag-line', text: BASE.map((l, i) => (i === 1 ? '  @\u{1F600}a\u{1BCA0}' : l)).join('\n'), line: 2, column: 6 },
    // A carriage return before a carriage return before a line feed: the first is not followed by a line feed.
    { code: 0x0D, place: 'cr-cr-lf', text: 'Feature: Counter\r\r\n  Scenario: Add one\n', line: 1, column: 17 },
    // A line feed, then a carriage return that starts the next line.
    { code: 0x0D, place: 'lf-cr', text: 'Feature: Counter\n\r  Scenario: Add one\n', line: 2, column: 1 },
    // A lone carriage return as the last character, after the last line feed.
    { code: 0x0D, place: 'cr-after-last-line-feed', text: `${base}\n\r`, line: 10, column: 1 },
  ];
}

/** @returns {{ code: number, place: string, text: string, line: number, column: number, message: string }[]} */
function refusedCases() {
  const rows = [];
  for (const [code] of REFUSED_CHARACTERS) {
    for (const p of PLACES) {
      if (p.only !== undefined && p.only !== code) continue;
      const ch = String.fromCodePoint(code);
      let text;
      if (p.place === 'second-mark') text = `\uFEFF${ch}${BASE.join('\n')}`;
      else text = fileWith(ch, p.line, p.column, { prefix: p.prefix });
      rows.push({ code, place: p.place, text, line: p.line, column: p.column, message: messageFor(code, p.line, p.column) });
    }
  }
  for (const x of extraCases()) rows.push({ ...x, message: messageFor(x.code, x.line, x.column) });
  return rows;
}

/** Texts that must be read, with the feature title each gives. Every text holds one scenario, "Add one", with one step, "the counter is 5". */
function acceptedCases() {
  const feature = (title, body = '  Scenario: Add one\n    Given the counter is 5\n') => `Feature: ${title}\n${body}`;
  /** @type {[string, string, string, string?, string?][]} */
  const rows = [
    ['plain ascii', feature('Counter'), 'Counter'],
    ['a leading byte-order mark', `\uFEFF${feature('Counter')}`, 'Counter'],
    ['a carriage return before each line feed', feature('Counter').replace(/\n/g, '\r\n'), 'Counter'],
    ['a tab', feature('Counter', '  Scenario: Add one\n\tGiven the counter is 5\n'), 'Counter'],
    ['an ordinary space between words', feature('A  counter with  spaces'), 'A  counter with  spaces'],
    ['Cyrillic, a letter that looks Latin (U+0430)', feature('Count\u0430r'), 'Count\u0430r'],
    ['Greek', feature('\u03A3\u03CD\u03BD\u03BF\u03BB\u03BF'), '\u03A3\u03CD\u03BD\u03BF\u03BB\u03BF'],
    ['Japanese and an ideographic comma', feature('\u30AB\u30A6\u30F3\u30BF\u30FC\u3001\u6570'), '\u30AB\u30A6\u30F3\u30BF\u30FC\u3001\u6570'],
    ['Hebrew', feature('\u05DE\u05D5\u05E0\u05D4'), '\u05DE\u05D5\u05E0\u05D4'],
    ['Arabic with no joiner', feature('\u0639\u062F\u0627\u062F'), '\u0639\u062F\u0627\u062F'],
    ['Devanagari', feature('\u0917\u093F\u0928\u0924\u0940'), '\u0917\u093F\u0928\u0924\u0940'],
    ['Thai', feature('\u0E19\u0E31\u0E1A'), '\u0E19\u0E31\u0E1A'],
    ['an emoji outside the basic plane', feature('Smile \u{1F600}'), 'Smile \u{1F600}'],
    ['an emoji with the emoji variation selector U+FE0F', feature('Heart \u2764\uFE0F'), 'Heart \u2764\uFE0F'],
    ['a symbol with the text variation selector U+FE0E', feature('Heart \u2764\uFE0E'), 'Heart \u2764\uFE0E'],
    ['an emoji with a skin-tone modifier', feature('Thumb \u{1F44D}\u{1F3FD}'), 'Thumb \u{1F44D}\u{1F3FD}'],
    ['a combining accent', feature('Cafe\u0301'), 'Cafe\u0301'],
    ['a tab before text', feature('Counter', '  Scenario: Add one\n\t\tGiven the counter is 5\n'), 'Counter'],
    ['an emoji before a CRLF line end', feature('Counter \u{1F600}').replace(/\n/g, '\r\n'), 'Counter \u{1F600}'],
    ['U+2030, per mille, next to a listed space', feature('a\u2030b'), 'a\u2030b'],
    ['U+205E, just before U+205F', feature('a\u205Eb'), 'a\u205Eb'],
    ['U+1FFF, just before U+2000', feature('a\u1FFFb'), 'a\u1FFFb'],
    ['U+2010, a hyphen, near the invisible characters', feature('a\u2010b'), 'a\u2010b'],
    ['a leading byte-order mark before a comment line', `\uFEFF# a note\n${feature('Counter')}`, 'Counter'],
    ['a leading byte-order mark before a tag line', `\uFEFF@smoke\n${feature('Counter')}`, 'Counter'],
    ['a leading byte-order mark and CRLF line ends', `\uFEFF${feature('Counter').replace(/\n/g, '\r\n')}`, 'Counter'],
    // D150: the variation selectors an emoji or a symbol needs are not refused (the Mongolian ones U+180B to U+180D and U+180F are refused).
    ['the first variation selector U+FE00', feature('a\uFE00'), 'a\uFE00'],
    ['the last variation selector U+FE0F alone', feature('a\uFE0F'), 'a\uFE0F'],
    ['an emoji with U+FE0F in a keycap sequence', feature('1\uFE0F\u20E3'), '1\uFE0F\u20E3'],
    ['a flag built from regional indicators', feature('\u{1F1E9}\u{1F1EA}'), '\u{1F1E9}\u{1F1EA}'],
    ['the first variation selector of the supplement U+E0100', feature('a\u{E0100}'), 'a\u{E0100}'],
    ['the last variation selector of the supplement U+E01EF', feature('a\u{E01EF}'), 'a\u{E01EF}'],
    // Second read, finding 1.1: a selector in each place a text can hold one, not only in the feature title.
    ['an emoji with U+FE0F in a scenario title', feature('Counter', '  Scenario: Heart \u2764\uFE0F\n    Given the counter is 5\n'), 'Counter', 'Heart \u2764\uFE0F'],
    ['an interior selector U+E0150 in step text', feature('Counter', '  Scenario: Add one\n    Given the counter is 5 a\u{E0150}b\n'), 'Counter', 'Add one', 'the counter is 5 a\u{E0150}b'],
    ['an interior selector U+FE05 in a tag', feature('Counter', '  @t\uFE05\n  Scenario: Add one\n    Given the counter is 5\n'), 'Counter'],
    ['an emoji with U+FE0F in a table cell', feature('Counter', '  Scenario: Add one\n    Given the counter is 5\n      | \u2764\uFE0F | ok |\n'), 'Counter'],
    ['an emoji with U+FE0F in a comment line', feature('Counter', '  # note \u2764\uFE0F\n  Scenario: Add one\n    Given the counter is 5\n'), 'Counter'],
    ['an emoji with U+FE0F as the last character of the file', 'Feature: Counter\n  Scenario: Add one\n    Given the counter is 5\n  # \u2764\uFE0F', 'Counter'],
    // Characters next to the groups of D150 that are not on the list.
    ['U+E0000, just before the tag characters', feature('a\u{E0000}b'), 'a\u{E0000}b'],
    ['U+E0002, between the language tag and the tag space', feature('a\u{E0002}b'), 'a\u{E0002}b'],
    ['U+E001F, just before U+E0020', feature('a\u{E001F}b'), 'a\u{E001F}b'],
    ['U+E0080, just after the last tag character', feature('a\u{E0080}b'), 'a\u{E0080}b'],
    ['U+1BC9F, just before U+1BCA0', feature('a\u{1BC9F}b'), 'a\u{1BC9F}b'],
    ['U+1BCA4, just after U+1BCA3', feature('a\u{1BCA4}b'), 'a\u{1BCA4}b'],
    ['U+1D172, just before U+1D173', feature('a\u{1D172}b'), 'a\u{1D172}b'],
    ['U+1D17B, just after U+1D17A', feature('a\u{1D17B}b'), 'a\u{1D17B}b'],
    ['U+FFF8, just before the annotation characters', feature('a\uFFF8b'), 'a\uFFF8b'],
    ['U+FFFC, the object replacement character, just after them', feature('a\uFFFCb'), 'a\uFFFCb'],
    ['U+FFFD, the replacement character itself, a visible character (D149)', feature('a\uFFFDb'), 'a\uFFFDb'],
    ['U+FFA1, just after the halfwidth Hangul filler', feature('a\uFFA1b'), 'a\uFFA1b'],
    ['U+115E, just before the Hangul fillers', feature('a\u115Eb'), 'a\u115Eb'],
    ['U+1161, just after the Hangul fillers', feature('a\u1161b'), 'a\u1161b'],
    ['U+3163 and U+3165, either side of the Hangul filler U+3164', feature('a\u3163\u3165b'), 'a\u3163\u3165b'],
    ['U+27FF and U+2801, either side of the Braille blank', feature('a\u27FF\u2801b'), 'a\u27FF\u2801b'],
    ['U+17B3 and U+17B6, either side of the Khmer inherent vowels', feature('a\u17B3\u17B6b'), 'a\u17B3\u17B6b'],
    ['U+180A, a Mongolian punctuation mark just before U+180B', feature('a\u180Ab'), 'a\u180Ab'],
    ['U+0710 and U+070E, either side of the Syriac abbreviation mark', feature('a\u070E\u0710b'), 'a\u070E\u0710b'],
    ['U+2070, just after U+206F', feature('a\u2070b'), 'a\u2070b'],
    ['U+00A1 and U+00A2, just after the no-break space', feature('a\u00A1\u00A2b'), 'a\u00A1\u00A2b'],
    ['U+00A9 to U+00AC and U+00AE, either side of the soft hyphen', feature('a\u00A9\u00AC\u00AEb'), 'a\u00A9\u00AC\u00AEb'],
    // Control characters that are NOT on the list: the tab and the line feed (D15, D16), and a carriage return before a line feed.
    ['a tab and a space at the head of a step', feature('Counter', '  Scenario: Add one\n\t Given the counter is 5\n'), 'Counter'],
    ['the last line with no line feed', 'Feature: Counter\n  Scenario: Add one\n    Given the counter is 5', 'Counter'],
    ['a comment holding ordinary text in other scripts', feature('Counter', '  # \u0430 \u03A3 \u30AB \u05DE\n  Scenario: Add one\n    Given the counter is 5\n'), 'Counter'],
  ];
  // Every variation selector, in the feature title (D150 resp: all 256 are read).
  for (let c = 0xFE00; c <= 0xFE0F; c++) rows.push([`the variation selector ${hex(c)} in a title`, feature(`a${String.fromCodePoint(c)}`), `a${String.fromCodePoint(c)}`]);
  for (let c = 0xE0100; c <= 0xE01EF; c++) rows.push([`the variation selector ${hex(c)} in a title`, feature(`a${String.fromCodePoint(c)}`), `a${String.fromCodePoint(c)}`]);
  return rows.map(([label, text, title, scenario = 'Add one', step = 'the counter is 5']) => ({ label, text, title, scenario, step }));
}

/**
 * A feature file as bytes: BASE with `bytes` put in at `line`, `column` (1-based, in code points).
 * @param {number} line @param {number} column @param {number[]} bytes @returns {Buffer}
 */
function bytesWith(line, column, bytes) {
  const lines = BASE.slice();
  const chars = [...lines[line - 1]];
  const head = [...lines.slice(0, line - 1), chars.slice(0, column - 1).join('')].join('\n');
  const tail = [chars.slice(column - 1).join(''), ...lines.slice(line)].join('\n');
  return Buffer.concat([Buffer.from(head), Buffer.from(bytes), Buffer.from(tail)]);
}

/** @param {number} byte @param {number} line the message the runner gives for file "counter.feature" */
function notUtf8Message(byte, line) {
  return `counter.feature:${line}: error[not-utf8]: the file holds a sequence of bytes that is not valid UTF-8, beginning with the byte 0x${byte.toString(16).toUpperCase().padStart(2, '0')} `
    + '(a file saved in an older encoding holds bytes like it). Nothing from this file runs, and no bad byte is read as a replacement character. '
    + 'Save the file as UTF-8.';
}

/**
 * Files that are not valid UTF-8 (D149), as bytes, with the line and the value of the byte where the first bad sequence begins.
 * @returns {{ label: string, bytes: Buffer, line: number, byte: number, message: string }[]}
 */
function notUtf8Cases() {
  const whole = BASE.join('\n');
  const swap = (/** @type {Buffer} */ b) => Buffer.from(b).swap16();
  /** @type {[string, Buffer, number, number][]} */
  const rows = [
    ['a single byte 0xA0 (a no-break space of a one-byte encoding) in the step on line 4', bytesWith(4, 22, [0xA0]), 4, 0xA0],
    ['a single byte 0xA0 in a scenario title', bytesWith(3, 13, [0xA0]), 3, 0xA0],
    ['a single byte 0xE9 (an accented letter of a one-byte encoding) in a comment line', bytesWith(7, 5, [0xE9]), 7, 0xE9],
    ['a bad byte as the last byte of the file', bytesWith(9, 30, [0xA0]), 9, 0xA0],
    ['a lone continuation byte 0x80 at the start of the file', bytesWith(1, 1, [0x80]), 1, 0x80],
    ['the byte 0xFF', bytesWith(2, 3, [0xFF]), 2, 0xFF],
    ['the byte 0xFE', bytesWith(2, 3, [0xFE]), 2, 0xFE],
    ['a file in a two-byte encoding (UTF-16, little-endian) with a byte-order mark', Buffer.from(`﻿${whole}`, 'utf16le'), 1, 0xFF],
    ['a file in a two-byte encoding (UTF-16, big-endian) with a byte-order mark', swap(Buffer.from(`﻿${whole}`, 'utf16le')), 1, 0xFE],
    ['a file in a two-byte encoding (UTF-16, little-endian) with no byte-order mark, an accented letter on line 3', Buffer.from(whole.replace('Add one', 'Add é'), 'utf16le'), 3, 0xE9],
    ['a file in a two-byte encoding (UTF-16, big-endian) with no byte-order mark, an accented letter on line 3', swap(Buffer.from(whole.replace('Add one', 'Add é'), 'utf16le')), 3, 0xE9],
    ['a two-byte sequence cut short by the end of the file', Buffer.concat([Buffer.from(`${whole}\n`), Buffer.from([0xC3])]), 10, 0xC3],
    ['a three-byte sequence cut short by the end of the file', Buffer.concat([Buffer.from(`${whole}\n`), Buffer.from([0xE2, 0x82])]), 10, 0xE2],
    ['a four-byte sequence cut short by the end of the file', Buffer.concat([Buffer.from(`${whole}\n`), Buffer.from([0xF0, 0x9F, 0x98])]), 10, 0xF0],
    ['a three-byte sequence cut short, then ordinary text', bytesWith(4, 5, [0xE2, 0x82]), 4, 0xE2],
    ['a stray continuation byte after a complete character', bytesWith(3, 13, [0xC3, 0xA9, 0xA9]), 3, 0xA9],
    ['an over-long form of the slash, 0xC0 0xAF', bytesWith(4, 5, [0xC0, 0xAF]), 4, 0xC0],
    ['an over-long form, 0xC1 0xBF', bytesWith(4, 5, [0xC1, 0xBF]), 4, 0xC1],
    ['an over-long three-byte form, 0xE0 0x80 0xAF', bytesWith(4, 5, [0xE0, 0x80, 0xAF]), 4, 0xE0],
    ['an over-long four-byte form, 0xF0 0x80 0x80 0xAF', bytesWith(4, 5, [0xF0, 0x80, 0x80, 0xAF]), 4, 0xF0],
    ['a surrogate half written as three bytes, 0xED 0xA0 0x80', bytesWith(3, 13, [0xED, 0xA0, 0x80]), 3, 0xED],
    ['the other surrogate half written as three bytes, 0xED 0xBF 0xBF', bytesWith(3, 13, [0xED, 0xBF, 0xBF]), 3, 0xED],
    ['a code point above U+10FFFF, 0xF4 0x90 0x80 0x80', bytesWith(4, 5, [0xF4, 0x90, 0x80, 0x80]), 4, 0xF4],
    ['a lead byte that no character uses, 0xF5', bytesWith(4, 5, [0xF5, 0x80, 0x80, 0x80]), 4, 0xF5],
  ];
  return rows.map(([label, bytes, line, byte]) => ({ label, bytes, line, byte, message: notUtf8Message(byte, line) }));
}

/** @returns {{ 'refused.tsv': string, 'accepted.tsv': string, 'not-utf8.tsv': string }} */
function tables() {
  const refused = refusedCases().map((r) => [hex(r.code), r.place, jsonAscii(r.text), r.line, r.column, r.message].join('\t'));
  const accepted = acceptedCases().map((r) => [r.label, jsonAscii(r.text), jsonAscii(r.title), jsonAscii(r.scenario), jsonAscii(r.step)].join('\t'));
  // label, the file's bytes in hexadecimal, the line and the value of the byte where the first bad sequence begins, the message for "counter.feature"
  const notUtf8 = notUtf8Cases().map((r) => [r.label, r.bytes.toString('hex'), r.line, `0x${r.byte.toString(16).toUpperCase().padStart(2, '0')}`, r.message].join('\t'));
  return {
    'refused.tsv': `${refused.join('\n')}\n`,
    'accepted.tsv': `${accepted.join('\n')}\n`,
    'not-utf8.tsv': `${notUtf8.join('\n')}\n`,
  };
}

/**
 * A new folder under the scratch directory the Deno lane may write to (and git
 * ignores). GNT_INVISIBLE_SCRATCH moves the scratch directory, so a test can
 * prove the steps leave nothing behind. Created if missing.
 */
function scratchDir() {
  const out = process.env.GNT_INVISIBLE_SCRATCH || path.join(__dirname, '..', '.manifest-out', 'invisible');
  fs.mkdirSync(out, { recursive: true });
  return fs.mkdtempSync(path.join(out, 'run-'));
}

/**
 * The runFeatures door: a one-feature directory read by runFeatures through a
 * stub runner, as a test file would. `definer` defines the feature's steps.
 * Returns what runFeatures raised (null if it loaded), the tests it registered
 * (`scenarios` holds those that are scenarios) and the file as a refusal names it. Call `remove()` when done.
 * @param {string} text
 * @param {(reg: any) => void} [definer]
 */
function loadThroughRunFeatures(text, definer = () => {}) {
  const dir = scratchDir();
  fs.writeFileSync(path.join(dir, 'counter.feature'), text);
  /** @type {{ title: string, fn: () => any }[]} */
  const registered = [];
  const t = /** @type {any} */ (Object.assign((/** @type {string} */ title, /** @type {() => any} */ fn) => {
    registered.push({ title, fn });
  }, { skip() {}, todo() {} }));
  /** @type {any} */
  let raised = null;
  try { bindRunner(t).runFeatures(dir, { counter: definer }); } catch (e) { raised = e; }
  const file = path.relative(process.cwd(), path.join(dir, 'counter.feature')).split(path.sep).join('/');
  // The scenarios among the registered tests: the runner's own guards are not.
  const scenarios = registered.filter((r) => !/^step definers and wip entries|:: step definitions are /.test(r.title));
  return { file, raised, registered, scenarios, remove: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

module.exports = { scratchDir, loadThroughRunFeatures, BASE, PLACES, fileWith, extraCases, refusedCases, acceptedCases, notUtf8Cases, bytesWith, tables, hex };

if (require.main === module) {
  for (const [file, text] of Object.entries(tables())) fs.writeFileSync(path.join(__dirname, file), text);
  // The cases are only worth writing if the parser reads what it should.
  for (const a of acceptedCases()) parseFeature(a.text, 'counter.feature');
}
