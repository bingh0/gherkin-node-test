// @ts-check
'use strict';
// D158 (unit 10): a module loaded before the runner that keeps its own copy of
// the timer function. suite.fixture.js loads it first; on vitest it is a setup
// file of fixtures/pending/vitest.config.mjs, which vitest runs before the
// test file. The copy is kept on globalThis, so the first load wins whatever
// module system loads it again later.
const g = /** @type {any} */ (globalThis);
g.__pendingFixtureCopy ??= setTimeout;
module.exports = { later: /** @type {typeof setTimeout} */ (g.__pendingFixtureCopy) };
