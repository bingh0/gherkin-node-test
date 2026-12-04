// @ts-check
'use strict';
// The native-runtime suite of the fixtures of failures outside a step (see
// define.js for what the environment sets). Spawned by `node --test`,
// `bun test` and `deno test`; never auto-discovered.
const path = require('node:path');
const { runFeatures } = require('../../index');
const { define, defineLastSaved, userCode } = require('./define');

const last = process.env.OUTSIDE_DIR === 'last-saved';
const manifest = process.env.MANIFEST ? { manifest: process.env.MANIFEST } : {};
runFeatures(path.join(__dirname, last ? 'last-saved' : 'counter'), { counter: last ? defineLastSaved : define }, manifest);
userCode();
