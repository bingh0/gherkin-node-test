// @ts-check
'use strict';
// Unit 13 (D39, D110): test files that skip a scenario themselves, built from
// code for fixtures/needs/spawn.js. The text is a test file's body; spawn.js
// puts the runtime's prelude in front of it (the entries are named
// run.entry.js and run.entry.mjs, never like a test file).
//   wrapper:  a function around the runtime's test function that calls its skip
//             for the matching titles, bound with bindRunner (what a project
//             does on a host that cannot run a scenario);
//   runtime:  the same, but the skip is asked of the runtime inside the test
//             (node:test's t.skip(), vitest's ctx.skip()), where it has one,
//             and by the wrapper's method elsewhere;
//   describe: describe.skip around the whole call.
const { ROOT } = require('./spawn');

const INDEX = JSON.stringify(`${ROOT}/index.js`);
const MANIFEST = 'features/run-manifest.ndjson';
const SEED = '{"run-manifest":1}\n{"file":"seed.feature","title":"already here","status":"passed"}\n';
const DEFINE = "{ sandbox: (reg) => { reg.define(/^a thing$/, () => {}); } }";

/**
 * @param {'Node' | 'Bun' | 'Deno' | 'vitest'} rt
 * @param {{ shape: 'wrapper' | 'runtime' | 'describe', match?: string[], opts?: string, definers?: string, catches?: boolean, call?: string, dir?: string, exitAfter?: { match: string, code: number, fn?: string } }} how
 * `match`: substrings of the test titles to skip ('' matches every title, the runner's checks included).
 * `exitAfter`: a test whose title holds `match` ends the process with `code` (`fn`, process.exit by default) right after its body: an explicit exit between scenarios.
 * `dir`: the feature folder the call runs (default `features`).
 * `call`: the text of the runFeatures call's arguments after the definers (default: the manifest).
 */
function skipBody(rt, how) {
  const vt = rt === 'vitest';
  const lib = rt === 'Bun' ? "require('bun:test')" : vt ? "await import('vitest')" : "require('node:test')";
  const gnt = vt ? `(await import(${INDEX})).default` : `require(${INDEX})`;
  const head = `const { test, describe } = ${lib};\nconst gnt = ${gnt};\n`;
  const dir = JSON.stringify(how.dir ?? 'features');
  const opts = how.opts ?? `{ manifest: ${JSON.stringify(MANIFEST)} }`;
  const definers = how.definers ?? DEFINE;
  const wrap = (/** @type {string} */ c) => (how.catches ? `try { ${c} } catch (e) { console.log('caught'); }` : c);
  if (how.shape === 'describe') {
    return `${head}describe.skip('wrapped', () => { ${wrap(`runFeatures(${dir}, ${definers}, ${opts});`)} });\n`;
  }
  const match = JSON.stringify(how.match ?? ['a sandboxed run is confined']);
  const hit = `${match}.some((m) => name.includes(m))`;
  const skipped = how.shape === 'wrapper' ? 'test.skip(name, fn)'
    : rt === 'Node' || rt === 'Deno' ? "test(name, (t) => { t.skip('host'); })"
      : vt ? 'test(name, (ctx) => { ctx.skip(); })' : 'test.skip(name, fn)';
  const plain = how.exitAfter
    ? `test(name, async () => { await fn(); if (name.includes(${JSON.stringify(how.exitAfter.match)})) { console.log('leaving'); ${how.exitAfter.fn ?? 'process.exit'}(${how.exitAfter.code}); } })`
    : 'test(name, fn)';
  return `${head}const wrapped = Object.assign((name, fn) => (${hit} ? ${skipped} : ${plain}), { skip: test.skip, todo: test.todo });\n`
    + `const bound = gnt.bindRunner(wrapped);\n${wrap(`bound.runFeatures(${dir}, ${definers}, ${opts});`)}\nconsole.log('gnt-skips: past the call');\n`;
}

module.exports = { skipBody, MANIFEST, SEED, DEFINE };
