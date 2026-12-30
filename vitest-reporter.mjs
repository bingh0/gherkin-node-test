// gherkin-node-test/vitest/reporter — the sharding reporter.
//
// Add it to the vitest config's `reporters` when a feature directory is split
// over several test files with `runFeatures(dir, definers, { only: [...] })`:
//
//   // vitest.config.ts
//   export default defineConfig({
//     test: { reporters: ['default', 'gherkin-node-test/vitest/reporter'] },
//   });
//
// It runs in vitest's main process, so it sees the whole run — which no single
// test file can. A shard cannot run without it (the call registers one failing
// test saying so). It does four things, all at the end of the run:
//   - writes the run manifest for a sharded directory: the same bytes the
//     one-call run writes, only when the run was a full run and every feature
//     file of the directory has a part;
//   - turns the run red when a feature file of a sharded directory is claimed
//     by no test file (full runs only), or by two test files;
//   - turns the run red when a whole-directory call and shards share a
//     directory;
//   - turns the run red when shards of one directory disagree about the
//     manifest path, the `wip` register or the spelling of the directory, or
//     two directories share one manifest path;
//   - turns the run red when a test name filter ran no scenario anywhere in it
//     (the filter guard, per RUN: with one test file per feature, a filter
//     naming one feature legitimately runs nothing in the other files);
//   - turns a full run red when a claimed feature has no part (a shard whose
//     scenarios did not all run), so a stale manifest is never silent.
// A re-invoked scenario body (vitest retry/repeats) withdraws its shard's part,
// and the directory's manifest is not written.
//
// No vitest import and no dependency: a plain class with the hook methods
// vitest calls (onInit, onTestRunStart, onTestRunEnd). Needs vitest 3.0 or
// newer (the run hooks and `globTestSpecifications()`; the name pattern is read
// with `getGlobalTestNamePattern()` where there is one, else from vitest's
// `configOverride`/`config`, which 3.x keeps it in);
// onInit throws one clear error when the running vitest lacks them.
import fs from 'node:fs';
import os from 'node:os';
import crypto from 'node:crypto';
import path from 'node:path';
import gnt from './index.js';

const { SHARD_ENV, SHARD_KINDS, manifestText, testFileKey, NO_STEP_CODE } = gnt.shardProtocol;
const { writePending, placeFromPending, removeOwnPending, realManifestPath, pendingState, pendingPath, withheldAsRed, placeText, placingFailure } = gnt.manifestFiles;
const { refusalText, featurePlace, REFUSAL_NAMES, failureFirstLine } = gnt.refusalFrame;

/**
 * Is this unhandled error a refusal of the runner's own? Its message is the
 * refusal's line, `[gherkin-node-test: ][<place>: ]error[<name>]: ...`: a refusal
 * thrown in the user's own timer reaches vitest with its place first and no
 * prefix, the guard's copy with the prefix (first review, F4).
 * DECIDED IN THE FIX ROUND (unit 9): recognised by a name of REFUSAL_NAMES in
 * the first line, not by the prefix. A user's own error whose first line holds
 * such a name would be taken for a refusal and get no failure-outside-step
 * line (vitest still reports it); none such has been seen.
 * @param {unknown} e @returns {boolean}
 */
const isOwnRefusal = (e) => {
  const first = String(/** @type {any} */ (e)?.message ?? '').split('\n')[0];
  const m = /(?:^|: )error\[([a-z0-9-]+)\]: /.exec(first);
  return m !== null && m[1] !== 'failure-outside-step' && Object.hasOwn(REFUSAL_NAMES, m[1]);
};

const MIN_VITEST = 3;

/**
 * The global test name pattern (`-t`, or the watch-mode `t` key). Vitest 4 and
 * up have `getGlobalTestNamePattern()`; vitest 3 keeps it in `configOverride`
 * (what the watch key sets) over `config` — internals, seen on 3.2.7.
 * @param {any} v @returns {RegExp | string | undefined}
 */
const readNamePattern = (v) => (typeof v.getGlobalTestNamePattern === 'function'
  ? v.getGlobalTestNamePattern()
  : v.configOverride?.testNamePattern ?? v.config.testNamePattern);

/** A whole-directory call's claim and its part (or poison marker): the same call. @param {any} a @param {any} b */
const sameCall = (a, b) => a.dir === b.dir && a.manifest === b.manifest
  && a.testFile === b.testFile && a.project === b.project;

/** Claims or parts in the order of their test files, then project, then manifest. @param {any} a @param {any} b */
const byTestFile = (a, b) => {
  const key = (/** @type {any} */ c) => [c.testFile, c.project, c.manifest, c.feature].join('\u0000');
  return key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0;
};

/** @param {string} file @returns {string} */
const rel = (file) => path.relative(process.cwd(), file) || file;

/**
 * D193: a manifest (or `file` beside it) as a place printed from the folder of its runFeatures call, which the claim
 * or the part of the call holds. @param {{ manifest: string, from?: string }} c @param {string} [file]
 */
const askedPlace = (c, file = c.manifest) => ({ file, from: c.from });
/** The path of a claim's manifest as a line of this reporter's own prints it. @param {any} c */
const shownManifest = (c) => placeText(askedPlace(c));

export default class GherkinNodeTestReporter {
  /** @type {any} */ vitest = null;
  /** @type {readonly any[]} */ specs = [];
  /** @type {string} */ runDir = '';
  // D134: between the start of a run and the end of its judgement, the
  // manifests of sharded directories are not yet placed; `staticFull` is
  // whether the run, by what is known at its start, is a full run.
  /** @type {boolean} */ judging = false;
  /** @type {boolean | null} */ staticFull = null;
  /** @type {number} */ runSeq = 0;
  // D163: a manifest this run judged placeable waits under its pending name until the whole process ends
  // (placeAtRunEnd), as Node and Deno place theirs (D151). `m`: its real place; `asked`: the path as its call's claim
  // has it, which differs where that path is a link. `endState`: what vitest knew when the judgement ended.
  /** @type {{ m: string, asked: string, from: string, text: string, runId: string, rows: any[], red: boolean }[]} */ waiting = [];
  /** @type {{ errors: number, exitCode: unknown, claims: any[] } | null} */ endState = null;

  /** @param {any} vitest */
  onInit(vitest) {
    const missing = ['globTestSpecifications']
      .filter((k) => typeof vitest?.[k] !== 'function');
    const major = Number.parseInt(String(vitest?.version ?? ''), 10);
    if (missing.length > 0 || (Number.isFinite(major) && major < MIN_VITEST)) {
      throw new Error(
        `gherkin-node-test/vitest/reporter needs vitest ${MIN_VITEST}.0 or newer (the onTestRunStart/onTestRunEnd `
        + `hooks and globTestSpecifications()); this is vitest ${vitest?.version ?? '(unknown)'}`
        + (missing.length ? `, which lacks ${missing.join(', ')}` : '')
        + ' — remove the reporter from `reporters`, or upgrade vitest');
    }
    this.vitest = vitest;
    // Private to this run; workers read it from the environment (set before
    // any worker starts, so forks and threads both inherit it). The pid says
    // whose run directory it is: a child process that inherits the variable
    // is not this process's worker (see shardRun in index.js).
    try {
      this.runDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gnt-shard-'));
    } catch (e) {
      throw new Error(`gherkin-node-test/vitest/reporter cannot make its run directory under ${os.tmpdir()} `
        + `(${/** @type {any} */ (e)?.code ?? e}): point TMPDIR (TEMP on Windows) at a directory that exists and is writable`);
    }
    for (const kind of SHARD_KINDS) fs.mkdirSync(path.join(this.runDir, kind));
    process.env[SHARD_ENV] = `${process.pid}:${this.runDir}`;
    const dir = this.runDir;
    // Before the run directory is removed: it holds the claims this reads.
    process.once('exit', () => this.placeAtRunEnd());
    process.once('exit', (code) => this.unplacedAtExit(code));
    process.once('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  }

  /** @param {readonly any[]} specifications */
  onTestRunStart(specifications) {
    this.specs = specifications;
    // Every run (and every watch-mode re-run) starts from an empty account of
    // claims and parts: a re-run rewrites the files of the tests it runs.
    for (const kind of SHARD_KINDS) {
      fs.rmSync(path.join(this.runDir, kind), { recursive: true, force: true });
      fs.mkdirSync(path.join(this.runDir, kind));
    }
    this.judging = true;
    this.staticFull = null;
    // Watch mode: a slow answer of an earlier run must not stand for this one.
    const run = ++this.runSeq;
    this.staticFullRun().then((full) => { if (run === this.runSeq) this.staticFull = full; },
      () => { if (run === this.runSeq) this.staticFull = null; });
  }

  /**
   * D134: something ended the process after the run started and before this
   * reporter judged it, so no manifest of a sharded directory was placed. On
   * a run that is full by what is known at its start, every manifest a shard
   * asked for is named as unplaced, and a success code becomes a failure.
   * DECIDED IN THE BUILD: whether the run would have been full is judged from
   * what is known before its tests end (no filter, no shard, every file);
   * what only the end shows (an interruption, an unhandled error) is unknown
   * here, and such a run is red already.
   * @param {number} code
   */
  unplacedAtExit(code) {
    if (!this.judging) return;
    /** @type {any[]} */
    let claims;
    /** @type {any[]} */
    let parts;
    /** @type {any[]} */
    let poisoned;
    try {
      claims = this.readAll('claims');
      parts = this.readAll('parts');
      poisoned = this.readAll('poison');
    } catch { return; }
    // A whole-directory call's manifest is placed by this reporter too since
    // unit 9 (placeWholeCalls; first review, F1). It is named here when its
    // worker handed over a part and withdrew none, which is exactly when
    // placeWholeCalls would have placed it: on a partial run as on a full one,
    // as a whole call's placing never needed a full run.
    const same = sameCall;
    const whole = claims.filter((c) => c.feature === null && c.manifest
      && parts.some((p) => p.whole === true && same(p, c))
      && !poisoned.some((p) => p.whole === true && same(p, c)));
    const sharded = this.staticFull === true ? claims.filter((c) => c.feature !== null && c.manifest) : [];
    const asked = [...new Set([...whole, ...sharded].map((c) => c.manifest))].sort();
    if (asked.length === 0) return;
    // Unit 28b (the second CI run, Windows): the path with `/` on every system, as part A1 writes a path (the log:
    // "its manifest fixtures\.manifest-out\outside-4772\d134-whole-exit0.ndjson").
    for (const m of asked) {
      const c = /** @type {any} */ ([...whole, ...sharded].find((x) => x.manifest === m));
      console.error(`gherkin-node-test: ${refusalText('unplaced-manifest', null, { path: shownManifest(c) })}`);
    }
    if (code === 0) process.exitCode = 1;
  }

  /**
   * @param {readonly any[]} modules
   * @param {readonly unknown[]} unhandledErrors
   * @param {string} reason
   */
  async onTestRunEnd(modules, unhandledErrors, reason) {
    // By test file, not by the name of the record (a hash that changes with the project's place on the disk): where a
    // line takes one of several claims or parts (the folder of call a shared manifest is printed from, D193), it takes
    // the same one in every run.
    const claims = this.readAll('claims').sort(byTestFile);
    const parts = this.readAll('parts').sort(byTestFile);
    const poisoned = this.readAll('poison');
    const calls = this.readAll('calls');
    const invoked = this.readAll('invoked');
    const recorded = this.readAll('recorded');
    /** @type {string[]} */
    const problems = [];
    /** @type {string[]} */
    const notes = [];
    const dirs = this.groupByDirectory(claims, problems);
    const full = await this.isFullRun(modules, unhandledErrors, reason);
    if (full) this.checkUnclaimed(dirs, problems);
    if (full) this.checkOwnChecks(claims, modules, problems);
    this.judgeNeeds(dirs, claims, full, problems, notes);
    this.noteShardFlag(dirs, notes);
    // D48: a run in which nothing ran for want of needs is red, and a red run places no manifest and leaves an older one as it is
    // (D165, D21): nothing is placed below. The signed scenarios of D37 and D51 read `unmet` rows from a run with a scenario that runs.
    const allUnmet = this.checkAllUnmet(modules, unhandledErrors, calls, invoked, problems);
    const judged = this.judgeFileSkips(claims, recorded, modules, full, problems);
    if (!allUnmet) {
      this.writeManifests(dirs, claims, parts, poisoned, judged, modules, full, problems, notes);
      this.placeWholeCalls(claims, parts, poisoned, unhandledErrors, problems);
    }
    const outsideRed = this.announceOutside(claims, unhandledErrors);
    this.judging = false;
    this.endState = { errors: this.lateErrors().length, exitCode: process.exitCode, claims };
    if (!allUnmet) await this.checkFilter(modules, unhandledErrors, claims, calls, invoked, problems, notes);
    // Sorted, so the same run prints the same lines in the same order.
    for (const n of notes.sort()) console.error(`gherkin-node-test: ${n}`);
    if (outsideRed) process.exitCode = 1;
    if (problems.length > 0) {
      for (const p of problems.sort()) console.error(`gherkin-node-test: ${p}`);
      process.exitCode = 1;
    }
    // The reference for a late failure is the exit code AFTER this judgement set its own: the reporter's own red is
    // not a failure that landed later (a directory with a problem withholds its own manifest only, D21, D152).
    if (this.endState) this.endState.exitCode = process.exitCode;
  }

  /**
   * Unit 12 (host needs). The A7 line of each scenario this host could not run
   * (vitest hides the console of a passing test, so the calls hand their lines
   * over in their claims and they are printed here, once each), and what is
   * judged for a sharded directory as a whole (D53, D77): a declared need that
   * no feature of the directory uses (full runs only, D139), and, where a call
   * says the host has every need, each declaration whose check answered no,
   * once. A whole-directory call judges these itself, as a check of its own.
   * A directory with such a problem writes no manifest (D21).
   * @param {Map<string, { shards: any[], dirBad: boolean }>} dirs @param {any[]} claims
   * @param {boolean} full @param {string[]} problems @param {string[]} notes
   */
  judgeNeeds(dirs, claims, full, problems, notes) {
    const lines = new Set(claims.flatMap((c) => (c.needs ? c.needs.lines : [])));
    const prefix = 'gherkin-node-test: ';
    for (const l of [...lines].sort()) notes.push(l.startsWith(prefix) ? l.slice(prefix.length) : l);
    for (const [dir, entry] of dirs) {
      const withNeeds = entry.shards.filter((c) => c.needs);
      /** @type {Map<string, any>} */
      const declared = new Map();
      for (const c of withNeeds) for (const d of c.needs.declared) if (!declared.has(d.name)) declared.set(d.name, d);
      const used = new Set(withNeeds.flatMap((c) => c.needs.used));
      const everyNeedMet = withNeeds.some((c) => c.needs.everyNeedMet);
      for (const d of declared.values()) {
        if (everyNeedMet && d.lacking) {
          entry.dirBad = true;
          problems.push(refusalText('host-lacks-need', d.place, { name: d.name, via: d.via }));
        } else if (full && !used.has(d.name)) {
          entry.dirBad = true;
          problems.push(refusalText('unused-need', d.place, { name: d.name, dir: rel(dir), via: d.via }));
        }
      }
    }
  }

  /**
   * Unit 12, D48: the run ran no scenario body, no test of the consumer's own
   * passed, and some scenario is unmet: the line is `all-unmet`, named with
   * the needs, and it replaces the older filter line in that case (the caller
   * then leaves the filter guard out). Returns whether it said so.
   * @param {readonly any[]} modules @param {readonly unknown[]} unhandledErrors
   * @param {any[]} calls @param {any[]} invoked @param {string[]} problems
   * @returns {boolean}
   */
  checkAllUnmet(modules, unhandledErrors, calls, invoked, problems) {
    const count = calls.reduce((n, c) => n + (c.unmet || 0), 0);
    if (count === 0 || invoked.length > 0) return false;
    if (problems.length > 0) return false; // one refusal per run (D61): a refusal already named is the reason, and this line would be its consequence (second read, F4.3)
    if (unhandledErrors.length > 0 || modules.some((m) => m.state() === 'failed')) return false;
    /** @type {Map<string, Set<string>>} */
    const ours = new Map();
    for (const c of calls) {
      const k = testFileKey(c.testFile);
      ours.set(k, new Set([...(ours.get(k) || []), ...c.titles]));
    }
    const tests = modules.flatMap((m) => [...m.children.allTests()].map((t) => ({ file: m.moduleId, t })));
    if (tests.some(({ file, t }) => t.result().state === 'passed' && !ours.get(testFileKey(file))?.has(t.name))) return false;
    const pattern = readNamePattern(this.vitest);
    // D32 outranks this line (second read, F4.1): a filter that reached a scenario with no step code that no
    // register lists is that scenario's refusal, and checkFilter words it; this line would claim the filter
    // reached only unmet scenarios.
    if (pattern) {
      const re = pattern instanceof RegExp ? pattern : (() => { try { return new RegExp(String(pattern)); } catch { return null; } })();
      const unreg = new Map();
      for (const c of calls) {
        const k = testFileKey(c.testFile);
        unreg.set(k, new Set([...(unreg.get(k) || []), ...(c.unregisteredTitles || [])]));
      }
      if (re && tests.some(({ file, t }) => t.options?.mode === 'todo' && unreg.get(testFileKey(file))?.has(t.name) && re.test(t.fullName ?? t.name))) return false;
    }
    const needs = [...new Set(calls.flatMap((c) => c.unmetNeeds || []))];
    const runnable = calls.reduce((n, c) => n + c.runnable, 0);
    const dirs = [...new Set(calls.filter((c) => c.unmet > 0).map((c) => rel(c.dir)))];
    const text = REFUSAL_NAMES['all-unmet'].message?.({
      dir: dirs.length === 1 ? dirs[0] : dirs.join(', '),
      filter: pattern ? `"${pattern instanceof RegExp ? pattern.source : String(pattern)}"` : null,
      filtered: runnable > 0, count, needs, restSkipped: runnable > 0 || calls.some((c) => c.held > 0 || c.skippedByTag > 0) });
    problems.push(`error[all-unmet]: ${text}`);
    return true;
  }

  /**
   * D163: step 1 of the placing sequence now (the pending file, whole; a foreign file under the pending name is
   * refused here, as before), steps 2 and 3 when the process ends (placeAtRunEnd). In watch mode the process does not
   * end between runs: each re-run places at its own end, as before (DECIDED IN THE BUILD, for review: the only
   * moment the run has to judge in watch mode).
   * @param {string} manifest @param {any[]} rows @param {boolean} red a check of a call of these rows failed (D185)
   * @param {string} from the folder of the call (D193) @param {(m: string) => void} onForeign
   */
  place(manifest, rows, red, from, onForeign) {
    const m = realManifestPath(manifest);
    const runId = crypto.randomUUID();
    const text = manifestText(rows);
    writePending(m, text, runId, onForeign);
    const written = { m, asked: manifest, from, text, runId, rows, red };
    if (this.vitest?.config?.watch) this.moveIn(written);
    else this.waiting.push(written);
  }

  /**
   * Steps 2 and 3, unless the run is red and no row reads failed (D185: the pending file stays, D132).
   * DECIDED IN THE BUILD (unit 35): judged on the manifest placed, so for a sharded folder on the rows of all its
   * shards, red where a check of any of them failed.
   * @param {{ m: string, asked: string, from: string, text: string, runId: string, rows: any[], red: boolean }} w
   */
  moveIn(w) {
    if (w.red && withheldAsRed(true, w.rows.map((r) => r.status), { file: w.asked, from: w.from })) return;
    placeFromPending(w.m, w.text, w.runId, { file: w.asked, from: w.from });
  }

  /** The unhandled errors vitest holds now (what a worker's late error is added to). @returns {readonly unknown[]} */
  lateErrors() {
    const state = this.vitest?.state;
    return typeof state?.getUnhandledErrors === 'function' ? state.getUnhandledErrors() : [];
  }

  /**
   * D163: the end of the whole run (the process 'exit': after vitest has closed its workers, so after any failure
   * a worker could still deliver). A manifest that waits is placed unless vitest learned of a failure since the
   * judgement ended (an unhandled error it did not hand the reporter, or an exit code that changed): then it is
   * withheld, the failure is named as the run's other failures are (announceOutside), the exit code is 1, the older
   * manifest stays and this run's pending file is removed (D21), or stays where it cannot be.
   */
  placeAtRunEnd() {
    const waiting = this.waiting;
    this.waiting = [];
    const end = this.endState;
    if (waiting.length === 0 || end === null) return;
    const errors = this.lateErrors();
    const late = errors.length > end.errors || process.exitCode !== end.exitCode;
    if (late) {
      // D134, D28: a pending file that cannot be removed takes neither the line that says why, below, nor the removal of
      // the others with it (thrown here, in the exit listener, it also kept the run directory). DECIDED IN THE BUILD, for
      // review: no line of its own. It stays as the record of a withheld run, as on Node and Deno, and the next run
      // replaces it (D132).
      for (const w of waiting) {
        try { removeOwnPending(w.m, w.runId); } catch { /* it stays: see above */ }
      }
      const fresh = errors.slice(end.errors);
      // second read of unit 18, 1.3: only the manifests that waited are withheld by this failure; a directory withheld
      // earlier by its own problem has its own line. Compared as asked, on both sides: a claim does not hold the real path
      const waited = new Set(waiting.map((w) => w.asked));
      const named = fresh.length > 0 && this.announceOutside(end.claims.filter((c) => waited.has(c.manifest)), fresh);
      // F7 of the first review (D166): the line has a name. The failure is one that came through no step (a global setup's
      // teardown, a coverage threshold); the exit code is all vitest says of it. DECIDED IN THE FIX ROUND, for unit 20:
      // the name of the existing line is used, not a new one.
      if (!named) {
        const error = `the exit code became ${process.exitCode} after the run's last test file ended`;
        for (const w of waiting) {
          console.error(`gherkin-node-test: ${refusalText('failure-outside-step', null, { scenario: null, error, manifest: placeText({ file: w.asked, from: w.from }), deno: false })}`);
        }
      }
      process.exitCode = 1;
      return;
    }
    for (const w of waiting) {
      try {
        if (pendingState(w.m) === 'foreign') throw Object.assign(new Error(refusalText('foreign-pending-file', { file: pendingPath(w.m), from: w.from }, null)), { refusal: true });
        this.moveIn(w);
      } catch (e) {
        console.error(/** @type {any} */ (e)?.refusal ? `gherkin-node-test: ${/** @type {Error} */ (e).message}`
          : `gherkin-node-test: ${refusalText('manifest-placing-failed', { file: w.asked, from: w.from }, placingFailure(e))}`);
        process.exitCode = 1;
      }
    }
  }

  /**
   * D28, D30: the manifest of a whole-directory call, handed over by its worker
   * as a part (index.js, runFeatures), is placed here, once the run's
   * unhandled errors are known: none may have landed. The worker has already
   * judged the rest as it did when it placed itself (every scenario and check
   * of the call ran, no refusal, no re-invoked body); a call that withheld its
   * part, or withdrew it after a retry (a poison marker), places nothing, and
   * its own failing test says why. Unlike a sharded folder's, a whole call's
   * manifest does not need a full run of every test file: that is unchanged.
   * @param {any[]} claims @param {any[]} parts @param {any[]} poisoned
   * @param {readonly unknown[]} unhandledErrors @param {string[]} problems
   */
  placeWholeCalls(claims, parts, poisoned, unhandledErrors, problems) {
    if (unhandledErrors.length > 0) return;
    const same = sameCall;
    for (const c of claims.filter((x) => x.feature === null && x.manifest)) {
      const part = parts.find((p) => p.whole === true && same(p, c));
      if (!part || poisoned.some((p) => p.whole === true && same(p, c))) continue;
      // D165 before D185 (first review, F1): a red call in which every scenario is unmet places nothing and gets no
      // notice. DECIDED IN THE FIX ROUND: a call that is not red is left as it was.
      if (part.red && part.allUnmet) continue;
      const foreign = (/** @type {string} */ m) => {
        throw Object.assign(new Error(refusalText('foreign-pending-file', askedPlace(c, pendingPath(m)), null)), { refusal: true });
      };
      try {
        this.place(c.manifest, part.rows, part.red, c.from, foreign);
      } catch (e) {
        problems.push(/** @type {any} */ (e)?.refusal ? /** @type {Error} */ (e).message
          : refusalText('manifest-placing-failed', askedPlace(c), placingFailure(e)));
      }
    }
  }

  /**
   * D28: a failure that did not come through a step reaches vitest as an
   * unhandled error, and a run with one places no manifest (here and in
   * writeManifests). One line per manifest asked for says it was withheld and
   * why; with none asked for, one line says the run is red. The scenario named
   * is the test vitest says was running when it landed. An unhandled error
   * that is a refusal of the runner's own (its guard throws its line from a
   * timer) is not one of these: it has its own line.
   * Returns true when it printed: the run is then red whatever vitest's own
   * code (`dangerouslyIgnoreUnhandledErrors` leaves it 0; first review, F3),
   * so the code agrees with the line.
   * @param {any[]} claims @param {readonly unknown[]} unhandledErrors
   * @returns {boolean}
   */
  announceOutside(claims, unhandledErrors) {
    const outside = unhandledErrors.filter((e) => !isOwnRefusal(e));
    if (outside.length === 0) return false;
    const first = /** @type {any} */ (outside[0]);
    const error = String(first?.message === undefined ? first : `${first.name ?? 'Error'}: ${first.message}`).split(/\r?\n/)[0];
    const scenario = typeof first?.VITEST_TEST_NAME === 'string' ? first.VITEST_TEST_NAME : null;
    // A sharded folder's manifest is placed only after a run of every test file
    // (writeManifests); on a partial run (--shard, a file or name filter) none
    // would have been placed, so none is said to be withheld (second read, 2A).
    // The whole call's manifest does not need a full run.
    const placeable = (/** @type {any} */ c) => c.manifest && (c.feature === null || this.staticFull !== false);
    const asked = [...new Set(claims.filter(placeable).map((c) => c.manifest))].sort();
    for (const m of asked.length > 0 ? asked : [null]) {
      console.error(`gherkin-node-test: ${refusalText('failure-outside-step', null,
        { scenario, error, manifest: m === null ? null : shownManifest(claims.find((c) => c.manifest === m)), deno: false })}`);
    }
    return true;
  }

  /** @param {typeof SHARD_KINDS[number]} kind @returns {any[]} */
  readAll(kind) {
    const dir = path.join(this.runDir, kind);
    return fs.readdirSync(dir).sort()
      .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  }

  /**
   * Claims per feature directory, with the claim-level refusals: a mix of a
   * whole-directory call and shards, a feature claimed by two test files (or
   * one test file in two projects), and shards disagreeing about the manifest,
   * the debt register or the spelling of the directory.
   * @param {any[]} claims @param {string[]} problems
   * @returns {Map<string, { shards: any[], dirBad: boolean }>} only the
   *   directories that have shards
   */
  groupByDirectory(claims, problems) {
    /** @type {Map<string, any[]>} */
    const byDir = new Map();
    for (const c of claims) byDir.set(c.dir, [...(byDir.get(c.dir) || []), c]);
    /** @type {Map<string, { shards: any[], dirBad: boolean }>} */
    const out = new Map();
    /** @param {any} c */
    const who = (c) => rel(c.testFile) + (c.project ? ` (project ${c.project})` : '');
    /** @param {any[]} list @returns {string[]} */
    const whoAll = (list) => [...new Set(list.map(who))].sort();
    for (const [dir, list] of byDir) {
      const whole = list.filter((c) => c.feature === null);
      const shards = list.filter((c) => c.feature !== null);
      if (shards.length === 0) continue;
      let dirBad = false;
      const bad = (/** @type {string} */ message) => { dirBad = true; problems.push(message); };
      if (whole.length > 0) {
        bad(`${rel(dir)} is run whole by ${whoAll(whole).join(', ')} and as shards by ${whoAll(shards).join(', ')} — `
          + 'a feature directory is either one whole-directory call or shards, never both; every scenario would run twice');
      }
      /** @type {Map<string, any[]>} */
      const byFeature = new Map();
      for (const c of shards) byFeature.set(c.feature, [...(byFeature.get(c.feature) || []), c]);
      for (const [feature, cs] of byFeature) {
        const owners = whoAll(cs);
        if (owners.length < 2) continue;
        const files = new Set(cs.map((c) => c.testFile));
        bad(`feature "${feature}" in ${rel(dir)} is run by ${files.size === 1 ? 'one test file in two projects' : 'two test files'}: `
          + `${owners.join(' and ')} — each feature file belongs to exactly one shard`
          + (files.size === 1 ? '; include the test file in one project only' : ''));
      }
      /**
       * @param {string} key @param {(c: any) => string} show @param {string} what @param {string} fix
       * @param {(c: any) => string} [apart] used for every value where two different values show as one text
       */
      const agree = (key, show, what, fix, apart = show) => {
        /** @type {Map<string, any[]>} */
        const groups = new Map();
        for (const c of shards) groups.set(String(c[key]), [...(groups.get(String(c[key])) || []), c]);
        if (groups.size < 2) return;
        const firsts = [...groups.values()].map((g) => g[0]);
        const say = new Set(firsts.map(show)).size < firsts.length ? apart : show;
        bad(`the shards of ${rel(dir)} disagree about ${what}: `
          + [...groups.values()].map((g) => `${say(g[0])} (${whoAll(g).join(', ')})`).join(' vs ') + ` — ${fix}`);
      };
      agree('manifest', (c) => (c.manifest === null ? 'no manifest' : shownManifest(c)), 'the manifest',
        'pass the same manifest option to every shard',
        // DECIDED IN THE FIX ROUND (unit 35, first review F5): two folders of call can give two manifests one text
        // (D193); both are then printed from the reporter's own folder.
        (c) => (c.manifest === null ? 'no manifest' : rel(c.manifest)));
      this.agreeOnWip(shards, rel(dir), who, bad);
      agree('spelled', (c) => rel(c.spelled), 'the directory\'s spelling',
        'spell the directory the same way in every shard (a symlink or another path to it would write mixed file paths)');
      out.set(dir, { shards, dirBad });
    }
    return out;
  }

  /**
   * Shards of one directory must hold the same wip list (each claim carries it
   * normalized and sorted). Names the first entry that differs and one test
   * file on each side.
   * @param {any[]} shards @param {string} where @param {(c: any) => string} who
   * @param {(message: string) => void} bad
   */
  agreeOnWip(shards, where, who, bad) {
    const first = shards[0];
    const other = shards.find((c) => JSON.stringify(c.wip) !== JSON.stringify(first.wip));
    if (!other) return;
    const has = (/** @type {any} */ c, /** @type {string} */ e) => c.wip.includes(e);
    const entry = [...first.wip, ...other.wip].find((e) => has(first, e) !== has(other, e));
    const holder = has(first, entry) ? first : other;
    const lacker = holder === first ? other : first;
    bad(`the shards of ${where} disagree about the wip register: ${entry} is in the register given to ${who(holder)} `
      + `but not in the one given to ${who(lacker)} — pass the whole, same wip list to every shard`);
  }

  /**
   * Is this a full run? Every signal vitest has for a partial one: a file
   * filter, --changed/--related, --shard, --project (the run's specifications
   * are not all the globbed ones), a test location, id, name or tag filter, a
   * name pattern (CLI, or the watch-mode `t` key), a bail or interruption
   * that left files unrun (vitest reports a bail as an interrupted run), and a crash. The same conditions vitest itself
   * uses to decide that a run proves less than the whole file.
   * @param {readonly any[]} modules @param {readonly unknown[]} unhandledErrors
   * @param {string} reason
   */
  async isFullRun(modules, unhandledErrors, reason) {
    const v = this.vitest;
    if (reason === 'interrupted' || v.isCancelling === true) return false;
    if (unhandledErrors.length > 0) return false;
    if (modules.some((m) => m.errors().length > 0)) return false;
    return this.staticFullRun();
  }

  /**
   * The part of isFullRun known when the run starts: no filter of any kind,
   * and every globbed file in the run.
   * @returns {Promise<boolean>}
   */
  async staticFullRun() {
    const v = this.vitest;
    if (readNamePattern(v) || v.config.tagsFilter?.length
      || v.config.project?.length || v.config.shard) return false;
    if (this.specs.some((s) => s.testLines?.length || s.testIds?.length || s.testNames?.length
      || s.testNamePattern || s.testTagsFilter?.length)) return false;
    return this.ranAllFiles();
  }

  /**
   * Were the specifications this run ran all of the ones vitest globs (no file
   * filter, `--changed`, `--shard` or partial watch re-run narrowed it)?
   * @returns {Promise<boolean>}
   */
  async ranAllFiles() {
    const key = (/** @type {any} */ s) => `${s.project.name}\u0000${s.moduleId}`;
    const ran = new Set(this.specs.map(key));
    return (await this.vitest.globTestSpecifications()).every((s) => ran.has(key(s)));
  }

  /**
   * D39, D110 (unit 13): what one test file skipped itself. Judged on a full run only (the caller). Unit 13b (D161):
   * the call's own check tests may be skipped with the scenarios (a wrapper that skips every title, `describe.skip`
   * around the call): on a full run the reporter knows that is no name filter, and a check that did not run is its
   * own red line beside this one (checkOwnChecks, a shard). All of it must hold, for the test file:
   *  - the scenarios whose outcome was NOT recorded (each call writes which it recorded, as a record that
   *    is never a source of manifest rows) are exactly the scenarios the test file skipped. Each skipped
   *    test is credited to ONE scenario, the longest title its name starts with (title, or title plus a
   *    space and a suffix, as a wrapper renames); an unrecorded scenario is explained only by a skipped
   *    test credited to it, and only when none of the tests credited to it ran (a decoy skip beside an
   *    empty body explains nothing). A feature file's own @skip and a scenario this host cannot run
   *    (`unmet`) are skipped by the call itself (`ownSkips`) and never count.
   * @param {string} key the test file's key @param {any[]} mine the claims of that test file
   * @param {any[]} recorded @param {readonly any[]} modules @param {string | null} [project] the vitest project judged
   * @returns {({ scenario: string, place: { file: string, line: number } | null }[] & { checksRan: boolean }) | null} the scenarios skipped, or null when the shape is not this one
   */
  fileSkips(key, mine, recorded, modules, project = null) {
    const own = new Set(mine.flatMap((c) => c.ownSkips));
    const checks = new Set(mine.flatMap((c) => c.checks));
    // Second read of unit 13b, 3.2 (c): one test file run by two projects is judged per project: a scenario the file skipped
    // in one project is not explained away by a test that passed in the other.
    const inProject = (/** @type {any} */ m) => project === null || String(m.project?.name ?? '') === project;
    const tests = modules.filter((m) => testFileKey(m.moduleId) === key && inProject(m)).flatMap((m) => [...m.children.allTests()]);
    // D161: did every check of the file's calls run? (when not, the older lines of a shard still say so: judgeFileSkips)
    const checksRan = [...checks].every((name) => tests.some((t) => t.name === name && ['passed', 'failed'].includes(t.result().state)));
    const unrecorded = recorded.filter((r) => testFileKey(r.testFile) === key && (project === null || String(r.project ?? '') === project))
      .flatMap((r) => r.wrapped.filter((/** @type {string} */ t) => !r.recorded.includes(t)));
    // Each test is credited to ONE scenario: the one with the longest title its
    // name starts with (the title, or the title plus a space and a suffix, which
    // is how a wrapper renames). "alpha passes" and "alpha passes again" never
    // share a skipped test.
    const titles = [...new Set(mine.flatMap((c) => c.scenarios))].sort((x, y) => y.length - x.length);
    const creditOf = (/** @type {string} */ name) => titles.find((title) => name === title || name.startsWith(`${title} `));
    const skippedTests = tests.filter((t) => t.result().state === 'skipped' && !own.has(t.name));
    // A scenario is skipped by the test file only if a skipped test is credited
    // to it and NONE of the tests credited to it ran (passed or failed): a
    // decoy `test.skip` beside an empty body explains nothing.
    const exact = unrecorded.length > 0 && unrecorded.every((title) =>
      skippedTests.some((t) => creditOf(t.name) === title)
      && !tests.some((t) => creditOf(t.name) === title && ['passed', 'failed'].includes(t.result().state)));
    if (!exact) return null;
    const places = Object.assign({}, ...mine.map((c) => c.places ?? {}));
    return Object.assign([...new Set(unrecorded)].sort().map((scenario) => ({ scenario, place: places[scenario] ?? null })), { checksRan });
  }

  /**
   * D39, D110 (unit 13): on a full run, each scenario a test file skipped itself is red under `untagged-skip`, at
   * its place in the feature file; the run writes no manifest (a part is never complete, so none is placed) and
   * the older one stays. Judged for every call that asked for a manifest, a shard's or a whole directory's.
   * The note of 0.12.1 ("run manifest not written ... skipped by the test file itself") is gone: one way to skip.
   * @param {any[]} claims @param {any[]} recorded @param {readonly any[]} modules
   * @param {boolean} full @param {string[]} problems
   * @returns {Set<string>} the keys of the test files judged here
   */
  judgeFileSkips(claims, recorded, modules, full, problems) {
    /** @type {Set<string>} */
    const judged = new Set();
    if (!full) return judged;
    // D162: every call, whether or not it asked for a manifest. D161: judged on a full run only, so a test file that skipped
    // the call's own checks with its scenarios is not a name filter here (the reporter knows the run is full).
    const units = [...new Set(claims.map((c) => `${c.testFile}\u0000${c.project ?? ''}`))].sort().map((u) => u.split('\u0000'));
    for (const [file, project] of units) {
      const key = testFileKey(file);
      const mine = claims.filter((c) => testFileKey(c.testFile) === key && String(c.project ?? '') === project);
      const skipped = this.fileSkips(key, mine, recorded, modules, project);
      if (skipped === null) continue;
      // A shard whose own checks did not run keeps the older lines too (checkOwnChecks, explainMissing): the scenarios
      // are named beside them, so a shard and a whole call give the same verdict (D161) and the older contract holds.
      if (skipped.checksRan) judged.add(key);
      for (const s of skipped) {
        problems.push(refusalText('untagged-skip', s.place ? featurePlace(s.place.file, s.place.line) : null, { scenario: s.scenario }));
      }
    }
    return judged;
  }

  /**
   * A full run, a manifest configured, and a claimed feature with no part: its
   * shard never recorded every scenario's outcome. A test file that skipped
   * scenarios itself is judged by judgeFileSkips (`untagged-skip`, passed in
   * `judged`); anything else with a missing part is a named red.
   * @param {string} dir @param {any[]} shards @param {string[]} lacking
   * @param {Set<string>} judged @param {string[]} problems
   */
  explainMissing(dir, shards, lacking, judged, problems) {
    const files = [...new Set(shards.filter((c) => lacking.includes(c.feature)).map((c) => c.testFile))].sort();
    /** @type {string[]} */
    const unexplained = files.filter((file) => !judged.has(testFileKey(file)));
    if (unexplained.length === 0) return;
    problems.push(`${rel(dir)}: no manifest part for ${lacking.map((f) => `"${f}"`).join(', ')} on a full run — `
      + `${unexplained.map(rel).join(', ')} did not record every scenario's outcome, and its skipped scenarios (if any) `
      + 'do not explain it: every check test of its calls must have run and passed, and the scenarios with no outcome must '
      + 'be exactly the ones the test file skipped (a describe.skip, a wrapper that skips every test, or one that also '
      + 'runs a scenario without its body?); the manifest was not written and would have gone stale');
  }

  /**
   * Every full run, manifest or not: the check tests of every shard's calls (the
   * registry check, the per-feature ratchet, the only-names check, the orphan
   * check where the shard has it) must have run. A skipped describe or a wrapper
   * that skips the runner's checks would otherwise hide the unbound-step and
   * stale-entry ratchets in silence. A check that ran and failed is already red.
   * @param {any[]} claims @param {readonly any[]} modules @param {string[]} problems
   */
  checkOwnChecks(claims, modules, problems) {
    const files = [...new Set(claims.filter((c) => c.feature !== null).map((c) => c.testFile))].sort();
    for (const file of files) {
      const key = testFileKey(file);
      const checks = new Set(claims.filter((c) => c.feature !== null && testFileKey(c.testFile) === key).flatMap((c) => c.checks));
      const tests = modules.filter((m) => testFileKey(m.moduleId) === key).flatMap((m) => [...m.children.allTests()]);
      const unrun = [...checks].filter((name) => !tests.some((t) => t.name === name
        && ['passed', 'failed'].includes(t.result().state))).sort();
      if (unrun.length === 0) continue;
      problems.push(`${rel(file)}: its own check${unrun.length === 1 ? '' : 's'} did not run (first: "${unrun[0]}") — a skipped describe, or a `
        + 'wrapper that skips the runner\'s checks, would hide the unbound-step and stale-entry ratchets of its features');
    }
  }

  /**
   * `--shard i/n` runs a part of the test files: no manifest, no unrun-feature
   * check. Said once, as a note (the run is not wrong, it is partial).
   * @param {Map<string, any>} dirs @param {string[]} notes
   */
  noteShardFlag(dirs, notes) {
    if (!this.vitest.config.shard || dirs.size === 0) return;
    notes.push('vitest ran with --shard: a part of the test files, so no manifest is written for a sharded directory '
      + 'and feature files no test file runs are not checked; both need a run of every test file');
  }

  /**
   * The filter guard, per run: the run has a name pattern, gnt calls in it
   * registered at least one runnable scenario body (bound scenarios, @todo
   * included; @skip, wip-held placeholders and the runner's own checks never
   * count — the native lanes' count), no such body ran anywhere, and no test of
   * the consumer's own ran either (a plain unit test beside the feature
   * runners: `vitest -t "that test"` is an honest run). A test that failed
   * outranks it. Only global patterns are read: a per-spec pattern exists only
   * through vitest's programmatic API, which this reporter does not cover. What
   * it can tell about the lines: a `todo` test left in the run (vitest keeps a
   * held scenario's `todo` mode when the pattern matches it, `skip` when not)
   * means the pattern reached todo tests. Each call reports which of its titles
   * are wip-held placeholders, so when every todo test left is one of those the
   * line says "only wip-held ones"; a consumer's own `test.todo` gets the
   * general line. It cannot tell a scenario the filter skipped from one the test
   * file or an @skip tag skipped, so the general line names all the causes.
   * @param {readonly any[]} modules @param {readonly unknown[]} unhandledErrors
   * One thing it can only note: a name pattern, test modules, and NO record of
   * any kind from a runFeatures call. Either gnt is not used in this run, or a
   * setup file cleared the worker's environment of the run-directory variable,
   * which silently switches the guard off. The reporter cannot know which, so it
   * says so as a note, not a red — and only in a run of all test files.
   * @param {any[]} claims @param {any[]} calls @param {any[]} invoked
   * @param {string[]} problems @param {string[]} notes
   */
  async checkFilter(modules, unhandledErrors, claims, calls, invoked, problems, notes) {
    const pattern = readNamePattern(this.vitest);
    if (!pattern) return;
    if (calls.length === 0 && claims.length === 0 && modules.length > 0) {
      // In a run of SOME test files, no gnt call reporting means nothing (a plain
      // unit-test file with -t is the everyday case): only a run of all files can
      // tell a cleared environment, or a project without gnt, from that.
      if (!(await this.ranAllFiles())) return;
      // A test file that failed to load (a refusal at load) reported nothing: say nothing more.
      if (unhandledErrors.length > 0 || modules.some((m) => m.state() === 'failed')) return;
      notes.push('the filter guard did not run because no runFeatures call reported to this reporter (gherkin-node-test is '
        + `not used in this run, or a setup file cleared ${SHARD_ENV} from the worker environment)`);
      return;
    }
    // No runnable scenario anywhere leaves the run alone, except where a call
    // holds a scenario with no step code that no register lists (D32): the
    // filter has hidden that directory's own completeness check.
    const noneRunnable = calls.reduce((n, c) => n + c.runnable, 0) === 0;
    if ((noneRunnable && !calls.some((c) => (c.unregisteredTitles || []).length > 0)) || invoked.length > 0) return;
    if (unhandledErrors.length > 0 || modules.some((m) => m.state() === 'failed')) return;
    /** @type {Map<string, Set<string>>} */
    const ours = new Map();
    for (const c of calls) {
      const k = testFileKey(c.testFile);
      ours.set(k, new Set([...(ours.get(k) || []), ...c.titles]));
    }
    const tests = modules.flatMap((m) => [...m.children.allTests()].map((t) => ({ file: m.moduleId, t })));
    if (tests.some(({ file, t }) => t.result().state === 'passed' && !ours.get(testFileKey(file))?.has(t.name))) return;
    const shown = `"${pattern instanceof RegExp ? pattern.source : String(pattern)}"`;
    // A wip-held scenario registers as a todo test, and its call reported its
    // title as held; a todo test nobody reported as held is the consumer's own.
    const heldBy = new Map();
    for (const c of calls) {
      const k = testFileKey(c.testFile);
      heldBy.set(k, new Set([...(heldBy.get(k) || []), ...c.heldTitles]));
    }
    const unregBy = new Map();
    for (const c of calls) {
      const k = testFileKey(c.testFile);
      unregBy.set(k, new Set([...(unregBy.get(k) || []), ...(c.unregisteredTitles || [])]));
    }
    const todos = tests.filter(({ t }) => t.options?.mode === 'todo');
    const onlyHeld = todos.length > 0 && todos.every(({ file, t }) => heldBy.get(testFileKey(file))?.has(t.name));
    // D32: a placeholder no register lists has no step code; say that, not "wip-held".
    // A consumer's own test.todo the filter also matches does not hide it.
    const noCode = todos.some(({ file, t }) => unregBy.get(testFileKey(file))?.has(t.name));
    problems.push(noCode
      ? `the name filter ${shown} matched no runnable scenario in this run; ${NO_STEP_CODE}, `
        + 'so nothing ran — write the step code, or list the scenario in the register'
      : onlyHeld
      ? `the name filter ${shown} matched no runnable scenario, only wip-held ones, in this run; nothing ran`
      : `the name filter ${shown} ran no scenario in this run: it is misspelled, or it names a scenario in a test file `
        + 'outside this run, or it matches only skipped scenarios, or only the runner\'s own checks');
  }

  /**
   * Full runs only: every feature file of a sharded directory must be claimed.
   * @param {Map<string, { shards: any[], dirBad: boolean }>} dirs @param {string[]} problems
   */
  checkUnclaimed(dirs, problems) {
    for (const [dir, entry] of dirs) {
      const claimed = new Set(entry.shards.map((c) => c.feature));
      for (const feature of this.featureFiles(dir)) {
        if (claimed.has(feature)) continue;
        entry.dirBad = true; // a directory with a problem writes no manifest
        problems.push(`feature file ${rel(path.join(dir, `${feature}.feature`))} is run by no test file — `
          + `its directory is sharded, so add "${feature}" to the \`only\` of one runFeatures call`);
      }
    }
  }

  /** @param {string} dir @returns {string[]} basenames, sorted */
  featureFiles(dir) {
    return fs.readdirSync(dir).filter((f) => f.endsWith('.feature')).sort()
      .map((f) => f.replace(/\.feature$/, ''));
  }

  /**
   * One manifest per path, from the parts, only on a full run and only for a
   * directory with every claimed feature's part present. A partial run writes
   * nothing: a partial account must never replace a full one. On a FULL run a
   * claimed feature with no part is red, never silent: a manifest quietly left
   * stale is the lie the manifest exists to expose. A directory with a poison
   * marker (a re-invoked body: retry/repeats) writes nothing; the failing test
   * already named why.
   * @param {Map<string, { shards: any[], dirBad: boolean }>} dirs
   * @param {any[]} claims @param {any[]} parts @param {any[]} poisoned @param {Set<string>} judged the test files judgeFileSkips named
   * @param {readonly any[]} modules
   * @param {boolean} full @param {string[]} problems @param {string[]} notes
   */
  writeManifests(dirs, claims, parts, poisoned, judged, modules, full, problems, notes) {
    // Which directories use which manifest path — whole-directory calls too:
    // a whole call over directory B and shards of directory A sharing a path
    // would have the reporter overwrite B's account.
    /** @type {Map<string, Set<string>>} */
    const dirsByManifest = new Map();
    for (const c of claims) {
      if (c.manifest) dirsByManifest.set(c.manifest, new Set([...(dirsByManifest.get(c.manifest) || []), c.dir]));
    }
    for (const [manifest, mDirs] of dirsByManifest) {
      if (mDirs.size < 2 || ![...mDirs].some((d) => dirs.has(d))) continue;
      problems.push(`${shownManifest(claims.find((c) => c.manifest === manifest))} is the manifest of two feature directories (${[...mDirs].map(rel).sort().join(', ')}) — `
        + 'two accounts sharing one path silently overwrite each other; give each directory its own manifest path');
      for (const d of mDirs) { const e = dirs.get(d); if (e) e.dirBad = true; }
    }
    for (const [dir, { shards, dirBad }] of dirs) {
      const manifest = shards[0].manifest;
      if (!manifest || !full || dirBad) continue;
      if (poisoned.some((p) => p.dir === dir)) continue;
      const mine = parts.filter((p) => p.dir === dir && p.manifest === manifest);
      const have = new Set(mine.flatMap((p) => p.features));
      const lacking = [...new Set(shards.map((c) => c.feature))].filter((f) => !have.has(f)).sort();
      if (lacking.length > 0) {
        this.explainMissing(dir, shards, lacking, judged, problems);
        continue;
      }
      // D165 before D185, as for a whole call: here only where every shard of the folder is unmet through.
      if (mine.some((p) => p.red) && mine.every((p) => p.allUnmet)) continue;
      // D62, D132: written beside and moved in, by the runner's one placing
      // sequence. A file under the pending name that is not the runner's is
      // refused there; the shards refused it at load already, so this meets
      // only one that appeared during the run.
      const foreign = (/** @type {string} */ m) => {
        throw Object.assign(new Error(refusalText('foreign-pending-file', askedPlace(shards[0], pendingPath(m)), null)), { refusal: true });
      };
      try {
        this.place(manifest, mine.flatMap((p) => p.rows), mine.some((p) => p.red), shards[0].from, foreign);
      } catch (e) {
        problems.push(/** @type {any} */ (e)?.refusal ? /** @type {Error} */ (e).message
          : refusalText('manifest-placing-failed', askedPlace(shards[0]), placingFailure(e)));
      }
    }
  }
}
