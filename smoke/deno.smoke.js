// @ts-check
'use strict';
// Smoke test, deno: the package loads and runs one tiny feature with no other
// runtime on the PATH (see smoke/README.md).
const path = require('node:path');
const { runFeatures } = require('../index.js');

runFeatures(path.join(__dirname, 'features'), { tiny: require('./define.js') });
