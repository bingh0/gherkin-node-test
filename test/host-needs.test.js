// @ts-check
'use strict';
// Unit 12, stage one: the declaration of a host need, the need tag and the
// refusals that need no run (A2 rows 6, 8, 9, 10, 13, 32, 33; A3).
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const gnt = require('../index.js');
const { need, parseFeature, lintFeature } = gnt;

const text = (/** @type {string} */ tagLine) => `Feature: F\n  ${tagLine}\n  Scenario: S\n    Given a thing\n`;

test('need() is exported and returns a frozen declaration', () => {
  const d = need('sandbox-a', 'These scenarios start a sandbox, and this host cannot make one.', () => true);
  assert.ok(Object.isFrozen(d));
  assert.strictEqual(d[Symbol.for('gherkin-node-test.need')], true);
});

test('a near-miss of a need tag is a parser refusal under its rule name', () => {
  assert.throws(() => parseFeature(text('@need:sandbox'), 'x.feature'),
    (e) => e instanceof gnt.GherkinSyntaxError && e.rule === 'near-miss-need-tag' && e.line === 2);
});

test('the lint reports the same refusal at the same place, once', () => {
  const f = lintFeature(text('@need:sandbox'), 'x.feature');
  assert.strictEqual(f.length, 1);
  assert.strictEqual(f[0].rule, 'near-miss-need-tag');
  assert.strictEqual(f[0].line, 2);
  assert.ok(!f[0].message.startsWith('x.feature'), f[0].message);
});

const fs = require('node:fs');

/** @param {string} dir @returns {string[]} */
function featureFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((d) => d.isFile() && d.name.endsWith('.feature') && !d.parentPath.includes('node_modules'))
    .map((d) => path.join(d.parentPath, d.name));
}

test('D112 census: no feature file of this repository is refused by a need rule, and every one of them parses', () => {
  const root = path.join(__dirname, '..');
  const files = [...featureFiles(path.join(root, 'features')), ...featureFiles(path.join(root, 'scope', '0.13', 'features')),
    // The scratch folder is not walked at all: other tests make and remove
    // folders there while this one runs (the gate of unit 12).
    ...fs.readdirSync(path.join(root, 'fixtures'), { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== '.manifest-out').flatMap((d) => featureFiles(path.join(root, 'fixtures', d.name)))];
  assert.ok(files.length > 30, `found ${files.length} feature files`);
  for (const f of files) {
    const findings = lintFeature(fs.readFileSync(f, 'utf8'), f);
    assert.ok(!findings.some((x) => x.rule === 'near-miss-need-tag'), `${f}: ${JSON.stringify(findings)}`);
  }
});

test('the parser records every tag word with its line, in file order', () => {
  const p = parseFeature('@a @b\nFeature: F\n  @c\n  @d @e\n  Scenario: S\n    Given a\n', 'x.feature');
  assert.deepStrictEqual(p.tagLines, [['@a', 1], ['@b', 1], ['@c', 3], ['@d', 4], ['@e', 4]].map(([tag, line]) => ({ tag, line })));
});

test('what an ordinary project writes is not a near-miss: tags that begin like a need tag without a mark, and words of a narrative', () => {
  for (const line of ['@needs-review', '@needed', '@needsx:y', '@neediness', '@smoke @needs-sandbox', '@needs:sandbox @needs:other-1']) {
    assert.doesNotThrow(() => parseFeature(text(line), 'x.feature'), line);
  }
  // a line that does not begin with @ is not a tag line (it is narrative, as before)
  assert.doesNotThrow(() => parseFeature('Feature: F\n  needs:sandbox\n  Scenario: S\n    Given a\n', 'x.feature'));
});

test('the five marks, each letter case, a bare tag, and a word on a line that holds a need tag are near-misses; the first word in line order is named', () => {
  for (const [line, part] of /** @type {[string, string][]} */ ([
    ['@needs:', '@needs:'], ['@needs=x', '@needs=x'], ['@needs(x)', '@needs(x)'], ['@needs/x', '@needs/x'], ['@needs.x', '@needs.x'],
    ['@NEED:x', '@NEED:x'], ['@Needs=x', '@Needs=x'], ['@NEEDS', '@NEEDS'], ['@need', '@need'],
    ['@needs:ok bad', 'bad'], ['@needs:ok bad @needs=y', 'bad'], ['@needs=y bad @needs:ok', '@needs=y'], ['@a needs:x', 'needs:x'], ['@a need:x', 'need:x'],
  ])) {
    assert.throws(() => parseFeature(text(line), 'x.feature'), (e) => e.rule === 'near-miss-need-tag' && (e.near.tag ?? e.near.word) === part
      && e.message.startsWith('x.feature:2: error[near-miss-need-tag]: '), line);
  }
});

test('need(): the same declaration seen twice (a module loaded twice, a moved line, a shared factory) is one declaration', () => {
  const make = (/** @type {string} */ n) => need(n, 'Two words here', () => true);
  const a = make('registry-same');
  const b = make('registry-same');
  assert.strictEqual(a.name, b.name);
  assert.strictEqual(a.answer, true);
  // a check that answers no keeps its answer
  assert.strictEqual(need('registry-no', 'Two words here', () => false).answer, false);
});

test('need(): a declaration carries the brand of Symbol.for, so a second copy of the package accepts it', () => {
  const d = /** @type {any} */ (need('registry-brand', 'Two words here', () => true));
  assert.deepStrictEqual(Object.getOwnPropertySymbols(d), [Symbol.for('gherkin-node-test.need')]);
  const registry = /** @type {any} */ (globalThis)[Symbol.for('gherkin-node-test.need-registry')];
  assert.ok(registry instanceof Map && registry.has('registry-brand'));
});
