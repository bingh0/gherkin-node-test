// @ts-check
'use strict';
// The native-runtime suite of the early-exit rows (see define.js for what the
// environment sets). Spawned by `node --test`, `bun test` and `deno test`.
const path = require('node:path');
const gnt = require('../../index');
const runFeatures = process.env.BIND === '1'
  ? gnt.bindRunner(require(process.versions.bun ? 'bun:test' : 'node:test').test).runFeatures
  : gnt.runFeatures;
const { define, defineDebt, userCode } = require('./define');

const debt = process.env.EARLY_DIR === 'debt';
const manifest = process.env.MANIFEST ? { manifest: process.env.MANIFEST } : {};
runFeatures(path.join(__dirname, debt ? 'debt' : 'counter'), debt ? { debt: defineDebt } : { counter: define }, manifest);
userCode();
