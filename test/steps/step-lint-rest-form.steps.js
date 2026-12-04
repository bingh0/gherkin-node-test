// @ts-check
'use strict';
// Steps for scope/0.13/features/step-lint-rest-form.feature (D33).
//
// The finding is read through the pure lint, lintStepDefinitionSource, on the
// line each row names. "the suite still runs" is observed on every runtime
// (D153): each of Node, Bun, Deno and vitest runs a suite of its own, built in
// a temporary folder from code (under fixtures/.manifest-out, git-ignored), that
// holds a rest-form step the lint sights.
// Each row's own line is the step a run executes (a .ts file: Node 24, Bun, Deno
// and vitest read type annotations), so a row can go red by itself.
// The temporary folder is removed after the four runs; no fixture file of this
// kind is committed.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { spawnSync } = require('node:child_process');
const { lintStepDefinitionSource } = require('../../index.js');
const { ROOT } = require('./world');
const { NODE_TEST, stripTypesFlags } = require('../../fixtures/child-env');

// A rest parameter is written in two pieces inside every string of this file:
// the step lint reads its source text, and a whole rest form in a string would
// be a finding of its own.
const REST = '.' + '..';
const RUNTIMES = /** @type {const} */ (['Node', 'Bun', 'Deno', 'vitest']);
const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
const OUT_ROOT = path.join(ROOT, 'fixtures', '.manifest-out');

/**
 * The line of each outline row of the feature, by its spelling. The Given step
 * checks that the row's own line is this one, so the table cannot drift from
 * the feature.
 */
const ROW_LINES = /** @type {Record<string, string>} */ ({
  'written with type annotations': `reg.define(/^I add (\\d+)$/, (w: World, ${REST}args: string[]) => {})`,
  'written without the world parameter': `reg.define(/^I add (\\d+)$/, (${REST}args) => {})`,
  'written destructured': `reg.define(/^I add (\\d+)$/, (w, ${REST}[amount]) => {})`,
  'in a wrapper type': `type TableStep = (w: World, ${REST}args: string[]) => void`,
});
const SPELLINGS = Object.keys(ROW_LINES);

/**
 * The step code of one row, made to run: the row's line with its own pattern
 * and a body that leaves a mark file (a console line is not a fact a vitest run
 * keeps in its output). The wrapper type's row is the type of a define wrapper.
 * The result is a rest form the lint sights (the Then checks that first).
 * @param {string} spelling
 * @param {string} markFile
 * @returns {string}
 */
function runStep(spelling, markFile) {
  const n = SPELLINGS.indexOf(spelling);
  const mark = `{ fs.writeFileSync(${JSON.stringify(markFile)}, 'ran'); }`;
  const line = ROW_LINES[spelling];
  if (line.startsWith('type ')) {
    return `${line};\n`
      + `const wrap = (re: RegExp, fn: TableStep) => reg.define(re, fn);\n`
      + `wrap(/^row ${n}$/, (w, ${REST}args) => ${mark});`;
  }
  return line.replace('^I add ', `^row ${n}: I add `).replace(/\{\}\)$/, `${mark})`);
}

/** @type {Map<string, { status: number | null, out: string, marks: Set<string> }> | null} */
let runsCache = null;

/**
 * Build the suite of one runtime in a temporary folder named with this
 * process's id, run it there, and remove the folder. The suite holds the four
 * rows' own steps, one scenario each, in a .ts entry.
 * @param {typeof RUNTIMES[number]} runtime
 * @returns {{ status: number | null, out: string, marks: Set<string> }}
 */
function runSuiteOn(runtime) {
  // Under fixtures/.manifest-out (git-ignored, writable in the Deno CI lane), as the
  // other tests keep their own output; the name carries this process's id.
  fs.mkdirSync(OUT_ROOT, { recursive: true });
  const dir = fs.mkdtempSync(path.join(OUT_ROOT, `u14-lint-${process.pid}-`));
  try {
    const features = path.join(dir, 'features');
    fs.mkdirSync(features);
    fs.writeFileSync(path.join(features, 'rest.feature'), 'Feature: the four spellings\n'
      // A data table makes a step produce one argument more than its captures: a world-first
      // callback `(w, ...args)` declares as many parameters as one capture, so without the
      // table it would pass the args-consumption guard with no help from the rest exemption.
      + SPELLINGS.map((sp, n) => `  Scenario: row ${n}\n    Given ${n === SPELLINGS.indexOf('in a wrapper type')
        ? `row ${n}` : `row ${n}: I add 1\n      | a |`}\n`).join(''));
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}\n');
    const dirLiteral = JSON.stringify(features);
    const steps = `(reg: any) => {\ntype World = Record<string, unknown>;\n`
      + SPELLINGS.map((sp, n) => runStep(sp, path.join(dir, `ran-${n}.txt`))).join('\n') + '\n}';
    const entry = path.join(dir, 'rest.test.ts');
    /** @type {[string, string[]]} */
    let command;
    if (runtime === 'vitest') {
      const runnerUrl = pathToFileURL(path.join(ROOT, 'vitest.mjs')).href;
      fs.writeFileSync(entry, `import * as fs from 'node:fs';\nimport { runFeatures } from ${JSON.stringify(runnerUrl)};\n`
        + `runFeatures(${dirLiteral}, { rest: ${steps} });\n`);
      fs.writeFileSync(path.join(dir, 'vitest.config.mjs'),
        "export default { test: { include: ['rest.test.ts'] } };\n");
      command = ['node', [VITEST_BIN, 'run', '--config', path.join(dir, 'vitest.config.mjs')]];
    } else {
      const runnerPath = JSON.stringify(path.join(ROOT, 'index.js'));
      fs.writeFileSync(entry, `import * as fs from 'node:fs';\nimport { createRequire } from 'node:module';\n`
        + `const require = createRequire(import.meta.url);\n`
        + `const { test } = require(${runtime === 'Bun' ? "'bun:test'" : "'node:test'"});\n`
        + `const { runFeatures } = require(${runnerPath});\n`
        + `test('the suite', () => {});\n`
        + `runFeatures(${dirLiteral}, { rest: ${steps} });\n`);
      command = runtime === 'Node' ? ['node', [...stripTypesFlags(), ...NODE_TEST, entry]]
        : runtime === 'Bun' ? ['bun', ['test', entry]]
          : ['deno', ['test', '--no-check', '--allow-read', `--allow-write=${dir}`, entry]];
    }
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const r = spawnSync(command[0], command[1], { cwd: dir, encoding: 'utf8', env, timeout: 240000 });
    if (r.error) throw new Error(`cannot run ${runtime} on this host (${command[0]}): ${r.error.message}`);
    const marks = new Set(SPELLINGS.filter((_, n) => fs.existsSync(path.join(dir, `ran-${n}.txt`))));
    return { status: r.status, out: r.stdout + r.stderr, marks };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** @returns {Map<string, { status: number | null, out: string, marks: Set<string> }>} */
function runsOfTheSuite() {
  if (!runsCache) {
    // Filled whole before it is kept: a runtime that cannot run throws, and a half-filled
    // cache would let the later rows pass over the runtimes that never ran.
    const runs = new Map();
    for (const runtime of RUNTIMES) runs.set(runtime, runSuiteOn(runtime));
    runsCache = runs;
  }
  return runsCache;
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  // --- Givens ---------------------------------------------------------------

  reg.define(/^step code in which a step takes whatever arrives in the rest form, (.+), on the line `(.+)`$/,
    (w, /** @type {string} */ spelling, /** @type {string} */ line) => {
      if (spelling in ROW_LINES) assert.strictEqual(line, ROW_LINES[spelling], 'the step map holds the feature\'s own line for this row');
      w.spelling = spelling;
      w.src = line;
    });

  reg.define(/^the line carries a marker that names its rule and gives a reason$/, (w) => {
    w.unmarked = w.src;
    w.src = `// step-lint: allow rest-signature -- takes whatever arrives by design\n${w.src}`;
  });

  // --- Whens ----------------------------------------------------------------

  reg.define(/^the step lint reads the step code with its default settings$/, (w) => {
    w.findings = lintStepDefinitionSource(w.src, 'steps.js');
  });

  // --- Thens ----------------------------------------------------------------

  reg.define(/^the step author sees a finding for that line naming the rule, the line and the marker that would sanction it$/,
    (w) => {
      const found = w.findings.filter((/** @type {any} */ f) => f.rule === 'rest-signature');
      assert.strictEqual(found.length, 1, `one rest-signature finding:\n${JSON.stringify(w.findings, null, 1)}`);
      assert.strictEqual(found[0].line, 1, 'the finding names the line');
      assert.match(found[0].message, /^steps\.js:1: rest-form step callback/,
        'the message names the file and the line');
      assert.ok(found[0].message.includes('// step-lint: allow rest-signature -- <why this step takes whatever arrives>'),
        `the message names the marker that would sanction it:\n${found[0].message}`);
    });

  reg.define(/^the step author sees no finding for that line$/, (w) => {
    // The same line without its marker is sighted: the marker is what quiets it.
    assert.ok(lintStepDefinitionSource(w.unmarked, 'steps.js').some((/** @type {any} */ f) => f.rule === 'rest-signature'),
      'the line without its marker is a finding');
    assert.deepStrictEqual(w.findings, [], `the sanctioned line gives no finding:\n${JSON.stringify(w.findings, null, 1)}`);
  });

  reg.define(/^the suite still runs, since the finding blocks no run$/, (w) => {
    // The step the four runs execute for this row is one the lint sights: prove
    // that first, so a green run proves something about a flagged step.
    const code = runStep(w.spelling, 'ran.txt');
    assert.ok(lintStepDefinitionSource(code, 'rest.test.ts').some((f) => f.rule === 'rest-signature'),
      `the row's run step is a rest form the lint sights:\n${code}`);
    // Every runtime is judged before the row fails, so one runtime's failure hides no other's.
    /** @type {string[]} */
    const failures = [];
    for (const [runtime, r] of runsOfTheSuite()) {
      // The row's own mark first: a runner that refuses this spelling fails this row alone.
      if (!r.marks.has(w.spelling)) failures.push(`${runtime} did not run the step of the row ${w.spelling}:\n${r.out}`);
      // A red run that lacks another row's mark is that row's failure, not this one's.
      else if (r.marks.size === SPELLINGS.length && r.status !== 0) {
        failures.push(`${runtime} does not run the suite green with the flagged step (status ${r.status}):\n${r.out}`);
      }
    }
    assert.strictEqual(failures.length, 0, failures.join('\n---\n'));
  });
};
