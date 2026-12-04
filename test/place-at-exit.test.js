// @ts-check
'use strict';
// test/place-at-exit.test.js -- the manifest is placed when the process ends,
// on Node and Deno (D151; unit 9b).
//
// Each row spawns a real process of the runtime it names over the fixtures of
// fixtures/outside/ (suite.fixture.js, or at-exit.fixture.js for the user code
// around the call), whatever runtime runs this file. Until the process ends
// the run's account is the pending file (D132); a failure the runner sees at
// any time before then withholds the manifest (D28); a placing that fails at
// the end turns the run red with its line (D134). Bun and vitest keep the
// placing they had (unit 11, D30): one row each shows it.
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert');
const { run, ROOT, EARLIER, manifestFor, readManifest, cleanManifests } = require('../fixtures/outside/spawn');
const { checkFixture, drive } = require('../fixtures/bun-check/client');

const AT_EXIT = 'fixtures/outside/at-exit.fixture.js';
/** Held on Windows (D93, first review F6): the row kills the process with a signal, which Windows has no POSIX form of; not judged there. */
const NO_SIGNALS = 'Windows has no POSIX signals: process.kill with SIGTERM ends the process outright (not judged here: no Windows host)';
/** The runner's lines about a failure outside a step. @param {{ out: string }} r */
const outside = (r) => r.out.split('\n').filter((l) => l.includes('error[failure-outside-step]')).map((l) => l.trim());
/** @param {string} m @returns {boolean} */
const pendingLeft = (m) => fs.existsSync(`${path.join(ROOT, m)}.pending`);
/** This run's manifest is in its place (its rows, not the earlier one's). @param {string} m */
const placedThisRun = (m) => (readManifest(m) ?? '').includes('"title":"the counter is set","status":"passed"');
/** @param {string} out */
const probe = (out) => (out.match(/PROBE: [^\n]*/) || [''])[0].trim();

test.after(cleanManifests);

const NODE_AND_DENO = ['Node', 'Node (direct)', 'Node (one process)', 'Deno'];

// D151 / D28 (F2 of the first review of unit 9): work the last scenario left
// behind fails later than one turn of the event loop. The kinds are the ones
// a one-turn wait missed; a timer is unit 10's on Deno, which ends the file
// before it runs (row below).
const LATE = [
  ['io', 'Error: the file read of the step fails'],
  ['io-reject', 'Error: the promise after a file read fails'],
  ['child', 'Error: the child process of the step fails'],
  ['node-worker', 'Error: the worker of the step fails'],
];
for (const rt of NODE_AND_DENO) {
  // On Deno: a child process needs --allow-run, which the spawner does not
  // grant; a Node-kind worker's failure reaches no listener (the gap row below).
  for (const [how, what] of LATE.filter(([h]) => rt !== 'Deno' || h === 'io' || h === 'io-reject')) {
    test(`D151 on ${rt}: ${how} work of the last scenario fails late: red, one line, the earlier manifest unchanged`, () => {
      const m = manifestFor(`late-${rt}-${how}`, true);
      const r = run(rt, { FAIL_HOW: how, FAIL_IN: 'shown', FAIL_WHEN: 'after', MANIFEST: m });
      assert.notStrictEqual(r.status, 0, r.out);
      const lines = outside(r);
      assert.strictEqual(lines.length, 1, r.out);
      assert.ok(lines[0].includes(`${what}. The run is red, and the manifest ${m} was withheld: no row is guessed.`), lines[0]);
      assert.strictEqual(readManifest(m), EARLIER, r.out);
    });
  }
}
for (const rt of ['Node', 'Node (direct)', 'Node (one process)']) {
  for (const delay of ['5', '30']) {
    test(`D151 on ${rt}: a timer of ${delay} ms the last scenario leaves fails: red, one line, the earlier manifest unchanged`, () => {
      const m = manifestFor(`late-${rt}-timer-${delay}`, true);
      const r = run(rt, { FAIL_HOW: 'timer', FAIL_IN: 'shown', FAIL_WHEN: 'after', FAIL_DELAY: delay, MANIFEST: m });
      assert.notStrictEqual(r.status, 0, r.out);
      assert.strictEqual(outside(r).length, 1, r.out);
      assert.strictEqual(readManifest(m), EARLIER, r.out);
    });
  }
}
// DECIDED IN THE BUILD (unit 9b): on Deno the file read rows hold because the
// last test waits one turn and the file ends (unload) later still; work in
// flight past the unload is a declared limit (Deno gives nothing later).
// Unit 10 (D124): this row pinned the gap as green with this run's manifest,
// for unit 10. The failure still reaches no listener of the runner (no
// failure-outside-step line), but the step started a worker of the Node kind,
// which Deno cannot report on: red from unreported-worker, the earlier
// manifest unchanged.
test('Deno gap: a Node-kind worker\'s failure reaches no listener of the runner, even while its scenario runs: no failure-outside-step line; red from unreported-worker, the earlier manifest unchanged (unit 10)', () => {
  const m = manifestFor('gap-Deno-node-worker', true);
  const r = run('Deno', { FAIL_HOW: 'node-worker', FAIL_IN: 'shown', FAIL_WHEN: 'now', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes('Error: the worker of the step fails'), r.out);
  assert.strictEqual(outside(r).length, 0, r.out);
  assert.match(r.out, /error\[unreported-worker\]: a step of "[^"]+" started a worker of the Node kind/);
  assert.strictEqual(readManifest(m), EARLIER, r.out);
});
// Unit 10 (D155): this row pinned the timer as left to unit 10, green with this
// run's manifest. The timer is now judged pending when the file ends: red, one
// pending-timer line, the earlier manifest unchanged; it still never runs.
// Unit 28b (the second CI run, the Bun lane on Windows): with a timer of 30 ms this was a race with the host's speed.
// There more than 30 ms passed between the last scenario and the runner's judgement at the file's end, the timer ran
// ("FIXTURE: the failing work runs", then failure-outside-step "while no scenario was running"), and the row's case
// was not staged. The timer is now one of 5 s, as the Bun row of test/outside.test.js (unit 28): Deno does not wait
// for it, so the run takes no longer. Node's run, which shows the fixture's needle is right, keeps 30 ms: Node waits
// for the timer and runs it.
test('Deno ends the test file before a timer of 5 s the last scenario leaves runs: red as a pending timer, the earlier manifest unchanged', () => {
  const m = manifestFor('late-Deno-timer-5s', true);
  const r = run('Deno', { FAIL_HOW: 'timer', FAIL_IN: 'shown', FAIL_WHEN: 'after', FAIL_DELAY: '5000', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  // The fixture says when the failing work runs: on Node it does (the
  // needle is right), on Deno it never does.
  const ran = (/** @type {string} */ out) => out.includes('FIXTURE: the failing work runs');
  const node = run('Node (direct)', { FAIL_HOW: 'timer', FAIL_IN: 'shown', FAIL_WHEN: 'after', FAIL_DELAY: '30' });
  assert.deepStrictEqual([ran(node.out), ran(r.out)], [true, false], r.out);
  assert.strictEqual(r.out.split('\n').filter((l) => l.includes('error[pending-timer]')).length, 1, r.out);
  assert.strictEqual(readManifest(m), EARLIER);
});

// Fix round after the first review of unit 9b, F2: a declared limit. deno
// test ends a test file with a child process still in flight and gives no
// later point: the callback never runs, so its failure is not seen at all:
// green, this run's manifest placed. Changed at the gate of unit 10: the row
// pinned "the callback runs after the placing: red, the manifest placed" with
// a child that ended at once, which raced the end of the file (2 of 5 whole
// suite runs red once unit 10's judgement waited a turn; a callback that wins
// the race is red and withheld, as D28 asks). The child now takes 300 ms, so
// the row pins the half of the limit that is the same on every run.
test('Deno gap: a child process the last scenario leaves is still running when the test file ends: its failure is never seen, green, this run\'s manifest placed (a declared limit)', () => {
  const m = manifestFor('gap-Deno-child', true);
  const r = run('Deno', { FAIL_HOW: 'child', FAIL_IN: 'shown', FAIL_WHEN: 'after', DENO_ALLOW_RUN: '1', MANIFEST: m });
  assert.strictEqual(r.status, 0, r.out);
  assert.ok(!r.out.includes('FIXTURE: the failing work runs'), r.out);
  assert.strictEqual(outside(r).length, 0, r.out);
  assert.ok(placedThisRun(m), r.out);
});

// Fix round, F7: a failure due at once after the last scenario lands inside
// the one-turn settle, before the pending file is written: a run withheld
// before its last outcome is settled writes no pending file (hand-over, choice 2).
for (const rt of ['Node', 'Node (direct)', 'Deno']) {
  test(`D151 on ${rt}: a rejection due at once after the last scenario lands inside the settle turn: red, the earlier manifest unchanged, no pending file written`, () => {
    const m = manifestFor(`settle-${rt}-reject`, true);
    const r = run(rt, { FAIL_HOW: 'reject', FAIL_IN: 'shown', FAIL_WHEN: 'after', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(outside(r).length, 1, r.out);
    assert.strictEqual(readManifest(m), EARLIER, r.out);
    assert.ok(!pendingLeft(m), r.out);
  });
}

// D151: a clean run places this run's manifest at the end and leaves no pending file.
for (const rt of NODE_AND_DENO) {
  test(`D151 on ${rt}: nothing fails: green, no line, this run's manifest placed, no pending file left`, () => {
    const m = manifestFor(`clean-${rt}`, true);
    const r = run(rt, { MANIFEST: m });
    assert.strictEqual(r.status, 0, r.out);
    assert.strictEqual(outside(r).length, 0, r.out);
    assert.ok(placedThisRun(m), r.out);
    assert.ok(!pendingLeft(m), r.out);
  });

  test(`D151 on ${rt}: the test file's end hook finds no manifest of this run, only its pending file`, () => {
    const m = manifestFor(`probe-${rt}`, false);
    const r = run(rt, { SUITE: AT_EXIT, PROBE: '1', MANIFEST: m });
    assert.strictEqual(r.status, 0, r.out);
    assert.strictEqual(probe(r.out), 'PROBE: the manifest of this run is absent, the pending file is present', r.out);
    assert.ok(placedThisRun(m), r.out);
    assert.ok(!pendingLeft(m), r.out);
  });
}

// Unit 11 (D82): on Bun the run writes the pending file and the check that
// follows the tests places the manifest; the end hook finds the pending file.
test('Bun: the end hook finds the pending file and no manifest; the check then places it', () => {
  const c = checkFixture(path.join(ROOT, AT_EXIT), { PROBE: '1' }, null);
  assert.strictEqual(c.status, 0, c.out);
  assert.strictEqual(probe(c.out), 'PROBE: the manifest of this run is absent, the pending file is present', c.out);
  assert.match(String(c.manifestText), /^\{"run-manifest":1\}\n\{"file":"[^"]*counter\/counter\.feature","title":"the counter is saved","status":"passed"\}\n/, c.out);
  assert.strictEqual(c.pending, null);
});
test('vitest keeps its placing (D30): an end hook that runs after the runner\'s finds this run\'s manifest', () => {
  const m = manifestFor('probe-vitest', false);
  const r = run('vitest', { PROBE: '1', MANIFEST: m });
  assert.strictEqual(r.status, 0, r.out);
  assert.strictEqual(probe(r.out), 'PROBE: the manifest of this run is present', r.out);
});

// An exit listener of the user's: one registered before the runner's runs
// before the placing, one registered after runs after it. Deno runs no exit
// listener at a normal end.
for (const rt of ['Node', 'Node (direct)']) {
  for (const [who, seen] of [['before', 'absent'], ['after', 'present']]) {
    test(`D151 on ${rt}: a user's exit listener registered ${who} the runner's finds the manifest ${seen}; green, placed`, () => {
      const m = manifestFor(`listener-${rt}-${who}`, false);
      const r = run(rt, { SUITE: AT_EXIT, EXIT_LISTENER: who, MANIFEST: m });
      assert.strictEqual(r.status, 0, r.out);
      assert.ok(r.out.includes(`LISTENER ${who}: the manifest of this run is ${seen}`), r.out);
      assert.ok(placedThisRun(m), r.out);
    });
  }
}

// Fix round, F5: a declared limit. A failure the runner sees after the
// placing (in a user's exit listener, or unload listener on Deno, registered
// after the runner's) turns the run red with its line, and this run's
// manifest is already in its place; the line names no manifest, since none
// was withheld (F4).
for (const rt of ['Node', 'Node (direct)', 'Deno']) {
  const kind = rt === 'Deno' ? 'unload' : 'exit';
  test(`limit on ${rt}: a user's ${kind} listener registered after the runner's fails after the placing: red, one line naming no manifest, this run's manifest placed`, () => {
    const m = manifestFor(`listener-throws-${rt}`, true);
    const r = run(rt, { SUITE: AT_EXIT, EXIT_LISTENER: 'throw-after', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    const lines = outside(r);
    assert.strictEqual(lines.length, 1, r.out);
    // No manifest clause: a withheld manifest would read "The run is red, and the manifest ... was withheld".
    assert.ok(lines[0].includes(`Error: the user's ${kind} listener fails. The run is red. `), lines[0]);
    assert.ok(placedThisRun(m), r.out);
  });
}

// D57: user code that ends the process with 0 after every scenario passed.
for (const [rt, extra] of /** @type {[string, Record<string, string>][]} */ ([
  ['Node', {}], ['Node (direct)', {}], ['Deno', {}], ['Deno', { END_HOOK_DIRECT: '1' }]])) {
  const how = extra.END_HOOK_DIRECT ? ' (Deno.exit itself)' : '';
  test(`D57 on ${rt}: the user's end hook ends with 0 after every scenario passed${how}: green, this run's manifest placed`, () => {
    const m = manifestFor(`d57-${rt}-${how}`, true);
    const r = run(rt, { END_HOOK: '0', MANIFEST: m, ...extra });
    assert.strictEqual(r.status, 0, r.out);
    // step-lint: allow unearned-absence -- the same needle fires in the D134 and D21 rows of this file, which expect error[...] lines
    assert.ok(!r.out.includes('error['), `D57: no line is printed about the exit\n${r.out}`);
    assert.ok(placedThisRun(m), r.out);
    assert.ok(!pendingLeft(m), r.out);
  });
}

// D57 from the test file's end hook, before Deno's unload: a direct Deno.exit
// runs no unload listener, so the Deno.exit wrapper places.
for (const [rt, how] of [['Node', 'process'], ['Node (direct)', 'process'], ['Deno', 'process'], ['Deno', 'deno']]) {
  test(`D57 on ${rt}: the test file's end hook ends with ${how === 'deno' ? 'Deno.exit(0)' : 'process.exit(0)'} after every scenario passed: green, this run's manifest placed`, () => {
    const m = manifestFor(`d57-end-${rt}-${how}`, true);
    const r = run(rt, { SUITE: AT_EXIT, EXIT_IN_END: how, MANIFEST: m });
    assert.strictEqual(r.status, 0, r.out);
    // step-lint: allow unearned-absence -- the same needle fires in the D134 and D21 rows of this file, which expect error[...] lines
    assert.ok(!r.out.includes('error['), `D57: no line is printed about the exit\n${r.out}`);
    assert.ok(placedThisRun(m), r.out);
    assert.ok(!pendingLeft(m), r.out);
  });
}

// A failure code of the process's own: kept, and the manifest, a true account
// of its call (D152), is placed.
test('on Node run directly: the user\'s end hook ends with 3 after every scenario passed: code 3, this run\'s manifest placed', () => {
  const m = manifestFor('code3-direct', true);
  const r = run('Node (direct)', { END_HOOK: '3', MANIFEST: m });
  assert.strictEqual(r.status, 3, r.out);
  assert.ok(placedThisRun(m), r.out);
});

// D134: a placing that fails at the end turns the run red with its line.
for (const rt of NODE_AND_DENO) {
  test(`D134 on ${rt}: a file that is not the runner's is put under the pending name before the end: red, its line, untouched, no manifest`, () => {
    const m = manifestFor(`foreign-${rt}`, true);
    const r = run(rt, { SUITE: AT_EXIT, SABOTAGE: 'foreign', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    const shown = m.split(path.sep).join('/');
    assert.ok(r.out.includes(`gherkin-node-test: ${shown}.pending: error[foreign-pending-file]: this file has the name of the manifest's pending file`), r.out);
    assert.strictEqual(readManifest(m), EARLIER, r.out);
    assert.strictEqual(readManifest(`${m}.pending`), 'not the runner\'s\n');
  });

  test(`D134 on ${rt}: the manifest's place cannot take the file at the end: red, one line naming the manifest`, () => {
    const m = manifestFor(`dir-${rt}`, false);
    const r = run(rt, { SUITE: AT_EXIT, SABOTAGE: 'dir', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    const shown = m.split(path.sep).join('/');
    const lines = r.out.split('\n').filter((l) => l.includes(`${shown}: error[manifest-placing-failed]: the manifest could not be placed when the process ended: `));
    assert.strictEqual(lines.length, 1, r.out);
    fs.rmSync(path.join(ROOT, m), { recursive: true, force: true });
  });
}
// First review of unit 20, F1 (D166): the Bun check places the manifest itself;
// a placing that fails there prints the same named line as the Node and Deno
// rows above, not a raw stack, and the run is red.
test('D166 on Bun: the check cannot place the manifest (a folder is in its place): red, one named line naming the manifest, no stack', () => {
  // The driver reads the manifest's place back; here it is a folder, so it reads nothing.
  const c = drive({
    files: { 'suite.test.js': `require(${JSON.stringify(path.join(ROOT, AT_EXIT))});\n` },
    actions: [{ do: 'check', env: { SABOTAGE: 'dir', MANIFEST: '$PROJECT/run-manifest.ndjson' } }],
    read: [],
  }).results[0];
  assert.notStrictEqual(c.status, 0, c.out);
  const lines = c.out.split('\n').filter((l) => l.includes('run-manifest.ndjson: error[manifest-placing-failed]: the manifest could not be placed when the process ended: '));
  assert.strictEqual(lines.length, 1, c.out);
  assert.ok(!/\n\s+at /.test(c.out.split('error[manifest-placing-failed]')[1] ?? ''), c.out);
});
// Second read of unit 20, 1.1: with two manifests to place, a failure of one
// does not stop the other from being placed (the try is inside the loop).
for (const broken of ['a', 'b']) {
  test(`D166 on Bun: two manifests, a folder in the place of ${broken}'s: one named line, the other manifest is placed, red`, () => {
    const feature = (/** @type {string} */ n) => `Feature: ${n}\n  Scenario: s\n    Given ok\n`;
    const c = drive({
      files: {
        'fa/a.feature': feature('A'),
        'fb/b.feature': feature('B'),
        ...Object.fromEntries(['a', 'b'].map((n) => [`${n}.test.js`, [
          `const fs = require('node:fs'); const path = require('node:path');`,
          `const { afterAll } = require('bun:test');`,
          `const { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index'))});`,
          `runFeatures(path.resolve('f${n}'), { ${n}: (reg) => reg.define(/^ok$/, () => {}) }, { manifest: path.resolve('${n}.ndjson') });`,
          ...(n === broken ? [`afterAll(() => { const m = path.resolve('${n}.ndjson'); fs.rmSync(m, { force: true }); fs.mkdirSync(m); fs.writeFileSync(path.join(m, 'keep'), 'x'); });`] : []),
        ].join('\n') + '\n'])),
      },
      actions: [{ do: 'check', env: {} }],
      read: [`${broken === 'a' ? 'b' : 'a'}.ndjson`],
    }).results[0];
    const other = broken === 'a' ? 'b' : 'a';
    assert.notStrictEqual(c.status, 0, c.out);
    const lines = c.out.split('\n').filter((l) => l.includes('error[manifest-placing-failed]'));
    assert.strictEqual(lines.length, 1, c.out);
    assert.ok(lines[0].includes(`${broken}.ndjson: error[manifest-placing-failed]`), c.out);
    assert.ok(typeof c.files[`${other}.ndjson`] === 'string' && c.files[`${other}.ndjson`].length > 0, `the other manifest is placed\n${c.out}`);
  });
}
// Fix round, F3: a direct Deno.exit(0) from a user's unload listener that
// runs before the runner's: the Deno.exit wrapper places, and a placing that
// fails there turns the code red.
test('D134 on Deno: a user\'s unload listener puts a folder in the manifest\'s place and ends with Deno.exit(0): red, one line naming the manifest', () => {
  const m = manifestFor('unload-exit-dir-Deno', false);
  const r = run('Deno', { SUITE: AT_EXIT, UNLOAD_EXIT: 'dir', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  const shown = m.split(path.sep).join('/');
  const lines = r.out.split('\n').filter((l) => l.includes(`${shown}: error[manifest-placing-failed]: the manifest could not be placed when the process ended: `));
  assert.strictEqual(lines.length, 1, r.out);
  fs.rmSync(path.join(ROOT, m), { recursive: true, force: true });
});
// Second read, 3A: a refusal a user's unload listener (registered before the
// runner's) raises and catches: the runner's listener withheld the manifest
// and ended green with no line.
test('D148 on Deno: a refusal an earlier unload listener of the user\'s raises and catches: red, its line, the earlier manifest unchanged', () => {
  const m = manifestFor('unload-refuse-Deno', true);
  const r = run('Deno', { SUITE: AT_EXIT, UNLOAD_REFUSE: 'before', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes('error[late-definition]'), r.out);
  assert.strictEqual(readManifest(m), EARLIER, r.out);
});
// Second read, 4A: a listener of the user's registered before the runner's
// clears process.exitCode after a code 3: Node then ends with 0, so a placing
// that failed must turn it to 1 (the code is not the user's any more).
test('D134 on Node run directly: an earlier exit listener clears the code after process.exit(3) and the placing fails: red, its line, code 1', () => {
  const m = manifestFor('foreign-cleared', true);
  const r = run('Node (direct)', { SUITE: AT_EXIT, EXIT_LISTENER: 'clear', SABOTAGE: 'foreign', END_HOOK: '3', MANIFEST: m });
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('error[foreign-pending-file]'), r.out);
});
test('D134 on Node run directly: a run already red with code 3 keeps its code when the placing fails at the end', () => {
  const m = manifestFor('foreign-code3', true);
  const r = run('Node (direct)', { SUITE: AT_EXIT, SABOTAGE: 'foreign', END_HOOK: '3', MANIFEST: m });
  assert.strictEqual(r.status, 3, r.out);
  assert.ok(r.out.includes('error[foreign-pending-file]'), r.out);
  assert.strictEqual(readManifest(m), EARLIER, r.out);
});

// D21, unit 7's open point: a refusal recorded after the last scenario, in the
// test file's end hook, now withholds the manifest on Node and Deno.
for (const rt of ['Node', 'Node (direct)', 'Deno']) {
  test(`D21 on ${rt}: a refusal the end hook raises and catches after the last scenario: red, the earlier manifest unchanged`, () => {
    const m = manifestFor(`late-refusal-${rt}`, true);
    const r = run(rt, { SUITE: AT_EXIT, LATE_REFUSAL: '1', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.ok(r.out.includes('error[late-definition]'), r.out);
    assert.strictEqual(readManifest(m), EARLIER, r.out);
  });
}

// Second read, 8A: a failure outside a step that lands in the end hook, after
// the pending file was written, withholds the manifest at the placing (the
// outsideSeen part of withheld()).
for (const rt of ['Node', 'Node (direct)']) {
  test(`D151 on ${rt}: an end hook leaves a rejection nobody handles: red, one line, the earlier manifest unchanged`, () => {
    const m = manifestFor(`end-reject-${rt}`, true);
    const r = run(rt, { SUITE: AT_EXIT, END_REJECT: '1', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(outside(r).length, 1, r.out);
    assert.strictEqual(readManifest(m), EARLIER, r.out);
  });
}
// Measured with it (Deno 2.9.6): Deno delivers that rejection after the placing
// at unload, so no row reaches the outsideSeen part of withheld() on Deno. Red
// and one line, but this run's manifest is placed: the declared Deno limit
// (work still running when the test file ends; unit 10). A gap row: it turns
// when Deno gives a later hook or unit 10 judges it.
test('D151 on Deno: an end hook leaves a rejection nobody handles: red, one line, this run\'s manifest placed (declared gap)', () => {
  const m = manifestFor('end-reject-Deno', true);
  const r = run('Deno', { SUITE: AT_EXIT, END_REJECT: '1', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.strictEqual(outside(r).length, 1, r.out);
  assert.ok(placedThisRun(m), r.out);
});

// D152 (fix round, F1): in a process shared by test files, a refusal another
// test file raises after this call's last scenario makes the run red through
// that file and does not withhold this call's manifest.
test('D152 on Node (one process): another test file raises and catches a refusal after this call\'s last scenario: red, its line, this call\'s manifest placed', () => {
  const m = manifestFor('d152-other-file', true);
  const r = run('Node (one process)', { SUITE2: 'fixtures/outside/other-file.fixture.js', MANIFEST: m });
  assert.notStrictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes('error[late-definition]'), r.out);
  assert.ok(placedThisRun(m), r.out);
  assert.ok(!pendingLeft(m), r.out);
});

// D132: a run killed by a signal after its last scenario leaves the earlier
// manifest and its pending file, carrying its run id, as the record of what it saw.
for (const rt of ['Node', 'Node (direct)', 'Deno']) {
  test(`D132 on ${rt}: a signal ends the process after the last scenario: the earlier manifest unchanged, the pending file left with its mark`, { skip: process.platform === 'win32' ? NO_SIGNALS : false }, () => {
    const m = manifestFor(`signal-${rt}`, true);
    const r = run(rt, { SUITE: AT_EXIT, SIGNAL: '1', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.strictEqual(readManifest(m), EARLIER, r.out);
    const left = readManifest(`${m}.pending`) ?? '';
    assert.match(left, /^\{"run-manifest-pending":1,"run":"[0-9a-f-]{36}","sha256":"[0-9a-f]{64}"\}\n\{"run-manifest":1\}\n/, r.out);
  });
}

// A worker thread that ends itself ends only the worker: the run places at its own end.
for (const rt of ['Node', 'Node (direct)']) {
  test(`D151 on ${rt}: a worker thread ends itself with 0 after the last scenario: green, this run's manifest placed`, () => {
    const m = manifestFor(`worker-exit-${rt}`, true);
    const r = run(rt, { SUITE: AT_EXIT, WORKER_EXIT: '1', MANIFEST: m });
    assert.strictEqual(r.status, 0, r.out);
    assert.ok(r.out.includes('WORKER: ended with 0'), r.out);
    assert.ok(placedThisRun(m), r.out);
  });
}
