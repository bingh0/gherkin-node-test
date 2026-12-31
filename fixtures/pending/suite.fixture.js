// @ts-check
'use strict';
// The native-runtime suite of the fixtures of pending timers (see define.js).
// Spawned by `node --test`, `node`, `bun test` and `deno test`; never
// auto-discovered.
require('./early'); // D158: loaded before the runner, keeps its copy of setTimeout
const path = require('node:path');
const { runFeatures } = require('../../index');
const { define, userCode, clearPlanted } = require('./define');

const isBun = !!process.versions.bun;
const manifest = process.env.MANIFEST ? { manifest: process.env.MANIFEST } : {};
runFeatures(path.join(__dirname, 'counter'), { counter: define }, manifest);
userCode();
// HOST_CLEARS=1 (row 11): the host's own end hook, registered after the call.
if (process.env.HOST_CLEARS === '1') {
  if (isBun) require('bun:test').afterAll(clearPlanted);
  else require('node:test').after(clearPlanted);
}
// HOST_EXITS=1 (second read of unit 10, 3.2 and 3.3): the host's own end hook
// ends the process with 0 after the scenarios, before the runner's own judging
// moment; not on Bun, whose hook order differs.
if (process.env.HOST_EXITS === '1' && !isBun) require('node:test').after(() => { process.exit(0); });
