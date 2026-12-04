// @ts-check
'use strict';
// Runs fixtures/verdict on one runtime and reads one verdict for each
// scenario from what the runtime printed (never auto-discovered).
const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { NODE_TEST } = require('../child-env');

const ROOT = path.join(__dirname, '..', '..');
const FIX = 'fixtures/verdict';
const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
fs.mkdirSync(path.join(ROOT, 'fixtures', '.manifest-out'), { recursive: true });
const SCENARIOS = ['plain pass', 'pass after awaiting a timer', 'fails at its step', 'fails by a returned rejection'];

/**
 * @param {'Node' | 'Bun' | 'Deno' | 'vitest'} runtime
 * @returns {{ status: number | null, out: string, verdicts: Record<string, string> }}
 */
function run(runtime) {
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const file = `${FIX}/suite.fixture.js`;
  // Bun prints no line for a passing test where its environment holds a coding
  // agent's variable (test/gaps-bun.test.js, unit 28): it reports to a JUnit
  // file in a folder of its own, read below, which holds the pass either way.
  // (inside the repository: the Deno lane may write only there).
  const junitDir = runtime === 'Bun' ? fs.mkdtempSync(path.join(ROOT, 'fixtures', '.manifest-out', `verdict-${process.pid}-`)) : null;
  const junit = junitDir ? path.join(junitDir, 'report.xml') : '';
  /** @type {[string, string[]]} */
  const [cmd, args] = runtime === 'Node' ? ['node', [...NODE_TEST, file]]
    : runtime === 'Bun' ? ['bun', ['test', `./${file}`, '--reporter=junit', `--reporter-outfile=${junit}`]]
      : runtime === 'Deno' ? ['deno', ['test', '--no-check', '--allow-read', '--allow-env', file]]
        : ['node', [VITEST_BIN, 'run', '--config', `${FIX}/vitest.config.mjs`, '--reporter=verbose']];
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env, timeout: 120000 });
  if (r.error) throw new Error(`cannot run ${runtime} on this host (${cmd}): ${r.error.message}`);
  let out = r.stdout + r.stderr;
  if (junitDir) {
    try { out += fs.readFileSync(junit, 'utf8'); } catch { /* no report: every verdict reads unseen */ }
    fs.rmSync(junitDir, { recursive: true, force: true });
  }
  return { status: r.status, out, verdicts: Object.fromEntries(SCENARIOS.map((s) => [s, verdictOf(out, s)])) };
}

/**
 * One scenario's verdict from the lines a runtime prints: a line that holds
 * the scenario's title and a mark of its own runtime.
 * @param {string} out @param {string} title @returns {string}
 */
function verdictOf(out, title) {
  // Bun's JUnit: <testcase name="Verdict :: title" ...> then, for a failure, a <failure> before </testcase>.
  const m = out.match(new RegExp(`<testcase name="Verdict :: ${title}"[^>]*?(/>|>([\\s\\S]*?)</testcase>)`));
  // A <skipped> (a skip, or a todo) is not a pass.
  if (m) return m[2] && m[2].includes('<failure') ? 'fail' : m[2] && m[2].includes('<skipped') ? 'skip' : 'pass';
  const lines = out.split('\n').filter((l) => l.includes(`Verdict :: ${title}`) && !/^\s*(Error|AssertionError)/.test(l.trim()));
  const pass = lines.some((l) => /^\s*(✔|\(pass\)|✓)/.test(l) || /\.\.\. ok\b/.test(l));
  const fail = lines.some((l) => /^\s*(✖|\(fail\)|×|FAIL)/.test(l) || /\.\.\. FAILED\b/.test(l));
  return fail ? 'fail' : pass ? 'pass' : 'unseen';
}

module.exports = { run, SCENARIOS, verdictOf };
