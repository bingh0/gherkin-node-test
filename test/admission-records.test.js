// @ts-check
'use strict';
// test/admission-records.test.js: every refusal the runner names has its
// admission record in docs/lint-admission.md (D70: "every refusal 0.13.0 adds ...
// gets its admission record in the admission document with the four tests
// answered before the release candidate"). The list of names is the runner's own
// table, REFUSAL_NAMES, so a name added there with no record fails here, and a
// reserved name (unbuilt) needs a stub record like any other. A record's heading
// is "### `<name>` \u2014 0.13.0, error ..."; this file checks one heading per name
// outside code fences, the word error, the four numbered items, and that a stub is a
// name the table does not build. What the items say is read by people.
// The lint rule rest-signature keeps its 0.11.0 name and its record is written by
// unit 14, so it is not a refusal name here and is not listed.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { refusalFrame } = require('../index');

const DOC = path.join(__dirname, '..', 'docs', 'lint-admission.md');

const LABELS = ['Unique remedy', 'Cheapest legal move', 'Subset, never divergence', 'Loudness stays rare'];
// An answer of a numbered item must hold at least this many characters after its label (second read:
// four bare labels passed). The shortest answer written in 0.13.0 has 37 characters; the floor only refuses emptiness.
const MIN_ANSWER = 20;
// Names a record may carry with no entry in REFUSAL_NAMES: unit 14's lint rule keeps its 0.11.0 name.
const RECORD_WITHOUT_TABLE_ENTRY = new Set(['rest-signature']);
const HEADING = /^### `([^`]+)` — 0\.13\.0, (.*)$/;

/**
 * The 0.13.0 records of the document, read line by line with fenced code blocks
 * skipped (a heading inside a fence is no record). A record runs from its heading
 * to the next line that opens a "## " or "### " heading.
 * @param {string} doc
 * @returns {{ name: string, tail: string, body: string[] }[]}
 */
const recordsOf = (doc) => {
  /** @type {{ name: string, tail: string, body: string[] }[]} */
  const records = [];
  /** @type {string | null} the fence that is open: its marker character and length */
  let fence = null;
  /** @type {{ name: string, tail: string, body: string[] } | null} */
  let current = null;
  for (const line of doc.split('\n')) {
    // A fence closes only with its own marker, at least as long (CommonMark); fenced lines are no record text.
    const f = /^\s*(`{3,}|~{3,})/.exec(line);
    if (fence === null && f) { fence = f[1]; continue; }
    if (fence !== null) {
      if (f && f[1][0] === fence[0] && f[1].length >= fence.length) fence = null;
      continue;
    }
    if (/^##+ /.test(line)) {
      const m = HEADING.exec(line);
      current = m ? { name: m[1], tail: m[2], body: [] } : null;
      if (current) records.push(current);
      continue;
    }
    if (current) current.body.push(line);
  }
  return records;
};

test('every refusal name of REFUSAL_NAMES has one complete admission record of 0.13.0 in docs/lint-admission.md', () => {
  const table = refusalFrame.REFUSAL_NAMES;
  const names = Object.keys(table);
  assert.ok(names.length > 0, 'REFUSAL_NAMES is empty: the table was not read');
  // A checkout on Windows may write the file with CRLF line ends: read as LF.
  const records = recordsOf(fs.readFileSync(DOC, 'utf8').replace(/\r\n/g, '\n'));
  const byName = (/** @type {string} */ name) => records.filter((r) => r.name === name);
  const problems = [];
  for (const name of names) {
    const found = byName(name);
    if (found.length === 0) { problems.push(`${name}: no record (### \`${name}\` — 0.13.0, error ...)`); continue; }
    if (found.length > 1) { problems.push(`${name}: ${found.length} headings, expected exactly one`); continue; }
    const [rec] = found;
    // D45: every refusal of 0.13.0 is an error from the first day, never a warning first.
    if (!/^error \(/.test(rec.tail)) problems.push(`${name}: the heading must read "error (<kind>, <rulings>)" after the version (D45), not "${rec.tail}"`);
    for (let i = 0; i < LABELS.length; i++) {
      const label = `${i + 1}. **${LABELS[i]}**`;
      const at = rec.body.findIndex((l) => l.startsWith(label));
      if (at < 0) { problems.push(`${name}: the numbered item "${label}" is missing`); continue; }
      // The answer runs from the label to the next numbered item (or the end of the record).
      let end = at + 1;
      while (end < rec.body.length && !/^\d\. \*\*/.test(rec.body[end])) end++;
      const answer = [rec.body[at].slice(label.length), ...rec.body.slice(at + 1, end)].join(' ').replace(/\s+/g, ' ').trim();
      if (answer.length < MIN_ANSWER) problems.push(`${name}: the item "${label}" has no answer (${answer.length} characters, at least ${MIN_ANSWER})`);
    }
    // A record that calls itself a stub names a refusal the table does not build yet, and the other way
    // round for the names that are reserved or belong to the Rust runner. (untagged-skip has no message
    // here until unit 13 merges and is neither; it is exempt by that rule, not by name.)
    const stub = /stub/i.test(rec.tail);
    if (stub && table[name].message !== null) {
      problems.push(`${name}: the heading says stub but the table builds this refusal`);
    }
    if (!stub && table[name].message === null && (table[name].reserved || table[name].runner === 'gct')) {
      problems.push(`${name}: the table does not build this refusal, so the heading must say stub`);
    }
  }
  // The other way: a 0.13.0 record for a name the table does not hold (withdrawn or misspelled).
  for (const r of records) {
    if (!(r.name in table) && !RECORD_WITHOUT_TABLE_ENTRY.has(r.name)) {
      problems.push(`${r.name}: a 0.13.0 record for a name that is not in REFUSAL_NAMES`);
    }
  }
  assert.deepStrictEqual(problems, [], `docs/lint-admission.md:\n  ${problems.join('\n  ')}`);
});
