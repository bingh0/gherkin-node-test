// @ts-check
'use strict';
// test/tag-line.test.js -- unit 37 of 0.13.0, part B (D195): a line of a
// feature file that begins with `@` holds only tags. A word with no `@` on it
// refuses the file; a `#` that begins a word after a tag begins a comment.
// The Deno gap (E6) is pinned in test/gaps-deno.test.js.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { parseFeature, lintFeature, GherkinSyntaxError } = require('../index');
const { ROOT, runCase } = require('../fixtures/needs/spawn');

const LIMIT = { timeout: 280000 };
const DENO_SKIP = spawnSync('deno', ['--version'], { encoding: 'utf8' }).status !== 0 && 'deno not available';

/** A feature of one scenario with `line` as its tag line (line 2 of the file). @param {string} line */
const text = (line) => `Feature: F\n  ${line}\n  Scenario: first\n    Given a\n`;

/** The words of the refusal, one text in both runners (D195). @param {string} word */
const WORDS = (word) => `the word ${word} on this tag line is not a tag \u2014 a line that begins with @ holds only tags, each with its own @; begin a line of prose with another word`;

/** Accepted: the line, and the tags the scenario then carries. @type {[string, string[]][]} */
const ACCEPTED = [
  ['@smoke # @skip was here once', ['@smoke']],
  ['@smoke # a note', ['@smoke']],
  ['@smoke #a note', ['@smoke']],
  ['@smoke   # aligned', ['@smoke']],
  ['@smoke\t# a note', ['@smoke']],
  ['@smoke #', ['@smoke']],
  ['@smoke # one # two', ['@smoke']],
  ['@issue#123', ['@issue#123']],
  ['@smoke#note', ['@smoke#note']],
  ['@smoke @b#c # d', ['@smoke', '@b#c']],
  ['@needs:sandbox # wants docker', ['@needs:sandbox']],
  ['@smoke # @Skip was here', ['@smoke']],
  ['@smoke # needs: docker', ['@smoke']],
  ['@smoke # @needs=y', ['@smoke']],
  // declared: these still run the scenario (E27, 0.14)
  ['@skip, @slow', ['@skip,', '@slow']],
  ['@skip,@slow', ['@skip,@slow']],
  ['@skip#42', ['@skip#42']],
  // declared, older than the unit: an @ inside a word is part of the one tag, and `@` alone passes (second review, F5)
  ['@a@skip', ['@a@skip']],
  ['@a@needs:net', ['@a@needs:net']],
  ['@smoke @', ['@smoke', '@']],
];

/** Refused by the plain refusal: the line and the word it names, the first. @type {[string, string][]} */
const REFUSED = [
  ['@skip marks a scenario that is not run', 'marks'],
  ['@smoke prose', 'prose'],
  ['@smoke one two', 'one'],
  ['@a @b prose @c other', 'prose'],
  ['@smoke -- a note', '--'],
  ['@smoke // a note', '//'],
  ['@smoke prose # a note', 'prose'],
  ['@smoke# note', 'note'],
  ['@smoke @x#1 y', 'y'],
];

/** The lines of D190's trigger that need no declared need, and the part each names. @type {[string, string][]} */
const NEED_LINES = [
  ['@need:sandbox', '@need:sandbox'], ['@Needs:sandbox', '@Needs:sandbox'], ['@needs:Sandbox', '@needs:Sandbox'], ['@needs:', '@needs:'],
  ['@needs=x', '@needs=x'], ['@needs(x)', '@needs(x)'], ['@needs/x', '@needs/x'], ['@needs.x', '@needs.x'], ['@needs', '@needs'], ['@need', '@need'],
  ['@needs:sandbox docker', 'docker'], ['@a needs:sandbox', 'needs:sandbox'], ['@a need:sandbox', 'need:sandbox'],
  ['@smoke prose needs:x', 'needs:x'], // the named refusal wins over the plain one, as today
];

for (const [line, tags] of ACCEPTED) {
  test(`D195: ${JSON.stringify(line)} is read as the tags ${tags.join(' ')}, and the lint says nothing of the line`, () => {
    const p = parseFeature(text(line), 'x.feature');
    assert.deepStrictEqual(p.scenarios[0].tags, tags);
    assert.deepStrictEqual(p.tagLines, tags.map((tag) => ({ tag, line: 2 })));
    assert.deepStrictEqual(lintFeature(text(line), 'x.feature').filter((f) => f.line === 2), []);
  });
}

for (const [line, word] of REFUSED) {
  test(`D195: ${JSON.stringify(line)} refuses the file and names "${word}", in the parser and in the lint alike`, () => {
    assert.throws(() => parseFeature(text(line), 'x.feature'), (e) => e instanceof GherkinSyntaxError && e.rule === 'dialect'
      && e.line === 2 && e.message === `x.feature:2: ${WORDS(word)}`);
    assert.deepStrictEqual(lintFeature(text(line), 'x.feature'), [{ rule: 'dialect', severity: 'error', line: 2, message: WORDS(word) }]);
  });
}

for (const [line, part] of NEED_LINES) {
  for (const written of [line, `${line} # wants docker`]) {
    test(`D195: ${JSON.stringify(written)} keeps the refusal near-miss-need-tag, naming "${part}"`, () => {
      assert.throws(() => parseFeature(text(written), 'x.feature'), (e) => e instanceof GherkinSyntaxError && e.rule === 'near-miss-need-tag'
        && (e.near.tag ?? e.near.word) === part && e.message.startsWith('x.feature:2: error[near-miss-need-tag]: '));
      const found = lintFeature(text(written), 'x.feature');
      assert.deepStrictEqual(found.map((f) => [f.rule, f.line]), [['near-miss-need-tag', 2]]);
    });
  }
}

test('D195: a tag line above Feature, a Scenario Outline or Examples is read alike', () => {
  for (const [body, line] of /** @type {[string, number][]} */ ([
    ['@a prose\nFeature: F\n  Scenario: s\n    Given a\n', 1],
    ['Feature: F\n  @a prose\n  Scenario Outline: s\n    Given <x>\n    Examples:\n      | x |\n      | a |\n', 2],
    ['Feature: F\n  Scenario Outline: s\n    Given <x>\n    @a prose\n    Examples:\n      | x |\n      | a |\n', 4],
  ])) {
    assert.throws(() => parseFeature(body, 'x.feature'), (e) => e.message === `x.feature:${line}: ${WORDS('prose')}`, body);
  }
});

// --- Real runs ---------------------------------------------------------------

const MANIFEST = 'm.ndjson';
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const CALL = `runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => {}); } }, { manifest: ${JSON.stringify(MANIFEST)} });\n`;
const two = (/** @type {string} */ line) => ({ 'a.feature': `Feature: A\n  ${line}\n  Scenario: first\n    Given a\n  Scenario: second\n    Given b\n` });

for (const rt of /** @type {const} */ (['Node', 'Bun', 'Deno', 'vitest'])) {
  test(`D195 on ${rt}: a comment after a tag that names @skip parks nothing: both scenarios run`, { ...LIMIT, skip: rt === 'Deno' && DENO_SKIP }, () => {
    const r = runCase(rt, { features: two('@smoke # @skip was here once'), files: { [MANIFEST]: SEED }, body: CALL, read: [MANIFEST] });
    assert.strictEqual(r.status, 0, r.out);
    assert.strictEqual((String(r.read[MANIFEST]).match(/"status":"passed"/g) ?? []).length, 2, `${r.read[MANIFEST]}\n${r.out}`);
  });

  test(`D195 on ${rt}: a line of prose that begins with @skip refuses the file, and nothing from it runs`, { ...LIMIT, skip: rt === 'Deno' && DENO_SKIP }, () => {
    const r = runCase(rt, { features: two('@skip marks a scenario that is not run'), files: { [MANIFEST]: SEED }, body: CALL, read: [MANIFEST] });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.ok(r.out.includes(`a.feature:2: ${WORDS('marks')}`), r.out);
    assert.strictEqual(r.read[MANIFEST], SEED, r.out);
  });
}

// The other doors to the parser: runFeatureFile, and a shard on vitest (`only` is vitest's alone). A shard that does
// not run the file does not parse it, so the shard that runs it is the one that refuses.
test('D195 on Node: runFeatureFile refuses a line of prose that begins with @skip', LIMIT, () => {
  const body = "const { StepRegistry } = require(" + JSON.stringify(path.join(ROOT, 'index.js')) + ");\n"
    + "runFeatureFile(require('node:path').resolve('features/a.feature'), new StepRegistry());\n";
  const r = runCase('Node', { features: two('@skip marks a scenario that is not run'), body });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes(`a.feature:2: ${WORDS('marks')}`), r.out);
});

test('D195 on vitest: the shard that runs the file refuses it, and the run places no manifest', LIMIT, () => {
  const shard = (/** @type {string} */ name) => `runFeatures('features', { ${name}: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => {}); } }, { only: ['${name}'], manifest: '${MANIFEST}' });\n`;
  const features = { ...two('@skip marks a scenario that is not run'), 'b.feature': 'Feature: B\n  Scenario: other\n    Given a\n' };
  const r = runCase('vitest', { features, files: { [MANIFEST]: SEED }, body: '', entries: { sa: shard('a'), sb: shard('b') }, read: [MANIFEST] });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes(`a.feature:2: ${WORDS('marks')}`), r.out);
  assert.strictEqual(r.read[MANIFEST], SEED, r.out);
});

// The two declared-need shapes of D190's trigger are the runner's, after the parser: a comment is cut there too.
test('D195 on Node: in a project that declares the need, @need-sandbox and @host:sandbox are refused with and without a comment, and the same words in a comment are not', LIMIT, () => {
  const body = "runFeatures('features', { a: (r) => { r.define(/^a$/, () => {}); r.define(/^b$/, () => {}); } }, { needs: [need('sandbox', 'This host has no sandbox.', () => true)] });\n";
  for (const tag of ['@need-sandbox', '@host:sandbox']) {
    for (const line of [`@needs:sandbox ${tag}`, `@needs:sandbox ${tag} # a note`]) {
      const r = runCase('Node', { features: two(line), body });
      assert.notStrictEqual(r.status, 0, `${line}:\n${r.out}`);
      assert.ok(r.out.includes('error[near-miss-need-tag]'), `${line}:\n${r.out}`);
    }
    const ok = runCase('Node', { features: two(`@needs:sandbox # ${tag}`), body });
    assert.strictEqual(ok.status, 0, ok.out);
  }
});

// The census (read only): the changed parser over every feature file of this repository.
test('D195 census: no feature file of this repository is refused by the tag-line rule', () => {
  /** @param {string} dir @returns {string[]} */
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((d) => d.isFile() && d.name.endsWith('.feature') && !d.parentPath.includes('node_modules'))
    .map((d) => path.join(d.parentPath, d.name));
  const files = [...walk(path.join(ROOT, 'features')), ...walk(path.join(ROOT, 'scope', '0.13', 'features')),
    ...fs.readdirSync(path.join(ROOT, 'fixtures'), { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== '.manifest-out').flatMap((d) => walk(path.join(ROOT, 'fixtures', d.name)))];
  assert.ok(files.length > 30, `found ${files.length} feature files`);
  const refused = files.filter((f) => lintFeature(fs.readFileSync(f, 'utf8'), f).some((x) => x.message.includes(' on this tag line is not a tag ')));
  assert.deepStrictEqual(refused, []);
});

// --- Declared limits (D195), pinned ------------------------------------------

for (const [what, lines] of /** @type {[string, string][]} */ ([
  ['a line that holds only a tag in the middle of a description parks the scenario below it', 'Feature: A\n  Prose about the tag\n  @skip\n  and more prose.\n  Scenario: first\n    Given a\n  Scenario: second\n    Given b\n'],
])) {
  test(`D195 declared limit on Node: ${what}`, LIMIT, () => {
    const r = runCase('Node', { features: { 'a.feature': lines }, files: { [MANIFEST]: SEED }, body: CALL, read: [MANIFEST] });
    assert.strictEqual(r.status, 0, r.out);
    assert.ok(String(r.read[MANIFEST]).includes('"title":"first","status":"skipped"'), `${r.read[MANIFEST]}\n${r.out}`);
  });
}

test('D195 declared limit on Node: @skip, @slow and @skip#42 are other tags than @skip: the scenario runs', LIMIT, () => {
  for (const line of ['@skip, @slow', '@skip#42']) {
    const r = runCase('Node', { features: two(line), files: { [MANIFEST]: SEED }, body: CALL, read: [MANIFEST] });
    assert.strictEqual(r.status, 0, `${line}:\n${r.out}`);
    assert.strictEqual((String(r.read[MANIFEST]).match(/"status":"passed"/g) ?? []).length, 2, `${line}: ${r.read[MANIFEST]}`);
  }
});
