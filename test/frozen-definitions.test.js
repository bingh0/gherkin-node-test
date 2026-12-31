// @ts-check
'use strict';
// test/frozen-definitions.test.js, D13 and D14: a registry is frozen by its
// first lookup, whoever makes it. `define` after that is refused as
// `late-definition`, binding nothing. The scenarios of
// scope/0.13/features/frozen-definitions.feature are bound in
// test/steps/frozen-definitions.steps.js; this file pins what they do not read:
// every kind of first lookup, the definers of runFeatures, a registry shared
// across calls, the refusal order, and the four runtimes.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { StepRegistry, bindRunner, parseFeature, executeSteps, runFeature, refusalFrame } = require('../index');

const { REFUSAL_NAMES, refusalText } = refusalFrame;
const { showRefusal } = require('./steps/world');
const { NODE_TEST } = require('../fixtures/child-env');

// A refusal raised on a hand-built registry is on record, and the record turns
// the process red unless a run shows it (D148). A test that raised one on
// purpose queues it with `owe` and shows it through a stubbed runFeatures with
// `showOwed`, the way a test file's own run would. Nothing edits the record.
/** @type {unknown[]} */
const owed = [];
/** @param {unknown} e @returns {boolean} */
function owe(e) { owed.push(e); return e instanceof Error; }
async function showOwed() { for (const e of owed.splice(0)) await showRefusal(e); }
const ROOT = path.join(__dirname, '..');
const SELF = fs.readFileSync(__filename, 'utf8').split('\n');

/** This file's `file:line` at the line holding `marker`. @param {string} marker */
function placeOf(marker) {
  const line = SELF.findIndex((l) => l.includes(`// marker: ${marker}`)) + 1;
  assert.ok(line > 0, marker);
  return `${path.relative(process.cwd(), __filename).split(path.sep).join('/')}:${line}`;
}

const SENTENCE = 'The set of definitions is frozen once matching has started. Define every step before the first scenario runs.';

/** The message a late definition of /^the total is (\d+)$/ gets at `place`. @param {string} place */
const lateMessage = (place) => `${place}: error[late-definition]: /^the total is (\\d+)$/ is defined after the runner began looking up sentences. ${SENTENCE}`;

/** A registry with one definition, already looked up the way `how` says. @param {string} how */
function frozenBy(how) {
  const reg = new StepRegistry();
  reg.define(/^I add (\d+)$/, (_w, _n) => {});
  const steps = parseFeature('Feature: f\n  Scenario: s\n    Given I add 3\n').scenarios[0].steps;
  if (how === 'find') reg.find('I add 3');
  else if (how === 'find-miss') reg.find('no such sentence');
  else if (how === 'executeSteps-empty') return executeSteps([], reg, {}).then(() => reg);
  else if (how === 'executeSteps') return executeSteps(steps, reg, {}).then(() => reg);
  else if (how === 'runFeature') runFeature(parseFeature('Feature: f\n  Scenario: s\n    Given I add 3\n', 'f.feature'), reg, () => {});
  else assert.fail(how);
  return Promise.resolve(reg);
}

for (const how of ['find', 'find-miss', 'executeSteps', 'executeSteps-empty', 'runFeature']) {
  test(`D14: a registry is frozen by its first lookup (${how}); a define after it is refused, binding nothing`, async () => {
    const reg = await frozenBy(how);
    const before = reg.steps;
    // A block body: Bun drops the frame of an arrow whose last act is the call (a declared limit of the frame).
    assert.throws(() => { reg.define(/^the total is (\d+)$/, (_w, _n) => {}); }, // marker: late-define
      (e) => { assert.ok(owe(e)); assert.strictEqual(/** @type {Error} */ (e).message, lateMessage(placeOf('late-define'))); return true; });
    assert.deepStrictEqual(reg.steps, before, 'the definitions already checked are unchanged');
    assert.strictEqual(reg.steps.length, 1);
    assert.strictEqual(reg.find('the total is 5'), null, 'nothing was bound');
    assert.ok(reg.find('I add 3'), 'the first definition still binds');
    await showOwed();
  });
}

test('D14: before the first lookup a registry takes definitions, and reading steps is not a lookup', () => {
  const reg = new StepRegistry();
  reg.define(/^a$/, () => {});
  assert.strictEqual(reg.steps.length, 1);
  reg.define(/^b$/, () => {});
  assert.strictEqual(reg.steps.length, 2);
});

test('D14: an exact string is named in double quotes; a pattern as /source/flags', async () => {
  const reg = await frozenBy('find');
  assert.throws(() => reg.define('the total is 5', () => {}), (e) => {
    owe(e);
    assert.match(/** @type {Error} */ (e).message, /error\[late-definition\]: "the total is 5" is defined after the runner began looking up sentences\./);
    return true;
  });
  assert.throws(() => reg.define(/^X (\d+)$/i, (_w, _n) => {}), (e) => {
    owe(e);
    assert.match(/** @type {Error} */ (e).message, /error\[late-definition\]: \/\^X \(\\d\+\)\$\/i is defined after/);
    return true;
  });
  await showOwed();
});

test('D14: the freeze is judged first: a late definition with a faulty pattern or handler meets late-definition', async () => {
  const reg = await frozenBy('find');
  for (const [pattern, fn] of /** @type {[any, any][]} */ ([
    [/^the total is (\d+)/, () => {}], // not whole-sentence
    [/^the total is (\d+)$/g, () => {}], // global flag
    [/^the total is (\d+)$/, (/** @type {any} */ _w, /** @type {any} */ _n = 1) => {}], // default (readable)
    [/^the total is (\d+)$/, (() => {}).bind(null)], // unreadable handler
    [/^the total is (\d+)$/, 5], // not a function
  ])) {
    assert.throws(() => reg.define(pattern, fn), (e) => owe(e) && /error\[late-definition\]: /.test(/** @type {Error} */ (e).message),
      String(pattern));
  }
  assert.strictEqual(reg.steps.length, 1);
  await showOwed();
});

test('D119: where the place cannot be found the refusal says so and names no file and no line', async () => {
  const reg = await frozenBy('find');
  // eval has no file of its own: the frame cannot read a place (as in F6)
  assert.throws(() => eval('reg.define(/^the total is (\\d+)$/, (_w, _n) => {})'), (e) => {
    owe(e);
    const m = /** @type {Error} */ (e).message;
    assert.strictEqual(m, `error[late-definition]: /^the total is (\\d+)$/ is defined after the runner began looking up sentences. ${SENTENCE} The place of this definition could not be found.`);
    return true;
  });
  assert.strictEqual(refusalText('late-definition', null, { pattern: /^a$/, parts: { source: '^a$', flags: '' } }),
    `error[late-definition]: /^a$/ is defined after the runner began looking up sentences. ${SENTENCE} The place of this definition could not be found.`);
  await showOwed();
});

test('D148: no function of refusalFrame is named like a seam that takes a refusal off the record', () => {
  // This proves the names of refusalFrame only. bindRunner(stub).runFeatures can still show an
  // earlier refusal (a declared limit, see the hand-over, question 3 of the second read).
  assert.strictEqual(/** @type {any} */ (refusalFrame).settle, undefined);
  for (const [name, value] of Object.entries(refusalFrame)) {
    if (typeof value === 'function') assert.ok(!/settle|shown|forgive|clear/i.test(name), `${name} must not mark a refusal shown`);
  }
});

test('D119: a pattern that is neither a string nor a regular expression is named "a pattern"', async () => {
  const reg = await frozenBy('find');
  assert.throws(() => { reg.define(/** @type {any} */ (7), () => {}); }, (e) => {
    assert.ok(owe(e));
    assert.match(/** @type {Error} */ (e).message, /error\[late-definition\]: a pattern is defined after the runner began looking up sentences\. The set of definitions is frozen/);
    return true;
  });
  await showOwed();
});

test('D14: runFeatureFile freezes a hand-built registry, as runFeature does', async () => {
  const reg = new StepRegistry();
  reg.define(/^I add (\d+)$/, () => {});
  reg.define(/^the counter is (\d+)$/, () => {});
  const { runFeatureFile } = require('../index');
  runFeatureFile(path.join(ROOT, 'fixtures', 'frozen', 'counter', 'counter.feature'), reg, () => {});
  assert.throws(() => { reg.define(/^rival$/, () => {}); }, (e) => owe(e) && /error\[late-definition\]/.test(/** @type {Error} */ (e).message));
  await showOwed();
});

test('D14: a forwarding Proxy around a registry still runs (0.12.1 allowed it) and its target is frozen by the lookup', async () => {
  const target = new StepRegistry();
  target.define(/^I add (\d+)$/, (/** @type {any} */ w, /** @type {string} */ n) => { w.n = Number(n); });
  const proxied = new Proxy(target, {
    get(o, k) { const v = Reflect.get(o, k, o); return typeof v === 'function' ? v.bind(o) : v; },
  });
  const steps = parseFeature('Feature: f\n  Scenario: s\n    Given I add 3\n').scenarios[0].steps;
  const world = /** @type {any} */ (await executeSteps(steps, /** @type {any} */ (proxied), /** @type {any} */ ({})));
  assert.strictEqual(world.n, 3);
  assert.throws(() => { target.define(/^late$/, () => {}); }, (e) => owe(e) && /error\[late-definition\]/.test(/** @type {Error} */ (e).message));
  // An object that only inherits the prototype has no registry of its own to close; it must not crash.
  const bare = Object.create(StepRegistry.prototype);
  await executeSteps([], bare, /** @type {any} */ ({}));
  await showOwed();
});

test('D14, D148: an @todo scenario whose step defines late is not declared debt: the run is red, the line is not "fails as declared", the row is not todo', () => {
  const out = path.join(ROOT, 'fixtures', '.manifest-out');
  fs.mkdirSync(out, { recursive: true });
  const manifest = path.join(out, 'frozen-todo-manifest.ndjson');
  fs.rmSync(manifest, { force: true });
  const env = { ...process.env, NO_COLOR: '1', GNT_FIXTURE_MANIFEST: manifest };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const r = spawnSync('node', [...NODE_TEST, path.join(FIXTURES, 'step-todo.fixture.js')], { cwd: ROOT, encoding: 'utf8', env });
  const all = r.stdout + r.stderr;
  assert.notStrictEqual(r.status, 0, all);
  assert.ok(all.includes('error[late-definition]: /^the counter is (\\d+)$/'), all);
  assert.ok(!all.includes('fails as declared'), `a refusal is not declared debt:\n${all}`);
  const rows = fs.existsSync(manifest) ? fs.readFileSync(manifest, 'utf8') : '';
  assert.ok(!rows.includes('"status":"todo"'), `no todo row for a refused scenario:\n${rows}`);
  fs.rmSync(manifest, { force: true });
});

test('the name is built: runner gnt, subject definition', () => {
  const entry = REFUSAL_NAMES['late-definition'];
  assert.strictEqual(entry.runner, 'gnt');
  assert.strictEqual(entry.subject, 'definition');
  assert.strictEqual(typeof entry.message, 'function');
});

// --- the definers of runFeatures (item 2) --------------------------------------

/** A stub runner: collects the registered tests. */
function stub() {
  /** @type {{ title: string, fn: () => any }[]} */
  const bodies = [];
  const t = /** @type {any} */ ((/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
  t.skip = () => {};
  t.todo = () => {};
  return { t, bodies };
}

const TWO = path.join(ROOT, 'fixtures', 'features', 'twofiles');
/** @type {{ reg: any }} */
const stash = { reg: null };

test('D14: the definers of runFeatures run before any lookup and may define freely, a registry for each feature', () => {
  const { t, bodies } = stub();
  /** @type {string[]} */
  const seen = [];
  bindRunner(t).runFeatures(TWO, {
    aa: (reg) => { reg.define(/^x$/, () => {}); reg.define(/^y$/, () => {}); seen.push('aa'); },
    zz: (reg) => { reg.define(/^x$/, () => {}); seen.push('zz'); },
  }, { wip: ['aa', 'zz'] });
  assert.deepStrictEqual(seen, ['aa', 'zz'], 'each definer got a fresh registry, so a second definer defining the same pattern is not late');
  assert.ok(bodies.length > 0);
});

test('D14: a definer that calls find freezes its own registry: its next define is refused', async () => {
  const { t, bodies } = stub();
  /** @type {Error | null} */
  let caught = null;
  assert.throws(() => bindRunner(t).runFeatures(TWO, {
    aa: (reg) => {
      reg.define(/^x$/, () => {});
      reg.find('x');
      try { reg.define(/^y$/, () => {}); } catch (e) { caught = /** @type {Error} */ (e); throw e; } // marker: definer-late
    },
  }), (e) => e === caught);
  assert.ok(caught);
  assert.strictEqual(/** @type {Error} */ (caught).message.split(': error[late-definition]')[0], placeOf('definer-late'));
  assert.deepStrictEqual(bodies.map((b) => b.title), ['refused: late-definition']);
  await assert.rejects(async () => bodies[0].fn(), (e) => e === caught);
});

test('D14: a registry shared by two runFeatures calls is frozen by the first call; the second call\'s definer is refused', async () => {
  const first = stub();
  bindRunner(first.t).runFeatures(TWO, { aa: (reg) => { reg.define(/^x$/, () => {}); stash.reg = reg; } }, { wip: ['aa', 'zz'] });
  assert.ok(stash.reg, 'the first definer kept its registry');
  const second = stub();
  /** @type {Error | null} */
  let caught = null;
  assert.throws(() => bindRunner(second.t).runFeatures(TWO, {
    aa: () => {
      try { stash.reg.define(/^late$/, () => {}); } catch (e) { caught = /** @type {Error} */ (e); throw e; } // marker: shared-late
    },
  }), (e) => e === caught);
  assert.match(/** @type {Error} */ (caught).message, /error\[late-definition\]: \/\^late\$\/ is defined after/);
  assert.strictEqual(/** @type {Error} */ (caught).message.split(': error[')[0], placeOf('shared-late'));
  await assert.rejects(async () => second.bodies[0].fn(), (e) => e === caught);
});
test('D14: the ambiguity check of executeSteps looks sentences up before it throws, so it freezes too', async () => {
  const reg = new StepRegistry();
  reg.define(/^I add (\d+)$/, () => {});
  reg.define(/^I add (.+)$/, () => {});
  const steps = parseFeature('Feature: f\n  Scenario: s\n    Given I add 3\n').scenarios[0].steps;
  await assert.rejects(() => executeSteps(steps, reg, {}), /Ambiguous step/);
  assert.throws(() => reg.define(/^the total is (\d+)$/, () => {}), (e) => owe(e) && /error\[late-definition\]/.test(/** @type {Error} */ (e).message));
  assert.strictEqual(reg.steps.length, 2);
  await showOwed();
});

test('D14: a registry shared by two runFeature registrations: the first registration freezes it', async () => {
  const reg = new StepRegistry();
  reg.define(/^I add (\d+)$/, () => {});
  const parsed = parseFeature('Feature: f\n  Scenario: s\n    Given I add 3\n', 'f.feature');
  runFeature(parsed, reg, () => {});
  assert.throws(() => reg.define(/^the total is (\d+)$/, () => {}), (e) => owe(e) && /error\[late-definition\]/.test(/** @type {Error} */ (e).message));
  await showOwed();
});

test('D14: a lookup the runner makes for itself while it registers a feature, with no scenario at all, freezes too', async () => {
  const reg = new StepRegistry();
  const parsed = parseFeature('Feature: f\n  Scenario: s\n    Given I add 3\n', 'e.feature');
  runFeature({ ...parsed, scenarios: [] }, reg, () => {});
  assert.throws(() => reg.define(/^a$/, () => {}), (e) => owe(e) && /error\[late-definition\]/.test(/** @type {Error} */ (e).message));
  await showOwed();
});

// --- a step's own code, on the four runtimes (item 3) ------------------------------

const FIXTURES = path.join(ROOT, 'fixtures', 'frozen');
const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');

/** @param {string} runtime @returns {{ status: number | null, out: string }} */
function runOn(runtime) {
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const file = path.join(FIXTURES, runtime === 'vitest' ? 'step-catches.vitest-spec.mjs' : 'step-catches.fixture.js');
  /** @type {[string, string[]]} */
  const [cmd, args] = runtime === 'Node' ? ['node', [...NODE_TEST, file]]
    : runtime === 'Bun' ? ['bun', ['test', file]]
      : runtime === 'Deno' ? ['deno', ['test', '--no-check', '--allow-read', file]]
        : ['node', [VITEST_BIN, 'run', '--config', path.join(FIXTURES, 'vitest.config.mjs'), file]];
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env });
  if (r.error) throw new Error(`cannot run ${runtime} on this host (${cmd}): ${r.error.message}`);
  return { status: r.status, out: r.stdout + r.stderr };
}

for (const runtime of ['Node', 'Bun', 'Deno', 'vitest']) {
  test(`D14, D148: on ${runtime} a step that defines a step, catching the refusal, still ends the run red, naming the place`, () => {
    const r = runOn(runtime);
    const file = runtime === 'vitest' ? 'step-catches.vitest-spec.mjs' : 'step-catches.fixture.js';
    const line = fs.readFileSync(path.join(FIXTURES, file), 'utf8').split('\n')
      .findIndex((l) => l.includes('reg.define(/^the counter is (\\d+)$/, () => {')) + 1;
    assert.ok(typeof r.status === 'number' && r.status !== 0, `exit ${r.status}:\n${r.out}`);
    assert.ok(r.out.includes(`fixtures/frozen/${file}:${line}: error[late-definition]: /^the counter is (\\d+)$/ is defined after the runner began looking up sentences.`),
      `the run must say the refusal at its place:\n${r.out}`);
    assert.ok(r.out.includes('gnt-fixture: the step caught the refusal'), `the step's code caught the refusal:\n${r.out}`);
    assert.ok(r.out.includes('gnt-fixture: the first definition ran with 3'), `"the counter is 3" runs the first definition:\n${r.out}`);
    assert.ok(!r.out.includes('gnt-fixture: the rival definition ran'), `the rival never runs:\n${r.out}`);
  });
}

// --- D71, the row for the late definition, as far as it can be proven now ------------------------

test('D71, the late-definition row: the steps before the release notes pass with the outline\'s own step code', async () => {
  const file = path.join(ROOT, 'scope', '0.13', 'features', 'how-a-refusal-arrives.feature');
  const parsed = parseFeature(fs.readFileSync(file, 'utf8'), file);
  const row = parsed.scenarios.find((s) => s.name.startsWith('A refusal added in 0.13.0 carries its short fixed name: a step defined after the runner has looked up a sentence ['));
  assert.ok(row);
  const last = row.steps[row.steps.length - 1];
  assert.strictEqual(last.text, 'a reader of the upgrade section of the release notes finds that same name beside that refusal');
  const reg = new StepRegistry();
  require('./steps/how-a-refusal-arrives.steps')(reg);
  assert.strictEqual(reg.find(last.text), null, 'the release-notes step is not bound');
  const world = await executeSteps([...parsed.background, ...row.steps.slice(0, -1)], reg, /** @type {any} */ ({}));
  assert.ok(world.failures.includes('error[late-definition]: '), world.failures);
});
