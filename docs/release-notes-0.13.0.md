# 0.13.0-rc.1 release notes: a release of refusals

This is a **release candidate**. A test period follows, then the final release,
0.13.0, with what the period showed. The Rust runner, gherkin-cargo-test, has a
candidate of the same number.

- The candidate **freezes the names** you see (`early-exit`, `untagged-skip` and
  the others in square brackets, `@needs:`, `unmet`, `gnt-bun-test`). The
  **words of the messages stay open** until the final release: do not match on
  them.
- Install it by its exact version. A version range that names no pre-release
  does not select it, and the tag `latest` stays on 0.12.1 until the final
  release:

  ```sh
  npm install --save-dev gherkin-node-test@0.13.0-rc.1
  ```

0.13.0 closes ten known ways for a run to go green without earning it: a
pattern that binds part of a sentence; a pattern whose flags make matching
depend on history; a handler that cannot be read; a step defined mid-run; an
invisible character in a feature file; an early exit; a failure outside every
scenario; a callback the step lint cannot see; a host skip the runner cannot
see; and a line of prose or a comment on a tag line that skipped the scenario
below it. Each is now a refusal, a red run, a manifest that is withheld, or,
for the callback, a finding of the step lint; every new refusal but the tag
line's has a short fixed name. None of the refusals was a warning first. A
green run is meant to say that everything which was to run passed, and the
README lists
[what 0.13.0 does not yet meet](../README.md#what-a-clean-run-is-and-what-0130-does-not-yet-meet);
a run with pending work, or with a failure the runner saw outside a step, is
red and places no manifest.

The verdict has one edge, written the same in both runners' READMEs: the
verdict covers what a step returned or awaited, and the process's exit; it
does not cover work the step detached.

## What is new

- **Named refusals.** Each new refusal prints `<place>: error[<name>]:
  <message>`, with the feature file and line, or the file and line of the code
  that made the definition or declaration. The message ends with its fix.
  (One new refusal has no name: a word with no `@` on a tag line, below.)
  The README has [one table of every name](../README.md#named-refusals).
- **Host needs.** A scenario that a host cannot run is tagged
  `@needs:<name>`; the project declares the need once with `need(name,
  explanation, check)` and passes it in the option `needs`. The scenario is
  not run there, keeps its step code, and is recorded in the manifest as
  `unmet`. `everyNeedMet: true` declares a host that must run everything.
- **The manifest is placed, never written over.** It is written beside its
  place as `<manifest>.pending` and moved in only when complete, at the end of
  the process on Node, at the end of the test file on Deno, at the end of the
  vitest process with the reporter, and by the check on Bun. A run in which a
  scenario failed in a step places its manifest, with that scenario's row
  `failed`. A run that did not
  finish, or that is red by a refusal, a failure outside a step, a pending
  timer or worker, or because every scenario is unmet, or by a check of the runner's own
  while no row reads `failed`, places nothing and
  leaves the older manifest. Runs of one project at once each place a whole
  manifest and end by their own scenarios, except on Bun, where a run that
  another run overtook is red. A feature folder and a manifest path given as
  relative paths are resolved once, at the `runFeatures` call, and a message
  names the manifest by the path you asked for.
- **Bun: `gnt-bun-test`.** On Bun a manifest is placed only by a check that
  runs the tests and compares the runner's pending files with Bun's exit and
  Bun's own report.
- **Pending timers and workers.** A timer still pending when a test file ends,
  and a worker of a kind the runtime cannot report on, turn the run red.
- **Differences between runtimes, by name.** The README lists each known
  difference between Node, Bun, Deno and vitest by a short name, each pinned
  by a test that turns red when the runtime closes it, except those marked
  *(no test yet)*. It lists the differences from the Rust runner too.
- **The step lint** sights the rest form in more places, JSDoc types included.

## The upgrade section

### Who turns red on upgrade, and the fix

Each entry says what 0.12.1 did and what this release does; the measured numbers
come from three consumer projects, and from this repository:

- **A project whose pattern, handler, feature name, file or tag a new refusal
  names.** This is the change most readers will meet. Each of these was green in
  0.12.1 and is red now; the
  [table below](#every-new-refusal-its-message-and-its-fix) has each message:
  - a pattern of part of a sentence, such as `/a count of/`: `whole-sentence`.
    Fix: write the form the message shows, `/^...$/`;
  - a pattern with the `g` flag: `stateful-flag`. Fix: remove the flag;
  - a bound function as a handler: `unreadable-handler`. Fix: pass a plain
    function;
  - one feature name in two files of a folder: `duplicate-feature-name`; two
    scenarios with one test name: `duplicate-test-name`. Fix: rename one;
  - a feature file that is not UTF-8: `not-utf8`. Fix: save it as UTF-8;
  - a tag that looks like a need tag, such as `@needs=x`:
    `near-miss-need-tag`; a tag `@needs:x` already in use for something else:
    `undeclared-need`. Fix: rename the tag, or declare the need;
  - a file of your own at `<manifest>.pending`: `foreign-pending-file`. Fix:
    move it.
- **A step that starts a worker the runtime cannot report on**, whether the
  worker fails or not: a `node:worker_threads` worker on Deno, a global `Worker`
  on Bun. It was green; it is red with `unreported-worker`. Fix: start the other
  kind of worker, or tag the scenario with a need.
- **A project whose test file skips a scenario itself** (a wrapper around the
  test function that calls `test.skip` on some hosts, a bound runner that
  skips): red under `untagged-skip` on any host where the wrapper skips, and
  no manifest is placed. One of the three projects has such a wrapper. Fix:
  tag those scenarios `@needs:<name>` and declare the need (below). A call
  that asks for no manifest is judged too; a test file that skips every
  scenario and the runner's own checks of a call that asked for a manifest is
  red on Node, Bun (through `gnt-bun-test`) and vitest (with the reporter).
- **A Bun project that asks for a manifest and does not run the check**,
  whether it runs the runtime's own runner or one bound with `bindRunner`: red
  with `no-bun-check`. Fix: make its `test` script `gnt-bun-test` and run
  `bun run test`. A runner bound in a plain Bun program (`bun file.js`) places
  no manifest.
- **A project with a pending timer at the end of a test file**: red with
  `pending-timer`. A measurement during the build found at least 3 of 62 test
  files of the three projects ending so; the census run with the release
  candidate itself found none in the 51 test files it ran to their end.
  A call bound with `bindRunner` on Node is judged when the process ends, so
  a timer Node waited for stays green (`bound-pending-timer`).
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
- **Step code with a rest parameter in a step callback or in a step callback's
  type** gets an advisory `rest-signature` finding (warn; it blocks no run) in
  more places: 0.12.1 saw `(w, ...args)` with no types, and this release also
  sees `(...args)` alone, typed parameters and the callback's type. A project
  whose guard test requires zero findings turns red there: one project's guard
  found 64 over its step roots (63 in its `*.steps.ts`); another found 2, both
  in JSDoc types. Fix: sanction each with
  `// step-lint: allow rest-signature -- <reason>`, or name the parameters.
- **A tool that grows a registry between two runs, a step that defines a step,
  or an async definer that defines after an `await`**: `late-definition`. Fix:
  define every step before the first scenario runs.
- **Code that reads the manifest inside the run that writes it** (a test after
  `runFeatures`, an end hook) finds no manifest of this run (on Deno an end
  hook that fails on it stays green). Fix: read it after the process has
  ended.
- **A line of a feature file that begins with `@` and holds a word with no `@`**,
  such as the prose `@skip marks one that is not run.`: the file is refused with
  `<file>:<line>: the word <word> on this tag line is not a tag`. Until now the
  tag took effect on the scenario below. Fix: give the word its `@`, begin the
  line with another word, or put the note after a `#`. A comment after a tag is
  now a comment: a scenario under `@smoke # @skip was here` was skipped, and runs.
- **A run red for a check of the runner's own** (a dead definition, an unbound
  step) **while no scenario failed**: it was red already; it no longer replaces
  the manifest, and says `the manifest <path> was withheld: the run is red and no
  row of it reads failed. A manifest already in that place is not this run's.`
  Fix the check that failed.
- **A mistyped name filter, or a skip pattern that leaves nothing, under
  `node <file>` or `--test-isolation=none`**: these printed their line and
  ended with 0; they end with 1. So does such a filter in `NODE_OPTIONS`,
  which printed no line. Under isolation none, a filter that matches in only
  one of two test files ends with 1 too. Fix: aim the filter at the file that
  holds the scenario.
- **A pending timer or a test-file skip beside a failing `todo` test of your
  own** (`node --test`): the run was green with no line; it is red now. Fix
  the timer or the skip. (`failing-todo` in the README is what still ends 0.)
- **An exit listener registered before the runner that calls `process.exit(0)`**,
  or a step that removes the exit listeners: a failed scenario, a pending timer,
  a failed check of the runner's own, and a scenario of a bound runner that failed
  or never ran, are no longer hidden. Fix: remove that exit. What is still
  hidden: `exit-listener-lost` in the README.
- **A step that replaces the file functions and leaves them replaced**, with a
  manifest asked for: it was green, and left the older manifest. It is red on
  Node and Deno (`manifest-placing-failed`) and on Bun through the check
  (`unplaced-manifest`); vitest with the reporter is still green and keeps the
  older manifest (`vitest-file-functions`). Fix: put them back.
- **A missing or empty feature folder under a name filter**: red on Node, Bun and
  Deno, also where a `try` stands around the call. Fix: correct the path.
- **A suite whose end hook or test ends the process with 0 after a scenario
  failed**: red with `early-exit`. Fix: remove the exit call. (An exit
  listener registered after the runner still hides it under `node <file>`:
  `later-exit-listener` in the README.) An exit with 0 inside a step is red
  with `early-exit` on Deno and plain `bun test` too.
- **A suite that ends the process with 0 after one of the runner's own checks
  failed**, a refusal that your test file caught included: red. Fix the check,
  and remove the exit call.
- **On Bun through the check, a whole run that leaves no report**: red with
  `bun-report-missing`, also with no manifest asked for: an exit with 0
  anywhere, an end hook's included, or test files that register no test. Fix:
  remove the exit call. (`--pass-with-no-tests` with no test file at all still
  ends with 0.) A plain `bun test` of 0.12.1 was green there.
- **A test file that ends the process itself, with 0, before the run is over**
  (a `process.exit(0)` in a hook, in a test of its own, in a step definer, or
  at its top level after the call, while a scenario has not run or the
  runner's own checks have not run): red with `early-exit` on Node and on Bun
  through the check, where 0.12.1 ended green with half a suite run and left
  an older manifest in place. The line says "before every scenario had run" or
  "before every check of the runner had run", or, where one of the scenarios
  was running or had failed, names it; that holds for scenarios run through a
  wrapper of your own (`bindRunner`) too. Fix: remove the exit call and let
  the run reach its end; if the process must be ended, do it in an end hook
  that runs after the last test (on Node and Deno an exit with 0 after every
  scenario and every check passed stays green, and the manifest is placed
  during the exit). A program that binds a runner of its own (`bindRunner`)
  with a filter of its own and ends with `process.exit(0)` is red too when the
  filter left scenarios out (`bound-runner-exit`). Not judged for a scenario
  or a check that has not run: a run narrowed by a name pattern, a skip
  pattern, `--test-only`, a tag filter or a shard; a later attempt under
  `--test-rerun-failures`; `run()` with `isolation: 'none'`
  (`run-isolation-none`); Deno and plain `bun test` (`exit-before-end`). A run
  in which no scenario ran before the exit is red with the filter guard's line
  where a name or skip pattern on Node, or a name filter on Bun through the
  check, narrowed it; under `--test-only`, a tag filter or a shard, and in a
  later attempt, it is green with no line.
- **A failure that did not come through a step** (a rejection nobody awaited,
  an error thrown by a timer): on Deno it was green, and so was the timer's
  error on vitest; both are red now. On Node, and on vitest for the rejection,
  the run was red already. It is red with `failure-outside-step`, and it no
  longer places the manifest, on Node, Deno and vitest with the reporter. Fix:
  await or handle the work.
- `.gitignore` the pending files: `<manifest>.pending` and
  `<manifest>.pending.*`. A killed run's `<manifest>.pending.*` file is removed
  by a run more than about 60 seconds later, not by one started at once.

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
| `early-exit` | the process ended early, with code 0, after the scenario "`<scenario>`" had failed. The run is red. Remove the exit call. (Other clauses in the same place: while the scenario "`<scenario>`" was running, which ends "Remove the exit call, or let the step fail."; after the runner's own check "`<name>`" had failed; before every scenario had run; before every check of the runner had run.) |
| `unplaced-manifest` | `<test file>` asked for the manifest `<path>` and wrote no pending file: something ended that file's run before every scenario's outcome was recorded, such as a call to process.exit or a crash. No manifest was placed. Let that file's run reach its end. |
| `manifest-placing-failed` | the manifest could not be placed when the process ended: `<reason>`. The run is red. Make the manifest's path one this process can write, a file in a folder that exists, and run again. Or, when only the last step failed: the manifest was placed, and its pending file could not be removed: `<reason>`. The run is red. Remove that file, make sure this process can remove files in its folder, and run again. (That reason begins "cannot remove" or "cannot look at" and names the pending file where it stands.) |
| `foreign-pending-file` | this file has the name of the manifest's pending file and does not carry the runner's mark, so the runner does not touch it and writes no manifest. Move or remove it. |
| `no-bun-check` | on Bun the manifest `<path>` is put in place only by the check that follows the tests, and this full run found no check: GNT_BUN_RUN is not set, or does not name a check that is running. Run the tests through gnt-bun-test; if you did, a setup file or preload has cleared GNT_BUN_RUN from the environment. |
| `bun-report-unchanged` | this report has the same SHA-256 as before the check started Bun, so this run did not write it. No manifest was placed. Make the report path in `<config>` one Bun can write. |
| `bun-report-missing` | this run wrote no report at `<report>`, the path `<config>` names; the folder `<folder>` does not exist. No manifest was placed. Create the folder or change the path. Or, where `bunfig.toml` names no report path (the default): this run wrote no report at `<report>`, the path the check gave Bun. Or, where the folder exists, after either first sentence: No manifest was placed. Bun writes no report where the process ends before Bun has written it, nor, before Bun 1.5.0, where no test file registers a test. Find in Bun's output above why Bun wrote no report. Or, from Bun 1.5.0: the report of this run lists no test: no test file of the run registered one. No manifest was placed. Register a test in a test file, or give the file that holds the tests a name that `bun test` finds. Or, where a test file threw an error while it loaded (one that does not parse gets the sentence before this one): the report of this run lists no test, only a failure between tests: an error thrown while a test file loaded, or work that failed while no test ran. No manifest was placed. Find that error in Bun's output above and fix it. |
| `bun-report-scenarios-differ` | the report cannot be read as Bun's JUnit report: `<why>`. No manifest was placed. Check that no other run writes this report at the same time, and run the tests again. |
| `bun-foreign-run` | the pending file carries the run id `<found>`, not this run's `<run>`; another run wrote it. No manifest was placed. Run the tests again, one run at a time. |
| `bun-start-failed` | the check could not start: `<why>`. `<fix: for example, write the report path in <config> as [test.reporter] junit = "<path>", or leave it out; keep TMPDIR outside the project>` |
| `bun-exit-disagrees` | Bun ended with code `<code>`, and its report shows a failure that the pending files of this run do not explain. Work left by one test file can fail during another, so no manifest of this run is placed. Fix that failure, or move its test out of this run, and run the tests again. Or, for a failure that came while no test ran, from Bun 1.5.0: its report shows a failure between tests in `<test file>`: an error thrown while the file loaded, or work that failed while no test ran. Before 1.5.0: its report shows no failing test that the pending files of this run explain: a failure came between tests. Both end: Find that error in Bun's output above and fix it. |
| `bun-report-disagrees` | the report shows a failure for "`<name>`" in `<test file>` with the message "`<message>`", and the runner recorded that scenario failing with "`<message>`". Work left by an earlier scenario or test file failed while it ran. No manifest was placed. Find in Bun's output above what failed while "`<name>`" ran, and fix it. |
| `bun-pending-file-changed` | the rows of this pending file do not match the SHA-256 its first line carries, so something changed it after the runner wrote it. No manifest was placed. Leave the pending file alone while the tests and the check run, and run them again. |
| `bun-check-argument` | gnt-bun-test was given `<argument>`, `<why>`. No test ran. `<the fix for that argument>` (also for a set `BUN_OPTIONS`: unset it; and for `concurrentTestGlob` in `bunfig.toml`: remove it) |
| `bun-shared-manifest` | the test files `<a>` and `<b>` of this run both asked for the manifest `<path>`, and each would write it complete for its own scenarios only. No manifest was placed. Give each test file's runFeatures call a manifest of its own. |

One new refusal has no name: `<file>:<line>: the word <word> on this tag line is
not a tag — a line that begins with @ holds only tags, each with its own @; begin
a line of prose with another word`.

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
stands on a feature, a scenario or an outline, not on one row. Move such a row into a
scenario of its own, or into an outline of its own that carries the tag.

### The new manifest status `unmet`, and its readers

A scenario this host could not run is recorded with the status `unmet`. The
manifest's format version does not change (`{"run-manifest":1}`): a new status
value is not a format change. Manifests of two hosts can now differ (`unmet`
on one, `passed` on the other).

- **gherkin-trace 0.4.0** reads `unmet` and the need tags, and so knows that the
  host is why a scenario did not run. 0.3.0 reads the status only: it shows every
  `unmet` run as not green. Older versions refuse a manifest that holds it. Take
  0.4.0 before you adopt need tags.
- gherkin-trace lists a change of a scenario's needs as a change after review.
  Adopting need tags on scenarios already reviewed is such a change: sanction
  it in gherkin-trace as you sanction any reviewed change.

### Bun 1.5.0

The runner is checked on Bun 1.5.0. What a user of the runner on Bun sees change
with it:

- A timer made through an ES-module import of `node:timers` or
  `node:timers/promises` counts (`pending-timer`), and an exit through
  `import { exit } from 'node:process'` is seen as `process.exit` is
  (`early-exit`): inside a step, and between scenarios through the check. Before
  1.5.0 the timers do not count, and the exit is seen only inside a step, and
  not there through the check with a manifest asked for. Between scenarios
  plain `bun test` still ends with 0 and no line (`exit-before-end`).
- A timer left pending under Bun's fake timers no longer counts, as on Node and
  Deno. Nor does the time limit of a child process that still runs
  (`time-limits-kept`).
- Through the check, an error at load or an unhandled rejection between tests is
  red beside a scenario that failed as recorded, and the manifest is not placed.
  Before 1.5.0 the run was red and the manifest was placed. A test file that
  does not parse is still such a case (`bun-between-tests`).
- A run whose test files register no test stays red through the check, though
  Bun now writes a report for it.

On every Bun, a timer left pending is red under `--parallel` too, in a call
that asks for a manifest and in one that does not: Bun does not read the exit
code of a worker. The runner's end hook now fails, so Bun counts one error more
beside the `pending-timer` line, and a later end hook or an exit listener that
sets the code to 0 no longer hides that timer by itself (a listener does where
Bun runs the listeners for another reason: `bun-refusal-exit-listener`).
Where the README says "before 1.5.0", no test on CI holds it: CI runs the latest
Bun.

### The differences between runtimes

The README section [What still differs between runtimes](../README.md#what-still-differs-between-runtimes)
lists each known difference by its short name, grouped as: the manifest, the
verdict and late work; pending timers; a scenario the test file skips; the Bun
check. Each is pinned by a test that turns red when the runtime closes the
gap, except those marked *(no test yet)*. The section after it says how this
runner differs from the Rust runner.

## Names whose words the build chose or changed (for the owner's reading)

The names are approved, those added in the build included; the words stay open
until the final release. The message templates were approved in advance (D143). The words
below were chosen in the build, or changed from the approved template; the
words in `REFUSAL_NAMES` of `index.js` are the ones printed.

- Added in the build (D166): `unreadable-pattern` ("the pattern looks like a
  regular expression, but its source and flags cannot be read. The registry
  matches only with a source and flags it could read. Pass a plain regular
  expression or an exact string.") and `manifest-placing-failed` ("the
  manifest could not be placed when the process ended: `<reason>`. The run is
  red. Make the manifest's path one this process can write, a file in a folder
  that exists, and run again."). It is printed at every door: while the test file
  loads, during the run and at its end; "when the process ended" fits only the last.
- `not-utf8`: a name not in the first list, built under D149 and approved since.
- `early-exit` (D187): the part for a failed check of the runner's own is new, and
  "or let the step fail" stands only where a scenario was running.
- `bun-report-missing`: two likely causes are named where the report's folder
  exists; from Bun 1.5.0 the line for a run that registers no test is its own.
- `bun-exit-disagrees`: from Bun 1.5.0 a failure between tests is said to be one,
  with the test file Bun's report puts it in.
- The notice of a withheld manifest and the tag-line refusal have no name.
- The reserved names whose words were settled in the build:
  `bun-exit-disagrees`, `bun-report-disagrees`, `bun-pending-file-changed`,
  `bun-check-argument`, `bun-shared-manifest`.
- A second case of `manifest-placing-failed` (D173): "the manifest was placed,
  and its pending file could not be removed: `<reason>`. The run is red. Remove
  that file, make sure this process can remove files in its folder, and run
  again." The reason begins "cannot remove" or "cannot look at" and
  names the pending file where it stands. For a linked manifest the line's place
  is the path you asked for.
- Changed from the approved template: `stateful-flag` (the sentence for the
  global flag, corrected in the build of unit 1); `whole-sentence` (adds what a
  stateful flag would do, and a sentence for a pattern that begins with a
  lookbehind); `unreadable-handler` (a fifth kind, "a class"); `duplicate-test-name`
  (names both scenarios' titles); `pending-timer`, `unreported-worker`,
  `failure-outside-step`, `early-exit`, `all-unmet`, `bun-report-missing`,
  `bun-report-scenarios-differ`, `bun-start-failed`, `malformed-needs` (words
  differ from the template; compare each with part A2 of the names proposal).

## Declared here, and left for 0.14

- What a run that is not complete says: a closing line on a green run in which
  something did not run, a line that a run was a selected one, and the runner's
  own naming of each scenario that did not run and why (D182). The runner judges the
  strict lint from 0.14 too (D181).
- A run in which nothing ran, all `@skip` or all held, is green in 0.13.0 and red
  from 0.14 (D183). A new folder whose first scenarios are all held turns red
  then, until one scenario is bound.
- The Rust runner's separate messages for a filter that ran nothing, and its step
  lint (D197).
- Faults of a feature file that pass in silence: `scenario:` and `then` in lower
  case, which the strict lint finds; a tag such as `@skip,@slow` or `@a@skip`;
  and feature files that are not read, in a sub-folder or with another spelling
  of the ending (the note under D195).
- Faults the review of the candidate found that are not repaired (D199): the reds
  that Node loses beside a failing `todo` test (`failing-todo`), a load error that
  Deno loses (`deno-load-error`), an exit through a saved reference
  (`saved-exit`), and others in the README's lists.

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
