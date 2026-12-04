// @ts-check
'use strict';
// The message of a gap test that went red because the gap is closed (D66).
/** @param {string} gap the gap's name, as the README's list of differences between runtimes writes it @param {string} readmeLine */
const closed = (gap, readmeLine) => `this gap is closed: remove its README line and the runner's allowance. `
  + `Gap "${gap}"; README line: ${readmeLine}`;
module.exports = { closed };
