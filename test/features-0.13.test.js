// @ts-check
'use strict';
// test/features-0.13.test.js — the 0.13.0 contract, bound as it is built.
//
// scope/0.13/features holds the signed 0.13.0 scenarios (13 feature files; the
// .md files beside them are the contract's papers and are not read here). They
// run against gnt itself, exactly as test/features.test.js runs features/.
//
// The wip register below is the build's debt ledger: every feature, or
// scenario, not built yet. A build unit that binds a scenario removes its
// entry in the same change; the ratchet turns the suite red for an entry that
// has become fully bound, and for an unbound scenario with no entry. A whole
// feature is held by its basename; a feature some of whose scenarios are
// built is held scenario by scenario (by source title: an outline's title
// covers every row, and a row binds when its distinguishing step does).
const path = require('node:path');
const { runFeatures } = require('../index.js');

runFeatures(path.join(__dirname, '..', 'scope', '0.13', 'features'), {
  'feature-names': require('./steps/feature-names.steps'),
  'frozen-definitions': require('./steps/frozen-definitions.steps'),
  'how-a-refusal-arrives': require('./steps/how-a-refusal-arrives.steps'),
  'runs-that-end-early': require('./steps/runs-that-end-early.steps'),
  'failures-outside-a-step': require('./steps/failures-outside-a-step.steps'),
  'name-filters': require('./steps/name-filters.steps'),
  'whole-sentence-patterns': require('./steps/whole-sentence-patterns.steps'),
  'invisible-characters': require('./steps/invisible-characters.steps'),
  'manifest-integrity': require('./steps/manifest-integrity.steps'),
  'more-refused-characters': require('./steps/more-refused-characters.steps'),
  'step-code-the-runner-reads': require('./steps/step-code-the-runner-reads.steps'),
  'step-lint-rest-form': require('./steps/step-lint-rest-form.steps'),
  'pending-timers-that-count': require('./steps/pending-timers-that-count.steps'),
  'host-needs': require('./steps/host-needs.steps'),
  'host-skips-in-the-verdict': require('./steps/host-skips-in-the-verdict.steps'),
  'rulings-of-2026-12-03': require('./steps/rulings-of-2026-12-03.steps'),
}, {
  wip: [
    // Unit 12, stage one binds the declaration, the tag and the refusals that
    // need no run; stage two binds what a need does to a run.
    { feature: 'host-needs', scenarios: [
      // The Rust runner (another build).
      'The Rust runner gives a need tag the same meaning as the JavaScript runner',
      'The Rust runner applies the host-need rules as the JavaScript runner does: <case>',
    ] },
    // D158: the second witness was not kept (unit 10's hand-over); its
    // scenario stays held.
    { feature: 'pending-timers-that-count', scenarios: [
      'On <runtime> a pending timer made through a copy of the timer function taken before the runner loaded turns the run red',
    ] },
    { feature: 'how-a-refusal-arrives', scenarios: [
      // Unit 1 binds the row for the global flag except its last step: the
      // upgrade section of the release notes is written in a later unit.
      // The other rows bind as their refusals are built (one table row each
      // in NAMED_REFUSALS, test/steps/how-a-refusal-arrives.steps.js).
      'A refusal added in 0.13.0 carries its short fixed name: <refusal>',
    ] },
    { feature: 'manifest-integrity', scenarios: [
      // The Rust runner's row (another build); the JavaScript row is bound.
      'A full run that ends with no manifest of its own in place is red when the project asked for one: <runner>',
      // The Rust runner's supervisor (another build).
      'After a killed run of the Rust runner, a later run that ends early names only its own scenarios',
    ] },
    { feature: 'runs-that-end-early', scenarios: [
      // The Rust runner's scenarios (another build): its supervised copy.
      'In the Rust runner a success exit names every scenario that was running',
      "The Rust runner's supervised copy stopped from outside is red: <how>",
      'In the Rust runner a clean run that something then ends with success stays green',
      'A Rust run whose supervised copy cannot start is red and says why',
      // The Rust runner's row of the outline tagged D175 (another build); the rows
      // for Node and for Bun through the check are bound.
      'A success exit after one scenario has passed and before the others have run is red: <where>',
    ] },
    // The two Rust-only scenarios (D6, and D58 with D54): the Rust runner is another build.
    { feature: 'whole-sentence-patterns', scenarios: [
      'In the Rust runner a case marker written before the ^ is refused',
      'In the Rust runner a case marker written after the ^ binds a sentence differing only in capitals',
    ] },
  ],
  // The contract's own manifest, committed beside the contract (unit 29d), so that the trace tool does not read these scenarios as never run. A child run started by test/invisible-characters.test.js places its account in its own scratch (GNT_CHILD_MANIFEST), so that a whole-suite run has one writer of the committed file.
  manifest: process.env.GNT_CHILD_MANIFEST || path.join(__dirname, '..', 'scope', '0.13', 'features', 'run-manifest.ndjson'),
});
