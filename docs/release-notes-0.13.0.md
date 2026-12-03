# 0.13.0 release notes (release candidate, held): a release of refusals

These are the notes of a **release candidate that is held**. It is published
together with the release candidate of the Rust runner, gherkin-cargo-test, so
it carries no date yet. The version in this repository stays at 0.12.1 until
then.

0.13.0 closes nine known ways for a run to go green without earning it: a
pattern that binds part of a sentence; a pattern whose flags make matching
depend on history; a handler that cannot be read; a step defined mid-run; an
invisible character in a feature file; an early exit; a failure outside every
scenario; a callback the step lint cannot see; and a host skip the runner
cannot see. Each is now a refusal with a short fixed name, a red run, or a
manifest that is withheld. Every one of them is a refusal from the first day,
never a warning first. A green run means everything passed; a run with pending
work, or with a failure the runner saw outside a step, is red and places no
manifest.

The verdict has one edge, written the same in both runners' READMEs: the
verdict covers what a step returned or awaited, and the process's exit; it
does not cover work the step detached.

## What is new

- **Named refusals.** Each new refusal prints `<place>: error[<name>]:
  <message>`, with the feature file and line, or the file and line of the code
  that made the definition or declaration. The message ends with its fix.
  The README has [one table of every name](../README.md#named-refusals).
- **Host needs.** A scenario that a host cannot run is tagged
  `@needs:<name>`; the project declares the need once with `need(name,
  explanation, check)` and passes it in the option `needs`. The scenario is
  not run there, keeps its step code, and is recorded in the manifest as
  `unmet`. `everyNeedMet: true` declares a host that must run everything.
- **The manifest is placed, never written over.** It is written beside its
  place as `<manifest>.pending` and moved in only when complete, at the end of
  the process on Node, at the end of the test file on Deno, at the end of the
  vitest process with the reporter, and by the check on Bun. A run that is
  red, or not done, places nothing and leaves the older manifest.
- **Bun: `gnt-bun-test`.** On Bun a manifest is placed only by a check that
  runs the tests and compares the runner's pending files with Bun's exit and
  Bun's own report.
- **Pending timers and workers.** A timer still pending when a test file ends,
  and a worker of a kind the runtime cannot report on, turn the run red.
- **Differences between runtimes, by name.** The README lists each known
  difference between Node, Bun, Deno and vitest by a short name, each pinned
  by a test that turns red when the runtime closes it.
- **The step lint** sights the rest form in more places, JSDoc types included.

## The upgrade section

### Who turns red on upgrade, and the fix

Measured on three consumer projects before this release, and on this
repository:

- **A project whose test file skips a scenario itself** (a wrapper around the
  test function that calls `test.skip` on some hosts, a bound runner that
  skips): red under `untagged-skip` on any host where the wrapper skips, and
  no manifest is placed. One of the three projects has such a wrapper. Fix:
  tag those scenarios `@needs:<name>` and declare the need (below). A call
  that asks for no manifest is judged too; a test file that skips every
  scenario and the runner's own checks of a call that asked for a manifest is
  red on Node, Bun (through `gnt-bun-test`) and vitest (with the reporter).
- **A project that reads the manifest of an all-unmet run** (its CI read the
  `unmet` rows of a red run): such a run now places no manifest. Fix: read the
  run's verdict, not the file; run on a host that has the need.
- **A Bun project that asks for a manifest and does not run the check**,
  whether it runs the runtime's own runner or one bound with `bindRunner`: red
  with `no-bun-check`. Fix: make its `test` script `gnt-bun-test` and run
  `bun run test`. A runner bound in a plain Bun program (`bun file.js`) places
  no manifest.
- **A project with a pending timer at the end of a test file**: red with
  `pending-timer`. A measurement during the build found at least 3 of 62 test
  files of the three projects ending so; the census run with the release
  candidate itself found none in the 51 test files it ran to their end.
  A bounded wait raced against other work leaves its timer pending when the
  work wins; Node's own `fetch()` leaves a short timer of its own when a fetch
  ends just before the test file does. Fix: await the work, or clear the
  timer, in the step or in a `world.defer` cleanup.
- **A project with a refused character in a feature file**: one of the three
  projects holds a non-breaking space in a feature file and is refused under
  `invisible-character`. Fix: remove it; or, where the character is what
  the scenario is about (in the measured project it is: the scenario tests a
  non-breaking space, and removing it turns that scenario red), write a
  visible stand-in in the feature file and build the real character in step
  code.
  The characters added in this release were measured over this repository
  only.
- **A project whose own test asserts the runner's version** (one of the three
  has a scenario that reads the installed version): red on every upgrade of
  the runner, this one included. Fix: read the version from the installed
  package in the step, or do not assert it.
- **Step code with a rest parameter in a step callback or in a step
  callback's type** now gets an advisory `rest-signature` finding (warn; it
  blocks no run). A project whose guard test requires zero findings turns red
  there: one project's guard found 64 over its step roots (63 in its
  `*.steps.ts`); another found 2, both in JSDoc types. Fix: sanction each with
  `// step-lint: allow rest-signature -- <reason>`, or name the parameters.
- **A tool that grows a registry between two runs, a step that defines a step,
  or an async definer that defines after an `await`**: `late-definition`. Fix:
  define every step before the first scenario runs.
- **Code that reads the manifest inside the run that writes it** (a test after
  `runFeatures`, an end hook) finds no manifest of this run. Fix: read it after
  the process has ended.
- **A suite that ends the process with 0 after a scenario failed**: red with
  `early-exit`. Fix: remove the exit call, or let the step throw.
- **A failure that did not come through a step** (a rejection nobody awaited,
  an error thrown by a timer): red with `failure-outside-step`, and no
  manifest, on Node, Deno and vitest with the reporter. Fix: await or handle
  the work.
- `.gitignore` the pending files: `<manifest>.pending` and
  `<manifest>.pending.*`.

### Every new refusal, its message and its fix

The message as printed after `error[<name>]: `; `<...>` marks what the runner
fills in. The fix is the message's last sentence.

| Name | Message |
|---|---|
| `whole-sentence` | the pattern `<pattern>` is not written in the whole-sentence form: `<each fault: it does not start with ^ / it does not end with $ / it has a bar outside every group / it has the multi-line flag>`. Write it as `<the accepted form>`. The pattern may still be correct; it is refused because the check reads how a pattern is written, never what it means. |
| `stateful-flag` | the pattern `<pattern>` carries `<what the g or y flag does>`. Remove the flag: `<the accepted form>`. |
| `unreadable-pattern` | the pattern looks like a regular expression, but its source and flags cannot be read. The registry matches only with a source and flags it could read. Pass a plain regular expression or an exact string. |
| `unreadable-handler` | the handler of `<pattern>` is `<kind>`. Its parameters cannot be read, so the guard cannot check that it takes what the sentence produces. Pass a plain function, such as (w, amount) => { ... }. |
| `late-definition` | `<pattern>` is defined after the runner began looking up sentences. The set of definitions is frozen once matching has started. Define every step before the first scenario runs. |
| `invisible-character` | column `<column>` holds U+`<code point>` `<name>`, a character a reader cannot see for what it is. Nothing from this file runs. Remove or replace it; a text that needs it names it by its number and builds it in step code. |
| `not-utf8` | the file holds a sequence of bytes that is not valid UTF-8, beginning with the byte 0x`<byte>` (a file saved in an older encoding holds bytes like it). Nothing from this file runs, and no bad byte is read as a replacement character. Save the file as UTF-8. |
| `duplicate-feature-name` | the feature name "`<name>`" is also declared by `<file>:<line>`. Give each feature file in a folder a name of its own. |
| `duplicate-test-name` | the scenario "`<title>`" has the test name "`<test name>`", which the scenario "`<other title>`" at `<file>:<line>` also has. A test name points at one scenario; rename one of them, avoiding " :: " inside a feature name or title. |
| `undeclared-need` | the tag @needs:`<name>` names the need "`<name>`", which the needs of "`<dir>`" do not declare. Declare it there once, with a sentence and a check, or pass the existing declaration to "`<dir>`", or remove the tag. |
| `unused-need` | the needs of "`<dir>`" declare "`<name>`", and no scenario in "`<dir>`" carries @needs:`<name>`. Remove it from the needs of "`<dir>`", or tag the scenarios there that need it. |
| `unexplained-need` | the need "`<name>`" has no explanation (or: is explained in one word). Explain it in a sentence, such as "These scenarios start a sandbox, and this host cannot make one." |
| `undecided-need` | the check of the need "`<name>`" raised an error (or: answered `<value>`, not true or false). A need is never taken as present or lacking on a guess. Make the check answer true or false, at once and without waiting. |
| `duplicate-need` | the need "`<name>`" is declared a second time; the first declaration is at `<place>`. A need has one declaration: keep one. |
| `invalid-need-name` | the need name "`<name>`" cannot be written in a need tag. Use lowercase letters, digits and hyphens, beginning with a letter, such as "sandbox-tool". |
| `near-miss-need-tag` | the word `<word>` on this tag line looks like a need tag and is not one. Write a need tag as @needs: and the need's name, in lowercase letters, digits and hyphens, beginning with a letter, such as @needs:sandbox; put each tag after its own @. |
| `malformed-needs` | everyNeedMet takes only true, got `<value>`; leave it out on a host not declared to have every need. |
| `host-lacks-need` | this host is declared to have every need, and the check of the need "`<name>`" answered no. Give the host what it lacks, or stop declaring that it has every need. |
| `all-unmet` | no scenario ran in "`<dir>`": `<count>` scenario(s) need what this host lacks (`<needs>`). A run in which nothing ran is never green. Run it on a host that has `<needs>`, or choose other scenarios. |
| `untagged-skip` | the test file skipped the scenario "`<scenario>`", and no need tag on it names a need this host lacks. Tag it @needs:`<name>` and declare that need, in place of the skip in the test file. |
| `pending-timer` | the test file ended with timers still pending, `<and their failures cannot be seen / on Node: the run left work behind>`. Set while this scenario was running: "`<scenarios>`". The run is red because a timer was still pending when the test file ended, and writes no manifest: a run with pending work is not done. Await the work, or clear every timer before the scenario ends, its deferred cleanups included. |
| `unreported-worker` | a step of "`<scenario>`" started a worker of the browser kind (Worker), whose failures `<runtime>` cannot report (on Deno: the Node kind). The run is red and writes no manifest. Two ways out: start a worker of the other kind, which `<runtime>` reports on; or tag the scenario with a need, so that `<runtime>` records it as unmet. |
| `failure-outside-step` | a failure that did not come through a step was seen while "`<scenario>`" ran: `<error>`. The run is red, and the manifest `<path>` was withheld: no row is guessed. Await or handle the work that failed; it may have been started by an earlier scenario. If it comes from a worker your code listens to, mark the failure as handled: call event.preventDefault() in that listener. |
| `early-exit` | the process ended early, with code 0, after the scenario "`<scenario>`" had failed. The run is red. Remove the exit call, or let the step throw. |
| `unplaced-manifest` | `<test file>` asked for the manifest `<path>` and wrote no pending file: something ended that file's run before every scenario's outcome was recorded, such as a call to process.exit or a crash. No manifest was placed. Let that file's run reach its end. |
| `manifest-placing-failed` | the manifest could not be placed when the process ended: `<reason>`. The run is red. Make the manifest's path one this process can write, a file in a folder that exists, and run again. |
| `foreign-pending-file` | this file has the name of the manifest's pending file and does not carry the runner's mark, so the runner does not touch it and writes no manifest. Move or remove it. |
| `no-bun-check` | on Bun the manifest `<path>` is put in place only by the check that follows the tests, and this full run found no check: GNT_BUN_RUN is not set, or does not name a check that is running. Run the tests through gnt-bun-test; if you did, a setup file or preload has cleared GNT_BUN_RUN from the environment. |
| `bun-report-unchanged` | this report has the same SHA-256 as before the check started Bun, so this run did not write it. No manifest was placed. Make the report path in `<config>` one Bun can write. |
| `bun-report-missing` | this run wrote no report at `<report>`, the path `<config>` names; the folder `<folder>` does not exist. No manifest was placed. Create the folder or change the path. |
| `bun-report-scenarios-differ` | the report cannot be read as Bun's JUnit report: `<why>`. No manifest was placed. Check that no other run writes this report at the same time, and run the tests again. |
| `bun-foreign-run` | the pending file carries the run id `<found>`, not this run's `<run>`; another run wrote it. No manifest was placed. Run the tests again, one run at a time. |
| `bun-start-failed` | the check could not start: `<why>`. `<fix: for example, write the report path in <config> as [test.reporter] junit = "<path>", or leave it out; keep TMPDIR outside the project>` |
| `bun-exit-disagrees` | Bun ended with code `<code>`, and its report shows a failure that the pending files of this run do not explain. Work left by one test file can fail during another, so no manifest of this run is placed. Fix that failure, or move its test out of this run, and run the tests again. |
| `bun-report-disagrees` | the report shows a failure for "`<name>`" in `<test file>` with the message "`<message>`", and the runner recorded that scenario failing with "`<message>`". Work left by an earlier scenario or test file failed while it ran. No manifest was placed. Find in Bun's output above what failed while "`<name>`" ran, and fix it. |
| `bun-pending-file-changed` | the rows of this pending file do not match the SHA-256 its first line carries, so something changed it after the runner wrote it. No manifest was placed. Leave the pending file alone while the tests and the check run, and run them again. |
| `bun-check-argument` | gnt-bun-test was given `<argument>`, `<why>`. No test ran. `<the fix for that argument>` (also for a set `BUN_OPTIONS`: unset it; and for `concurrentTestGlob` in `bunfig.toml`: remove it) |
| `bun-shared-manifest` | the test files `<a>` and `<b>` of this run both asked for the manifest `<path>`, and each would write it complete for its own scenarios only. No manifest was placed. Give each test file's runFeatures call a manifest of its own. |

The step lint's `rest-signature` is a finding, not a refusal: see above.

### A wrapper skip becomes a declared host need

Before (red in 0.13.0 with `untagged-skip`):

```js
const hostTest = Object.assign(
  (name, fn) => (HOST_SKIPS.has(name) ? test.skip(name, fn) : test(name, fn)),
  { skip: test.skip, todo: test.todo },
);
bindRunner(hostTest).runFeatures(dir, definers, { manifest });
```

After: tag the scenarios `@needs:sandbox` in the feature file, and

```js
const { runFeatures, need } = require('gherkin-node-test');

runFeatures(dir, definers, {
  manifest,
  needs: [need('sandbox', 'These scenarios start a sandbox, and this host cannot make one.', () => canMakeSandbox())],
});
```

The check depends on the host only, and answers `true` or `false` at once.

**An outline row that needs something its neighbours do not.** A need tag
stands on a scenario or an outline, not on one row. Move such a row into a
scenario of its own, or into an outline of its own that carries the tag.

### The new manifest status `unmet`, and its readers

A scenario this host could not run is recorded with the status `unmet`. The
manifest's format version does not change (`{"run-manifest":1}`): a new status
value is not a format change. Manifests of two hosts can now differ (`unmet`
on one, `passed` on the other).

- **gherkin-trace 0.3.0** reads `unmet`. Older versions refuse a manifest that
  holds it: upgrade gherkin-trace before you adopt need tags.
- gherkin-trace lists a change of a scenario's needs as a change after review.
  Adopting need tags on scenarios already reviewed is such a change: sanction
  it in gherkin-trace as you sanction any reviewed change.

### The differences between runtimes

The README section [What still differs between runtimes](../README.md#what-still-differs-between-runtimes)
lists each known difference by its short name, grouped as: the manifest, the
verdict and late work; pending timers; a scenario the test file skips; the Bun
check. Each is pinned by a test in `test/gaps-<runtime>.test.js` that turns red
when the runtime closes the gap.

## Names whose words the build chose or changed (for the owner's reading)

The names and message templates were approved in advance (D143). The words
below were chosen in the build, or changed from the approved template; the
words in `REFUSAL_NAMES` of `index.js` are the ones printed.

- Added in the build (D166): `unreadable-pattern` ("the pattern looks like a
  regular expression, but its source and flags cannot be read. The registry
  matches only with a source and flags it could read. Pass a plain regular
  expression or an exact string.") and `manifest-placing-failed` ("the
  manifest could not be placed when the process ended: `<reason>`. The run is
  red. Make the manifest's path one this process can write, a file in a folder
  that exists, and run again.", printed as `gherkin-node-test: <manifest
  path>: error[manifest-placing-failed]: ...`).
- `not-utf8`: a name not in the approved list, built under D149.
- The reserved names whose words were settled in the build:
  `bun-exit-disagrees`, `bun-report-disagrees`, `bun-pending-file-changed`,
  `bun-check-argument`, `bun-shared-manifest`.
- Changed from the approved template: `stateful-flag` (the sentence for the
  global flag, corrected in the build of unit 1); `whole-sentence` (adds what a
  stateful flag would do, and a sentence for a pattern that begins with a
  lookbehind); `unreadable-handler` (a fifth kind, "a class"); `duplicate-test-name`
  (names both scenarios' titles); `pending-timer`, `unreported-worker`,
  `failure-outside-step`, `early-exit`, `all-unmet`, `bun-report-missing`,
  `bun-report-scenarios-differ`, `bun-start-failed`, `malformed-needs` (words
  differ from the template; compare each with part A2 of the names proposal).

## Known limits

The README states each limit where its subject is: the
[whole-sentence check](../README.md#whole-sentence-patterns), the
[handler guard](../README.md#handlers-the-guard-cannot-read),
[refused characters](../README.md#refused-characters-and-files-that-are-not-utf-8),
[what `rest-signature` reads](../README.md#the-step-lint-what-rest-signature-reads),
and the [differences between runtimes](../README.md#what-still-differs-between-runtimes).

## How it was checked

Each behaviour is proved on Node, Bun, Deno and vitest by tests in real
subprocesses of each runtime. CI runs every runtime lane on Linux, macOS and
Windows, with all four runtimes installed, and one smoke lane per runtime with
only that runtime installed. Until that CI run is green, macOS and Windows are
read, not run.
