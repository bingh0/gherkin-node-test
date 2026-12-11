// @ts-check
'use strict';
// Steps for scope/0.13/features/feature-names.feature (D95, D96, D145).
//
// Each scenario writes the folder it describes into a temporary directory,
// with a test file that runs it through the JavaScript runner, and spawns
// Node on it (the scenarios say "the suite runs" or "in either runner"; the
// Rust runner is judged in its own repository). The refusal's place is
// relative to the working directory, so the child runs inside the temporary
// directory (under the fixtures' write-allowed output directory, so the Deno lane may write it) and the folder is `features/` there, as the scenarios write it.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ROOT, OUT_DIR } = require('./world');
const { NODE_TEST } = require('../../fixtures/child-env');

const INDEX = path.join(ROOT, 'index.js');

/** @typedef {{ name: string, feature: string, title: string }} FileSpec */

/** @param {any} w @param {string} folder @param {string} name @param {string} feature @param {string} title */
function hold(w, folder, name, feature, title) {
  w.folder = folder;
  w.files = [...(w.files || []), /** @type {FileSpec} */ ({ name, feature, title })];
}

/**
 * Write the folder and its test file, run Node over it, remove the directory.
 * The scenario line of each file is line 2 (the header is line 1).
 * @param {any} w
 */
function runSuite(w) {
  const dir = fs.mkdtempSync(path.join(OUT_DIR, 'gnt-names-'));
  try {
    fs.mkdirSync(path.join(dir, w.folder));
    for (const f of w.files) {
      fs.writeFileSync(path.join(dir, w.folder, f.name),
        `Feature: ${f.feature}\n  Scenario: ${f.title}\n    Given a step is taken\n`);
    }
    const definers = w.files.map((/** @type {FileSpec} */ f) => `  ${JSON.stringify(f.name.replace(/\.feature$/, ''))}: `
      + "(reg) => { reg.define(/^a step is taken$/, () => { console.log('gnt-fixture: a scenario step ran'); }); },").join('\n');
    fs.writeFileSync(path.join(dir, 'suite.test.js'),
      `const { runFeatures } = require(${JSON.stringify(INDEX)});\n`
      + `runFeatures(${JSON.stringify(path.join(dir, w.folder))}, {\n${definers}\n});\n`);
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const r = spawnSync('node', [...NODE_TEST, 'suite.test.js'], { cwd: dir, encoding: 'utf8', env });
    if (r.error) throw new Error(`cannot run node: ${r.error.message}`);
    w.status = r.status;
    w.out = r.stdout + r.stderr;
    w.shownDir = w.folder;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  reg.define(/^the folder "([^"]+)" holds "([^"]+)", declaring the feature "([^"]+)", and "([^"]+)", declaring the feature "([^"]+)"$/,
    (w, folder, a, featureA, b, featureB) => {
      hold(w, folder, a, featureA, '');
      hold(w, folder, b, featureB, '');
    });

  reg.define(/^each of the two files holds a scenario titled "([^"]+)"$/, (w, title) => {
    for (const f of w.files) f.title = title;
  });

  reg.define(/^the folder "([^"]+)" holds "([^"]+)", declaring the feature "([^"]+)", with a scenario titled "([^"]+)"$/,
    (w, folder, name, feature, title) => hold(w, folder, name, feature, title));

  reg.define(/^the folder holds "([^"]+)", declaring the feature "([^"]+)", with a scenario titled "([^"]+)"$/,
    (w, name, feature, title) => hold(w, w.folder, name, feature, title));

  // The scenario gives the two files no titles; each gets one of its own.
  reg.define(/^the folder "([^"]+)" holds "([^"]+)" and "([^"]+)", each declaring the feature "([^"]+)"$/,
    (w, folder, a, b, feature) => {
      hold(w, folder, a, feature, `${a} shows its total`);
      hold(w, folder, b, feature, `${b} shows its total`);
    });

  reg.define(/^the suite runs$/, (w) => runSuite(w));
  reg.define(/^the suite runs in either runner$/, (w) => runSuite(w));

  reg.define(/^the reader of the verdict sees two different test names for the two scenarios, one naming "([^"]+)" and one naming "([^"]+)"$/,
    (w, first, second) => {
      assert.strictEqual(w.status, 0, w.out);
      // the scenarios' tests: the runner's own checks are titled by file name, not feature name
      const names = [...w.out.matchAll(/^✔ (\S.*? :: .+?) \(\d/gm)].map((m) => m[1])
        .filter((n) => !n.endsWith(' :: step definitions are complete and unambiguous'));
      assert.deepStrictEqual(names.sort(), [`${first} :: ${w.files[0].title}`, `${second} :: ${w.files[1].title}`].sort(), w.out);
      assert.strictEqual(new Set(names).size, 2, 'two different test names');
      assert.ok(w.out.includes('gnt-fixture: a scenario step ran'), 'the scenarios really ran');
    });

  reg.define(/^the system receives a failure code from the process$/, (w) => {
    assert.ok(typeof w.status === 'number' && w.status !== 0, `a failure code, got ${w.status}:\n${w.out}`);
  });

  reg.define(/^the author sees a refusal that names both scenarios, "([^"]+)" and "([^"]+)", and the line of each$/,
    (w, first, second) => {
      const place = (/** @type {string} */ file) => `${w.shownDir}/${file}:2`;
      const a = w.files.find((/** @type {FileSpec} */ f) => f.name === first);
      const b = w.files.find((/** @type {FileSpec} */ f) => f.name === second);
      const line = w.out.split('\n').find((/** @type {string} */ l) => l.includes('error[duplicate-test-name]'));
      assert.ok(line, `a refusal named duplicate-test-name:\n${w.out}`);
      assert.ok(line.includes(`${place(first)}: error[duplicate-test-name]`), line);
      assert.ok(line.includes(`"${a.title}"`) && line.includes(`"${b.title}"`), `both scenarios by title:\n${line}`);
      assert.ok(line.includes(place(second)), `the second file and its line:\n${line}`);
    });

  reg.define(/^no scenario from either file runs$/, (w) => {
    assert.ok(/error\[duplicate-test-name\]/.test(w.out), `the refusal is shown, so this run held the files:\n${w.out}`);
    // step-lint: allow unearned-absence -- guarded: the refusal is asserted above, and the D95 scenario asserts this same marker on a run where scenarios do run
    assert.ok(!w.out.includes('gnt-fixture: a scenario step ran'), `no step ran:\n${w.out}`);
    // step-lint: allow unearned-absence -- guarded: the refusal is asserted above, and the D95 scenario matches these same passing lines on a run where scenarios do run
    assert.ok(!/^✔ Counter/m.test(w.out), `no scenario test passed:\n${w.out}`);
  });

  reg.define(/^the run names both "([^"]+)" and "([^"]+)"$/, (w, first, second) => {
    const line = w.out.split('\n').find((/** @type {string} */ l) => l.includes('error[duplicate-feature-name]'));
    assert.ok(line, `a refusal named duplicate-feature-name:\n${w.out}`);
    assert.ok(line.includes(`${w.shownDir}/${first}:1: error[duplicate-feature-name]`), line);
    assert.ok(line.includes(`${w.shownDir}/${second}:1`), line);
  });
};
