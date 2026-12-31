// The code of a worker that loads the runner and makes it raise a named
// refusal (unit 10, item 9: a refusal raised inside a worker thread must reach
// the parent run). WORKER_CATCH=1: the worker's code catches it.
// WORKER_REFUSE_DELAY=<ms>: it raises it that long after it starts (second read
// of unit 10, 4.1: a refusal that lands when no scenario is running).
const { StepRegistry } = require('../../index.js');

const raise = () => {
  try {
    new StepRegistry().define(/^a stateful pattern$/g, () => {});
  } catch (e) {
    if (process.env.WORKER_CATCH !== '1') throw e;
  }
};
if (process.env.WORKER_REFUSE_DELAY) setTimeout(raise, Number(process.env.WORKER_REFUSE_DELAY));
else raise();
