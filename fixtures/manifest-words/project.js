// @ts-check
'use strict';
// fixtures/manifest-words/project.js -- the generated project of unit 35's tests: a folder under the system's
// temporary folder, run by each runtime that places a manifest (D185, D193, D194).
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const url = require('node:url');
const { spawnSync } = require('node:child_process');
const { NODE_TEST, plainReporterEnv, isolationNoneFlag } = require('../child-env');

const ROOT = path.join(__dirname, '..', '..');
const SKIP = process.versions.bun || (/** @type {any} */ (globalThis)).Deno?.version?.deno ? 'spawns node, bun, deno and vitest from Node' : false;
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';

/**
 * @typedef {'Node' | 'Deno' | 'Bun' | 'vitest' | 'reporter' | 'shard'} Runtime `Bun`: through the check. `vitest`:
 *   without the runner's reporter. `reporter`: a whole call with it. `shard`: an `only` call with it.
 * @typedef {{ name: string, feature: string, steps?: string, options?: string, before?: string }} Call one test file:
 *   one feature `name`, its text, the body of its definer (`reg`), more options of the call, code before the call.
 */

/** @type {Runtime[]} */
const RUNTIMES = ['Node', 'Deno', 'Bun', 'vitest', 'reporter', 'shard'];

const isVitest = (/** @type {Runtime} */ rt) => rt === 'vitest' || rt === 'reporter' || rt === 'shard';
/** @param {Runtime} rt @param {string} name the test file of a call */
const testFile = (rt, name) => (isVitest(rt) ? `${name}.vitest-spec.mjs` : rt === 'Bun' ? `${name}.test.js` : `${name}.run.entry.js`);

/**
 * @param {Runtime} rt
 * @param {Call[]} calls
 * @param {{ manifest?: string | ((name: string) => string), folder?: (name: string) => string }} [opts]
 * @returns {{ dir: string, rm: () => void, run: () => { status: number | null, out: string } }}
 */
function project(rt, calls, opts = {}) {
  const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'gnt-u35-')));
  const manifestOf = typeof opts.manifest === 'function' ? opts.manifest
    : () => /** @type {string | undefined} */ (opts.manifest) ?? 'm.ndjson';
  for (const c of calls) {
    const folder = opts.folder?.(c.name) ?? `features-${c.name}`;
    fs.mkdirSync(path.join(dir, folder), { recursive: true });
    fs.writeFileSync(path.join(dir, folder, `${c.name}.feature`), c.feature);
    const head = isVitest(rt)
      ? `import { runFeatures } from ${JSON.stringify(url.pathToFileURL(path.join(ROOT, 'vitest.mjs')).href)};\n`
        + "import fs from 'node:fs';\n"
      : `const { runFeatures } = require(${JSON.stringify(path.join(ROOT, 'index.js'))});\nconst fs = require('node:fs');\n`;
    fs.writeFileSync(path.join(dir, testFile(rt, c.name)), `${head}${c.before ?? ''}\n`
      + `runFeatures(${JSON.stringify(folder)}, { ${JSON.stringify(c.name)}: (reg) => {\n${c.steps ?? "reg.define(/^a step$/, () => {});"}\n} }, `
      + `{ ${rt === 'shard' ? `only: [${JSON.stringify(c.name)}], ` : ''}manifest: ${JSON.stringify(manifestOf(c.name))}, ${c.options ?? ''} });\n`);
  }
  fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"commonjs"}\n'); // Deno reads require() only so
  if (isVitest(rt)) {
    const reporters = rt === 'vitest' ? '' : `, reporters: ['default', ${JSON.stringify(path.join(ROOT, 'vitest-reporter.mjs'))}]`;
    fs.writeFileSync(path.join(dir, 'vitest.config.mjs'), `export default { test: { pool: 'forks', include: ['*.vitest-spec.mjs'], watch: false${reporters} } };\n`);
    fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(dir, 'node_modules'), 'junction');
  }
  const run = () => {
    const env = plainReporterEnv({ ...process.env, NO_COLOR: '1' });
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    const files = calls.map((c) => testFile(rt, c.name));
    /** @type {[string, string[]]} */
    const [cmd, args] = rt === 'Node' ? ['node', [...NODE_TEST, ...(calls.length > 1 ? [isolationNoneFlag()] : []), ...files]]
      : rt === 'Deno' ? ['deno', ['test', '--no-check', '--allow-read', '--allow-env', '--allow-run', `--allow-write=${dir}`, ...files]]
        : rt === 'Bun' ? ['bun', [path.join(ROOT, 'bun-check.js')]]
          : ['node', [path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs'), 'run', '--config', 'vitest.config.mjs']];
    const r = spawnSync(cmd, args, { cwd: dir, encoding: 'utf8', env, timeout: 100000 });
    if (r.error) throw r.error;
    return { status: r.status, out: `${r.stdout}\n${r.stderr}`.replace(/\u001b\[[0-9;]*m/g, '') };
  };
  return { dir, run, rm: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

/** The runner's own lines of an output, its prefix kept. @param {string} out */
const runnerLines = (out) => out.split('\n').filter((l) => l.includes('gherkin-node-test: ')).map((l) => l.slice(l.indexOf('gherkin-node-test: ')));

/** @param {string} file */
const read = (file) => fs.readFileSync(file, 'utf8');

module.exports = { assert, path, fs, url, ROOT, SKIP, SEED, RUNTIMES, project, runnerLines, read, isVitest };
