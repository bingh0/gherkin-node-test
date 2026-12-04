// @ts-check
'use strict';
// Steps for scope/0.13/features/frozen-definitions.feature (D13, D14, D119).
//
// The two scenarios that end with a process's success or failure code build a
// small project from code in a scratch folder (a feature, a steps file whose
// definition sits at the line the scenario names, a test file) and run it with
// `node --test` in a real subprocess, from that folder: the refusal names the
// place relative to the working directory, so "counter.steps.js", line 12 is
// exactly what it prints. The other three build a hand-built tool: a module
// written to the scratch folder from code, whose definition sits at the line
// the scenario names, loaded in this process and called with a StepRegistry.
// The place a refusal names is the file of that module and its line; the
// scratch path before the file name is not part of the scenario. The refusal
// is judged by the step and then shown through a stubbed runFeatures
// (world.showRefusal), the way a test file's own run would show it: this
// process is the test's, not the tool's, and nothing edits the record. The four runtimes are proved in
// test/frozen-definitions.test.js.
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { StepRegistry, parseFeature, executeSteps } = require('../../index.js');
const { outPath, ROOT, showRefusal } = require('./world');
const { NODE_TEST } = require('../../fixtures/child-env');

const FROZEN = 'The set of definitions is frozen once matching has started.';
const DEFINE_FIRST = 'Define every step before the first scenario runs.';

let scratches = 0;

/** A fresh scratch folder under the Deno-writable out dir. @returns {string} */
function scratch() {
  const dir = outPath(`frozen-${process.pid}-${scratches++}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** A handler that declares what its pattern captures (the runner's guard refuses any other). @param {string} src */
const handlerSource = (src) => `(w, n) => { console.log(${JSON.stringify(`gnt-run: ${src} ran with `)} + n); }`;

/**
 * The text of a module whose line `line` is `code`, the lines before it
 * filled with comments, wrapped as `module.exports = (reg) => { ... };`.
 * @param {number} line @param {string} before lines to put just after the opening, before the padding
 * @param {string} code
 */
function moduleWithLineAt(line, before, code) {
  const lines = ["'use strict';", 'module.exports = (reg) => {'];
  for (const b of before.split('\n').filter(Boolean)) lines.push(b);
  while (lines.length < line - 1) lines.push('  //');
  lines.push(code);
  lines.push('};');
  assert.strictEqual(lines.indexOf(code) + 1, line, 'the definition is at the line the scenario names');
  return `${lines.join('\n')}\n`;
}

/**
 * The steps file of the counter project. With a rival, the code of the step
 * "I add" defines it (and catches the refusal) at the line the scenario names;
 * the first definitions follow. Without one, the two patterns only.
 * @param {{ add: string, counter: string, rival?: { pattern: string, line: number } }} w
 */
function counterSteps(w) {
  const lines = ["'use strict';", 'module.exports = (reg) => {'];
  if (!w.rival) {
    lines.push(`  reg.define(${w.add}, ${handlerSource(w.add)});`, `  reg.define(${w.counter}, ${handlerSource(w.counter)});`, '};');
    return `${lines.join('\n')}\n`;
  }
  lines.push(`  reg.define(${w.add}, (w, n) => {`, `    console.log(${JSON.stringify(`gnt-run: ${w.add} ran with `)} + n);`, '    try {');
  while (lines.length < w.rival.line - 1) lines.push('      //');
  lines.push(`      reg.define(${w.rival.pattern}, ${handlerSource('rival')});`);
  assert.strictEqual(lines.length, w.rival.line, 'the rival definition is at the line the scenario names');
  lines.push("    } catch { console.log('gnt-run: the step caught the refusal'); }", '    w.n = n;', '  });',
    `  reg.define(${w.counter}, ${handlerSource(`first ${w.counter}`)});`, '};');
  return `${lines.join('\n')}\n`;
}

/**
 * The refusal a step made (the frame keeps the process red until a run shows it
 * and the caller shows it: showRefusal) and return it.
 * @param {() => void} fn @returns {Error}
 */
function refusalOf(fn) {
  try { fn(); } catch (e) {
    assert.ok(e instanceof Error && /error\[late-definition\]/.test(e.message), `a refusal on record, got ${e}`);
    return e;
  }
  return assert.fail('the definition must be refused');
}

/** @param {string} text a refusal's message @param {string} base @param {number} line */
function namesPlace(text, base, line) {
  return new RegExp(`^(?:.*/)?${base.replace(/\./g, '\\.')}:${line}: error\\[late-definition\\]: `).test(text);
}

/** @param {import('../../index.js').StepRegistry} reg */
module.exports = (reg) => {
  // --- the given of the two subprocess scenarios ------------------------------

  reg.define(
    /^a step author in the JavaScript runner defines, before the first scenario runs, a pattern for "I add" followed by a number, `(\/.+\/)`, and a pattern for "the counter is" followed by a number, `(\/.+\/)`$/,
    (w, add, counter) => {
      w.add = add;
      w.counter = counter;
    });

  reg.define(/^a feature holds the sentences "(.+)" and "(.+)"$/, (w, first, second) => {
    w.sentences = [first, second];
  });

  reg.define(/^a feature holds the sentence "(.+)" followed by the sentence "(.+)"$/, (w, first, second) => {
    w.sentences = [first, second];
  });

  reg.define(
    /^the code of the step "(.+)" defines a second, rival pattern for "the counter is" followed by a number, `(\/.+\/)`, at line (\d+) of "(.+)", when it runs$/,
    (w, sentence, rival, line, file) => {
      assert.strictEqual(sentence, w.sentences[0]);
      w.rival = { pattern: rival, line: Number(line), file };
    });

  reg.define(/^the suite runs$/, (w) => {
    const dir = scratch();
    w.dir = dir;
    fs.writeFileSync(path.join(dir, 'counter.feature'),
      `Feature: Counter\n\n  Scenario: counting\n${w.sentences.map((/** @type {string} */ s) => `    Given ${s}\n`).join('')}`);
    const steps = w.rival?.file ?? 'counter.steps.js';
    fs.writeFileSync(path.join(dir, steps), counterSteps(w));
    fs.writeFileSync(path.join(dir, 'run.entry.js'),
      `'use strict';\nconst { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\n`
      + `runFeatures(__dirname, { counter: require('./${steps}') });\n`);
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const r = spawnSync('node', [...NODE_TEST, 'run.entry.js'], { cwd: dir, encoding: 'utf8', env });
    w.run = { status: r.status, out: r.stdout + r.stderr };
  });

  reg.define(
    /^the run shows "(.+)" running the code of `(\/.+\/)` and "(.+)" running the code of `(\/.+\/)`$/,
    (w, first, add, second, counter) => {
      assert.deepStrictEqual([first, second], w.sentences);
      for (const [pattern, n] of /** @type {[string, string][]} */ ([[add, '3'], [counter, '3']])) {
        assert.ok(w.run.out.includes(`gnt-run: ${pattern} ran with ${n}`), `the run shows ${pattern} running:\n${w.run.out}`);
      }
    });

  reg.define(/^the system receives a success code from the process$/, (w) => {
    assert.strictEqual(w.run.status, 0, w.run.out);
  });

  reg.define(/^the system receives a failure code from the process$/, (w) => {
    assert.ok(typeof w.run.status === 'number' && w.run.status !== 0, `a failure code, got ${w.run.status}:\n${w.run.out}`);
  });

  reg.define(/^the step author sees a refusal saying the set of definitions is frozen once matching has started$/, (w) => {
    assert.ok(w.run.out.includes(`error[late-definition]: `) && w.run.out.includes(FROZEN), w.run.out);
  });

  reg.define(/^the refusal says every step is defined before the first scenario runs$/, (w) => {
    assert.ok(w.run.out.includes(DEFINE_FIRST), w.run.out);
  });

  reg.define(/^the refusal names "(.+)", line (\d+)$/, (w, file, line) => {
    // A subprocess run names the file as the folder it ran in sees it; a
    // hand-built tool's refusal is in w.refusal.
    const text = w.refusal ? w.refusal.message : w.run.out;
    const found = w.refusal ? namesPlace(text, file, Number(line)) : text.includes(`${file}:${line}: error[late-definition]: `);
    assert.ok(found, `the refusal names ${file}, line ${line}:\n${text}`);
  });

  reg.define(/^the run shows "(.+)" running the code of the first definition$/, (w, sentence) => {
    assert.strictEqual(sentence, w.sentences[1]);
    // Every line the project's code printed, in order: the first definition ran, the rival never did.
    const said = w.run.out.split('\n').filter((/** @type {string} */ l) => l.startsWith('gnt-run: ')).map((/** @type {string} */ l) => l.trim());
    assert.deepStrictEqual(said, [
      `gnt-run: ${w.add} ran with 3`,
      'gnt-run: the step caught the refusal',
      `gnt-run: first ${w.counter} ran with 3`,
    ], w.run.out);
  });

  // --- a hand-built tool --------------------------------------------------------

  reg.define(/^a hand-built tool on the JavaScript runner that has defined a pattern for "I add" followed by a number, `(\/.+\/)`$/, (w, add) => {
    w.tool = new StepRegistry();
    w.tool.define(new RegExp(add.slice(1, -1)), (/** @type {any} */ _w, /** @type {string} */ _n) => {});
  });

  reg.define(/^the tool has looked up the sentence "(.+)" without running any step$/, (w, sentence) => {
    assert.ok(w.tool.find(sentence), 'the sentence is bound');
  });

  reg.define(/^a hand-built tool on the JavaScript runner that has run its steps once$/, async (w) => {
    w.tool = new StepRegistry();
    w.tool.define(/^I add (\d+)$/, (/** @type {any} */ _w, /** @type {string} */ _n) => {});
    w.steps = parseFeature('Feature: tool\n  Scenario: once\n    Given I add 3\n').scenarios[0].steps;
    w.checked = w.tool.steps;
    await executeSteps(w.steps, w.tool, {});
  });

  reg.define(/^a hand-built tool on the JavaScript runner that has looked up the sentence "(.+)"$/, (w, sentence) => {
    w.tool = new StepRegistry();
    w.tool.define(/^I add (\d+)$/, (/** @type {any} */ _w, /** @type {string} */ _n) => {});
    assert.ok(w.tool.find(sentence), 'the sentence is bound');
  });

  reg.define(/^the runner cannot read the file and line of the tool's code that makes its next definition$/, (w) => {
    w.unplaced = true;
  });

  /** The tool's module: its definition at `line` of `file`, loaded from the scratch folder. */
  const defineFrom = async (/** @type {any} */ w, /** @type {string} */ pattern, /** @type {number} */ line, /** @type {string} */ file) => {
    const dir = scratch();
    const target = path.join(dir, file);
    fs.writeFileSync(target, moduleWithLineAt(line, '', `  reg.define(${pattern}, (w, n) => {});`));
    w.refusal = refusalOf(() => require(target)(w.tool));
    await showRefusal(w.refusal);
  };

  reg.define(/^the tool defines a new pattern for "the total is" followed by a number, `(\/.+\/)`, at line (\d+) of "(.+)"$/, async (w, pattern, line, file) => {
    await defineFrom(w, pattern, Number(line), file);
  });

  reg.define(/^the tool defines a new pattern for "the total is" followed by a number, `(\/.+\/)`, at line (\d+) of "(.+)", before its second run$/, async (w, pattern, line, file) => {
    await defineFrom(w, pattern, Number(line), file);
  });

  reg.define(/^the tool defines a new pattern for "the total is" followed by a number, `(\/.+\/)`$/, async (w, pattern) => {
    assert.ok(w.unplaced);
    // Code built at run time has no file of its own: the frame cannot read a place.
    w.refusal = refusalOf(() => new Function('reg', `reg.define(${pattern}, (w, n) => {});`)(w.tool));
    await showRefusal(w.refusal);
  });

  reg.define(/^the tool's author sees a refusal saying the set of definitions is frozen once matching has started$/, (w) => {
    assert.ok(w.refusal.message.includes('error[late-definition]: '), w.refusal.message);
    assert.ok(w.refusal.message.includes(FROZEN), w.refusal.message);
    assert.ok(w.refusal.message.includes(DEFINE_FIRST), w.refusal.message);
    assert.strictEqual(w.tool.find('the total is 5'), null, 'nothing was bound');
  });

  reg.define(/^the refusal says the place of the definition could not be found$/, (w) => {
    assert.ok(w.refusal.message.endsWith('The place of this definition could not be found.'), w.refusal.message);
  });

  reg.define(/^the refusal names no file and no line$/, (w) => {
    // Nothing between the name and the pattern, nothing between the pattern and the template's own words:
    // the whole message is the template's no-place form around the one pattern.
    const head = 'error[late-definition]: ';
    const tail = ` is defined after the runner began looking up sentences. ${FROZEN} ${DEFINE_FIRST} The place of this definition could not be found.`;
    const m = w.refusal.message;
    assert.ok(m.startsWith(head) && m.endsWith(tail), `the message is the no-place template:\n${m}`);
    assert.match(m.slice(head.length, m.length - tail.length), /^\/[^/]+\/$/, 'only the pattern stands between the name and the template');
  });

  reg.define(/^the second run binds the same definitions the first run checked$/, async (w) => {
    assert.deepStrictEqual(w.tool.steps, w.checked, 'the definitions are the ones the first run checked');
    await executeSteps(w.steps, w.tool, {});
    assert.strictEqual(w.tool.find('the total is 5'), null, 'the refused pattern binds nothing');
  });
};
