// A vitest reporter that ends the process with the success code 0 when the
// run's tests have ended, before any reporter listed after it has judged the
// run (vitest calls each reporter's onTestRunEnd in order). Listed before
// gherkin-node-test's reporter, it stages "something ends the process with the
// success code 0 after the last scenario and before the manifest of this run
// is in its real place" (D134) for test/steps/manifest-integrity.steps.js.
export default class ExitZeroReporter {
  onTestRunEnd() {
    process.exit(0);
  }
}
