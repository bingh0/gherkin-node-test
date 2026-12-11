// @ts-check
'use strict';
// test/gaps-node.test.js -- the declared gaps of Node (D66, D153, unit 15).
//
// One test for each declared difference or limit that is Node's own. Each
// passes while the gap exists and turns red, with "this gap is closed: remove
// its README line and the runner's allowance" and the line's name, when Node
// (or a later release of the runner) closes it. Each starts a real Node.
//
// Gaps pinned by a test of the unit that declared them (gap : test file : test name):
//  a refusal of the call's own registry, caught and shown by a stub run, ends green with the manifest withheld and no line (`caught-refusal-green`; D170) : test/one-manifest-rule.test.js : Node, as it is (a question for the owner): the same project ends green with no line, the earlier manifest unchanged
//  a refusal of a registry of no call, caught, nothing showing it: red, and this run's manifest is placed (`uncalled-registry-refusal`; D152) : test/one-manifest-rule.test.js : Node, as it is (D152): the same project is red with the refusal's line, and the manifest, which answers for its own call, is placed
//  a failing plain test in another test file of the run: Node places this run's manifest on the red run, where Bun through the check withholds it (`bun-other-file-red`; unit 30b) : test/gaps-bun.test.js : Bun gap "another test file's failing test": through the check a failing plain test in another test file withholds the manifest (bun-exit-disagrees); Node, Deno and vitest with the reporter place it on the same red run (the controls)
//  run of one test file by path judged for a test-file skip (D160) : test/file-skips-full-run.test.js : declared limit (D160): Node and Deno give the test file no sign of what the run was asked to run (measured: argv, execArgv and environment are the same for a path and for none), so a run of one test file by path is judged
//  same, with no manifest (D160 with D162) : test/file-skips-full-run.test.js : declared limit (D160 with D162): a run of one test file by its path, no manifest, is judged on Node, Deno and plain Bun (no sign of the path)
//  --test-shard run not judged for a test-file skip : test/file-skips-full-run.test.js : 2R-2.2: a shard of Node's own test files (--test-shard=1/2) is not judged for a test file skip, manifest or none
//  node:test run() with isolation none and name patterns judged and cannot be read : test/file-skips-full-run.test.js : declared limit (D160): node:test run() with isolation none and testNamePatterns cannot be read, so a left-out scenario is named as a skip
//  describe.skip around the call registers nothing (Node and Deno) : test/file-skips-full-run.test.js : declared limit (D161): describe.skip around the call on Node and Deno never runs the call, so nothing can be named: green, no manifest
//  explicit exit in an end hook hides a test-file skip : test/untagged-skip.test.js : declared limit: an explicit exit in a user end hook after every scenario ran hides a test-file skip (green, no manifest)
//  lower-level entry points not judged for a test-file skip : test/untagged-skip.test.js : a lower-level entry point takes no manifest and judges no full run: runFeatureFile with a skipping runner is not red (declared limit)
//  failure in a user's exit listener registered after the runner's comes after the placing (D154) : test/place-at-exit.test.js : limit on Node: a user's exit listener registered after the runner's fails after the placing: red, one line naming no manifest, this run's manifest placed
//  same, run directly : test/place-at-exit.test.js : limit on Node (direct): a user's exit listener registered after the runner's fails after the placing: red, one line naming no manifest, this run's manifest placed
//  global fetch leaves a timer of its own that counts (Node, vitest) : test/pending-timers-end.test.js : the global fetch on Node, awaited by a step shortly before the file ends: red, one line (the runtime's own timer counts: pinned)
//  timer set by a timer's callback after every scenario's life not counted (all four) : test/pending-timers-end.test.js : a declared limit on Node: a timer set by a timer's callback after the scenario's life is not counted: green, no line
//  timer through a copy taken before the runner loaded not seen (all four) : test/pending-timers-end.test.js : D158, a declared limit on Node: a timer through a copy taken before the runner loaded is not seen: green, no line
//  pending-timer judged on executeSteps / runFeature entry points : test/pending-timers-end.test.js : executeSteps on Node, a declared limit: a timer a step leaves pending is not judged: green, no line
//
// Not testable (a limit of documentation, or of what no runtime can do):
//  a user end hook that exits through a reference saved before the runner loaded is not seen: the line is right in effect, wrong in wording only; nothing to expect.
//  the binding's Node run needs Node 22.18 or later (type stripping) while engines allows 22.17: a limit of the version floor, shown by CI's 22.17 lane, not by a test of a gap.
//
// Gaps whose new test is here:
//  two spellings of one manifest path under --test-isolation=none are not caught by the shared-path guard
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { runCase } = require('../fixtures/needs/spawn');
const { closed } = require('./gaps/closed');

const R = path.join(__dirname, '..');
const FEATURE = 'Feature: Sandboxed\n  Scenario: a sandboxed run is confined\n    Given a thing\n';
/** A test file whose one call claims the manifest path as spelled. @param {string} manifest */
const entry = (manifest) => `const path = require('node:path');\nconst gnt = require(${JSON.stringify(path.join(R, 'index.js'))});\n`
  + `gnt.runFeatures(path.join(__dirname, 'features'), { sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }, { manifest: ${JSON.stringify(manifest)} });\n`;

/** The spelling of the flag the Node on the PATH accepts (22.17, the floor, may know only the experimental one; first review, F9), or null. */
const ISOLATION_NONE = ['--test-isolation=none', '--experimental-test-isolation=none']
  .find((f) => spawnSync('node', [f, '-e', '0'], { encoding: 'utf8' }).status === 0) ?? null;

test('Node gap "manifest path spellings under isolation none": two test files in one process claiming one path spelled two ways are both run; the same spelling twice is refused (the control)', { timeout: 120000, skip: ISOLATION_NONE ? false : 'this Node has no way to run with isolation none (before 22.8)' }, () => {
  const run = (/** @type {string} */ a, /** @type {string} */ b) => runCase('Node', {
    features: { 'sandbox.feature': FEATURE }, body: '', entries: { a: entry(a), b: entry(b) }, args: [/** @type {string} */ (ISOLATION_NONE)], read: ['m.ndjson'],
  });
  const same = run('m.ndjson', 'm.ndjson');
  assert.notStrictEqual(same.status, 0, `the control: one spelling twice is refused:\n${same.out}`);
  const spelled = run('m.ndjson', './m.ndjson');
  assert.strictEqual(spelled.status, 0,
    `${closed('manifest path spellings under isolation none', 'a --test-isolation=none run with two spellings of one manifest path')}\n${spelled.out}`);
});
