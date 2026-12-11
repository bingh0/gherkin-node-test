// @ts-check
'use strict';
// A suite whose steps return or await everything they start. Spawned by
// `node --test`, `bun test` and `deno test`; never auto-discovered.
const path = require('node:path');
const { runFeatures } = require('../../index');

runFeatures(path.join(__dirname, 'suite'), { verdict: require('./define') });
