// @ts-check
'use strict';
// A stub run in a process of its own (unit 9b, D151). Spawned by
// test/steps/world.js's ChildRun with one argument, a JSON spec:
//   { calls: [{ dir, definers, opts }], actions: [selector, ...] }
// Each call is a runFeatures call through bindRunner with a stub test fn (the
// stub of world.js: plain bodies are kept, skip and todo are shelved and never
// run); `definers` names an entry of ./definers.js. Each action runs, in
// registration order, the bodies its selector picks, collecting each
// rejection; a body may run again in a later action (a re-invocation). A
// selector: { call?: index, only?: [titles], skip?: [titles], match?: regex
// source, notMatch?: regex source }; every field given must hold.
// The process then ends by itself, so that the runner places its manifests
// (Node: the exit listener; Deno: unload; Bun: by the check, or in the test harness by its stand-in, after the child ended). The
// last line on standard output is `SUBRUN-RESULT <json>`: the titles of each
// call, the failures of each action, and the error a call threw at load.
const { bindRunner } = require('../../index.js');
const definers = require('./definers');

function stubTest() {
  /** @type {{ title: string, fn: () => any }[]} */
  const bodies = [];
  const t = /** @type {any} */ ((/** @type {string} */ title, /** @type {() => any} */ fn) => { bodies.push({ title, fn }); });
  t.skip = () => {};
  t.todo = () => {};
  return { t, bodies };
}

/** @param {unknown} e */
const message = (e) => String(/** @type {any} */ (e)?.message ?? e);

async function main() {
  const spec = JSON.parse(String(process.argv[process.argv.length - 1]));
  /** @type {{ call: number, title: string, fn: () => any }[]} */
  const all = [];
  /** @type {{ titles: string[], loadError: string | null }[]} */
  const calls = [];
  spec.calls.forEach((/** @type {any} */ c, /** @type {number} */ i) => {
    const { t, bodies } = stubTest();
    let loadError = null;
    try {
      bindRunner(t).runFeatures(c.dir, definers[c.definers], c.opts);
    } catch (e) { loadError = message(e); }
    calls.push({ titles: bodies.map((b) => b.title), loadError });
    for (const b of bodies) all.push({ call: i, ...b });
  });
  const actions = [];
  for (const s of spec.actions) {
    const failures = [];
    for (const b of all) {
      if (s.call !== undefined && b.call !== s.call) continue;
      if (s.only && !s.only.includes(b.title)) continue;
      if (s.skip && s.skip.includes(b.title)) continue;
      if (s.match && !new RegExp(s.match).test(b.title)) continue;
      if (s.notMatch && new RegExp(s.notMatch).test(b.title)) continue;
      try { await b.fn(); } catch (e) { failures.push({ title: b.title, message: message(e) }); }
    }
    actions.push({ failures });
  }
  process.stdout.write(`\nSUBRUN-RESULT ${JSON.stringify({ calls, actions })}\n`);
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
