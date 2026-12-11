// @ts-check
'use strict';
// Fixture for scope/0.13/features/step-code-the-runner-reads.feature (D12), spawned
// on the runtime running the suite and never auto-discovered: "I add" is bound to a
// handler that takes the world and the amount but describes itself as taking the
// world only. Judged by its real source, it is accepted and the run is green.
const path = require('node:path');
const { runFeatures } = require('../../index');
const { describesFewer } = require('./describing');

runFeatures(path.join(__dirname, '..', 'refusal', 'counter'), {
  counter: (reg) => {
    reg.define(/^the counter is (\d+)$/, (w, n) => {
      if (w.count === undefined) w.count = Number(n);
      else if (w.count !== Number(n)) throw new Error(`the counter is ${w.count}, not ${n}`);
    });
    reg.define(/^I add (\d+)$/, describesFewer((w, amount) => {
      w.count += Number(amount);
      console.log(`gnt-fixture: the handler that describes itself with fewer parameters added ${amount}`);
    }));
  },
});
