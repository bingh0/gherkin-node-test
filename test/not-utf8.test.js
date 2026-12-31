// @ts-check
'use strict';
// test/not-utf8.test.js -- a feature file whose bytes are not valid UTF-8 is
// refused under a name of its own (D149; the name `not-utf8` is PROPOSED and
// awaits the owner, D116). The scan against Node's own strict decoder as an
// independent oracle, every case of fixtures/invisible-characters/not-utf8.tsv,
// and every place the runner reads a feature file: runFeatures, runFeatureFile,
// the shard loop of runFeatures. parseFeature and lintFeature take text and
// say so below. The real runtimes are met in test/invisible-characters-runtimes.test.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parseFeature, lintFeature, bindRunner, StepRegistry, refusedCharacters, refusalFrame } = require('../index');
const cases = require('../fixtures/invisible-characters/cases.js');

const { findInvalidUtf8, decodeFeature } = refusedCharacters;
const CASES_DIR = path.join(__dirname, '..', 'fixtures', 'invisible-characters');
const STRICT = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/** @param {Uint8Array} b */
const strictAccepts = (b) => { try { STRICT.decode(b); return true; } catch { return false; } };

test('the name not-utf8 is in the table, built, and marked in the code as approved (D191)', () => {
  const entry = refusalFrame.REFUSAL_NAMES['not-utf8'];
  assert.ok(entry && entry.message, 'built');
  assert.strictEqual(entry.runner, 'both');
  assert.strictEqual(entry.reserved, false);
  // A checkout may have CRLF line ends (Windows).
  assert.match(fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8').replace(/\r\n/g, '\n'), /`not-utf8` \(D149\) is a name added in the build, approved for both runners\n\s*\/\/ \(D191\)/);
});

test('every case file is refused by the scan, with the line and the byte of the first bad sequence, and by the strict decoder', () => {
  const rows = cases.notUtf8Cases();
  assert.ok(rows.length >= 24);
  for (const r of rows) {
    const bad = findInvalidUtf8(r.bytes);
    assert.ok(bad, r.label);
    assert.strictEqual(bad.line, r.line, `${r.label}: line`);
    assert.strictEqual(bad.byte, r.byte, `${r.label}: byte`);
    assert.strictEqual(bad.byte, r.bytes[bad.offset], r.label);
    assert.ok(!strictAccepts(r.bytes), `${r.label}: the runtime's own strict decoder refuses it too`);
    // The bytes before the first bad sequence are well formed, and the line counted is the line of that offset.
    assert.strictEqual(findInvalidUtf8(r.bytes.subarray(0, bad.offset)), null, r.label);
    assert.strictEqual(r.bytes.subarray(0, bad.offset).toString('latin1').split('\n').length, r.line, `${r.label}: line from the offset`);
    assert.ok(decodeFeature(r.bytes).bad, r.label);
  }
});

test('the scan agrees with the strict decoder on a seeded stream of random byte strings (both ways)', () => {
  let seed = 0x9E3779B9;
  const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed; };
  // The bytes that matter at the edges of each range of Table 3-7.
  const edge = [0x00, 0x41, 0x7F, 0x80, 0x8F, 0x90, 0x9F, 0xA0, 0xBF, 0xC0, 0xC1, 0xC2, 0xDF, 0xE0, 0xE1, 0xEC, 0xED, 0xEE, 0xEF, 0xF0, 0xF1, 0xF3, 0xF4, 0xF5, 0xFF];
  let refused = 0;
  let accepted = 0;
  for (let n = 0; n < 20000; n += 1) {
    const len = next() % 7;
    const b = Uint8Array.from({ length: len }, () => (next() % 4 === 0 ? next() & 0xFF : edge[next() % edge.length]));
    const ours = findInvalidUtf8(b) === null;
    assert.strictEqual(ours, strictAccepts(b), `bytes ${Buffer.from(b).toString('hex')}`);
    if (ours) accepted += 1; else refused += 1;
  }
  assert.ok(refused > 1000 && accepted > 1000, `both kinds met: ${refused} refused, ${accepted} accepted`);
  // Every scalar value, written out in UTF-8, is accepted; every surrogate written as three bytes, refused.
  for (let c = 0; c <= 0x10FFFF; c += 1) {
    if (c >= 0xD800 && c < 0xE000) {
      const bytes = Buffer.from([0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F)]);
      assert.ok(findInvalidUtf8(bytes), `surrogate ${c.toString(16)}`);
    } else if (c % 7 === 0 || c < 0x800 || c > 0x10F000) {
      assert.strictEqual(findInvalidUtf8(Buffer.from(String.fromCodePoint(c))), null, c.toString(16));
    }
  }
});

test('a valid file is read as it is: U+FFFD stays a character, a leading byte-order mark stays for the parser, emoji are whole', () => {
  const text = 'Feature: Counter � \u{1F600}\n  Scenario: Add one\n    Given the counter is 5\n';
  for (const withMark of [false, true]) {
    const bytes = Buffer.from(withMark ? `﻿${text}` : text);
    const read = decodeFeature(bytes);
    assert.ok('text' in read, 'read');
    assert.strictEqual(/** @type {any} */ (read).text, withMark ? `﻿${text}` : text);
    assert.strictEqual(parseFeature(/** @type {any} */ (read).text, 'counter.feature').feature, 'Counter � \u{1F600}');
  }
  assert.ok(cases.acceptedCases().some((a) => a.text.includes('�')), 'the accepted table holds a text with U+FFFD');
});

/** @param {Buffer} content the bytes of counter.feature */
function through(content) { return cases.loadThroughRunFeatures(/** @type {any} */ (content)); }

test('runFeatures: every case file is refused through the frame, named, placed on the line of the first bad byte, and runs nothing', async () => {
  for (const r of cases.notUtf8Cases()) {
    const { file, raised, registered, remove } = through(r.bytes);
    try {
      assert.ok(raised instanceof Error, r.label);
      assert.strictEqual(raised.message, `${file}:${r.line}: ${r.message.slice(`counter.feature:${r.line}: `.length)}`, r.label);
      assert.ok(!raised.message.includes('�'), `${r.label}: no replacement character in the words`);
      assert.deepStrictEqual(registered.map((x) => x.title), ['refused: not-utf8'], `${r.label}: nothing from the file runs`);
      await assert.rejects(async () => registered[0].fn(), (e) => e === raised, r.label);
    } finally { remove(); }
  }
});

test('runFeatureFile: the refusal is delivered as the runner\'s own failing test, then raised (D148)', async () => {
  const row = cases.notUtf8Cases()[0];
  /** @type {{ title: string, fn: () => any }[]} */
  const registered = [];
  const t = /** @type {any} */ (Object.assign((/** @type {string} */ title, /** @type {() => any} */ fn) => { registered.push({ title, fn }); }, { skip() {}, todo() {} }));
  const dir = cases.scratchDir();
  try {
    fs.writeFileSync(path.join(dir, 'counter.feature'), row.bytes);
    /** @type {any} */ let raised = null;
    try { bindRunner(t).runFeatureFile(path.join(dir, 'counter.feature'), new StepRegistry()); } catch (e) { raised = e; }
    assert.ok(raised instanceof Error && /error\[not-utf8\]: /.test(raised.message) && raised.message.includes(':4: '), 'it raises, with the line');
    assert.deepStrictEqual(registered.map((x) => x.title), ['refused: not-utf8']);
    await assert.rejects(async () => registered[0].fn(), (e) => e === raised);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// The shard loop of runFeatures (the files a shard does not run are read for their names only) needs the vitest reporter:
// it is proved in features/vitest/edges.lane.js (npm run test:sharding), with a real vitest run.

test('a file in a two-byte encoding with no mark and only ASCII letters is valid UTF-8 and is refused as the NUL character it holds', async () => {
  const text = 'Feature: Counter\n  Scenario: Add one\n    Given the counter is 5\n';
  for (const [label, bytes, column] of /** @type {[string, Buffer, number][]} */ ([
    ['little-endian', Buffer.from(text, 'utf16le'), 2], ['big-endian', Buffer.from(text, 'utf16le').swap16(), 1]])) {
    assert.strictEqual(findInvalidUtf8(bytes), null, label);
    const { raised, registered, remove } = through(bytes);
    try {
      assert.ok(raised instanceof Error && raised.message.includes(`:1: error[invisible-character]: column ${column} holds U+0000 NULL, `), `${label}: ${raised?.message}`);
      assert.deepStrictEqual(registered.map((x) => x.title), ['refused: invisible-character']);
      await assert.rejects(async () => registered[0].fn(), (e) => e === raised);
    } finally { remove(); }
  }
});

test('the bytes are judged before the characters: a refused character on an earlier line does not hide a bad byte', async () => {
  const bytes = Buffer.concat([Buffer.from('Feature: Counter​\n  Scenario: Add one\n    Given the counter is 5\n    And the '), Buffer.from([0xA0]), Buffer.from('x\n')]);
  const { raised, registered, remove } = through(bytes);
  try {
    assert.ok(/:4: error\[not-utf8\]: /.test(raised.message), raised.message);
    await assert.rejects(async () => registered[0].fn(), (e) => e === raised);
  } finally { remove(); }
});

test('parseFeature and lintFeature take text, not bytes: a replacement character in the text is a visible character and is read (declared limit)', () => {
  const text = 'Feature: Counter\n  Scenario: Add one �\n    Given the counter is 5\n';
  assert.deepStrictEqual(parseFeature(text, 'counter.feature').scenarios.map((s) => s.name), ['Add one �']);
  assert.deepStrictEqual(lintFeature(text, 'counter.feature').filter((f) => f.severity === 'error'), []);
});

test('no feature file is read any other way: every read of a feature file in index.js goes through decodeFeature', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'index.js'), 'utf8');
  // Every way to read a file that index.js has, by word: two byte reads and none other (second read, finding 9.2: a regular expression on `fs.readFileSync(...)` missed a destructured read, `fs.promises`, a stream, and a quoted 'utf-8').
  // Unit 10: node:timers/promises is a module of timers, not a way to read a file.
  const words = [...src.matchAll(/\b(readFileSync|readFile|readSync|openSync|createReadStream|(?<!timers\/)promises|TextDecoder|setEncoding)\b/g)].map((m) => m[1]);
  // Unit 7 added one read that is not of a feature file: the head of a pending manifest, to look for the runner's mark (openSync, readSync).
  // Unit 33 added one more that is not of a feature file: Node's own record of an earlier attempt, named by --test-rerun-failures (the readFileSync after the two of unit 37).
  // Unit 37 (E10, E35) takes two functions of fs at load, neither for a feature file: the read with which writeWhole looks
  // at the manifest's transient file (the first readFileSync), and the `stat` of the runner's own file while timers are faked (promises).
  assert.deepStrictEqual(words, ['readFileSync', 'promises', 'readFileSync', 'readFileSync', 'openSync', 'readSync', 'readFileSync'],
    'after the two functions taken at load, the reads that are left are the byte reads of readFeatureText and of the shard loop, the read of a pending manifest\'s head between them, and before them the read of Node\'s record of an earlier attempt');
  const reads = [...src.matchAll(/decodeFeature\(fs\.readFileSync\(([^)]*)\)\)/g)].map((m) => m[1]);
  assert.deepStrictEqual(reads, ['file', 'at'], 'both go straight to the strict scan');
});

test('a refused file leaves an older run manifest untouched (D21; second read, finding 9.4)', () => {
  const dir = cases.scratchDir();
  const manifest = path.join(dir, 'm.ndjson');
  const seed = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
  const old = new Date('2001-01-01T00:00:00Z');
  fs.writeFileSync(manifest, seed);
  fs.utimesSync(manifest, old, old);
  fs.mkdirSync(path.join(dir, 'features'));
  fs.writeFileSync(path.join(dir, 'features', 'counter.feature'), cases.bytesWith(4, 11, [0xA0]));
  // The refusal registers a failing test of its own; running it is what shows the refusal (else its guard fires).
  /** @type {(() => any)[]} */
  const registered = [];
  const t = /** @type {any} */ (Object.assign((/** @type {string} */ _title, /** @type {() => any} */ fn) => { registered.push(fn); }, { skip() {}, todo() {} }));
  assert.throws(() => bindRunner(t).runFeatures(path.join(dir, 'features'), { counter: () => {} }, { manifest }), /error\[not-utf8\]/);
  for (const fn of registered) assert.throws(fn, /error\[not-utf8\]/);
  assert.strictEqual(fs.readFileSync(manifest, 'utf8'), seed);
  assert.strictEqual(fs.statSync(manifest).mtimeMs, old.getTime());
  fs.rmSync(dir, { recursive: true, force: true });
});
