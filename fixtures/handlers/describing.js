// @ts-check
'use strict';
// Handlers that carry a description of their own (D12): an own `toString` and
// `Symbol.toPrimitive` that print a parameter list the handler does not have.
// Shared by test/steps/step-code-the-runner-reads.steps.js and the fixture that
// proves the accepted one ends with a success code in a real process.

/**
 * @template {Function} F
 * @param {F} fn @param {string} text @returns {F}
 */
function describedAs(fn, text) {
  Object.defineProperty(fn, 'toString', { value: () => text });
  Object.defineProperty(fn, Symbol.toPrimitive, { value: () => text });
  return fn;
}

/** Takes only the world; describes itself as taking the world and an amount. */
function describesMore() {
  return describedAs((/** @type {any} */ _w) => {}, '(world, amount) => {}');
}

/**
 * Takes the world and the amount; describes itself as taking the world only.
 * @param {(w: any, amount: string) => void} record
 */
function describesFewer(record) {
  return describedAs((/** @type {any} */ w, /** @type {string} */ amount) => { record(w, amount); }, '(world) => {}');
}

module.exports = { describedAs, describesMore, describesFewer };
