// @ts-check
'use strict';
// Fixture for scope/0.13/features/name-filters.feature (D32) beside the run
// manifest (D21, D134): spawned, never auto-discovered. The only scenario has
// no step code and no debt register lists it, and the call writes a manifest.
const path = require('node:path');
const fs = require('node:fs');
const { runFeatures } = require('../../index');

const out = path.join(__dirname, '..', '.manifest-out');
fs.mkdirSync(out, { recursive: true });

runFeatures(path.join(__dirname, 'unboundonly'), {}, { manifest: path.join(out, 'names-unbound.ndjson') });
