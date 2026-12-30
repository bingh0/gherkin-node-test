// @ts-check
// gherkin-node-test
// A tiny, zero-dependency Gherkin runner on top of the runtime's built-in test
// runner: node:test under Node, bun:test natively under Bun, and node:test
// under Deno (whose node:test bridges to the native Deno.test runner).
//
// It parses the practical core of Gherkin — Feature / Background / Scenario /
// Scenario Outline + Examples, with Given·When·Then·And·But·* steps, step-level
// data tables, and @skip/@todo/@only tags — and turns each scenario into one
// runner test(). Scenario Outlines are expanded once per Examples row.
//
// The high-level entry point is runFeatures(dir, definers, { wip, manifest }):
// it discovers every *.feature in dir, runs each against its OWN scoped
// registry (step patterns never leak between features), and registers guard
// tests that fail on ambiguous steps, on unbound steps (which would otherwise
// register as TODO — reported as PASSING by node:test), and on definer keys
// that match no feature file. A feature still being bootstrapped opts out of
// the unbound-step ratchet by name via `wip`. `manifest` opts into the run
// manifest — a committed record of what ran, one sorted {file, title, status}
// row per scenario (see createManifestWriter). ONE runFeatures call per test
// file — a second call in the same file is refused as a registered failing
// test (see below).
//
// SUPPORTED grammar (the practical core, guarded loudly):
//   Feature:            one per file, required
//   Background:         optional, at most one, before any Scenario
//   Scenario:           free text title
//   Scenario Outline:   + exactly one Examples: table; <placeholder> substitution
//   Examples:           a leading header row then >=1 data row, pipe-delimited
//   Steps:              Given | When | Then | And | But | *   followed by text
//   Step data tables:   | rows after a step attach to it; the step function
//                       receives a cucumber-compatible DataTable as its last
//                       argument (raw/rows/hashes/rowsHash/transpose). Cells
//                       honor \| \\ \n escapes; other backslashes are literal.
//   Tags:               @skip → never run (steps must still bind); @todo →
//                       registered, never gates. @only is REJECTED as a
//                       registered failing test: focus semantics differ
//                       irreconcilably across the runtimes (Node: inert
//                       without --test-only; Bun/Deno: focuses its file on
//                       every run, and Deno exits 0 — a committed @only would
//                       silently narrow a CI run). Focus one scenario with the
//                       runner's own per-run flag instead (see README).
//                       Tags on Feature: apply to all its scenarios; all other
//                       tags (e.g. @AC3) are carried but have no effect.
//                       Combining @skip/@todo/@only on one scenario is a loud
//                       error — runners disagree on which would win.
//   Comments (# ...) and the Feature narrative are ignored.
//
// DELIBERATELY NOT SUPPORTED. Structural misuse is REJECTED LOUDLY — each throws
// a GherkinSyntaxError with a file:line, so a feature file can't pass *vacuously*
// by being silently mis-parsed:
//   - doc strings (""" or ```)            - the Rule: keyword (Gherkin 6)
//   - multiple Examples per Outline       - a step after its Examples table
//   - a Scenario/Outline with no steps    - a table row with no preceding step
//   - ragged table rows                   - a table row missing its closing |
//   - a Feature with no scenarios (a header + narrative registers nothing and
//     would read as a passing file)
//   - tags anywhere but immediately before Feature:/Scenario:/Scenario Outline:
// Two non-features are NOT special-cased, by design (no dedicated error):
//   - Cucumber Expressions ({int}, …): step text is matched by RegExp/string via
//     StepRegistry — write a regex; there is no {int} expansion.
//   - i18n: English keywords only. A non-English keyword line is treated as
//     narrative and ignored; if that leaves a scenario empty the no-steps guard
//     fires, so it still can't pass vacuously.
// If you need the real thing, reach for @cucumber/gherkin.
// See README.md for the full grammar and rationale.
//
// LINTER ROLE: lintFeature(text, filename?) exposes the same dialect gate plus
// deterministic spec lints (no-Then, banned vagueness, single-row outlines) as
// pure text-in/findings-out — no fs, no registration — for repos whose runner
// is something else (vitest-cucumber, cucumber-js). See its doc comment.
//
// No npm deps — Node ≥18 stdlib only. Run with `node --test`, `bun test`, or
// `deno test --allow-read --no-check` (read permission for the .feature files; see the README for --no-check).

const fs = require('node:fs');
// Unit 37 (E10): a step may replace JSON's functions and leave them; the runner keeps its own for its own files.
const JSON = { parse: globalThis.JSON.parse, stringify: globalThis.JSON.stringify };
// Unit 37 (E10, E35): and the two functions of fs its own looks go through, so that a mock of a step's is not asked.
const [ownReadFile, ownStat] = [fs.readFileSync, fs.promises.stat];
// Unit 37 (E5): and the process object, for putting the exit listeners back and for reading `_exiting`: a step may
// leave `globalThis.process` replaced by a copy, which has no such methods and holds `_exiting` at `false` for good.
// NARROWEST CHOICE, marked for the owner: the task named the two lines that put the listeners back; with those alone the
// judge read the copy's mark, and the run ended 0 with the manifest not placed and no line.
const ownProcess = process;
const path = require('node:path');
const assert = require('node:assert');
const url = require('node:url');
const { isMainThread, BroadcastChannel: NodeBroadcastChannel } = require('node:worker_threads');
const crypto = require('node:crypto');
const util = require('node:util');

// Under Bun, register tests natively on bun:test: Bun's node:test shim is
// partial (its own compat docs say "use bun:test instead") and deliberately
// drops the `only:` option. The dynamic specifier keeps each runtime loading
// only its own module. Deno is NOT a special case here: its node:test is a
// faithful polyfill that bridges to the native Deno.test runner (option-form
// skip/todo honored), so `deno test` runs this via node:test natively.
const isBun = !!process.versions.bun;
const isDeno = !!(/** @type {any} */ (globalThis).Deno?.version?.deno);
const runnerModule = require(isBun ? 'bun:test' : 'node:test');
const { test } = runnerModule;
// The end-of-file hook the filter guard rides on (see installFilterGuard):
// node's root-level after() and bun's afterAll run even when every test was
// filtered out; Deno's node:test after() does not, so Deno uses unload.
const endHook = isBun ? runnerModule.afterAll : isDeno ? null : runnerModule.after;

/**
 * Unit 41 (measured, Node 22.17.1 and 24): on Node 22 a `describe` whose end hook throws is marked failed, no test is
 * counted as failed, and `node --test` ends with 0, also where `process.exitCode` is 1. Where the hook does not throw,
 * that code reaches the end. Node 23 is not measured and is taken as 22.
 */
const describeThrowIsLost = !isBun && !isDeno && Number(process.versions.node.split('.')[0]) < 24;

/**
 * Whether this process is one `node --test` started for a test file: there alone that throw loses the red. Read on
 * Node 22 only: on Deno the read of a variable asks for a permission, and without it the package would fail to load.
 */
const underNodeTest = describeThrowIsLost && !!process.env.NODE_TEST_CONTEXT;

/** An end hook of a `describe` turned the run red on Node 22 (redFromHook): the red is held to the exit. */
let describeHookRed = false;
/** That hook printed its line and threw nothing, so a later hook can still end the process (announceEarlyExit). */
let describeHookSpoke = false;
/** The exit listener that holds that red; a failure code the process ends with is kept. */
const redAtExit = () => { if (Number(ownProcess.exitCode ?? 0) === 0) ownProcess.exitCode = 1; };

/**
 * Turn the run red from an end hook of Node's runner: the exit code and a throw (unit 37, E1: beside a failing `todo`
 * test the code alone is lost). In the hook of a `describe` on Node 22, under `node --test`, the throw would lose the
 * red (above), so nothing is thrown there. `node <file>` and isolation none lose nothing by the throw, and it keeps the
 * later hooks of the block, which could undo the code, from running. In all three the code is set again at the exit: by
 * one listener that runs last (redAtExit), and in the wrapper of `process.exit` where an exit listener calls it. What is still lost under `node --test` is DECLARED in the README (`end-hook-after-skip`,
 * `failing-todo`).
 * @param {any} context the hook's own argument: a `describe`'s has no `after`
 * @param {string} message
 */
function redFromHook(context, message) {
  process.exitCode = 1;
  if (describeThrowIsLost && typeof context?.after !== 'function') {
    // Added as the process is about to end, so that it runs last: a later end hook may add an exit listener that sets the
    // code to 0, or remove them all. On ownProcess: a step may have left `process` replaced by a copy (E5). At an exit
    // call the wrapper of process.exit adds it (installExitJudge).
    if (!describeHookRed) ownProcess.once('beforeExit', () => { ownProcess.on('exit', redAtExit); });
    describeHookRed = true;
    if (underNodeTest) { describeHookSpoke = true; return; }
  }
  throw new Error(message);
}

/**
 * Register one test on the active runner. node:test takes skip/todo as
 * options; bun:test takes them as methods. At most one of the two is ever
 * set (the parser rejects combined semantic tags), so the method chain cannot
 * silently invent a precedence the other runner disagrees with. The runners'
 * focus mechanisms (only: / test.only) are never used — @only is rejected
 * instead (see runFeature), because focus behaves three different ways on the
 * three runtimes.
 * @param {string} title
 * @param {{ skip?: boolean | string, todo?: boolean | string }} opts
 * @param {() => (void | Promise<void>)} fn
 */
function registerTest(title, opts, fn) {
  // The Bun branch is invisible to `node --test` coverage by construction;
  // it is exercised by running this same suite under `bun test` (CI bun lane).
  /* node:coverage ignore next 4 */
  if (isBun) {
    methodRegister(test, title, opts, fn);
    return;
  }
  test(title, opts, fn);
}

/**
 * D18: the registrations whose scenarios are the process's own run, run by the
 * runtime's own runner. A stub or a host's other runner is run by code that
 * may fail scenarios on purpose, so its scenarios get no marker of D18's
 * (exitWatch). At an explicit exit with 0 a bound call is still judged from its
 * own record: a scenario running or failed, a failed check of the runner's own,
 * and in a whole run a call that was cut (D175, D176, D178: announceEarlyExit).
 * Not under vitest, nor on Bun without the check.
 * @type {WeakSet<Function>}
 */
const ownRunners = new WeakSet([registerTest]);

/**
 * D30: the end-of-file hook of a host runner, by the registration bindRunner
 * made for it. Only the vitest entry hands one in (adapterEndOfFile); a host
 * runner bound without it places at the last outcome, as before.
 * @type {WeakMap<Function, (fn: () => any) => void>}
 */
const endOfFileHooks = new WeakMap();
/** @type {WeakMap<Function, (fn: () => any) => void>} the hook by host test function */
const endOfFileByTest = new WeakMap();

/**
 * Register on a method-form test function — skip/todo as methods rather than
 * options. This is bun:test's shape, and vitest's, which is why bindRunner
 * accepts exactly this shape and nothing wider. The shape is strict about
 * `.todo(name, fn)` accepting a body: jest's `test.todo` REJECTS one
 * ("Todo must be called with only a description"), so jest is not this shape
 * — and the body cannot be dropped to accommodate it, because the throwing
 * todo body is load-bearing under `bun test --todo`. `opts.todo` may carry a
 * reason string; method-form runners have nowhere to put it, so the reason
 * stays visible by the same route as on Bun: the todo body throws it.
 * @param {any} t
 * @param {string} title
 * @param {{ skip?: boolean | string, todo?: boolean | string }} opts
 * @param {() => (void | Promise<void>)} fn
 */
function methodRegister(t, title, opts, fn) {
  if (opts.skip) t.skip(title, fn);
  else if (opts.todo) t.todo(title, fn);
  else t(title, fn);
}

/**
 * Bind the runner entry points to a host test function instead of the
 * runtime's built-in runner. This is the supported way to run features under
 * vitest — the `gherkin-node-test/vitest` entry is exactly
 * `bindRunner(vitest.test)` — or under any runner exposing the method-form
 * shape `test(name, fn)` with `.skip(name, fn)` and `.todo(name, fn)`.
 *
 * Everything else is unchanged: scoped registries, the unbound-step ratchet,
 * the @only and duplicate-title rejections all register through the bound
 * test function. Only the one-runFeatures-call-per-file guard is bypassed —
 * see runFeatures for why it is native-runner-only.
 * @param {any} testFn a `test` function with `.skip` and `.todo` methods
 * @returns {{ runFeature: (parsed: ParsedFeature, registry: StepRegistry<any>) => void,
 *             runFeatureFile: (file: string, registry: StepRegistry<any>) => void,
 *             runFeatures: (dir: string, definers: Record<string, Definer<any>>, opts?: { wip?: Iterable<WipEntry>, manifest?: string, only?: readonly string[] }) => void }}
 */
function bindRunner(testFn) {
  if (typeof testFn !== 'function' || typeof testFn.skip !== 'function' || typeof testFn.todo !== 'function') {
    throw new TypeError(
      'bindRunner(test) requires a test function with .skip and .todo methods '
      + '(vitest and bun:test are both this shape); got '
      + (typeof testFn === 'function' ? 'a function without them' : typeof testFn));
  }
  /** @type {typeof registerTest} */
  const register = (title, opts, fn) => methodRegister(testFn, title, opts, fn);
  if (testFn === test) ownRunners.add(register);
  const end = endOfFileByTest.get(testFn);
  if (end) endOfFileHooks.set(register, end);
  return {
    runFeature: (parsed, registry) => runFeature(parsed, registry, register),
    runFeatureFile: (file, registry) => runFeatureFile(file, registry, register),
    runFeatures: (dir, definers, opts) => runFeatures(dir, definers, opts, register),
  };
}

// ONE runFeatures call per test file, enforced. Under Deno, a top-level throw
// that happens AFTER an earlier test() has been registered in the same file is
// silently swallowed — `deno test` exits 0. A second runFeatures call is
// exactly where that swallow would hide a load-time error (a non-function
// definer, an unparseable feature file). Confining each test file to a single
// call keeps every load-time error ahead of every registration, so it surfaces
// loudly on all three runtimes.
//
// "The current test file" is identified by TWO signals combined, because each
// alone has a mode where different test files collapse to one value (and a
// collapsed key would falsely refuse a legitimate suite — this guard must
// never inflict the narrowing it exists to prevent):
//  - main module (Bun.main / Deno.mainModule follow the file being collected;
//    Node's require.main is the test file, one process per file) — but under
//    `node --test --experimental-test-isolation=none` every file shares one
//    process and require.main pins to the FIRST test file;
//  - the calling file from the stack (the runFeatures call site physically
//    lives in the test file) — but a shared helper module that wraps
//    runFeatures would put the same helper file in every stack.
// Two files collide only if BOTH signals collide, and even then the refusal is
// a loud failing test, never a silent skip.
const filesWithRunFeatures = new Set();

// This module's own identity in stack frames: a path under Node/Bun, a
// file:// URL under Deno.
const SELF_FILES = [__filename, url.pathToFileURL(__filename).href];

/**
 * Whether two spellings name one file: a path or a file:// URL, with either
 * separator and either case of a drive letter (the spellings a runtime may
 * give this module's own frames on Windows). Nothing else is folded.
 * @param {string} a @param {string} b @returns {boolean}
 */
function sameFile(a, b) {
  /** @param {string} p */
  const key = (p) => {
    if (!p.startsWith('file://')) return testFileKey(p);
    try { return testFileKey(url.fileURLToPath(p)); } catch { return p; }
  };
  return key(a) === key(b);
}

/**
 * The first stack frame outside index.js: the file and line of the code that
 * called into this module. All three runtimes emit V8-style
 * "at fn (path:line:col)" frames (Deno with a file:// URL for the path).
 * @returns {{ file: string, line: number } | null} null when no frame parses
 */
function callerFrame() {
  for (const frame of (new Error().stack || '').split('\n')) {
    const t = frame.trim();
    if (!t.startsWith('at ')) continue;
    let loc = t.slice(3);
    // "at fn (path:1:2)" → path:1:2 — tolerating parens inside the path
    const open = loc.indexOf('(');
    if (open !== -1 && loc.endsWith(')')) loc = loc.slice(open + 1, -1);
    const m = loc.match(/^(.+):(\d+):\d+$/);
    if (m && !SELF_FILES.includes(m[1]) && !sameFile(m[1], __filename)) return { file: m[1], line: Number(m[2]) };
  }
  return null;
}

/**
 * The file whose code called into this module — see callerFrame.
 * @returns {string} '' when no frame parses (exotic embedder) — the
 *   main-module half of the key still distinguishes test files there.
 */
function callerFile() {
  return callerFrame()?.file ?? '';
}

/** @returns {{ key: string, display: string }} */
function currentTestFile() {
  const g = /** @type {any} */ (globalThis);
  // The Bun/Deno branches are invisible to `node --test` coverage by
  // construction; the CI bun and deno lanes exercise them.
  /* node:coverage ignore next 3 */
  const main = isBun ? g.Bun.main
    : isDeno ? g.Deno.mainModule
      : (require.main?.filename ?? process.argv[1] ?? '');
  const caller = callerFile();
  return { key: `${main}\u0000${caller}`, display: caller || main || 'this test file' };
}

/** @typedef {{ keyword: string, text: string, line: number, table?: string[][] }} Step */
/** @typedef {{ name: string, steps: Step[], line: number, tags: string[] }} Scenario */
/** @typedef {{ name: string, line: number, rows: number, header: string[], headerLine: number, placeholders: string[] }} OutlineMeta */
/** @typedef {{ line: number, text: string, inBody: boolean }} NarrativeLine */
/** @typedef {{ tag: string, line: number }} TagLine */
/** @typedef {{ feature: string, featureLine: number, background: Step[], scenarios: Scenario[], outlines: OutlineMeta[], narrative: NarrativeLine[], tagLines?: TagLine[], file: string }} ParsedFeature */
/**
 * A step implementation. `W` is the world's ACCRETED shape — what the steps
 * build up over a scenario, not a constructor contract: the world is born
 * `{}`, so a field in `W` proves its key is spelled consistently, never that
 * a step has assigned it yet. Enforced by the consumer's own type-check, not
 * by the runner — the runtime guards below owe nothing to it. Args arrive as
 * the regex capture strings plus, when the step has a table, a trailing
 * DataTable — typed as the union because that is what actually arrives; a
 * captured number is a string until the step coerces it.
 * The second parameter, `A`, is the handler's own argument list. It defaults
 * to the union above; a handler that annotates its parameters narrows it —
 * `(w, count: string, table: DataTable)` declares a step with one capture and
 * a table, and the compiler then rejects reading that table as a string.
 * @template [W=Record<string, any>]
 * @template {(string | DataTable)[]} [A=(string | DataTable)[]]
 * @typedef {(world: W & { defer(fn: (world: W) => (void | Promise<void>)): void }, ...args: A) => (void | Promise<void>)} StepFn
 * step-lint: allow rest-signature -- the type of every step callback: the rest is `A`, the handler's own argument list, which the guard reads from the handler
 */
/**
 * A step-definer module: receives a feature's scoped registry, defines its
 * steps. The annotation seam for typed worlds — `Definer<MyWorld>` is how a
 * definer passed to runFeatures gets a typed `world` without a cast.
 * `unknown` return, deliberately: define() returns `this`, and definers
 * routinely trail-return the registry by accident.
 * @template [W=Record<string, any>]
 * @typedef {(reg: StepRegistry<W>) => unknown} Definer
 */
/**
 * The instance type of a (possibly typed) registry, exported so consumers of
 * the `export =` entry never have to spell `InstanceType<typeof StepRegistry>`.
 * @template [W=Record<string, any>]
 * @typedef {StepRegistry<W>} Registry
 */

/**
 * Thrown when a feature file uses syntax this parser does not support, or a
 * malformed construct it would otherwise mis-read. The message is prefixed with
 * `file:line:` and `.line` carries the 1-based line number.
 */
class GherkinSyntaxError extends Error {
  /**
   * @param {string} message @param {number} line
   * @param {'dialect' | 'no-scenarios' | 'invisible-character' | 'near-miss-need-tag'} [rule] which lint rule this refusal
   *   surfaces as — the parser's refusals are the error tier of the lint, and
   *   lintFeature must not have to re-derive which rule fired from message
   *   text. 'dialect' unless the refusal has its own ratified rule name.
   * @param {{ column: number, codePoint: number }} [found] for the rule
   *   'invisible-character': where the refused character stands (the column
   *   counts Unicode code points from 1) and its number.
   * @param {{ tag?: string, word?: string }} [near] for the rule
   *   'near-miss-need-tag': the tag, or the word of the tag line, that is nearly a need tag.
   */
  constructor(message, line, rule = 'dialect', found, near) {
    super(message);
    this.name = 'GherkinSyntaxError';
    this.line = line;
    this.rule = rule;
    if (found) {
      this.column = found.column;
      this.codePoint = found.codePoint;
    }
    if (near) this.near = near;
  }
}

// The flag getters of RegExp.prototype, read from this realm. Each reads the
// flags a regular expression was made with (its internal slot), whatever
// realm made it, and whatever a subclass or the object itself overrides.
const FLAG_GETTERS = /** @type {[string, string][]} */ ([['d', 'hasIndices'], ['g', 'global'],
  ['i', 'ignoreCase'], ['m', 'multiline'], ['s', 'dotAll'], ['u', 'unicode'], ['v', 'unicodeSets'], ['y', 'sticky']])
  .map(([ch, name]) => /** @type {const} */ ([ch, Object.getOwnPropertyDescriptor(RegExp.prototype, name)?.get]))
  .filter(([, get]) => typeof get === 'function');
const SOURCE_GETTER = /** @type {() => string} */ (Object.getOwnPropertyDescriptor(RegExp.prototype, 'source')?.get);

/**
 * The source and flags a pattern was made with, or null for a value that is
 * no regular expression. A regular expression of any realm is read through
 * the intrinsic getters; an object that only passes `instanceof RegExp` (a
 * Proxy around one) is read through its own properties, as matching reads it.
 * @param {unknown} p @returns {{ source: string, flags: string } | null}
 */
function regexpParts(p) {
  if (util.types.isRegExp(p)) {
    return {
      source: SOURCE_GETTER.call(p),
      flags: FLAG_GETTERS.map(([ch, get]) => (/** @type {Function} */ (get).call(p) ? ch : '')).join(''),
    };
  }
  if (p instanceof RegExp) {
    // Read as matching reads it, then through a built-in expression, so that the
    // source is in the engine's own form (a slash escaped, a line break escaped):
    // what is checked, shown and stored is one reading. An invalid reading is null.
    try {
      const made = new RegExp(String(p.source), String(p.flags));
      return { source: SOURCE_GETTER.call(made), flags: FLAG_GETTERS.map(([ch, get]) => (/** @type {Function} */ (get).call(made) ? ch : '')).join('') };
    } catch { return null; }
  }
  return null;
}

/**
 * @param {string} s
 * @returns {string}
 */
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * A feature's basename — the key used in `definers`, in guard-test titles, and
 * in the @only rejection title. One definition so the three sites can never
 * drift apart.
 * @param {string} file path or basename of a .feature file
 * @returns {string}
 */
function featureBase(file) {
  return path.basename(file).replace(/\.feature$/, '');
}

// --- The whole-sentence form (0.13.0, D4, D5) -----------------------------------
//
// A regular-expression pattern is accepted only if it is WRITTEN in the
// whole-sentence form: its source starts with ^, ends with $, keeps every
// alternation bar inside a group, and it has no multi-line flag. One pass over
// the source, which knows escapes, character classes (`[]`, `[^]`, and the
// nested classes of the v flag) and groups. It never decides what a pattern
// means: a correct pattern written another way is refused all the same (D5).
// Decided narrowly, where the docket is silent: an anchor counts only as the
// very first (^) or very last ($) character of the source, never one inside a
// group (`^(a$)`, `(^a$)`), after a lookbehind, or escaped or in a class; a
// bar counts as outside every group at any parenthesis depth of zero, whatever
// else surrounds it (`^a$|^b$` is refused). The prototype of the docket's
// evidence (`scan-span.js`) is the same reading.

// An inline modifier group that can turn the multi-line flag on: `(?m:...)`,
// `(?im:...)`, `(?m-i:...)`. A `m` after the `-` turns it off and is not one.
const INLINE_MODIFIER = /\(\?([ims]*)(?:-([ims]*))?:/y;

/**
 * What the form lacks, read from how a pattern is written.
 * Decided in the build (D5 refuses "the multi-line flag", and the check reads
 * how a pattern is WRITTEN): an inline modifier group that turns the
 * multi-line flag on, anywhere outside a class, is that flag written another
 * way, and is refused under the same fault. A group that turns it off, or sets
 * only i or s, is not.
 * @param {{ source: string, flags: string }} parts
 * @returns {{ noCaret: boolean, noDollar: boolean, bar: boolean, multiline: boolean, inlineM: { index: number, length: number, add: string, rem: string | undefined }[] }}
 */
function wholeSentenceReading({ source, flags }) {
  const v = flags.includes('v');
  let depth = 0;
  let cls = 0; // class nesting; above 1 only with the v flag
  let bar = false;
  let dollarLast = false;
  /** @type {{ index: number, length: number, add: string, rem: string | undefined }[]} */
  const inlineM = [];
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') { i++; continue; }
    if (cls) {
      // The nesting is needed: in a v-flag class, `[[a]\q{x|y}]` holds a bar after the
      // inner class closes, and the bar must still count as inside the outer class.
      if (c === '[' && v) cls++;
      else if (c === ']') cls--;
      continue;
    }
    if (c === '[') cls = 1;
    else if (c === '(') {
      depth++;
      INLINE_MODIFIER.lastIndex = i;
      const m = INLINE_MODIFIER.exec(source);
      if (m && m[1].includes('m')) inlineM.push({ index: i, length: m[0].length, add: m[1], rem: m[2] });
    } else if (c === ')') depth--;
    else if (c === '|' && depth === 0) bar = true;
    else if (c === '$' && i === source.length - 1) dollarLast = true;
  }
  return { noCaret: source[0] !== '^', noDollar: !dollarLast, bar, multiline: flags.includes('m'), inlineM };
}

/**
 * The body of the whole-sentence form: the source without its own anchors and
 * without any inline multi-line modifier, in a group when a bar is outside every
 * group; and what, if anything, makes a form not worth showing.
 * A body that begins with a lookbehind or \B looks at the text before it. The
 * form is shown all the same, since whether it still binds depends on what the
 * pattern means, which the check never decides; the message adds one sentence
 * that is true either way (decided in the build).
 * @param {{ source: string, flags: string }} parts
 * @returns {{ body: string, blocker: string | null }}
 */
function wholeSentenceBody(parts) {
  const r = wholeSentenceReading(parts);
  let { source } = parts;
  for (const mod of [...r.inlineM].reverse()) {
    const add = mod.add.replace(/m/g, '');
    source = `${source.slice(0, mod.index)}(?${add}${mod.rem ? `-${mod.rem}` : ''}:${source.slice(mod.index + mod.length)}`;
  }
  const after = wholeSentenceReading({ source, flags: parts.flags });
  let body = source.slice(after.noCaret ? 0 : 1, after.noDollar ? source.length : source.length - 1);
  const blocker = /^\(\?<[=!]/.test(body) ? 'a lookbehind' : body.startsWith('\\B') ? '\\B' : null;
  if (after.bar) body = `(?:${body})`;
  return { body, blocker };
}

/**
 * The pattern written in the whole-sentence form, with the flags the runner
 * refuses (m, g, y) left out: `^`, the body, `$`.
 * @param {{ source: string, flags: string }} parts
 * @returns {string} `/source/flags`
 */
function wholeSentenceForm(parts) {
  const { body } = wholeSentenceBody(parts);
  return `/^${body}$/${parts.flags.replace(/[mgy]/g, '')}`;
}

/** @param {string[]} items @returns {string} "a", "a and b", "a, b and c" */
function listOf(items) {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** The whole-sentence faults of a pattern, in the order of the template. @param {{ source: string, flags: string }} parts */
function wholeSentenceFaults(parts) {
  const r = wholeSentenceReading(parts);
  return [r.noCaret && 'it does not start with ^', r.noDollar && 'it does not end with $',
    r.bar && 'it has a bar outside every group',
    r.multiline ? 'it has the multi-line flag'
      : r.inlineM.length > 0 && 'it has the multi-line flag, written inside the pattern as a modifier group such as (?m:...)'].filter((f) => typeof f === 'string');
}

// --- Named refusals (0.13.0) ----------------------------------------------------
//
// Every refusal and red that 0.13.0 adds prints as
//
//   <place>: error[<name>]: <message>
//
// (D143, the names proposal's part A). The place is `file:line`, the path
// relative to the working directory with `/` separators (D119); a fault in a
// whole file is `file:` with no line. Where the place cannot be found the line
// starts at `error[<name>]:` and the message says so, naming no file and no
// line: the runner never guesses a place. A line the runner prints on its own
// carries the `gherkin-node-test: ` prefix; a failing test's message is the
// same text without it. Refusals of earlier releases keep their wording and
// carry no name (D79).
//
// REFUSAL_NAMES is the one table of names. A name is defined here and nowhere
// else; `refuse` accepts no other. `message` builds the text after
// `error[<name>]: ` from what the refusal site passes; it is null until the
// unit that builds that refusal writes it (calling `refuse` with such a name is
// a TypeError: the refusal is not built). `subject` is the thing whose place
// could not be found, for the no-place sentence. `reserved` marks the six names
// whose meaning is fixed and whose wording is settled when they are built.

/**
 * @typedef {{ runner: 'gnt' | 'gct' | 'both', reserved: boolean, subject: string | null,
 *   message: ((detail: any) => string) | null }} RefusalName
 */

/** @param {'gnt' | 'gct' | 'both'} runner @param {boolean} [reserved] @returns {RefusalName} */
const unbuilt = (runner, reserved = false) => Object.freeze({ runner, reserved, subject: null, message: null });

/**
 * What a stateful flag does to a step, as the runner matches (String#match):
 * with g, match returns the matched texts and no groups, so a handler that
 * takes captured values gets none, on every use (for a pattern that is not
 * whole-sentence the match is not the whole sentence, and for one with no group
 * there is nothing to lose: the clause says "matched text" and "a step that
 * captures values" so that it is true for every pattern); with y, the match starts at
 * lastIndex and moves it, so the same sentence matches once and is undefined
 * the next time. With both, g decides what match does. Used by the flag's own
 * refusal and by the whole-sentence refusal of a pattern that carries one.
 * Empty when the pattern carries neither.
 * @param {string} flags
 */
function statefulSentence(flags) {
  const G = 'a match return only the matched text and none of its groups, so a step that captures values '
    + 'is called without them';
  const Y = 'each match start where the last one stopped, so one sentence can match once and fail the next time';
  const g = flags.includes('g');
  const y = flags.includes('y');
  if (g && y) {
    return `the global flag g and the sticky flag y. With g, ${G.replace('a match return', 'a match returns')}; `
      + `y alone would make ${Y.replace('can match', 'could match')}`;
  }
  return g ? `the global flag g, which makes ${G}` : y ? `the sticky flag y, which makes ${Y}` : '';
}

/** A scenario name on one line: an Examples cell may hold a line break (second read, 3.1). @param {string} name */
const oneLine = (name) => String(name).replace(/\r?\n/g, '\\n');

// D194: how the reason of `manifest-placing-failed` begins where the manifest was placed and the run's own pending
// file could not be dealt with: which of the two calls failed. The Rust runner prints the same two verbs.
const PENDING_CANNOT_REMOVE = 'cannot remove ';
const PENDING_CANNOT_LOOK = 'cannot look at ';

/** @type {Readonly<Record<string, RefusalName>>} */
const REFUSAL_NAMES = Object.freeze({
  // What an author wrote (part A2, rows 1-13)
  'whole-sentence': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'definition',
    /** @param {{ pattern: RegExp, parts?: { source: string, flags: string } }} d */
    message: ({ pattern: p, parts: given }) => {
      const parts = given ?? /** @type {{ source: string, flags: string }} */ (regexpParts(p));
      // A stateful flag is refused as well (D8): the form shown leaves it out,
      // so that fixing this refusal does not lead into the next one; and the
      // sentence says what the flag would do to the step, as the flag's own
      // refusal does.
      const stateful = statefulSentence(parts.flags);
      const also = stateful
        ? ` It also carries ${stateful}. The accepted form shown leaves ${/g/.test(parts.flags) && /y/.test(parts.flags) ? 'both flags' : 'the flag'} out.`
        : '';
      const { blocker } = wholeSentenceBody(parts);
      const fix = `Write it as ${wholeSentenceForm(parts)}.${blocker
        ? ` The pattern begins with ${blocker}, which looks at the text before it; in the form shown nothing comes before it, `
          + 'so check that the form still matches what you meant.' : ''}`;
      return `the pattern /${parts.source}/${parts.flags} is not written in the whole-sentence form: `
        + `${listOf(wholeSentenceFaults(parts))}.${also} ${fix} `
        + 'The pattern may still be correct; it is refused because the check reads how a pattern is written, never what it means.';
    },
  }),
  'stateful-flag': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: 'definition',
    /** @param {{ pattern: RegExp, parts?: { source: string, flags: string } }} d */
    message: ({ pattern: p, parts: given }) => {
      const { source, flags } = given ?? /** @type {{ source: string, flags: string }} */ (regexpParts(p));
      const rest = flags.replace(/[gy]/g, '');
      const fixed = wholeSentenceForm({ source, flags: rest });
      const both = flags.includes('g') && flags.includes('y');
      return `the pattern /${source}/${flags} carries ${statefulSentence(flags)}. Remove the flag${both ? 's' : ''}: ${fixed}.`;
    },
  }),
  // D11: `kind` is what analyzeSignature found the handler to be. The pattern
  // is printed as the author wrote it: a regular expression as /source/flags,
  // an exact string in double quotes (decided in the build, unit 3).
  'unreadable-handler': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: 'definition',
    /** @param {{ pattern: RegExp | string, parts: { source: string, flags: string } | null, kind: string }} d */
    message: ({ pattern, parts, kind }) => `the handler of ${parts ? `/${parts.source}/${parts.flags}` : JSON.stringify(pattern)} `
      // A class's constructor list can be read; what is true of it is that a step
      // cannot call it (decided in the fix round after the first review, unit 3).
      + `is ${kind}. ${kind === 'a class' ? 'A step cannot call a class' : 'Its parameters cannot be read'}, `
      + 'so the guard cannot check that it takes what the sentence produces. '
      + 'Pass a plain function, such as (w, amount) => { ... }.',
  }),
  // D13, D14: the registry's first lookup closes it. The pattern is printed as
  // the author wrote it, as the handler refusal does; a regular-expression-like
  // value that cannot be read is named "a pattern" (decided in the build, unit 4).
  'late-definition': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: 'definition',
    /** @param {{ pattern: unknown, parts: { source: string, flags: string } | null }} d */
    message: ({ pattern, parts }) => `${parts ? `/${parts.source}/${parts.flags}` : typeof pattern === 'string' ? JSON.stringify(pattern) : 'a pattern'} `
      + 'is defined after the runner began looking up sentences. '
      + 'The set of definitions is frozen once matching has started. '
      + 'Define every step before the first scenario runs.',
  }),
  // D15, D16, D65, D137: one name for every refused character. The column is
  // 1-based and counted in Unicode code points (part A1); the character is
  // named by its number and the name in REFUSED_CHARACTERS, never by the runtime.
  'invisible-character': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'character',
    /** @param {{ column: number, codePoint: number }} d */
    message: ({ column, codePoint }) => `column ${column} holds ${refusedCharacterText(codePoint)}, `
      + 'a character a reader cannot see for what it is. Nothing from this file runs. '
      + 'Remove or replace it; a text that needs it names it by its number and builds it in step code.',
  }),
  // Host needs (unit 12, stage one; part A2 rows 6, 8, 9, 10, 32, 33).
  'undeclared-need': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'tag',
    /** @param {{ name: string, dir: string }} d */
    message: ({ name, dir }) => `the tag @needs:${name} names the need "${name}", which the needs of "${dir}" do not declare. `
      + `Declare it there once, with a sentence and a check, or pass the existing declaration to "${dir}", or remove the tag.`,
  }),
  'unused-need': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'declaration',
    /** @param {{ name: string, dir: string, via?: NeedVia | null }} d */
    message: ({ name, dir, via }) => `the needs of "${dir}" declare "${name}"${needSite(via)}, and no scenario in "${dir}" carries @needs:${name}. `
      + `Remove it from the needs of "${dir}", or tag the scenarios there that need it.`,
  }),
  'unexplained-need': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'declaration',
    /** @param {{ name: string, word: string | null, via?: NeedVia | null }} d */
    message: ({ name, word, via }) => `the need "${name}"${needSite(via)} ${word === null ? 'has no explanation'
      : `is explained in one word ("${word}")`}. Explain it in a sentence, such as `
      + '"These scenarios start a sandbox, and this host cannot make one."',
  }),
  'undecided-need': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'declaration',
    /** @param {{ name: string, raised?: string, answered?: string, via?: NeedVia | null }} d */
    message: ({ name, raised, answered, via }) => `the check of the need "${name}"${needSite(via)} ${raised !== undefined
      ? `raised an error: ${raised}` : `answered ${answered}, not true or false`}. `
      + 'A need is never taken as present or lacking on a guess. Make the check answer true or false, at once and without waiting.',
  }),
  // Which repeat counts as "a second time" is B3's question 1, settled in the
  // build of unit 12: see needRegistry.
  'duplicate-need': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'declaration',
    /** @param {{ name: string, first: Place | null, via?: NeedVia | null }} d */
    message: ({ name, first, via }) => `the need "${name}"${needSite(via)} is declared a second time; the first declaration is at `
      + `${first ? placeText(first) : 'a place that could not be found'}. A need has one declaration: keep one.`,
  }),
  // D39, D110, D111 (part A2 row 11). Printed by the runner when the process
  // (Node, Bun, Deno) or the run (vitest, by the reporter) ends, not raised:
  // the skip is a test the runtime never ran, so there is no code of the
  // user's to throw into. One line for each scenario.
  'untagged-skip': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: 'scenario',
    /** @param {{ scenario: string }} d `scenario` as "<Feature> :: <title>" */
    message: ({ scenario }) => `the test file skipped the scenario "${oneLine(scenario)}", and no need tag on it names a need this host lacks. `
      + 'Tag it @needs:<name> and declare that need, in place of the skip in the test file.',
  }),
  'duplicate-feature-name': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'feature file',
    /** @param {{ name: string, other: Place }} d */
    message: ({ name, other }) => `the feature name "${name}" is also declared by ${placeText(other)}. `
      + 'Give each feature file in a folder a name of its own.',
  }),
  'near-miss-need-tag': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'tag',
    /** @param {{ tag?: string, word?: string }} d */
    message: ({ tag, word }) => `${word !== undefined ? `the word ${word} on this tag line` : `the tag ${tag}`} looks like a need tag and is not one. `
      + 'Write a need tag as @needs: and the need\'s name, in lowercase letters, digits and hyphens, beginning with a letter, '
      + 'such as @needs:sandbox; put each tag after its own @.',
  }),
  // Reds about the run (rows 14-24)
  // D67 as restated by D155, D107, D117, D156 (part A2 row 14). Printed by the
  // runner when the test file ends, not raised: nothing of the user's is
  // running then to throw into.
  // DECIDED IN THE BUILD (unit 10): no place. The template's "<test file>"
  // and "set at <file>:<line>" are left out: the place a timer was set is
  // not where the leftover work is (row 5: work an earlier scenario left),
  // and a stack for every timer set during a scenario is a cost for every
  // run; the scenario is the diagnostic the ruling asks for. The template is
  // corrected in NAMES-PROPOSAL.md (D143) and the wording listed for the owner.
  // Two wordings under one name (D155): `unseen` where the runtime drops the
  // timers when the test file ends (Deno, Bun, vitest, Node told to end at
  // once), `left` on Node otherwise, where Node waits for them and a failure
  // in one is still seen.
  'pending-timer': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: null,
    /** @param {{ how: 'unseen' | 'left', scenarios: string[], unknown: boolean, withheld: boolean }} d */
    message: ({ how, scenarios, unknown, withheld }) => {
      const parts = [];
      if (scenarios.length > 0) {
        parts.push(how === 'left'
          ? 'timers were still pending when the scenarios ended, and the run left work behind.'
          : 'the test file ended with timers still pending, and their failures cannot be seen.');
        const named = scenarios.map((sc) => `set while this scenario was running: "${oneLine(sc)}"`).join('; ');
        parts.push(`${named.charAt(0).toUpperCase()}${named.slice(1)}.`);
      }
      // D158's wording. Not used in 0.13.0: the second witness was not kept
      // (vitest's own list holds a timer of no test's; unit 10's hand-over).
      if (unknown) {
        parts.push(`${scenarios.length > 0 ? 'One more timer' : 'a timer'} is still pending that the runner did not see `
          + 'being set, so it cannot say which scenario was running when it was set.');
      }
      parts.push(`The run is red because a timer was still pending when the test file ended${withheld
        ? ', and writes no manifest' : ''}: a run with pending work is not done. `
        + 'Await the work, or clear every timer before the scenario ends, its deferred cleanups included.');
      return parts.join(' ');
    },
  }),
  // D124, D126 (part A2 row 15). The place: the line of the user's code that
  // started the worker (the first frame of the stack outside the runner and the
  // runtime), or none when it cannot be found.
  'unreported-worker': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: 'worker',
    /** @param {{ scenario: string, runtime: 'Deno' | 'Bun', withheld: boolean }} d */
    message: ({ scenario, runtime, withheld }) => {
      const node = runtime === 'Deno';
      return `a step of "${oneLine(scenario)}" started a worker of the ${node ? 'Node kind (node:worker_threads)' : 'browser kind (Worker)'}, `
        + `whose failures ${runtime} cannot report. The run is red${withheld ? ' and writes no manifest' : ''}. `
        + `Two ways out: start a worker of the ${node ? 'browser' : 'Node'} kind, which ${runtime} reports on; `
        + `or tag the scenario with a need, so that ${runtime} records it as unmet.`;
    },
  }),
  // D28, D29, D84, D135 (part A2 row 16). Printed by the runner, not raised:
  // the failure arrives in a listener, outside any code the runner could throw
  // into. No place: the code that started the work is not known, only the
  // scenario that was running when the failure landed.
  // DECIDED IN THE BUILD (unit 9): when no scenario is running the line says
  // "while no scenario was running", where the template says "after every
  // scenario had ended": a failure between two scenarios or while the file
  // loads is not after every scenario, and the runner cannot tell these apart
  // (a filter may leave scenarios that never run).
  'failure-outside-step': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: null,
    /** @param {{ scenario: string | null, error: string, manifest: string | null, deno: boolean }} d */
    message: ({ scenario, error, manifest, deno }) => 'a failure that did not come through a step was seen '
      + `${scenario === null ? 'while no scenario was running' : `while "${oneLine(scenario)}" ran`}: ${error}. `
      + `The run is red${manifest === null ? '' : `, and the manifest ${manifest} was withheld: no row is guessed`}. `
      + 'Await or handle the work that failed; it may have been started by an earlier scenario.'
      + (deno ? ' If it comes from a worker your code listens to, mark the failure as handled: '
        + 'call event.preventDefault() in that listener.' : ''),
  }),
  // D18 (part A2 row 17). The process is already ending, so the line is printed
  // by the exit judge (installExitJudge), not raised. No place: the call that
  // ended the process is not found reliably on every runtime, and the frame
  // names no place it cannot find (decided in the build, unit 8).
  'early-exit': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: null,
    // D175, D176 (unit 33): two more clauses, which name no scenario: the exit came between scenarios (`unrun`: a
    // scenario of the run has no outcome), or before a check of the runner's own had run (`unchecked`).
    // D187 (unit 36): five middle parts; `failed-check` names the check by its own title (D176).
    /** @param {{ scenario?: string | null, check?: string | null, when: 'running' | 'failed' | 'failed-check' | 'unrun' | 'unchecked' }} d `scenario` as "<Feature> :: <title>" (`running` and `failed` only); `check` the check's test title (`failed-check` only) */
    message: ({ scenario, check, when }) => `the process ended early, with code 0, ${when === 'running'
      ? `while the scenario "${oneLine(String(scenario))}" was running`
      : when === 'failed' ? `after the scenario "${oneLine(String(scenario))}" had failed`
        : when === 'failed-check' ? `after the runner's own check "${oneLine(String(check))}" had failed`
          : when === 'unrun' ? 'before every scenario had run' : 'before every check of the runner had run'}. `
      + `The run is red. Remove the exit call${when === 'running' ? ', or let the step fail' : ''}.`,
  }),
  // D134 (part A2 row 18, the runner's template). No single place: the run as
  // a whole ended unplaced, so the name has no subject and the frame prints
  // no "could not be found" sentence (unit 1's hand-off). Raised by the vitest
  // reporter, whose placing follows the tests (see its exit listener).
  'unplaced-manifest': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: null,
    // Unit 11: the Bun check raises it too, in the check's own wording (part A2
    // row 18, "Check:"), for a test file that asked for a manifest and wrote no
    // pending file; `testFile` given selects that wording.
    /** @param {{ path: string, testFile?: string }} d the manifest and the test file, relative to the working directory */
    message: ({ path: manifest, testFile }) => (testFile === undefined
      ? `the run ended before its manifest ${manifest} was placed. `
        + 'Where a manifest was asked for and none is placed, the run cannot be green. '
        + 'Let the process end by itself after the last scenario.'
      : `${testFile} asked for the manifest ${manifest} and wrote no pending file: something ended that file's run `
        + 'before every scenario\'s outcome was recorded, such as a call to process.exit or a crash. '
        + 'No manifest was placed. Let that file\'s run reach its end.'),
  }),
  // D48, part A2 row 19. Printed by the runner at the end of the run, with the
  // prefix of the older filter line; not raised (the end hook throws).
  'all-unmet': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: null,
    /** @param {{ dir: string, filter: string | null, filtered: boolean, count: number, needs: string[], restSkipped: boolean }} d */
    message: ({ dir, filter, filtered, count, needs, restSkipped }) => `no scenario ran in ${JSON.stringify(dir)}`
      + `${filter !== null ? ` under the name filter ${filter}` : filtered ? ' under the name filter' : ''}: `
      + `${count} scenario(s) need what this host lacks (${needs.join(', ')})${restSkipped ? ' and the rest are skipped' : ''}. `
      + `A run in which nothing ran is never green. Run it on a host that has ${needs.join(', ')}, or choose other scenarios.`,
  }),
  'host-lacks-need': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'declaration',
    /** @param {{ name: string, via?: NeedVia | null }} d */
    message: ({ name, via }) => `this host is declared to have every need, and the check of the need "${name}"${needSite(via)} answered no. `
      + 'Give the host what it lacks, or stop declaring that it has every need.',
  }),
  // D130 (part A2 row 21). Raised where a full run on Bun would place its
  // manifest, when no check started the run (unit 11, bunCheckRun). No place:
  // the fault is how the run was started.
  'no-bun-check': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: null,
    /** @param {{ path: string, set: boolean }} d the manifest, relative; whether GNT_BUN_RUN was set */
    message: ({ path: manifest, set }) => `on Bun the manifest ${manifest} is put in place only by the check that follows `
      + `the tests, and this full run found no check: GNT_BUN_RUN is not set${set ? ', or does not name a check that is running' : ''}. `
      + 'Run the tests through gnt-bun-test; if you did, a setup file or preload has cleared GNT_BUN_RUN from the environment.',
  }),
  // D132 (part A2 row 22). The place is the file under the pending name, as a
  // whole file (no line).
  'foreign-pending-file': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'file',
    message: () => 'this file has the name of the manifest\'s pending file and does not carry the runner\'s mark, '
      + 'so the runner does not touch it and writes no manifest. Move or remove it.',
  }),
  'copy-start-failed': unbuilt('gct'),
  'copy-stopped': unbuilt('gct'),
  // The Bun check (rows 25-31; unit 11). Raised by the check (bun-check.js),
  // which prints them and places no manifest; never thrown in a test file.
  // Every path in a detail is relative to the working directory.
  'bun-report-unchanged': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: 'file',
    /** @param {{ config: string }} d the configuration file that names the report */
    message: ({ config }) => 'this report has the same SHA-256 as before the check started Bun, so this run did not write it. '
      + `No manifest was placed. Make the report path in ${config} one Bun can write.`,
  }),
  // DECIDED IN THE BUILD (unit 11): for the check's own report file, which no
  // configuration names, the template's "the path <configuration file> names"
  // reads "the path the check gave Bun". A question for the owner.
  'bun-report-missing': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: null,
    /**
     * @param {{ report: string, config: string | null, folder: string | null, empty?: 'nothing' | 'between' }} d `folder`: the report's folder, when it does
     *   not exist. `empty` (unit 40): the report is there and lists no test, as Bun 1.5.0 writes it where an older Bun writes none;
     *   `between`: it lists a failure between tests (an error at load), and no test
     */
    message: ({ report, config, folder, empty }) => (empty === 'between' ? 'the report of this run lists no test, only a failure between tests: '
      + 'an error thrown while a test file loaded, or work that failed while no test ran. No manifest was placed. Find that error in Bun\'s output above and fix it.'
      : empty ? 'the report of this run lists no test: no test file of the run registered one. '
      + 'No manifest was placed. Register a test in a test file, or give the file that holds the tests a name that `bun test` finds.' : `this run wrote no report at ${report}, `
      + `${config === null ? 'the path the check gave Bun' : `the path ${config} names`}`
      + `${folder === null ? '' : `; the folder ${folder} does not exist`}. No manifest was placed. `
      // Unit 37: the two likeliest causes that Bun's output does not name. Proposed words; the owner settles them at the final release.
      + `${folder === null ? 'Bun writes no report where the process ends before Bun has written it, nor, before Bun 1.5.0, where no test file registers a test. Find in Bun\'s output above why Bun wrote no report' : 'Create the folder or change the path'}.`),
  }),
  // DECIDED IN THE BUILD (unit 11): a report the check cannot read as Bun's
  // JUnit report (cut short, or not Bun's) is this name's third case, with
  // the same fix. A question for the owner.
  'bun-report-scenarios-differ': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: 'file',
    /** @param {{ testFile?: string, listed?: string, held?: string, unreadable?: string }} d */
    message: ({ testFile, listed, held, unreadable }) => `${unreadable !== undefined
      ? `the report cannot be read as Bun's JUnit report: ${unreadable}`
      : `for ${testFile}, ${listed !== undefined
        ? `the report lists "${oneLine(listed)}", which the pending file does not hold`
        : `the pending file holds "${oneLine(String(held))}", which the report does not list`}`}. `
      + 'No manifest was placed. Check that no other run writes this report at the same time, and run the tests again.',
  }),
  'bun-foreign-run': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: 'file',
    /** @param {{ found: string, run: string }} d */
    message: ({ found, run }) => `the pending file carries the run id ${found}, not this run's ${run}; another run wrote it. `
      + 'No manifest was placed. Run the tests again, one run at a time.',
  }),
  // DECIDED IN THE BUILD (unit 11): a project configuration whose report path
  // the check cannot read (a form beyond the subset it reads, part B1
  // question 6) is this name's fourth case: the check refuses rather than
  // guess where Bun writes its report. A question for the owner.
  'bun-start-failed': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: null,
    /** @param {{ folder?: string, error?: string, inside?: string, bun?: string, config?: string, why?: string }} d */
    message: (d) => `the check could not start: ${d.config !== undefined
      ? `it could not read where ${d.config} sends Bun's report: ${d.why}. `
        + `Write the report path in ${d.config} as [test.reporter] junit = "<path>", or leave it out.`
      : d.bun !== undefined ? `it could not start Bun: ${d.bun}.`
        : `${d.inside !== undefined
          ? `the system's temporary folder ${d.inside} is inside the project, and Bun's report must be kept outside it`
          : `it could not make its run folder under ${d.folder}: ${d.error}`}. `
          + 'Point TMPDIR (TEMP on Windows) at a writable folder outside the project.'}`,
  }),
  // Reserved (D143); the wording is the build's (unit 11), from part A2's draft.
  'bun-exit-disagrees': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: true,
    subject: null,
    /**
     * @param {{ code: number, failure?: { name: string, testFile: string, between?: boolean } }} d `between` (unit 40): no test of the
     *   file, but what Bun 1.5.0 and later list as "(unhandled error)": a failure that came while no test ran
     */
    message: ({ code, failure }) => (failure?.between
      ? `Bun ended with code ${code}, and its report shows a failure between tests in ${failure.testFile}: `
        + 'an error thrown while the file loaded, or work that failed while no test ran. '
        + 'Work left by one test file can fail during another, so no manifest of this run is placed. '
        + 'Find that error in Bun\'s output above and fix it.'
      : failure === undefined
      ? `Bun ended with code ${code}, and its report shows no failing test that the pending files of this run explain: `
        + 'a failure came between tests, as an error thrown while a test file loaded or after its last test. '
        + 'Work left by one test file can fail during another, so no manifest of this run is placed. '
        + 'Find that error in Bun\'s output above and fix it.'
      : `Bun ended with code ${code}, and its report shows a failure of "${oneLine(failure.name)}" in ${failure.testFile} `
        + 'that the pending files of this run do not explain. '
        + 'Work left by one test file can fail during another, so no manifest of this run is placed. '
        + 'Fix that failure, or move its test out of this run, and run the tests again.'),
  }),
  // Reserved (D143); the wording is the build's (unit 11).
  'bun-report-disagrees': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: true,
    subject: 'file',
    /**
     * @param {{ name: string, testFile: string, shows: string, pending?: string, status: string,
     *   failure?: { bun: string | null, runner: string } }} d `pending` absent: a check of the runner's own;
     *   `failure`: both say it failed, with different messages (the first review's F1)
     */
    message: ({ name, testFile, shows, pending, status, failure }) => (failure !== undefined
      ? `the report shows a failure for "${oneLine(name)}" in ${testFile} ${failure.bun === null ? 'with no message'
        : `with the message "${oneLine(failure.bun)}"`}, and the runner recorded that ${pending === undefined ? 'check of its own' : 'scenario'} `
        + `failing with "${oneLine(failure.runner)}". Work left by an earlier scenario or test file failed while it ran. `
        + 'No manifest was placed. '
      : `the report shows ${shows} for "${oneLine(name)}" in ${testFile}, `
        + `and ${pending === undefined ? `the runner recorded that check of its own as ${status}`
          : `the pending file ${pending} records it as ${status}`}. `
        + 'Work left by an earlier scenario or test file may have failed while it ran. No manifest was placed. ')
      + `Find in Bun's output above what failed while "${oneLine(name)}" ran, and fix it.`,
  }),
  // Faults the docket implies (rows 32-38)
  'invalid-need-name': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'declaration',
    /** @param {{ name: any, via?: NeedVia | null }} d */
    message: ({ name, via }) => `the need name ${typeof name === 'string' ? `"${oneLine(name)}"` : shown(name)}${needSite(via)} cannot be written in a need tag. `
      + 'Use lowercase letters, digits and hyphens, beginning with a letter, such as "sandbox-tool".',
  }),
  'malformed-needs': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: null,
    /** @param {{ what: 'no-check' | 'explanation' | 'needs' | 'every', name?: any, got?: any, via?: NeedVia | null }} d */
    message: ({ what, name, got, via }) => {
      const n = typeof name === 'string' ? `need("${oneLine(name)}", ...)` : 'need(...)';
      return `${what === 'no-check' ? `${n}${needSite(via)} has no check`
        : what === 'explanation' ? `the explanation of ${n}${needSite(via)} is not a string`
          : what === 'needs' ? `needs must be an array of need(...) declarations, got ${shown(got)}`
            : `everyNeedMet takes only true, got ${shown(got)}; leave it out on a host not declared to have every need`}.`;
    },
  }),
  'duplicate-test-name': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'scenario',
    // Part A2 row 34 gives the first scenario's title and the other's place;
    // the feature line asks for both scenarios named, so the other's title
    // is added (decided by the unit 6 builder, for review).
    /** @param {{ title: string, testName: string, other: Place, otherTitle: string }} d */
    message: ({ title, testName, other, otherTitle }) => `the scenario "${title}" has the test name "${testName}", `
      + `which the scenario "${otherTitle}" at ${placeText(other)} also has. A test name points at one scenario; `
      + 'rename one of them, avoiding " :: " inside a feature name or title.',
  }),
  'needs-disagree': unbuilt('gnt', true),
  // Reserved (D143); the wordings below are the build's (unit 11).
  'bun-pending-file-changed': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: true,
    subject: 'file',
    message: () => 'the rows of this pending file do not match the SHA-256 its first line carries, so something changed it '
      + 'after the runner wrote it. No manifest was placed. Leave the pending file alone while the tests and the check run, '
      + 'and run them again.',
  }),
  // Its fix never sends a full run around the check (part A2 row 37).
  'bun-check-argument': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: true,
    subject: null,
    /** @param {{ arg: string, why: string, fix: string }} d */
    message: ({ arg, why, fix }) => `gnt-bun-test was given ${arg}, ${why}. No test ran. ${fix}`,
  }),
  'bun-shared-manifest': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: true,
    subject: null,
    /** @param {{ path: string, files: string[] }} d the manifest and the test files, relative */
    message: ({ path: manifest, files }) => `the test files ${files.join(' and ')} of this run both asked for the manifest `
      + `${manifest}, and each would write it complete for its own scenarios only. No manifest was placed. `
      + 'Give each test file\'s runFeatures call a manifest of its own.',
  }),
  // `not-utf8` (D149) is a name added in the build, approved for both runners
  // (D191). It is not one of the 38 names of part A2.
  // The wording is written on the pattern of part A2 and ends with its fix
  // (D69). The place (file and the line of the first bad byte) comes from the
  // frame. A file read with a replacement character in place of its bad bytes is
  // what this refusal forbids.
  'not-utf8': Object.freeze({
    runner: /** @type {const} */ ('both'),
    reserved: false,
    subject: 'file',
    /** @param {{ byte: number }} d */
    message: ({ byte }) => `the file holds a sequence of bytes that is not valid UTF-8, beginning with the byte 0x${byte.toString(16).toUpperCase().padStart(2, '0')} `
      + '(a file saved in an older encoding holds bytes like it). Nothing from this file runs, and no bad byte is read as a replacement character. '
      + 'Save the file as UTF-8.',
  }),
  // D166: the two reds of 0.13.0 that had words and no name. Not rows of part A2:
  // listed for the owner in NAMES-PROPOSAL.md, "Names added in the build".
  // An object that looks like a regular expression and whose source and flags
  // cannot be read (a Proxy with no trap for them, a getter that throws).
  'unreadable-pattern': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: 'definition',
    message: () => 'the pattern looks like a regular expression, but its source and flags cannot be read. '
      + 'The registry matches only with a source and flags it could read. '
      + 'Pass a plain regular expression or an exact string.',
  }),
  // The manifest could not be written or put in its place (D194: at every door,
  // in these words). At the end of the process it is printed, not raised: no
  // user code runs then. While a test file loads it is raised through the
  // frame, and during the run it is the error of the test or hook that wrote.
  // The place is the manifest's own path, as for foreign-pending-file;
  // `reason` is the first line of what failed.
  'manifest-placing-failed': Object.freeze({
    runner: /** @type {const} */ ('gnt'),
    reserved: false,
    subject: null,
    // D173: `placed` is the second case, the manifest moved into its place and
    // the run's pending file not removed. Its `reason` names that file and the
    // call that failed on it (D194, the two prefixes above).
    /** @param {{ reason: string, placed?: boolean }} d */
    message: ({ reason, placed }) => placed
      ? `the manifest was placed, and its pending file could not be removed: ${reason}. The run is red. `
        + 'Remove that file, make sure this process can remove files in its folder, and run again.'
      : `the manifest could not be placed when the process ended: ${reason}. The run is red. `
        + 'Make the manifest\'s path one this process can write, a file in a folder that exists, and run again.',
  }),
});

/**
 * A named refusal is a plain Error; this map tells it from any other throw and
 * holds its name. A subclass or an own property would print beside the
 * message when the error leaves the test file (Node shows the class name and
 * the properties), and users read the message only.
 * @type {WeakMap<Error, string>}
 */
const refusalNames = new WeakMap();

/**
 * `from`: the folder the path is printed from, when it is not the working folder of the moment. A line that names a
 * manifest or its pending file prints from the folder of the runFeatures call (D193), which a step may have changed
 * or removed since; a place in code follows the folder of the moment.
 * @typedef {{ file: string, line?: number, from?: string }} Place
 */

/**
 * The place of the user's code that called into this module: the first stack
 * frame outside index.js. Null when that frame names no absolute path or
 * file:// URL — the runner does not guess (D119). Bun, in strict code, drops
 * the frame of a caller whose last act was the call (proper tail calls): a
 * definer written `(reg) => reg.define(...)` leaves Bun's native `map` frame
 * (`native:1:11`) first, which names no path, so the place is "not found"
 * rather than a line further down the stack.
 * @returns {Place | null}
 */
function callerPlace() {
  const frame = callerFrame();
  if (!frame) return null;
  // Node (ESM) and Deno name a module by its file:// URL. Bun names its
  // modules by plain paths, and gives a file:// URL only to code built by
  // eval or new Function, naming the enclosing file with the line of the
  // evaluated source: a guess, so no place.
  if (frame.file.startsWith('file://')) return isBun ? null : { file: url.fileURLToPath(frame.file), line: frame.line };
  return path.isAbsolute(frame.file) ? frame : null;
}

/**
 * The place of a line of a feature file, as the parser knows it. `line`
 * omitted: the fault is in the whole file.
 * @param {string} file @param {number} [line] @returns {Place}
 */
function featurePlace(file, line) {
  return { file: path.resolve(file), line };
}

/**
 * `file:line` (or `file` for a whole file), relative to the working directory
 * with `/` separators on every platform.
 * @param {Place} place @returns {string}
 */
function placeText(place) {
  const rel = path.relative(place.from ?? process.cwd(), place.file).split(path.sep).join('/');
  // A whole file is its path alone; the line's separator follows (part A2).
  return place.line === undefined ? rel : `${rel}:${place.line}`;
}

/**
 * The text of a named refusal, built and not raised. Throws a TypeError for a
 * name not in REFUSAL_NAMES or one whose message is not built yet.
 * @param {string} name a key of REFUSAL_NAMES
 * @param {Place | null} place null when the place could not be found
 * @param {any} detail what the name's message builder reads
 * @returns {string}
 */
function refusalText(name, place, detail) {
  const entry = Object.hasOwn(REFUSAL_NAMES, name) ? REFUSAL_NAMES[name] : null;
  if (!entry || !entry.message) {
    throw new TypeError(`refuse: "${name}" is ${entry ? 'a name whose refusal is not built' : 'not a refusal name'}`);
  }
  const text = entry.message(detail);
  // A name with no subject has no single place (part A1): it starts at
  // `error[<name>]:` and says nothing about a place (unit 1's hand-off).
  if (place) return `${placeText(place)}: error[${name}]: ${text}`;
  return entry.subject === null ? `error[${name}]: ${text}`
    : `error[${name}]: ${text} The place of this ${entry.subject} could not be found.`;
}

/**
 * Every named refusal raised in this process, in order. `shown` turns true
 * when a failing test of the runner's own (`refused: <name>`) has failed with
 * it. A refusal once raised is never green (D148): whatever the code around it
 * does with the error (catches it, ends the process, filters the test out),
 * the guards armed in `refuse` turn the run red from this record unless that
 * test has shown it.
 * `owner` is the step registry whose `define` raised it, or null when none did
 * (see createManifestWriter, `owners`). `unowned`: a refusal carried from a
 * worker that landed when no scenario was alive (listenForCarried).
 * @type {{ err: Error, shown: boolean, owner: object | null, unowned?: boolean }[]}
 */
const refusalsRaised = [];
/**
 * Deno: how many refusals were on record when the unload event began (-1 before
 * it). Taken by a listener registered when this module loads, so it runs before
 * every listener of the user's. A refusal raised after that point, inside a
 * user's unload listener, has no guard of its own: a listener added during the
 * dispatch does not run in it (second read, 3A).
 */
let unloadMark = -1;
if (/** @type {any} */ (globalThis).Deno) globalThis.addEventListener('unload', () => { unloadMark = refusalsRaised.length; });

/**
 * Bun, unit 39: register the end hook of a call's test-file skips. `bun test` skips a test file's process 'exit'
 * listeners at a natural end unless the file used an API of `node:test` (Bun 1.4.5, read in its source; its
 * documentation does not say so), and with them running one that sets the code to 0 hides a red run. So
 * `bun:test`'s afterAll, except while a test or hook of `node:test` runs (the listeners run already there): inside a
 * test, `node:test`'s `after` fails that test, and speaks before the end hooks the test registers later, where
 * afterAll speaks after them (one that exits ended the run with the line lost). `?.`: a Bun whose `node:test` cannot be
 * asked gets afterAll (no such Bun was run); a throw here would be swallowed by the caller and the skip never judged.
 * Not for the refusal's end hook (D186).
 * @param {() => void} fn
 */
function bunEndHook(fn) {
  const nodeTest = require('node:test');
  if (nodeTest.getTestContext?.()) nodeTest.after(fn);
  // A failure is handed to `done`, as `node:test`'s `after` does: Bun then runs the file's later end hooks too,
  // where a hook that throws ends them. And a hook with no parameter hangs a running test of `node:test`.
  else /** @type {any} */ (runnerModule).afterAll((/** @type {(e?: unknown) => void} */ done) => {
    try { fn(); done(); } catch (e) { done(e); }
  });
}

/**
 * Arm the guards that turn the run red from the record when nothing else
 * showed this refusal. Per runtime, the one hook that runs at the end of the
 * test file whatever was filtered or caught:
 *  - Deno: the unload event (Deno.exit(1));
 *  - vitest: an error thrown from a timer, which vitest reports as unhandled;
 *  - Bun: node:test's after (through Bun's shim), which throws; registering it
 *    makes `bun test` run the file's 'exit' listeners, which it otherwise skips
 *    (unit 39), and under a name filter that leaves out every test of the file
 *    they are what makes the run red (D186), so this hook stays node:test's;
 *  - Node and Bun: one process 'exit' listener, for a process that ends with a
 *    success code (process.exit(0)) before the file's end; it prints every
 *    refusal not shown and turns the code to 1.
 * The 'exit' listener is the smallest guard for a recorded refusal only; the
 * general rule for a process that ends early (D18) is judged by the same
 * listener (installExitJudge).
 * @param {{ err: Error, shown: boolean, owner: object | null }} entry
 */
function armRefusalGuards(entry) {
  const line = `gherkin-node-test: ${entry.err.message}`;
  const red = 'a refusal was raised and no failing test of the runner\'s own showed it: the run is red '
    + '(see the gherkin-node-test line above)';
  const atEnd = () => {
    if (entry.shown) return;
    console.error(line);
    throw new Error(red);
  };
  if (isDeno) {
    globalThis.addEventListener('unload', () => {
      if (entry.shown) return;
      console.error(line);
      /** @type {any} */ (globalThis).Deno.exit(1);
    });
    return;
  }
  if (/** @type {any} */ (globalThis).__vitest_worker__) {
    // vitest: an error thrown from a timer is an unhandled error, which turns
    // the run red whatever was filtered, skipped or caught, and whatever entry
    // point bound the runner; no hook reaches every case (a filter that skips
    // the whole file skips its afterAll, and a hook cannot be added from a
    // running test or hook).
    // The real timer: the runner's own is never noted (unit 10).
    realSetTimeout(() => {
      if (entry.shown) return;
      throw new Error(line);
    }, 0);
    return;
  }
  // Unit 10, item 9: Bun refuses an end hook inside a worker thread ("Cannot
  // use afterAll() in a Worker", measured 1.4.4), which replaced the refusal
  // thrown there; in a worker the refusal is carried to the parent run
  // (carryToParent) and the exit guard below is the worker's own.
  if (isBun && !inWorkerThread) {
    // node:test's `after`, through Bun's shim: it holds at load and inside a
    // running test of either kind, where bun:test's afterAll hangs a test the
    // shim is running.
    // Registering it threw nowhere we could make it throw (at load, in a
    // test, in a hook); if it ever does, only the exit guard below is left,
    // and Bun fires no 'exit' event at a normal end. Outside `bun test` the refusal below is the answer (D164).
    // D164 (unit 18): outside `bun test` (a runner bound in a plain Bun program) bun refuses the hook and that error
    // would replace this refusal at its caller: the refusal then reaches the caller as raised, and the exit guard
    // below is the program's own guard. NARROWEST CHOICE, marked for the owner.
    try { require('node:test').after(atEnd); } catch { /* not inside bun test: see above */ }
  }
  installExitJudge();
}

/**
 * What the runner knows about the scenarios when a process ends: the scenarios
 * running now (one at a time inside one process; an array so that a user's own
 * concurrency cannot lose one) and the first scenario that failed (D18).
 * @type {{ running: string[], failed: string | null }}
 */
const exitWatch = { running: [], failed: null };

let exitJudgeInstalled = false;
/** The exit judge's listener, once installed (unit 37, E5: put back where a step removed it). @type {((given: number) => void) | null} */
let exitJudge = null;
/** As the runner found it: a fake clock may put another function in its place. */
const ownQueueMicrotask = globalThis.queueMicrotask;
/** Set while the process runs its exit listeners, by one the runner puts first (unit 37, E5). */
let exiting = false;
// `process._exiting` is the runtime's own mark that the process is ending, and no runtime documents it: Node, Bun and
// Deno hold `false` in it from load and inside a listener run by an event emitted by hand, `true` in every real end.
// Where a runtime has no such property nothing here or in the judge changes: the microtask below takes the marks back.
const markExiting = () => { if (/** @type {any} */ (ownProcess)._exiting !== false) exiting = true; };
/**
 * D184 (unit 36): the filter guards of this process that an explicit exit may still have to ask (installFilterGuard).
 * @type {Set<{ probe: FilterProbe, check: () => string | null }>}
 */
const selectionGuards = new Set();

// --- Failures outside a step (D28, D29, D84, D135; unit 9) -------------------
//
// A failure that did not come through a step (an unhandled rejection, an
// uncaught error of a timer, an immediate, a microtask, an emitter, a stream,
// a browser-kind worker on Deno), as the runner's listeners saw it. What each
// runtime lets the runner see (measured: Node 24.22, Bun 1.4.4, Deno 2.9.6):
//  - Node: process 'uncaughtExceptionMonitor' (observes only: it changes
//    nothing Node does) and 'unhandledRejection' (node:test's harness has its
//    own listener, so one more changes nothing either). Node's test runner
//    fails the run itself; the runner adds the line and withholds the manifest.
//  - Deno: the global 'error' and 'unhandledrejection' events. deno test ends
//    GREEN on every one of these by itself (and runs no process 'exit'
//    listener at a normal end), so the runner turns the run red: an unload
//    listener ends the process with 1, unless the process is already ending
//    with a code of its own (see installOutsideWatch).
//  - Bun: nothing reaches a listener of either kind. Bun fails the test that
//    is running itself, and pins a failure due at once after its last test on
//    that last test; the run is red but the runner, seeing nothing, places
//    this run's manifest (a declared gap, unit 11's check is the route;
//    test/outside.test.js pins it). Later work never runs: Bun ends the file.
//  - vitest: a listener of the runner's in the worker would make vitest drop
//    its own report (V2), so none is installed there; the reporter judges from
//    the run's unhandled errors (vitest-reporter.mjs).

/**
 * Every failure the listeners saw, in order: its first line and the scenario
 * running when it landed (the last one started; unit 8's marker).
 * DECIDED IN THE BUILD (unit 9): the window is the process, not a recorder's
 * life: a failure seen while the file loads, or by an earlier test file of a
 * shared process, withholds every manifest placed after it.
 * @type {{ error: string, scenario: string | null }[]}
 */
const outsideSeen = [];
/**
 * The manifests a recorder of this process will place and has not placed yet (resolved at the call, D174), each with
 * the folder of that call (D193). @type {Map<string, string>}
 */
const manifestsPending = new Map();
/** The manifests a printed failure-outside-step line has named as withheld. @type {Set<string>} */
const manifestsNamed = new Set();

// --- The placing at the end of the process (D151; unit 9b) -------------------
//
// On Node and Deno a recorder whose call is complete writes the pending file
// and is listed here; the manifest is moved into its place when the process
// ends, from the one exit listener (Node, and Deno's process.exit), Deno's
// unload event (the end of a test file under deno test: Deno runs no exit
// listener there) or the Deno.exit wrapper, whichever comes first. Every step
// of it is synchronous (lstat, open and read, write, rename, unlink), since
// nothing after an exit listener or an unload listener runs.

/**
 * Manifests whose pending file is written and whose placing waits for the end.
 * @type {{ manifestPath: string, from: string, m: string, text: string, runId: string, withheld: () => boolean, red: () => boolean }[]}
 */
const placingsAtEnd = [];
/**
 * D179 (unit 36): the calls whose placing an explicit exit may still have to arm (see createManifestWriter).
 * @type {Set<{ manifestPath: string, from: string, arm: () => void }>}
 */
const owedAtExit = new Set();
let placedAtEnd = false;

/**
 * Unit 13, first review (F1, F2): set when the process is ended by an explicit
 * `process.exit` call (wrapped in the exit judge below; a direct `Deno.exit` runs no judge of skips, measured). A scenario
 * with no outcome in such a process was not reached: it is not one the test
 * file skipped. Unit 33 (D175): the run was CUT SHORT, which is not the same as a run that was SELECTED (runIsSelected):
 * a cut run is judged by the exit judge (announceEarlyExit), not by the judge of test-file skips.
 */
let explicitExit = false;

/**
 * Node (unit 33, fix round, F1 and F2): the flags this process was given, on its command line and in NODE_OPTIONS (Node
 * applies those to a test file run directly and shows them nowhere else; its quoting: double quotes, a backslash inside
 * them), and whether `--test-rerun-failures` names a file that holds a test an earlier attempt passed (what passed there
 * does not run again). A first attempt is a whole run, and so is one after attempts that passed nothing (an empty list,
 * empty records; second read of unit 33). Read as the runner loads, before a test can change the folder.
 * @type {string[]}
 */
const nodeFlags = isBun || isDeno ? [] : [...process.execArgv, ...(String(process.env.NODE_OPTIONS ?? '').match(/(?:[^\s"]|"(?:\\.|[^"\\])*"?)+/g) ?? [])
  .map((word) => word.replace(/"((?:\\.|[^"\\])*)"?/g, (_, inner) => inner.replace(/\\(.)/g, '$1')))];
const laterAttempt = flagValues(nodeFlags, '--test-rerun-failures').some((file) => {
  // A file that is missing, or that Node cannot read as its own record either, leaves nothing out.
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).some((/** @type {object} */ attempt) => Object.keys(attempt).length > 0); } catch { return false; }
});

/**
 * Unit 13, first review (F1): is this run known to be a selected run, not a whole one? Node: one of its own flags that
 * leave a scenario of a test file out was given (nodeFlags; test/exit-before-end.test.js holds the list of Node's
 * flags against `node --help`). Bun: the check says the run is partial (its mark, which a call
 * with a bound wrapper reads too). Deno: the filter is not readable (declared limit).
 * @returns {boolean}
 */
function runIsSelected() {
  if (isBun) return bunCheckRun().accepted?.partial === true;
  if (isDeno) return false;
  /** @param {string} flag */
  const given = (flag) => flagValues(nodeFlags, flag).length > 0;
  // Fix round, first review F1: `--test-only` is a run filter of Node's own (a file with no only test runs nothing).
  return given('--test-name-pattern') || given('--test-skip-pattern') || nodeFlags.includes('--test-only')
    // Unit 33, fix round (F2): Node's filter by test tags, and a later attempt that runs only what failed before.
    || given('--experimental-test-tag-filter') || laterAttempt
    // Second read, finding 2.2: a shard (`--test-shard=N/M`, M above 1) runs part of the test files: not a full run.
    || flagValues(nodeFlags, '--test-shard').some((v) => Number(v.split('/')[1]) > 1);
}

/**
 * Is this run not one the judge of test-file skips reads: selected, or cut short by an explicit exit (unit 13, F1, F2)?
 * @returns {boolean}
 */
function runIsNotWhole() {
  return explicitExit || runIsSelected();
}

/**
 * D175, D176, D178 (units 33, 36): what each runFeatures call the process judges itself (Node, Bun, Deno; not vitest, not a shard)
 * knows when the process ends, read from its recorder's own record (createManifestWriter): is a scenario of the call
 * without an outcome (`unrun`), and has a check of the call's own not run (`unchecked`)? For the words of the line
 * (D18's clauses come first): the scenario whose body has begun and not ended, and the first one that failed.
 * `shown` (unit 36): this process shows what was selected of the call's test file, so `unrun` and `unchecked` can be
 * judged. `failedCheck`: the title of the first check of the call that failed, of a bound runner's call too (D178).
 * @type {Set<() => { shown: boolean, unrun: boolean, unchecked: boolean, running: string | null, failed: string | null, failedCheck: string | null }>}
 */
const callStates = new Set();

/**
 * D175 (unit 33, fix round, F1): asked at a runFeatures call on Node: does this process show what was selected of its
 * test file? Then runIsSelected answers for it. Where nothing shows it the call is not judged for an exit before the end.
 *  - A test file's own process (`node --test`, `run()` with the default isolation) says so in NODE_TEST_CONTEXT: every
 *    filter, one of a configuration file included, is handed to it as a flag.
 *  - `node --test --test-isolation=none` has `--test` and its filters on its own command line, unless a configuration file
 *    gives them.
 *  - A test file run directly has no filter but a flag. The program itself is then what loads the test file: a frame of
 *    Node's start of a program is on the stack of the call, or the OLDEST frame of the stack that is not Node's own is
 *    in the program's file (a function of the program that the test file calls is not enough: second read of unit 33).
 *    Under `run()` with isolation none neither holds (measured, Node 24.24 and 26.15): `run()` loads the file later, in the caller's process, and its
 *    name patterns are in no flag. Not known either, so not judged (declared): a test file run directly whose call is
 *    made by another module after an await.
 * @returns {boolean}
 */
function nodeShowsItsSelection() {
  if (process.env.NODE_TEST_CONTEXT) return true;
  if (process.execArgv.some((flag) => /^--(?:experimental-(?:default-)?)?config-file(?:=|$)/.test(flag))) return false;
  if (process.execArgv.includes('--test')) return true;
  const limit = Error.stackTraceLimit;
  Error.stackTraceLimit = Infinity;
  const stack = String(new Error().stack);
  Error.stackTraceLimit = limit;
  if (/node:internal\/(?:main\/|modules\/run_main)/.test(stack)) return true;
  const program = process.argv[1];
  if (!program) return false;
  const files = [program];
  // The file Node loads for that name: a name without its extension, a folder, a link (second read of unit 33).
  try { files.push(require.resolve(program)); } catch { /* a program that is no file */ }
  const oldest = stack.split('\n').filter((line) => /:\d+:\d+\)?$/.test(line) && !/(?:\(|at (?:async )?)node:/.test(line)).pop() ?? '';
  return files.some((file) => oldest.includes(`${file}:`) || oldest.includes(`${url.pathToFileURL(file).href}:`));
}

/**
 * D161 (unit 13b): can this run's name filter be read? Then a call whose own checks did not run either, with scenarios
 * that have no outcome, is a test file that skipped them (a filter that skips the checks is seen as one). Node: the
 * flags. Bun: only a run the check started (its mark says whether the run is partial). Deno, and Bun without the
 * check: no (declared limit): a run in which a check did not run is not judged there.
 * @returns {boolean}
 */
function filterIsReadable() {
  if (isDeno) return false;
  if (isBun) return bunCheckRun().accepted !== null;
  return true;
}

/**
 * D39, D110 (unit 13): what each call that asked for a manifest and is placed
 * by its own process (Node, Bun, Deno) says at the end: the scenarios its
 * test file skipped, which have no outcome although every check of the call
 * ran. Each answers a list; a call's judge also withholds its manifest (D21,
 * D110: nothing was ever written, the pending file included).
 * @type {Set<() => { scenario: string, place: Place | null }[]>}
 */
const fileSkipJudges = new Set();
let skipsJudged = false;

/**
 * Print one `untagged-skip` line for each scenario a test file skipped, once
 * per process. Not a refusal that is raised: it is judged when the process ends.
 * @returns {boolean} true when a line was printed (the run is red)
 */
function judgeFileSkips() {
  if (skipsJudged) return false;
  skipsJudged = true;
  let red = false;
  for (const judge of fileSkipJudges) if (printFileSkips(judge())) red = true;
  return red;
}

/** @param {{ scenario: string, place: Place | null }[]} skipped @returns {boolean} true when a line was printed */
function printFileSkips(skipped) {
  for (const s of skipped) console.error(`gherkin-node-test: ${refusalText('untagged-skip', s.place, { scenario: s.scenario })}`);
  return skipped.length > 0;
}

/**
 * D185: the notice of a manifest withheld because the run is red and no row of it reads failed. One text in both
 * runners after the program's name; no name in square brackets (a notice, not a red of its own).
 * @param {string} shown the manifest's path, as a message prints it
 */
const redWithheldText = (shown) => `the manifest ${shown} was withheld: the run is red and no row of it reads failed. `
  + 'A manifest already in that place is not this run\'s.';

/**
 * D185: the one judgement of a red call at the moment it places its manifest: a call whose own account is red places
 * it only if a row of it reads `failed`. Asked after everything else that withholds a manifest, so that the notice
 * is said only where this is the sole reason. True: do not place; the notice is printed. `red`: what the caller's
 * own account says, which is today a failed check of the call. Unit 36 passes true for an exit that makes the run
 * red (D175, D176).
 * @param {boolean} red @param {string[]} statuses the status of each row of the manifest
 * @param {Place} asked the manifest, as it was asked for
 * @returns {boolean}
 */
function withheldAsRed(red, statuses, asked) {
  if (!red || statuses.includes('failed')) return false;
  console.error(`gherkin-node-test: ${redWithheldText(placeText(asked))}`);
  return true;
}

/**
 * Place every manifest that waits for the end, once per process. A manifest
 * is withheld when anything that withholds it was seen before now (D28, D21);
 * its pending file then stays as the record of what that run saw (D132), as
 * after a failed check. A placing that fails cannot fail a test any more: its
 * line is printed here and the caller turns the run red (D134).
 * @param {boolean} [exiting] an explicit exit with code 0 is ending the process: arm what is owed first (D179)
 * @returns {boolean} true when a placing failed
 */
function placeAtEnd(exiting = false) {
  if (placedAtEnd) return false;
  placedAtEnd = true;
  let failed = false;
  for (const o of exiting ? owedAtExit : []) {
    try { o.arm(); } catch (e) {
      failed = true;
      console.error(`gherkin-node-test: ${refusalText('manifest-placing-failed', { file: o.manifestPath, from: o.from }, placingFailure(e))}`);
    }
  }
  for (const p of placingsAtEnd) {
    manifestsPending.delete(p.manifestPath);
    // No line is printed for a manifest withheld here: a refusal has its own
    // line, and a failure outside a step named this manifest when it was
    // seen (the first failure of the process names every manifest still
    // pending, and this one was pending from its recorder's start until just
    // above; one seen before its call was complete stopped armForExit).
    // Fix round after the first review (F7): the line printed here could not
    // be reached and was removed.
    if (p.withheld()) continue;
    // D185, asked last: its pending file stays, as after any failed check (D132).
    if (p.red()) continue;
    try {
      // The pending name changed hands between the last outcome and now.
      if (pendingState(p.m) === 'foreign') {
        failed = true;
        console.error(`gherkin-node-test: ${refusalText('foreign-pending-file', { file: pendingPath(p.m), from: p.from }, null)}`);
        continue;
      }
      placeFromPending(p.m, p.text, p.runId, { file: p.manifestPath, from: p.from });
    } catch (e) {
      // DECIDED IN THE BUILD (unit 9b): an error of the file system at the end
      // has no name of its own (the 0.12.1 write failure was the raw error
      // thrown from the last scenario); the line says what was not placed and
      // why, in the frame's prefix. Named in unit 20 (D166).
      failed = true;
      // D166: named `manifest-placing-failed`, through the frame's text builder.
      // D194: the line names the manifest as it was asked for, a linked one too; the reason carries the real path.
      console.error(`gherkin-node-test: ${refusalText('manifest-placing-failed', { file: p.manifestPath, from: p.from }, placingFailure(e))}`);
    }
  }
  return failed;
}

/**
 * The first line of what failed, as the runtime gave it. It never throws: it
 * runs inside the runtime's own report of the failure, and a throw here would
 * replace that report with its own (first review, F9).
 * DECIDED IN THE FIX ROUND (unit 9): a value that cannot be turned into text
 * (a null-prototype object, a throwing toString) is named by a fixed text; an
 * Error whose stack cannot be read is named by its name and message.
 * @param {unknown} x
 */
function failureFirstLine(x) {
  /** @param {() => string} f @returns {string | null} */
  const tryText = (f) => { try { return f(); } catch { return null; } };
  if (x instanceof Error) {
    const fromStack = tryText(() => String(x.stack ?? '').split(/\r?\n/)[0]);
    if (fromStack) return fromStack;
    const named = tryText(() => `${x.name}: ${x.message}`.split(/\r?\n/)[0]);
    if (named !== null) return named;
  } else {
    const text = tryText(() => String(x).split(/\r?\n/)[0]);
    if (text !== null) return text;
  }
  return 'a value that cannot be shown as text';
}

/** @param {{ error: string, scenario: string | null }} seen @param {Place | null} manifest */
function outsideLine(seen, manifest) {
  const shown = manifest === null ? null : placeText(manifest);
  return `gherkin-node-test: ${refusalText('failure-outside-step', null,
    { scenario: seen.scenario, error: seen.error, manifest: shown, deno: isDeno })}`;
}

/**
 * A listener saw a failure outside a step: record it and, for the first one of
 * the process, print the one line (D61: one per run), naming every manifest
 * that is now withheld. A refusal of the runner's own is not one of these: it
 * has its own line and its own guards.
 * @param {unknown} x
 */
function seeOutside(x) {
  if (x instanceof Error && refusalNames.has(x)) return;
  const seen = { error: failureFirstLine(x), scenario: exitWatch.running[exitWatch.running.length - 1] ?? null };
  outsideSeen.push(seen);
  if (outsideSeen.length > 1) return;
  if (isDeno) denoRedAtUnload();
  if (manifestsPending.size === 0) console.error(outsideLine(seen, null));
  for (const [m, from] of manifestsPending) {
    manifestsNamed.add(m);
    console.error(outsideLine(seen, { file: m, from }));
  }
}

/** Code the process is ending with by an explicit Deno.exit (set by the wrapper in installExitJudge). @type {number | null} */
let denoExiting = null;

/**
 * Deno: the run is red. Registered when the first failure is seen, so that a
 * user's own unload listener registered earlier (an end hook that ends the
 * process with a code of its own) runs first, and its code is kept.
 */
function denoRedAtUnload() {
  globalThis.addEventListener('unload', () => {
    if (denoExiting !== null) return;
    denoEndRed();
  });
}

/** Deno, inside an unload listener: end the process with 1. */
function denoEndRed() {
  // This listener ends the process, so a refusal's own unload listener,
  // registered after it, would never run (D148, second read 4A): say every
  // refusal not yet shown here.
  for (const e of refusalsRaised) {
    if (!e.shown) { e.shown = true; console.error(`gherkin-node-test: ${e.err.message}`); }
  }
  /** @type {any} */ (globalThis).Deno.exit(1);
}

/**
 * Install the listeners that see a failure outside a step. Called once, by
 * installExitJudge, on Node, Bun and Deno for a run of the runtime's own
 * runner. A listener here never handles a failure: it does not call
 * preventDefault, it is not an 'uncaughtException' listener (which would stop
 * Node from failing), and it holds nothing that keeps the process alive.
 */
function installOutsideWatch() {
  if (isDeno) {
    // The global events: they carry a browser-kind worker's failure too (r5).
    // Every one counts, whatever its defaultPrevented says: Deno's own
    // node:test layer marks each of these as handled (a listener installed
    // after it sees true, one installed before it sees false; measured), which
    // is why deno test ends green. A worker's failure that the author marks as
    // handled on the worker itself never reaches the global event (measured),
    // so it is not counted.
    // DECIDED IN THE BUILD (unit 9): a global listener of the author's own
    // that marks the failure as handled does not take it back: it cannot be
    // told from Deno's own marking (a declared limit).
    globalThis.addEventListener('error', (/** @type {any} */ ev) => { seeOutside(ev.error ?? ev.message); });
    globalThis.addEventListener('unhandledrejection', (/** @type {any} */ ev) => { seeOutside(ev.reason); });
    return;
  }
  process.on('uncaughtExceptionMonitor', (err) => seeOutside(err));
  process.on('unhandledRejection', (reason) => seeOutside(reason));
}

/**
 * The title of the check that stands for `all-unmet` in the early-exit line (unit 36, D176). NARROWEST CHOICE: a native
 * call's check runs in an end hook, which has no title of its own; this is the title the same check has under a bound
 * runner (marked for the owner in the hand-over).
 */
const ALL_UNMET_CHECK = 'host needs: some scenario ran';
/** Set when a native call's end-of-file guard has said `all-unmet` (installFilterGuard). */
let allUnmetFailed = false;
/**
 * D176 (unit 36, first review F4): the checks of the runner's own that no recorder holds (a fault of the feature
 * folder, a second runFeatures call in a file, one manifest path for two calls, `only` without the reporter): the title
 * of the first that failed, and how many of a call whose selection this process shows have not run.
 * @type {string | null}
 */
let looseCheckFailed = null;
let looseChecksPending = 0;
/**
 * D186 (unit 36, first review F1): the faults of a feature folder on the runtime's own runner. On record as a refusal
 * is (armRefusalGuards), and kept apart from refusalsRaised, which also withholds manifests.
 * @type {{ err: Error, shown: boolean, owner: null }[]}
 */
const folderFaults = [];

/**
 * Register a check of the runner's own that does nothing but fail. The exit judge reads it, on a bound runner too
 * (D176, D178): it has failed, or it has not run. On plain Bun no bound call is judged (declared).
 * @param {typeof registerTest} register @param {boolean} native @param {string} title @param {string} message
 * @param {() => void} [onRun]
 */
function registerFailingCheck(register, native, title, message, onRun) {
  const watched = !inWorkerThread;
  const shown = watched && (isBun || isDeno || nodeShowsItsSelection());
  if (shown) looseChecksPending += 1;
  let ran = false;
  register(title, {}, () => {
    if (shown && !ran) looseChecksPending -= 1;
    ran = true;
    if (watched) looseCheckFailed ??= title;
    onRun?.();
    throw new Error(message);
  });
  // As for a call's own record: on Bun a bound call is judged only in a run the check started.
  if (watched && (native || !isBun || bunCheckRun().accepted !== null)) installExitJudge();
}

/**
 * D18: print the one early-exit line when a scenario is running, or one has
 * failed; true when it printed. The caller has seen the success code.
 * `said`: a line that makes this run red was printed already (a refusal no test showed, a failure outside a step, pending
 * timers): then what the calls know adds no second one (D61; unit 33, fix round, F7). D18's are printed as before.
 * D175, D176, D178 (units 33, 36): with nothing on the judge's own marker, an explicit exit (`explicit`) is judged by
 * what each call of this process knows of itself (callStates), in this order, one line per exit (D61):
 *  - a scenario running or failed (D18): a call through a bound runner says it here, since exitWatch watches only the
 *    scenarios of the runtime's own runner (nor on Bun those of a call the check claims). In a selected run too.
 *  - a check of the runner's own that failed, in a selected run too.
 *  - a scenario without an outcome, or a check that has not run: only where the run is whole and the runner can tell
 *    (runIsSelected, filterIsReadable, and the call's own `shown`: nodeShowsItsSelection).
 * A natural end is judged for none of them (D178).
 * Only the `early-exit` line: the scenarios left unrun are not named as skipped by the test file (NARROWEST CHOICE of
 * unit 33, its question 2).
 * @param {boolean} [said] @param {boolean} [explicit]
 * @returns {'watched' | 'cut' | null} whose words were printed: D18's marker, or the record of a call; null: no line
 */
function announceEarlyExit(said = false, explicit = explicitExit) {
  // The scenario that started last: one that timed out leaves its marker behind (its
  // promise never settles, so its finally never runs), and the one running now is later
  // (second read, 6.2).
  const scenario = exitWatch.running[exitWatch.running.length - 1] ?? exitWatch.failed;
  if (scenario !== null && scenario !== undefined) {
    console.error(`gherkin-node-test: ${refusalText('early-exit', null,
      { scenario, when: exitWatch.running.length > 0 ? 'running' : 'failed' })}`);
    return 'watched';
  }
  if (said || !explicit) return null;
  const calls = [...callStates].map((state) => state());
  const running = calls.find((s) => s.running !== null)?.running ?? null;
  const failed = calls.find((s) => s.failed !== null)?.failed ?? null;
  const check = calls.find((s) => s.failedCheck !== null)?.failedCheck ?? looseCheckFailed
    ?? (allUnmetFailed && !describeHookSpoke ? ALL_UNMET_CHECK : null);
  // Unit 41: after the line of a `describe`'s hook that threw nothing (Node 22, one test file in the process), what did not
  // run is not said a second time (D61). A scenario that was running or had failed is, as before.
  const whole = !describeHookSpoke && !runIsSelected() && filterIsReadable();
  const cut = whole ? calls.filter((s) => s.shown) : [];
  const when = running !== null ? 'running' : failed !== null ? 'failed' : check !== null ? 'failed-check'
    : cut.some((s) => s.unrun) ? 'unrun' : cut.some((s) => s.unchecked) || (whole && looseChecksPending > 0) ? 'unchecked' : null;
  if (when === null) return null;
  console.error(`gherkin-node-test: ${refusalText('early-exit', null, { scenario: running ?? failed, check, when })}`);
  return 'cut';
}

/**
 * The one place where the runner judges an ending process (unit 8 takes unit
 * 1's listener into it). One process 'exit' listener, installed when the
 * first scenario is registered or the first refusal is raised, whichever is
 * first, so that it runs before the listeners user code registers later:
 *  - a refusal on record that no failing test of the runner's own showed is
 *    printed, and a success code becomes a failure (D148; not on Deno, whose
 *    unload guard does it);
 *  - D18: a success code while a scenario was running, or after a scenario
 *    failed, prints one `early-exit` line and becomes a failure code. A
 *    process that ends with a failure code keeps it, and an end with every
 *    scenario passed and none running stays green with no line (D57, D17).
 * Deno runs no exit listener for a direct Deno.exit(), only for process.exit
 * (measured, Deno 2.9), so there Deno.exit is wrapped too: a call that no
 * listener judged is judged at the call. Not installed under vitest, which
 * turns an exit into a failure of the calling test itself (V1).
 * D19, declared and not fixed: a listener that code registers after this one
 * and that resets the code wins; the scenario named is the one running when
 * the process ended. A signal: a process killed by one runs no exit listener
 * (Node, Bun) and the system records its own failure; the judge is not
 * involved.
 */
function installExitJudge() {
  if (exitJudgeInstalled || /** @type {any} */ (globalThis).__vitest_worker__) return;
  exitJudgeInstalled = true;
  let listenerRan = false;
  // Second review, F1: set while the judge runs because an exit listener registered before it called process.exit.
  let byEarlierListener = false;
  // First review, F2: an explicit exit leaves scenarios unrun, which is not a skip by the test file.
  const realProcessExit = process.exit;
  process.prependListener('exit', markExiting);
  process.exit = /** @type {typeof process.exit} */ (function exit(/** @type {any[]} */ ...args) {
    // Second read, 1.5: `node --test --test-force-exit` ends the child by calling this very function from inside its own
    // test runner (the direct caller is a node:internal/test_runner frame). That is the run ending, not a cut short.
    const caller = String(new Error().stack).split('\n')[2] ?? '';
    // Unit 33, fix round (F8): an exit never comes back from this call. Where it does (the test file replaced the function
    // before the runner's first call) nothing ended, and the mark is taken back.
    // Unit 37 (E5): called by an exit listener that runs before the judge (one registered before the runner), this call
    // would end the process with no judge and no manifest: the judge runs here first, on the code this call asks for.
    // Second review, F1: it is an explicit exit, and the judge's early-exit line is told so: a check of the runner's own
    // that failed, or a bound call's scenario, is asked of an explicit exit only (D176, D178).
    if (exiting && !listenerRan && !isDeno) {
      if (args[0] !== undefined) process.exitCode = args[0];
      byEarlierListener = true;
      try { exitJudge?.(Number(process.exitCode ?? 0)); } finally { byEarlierListener = false; }
      args = [process.exitCode];
    }
    // Unit 41: a `describe`'s hook on Node 22 turned the run red (redFromHook). Called by an exit listener, this call
    // ends the process with no other listener; called before the exit, the listener that sets the code is added last.
    if (describeHookRed) {
      if (!exiting && !(/** @type {any} */ (ownProcess)._exiting)) ownProcess.on('exit', redAtExit);
      else if (Number(args[0] ?? process.exitCode ?? 0) === 0) args = [1];
    }
    const before = explicitExit;
    if (!/node:internal\/test_runner\//.test(caller)) explicitExit = true;
    try { return /** @type {any} */ (realProcessExit).apply(this, args); } finally { explicitExit = before; }
  });
  // Unit 33: `import { exit } from 'node:process'` sees the wrapper too (Node; as the timer wrappers do, unit 10).
  try { require('node:module').syncBuiltinESMExports(); } catch { /* a runtime without it */ }
  // A refusal that leaves the test file uncaught is printed by the runtime,
  // and Node's test harness then ends the process without an 'exit' event,
  // so this guard does not print it a second time there. Bun gives no such
  // signal: its guard line is printed beside Bun's own.
  process.on('exit', exitJudge = (given) => {
    // Unit 37, closing step: an event emitted by hand is not the end of the process, so nothing is judged there
    // (`process._exiting`, the runtime's own undocumented mark: see markExiting). `exiting` holds what the first exit
    // listener saw in a real end, before a later listener could write the property; after an event emitted by hand it is
    // `false`. A getter on the property that always answers `false` still switches the judge off (DECLARED LIMIT).
    if (/** @type {any} */ (ownProcess)._exiting === false && !exiting) return;
    // Unit 37 (E5): put back, and restored by the test file too, it would judge twice and print its lines twice.
    if (listenerRan) return;
    listenerRan = true;
    // Unit 37 (first review, F1): an event the test file emitted by hand is not the end of the process. No microtask runs
    // in a real exit, so both marks stand there; after a hand-made event they are taken back.
    ownQueueMicrotask(() => { listenerRan = false; exiting = false; });
    // The code as it stands now: a listener registered BEFORE this one (a
    // definer's, a step file's top level) may have reset it already; D19's
    // limit names only code that runs later.
    // On Node a code that is not set now is 0 for Node too, whatever the exit was
    // given: a listener before this one cleared it (second read, 4A).
    const code = process.exitCode === undefined ? (isDeno || isBun ? given : 0) : Number(process.exitCode);
    const open = isDeno ? [] : [...refusalsRaised, ...folderFaults].filter((e) => !e.shown);
    for (const e of open) console.error(`gherkin-node-test: ${e.err.message}`);
    let red = open.length > 0;
    const early = code === 0 ? announceEarlyExit(red || outsideSeen.length > 0 || timersPendingSeen, explicitExit || byEarlierListener) : null;
    if (early !== null) red = true;
    // D184 (unit 36): a selection in which no scenario ran, ended with 0 before its guard (itself an end hook) spoke:
    // each guard judges and prints the line of a natural end. Only after an exit call (judging at every end turned an
    // honest natural end red), and only where no call of this process ran a scenario (Bun runs every file in one).
    if (code === 0 && explicitExit && [...selectionGuards].every((g) => g.probe.invoked === 0)) {
      for (const g of selectionGuards) {
        // One line for one exit (D61): none beside a line already printed, or a second time for a guard that spoke.
        const said = g.probe.judged || red || outsideSeen.length > 0 || timersPendingSeen;
        const line = g.check();
        if (line === null) continue;
        if (!said) console.error(line);
        red = true;
      }
    }
    // Unit 8's open point, closed (unit 9): a failure seen outside a step is a
    // failure of the run; its line was printed when it was seen. On Deno this
    // line and its twin in the Deno.exit wrapper below back each other: a
    // user's unload hook calling process.exit(0) passes through both, so no
    // row can show either one alone deciding; removed together, the row "exit
    // judge on Deno: ... the user's end hook ends with 0: red" turns red
    // (first review, F7). On Node, Node's harness is red already.
    if (outsideSeen.length > 0) red = true;
    // Unit 10: judged at the end of the test file (armTimerJudge); its line is printed.
    // Second read, 3.3: a host end hook that ends the process first never
    // reaches that moment: what is still pending is judged here.
    // Unit 33: on Bun a call through a bound runner installs this listener for the exit alone (createManifestWriter); its
    // timers stay unjudged there, as before (unit 10's limit; Bun 1.4.5 runs an exit listener at a natural end too where the file used `node:test`, unit 39).
    // Fix round, F7: beside the line of a run that was cut the timers are judged without a line of their own (D61: one for
    // the run; a timer pending there is no test file that ended with work left), so that they still withhold a manifest.
    if (!isBun || timerJudgeArmed) judgeAtExit(early !== 'cut');
    if (timersPendingSeen) red = true;
    // D151: the placing at the end, after everything above was judged.
    if (placeAtEnd(code === 0 && explicitExit)) red = true;
    // D39 (unit 13): a scenario the test file skipped. Judged with the placing: a call with such a scenario never wrote its pending file.
    // Second review, F1: not beside the line of a run that an earlier listener cut (D61: one line; the run is red already).
    // The judge of test-file skips is otherwise left as it was, so that the mend turns no red green.
    if (!(byEarlierListener && early === 'cut') && judgeFileSkips()) red = true;
    if (red && code === 0) process.exitCode = 1;
  });
  installOutsideWatch();
  if (isDeno) {
    const D = /** @type {any} */ (globalThis).Deno;
    // D151 on Deno: deno test ends each test file with the unload event and
    // runs no exit listener there (measured, Deno 2.9.6: one file, two files,
    // and --parallel; each file has its own copy of the runner; a timer still
    // pending is dropped, I/O already done has run). Registered here, when the
    // first recorder or scenario is made, so it runs before the unload
    // listeners a failure or a refusal registers later; a user's own unload
    // listener registered earlier runs first.
    globalThis.addEventListener('unload', () => {
      if (denoExiting !== null) return;
      // A refusal an unload listener of the user's raised and caught before this
      // one has no guard (a listener added during the dispatch does not run in
      // it): judged here, so the run is red with its line (second read, 3A).
      // Refusals raised before the event have their guards, which run later.
      const inUnload = unloadMark >= 0 && refusalsRaised.slice(unloadMark).some((e) => !e.shown);
      // Unit 10 (D155): the moment of judging on Deno. deno test has run the
      // file's hooks and drops every pending timer at this event; judged
      // before the placing, which the judgement withholds.
      const timersRed = judgeTimers();
      const skipsRed = judgeFileSkips();
      if (placeAtEnd() || inUnload || timersRed || skipsRed) denoEndRed();
    });
    const real = D.exit;
    D.exit = function exit(/** @type {number | undefined} */ code) {
      // D151: the placing comes first, whatever the code (a direct Deno.exit
      // runs no exit listener and, at code 0, no unload listener either).
      // Unit 10: the pending timers are judged before it, as in the unload listener.
      const timersRed = judgeAtExit();
      // Unit 36 (D179): a call of Deno.exit is an explicit exit, like process.exit.
      const placingFailed = placeAtEnd(Number(code ?? D.exitCode ?? 0) === 0);
      // No judgement of test-file skips here: an explicit exit leaves scenarios unrun, which is not a skip (first review, F2, F4).
      // process.exit on Deno runs the listener above and then reaches this
      // function: it was judged there, and a listener that reset the code
      // after the judge keeps the limit D19 declares.
      // The code as Deno will read it: a string, false or '' reach it as 0 (second read, 4.2).
      if (Number(code ?? D.exitCode ?? 0) === 0) {
        // The unload guard of a refusal may sit behind a user hook that ends the
        // process first (second read, 4.1): the recorded refusal is judged here too.
        const open = [...refusalsRaised, ...folderFaults].filter((e) => !e.shown);
        for (const e of open) console.error(`gherkin-node-test: ${e.err.message}`);
        let red = open.length > 0;
        if (!listenerRan && announceEarlyExit(false, true) !== null) red = true;
        // Printed when it was seen (unit 9); backs the exit listener's twin above (F7).
        if (outsideSeen.length > 0) red = true;
        if (placingFailed || timersRed || timersPendingSeen) red = true;
        if (red) { denoExiting = 1; return real.call(this, 1); }
      }
      // An explicit code of the process's own: the outside guard keeps it.
      denoExiting = Number(code ?? D.exitCode ?? 0);
      return real.call(this, code);
    };
  }
}

/**
 * The pending timers judged when the process ends before the runner's own
 * judging moment (second read of unit 10, 3.2 and 3.3: a host end hook that
 * calls process.exit(0) after the last scenario). Not while a scenario is
 * running: that exit is the early exit (D18), and a timer its step set is not
 * a test file that ended with work pending (3.6). DECIDED IN THE BUILD (unit
 * 10): no turn is waited here, so a timer of 0 ms the last step set and that
 * has not fired yet counts.
 * @param {boolean} [say] false: withhold the manifests and turn the run red without the line (unit 33, fix round)
 * @returns {boolean} true when a pending timer was judged now
 */
function judgeAtExit(say = true) {
  return timerState.life.length === 0 && judgeTimers(say) !== null;
}

/**
 * Build, record and raise a named refusal: the one way to do it. Throws a
 * TypeError for a name not in REFUSAL_NAMES or one whose message is not built
 * yet (nothing is recorded then).
 * @param {string} name a key of REFUSAL_NAMES
 * @param {Place | null} place null when the place could not be found
 * @param {any} detail what the name's message builder reads
 * @param {object | null} [owner] the step registry whose define raises it
 * @returns {never}
 */
function refuse(name, place, detail, owner = null) {
  const err = new Error(refusalText(name, place, detail));
  refusalNames.set(err, name);
  const entry = { err, shown: false, owner };
  refusalsRaised.push(entry);
  armRefusalGuards(entry);
  carryToParent(err.message);
  throw err;
}

// --- A refusal raised inside a worker thread (unit 10, item 9) ---------------
//
// A copy of the runner loaded inside a worker thread records and guards its
// refusal there, but the worker's guards end only the worker: the parent run
// stayed green with its manifest placed when the worker's code caught the
// refusal (measured, Node 24.22, Bun 1.4.4, Deno 2.9.6, vitest 5.1.0). The
// channel every runtime gives between threads without a listener on the
// worker is BroadcastChannel: the worker's copy posts the refusal's text, the
// copy on the main thread records it as a refusal of its own run (its guards,
// refusedSince), without throwing. Measured: on Node and Bun the message
// reaches the parent before the worker's 'exit' event.
// DECIDED IN THE BUILD (unit 10): carried only to a copy on the main thread
// (in a vitest pool of threads a test file is not on the main thread: there
// two test files would hear each other's workers; a declared limit there),
// and only while it listens (see listenForCarried): a refusal that lands
// after the end of the test file is not seen, as other work left behind.
const CARRY_CHANNEL = 'gherkin-node-test.refusal-in-worker';
/** True in a worker thread of either kind (node:worker_threads; a browser-kind Worker on Deno and Bun). */
const inWorkerThread = !isMainThread
  || (typeof (/** @type {any} */ (globalThis).WorkerGlobalScope) === 'function'
    && globalThis instanceof /** @type {any} */ (globalThis).WorkerGlobalScope);

/** @param {string} text */
function carryToParent(text) {
  if (!inWorkerThread || typeof BroadcastChannel !== 'function') return;
  const bc = new BroadcastChannel(CARRY_CHANNEL);
  bc.postMessage(text);
  bc.close();
}

/** @type {BroadcastChannel | null} */
let carriedChannel = null;
/**
 * The main thread listens for refusals carried from its workers, from the
 * first scenario's life on. The channel is unref'd, so it keeps no process
 * alive. Unit 37 (E34): Deno's global BroadcastChannel has no unref, and an
 * open one kept a step that never settles from ever ending; the class of
 * `node:worker_threads` has it (measured, Deno 2.9.6; an older Deno without it
 * keeps the hang). On Deno the channel is also closed at the end of the file
 * (closeCarried, in the end hook armTimerJudge registers).
 */
function listenForCarried() {
  if (carriedChannel || inWorkerThread || typeof BroadcastChannel !== 'function') return;
  if (/** @type {any} */ (globalThis).__vitest_worker__ && !isMainThread) return;
  // Deno: only where the end hook that closes it is registered (a run of
  // Deno's own runner); bindRunner with another runner is not carried to.
  if (isDeno && !timerJudgeArmed) return;
  const bc = new (isDeno ? NodeBroadcastChannel : BroadcastChannel)(CARRY_CHANNEL);
  carriedChannel = /** @type {any} */ (bc);
  bc.onmessage = (/** @type {MessageEvent} */ ev) => {
    const text = String(ev.data);
    const err = new Error(text);
    refusalNames.set(err, (text.match(/error\[([a-z-]+)\]/) || [])[1] ?? 'carried');
    const owners = scenarioOwners;
    const owner = owners.length > 0 ? owners[owners.length - 1] : null;
    // Second read of unit 10, 4.1: one that lands when no scenario is alive has
    // no owner to ask, so it withholds the manifest of every call that is
    // still to be placed (DECIDED IN THE BUILD: unit 10; the run is red).
    const entry = { err, shown: false, owner, unowned: owner === null };
    refusalsRaised.push(entry);
    armRefusalGuards(entry);
  };
  /** @type {any} */ (bc).unref?.();
}

function closeCarried() {
  if (isDeno && carriedChannel) { carriedChannel.close(); carriedChannel = null; }
}

// --- Refused characters (D15, D16, D65, D137, D150) ---------------------------

// The refused characters, as data, once: each character's number and the name
// the message prints for it. The set is a FIXED list of numbers, the same in
// both runners; it does not follow later versions of Unicode, and the names
// come from this table, never from the runtime. It is the numbers of D150 (its
// text is the list) and the four of D16: U+2028, U+2029, U+FEFF and U+000D.
// U+000D and U+FEFF are refused only where findRefusedCharacter says (a
// carriage return not followed by a line feed; a byte-order mark anywhere but
// first). The tab and the line feed are not on it (D15, D16); the variation
// selectors U+FE00 to U+FE0F and U+E0100 to U+E01EF are not on it (D150).
// DECIDED IN THE BUILD: the name of U+2065, which Unicode has not assigned,
// is this build's own (see the hand-over, "Decided by me").
/** @type {readonly (readonly [number, string])[]} */
const REFUSED_CHARACTERS = Object.freeze([
  [0x0000, 'NULL'], [0x0001, 'START OF HEADING'], [0x0002, 'START OF TEXT'], [0x0003, 'END OF TEXT'],
  [0x0004, 'END OF TRANSMISSION'], [0x0005, 'ENQUIRY'], [0x0006, 'ACKNOWLEDGE'], [0x0007, 'ALERT'],
  [0x0008, 'BACKSPACE'], [0x000B, 'LINE TABULATION'], [0x000C, 'FORM FEED'], [0x000D, 'CARRIAGE RETURN'],
  [0x000E, 'SHIFT OUT'], [0x000F, 'SHIFT IN'], [0x0010, 'DATA LINK ESCAPE'], [0x0011, 'DEVICE CONTROL ONE'],
  [0x0012, 'DEVICE CONTROL TWO'], [0x0013, 'DEVICE CONTROL THREE'], [0x0014, 'DEVICE CONTROL FOUR'],
  [0x0015, 'NEGATIVE ACKNOWLEDGE'], [0x0016, 'SYNCHRONOUS IDLE'], [0x0017, 'END OF TRANSMISSION BLOCK'],
  [0x0018, 'CANCEL'], [0x0019, 'END OF MEDIUM'], [0x001A, 'SUBSTITUTE'], [0x001B, 'ESCAPE'],
  [0x001C, 'INFORMATION SEPARATOR FOUR'], [0x001D, 'INFORMATION SEPARATOR THREE'],
  [0x001E, 'INFORMATION SEPARATOR TWO'], [0x001F, 'INFORMATION SEPARATOR ONE'], [0x007F, 'DELETE'],
  [0x0080, 'PADDING CHARACTER'], [0x0081, 'HIGH OCTET PRESET'], [0x0082, 'BREAK PERMITTED HERE'],
  [0x0083, 'NO BREAK HERE'], [0x0084, 'INDEX'], [0x0085, 'NEXT LINE'], [0x0086, 'START OF SELECTED AREA'],
  [0x0087, 'END OF SELECTED AREA'], [0x0088, 'CHARACTER TABULATION SET'],
  [0x0089, 'CHARACTER TABULATION WITH JUSTIFICATION'], [0x008A, 'LINE TABULATION SET'],
  [0x008B, 'PARTIAL LINE FORWARD'], [0x008C, 'PARTIAL LINE BACKWARD'], [0x008D, 'REVERSE LINE FEED'],
  [0x008E, 'SINGLE SHIFT TWO'], [0x008F, 'SINGLE SHIFT THREE'], [0x0090, 'DEVICE CONTROL STRING'],
  [0x0091, 'PRIVATE USE ONE'], [0x0092, 'PRIVATE USE TWO'], [0x0093, 'SET TRANSMIT STATE'],
  [0x0094, 'CANCEL CHARACTER'], [0x0095, 'MESSAGE WAITING'], [0x0096, 'START OF GUARDED AREA'],
  [0x0097, 'END OF GUARDED AREA'], [0x0098, 'START OF STRING'],
  [0x0099, 'SINGLE GRAPHIC CHARACTER INTRODUCER'], [0x009A, 'SINGLE CHARACTER INTRODUCER'],
  [0x009B, 'CONTROL SEQUENCE INTRODUCER'], [0x009C, 'STRING TERMINATOR'], [0x009D, 'OPERATING SYSTEM COMMAND'],
  [0x009E, 'PRIVACY MESSAGE'], [0x009F, 'APPLICATION PROGRAM COMMAND'], [0x00A0, 'NO-BREAK SPACE'],
  [0x00AD, 'SOFT HYPHEN'], [0x034F, 'COMBINING GRAPHEME JOINER'], [0x061C, 'ARABIC LETTER MARK'],
  [0x070F, 'SYRIAC ABBREVIATION MARK'], [0x115F, 'HANGUL CHOSEONG FILLER'],
  [0x1160, 'HANGUL JUNGSEONG FILLER'], [0x1680, 'OGHAM SPACE MARK'], [0x17B4, 'KHMER VOWEL INHERENT AQ'],
  [0x17B5, 'KHMER VOWEL INHERENT AA'], [0x180B, 'MONGOLIAN FREE VARIATION SELECTOR ONE'],
  [0x180C, 'MONGOLIAN FREE VARIATION SELECTOR TWO'], [0x180D, 'MONGOLIAN FREE VARIATION SELECTOR THREE'],
  [0x180E, 'MONGOLIAN VOWEL SEPARATOR'], [0x180F, 'MONGOLIAN FREE VARIATION SELECTOR FOUR'],
  [0x2000, 'EN QUAD'], [0x2001, 'EM QUAD'], [0x2002, 'EN SPACE'], [0x2003, 'EM SPACE'],
  [0x2004, 'THREE-PER-EM SPACE'], [0x2005, 'FOUR-PER-EM SPACE'], [0x2006, 'SIX-PER-EM SPACE'],
  [0x2007, 'FIGURE SPACE'], [0x2008, 'PUNCTUATION SPACE'], [0x2009, 'THIN SPACE'], [0x200A, 'HAIR SPACE'],
  [0x200B, 'ZERO WIDTH SPACE'], [0x200C, 'ZERO WIDTH NON-JOINER'], [0x200D, 'ZERO WIDTH JOINER'],
  [0x200E, 'LEFT-TO-RIGHT MARK'], [0x200F, 'RIGHT-TO-LEFT MARK'], [0x2028, 'LINE SEPARATOR'],
  [0x2029, 'PARAGRAPH SEPARATOR'], [0x202A, 'LEFT-TO-RIGHT EMBEDDING'], [0x202B, 'RIGHT-TO-LEFT EMBEDDING'],
  [0x202C, 'POP DIRECTIONAL FORMATTING'], [0x202D, 'LEFT-TO-RIGHT OVERRIDE'],
  [0x202E, 'RIGHT-TO-LEFT OVERRIDE'], [0x202F, 'NARROW NO-BREAK SPACE'], [0x205F, 'MEDIUM MATHEMATICAL SPACE'],
  [0x2060, 'WORD JOINER'], [0x2061, 'FUNCTION APPLICATION'], [0x2062, 'INVISIBLE TIMES'],
  [0x2063, 'INVISIBLE SEPARATOR'], [0x2064, 'INVISIBLE PLUS'], [0x2065, 'RESERVED INVISIBLE CODE POINT'],
  [0x2066, 'LEFT-TO-RIGHT ISOLATE'], [0x2067, 'RIGHT-TO-LEFT ISOLATE'], [0x2068, 'FIRST STRONG ISOLATE'],
  [0x2069, 'POP DIRECTIONAL ISOLATE'], [0x206A, 'INHIBIT SYMMETRIC SWAPPING'],
  [0x206B, 'ACTIVATE SYMMETRIC SWAPPING'], [0x206C, 'INHIBIT ARABIC FORM SHAPING'],
  [0x206D, 'ACTIVATE ARABIC FORM SHAPING'], [0x206E, 'NATIONAL DIGIT SHAPES'],
  [0x206F, 'NOMINAL DIGIT SHAPES'], [0x2800, 'BRAILLE PATTERN BLANK'], [0x3000, 'IDEOGRAPHIC SPACE'],
  [0x3164, 'HANGUL FILLER'], [0xFEFF, 'ZERO WIDTH NO-BREAK SPACE'], [0xFFA0, 'HALFWIDTH HANGUL FILLER'],
  [0xFFF9, 'INTERLINEAR ANNOTATION ANCHOR'], [0xFFFA, 'INTERLINEAR ANNOTATION SEPARATOR'],
  [0xFFFB, 'INTERLINEAR ANNOTATION TERMINATOR'], [0x1BCA0, 'SHORTHAND FORMAT LETTER OVERLAP'],
  [0x1BCA1, 'SHORTHAND FORMAT CONTINUING OVERLAP'], [0x1BCA2, 'SHORTHAND FORMAT DOWN STEP'],
  [0x1BCA3, 'SHORTHAND FORMAT UP STEP'], [0x1D173, 'MUSICAL SYMBOL BEGIN BEAM'],
  [0x1D174, 'MUSICAL SYMBOL END BEAM'], [0x1D175, 'MUSICAL SYMBOL BEGIN TIE'],
  [0x1D176, 'MUSICAL SYMBOL END TIE'], [0x1D177, 'MUSICAL SYMBOL BEGIN SLUR'],
  [0x1D178, 'MUSICAL SYMBOL END SLUR'], [0x1D179, 'MUSICAL SYMBOL BEGIN PHRASE'],
  [0x1D17A, 'MUSICAL SYMBOL END PHRASE'], [0xE0001, 'LANGUAGE TAG'], [0xE0020, 'TAG SPACE'],
  [0xE0021, 'TAG EXCLAMATION MARK'], [0xE0022, 'TAG QUOTATION MARK'], [0xE0023, 'TAG NUMBER SIGN'],
  [0xE0024, 'TAG DOLLAR SIGN'], [0xE0025, 'TAG PERCENT SIGN'], [0xE0026, 'TAG AMPERSAND'],
  [0xE0027, 'TAG APOSTROPHE'], [0xE0028, 'TAG LEFT PARENTHESIS'], [0xE0029, 'TAG RIGHT PARENTHESIS'],
  [0xE002A, 'TAG ASTERISK'], [0xE002B, 'TAG PLUS SIGN'], [0xE002C, 'TAG COMMA'], [0xE002D, 'TAG HYPHEN-MINUS'],
  [0xE002E, 'TAG FULL STOP'], [0xE002F, 'TAG SOLIDUS'], [0xE0030, 'TAG DIGIT ZERO'],
  [0xE0031, 'TAG DIGIT ONE'], [0xE0032, 'TAG DIGIT TWO'], [0xE0033, 'TAG DIGIT THREE'],
  [0xE0034, 'TAG DIGIT FOUR'], [0xE0035, 'TAG DIGIT FIVE'], [0xE0036, 'TAG DIGIT SIX'],
  [0xE0037, 'TAG DIGIT SEVEN'], [0xE0038, 'TAG DIGIT EIGHT'], [0xE0039, 'TAG DIGIT NINE'],
  [0xE003A, 'TAG COLON'], [0xE003B, 'TAG SEMICOLON'], [0xE003C, 'TAG LESS-THAN SIGN'],
  [0xE003D, 'TAG EQUALS SIGN'], [0xE003E, 'TAG GREATER-THAN SIGN'], [0xE003F, 'TAG QUESTION MARK'],
  [0xE0040, 'TAG COMMERCIAL AT'], [0xE0041, 'TAG LATIN CAPITAL LETTER A'],
  [0xE0042, 'TAG LATIN CAPITAL LETTER B'], [0xE0043, 'TAG LATIN CAPITAL LETTER C'],
  [0xE0044, 'TAG LATIN CAPITAL LETTER D'], [0xE0045, 'TAG LATIN CAPITAL LETTER E'],
  [0xE0046, 'TAG LATIN CAPITAL LETTER F'], [0xE0047, 'TAG LATIN CAPITAL LETTER G'],
  [0xE0048, 'TAG LATIN CAPITAL LETTER H'], [0xE0049, 'TAG LATIN CAPITAL LETTER I'],
  [0xE004A, 'TAG LATIN CAPITAL LETTER J'], [0xE004B, 'TAG LATIN CAPITAL LETTER K'],
  [0xE004C, 'TAG LATIN CAPITAL LETTER L'], [0xE004D, 'TAG LATIN CAPITAL LETTER M'],
  [0xE004E, 'TAG LATIN CAPITAL LETTER N'], [0xE004F, 'TAG LATIN CAPITAL LETTER O'],
  [0xE0050, 'TAG LATIN CAPITAL LETTER P'], [0xE0051, 'TAG LATIN CAPITAL LETTER Q'],
  [0xE0052, 'TAG LATIN CAPITAL LETTER R'], [0xE0053, 'TAG LATIN CAPITAL LETTER S'],
  [0xE0054, 'TAG LATIN CAPITAL LETTER T'], [0xE0055, 'TAG LATIN CAPITAL LETTER U'],
  [0xE0056, 'TAG LATIN CAPITAL LETTER V'], [0xE0057, 'TAG LATIN CAPITAL LETTER W'],
  [0xE0058, 'TAG LATIN CAPITAL LETTER X'], [0xE0059, 'TAG LATIN CAPITAL LETTER Y'],
  [0xE005A, 'TAG LATIN CAPITAL LETTER Z'], [0xE005B, 'TAG LEFT SQUARE BRACKET'],
  [0xE005C, 'TAG REVERSE SOLIDUS'], [0xE005D, 'TAG RIGHT SQUARE BRACKET'], [0xE005E, 'TAG CIRCUMFLEX ACCENT'],
  [0xE005F, 'TAG LOW LINE'], [0xE0060, 'TAG GRAVE ACCENT'], [0xE0061, 'TAG LATIN SMALL LETTER A'],
  [0xE0062, 'TAG LATIN SMALL LETTER B'], [0xE0063, 'TAG LATIN SMALL LETTER C'],
  [0xE0064, 'TAG LATIN SMALL LETTER D'], [0xE0065, 'TAG LATIN SMALL LETTER E'],
  [0xE0066, 'TAG LATIN SMALL LETTER F'], [0xE0067, 'TAG LATIN SMALL LETTER G'],
  [0xE0068, 'TAG LATIN SMALL LETTER H'], [0xE0069, 'TAG LATIN SMALL LETTER I'],
  [0xE006A, 'TAG LATIN SMALL LETTER J'], [0xE006B, 'TAG LATIN SMALL LETTER K'],
  [0xE006C, 'TAG LATIN SMALL LETTER L'], [0xE006D, 'TAG LATIN SMALL LETTER M'],
  [0xE006E, 'TAG LATIN SMALL LETTER N'], [0xE006F, 'TAG LATIN SMALL LETTER O'],
  [0xE0070, 'TAG LATIN SMALL LETTER P'], [0xE0071, 'TAG LATIN SMALL LETTER Q'],
  [0xE0072, 'TAG LATIN SMALL LETTER R'], [0xE0073, 'TAG LATIN SMALL LETTER S'],
  [0xE0074, 'TAG LATIN SMALL LETTER T'], [0xE0075, 'TAG LATIN SMALL LETTER U'],
  [0xE0076, 'TAG LATIN SMALL LETTER V'], [0xE0077, 'TAG LATIN SMALL LETTER W'],
  [0xE0078, 'TAG LATIN SMALL LETTER X'], [0xE0079, 'TAG LATIN SMALL LETTER Y'],
  [0xE007A, 'TAG LATIN SMALL LETTER Z'], [0xE007B, 'TAG LEFT CURLY BRACKET'], [0xE007C, 'TAG VERTICAL LINE'],
  [0xE007D, 'TAG RIGHT CURLY BRACKET'], [0xE007E, 'TAG TILDE'], [0xE007F, 'CANCEL TAG'],
]);
const REFUSED_NAME_OF = new Map(REFUSED_CHARACTERS);

/** @param {number} code @returns {string} `U+XXXX NAME`, as the refusal prints it */
function refusedCharacterText(code) {
  return `U+${code.toString(16).toUpperCase().padStart(4, '0')} ${REFUSED_NAME_OF.get(code)}`;
}

/**
 * The first refused character of a feature file's text, in file order, or
 * null. A single byte-order mark as the very first character is skipped, but
 * it still takes column 1 of line 1 (so a second mark is at column 2). Lines
 * end at a line feed (a carriage return before one is part of the line break);
 * the column is 1-based and counts Unicode code points, not UTF-16 units or
 * bytes, so both runners report the same number.
 * @param {string} text
 * @returns {{ line: number, column: number, codePoint: number } | null}
 */
function findRefusedCharacter(text) {
  let line = 1;
  let column = 1;
  let first = true;
  const units = [...text];
  for (let i = 0; i < units.length; i += 1) {
    const code = /** @type {number} */ (units[i].codePointAt(0));
    const skipped = first && code === 0xFEFF;
    first = false;
    if (code === 0x0A) { line += 1; column = 1; continue; }
    if (!skipped && REFUSED_NAME_OF.has(code) && !(code === 0x0D && units[i + 1] === '\n')) {
      return { line, column, codePoint: code };
    }
    column += 1;
  }
  return null;
}

// --- Feature files that are not UTF-8 (D149) ---------------------------------

/**
 * Where a byte string stops being well-formed UTF-8 (Unicode, Table 3-7: no
 * over-long form, no surrogate half, nothing above U+10FFFF, no sequence cut
 * short), or null. The scan is the runner's own, so every runtime decides
 * alike; the text is never decoded with a replacement character.
 * `offset` is the first byte of the sequence that is not well formed (for a
 * sequence cut short, its first byte too) and `byte` its value; `line` counts
 * the line feed bytes before it, from 1.
 * @param {Uint8Array} bytes
 * @returns {{ offset: number, byte: number, line: number } | null}
 */
function findInvalidUtf8(bytes) {
  const n = bytes.length;
  let i = 0;
  /** @param {number} at */
  const bad = (at) => {
    let line = 1;
    for (let k = 0; k < at; k += 1) if (bytes[k] === 0x0A) line += 1;
    return { offset: at, byte: bytes[at], line };
  };
  while (i < n) {
    const b = bytes[i];
    if (b < 0x80) { i += 1; continue; }
    // The range the second byte may take, and the count of bytes after it.
    let lo = 0x80;
    let hi = 0xBF;
    let more;
    if (b >= 0xC2 && b <= 0xDF) more = 1;
    else if (b >= 0xE0 && b <= 0xEF) {
      more = 2;
      if (b === 0xE0) lo = 0xA0;
      if (b === 0xED) hi = 0x9F;
    } else if (b >= 0xF0 && b <= 0xF4) {
      more = 3;
      if (b === 0xF0) lo = 0x90;
      if (b === 0xF4) hi = 0x8F;
    } else return bad(i);
    for (let k = 1; k <= more; k += 1) {
      if (i + k >= n) return bad(i);
      const c = bytes[i + k];
      if (c < (k === 1 ? lo : 0x80) || c > (k === 1 ? hi : 0xBF)) return bad(i);
    }
    i += more + 1;
  }
  return null;
}

/**
 * The text of a feature file's bytes, or the first bad byte. A byte-order mark
 * is kept as U+FEFF, as the parser expects.
 * @param {Uint8Array} bytes
 * @returns {{ text: string } | { bad: { offset: number, byte: number, line: number } }}
 */
function decodeFeature(bytes) {
  const bad = findInvalidUtf8(bytes);
  if (bad) return { bad };
  return { text: Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('utf8') };
}

/**
 * Read a feature file for a runner door: its text, or a refusal through the
 * frame (D149) naming the file and the line of the first bad byte. Every place
 * that reads a feature file goes through here or through decodeFeature.
 * @param {string} file @returns {string}
 */
function readFeatureText(file) {
  const read = decodeFeature(fs.readFileSync(file));
  if ('bad' in read) refuse('not-utf8', featurePlace(file, read.bad.line), { byte: read.bad.byte });
  return read.text;
}

// --- Data tables --------------------------------------------------------------

/**
 * A step's data table, API-compatible with cucumber-js's DataTable so step code
 * (and muscle memory) ports both ways.
 */
class DataTable {
  /** @param {string[][]} raw */
  constructor(raw) {
    /** @type {string[][]} */
    this.rawTable = raw;
  }

  /** @returns {string[][]} a defensive copy of every row */
  raw() { return this.rawTable.map((r) => [...r]); }

  /** @returns {string[][]} all rows except the first (header) row */
  rows() { return this.raw().slice(1); }

  /** @returns {Record<string, string>[]} one object per non-header row, keyed by the header row */
  hashes() {
    const [header, ...rest] = this.rawTable;
    return rest.map((r) => Object.fromEntries(header.map((h, i) => [h, r[i]])));
  }

  /** @returns {Record<string, string>} a two-column table as a key → value map */
  rowsHash() {
    if (this.rawTable.some((r) => r.length !== 2)) {
      throw new Error('rowsHash() requires a table with exactly two columns');
    }
    return Object.fromEntries(this.rawTable.map(([k, v]) => [k, v]));
  }

  /** @returns {DataTable} columns become rows */
  transpose() {
    return new DataTable(this.rawTable[0].map((_, i) => this.rawTable.map((r) => r[i])));
  }
}

// --- Parser -----------------------------------------------------------------


/**
 * The placeholders of an outline's text, `<name>`, from the left: each runs
 * from a "<" to the nearest ">" after it, with at least one character
 * between (a "<" inside it is part of the name; "<>" is none, and reading
 * goes on at the next "<"). What the pattern /<([^>]+)>/g reads, in time
 * linear in the text: on a text of many "<" and no ">" that pattern looks
 * from every "<" to the end (unit 28, CodeQL's js/polynomial-redos; pinned
 * in test/long-input.test.js).
 * @param {string} s
 * @returns {{ name: string, start: number, end: number }[]} `end` is past the ">"
 */
function placeholderRefs(s) {
  /** @type {{ name: string, start: number, end: number }[]} */
  const refs = [];
  let from = 0;
  for (;;) {
    const open = s.indexOf('<', from);
    if (open === -1) return refs;
    const close = s.indexOf('>', open + 1);
    // No ">" after this "<": none after any later "<" either.
    if (close === -1) return refs;
    if (close === open + 1) { from = close + 1; continue; }
    refs.push({ name: s.slice(open + 1, close), start: open, end: close + 1 });
    from = close + 1;
  }
}

/** D195: the plain refusal of a tag line's word, one text in both runners. @param {string} word */
const notATag = (word) => `the word ${word} on this tag line is not a tag \u2014 a line that begins with @ holds only tags, `
  + 'each with its own @; begin a line of prose with another word';

/**
 * @param {string} text     raw .feature file contents
 * @param {string} [filename] used only to prefix error messages
 * @returns {ParsedFeature}
 */
function parseFeature(text, filename = '<feature>') {
  // D15, D16, D65, D137: before anything is read, so nothing from a file that
  // holds a refused character is ever used. The raised error is the parser's
  // own, under the rule name `invisible-character`; runFeatures delivers it
  // through the refusal frame (see the catch there).
  const found = findRefusedCharacter(text);
  if (found) {
    const message = REFUSAL_NAMES['invisible-character'].message?.(found) ?? '';
    throw new GherkinSyntaxError(`${filename}:${found.line}: error[invisible-character]: ${message}`,
      found.line, 'invisible-character', found);
  }
  // The one byte-order mark that is skipped. In JavaScript the trim() calls
  // below would remove it anyway (String#trim strips U+FEFF); the strip is
  // explicit because Rust's trim does not, and both runners must skip it.
  if (text.startsWith('\uFEFF')) text = text.slice(1);
  const lines = text.split(/\r?\n/);
  let feature = '';
  let featureSeen = false;
  let featureLine = 0;
  let backgroundSeen = false;
  /** @type {Step[]} */
  const background = [];
  /** @type {Scenario[]} */
  const scenarios = [];
  /** @type {OutlineMeta[]} */
  const outlines = [];
  /** @type {NarrativeLine[]} */
  const narrative = [];
  /** @type {Step[] | null} */
  let cur = null;        // array currently collecting steps
  /** @type {{ name: string, steps: Step[], header: string[] | null, headerLine: number, rows: string[][], examplesSeen: boolean, line: number, tags: string[] } | null} */
  let outline = null;    // set while inside a Scenario Outline
  let inExamples = false;
  /** @type {string[]} */
  let featureTags = [];
  /** @type {string[]} */
  let pendingTags = [];  // collected @tags awaiting a Feature:/Scenario:/Outline:
  /** @type {TagLine[]} */
  const tagLines = [];   // every tag token with the line it stands on, in file order

  /**
   * @param {number} line
   * @param {string} msg
   * @param {'dialect' | 'no-scenarios'} [rule]
   * @returns {never}
   */
  const fail = (line, msg, rule) => {
    throw new GherkinSyntaxError(`${filename}:${line}: ${msg}`, line, rule);
  };

  /** Consume pending tags (for a construct that accepts them). */
  const takeTags = () => { const t = pendingTags; pendingTags = []; return t; };
  /**
   * Reject a combination of semantic tags: node:test takes them as options
   * (with its own precedence), bun:test as mutually exclusive methods — a
   * combination cannot mean the same thing on both runners, so it must not
   * mean anything silently.
   * @param {string[]} tags @param {number} lineNo
   */
  const noTagConflict = (tags, lineNo) => {
    const semantic = [...new Set(tags.filter((t) => t === '@skip' || t === '@todo' || t === '@only'))];
    if (semantic.length > 1) {
      fail(lineNo, `conflicting tags (${semantic.join(' ')}) — @skip/@todo/@only are mutually exclusive; keep exactly one`);
    }
  };
  /** Reject pending tags (for a line that must not carry them). @param {number} lineNo */
  const noTags = (lineNo) => {
    if (pendingTags.length) {
      fail(lineNo, `tags (${pendingTags.join(' ')}) must immediately precede Feature:, Scenario:, or Scenario Outline:`);
    }
  };

  /**
   * Split one `| a | b |` row into trimmed cells. Honors Gherkin cell escapes
   * (\| → |, \\ → \, \n → newline); a backslash before any other character is
   * literal. A row that does not end with a closing | is a loud error — the
   * naive split would silently drop the trailing cell.
   * @param {string} line   already trimmed, starts with '|'
   * @param {number} lineNo
   * @returns {string[]}
   */
  const splitRow = (line, lineNo) => {
    /** @type {string[]} */
    const cells = [];
    let buf = '';
    let i = 1;
    while (i < line.length) {
      const c = line[i];
      if (c === '\\' && i + 1 < line.length) {
        const n = line[i + 1];
        if (n === '|' || n === '\\') { buf += n; i += 2; continue; }
        if (n === 'n') { buf += '\n'; i += 2; continue; }
      }
      if (c === '|') { cells.push(buf.trim()); buf = ''; i += 1; continue; }
      buf += c;
      i += 1;
    }
    if (buf.trim() !== '') fail(lineNo, 'table row must end with a closing |');
    if (cells.length === 0) fail(lineNo, 'empty table row');
    return cells;
  };

  const flushOutline = () => {
    if (!outline) return;
    const { name, steps, header, headerLine, rows, examplesSeen, line, tags } = outline;
    if (steps.length === 0) fail(line, `Scenario Outline "${name}" has no steps`);
    if (!examplesSeen) fail(line, 'Scenario Outline has no Examples: block');
    if (!header) fail(line, 'Scenario Outline Examples: has no header row');
    if (rows.length === 0) fail(line, 'Scenario Outline Examples: has a header but no data rows');
    // The placeholder names the outline's source actually references — title,
    // step text, and step-table cells, pre-substitution, in first-appearance
    // order. Recorded so the linter's unused-column rule reads the parser's own
    // account of what was referenced, exactly as near-miss-keyword reads its
    // account of what was dropped.
    /** @type {string[]} */
    const placeholders = [];
    const seenRef = new Set();
    /** @param {string} s */
    const collectRefs = (s) => {
      for (const ref of placeholderRefs(s)) {
        if (!seenRef.has(ref.name)) { seenRef.add(ref.name); placeholders.push(ref.name); }
      }
    };
    collectRefs(name);
    for (const st of steps) {
      collectRefs(st.text);
      if (st.table) for (const r of st.table) for (const c of r) collectRefs(c);
    }
    outlines.push({ name, line, rows: rows.length, header, headerLine, placeholders });
    rows.forEach((row, i) => {
      /** @type {Record<string, string>} */
      const map = {};
      header.forEach((h, j) => { map[h] = row[j]; });
      /** @param {string} s */
      const subst = (s) => {
        let out = '';
        let last = 0;
        for (const ref of placeholderRefs(s)) {
          if (!(ref.name in map)) fail(line, `unknown placeholder <${ref.name}> (no matching Examples column)`);
          out += s.slice(last, ref.start) + map[ref.name];
          last = ref.end;
        }
        return out + s.slice(last);
      };
      scenarios.push({
        name: `${subst(name)} [${i + 1}]`,
        steps: steps.map((st) => ({
          keyword: st.keyword,
          text: subst(st.text),
          line: st.line,
          ...(st.table ? { table: st.table.map((r) => r.map(subst)) } : {}),
        })),
        line,
        tags,
      });
    });
    outline = null;
  };

  let lineNo = 0;
  for (const raw of lines) {
    lineNo += 1;
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('@')) {
      // D195: a tag line holds only tags. A `#` that begins a word begins a comment, to the end of the line; one inside
      // a tag stays part of it.
      const tags = line.split(/\s#/, 1)[0].trim().split(/\s+/);
      for (const t of tags) {
        // A near-miss of a semantic tag (@Skip, @SKIP, @Only…) would be
        // silently inert — @Skip would run a scenario meant to be skipped,
        // @Only would dodge the loud @only rejection. Reject it loudly.
        if (/^@(skip|todo|only)$/i.test(t) && t !== '@skip' && t !== '@todo' && t !== '@only') {
          fail(lineNo, `tag ${t} looks like ${t.toLowerCase()} but isn't exact — a near-miss tag is silently inert; use lowercase`);
        }
      }
      // D141, D144 (part A2 row 13, the parser's three parts): a tag that is
      // nearly a need tag is refused where it stands, before any declaration
      // is known. Judged on every tag line, so a tag above a Feature, a
      // Scenario, a Scenario Outline or an Examples line is read alike.
      const near = nearMissNeedTag(tags);
      if (near) {
        const m = REFUSAL_NAMES['near-miss-need-tag'].message?.(near) ?? '';
        throw new GherkinSyntaxError(`${filename}:${lineNo}: error[near-miss-need-tag]: ${m}`,
          lineNo, 'near-miss-need-tag', undefined, near);
      }
      // D195: a word with no @ is no tag. Prose that begins with a tag would park the scenario below it, green.
      const word = tags.find((t) => !t.startsWith('@'));
      if (word !== undefined) fail(lineNo, notATag(word));
      for (const t of tags) tagLines.push({ tag: t, line: lineNo });
      pendingTags.push(...tags);
      continue;
    }

    // Reject constructs that would otherwise be silently mis-parsed.
    if (line.startsWith('"""') || line.startsWith('```')) {
      fail(lineNo, 'doc strings (""" / ```) are not supported');
    }
    if (line.startsWith('Rule:')) fail(lineNo, 'the Rule: keyword is not supported');

    let m;
    if ((m = line.match(/^Feature:\s*(.*)$/))) {
      if (featureSeen) fail(lineNo, 'multiple Feature: blocks in one file');
      flushOutline(); feature = m[1]; featureSeen = true; featureLine = lineNo; featureTags = takeTags(); noTagConflict(featureTags, lineNo); cur = null; inExamples = false; continue;
    }
    if (line.startsWith('Background:')) {
      noTags(lineNo);
      if (backgroundSeen) fail(lineNo, 'multiple Background: blocks');
      flushOutline(); // expand any pending outline first, so the check below sees it
      if (scenarios.length) fail(lineNo, 'Background: must appear before any Scenario');
      cur = background; backgroundSeen = true; inExamples = false; continue;
    }
    if ((m = line.match(/^Scenario Outline:\s*(.*)$/))) {
      flushOutline();
      outline = { name: m[1], steps: [], header: null, headerLine: 0, rows: [], examplesSeen: false, line: lineNo, tags: [...featureTags, ...takeTags()] };
      noTagConflict(outline.tags, lineNo);
      cur = outline.steps; inExamples = false; continue;
    }
    if ((m = line.match(/^Scenario:\s*(.*)$/))) {
      flushOutline();
      const sc = { name: m[1], steps: [], line: lineNo, tags: [...featureTags, ...takeTags()] };
      noTagConflict(sc.tags, lineNo);
      scenarios.push(sc); cur = sc.steps; inExamples = false; continue;
    }
    if (line.startsWith('Examples:')) {
      noTags(lineNo);
      if (!outline) fail(lineNo, 'Examples: outside a Scenario Outline');
      if (outline.examplesSeen) fail(lineNo, 'multiple Examples: blocks per Scenario Outline are not supported');
      outline.examplesSeen = true; inExamples = true; continue;
    }
    if ((m = line.match(/^(Given|When|Then|And|But|\*)\s+(.*)$/))) {
      noTags(lineNo);
      if (!cur) fail(lineNo, 'step before any Scenario or Background');
      if (inExamples) fail(lineNo, 'step after an Examples: table (steps must precede Examples)');
      cur.push({ keyword: m[1], text: m[2], line: lineNo });
      continue;
    }
    if (line.startsWith('|')) {
      noTags(lineNo);
      const cells = splitRow(line, lineNo);
      if (outline && inExamples) {
        if (!outline.header) {
          outline.header = cells;
          outline.headerLine = lineNo;
        } else if (cells.length !== outline.header.length) {
          fail(lineNo, `Examples row has ${cells.length} cell(s); header has ${outline.header.length}`);
        } else {
          outline.rows.push(cells);
        }
      } else if (cur && cur.length) {
        // A table row after a step is that step's data table.
        const last = cur[cur.length - 1];
        if (!last.table) {
          last.table = [cells];
        } else if (cells.length !== last.table[0].length) {
          fail(lineNo, `table row has ${cells.length} cell(s); this step's table has ${last.table[0].length}`);
        } else {
          last.table.push(cells);
        }
      } else if (cur) {
        fail(lineNo, 'table row without a preceding step');
      } else {
        fail(lineNo, 'table row before any Scenario or Background');
      }
      continue;
    }
    // Anything else (Feature narrative: "As a…/I want…/So that…") is ignored —
    // but recorded: these are exactly the lines the parser drops in silence,
    // and the linter's near-miss-keyword rule reads them off the parse, so
    // "dropped by the parser" and "checked by the lint" can never drift apart.
    // `inBody` = inside a Scenario/Outline/Background body, the scope of the
    // step-keyword half of that rule.
    narrative.push({ line: lineNo, text: line, inBody: cur !== null });
  }
  flushOutline();
  if (pendingTags.length) fail(lineNo, `dangling tags (${pendingTags.join(' ')}) at end of file`);
  if (!featureSeen) fail(lineNo, 'no Feature: line found');
  // A scenario with no steps would run zero assertions and pass vacuously. This
  // also catches step lines silently dropped as narrative (e.g. a misspelled or
  // non-English keyword) when they were a scenario's only steps.
  for (const sc of scenarios) {
    if (sc.steps.length === 0) fail(sc.line, `Scenario "${sc.name}" has no steps`);
  }
  // A Feature with no scenarios is the same hazard one level up: the file
  // registers nothing, contributes zero assertions, and reads as a passing
  // file to every consumer — the runner, the linter, and a human scanning
  // green output. A header plus narrative is exactly how a spec that was
  // *meant* to be written looks.
  if (scenarios.length === 0) {
    // If a construct near miss is why the file is empty ("scenario: s"), name
    // it: "no scenarios" alone points at the wrong line for the most common
    // cause, and lintFeature returns early on a dialect error, so its
    // near-miss-keyword scan never runs for this file.
    let hint = '';
    for (const n of narrative) {
      const c = n.text.match(CONSTRUCT_SHAPE);
      if (!c) continue;
      const exact = CONSTRUCT_BY_KEY.get(c[1].toLowerCase().replace(/\s+/g, ''));
      if (exact && c[0] !== exact) {
        hint = ` (line ${n.line} "${c[0]}" is not the exact construct keyword "${exact}")`;
        break;
      }
    }
    fail(featureLine, `Feature "${feature}" has no scenarios — the file enforces nothing and would read as passing${hint}`, 'no-scenarios');
  }
  return { feature, featureLine, background, scenarios, outlines, narrative, tagLines, file: filename };
}

// --- Linter -------------------------------------------------------------------

/**
 * @typedef {'error' | 'warn'} LintSeverity
 * @typedef {{ rule: 'dialect' | 'no-scenarios' | 'invisible-character' | 'near-miss-need-tag' | 'no-then' | 'vague-then' | 'single-row-outline'
 *                   | 'near-miss-keyword' | 'dropped-prose' | 'duplicate-title' | 'unused-column'
 *                   | 'strict-tag',
 *             severity: LintSeverity, line: number, message: string }} LintFinding
 */

/**
 * Source-level construct titles (Scenario and Scenario Outline, per file) that
 * repeat an earlier title. Shared by the linter's duplicate-title rule and the
 * runner's rejection so the two can never disagree about what counts as a
 * duplicate. Titles are compared pre-expansion: two outlines sharing a title
 * expand to byte-identical test names (the [n] suffix indexes rows within ONE
 * outline), and a plain scenario sharing an outline's title collides with it
 * under any --test-name-pattern that names either.
 * @param {ParsedFeature} parsed
 * @returns {{ kind: string, title: string, line: number, firstLine: number }[]}
 */
function duplicateTitles(parsed) {
  const outlineLines = new Set(parsed.outlines.map((o) => o.line));
  const constructs = [
    ...parsed.scenarios
      .filter((sc) => !outlineLines.has(sc.line))
      .map((sc) => ({ kind: 'Scenario', title: sc.name, line: sc.line })),
    ...parsed.outlines.map((o) => ({ kind: 'Scenario Outline', title: o.name, line: o.line })),
  ].sort((a, b) => a.line - b.line);
  /** @type {Map<string, number>} */
  const firstAt = new Map();
  /** @type {{ kind: string, title: string, line: number, firstLine: number }[]} */
  const dupes = [];
  for (const c of constructs) {
    const first = firstAt.get(c.title);
    if (first !== undefined) dupes.push({ ...c, firstLine: first });
    else firstAt.set(c.title, c.line);
  }
  // Post-expansion backstop: REGISTERED names must be unique even when the
  // source titles differ — a plain scenario literally titled "adds 1 [1]"
  // collides with an outline row's expanded name without any source-level
  // duplicate. Source dupes are reported above with better messages; this
  // pass only adds collisions those didn't imply. (Rows of one outline can
  // never collide with each other — the [n] suffix increments per row.)
  const flaggedLines = new Set(dupes.map((d) => d.line));
  /** @type {Map<string, number>} */
  const nameAt = new Map();
  for (const sc of parsed.scenarios) {
    const prev = nameAt.get(sc.name);
    if (prev === undefined) { nameAt.set(sc.name, sc.line); continue; }
    if (flaggedLines.has(sc.line)) continue;
    dupes.push({ kind: 'Scenario', title: sc.name, line: sc.line, firstLine: prev });
    flaggedLines.add(sc.line);
  }
  return dupes.sort((a, b) => a.line - b.line);
}

/** The primary step keywords; And/But/* inherit the most recent one. */
const PRIMARY_KEYWORDS = new Set(['Given', 'When', 'Then']);

// Case-insensitive lookup from a step keyword to its one correct spelling. `*`
// is excluded: it has no case variants, so it cannot be a near miss.
const STEP_KEYWORD_BY_LOWER = new Map(
  ['Given', 'When', 'Then', 'And', 'But'].map((k) => [k.toLowerCase(), k]));

// A line that is shaped like a construct header — a construct word (any case,
// any spacing) followed by a colon — but is not the one exact form the parser
// recognizes. Shared by the linter's near-miss-keyword rule and the parser's
// no-scenarios hint (module-level consts are initialized before either runs). Keyed by the construct word lowercased with whitespace removed,
// so `SCENARIO OUTLINE:`, `Scenario outline:` and `ScenarioOutline:` all
// resolve to the same correction. `Rule:` is deliberately absent: the exact
// form is itself a dialect error, so a near miss is not a rescue — and
// "rule: never deploy on Friday" is plausible prose.
const CONSTRUCT_SHAPE = /^(feature|background|scenario\s*outline|scenario|examples)\s*:/i;
const CONSTRUCT_BY_KEY = new Map([
  ['feature', 'Feature:'],
  ['background', 'Background:'],
  ['scenario', 'Scenario:'],
  ['scenariooutline', 'Scenario Outline:'],
  ['examples', 'Examples:'],
]);

// Words that make a Then assert nothing checkable. Deliberately short — every
// entry is a word whose presence in an outcome step is near-certainly vacuous
// ("Then it works correctly"). Consumers wanting a house list run their own
// pass over the same parse; this one is the floor, not the ceiling.
const VAGUE_THEN = /\b(works|correctly|properly|as expected|handles|appropriate)\b/i;

/**
 * Lint one feature file's text: the dialect gate plus deterministic spec
 * lints. Pure text-in/findings-out — no filesystem, no environment, no test
 * registration — so it behaves identically on Node, Bun, and Deno, and
 * directory walking stays in the consumer. This is the supported way to use
 * gherkin-node-test as a LINTER inside a repo whose runner is something else
 * (vitest-cucumber, cucumber-js): the linter gates dialect membership and
 * spec quality; the executor's interpretation of the file stays authoritative.
 *
 * Rules:
 *  - `dialect` (error): the text is outside the supported subset — the exact
 *    GherkinSyntaxError the runner would throw, as a finding. The parser stops
 *    at the first violation, so a dialect finding is always alone.
 *  - `no-scenarios` (error): a Feature header with no scenarios under it — the
 *    file enforces nothing and reads as passing to the runner, the linter, and
 *    a human scanning green output. Surfaced by the same parser refusal as
 *    `dialect` (and so also always alone), but under its own rule name: "add a
 *    scenario or delete the file" is a different remedy than "fix this line".
 *  - `invisible-character` (error): a character from the fixed list of refused
 *    characters (invisible, zero-width, direction-changing, tag, space
 *    look-alike, line separator, a control character other than the tab and
 *    the line feed, or a format character that is not shown: 236 numbers, one
 *    fixed list; the variation selectors are not on it) anywhere in the
 *    file. The text is the runner's refusal without its place and name, and
 *    `line` is the line of the character. Alone, like `dialect`.
 *  - `no-then` (warn): a scenario whose own steps never resolve to Then — it
 *    runs code but asserts nothing. And/But/* inherit the preceding primary
 *    keyword (a Background is walked first, so a scenario continuing the
 *    Background's context is resolved correctly).
 *  - `vague-then` (warn): a Then-resolved step containing a word from the
 *    banned-vagueness list above.
 *  - `single-row-outline` (warn): a Scenario Outline with one Examples row —
 *    a scenario with extra ceremony, and usually a missing case.
 *  - `duplicate-title` (error): a Scenario or Scenario Outline title already
 *    used earlier in the file. Titles are the runner's only handle on a
 *    scenario — the library rejects @only precisely so that one scenario is
 *    focused via `--test-name-pattern` / `-t` / `--filter`, and a duplicated
 *    title breaks that prescription silently: the pattern matches both copies,
 *    failure reports cannot tell them apart, and two outlines sharing a title
 *    expand to byte-identical test names (the [n] suffix indexes rows within
 *    one outline, not across outlines). Compared pre-expansion, per file.
 *  - `unused-column` (warn): an Examples column no `<placeholder>` in the
 *    outline's title, steps, or step tables ever references — a case someone
 *    wrote down that no assertion consumes. The inverse direction (a
 *    placeholder with no matching column) is already a dialect error. Reported
 *    at the header row's line. Deliberately a warn: a leading label column
 *    (`| case | … |`) that exists for the human reader is a legitimate style,
 *    and repos that ban it can escalate the finding themselves.
 *  - `near-miss-keyword` (warn): a silently dropped line that was almost
 *    certainly meant as syntax, read off the parser's own record of the lines
 *    it ignored as narrative. Two shapes:
 *      - inside a scenario or Background body, a line whose first word matches
 *        a step keyword case-insensitively but not exactly (`when I add 5`,
 *        `GIVEN a counter`) — the requirement it stated is gone;
 *      - anywhere, a line shaped like a construct header but not in the one
 *        exact form the parser recognizes (`scenario: b`, `Scenario : b`,
 *        `SCENARIO OUTLINE: b`) — the construct never starts, and what follows
 *        it silently belongs to whatever came before (a lowercase `scenario:`
 *        merges its steps into the PREVIOUS scenario, unseeable by the
 *        no-steps guard and `no-then` because the scenario never exists).
 *    This is the same hazard as a near-miss semantic tag (`@Skip`), which the
 *    parser rejects outright; a near-miss step or construct keyword still
 *    parses, so it surfaces here instead. The step check is scoped to bodies
 *    because the Feature narrative is prose by design and may open a sentence
 *    with "when" or "and"; the construct check is not scoped, because the
 *    trailing colon makes the line syntax-shaped wherever it appears. `Rule:`
 *    is exempt from the construct check — see CONSTRUCT_BY_KEY. The no-steps
 *    guard and `no-then` between them catch a dropped step only at the
 *    extremes (a scenario's only step, or its only Then); a near miss in a
 *    scenario that keeps a Given and a Then is otherwise invisible.
 *  - `dropped-prose` (warn): any OTHER line inside a scenario, Scenario
 *    Outline, or Background body that the parser dropped as narrative — the
 *    floor under `near-miss-keyword`, so that no in-body line vanishes without
 *    a finding. Prose in a body reads like a requirement and enforces nothing
 *    ("the balance must never go negative"); the remedy is to make it a step
 *    or mark it a `#` comment, which is visibly non-enforcing. A line already
 *    claimed by a near-miss finding is not double-reported: near miss is the
 *    sharper diagnosis. The Feature narrative stays exempt — prose is its job.
 *  - `strict-tag` (error, strict mode only): a `@skip` or `@only` tag.
 *    Reviewed output carries no silent debt or focus: a skip hides a
 *    scenario from every run with no ledger entry, and focus is a per-run
 *    CLI flag by the @only doctrine. `@todo` is deliberately exempt
 *    (visionary ruling, 2026-08-03): the stale-@todo inversion polices it at
 *    run time, so a committed @todo is honest, visible, self-retiring debt.
 *    Reported at the header line of each construct the tag reaches — a
 *    feature-level tag lands on every scenario it hides.
 *
 * Findings from a Scenario Outline are reported once per source construct,
 * not once per expanded row — except a vague-then introduced BY a placeholder
 * substitution, which is reported for exactly the rows that produce it.
 *
 * Severity is descriptive, not policy: `dialect` is an error because the
 * runner would refuse the file, and `duplicate-title` is an error because the
 * runner refuses it too (a registered failing test, same mechanism as @only);
 * the remaining lints warn because adopting them on an existing suite needs a
 * debt register, and that register (a wip-style allowlist, filtering by rule)
 * belongs to the consumer.
 *
 * New rules must pass the four admission tests in docs/lint-admission.md
 * before they appear here — and every rule admitted here must be pinned by a
 * scenario in features/dialect-gate.feature, or it is untested contract.
 * Admission records for shipped rules live in that document's appendix.
 *
 * Strict mode (`opts.strict`) is one bit: every warning above is promoted to
 * an error — same rule, same line, same message — and the strict-only rules
 * (`strict-tag`) join in. Nothing is ever removed or reworded by promotion,
 * so a strict-clean file is clean in default mode by construction. There is
 * no relaxed mode, per the fence: `--strict` promotes, nothing demotes.
 *
 * @param {string} text     raw .feature file contents
 * @param {string} [filename] used only to prefix the dialect finding's message
 * @param {{ strict?: boolean }} [opts]
 * @returns {LintFinding[]} sorted by line, then declaration order
 */
function lintFeature(text, filename = '<feature>', opts = {}) {
  /** @type {ParsedFeature} */
  let parsed;
  try {
    parsed = parseFeature(text, filename);
  } catch (e) {
    if (!(e instanceof GherkinSyntaxError)) throw e;
    // The structured finding already carries .line; strip the parser's
    // file:line prefix so consumers composing "file:line: message" from the
    // finding don't print it twice.
    // A named refusal also drops its `error[name]: ` (part A1): the finding's
    // rule is the name, so the line prints it once.
    const prefix = `${filename}:${e.line}: ${e.rule === 'invisible-character' || e.rule === 'near-miss-need-tag' ? `error[${e.rule}]: ` : ''}`;
    const message = e.message.startsWith(prefix) ? e.message.slice(prefix.length) : e.message;
    return [{ rule: e.rule, severity: 'error', line: e.line, message }];
  }

  /** @type {LintFinding[]} */
  const findings = [];
  const seen = new Set();
  /** @param {LintFinding['rule']} rule @param {LintSeverity} severity @param {number} line @param {string} message */
  const add = (rule, severity, line, message) => {
    // Identical (rule, line, message) triples collapse: expanded outline rows
    // share their source lines, so a row-independent finding lands once while
    // a substitution-dependent one (different message text) lands per row.
    const key = `${rule}\u0000${line}\u0000${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    findings.push({ rule, severity, line, message });
  };
  /** @param {LintFinding['rule']} rule @param {number} line @param {string} message */
  const warn = (rule, line, message) => add(rule, 'warn', line, message);
  /** @param {Step} st */
  const checkVague = (st) => {
    const m = st.text.match(VAGUE_THEN);
    if (m) {
      warn('vague-then', st.line,
        `vague Then "${st.text}" — "${m[0]}" is not a checkable outcome; name the observable result. If the binding proves less than the step promised, strengthen the binding or record the narrowing as a ruling; rewording the step down to what the binding proves is a contract change`);
    }
  };

  // Background steps are shared by every scenario: resolve and lint them once.
  /** @type {string | null} */
  let bgLast = null;
  for (const st of parsed.background) {
    if (PRIMARY_KEYWORDS.has(st.keyword)) bgLast = st.keyword;
    if (bgLast === 'Then') checkVague(st);
  }

  const outlineByLine = new Map(parsed.outlines.map((o) => [o.line, o]));
  for (const sc of parsed.scenarios) {
    const outline = outlineByLine.get(sc.line);
    let last = bgLast;
    let hasThen = false;
    for (const st of sc.steps) {
      if (PRIMARY_KEYWORDS.has(st.keyword)) last = st.keyword;
      if (last === 'Then') { hasThen = true; checkVague(st); }
    }
    if (!hasThen) {
      const label = outline ? `Scenario Outline "${outline.name}"` : `Scenario "${sc.name}"`;
      warn('no-then', sc.line, `${label} has no Then step — it runs code but asserts nothing`);
    }
  }

  for (const o of parsed.outlines) {
    if (o.rows === 1) {
      warn('single-row-outline', o.line,
        `Scenario Outline "${o.name}" has one Examples row — a scenario with extra ceremony, and usually a missing case`);
    }
    // unused-column: read off the parser's own record of which placeholder
    // names the outline's source references (OutlineMeta.placeholders), so the
    // rule cannot disagree with the substitution that actually ran.
    const referenced = new Set(o.placeholders);
    for (const col of o.header) {
      if (!referenced.has(col)) {
        warn('unused-column', o.headerLine,
          `Examples column "${col}" is never referenced by Scenario Outline "${o.name}" — a case written down that no step or title consumes`);
      }
    }
  }

  // duplicate-title: an error, not a warn — the runner refuses the file (a
  // registered failing test, the @only mechanism), because a duplicated title
  // breaks the focus workflow the @only rejection prescribes.
  // Message is runner-neutral on purpose: lint finding text is part of the
  // byte-for-byte parity contract with the cargo sibling, whose name filter
  // is `cargo test -- '<substring>'`, not --test-name-pattern.
  for (const d of duplicateTitles(parsed)) {
    add('duplicate-title', 'error', d.line,
      `${d.kind} title "${d.title}" repeats line ${d.firstLine}'s — the title is the runner's only handle on a scenario (name-filter selection, failure reports), and duplicates cannot be told apart`);
  }

  // near-miss-keyword. Walks the narrative lines the parser recorded as it
  // dropped them — the parser's fall-through IS the definition of "silently
  // dropped", so the rule cannot drift from the parse. A correctly cased step
  // or an exact construct header never appears here: the parser consumed it.
  /** @type {Set<number>} lines a near-miss finding already accounts for */
  const nearMissed = new Set();
  for (const n of parsed.narrative) {
    const c = n.text.match(CONSTRUCT_SHAPE);
    if (c) {
      const exact = CONSTRUCT_BY_KEY.get(c[1].toLowerCase().replace(/\s+/g, ''));
      if (exact && c[0] !== exact) {
        nearMissed.add(n.line);
        warn('near-miss-keyword', n.line,
          `"${c[0]}" is not the construct keyword "${exact}" — constructs are recognized only in that exact form, so this line is parsed as narrative: the construct never starts, and what follows it belongs to whatever came before`);
      }
      continue;
    }
    // Step keywords are checked only inside a body: the Feature narrative is
    // prose by design and may open a sentence with "when" or "and".
    if (!n.inBody) continue;
    // Require a word followed by whitespace and something else: a bare "given"
    // could not have been a step at any casing, so it is ordinary narrative.
    const m = n.text.match(/^(\S+)\s+\S/);
    if (!m) continue;
    const exact = STEP_KEYWORD_BY_LOWER.get(m[1].toLowerCase());
    if (exact && m[1] !== exact) {
      nearMissed.add(n.line);
      warn('near-miss-keyword', n.line,
        `"${m[1]}" is not the step keyword "${exact}" — keywords are exact-case, so this line is parsed as narrative and its requirement is silently dropped`);
    }
  }

  // dropped-prose: the floor under near-miss-keyword — every in-body narrative
  // line the walk above did not claim gets a finding, so no line inside a body
  // vanishes in silence. Near miss keeps its lines: it is the sharper
  // diagnosis, and one finding per dropped line is the accounting contract.
  // Lines ABOVE the Feature: header are covered too (ratified 2026-08-03,
  // owner queue): they are under no Feature, so the narrative exemption does
  // not apply — only tags and # comments live up there.
  for (const n of parsed.narrative) {
    if (nearMissed.has(n.line)) continue;
    if (n.line < parsed.featureLine) {
      warn('dropped-prose', n.line,
        `"${n.text}" precedes the Feature: line — the parser drops it silently and it enforces nothing; move it below the Feature: header, or make it a # comment`);
      continue;
    }
    if (!n.inBody) continue;
    warn('dropped-prose', n.line,
      `"${n.text}" is not a step — the parser drops this line silently and it enforces nothing; make it a Given/When/Then step, or a # comment if it is commentary`);
  }

  if (opts.strict) {
    // strict-tag: reviewed output carries no committed debt or focus (see the
    // rule's entry in the doc comment). Reported at the tagged construct's
    // header line — the parser does not record tag lines, and the tag sits
    // immediately above the header it modifies. Expanded outline rows share
    // their source line and tags, so add()'s dedup collapses them to one
    // finding per construct; a feature-level tag lands on every scenario it
    // reaches, which is exactly how many scenarios it hides.
    // @todo is deliberately NOT here (visionary ruling, 2026-08-03 review,
    // position 17): the stale-@todo inversion polices the tag at run time —
    // a @todo that still fails is honest declared debt reviewed output may
    // carry, and one that passes is already red. Lint has nothing to add.
    for (const sc of parsed.scenarios) {
      for (const tag of ['@skip', '@only']) {
        if (!sc.tags.includes(tag)) continue;
        add('strict-tag', 'error', sc.line, STRICT_TAG_MESSAGE[tag]);
      }
    }
    // Promotion is one bit, applied last: same rule, same line, same message.
    // Strict may add findings and raise severity — never remove or reword —
    // so a strict-clean file is clean in default mode by construction.
    for (const f of findings) if (f.severity === 'warn') f.severity = 'error';
  }

  return findings.sort((a, b) => a.line - b.line);
}

// What strict mode says about each semantic tag. Every message derives its fix
// from the finding alone (admission test 1), and every fix is a diff in the
// reviewed file (admission test 2).
/** @type {Record<string, string>} */
const STRICT_TAG_MESSAGE = {
  '@skip': 'tag "@skip" has no place in reviewed output — a committed skip hides this scenario from every run, debt with no ledger entry; make the scenario pass or delete it',
  '@only': 'tag "@only" has no place in reviewed output — focus is a per-run flag (--test-name-pattern / -t / --filter), never a committed edit; remove the tag',
};

// --- The step-definition lint -------------------------------------------------
//
// lintFeature's companion, aimed at the other side of the contract: the step
// definition source. One default rule, `unearned-absence` (ratified
// 2026-08-25 on the six-corpus measurement — see docs/lint-admission.md),
// fires on absence assertions whose needle is a string or regex LITERAL:
// the unfalsifiable class, where a wrong needle goes green forever. A
// needle the suite itself produced (an identifier) is structurally
// controlled and stays out of the default. `rest-signature` rides along per
// its own ruling: the runner exempts rest-form callbacks from the
// args-consumption guard, so the lint records each one as a sighting.
//
// Sanction is a statement-attached marker naming its rule and its prover:
//   // step-lint: allow unearned-absence -- guarded: the positive assertion above proves the needle
// A marker without a reason sanctions nothing; a marker whose rule does not
// fire on its statement is itself a finding (`stale-marker`). Markers
// attach to STATEMENTS, not lines — the scan joins wrapped statements
// (method-chain continuations rejoin tight) so a formatter's re-wrapping
// can neither detach a marker nor hide a negation.
//
// Pure text-in/findings-out, warn-class, never a gate. Scan-root coverage
// is the caller's job — the one field incident behind this rule came from
// negation lines OUTSIDE the lint's roots, so scan everything your steps
// import.

// The unearned-absence forms: literal-needle negations across every
// assertion dialect in use. `LIT` requires a quote or a regex literal in
// the matcher argument — an identifier-only needle never matches.
const STEP_LINT_NEGATION_FORMS = [
  /\.not\.(?:toContain|toMatch)\(\s*["'`/]/,
  // Literal second argument only: an identifier needle is a value the
  // suite produced, and a trailing string is a failure MESSAGE, not a
  // needle (adversarial review 2026-08-25, findings 3 and 4).
  /assert\.doesNotMatch\([^,]*,\s*["'`/]/,
  /\.ok\(\s*!.*\.(?:includes|match|test)\(\s*["'`]/,
  /\.ok\(\s*!\s*\/.*\/[a-z]*\.test\(/,
  /assert\.notStrictEqual\([^,]*,\s*["'`][^"'`]*["'`]\s*[,)]/,
  /\?\..*\.not\.toBe\(\s*["'`]/,
];

// The 0.12.0 sighting, kept as it was: a world named plainly, then an untyped
// rest, followed by an arrow or a body. Define-call, function-form, and
// wrapper-defined rest all sight, wherever they sit (adversarial review
// 2026-08-25, finding 7; spread-call false positives are structurally
// unlikely: a call's argument list is not followed by `=>` or `{`).
const STEP_LINT_REST_FORM = /\(\s*[\w$]+\s*,[^()]*\.\.\.[^()]*\)\s*(?:=>|\{)/;

// The widened sighting (2026-11-20, see docs/lint-admission.md) reads a rest
// parameter in any spelling, typed, destructured, or world-less, but only
// where it is a step callback or a step callback's type: a statement that
// calls `.define(`, one that declares a function type taking a pattern and a
// callback, `(re: RegExp, fn: (`, or a type alias of a function type,
// `type Step = (`. A helper, a spy or a cast that takes a rest is not a step
// callback and stays out. The scan balances each parenthesized group instead
// of matching a shape. A spread in a call or an array is not a parameter
// list: its group is not followed by `=>` or `{`, or the spread does not start
// a parameter. One loud-direction misread remains: a ternary branch
// `c ? f(spread) : g =>` reads as a return type. The type-alias context is
// the feature's "wrapper type" spelling (D33); the brought-over scan missed it.
// The wrapper type, `(pattern: RegExp[ | string], fn: (`: the pattern first, the
// callback typed. Also the gate of a JSDoc `@type`, `@param` or `@returns` (D167).
const STEP_LINT_WRAPPER_TYPE = /\(\s*\w+\s*:\s*RegExp(?:\s*\|\s*string)?\s*,\s*\w+\s*:\s*\(/;
const STEP_LINT_DEFINE_CONTEXT = new RegExp(`\\.define\\(|${STEP_LINT_WRAPPER_TYPE.source}|\\btype\\s+\\w+\\s*(?:<[^=]*>)?\\s*=\\s*\\(`);
const STEP_LINT_REST_TAIL = /^\s*(?::[^=;{}()]*?)?\s*(?:=>|\{)/;

/**
 * Whether the statement text holds a parameter list with a rest parameter.
 * A text scan: find each `(`, balance to its `)`, split the inside at top-level
 * commas, and ask whether any part starts with the rest marker.
 * @param {string} code
 * @returns {boolean}
 */
function stepHasRestParameter(code) {
  const startsRest = (/** @type {string} */ part) => part.trimStart().startsWith('...');
  for (let open = code.indexOf('('); open !== -1; open = code.indexOf('(', open + 1)) {
    let depth = 0;
    let quote = '';
    let partStart = open + 1;
    let hasRest = false;
    let close = -1;
    for (let i = open; i < code.length; i++) {
      const c = code[i];
      if (quote) {
        if (c === '\\') i++;
        else if (c === quote) quote = '';
        continue;
      }
      if (c === "'" || c === '"' || c === '`') quote = c;
      else if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) {
        depth--;
        if (depth === 0) { close = i; break; }
      } else if (c === ',' && depth === 1) {
        // A comma inside a generic type (`Record<string, string>`) also splits here, so the
        // part before it is read too: any part that starts a rest counts, not only the last.
        if (startsRest(code.slice(partStart, i))) hasRest = true;
        partStart = i + 1;
      }
    }
    if (close === -1) continue;
    if ((hasRest || startsRest(code.slice(partStart, close))) && STEP_LINT_REST_TAIL.test(code.slice(close + 1))) return true;
  }
  return false;
}

/**
 * D167: the rest forms a JSDoc block declares for a step callback. The census
 * of real projects holds a wrapper type in a `@returns` and a `@param`; the
 * plain variants are read the same way:
 *  - `@typedef {<function type with a rest>} Name` (the alias of a step callback
 *    type, as `type X = (` is in TypeScript: any function type with a rest);
 *  - `@callback Name`, with a `@param {...T} name` in the same block;
 *  - `@type`, `@param` or `@returns` whose type is the wrapper type
 *    `(pattern: RegExp[ | string], fn: (...) => ...)` and holds a rest.
 * A bare function type in `@type`, `@param` or `@returns` is not read (it cannot
 * be told from a helper, as in TypeScript); neither is a type that spans lines.
 * Declared limit, named in the README. Text scan: a block starts at a line
 * whose first characters are the JSDoc opener and ends at the first closer.
 * The block is the sanctioning unit of what it declares: a reasoned
 * `step-lint: allow rest-signature` line inside the block sanctions it, and
 * only there (a typedef is often followed by a blank line, not by a statement).
 * @param {string} text
 * @returns {{ lines: number[], markers: { reason: string | null, line: number }[] }[]} per block that holds a sighting:
 *   the tag lines sighted, and the `rest-signature` marker lines the block carries
 */
function stepLintJsdocRests(text) {
  const lines = text.split('\n');
  /** @type {{ lines: number[], markers: { reason: string | null, line: number }[] }[]} */
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].trimStart().startsWith('/**')) continue;
    let end = i;
    while (end < lines.length - 1 && !lines[end].includes('*/')) end++;
    /** @type {{ line: number, tag: string, type: string | null }[]} */
    const tags = [];
    /** @type {{ reason: string | null, line: number }[]} */
    const markers = [];
    for (let k = i; k <= end; k++) {
      let body = lines[k];
      if (k === i) body = body.slice(body.indexOf('/**') + 3);
      const closer = body.indexOf('*/');
      if (closer !== -1) body = body.slice(0, closer);
      if (STEP_LINT_MARKER_USE.test(lines[k]) || (k === i && /^\s*(?:\*\s*)?step-lint:/.test(body))) {
        const mm = STEP_LINT_MARKER.exec(body);
        if (mm && mm[1] === 'rest-signature') markers.push({ reason: mm[2] ? mm[2].trim() : null, line: k + 1 });
        continue;
      }
      // (The optional "*" takes the spaces after it into its own group, here and above: with two runs of spaces
      // side by side, a long line of spaces was read in the square of its length. Unit 28; test/long-input.test.js.)
      const m = /^\s*(?:\*\s*)?@(\w+)\s*/.exec(body);
      if (!m) continue;
      let type = null;
      const rest = body.slice(m[0].length);
      if (rest.startsWith('{')) {
        // Second read, 2.1: a quoted brace (a string-literal type) neither opens nor closes the type.
        let depth = 0;
        let quote = '';
        for (let c = 0; c < rest.length; c++) {
          const ch = rest[c];
          if (quote !== '') { if (ch === quote) quote = ''; continue; }
          if (ch === '\'' || ch === '"' || ch === '`') quote = ch;
          else if (ch === '{') depth++;
          else if (ch === '}' && --depth === 0) { type = rest.slice(1, c); break; }
        }
      }
      tags.push({ line: k + 1, tag: m[1], type });
    }
    const isCallback = tags.some((t) => t.tag === 'callback');
    const sighted = tags.filter((t) => {
      if (t.type === null) return false;
      if (t.tag === 'typedef') return stepHasRestParameter(t.type);
      if (t.tag === 'type' || t.tag === 'param' || t.tag === 'returns' || t.tag === 'return') {
        return (STEP_LINT_WRAPPER_TYPE.test(t.type) && stepHasRestParameter(t.type))
          || (t.tag === 'param' && isCallback && t.type.trimStart().startsWith('...'));
      }
      return false;
    }).map((t) => t.line);
    // Second read, 3.1: a reasoned marker on the opener line is not a line the statement
    // pass reads; a block that holds no rest form but carries one is reported stale here.
    const opener = markers.find((mk) => mk.line === i + 1 && mk.reason !== null);
    if (sighted.length > 0 || opener) blocks.push({ lines: sighted, markers });
    i = end;
  }
  return blocks;
}

const STEP_LINT_MARKER = /step-lint:\s*allow\s+([a-z-]+)(?:\s*--\s*(\S.*))?/;

// A marker RULES only as a comment's own leading content; the same text
// nested inside another comment marker, or quoted anywhere, is MENTION —
// documentation showing the grammar must not trip the grammar (pre-release
// review, finding 9: the lint could not document itself).
const STEP_LINT_MARKER_USE = /^\s*(?:\/\/|\/\*|\*)\s*step-lint:/;
const STEP_LINT_TRAILING_USE = /^\/\/\s*step-lint:/;

/**
 * Group source lines into logical statements — the sanctioning unit.
 *
 * Braces are CONTAINERS, never joiners: a line that opens a block is a
 * complete header statement and resets the continuation carry, so the
 * canonical `module.exports = (reg) => { … }` wrapper can never collapse a
 * definer body into one statement (adversarial review 2026-08-25, the
 * CRITICAL finding — a marker anywhere in the body sanctioned everything).
 * Continuation depth counts parens and brackets only; string and template
 * state carries across lines; regex literals and trailing comments are
 * skipped by the standard preceded-by heuristic. Markers are read from
 * COMMENT text only — a marker inside a string literal is fixture data,
 * not a ruling — and a reasoned marker that ends up attached to nothing
 * (a blank line between it and its statement, or nothing following) is
 * returned as an orphan so the caller can say so loudly: a sanction that
 * silently evaporates is the exact silence this lint exists to refuse.
 * Comment-shaped lines are exempt from scanning per the line-shape lesson
 * (lexing without parser context desyncs; this lint's false-positive path
 * is loud). Two known misreads, both loud-direction: the interior lines of
 * a multi-line template literal scan as code (a negation in template TEXT
 * false-fires visibly), and a keyword-preceded regex (`return /x/.test(y)`)
 * reads as division, which can merge statements but never silently pass
 * one that carries no marker.
 * @param {string} text
 * @returns {{ statements: { line: number, code: string, markers: { rule: string, reason: string | null, line: number }[] }[],
 *             orphans: { rule: string, reason: string | null, line: number }[] }}
 */
function stepLintStatements(text) {
  const lines = text.split('\n');
  /** @type {{ line: number, code: string, markers: { rule: string, reason: string | null, line: number }[] }[]} */
  const statements = [];
  /** @type {{ rule: string, reason: string | null, line: number }[]} */
  const orphans = [];
  /** @type {{ rule: string, reason: string | null, line: number }[]} */
  let pendingMarkers = [];
  /** @type {{ line: number, code: string, markers: { rule: string, reason: string | null, line: number }[] } | null} */
  let current = null;
  let depth = 0;
  let quote = '';
  const flush = () => { if (current) { statements.push(current); current = null; } };

  // One line's code portion and structure: trailing-comment text split off,
  // paren/bracket delta, brace opens/closes, quote state carried in/out.
  const scan = (/** @type {string} */ raw) => {
    let d = 0;
    let opens = 0;
    let closes = 0;
    let codeEnd = raw.length;
    let trailing = '';
    let prev = '';
    /** @type {[number, number][]} */
    const excised = [];
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (quote) {
        if (c === '\\') { i++; continue; }
        if (c === quote) quote = '';
        continue;
      }
      if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
      if (c === '/' && raw[i + 1] === '/') { codeEnd = i; trailing = raw.slice(i); break; }
      if (c === '/' && raw[i + 1] === '*') {
        const e = raw.indexOf('*/', i + 2);
        if (e === -1) { codeEnd = i; break; }
        // Excised from the scanned code: an inline block comment (a JSDoc
        // param annotation, typically) must not break a form's shape — a
        // JSDoc'd rest parameter is still a rest parameter.
        excised.push([i, e + 2]);
        i = e + 1;
        continue;
      }
      if (c === '/' && (prev === '' || /[=(\[{,;:!&|?+\-*%~^<>]/.test(prev))) {
        let inClass = false;
        for (i++; i < raw.length; i++) {
          const r = raw[i];
          if (r === '\\') { i++; continue; }
          if (inClass) { if (r === ']') inClass = false; continue; }
          if (r === '[') inClass = true;
          else if (r === '/') break;
        }
        prev = '/';
        continue;
      }
      if ('(['.includes(c)) d++;
      else if (')]'.includes(c)) d--;
      else if (c === '{') opens++;
      else if (c === '}') closes++;
      if (!/\s/.test(c)) prev = c;
    }
    if (quote === "'" || quote === '"') quote = ''; // plain strings never span lines
    let codeStr = raw.slice(0, codeEnd);
    for (let k = excised.length - 1; k >= 0; k--) {
      const [from, to] = excised[k];
      if (from < codeEnd) codeStr = codeStr.slice(0, from) + ' ' + codeStr.slice(Math.min(to, codeEnd));
    }
    return { code: codeStr, trailing, delta: d, opens, closes };
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const trimmed = raw.trimStart();
    const inTemplate = quote === '`';
    const isComment = !inTemplate
      && (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*'));
    if (isComment) {
      const m = STEP_LINT_MARKER_USE.test(raw) ? STEP_LINT_MARKER.exec(raw) : null;
      if (m) {
        const entry = { rule: m[1], reason: m[2] ? m[2].trim() : null, line: i + 1 };
        if (current) current.markers.push(entry);
        else pendingMarkers.push(entry);
      }
      continue;
    }
    if (!trimmed) {
      if (!current) {
        for (const m of pendingMarkers) if (m.reason !== null) orphans.push(m);
        pendingMarkers = [];
      }
      continue;
    }
    const { code, trailing, delta, opens, closes } = scan(raw);
    const codeTrim = code.trim();
    const joinsChain = codeTrim.startsWith('.');
    if (current && (depth > 0 || joinsChain)) {
      current.code += joinsChain ? codeTrim : ` ${codeTrim}`;
    } else {
      flush();
      current = { line: i + 1, code: codeTrim, markers: pendingMarkers };
      pendingMarkers = [];
    }
    const tm = trailing && STEP_LINT_TRAILING_USE.test(trailing) ? STEP_LINT_MARKER.exec(trailing) : null;
    if (tm && current) current.markers.push({ rule: tm[1], reason: tm[2] ? tm[2].trim() : null, line: i + 1 });
    depth = Math.max(0, depth + delta);
    if (opens !== closes) {
      // Block boundary: the header (or closer) is complete, and inner lines
      // start fresh — the container never joins its contents.
      flush();
      depth = 0;
    } else if (depth === 0) {
      const next = lines[i + 1];
      if (!(next && next.trimStart().startsWith('.'))) flush();
    }
  }
  flush();
  for (const m of pendingMarkers) if (m.reason !== null) orphans.push(m);
  return { statements, orphans };
}

/**
 * @param {string} filename @param {number} line
 * @param {boolean} [inBlock] the sighting is a JSDoc tag: its marker goes inside the block (D167)
 */
function restSignatureFinding(filename, line, inBlock = false) {
  const where = inBlock
    ? 'inside this JSDoc block, on a line that begins with ` * `: '
    : '// ';
  return {
    rule: 'rest-signature', severity: /** @type {const} */ ('warn'), line,
    message: `${filename}:${line}: rest-form step callback \u2014 the runner exempts it from the `
      + 'args-consumption guard (Function.length lies for rest), so this signature no longer '
      + 'declares what it consumes. Record the ruling'
      + `${inBlock ? ' ' : ': '}${where}step-lint: allow rest-signature -- `
      + '<why this step takes whatever arrives>',
  };
}

/**
 * Lint step-definition source for hollow-binding text shapes. Same finding
 * shape as lintFeature — `{ rule, severity, line, message }[]`, sorted by
 * line, all warn-class. `config.rules` adds `{ pattern, reason }` pairs;
 * all config rules share the rule name `custom`, so one `allow custom`
 * marker sanctions every config rule firing on that statement — a
 * documented granularity limit.
 * @param {string} text step-definition source
 * @param {string} [filename] used only to prefix messages
 * @param {{ rules?: { pattern: RegExp | string, reason: string }[] }} [config]
 * @returns {{ rule: string, severity: 'warn', line: number, message: string }[]}
 */
function lintStepDefinitionSource(text, filename = '<steps>', config = {}) {
  /** @type {{ rule: string, severity: 'warn', line: number, message: string }[]} */
  const findings = [];
  const custom = (config.rules || []).map((r) => ({
    pattern: r.pattern instanceof RegExp ? r.pattern : new RegExp(r.pattern),
    reason: r.reason,
  }));
  const { statements, orphans } = stepLintStatements(text);
  // D167: the rest forms JSDoc blocks declare. A `rest-signature` marker line
  // inside such a block is the block's own: it is taken from the orphans (a
  // blank line after the block would otherwise make it stale).
  // First review, F8: it stays on the statement below too (the grouping attaches
  // a comment line to the next statement), so the rest-form code the block
  // documents is one ruling with it; it is not stale where that code has none.
  /** @type {Set<number>} */
  const blockMarkerLines = new Set();
  for (const block of stepLintJsdocRests(text)) {
    if (block.lines.length === 0) {
      for (const mk of block.markers) {
        if (mk.reason === null || !text.split('\n')[mk.line - 1].trimStart().startsWith('/**')) continue;
        findings.push({
          rule: 'stale-marker', severity: 'warn', line: mk.line,
          message: `${filename}:${mk.line}: marker names "rest-signature" but the rule does not fire in `
            + 'this JSDoc block \u2014 the ruling has outlived its subject; delete the marker, or restore '
            + 'what it sanctioned',
        });
      }
      continue;
    }
    for (const mk of block.markers) blockMarkerLines.add(mk.line);
    const own = new Set(block.markers.map((mk) => mk.line));
    for (let o = orphans.length - 1; o >= 0; o--) if (own.has(orphans[o].line)) orphans.splice(o, 1);
    if (!block.markers.some((mk) => mk.reason !== null)) {
      for (const line of block.lines) findings.push(restSignatureFinding(filename, line, true));
    }
  }
  for (const m of orphans) {
    findings.push({
      rule: 'stale-marker', severity: 'warn', line: m.line,
      message: `${filename}:${m.line}: marker names "${m.rule}" but sanctions nothing — a blank line `
        + '(or the end of the file) separates it from any statement; attach it to the statement it '
        + 'rules, or delete it. A ruling that silently evaporates is the silence this lint refuses',
    });
  }
  for (const stmt of statements) {
    /** @type {Set<string>} */
    const fired = new Set();
    const sanctioned = (/** @type {string} */ rule) =>
      stmt.markers.some((m) => m.rule === rule && m.reason !== null);
    const excerpt = stmt.code.length > 60 ? `${stmt.code.slice(0, 60)}…` : stmt.code;
    if (STEP_LINT_NEGATION_FORMS.some((re) => re.test(stmt.code))) {
      fired.add('unearned-absence');
      if (!sanctioned('unearned-absence')) {
        findings.push({
          rule: 'unearned-absence', severity: 'warn', line: stmt.line,
          message: `${filename}:${stmt.line}: absence over a literal needle — \`${excerpt}\` is `
            + 'unfalsifiable when the needle is wrong: the search finds nothing, the line stays green, '
            + 'and what it denies may be present under different words. Prove the needle can fire (a '
            + 'control run, a same-scope positive, or a typed predicate), rewrite in the positive '
            + 'direction, or sanction: // step-lint: allow unearned-absence -- <what proves the needle>',
        });
      }
    }
    if (STEP_LINT_REST_FORM.test(stmt.code)
      || (STEP_LINT_DEFINE_CONTEXT.test(stmt.code) && stepHasRestParameter(stmt.code))) {
      fired.add('rest-signature');
      if (!sanctioned('rest-signature')) findings.push(restSignatureFinding(filename, stmt.line));
    }
    for (const c of custom) {
      if (!c.pattern.test(stmt.code)) continue;
      fired.add('custom');
      if (sanctioned('custom')) continue;
      findings.push({
        rule: 'custom', severity: 'warn', line: stmt.line,
        message: `${filename}:${stmt.line}: \`${excerpt}\` — ${c.reason} Sanction: `
          + '// step-lint: allow custom -- <what makes this instance sound>',
      });
    }
    for (const m of stmt.markers) {
      if (m.reason !== null && !fired.has(m.rule) && !blockMarkerLines.has(m.line)) {
        findings.push({
          rule: 'stale-marker', severity: 'warn', line: m.line,
          message: `${filename}:${m.line}: marker names "${m.rule}" but the rule does not fire on `
            + 'this statement — the ruling has outlived its subject; delete the marker, or restore '
            + 'what it sanctioned',
        });
      }
    }
  }
  return findings.sort((a, b) => a.line - b.line);
}

// --- Step registry ----------------------------------------------------------

/**
 * Freezes a registry the way a lookup does, for the runner's own matching that
 * does not go through `find` (the ambiguity check, the consumption pass, the
 * registration of a feature). Set by StepRegistry's static block. A registry
 * that is not a StepRegistry (a duck-typed one) is left alone: it has its own
 * rules, and the runner reads it only through `find` and `steps`.
 * @type {(registry: unknown) => void}
 */
let freezeByLookup = () => {};

/**
 * @template [W=Record<string, any>] the world this registry's steps share —
 *   see StepFn for what `W` does and does not prove
 */
class StepRegistry {
  /** @type {{ re: RegExp, fn: StepFn<W> }[]} */
  #list = [];

  /**
   * D13, D14: set by the registry's first lookup (see `lookedUp`), by whoever
   * makes it. A later `define` is refused, so the set the runner checked is the
   * set that runs.
   */
  #frozen = false;

  /** The one way another part of the runner freezes a registry: it has begun matching. */
  static #freeze(/** @type {StepRegistry<any>} */ registry) { if (#frozen in registry) registry.#frozen = true; }
  // `#frozen in`, not `instanceof`: a forwarding Proxy or an object that only
  // inherits the prototype passes instanceof but has no slot of its own (a
  // Proxy ran in 0.12.1 and must not crash here); its target freezes by its own find.
  static { freezeByLookup = (registry) => { if (registry instanceof StepRegistry) StepRegistry.#freeze(registry); }; }

  /** @type {readonly { readonly re: RegExp, readonly fn: StepFn<W> }[] | null} */
  #view = null;

  /**
   * The definitions, in the order they were made: a frozen snapshot of frozen
   * entries. A definition enters only through `define`, which checks it (D4, D5,
   * D8): pushing to this array, replacing it or changing an entry throws a
   * TypeError (decided in the build, second read).
   * @returns {readonly { readonly re: RegExp, readonly fn: StepFn<W> }[]}
   */
  get steps() { return this.#view ??= Object.freeze([...this.#list]); }

  /**
   * A pattern not written in the whole-sentence form (`error[whole-sentence]`,
   * D5) or carrying the global (g) or sticky (y) flag (`error[stateful-flag]`,
   * D8) is refused here, binding nothing; the first is checked first. Then a
   * handler whose parameters cannot be read (`error[unreadable-handler]`, D11).
   * Before all of them: a registry that has been looked up in is closed
   * (`error[late-definition]`, D14), whatever is defined (decided in the build,
   * unit 4: the set is closed, so nothing about the definition is worth saying).
   * @param {RegExp | string} pattern RegExp (capture groups become step args) or exact string
   * @param {StepFn<W>} fn
   * @returns {this}
   */
  define(pattern, fn) {
    if (this.#frozen) refuse('late-definition', callerPlace(), { pattern, parts: regexpParts(pattern) }, this);
    // D8: the global and sticky flags change what a match gives the step;
    // refused when defined, binding nothing. The check sees any regular
    // expression, whatever realm made it (instanceof would not); what happens
    // to other values is unchanged from 0.12.1.
    const parts = regexpParts(pattern);
    /** @type {RegExp} */
    let re;
    if (parts) {
      // D5 before D8: a pattern with both faults meets the whole-sentence refusal,
      // whose shown form already leaves the stateful flags out; the flag refusal's
      // shown fix is then a pattern in the whole-sentence form too.
      if (wholeSentenceFaults(parts).length) refuse('whole-sentence', callerPlace(), { pattern, parts }, this);
      if (/[gy]/.test(parts.flags)) refuse('stateful-flag', callerPlace(), { pattern, parts }, this);
      // The registry matches with a plain built-in regular expression made from
      // the source and flags the check read: nothing of the user's object (an
      // own exec, a Proxy trap, a subclass) is consulted after the check.
      re = new RegExp(parts.source, parts.flags);
    } else if (pattern instanceof RegExp) {
      // Looks like a regular expression and cannot be read as one (a Proxy with
      // no trap for its source, or a getter that throws): never accepted. A plain
      // TypeError, as 0.12.1 raised at the first match, now at definition.
      // D166: a named refusal (`unreadable-pattern`), no longer a bare TypeError.
      refuse('unreadable-pattern', callerPlace(), {}, this);
    } else {
      re = new RegExp(`^${escapeRegExp(/** @type {string} */ (pattern))}$`);
    }
    // D11: a handler whose parameters cannot be read is refused here, binding
    // nothing, after the pattern's own checks: the guard could not check that
    // it takes what its sentence produces. A value that is not a function is
    // left as 0.12.1 left it: calling it fails when the step runs (decided in
    // the build, unit 3).
    if (typeof fn === 'function') {
      const sig = analyzeSignature(fn);
      if ('unreadable' in sig) refuse('unreadable-handler', callerPlace(), { pattern, parts, kind: sig.unreadable }, this);
    }
    this.#list.push(Object.freeze({ re, fn }));
    this.#view = null;
    return this;
  }

  /**
   * @param {string} text
   * @returns {{ fn: StepFn<W>, args: string[], re: RegExp } | null}
   */
  find(text) {
    this.#frozen = true;
    for (const s of this.#list) {
      const m = text.match(s.re);
      if (m) return { fn: s.fn, args: m.slice(1), re: s.re };
    }
    return null;
  }
}

// --- The args-consumption guard ----------------------------------------------
//
// The ratified convention (2026-08-24, gh#4 item (a)): a step callback
// declares exactly what its sentence produces — the world, then one plain
// positional parameter per capture and per data table. Rest-form stays legal
// for wrapper code (exempt here, sighted by the companion lint, and never
// offered as a fix: D34); a non-capturing group is the sanctioned "varies but
// unconsumed"; defaults
// have no place in a step signature. The check runs at INVOKE time — tables
// are appended only then, and `Function.length` lies for rest-style callbacks
// — which also means its reach follows execution: a body that never runs
// (@skip, an execution filter, an unbound todo) is never checked.

/** @typedef {{ rest: boolean, dflt: string | null, dfltAt: number, declared: number }} Signature `dfltAt`: the place of the first defaulted parameter, 0 being the world, -1 none */
/** @typedef {{ unreadable: string }} Unreadable what a handler whose parameters cannot be read is, as the refusal names it */

/** @type {WeakMap<Function, Signature | Unreadable>} */
const signatureCache = new WeakMap();

/**
 * The real source text of a function (D12), read through the intrinsic
 * captured when this module loads. `String(fn)`, `${fn}` and `fn.toString()`
 * go through properties a function carries of its own (`toString`,
 * `Symbol.toPrimitive`) or that later code can replace on the prototype; this
 * reads past both, on Node, Bun and Deno alike. Code that runs before the
 * runner is loaded can still replace the intrinsic itself: deliberate
 * deception, against which 0.13.0 adds nothing (D64).
 * @type {(fn: Function) => string}
 */
const realSourceOf = Function.prototype.call.bind(Function.prototype.toString);

/**
 * The form the language prints for a function that has no source of its own:
 * a bound function, a Proxy, a built-in (NativeFunction in the specification).
 * No function with a source of its own prints it, since `[native code]` is no
 * statement, so this tells what a function IS; a plain function whose comment
 * or string mentions the text does not match (D10): a function's source ends
 * with the closing brace of its body, and a body is never `[native code]`.
 * What stands before the body is not read: Bun prints the name of a bound
 * function's target there (`plain`, `ProxyObject`, even `f(w, n)` for a method
 * whose key holds a parenthesis; second read, unit 3).
 */
const NATIVE_FORM = /^function\b[\s\S]*\{\s*\[native code\]\s*\}$/;

/**
 * What a function with no source of its own is, for the refusal (D11). Only a
 * label: the decision is NATIVE_FORM. A bound function is told by the name the
 * language gives it (`bound <target>`), read as an own data property only.
 * @param {Function} fn @returns {string}
 */
function unreadableKind(fn) {
  if (util.types.isProxy(fn)) return 'a Proxy';
  const name = Object.getOwnPropertyDescriptor(fn, 'name')?.value;
  return typeof name === 'string' && name.startsWith('bound ') ? 'a bound function' : 'a native function';
}

/**
 * Words after which a `/` begins a regular-expression literal, not a division.
 */
const REGEX_AFTER_WORD = new Set(['return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void',
  'throw', 'case', 'do', 'else', 'yield', 'await']);

/**
 * Whether a `/` after the character at `j` would begin a regular-expression
 * literal, given `before`, the answer before it: unchanged by white space;
 * after a word, true only for the keywords above; after a closing bracket,
 * false (a division); after any other punctuator, true. A literal or a group
 * a scanner passes whole is an operand, after which the answer is false.
 * A word after a `.` is a property, so a division; a `.` after a digit ends a
 * number, so a division; `++` and `--` after an operand are postfix, so a
 * division. Known gaps (limits, unit 3): a statement such as `if (x) /re/` or
 * `{} /re/` reads as a division, and `of`, `await` and `yield` read as
 * keywords where they are names; telling these apart takes a parser, and none
 * is met in a parameter list outside a function body inside a default.
 * @param {string} src @param {number} j @param {boolean} before @returns {boolean}
 */
function regexAfter(src, j, before) {
  const c = src[j];
  if (/\s/.test(c)) return before;
  if (/[\w$\u0080-\uffff]/.test(c)) {
    let s = j;
    while (s > 0 && /[\w$\u0080-\uffff]/.test(src[s - 1]) && !/\s/.test(src[s - 1])) s--;
    let p = s - 1;
    while (p >= 0 && /\s/.test(src[p])) p--;
    if (src[p] === '.') return false;
    return REGEX_AFTER_WORD.has(src.slice(s, j + 1));
  }
  if (c === '.') return !/\d/.test(src[j - 1] ?? '');
  if ((c === '+' || c === '-') && src[j - 1] === c) {
    let p = j - 2;
    while (p >= 0 && /\s/.test(src[p])) p--;
    return !(p >= 0 && /[\w$)\]]/.test(src[p]));
  }
  return !')]}'.includes(c);
}

/** @param {string} src @param {number} i @returns {boolean} */
function isComment(src, i) {
  return (src[i] === '/' && (src[i + 1] === '*' || src[i + 1] === '/')) || isHtmlComment(src, i);
}

/**
 * The four line terminators of the language end a line comment, not only LF.
 */
const LINE_END = /[\n\r\u2028\u2029]/g;

/** @param {string} src @param {number} i @returns {number} the index just past the line comment at `i` */
function pastLineComment(src, i) {
  LINE_END.lastIndex = i;
  const m = LINE_END.exec(src);
  return m ? m.index + 1 : src.length;
}

/**
 * An HTML-like comment (Annex B, legal in scripts and in `eval`, never in a
 * module, where the text cannot occur outside a literal): `<!--` anywhere, or
 * `-->` with only white space before it on its line.
 * @param {string} src @param {number} i @returns {boolean}
 */
function isHtmlComment(src, i) {
  if (src.startsWith('<!--', i)) return true;
  if (!src.startsWith('-->', i)) return false;
  let p = i - 1;
  while (p >= 0 && /[^\S\n\r\u2028\u2029]/.test(src[p])) p--;
  return p >= 0 && /[\n\r\u2028\u2029]/.test(src[p]);
}

/**
 * The index just past the comment, string, template literal or (when `regex`
 * says one may begin here) regular-expression literal that begins at `i`; `i`
 * when none begins there; -1 when it does not end.
 * @param {string} src @param {number} i @param {boolean} regex @returns {number}
 */
function pastLiteral(src, i, regex) {
  const c = src[i];
  if (c === '/' && src[i + 1] === '*') {
    const e = src.indexOf('*/', i + 2);
    return e === -1 ? -1 : e + 2;
  }
  if ((c === '/' && src[i + 1] === '/') || ((c === '<' || c === '-') && isHtmlComment(src, i))) {
    return pastLineComment(src, i);
  }
  if (c === '/' && regex) {
    let inClass = false;
    for (let j = i + 1; j < src.length; j++) {
      const d = src[j];
      if (d === '\n' || d === '\r' || d === '\u2028' || d === '\u2029') return -1;
      if (d === '\\') j++;
      else if (d === '[') inClass = true;
      else if (d === ']') inClass = false;
      else if (d === '/' && !inClass) {
        let e = j + 1;
        while (e < src.length && /[\w$]/.test(src[e])) e++;
        return e;
      }
    }
    return -1;
  }
  if (c !== "'" && c !== '"' && c !== '`') return i;
  for (let j = i + 1; j < src.length; j++) {
    if (src[j] === '\\') j++;
    else if (src[j] === c) return j + 1;
    else if (c === '`' && src[j] === '$' && src[j + 1] === '{') {
      const e = pastGroup(src, j + 1);
      if (e === -1) return -1;
      j = e - 1;
    }
  }
  return -1;
}

/**
 * The index just past the bracket that closes the one at `i`, skipping
 * comments, strings, template literals and regular-expression literals; -1
 * when it does not close.
 * @param {string} src @param {number} i @returns {number}
 */
function pastGroup(src, i) {
  let depth = 0;
  let regex = true;
  for (let j = i; j < src.length;) {
    const k = pastLiteral(src, j, regex);
    if (k === -1) return -1;
    if (k !== j) { if (!isComment(src, j)) regex = false; j = k; continue; }
    if ('([{'.includes(src[j])) depth++;
    else if (')]}'.includes(src[j]) && --depth === 0) return j + 1;
    regex = regexAfter(src, j, regex);
    j++;
  }
  return -1;
}

/**
 * A parameter list's text split at its top-level commas, each parameter
 * trimmed, comments outside brackets dropped; null when it does not scan.
 * @param {string} text @returns {string[] | null}
 */
function parameterPieces(text) {
  /** @type {string[]} */
  const pieces = [];
  let cur = '';
  let regex = true;
  for (let j = 0; j < text.length;) {
    const k = pastLiteral(text, j, regex);
    if (k === -1) return null;
    if (k !== j) {
      if (isComment(text, j)) cur += ' ';
      else { cur += text.slice(j, k); regex = false; }
      j = k;
      continue;
    }
    if ('([{'.includes(text[j])) {
      const e = pastGroup(text, j);
      if (e === -1) return null;
      cur += text.slice(j, e);
      j = e;
      regex = false;
      continue;
    }
    if (text[j] === ',') { pieces.push(cur.trim()); cur = ''; } else cur += text[j];
    regex = regexAfter(text, j, regex);
    j++;
  }
  if (cur.trim()) pieces.push(cur.trim());
  return pieces;
}

/**
 * The parameters of a function, from its real source, or null when no
 * parameter list can be found. The head before the list is scanned past
 * comments, a string key and a computed key (`'I add (\\d+)'(w, n) {}` is a
 * method whose list follows its key); a bare arrow (`w => …`, `async w => …`)
 * has its one parameter before the arrow.
 * @param {string} src @returns {string[] | null}
 */
function parameterTexts(src) {
  let head = '';
  for (let i = 0; i < src.length;) {
    // No regular-expression literal stands in the head outside a computed key.
    const k = pastLiteral(src, i, false);
    if (k === -1) return null;
    if (k !== i) { if (!isComment(src, i)) head += src.slice(i, k); i = k; continue; }
    const c = src[i];
    if (c === '(' || c === '[') {
      const e = pastGroup(src, i);
      if (e === -1) return null;
      if (c === '(') return parameterPieces(src.slice(i + 1, e - 1));
      head += src.slice(i, e);
      i = e;
      continue;
    }
    if (c === '=' && src[i + 1] === '>') {
      const name = head.trim().replace(/^async\s+/, '');
      return name ? [name] : null;
    }
    if (c === '\\' && src[i + 1] === 'u' && src[i + 2] === '{') {
      // A braced unicode escape in a name (`f\u{61}`) is part of the head.
      const e = src.indexOf('}', i);
      if (e === -1) return null;
      head += src.slice(i, e + 1);
      i = e + 1;
      continue;
    }
    if (c === '{') return null;
    head += c;
    i++;
  }
  return null;
}

/**
 * The name before a parameter's top-level `=` (its default), or null.
 * @param {string} piece @returns {string | null}
 */
function defaultedName(piece) {
  for (let j = 0; j < piece.length;) {
    // A parameter's binding holds no regular-expression literal before its `=`.
    const k = pastLiteral(piece, j, false);
    if (k !== j) { j = k === -1 ? piece.length : k; continue; }
    if ('([{'.includes(piece[j])) {
      const e = pastGroup(piece, j);
      j = e === -1 ? piece.length : e;
      continue;
    }
    if (piece[j] === '=') return piece.slice(0, j).trim();
    j++;
  }
  return null;
}

/**
 * Read a step handler's parameter list from its real source (D12). A handler
 * whose parameters cannot be read is `{ unreadable }`, naming what it is
 * (D11): a function with no source of its own (NATIVE_FORM), a class (which
 * a step cannot call), or a source in which no parameter list is found;
 * `define` refuses it. Otherwise `declared` counts step parameters (world
 * excluded); `dflt` is the first defaulted parameter's name, because a
 * default makes `Function.length` stop counting: an honest signature would
 * read as under-consuming, and on a zero-capture step the default hides
 * entirely — which is why defaults are refused on sight, not counted.
 * @param {Function} fn
 * @returns {Signature | Unreadable}
 */
function analyzeSignature(fn) {
  const cached = signatureCache.get(fn);
  if (cached) return cached;
  const src = realSourceOf(fn);
  const result = NATIVE_FORM.test(src) ? { unreadable: unreadableKind(fn) } : signatureOfSource(src);
  signatureCache.set(fn, result);
  return result;
}

/**
 * The signature read from a function's source that is not the native form.
 * The `!params` branch is a guard: the scanner knows comments, strings,
 * template literals and regular-expression literals, so no source the engine
 * prints for a plain function is known to reach it; a source that did would be
 * refused, never let through (D11; fix round after the first review, unit 3).
 * @param {string} src @returns {Signature | Unreadable}
 */
function signatureOfSource(src) {
  // A class is not one of D11's three kinds; its source can be read, but a
  // step cannot call it and its source holds no parameter list of a function
  // (decided in the build, unit 3: refused, named as a class).
  // Unit 37 (E36): a method may be NAMED `class` (`{ class(w) {} }`), so the word
  // alone does not say a class: a bracket after it says a method.
  if (/^class(?=[\s{/])(?!\s*\()/.test(src)) return { unreadable: 'a class' };
  const params = parameterTexts(src);
  if (!params) return { unreadable: 'a function whose source cannot be read' };
  let rest = false;
  /** @type {string | null} */
  let dflt = null;
  let dfltAt = -1;
  for (const [at, p] of params.entries()) {
    if (p.startsWith('...')) { rest = true; continue; }
    if (dflt === null) {
      dflt = defaultedName(p);
      if (dflt !== null) dfltAt = at;
    }
  }
  return { rest, dflt, dfltAt, declared: Math.max(0, params.length - 1) };
}

/**
 * The refusal message for one invocation, or null. `produced` is what this
 * invocation carries (captures, plus its data table as one argument). A
 * refusal offers only fixes that resolve the mismatch (D34): take the value
 * plainly, or make that part of the pattern produce no value. The rest form
 * stays exempt and legal for wrapper code, and is never offered as a fix.
 * @param {Step} step
 * @param {{ fn: Function, re: RegExp }} found
 * @param {number} produced
 * @param {object | null} [owner] the registry the step was found in (the refusal's owner)
 * @returns {string | null}
 */
function consumptionError(step, found, produced, owner = null) {
  // Not a function: calling it fails when the step runs, as in 0.12.1.
  if (typeof found.fn !== 'function') return null;
  const sig = analyzeSignature(found.fn);
  if ('unreadable' in sig) {
    // `define` refused this handler; it arrives here only from a registry
    // whose lookup was replaced. Never let through (D11); no place can be
    // found for a definition the registry did not make.
    refuse('unreadable-handler', null, { pattern: found.re, parts: { source: found.re.source, flags: found.re.flags }, kind: sig.unreadable }, owner);
  }
  const noValue = 'make that part of the pattern produce no value with a non-capturing group (?:…)';
  if (sig.dflt) {
    const head = `step "${step.text}": definition ${found.re} defaults parameter "${sig.dflt}"`;
    // Each fix offered must resolve the mismatch it names (D34; second read,
    // unit 3): the world arrives from the runner, and no part of the pattern
    // produces it, a data table, or a value the sentence does not carry.
    if (sig.dfltAt === 0) return `${head} — the world always arrives, so a default only hides drift; take it plainly, declaring "${sig.dflt}" with no default`;
    if (sig.dfltAt > produced) {
      return `${head}, but the sentence produces ${produced} argument(s), so no value reaches it and a default only hides that; `
        + 'remove the parameter, or capture in the pattern what it should receive';
    }
    const dropFix = step.table && sig.dfltAt === produced ? '' : `, or ${noValue} and drop the parameter`;
    return `${head} — a step argument always arrives, so a default only hides drift (and Function.length stops counting `
      + `at it); take the value plainly, declaring "${sig.dflt}" with no default${dropFix}`;
  }
  if (sig.rest) return null; // legal for wrapper code — lint-sighted, not refused, never offered (D34)
  if (produced === sig.declared) return null;
  if (produced > sig.declared) {
    // The table is appended last, so an under-consuming table step always
    // drops it — the worst variant, named as such.
    const table = step.table
      ? (produced - sig.declared === 1 ? ' — its data table would be silently dropped'
        : ' — including its data table, silently dropped')
      : '';
    // The data table is produced by no part of the pattern: where only it is
    // left over, the one fix is to take it; where a capture is left over too,
    // dropping captures resolves it only if a parameter is left to take the
    // table (decided in the build and the triage, unit 3).
    const plain = 'take the value plainly, one parameter per value the sentence produces';
    const fix = step.table && produced - sig.declared === 1 ? 'take the value plainly: the data table as the last parameter'
      : step.table && sig.declared === 0 ? plain
        : `${plain}, or ${noValue}`;
    return `step "${step.text}" produced ${produced} argument(s) but definition ${found.re} declares `
      + `${sig.declared} parameter(s) after the world${table}; ${fix}`;
  }
  return `step "${step.text}" produced ${produced} argument(s) but definition ${found.re} declares `
    + `${sig.declared} parameter(s) after the world — the extra parameter(s) would be undefined on `
    + 'every run; remove them, or capture in the pattern what they should receive';
}

// --- Snippets ----------------------------------------------------------------

/**
 * Build a paste-ready step definition for an unbound step: numbers become
 * (\d+) / ([\d.]+) captures, "quoted strings" become "([^"]*)", everything
 * else is regex-escaped. The generated body THROWS — an empty body would turn
 * the pasted definition into an instant vacuous pass, the exact failure mode
 * this harness exists to prevent.
 * @param {string} text step text as written in the feature file
 * @returns {string}
 */
function buildSnippet(text) {
  let src = '';
  let params = 0;
  let last = 0;
  const token = /"[^"]*"|\d+(?:\.\d+)?/g;
  let m;
  while ((m = token.exec(text))) {
    src += escapeRegExp(text.slice(last, m.index));
    params += 1;
    src += m[0].startsWith('"') ? '"([^"]*)"'
      : m[0].includes('.') ? '([\\d.]+)'
        : '(\\d+)';
    last = m.index + m[0].length;
  }
  src += escapeRegExp(text.slice(last));
  src = src.replace(/\//g, '\\/'); // keep the emitted /.../ literal valid JS
  const args = ['w'];
  for (let i = 1; i <= params; i++) args.push(`p${i}`);
  return `reg.define(/^${src}$/, (${args.join(', ')}) => {\n  throw new Error('pending: implement this step');\n});`;
}

// --- Execution --------------------------------------------------------------

/**
 * The ambiguity refusal for a list of steps, or null: the first step
 * matching more than one binding, named together with every matching
 * pattern, so the fix (tighten one pattern until exactly one matches) is
 * derivable from the failure alone. One definition shared by the
 * executeSteps preflight and runFeature's registration-time check, so the
 * two can never drift.
 * @template [W=Record<string, any>]
 * @param {Step[]} steps @param {StepRegistry<W>} registry
 * @returns {Error | null}
 */
function ambiguityError(steps, registry) {
  freezeByLookup(registry); // D14: matching has started
  for (const step of steps) {
    const matches = registry.steps.filter((s) => step.text.match(s.re));
    if (matches.length > 1) {
      return new Error(`Ambiguous step: ${step.text}\nmatches ${matches.length} definitions:\n`
        + matches.map((m) => `  ${m.re}`).join('\n')
        + '\ntighten the patterns until exactly one matches — the scenario did not execute');
    }
  }
  return null;
}

/**
 * Run a flat list of steps against a shared world. Throws on an ambiguous
 * step (before any step runs), an undefined step, or a failing assertion.
 * Exposed so the harness self-test can drive it without going through
 * node:test.
 *
 * `world.defer(fn)` registers scenario-scoped cleanup: deferred functions run
 * in reverse (LIFO) order after the steps, INCLUDING when a step failed — so a
 * failing assertion can't leak temp dirs/processes. The step failure, if any,
 * outranks cleanup errors; with no step failure the first cleanup error throws.
 * (`defer` is a reserved key on the world.)
 * @template [W=Record<string, any>]
 * @param {Step[]} steps
 * @param {StepRegistry<W>} registry
 * @param {W} [world]
 * @returns {Promise<W>}
 */
async function executeSteps(steps, registry, world = /** @type {W} */ ({})) {
  return runSteps(steps, registry, world, null);
}

/**
 * The body of executeSteps, with one internal seam: `onFailure`, called once
 * just before a failure propagates (after deferred cleanup has run), with
 * the failing step — or null when no step failed and a cleanup threw. The
 * callback only OBSERVES: the thrown value is rethrown untouched, whatever
 * `onFailure` does (a throw from it is swallowed). The ambiguity preflight
 * runs before any step and does not call it.
 * @template [W=Record<string, any>]
 * @param {Step[]} steps
 * @param {StepRegistry<W>} registry
 * @param {W} world
 * @param {((failedStep: Step | null) => void) | null} onFailure
 * @returns {Promise<W>}
 */
async function runSteps(steps, registry, world, onFailure) {
  // Ambiguity preflight, before ANY step runs: a step matching two bindings
  // must fail the scenario without executing it — which binding would have
  // run is silent information, and running "up to the ambiguous step" would
  // leak a partial execution into the world.
  const amb = ambiguityError(steps, registry);
  if (amb) throw amb;
  /** @type {Array<(w: W) => any>} */
  const deferred = [];
  // The world a step sees is W plus the defer seam — derived from StepFn's
  // own first parameter, so this view and the declared contract can't drift.
  const w = /** @type {Parameters<StepFn<W>>[0]} */ (world);
  w.defer = (fn) => { deferred.push(fn); };
  // Failure is a FLAG, not a truthy value: `throw undefined` must still fail
  // the scenario — a falsy throw read through truthiness would report a
  // failing step as passing (and, under the @todo inversion, as a false
  // "stale tag" red telling the author to remove a tag that is not stale).
  let failed = false;
  /** @type {unknown} */
  let failure;
  /** @type {Step | null} */
  let failedStep = null;
  try {
    for (const step of steps) {
      failedStep = step;
      const found = registry.find(step.text);
      if (!found) {
        throw new Error(`Undefined step: ${step.text}\nDefine it with:\n${buildSnippet(step.text)}`);
      }
      const args = step.table ? [...found.args, new DataTable(step.table)] : found.args;
      // The args-consumption guard, per invocation: what this step produced
      // against what the signature declares (see consumptionError). Checked
      // before the body runs — a refused binding must not half-execute.
      const refusal = consumptionError(step, found, args.length, registry);
      if (refusal) throw new Error(refusal);
      await found.fn(w, ...args);
      failedStep = null;
    }
  } catch (e) {
    failed = true;
    failure = e;
  }
  for (let i = deferred.length - 1; i >= 0; i--) {
    try { await deferred[i](w); } catch (e) {
      if (!failed) { failed = true; failure = e; }
    }
  }
  if (failed) {
    if (onFailure) { try { onFailure(failedStep); } catch { /* information only */ } }
    throw failure;
  }
  return world;
}

/**
 * Resolve each step's ROLE: its own keyword when that is Given, When or Then,
 * otherwise the primary keyword it follows — And, But and * inherit, across a
 * Background (the list passed is Background steps first), exactly as the
 * linter's vague-then check resolves them. A step with nothing before it to
 * inherit from maps to null. Information only: nothing keys a verdict on it.
 * @param {Step[]} steps
 * @returns {Map<Step, string | null>}
 */
function resolveRoles(steps) {
  /** @type {Map<Step, string | null>} */
  const roles = new Map();
  /** @type {string | null} */
  let last = null;
  for (const st of steps) {
    if (PRIMARY_KEYWORDS.has(st.keyword)) last = st.keyword;
    roles.set(st, last);
  }
  return roles;
}

/**
 * Register one runner test per scenario. Scenarios whose steps aren't all
 * defined register as TODO (see runFeatures for the guard that keeps TODO from
 * silently swallowing a bound feature). Tag mapping: @skip → skipped; @todo →
 * inverted (xfail) as a plain test: the body runs on every runtime, an
 * expected failure is printed and gates nothing, and a @todo that PASSES is
 * red naming the stale tag. (Plain registration means the JS runtimes show
 * no todo marker for these — todo-ness lives in the printed line, the
 * feature file, and the manifest row; the cargo sibling's harness supports
 * kind markers and keeps its [todo] label — accepted asymmetry, ratified
 * 2026-08-03.) @only maps to NOTHING — it registers a failing test
 * instead, because the runners' focus semantics are irreconcilable: Node keeps
 * only: inert without --test-only; Bun and Deno focus the file on every run
 * with no flag, and Deno exits 0 doing it, so a committed @only would silently
 * narrow a CI run there. Rejection is uniform, additive (every scenario still
 * registers and runs — nothing narrows), and REGISTERED rather than thrown, so
 * Deno's load-throw swallow can't eat it. Focus one scenario with the runner's
 * own per-run flag instead: `node --test --test-name-pattern <re>`,
 * `bun test -t <re>`, or `deno test --filter <text>` — a CLI argument can't be
 * committed into the suite, which is the point.
 * @template [W=Record<string, any>]
 * @param {ParsedFeature} parsed
 * @param {StepRegistry<W>} registry
 * @param {typeof registerTest} [register] test-registration hook; supplied by
 *   bindRunner, defaults to the runtime's native runner
 * @param {ManifestRecorder | null} [recorder] run-manifest recorder; supplied
 *   by runFeatures when its `manifest` option is set
 * @param {FilterProbe | null} [probe] scenario-body tally for the filter
 *   guard; supplied by runFeatures. Counts bound scenario bodies (@todo
 *   included) registered and invoked, and unbound placeholders invoked.
 * @param {{ declared: Map<string, any>, lines: string[] } | null} [needCtx] internal: the declarations of the runFeatures call that
 *   made this call, which has judged this feature's need tags; a direct call has none
 */
function runFeature(parsed, registry, register = registerTest, recorder = null, probe = null, needCtx = null) {
  // A3: runFeature takes no needs, so a need tag reaching it is undeclared. A
  // call made by runFeatures has judged its features' tags at load, against
  // the declarations of its own `needs` (needCtx).
  if (!needCtx) {
    try {
      judgeNeedTags(parsed, new Map(), path.relative(process.cwd(), path.dirname(path.resolve(parsed.file))).split(path.sep).join('/') || '.');
    } catch (e) {
      if (e instanceof Error && refusalNames.has(e)) refusedAtLoad(e, register);
      throw e;
    }
  }
  freezeByLookup(registry); // D14: registering a feature's tests is the first lookup, even of a feature with no scenario
  // D18: only a scenario run by the runtime's own runner is watched (see bindRunner).
  const watch = ownRunners.has(register);
  if (watch) installExitJudge(); // before any user code that registers its own exit listener later
  if (watch) armTimerJudge(); // unit 10: the moment of judging pending timers
  else if (endOfFileHooks.has(register)) armTimerJudge(endOfFileHooks.get(register)); // unit 10: the vitest entry
  /** @param {() => Promise<void>} fn */
  const counted = (fn) => {
    if (!probe) return fn;
    probe.runnable += 1;
    return async () => { probe.invoked += 1; probe.onInvoke?.(); await fn(); };
  };
  const base = featureBase(parsed.file);
  // D134: these additive rejections are checks of the call, counted by the
  // recorder like runFeatures' own, so that a filter that skips one is not a
  // full run (second read, claim 2).
  /** @param {() => any} fn @param {string} title */
  const asCheck = (fn, title) => (recorder ? recorder.check(fn, title) : fn);
  if (parsed.scenarios.some((sc) => sc.tags.includes('@only'))) {
    const msg = `${parsed.file}: @only is not supported; run one scenario with `
      + '`node --test --test-name-pattern <re>` / `bun test -t <re>` / `deno test --filter <text>`';
    register(`${base} :: @only is not supported`, {}, asCheck(() => { throw new Error(msg); }, `${base} :: @only is not supported`));
  }
  // Duplicate titles are rejected the same way as @only, and for the same
  // reason: the @only rejection prescribes focusing one scenario by title
  // pattern, and a duplicated title silently breaks that prescription — the
  // pattern matches every copy, and two outlines sharing a title expand to
  // byte-identical test names. Rejection is additive: every scenario below
  // still registers and runs; nothing narrows.
  const dupes = duplicateTitles(parsed);
  if (dupes.length) {
    const list = dupes.map((d) => `"${d.title}" (lines ${d.firstLine} and ${d.line})`).join('; ');
    register(`${base} :: scenario titles must be unique`, {}, asCheck(() => {
      throw new Error(
        `${parsed.file}: duplicate scenario title(s): ${list} — the title is how one scenario is `
        + 'focused (--test-name-pattern / -t / --filter) and how failures are reported; rename the copies apart');
    }, `${base} :: scenario titles must be unique`));
  }
  // Third rejection, same additive shape: a definition no scenario consumes
  // is dead code in the step layer — the wip ratchet's dual (wip catches
  // scenarios without definitions; this catches definitions without
  // scenarios). Consumption is counted HERE, at registration, in a pass of
  // its own: every scenario counts — @skip'd, @todo'd, and wip-held rows
  // included — because registration runs under every execution filter, and
  // the count must not ride along inside the unbound-step filter below
  // (full evaluation is incidental there; an early-exit rewrite would
  // silently stop counting for wip-held rows while both stayed green). A
  // definition matched by an ambiguous step still counts as consumed:
  // ambiguity carries its own refusal, and the remedy here must stay
  // unique — delete the definition, or write the scenario it serves.
  const consumed = new Set();
  for (const sc of parsed.scenarios) {
    for (const step of [...parsed.background, ...sc.steps]) {
      for (const def of registry.steps) {
        if (step.text.match(def.re)) consumed.add(def);
      }
    }
  }
  const unused = registry.steps.filter((d) => !consumed.has(d));
  if (unused.length) {
    const list = unused.map((d) => String(d.re)).join('; ');
    register(`${base} :: every definition has a consumer`, {}, asCheck(() => {
      throw new Error(
        `${parsed.file}: unused step definition(s) registered by the "${base}" definer: ${list} — `
        + 'matched by no scenario step; delete the definition, or restore the scenario meant to '
        + 'consume it (a spec-first consumer can be held in the wip register while the code catches up)');
    }, `${base} :: every definition has a consumer`));
  }
  for (const sc of parsed.scenarios) {
    const steps = [...parsed.background, ...sc.steps];
    const title = `${parsed.feature} :: ${sc.name}`;
    probe?.scenarios.push(title);
    const missing = steps.filter((s) => !registry.find(s.text));
    if (missing.length) {
      const reason = `${missing.length} undefined step(s); first: "${missing[0].text}"`;
      // The placeholder body THROWS its reason: an empty body would pass
      // vacuously under modes that execute todo bodies — `bun test --todo`
      // even FAILS a todo that passes. A throwing todo gates nothing on
      // either runner and keeps the reason visible wherever bodies run.
      recorder?.static(parsed.file, sc.name, 'unbound');
      // D32: a placeholder the debt register does not list is a scenario with
      // no step code, not a held one; the guard's message tells them apart.
      const unregistered = !!probe?.inRegister && !probe.inRegister(parsed, sc);
      if (probe) { probe.held += 1; if (unregistered) { probe.unregistered += 1; probe.unregisteredTitles.push(title); } }
      register(title, { todo: reason }, () => {
        if (probe) { probe.heldInvoked += 1; if (unregistered) probe.unregisteredInvoked += 1; }
        throw new Error(reason);
      });
      continue;
    }
    // Ambiguity is a BINDING defect, so it is detected at registration and
    // outranks the tags below: @skip must not park it (skip means "don't
    // run", never "don't bind" — the same precedence the unbound check above
    // applies), and @todo must not wear it as declared debt (the inversion
    // would print a binding defect as an expected failure). The refusal
    // registers as a plain failing test either way.
    const amb = ambiguityError(steps, registry);
    if (amb) {
      // A refusal is a check, not a runnable scenario body: never counted.
      // The test carries the scenario's own title: it is a scenario that failed (D18).
      const refuse = async () => { if (watch) exitWatch.failed ??= title; throw amb; };
      register(title, {}, recorder ? recorder.wrap(parsed.file, sc.name, refuse, undefined, title, sc.line) : refuse);
      continue;
    }
    const tags = new Set(sc.tags);
    // Unit 12 (D37, D38, D41, D49, D51): a scenario that names a need this host
    // lacks is not run, whatever other tag it carries. It is judged AFTER the
    // binding checks above, so its sentences must still have step code (D38),
    // and its step code is already counted as used (the consumption pass).
    // The manifest row is recorded at registration, like @skip's: the status
    // comes from the tag and the declaration, never from a run.
    const lacking = needCtx ? needsLacking(sc.tags, needCtx.declared) : [];
    if (lacking.length > 0) {
      recorder?.static(parsed.file, sc.name, 'unmet');
      if (probe) { probe.unmet.push({ needs: lacking.map((d) => d.name) }); }
      const names = lacking.map((d) => d.name);
      // The file with `/` on every system, as a place is written (part A1; unit 28: the first CI run printed
      // "features\\sandbox.feature:3: unmet:" on Windows). Narrowest choice, marked: the separators only.
      const line = `gherkin-node-test: ${parsed.file.split(path.sep).join('/')}:${sc.line}: unmet: ${JSON.stringify(title)} was not run on this host. `
        + lacking.map((d) => `It needs ${d.name}: ${d.explanation}${/[.!?]$/.test(d.explanation) ? '' : '.'}`).join(' ');
      needCtx?.lines.push(line);
      // The skip reason is the need's name (D37): node:test prints it beside the skip.
      register(title, { skip: `unmet: ${names.join(', ')}` }, () => {});
      continue;
    }
    // The one information line a failure gets, printed just before the
    // runtime sees the failure (see runSteps): which step failed and in what
    // role. The failure itself is untouched.
    const roles = resolveRoles(steps);
    const file = path.basename(parsed.file);
    const report = (/** @type {Step | null} */ failed) => {
      const head = `gherkin-node-test: ${file}: scenario "${sc.name}":`;
      console.error(failed
        ? `${head} step \`${failed.keyword} ${failed.text}\` (line ${failed.line}) failed; role: ${roles.get(failed) ?? 'unresolved'}`
        : `${head} cleanup failed`);
    };
    // D18: the marker of the running scenario, for the exit judge. A scenario
    // that fails is noted unless it is declared debt (@todo), where a failure
    // is expected; the inversion notes its own (see `inverted`).
    const noteFailed = () => { if (watch) exitWatch.failed ??= title; };
    // Unit 10: the scenario's life (its steps and its cleanups) for the record of timers.
    const lived = () => inScenarioLife(title, () => runSteps(steps, registry, /** @type {any} */ ({}), report), registry);
    const watched = async (/** @type {boolean} */ debt) => {
      if (!watch) { await lived(); return; }
      exitWatch.running.push(title);
      try {
        await lived();
      } catch (e) {
        if (!debt) noteFailed();
        throw e;
      } finally {
        exitWatch.running.splice(exitWatch.running.lastIndexOf(title), 1);
      }
    };
    const body = () => watched(false);
    // A scenario whose test fails outside its steps (the manifest cannot be placed after
    // the body passed) has failed too (second read, 2.1).
    const noting = (/** @type {() => Promise<void>} */ fn) => (watch ? async () => {
      try { await fn(); } catch (e) { noteFailed(); throw e; }
    } : fn);
    // @todo is inverted (xfail), and registered as a PLAIN test so the
    // inversion is the verdict on every runtime — the runtimes' own todo
    // modes disagree about whether todo bodies even run (node always, bun
    // only under --todo, Deno never), and node reports a failing todo as
    // passing, which would let a stale tag hide. Inverted, the declared debt
    // runs everywhere: while the scenario still fails, the failure is
    // printed and gates nothing; the run that would first turn it green
    // goes red instead, naming the stale tag — the same one-way ratchet the
    // wip register applies to unbound scenarios.
    if (tags.has('@todo')) {
      const inverted = async () => {
        try {
          await watched(true);
        } catch (e) {
          // A runner refusal (a late definition made by the step) is a binding
          // defect, not the declared debt: it must not be printed as expected nor
          // recorded as todo, as ambiguity above is not (second read, 2.2).
          if (e instanceof Error && refusalNames.has(e)) { noteFailed(); throw e; }
          const first = String(/** @type {any} */ (e)?.message ?? e).split('\n')[0];
          console.error(`@todo "${title}" fails as declared — gating nothing until it passes: ${first}`);
          return;
        }
        noteFailed();
        throw new Error(
          `${parsed.file}: @todo scenario "${sc.name}" now passes — the tag is stale; remove @todo so the scenario gates the run`);
      };
      // Execution-recorded, unlike @skip: the inversion runs everywhere, so
      // the row is deterministic — 'todo' while the debt still fails, and
      // 'failed' when the tag is stale, so a red run's account explains
      // itself (see wrap's mapping doc).
      register(title, {}, noting(counted(recorder
        ? recorder.wrap(parsed.file, sc.name, inverted, { ok: 'todo', err: 'failed' }, title, sc.line)
        : inverted)));
      continue;
    }
    if (tags.has('@skip')) {
      // A skipped scenario's status comes from its TAG: skip bodies run
      // nowhere, so 'skipped' is recorded at registration — see
      // createManifestWriter's determinism rules.
      recorder?.static(parsed.file, sc.name, 'skipped');
      if (probe) probe.skippedByTag += 1;
      register(title, { skip: true }, body);
      continue;
    }
    if (recorder) {
      register(title, {}, noting(counted(recorder.wrap(parsed.file, sc.name, body, undefined, title, sc.line))));
      continue;
    }
    register(title, {}, counted(body));
  }
}

/**
 * parseFeature for a runner door: a refused character is raised through the
 * refusal frame (named place, recorded, guards armed); every other parser
 * error propagates as before.
 * @param {string} text @param {string} file @returns {ParsedFeature}
 */
function parseFeatureOrRefuse(text, file) {
  try {
    return parseFeature(text, file);
  } catch (e) {
    if (e instanceof GherkinSyntaxError && e.rule === 'invisible-character') {
      refuse('invisible-character', featurePlace(file, e.line), { column: e.column, codePoint: e.codePoint });
    }
    if (e instanceof GherkinSyntaxError && e.rule === 'near-miss-need-tag') {
      refuse('near-miss-need-tag', featurePlace(file, e.line), e.near);
    }
    throw e;
  }
}

/**
 * @template [W=Record<string, any>]
 * @param {string} file
 * @param {StepRegistry<W>} registry
 * @param {typeof registerTest} [register] test-registration hook; supplied by
 *   bindRunner, defaults to the runtime's native runner
 */
function runFeatureFile(file, registry, register = registerTest) {
  // A runner door used while a test file loads: a refused character goes
  // through the frame, so it is on record and the run is red whatever the
  // user's code does with the error (D148). parseFeature itself records
  // nothing: a lint tool or a reader of old revisions must not turn red.
  /** @type {ParsedFeature} */
  let parsed;
  try {
    parsed = parseFeatureOrRefuse(readFeatureText(file), file);
  } catch (e) {
    // Delivered as in runFeatures (D148): the runner's own failing test, so
    // a runtime that swallows the error or a caller that catches it still
    // shows the refusal; then raised on.
    if (e instanceof Error && refusalNames.has(e)) refusedAtLoad(e, register);
    throw e;
  }
  runFeature(parsed, registry, register);
}

// --- Host needs (unit 12) -----------------------------------------------------
//
// A scenario that cannot run on some hosts carries `@needs:<name>`; the project
// declares each need once for each feature directory with `need(name,
// explanation, check)` and passes the declarations as the option `needs`
// (D35, D146). Stage one (this block): the declaration, the tag, and every
// refusal that needs no run.

/** The name of a need, and so of its tag (D140). */
const NEED_NAME = /^[a-z][a-z0-9-]*$/;
/** A need tag: the fixed opening and a valid name (D140). */
const NEED_TAG = /^@needs:([a-z][a-z0-9-]*)$/;
/**
 * The runtime brand of a declaration. `Symbol.for`, so that two copies of the
 * package in one process accept each other's declarations (B3 question 2).
 */
const NEED_BRAND = Symbol.for('gherkin-node-test.need');
const NEED_REGISTRY_KEY = Symbol.for('gherkin-node-test.need-registry');
const NEED_TURN_KEY = Symbol.for('gherkin-node-test.need-turn');

/**
 * A declaration made by need(). Opaque to a caller: pass it in `needs`, read nothing from it.
 * @typedef {{ readonly name: string, readonly explanation: string, readonly check: () => boolean,
 *   readonly answer: boolean, readonly place: Place | null, readonly via: NeedVia | null }} NeedDeclaration
 */
/** @typedef {{ declared: Place, from: Place }} NeedVia where a declaration was made through a helper (D119) */

/** A value as a refusal shows it: one line, no more than 60 characters. @param {any} v */
function shown(v) {
  let t;
  try { t = typeof v === 'string' ? JSON.stringify(v) : util.inspect(v, { depth: 0, breakLength: Infinity }); } catch { t = Object.prototype.toString.call(v); }
  t = oneLine(t);
  return t.length > 60 ? `${t.slice(0, 57)}...` : t;
}

/** The words that name both lines of a declaration made through a helper. @param {NeedVia | null | undefined} via */
function needSite(via) {
  return via ? ` (declared at ${placeText(via.declared)}, called from ${placeText(via.from)})` : '';
}

/**
 * Which words of a tag line make it nearly a need tag (part A2 row 13, the
 * parser's three parts; D141, D144), or null. A tag line starts with `@`, so
 * only a word inside such a line can be a word with no `@`.
 *  1. a tag beginning `@need` or `@needs`, in any letter case, and one of
 *     `:` `=` `(` `/` `.`, that is not `@needs:<valid name>`; and a bare
 *     `@need` or `@needs`;
 *  2. a word that does not begin with `@` on a line that holds a need tag;
 *  3. a word that begins `need:` or `needs:` (DECIDED IN THE BUILD: in
 *     lowercase only, as the rule is worded; for review).
 * The first of the words in the order they stand on the line.
 * @param {string[]} tokens @returns {{ tag?: string, word?: string } | null}
 */
function nearMissNeedTag(tokens) {
  const holdsNeedTag = tokens.some((t) => NEED_TAG.test(t));
  for (const t of tokens) {
    if (!t.startsWith('@')) {
      if (holdsNeedTag || /^needs?:/.test(t)) return { word: t };
      continue;
    }
    if (/^@needs?$/i.test(t) || (/^@needs?[:=(/.]/i.test(t) && !NEED_TAG.test(t))) return { tag: t };
  }
  return null;
}

/** The current turn of the event loop, as an object that is replaced once it has passed (see need()). */
function loadTurn() {
  // On `globalThis` like the registry: two copies of the package in one load are in one turn (second read, F3.1).
  const g = /** @type {any} */ (globalThis);
  const holder = g[NEED_TURN_KEY] ??= { current: /** @type {object | null} */ (null) };
  if (holder.current === null) {
    const t = {};
    holder.current = t;
    queueMicrotask(() => { if (holder.current === t) holder.current = null; });
  }
  return holder.current;
}

/**
 * Every declaration of this process, by need name (B3 questions 1 and 2): on
 * `globalThis` under a `Symbol.for` key, so that two copies of the package
 * share it. Measured and chosen in unit 12 (see its hand-over): an entry holds
 * the explanation, the source of the check and the FILE of the declaring
 * call. A second declaration of the name is
 *  - the same declaration when the explanation and the check's source are the
 *    same, whatever the line (a moved line under watch mode, a shared factory
 *    called twice, a module loaded twice, a loop at one call site);
 *  - a declaration from a LATER load of the same file replaces the entry (a
 *    watch-mode re-run of an edited file), whatever its text or answer;
 *  - `duplicate-need` otherwise when the text, the check's source or its answer differs.
 * A key by place alone, as first tried, refused every moved line.
 * @type {Map<string, { explanation: string, source: string, answer: boolean, file: string | null, place: Place | null, turn: object }>}
 */
const needRegistry = (() => {
  const g = /** @type {any} */ (globalThis);
  return g[NEED_REGISTRY_KEY] ??= new Map();
})();

/**
 * The frames of the stack after this module's own, as `{ name, file, line }`:
 * `name` is the function name V8-style frames carry, or '' when the frame has none.
 * @returns {{ name: string, file: string, line: number }[]}
 */
function userFrames() {
  /** @type {{ name: string, file: string, line: number }[]} */
  const out = [];
  for (const frame of (new Error().stack || '').split('\n')) {
    const t = frame.trim();
    if (!t.startsWith('at ')) continue;
    let loc = t.slice(3);
    let name = '';
    const open = loc.indexOf('(');
    if (open !== -1 && loc.endsWith(')')) { name = loc.slice(0, open).trim(); loc = loc.slice(open + 1, -1); }
    else if (loc.startsWith('async ')) loc = loc.slice(6); // a caller frame written without parentheses (second read, F2.1)
    const m = loc.match(/^(.+):(\d+):\d+$/);
    if (!m) continue;
    if (SELF_FILES.includes(m[1]) || sameFile(m[1], __filename)) continue;
    out.push({ name, file: m[1], line: Number(m[2]) });
  }
  return out;
}

/** @param {{ file: string, line: number }} frame @returns {Place | null} as callerPlace reads a frame */
function placeOfFrame(frame) {
  if (frame.file.startsWith('file://')) {
    if (isBun) return null;
    try { return { file: url.fileURLToPath(frame.file), line: frame.line }; } catch { return null; }
  }
  return path.isAbsolute(frame.file) ? { file: frame.file, line: frame.line } : null;
}

/** Names a runtime gives the top level of a module: not a helper (D119). */
const MODULE_LEVEL_FRAME = /^(?:(?:Object|Module)\.)?<anonymous>$|^module code$|^eval$|^async |^<instance_members_initializer>$|^<static_initializer>$/;

/**
 * Where need() was called: the place of the call and, when the call sits in a
 * named helper, the line that called the helper (D119, A3).
 * @returns {{ place: Place | null, via: NeedVia | null }}
 */
function needSiteOfCall() {
  const frames = userFrames();
  const first = frames[0];
  if (!first) return { place: null, via: null };
  const place = placeOfFrame(first);
  if (!place || !first.name || MODULE_LEVEL_FRAME.test(first.name)) return { place, via: null };
  // A frame inside node_modules is a library's (vitest's describe, a runner's loader), not the helper's caller (second read, F2.3).
  const next = frames.slice(1).filter((f) => !/[\\/]node_modules[\\/]/.test(f.file)).map(placeOfFrame).find((p) => p !== null) ?? null;
  return { place, via: next ? { declared: place, from: next } : null };
}

/**
 * `need(name, explanation, check)`: one declaration of what a scenario needs of
 * a host (D35, D42, D50, D146). Judged at once, where it stands: the name, the
 * explanation (a sentence of two or more words), the check (run here, once,
 * and its answer kept: it must be `true` or `false`, and a promise is not an
 * answer), and the registry. The place of a refusal is the line that calls
 * need(); through a named helper the message also names the line that called
 * the helper. The declaration is passed to `runFeatures` in `needs`.
 * @param {string} name `^[a-z][a-z0-9-]*$`
 * @param {string} explanation a sentence of two or more words, printed beside each scenario the host cannot run
 * @param {() => boolean} check answers whether this host has the need
 * @returns {NeedDeclaration}
 */
function need(name, explanation, check) {
  const { place, via } = needSiteOfCall();
  if (typeof name !== 'string' || !NEED_NAME.test(name)) refuse('invalid-need-name', place, { name, via });
  if (explanation !== undefined && typeof explanation !== 'string') {
    refuse('malformed-needs', place, { what: 'explanation', name, via });
  }
  const words = (explanation ?? '').split(/\s+/).filter((w) => w !== '');
  if (words.length < 2) refuse('unexplained-need', place, { name, word: words[0] ?? null, via });
  if (typeof check !== 'function') refuse('malformed-needs', place, { what: 'no-check', name, via });
  /** @type {any} */
  let answer;
  try {
    answer = check();
  } catch (e) {
    /** @type {string} */
    let text;
    try { text = e instanceof Error ? `${e.name}: ${e.message}` : String(e); } catch { text = 'a value that cannot be written as text'; }
    refuse('undecided-need', place, { name, raised: oneLine(text), via });
  }
  if (answer !== true && answer !== false) {
    // A promise is not an answer; its own failure is not a second report.
    const thenable = answer !== null && (typeof answer === 'object' || typeof answer === 'function') && typeof answer.then === 'function';
    if (thenable) { try { answer.then(undefined, () => {}); } catch { /* not a real promise */ } }
    refuse('undecided-need', place, { name, answered: thenable ? 'a promise' : shown(answer), via });
  }
  const source = realSourceOf(check);
  const prior = needRegistry.get(name);
  // The file that declares: the caller of a helper when there is one (second read, F3.2: two test files that
  // share one helper are two files, not one).
  const file = via ? via.from.file : place ? place.file : null;
  // D146, D50 (review of unit 12, F1): a need has one declaration in a process. A second
  // declaration is the same one only when its explanation, its check's source AND its
  // answer agree (a factory, a loop, a module loaded twice). Different text or a different
  // answer is refused, in one file as in two. DECIDED IN THE FIX ROUND: the one exemption is
  // a declaration from a LATER load of the same file (vitest without isolation, a watch-mode
  // re-run: an edited module declares its need anew), told from a second call in one load by
  // the turn of the event loop: the first load's calls all happen before it yields.
  const turn = loadTurn();
  if (prior && (prior.explanation !== explanation || prior.source !== source || prior.answer !== answer)
    && !(prior.file !== null && prior.file === file && prior.turn !== turn)) {
    refuse('duplicate-need', place, { name, first: prior.place, via });
  }
  needRegistry.set(name, { explanation, source, answer, file, place, turn });
  return Object.freeze({ [NEED_BRAND]: true, name, explanation, check, answer, place, via });
}

/**
 * The options `needs` and `everyNeedMet` of one runFeatures call, judged at
 * load: the declarations by name, the same need twice in one list refused,
 * and a wrong value refused rather than taken for "no needs" (A3, A4). Stage
 * one reads `everyNeedMet` and does nothing more with it.
 * @param {any} opts @param {Place | null} where the line that called runFeatures
 * @returns {Map<string, any>}
 */
function readNeedOptions(opts, where) {
  /** @type {Map<string, any>} */
  const declared = new Map();
  if (opts.everyNeedMet !== undefined && opts.everyNeedMet !== true) {
    refuse('malformed-needs', where, { what: 'every', got: opts.everyNeedMet });
  }
  if (opts.needs === undefined) return declared;
  if (!Array.isArray(opts.needs)) refuse('malformed-needs', where, { what: 'needs', got: opts.needs });
  for (const d of opts.needs) {
    const ok = d !== null && typeof d === 'object' && d[NEED_BRAND] === true && typeof d.name === 'string'
      && typeof d.explanation === 'string' && typeof d.check === 'function';
    if (!ok) refuse('malformed-needs', where, { what: 'needs', got: d });
    const first = declared.get(d.name);
    if (first) refuse('duplicate-need', d.place, { name: d.name, first: first.place, via: d.via });
    declared.set(d.name, d);
  }
  return declared;
}

/**
 * The names of the needs the tags of these parsed features carry.
 * @param {{ parsed: any }[]} features @returns {Set<string>}
 */
function usedNeedNames(features) {
  return new Set(features.flatMap((f) => (f.parsed.tagLines ?? f.parsed.scenarios.flatMap((/** @type {any} */ sc) => sc.tags.map((/** @type {string} */ tag) => ({ tag }))))
    .map((/** @type {{ tag: string }} */ t) => NEED_TAG.exec(t.tag)?.[1])).filter((n) => typeof n === 'string'));
}

/**
 * The declarations, in tag order and each once, that a scenario's tags name and
 * whose check answered no on this host (D49: every lacking need is named).
 * @param {string[]} tags @param {Map<string, any>} declared
 * @returns {NeedDeclaration[]}
 */
function needsLacking(tags, declared) {
  /** @type {NeedDeclaration[]} */
  const out = [];
  for (const tag of tags) {
    const m = NEED_TAG.exec(tag);
    const d = m && declared.get(m[1]);
    if (d && d.answer === false && !out.includes(d)) out.push(d);
  }
  return out;
}

/**
 * The need tags of a parsed feature against the declarations known to the call
 * (A3): a tag naming a need that is not declared is `undeclared-need`, and a
 * tag that is nearly the tag of a DECLARED need is `near-miss-need-tag` (the
 * parser's parts 4 and 5, which need the declarations): `@need-<n>` or
 * `@needs-<n>`, and `@<word>:<n>` with a word other than `needs`. DECIDED IN
 * THE BUILD: the prefix of part 4 is matched in lowercase only, as part A2
 * words it (for review). Judged on every tag, in file order; the first fault
 * is the refusal (D61). A parsed feature a caller built by hand has no
 * `tagLines`: the tags of its scenarios are read, at the scenario's line.
 * @param {ParsedFeature} parsed @param {Map<string, any>} declared @param {string} dir
 */
function judgeNeedTags(parsed, declared, dir) {
  const lines = parsed.tagLines
    ?? parsed.scenarios.flatMap((sc) => sc.tags.map((tag) => ({ tag, line: sc.line })));
  const seen = new Set();
  for (const { tag, line } of lines) {
    const key = `${line}\u0000${tag}`;
    if (seen.has(key)) continue;
    seen.add(key);
    let m;
    if (((m = /^@needs?-(.+)$/.exec(tag)) && declared.has(m[1]))
      || ((m = /^@([^:]+):(.+)$/.exec(tag)) && m[1] !== 'needs' && declared.has(m[2]))) {
      refuse('near-miss-need-tag', featurePlace(parsed.file, line), { tag });
    }
    if ((m = NEED_TAG.exec(tag)) && !declared.has(m[1])) {
      refuse('undeclared-need', featurePlace(parsed.file, line), { name: m[1], dir });
    }
  }
}

// --- Run manifest -------------------------------------------------------------

/** @typedef {'passed' | 'failed' | 'skipped' | 'todo' | 'unbound' | 'unmet'} ManifestStatus */

// The account's first line: an in-band schema-version declaration, so the
// file explains itself on any machine with no other context. Version bumps
// ONLY on a change that would mislead a version-1 reader (a new status value
// is not one; a changed row shape or sort order is). Format-named, not
// tool-named — gherkin-cargo-test writes byte-identical accounts.
const MANIFEST_VERSION_LINE = JSON.stringify({ 'run-manifest': 1 });

/**
 * Compare two strings by Unicode CODE POINT — the manifest's sort order. JS
 * string comparison is UTF-16 code-unit order, which disagrees with
 * code-point order for astral characters (an emoji sorts before U+FF3A by
 * code unit, after it by code point). Rust's str ordering IS code-point
 * order, so the byte-parity contract with the cargo sibling pins code
 * points. Lone surrogates (not producible from a UTF-8 feature file) still
 * compare deterministically.
 * @param {string} a @param {string} b @returns {number}
 */
function compareCodePoints(a, b) {
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const ca = /** @type {number} */ (a.codePointAt(i));
    const cb = /** @type {number} */ (b.codePointAt(j));
    if (ca !== cb) return ca - cb;
    i += ca > 0xffff ? 2 : 1;
    j += cb > 0xffff ? 2 : 1;
  }
  return (a.length - i) - (b.length - j);
}

/**
 * The account's bytes: the schema declaration, then every row sorted by file,
 * title, status (code-point order), one fixed-key JSON object per line. The
 * ONE serializer — the single-call writer and the sharding reporter both call
 * it, so the two routes write the same bytes by construction.
 * @param {{ file: string, title: string, status: ManifestStatus }[]} rows
 * @returns {string}
 */
function manifestText(rows) {
  return MANIFEST_VERSION_LINE + '\n' + [...rows]
    .sort((a, b) => compareCodePoints(a.file, b.file)
      || compareCodePoints(a.title, b.title)
      || compareCodePoints(a.status, b.status))
    .map((r) => JSON.stringify({ file: r.file, title: r.title, status: r.status }) + '\n')
    .join('');
}

// --- Placing a manifest (D21, D62, D132) --------------------------------------
//
// A manifest is never written straight into its real place M (D62). The
// placing sequence, the one way every writer places (createManifestWriter and
// the vitest reporter):
//   1. M.pending, the pending file (part A5): the mark line (the runner's mark,
//      the run id, the SHA-256 of the rows), then the manifest's bytes. It is
//      written whole under a transient name and renamed over M.pending, so a
//      reader of M.pending also finds a whole file or none.
//   2. The manifest's bytes, written whole under the transient name and renamed
//      over M: a reader of M finds the whole old manifest or the whole new one.
//   3. M.pending is removed if it still carries this run's id; another run's
//      pending file is left to that run.
// The transient name is M.pending.<run id>: it begins with the pending file's
// name (part A5) and is this run's alone, so two runs at once never write one
// file. On Deno the run therefore needs write access to the manifest's
// folder, as part A7 says (a fixed transient name would let a grant name
// files, but two runs at once then collide on it: tried, and rejected).
// A kill between 1 and 3 leaves M.pending as the record of what that
// run saw (D132) until a later run replaces it; a kill inside a write leaves
// at most a transient file, which a later run clears (clearLeftovers). Nothing
// here removes, truncates or writes into M itself (D21): M changes only by
// the rename of a whole file over it.
// Unit 11 (the Bun check) splits the sequence: the run writes step 1 only
// (writePending) and the check moves it in (steps 2 and 3, placeFromPending).

const PENDING_SUFFIX = '.pending';
// Part A5, exactly: keys in this order, no spaces, a lowercase UUID v4.
const PENDING_MARK = /^\{"run-manifest-pending":1,"run":"([0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})","sha256":"[0-9a-f]{64}"\}\n/;
const RUN_ID_TEXT = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
// Both kinds of transient file begin with these bytes: the pending file's mark
// line and the manifest's version line.
const TRANSIENT_HEAD = '{"run-manifest';

/** The pending file of a manifest: its path with `.pending` added. @param {string} manifestPath */
function pendingPath(manifestPath) {
  return path.resolve(manifestPath) + PENDING_SUFFIX;
}

/**
 * The pending file's bytes for a manifest's text (part A5): the SHA-256 is of
 * the row lines only, every byte after the newline that ends the version line.
 * @param {string} text a manifestText @param {string} runId
 */
function pendingText(text, runId) {
  const rows = text.slice(text.indexOf('\n') + 1);
  const sha = crypto.createHash('sha256').update(rows, 'utf8').digest('hex');
  return `{"run-manifest-pending":1,"run":"${runId}","sha256":"${sha}"}\n${text}`;
}

/** The first bytes of a file (enough for the mark line). @param {string} file */
function fileHead(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(256);
    return buf.toString('utf8', 0, fs.readSync(fd, buf, 0, buf.length, 0));
  } finally { fs.closeSync(fd); }
}

/**
 * What sits under a manifest's pending name: nothing (null), the runner's
 * pending file (its run id), or something that is not the runner's ('foreign'):
 * a file without the mark line of part A5, a folder, a link (never followed),
 * or anything else. Only a regular file carrying the mark is the runner's.
 * @param {string} manifestPath
 * @param {<T>(call: () => T) => T} [held] how each of its two calls meets a held file; the removal, which has its
 *   own bound, looks with one try
 * @returns {null | 'foreign' | { run: string }}
 */
function pendingState(manifestPath, held = retryHeld) {
  const p = pendingPath(manifestPath);
  /** @type {fs.Stats} */
  let st;
  try { st = held(() => fs.lstatSync(p)); } catch (e) {
    if (/** @type {any} */ (e)?.code === 'ENOENT') return null;
    throw e;
  }
  if (!st.isFile()) return 'foreign';
  let head;
  try { head = held(() => fileHead(p)); } catch (e) {
    // Another run removed its pending file between the lstat and the open (two
    // runs at once): there is none now.
    if (/** @type {any} */ (e)?.code === 'ENOENT') return null;
    throw e;
  }
  const mark = PENDING_MARK.exec(head);
  return mark ? { run: mark[1] } : 'foreign';
}

/**
 * D132: refuse a run whose manifest's pending name holds a file that is not
 * the runner's. The refusal names the file and touches nothing.
 * @param {string} manifestPath @param {string} [from] the folder of the runFeatures call (D193)
 */
function refuseForeignPending(manifestPath, from) {
  if (pendingState(manifestPath) === 'foreign') refuse('foreign-pending-file', { file: pendingPath(manifestPath), from }, null);
}

/**
 * D172: a short-lived file of an earlier run is cleared only when it is more than this old, since a younger one may
 * belong to another run that is placing at this moment. The age is the distance between the file's modified time and
 * the clock, so that a file dated far ahead of the clock counts as old too. One number, no option.
 */
const LEFTOVER_AGE_MS = 60000;

// Two readings of the clock, both taken when the runner loads, as the real timers are: a step that fakes the date
// (and leaves it) must not open the gate on another run's file. `Date.now` kept here is still moved by Bun's
// setSystemTime, which `performance` is not. A file is old only when both readings say so. LIMIT: Bun's
// jest.useFakeTimers, left in place and moved more than 60 s, moves both.
const wallNow = Date.now;
const steadyNow = ((now, origin) => () => origin + now())(performance.now.bind(performance), performance.timeOrigin);

/** @param {number} mtimeMs @param {number} wall @param {number} steady the two readings */
function isOldLeftover(mtimeMs, wall, steady) {
  return Math.min(Math.abs(wall - mtimeMs), Math.abs(steady - mtimeMs)) > LEFTOVER_AGE_MS;
}

/**
 * Clear the transient files an earlier run of this manifest left (D91, D132, D172):
 * a name that is the pending file's name, a dot and a run id, holding a
 * regular file whose bytes are empty or begin as the runner's transient files
 * begin. Any other file, the pending file itself included, is left as it is.
 * DECIDED IN THE BUILD: what counts as the runner's own leftover (part B2,
 * question 5): the name and the first bytes together, so that a file the
 * runner cut short while writing it is still recognised.
 * On Windows a candidate another program holds (the codes of D173) is left for
 * a later run: no retry, no red.
 * @param {string} manifestPath
 */
function clearLeftovers(manifestPath) {
  const p = pendingPath(manifestPath);
  const dir = path.dirname(p);
  const own = new RegExp(`^${path.basename(p).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.${RUN_ID_TEXT}$`);
  for (const name of fs.readdirSync(dir)) {
    if (!own.test(name)) continue;
    const file = path.join(dir, name);
    try {
      const st = fs.lstatSync(file);
      if (!st.isFile() || !isOldLeftover(st.mtimeMs, wallNow(), steadyNow())) continue;
      const head = fileHead(file).slice(0, TRANSIENT_HEAD.length);
      if (TRANSIENT_HEAD.startsWith(head)) fs.unlinkSync(file);
    } catch (e) {
      // Another run cleared it first (two runs at once), or (D173, Windows) something holds it now.
      if (/** @type {any} */ (e)?.code !== 'ENOENT' && !isHeldByAnother(e)) throw e;
    }
  }
}

/**
 * Unit 31 and 32 (D171, amended by D173). On Windows a call on a file that two runs of one project share fails with
 * EPERM, EBUSY or EACCES while another process holds it or replaces it in the same instant, so a correct run could
 * end red because another run ended at the same moment. Such a call (the rename that places a file, the removal of a
 * run's own pending file, the look at the pending file and at the manifest's real place) is tried again for a bounded
 * time, with a doubling wait; each call has its own bound. DECIDED IN THE BUILD, for the owner's review: the bound is
 * about 2 s of waiting and the first wait 10 ms (the convention, graceful-fs, waits up to 60 s; a runner that is
 * ending should not hang that long). Only where the platform is win32: elsewhere these codes mean a true permission
 * fault and a retry only delays a loud error. Any other code is thrown at once everywhere.
 */
const HELD_CODES = Object.freeze(['EPERM', 'EBUSY', 'EACCES']);
const HELD_FIRST_WAIT_MS = 10;
const HELD_BOUND_MS = 2000;

/** Is this Windows' answer for a file another process holds? @param {unknown} e */
function isHeldByAnother(e) {
  return process.platform === 'win32' && HELD_CODES.includes(/** @type {any} */ (e)?.code);
}

/** A wait that blocks this thread and spins nothing: the placing runs when the process ends. @param {number} ms */
function sleepSync(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * One call on a shared file, tried again while it is held. When the time is spent the last error is thrown.
 * @template T @param {() => T} call @returns {T}
 */
function retryHeld(call) {
  // The bound is the sum of the waits asked for, read on no clock: the wall clock can step back, and a step's fake
  // timers can stop `performance.now` too, and the wait then had no end.
  let waited = 0;
  let wait = HELD_FIRST_WAIT_MS;
  for (;;) {
    try {
      return call();
    } catch (e) {
      const left = HELD_BOUND_MS - waited;
      if (!isHeldByAnother(e) || left <= 0) throw e;
      sleepSync(Math.min(wait, left));
      waited += Math.min(wait, left);
      wait *= 2;
    }
  }
}

/** The one rename of a file written whole onto its final name. @param {string} from @param {string} to */
function renameWhole(from, to) {
  retryHeld(() => fs.renameSync(from, to));
}

/**
 * Write `text` whole under the run's transient name and rename it over
 * `target`. The transient file is removed when the write or the rename fails;
 * where the rename and that removal both fail, the rename's error is thrown.
 * @param {string} target @param {string} text @param {string} transient
 * @param {boolean} [look] read the transient file back: it must hold `text`
 */
function writeWhole(target, text, transient, look = false) {
  try {
    fs.writeFileSync(transient, text, { flag: 'wx' });
    // Unit 37 (E10): a step that replaced the file functions and left them made a placing that wrote nothing look done.
    // Asked for the manifest itself only (first review, fix round): the pending record is written inside the last test,
    // where a fake that an end hook takes away again is still on, and the manifest is written afresh after it.
    if (look) {
      // Two reasons (closing steps): a read that fails keeps the file system's code, since a step's writers that write
      // nothing and another program that removed the file look alike. The words are open until the final release.
      let held;
      try { held = ownReadFile(transient, 'utf8'); } catch (e) {
        const why = /** @type {any} */ (e)?.code ?? /** @type {any} */ (e)?.message;
        throw new Error(`the file that was written could not be read back (${why}); a step may have replaced a function of fs, or another program removed the file`);
      }
      if (held !== text) throw new Error('the file does not hold what was written; a step may have replaced a function of fs');
    }
  } catch (e) {
    // EEXIST: the name holds a file this call did not create (the caller
    // chose the run id): it is not ours to remove (second read, claim 11).
    if (/** @type {any} */ (e)?.code !== 'EEXIST') fs.rmSync(transient, { force: true });
    throw e;
  }
  try {
    renameWhole(transient, target);
  } catch (e) {
    // D173: the rename's error is the one raised. A short-lived file that cannot be removed either stays, and a later
    // run clears it (D172). NARROWEST, for review: the clean-up after a failed write, above, is as it was.
    try { fs.rmSync(transient, { force: true }); } catch { /* the rename's error says what is wrong */ }
    throw e;
  }
}

/**
 * The real place of a manifest. DECIDED IN THE BUILD (part B2, question 3):
 * a manifest path that is a symbolic link is placed at the link's target, as
 * the straight write of 0.12.1 did, and the link is kept; the pending and
 * transient files then sit beside the target, so the rename never crosses a
 * file system. A link whose target is not there yet is followed too, as that
 * straight write followed it: the manifest is placed where the link points
 * (fix round after the first review, its F4). D173: following the link is part
 * of the look at the real place, so each call here is tried again while held.
 * @param {string} manifestPath
 * @returns {string}
 */
function realManifestPath(manifestPath) {
  const m = path.resolve(manifestPath);
  try {
    if (!retryHeld(() => fs.lstatSync(m)).isSymbolicLink()) return m;
  } catch (e) {
    if (/** @type {any} */ (e)?.code === 'ENOENT') return m;
    throw e;
  }
  try { return retryHeld(() => fs.realpathSync(m)); } catch (e) {
    if (/** @type {any} */ (e)?.code !== 'ENOENT') throw e;
  }
  // A dangling link: its target, read as the system reads a relative target
  // (from the link's own folder); a chain of links is followed the same way.
  const folder = retryHeld(() => fs.realpathSync(path.dirname(m)));
  return realManifestPath(path.resolve(folder, retryHeld(() => fs.readlinkSync(m))));
}

/**
 * The error of a manifest that could not be written or placed, under its name. `refusal`: the vitest reporter prints
 * such a message as it is. Neither property is enumerable, so that no runtime prints it beside the message.
 * @param {Place} at how the line names the manifest @param {{ reason: string, placed?: boolean }} detail
 */
function placingError(at, detail) {
  return Object.defineProperties(new Error(refusalText('manifest-placing-failed', at, detail)),
    { refusal: { value: true }, placingDetail: { value: detail } });
}

/**
 * D194: the last test of a call failed by itself and the manifest could not be written: the test's own failure keeps
 * its report, so the line of the placing is printed beside it, not thrown. NARROWEST CHOICE: only a failed placing
 * (it carries `placingDetail`) is printed; any other error dropped here stays dropped (see the hand-over of unit 35).
 * @param {unknown} e
 */
function sayPlacingBeside(e) {
  if (/** @type {any} */ (e)?.placingDetail) console.error(`gherkin-node-test: ${/** @type {Error} */ (e).message}`);
}

/**
 * D194: a step of the placing made while the run is on. What the file system throws is raised under the name; a
 * refusal, or an error that has the name already, is passed on as it is.
 * @template T @param {Place} at @param {() => T} step @returns {T}
 */
function namedPlacing(at, step) {
  try { return step(); } catch (e) {
    if (e instanceof Error && (refusalNames.has(e) || /** @type {any} */ (e).refusal)) throw e;
    throw placingError(at, placingFailure(e));
  }
}

/**
 * Step 1 of the placing sequence: the pending file, whole. Refuses first if
 * the pending name holds a file that is not the runner's (D132).
 * @param {string} m the real place @param {string} text @param {string} runId
 * @param {(m: string) => void} onForeign refuses, by throwing
 */
function writePending(m, text, runId, onForeign) {
  if (pendingState(m) === 'foreign') onForeign(m);
  clearLeftovers(m);
  writeWhole(pendingPath(m), pendingText(text, runId), `${pendingPath(m)}.${runId}`);
}

/**
 * Remove the pending file if it still carries this run's id; another run's is left to that run. D173: on Windows the
 * removal is tried again while the file is held. The first look has its own bounds, so that a held look does not
 * spend the removal's. The look is made again at each try of the removal (a held file there is a refused try), so
 * that a pending file a later run put there during a wait is not the one removed. The look and the unlink are two
 * steps: a rename that falls between them is not seen. What is thrown says in `unseen` whether it was a look that
 * failed, or the removal (D194).
 * @param {string} m the real place @param {string} runId
 */
function removeOwnPending(m, runId) {
  /** @param {ReturnType<typeof pendingState>} s */
  const own = (s) => s !== null && s !== 'foreign' && s.run === runId;
  let looked = false;
  try {
    if (!own(pendingState(m))) return;
    retryHeld(() => {
      looked = false;
      const mine = own(pendingState(m, (call) => call()));
      looked = true;
      if (mine) fs.unlinkSync(pendingPath(m));
    });
  } catch (e) {
    // Another run replaced and removed it in between (two runs at once).
    if (/** @type {any} */ (e)?.code !== 'ENOENT') throw Object.assign(/** @type {Error} */ (e), { unseen: !looked });
  }
}

/**
 * Steps 2 and 3: the manifest's bytes moved into the real place, then this
 * run's pending file removed. D173: a failure after the move says so (the
 * manifest is placed), under `manifest-placing-failed`: the thrown error's
 * message is that line, and `placingFailure` gives a caller that prints its own
 * place the parts of it.
 * @param {string} m the real place @param {string} text @param {string} runId
 * @param {Place} [at] how a line names the manifest
 */
function placeFromPending(m, text, runId, at = featurePlace(m)) {
  writeWhole(m, text, `${pendingPath(m)}.${runId}`, true);
  try {
    removeOwnPending(m, runId);
  } catch (e) {
    // D193, D194: the pending file is named where it stands (beside the file a link leads to), from the folder of the call.
    const prefix = /** @type {any} */ (e)?.unseen ? PENDING_CANNOT_LOOK : PENDING_CANNOT_REMOVE;
    throw placingError(at, { reason: `${prefix}${placeText({ file: pendingPath(m), from: at.from })}: ${failureFirstLine(e)}`, placed: true });
  }
}

/** The detail of `manifest-placing-failed` for what a placing threw. @param {unknown} e @returns {{ reason: string, placed?: boolean }} */
function placingFailure(e) {
  return /** @type {any} */ (e)?.placingDetail ?? { reason: failureFirstLine(e) };
}

/**
 * Place a manifest by the whole sequence. The run id is a fresh UUID v4 for
 * each placing.
 * DECIDED IN THE BUILD: "the id of its run" is one id per placing (one per
 * recorder or reporter judgement); nothing before unit 11 hands a run id in.
 * @param {string} manifestPath @param {string} text a manifestText
 * @param {(m: string) => void} [onForeign] refuses, by throwing; the default
 *   raises the named refusal through the frame
 * @param {() => boolean} [withhold] asked when the pending file is written; true: it stays, and nothing is moved in
 * @param {string} [from] the folder of the runFeatures call (D193)
 */
function placeManifest(manifestPath, text, onForeign = refuseForeignPending, withhold = () => false, from = undefined) {
  const at = { file: path.resolve(manifestPath), from };
  namedPlacing(at, () => {
    const m = realManifestPath(manifestPath);
    const runId = crypto.randomUUID();
    writePending(m, text, runId, onForeign);
    if (!withhold()) placeFromPending(m, text, runId, at);
  });
}

// --- The Bun check, as the runner sees it (D82, D130, D131; unit 11) ---------
//
// On Bun the runner cannot see a failure that did not come through a step
// (D26), so a full run that asked for a manifest never places it itself: it
// writes the pending file (step 1 of the placing sequence) with the run id of
// the check that started it, and the check (bun-check.js, the command
// gnt-bun-test) moves it in after Bun has ended, when Bun's exit code and its
// report agree with it (steps 2 and 3, placeFromPending). A full run on Bun
// that no check started is red with `no-bun-check` and places nothing (D130).
//
// How the runner knows that a check started this process (part B1,
// question 1). The check sets GNT_BUN_RUN=<run id>:<run folder> for the Bun it
// starts AND passes that Bun `--preload=<run folder>/run.preload.js`, a file it
// wrote. That preload leaves a mark in this realm (BUN_CHECK_MARK): the value
// it was given and whether GNT_BUN_RUN held exactly that value when it ran.
// The runner accepts the run when the mark is there, says so, its value is
// well formed and the run folder still exists. A nested `bun test` (one a test
// of the run starts; this repository's own subprocess tests, D109) inherits
// the variable but not the command line, so it carries no mark and adopts
// nothing. Measured on Bun 1.4.4 (the hand-over of unit 11): a rule by process
// id fails under --parallel, where a worker's parent is Bun's coordinator,
// which runs no preload and whose own parent a worker cannot read on every
// system; and a preload that deletes the variable does not reach the
// children Bun.spawn starts, which take the environment Bun itself started with.
const BUN_RUN_ENV = 'GNT_BUN_RUN';
const BUN_CHECK_MARK = Symbol.for('gherkin-node-test.bun-check');

/**
 * Was this process started by a Bun check that is still running? `set`: the
 * variable is set now (it chooses the wording of `no-bun-check`).
 * @returns {{ accepted: { run: string, folder: string, partial: boolean } | null, set: boolean }}
 */
function bunCheckRun() {
  const now = process.env[BUN_RUN_ENV];
  const set = typeof now === 'string' && now !== '';
  const mark = /** @type {any} */ (globalThis)[BUN_CHECK_MARK];
  if (!mark || mark.announced !== true || typeof mark.value !== 'string') return { accepted: null, set };
  const colon = mark.value.indexOf(':');
  const run = mark.value.slice(0, colon);
  const folder = mark.value.slice(colon + 1);
  // Part B1, question 3: an id that is not a lowercase UUID v4, or a folder
  // that is not an absolute path to a run folder that exists, names no check.
  if (colon < 0 || !new RegExp(`^${RUN_ID_TEXT}$`).test(run) || !path.isAbsolute(folder)) return { accepted: null, set };
  try {
    if (!fs.statSync(path.join(folder, 'claims')).isDirectory()) return { accepted: null, set };
  } catch { return { accepted: null, set }; }
  return { accepted: { run, folder, partial: mark.partial === true }, set };
}

/**
 * The message Bun's report will show for a failure the runner saw, or null
 * where the runner cannot tell it in advance (the first review's F1: the
 * check compares it with the failure Bun's report pins on the test).
 * Measured on Bun 1.4.4 (fix round): Bun's <failure message> is an Error's
 * message as is, with tabs and line ends (also a 20,000-character one, node's
 * assert and bun:test's expect); it drops other control characters, replaces
 * a lone surrogate, writes no message for an empty one, gives an
 * AggregateError its first error's message, and writes String(value) or
 * nothing for a thrown value that is not an Error.
 * DECIDED IN THE FIX ROUND (unit 11): those other cases are null, and the
 * check then cannot tell the failures apart (a declared limit, beside A8's).
 * @param {unknown} e @returns {string | null}
 */
function bunFailureMessage(e) {
  if (!(e instanceof Error) || e instanceof AggregateError) return null;
  const m = e.message;
  // The second read's F1-1: an empty message is one Bun shows as none; it is
  // recorded as '' (a known message), not as the null of "cannot tell".
  if (typeof m !== 'string') return null;
  if (m === '') return '';
  // A lone surrogate, or a control character other than a tab or a line end.
  return /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\ufffe\uffff]/.test(m)
    ? null : m;
}

/** The file name of a claim: one test file's one manifest. @param {string} testFile @param {string} manifest */
function bunClaimId(testFile, manifest) {
  return crypto.createHash('sha256').update(`${testFile}\u0000${manifest}`).digest('hex').slice(0, 32);
}

/**
 * Write a JSON record into the check's run folder, whole: a transient name
 * the check never reads (it reads `*.json`), then a rename.
 * @param {string} file @param {object} body
 */
function writeRunRecord(file, body) {
  const transient = `${file}.${crypto.randomUUID()}`;
  fs.writeFileSync(transient, JSON.stringify(body), { flag: 'wx' });
  renameWhole(transient, file);
}

/**
 * The recorder behind runFeatures' `manifest` option: a written account of
 * what ran — every registered scenario as one `{file, title, status}` row —
 * so a downstream reader can notice what DIDN'T run. A feature file absent
 * from the runner is absent from every manifest, and that absence is
 * detectable by joining manifests against the feature-file tree; test results
 * alone can never show it. Rows are scenarios only (path + title is the whole
 * identity scheme — rename resolution is a reader's competence, not this
 * file's); guard tests have no feature-file identity and fail the run
 * loudly on their own channel, so they are not rows.
 *
 * Reporter-shaped, deliberately: it observes outcomes and writes bytes; it
 * never gates a test, never reads a previous manifest, never alters what
 * registers — the runner stays stateless.
 *
 * Determinism rules, so a committed manifest's bytes change only when results
 * change:
 *  - No timestamps, no durations — volatile fields churn git for nothing;
 *    dating comes from the commit that touches the file.
 *  - Rows sort by file, then title, then status (code-point order) and
 *    serialize as NDJSON with fixed key order; `file` is recorded RELATIVE to
 *    the manifest file's own directory and `\` normalizes to `/`, so the same
 *    run writes the same bytes on every platform, at every checkout path, and
 *    however the caller spelled the feature dir — an absolute `dir` argument
 *    must not leak machine paths into committed bytes.
 *  - @skip / unbound are recorded at REGISTRATION, never from body
 *    execution: those bodies run nowhere or inconsistently (the runtimes
 *    disagree about todo-mode bodies — node always executes them, bun only
 *    under --todo, Deno never). @todo records from EXECUTION since the
 *    inversion made its body run everywhere: 'todo' while the declared debt
 *    still fails, 'failed' when the tag has gone stale — a red run's
 *    account must explain the red (ratified 2026-08-03). Plain bound
 *    scenarios record passed or failed.
 *  - The file is written exactly ONCE, when every expected outcome has been
 *    recorded. A filtered (--test-name-pattern / -t / --filter), bailed, or
 *    crashed run never writes — a partial account must not overwrite a full
 *    one. A write failure (missing directory, missing Deno --allow-write) is
 *    loud: it throws from the last scenario's body — unless that scenario
 *    itself failed, in which case its own failure outranks the write failure
 *    (executeSteps' cleanup precedence), and the next full run stays loud.
 *  - The FIRST LINE is the in-band schema declaration (`{"run-manifest":1}`)
 *    — see MANIFEST_VERSION_LINE for the versioning rule. Zero rows write
 *    the declaration line alone (unreachable from the public path: an empty
 *    feature directory is refused before a recorder exists, and every
 *    parsed file carries at least one scenario).
 *  - A RE-INVOKED scenario body is refused loudly, the @only doctrine one
 *    level up. vitest's retry and repeats both re-run the same registered
 *    body, and they assign OPPOSITE verdicts to the same observed sequence
 *    (fail-then-pass is a pass under retry, a fail under repeats) — from
 *    inside the body the two modes are indistinguishable, so no recording
 *    rule can be honest in both. The second invocation throws a named error
 *    (failing the run on every runtime) and poisons the recorder: nothing
 *    further is written. A run without failures never triggers retry, so
 *    deterministic suites never see the refusal; bun's --rerun-each re-runs
 *    whole files (fresh recorder per run) and is naturally immune.
 * A shard (runFeatures with `only`) passes a `sink`: the same "every outcome
 * recorded, never poisoned" rule decides WHEN it fires, but it receives the
 * rows instead of the file being written — the reporter merges the shards'
 * rows and writes the one account.
 * @param {string} manifestPath null (cast at the one call that passes it, D162: a call that asked for no manifest) makes the writer a judge that writes nothing
 * @param {(rows: { file: string, title: string, status: ManifestStatus }[], red: boolean, allUnmet: boolean) => void} [sink]
 *   `red`: a check of the call failed (D185): the reporter judges the manifest by it. `allUnmet`: nothing runnable is
 *   registered and a scenario is unmet (D165)
 * @param {(wrapped: string[], recorded: string[]) => void} [onProgress] called at the end
 *   of registration and after every recorded outcome: which scenario tests the
 *   writer wraps and which of them have an outcome (a shard writes this as an
 *   incomplete-part record; it is never a source of manifest rows)
 * @param {() => void} [onPoison] called once when a body is re-invoked: a shard
 *   uses it to withdraw the part it already wrote (retry re-runs a failed
 *   last scenario AFTER its outcome was recorded and the part written)
 * @param {(fn: () => any) => void} [endOfFile] the host runner's end-of-file
 *   hook (vitest's afterAll, handed in by the vitest entry): when given, the
 *   manifest is placed there and nowhere earlier, so that a retry or repeat
 *   that runs a body again first poisons the recorder (D30)
 * @param {Set<object>} [owners] the step registries of this call: on every
 *   runtime where the call places its own manifest (Node and Deno at the end
 *   of the process, Bun through the check, vitest at the end of the file), a
 *   refusal recorded in the recorder's life withholds its manifest only when
 *   one of them raised it, or none did and it was carried from a worker
 *   (D152; Bun and vitest since unit 29c; a whole call under the vitest
 *   reporter, whose part is then handed over, since unit 29e)
 * @param {{ check: ReturnType<typeof bunCheckRun>, claimId: string } | null} [bun] unit 11: a call
 *   run on Bun, whatever runner is bound (D164, unit 18). The manifest is never placed here: with a check
 *   that started the run, the pending file is written for the check to place;
 *   without one, a full run is refused (`no-bun-check`, D130).
 * @param {(() => void) | null} [onFileSkip] second read of unit 13b, 3.1: on Bun, through the check, a call that asked for no
 *   manifest (so it has no claim) tells the check, when its test file skipped scenarios, so that its failing end hook is
 *   not read as stray work of another file
 * @param {string} folder the call's feature folder, resolved at the call (D174): where every feature file the writer
 *   is told of lies, so that no row or place is resolved later against a working folder a step changed
 * @param {string} from the working folder of the runFeatures call, which every line that names the manifest prints
 *   from (D193)
 */
function createManifestWriter(manifestPath, sink, onPoison, onProgress, endOfFile, owners, bun = null, onFileSkip = null, folder = '.', from = '.') {
  /** The manifest, as it was asked for; used only where the call asked for one. @type {Place} */
  const asked = { file: manifestPath, from };
  /** @param {string} m the real place */
  const onForeign = (m) => refuseForeignPending(m, from);
  /** @type {{ file: string, title: string, status: ManifestStatus }[]} */
  const rows = [];
  let pending = 0;        // wrapped scenario bodies not yet resolved
  let registered = false; // set by done() once every row source is known
  let poisoned = false;   // a body was re-invoked; the account is unreliable
  let checks = 0;         // the call's own check tests not yet run (see check())
  // D21: a refused run leaves the older manifest exactly as it is. Every
  // refusal recorded in this process after the recorder was made (one a
  // step's code caught included: unit 4's hand-off) withholds the manifest;
  // the refusal's own line is the reason the run gives (D134).
  // DECIDED IN THE BUILD: the window is this recorder's life, so a refusal
  // another test file raised earlier in a shared process (Bun, vitest without
  // isolation) does not withhold this call's manifest. Entries the shard loop
  // removes from the record (refusals of files a shard does not run) are
  // removed at load, from above this mark.
  const refusalMark = refusalsRaised.length;
  // D152 (fix round after the first review of unit 9b, F1): a manifest
  // answers for its own call. Where the placing is at the end of the process
  // (atExit, below), the scenarios of other test files of a shared process
  // (node --test --test-isolation=none) run inside this recorder's life and
  // after it, so there a refusal withholds this manifest only when a
  // registry of this call raised it (a definition too late, from a step or
  // an end hook, D21; a lookup refusal in one of its scenarios).
  // DECIDED IN THE FIX ROUND: a refusal no registry raised (a feature file's,
  // a foreign pending file) is never this call's in that window: this
  // call's own are raised before its recorder exists, or by its own writer,
  // which then throws and places nothing.
  // The owner's ruling of 2026-12-06 (unit 29c): the runtimes are brought as
  // close as they can be, so the same rule holds wherever a call places its
  // own manifest: Bun through the check and vitest's end-of-file placing ask
  // it too. The call that passes `owners` is a whole runFeatures call with a
  // manifest: with no reporter, and since unit 29e under the vitest reporter
  // too, where it hands its part over. A shard passes no owners: it keeps the
  // window above, and the reporter judges the run (D152).
  // What keeps a run red when a refusal of another registry no longer
  // withholds: its own guard (armRefusalGuards) or the failing test that
  // showed it (the hand-over of unit 29c goes through every kind).
  /** @param {{ owner: object | null, unowned?: boolean }} e */
  const counts = (e) => !owners || e.unowned === true || (e.owner !== null && owners.has(e.owner));
  /**
   * D185: is this call's own account red? A check of the runner's own of this call failed. (A failed scenario has a
   * `failed` row, and what else turns a run red withholds the manifest by itself.)
   */
  const redCheck = () => Object.values(checkOutcomes).includes('failed');
  const redAlone = (/** @type {Place} */ at) => withheldAsRed(redCheck(), rows.map((r) => r.status), at);
  /** @param {number} from */
  const refusedSince = (from) => refusalsRaised.slice(from).some(counts);
  /** @type {string[]} */
  const wrapped = [];     // test titles of every wrapped scenario body
  /** @type {string[]} */
  const recorded = [];    // ... of those whose outcome has been recorded
  // Unit 13 (D39, D110): where each wrapped scenario is in its feature file, and which bodies have begun and not
  // ended (a process that ends inside one is the early exit, not a skip).
  /** @type {Record<string, { file: string, line: number }>} */
  const scenarioPlaces = {};
  /** @type {Set<string>} */
  const inflight = new Set();
  /** @type {string | null} */
  let firstFailed = null; // test title of the first scenario recorded as failed (unit 33: the words of the early-exit line)
  // D176 (unit 33, second read): the `all-unmet` check of installFilterGuard is a check of the runner's own that no
  // count of this recorder holds. NARROWEST CHOICE: it counts until it has run, like the others (marked in the hand-over).
  let allUnmetPending = () => false;
  // D165 for a call with a sink, whose manifest the reporter places (unit 35, first review F1).
  let allUnmet = false;
  // Unit 36: as callStates' `shown`.
  let shownHere = false;
  // D162 (unit 13b): a call that asked for no manifest has the same counts and the same judge, and writes nothing: no
  // manifestPath, no pending file, no placing.
  const judgeOnly = manifestPath === null;
  const base = path.dirname(path.resolve(manifestPath ?? '.'));
  /** @param {string} f a feature file of the call's folder @returns {string} */
  const found = (f) => path.join(folder, path.basename(f));
  /** @param {string} f */
  const norm = (f) => path.relative(base, found(f)).split(path.sep).join('/');
  // D30: with an end-of-file hook, only the hook opens the placing.
  let atEnd = !endOfFile;
  if (!sink && !judgeOnly) manifestsPending.set(/** @type {string} */ (manifestPath), from);
  // Unit 10, vitest with the reporter: a pending timer judged at the end of
  // this test file withdraws the part handed over (see partWithdrawals).
  if (sink && onPoison) {
    partWithdrawals.add({ file: String(vitestWorker()?.filepath ?? ''), withdraw: () => {
      if (poisoned) return;
      poisoned = true;
      onPoison();
    } });
  }
  /** @type {Promise<void> | null} */
  let placing = null;
  /**
   * D39, D110: the scenarios the TEST FILE skipped: wrapped, no outcome, while every check of the call ran. A run that
   * is not whole is never judged here (D134: "is not touched by this"; first review, F1, F2): a name filter on Node
   * (read from the flags), a partial run under the Bun check (its mark), a process that ended by an explicit exit
   * (runIsNotWhole). A name filter on Deno is not readable: declared limit (hand-over).
   * D161 (unit 13b): unrun checks beside unrun scenarios are a test file's skip only for a call that asked for a manifest
   * and where the filter is readable (filterIsReadable); a call with no manifest keeps the older rule (every check ran),
   * because a stub runner that never runs a body is not a test file that skips (the in-process tests bind such stubs). Only on a call the process places
   * (Node, Bun, Deno): vitest's are the reporter's (see vitest-reporter.mjs, judgeFileSkips).
   * @returns {string[]} test titles
   */
  const skippedByFile = () => (!registered || (checks > 0 && (judgeOnly || !filterIsReadable())) || poisoned || inflight.size > 0 || runIsNotWhole() ? [] : wrapped.filter((t) => !recorded.includes(t)));
  // Unit 11: what the call's own checks did, by title (passed or failed), for
  // the Bun check: a check the runner saw pass that Bun's report shows failed
  // had work of another scenario fail while it ran.
  /** @type {Record<string, 'passed' | 'failed'>} */
  const checkOutcomes = {};
  // Unit 11, the first review's F1: the message of each failure the runner
  // saw (a scenario's or a check's), by test title, or null where Bun's
  // report cannot be told in advance (bunFailureMessage).
  /** @type {Record<string, string | null>} */
  const failureMessages = {};
  // Unit 11: the outcome record of this call for the Bun check is written once:
  // the pending file was written, or the runner withheld the manifest (and
  // said why), so the check does not call it a run that ended early.
  let bunSettled = false;
  const bunAccepted = bun?.check.accepted && !bun.check.accepted.partial ? bun.check.accepted : null;
  /** @param {object} body */
  const bunOutcome = (body) => {
    if (!bun || !bunAccepted || bunSettled) return;
    bunSettled = true;
    writeRunRecord(path.join(bunAccepted.folder, 'outcomes', `${bun.claimId}.json`), body);
  };
  const bunWithheld = () => {
    // DECIDED IN THE BUILD (unit 11): a record that cannot be written (the
    // check's folder is gone) is passed over: the reason the runner gives is
    // its own refusal, and the check reads a missing record as a test file
    // that wrote no pending file, which is red too.
    try { bunOutcome({ state: 'withheld' }); } catch { /* see above */ }
  };
  /**
   * Unit 29c (D134): on Bun, through the check, a manifest withheld for a refusal of this call says why in one line,
   * where no other line will. A refusal that no test showed has its guard's line (armRefusalGuards); one a failing
   * scenario or check of this call showed is in Bun's own print of that failure. What is left: every refusal that
   * counts was shown by a test that did not fail the run (a stub run of a step, whose error the step caught), and no
   * scenario or check of this call failed. Bun then ends with 0 and the check ended red with no line (the first review
   * of unit 29, F1). DECIDED IN THE BUILD (unit 29c): no name of its own (names are the owner's, D116): the frame's
   * prefix and plain words, as the guard's own line. Only on Bun: on Node and Deno the same case places nothing and
   * ends green (a question for the owner, in the hand-over).
   */
  const sayRefusalWithheld = () => {
    if (!bunAccepted || bunSettled) return;
    const counted = refusalsRaised.slice(refusalMark).filter(counts);
    if (counted.length === 0 || counted.some((e) => !e.shown)) return;
    if (rows.some((r) => r.status === 'failed') || Object.values(checkOutcomes).includes('failed')) return;
    const shownPath = placeText(asked);
    console.error(`gherkin-node-test: the manifest ${shownPath} was withheld: a refusal of this runFeatures call was raised `
      + `during its run, and no failing scenario or check of this call had shown it when the manifest was judged: ${String(counted[0].err.message).split(/\r?\n/)[0]} `
      + 'The run is red: let the test that shows the refusal fail.');
  };
  // D151 (unit 9b): on Node and Deno, where the runner places the manifest
  // itself, it is placed when the process ends (placeAtEnd). At the last
  // outcome the pending file is written whole (step 1 of the sequence), so a
  // killed run leaves it as its record (D132) and a write error or a foreign
  // file still fails the last test there. Bun keeps its placing (unit 11's
  // check), vitest its end-of-file hook (D30), a shard or a reporter's whole
  // call its sink.
  const atExit = !sink && !endOfFile && !isBun && !(/** @type {any} */ (globalThis).__vitest_worker__);
  // The one exit listener does the placing: install it now, also for a call
  // whose scenarios a stub runs (no scenario of the runtime's own registers).
  if (atExit) installExitJudge();
  if (!sink && !endOfFile) {
    // D175, D176 (unit 33): what the exit judge reads of this call, from the record above (no second bookkeeping). Not in
    // a worker thread, whose exit ends the worker and not the run (F9). A call whose selection the runner cannot tell
    // (fix round, F1) says so (`shown`): it is judged for D18 and a failed check, not for a cut run (unit 36).
    if (!inWorkerThread) {
      const shown = isBun || isDeno || nodeShowsItsSelection();
      shownHere = shown;
      callStates.add(() => ({ shown, unrun: wrapped.length > recorded.length, unchecked: checks > 0 || allUnmetPending(), running: [...inflight].pop() ?? null, failed: firstFailed,
        failedCheck: Object.keys(checkOutcomes).find((t) => checkOutcomes[t] === 'failed') ?? null }));
    }
    // On Bun the exit judge is otherwise installed only by a scenario of Bun's own runner (runFeature): a call through
    // a bound runner in a run the check started is judged for an exit too, in a selected run as well (D178).
    if (isBun && bunCheckRun().accepted !== null) installExitJudge();
    const judge = () => {
      const titles = skippedByFile();
      // On Bun a run the check watches is complete as far as the runner goes: it says it was withheld, so the check
      // does not add its own "ended early" line (unit 11, bunOutcome).
      if (titles.length > 0) { bunWithheld(); try { onFileSkip?.(); } catch { /* the refusal printed is the runner's own */ } }
      return titles.map((t) => ({ scenario: t, place: scenarioPlaces[t] ? featurePlace(scenarioPlaces[t].file, scenarioPlaces[t].line) : null }));
    };
    if (isBun) {
      // Bun runs no exit listener at a natural end (unless the file used `node:test`: see bunEndHook) and runs every
      // test file in one process: each call is judged at the end of its own file, by a failing end hook (as the filter guard does), the lines printed first.
      // THE GATE OF UNIT 13: outside `bun test` (a runner bound in a plain Bun program, as this repository's child runs
      // are) bun:test refuses an end hook ("Cannot use afterAll() outside of the test runner"), and the refusal broke the
      // call at load. There the call is NOT judged for test-file skips, as before this unit: a DECLARED LIMIT, handed to
      // the unit that sends a bound runner's full run on Bun through the check (D164).
      try {
        bunEndHook(() => {
          if (printFileSkips(judge())) throw new Error('a scenario the test file skipped has no outcome: the run is red (see the gherkin-node-test lines above)');
        });
      } catch { /* not inside `bun test`: see above */ }
    } else {
      fileSkipJudges.add(judge);
      // Unit 37 (E1): beside a failing `todo` test Node's runner loses the exit code a listener sets, not a hook that
      // throws. Each call judges its own skips in a hook of its own (one shared hook judged a later block's scenarios).
      if (!isDeno && process.env.NODE_TEST_CONTEXT) require('node:test').after((/** @type {any} */ t) => {
        // A call made inside a running test (Node gives its hook that test's context): judged at the exit.
        if (typeof t?.after === 'function' && t.name !== '<root>') return;
        // Closing steps: the end of a block, of a hook or of the file in which no scenario of this call has begun says
        // nothing about a skip (a stub may run them all later, in a test, a later hook or another block): the call is
        // left to the judgement at the exit. NARROWEST CHOICE, marked for the owner: a call of which EVERY scenario is
        // skipped by the test file, beside a failing `todo` test, ends 0 with its `untagged-skip` line under
        // `node --test`, at the file's root as inside a `describe` (as before unit 37). A call of which some scenario
        // ran and another was skipped stays red.
        if (recorded.length === 0 && inflight.size === 0) return;
        if (!printFileSkips(judge())) return;
        fileSkipJudges.delete(judge);
        // Node runs no later end hook of the block or file after one that throws, so an end hook the test file
        // registered after the call does not run (DECLARED LIMIT, L23). Registering the throw from here, to let them
        // run, was built and taken back: it turned red runs green. (Not so in a `describe` on Node 22: redFromHook.)
        redFromHook(t, 'a scenario the test file skipped has no outcome: the run is red (see the gherkin-node-test lines above)');
      });
    }
  }
  // D179 (unit 36): a run that an explicit exit with code 0 ends after its last scenario, before the settling turn
  // that arms the placing: armed during the exit. Checks still to run: only where the run is known to be whole (a
  // selected one would not run them, so it places nothing at its natural end either).
  if (atExit && !judgeOnly) {
    owedAtExit.add({ manifestPath: /** @type {string} */ (manifestPath), from, arm: () => {
      if (!registered || pending > 0 || (checks > 0 && !(shownHere && !runIsSelected() && filterIsReadable()))) return;
      armForExit();
    } });
  }
  let armed = false;
  const armForExit = () => {
    if (armed) return;
    armed = true;
    if (poisoned || refusedSince(refusalMark)) return;
    if (outsideSeen.length > 0) {
      // Withheld before anything was written: the line named it when the
      // failure was seen, or names it now (as place() does).
      if (!manifestsNamed.has(manifestPath)) {
        manifestsNamed.add(manifestPath);
        console.error(outsideLine(outsideSeen[0], asked));
      }
      return;
    }
    const runId = crypto.randomUUID();
    const text = manifestText(rows);
    const m = namedPlacing(asked, () => {
      const real = realManifestPath(manifestPath);
      writePending(real, text, runId, onForeign);
      return real;
    });
    placingsAtEnd.push({ manifestPath, from, m, text, runId,
      // Unit 10: a pending timer withholds by its own term (not a refusal of a
      // registry, not a failure outside a step).
      withheld: () => poisoned || refusedSince(refusalMark) || outsideSeen.length > 0 || timersPendingSeen,
      // D185, D176 (unit 36): checks still to run here mean the exit that armed this made the call red.
      red: () => withheldAsRed(redCheck() || checks > 0, rows.map((r) => r.status), asked) });
  };
  const place = () => {
    // Judged again after the settle: a failure that landed in it counts.
    if (poisoned) { bunWithheld(); return; }
    if (refusedSince(refusalMark)) { sayRefusalWithheld(); bunWithheld(); return; }
    // Unit 10, Bun: the pending timers are judged before Bun's placing, which
    // comes inside the last scenario's test (unit 11 keeps it there); the
    // host's end-of-file hooks run after it (a declared limit, see judgeTimers).
    // Unit 40, at the gate (the closing check's C1): the code is set here, for a runner bound in a plain Bun program, and
    // the end hook of armTimerJudge fails too. The code alone was lost in a worker of `bun test --parallel` and set back
    // by a later end hook or exit listener, which the runner itself made Bun run here (unit 39): plain Bun ended 0.
    if (isBun && !sink && judgeTimers()) process.exitCode = 1;
    // Unit 10, vitest without the reporter: the placing is the end hook (D30),
    // which runs before the runner's judging hook; it judges first.
    if (endOfFile) judgeTimersOrThrow();
    if (timersPendingSeen) { bunWithheld(); return; }
    // D28: a failure seen outside a step withholds the manifest; the line
    // names it (printed when the failure was seen, or here, for a manifest no
    // printed line named yet).
    if (outsideSeen.length > 0) {
      // Reached only when the first failure of the process was seen before
      // this recorder existed (a process shared by test files). No row builds
      // that: the first review's F8, declared in the hand-over, not tested.
      if (!sink && !manifestsNamed.has(manifestPath)) {
        manifestsNamed.add(manifestPath);
        console.error(outsideLine(outsideSeen[0], asked));
      }
      return;
    }
    // Every account begins with the in-band schema declaration — see
    // manifestText. Zero rows (unreachable from the public path — an empty
    // directory is refused before a recorder exists) still write the
    // declaration line: whatever this writer writes is an account.
    if (sink) sink(rows, redCheck(), allUnmet);
    else if (bun) {
      // Unit 11: on Bun the check places (D82); without a check that started
      // the run, a full run is red and places nothing (D130, D21).
      if (bun.check.accepted === null) {
        refuse('no-bun-check', null, { path: placeText(asked), set: bun.check.set });
      }
      // A run the check was given a name filter or test paths for places
      // nothing and writes nothing (part A6, D134's last clause).
      if (!bunAccepted) return;
      try {
        namedPlacing(asked, () => writePending(realManifestPath(manifestPath), manifestText(rows), bunAccepted.run, onForeign));
      } catch (e) {
        bunWithheld();
        throw e;
      }
      bunOutcome({ state: 'pending', checks: checkOutcomes, failures: failureMessages });
      manifestsPending.delete(manifestPath);
    } else {
      placeManifest(manifestPath, manifestText(rows), onForeign, () => redAlone(asked), from);
      manifestsPending.delete(manifestPath);
    }
  };
  /** @param {boolean} [failed] the scenario that ended last failed @returns {Promise<void> | undefined} */
  const maybeWrite = (failed = false) => {
    if (judgeOnly) return undefined;
    if (!registered || pending > 0 || checks > 0 || !atEnd) return undefined;
    // Unit 11: a complete run that is withheld says so to the Bun check.
    if (poisoned) { bunWithheld(); return undefined; }
    if (refusedSince(refusalMark)) { sayRefusalWithheld(); bunWithheld(); return undefined; }
    // D28: the placing waits one turn of the event loop, so that a failure of
    // work the last scenario left behind that is already due (a rejection, a
    // timer of 0 ms, an immediate) lands first and withholds it.
    // DECIDED IN THE BUILD (unit 9): one turn, no more. On Bun later work
    // never runs (Bun ends the file). On Node and Deno (D151, unit 9b) the
    // turn only decides whether the pending file is written; the manifest is
    // placed at the end of the process (placeAtEnd).
    // DECIDED IN THE BUILD (unit 9b): the turn is kept on Node and Deno too.
    // On Deno it is needed: the last test waits for it, and a file read the
    // last step left in flight lands inside it; without it deno test ends the
    // file (unload) first and the read lands after the placing (measured).
    // Unit 37 (E9): on Deno a wrapper that does not return the promise ends the file while the last test still waits
    // for this turn, and the failure was never raised: a failed last scenario writes its pending file at once.
    if (isDeno && failed && atExit && !placing) { placing = Promise.resolve(); armForExit(); return undefined; }
    placing ??= settleOneTurn().then(atExit ? armForExit : place);
    return placing;
  };
  return {
    /**
     * Record a status known at registration time (@skip / @todo / unbound).
     * @param {string} file @param {string} title @param {ManifestStatus} status
     */
    static(file, title, status) {
      rows.push({ file: norm(file), title, status });
    },
    /**
     * Wrap a scenario body: its resolution records a row (the failure still
     * propagates — recording never swallows it). A plain bound scenario maps
     * resolve → 'passed', throw → 'failed'. The @todo inversion passes its
     * own mapping: the INVERTED body resolving means the debt still fails
     * (row 'todo'), and it throwing means the tag went stale — the run is
     * red and the account must be able to explain it, so the row is
     * 'failed', never a green-looking declaration (ratified 2026-08-03,
     * owner queue). Both mappings are execution-recorded and deterministic:
     * @todo bodies run on every runtime since the inversion.
     * @param {string} file @param {string} title
     * @param {() => Promise<void>} fn
     * @param {{ ok: ManifestStatus, err: ManifestStatus }} [statuses]
     * @param {string} [testTitle] @param {number} [line] the scenario's line in its feature file (unit 13: where `untagged-skip` is said)
     * @returns {() => Promise<void>}
     */
    wrap(file, title, fn, statuses = { ok: 'passed', err: 'failed' }, testTitle = title, line = undefined) {
      pending += 1;
      wrapped.push(testTitle);
      if (line !== undefined) scenarioPlaces[testTitle] = { file: found(file), line };
      let invoked = false;
      return async () => {
        if (invoked && judgeOnly) {
          // D162: a re-run body (retry, repeats) is no skip, and this call never refused it before: run it. Its first run
          // is recorded; the call is still judged (fix round after the first review, F5: poisoning the call here hid
          // every scenario the test file skipped from the judge).
          return fn();
        }
        if (invoked) {
          // Poison FIRST: this throw fails the run, but the runner may have
          // already observed every first invocation and written — later
          // completions must not write again on top of a refused run.
          poisoned = true;
          onPoison?.();
          throw new Error(
            `run manifest: scenario "${title}" was invoked again after its outcome was recorded — `
            + 'this runner re-runs test bodies (vitest retry/repeats?). Retry and repeats assign '
            + 'opposite verdicts to the same rerun sequence, so no manifest row can be honest about '
            + 'one; the manifest is refused instead. Disable retry/repeats for this suite, or drop '
            + 'the manifest option.');
        }
        invoked = true;
        inflight.add(testTitle);
        let threw = false;
        try {
          await fn();
        } catch (e) {
          threw = true;
          if (bunAccepted) failureMessages[testTitle] = bunFailureMessage(e);
          throw e;
        } finally {
          inflight.delete(testTitle);
          rows.push({ file: norm(file), title, status: threw ? statuses.err : statuses.ok });
          if (threw) firstFailed ??= testTitle;
          recorded.push(testTitle);
          pending -= 1;
          onProgress?.(wrapped, recorded);
          try {
            const writing = maybeWrite(threw);
            if (writing) await writing;
          } catch (e) {
            // The scenario's own failure outranks a write failure — the same
            // precedence executeSteps gives step failures over cleanup
            // errors. A green last scenario still surfaces the write failure
            // loudly, and the next full run stays loud either way.
            if (!threw) throw e;
            sayPlacingBeside(e); // D194
          }
        }
      };
    },
    /**
     * Wrap one of the call's own check tests (the definers check, the
     * per-feature ratchet, the only-names and wip checks). A full run is one
     * in which every scenario's outcome AND every check of the call was
     * observed (D134): a name filter skips the checks, so a filtered run of a
     * folder whose rows are all known at registration places nothing (unit
     * 6's pinned case), on every runtime, whether or not it can expose its
     * filter. A check counts once it has run, passed or failed: a red check
     * is a red run, and its manifest records the scenarios as before.
     * @param {() => any} fn @param {string} [title] the check's test title (unit 11: its outcome is recorded for the Bun check)
     * @returns {() => Promise<void>}
     */
    check(fn, title) {
      checks += 1;
      let ran = false;
      return async () => {
        let threw = false;
        try {
          await fn();
        } catch (e) {
          threw = true;
          if (bunAccepted && title !== undefined && !ran) failureMessages[title] = bunFailureMessage(e);
          throw e;
        } finally {
          if (!ran) {
            ran = true;
            checks -= 1;
            if (title !== undefined) checkOutcomes[title] = threw ? 'failed' : 'passed';
            // The check's own failure outranks a write failure, as in wrap.
            try { await maybeWrite(); } catch (e) { if (!threw) throw e; sayPlacingBeside(e); } // D194
          }
        }
      };
    },
    /**
     * D165 (unit 18): a call in which every scenario is unmet on this host (nothing runnable registered) is red with
     * `all-unmet`, and a red run places no manifest and leaves an older one as it is (D21): this call writes no pending
     * file and places nothing, and is not judged for test-file skips (nothing could have run). Under the vitest reporter
     * (a sink) the reporter judges the run as a whole (checkAllUnmet) and does the same: a shard's unmet scenarios
     * beside a shard that runs are not an all-unmet run. `pendingCheck` (unit 33, D176): has the runner's `all-unmet`
     * check at the end of the test file still to run? Read by the exit judge.
     */
    withholdAllUnmet(/** @type {() => boolean} */ pendingCheck) {
      if (sink) allUnmet = true;
      else { poisoned = true; allUnmetPending = pendingCheck; }
    },
    /** @returns {Record<string, { file: string, line: number }>} where each wrapped scenario is (the reporter's `untagged-skip`) */
    places() { return { ...scenarioPlaces }; },
    /** Every registration has happened; write now if nothing is pending. */
    done() {
      registered = true;
      onProgress?.(wrapped, recorded);
      // D30: the host's end of the test file runs after every retry and repeat.
      // The hook returns the placing, so a write failure fails the file.
      if (endOfFile) endOfFile(() => { atEnd = true; return maybeWrite(); });
      // A call registers at least two checks of its own, so this never places.
      maybeWrite();
    },
  };
}

/** @typedef {ReturnType<typeof createManifestWriter>} ManifestRecorder */

// The real timers, taken when the runner loads: a step that installs fake
// timers (and leaves them) must not stop the placing.
// --- Pending timers (D107, D117, D155 to D158; unit 10) -----------------------
//
// The runner notes each timer as it is set, with the scenario that was alive
// then (its steps and its deferred cleanups: "set while this scenario was
// running", D67, never "set by"), and forgets it when it fires or is cleared.
// A timer set while no scenario is alive is noted with no scenario and never
// counts (D117: "during a scenario's life"). What is wrapped, once per realm
// (a second copy of the runner, as vitest loads one per test file, finds the
// wrappers in place and shares their record):
//  - globalThis.setTimeout, setInterval, clearTimeout, clearInterval;
//  - the same four of node:timers (the same functions on Node, Bun and Deno);
//  - setTimeout and setInterval of node:timers/promises.
// Each wrapper calls the real function with the same `this` and arguments and
// returns what it returned: the handle is the runtime's own object, untouched
// (ref, unref, refresh, hasRef, its number). Measured (Node 24.22, Bun 1.4.4,
// Deno 2.9.6): an ESM import of node:timers or node:timers/promises sees the
// wrappers on Node (syncBuiltinESMExports); on Deno an ESM import of
// node:timers/promises does and one of node:timers does not; on Bun neither
// ESM import does, only require() and the default export. Those are a
// declared limit of their own, ESM imports of the timer modules (review F7 of
// unit 10): not D158's copy taken before the runner loaded (row 18), since in
// the usual layout the runner is imported before the step file that imports
// them, and they are still not seen.

/** The record, shared by every copy of the runner in this realm. */
const TIMER_STATE_KEY = Symbol.for('gherkin-node-test.timer-record');
/**
 * @typedef {{ scenario: string | null, handle: any, ended: boolean, judged: boolean }} TimerEntry
 * `handle` is what the runtime returned (null for the promise forms). Whether
 * the runtime waits for a timer is not kept: D156 counts both kinds.
 * @typedef {{ life: string[], record: Set<TimerEntry>, byHandle: Map<any, TimerEntry>,
 *   real: { setTimeout: typeof setTimeout }, limits: number }} TimerState
 * `limits`: inside a call that makes a time limit the runtime keeps for the
 * author (D157), where a timer made is that limit and never counts.
 */
/** @type {TimerState} */
const timerState = (() => {
  const g = /** @type {any} */ (globalThis);
  if (g[TIMER_STATE_KEY]) return g[TIMER_STATE_KEY];
  /** @type {TimerState} */
  const state = { life: [], record: new Set(), byHandle: new Map(), real: { setTimeout: g.setTimeout }, limits: 0 };
  Object.defineProperty(g, TIMER_STATE_KEY, { value: state });
  installTimerWrappers(state);
  return state;
})();

/**
 * Run a scenario's steps and cleanups as its life: a timer set meanwhile is
 * noted with its title. Every scenario runFeature runs, whatever runner
 * registered it. The title noted is the scenario started last among those
 * alive (one at a time inside one process; unit 8's rule for exitWatch).
 * DECIDED IN THE BUILD (unit 10): with scenarios that run at once in one
 * process (vitest's concurrent mode; review row 1.6c), the timer is noted
 * with the one that started last, as the early-exit line names it.
 * A worker of a kind the runtime cannot report on, started in the life, is
 * refused when it ends (refuseWorkerStarted).
 * @template T @param {string} title @param {() => Promise<T>} fn @param {object | null} [owner]
 * @returns {Promise<T>}
 */
async function inScenarioLife(title, fn, owner = null) {
  timerState.life.push(title);
  scenarioOwners.push(owner);
  listenForCarried();
  /** @type {T} */
  let value;
  try {
    value = await fn();
  } catch (e) {
    // The scenario's own failure is what its test shows; a worker it started
    // is still on record (and the guards say it at the end).
    try { refuseWorkerStarted(title, owner); } catch { /* on record: see refuse */ }
    throw e;
  } finally {
    // Unit 37 (E5): a step that called process.removeAllListeners('exit') took the judge and the manifest with it.
    if (exitJudge && !ownProcess.listeners('exit').includes(exitJudge)) ownProcess.on('exit', exitJudge);
    if (exitJudge && !ownProcess.listeners('exit').includes(markExiting)) ownProcess.prependListener('exit', markExiting);
    timerState.life.splice(timerState.life.lastIndexOf(title), 1);
    scenarioOwners.splice(scenarioOwners.lastIndexOf(owner), 1);
  }
  refuseWorkerStarted(title, owner, true);
  return value;
}

// --- Workers a runtime cannot report on (D124, D126; unit 10) ------------------
//
// Deno reports nothing of a worker of the Node kind (node:worker_threads), Bun
// nothing of one of the browser kind (the global Worker). A step that starts
// one, while a scenario is alive (its steps and its deferred cleanups, as for
// timers), turns the run red with the refusal unreported-worker, raised by the
// runner when that scenario's life ends: the scenario's test fails with it and
// the manifest is withheld (refusedSince). Noticed without a listener on the
// worker and without changing it (measured, Deno 2.9.6, Bun 1.4.4):
//  - Deno: node:worker_threads publishes each new worker on the diagnostics
//    channel 'worker_threads', inside its constructor, whatever way it was
//    obtained (an ESM import, require()).
//  - Bun: the channel never fires; the global Worker is swapped for a proxy
//    whose construct notes the start and builds the real one (instanceof,
//    statics and the prototype are the real ones'). A copy of Worker taken
//    before the runner loaded is not seen (a declared limit).
// Node and vitest report a worker's failure: not red from this rule.
// DECIDED IN THE BUILD (unit 10): the place is the user's code that called the
// constructor (not the feature file's step line); a worker started by a
// deferred cleanup is refused too (the scenario's life, as for timers); the
// refusal is raised when the life ends, never inside the constructor.
/** @type {{ scenario: string, place: Place | null }[]} */
const workerStarts = [];
/**
 * The registries of the scenarios alive in this copy, beside timerState.life:
 * a refusal carried from a worker is charged to the one alive when it lands
 * (DECIDED IN THE BUILD (unit 10): none alive, no owner; on Node and Deno it
 * then withholds no manifest of a call, and its guards still turn the run red).
 * @type {(object | null)[]}
 */
const scenarioOwners = [];

/** The first frame of the stack in a file of the user's (not the runner's, not the runtime's). @returns {Place | null} */
function workerStartPlace() {
  for (const frame of (new Error().stack || '').split('\n')) {
    const t = frame.trim();
    if (!t.startsWith('at ')) continue;
    let loc = t.slice(3);
    const open = loc.indexOf('(');
    if (open !== -1 && loc.endsWith(')')) loc = loc.slice(open + 1, -1);
    const m = loc.match(/^(.+):(\d+):\d+$/);
    if (!m || SELF_FILES.includes(m[1]) || sameFile(m[1], __filename)) continue;
    if (m[1].startsWith('file://')) return isBun ? null : { file: url.fileURLToPath(m[1]), line: Number(m[2]) };
    if (path.isAbsolute(m[1])) return { file: m[1], line: Number(m[2]) };
  }
  return null;
}

/** A worker of the refused kind was started: noted with the scenario alive, if any. */
function noteWorkerStart() {
  const life = timerState.life;
  if (life.length === 0) return; // outside every scenario's life: not this rule's
  workerStarts.push({ scenario: life[life.length - 1], place: workerStartPlace() });
}

/**
 * The end of a scenario's life: a worker of the refused kind started in it is
 * refused (the first one; D61). `owner`: the scenario's registry, so that the
 * refusal withholds the manifest of its call where the placing is at the end of
 * the process (D152). `show`: the scenario's test fails with it.
 * @param {string} title @param {object | null} owner @param {boolean} [show]
 */
function refuseWorkerStarted(title, owner, show = false) {
  const i = workerStarts.findIndex((w) => w.scenario === title);
  if (i === -1) return;
  const start = workerStarts[i];
  for (let j = workerStarts.length - 1; j >= 0; j -= 1) if (workerStarts[j].scenario === title) workerStarts.splice(j, 1);
  const before = refusalsRaised.length;
  try {
    refuse('unreported-worker', start.place, { scenario: title, runtime: isBun ? 'Bun' : 'Deno',
      withheld: manifestsPending.size > 0 }, owner);
  } catch (e) {
    if (show) for (const r of refusalsRaised.slice(before)) r.shown = true;
    throw e;
  }
}

(function installWorkerNotice() {
  const g = /** @type {any} */ (globalThis);
  const KEY = Symbol.for('gherkin-node-test.worker-notice');
  if (g[KEY] || !(isDeno || isBun)) return;
  Object.defineProperty(g, KEY, { value: true });
  if (isDeno) {
    require('node:diagnostics_channel').subscribe('worker_threads', noteWorkerStart);
    return;
  }
  const Real = g.Worker;
  if (typeof Real !== 'function') return;
  g.Worker = new Proxy(Real, {
    construct(target, args, newTarget) {
      // Constructed first: a construction that throws started no worker
      // (second read of unit 10, 6.1).
      const made = Reflect.construct(target, args, newTarget === g.Worker ? target : newTarget);
      noteWorkerStart();
      return made;
    },
  });
})();

/** A pending timer was judged at the end of a test file: the run is red and no manifest is placed. */
let timersPendingSeen = false;

/**
 * vitest with the reporter: the withdrawals of this test file's parts (a
 * whole-directory call's, a shard's), each of which the worker has already
 * handed over at the last outcome. A pending timer judged at the end of the
 * file withdraws them, as a re-invoked body does (a poison marker), so the
 * reporter places no manifest. Each belongs to the test file that made it: a
 * judgement withdraws the parts of its own file (every call of the file, also
 * a call in a later describe that has not run yet) and drops those of earlier
 * files, so that in a worker reused for several files a later file's judgement
 * never withdraws an earlier file's part (second read of unit 10, 3.1: a
 * judgement at the end of the first describe emptied the second describe's).
 * @type {Set<{ file: string, withdraw: () => void }>}
 */
const partWithdrawals = new Set();

/** The vitest worker this realm runs in, if any. */
const vitestWorker = () => /** @type {any} */ (globalThis).__vitest_worker__;

/**
 * The judgement (D155): every timer set during a scenario's life and still
 * pending now turns the run red. Returns the one line, naming each scenario
 * that was running when such a timer was set, once; prints it, except on
 * vitest, where the caller throws it from the end hook. Each timer is judged
 * once (a later test file of the same process is not charged with it). The
 * runner does not wait for the timers and does not end the process.
 * @param {boolean} [say] false: judged without printing the line (judgeAtExit, beside the line of a run that was cut)
 * @returns {string | null} the line, when a pending timer was judged now
 */
function judgeTimers(say = true) {
  /** @type {string[]} */
  const scenarios = [];
  for (const e of [...timerState.record]) {
    if (e.judged || e.scenario === null || !timerPending(timerState, e)) continue;
    e.judged = true;
    if (!scenarios.includes(e.scenario)) scenarios.push(e.scenario);
  }
  const file = String(vitestWorker()?.filepath ?? '');
  /** @type {(() => void)[]} */
  const withdrawals = [];
  for (const w of [...partWithdrawals]) {
    if (w.file === file) withdrawals.push(w.withdraw);
    else partWithdrawals.delete(w);
  }
  if (scenarios.length === 0) return null;
  timersPendingSeen = true;
  for (const w of withdrawals) w();
  const vitest = !!vitestWorker();
  // D155: Node waits for a timer that keeps the process alive, and the runner
  // sees a failure in it; told to end at once, it does not. vitest (in a
  // Node process) ends the test file and drops its timers.
  const how = !isBun && !isDeno && !vitest && !process.execArgv.includes('--test-force-exit') ? 'left' : 'unseen';
  const line = `gherkin-node-test: ${refusalText('pending-timer', null,
    { how, scenarios, unknown: false, withheld: manifestsPending.size > 0 || withdrawals.length > 0 })}`;
  if (!vitest && say) console.error(line);
  return line;
}

/**
 * vitest: the judgement in an end hook of the test file throws its line, so
 * that the file is red (vitest prints the error once). Not catchable by user
 * code: the runner's own hook throws it.
 */
function judgeTimersOrThrow() {
  const line = judgeTimers();
  if (line) throw new Error(line);
}

let timerJudgeArmed = false;
/**
 * Arm the moment of judging (D155) at every call (on Deno once per test file:
 * its one end hook), for a run of the runtime's own runner or of the vitest
 * entry (measured, unit 10):
 *  - Node: node:test runs a file's end hooks (`after`) in the order they were
 *    registered, right after its last test. The runner's end hook adds one
 *    more through its context (`t.after`), which runs after every end hook of
 *    the file, those registered later included; it judges one turn later,
 *    outside any timer's callback. Under --test-isolation=none each file's
 *    call has its own, at the end of the process's last file or earlier.
 *    Inside a describe the hook is the judgement itself, at the describe's end.
 *  - Deno: the unload event (installExitJudge), after the file's hooks.
 *  - Bun: in Bun's placing, when a manifest is asked for (createManifestWriter),
 *    and in an end hook of the runner's for a run without one.
 *  - vitest (the entry's afterAll, `vitestEnd`): vitest runs end hooks last
 *    registered first, so this hook, registered at the call, runs after every
 *    end hook the host registers after the call. With a manifest placed at the
 *    end of the file (D30), the placing judges first (createManifestWriter),
 *    since its hook is registered after this one and runs before it.
 * @param {((fn: () => any) => void) | undefined} [vitestEnd]
 */
function armTimerJudge(vitestEnd) {
  if (vitestEnd) {
    // DECIDED IN THE BUILD (unit 10): an end hook the host registers BEFORE
    // the call runs after this judgement on vitest (a timer it clears is
    // counted): a declared limit, as the reverse is on Bun.
    // At every call, not once per test file (review F5 of unit 10): a call
    // inside a describe registers its hook in that describe, which runs at
    // the describe's end; a later call in another describe needs its own.
    // A timer is judged once, so a second hook of one scope finds nothing.
    vitestEnd(async () => { await settleOneTurn(); judgeTimersOrThrow(); });
    return;
  }
  if (vitestWorker()) return;
  // Node and Bun: a hook at every call, not once per process or per test file
  // (second read of unit 10, 3.4, as review F5 was for vitest): a call inside a
  // describe registers its hook in that describe, which runs at the describe's
  // end, so a later call in another describe needs its own. A timer is judged
  // once, so a second hook finds nothing. Deno judges in its unload event: its
  // one end hook (the turn, the channel) is registered once.
  if (isDeno && timerJudgeArmed) return;
  timerJudgeArmed = true;
  // One moment with or without a manifest (third builder, from the main
  // session's note on question 6): the placing waits one turn of the event
  // loop (settleOneTurn, D28) before it judges; every judgement here waits
  // the same turn first, so a 0 ms timer an early scenario set has fired by
  // then in a run with no manifest too. Measured before the change: red
  // without a manifest, green with one, on Deno, Bun and vitest.
  if (isDeno) {
    // Deno judges in the unload event, which cannot wait: the turn is taken
    // in an end hook of the file (Deno's node:test after(), run before the
    // unload event; not run when every test was filtered out, when no scenario
    // ran and no timer can be counted).
    /** @type {any} */ (runnerModule).after(async () => { await settleOneTurn(); closeCarried(); });
    return;
  }
  if (isBun) {
    // DECIDED IN THE BUILD (unit 10): Bun runs end hooks in the order they
    // were registered and gives no later one; an end hook registered after
    // runFeatures that clears a timer runs after this judgement.
    // Unit 40: the hook fails, and sets no exit code. The code is lost in a worker of `bun test --parallel` (its
    // coordinator reads the tests' results, not the code), and a later end hook or exit listener could set it back: the
    // line said that the run is red and the run ended 0. Handed to `done`, as in bunEndHook: a hook that throws ends the later ones.
    /** @type {(fn: (done: (e?: unknown) => void) => void) => void} */ (endHook)((done) => {
      settleOneTurn().then(() => (judgeTimers() || timersPendingSeen ? new Error('the run is red (see the gherkin-node-test line above)') : undefined)).then(done, done);
    });
    return;
  }
  // A hook of a describe gets the suite's context, which has no `after`: there
  // the judgement is the hook itself, at the end of that describe (3.4).
  /** @type {(fn: (t: any) => void) => void} */ (endHook)((t) => {
    const judge = async () => {
      await settleOneTurn();
      // Unit 37 (E1): thrown too: beside a failing `todo` test Node's runner loses the exit code set at the exit.
      if (judgeTimers()) redFromHook(t, 'the run is red (see the gherkin-node-test line above)');
    };
    if (typeof t?.after === 'function') t.after(judge);
    else return judge();
  });
}

/**
 * @param {TimerState} state @param {any} handle
 * @returns {TimerEntry}
 */
function noteTimer(state, handle) {
  // D157: a runtime's own time limit is noted with no scenario: never counted.
  const scenario = state.life.length > 0 && state.limits === 0 ? state.life[state.life.length - 1] : null;
  /** @type {TimerEntry} */
  const entry = { scenario, handle, ended: false, judged: false };
  state.record.add(entry);
  return entry;
}

/** @param {TimerState} state @param {TimerEntry} entry */
function forgetTimer(state, entry) {
  entry.ended = true;
  state.record.delete(entry);
  if (entry.handle !== null && state.byHandle.get(entry.handle) === entry) state.byHandle.delete(entry.handle);
}

/**
 * Still pending: not fired and not cleared. A timer cleared through its
 * number (`clearTimeout(+t)` on Node) is not found by the wrapper of the clear
 * function; the runtime's own mark on the handle says it ended.
 * @param {TimerState} state @param {TimerEntry} e
 */
function timerPending(state, e) {
  if (e.ended) return false;
  if (e.handle !== null && typeof e.handle === 'object' && e.handle._destroyed === true) {
    forgetTimer(state, e);
    return false;
  }
  return true;
}

/**
 * Give the wrapper the real function's own properties (its name, its length,
 * Node's util.promisify.custom).
 * @param {Function} wrapper @param {Function} real
 */
function sameShape(wrapper, real) {
  for (const key of Reflect.ownKeys(real)) {
    if (key === 'prototype' || key === 'arguments' || key === 'caller') continue;
    const d = Object.getOwnPropertyDescriptor(real, key);
    if (d) { try { Object.defineProperty(wrapper, key, d); } catch { /* a key the wrapper cannot take */ } }
  }
  return wrapper;
}

/** @param {TimerState} state */
function installTimerWrappers(state) {
  const g = /** @type {any} */ (globalThis);
  const timers = /** @type {any} */ (require('node:timers'));
  const timersAsync = /** @type {any} */ (require('node:timers/promises'));
  /** @param {Function} real @param {boolean} repeat */
  // step-lint: allow rest-signature -- not a step: the wrapper of a timer function passes every argument on to the real one
  const wrapSet = (real, repeat) => sameShape(/** @this {any} */ function (/** @type {any} */ callback, /** @type {any[]} */ ...rest) {
    // Not a function: the runtime's own answer (a throw), untouched and not noted.
    if (typeof callback !== 'function') return Reflect.apply(real, this, [callback, ...rest]);
    /** @type {TimerEntry | null} */
    let entry = null;
    const fired = repeat ? callback : /** @this {any} */ function (/** @type {any[]} */ ...args) {
      if (entry) forgetTimer(state, entry);
      return Reflect.apply(callback, this, args);
    };
    const handle = Reflect.apply(real, this, [fired, ...rest]);
    entry = noteTimer(state, handle);
    state.byHandle.set(handle, entry);
    return handle;
  }, real);
  /** @param {Function} real */
  const wrapClear = (real) => sameShape(/** @this {any} */ function (/** @type {any} */ handle) {
    const entry = state.byHandle.get(handle);
    if (entry) forgetTimer(state, entry);
    return Reflect.apply(real, this, arguments);
  }, real);
  // The promise form: the promise returned is the wrapper's, settled with the
  // real one's value or reason (an abort included, which an unhandled
  // rejection still reports), one turn of microtasks later.
  // DECIDED IN THE BUILD (unit 10): a promise of its own, not the real one:
  // watching the real one with then() would mark its rejection as handled.
  /** @param {Function} real */
  const wrapPromise = (real) => sameShape(/** @this {any} */ async function (/** @type {any[]} */ ...args) {
    const entry = noteTimer(state, null);
    try {
      return await Reflect.apply(real, this, args);
    } finally {
      forgetTimer(state, entry);
    }
  }, real);
  // The interval of node:timers/promises: the real iterator is made at the
  // call, as without the runner, and handed through by an iterator of the
  // wrapper's whose next, return and throw call the real ones and answer what
  // they answered (Bun's return() answers `{}`, which a generator's yield*
  // would not pass through). The interval is noted at the first next() (where
  // Node's own begins it) and forgotten when the iteration ends: a result
  // that is done, a rejection (an abort), return() or throw().
  /** @param {Function} real */
  const wrapIterator = (real) => sameShape(/** @this {any} */ function (/** @type {any[]} */ ...args) {
    const inner = Reflect.apply(real, this, args);
    /** @type {TimerEntry | null} */
    let entry = null;
    let over = false;
    const end = () => { over = true; if (entry) forgetTimer(state, entry); };
    /** @param {'return' | 'throw'} key */
    const closing = (key) => async (/** @type {any[]} */ ...a) => {
      try { return await inner[key](...a); } finally { end(); }
    };
    // The runtime's own prototype chain, so that what the iterator inherits
    // (Symbol.asyncDispose, which calls return()) is still there (second read of
    // unit 10, 5.3); the own methods below shadow its next, return and throw.
    return Object.setPrototypeOf({
      async next(/** @type {any[]} */ ...a) {
        if (entry === null && !over) entry = noteTimer(state, null);
        try {
          const r = await inner.next(...a);
          if (r && r.done) end();
          return r;
        } catch (e) {
          end();
          throw e;
        }
      },
      ...(typeof inner.return === 'function' ? { return: closing('return') } : {}),
      ...(typeof inner.throw === 'function' ? { throw: closing('throw') } : {}),
      [Symbol.asyncIterator]() { return this; },
    }, Object.getPrototypeOf(inner));
  }, real);
  /** @type {Map<Function, Function>} */
  const made = new Map();
  /** @param {any} owner @param {string} key @param {(f: Function) => Function} wrap */
  const replace = (owner, key, wrap) => {
    const real = owner?.[key];
    if (typeof real !== 'function') return;
    if (!made.has(real)) made.set(real, wrap(real));
    owner[key] = made.get(real);
  };
  replace(timersAsync, 'setTimeout', wrapPromise);
  replace(timersAsync, 'setInterval', wrapIterator);
  for (const owner of [g, timers]) {
    replace(owner, 'setTimeout', (f) => wrapSet(f, false));
    replace(owner, 'setInterval', (f) => wrapSet(f, true));
    replace(owner, 'clearTimeout', wrapClear);
    replace(owner, 'clearInterval', wrapClear);
  }
  // D157, Bun (measured, 1.4.4): a socket's time limit is made through the
  // global setTimeout, once, inside net.Socket.prototype.setTimeout (node:net),
  // and re-armed with refresh(); an http request's limit goes through it too.
  // A timer made during that call is the socket's limit: noted, never counted.
  // Node and Deno make it through their own timers, which the wrapper never
  // sees; AbortSignal.timeout and a child process's limit do not reach the
  // wrapper on any of the three (measured).
  // DECIDED IN THE BUILD (unit 10): wrapped on Bun only, where it is needed.
  const socketProto = isBun ? /** @type {any} */ (require('node:net')).Socket?.prototype : null;
  const realSocketTimeout = socketProto?.setTimeout;
  if (typeof realSocketTimeout === 'function') {
    socketProto.setTimeout = sameShape(/** @this {any} */ function () {
      state.limits += 1;
      try { return Reflect.apply(realSocketTimeout, this, arguments); } finally { state.limits -= 1; }
    }, realSocketTimeout);
  }
  // util.promisify(setTimeout) on Node: the promise form, wrapped.
  const custom = util.promisify.custom;
  for (const f of new Set([g.setTimeout, timers.setTimeout])) {
    const d = typeof f === 'function' ? Object.getOwnPropertyDescriptor(f, custom) : undefined;
    // An accessor (Deno) is left as it is: util.promisify(setTimeout) there is
    // a copy the wrapper does not see.
    if (d && 'value' in d && made.has(d.value)) Object.defineProperty(f, custom, { ...d, value: made.get(d.value) });
  }
  try { require('node:module').syncBuiltinESMExports(); } catch { /* a runtime without it: see above */ }
}

// Unit 10: taken from the record of timers, which holds the functions as they
// were before any copy of the runner wrapped them (see installTimerWrappers).
const realSetTimeout = timerState.real.setTimeout;
const realSetImmediate = require('node:timers').setImmediate;
// Unit 37 (E35): the functions as the runner left them at load, to see the runtime's fake timers.
const [ownSetTimeout, ownSetImmediate] = [globalThis.setTimeout, globalThis.setImmediate];
/** Are the runtime's fake timers on? Deno and Node put other functions in their place; Bun keeps its own and marks them `clock`. */
const timersFaked = () => globalThis.setTimeout !== ownSetTimeout || globalThis.setImmediate !== ownSetImmediate
  || Object.hasOwn(globalThis.setTimeout, 'clock');
/** One turn of the event loop: the timers due now, then the immediates. @returns {Promise<void>} */
function settleOneTurn() {
  const turn = /** @type {Promise<void>} */ (new Promise((r) => { realSetTimeout(r, 0); }).then(() => new Promise((r) => { realSetImmediate(r); })));
  // Unit 37 (E35): fake timers left on stop every copy of setImmediate and setTimeout on Deno (on Bun of setTimeout;
  // Bun freezes process.hrtime too, so no clock can bound it), and the turn never ended. Only then does it also end
  // once the file system has answered 500 times; with real timers it is the turn, as before (racing always turned
  // honest runs red on Bun: a finished timer looked pending).
  if (!timersFaked()) return turn;
  // First review, F3: the runner's own stat, of a file the runtime has read (Deno may not give `.`); where even that is
  // refused, the turn stands, as before this unit.
  return Promise.race([turn, (async () => { for (let i = 0; i < 500; i++) await ownStat(__filename); })().catch(() => turn)]);
}

// One live claim per manifest path per process: two runFeatures calls whose
// manifests share one path would silently overwrite each other's account —
// last writer wins, and each write is "complete" for only its own directory.
// The claim is keyed by the CALL's identity (test file + feature dir), not
// counted, so a watch-mode re-execution of the same call re-claims its own
// path freely — the same reason the one-call-per-file rule keys on identity.
// The refusal is a registered failing test, never a throw (the one-call
// rule's Deno-swallow reasoning applies unchanged), and it is additive: the
// call's scenarios still register and run; only its manifest is withheld.
// Two calls in PARALLEL processes (node's per-file isolation) are out of any
// in-process guard's sight — keep one path per feature directory.
/** @type {Map<string, { identity: string, dir: string }>} */
const manifestClaims = new Map();

// --- Sharding: one feature file (or a few) per test file -----------------------
//
// `runFeatures(dir, definers, { only: [...] })` runs only the named features,
// so vitest can spread one directory's features over its workers. A shard sees
// one test file; the things that need the whole run (the manifest, the debt
// register's orphan check, "every feature file is claimed by some test file",
// "no whole-directory call beside shards") live in the reporter
// (vitest-reporter.mjs), which runs in vitest's main process. The two meet in
// a private run directory the reporter makes at init and publishes to workers
// in SHARD_ENV. A shard writes there:
//   claims/  one JSON file per (directory, feature, test file) at registration
//            — { dir, feature, testFile, manifest }; a whole-directory call
//            writes one with feature: null, so the reporter can refuse a mix;
//   parts/   one JSON file per shard whose every expected outcome is recorded
//            — { dir, manifest, testFile, features, rows }, the rows exactly
//            as a whole-directory call would hold them (file relative to the
//            manifest's directory).
// The names are content hashes, so a watch-mode re-run of the same test file
// rewrites its own files instead of adding a second claim. Without the
// reporter there is no run directory, and a call with `only` registers one
// failing test saying so (see runFeatures): a shard cannot run unwatched.
const SHARD_ENV = 'GNT_SHARD_DIR';
const SHARD_KINDS = ['claims', 'parts', 'poison', 'calls', 'invoked', 'recorded'];

/**
 * The live reporter run, or null: the run directory AND the vitest worker's
 * test file. Both are required — the file identity comes from the worker
 * state, not the stack, because a helper that wraps runFeatures would
 * otherwise make every test file look like the helper.
 *
 * The variable is `<pid>:<dir>`, the pid being the reporter's own process. A
 * worker accepts it only when that pid is its own (the caller is a worker
 * thread, threads pools) or its parent's (the caller is the main thread of a
 * forked child, forks pools), and the directory has the layout the reporter makes.
 * Environment variables are inherited by every child, so without the pid a
 * vitest run with NO reporter started from inside a run that has one (or with
 * a stale variable) would write into the outer run's directory. A refused
 * variable means "no reporter": a shard gets its one failing test, a
 * whole-directory call behaves exactly as without the reporter.
 * @returns {{ runDir: string, testFile: string, project: string } | null}
 */
function shardRun() {
  // The worker check comes FIRST: outside a vitest worker the environment is
  // never read (Deno refuses an env read without --allow-env, and a
  // whole-directory call must not need a permission it did not need before).
  const worker = /** @type {any} */ (globalThis).__vitest_worker__;
  const testFile = worker?.filepath;
  if (typeof testFile !== 'string') return null;
  const raw = process.env[SHARD_ENV];
  const colon = raw ? raw.indexOf(':') : -1;
  if (!raw || colon < 1) return null;
  const pid = Number(raw.slice(0, colon));
  // Whose run is it? A worker THREAD shares the reporter's process, so its
  // pid is the reporter's. A forked worker's main thread is the reporter's
  // child, so its parent is. The two are not interchangeable: a vitest started
  // from inside a worker thread is a child of the reporter's process too, and
  // its own worker threads would see the reporter's pid as their ppid.
  if (pid !== (isMainThread ? process.ppid : process.pid)) return null;
  const runDir = raw.slice(colon + 1);
  const layout = SHARD_KINDS.every((k) => {
    try { return fs.statSync(path.join(runDir, k)).isDirectory(); } catch { return false; }
  });
  if (!layout) return null;
  return { runDir, testFile, project: String(worker.ctx?.projectName ?? '') };
}

/**
 * A test file's path as one comparable string: the reporter matches a vitest
 * test module's id against the path a worker reported, and the two need not be
 * spelled alike on Windows (`C:\\x\\a.mjs`, `C:/x/a.mjs`, `/c:/x/a.mjs`).
 * Separators become `/`, a leading slash before a drive letter goes, and the
 * drive letter is lower-cased. Nothing else is touched (the rest of a path is
 * case-sensitive on the platforms where it is).
 * @param {string} p @returns {string}
 */
function testFileKey(p) {
  return String(p).replace(/\\/g, '/').replace(/^\/([A-Za-z]:)/, '$1')
    .replace(/^([A-Za-z]):/, (_, d) => `${d.toLowerCase()}:`);
}

/**
 * @param {string} runDir @param {typeof SHARD_KINDS[number]} kind
 * @param {(string | null)[]} identity what makes the file the same file on a re-run
 * @param {object} body
 */
function writeShardFile(runDir, kind, identity, body) {
  const name = crypto.createHash('sha256').update(JSON.stringify(identity)).digest('hex').slice(0, 32);
  fs.writeFileSync(path.join(runDir, kind, `${name}.json`), JSON.stringify(body));
  return path.join(runDir, kind, `${name}.json`);
}

// --- High-level runner --------------------------------------------------------

/**
 * One `wip` allowlist entry: a feature basename (the whole feature is still
 * bootstrapping) or `{ feature, scenarios }` (only those scenarios are, named
 * by source title). A structured shape rather than a `"base::title"` string
 * because titles are free text — no delimiter is safe to split on.
 * @typedef {string | { feature: string, scenarios: string[] }} WipEntry
 */

// --- The name-filter guard ----------------------------------------------------
//
// A run whose name filter (or skip pattern) leaves no scenario to run is red.
// `node --test --test-name-pattern=<typo>` and `deno test --filter <typo>` run
// nothing and exit 0: a green that observed nothing. The condition needs no
// knowledge of the filter: this runFeatures call registered at least one
// runnable scenario body (bound scenarios, @todo included), and at the end of
// the file none was invoked. The runner's own check tests, @skip scenarios
// and unbound scenarios never count; a file with nothing runnable is not this
// failure (the other refusals cover it). A test this call registered that
// already failed outranks the refusal: no line, no second failure.
//
// The end-of-file hook differs per runtime, because each runtime's "every test
// was filtered out" run still gets to run a different kind of hook:
//   node  root-level after(); throws, which fails the file. Only when execArgv
//         carries --test-name-pattern or --test-skip-pattern: without one,
//         zero invoked bodies has other causes (--test-only) and is left alone.
//   bun   afterAll(); throws. (bun test -t <typo> already exits 1 by itself.)
//   Deno  the unload event, which fires per test file; Deno.exit(1) is the one
//         way to fail the run from there. Our own line is printed first.
// vitest is not covered by these hooks: with every test filtered out neither
// runs. With the reporter (vitest-reporter.mjs) the guard runs per RUN instead.
// Filter text is readable on node only. Two different name patterns on node
// are refused at load (see nameFilterConflict).

/**
 * @typedef {{ runnable: number, invoked: number, held: number, heldInvoked: number,
 *   unregistered: number, unregisteredInvoked: number, unregisteredTitles: string[],
 *   failed: boolean, scenarios: string[], onInvoke?: () => void,
 *   unmet: { needs: string[] }[], skippedByTag: number,
 *   judged?: boolean, inRegister?: (parsed: ParsedFeature, sc: Scenario) => boolean }} FilterProbe
 * `held` counts every placeholder (a scenario with no step code); `heldInvoked`
 * those that ran. `unregistered` and `unregisteredInvoked` count the ones the
 * debt register does not list (`inRegister` says which: supplied by
 * runFeatures; without it every placeholder counts as held).
 */

/**
 * Values of a node flag in an argv list, in either spelling. Node normalises
 * the space form (`--flag x`) to `--flag=x` AND keeps the raw two tokens, so
 * the values are de-duplicated: one filter is one filter however it shows up.
 * @param {string[]} argv @param {string} flag @returns {string[]}
 */
function flagValues(argv, flag) {
  /** @type {Set<string>} */
  const found = new Set();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith(flag + '=')) found.add(a.slice(flag.length + 1));
    else if (a === flag && i + 1 < argv.length) found.add(argv[i + 1]);
  }
  return [...found];
}

/** @param {string[]} items @returns {string} */
const quoteList = (items) => items.map((v) => `"${v}"`).join(', ');

/**
 * Node only: the second name filter. node ORs repeated name patterns, so
 * which scenarios ran would depend on a pattern the user may not have meant.
 * Returns the refusal text, or null. runFeatures throws it at load — node
 * reports a load-time throw as a failed file, loudly (Deno's swallow does not
 * apply, and Deno/Bun never reach this).
 * @param {string[]} argv @returns {string | null}
 */
function nameFilterConflict(argv) {
  const names = flagValues(argv, '--test-name-pattern');
  if (names.length < 2) return null;
  return `gherkin-node-test: two name filters were given, ${quoteList(names)}; no scenario ran — `
    + 'run the filters one at a time';
}

/**
 * D32's reason, in words true for one scenario or for several matched together
 * (a filter can match an unbound scenario and a held one at once). Shared with
 * the vitest reporter.
 */
const NO_STEP_CODE = 'a scenario it matched has no step code and is in no debt register';

/**
 * The `all-unmet` line (D48, part A2 row 19), or null. Nothing ran in this call
 * and at least one scenario is unmet: either the call holds no runnable body
 * (every scenario is unmet, or unmet beside @skip and held ones), or a name
 * filter left only unmet ones. DECIDED IN THE BUILD (unit 12): the runner
 * cannot see which tests a filter reached (a skipped test's body never runs on
 * any runtime), so when a filter ran nothing and the call holds unmet
 * scenarios, the line is this one, not the older filter line; the older line
 * stands where no scenario is unmet. A filter that reached nothing at all, in
 * a directory that also holds unmet scenarios, is read as having reached them.
 * @param {FilterProbe} probe @param {string} dir @param {string[] | null} argv
 * @returns {string | null}
 */
function allUnmetLine(probe, dir, argv) {
  if (probe.unmet.length === 0) return null;
  const filtered = probe.runnable > 0;
  /** @type {string | null} */
  let filter = null;
  if (filtered && argv) {
    const names = flagValues(argv, '--test-name-pattern');
    if (names.length > 0) filter = quoteList(names);
    else if (flagValues(argv, '--test-skip-pattern').length === 0) return null; // nothing ran for another cause
  }
  const needs = [...new Set(probe.unmet.flatMap((u) => u.needs))];
  const text = REFUSAL_NAMES['all-unmet'].message?.({ dir, filter, filtered, count: probe.unmet.length, needs,
    restSkipped: probe.skippedByTag + probe.held > 0 || probe.runnable > 0 });
  return `gherkin-node-test: error[all-unmet]: ${text}`;
}

/**
 * The refusal line for a run that invoked no scenario body, or null when the
 * guard does not apply.
 * @param {FilterProbe} probe @param {string} dir @param {string[] | null} argv
 *   node's execArgv, or null where the filter text is unreadable (bun, Deno)
 * @returns {string | null}
 */
function filterRefusal(probe, dir, argv) {
  if (probe.failed || probe.invoked > 0) return null;
  // A directory with no runnable body is left alone (every scenario held or
  // @skip), except one that holds a scenario with no step code that no register
  // lists: unfiltered, the runner's own check of that directory is red, and a
  // filter has hidden the check (D32). The count is of those registered, not of
  // those that ran: on Deno and Bun a placeholder's body never runs.
  // D48: nothing ran and some scenario is unmet: never green, and the line
  // names the needs. It replaces the older filter line in this case only.
  // Second read, F4.1: a scenario with no step code that the filter reached is observed (its todo body ran);
  // D32 says it is the one to fix, so it outranks the line about unmet scenarios the filter may not have reached.
  const unmetLine = probe.unregisteredInvoked > 0 && probe.unmet.length > 0 && argv && flagValues(argv, '--test-name-pattern').length > 0
    ? null : allUnmetLine(probe, dir, argv);
  if (unmetLine) return unmetLine;
  if (probe.runnable === 0 && probe.unregistered === 0) return null;
  const where = JSON.stringify(dir);
  const advice = 'if it names a scenario of another test file, run that file with the filter';
  if (!argv) return `gherkin-node-test: a name filter ran no scenario in ${where}; ${advice}`;
  const names = flagValues(argv, '--test-name-pattern');
  const skips = flagValues(argv, '--test-skip-pattern');
  if (names.length === 0 && skips.length === 0) return null;
  const skipped = `the skip pattern${skips.length > 1 ? 's' : ''} ${quoteList(skips)}`;
  if (names.length === 0) {
    return `gherkin-node-test: ${skipped} left no scenario to run in ${where}; nothing ran`;
  }
  if (skips.length > 0) {
    return `gherkin-node-test: the filter ${quoteList(names)} and ${skipped} left no scenario to run in ${where}; nothing ran`;
  }
  // Unbound placeholders run on node even when filtered to (todo bodies
  // always execute there), so a match is observed, not re-derived from the
  // pattern: held ran and no runnable body did.
  // D32: a placeholder the register does not list has no step code and is in
  // no register; that is the reason, and it outranks the register's line even
  // beside held ones (it is the one to fix).
  if (probe.unregisteredInvoked > 0) {
    return `gherkin-node-test: the filter ${quoteList(names)} matched no runnable scenario in ${where}; `
      + `${NO_STEP_CODE}, so nothing ran — write the step code, or list the scenario in the register`;
  }
  if (probe.heldInvoked > 0) {
    return `gherkin-node-test: the filter ${quoteList(names)} matched no runnable scenario, only wip-held ones, in ${where}; nothing ran`;
  }
  return `gherkin-node-test: the filter ${quoteList(names)} ran no scenario in ${where}; ${advice}`;
}

/**
 * Arm the end-of-file check for one runFeatures call.
 * @param {FilterProbe} probe @param {string} dir
 */
function installFilterGuard(probe, dir) {
  const check = () => {
    probe.judged = true;
    // Unit 37 (E2): nodeFlags, so that a filter written in NODE_OPTIONS is read too (`node <file>`).
    const line = filterRefusal(probe, dir, isBun || isDeno ? null : nodeFlags);
    if (line?.startsWith('gherkin-node-test: error[all-unmet]')) allUnmetFailed = true;
    return line;
  };
  // D184 (unit 36): on Bun only in a run the check knows is a selected one; not on Deno (declared).
  if (!isDeno && (!isBun || bunCheckRun().accepted?.partial)) selectionGuards.add({ probe, check });
  atEndOfFile(check);
}

/**
 * Ask `check` at the end of the test file; a line it returns is printed and turns the file red.
 * @param {() => string | null} check
 */
function atEndOfFile(check) {
  if (isDeno) {
    globalThis.addEventListener('unload', () => {
      const line = check();
      if (!line) return;
      console.error(line);
      /** @type {any} */ (globalThis).Deno.exit(1);
    });
    return;
  }
  // A rest parameter: a hook of bun:test that declares one is waited on as a callback.
  /** @type {(fn: (...given: any[]) => void) => void} */ (endHook)((...given) => {
    const line = check();
    if (!line) return;
    console.error(line);
    // Unit 37 (E2): Node running the file in one process (`node <file>`, isolation none) ends 0 on a throw in an after
    // hook, so the code is set too (redFromHook).
    redFromHook(given[0], 'no scenario ran: the run is red (see the gherkin-node-test line above)');
  });
}

/**
 * What the cross-file name check reads of one feature file: the file, the
 * feature name and the line of its `Feature:` header, and each scenario's
 * title, full test name and line (an outline's rows keep the outline's line).
 * @typedef {{ file: string, feature: string, featureLine: number,
 *   tests: { title: string, name: string, line: number }[] }} NameFacts
 */

/**
 * The facts of one parsed feature, for nameCollision.
 * @param {ParsedFeature} parsed @returns {NameFacts}
 */
function nameFacts(parsed) {
  return { file: path.resolve(parsed.file), feature: parsed.feature, featureLine: parsed.featureLine,
    tests: parsed.scenarios.map((sc) => ({ title: sc.name, name: `${parsed.feature} :: ${sc.name}`, line: sc.line })) };
}

/**
 * The one cross-file naming refusal of a directory, or null (D96, D145). Two
 * files that declare one feature name are `duplicate-feature-name`; two
 * scenarios of different files that would get one test name, though their
 * feature names differ, are `duplicate-test-name`. A title used twice in one
 * file is the older `duplicate-title` rule, not this one. Files are taken in
 * code-point order of their path, so the first of a pair is the same on every
 * runtime; the refusal's place is the first, and `other` the second. Outline
 * rows count by their expanded test names ("<outline title> [n]"), at the
 * outline's line. Pure: raises nothing, records nothing.
 * @param {NameFacts[]} facts
 * @returns {{ name: 'duplicate-feature-name' | 'duplicate-test-name', place: Place, detail: any } | null}
 */
function nameCollision(facts) {
  const sorted = [...facts].sort((a, b) => compareCodePoints(a.file, b.file));
  /** @type {Map<string, NameFacts>} */
  const byFeature = new Map();
  for (const f of sorted) {
    const first = byFeature.get(f.feature);
    if (!first) { byFeature.set(f.feature, f); continue; }
    return { name: 'duplicate-feature-name', place: featurePlace(first.file, first.featureLine),
      detail: { name: f.feature, other: featurePlace(f.file, f.featureLine) } };
  }
  /** @type {Map<string, { f: NameFacts, t: NameFacts['tests'][number] }>} */
  const byTest = new Map();
  for (const f of sorted) {
    for (const t of f.tests) {
      const first = byTest.get(t.name);
      if (!first) { byTest.set(t.name, { f, t }); continue; }
      if (first.f.file === f.file) continue; // one file: the duplicate-title rule
      return { name: 'duplicate-test-name', place: featurePlace(first.f.file, first.t.line),
        detail: { title: first.t.title, testName: t.name, other: featurePlace(f.file, t.line), otherTitle: t.title } };
    }
  }
  return null;
}

/**
 * Deliver a named refusal raised while a test file loads (D148, restating
 * D9): register one failing test of the runner's own, titled
 * `refused: <name>`, whose failure is the refusal itself; runFeatures then
 * raises the refusal on out of the test file, so nothing of the file after
 * the refused definition runs. Where the error leaves the file, Node, Bun and
 * vitest discard the file's registered tests and show the refusal as the
 * failed test file; Deno swallows such an error, and the registered test
 * shows it there. The record (see `refuse`) keeps the run red whatever the
 * user's code does with the error. One refusal per call, the first (D61).
 * @param {Error} err a refusal (see refusalNames)
 * @param {typeof registerTest} register
 */
function refusedAtLoad(err, register) {
  const entry = refusalsRaised.find((e) => e.err === err);
  const title = `refused: ${refusalNames.get(err)}`;
  register(title, {}, () => {
    if (entry) entry.shown = true;
    // D176 (unit 37): this test is a check of the runner's own that no recorder holds. Once it has run, the refusal is
    // shown, so an exit with 0 after it is judged by this mark.
    if (!inWorkerThread) looseCheckFailed ??= title;
    throw err;
  });
  // Deno installs no judge at a refusal (armRefusalGuards), so no end hook's exit would be judged there.
  if (isDeno && !inWorkerThread) installExitJudge();
}

/**
 * Discover and run every *.feature in `dir`, each against its OWN scoped
 * registry — one feature's step patterns can never match another feature's
 * steps, so there is no global step namespace to collide in.
 *
 * Guards registered alongside the scenarios:
 *  - every key in `definers` and every feature named in `wip` must match an
 *    existing feature file (a renamed feature can't silently strand its steps
 *    — or its allowlist entry);
 *  - within each feature, every step must match exactly one definition — no
 *    ambiguity, and (unless allowed by `wip`) no unbound steps, because
 *    unbound scenarios register as TODO, which node:test reports as PASSING.
 *    The failure message includes a paste-ready snippet per missing step.
 *    @skip'd scenarios are ratcheted too: skip means "don't run", never
 *    "don't bind";
 *  - `wip` itself is ratcheted: an entry whose feature (or scenario) has
 *    become fully bound FAILS until the entry is removed — an allowlist that
 *    could rot silently would hold the unbound-step ratchet open for nothing.
 *
 * `wip` entries come in two shapes. A feature basename holds the whole
 * feature open. `{ feature, scenarios }` holds open only the named scenarios
 * — by SOURCE title, so an outline's title covers every expanded row — and
 * keeps the full ratchet on the rest of the feature. Scenario wip means
 * "expected-unbound", never "skip": a listed scenario whose steps all happen
 * to be bound runs normally (and trips the staleness guard). The two shapes
 * are mutually exclusive per feature — a basename entry would silently
 * swallow a scenario list for the same feature, so that combination throws.
 *
 * One runFeatures call per test file, enforced: a second call in the same
 * test file registers a single failing test naming the fix and does nothing
 * else. See filesWithRunFeatures above for why (Deno silently swallows a
 * load-time throw once an earlier call has registered a test — a second call
 * is exactly where a bad definer or an unparseable feature would vanish).
 * Give each feature directory its own test file.
 *
 * Two things a run says on stderr (0.12.0). When a step fails, one line names
 * the feature file, the scenario, the step as written, its line and its role
 * — And, But and * resolved to the Given, When or Then they follow — just
 * before the failure propagates; what the step threw is rethrown untouched,
 * and the line is information only. And a name filter that runs no scenario
 * is red, per test file, on node, bun and Deno: this call registered a
 * runnable scenario and the file ended with none run. The runner's own
 * checks never count; a test that already failed outranks the refusal. On
 * node a skip pattern that leaves nothing to run is red too, and a second,
 * different --test-name-pattern is refused at load. Bound to vitest
 * (bindRunner), covered only with the reporter, per run. See the README for the lines'
 * exact text and the per-runtime limits.
 *
 * `manifest` (opt-in) names a file to receive the run manifest: one sorted
 * `{file, title, status}` NDJSON row per registered scenario (post-expansion —
 * outline rows land individually, exactly as they registered), written only
 * when the full run has been observed. See createManifestWriter for the
 * format and determinism rules. One manifest per runFeatures call — and since
 * the rule above is one call per test file, per feature directory. A second
 * call claiming a path this process already claimed is refused as a
 * registered failing test (see manifestClaims); calls in parallel processes
 * are out of any guard's sight — keep one path per feature directory.
 * Under Deno the write needs `--allow-write=<its directory>`.
 *
 * @param {string} dir directory containing .feature files
 * @param {Record<string, Definer<any>>} definers feature basename → step definer;
 *   annotate an entry `Definer<MyWorld>` to type its steps' world — the record
 *   stays `any` deliberately: each feature has its OWN world, and one type
 *   parameter here would collapse them all into one
 * `only` (vitest, with the reporter) makes the call a shard: a non-empty
 * array of feature basenames. The call still lists the whole directory but
 * parses, registers and runs only those features, so one directory's features
 * can be spread over test files and vitest's workers. Pass the WHOLE `wip`
 * list to every shard: each uses the entries for its own features, ignores
 * entries for features that belong to other shards, and an entry naming no
 * feature file fails once per run (in the shard running the first feature
 * file). A name in `only` with no feature file, and a definer for a feature
 * not in `only`, are registered failing tests. The reporter
 * (`gherkin-node-test/vitest/reporter`, in the vitest config's `reporters`)
 * writes the one manifest after a full run, turns the run red when a feature
 * file in a sharded directory is claimed by no test file or by two, and when
 * a whole-directory call and shards share a directory. Without the reporter a
 * call with `only` registers one failing test saying so — native node, bun
 * and Deno runs do not support `only`.
 *
 * @param {{ wip?: Iterable<WipEntry>, manifest?: string, only?: readonly string[], needs?: readonly any[], everyNeedMet?: true }} [opts] features
 *   (or scenarios) still bootstrapping (TODO allowed); run-manifest output
 *   path; the feature basenames this call runs (a shard)
 * @param {typeof registerTest} [register] test-registration hook; supplied by
 *   bindRunner, defaults to the runtime's native runner
 */
function runFeatures(dir, definers, opts = {}, register = registerTest) {
  // The one-call-per-file rule is native-runner-only. Both of its halves are
  // wrong under an injected runner: the Deno load-throw swallow it guards
  // against doesn't exist there (vitest reports a load-time throw as a
  // collection error, loudly), and its bookkeeping breaks — vitest's watch
  // mode re-executes a spec file inside a worker whose require cache (and so
  // filesWithRunFeatures) survives, so the second run of the SAME single call
  // would trip the guard.
  const native = register === registerTest;
  if (native && !isBun && !isDeno) {
    const conflict = nameFilterConflict(process.execArgv);
    if (conflict) throw new Error(conflict);
  }
  const testFile = currentTestFile();
  if (native && filesWithRunFeatures.has(testFile.key)) {
    registerFailingCheck(register, native, 'runFeatures: one call per test file',
      `runFeatures(${JSON.stringify(dir)}, …) is a second runFeatures call in ${testFile.display} — `
      + 'one call per test file: a load-time error in a later call (a non-function definer, an '
      + 'unparseable feature file) is silently swallowed under Deno once an earlier call has '
      + 'registered a test. Give each feature directory its own test file.');
    return;
  }

  // Normalize the wip allowlist into its two granularities. Shape errors
  // throw at load, like a bad definer: a malformed allowlist must not become
  // a silently narrower (or wider) one.
  /** @type {Set<string>} */
  const wip = new Set();
  /** @type {Map<string, Set<string>>} */
  const wipScenarios = new Map();
  for (const entry of opts.wip || []) {
    if (typeof entry === 'string') { wip.add(entry); continue; }
    const shaped = !!entry && typeof entry === 'object'
      && typeof entry.feature === 'string'
      && Array.isArray(entry.scenarios) && entry.scenarios.length > 0
      && entry.scenarios.every((t) => typeof t === 'string');
    if (!shaped) {
      throw new TypeError(
        `wip entry must be a feature basename or { feature, scenarios: [source titles] }, got ${JSON.stringify(entry)}`);
    }
    const titles = wipScenarios.get(entry.feature) || new Set();
    for (const t of entry.scenarios) titles.add(t);
    wipScenarios.set(entry.feature, titles);
  }
  for (const base of wipScenarios.keys()) {
    if (wip.has(base)) {
      throw new TypeError(
        `'${base}' is in wip both as a whole feature and per-scenario — the basename entry `
        + 'would silently swallow the scenario list; keep exactly one of the two');
    }
  }

  // A malformed manifest option throws at load, like a bad definer or a bad
  // wip entry: '' or a non-string must not silently become "no manifest" —
  // that would be coverage accounting that silently doesn't run, the exact
  // class the manifest exists to expose.
  if (opts.manifest !== undefined && (typeof opts.manifest !== 'string' || opts.manifest === '')) {
    throw new TypeError(`manifest must be a non-empty file path, got ${JSON.stringify(opts.manifest)}`);
  }

  // `only` makes this call a shard (see the sharding section). A malformed
  // value throws at load like a malformed wip: '' or [] must not silently
  // become "run everything" or "run nothing".
  /** @type {string[] | null} */
  let only = null;
  if (opts.only !== undefined) {
    const o = opts.only;
    if (!Array.isArray(o) || o.length === 0 || o.some((n) => typeof n !== 'string' || n === '')
      || new Set(o).size !== o.length) {
      throw new TypeError(
        `only must be a non-empty array of distinct feature basenames, got ${JSON.stringify(o)}`);
    }
    only = [...o];
  }
  // A shard needs the reporter: without it nothing writes the manifest, checks
  // the debt register's orphans, or notices a feature file no test file runs.
  // One failing test, nothing else registered — a shard must never run green
  // unwatched. The slot is consumed: this DID register.
  const shard = only ? shardRun() : null;
  if (only && !shard) {
    if (native) filesWithRunFeatures.add(testFile.key);
    registerFailingCheck(register, native, 'runFeatures: only needs the gherkin-node-test reporter',
      `runFeatures(${JSON.stringify(dir)}, …, { only }) found no gherkin-node-test reporter in this `
      + `run, or the worker's environment was cleared of ${SHARD_ENV} — a shard cannot run without it: the `
      + 'reporter writes the manifest, checks that every feature file is run by exactly one shard and that the '
      + 'shards agree. Add "gherkin-node-test/vitest/reporter" to `reporters` in the vitest config (and keep '
      + `${SHARD_ENV} in the environment a setup file leaves). Native node, bun and Deno runs do not support `
      + '`only`; run the whole directory.');
    return;
  }

  // Directory refusals are REGISTERED failing tests, not throws, for the
  // Deno-swallow reason the one-call rule documents — and they consume the
  // one-call slot, because they DID register. A missing directory would
  // otherwise surface as a raw ENOENT stack, and an empty one as a silently
  // green zero-scenario run: coverage accounting that quietly enforces
  // nothing, the exact class this runner exists to refuse.
  // D186 (unit 36): a fault of the feature folder is red under a name filter too, which leaves the registered refusal
  // out. On the runtime's own runner the fault is put on record and guarded as a refusal is, so that neither a filter
  // nor an end hook that exits can hide it. Nothing is thrown. A bound runner registers the failing test alone.
  const refuseFolder = (/** @type {string} */ title, /** @type {string} */ msg) => {
    const fault = { err: new Error(msg), shown: false, owner: null };
    registerFailingCheck(register, native, title, msg, () => { fault.shown = true; });
    if (!native) return;
    folderFaults.push(fault);
    armRefusalGuards(fault);
  };
  /** @type {string[]} */
  let files;
  try {
    files = fs.readdirSync(dir).filter((f) => f.endsWith('.feature')).sort();
  } catch (e) {
    // Total: every readdir failure is a registered refusal naming the path —
    // ENOENT and ENOTDIR are the fix-your-call cases with their own words; a
    // permission error keeps the OS detail. A raw stack here would be the
    // exact loudness-without-remedy this refusal exists to replace.
    const code = /** @type {any} */ (e)?.code;
    const [title, msg] = code === 'ENOENT'
      ? ['runFeatures: the feature directory is missing',
        `runFeatures: feature directory ${JSON.stringify(dir)} does not exist — nothing was enforced; `
        + 'point the runner at the directory holding the .feature files']
      : code === 'ENOTDIR'
        ? ['runFeatures: the feature path is not a directory',
          `runFeatures: ${JSON.stringify(dir)} is not a directory — nothing was enforced; `
          + 'point the runner at the directory holding the .feature files, not at a file']
        : ['runFeatures: the feature directory is unreadable',
          `runFeatures: cannot read feature directory ${JSON.stringify(dir)} — nothing was enforced: ${e}`];
    if (native) filesWithRunFeatures.add(testFile.key);
    refuseFolder(title, msg);
    return;
  }
  if (files.length === 0) {
    if (native) filesWithRunFeatures.add(testFile.key);
    refuseFolder('runFeatures: the feature directory is empty',
      `runFeatures: no .feature files were found in ${JSON.stringify(dir)} — nothing was enforced; `
      + 'add the feature files there, or point the runner at the directory holding them');
    return;
  }
  const bases = files.map(featureBase);
  // D174: the feature folder and the manifest path are resolved once, here, against the working folder of the call,
  // before any user code runs: a step (or a definer) that changes the working folder afterwards moves neither. Every
  // later path.resolve of them is then a no-op. A line that names the manifest or its pending file prints from the
  // folder of this moment too (D193); a refusal of the feature folder quotes it as written.
  const folder = path.resolve(dir);
  const manifestAt = opts.manifest ? path.resolve(opts.manifest) : null;
  // Where that folder is gone already (both paths were absolute), a line names the manifest from the feature folder.
  let askedFrom = folder;
  try { askedFrom = process.cwd(); } catch { /* see above */ }
  const realDir = fs.realpathSync(folder);

  // The filter guard (native runners only; see its comment). Every test this
  // call registers goes through `reg`, so a real failure is seen before the
  // guard could speak. A declared-debt todo placeholder never counts as one.
  /** @type {FilterProbe} */
  const probe = { runnable: 0, invoked: 0, held: 0, heldInvoked: 0, unregistered: 0, unregisteredInvoked: 0, unregisteredTitles: [],
    failed: false, scenarios: [], unmet: [], skippedByTag: 0,
    // Is this scenario's feature, or this scenario, listed in the debt register?
    inRegister: (parsed, sc) => {
      const base = featureBase(parsed.file);
      if (wip.has(base)) return true;
      const titles = wipScenarios.get(base);
      if (!titles) return false;
      const outline = parsed.outlines.find((o) => o.line === sc.line);
      return titles.has(outline ? outline.name : sc.name);
    } };
  const rawRegister = register;
  /** @type {typeof registerTest} */
  const tracked = (title, opts, fn) => rawRegister(title, opts, opts.todo ? fn : async () => {
    try { await fn(); } catch (e) { probe.failed = true; throw e; }
  });
  if (ownRunners.has(rawRegister)) ownRunners.add(tracked);
  if (native) register = tracked;

  // Validate and parse EVERYTHING before registering any test: a bad definer
  // or an unparseable feature must fail at load, before half a suite exists.
  // A named refusal raised here (a definer's define, D148) is delivered by
  // refusedAtLoad and raised on; every other throw propagates as before.
  /** @type {{ base: string, parsed: ParsedFeature, registry: StepRegistry<any> }[]} */
  let features = [];
  const recordedBefore = refusalsRaised.length;
  /** @type {Error | null} */
  let refused = null;
  const calledAt = callerPlace();
  /** @type {Map<string, any>} */
  let declaredNeeds = new Map();
  try {
    // A3, A4: the declarations of this call, judged before any definer runs.
    declaredNeeds = readNeedOptions(opts, calledAt);
    for (const file of files.filter((f) => !only || only.includes(featureBase(f)))) {
      const base = featureBase(file);
      const featureFile = path.join(dir, file);
      const definer = definers[base];
      if (definer !== undefined && typeof definer !== 'function') {
        throw new TypeError(`definer for "${base}" must be a function, got ${typeof definer}`);
      }
      const registry = new StepRegistry();
      // D175 (unit 36): an exit with code 0 while a definer runs: no scenario of this call has run, and no call is on
      // record yet for the exit judge. A listener that is there only while the definer runs.
      const cut = (/** @type {number} */ code) => {
        // Unit 37: an event emitted by hand is not the end of the process (see markExiting).
        if (/** @type {any} */ (ownProcess)._exiting === false || code !== 0 || process.exitCode || !filterIsReadable() || !(isBun || nodeShowsItsSelection())) return;
        // D176, D184 (unit 36, second closing step): nothing is registered yet, so whether the folder is wholly parked
        // is not judged here: it needs every definer and every check of the loading (step code, needs, names). A
        // judgement read from the files alone called folders parked that are red at a natural end. So the exit is red
        // over every folder. NARROWEST CHOICE, marked for the owner: over a wholly parked folder under a filter this
        // is red although the natural end is green.
        let line = `gherkin-node-test: ${refusalText('early-exit', null, { when: 'unrun' })}`;
        if (runIsSelected()) {
          // D184 (first review F2): a selection in which no scenario ran, on Node where the selection can be read: the
          // line the guard prints at a natural end. Not through the check on Bun, where the ruling asks it only of a
          // filter that matched a check.
          if (isBun || !native || [...selectionGuards].some((g) => g.probe.invoked > 0)) return;
          const guard = filterRefusal({ ...probe, runnable: 1 }, dir, nodeFlags);
          if (guard === null) return;
          line = guard;
        }
        console.error(line);
        process.exitCode = 1;
      };
      const watching = !inWorkerThread && !(/** @type {any} */ (globalThis).__vitest_worker__);
      if (watching) process.on('exit', cut);
      try {
        if (definer) definer(registry);
      } finally {
        if (watching) process.off('exit', cut);
      }
      // D61: one refusal per run, the first. A definer that caught its
      // refusal stops the call here; no later definer runs.
      if (refusalsRaised.length > recordedBefore) break;
      // D174: read where the call found it; the file keeps its name as given in messages.
      const parsed = parseFeatureOrRefuse(readFeatureText(path.join(folder, file)), featureFile);
      judgeNeedTags(parsed, declaredNeeds, dir);
      features.push({ base, parsed, registry });
    }
    // D77: a host said to have everything, and a declared need whose check
    // answered no. Judged at load for every call that passes `needs`, after
    // the tags (the first refusal of a call is the one, D61). Under vitest
    // sharding each shard that passes the list judges it on its own: declared
    // as a limit in the hand-over (the directory as a whole is the reporter's).
    // UNIT 12 (D77, D53): under the vitest reporter a shard (`only`) leaves the
    // judgement to the reporter, which names it once for the directory as a
    // whole (its claim carries the lacking declarations); without the
    // reporter, or in a whole-directory call, it is judged here at load.
    if (opts.everyNeedMet === true && !shard && refusalsRaised.length === recordedBefore) {
      for (const d of declaredNeeds.values()) {
        if (d.answer === false) refuse('host-lacks-need', d.place, { name: d.name, via: d.via });
      }
    }
    // D96, D145: the refusal is across files, so it is judged here, where the
    // directory's parsed features are in hand. A shard runs only some of the
    // files, but reads the names of every file of its directory (below), so
    // each shard of a refused folder is refused at load on its own, whatever
    // slice of the run it lands in, and nothing of the folder runs.
    if (refusalsRaised.length === recordedBefore) {
      const facts = features.map((f) => nameFacts(f.parsed));
      if (only) {
        // The files this shard does not run are read for their names only. A
        // fault in one of them is the business of the shard that runs it: a file
        // that cannot be read, does not parse, or is refused by the parser
        // through the frame is passed over here, and a refusal it recorded is
        // taken off the record (and marked shown, so its guards stand down), so
        // that exactly one shard, the one that runs the file, refuses it.
        for (const file of files.filter((f) => !only.includes(featureBase(f)))) {
          // D174: read (`at`) in the folder as resolved at the call, and named as the files this shard runs are, so that the
          // two sort and print alike after a definer moved the process.
          const at = path.join(folder, file);
          const named = path.join(dir, file);
          let text;
          try {
            // D149: bytes that are not UTF-8 are the refusal of the shard that runs the file.
            const read = decodeFeature(fs.readFileSync(at));
            if ('bad' in read) continue;
            text = read.text;
          } catch { continue; }
          const mark = refusalsRaised.length;
          try {
            facts.push(nameFacts(parseFeature(text, named)));
          } catch (e) {
            if (e instanceof GherkinSyntaxError) continue;
            if (e instanceof Error && refusalNames.has(e)) {
              for (const r of refusalsRaised.splice(mark)) r.shown = true;
              continue;
            }
            throw e;
          }
        }
      }
      const c = nameCollision(facts);
      if (c) refuse(c.name, c.place, c.detail);
    }
  } catch (e) {
    if (!(e instanceof Error) || !refusalNames.has(e)) throw e;
    refused = e;
  }
  // The record, not the throw: a definer that caught its refusal is refused
  // all the same (the first refusal of this call, D61).
  refused = refusalsRaised[recordedBefore]?.err ?? refused;
  if (refused) {
    if (native) filesWithRunFeatures.add(testFile.key);
    // D61: a refusal the same definer raised after catching the first is
    // folded under the first, which this call delivers and raises.
    for (const later of refusalsRaised.slice(recordedBefore)) if (later.err !== refused) later.shown = true;
    refusedAtLoad(refused, rawRegister);
    // D148: raised on out of the test file, so nothing of the file after the
    // refused definition runs.
    throw refused;
  }
  // D132: a file under the manifest's pending name that is not the runner's
  // is refused when the run starts, and never touched. Judged after the
  // definers, so a refused definition is the one refusal of the call (D61).
  if (manifestAt) {
    try {
      refuseForeignPending(realManifestPath(manifestAt), askedFrom);
    } catch (e) {
      let refusal = e;
      if (!(e instanceof Error) || !refusalNames.has(e)) {
        // D194: the manifest's path cannot be looked at (a file where its folder should be, a folder that may not be
        // entered, a link to itself, a pending file that cannot be read). Raised through the frame, so that a `try`
        // around the call does not end green.
        try {
          refuse('manifest-placing-failed', { file: manifestAt, from: askedFrom }, placingFailure(e));
        } catch (named) { refusal = named; }
      }
      if (native) filesWithRunFeatures.add(testFile.key);
      refusedAtLoad(/** @type {Error} */ (refusal), rawRegister);
      throw refusal;
    }
  }

  // The file's one-call slot is consumed HERE, after validation — a call that
  // threw its documented load-time error (bad definer, unparseable feature)
  // must not poison the slot: the corrected retry is still the file's first
  // *registering* call. Registrations start below, so from this point the
  // call is the one the rule permits.
  if (native) filesWithRunFeatures.add(testFile.key);
  // Armed only now: a call that threw its load-time error registers nothing,
  // so it has no end-of-file check to make (and bun refuses a hook added while
  // a test body is running — the in-process load-error tests do exactly that).
  if (native) installFilterGuard(probe, dir);

  // Created after validation, alongside the one-call slot: a call that threw
  // its load-time error never observed a full run, so it must not write.
  // A path another call already claimed is refused (see manifestClaims):
  // the refusal registers a failing test and withholds only the manifest —
  // every scenario below still registers and runs.
  /** @type {ManifestRecorder | null} */
  let recorder = null;
  const wholeRun = only ? null : shardRun();
  const live = shard || wholeRun;
  const liveIdentity = live ? [realDir, only ? [...only].sort().join('\u0000') : null, live.testFile, live.project] : [];
  // Every title this call registers, and the ones it registers as skipped
  // (its own @skip scenarios): the reporter needs the first to tell a test the
  // consumer's own code ran from the runner's, and the second to tell a
  // scenario the TEST FILE skipped from one the feature file did.
  /** @type {string[]} */
  const titles = [];
  /** @type {string[]} */
  const ownSkips = [];
  /** @type {string[]} */
  const heldTitles = [];
  // Unit 11, D164: a whole call on Bun that asks for a manifest hands it to the Bun check (see bunCheckRun), whatever
  // runner is bound (Bun's own, a stub, a wrapper): without the check it is red with `no-bun-check` and places nothing.
  const bunCheck = isBun && opts.manifest && !only && !wholeRun && !endOfFileHooks.has(rawRegister) ? bunCheckRun() : null;
  const bunClaiming = bunCheck?.accepted && !bunCheck.accepted.partial ? bunCheck.accepted : null;
  /** @type {string[]} every test title this call registers, for its claim */
  const bunTitles = [];
  if (bunClaiming) {
    const inner = register;
    /** @type {typeof registerTest} */
    register = (title, o, fn) => {
      bunTitles.push(title);
      return inner(title, o, fn);
    };
  }
  if (live) {
    const inner = register;
    /** @type {typeof registerTest} */
    register = (title, o, fn) => {
      titles.push(title);
      if (o.skip) ownSkips.push(title);
      if (o.todo) heldTitles.push(title); // an unbound placeholder (held, or with no register listing: see probe.unregisteredTitles)
      return inner(title, o, fn);
    };
    // Unit 10: the vitest entry's end hook goes with the wrapper, so that
    // runFeature arms the judging of pending timers (armTimerJudge).
    const end = endOfFileHooks.get(inner);
    if (end) endOfFileHooks.set(register, end);
    probe.onInvoke = () => {
      probe.onInvoke = undefined;
      writeShardFile(live.runDir, 'invoked', liveIdentity, {});
    };
  }
  if (shard && manifestAt) {
    // Shards of one directory legitimately share a manifest path, so the
    // in-process claim below does not apply; the reporter checks the paths.
    // Two calls in one test file over different features are legal, so the
    // part's identity includes the features the call runs.
    const manifestPath = manifestAt;
    const ran = features.map((f) => f.base).sort();
    const identity = [realDir, manifestPath, shard.testFile, shard.project, ran.join('\u0000')];
    const body = { dir: realDir, manifest: manifestPath, from: askedFrom, testFile: shard.testFile,
      project: shard.project, features: ran };
    /** @type {string | null} */
    let partFile = null;
    recorder = createManifestWriter(manifestAt, (rows, red, allUnmet) => {
      partFile = writeShardFile(shard.runDir, 'parts', identity, { ...body, rows, red, allUnmet });
    }, () => {
      // A re-invoked body (retry/repeats) after the part was written: withdraw
      // the part and leave a marker, so the reporter writes no manifest for
      // this directory.
      if (partFile) fs.rmSync(partFile, { force: true });
      writeShardFile(shard.runDir, 'poison', identity, body);
    }, (w, r) => {
      writeShardFile(shard.runDir, 'recorded', identity, { ...body, wrapped: w, recorded: r });
    }, undefined, undefined, null, null, folder, askedFrom);
  } else if (manifestAt) {
    // As the caller spelled it: the key of the one-path claim and its message.
    const manifest = /** @type {string} */ (opts.manifest);
    const identity = `${testFile.key}\u0000${dir}`;
    const claim = manifestClaims.get(manifest);
    if (claim && claim.identity !== identity) {
      registerFailingCheck(register, native, 'run manifest: one path per runFeatures call',
        `${JSON.stringify(manifest)} is already the manifest of the runFeatures call for `
        + `${JSON.stringify(claim.dir)} — two accounts sharing one path silently overwrite each `
        + 'other (last writer wins, each complete for only its own directory); give each feature '
        + 'directory its own manifest path');
    } else {
      manifestClaims.set(manifest, { identity, dir });
      if (wholeRun) {
        // D28 under vitest with the reporter: the reporter places the manifest
        // of a whole-directory call too, after it has seen the run's unhandled
        // errors, which a listener in the worker cannot see without making
        // vitest drop its own report (V2). The worker hands over its rows as a
        // part, as a shard does; a re-invoked body withdraws it (D30).
        const manifestPath = manifestAt;
        const partIdentity = [realDir, manifestPath, wholeRun.testFile, wholeRun.project, null];
        const body = { dir: realDir, manifest: manifestPath, from: askedFrom, testFile: wholeRun.testFile,
          project: wholeRun.project, features: bases, whole: true };
        /** @type {string | null} */
        let partFile = null;
        // Unit 29e (the owner's word of 2026-12-07): the call's registries, so that a refusal withholds the part only
        // when one of them raised it (D152), as on Node. DECIDED IN THE BUILD: only the whole call; a shard's recorder
        // keeps the older window (a question for the owner, in the hand-over of unit 29e).
        recorder = createManifestWriter(manifestAt, (rows, red, allUnmet) => {
          partFile = writeShardFile(wholeRun.runDir, 'parts', partIdentity, { ...body, rows, red, allUnmet });
        }, () => {
          if (partFile) fs.rmSync(partFile, { force: true });
          writeShardFile(wholeRun.runDir, 'poison', partIdentity, body);
        }, (w, r) => {
          // Unit 13: which scenarios recorded an outcome, as a shard's call writes it: the reporter judges a test file
          // that skipped a scenario of a whole-directory call (`untagged-skip`) from it.
          writeShardFile(wholeRun.runDir, 'recorded', partIdentity, { ...body, wrapped: w, recorded: r });
        }, undefined, new Set(features.map((f) => f.registry)), null, null, folder, askedFrom);
      } else {
        // D30: on a host runner with an end-of-file hook (the vitest entry), the
        // manifest is placed at the end of the test file, after any retries.
        const testPath = String(/** @type {any} */ (globalThis).Bun?.main ?? '');
        recorder = createManifestWriter(manifestAt, undefined, undefined, undefined, endOfFileHooks.get(rawRegister),
          new Set(features.map((f) => f.registry)),
          bunCheck ? { check: bunCheck, claimId: bunClaimId(testPath, realManifestPath(manifestAt)) } : null, null, folder, askedFrom);
      }
    }
  }

  // D162 (unit 13b): a call that asked for no manifest is judged for a scenario the test file skips, as one that asked
  // for it: the same recorder, which counts and writes nothing (judgeOnly). Under the vitest reporter (a shard or a
  // whole call) it only hands over which scenarios recorded an outcome; the reporter judges.
  if (!opts.manifest && !recorder) {
    // Second read of unit 13b, 3.1: on Bun, through the check, a call with no manifest that finds its test file skipped a
    // scenario says so to the check (a `skips` record), so that its failing end hook is not read as stray work of another
    // file and no manifest of the run is placed. Nothing is written unless the file skipped.
    const skipCheck = isBun && !only && !wholeRun && !endOfFileHooks.has(rawRegister) ? bunCheckRun() : null;
    const skipFolder = skipCheck?.accepted && !skipCheck.accepted.partial ? skipCheck.accepted.folder : null;
    const identity = [realDir, null, live ? live.testFile : null, live ? live.project : null, only ? [...only].sort().join('\u0000') : null];
    recorder = createManifestWriter(/** @type {any} */ (null), live ? () => {} : undefined, undefined,
      live ? (w, r) => { writeShardFile(live.runDir, 'recorded', identity, { dir: realDir, manifest: null, testFile: live.testFile, project: live.project, wrapped: w, recorded: r }); } : undefined,
      live ? undefined : endOfFileHooks.get(rawRegister), undefined, null,
      skipFolder ? () => {
        const testPath = String(/** @type {any} */ (globalThis).Bun?.main ?? '');
        writeRunRecord(path.join(skipFolder, 'skips', `${bunClaimId(testPath, `skips:${realDir}`)}.json`), { testFile: testPath });
      } : null, folder);
  }

  // The call's own checks: with a manifest, the recorder counts them, so that
  // only a run that ran them all places (see ManifestRecorder.check).
  /** @param {string} title @param {() => any} fn */
  const checkTest = (title, fn) => register(title, {}, recorder ? recorder.check(fn, title) : fn);
  const wipOrphans = () => {
    const wipOrphaned = [...wip, ...wipScenarios.keys()].filter((k) => !bases.includes(k));
    assert.deepStrictEqual(wipOrphaned, [], `wip entries with no matching .feature in ${dir}: ${wipOrphaned.join(', ')}`);
  };
  if (only) {
    checkTest('only names and step definers map to feature files this call runs', () => {
      const missing = only.filter((k) => !bases.includes(k));
      assert.deepStrictEqual(missing, [], `only names with no matching .feature in ${dir}: ${missing.join(', ')}`);
      const stray = Object.keys(definers).filter((k) => !only.includes(k));
      assert.deepStrictEqual(stray, [],
        `definers for features this call does not run (not in only) in ${dir}: ${stray.join(', ')}`);
    });
    // The whole wip list reaches every shard, so the orphan check must fail
    // once per run, not once per shard: only the shard that runs the first
    // feature file (sorted) registers it. A wip entry for a feature that
    // exists but belongs to another shard is that shard's business.
    if (only.includes(bases[0])) checkTest('wip entries map only to existing feature files', wipOrphans);
  } else {
    checkTest('step definers and wip entries map only to existing feature files', () => {
      const orphaned = Object.keys(definers).filter((k) => !bases.includes(k));
      assert.deepStrictEqual(orphaned, [], `definers with no matching .feature in ${dir}: ${orphaned.join(', ')}`);
      wipOrphans();
    });
  }

  // D139, D53: a declared need that no tag of this call names. Judged in a call
  // that runs the whole directory, as one of its checks, so that only a run that
  // ran every check is judged: a name filter skips this test and is never red
  // for it. A shard (`only`) never judges it: the directory as a whole is the
  // reporter's to judge (see the hand-over: not built for vitest shards yet).
  if (!only && declaredNeeds.size > 0) {
    checkTest('host needs: every declared need is used', () => {
      const used = usedNeedNames(features);
      for (const d of declaredNeeds.values()) {
        if (used.has(d.name)) continue;
        const before = refusalsRaised.length;
        try {
          refuse('unused-need', d.place, { name: d.name, dir, via: d.via }, features[0].registry); // on record, owned by this call (D152): the manifest is withheld (D21, review F2)
        } catch (e) {
          // this test shows it: the refusal guards must not show it again (second read, F1.1)
          for (const r of refusalsRaised.slice(before)) r.shown = true;
          throw e;
        }
      }
    });
  }
  const unmetReport = () => {
    // A7: the line of each scenario this host cannot run, printed when the run
    // reaches this check (a printed load-time line is lost on vitest).
    // Under the vitest reporter the lines travel in the claims and the reporter prints them once.
    if (!live && needCtx.lines.length > 0) console.error(needCtx.lines.join('\n'));
  };

  /** @type {{ declared: Map<string, any>, lines: string[] }} */
  const needCtx = { declared: declaredNeeds, lines: [] };
  if (declaredNeeds.size > 0) checkTest('host needs: the scenarios this host could not run are reported', unmetReport);
  for (const { base, parsed, registry } of features) {
    const titles = wipScenarios.get(base);
    const mode = wip.has(base) ? 'unambiguous'
      : titles ? 'complete outside wip and unambiguous'
        : 'complete and unambiguous';
    checkTest(`${base} :: step definitions are ${mode}`, () => {
      const allSteps = [...parsed.background, ...parsed.scenarios.flatMap((s) => s.steps)];
      const ambiguous = allSteps
        .filter((s) => registry.steps.filter((d) => s.text.match(d.re)).length > 1)
        .map((s) => `"${s.text}"`);
      assert.strictEqual(ambiguous.length, 0, `steps matching >1 definition: ${ambiguous.join('; ')}`);
      /** @param {Step[]} steps */
      const unbound = (steps) => [...new Set(steps.filter((s) => !registry.find(s.text)).map((s) => s.text))];
      if (wip.has(base)) {
        // The staleness half of the ratchet: an allowlist that could rot
        // silently would hold the unbound-step check open for nothing.
        assert.notStrictEqual(unbound(allSteps).length, 0,
          `'${base}' is fully bound — remove it from wip; the entry now only holds the unbound-step ratchet open`);
        return;
      }
      if (!titles) {
        const unresolved = unbound(allSteps);
        assert.strictEqual(unresolved.length, 0,
          `unbound steps would register as TODO (passing); bind them or add '${base}' to wip:\n\n`
          + unresolved.map((t) => `// ${t}\n${buildSnippet(t)}`).join('\n\n'));
        return;
      }
      // Scenario-scoped wip. Titles are SOURCE titles: a plain scenario's
      // name, or an outline's pre-substitution title covering every expanded
      // row (expanded scenarios keep their outline's source line — the same
      // resolution duplicateTitles uses). The duplicate-title rejection is
      // what makes a source title an unambiguous address here.
      /** @type {Map<number, string>} */
      const outlineByLine = new Map(parsed.outlines.map((o) => [o.line, o.name]));
      /** @param {ParsedFeature['scenarios'][number]} sc */
      const sourceTitle = (sc) => outlineByLine.get(sc.line) ?? sc.name;
      const known = new Set(parsed.scenarios.map(sourceTitle));
      const unknown = [...titles].filter((t) => !known.has(t));
      assert.deepStrictEqual(unknown, [],
        `wip scenario titles with no matching Scenario/Scenario Outline in ${parsed.file}: `
        + unknown.map((t) => `'${t}'`).join(', '));
      // Background steps belong to every scenario, so they are enforced
      // exactly as often as an enforced scenario exists to carry them.
      const enforced = parsed.scenarios.filter((sc) => !titles.has(sourceTitle(sc)));
      const unresolved = unbound(enforced.flatMap((sc) => [...parsed.background, ...sc.steps]));
      assert.strictEqual(unresolved.length, 0,
        `unbound steps would register as TODO (passing); bind them or add their scenarios to '${base}''s wip entry:\n\n`
        + unresolved.map((t) => `// ${t}\n${buildSnippet(t)}`).join('\n\n'));
      // Per-scenario staleness, same ratchet as the whole-feature form.
      const stale = [...titles].filter((t) => parsed.scenarios
        .filter((sc) => sourceTitle(sc) === t)
        .every((sc) => unbound([...parsed.background, ...sc.steps]).length === 0));
      assert.deepStrictEqual(stale, [],
        `wip scenarios in '${base}' are fully bound — remove them from the wip entry: `
        + stale.map((t) => `'${t}'`).join(', '));
    });

    runFeature(parsed, registry, register, recorder, probe, needCtx);
  }
  // D48 (review of unit 12, F4): on a bound runner without the reporter nothing sees the end of the
  // file, so a call that registered no runnable scenario and holds an unmet one fails by its own
  // check, at once: no filter can make such a call run anything.
  if (!native && !live && probe.runnable === 0 && probe.unmet.length > 0) {
    checkTest('host needs: some scenario ran', () => { throw new Error((allUnmetLine(probe, dir, null) ?? 'all-unmet').replace(/^gherkin-node-test: /, '')); });
  }
  if (live) {
    // The reporter's filter guard (per RUN, see vitest-reporter.mjs): how many
    // runnable scenario bodies this call registered (counted exactly as the
    // native probe counts them), and the file that says one was invoked.
    writeShardFile(live.runDir, 'calls', liveIdentity, { dir: realDir, testFile: live.testFile,
      project: live.project, runnable: probe.runnable, held: probe.held, titles,
      // unit 12: the scenarios this host could not run, and the needs they name (the reporter's all-unmet)
      unmet: probe.unmet.length, skippedByTag: probe.skippedByTag, unmetNeeds: [...new Set(probe.unmet.flatMap((u) => u.needs))],
      // held: listed in the register; unregistered: no step code and in no register (D32)
      heldTitles: heldTitles.filter((t) => !probe.unregisteredTitles.includes(t)),
      unregisteredTitles: probe.unregisteredTitles });
    // The reporter's view of this call: one claim per feature it runs (a
    // whole-directory call claims the directory itself, feature: null). Each
    // claim carries the call's whole debt register (normalized, sorted), so the
    // reporter can refuse shards of one directory that were given different
    // registers, and the directory as spelled, so it can refuse two spellings
    // of one directory (they would write mixed `file` paths). Written after the
    // registrations so it can carry the call's own @skip titles.
    const manifestPath = manifestAt;
    const wipList = [
      ...[...wip].map((f) => JSON.stringify(f)),
      ...[...wipScenarios].map(([f, t]) => JSON.stringify({ feature: f, scenarios: [...t].sort() })),
    ].sort();
    for (const feature of only ? features.map((f) => f.base) : [null]) {
      writeShardFile(live.runDir, 'claims', [realDir, feature, live.testFile, live.project, manifestPath], {
        // second read of unit 13b, 3.2 (b): the manifest path is part of the identity, so a call with none beside one that
        // asks for it does not overwrite its claim.
        dir: realDir, spelled: folder, feature, testFile: live.testFile,
        project: live.project, manifest: manifestPath, from: askedFrom, wip: wipList, ownSkips,
        // unit 12 (D53, D77): what the reporter judges for the directory as a whole, and the A7 lines it prints
        needs: { declared: [...declaredNeeds.values()].map((d) => ({ name: d.name, place: d.place, via: d.via, lacking: d.answer === false })),
          used: [...usedNeedNames(features)].sort(), everyNeedMet: opts.everyNeedMet === true, lines: needCtx.lines },
        // the call's scenario tests, and every other test it registered (its checks)
        scenarios: probe.scenarios, checks: titles.filter((t) => !probe.scenarios.includes(t)),
        // unit 13 (D39): where each scenario test is in its feature file, for `untagged-skip`
        places: recorder ? recorder.places() : {},
      });
    }
  }
  // Unit 11: the claim, written while the test file loads, so that a file whose
  // run ends before its pending file is written is still known to the check
  // (part A2 row 18, the check's wording): which manifest, which test file,
  // which scenario tests (with the row each records) and which checks of the
  // call. Only a call that owns its manifest (no other call of the process
  // claimed the path) has a recorder and so a claim.
  if (bunClaiming && recorder && manifestAt) {
    const testPath = String(/** @type {any} */ (globalThis).Bun?.main ?? '');
    const m = realManifestPath(manifestAt);
    const base = path.dirname(manifestAt);
    const scenarios = features.flatMap(({ parsed }) => parsed.scenarios.map((sc) => ({
      test: `${parsed.feature} :: ${sc.name}`,
      file: path.relative(base, path.join(folder, path.basename(parsed.file))).split(path.sep).join('/'),
      title: sc.name,
    })));
    const scenarioTests = new Set(scenarios.map((s) => s.test));
    writeRunRecord(path.join(bunClaiming.folder, 'claims', `${bunClaimId(testPath, m)}.json`), {
      testFile: testPath, manifest: m, asked: manifestAt, from: askedFrom, dir: realDir, features: features.map((f) => f.parsed.feature),
      scenarios, checks: bunTitles.filter((t) => !scenarioTests.has(t)),
    });
  }
  // D165: every scenario of the call is unmet on this host: the run is red (all-unmet) and places no manifest.
  if (probe.runnable === 0 && probe.unmet.length > 0) recorder?.withholdAllUnmet(() => native && !probe.judged);
  // Every row source is now known. A call registers at least two checks of its
  // own, so this never places: the last scenario or check to run does.
  recorder?.done();
}

module.exports = {
  parseFeature, lintFeature, lintStepDefinitionSource, StepRegistry, executeSteps,
  runFeature, runFeatureFile, runFeatures, need,
  bindRunner, DataTable, buildSnippet, GherkinSyntaxError,
  // Internal: the vitest entry hands in vitest's afterAll for its test function (D30). Not public API.
  adapterEndOfFile: (/** @type {Function} */ testFn, /** @type {(fn: () => any) => void} */ hook) => {
    endOfFileByTest.set(testFn, hook);
  },
  // Internal: the reporter's half of the sharding protocol. Not public API.
  shardProtocol: { SHARD_ENV, SHARD_KINDS, manifestText, testFileKey, NO_STEP_CODE },
  // Internal: the named-refusal frame, for the runner's own tests. Not public API.
  refusalFrame: { REFUSAL_NAMES, refuse, refusalText, featurePlace, callerPlace, sameFile, failureFirstLine },
  // The placing sequence (D62, D132), for the vitest reporter, the Bun check
  // (unit 11) and the tests.
  manifestFiles: { placeManifest, writePending, placeFromPending, removeOwnPending, placingFailure, pendingPath, pendingText,
    pendingState, realManifestPath, isOldLeftover, withheldAsRed, placeText, PENDING_SUFFIX, PENDING_MARK },
  // Internal: the Bun check's half in the runner (unit 11), for bun-check.js and the tests. Not public API.
  bunCheck: { BUN_RUN_ENV, BUN_CHECK_MARK, bunCheckRun, bunFailureMessage, writeRunRecord },
  // Internal: the fixed list of refused characters, for the runner's own tests and the case tables. Not public API.
  refusedCharacters: { REFUSED_CHARACTERS, findRefusedCharacter, findInvalidUtf8, decodeFeature },
  // Internal: the record of timers (unit 10), for the runner's own tests. Not public API.
  timerRecord: { state: timerState, inScenarioLife, timerPending },
  // Internal: how the guard reads a handler's source, for the runner's own tests. Not public API.
  handlerReading: { signatureOfSource },
};
