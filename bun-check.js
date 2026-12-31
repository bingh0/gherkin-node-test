#!/usr/bin/env bun
// @ts-check
'use strict';
// bun-check.js -- the command gnt-bun-test: the Bun check (D82, D83, D94,
// D118, D129, D130, D131; part A6 of the names proposal; unit 11).
//
// On Bun the runner cannot see a failure that did not come through a step
// (D26). So on Bun a full run that asked for a manifest leaves it under its
// pending name, and this check, which starts Bun and runs after the tests,
// compares the pending files with how Bun ended and with Bun's own report
// file, and moves a manifest into its real place only if everything agrees.
//
//   gnt-bun-test [arguments for bun test]
//
// 1. Refuse an argument the check cannot honour (bun-check-argument).
// 2. Read the project's Bun configuration for a report path (D118).
// 3. Make the run folder in the system's temporary folder, outside the
//    project, with the preload that marks the Bun it starts (see bunCheckRun
//    in index.js) and the folders the runner writes its claims and outcomes
//    into; record the SHA-256 of whatever is at the report's path (D131).
// 4. Start `bun test`, with GNT_BUN_RUN=<run id>:<run folder>.
// 5. Judge (judge, below, whose rules are the table of
//    test/bun-check-table.test.js); place every manifest by placeFromPending
//    when everything agrees, or print every refusal, sorted, place nothing,
//    and end with a failure code (D94, D129).
// 6. Remove the run folder, the check's own report with it (D118).
//
// The exported functions are the check's rules, for the tests; the command
// runs only when this file is the program.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
// The runner's internal exports (not in index.d.ts, which types the public API).
const gnt = /** @type {any} */ (require('./index.js'));

const { refusalText, featurePlace, failureFirstLine } = gnt.refusalFrame;
const { pendingPath, pendingState, placeFromPending, placingFailure, withheldAsRed, placeText, PENDING_MARK } = gnt.manifestFiles;
const { BUN_RUN_ENV, BUN_CHECK_MARK } = gnt.bunCheck;

// --- The arguments (part B1, questions 4, 5 and 13) ---------------------------
//
// Bun 1.4.4 ignores an option it does not know, and a value-taking option may
// take the next argument as its value, so the check accepts only the options
// it knows and refuses any other rather than guess (measured: `--frobnicate`
// is ignored by Bun; `--timeout 100` and `-t c` take the next argument;
// `--parallel <path>` and `--changed <path>` do not).

/** Options that change nothing the check judges. Value: 'none', 'value' (=v or the next argument) or 'optional' (=v only). */
const PASSED = new Map(/** @type {[string, 'none' | 'value' | 'optional'][]} */ ([
  ['--timeout', 'value'], ['-u', 'none'], ['--update-snapshots', 'none'], ['--todo', 'none'],
  ['--retry', 'value'], ['--pass-with-no-tests', 'none'], ['--randomize', 'none'], ['--seed', 'value'],
  ['--coverage', 'none'], ['--coverage-reporter', 'value'], ['--coverage-dir', 'value'],
  ['--only-failures', 'none'], ['--max-concurrency', 'value'], ['--parallel', 'optional'],
  ['--parallel-delay', 'value'], ['--isolate', 'none'], ['--no-isolate', 'none'], ['--timings', 'value'],
  ['--update-timings', 'none'], ['--no-orphans', 'none'], ['--preload', 'value'],
]));
/** Options that make the run partial: Bun runs some of the tests. */
const PARTIAL = new Map(/** @type {[string, 'none' | 'value' | 'optional'][]} */ ([
  ['-t', 'value'], ['--test-name-pattern', 'value'], ['--shard', 'value'], ['--changed', 'optional'],
  ['--path-ignore-patterns', 'value'], ['--only', 'none'],
]));
const WATCH_FIX = 'Use bun test --watch -t "<Feature> :: <Scenario>" while working: a filtered run is not a full run, so it needs no check.';
const FILTER_FIX = 'Leave it out; a run of bun test with a name filter (-t "<Feature> :: <Scenario>") is not a full run and needs no check.';
/** Options refused, with the reason and the fix (part A2 row 37). @type {Map<string, { why: string, fix: string }>} */
const REFUSED = new Map([
  ['--watch', { why: 'which runs the tests again on every change, and the check judges one run that has ended', fix: WATCH_FIX }],
  ['--hot', { why: 'which runs the tests again on every change, and the check judges one run that has ended', fix: WATCH_FIX }],
  ...['--reporter', '--reporter-outfile', '--dots'].map((o) => /** @type {[string, { why: string, fix: string }]} */ ([o, {
    why: 'which chooses Bun\'s report, and the report the check reads is its own unless the project\'s Bun configuration names one (D118)',
    fix: 'Leave it out; to keep a report of your own, name it in bunfig.toml as [test.reporter] junit = "<path>".' }])),
  ['--rerun-each', { why: 'which runs every test file several times, so the report lists each scenario more than once and no run is one account', fix: FILTER_FIX }],
  ['--concurrent', { why: 'which runs the tests of a file at once, so the runner cannot tell which scenario was running when a failure came (D18, D67)', fix: FILTER_FIX }],
  ['--bail', { why: 'which stops the run at a failure, so the run is not full and its manifest cannot be judged', fix: 'Leave it out: a failure turns the run red without it.' }],
  ['--cwd', { why: 'which runs the tests in another folder than the one the check reads the configuration and the report from', fix: 'Leave it out, and start the check in that folder.' }],
  ...['--help', '-h', '--version', '-v'].map((o) => /** @type {[string, { why: string, fix: string }]} */ ([o, {
    why: 'which makes Bun print and run no test', fix: 'Run bun test --help or bun --version directly.' }])),
  ['--test-worker', { why: 'an option Bun keeps for its own workers', fix: 'Leave it out.' }],
  // Bun 1.4.5 ignores -c=<file> and 1.5.0 reads it (measured, unit 40): one spelling, which every Bun reads.
  ['--config', { why: 'and the check takes a configuration only when it is written --config=<file>', fix: 'Write it as --config=<file>.' }],
  ['-c', { why: 'and the check takes a configuration only when it is written --config=<file>', fix: 'Write it as --config=<file>.' }],
  ['--', { why: 'after which the check cannot tell an option from a test path', fix: 'Leave it out.' }],
]);

/**
 * Read the arguments given to the check.
 * @param {string[]} args
 * @returns {{ refused: { arg: string, why: string, fix: string } | null, partial: boolean, config: string | null, args: string[] }}
 */
function parseArguments(args) {
  let partial = false;
  /** @type {string | null} */
  let config = null;
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (!arg.startsWith('-')) { partial = true; continue; } // a test path: Bun runs the files it matches
    const eq = arg.indexOf('=');
    const name = eq < 0 ? arg : arg.slice(0, eq);
    const refused = REFUSED.get(name);
    if (refused && !(name === '--config' && eq > 0)) return { refused: { arg: JSON.stringify(arg), ...refused }, partial, config, args };
    if (name === '--config') {
      config = arg.slice(eq + 1);
      if (config === '') return { refused: { arg: JSON.stringify(arg), why: 'with no value after it', fix: 'Give it its value, as --config=<file>.' }, partial, config: null, args };
      continue;
    }
    const kind = PASSED.get(name) ?? PARTIAL.get(name);
    if (kind === undefined || (kind === 'none' && eq >= 0)) {
      return { refused: { arg: JSON.stringify(arg), why: 'an argument the check does not know, so it cannot tell whether the run is full or where Bun writes its report',
        fix: 'Leave it out of the check. To use it while working, run bun test with it and a name filter (-t "<Feature> :: <Scenario>"), which needs no check.' }, partial, config, args };
    }
    if (PARTIAL.has(name)) partial = true;
    if (kind === 'value' && eq < 0) {
      if (i + 1 >= args.length) return { refused: { arg: JSON.stringify(arg), why: 'with no value after it', fix: `Give it its value, as ${name}=<value>.` }, partial, config, args };
      i += 1;
    }
  }
  return { refused: null, partial, config, args };
}

// --- The project's Bun configuration (D118; part B1, question 6) -------------
//
// Measured on Bun 1.4.4: Bun reads ./bunfig.toml of the folder it starts in,
// or the file given as --config=<file>, and no other (not .bunfig.toml, not a
// parent folder's, and not the global file under $HOME or
// $XDG_CONFIG_HOME for the report); a report path there wins over the
// command line's; it is relative to the folder Bun starts in; and these forms
// all name it: [test.reporter] junit = "...", [test] reporter.junit = "...",
// [test] reporter = { junit = "..." }, test.reporter.junit = "..." at the top,
// a quoted key, a literal string. The reader below reads TOML's grammar for
// keys, tables, strings, inline tables and arrays, and finds the key
// test.reporter.junit; it refuses (throws a ConfigError) where the file is
// beyond that grammar or the key is not a plain string, rather than guess.

class ConfigError extends Error {}

// The first review's F3: a setting that does what a refused argument does.
// Measured on Bun 1.4.4 (fix round): of [test] concurrentTestGlob, concurrent,
// rerunEach, bail, reporter.dots, retry, randomize, onlyFailures,
// pathIgnorePatterns and maxConcurrency, only concurrentTestGlob changes how
// the tests run in a way the check refuses as an argument (--concurrent: the
// tests of a file run at once). The others have no effect on a run of
// bun test, or do what an argument the check passes on does.
/** @type {Map<string, { why: string }>} */
const REFUSED_SETTINGS = new Map([
  ['test.concurrentTestGlob', { why: /** @type {{ why: string }} */ (REFUSED.get('--concurrent')).why }],
]);

/**
 * The report path a Bun configuration names, or null.
 * @param {string} text the file's text
 * @returns {string | null}
 */
function reportPathFromConfig(text) {
  return readBunConfig(text).junit;
}

/**
 * What the check reads in a Bun configuration: the report path it names, or
 * null, and the first setting the check refuses (REFUSED_SETTINGS), or null.
 * @param {string} text the file's text
 * @returns {{ junit: string | null, refused: { key: string, line: number } | null }}
 */
function readBunConfig(text) {
  let i = text.startsWith('\uFEFF') ? 1 : 0; // a byte-order mark: Bun reads past it
  let line = 1;
  /** @param {string} why @returns {never} */
  const fail = (why) => { throw new ConfigError(`line ${line}: ${why}`); };
  const peek = (/** @type {number} */ k = 0) => text[i + k];
  const skipSpace = () => { while (peek() === ' ' || peek() === '\t') i += 1; };
  const skipComment = () => { if (peek() === '#') while (i < text.length && peek() !== '\n') i += 1; };
  // Whitespace, newlines and comments (inside arrays and between lines).
  const skipAll = () => {
    for (;;) {
      skipSpace();
      skipComment();
      if (peek() === '\r' && peek(1) === '\n') i += 1;
      if (peek() === '\n') { i += 1; line += 1; continue; }
      return;
    }
  };
  const endOfLine = () => {
    skipSpace();
    skipComment();
    if (peek() === '\r' && peek(1) === '\n') i += 1;
    if (i < text.length && peek() !== '\n') fail(`unexpected "${peek()}" after a value`);
  };
  /** A basic string, after its opening quote. @param {boolean} multi */
  const basic = (multi) => {
    let out = '';
    for (;;) {
      if (i >= text.length) fail('a string is not closed');
      const c = text[i];
      if (multi && text.startsWith('"""', i)) {
        // Up to two quotes may stand just before the closing three.
        let q = 3;
        while (q < 5 && text[i + q] === '"') q += 1;
        i += q;
        return out + '"'.repeat(q - 3);
      }
      if (!multi && c === '"') { i += 1; return out; }
      if (c === '\n') { if (!multi) fail('a string is not closed on its line'); line += 1; out += c; i += 1; continue; }
      if (c === '\\') {
        const e = text[i + 1];
        const simple = /** @type {Record<string, string>} */ ({ b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\', e: '\u001b' });
        if (e in simple) { out += simple[e]; i += 2; continue; }
        if (e === 'u' || e === 'U' || e === 'x') {
          const n = e === 'u' ? 4 : e === 'U' ? 8 : 2;
          const hex = text.slice(i + 2, i + 2 + n);
          if (!new RegExp(`^[0-9A-Fa-f]{${n}}$`).test(hex)) fail('a string holds a bad escape');
          const point = parseInt(hex, 16);
          if (point > 0x10ffff || (point >= 0xd800 && point <= 0xdfff)) fail('a string holds a bad escape');
          out += String.fromCodePoint(point);
          i += 2 + n;
          continue;
        }
        if (multi && /[ \t\r\n]/.test(e ?? '')) {
          // A line-ending backslash: the newline and the whitespace after it go.
          i += 1;
          while (/[ \t\r\n]/.test(peek() ?? '')) { if (peek() === '\n') line += 1; i += 1; }
          continue;
        }
        fail('a string holds a bad escape');
      }
      out += c;
      i += 1;
    }
  };
  /** A literal string, after its opening quote. @param {boolean} multi */
  const literal = (multi) => {
    const close = multi ? "'''" : "'";
    const end = text.indexOf(close, i);
    if (end < 0) fail('a string is not closed');
    let out = text.slice(i, end);
    if (!multi && out.includes('\n')) fail('a string is not closed on its line');
    i = end + close.length;
    if (multi) while (peek() === "'") { out += "'"; i += 1; }
    line += (out.match(/\n/g) ?? []).length;
    return out;
  };
  /** A string, if one starts here. @returns {string | null} */
  const string = () => {
    // A newline just after the opening quotes is trimmed: LF or CRLF (TOML 1.0).
    const trim = () => { if (peek() === '\r' && peek(1) === '\n') i += 1; if (peek() === '\n') { i += 1; line += 1; } };
    if (text.startsWith('"""', i)) { i += 3; trim(); return basic(true); }
    if (text.startsWith("'''", i)) { i += 3; trim(); return literal(true); }
    if (peek() === '"') { i += 1; return basic(false); }
    if (peek() === "'") { i += 1; return literal(false); }
    return null;
  };
  /** A dotted key. @returns {string[]} */
  const key = () => {
    /** @type {string[]} */
    const parts = [];
    for (;;) {
      skipSpace();
      const quote = peek();
      if (quote === '"' || quote === "'") {
        i += 1;
        parts.push(quote === '"' ? basic(false) : literal(false));
      } else {
        const m = /^[A-Za-z0-9_-]+/.exec(text.slice(i, i + 256));
        if (!m) fail('a key is expected');
        parts.push(/** @type {RegExpExecArray} */ (m)[0]);
        i += /** @type {RegExpExecArray} */ (m)[0].length;
      }
      skipSpace();
      if (peek() !== '.') return parts;
      i += 1;
    }
  };
  /** @type {{ path: string[], value: string | null, line: number }[]} */
  const found = [];
  /** @param {string[]} p */
  const underReporter = (p) => p.length >= 2 && p[0] === 'test' && p[1] === 'reporter';
  /** @type {{ key: string, line: number }[]} */
  const settings = [];
  /** A key at or under a refused setting is that setting. @param {string[]} p */
  const setting = (p) => {
    const k = p.slice(0, 2).join('.');
    if (p.length >= 2 && REFUSED_SETTINGS.has(k)) settings.push({ key: k, line });
  };
  /** A value; records what lies under test.reporter. @param {string[]} at */
  const value = (at) => {
    const at0 = line;
    setting(at);
    const s = string();
    if (s !== null) { if (underReporter(at)) found.push({ path: at, value: s, line: at0 }); return; }
    if (peek() === '[') {
      i += 1;
      for (;;) {
        skipAll();
        if (peek() === ']') { i += 1; break; }
        value([...at, '[]']);
        skipAll();
        if (peek() === ',') { i += 1; continue; }
        if (peek() === ']') { i += 1; break; }
        fail('an array is not closed');
      }
      if (underReporter(at)) found.push({ path: at, value: null, line: at0 });
      return;
    }
    if (peek() === '{') {
      i += 1;
      skipSpace();
      if (peek() === '}') { i += 1; return; }
      for (;;) {
        const k = key();
        if (peek() !== '=') fail('"=" is expected after a key');
        i += 1;
        skipSpace();
        value([...at, ...k]);
        skipSpace();
        if (peek() === ',') { i += 1; continue; }
        if (peek() === '}') { i += 1; return; }
        fail('an inline table is not closed on its line');
      }
    }
    // A number, a boolean, a date or a time: up to a separator; a date and a
    // time may be parted by one space.
    const m = /^[0-9A-Za-z_+\-.:]+(?: [0-9]{2}:[0-9]{2}(?::[0-9]{2}(?:\.[0-9]+)?)?(?:[Zz]|[+-][0-9]{2}:[0-9]{2})?)?/.exec(text.slice(i, i + 256));
    if (!m) fail('a value is expected');
    i += /** @type {RegExpExecArray} */ (m)[0].length;
    if (underReporter(at)) found.push({ path: at, value: null, line: at0 }); // not a string
  };
  /** @type {string[]} */
  let table = [];
  for (;;) {
    skipAll();
    if (i >= text.length) break;
    if (peek() === '[') {
      const array = peek(1) === '[';
      i += array ? 2 : 1;
      table = key();
      setting(table);
      if (!text.startsWith(array ? ']]' : ']', i)) fail('a table header is not closed');
      i += array ? 2 : 1;
      // Only [test.reporter.junit] is a fault (the path is not a string); a
      // table of another key under test.reporter is Bun's to ignore.
      if (underReporter(table) && table.length > 2 && table[2] === 'junit') fail(`the table [${table.join('.')}] is under test.reporter`);
      if (array && underReporter(table)) fail('test.reporter is an array of tables');
      endOfLine();
      continue;
    }
    const k = key();
    if (peek() !== '=') fail('"=" is expected after a key');
    i += 1;
    skipSpace();
    value([...table, ...k]);
    endOfLine();
  }
  /** @type {string | null} */
  let junit = null;
  for (const f of found) {
    line = f.line;
    if (f.path.length === 2) fail('test.reporter is not a table');
    if (f.path[2] !== 'junit') continue;
    if (f.path.length !== 3 || f.value === null) fail('test.reporter.junit is not a plain string');
    if (junit !== null) fail('test.reporter.junit is given twice');
    junit = f.value;
  }
  return { junit, refused: settings[0] ?? null };
}

// --- Bun's report (part B1, questions 10 to 12) -------------------------------
//
// Bun's JUnit report (r1, r2): one <testsuite> per test file, with `file`
// relative to the folder Bun started in; a describe block nests a
// <testsuite>; each <testcase> has `name` and `file`; a failure is a
// <failure> child (an <error> child is read as one too), a skip
// <skipped />, a todo <skipped message="TODO" />. Attributes are
// XML-escaped (&quot; &amp; &lt; &gt; &apos; and numeric references such as
// &#10;). Anything else is refused as unreadable.
//
// Bun 1.5.0 (measured, unit 40) also lists: a failure that came while no test
// ran, as a <testcase name="(unhandled error)"> with no `line` (every test and
// hook of a test file has one, or "(unnamed)" for its name); a try that a
// retry made good, as <flakyFailure> in a passing <testcase>, and the tries
// after the first of a failing one as <rerunFailure>: neither is the test's
// result. A test file that registers no test, or does not parse, is a
// <testsuite> with no <testcase>, where 1.4.5 leaves it out, or writes no
// report at all when no other file has one.

/** @param {string} s */
function decodeXml(s) {
  return s.replace(/&(#x[0-9A-Fa-f]+|#[0-9]+|[a-z]+);|&/g, (whole, ref) => {
    if (ref === undefined) throw new Error('a bare "&" in an attribute');
    if (ref[0] === '#') return String.fromCodePoint(ref[1] === 'x' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10));
    const named = /** @type {Record<string, string>} */ ({ quot: '"', amp: '&', lt: '<', gt: '>', apos: "'" })[ref];
    if (named === undefined) throw new Error(`the entity ${whole}`);
    return named;
  });
}

/**
 * The test cases of a report.
 * @param {string} xml
 * @returns {{ file: string, name: string, result: 'pass' | 'failure' | 'skipped' | 'todo', message: string | null, between: boolean }[]}
 */
function parseJunit(xml) {
  const token = /<\?[^?]*\?>|<!--[\s\S]*?-->|<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"]*")*)\s*(\/?)>|[^<]+/y;
  /** @type {{ name: string, attrs: Record<string, string>, children: any[] }[]} */
  const stack = [{ name: '#root', attrs: {}, children: [] }];
  while (token.lastIndex < xml.length) {
    const at = token.lastIndex;
    const m = token.exec(xml);
    if (!m) throw new Error(`unexpected text at byte ${at}`);
    if (m[2] === undefined) continue; // a declaration, a comment or text
    const top = stack[stack.length - 1];
    if (m[1] === '/') {
      if (top.name !== m[2] || stack.length === 1) throw new Error(`</${m[2]}> closes <${top.name}>`);
      stack.pop();
      continue;
    }
    /** @type {Record<string, string>} */
    const attrs = {};
    for (const a of m[3].matchAll(/([\w:.-]+)="([^"]*)"/g)) attrs[a[1]] = decodeXml(a[2]);
    const el = { name: m[2], attrs, children: [] };
    top.children.push(el);
    if (m[4] !== '/') stack.push(el);
  }
  if (stack.length !== 1) throw new Error(`<${stack[stack.length - 1].name}> is not closed`);
  const roots = stack[0].children;
  if (roots.length !== 1 || roots[0].name !== 'testsuites') throw new Error('it holds no single <testsuites>');
  /** @type {ReturnType<typeof parseJunit>} */
  const cases = [];
  /** @param {any} el @param {string} file */
  const walk = (el, file) => {
    for (const c of el.children) {
      if (c.name === 'testsuite') walk(c, c.attrs.file ?? file);
      else if (c.name === 'testcase') {
        const skipped = c.children.find((/** @type {any} */ x) => x.name === 'skipped');
        // The first failure's message: what Bun pinned on the test (F1).
        const failed = c.children.find((/** @type {any} */ x) => x.name === 'failure' || x.name === 'error');
        cases.push({ file: c.attrs.file ?? file, name: c.attrs.name ?? '',
          result: failed ? 'failure' : skipped ? (skipped.attrs.message === 'TODO' ? 'todo' : 'skipped') : 'pass',
          message: failed?.attrs.message ?? null,
          between: c.attrs.name === '(unhandled error)' && c.attrs.line === undefined });
      }
    }
  };
  walk(roots[0], '');
  return cases;
}

/**
 * What a report of Bun's holds that lists no test: `nothing`, or only failures `between` tests (an error at load), which
 * Bun 1.5.0 lists as test cases; null for a report that lists a test, or that cannot be read (nothing is said, as before unit 40).
 * @param {string} xml @returns {'nothing' | 'between' | null}
 */
function listsNoTest(xml) {
  /** @type {ReturnType<typeof parseJunit>} */
  let cases;
  try { cases = parseJunit(xml); } catch { return null; }
  return cases.length === 0 ? 'nothing' : cases.every((c) => c.between) ? 'between' : null;
}

// --- The judgement (the table: test/bun-check-table.test.js) ------------------

/** What Bun's report shows for each status of a row, when they agree. */
const AGREES = /** @type {Record<string, string>} */ ({
  passed: 'pass',
  failed: 'failure',
  // The @todo inversion: a scenario whose declared debt still fails is a passing test.
  todo: 'pass',
  skipped: 'skipped',
  // The runner's placeholder for an unbound scenario: a todo test.
  unbound: 'todo',
  // DECIDED IN THE BUILD (unit 11): unit 12 registers an unmet scenario as a
  // skipped test on Bun. A question for the merge with unit 12.
  unmet: 'skipped',
});
const SHOWS = /** @type {Record<string, string>} */ ({ pass: 'a pass', failure: 'a failure', skipped: 'a skip', todo: 'a todo', none: 'no test' });

/**
 * @typedef {{ id: string, testFile: string, manifest: string, asked?: string, from?: string, features: string[],
 *   scenarios: { test: string, file: string, title: string }[], checks: string[] }} Claim
 * @typedef {{ kind: 'none' } | { kind: 'foreign' } | { kind: 'file', text: string }} Pending
 * @typedef {{ path: string, config: string | null, before: string | null, after: string | null,
 *   text: string | null, folder: boolean }} Report
 */

/**
 * One spelling of a path: its real path. The folder the check runs in may be
 * spelled otherwise than the path Bun gives the runner for a test file in it:
 * on Windows a working folder keeps the spelling it was entered by (a short
 * name such as RUNNER~1, a junction, a mapped drive), and Bun names the test
 * file by its real path (unit 28, the first CI run: every run through the
 * check was refused there, the report's test file and the claim's being taken
 * for two). A path that is not there yet (a manifest before its first
 * placing, a report that was not written) has no real path of its own: the
 * nearest folder above it that is there is made real, and the rest is kept.
 * @param {string} p
 * @returns {string}
 */
function realSpelling(p) {
  const abs = path.resolve(p);
  /** @type {string[]} */
  const rest = [];
  for (let head = abs; ;) {
    try { return path.join(fs.realpathSync.native(head), ...rest); } catch { /* not there, or not to be read: the folder above */ }
    const up = path.dirname(head);
    if (up === head) return abs;
    rest.unshift(path.basename(head));
    head = up;
  }
}

/**
 * How a refusal names a path: its folders by their real spelling (realSpelling) and its own last part as it was
 * given. Unit 28b (the review's F1): a manifest, config or test file that is itself a symbolic link is named as the
 * user named it, not by its target; only a folder can be spelled otherwise than its real path on the hosts of
 * unit 28 (a short name, a junction, a mapped drive). The join keys stay wholly real (realSpelling).
 * @param {string} p
 * @returns {string}
 */
function namedSpelling(p) {
  const abs = path.resolve(p);
  return path.join(realSpelling(path.dirname(abs)), path.basename(abs));
}

/**
 * Judge one run. Returns the refusal lines (sorted) and the manifests to
 * place, which is every claimed manifest when there is no line and no claim
 * was withheld, and none otherwise (D94).
 * @param {{ runId: string, cwd: string, exit: { code: number }, report: Report, claims: Claim[],
 *   outcomes: Record<string, { state: 'pending', checks?: Record<string, string>, failures?: Record<string, string | null> }
 *     | { state: 'withheld' } | undefined>,
 *   pendings: Record<string, Pending>, skips?: { testFile: string }[] }} run
 * @returns {{ lines: string[], place: { manifest: string, shown: { file: string, from?: string }, text: string, red: boolean,
 *   statuses: string[] }[], withheld: boolean }}
 */
function judge(run) {
  const { runId, exit, report, claims, outcomes, pendings, skips = [] } = run;
  // Paths are joined by one spelling, the real one (realSpelling), and named by their real folders and their own
  // last part as given (namedSpelling).
  const cwd = realSpelling(run.cwd);
  /** @type {string[]} */
  const lines = [];
  /** @param {string} name @param {any} place @param {any} detail */
  const say = (name, place, detail) => { lines.push(`gherkin-node-test: ${refusalText(name, place, detail)}`); };
  /** @param {string} p */
  const rel = (p) => path.relative(cwd, namedSpelling(p)).split(path.sep).join('/');
  /**
   * D193: a claim's manifest, or a file beside it, as a line names it: from the folder of its runFeatures call, as
   * the runner on the other runtimes prints it. A claim with no such folder (one built by hand) is named from the
   * check's own. @param {Claim} c @param {string} [file] @returns {{ file: string, from?: string }}
   */
  const shownPlace = (c, file = c.asked ?? c.manifest) => ({ file, from: c.from });
  /** @param {Claim} c @param {string} [file] */
  const shown = (c, file) => (c.from !== undefined ? placeText(shownPlace(c, file)) : rel(file ?? c.asked ?? c.manifest));
  // Zero claims: nothing is placed (part B1, question 14). D177 (unit 36): a run that ended with 0 and left no report
  // of Bun's cannot be told from one that was cut before its test files were loaded, with a manifest asked for or not.
  // An unchanged report at a path the project names is no report of this run. (A partial run never gets here: main.)
  if (claims.length === 0) {
    if (exit.code === 0 && (report.text === null || (report.config !== null && report.before !== null && report.before === report.after))) {
      say('bun-report-missing', null, { report: rel(report.path), config: report.config === null ? null : rel(report.config),
        folder: report.folder ? null : rel(path.dirname(report.path)) });
    } else if (exit.code === 0 && report.text !== null) {
      // Unit 40: the same run on Bun 1.5.0, which writes a report where an older Bun writes none.
      const empty = listsNoTest(report.text);
      if (empty !== null) say('bun-report-missing', null, { report: rel(report.path), config: null, folder: null, empty });
    }
    return { lines, place: [], withheld: false };
  }

  // Two test files of the run asking for one manifest (part B1, question 15).
  // Keyed by the real spelling; each keeps the spelling it was first given, to be named by (F1).
  /** @type {Map<string, { first: Claim, files: Map<string, string> }>} */
  const byManifest = new Map();
  for (const c of claims) {
    const m = realSpelling(c.manifest);
    const entry = byManifest.get(m) ?? { first: c, files: new Map() };
    const f = realSpelling(c.testFile);
    if (!entry.files.has(f)) entry.files.set(f, c.testFile);
    byManifest.set(m, entry);
  }
  for (const { first, files } of byManifest.values()) {
    if (files.size > 1) say('bun-shared-manifest', null, { path: shown(first), files: [...files.values()].map(rel).sort() });
  }
  const shared = (/** @type {Claim} */ c) => (byManifest.get(realSpelling(c.manifest))?.files.size ?? 0) > 1;

  // Each claim's pending file: there, the runner's, this run's, unchanged.
  // Unit 13b, second read 3.1: a test file whose call asked for no manifest and which skipped a scenario said so; no
  // manifest of the run is placed (the run is red), and the failing end hook of that file is its own.
  let withheld = skips.length > 0;
  /** @type {Map<string, { claim: Claim, rows: Map<string, string>, text: string }>} */
  const ready = new Map();
  for (const c of claims) {
    const outcome = outcomes[c.id];
    // The runner withheld this manifest and said why (its own refusal or red).
    if (outcome?.state === 'withheld') { withheld = true; continue; }
    // One pending file cannot be two claims' account: said above.
    if (shared(c)) continue;
    const p = pendings[c.manifest] ?? { kind: 'none' };
    if (p.kind === 'none') { say('unplaced-manifest', null, { path: shown(c), testFile: rel(c.testFile) }); continue; }
    const mark = p.kind === 'file' ? PENDING_MARK.exec(p.text) : null;
    if (p.kind === 'foreign' || !mark) { say('foreign-pending-file', shownPlace(c, pendingPath(c.manifest)), null); continue; }
    if (mark[1] !== runId) { say('bun-foreign-run', shownPlace(c, pendingPath(c.manifest)), { found: mark[1], run: runId }); continue; }
    const text = /** @type {{ text: string }} */ (p).text.slice(mark[0].length);
    const rowsText = text.slice(text.indexOf('\n') + 1);
    const sha = /"sha256":"([0-9a-f]{64})"/.exec(mark[0]);
    if (!sha || crypto.createHash('sha256').update(rowsText, 'utf8').digest('hex') !== sha[1]) {
      say('bun-pending-file-changed', shownPlace(c, pendingPath(c.manifest)), null);
      continue;
    }
    /** @type {Map<string, string>} */
    const rows = new Map();
    for (const l of rowsText.split('\n').filter((x) => x !== '')) {
      const r = JSON.parse(l);
      rows.set(`${r.file}\u0000${r.title}`, r.status);
    }
    ready.set(c.id, { claim: c, rows, text });
  }

  // Bun's report: written by this run (D131), and readable.
  /** @type {ReturnType<typeof parseJunit> | null} */
  let cases = null;
  if (report.text === null) {
    say('bun-report-missing', null, { report: rel(report.path), config: report.config === null ? null : rel(report.config),
      folder: report.folder ? null : rel(path.dirname(report.path)) });
  } else if (report.config !== null && report.before !== null && report.before === report.after) {
    say('bun-report-unchanged', featurePlace(report.path), { config: rel(report.config) });
  } else {
    try { cases = parseJunit(report.text); } catch (e) {
      say('bun-report-scenarios-differ', featurePlace(report.path), { unreadable: String(/** @type {any} */ (e)?.message ?? e) });
    }
  }

  if (cases !== null) {
    /** @type {Map<string, { file: string, name: string, result: string, message: string | null, between: boolean, judged?: boolean, explained?: boolean }[]>} */
    const byFile = new Map();
    for (const tc of cases) {
      const abs = realSpelling(path.resolve(cwd, tc.file));
      byFile.set(abs, [...(byFile.get(abs) ?? []), { ...tc }]);
    }
    for (const k of skips) for (const e of byFile.get(realSpelling(k.testFile)) ?? []) e.explained = true;
    for (const c of claims) {
      const entries = byFile.get(realSpelling(c.testFile)) ?? [];
      const outcome = outcomes[c.id];
      if (outcome?.state === 'withheld') {
        // The runner withheld it and made the run red: its file's failures are its own.
        for (const e of entries) e.explained = true;
        continue;
      }
      const r = ready.get(c.id);
      const known = new Set([...c.scenarios.map((s) => s.test), ...c.checks]);
      for (const e of entries) if (known.has(e.name)) e.judged = true;
      if (!r) {
        // No pending file to join with: a line was said above; its file's
        // failures are not explained, and nothing is placed.
        for (const e of entries) if (known.has(e.name)) e.explained = true;
        continue;
      }
      const testFile = rel(c.testFile);
      const pendingRel = shown(c, pendingPath(c.manifest));
      // The first review's F1: a failure the row (or a check) records and a
      // failure Bun's report shows for that test are one failure only when
      // their messages match. The runner recorded the message where it can
      // tell what Bun writes (bunFailureMessage in index.js); null: it
      // cannot, and the two are taken as one (a declared limit).
      /** @type {Record<string, string | null>} */
      const failureMessages = /** @type {any} */ (outcome)?.failures ?? {};
      /** @param {{ message: string | null }} e @param {string} title */
      const otherFailure = (e, title) => {
        const recorded = failureMessages[title];
        return typeof recorded === 'string' && (e.message ?? '') !== recorded ? { bun: e.message, runner: recorded } : undefined;
      };
      /** @type {Set<string>} */
      const claimedRows = new Set();
      for (const s of c.scenarios) {
        const key = `${s.file}\u0000${s.title}`;
        claimedRows.add(key);
        const status = r.rows.get(key);
        const matches = entries.filter((e) => e.name === s.test);
        if (status === undefined) {
          if (matches.length > 0) say('bun-report-scenarios-differ', featurePlace(report.path), { testFile, listed: s.test });
          continue;
        }
        if (matches.length === 0) { say('bun-report-scenarios-differ', featurePlace(report.path), { testFile, held: s.test }); continue; }
        if (matches.length > 1) say('bun-report-scenarios-differ', featurePlace(report.path), { testFile, listed: s.test });
        const shows = matches[0].result;
        const other = status === 'failed' && shows === 'failure' ? otherFailure(matches[0], s.test) : undefined;
        if (other !== undefined) {
          for (const e of matches) e.explained = true; // said once, here
          say('bun-report-disagrees', featurePlace(report.path), { name: s.test, testFile, shows: SHOWS[shows], pending: pendingRel, status, failure: other });
          continue;
        }
        if (AGREES[status] === shows) { for (const e of matches) e.explained = true; continue; }
        for (const e of matches) e.explained = true; // said once, here
        say('bun-report-disagrees', featurePlace(report.path), { name: s.test, testFile, shows: SHOWS[shows], pending: pendingRel, status });
      }
      // A row of the pending file that the claim does not name.
      for (const [key] of r.rows) {
        if (!claimedRows.has(key)) say('bun-report-scenarios-differ', featurePlace(report.path), { testFile, held: key.split('\u0000')[1] });
      }
      // The call's own checks: as the runner saw them.
      const checks = /** @type {any} */ (outcome)?.checks ?? {};
      for (const title of c.checks) {
        const matches = entries.filter((e) => e.name === title);
        const status = checks[title] ?? 'passed';
        const want = status === 'failed' ? 'failure' : 'pass';
        const shows = matches[0]?.result ?? 'none';
        for (const e of matches) e.explained = true;
        const other = matches.length === 1 && shows === 'failure' && want === 'failure' ? otherFailure(matches[0], title) : undefined;
        if (other !== undefined) {
          say('bun-report-disagrees', featurePlace(report.path), { name: title, testFile, shows: SHOWS[shows], status, failure: other });
          continue;
        }
        if (matches.length === 1 && shows === want) continue;
        say('bun-report-disagrees', featurePlace(report.path), { name: title, testFile, shows: SHOWS[shows], status });
      }
      // A test of the claimed file named as a scenario of its call that the
      // claim does not name (part B1, question 10).
      // DECIDED IN THE BUILD (unit 11): "named as a scenario" is the runner's
      // form "<Feature> :: <title>" for a feature of this call; any other test
      // of the file is a plain test, joined by the failure rule below.
      for (const e of entries) {
        if (e.judged) continue;
        if (c.features.some((f) => e.name.startsWith(`${f} :: `))) {
          e.judged = true;
          e.explained = true;
          say('bun-report-scenarios-differ', featurePlace(report.path), { testFile, listed: e.name });
        }
      }
    }
    // Every other failure (a plain test, a test of a file that claims nothing,
    // an end hook's "(unnamed)"): no pending file explains it, and work left by
    // one test file can fail during another (D94).
    let unexplained = 0;
    for (const [file, entries] of byFile) {
      // Unit 40: several failures between tests in one file are one line: it names the file, and Bun's output each error.
      let between = false;
      for (const e of entries) {
        if (e.result !== 'failure' || e.explained) continue;
        unexplained += 1;
        if (e.between && between) continue;
        between ||= e.between;
        say('bun-exit-disagrees', null, { code: exit.code, failure: { name: e.name, testFile: rel(file), between: e.between } });
      }
    }
    // Bun's code (part B1, question 8): a failure code is explained only by a
    // failure in the report or a manifest the runner withheld; code 0 by no
    // failure at all.
    const failures = cases.filter((tc) => tc.result === 'failure');
    if (exit.code !== 0 && failures.length === 0 && !withheld) say('bun-exit-disagrees', null, { code: exit.code });
    if (exit.code === 0 && failures.length > 0 && unexplained === 0) {
      say('bun-exit-disagrees', null, { code: exit.code, failure: { name: failures[0].name, testFile: rel(path.resolve(cwd, failures[0].file)) } });
    }
  }

  lines.sort();
  const place = lines.length === 0 && !withheld
    ? claims.map((c) => {
      const r = /** @type {{ rows: Map<string, string>, text: string }} */ (ready.get(c.id));
      // D185: a claim's own account is red where a check of its call failed; a call is not red for another's.
      const red = Object.values(/** @type {any} */ (outcomes[c.id])?.checks ?? {}).includes('failed');
      return { manifest: c.manifest, shown: shownPlace(c), text: r.text, red, statuses: [...r.rows.values()] };
    }) : [];
  return { lines, place, withheld };
}

// --- The command --------------------------------------------------------------

/** @param {string} file @returns {string | null} */
function sha256Of(file) {
  try { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); } catch (e) {
    // A path that is a folder (junit = "" or "reports") names no report: missing.
    if (/** @type {any} */ (e)?.code === 'ENOENT' || /** @type {any} */ (e)?.code === 'EISDIR') return null;
    throw e;
  }
}

/** Is `inner` the folder `outer` or inside it, by real paths (part B1, question 7). @param {string} inner @param {string} outer */
function isInside(inner, outer) {
  const r = path.relative(fs.realpathSync(outer), fs.realpathSync(inner));
  return r === '' || (r !== '..' && !r.startsWith(`..${path.sep}`) && !path.isAbsolute(r));
}

/**
 * Read what the runner wrote into the run folder, and the pending files.
 * @param {string} folder
 */
function readRun(folder) {
  /** @param {string} sub */
  const records = (sub) => fs.readdirSync(path.join(folder, sub)).filter((f) => f.endsWith('.json')).sort()
    .map((f) => ({ id: f.slice(0, -'.json'.length), body: JSON.parse(fs.readFileSync(path.join(folder, sub, f), 'utf8')) }));
  /** @type {Claim[]} */
  const claims = records('claims').map(({ id, body }) => ({ id, ...body }));
  const outcomes = Object.fromEntries(records('outcomes').map(({ id, body }) => [id, body]));
  /** @type {Record<string, Pending>} */
  const pendings = {};
  for (const c of claims) {
    const state = pendingState(c.manifest);
    pendings[c.manifest] = state === null ? { kind: 'none' } : state === 'foreign' ? { kind: 'foreign' }
      : { kind: 'file', text: fs.readFileSync(pendingPath(c.manifest), 'utf8') };
  }
  const skips = fs.existsSync(path.join(folder, 'skips')) ? records('skips').map(({ body }) => body) : [];
  return { claims, outcomes, pendings, skips };
}

/** @param {string} name @param {any} detail */
const line = (name, detail) => `gherkin-node-test: ${refusalText(name, null, detail)}`;

/**
 * The command. Resolves to the exit code.
 * @param {string[]} argv the arguments for bun test
 * @returns {Promise<number>}
 */
async function main(argv) {
  const cwd = process.cwd();
  const parsed = parseArguments(argv);
  if (parsed.refused) {
    console.error(line('bun-check-argument', parsed.refused));
    return 1;
  }
  // The first review's F4: Bun adds BUN_OPTIONS to the arguments of every bun
  // command, the one the check starts too, and the check cannot read them as
  // its own (a name filter there made a full run of a partial one).
  // DECIDED IN THE FIX ROUND (unit 11): refused whenever it holds anything,
  // rather than read: its splitting is Bun's, and one way to give the check
  // its arguments is its command line. A question for the owner.
  if ((process.env.BUN_OPTIONS ?? '').trim() !== '') {
    console.error(line('bun-check-argument', { arg: `BUN_OPTIONS=${JSON.stringify(process.env.BUN_OPTIONS)}`,
      why: 'which Bun adds to the arguments of every bun command, so the check cannot tell whether the run is full or where Bun writes its report',
      fix: 'Unset BUN_OPTIONS for the check, and give the check its arguments on its command line.' }));
    return 1;
  }
  // The project's configuration: the report path it names, if any (D118).
  const configFile = path.resolve(cwd, parsed.config ?? 'bunfig.toml');
  /** @type {string | null} */
  let named = null;
  // Unit 37: a preload of the project's own configuration runs before the check's (see `loaded` below).
  let ownPreload = false;
  if (fs.existsSync(configFile)) {
    const configRel = path.relative(cwd, configFile).split(path.sep).join('/');
    /** @type {ReturnType<typeof readBunConfig>} */
    let config;
    try {
      const text = fs.readFileSync(configFile, 'utf8');
      ownPreload = /\bpreload\b/.test(text);
      config = readBunConfig(text);
    } catch (e) {
      // A file that cannot be read (a folder, no right) is refused as one that
      // cannot be understood: the second read's 1.4.
      console.error(line('bun-start-failed', { config: configRel, why: e instanceof ConfigError ? e.message : String(/** @type {any} */ (e)?.message ?? e) }));
      return 1;
    }
    if (config.refused !== null) {
      // DECIDED IN THE FIX ROUND (unit 11): a setting is refused under the
      // name of the argument that does the same (bun-check-argument), not a
      // new name. A question for the owner.
      const short = config.refused.key.slice('test.'.length);
      console.error(line('bun-check-argument', { arg: `"${short}" in ${configRel} (line ${config.refused.line})`,
        why: /** @type {{ why: string }} */ (REFUSED_SETTINGS.get(config.refused.key)).why, fix: `Remove ${short} from ${configRel}.` }));
      return 1;
    }
    named = config.junit === null ? null : path.resolve(cwd, config.junit);
  }
  // The run folder, outside the project (D118).
  const tmp = os.tmpdir();
  let inside = false;
  try { inside = isInside(tmp, cwd); } catch { /* a temporary folder that does not exist fails below */ }
  if (inside) {
    console.error(line('bun-start-failed', { inside: tmp }));
    return 1;
  }
  /** @type {string} */
  let folder;
  try {
    folder = fs.mkdtempSync(path.join(tmp, 'gnt-bun-'));
  } catch (e) {
    console.error(line('bun-start-failed', { folder: tmp, error: String(/** @type {any} */ (e)?.message ?? e) }));
    return 1;
  }
  try {
    const runId = crypto.randomUUID();
    const value = `${runId}:${folder}`;
    fs.mkdirSync(path.join(folder, 'claims'));
    fs.mkdirSync(path.join(folder, 'outcomes'));
    fs.mkdirSync(path.join(folder, 'skips'));
    const preload = path.join(folder, 'run.preload.js');
    fs.writeFileSync(preload, "'use strict';\n// Written by gnt-bun-test for one run; removed with its run folder.\n"
      + `globalThis[Symbol.for(${JSON.stringify(BUN_CHECK_MARK.description)})] = Object.freeze({ value: ${JSON.stringify(value)}, `
      + `announced: process.env[${JSON.stringify(BUN_RUN_ENV)}] === ${JSON.stringify(value)}, partial: ${parsed.partial} });\n`
      // Unit 37: Bun loads a preload only once it has found a test file, so no mark says it found none.
      + `require('node:fs').writeFileSync(${JSON.stringify(path.join(folder, 'loaded'))}, '');\n`);
    const own = path.join(folder, 'report.xml');
    const reportPath = named ?? own;
    const before = named === null ? null : sha256Of(named);
    const exit = await new Promise((resolve) => {
      /** @type {string | null} */
      let stopped = null;
      // Unit 40: `[test.reporter] junitSuites = "flat"` of Bun 1.5.0 puts a describe block's name before a test's, and no
      // scenario inside one is then found. The argument wins over the setting; an older Bun ignores it (measured, 1.4.5).
      const child = spawn(process.execPath, ['test', `--preload=${preload}`, '--reporter=junit', '--reporter-junit-suites=nested', `--reporter-outfile=${own}`, ...parsed.args],
        { cwd, stdio: 'inherit', env: { ...process.env, [BUN_RUN_ENV]: value } });
      // Part B1, question 2: a signal to the check is passed to Bun; the check
      // then judges nothing, places nothing and ends as the signal asks.
      const signals = /** @type {NodeJS.Signals[]} */ (['SIGINT', 'SIGTERM', 'SIGHUP']);
      /** @param {NodeJS.Signals} s */
      const pass = (s) => { stopped = s; try { child.kill(s); } catch { /* already ended */ } };
      for (const s of signals) process.on(s, pass);
      child.on('error', (e) => { for (const s of signals) process.off(s, pass); resolve({ error: e }); });
      child.on('exit', (code, signal) => { for (const s of signals) process.off(s, pass); resolve({ code, signal, stopped }); });
    });
    if (exit.error) {
      console.error(line('bun-start-failed', { bun: String(exit.error.message ?? exit.error) }));
      return 1;
    }
    if (exit.stopped) return 128 + (os.constants.signals[/** @type {NodeJS.Signals} */ (exit.stopped)] ?? 0);
    const code = exit.code ?? 128 + (os.constants.signals[/** @type {NodeJS.Signals} */ (exit.signal)] ?? 0);
    // A run given a name filter or test paths places nothing and ends with
    // Bun's code (part A6; D134's last clause).
    if (parsed.partial) return code;
    const { claims, outcomes, pendings, skips } = readRun(folder);
    const after = sha256Of(reportPath);
    // Unit 37, the one exception to D177: Bun was told --pass-with-no-tests and found no test file at all. NARROWEST:
    // the flag as written, no report of this run, no call on record, no mark of the check's preload, and no `preload`
    // in the project's configuration (an exit there leaves no mark either).
    if (code === 0 && claims.length === 0 && (after === null || after === before) && parsed.args.includes('--pass-with-no-tests')
      && !ownPreload && !fs.existsSync(path.join(folder, 'loaded'))) return 0;
    const out = judge({
      runId, cwd, exit: { code }, claims, outcomes, pendings, skips,
      report: { path: reportPath, config: named === null ? null : configFile, before, after,
        text: after === null ? null : fs.readFileSync(reportPath, 'utf8'), folder: fs.existsSync(path.dirname(reportPath)) },
    });
    if (out.lines.length > 0 || out.withheld) {
      for (const l of out.lines) console.error(l);
      return code !== 0 ? code : 1;
    }
    // D166: a placing the file system refuses is named, as on Node and Deno;
    // every manifest is tried, and the run is red.
    let placingFailed = false;
    for (const p of out.place) {
      // D185: its pending file stays (D132).
      if (withheldAsRed(p.red, p.statuses, p.shown)) continue;
      try {
        placeFromPending(p.manifest, p.text, runId, p.shown);
      } catch (e) {
        placingFailed = true;
        console.error(`gherkin-node-test: ${refusalText('manifest-placing-failed', p.shown, placingFailure(e))}`);
      }
    }
    return placingFailed && code === 0 ? 1 : code;
  } finally {
    // The check's own report goes with its folder; a report the project
    // names is left where it is (D118).
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

module.exports = { parseArguments, reportPathFromConfig, readBunConfig, ConfigError, parseJunit, judge, isInside, main };

if (require.main === module) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }, (e) => {
    console.error(e);
    process.exitCode = 1;
  });
}
