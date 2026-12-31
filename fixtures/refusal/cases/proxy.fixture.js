// @ts-check
'use strict';
// Fixture (spawned by test/refusal-frame.test.js under the runtime running
// that suite; never auto-discovered). D8: a Proxy around a pattern with the global flag.
const path = require('node:path');
const { runFeatures } = require('../../../index');

const rx = /^the counter is (\d+)$/g;
const pattern = new Proxy(rx, {
  get(t, k) { const v = Reflect.get(t, k, t); return typeof v === 'function' ? v.bind(t) : v; },
});
runFeatures(path.join(__dirname, '..', 'counter'), {
  counter: (reg) => {
    reg.define(pattern, () => {});
  },
});
