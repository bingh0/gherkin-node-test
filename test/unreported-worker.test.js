// @ts-check
'use strict';
// test/unreported-worker.test.js -- a step that starts a worker of a kind the
// runtime cannot report on turns the run red and leaves no manifest (unit 10:
// D124, D126, D84, D97, D21, D61). Each row spawns a real process of the
// runtime it names over fixtures/pending/ (WORKER, WORKER_CODE, WORKER_IN;
// see define.js), whatever runtime runs this file.
const test = require('node:test');
const assert = require('node:assert');
const { refusalFrame } = require('../index');
const { run, placedRun } = require('../fixtures/pending/spawn');
const { EARLIER, manifestFor, readManifest, cleanManifests } = require('../fixtures/outside/spawn');

test.after(cleanManifests);

const SAVED = 'Counter :: the counter is saved';
/** @param {{ out: string }} r */
const workerLines = (r) => r.out.split('\n').filter((l) => l.includes('error[unreported-worker]'));

test('the unreported-worker message names the kind and the two ways out, on Deno and on Bun', () => {
  const { refusalText } = refusalFrame;
  assert.strictEqual(refusalText('unreported-worker', { file: require('node:path').join(process.cwd(), 'x', 'steps.js'), line: 3 }, { scenario: SAVED, runtime: 'Deno', withheld: true }),
    `x/steps.js:3: error[unreported-worker]: a step of "${SAVED}" started a worker of the Node kind (node:worker_threads), `
    + 'whose failures Deno cannot report. The run is red and writes no manifest. Two ways out: start a worker of the '
    + 'browser kind, which Deno reports on; or tag the scenario with a need, so that Deno records it as unmet.');
  assert.strictEqual(refusalText('unreported-worker', null, { scenario: SAVED, runtime: 'Bun', withheld: false }),
    `error[unreported-worker]: a step of "${SAVED}" started a worker of the browser kind (Worker), whose failures Bun `
    + 'cannot report. The run is red. Two ways out: start a worker of the Node kind, which Bun reports on; or tag the '
    + 'scenario with a need, so that Bun records it as unmet. The place of this worker could not be found.');
});

for (const [rt, kind] of [['Deno', 'node'], ['Bun', 'browser']]) {
  for (const code of ['ends', 'fails']) {
    test(`${rt}: a step starts a worker of the ${kind === 'node' ? 'Node' : 'browser'} kind whose code ${code}: red, one line naming the step's place, the earlier manifest unchanged`, () => {
      const m = manifestFor(`worker-${rt}-${code}`, true);
      const r = run(rt, { WORKER: kind, WORKER_CODE: code, MANIFEST: m });
      assert.notStrictEqual(r.status, 0, r.out);
      const lines = workerLines(r);
      assert.strictEqual(lines.length, 1, r.out);
      assert.match(lines[0], /fixtures\/pending\/define\.js:\d+: error\[unreported-worker\]: a step of "Counter :: the counter is saved" started a worker of the /);
      assert.match(lines[0], /The run is red and writes no manifest\. Two ways out: /);
      assert.strictEqual(readManifest(m), EARLIER);
    });
  }
  test(`${rt}: the same worker started when the test file loads, outside every scenario: not this rule's, green, this run's manifest placed`, () => {
    const r = placedRun(rt, { WORKER: kind, WORKER_IN: 'load' }, `worker-load-${rt}`);
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(workerLines(r), []);
    assert.match(r.manifest ?? '', /"title":"the counter is shown","status":"passed"/);
  });
}

// Not red from this rule: the kind the runtime reports on, and Node and vitest.
for (const [rt, kind] of [['Deno', 'browser'], ['Bun', 'node'], ['Node', 'node'], ['vitest', 'node']]) {
  test(`${rt}: a step starts a worker of the ${kind === 'node' ? 'Node' : 'browser'} kind that ends without error: green, no line, this run's manifest placed`, () => {
    const r = placedRun(rt, { WORKER: kind }, `worker-other-${rt}`);
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(workerLines(r), []);
    assert.match(r.manifest ?? '', /"title":"the counter is shown","status":"passed"/);
  });
}

// Item 9: a refusal the runner raises inside a worker thread (the worker loads
// the runner and defines a pattern with a stateful flag) reaches the parent
// run, even when the worker's code catches it: red, the refusal's line, the
// earlier manifest unchanged. The step awaits the worker's end. On Deno the
// worker is of the browser kind (the Node kind is refused there on its own).
for (const [rt, kind] of [['Node', 'node'], ['Bun', 'node'], ['Deno', 'browser'], ['vitest', 'node'], ['vitest+reporter', 'node']]) {
  test(`${rt}: a refusal raised inside a worker the step started, caught by the worker's code: the parent run is red, the earlier manifest unchanged`, () => {
    const m = manifestFor(`worker-refuses-${rt}`, true);
    const r = run(rt, { WORKER: kind, WORKER_CODE: 'refuses', WORKER_CATCH: '1', WORKER_AWAIT: '1', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /fixtures\/pending\/worker-refuses\.js:\d+: error\[stateful-flag\]: /);
    assert.deepStrictEqual(workerLines(r), []);
    assert.strictEqual(readManifest(m), EARLIER);
  });
}

// Item 10, the lower-level entry points (fixtures/pending/entry.fixture.js):
// the worker is refused wherever a scenario's life runs (runFeatureFile, and
// bindRunner with another runner); executeSteps runs no scenario's life: a
// declared limit, pinned green.
for (const [rt, kind] of [['Deno', 'node'], ['Bun', 'browser']]) {
  for (const entry of ['runFeatureFile', 'bindRunner']) {
    test(`${entry} on ${rt}: a step starts a worker of the kind ${rt} cannot report on: red, one line`, () => {
      const r = run(rt, { ENTRY: entry, WORKER: kind });
      assert.notStrictEqual(r.status, 0, r.out);
      assert.strictEqual(workerLines(r).length, 1, r.out);
    });
  }
  test(`executeSteps on ${rt}, a declared limit: a step starts a worker of the kind ${rt} cannot report on: green, no line`, () => {
    const r = run(rt, { ENTRY: 'executeSteps', WORKER: kind });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(workerLines(r), []);
  });
}

// Second read of unit 10, 4.1: a refusal carried from a worker that lands when
// no scenario is running (the step does not await the worker; Node waits for
// it) had no owner, so on Node, where the runner places the manifest at the
// end of the process and asks the owner, this run's manifest was placed over
// the earlier one on a red run. Bun and vitest ask nothing of an owner (and
// Bun ends before such a worker: the declared limit of a worker nobody awaits).
for (const rt of ['Node']) {
  test(`${rt}: a refusal raised inside a worker the step does not await, landing after the last scenario: red, the earlier manifest unchanged`, () => {
    const m = manifestFor(`worker-refuses-late-${rt}`, true);
    const r = run(rt, { WORKER: 'node', WORKER_CODE: 'refuses', WORKER_CATCH: '1', WORKER_REFUSE_DELAY: '150', MANIFEST: m });
    assert.notStrictEqual(r.status, 0, r.out);
    assert.match(r.out, /fixtures\/pending\/worker-refuses\.js:\d+: error\[stateful-flag\]: /);
    assert.strictEqual(readManifest(m), EARLIER);
  });
}

// Second read of unit 10, 6.1: a construction of the other kind of worker that
// throws starts no worker. Bun's proxy noted the start before it constructed,
// so the scenario that passed ended in `unreported-worker`.
for (const rt of ['Bun', 'Deno']) {
  test(`${rt}: a step calls the global Worker so that it throws and no worker starts: green, no line`, () => {
    const r = run(rt, { WORKER: 'bad' });
    assert.strictEqual(r.status, 0, r.out);
    assert.deepStrictEqual(workerLines(r), []);
  });
}
