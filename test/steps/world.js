// @ts-check
'use strict';
// test/steps/world.js — the intent tier's mini-harness.
//
// The steps behind features/*.feature drive gnt itself: each scenario builds
// a sub-run (a stub-registered runFeatures/runFeature call, or a spawned
// fixture) and asserts on its verdicts. The stub collects registrations the
// way manifest.test.js's stubTest does — skip/todo bodies are shelved and
// never executed, the strictest common denominator (Deno) — so every
// assertion here holds on every runtime the suite runs under.
//
// All sub-run manifest output goes under fixtures/.manifest-out/intent — the
// directory the Deno CI lane grants --allow-write on.

const path = require('node:path');
const fs = require('node:fs');
const { spawnSync } = require('node:child_process');
const { bindRunner, runFeature, parseFeature, StepRegistry } = require('../../index.js');
const { NODE_TEST } = require('../../fixtures/child-env');

const ROOT = path.join(__dirname, '..', '..');
const OUT_DIR = path.join(ROOT, 'fixtures', '.manifest-out', 'intent');
fs.mkdirSync(OUT_DIR, { recursive: true });

const isBun = !!process.versions.bun;
const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);

/**
 * A stub method-form test fn (bindRunner's required shape). Plain
 * registrations land in `bodies`; skip/todo registrations are shelved with
 * their kind and never executed.
 */
function stubTest() {
  /** @type {{ title: string, fn: () => (void | Promise<void>) }[]} */
  const bodies = [];
  /** @type {{ kind: 'skip' | 'todo', title: string }[]} */
  const shelved = [];
  const t = /** @type {any} */ (
    (/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
  t.skip = (/** @type {string} */ title) => { shelved.push({ kind: 'skip', title }); };
  t.todo = (/** @type {string} */ title) => { shelved.push({ kind: 'todo', title }); };
  return { t, bodies, shelved };
}

/**
 * A sub-run: everything one scenario needs to run a corpus directory (or an
 * inline feature text) through the real runner machinery and inspect the
 * outcome.
 */
class SubRun {
  constructor() {
    /** @type {{ title: string, fn: () => (void | Promise<void>) }[]} */
    this.bodies = [];
    /** @type {{ kind: 'skip' | 'todo', title: string }[]} */
    this.shelved = [];
    /** @type {{ title: string, error: any }[] | null} */
    this.failures = null;
  }

  /**
   * Register a runFeatures call over a corpus directory through the stub.
   * @param {string} dir corpus dir name under fixtures/features/, or an absolute path
   *   (the directory-refusal scenarios point at paths outside the corpus)
   * @param {Record<string, (reg: StepRegistry) => any>} definers
   * @param {{ wip?: any[], manifest?: string }} [opts]
   */
  registerDir(dir, definers, opts = {}) {
    const { t, bodies, shelved } = stubTest();
    const abs = path.isAbsolute(dir) ? dir : path.join(ROOT, 'fixtures', 'features', dir);
    bindRunner(t).runFeatures(abs, definers, opts);
    this.bodies.push(...bodies);
    this.shelved.push(...shelved);
    return this;
  }

  /**
   * Register an inline feature text through the stub — no filesystem needed.
   * @param {string} text
   * @param {(reg: StepRegistry) => any} [define]
   */
  registerInline(text, define) {
    const registry = new StepRegistry();
    if (define) define(registry);
    const parsed = parseFeature(text, 'inline.feature');
    const { t, bodies, shelved } = stubTest();
    const register = (/** @type {string} */ title, /** @type {any} */ opts, /** @type {any} */ fn) => {
      if (opts.skip) t.skip(title, fn);
      else if (opts.todo) t.todo(title, fn);
      else t(title, fn);
    };
    runFeature(parsed, registry, /** @type {any} */ (register));
    this.bodies.push(...bodies);
    this.shelved.push(...shelved);
    return this;
  }

  /**
   * Execute registered bodies (optionally filtered), collecting rejections.
   * @param {(b: { title: string }) => boolean} [pick]
   */
  async run(pick) {
    const failures = [];
    for (const b of this.bodies) {
      if (pick && !pick(b)) continue;
      try { await b.fn(); } catch (e) { failures.push({ title: b.title, error: e }); }
    }
    this.failures = failures;
    return this;
  }

  /** Every failure message joined — for "the failure names X" assertions. */
  failureText() {
    return (this.failures || []).map((f) => `${f.title}: ${String(f.error?.message ?? f.error)}`).join('\n');
  }

  /** Titles of registered scenario tests (guards included). */
  titles() { return this.bodies.map((b) => b.title); }
}

/**
 * Marks for a child Bun process as a check would make them, and the check's placing afterwards (see ChildRun.run).
 * Sets GNT_BUN_RUN in `env`. `finish` places, for every claim whose runner wrote its pending file and said so
 * (outcome `pending`), the manifest from that pending file (placeFromPending), as the check does when everything
 * agrees; it joins nothing with Bun's report. A claim the runner withheld places nothing. The folder is removed.
 * @param {NodeJS.ProcessEnv} env
 * @returns {{ preload: string, finish: () => void }}
 */
function bunStandIn(env) {
  const os = require('node:os');
  const crypto = require('node:crypto');
  const { BUN_RUN_ENV, BUN_CHECK_MARK } = /** @type {any} */ (require('../../index.js')).bunCheck;
  const { pendingPath, placeFromPending, withheldAsRed, PENDING_MARK } = /** @type {any} */ (require('../../index.js')).manifestFiles;
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), `gnt-bun-standin-${process.pid}-`));
  const runId = crypto.randomUUID();
  const value = `${runId}:${folder}`;
  for (const sub of ['claims', 'outcomes', 'skips']) fs.mkdirSync(path.join(folder, sub));
  const preload = path.join(folder, 'run.preload.js');
  fs.writeFileSync(preload, `globalThis[Symbol.for(${JSON.stringify(BUN_CHECK_MARK.description)})] = Object.freeze({ value: ${JSON.stringify(value)}, `
    + `announced: process.env[${JSON.stringify(BUN_RUN_ENV)}] === ${JSON.stringify(value)}, partial: false });\n`);
  env[BUN_RUN_ENV] = value;
  return { preload, finish: () => {
    try {
      for (const f of fs.readdirSync(path.join(folder, 'claims')).filter((n) => n.endsWith('.json'))) {
        const claim = JSON.parse(fs.readFileSync(path.join(folder, 'claims', f), 'utf8'));
        const outcomeFile = path.join(folder, 'outcomes', f);
        const outcome = fs.existsSync(outcomeFile) ? JSON.parse(fs.readFileSync(outcomeFile, 'utf8')) : null;
        if (outcome?.state !== 'pending') continue;
        const text = fs.readFileSync(pendingPath(claim.manifest), 'utf8');
        const mark = PENDING_MARK.exec(text);
        if (!mark || mark[1] !== runId) continue;
        const written = text.slice(mark[0].length);
        // D185, as the check judges a claim: red for a check of its call and no row failed, nothing is moved in.
        const statuses = written.split('\n').filter(Boolean).slice(1).map((l) => JSON.parse(l).status);
        if (withheldAsRed(Object.values(outcome.checks ?? {}).includes('failed'), statuses, { file: claim.asked, from: claim.from })) continue;
        placeFromPending(claim.manifest, written, runId);
      }
    } finally { fs.rmSync(folder, { recursive: true, force: true }); }
  } };
}

/**
 * A stub run in a process of its own, of the runtime running this suite (unit
 * 9b, D151): on Node and Deno the runner places a manifest when the process
 * ends, so a test that reads the manifest of a stub run runs that run in a
 * child (fixtures/subrun/run.entry.js) and reads it after the child ended.
 * Definers are named entries of fixtures/subrun/definers.js; a selector picks
 * the bodies an action runs (see run.entry.js). Throws when the child does not
 * report a result.
 */
class ChildRun {
  constructor() {
    /** @type {{ dir: string, definers: string, opts: any }[]} */
    this.calls = [];
  }

  /**
   * @param {string} dir corpus dir name under fixtures/features/, or an absolute path
   * @param {string} definers a key of fixtures/subrun/definers.js
   * @param {any} [opts]
   */
  registerDir(dir, definers, opts = {}) {
    this.calls.push({ dir: path.isAbsolute(dir) ? dir : path.join(ROOT, 'fixtures', 'features', dir), definers, opts });
    return this;
  }

  /**
   * Run the calls in a child, one action after another (default: every body once).
   * @param {any[]} [actions]
   * @param {{ nodeFlags?: string[] }} [how] `nodeFlags`: flags given to the child where it runs on Node only (Bun and Deno children read none: the run is
   *   then as before). Unit 13b: a name filter seen from inside is a flag on the child's command line (D161).
   * @returns {{ calls: { titles: string[], loadError: string | null }[],
   *   actions: { failures: { title: string, message: string }[] }[],
   *   failures: { title: string, error: { message: string } }[], failureText: () => string, out: string, status: number | null }}
   */
  run(actions = [{}], how = {}) {
    const entry = path.join(ROOT, 'fixtures', 'subrun', 'run.entry.js');
    const spec = JSON.stringify({ calls: this.calls, actions });
    const env = { ...process.env, NO_COLOR: '1' };
    delete env.NODE_TEST_CONTEXT;
    delete env.NODE_OPTIONS;
    // D164 (unit 18): on Bun a full run with a manifest is placed only by the check, whatever runner is bound, and a
    // plain Bun program cannot be seen by a check. A child whose calls ask for a manifest therefore runs under the
    // marks of a check (a run folder and a preload, as bun-check.js makes them), and afterwards the harness does the
    // check's steps 2 and 3 for it (bunStandIn). The real check cannot judge a stub's run: the stub registers no
    // bun:test test, so Bun's report has no test for the check to join with the rows.
    const stand = isBun && this.calls.some((c) => c.opts && c.opts.manifest) ? bunStandIn(env) : null;
    const args = isDeno
      ? ['run', '--no-check', '--allow-read', '--allow-env',
        `--allow-write=${path.join(ROOT, 'fixtures', '.manifest-out')}`, entry, spec]
      : [...(stand ? [`--preload=${stand.preload}`] : []), ...(isBun ? [] : how.nodeFlags ?? []), entry, spec];
    const r = spawnSync(process.execPath, args, { cwd: ROOT, encoding: 'utf8', env, timeout: 60000 });
    if (stand) stand.finish();
    const out = `${r.stdout}${r.stderr}`;
    const line = String(r.stdout).split('\n').reverse().find((l) => l.startsWith('SUBRUN-RESULT '));
    if (!line) throw new Error(`the child run reported no result (exit ${r.status}):\n${out}`);
    const result = JSON.parse(line.slice('SUBRUN-RESULT '.length));
    // A call that threw at load counts as a failure of the run, first.
    const failures = [
      ...result.calls.filter((/** @type {any} */ c) => c.loadError !== null)
        .map((/** @type {any} */ c) => ({ title: 'runFeatures at load', message: c.loadError })),
      ...result.actions.flatMap((/** @type {any} */ a) => a.failures),
    ].map((/** @type {any} */ f) => ({ title: f.title, error: { message: f.message } }));
    return { ...result, failures, failureText: () => failures.map((/** @type {any} */ f) => `${f.title}: ${f.error.message}`).join('\n'), out, status: r.status };
  }
}

/**
 * Spawn a fixture under the runtime running this suite — the same
 * environment discipline as test/runner.test.js's runFixture.
 * `filter` is a name filter in the runtime's own spelling (node
 * --test-name-pattern=, bun -t, deno --filter).
 * @param {string} fixture
 * @param {string} [filter]
 * @returns {{ status: number | null, out: string }}
 */
function spawnFixture(fixture, filter) {
  const file = path.join(ROOT, 'fixtures', fixture);
  const env = { ...process.env, NO_COLOR: '1' };
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  const args = isDeno
    ? ['test', '--no-check', '--allow-read', ...(filter === undefined ? [] : ['--filter', filter]), file]
    : isBun
      ? ['test', file, ...(filter === undefined ? [] : ['-t', filter])]
      : [...NODE_TEST, ...(filter === undefined ? [] : [`--test-name-pattern=${filter}`]), file];
  const r = spawnSync(process.execPath, args, { encoding: 'utf8', env });
  return { status: r.status, out: r.stdout + r.stderr };
}

/** A per-scenario scratch path under the Deno-writable manifest out dir.
 * @param {string} name */
function outPath(name) { return path.join(OUT_DIR, name); }

/**
 * Parse a spawned runner's summary counts — same per-runtime discipline as
 * test/runner.test.js: node "pass 3", bun "3 pass", deno "3 passed"; absent
 * lines read as 0 (bun and deno omit zero counts).
 * @param {string} out @returns {{ pass: number, fail: number }}
 */
function spawnCounts(out) {
  /** @param {string} name */
  const grab = (name) => {
    const m = isBun || isDeno
      ? out.match(new RegExp(`(\\d+) ${name}`))
      : out.match(new RegExp(`${name} (\\d+)`));
    return m ? Number(m[1]) : 0;
  };
  return isDeno
    ? { pass: grab('passed'), fail: grab('failed') }
    : { pass: grab('pass'), fail: grab('fail') };
}

/**
 * Show a refusal that a test raised on purpose on a hand-built registry, the
 * way a test file does (D148): through runFeatures on a stub, whose definer
 * raises the refusal and whose `refused: <name>` test shows it. The record is
 * never edited by a test, so nothing here is a second route to green.
 * @param {unknown} err a refusal that is on record
 * @returns {Promise<unknown>} err
 */
async function showRefusal(err) {
  const { bodies, t } = stubTest();
  const assert = require('node:assert');
  assert.throws(() => bindRunner(t).runFeatures(path.join(ROOT, 'fixtures', 'refusal', 'counter'), {
    counter: () => { throw err; },
  }), (e) => e === err);
  assert.strictEqual(bodies.length, 1);
  await assert.rejects(async () => bodies[0].fn(), (e) => e === err);
  return err;
}

module.exports = { showRefusal, SubRun, ChildRun, spawnFixture, spawnCounts, outPath, OUT_DIR, ROOT };
