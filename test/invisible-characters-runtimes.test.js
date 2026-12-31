// @ts-check
'use strict';
// test/invisible-characters-runtimes.test.js — the refusal of a refused
// character, met by the real runtimes (BUILD-BRIEF: a real subprocess of the
// runtime). A test file registers a test of its own, then reads a feature
// folder holding one refused character through a runner door used while a
// test file loads: runFeatures, and runFeatureFile (D148: a refusal once
// raised is on record, and the run is red from that record). Each of Node,
// Bun, Deno and vitest must end red, show `error[invisible-character]` with
// its place, and run nothing of the file. parseFeature and lintFeature are
// not runner doors and record nothing (see test/invisible-characters.test.js).
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const cases = require('../fixtures/invisible-characters/cases.js');
const { plainReporterEnv, NODE_TEST } = require('../fixtures/child-env');

const ROOT = path.join(__dirname, '..');
const FIXTURES = path.join(ROOT, 'fixtures', 'invisible-characters');
const VITEST_BIN = path.join(ROOT, 'node_modules', 'vitest', 'vitest.mjs');
const OUT = path.join(FIXTURES, '..', '.manifest-out', 'invisible');

/** @param {string} runtime @param {string} door @param {string} dir @param {boolean} [caught] the test file catches what the door raises */
function run(runtime, door, dir, caught = false) {
  const file = path.join(FIXTURES, `${door}.${runtime === 'vitest' ? 'vitest-spec.mjs' : 'fixture.js'}`);
  // Every line that holds the refusal is read for its place: the runtime's plain print (see fixtures/child-env.js;
  // on GitHub Actions Bun and vitest add an `::error` line that names the absolute path of the file that threw).
  const env = { ...plainReporterEnv(process.env), NO_COLOR: '1', GNT_FIXTURE_DIR: dir };
  if (caught) env.GNT_FIXTURE_CATCH = '1';
  delete env.NODE_TEST_CONTEXT;
  delete env.NODE_OPTIONS;
  /** @type {[string, string[]]} */
  const [cmd, args] = runtime === 'node' ? ['node', [...NODE_TEST, file]]
    : runtime === 'bun' ? ['bun', ['test', file]]
      : runtime === 'deno' ? ['deno', ['test', '--no-check', '--allow-read', '--allow-env', file]]
        : ['node', [VITEST_BIN, 'run', '--config', path.join(FIXTURES, 'vitest.config.mjs'), file]];
  const r = spawnSync(cmd, args, { cwd: ROOT, encoding: 'utf8', env });
  if (r.error) throw new Error(`cannot run ${runtime} (${cmd}): ${r.error.message}`);
  return { status: r.status, out: r.stdout + r.stderr };
}

for (const door of ['features', 'file']) {
  for (const runtime of ['node', 'bun', 'deno', 'vitest']) {
    test(`${runtime}: a test file that reads a folder holding U+200B through ${door === 'file' ? 'runFeatureFile' : 'runFeatures'} is red, with the refusal and its place`, () => {
      fs.mkdirSync(OUT, { recursive: true });
      const dir = fs.mkdtempSync(path.join(OUT, 'run-'));
      try {
        const row = cases.refusedCases().find((c) => c.code === 0x200B && c.place === 'step');
        fs.writeFileSync(path.join(dir, 'counter.feature'), /** @type {any} */ (row).text);
        const { status, out } = run(runtime, door, dir);
        const place = `${path.relative(ROOT, dir).split(path.sep).join('/')}/counter.feature:4: error[invisible-character]: `;
        assert.ok(typeof status === 'number' && status !== 0, `${runtime} must exit with a failure code, got ${status}:\n${out}`);
        assert.ok(out.includes(`${place}column 11 holds U+200B ZERO WIDTH SPACE, `), `${runtime} must show the refusal with its place:\n${out}`);
        const said = out.split('\n').filter((l) => l.includes('error[invisible-character]'));
        assert.ok(said.length > 0 && said.every((l) => !l.includes(ROOT) && !l.includes(ROOT.split(path.sep).join('/'))), `the place is relative to the working directory (part A1):\n${said.join('\n')}`);
        // Deno swallows an error thrown at load: it shows the refusal as the runner's own failing
        // test (D148), not only through the guard's exit line.
        if (runtime === 'deno') assert.match(out, /^refused: invisible-character => /m, `deno must show the runner's failing test:\n${out}`);
        assert.ok(!out.includes('gnt-fixture: a step ran'), `nothing of the file runs:\n${out}`);
        assert.ok(!out.includes('gnt-fixture: the test file loaded past the call'), `the file stops at the refusal:\n${out}`);
      } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });
  }
}

// D150 and D149: a character of the wider list, and bytes that are not valid
// UTF-8, met by the real runtimes, through both doors, with the refusal left
// to propagate and with the test file catching it (D148: red all the same).
/** @type {{ label: string, bytes: Buffer, name: string, shown: string, place: string }[]} */
const WIDER = [
  { label: 'the tag character U+E0041 in a step', bytes: Buffer.from(/** @type {any} */ (cases.refusedCases().find((c) => c.code === 0xE0041 && c.place === 'step')).text),
    name: 'invisible-character', shown: 'column 11 holds U+E0041 TAG LATIN CAPITAL LETTER A, ', place: ':4: error[invisible-character]: ' },
  { label: 'the control character U+0008 in a step', bytes: Buffer.from(/** @type {any} */ (cases.refusedCases().find((c) => c.code === 0x0008 && c.place === 'step')).text),
    name: 'invisible-character', shown: 'column 11 holds U+0008 BACKSPACE, ', place: ':4: error[invisible-character]: ' },
  { label: 'the byte 0xA0 in a step', bytes: cases.notUtf8Cases()[0].bytes,
    name: 'not-utf8', shown: 'the file holds a sequence of bytes that is not valid UTF-8, beginning with the byte 0xA0 ', place: ':4: error[not-utf8]: ' },
  { label: 'a file in UTF-16 with a byte-order mark', bytes: /** @type {any} */ (cases.notUtf8Cases().find((c) => c.label.includes('little-endian) with a byte-order mark'))).bytes,
    name: 'not-utf8', shown: 'the file holds a sequence of bytes that is not valid UTF-8, beginning with the byte 0xFF ', place: ':1: error[not-utf8]: ' },
];

for (const door of ['features', 'file']) {
  for (const runtime of ['node', 'bun', 'deno', 'vitest']) {
    for (const w of WIDER) {
      for (const caught of [false, true]) {
        if (caught && w.name === 'invisible-character' && w.label.includes('control')) continue;
        if (caught && w.label.includes('UTF-16')) continue;
        test(`${runtime}: ${door === 'file' ? 'runFeatureFile' : 'runFeatures'} on ${w.label}${caught ? ', the test file catching it' : ''} is red, with the refusal and its place`, () => {
          fs.mkdirSync(OUT, { recursive: true });
          const dir = fs.mkdtempSync(path.join(OUT, 'run-'));
          try {
            fs.writeFileSync(path.join(dir, 'counter.feature'), w.bytes);
            const { status, out } = run(runtime, door, dir, caught);
            const at = `${path.relative(ROOT, dir).split(path.sep).join('/')}/counter.feature${w.place}`;
            assert.ok(typeof status === 'number' && status !== 0, `${runtime} must exit with a failure code, got ${status}:\n${out}`);
            assert.ok(out.includes(`${at}${w.shown}`), `${runtime} must show the refusal with its place:\n${out}`);
            if (runtime === 'deno') assert.match(out, new RegExp(`^refused: ${w.name} => `, 'm'), `deno must show the runner's failing test:\n${out}`);
            assert.ok(!out.includes('gnt-fixture: a step ran'), `nothing of the file runs:\n${out}`);
            if (caught) assert.ok(out.includes('gnt-fixture: the test file caught the refusal'), `the test file did catch it:\n${out}`);
            else assert.ok(!out.includes('gnt-fixture: the test file loaded past the call'), `the file stops at the refusal:\n${out}`);
            assert.ok(!out.includes('�'), `no replacement character is printed:\n${out}`);
          } finally { fs.rmSync(dir, { recursive: true, force: true }); }
        });
      }
    }
  }
}
