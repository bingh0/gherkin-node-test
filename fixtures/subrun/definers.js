// @ts-check
'use strict';
// The definers of the stub runs that test/steps/world.js's ChildRun runs in a
// process of their own (unit 9b, D151: on Node and Deno a manifest is placed
// when the process ends, so a test that reads one runs the call in a child
// and reads it after the child ended). Named here, since a closure cannot
// cross a process boundary. Never auto-discovered.

const fails = () => { throw new Error('still fails, as declared'); };

/** @type {Record<string, Record<string, (reg: any) => any>>} */
module.exports = {
  // no definer at all (an empty folder, refused at load)
  none: {},
  // fixtures/features/manifest (test/manifest.test.js)
  mixed: {
    mixed: (reg) => reg.define('a bound step', () => {}).define('a bound step that still fails', fails),
  },
  // fixtures/features/manifestfail
  red: {
    red: (reg) => {
      reg.define('a failing step', () => { throw new Error('red'); });
      reg.define('a passing step', () => {});
    },
  },
  // a folder of one astral.feature whose steps say "ok"
  astral: { astral: (reg) => reg.define('ok', () => {}) },
  // fixtures/features/account (test/steps/run-manifest.steps.js)
  account: {
    mixed: (reg) => {
      reg.define(/^a bound step$/, () => {});
      // The @todo scenario's step: bound AND failing, declared debt that
      // still fails is the tag's green state under the xfail inversion.
      reg.define(/^a bound step that still fails$/, fails);
      reg.define(/^case (?:\d+) of two runs$/, () => {});
      reg.define(/^the outcome is visible$/, () => {});
    },
  },
  // fixtures/features/account with the @todo scenario's step now passing
  staleAccount: {
    mixed: (reg) => {
      reg.define(/^a bound step$/, () => {});
      reg.define(/^a bound step that still fails$/, () => {});
      reg.define(/^case (?:\d+) of two runs$/, () => {});
      reg.define(/^the outcome is visible$/, () => {});
    },
  },
  // fixtures/features/twofiles
  twofiles: {
    aa: (reg) => { reg.define(/^a bound step$/, () => {}); reg.define(/^the outcome is visible$/, () => {}); },
    zz: (reg) => { reg.define(/^a bound step$/, () => {}); reg.define(/^the outcome is visible$/, () => {}); },
  },
  // a folder of one a.feature with one @skip scenario (test/manifest-core.test.js)
  unused: { a: (reg) => { reg.define(/^a step$/, () => {}); reg.define(/^unused step$/, () => {}); } },
};
