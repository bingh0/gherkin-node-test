// @ts-check
'use strict';
// test/working-folder.test.js -- unit 32 (D174): a feature folder and a manifest path given as relative
// paths are resolved once, at the runFeatures call. A step that changes the working folder afterwards
// moves neither the manifest nor the file a row names. Every row but the last four (how a refused folder is
// printed) is a real run of the runtime it names, in a generated project under the system's temporary folder
// (Bun's check finds its test file by name, which must not sit where this repository's own discovery looks).
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const url = require('node:url');
const { spawnSync } = require('node:child_process');
const { NODE_TEST } = require('../fixtures/child-env');
const { runFeatures } = require('../index');

const ROOT = path.join(__dirname, '..');
const isBun = !!process.versions.bun;
const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);
const SKIP = isBun || isDeno ? 'spawns node, bun, deno and vitest from Node' : false;
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const FEATURE = 'Feature: counter\n\n  Scenario: a step moves away\n    Given the working folder is changed\n\n'
  + '  Scenario: a later one\n    Given a step\n';
const EXPECTED = '{"run-manifest":1}\n{"file":"features/counter.feature","title":"a later one","status":"passed"}\n'
  + '{"file":"features/counter.feature","title":"a step moves away","status":"passed"}\n';
const DEFINERS = `{ counter: (reg) => {
  reg.define(/^the working folder is changed$/, () => { process.chdir(OTHER); });
  reg.define(/^a step$/, () => {});
} }`;
const CALL = `runFeatures('features', ${DEFINERS}, { manifest: 'run-manifest.ndjson' });\n`;

/** @param {string} dir @returns {string[]} */
const tree = (dir) => /** @type {string[]} */ (fs.readdirSync(dir, { recursive: true }))
  .map((f) => String(f).split(path.sep).join('/')).filter((f) => !f.startsWith('node_modules')).sort();

/** The command of each runtime, run in the project's folder. */
const RUNTIMES = {
  Node: {
    file: 'run.entry.js',
    source: (/** @type {string} */ other) => `const { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\nconst OTHER = ${JSON.stringify(other)};\n${CALL}`,
    command: () => ['node', [...NODE_TEST, 'run.entry.js']],
  },
  'Bun through the check': {
    file: 'counter.test.js',
    source: (/** @type {string} */ other) => `const { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\nconst OTHER = ${JSON.stringify(other)};\n${CALL}`,
    command: () => ['bun', [path.join(ROOT, 'bun-check.js')]],
  },
  Deno: {
    file: 'run.entry.js',
    source: (/** @type {string} */ other) => `const { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\nconst OTHER = ${JSON.stringify(other)};\n${CALL}`,
    // Changing and reading the working folder needs read permission.
    command: (/** @type {string} */ dir) => ['deno', ['test', '--no-check', '--allow-read', '--allow-env', '--allow-run', `--allow-write=${dir}`, 'run.entry.js']],
  },
  vitest: {
    file: 'counter.vitest-spec.mjs',
    source: (/** @type {string} */ other) => `import { runFeatures } from ${JSON.stringify(url.pathToFileURL(path.join(ROOT, 'vitest.mjs')).href)};\n`
      + `const OTHER = ${JSON.stringify(other)};\n${CALL}`,
    command: () => ['node', [path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--config', 'vitest.config.mjs']],
  },
};
// The reporter places the manifest: a whole call, and a shard (`only`) of the same folder.
for (const [name, options] of [['vitest with the reporter', ''], ['a vitest shard', "only: ['counter'], "]]) {
  RUNTIMES[/** @type {'vitest'} */ (name)] = { ...RUNTIMES.vitest,
    source: (/** @type {string} */ other) => RUNTIMES.vitest.source(other).replace("{ manifest:", `{ ${options}manifest:`),
  };
}

for (const [name, rt] of Object.entries(RUNTIMES)) {
  for (const withFeatures of [true, false]) {
    test(`D174 on ${name}: a step changes the working folder to one ${withFeatures ? 'with' : 'without'} a features folder, and the manifest of relative paths is placed where it was asked for`, { skip: SKIP, timeout: 120000 }, () => {
      const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'gnt-wf-')));
      try {
        const dir = path.join(base, 'project');
        const other = path.join(base, 'other');
        fs.mkdirSync(path.join(dir, 'features'), { recursive: true });
        fs.mkdirSync(path.join(other, withFeatures ? 'features' : 'elsewhere'), { recursive: true });
        fs.writeFileSync(path.join(dir, 'features', 'counter.feature'), FEATURE);
        fs.writeFileSync(path.join(dir, 'run-manifest.ndjson'), SEED);
        fs.writeFileSync(path.join(dir, rt.file), rt.source(other));
        fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"commonjs"}\n'); // Deno reads require() only so
        if (name.includes('vitest')) {
          const reporters = name === 'vitest' ? '' : `, reporters: ['default', ${JSON.stringify(path.join(ROOT, 'vitest-reporter.mjs'))}]`;
          fs.writeFileSync(path.join(dir, 'vitest.config.mjs'), `export default { test: { include: ['*.vitest-spec.mjs'], watch: false${reporters} } };\n`);
          fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
        }
        const before = tree(other);
        const env = { ...process.env, NO_COLOR: '1' };
        delete env.NODE_TEST_CONTEXT;
        delete env.NODE_OPTIONS;
        const [cmd, args] = /** @type {[string, string[]]} */ (rt.command(dir));
        const r = spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', env, timeout: 100000 });
        const out = `${r.stdout}\n${r.stderr}`;
        if (r.error) throw r.error;
        assert.strictEqual(r.status, 0, out);
        assert.strictEqual(fs.readFileSync(path.join(dir, 'run-manifest.ndjson'), 'utf8'), EXPECTED, out);
        assert.deepStrictEqual(tree(other), before, 'nothing is written in the folder the step moved to');
        assert.ok(!fs.existsSync(path.join(dir, 'run-manifest.ndjson.pending')), out);
      } finally { fs.rmSync(base, { recursive: true, force: true }); }
    });
  }
}

// D174, "resolved once, when the call is made": also before the definers, which run inside the call. A Bun run
// reports its rows to the check, and each shard of a split folder reports its own part: each names the folder itself.
/** @type {Record<string, { rt: string, files: (call: (only: string[]) => string) => Record<string, string> }>} */
const DEFINER_ROWS = {
  Node: { rt: 'Node', files: (call) => ({ 'run.entry.js': call(['aa', 'zz']) }) },
  'Bun through the check': { rt: 'Bun through the check', files: (call) => ({ 'counter.test.js': call(['aa', 'zz']) }) },
  Deno: { rt: 'Deno', files: (call) => ({ 'run.entry.js': call(['aa', 'zz']) }) },
  'two vitest shards': { rt: 'vitest', files: (call) => ({ 'aa.vitest-spec.mjs': call(['aa']), 'zz.vitest-spec.mjs': call(['zz']) }) },
};
for (const [name, row] of Object.entries(DEFINER_ROWS)) {
  test(`D174 on ${name}: a definer that changes the working folder while the file loads moves neither the features read after it nor the manifest`, { skip: SKIP, timeout: 120000 }, () => {
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'gnt-wf-')));
    try {
      fs.mkdirSync(path.join(dir, 'features'));
      fs.mkdirSync(path.join(dir, 'other'));
      for (const f of ['aa', 'zz']) fs.writeFileSync(path.join(dir, 'features', `${f}.feature`), `Feature: ${f}\n\n  Scenario: ${f} runs\n    Given a step\n`);
      const vitest = row.rt === 'vitest';
      /** @param {string[]} only the features this test file runs */
      const call = (only) => {
        const definers = only.map((f) => `${f}: (reg) => { ${f === 'aa' ? "process.chdir('other'); " : ''}reg.define(/^a step$/, () => {}); }`).join(', ');
        return (vitest ? `import { runFeatures } from ${JSON.stringify(url.pathToFileURL(path.join(ROOT, 'vitest.mjs')).href)};\n`
          : `const { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\n`)
          + `runFeatures('features', { ${definers} }, { ${vitest ? `only: ${JSON.stringify(only)}, ` : ''}manifest: 'run-manifest.ndjson' });\n`;
      };
      for (const [file, source] of Object.entries(row.files(call))) fs.writeFileSync(path.join(dir, file), source);
      fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"commonjs"}\n');
      if (vitest) {
        fs.writeFileSync(path.join(dir, 'vitest.config.mjs'), `export default { test: { pool: 'forks', include: ['*.vitest-spec.mjs'], watch: false, reporters: ['default', ${JSON.stringify(path.join(ROOT, 'vitest-reporter.mjs'))}] } };\n`);
        fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
      }
      const env = { ...process.env, NO_COLOR: '1' };
      delete env.NODE_TEST_CONTEXT;
      delete env.NODE_OPTIONS;
      const [cmd, args] = /** @type {[string, string[]]} */ (RUNTIMES[/** @type {'vitest'} */ (row.rt)].command(dir));
      const r = spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', env, timeout: 100000 });
      assert.strictEqual(r.status, 0, `${r.stdout}\n${r.stderr}`);
      assert.strictEqual(fs.readFileSync(path.join(dir, 'run-manifest.ndjson'), 'utf8'), '{"run-manifest":1}\n'
        + '{"file":"features/aa.feature","title":"aa runs","status":"passed"}\n{"file":"features/zz.feature","title":"zz runs","status":"passed"}\n');
      assert.deepStrictEqual(fs.readdirSync(path.join(dir, 'other')), []);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
}

// The second read's 6.4: a shard also reads its sibling files for their names. After a definer moved the process,
// a sibling read by the resolved folder and an own file kept under its name as given resolved apart, and the line
// named one file in each folder, in the other order.
test('D174 on two vitest shards: after a definer changed the working folder, a name declared twice is refused with both files spelled the same way, the first by name first', { skip: SKIP, timeout: 120000 }, () => {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'gnt-wf-')));
  try {
    fs.mkdirSync(path.join(dir, 'features'));
    fs.mkdirSync(path.join(dir, 'other'));
    for (const f of ['aa', 'zz']) {
      fs.writeFileSync(path.join(dir, 'features', `${f}.feature`), `Feature: twice\n\n  Scenario: ${f} runs\n    Given a step\n`);
      fs.writeFileSync(path.join(dir, `${f}.vitest-spec.mjs`), `import { runFeatures } from ${JSON.stringify(url.pathToFileURL(path.join(ROOT, 'vitest.mjs')).href)};\n`
        + `runFeatures('features', { ${f}: (reg) => { ${f === 'aa' ? "process.chdir('other'); " : ''}reg.define(/^a step$/, () => {}); } }, { only: ['${f}'] });\n`);
    }
    fs.writeFileSync(path.join(dir, 'vitest.config.mjs'), `export default { test: { pool: 'forks', include: ['*.vitest-spec.mjs'], watch: false, reporters: ['default', ${JSON.stringify(path.join(ROOT, 'vitest-reporter.mjs'))}] } };\n`);
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const [cmd, args] = /** @type {[string, string[]]} */ (RUNTIMES.vitest.command(dir));
    const r = spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', env, timeout: 100000 });
    const out = `${r.stdout}\n${r.stderr}`;
    assert.notStrictEqual(r.status, 0, out);
    assert.match(out, /features\/aa\.feature:1: error\[duplicate-feature-name\]: the feature name "twice" is also declared by features\/zz\.feature:1\./, out);
    assert.doesNotMatch(out, /\.\.\/features|features\/zz\.feature:1: error/, out);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// The other half of the ruling, "a message prints a path as before": runFeatures judges the folder itself before it
// resolves it, and each of these refusals quotes the folder as the caller wrote it. In this process and with a
// register of the test's own, so that every runtime runs them. The spelling is relative, begins with "./" and goes
// through "..", so that neither the absolute path nor a normalised one is equal to it.
/** @type {[string, string, (spelled: string) => string, (dir: string) => void][]} */
const REFUSED_FOLDERS = [
  ['is missing', 'runFeatures: the feature directory is missing', (s) => `runFeatures: feature directory ${s} does not exist — nothing was enforced; `, () => {}],
  ['is a file', 'runFeatures: the feature path is not a directory', (s) => `runFeatures: ${s} is not a directory — nothing was enforced; `, (dir) => fs.writeFileSync(dir, '')],
  ['cannot be read', 'runFeatures: the feature directory is unreadable', (s) => `runFeatures: cannot read feature directory ${s} — nothing was enforced: Error: EACCES: stand-in`, (dir) => fs.mkdirSync(dir)],
  ['holds no feature file', 'runFeatures: the feature directory is empty', (s) => `runFeatures: no .feature files were found in ${s} — nothing was enforced; `, (dir) => fs.mkdirSync(dir)],
];
for (const [what, title, begins, stage] of REFUSED_FOLDERS) {
  test(`D174: the refusal of a feature folder that ${what} quotes the folder as the caller wrote it`, () => {
    const out = path.join(ROOT, 'fixtures', '.manifest-out', 'working-folder');
    fs.mkdirSync(out, { recursive: true });
    const base = fs.mkdtempSync(path.join(out, 'refused-'));
    const { readdirSync } = fs;
    try {
      const dir = path.join(base, 'the-features');
      stage(dir);
      const spelled = `./${path.relative(process.cwd(), base).split(path.sep).join('/')}/x/../the-features`;
      fs.mkdirSync(path.join(base, 'x')); // POSIX resolves "x/.." only where x is there
      if (what === 'cannot be read') {
        fs.readdirSync = /** @type {any} */ ((/** @type {any} */ d, /** @type {any[]} */ ...rest) => {
          if (d === spelled) throw Object.assign(new Error('EACCES: stand-in'), { code: 'EACCES' });
          return /** @type {any} */ (readdirSync)(d, ...rest);
        });
      }
      /** @type {{ title: string, fn: () => any }[]} */
      const registered = [];
      runFeatures(spelled, {}, {}, /** @type {any} */ ((/** @type {string} */ t, /** @type {any} */ _o, /** @type {() => any} */ fn) => { registered.push({ title: t, fn }); }));
      assert.deepStrictEqual(registered.map((r) => r.title), [title]);
      assert.throws(registered[0].fn, (/** @type {Error} */ e) => {
        assert.ok(e.message.startsWith(begins(JSON.stringify(spelled))), e.message);
        return true;
      });
    } finally {
      fs.readdirSync = readdirSync;
      fs.rmSync(base, { recursive: true, force: true });
    }
  });
}
