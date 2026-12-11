// @ts-check
'use strict';
// test/whole-sentence.test.js — the whole-sentence rule at definition (D4, D5, D7, D54)
// and which refusal a pattern meets first when it also carries a stateful flag (D8).
// The scenarios of scope/0.13/features/whole-sentence-patterns.feature are bound in
// test/steps/whole-sentence-patterns.steps.js; this file pins what they do not read:
// every shape of the check, the exact messages, and that each shown fix is accepted.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');
const { StepRegistry, bindRunner } = require('../index');
const { NODE_TEST } = require('../fixtures/child-env');

const ROOT = path.join(__dirname, '..');
const SELF = fs.readFileSync(__filename, 'utf8').split('\n');

/** This file's path as a refusal names it, at the line holding `marker`. */
function placeOf(/** @type {string} */ marker) {
  const line = SELF.findIndex((l) => l.includes(marker) && !l.includes('placeOf(')) + 1;
  assert.ok(line > 0, marker);
  return `${path.relative(process.cwd(), __filename).split(path.sep).join('/')}:${line}`;
}

/** A method-form stub runner. */
function stub() {
  /** @type {{ title: string, fn: () => any }[]} */
  const bodies = [];
  const t = /** @type {any} */ ((/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
  t.skip = () => {};
  t.todo = () => {};
  return { t, bodies };
}

/**
 * Run `definer` through runFeatures on a stub, the way a test file does; return
 * the refusal's message after showing it (a refusal once raised must be shown
 * or the process would end red), and what the definer's registry holds.
 * @param {(reg: StepRegistry) => void} definer
 * @returns {Promise<{ message: string, name: string, bound: number }>}
 */
async function refusedWith(definer) {
  const { t, bodies } = stub();
  /** @type {any} */
  let raised = null;
  let bound = -1;
  assert.throws(() => bindRunner(t).runFeatures(path.join(ROOT, 'fixtures', 'refusal', 'counter'), {
    counter: (reg) => { try { definer(reg); } finally { bound = reg.steps.length; } },
  }), (e) => { raised = e; return true; });
  await assert.rejects(async () => bodies[0].fn(), (e) => e === raised);
  return { message: raised.message, name: bodies[0].title, bound };
}

const TAIL = ' The pattern may still be correct; it is refused because the check reads how a pattern is written, never what it means.';

test('whole-sentence form, accepted: anchors at both ends, bars inside groups, flags that are not m, g or y', () => {
  const reg = new StepRegistry();
  for (const re of [/^the counter is (\d+)$/, /^I (add|subtract) (\d+)$/, /^the counter is (\d+)$/i, /^a$/su,
    /^.*$/, /^[$]$/, /^a\\$/, /^[]]$/, /^[^]$/, /^(a)\1$/, /^(?<n>a)\k<n>$/, /^(?:a|b)$/, /^a(?=b|c)$/,
    /^a\|b$/, /^[|]$/, /^$/, /^[a$]$/, /^\^a$/, /^(?:)$/d]) {
    reg.define(re, () => {});
  }
  reg.define(/^[[a-z]--[b]]$/v, () => {});
  assert.strictEqual(reg.steps.length, 20);
});

test('an exact string is accepted as it is, whatever it holds', () => {
  const reg = new StepRegistry();
  for (const s of ['the counter is reset', 'a|b', '^a', 'a$', '(a', '[a', '']) reg.define(s, () => {});
  assert.strictEqual(reg.steps.length, 7);
  assert.ok(reg.find('^a') && reg.find('a|b') && reg.find('') && !reg.find('a|bc'));
});

test('a pattern and the same pattern plus an ending each run their own step code, with no collision (D7)', () => {
  const reg = new StepRegistry();
  /** @type {string[]} */
  const ran = [];
  reg.define(/^the pairing fails$/, () => { ran.push('first'); });
  reg.define(/^the pairing fails with the reason (.+)$/, () => { ran.push('second'); });
  reg.find('the pairing fails')?.fn({});
  reg.find('the pairing fails with the reason timeout')?.fn({});
  assert.deepStrictEqual(ran, ['first', 'second']);
});

test('a regular expression from another realm is checked as any other', async () => {
  const r = await refusedWith((reg) => { reg.define(vm.runInNewContext('/a counter at (\\d+)$/'), () => {}); }); // marker: realm
  assert.strictEqual(r.message, `${placeOf('marker: realm')}: error[whole-sentence]: the pattern /a counter at (\\d+)$/ `
    + `is not written in the whole-sentence form: it does not start with ^. Write it as /^a counter at (\\d+)$/.${TAIL}`);
});

test('no ^ at the start: refused when defined, naming the pattern, the fault, the accepted form; nothing bound', async () => {
  const r = await refusedWith((reg) => { reg.define(/the counter is (\d+)$/, () => {}); }); // marker: nocaret
  assert.strictEqual(r.name, 'refused: whole-sentence');
  assert.strictEqual(r.bound, 0);
  assert.strictEqual(r.message, `${placeOf('marker: nocaret')}: error[whole-sentence]: the pattern /the counter is (\\d+)$/ `
    + `is not written in the whole-sentence form: it does not start with ^. Write it as /^the counter is (\\d+)$/.${TAIL}`);
});

test('no $ at the end: refused', async () => {
  const r = await refusedWith((reg) => { reg.define(/^the counter is (\d+)/, () => {}); }); // marker: nodollar
  assert.strictEqual(r.bound, 0);
  assert.strictEqual(r.message, `${placeOf('marker: nodollar')}: error[whole-sentence]: the pattern /^the counter is (\\d+)/ `
    + `is not written in the whole-sentence form: it does not end with $. Write it as /^the counter is (\\d+)$/.${TAIL}`);
});

test('the multi-line flag: refused, and the accepted form drops it', async () => {
  const r = await refusedWith((reg) => { reg.define(/^the counter is (\d+)$/mi, () => {}); }); // marker: multiline
  assert.strictEqual(r.bound, 0);
  assert.strictEqual(r.message, `${placeOf('marker: multiline')}: error[whole-sentence]: the pattern /^the counter is (\\d+)$/im `
    + `is not written in the whole-sentence form: it has the multi-line flag. Write it as /^the counter is (\\d+)$/i.${TAIL}`);
});

test('a bar outside every group: refused, and the accepted form wraps the alternatives in a group', async () => {
  const r = await refusedWith((reg) => { reg.define(/^I add (\d+)|I subtract (\d+)$/, () => {}); }); // marker: bar
  assert.strictEqual(r.bound, 0);
  assert.strictEqual(r.message, `${placeOf('marker: bar')}: error[whole-sentence]: the pattern /^I add (\\d+)|I subtract (\\d+)$/ `
    + `is not written in the whole-sentence form: it has a bar outside every group. `
    + `Write it as /^(?:I add (\\d+)|I subtract (\\d+))$/.${TAIL}`);
});

test('every fault is named, in the order of the template, and one shown form fixes them all', async () => {
  const r = await refusedWith((reg) => { reg.define(/I add (\d+)|I subtract (\d+)/m, () => {}); }); // marker: all
  assert.strictEqual(r.message, `${placeOf('marker: all')}: error[whole-sentence]: the pattern /I add (\\d+)|I subtract (\\d+)/m `
    + 'is not written in the whole-sentence form: it does not start with ^, it does not end with $, it has a bar '
    + 'outside every group and it has the multi-line flag. '
    + `Write it as /^(?:I add (\\d+)|I subtract (\\d+))$/.${TAIL}`);
  const two = await refusedWith((reg) => { reg.define(/a/, () => {}); });
  assert.ok(two.message.includes('it does not start with ^ and it does not end with $.'), two.message);
});

test('the check reads how a pattern is written: an escaped ^ or $, or one inside a class, does not count as an anchor', async () => {
  const cases = /** @type {[RegExp, string][]} */ ([
    [/\^a$/, 'it does not start with ^'],
    [/^a\$/, 'it does not end with $'],
    [/[^]a$/, 'it does not start with ^'],
    [/^a[$]/, 'it does not end with $'],
    [/^a$\n/, 'it does not end with $'],
    [/^(a$)/, 'it does not end with $'],
    [/(^a$)/, 'it does not start with ^ and it does not end with $'],
    [/^a$|^b$/, 'it has a bar outside every group'],
    [/^a(?:b|c$)/, 'it does not end with $'],
  ]);
  for (const [re, said] of cases) {
    const r = await refusedWith((reg) => { reg.define(re, () => {}); });
    assert.ok(r.message.includes(`whole-sentence form: ${said}. `), `${re}: ${r.message}`);
    assert.strictEqual(r.bound, 0, String(re));
  }
});

/** The accepted form a whole-sentence refusal shows, built back into a pattern. @param {string} message */
function shownForm(message) {
  const m = message.match(/ Write it as \/(.*?)\/([a-z]*)\. The pattern (?:may|begins)/s);
  assert.ok(m, message);
  return new RegExp(m[1], m[2]);
}

test('the accepted form each refusal shows is itself accepted, whatever the pattern lacked', async () => {
  const patterns = [/a/, /^a/, /a$/, /^a|b$/, /a|b/, /^a$/m, /a/m, /a|b/m, /^(a|b)/, /\^a/, /a\$/, /[$]/, /a/gi, /^a/y, /a$/gy,
    /^a$/mg, /(a|b)|c/, /^a$|^b$/, /a(?<n>b)\k<n>/, /^[a|b]/, /\|/, /(?:)/];
  for (const re of patterns) {
    const r = await refusedWith((reg) => { reg.define(re, () => {}); });
    assert.strictEqual(r.name, 'refused: whole-sentence', String(re));
    const form = shownForm(r.message);
    assert.doesNotMatch(form.flags, /[gym]/, `${re}: the shown form carries no flag that is refused`);
    const reg = new StepRegistry();
    assert.doesNotThrow(() => reg.define(form, () => {}), `${re} shown as ${form}`);
    assert.strictEqual(reg.steps.length, 1);
  }
});

const G_DOES = 'which makes a match return only the matched text and none of its groups, so a step that captures values is called without them';
const Y_DOES = 'which makes each match start where the last one stopped, so one sentence can match once and fail the next time';

test('which refusal comes first (D8 and D5): the whole-sentence form, so a stateful flag never hides it', async () => {
  const both = await refusedWith((reg) => { reg.define(/the counter is (\d+)/g, () => {}); }); // marker: both
  assert.strictEqual(both.name, 'refused: whole-sentence');
  assert.strictEqual(both.bound, 0);
  assert.strictEqual(both.message, `${placeOf('marker: both')}: error[whole-sentence]: the pattern /the counter is (\\d+)/g `
    + 'is not written in the whole-sentence form: it does not start with ^ and it does not end with $. '
    + `It also carries the global flag g, ${G_DOES}. The accepted form shown leaves the flag out. `
    + `Write it as /^the counter is (\\d+)$/.${TAIL}`);
  const sticky = await refusedWith((reg) => { reg.define(/a|b/y, () => {}); });
  assert.ok(sticky.message.includes(` It also carries the sticky flag y, ${Y_DOES}. The accepted form shown leaves the flag out. Write it as `),
    sticky.message);
  const gy = await refusedWith((reg) => { reg.define(/a/gy, () => {}); });
  assert.ok(gy.message.includes(' It also carries the global flag g and the sticky flag y. With g, a match returns only the matched '
    + 'text and none of its groups, so a step that captures values is called without them; y alone would make each match '
    + 'start where the last one stopped, so one sentence could match once and fail the next time. '
    + 'The accepted form shown leaves both flags out. Write it as '), gy.message);
  // The form each shows passes both checks: it is accepted as it stands.
  for (const r of [both, sticky, gy]) {
    const reg = new StepRegistry();
    reg.define(shownForm(r.message), () => {});
    assert.strictEqual(reg.steps.length, 1);
  }
});

test('a whole-sentence pattern with a stateful flag meets the flag refusal, and its fix is accepted', async () => {
  for (const re of [/^the counter is (\d+)$/g, /^I (add|sub) (\d+)$/iy, /^a$/gy, /^a$/dgs]) {
    const r = await refusedWith((reg) => { reg.define(re, () => {}); });
    assert.strictEqual(r.name, 'refused: stateful-flag', String(re));
    const fix = r.message.match(/Remove the flags?: \/(.*)\/([a-z]*)\.$/s);
    assert.ok(fix, r.message);
    const reg = new StepRegistry();
    reg.define(new RegExp(fix[1], fix[2]), () => {});
    assert.strictEqual(reg.steps.length, 1);
  }
});

test('the stateful-flag message shows an accepted form even when built for a pattern that also lacks the whole-sentence form', () => {
  const { refusalText } = require('../index').refusalFrame;
  assert.strictEqual(refusalText('stateful-flag', null, { pattern: /a|b/g }),
    'error[stateful-flag]: the pattern /a|b/g carries the global flag g, which makes a match return only the matched '
    + 'text and none of its groups, so a step that captures values is called without them. '
    + 'Remove the flag: /^(?:a|b)$/. The place of this definition could not be found.');
});

// --- fix round 1 ------------------------------------------------------------------

test('what the registry matches with is what the check read: objects that misreport themselves (F1, F2)', async () => {
  const forwarding = (/** @type {Record<string, unknown>} */ lies) => new Proxy(/a/, {
    get: (o, k) => {
      if (typeof k === 'string' && k in lies) { const v = lies[k]; if (v instanceof Error) throw v; return v; }
      const v = Reflect.get(o, k);
      return typeof v === 'function' ? v.bind(o) : v;
    },
  });
  // A source that cannot be read, and a Proxy with no way to read it, fail at definition.
  // D166: a named refusal (unreadable-pattern), no longer a bare TypeError; refusedWith shows it.
  for (const p of [forwarding({ source: new Error('no') }), new Proxy(/a/, {})]) {
    const { message, bound } = await refusedWith((reg) => reg.define(p, () => {}));
    assert.match(message, /: error\[unreadable-pattern\]: the pattern looks like a regular expression, but its source and flags cannot be read\./);
    assert.strictEqual(bound, 0);
  }
  // An object that says '^a$' and matches 'a': matched as what it says, never as what it is.
  const lying = forwarding({ source: '^a$' });
  class Other extends RegExp { exec(/** @type {string} */ s) { return /a/.exec(s); } }
  for (const p of [lying, new Other('^a$')]) {
    const reg = new StepRegistry();
    reg.define(p, () => {});
    assert.strictEqual(reg.find('xax'), null, 'binds no part of a sentence');
    assert.ok(reg.find('a'));
    const stored = reg.steps[0].re;
    assert.strictEqual(Object.getPrototypeOf(stored), RegExp.prototype);
    assert.notStrictEqual(stored, p);
    assert.strictEqual(String(stored), '/^a$/');
  }
  // A lie that is not a whole sentence is refused on what it says.
  const liar = await refusedWith((reg) => { reg.define(forwarding({ source: 'a' }), () => {}); });
  assert.ok(liar.message.includes('error[whole-sentence]: the pattern /a/ '), liar.message);
});

// Inline modifier groups are ES2025 syntax: an engine without them cannot make such a pattern at
// all, so there is nothing to check there (Node 22 ships V8 12.4, before them). Patterns are made
// with new RegExp so that this file parses everywhere.
const MODIFIERS = (() => { try { new RegExp('(?i:a)'); return true; } catch { return false; } })();
const skipNoModifiers = MODIFIERS ? false : 'this engine has no inline modifier groups, so no such pattern can exist';

test('an inline modifier that turns the multi-line flag on is the multi-line flag, written inside the pattern (F6)', { skip: skipNoModifiers }, async () => {
  const re = new RegExp('^(?m:the counter is (\\d+))$');
  const r = await refusedWith((reg) => { reg.define(re, () => {}); }); // marker: inline-m
  assert.strictEqual(r.bound, 0);
  assert.strictEqual(r.message, `${placeOf('marker: inline-m')}: error[whole-sentence]: the pattern /^(?m:the counter is (\\d+))$/ `
    + 'is not written in the whole-sentence form: it has the multi-line flag, written inside the pattern as a modifier group such as (?m:...). '
    + `Write it as /^(?:the counter is (\\d+))$/.${TAIL}`);
  const reg = new StepRegistry();
  for (const src of ['^(?-m:a)$', '^(?i:a)$', '^(?s:a)$', '^(?i-s:a)$', '^(?:a)$', '^(?<=x)a$', '^\\(?m:a$']) reg.define(new RegExp(src), () => {});
  assert.strictEqual(reg.steps.length, 7);
});

test('every shape of inline modifier group that turns m on shows a form that is accepted (second read, a)', { skip: skipNoModifiers }, async () => {
  const cases = [
    ['^(?m:a)$', '^(?:a)$'], ['^(?im:a)$', '^(?i:a)$'], ['^(?m-i:a)$', '^(?-i:a)$'], ['^(?m-:a)$', '^(?:a)$'],
    ['^(?im-:a)$', '^(?i:a)$'], ['^(?ms-i:a)$', '^(?s-i:a)$'], ['^a(?m-s:b)$', '^a(?-s:b)$'],
    ['^(?m:(?m:a))$', '^(?:(?:a))$'], ['^(?i:(?m:a))$', '^(?i:(?:a))$'], ['^(?s-i:a)(?m:b)$', '^(?s-i:a)(?:b)$'],
    ['(?m:a)|b', '^(?:(?:a)|b)$'], ['^(?m:a)', '^(?:a)$'],
  ];
  for (const [src, form] of cases) {
    const r = await refusedWith((reg) => { reg.define(new RegExp(src), () => {}); });
    assert.ok(r.message.includes(`Write it as /${form}/.`), `${src}: ${r.message}`);
    assert.doesNotThrow(() => new StepRegistry().define(shownForm(r.message), () => {}), `${src} shown as ${form}`);
  }
  // A modifier group that is only text, in a class or escaped, is not a modifier group.
  const reg = new StepRegistry();
  for (const src of ['^[(?m:]a$', '^\\(?m:a$', '^(?-m:a)$', '^(?i-m:a)$']) reg.define(new RegExp(src), () => {});
  assert.strictEqual(reg.steps.length, 4);
});

test('both the multi-line flag and an inline group: one fault, and the shown form has neither', { skip: skipNoModifiers }, async () => {
  const r = await refusedWith((reg) => { reg.define(new RegExp('^(?m:a)$', 'm'), () => {}); });
  assert.ok(r.message.includes('whole-sentence form: it has the multi-line flag. Write it as /^(?:a)$/.'), r.message);
});

// A body that begins with a lookbehind or \B looks at text before the sentence. Whether the same
// pattern still binds once ^ is put in front depends on what the pattern means (the check never
// decides that), so the form is shown all the same, with one sentence that is true in every case.
const LOOK = (/** @type {string} */ what) => ` The pattern begins with ${what}, which looks at the text before it; `
  + 'in the form shown nothing comes before it, so check that the form still matches what you meant.';

test('the form is shown for every pattern, and a leading lookbehind or \\B adds a sentence that is true whether or not it still binds (second read, b, c)', async () => {
  const cases = /** @type {[RegExp, string, string, string[], string[]][]} */ ([
    // pattern, form, what it begins with, sentences the form binds, sentences it does not
    [/^(?<!x)a/, '/^(?<!x)a$/', 'a lookbehind', ['a'], ['xa']],
    [/(?<=^| )a$/, '/^(?<=^| )a$/', 'a lookbehind', ['a'], ['xa']],
    [/(?<=x)a|b/, '/^(?:(?<=x)a|b)$/', 'a lookbehind', ['b'], ['xa']],
    [/(?<=x)a$/, '/^(?<=x)a$/', 'a lookbehind', [], ['a', 'xa']],
    [/\B-5$/, '/^\\B-5$/', '\\B', ['-5'], ['5']],
    [/\Ba$/, '/^\\Ba$/', '\\B', [], ['a']],
    [/^(?<=x)a$/m, '/^(?<=x)a$/', 'a lookbehind', [], ['a']],
  ]);
  for (const [re, form, what, yes, no] of cases) {
    const r = await refusedWith((reg) => { reg.define(re, () => {}); });
    assert.ok(r.message.includes(` Write it as ${form}.${LOOK(what)}${TAIL}`), `${re}: ${r.message}`);
    assert.ok(!r.message.includes('could never match') && !r.message.includes('No accepted form'), r.message);
    assert.ok(!r.message.includes('with ^ and $ added'), r.message);
    const reg = new StepRegistry();
    reg.define(shownForm(r.message), () => {});
    for (const t of yes) assert.ok(reg.find(t), `${form} binds "${t}"`);
    for (const t of no) assert.strictEqual(reg.find(t), null, `${form} does not bind "${t}"`);
  }
  // No sentence for a lookahead, \b, or a lookbehind that is not first.
  for (const re of [/(?=a)a$/, /\ba$/, /a(?<=a)$/, /(?:(?<=x)a)$/]) {
    const r = await refusedWith((reg) => { reg.define(re, () => {}); });
    assert.ok(!r.message.includes('looks at the text before it'), r.message);
  }
});

test('a pattern with a leading lookbehind and a stateful flag: one consistent message (second read, d)', async () => {
  const r = await refusedWith((reg) => { reg.define(/(?<=x)a/g, () => {}); });
  assert.ok(r.message.includes(`${G_DOES}. The accepted form shown leaves the flag out. Write it as /^(?<=x)a$/.${LOOK('a lookbehind')}${TAIL}`), r.message);
  assert.ok(!r.message.includes('No accepted form'), r.message);
});

test('what a flag does is true for every pattern the sentence is printed for (second read, e)', () => {
  // as the runner matches: text.match(re), the step gets m.slice(1)
  const args = (/** @type {RegExp} */ re, /** @type {string} */ text) => (text.match(re) ?? []).slice(1);
  // g: only the matched text, none of its groups: a pattern that captures loses its values ...
  assert.deepStrictEqual(args(/^the counter is (\d+)$/g, 'the counter is 5'), []);
  assert.deepStrictEqual(args(/^the counter is (\d+)$/, 'the counter is 5'), ['5']);
  // ... for a pattern that is not whole-sentence the match is not the whole sentence ...
  assert.deepStrictEqual('the counter is 5 today'.match(/the counter is (\d+)/g), ['the counter is 5']);
  // ... and for one with no group there is nothing to lose, so the sentence says "a step that captures values".
  assert.deepStrictEqual(args(/^the counter is reset$/g, 'the counter is reset'), args(/^the counter is reset$/, 'the counter is reset'));
  // y: the match starts where the last one stopped
  const y = /^a$/y;
  assert.ok('a'.match(y));
  assert.strictEqual('a'.match(y), null);
  const { refusalText } = require('../index').refusalFrame;
  for (const [re, said] of /** @type {[RegExp, string][]} */ ([[/foo/g, G_DOES], [/^the counter is reset$/g, G_DOES], [/^a$/y, Y_DOES]])) {
    const text = refusalText('whole-sentence', null, { pattern: re }) + refusalText('stateful-flag', null, { pattern: re });
    assert.ok(text.includes(said), text);
    assert.ok(!text.includes('the whole sentence and none'), text);
  }
});

test('a Proxy that reports a source with an unescaped slash shows a form that is a valid literal (second read)', async () => {
  const p = new Proxy(/x/, { get: (o, k) => (k === 'source' ? 'a/b' : k === 'flags' ? '' : Reflect.get(o, k)) });
  const r = await refusedWith((reg) => { reg.define(p, () => {}); });
  assert.ok(r.message.includes('the pattern /a\\/b/ '), r.message);
  assert.ok(r.message.includes('Write it as /^a\\/b$/.'), r.message);
  new StepRegistry().define(shownForm(r.message), () => {});
});

test('the registry cannot be given a pattern except through define (second read, i)', () => {
  const reg = new StepRegistry().define(/^a$/, () => {});
  assert.throws(() => /** @type {any} */ (reg.steps).push({ re: /the counter is (\d+)/, fn: () => {} }), TypeError);
  assert.throws(() => { /** @type {any} */ (reg).steps = []; }, TypeError);
  assert.throws(() => { /** @type {any} */ (reg.steps[0]).re = /a/; }, TypeError);
  assert.strictEqual(reg.steps.length, 1);
  reg.define(/^b$/, () => {});
  assert.strictEqual(reg.steps.length, 2);
  assert.ok(reg.find('b') && reg.find('a') && !reg.find('ab'));
});

test('step snippets the runner suggests are in the whole-sentence form and accepted, for every kind of sentence (second read, g)', () => {
  const { buildSnippet } = require('../index');
  const texts = ['the counter is 5', 'the price is 3.50', 'I say "hello world" twice', 'a | b $5 /tmp/x', 'it costs $5 (maybe)', 'back\\slash and ^caret$',
    'a [b] {c} d*e+f?', '', 'ünï "çödé" 12', 'a "quoted | bar" and "another"', '"', 'tab\there', 'x - y -- z', '1.2.3 and 4'];
  for (const t of texts) {
    const reg = new StepRegistry();
    new Function('reg', buildSnippet(t))(reg);
    assert.strictEqual(reg.steps.length, 1, t);
    assert.ok(reg.find(t), `the suggestion for ${JSON.stringify(t)} binds it`);
    assert.strictEqual(reg.find(`${t} extra`), null, t);
  }
});

test('the whole-sentence refusal with no place found says so (D119)', () => {
  const { refusalText } = require('../index').refusalFrame;
  assert.ok(refusalText('whole-sentence', null, { pattern: /a/ }).endsWith(`${TAIL} The place of this definition could not be found.`));
  assert.ok(refusalText('whole-sentence', null, { pattern: /a/ }).startsWith('error[whole-sentence]: the pattern /a/ '));
});

test('D71, the whole-sentence row: the steps before the release notes pass with the outline\'s own step code', async () => {
  const { parseFeature, executeSteps } = require('../index');
  const file = path.join(ROOT, 'scope', '0.13', 'features', 'how-a-refusal-arrives.feature');
  const parsed = parseFeature(fs.readFileSync(file, 'utf8'), file);
  const row = parsed.scenarios.find((s) => s.name.startsWith('A refusal added in 0.13.0 carries its short fixed name: a pattern not written in the whole-sentence form ['));
  assert.ok(row);
  const last = row.steps[row.steps.length - 1];
  assert.strictEqual(last.text, 'a reader of the upgrade section of the release notes finds that same name beside that refusal');
  const reg = new StepRegistry();
  require('./steps/how-a-refusal-arrives.steps')(reg);
  assert.strictEqual(reg.find(last.text), null, 'the release-notes step is not bound');
  const world = await executeSteps([...parsed.background, ...row.steps.slice(0, -1)], reg, /** @type {any} */ ({}));
  assert.ok(world.failures.includes('error[whole-sentence]: '), world.failures);
});

// --- a refusal of a whole-sentence fault, delivered by a real run (D9, D119) ---------------------

test('a whole-sentence refusal at load is red on this runtime, with its name and the line of the definition', () => {
  const { spawnSync } = require('node:child_process');
  const isBun = !!process.versions.bun;
  const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);
  const rel = 'fixtures/refusal/cases/whole-sentence.fixture.js';
  const file = path.join(ROOT, rel);
  const line = fs.readFileSync(file, 'utf8').split('\n').findIndex((l) => l.includes('reg.define(/the counter is (\\d+)$/')) + 1;
  assert.ok(line > 0);
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const args = isDeno ? ['test', '--no-check', '--allow-read', file] : isBun ? ['test', file] : [...NODE_TEST, file];
  const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', env });
  const out = r.stdout + r.stderr;
  assert.ok(typeof r.status === 'number' && r.status !== 0, out);
  assert.ok(out.includes(`${rel}:${line}: error[whole-sentence]: the pattern /the counter is (\\d+)$/ is not written in the whole-sentence form: it does not start with ^.`), out);
  assert.ok(!out.includes('gnt-fixture: the test file loaded past the runFeatures call'), out);
});

test('a v-flag class nested in a class keeps a bar inside \\q{...} out of the top level (F7)', () => {
  const reg = new StepRegistry();
  reg.define(/^[[a]\q{x|y}]$/v, () => {});
  assert.ok(reg.find('x') && reg.find('y') && reg.find('a'));
  assert.strictEqual(reg.find('xa'), null);
});
