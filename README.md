# gherkin-node-test

**An honest Gherkin runner.** Zero dependencies, no build step, no
CLI on Node or Deno (the package's one command, `gnt-bun-test`, is for Bun with
a manifest) — it turns `.feature` files into real tests on your runtime's built-in
runner: [`node:test`](https://nodejs.org/api/test.html) under Node,
[`bun:test`](https://bun.sh/docs/cli/test) natively under Bun, and `node:test`
under [Deno](https://docs.deno.com/runtime/reference/cli/test/) (whose
`node:test` bridges to the native `Deno.test` runner) — and it treats every
silence as a bug. The runner is one file, `index.js`, ~7,100 lines, which can
be vendored outright. The same file doubles as a **feature-file linter** for
projects whose runner is something else — see
[the linter role](#the-linter-role--under-someone-elses-runner).

```sh
npm i -D gherkin-node-test    # or just copy index.js into your repo
```

A copied `index.js` is the whole runner on Node and on Deno. On Bun it is too,
until a call asks for a [run manifest](#the-run-manifest): then copy
`bun-check.js` beside it and run the tests with `bun ./bun-check.js`. Under
vitest, copy `vitest.mjs` beside it, and `vitest-reporter.mjs` too if the config
names the reporter.

Node `>=22.17` (also runs on Bun and Deno). Support policy: the active and
maintenance LTS lines — Node 22 rides until its EOL, April 2027; floors move
only at those boundaries, in a versioned release.

## Why another BDD tool

<p><a href="#step-through-it-at-your-own-pace"><img src="https://raw.githubusercontent.com/bingh0/gherkin-node-test/v0.13.0/docs/readme-walkthrough/walkthrough.svg" width="840" alt="One example in five steps: you ask an agent for one change, an interview turns two sentences into a scenario, each scenario line is bound to code, and when a change request breaks the old promise, the agent's own tests pass while the scenario you own goes red and has to be satisfied."></a></p>
<p><a href="#step-through-it-at-your-own-pace">Step through it at your own pace</a></p>

There are excellent Gherkin runners already — [cucumber-js](https://github.com/cucumber/cucumber-js)
if you want the full standard and its platform, [vitest-cucumber](https://github.com/amiceli/vitest-cucumber)
if you live in Vitest. This one exists for a different reason, and if the reason
doesn't resonate, use those instead.

If you already write Gherkin, skip to the table below. If you build software
by asking a coding agent for it, here is the idea in five steps, with one
example carried through all of them.

**1. The problem.** You ask an agent for one change. It also changes something
you didn't ask about, and an old promise quietly breaks. Its tests still pass,
because the agent wrote the tests too.

**2. The interview.** Before any code, someone asks what must happen, in plain
speech. The question gives the situation and the action; the answer gives what
must happen.

> **Q:** Say an email is already on the waitlist, and someone signs up with that email. What should happen?<br>
> **A:** So they are told they are already on the list, and the waitlist holds that email once.

**3. The feature file.** The same phrases become the lines of one scenario. A
feature file is a list of plain-language scenarios of what the software must
do, which a person reads without reading any code:

```gherkin
Feature: Waitlist
  Scenario: Signing up twice
    Given an email is already on the waitlist
    When someone signs up with that email
    Then they are told they are already on the list
    And the waitlist holds that email once
```

**4. The binding.** Each line is bound to real code. Each pattern matches the
whole sentence, and the world `w` carries the email from one line to the next.
The first `Then` checks the message the sign-up returned; the last one counts
the entries:

```js
// test/steps/waitlist.steps.js
const assert = require('node:assert');
const { createWaitlist } = require('../../waitlist');

module.exports = (reg) => {
  reg.define(/^an email is already on the waitlist$/, (w) => {
    w.email = 'sam@example.com';
    w.waitlist = createWaitlist();
    w.waitlist.signUp(w.email);
  });
  reg.define(/^someone signs up with that email$/, (w) => {
    w.reply = w.waitlist.signUp(w.email);
  });
  reg.define(/^they are told they are already on the list$/, (w) => {
    assert.strictEqual(w.reply, 'You are already on the list.');
  });
  reg.define(/^the waitlist holds that email once$/, (w) => {
    assert.strictEqual(w.waitlist.count(w.email), 1);
  });
};
```

**5. The change request: "add referral codes".** The agent adds them. It also
rewrites sign-up, which nobody asked for, and now the same email can be added
twice. What happens next depends on who owns the test:

| Just asking an agent | With the scenario pinned |
|---|---|
| The old tests now fail. | The scenario holds what you asked for, in your words. |
| The agent wrote those tests, so to it they are just out of date. It updates them to match its new code. | The agent may not change it, so the new code has to pass it too. |
| All tests pass. | It goes red and names the broken line (below). The agent repairs the code. |
| Nobody notices the email is on the list twice. | Green again: referral codes added, the promise kept. |

The red line the runner printed for that rewrite:

```
gherkin-node-test: waitlist.feature: scenario "Signing up twice": step `And the waitlist holds that email once` (line 6) failed; role: Then
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:

  2 !== 1
```

Same agent, same slip. Only one was caught.

<a name="step-through-it-at-your-own-pace"></a>
<details><summary>Step through it at your own pace</summary>

<p>1 of 5. The pain. You ask an agent for one change. It also changes something you didn't ask about, and its own tests still pass.</p>
<p><img src="https://raw.githubusercontent.com/bingh0/gherkin-node-test/v0.13.0/docs/readme-walkthrough/step-1.svg" alt="Step 1 of 5: The pain"></p>

<p>2 of 5. The interview. An agent interviews you in plain words. Your two answers become the promise: what should happen when someone signs up twice.</p>
<p><img src="https://raw.githubusercontent.com/bingh0/gherkin-node-test/v0.13.0/docs/readme-walkthrough/step-2.svg" alt="Step 2 of 5: The interview"></p>

<p>3 of 5. The feature file. What you said, arranged as a test. Each coloured phrase came from the interview, word for word. You read this; you never have to read the code.</p>
<p><img src="https://raw.githubusercontent.com/bingh0/gherkin-node-test/v0.13.0/docs/readme-walkthrough/step-3.svg" alt="Step 3 of 5: The feature file"></p>

<p>4 of 5. The binding. An agent binds each scenario line to real code. Every line is checked each time the tests run.</p>
<p><img src="https://raw.githubusercontent.com/bingh0/gherkin-node-test/v0.13.0/docs/readme-walkthrough/step-4.svg" alt="Step 4 of 5: The binding"></p>

<p>5 of 5. The change request. Same request, same slip. On the left the agent owns the tests, so a failing test is just a test to update. On the right the scenario keeps what you asked for, and the new code has to pass it too.</p>
<p><img src="https://raw.githubusercontent.com/bingh0/gherkin-node-test/v0.13.0/docs/readme-walkthrough/step-5.svg" alt="Step 5 of 5: The change request"></p>

</details>

A test that cannot fail tells you nothing. So before a scenario counts, the
check behind it is broken on purpose once, to see it go red, the way you press
the test button on a smoke alarm.

When no human reads every line of the code, the test harness is the only
witness, and the failure that hurts is not a crash. It is a **false green**: a
suite that says "all your acceptance criteria hold" when some of them were
never checked. Crashes get fixed; silences compound.

In this workflow (agent-driven development with strict BDD, aBDD for short)
the human decides what must happen and reads the scenarios; coding agents
write the code beneath them. The scenarios come out of a structured interview,
not a blank editor: see [the `/scope` skill](#writing-the-feature-files-the-scope-skill).

False greens have specific, boring causes. Each one is a design decision here:

| How suites lie | What this runner does about it |
|---|---|
| The parser half-understands a construct and silently drops steps or table cells | Unsupported syntax is a **hard error with `file:line`** — doc strings, `Rule:`, ragged tables, a table row missing its closing `\|` (where only `\n` follows the last bar, the row is accepted and the `\n` is dropped), all of it. Never a best-effort parse. |
| A scenario with zero bound steps "passes" | Unbound scenarios register as `node:test` TODO — and TODO is *reported as passing*, so the high-level runner **fails the suite** on any unbound step unless the feature is explicitly listed as work-in-progress. Rewording one step can't silently un-test a feature. |
| A step definition outlives every scenario that consumed it | Dead definitions are **rejected as a failing test** naming the pattern and its feature — the wip ratchet's dual (wip catches scenarios without definitions; this catches definitions without scenarios). Keep a spec-first definition by writing the scenario it serves and holding *that* in the wip register; otherwise deletion is the remedy. |
| A binding quietly discards what the sentence parameterizes | Every invocation checks **produced against declared**: captures and the data table against the signature's positional parameters, both directions refused, a default on a parameter refused on sight (one inside a destructured parameter, such as `(w, { n = 5 })`, is not seen). A handler whose parameters cannot be read (a bound or native function, a Proxy, a class) is **refused when it is defined** (`error[unreadable-handler]`). A non-capturing group `(?:…)` in the pattern is the visible way to capture nothing. The rest form `(w, ...args)` stays legal for wrapper code and is exempt from the check; the guard no longer offers it as a fix, and the step lint sights it (`rest-signature`). |
| A pattern matches part of a sentence, or matches once and fails the next time | A regular-expression pattern must match the **whole sentence** (`^...$`, any `\|` inside a group, no multi-line flag), and the `g` and `y` flags are refused: `error[whole-sentence]`, `error[stateful-flag]`, at the line that defines it. |
| A step matches two definitions and one silently wins | Ambiguity is **asserted against per feature**, at suite start, for every step. |
| Step definitions collide across the suite's global namespace | There is no global namespace: **each feature gets its own registry**. An agent editing one feature structurally cannot break another's bindings. |
| A scaffolded step stub passes vacuously | Missing-step errors include a **paste-ready definition whose body throws** `pending`. You cannot paste your way to a false green. |
| A failing assertion leaks the temp dir / process it was about to clean up | `world.defer(fn)` runs cleanup LIFO **even when a step fails**. |
| A typo'd `@skip` tag is silently inert | Misplaced tags, dangling tags, and near-miss tags (`@Skip`, `@ONLY`) are **loud errors** — `@Skip` would run a scenario meant to be skipped, `@Only` would dodge the loud `@only` rejection. |
| A committed `@only` silently narrows what CI runs | `@only` **never focuses anything — it's rejected as a failing test** on every runtime. Focus is a per-run CLI flag (`--test-name-pattern` / `-t` / `--filter`), which can't be committed into the suite. |
| A feature directory nobody points the runner at is green by absence | The opt-in [**run manifest**](#the-run-manifest) writes down what ran — one sorted `{file, title, status}` row per scenario, only on a full run — so joining it against the feature-file tree exposes coverage that silently isn't running. |

The same properties turn out to be exactly what a coding agent needs, because
agents act on error output. A located `file:line` error, a failure message
containing the snippet that fixes it, a ratchet that converts silent decay into
a red test — these close the agent's write→run→fix loop through the test runner
itself. None of this was designed "for AI"; it was designed for a human who
couldn't personally re-read the implementation, which is rapidly becoming
everyone's situation.

And because the runner compiles scenarios into the runtime's own test runner,
there is no second toolchain: one command (`node --test`, `bun test`, or
`deno test`) runs unit tests and acceptance criteria together, with watch mode,
coverage, and CI reporters inherited from the runtime itself.

The workflow *around* the tool — the roles, the loop, and the review
practices that keep an agent-built suite honest above the layer these
guards can reach (auditing agent-written step code, coverage-gap
interrogation) — is written down in
**[docs/workflow.md](docs/workflow.md)**.

## Quick start

This README describes 0.13.0. Its release candidate is installed by its exact
version, because a version range that names no pre-release does not select it,
and the tag `latest` stays on 0.12.1 until the final release:

```sh
npm install --save-dev gherkin-node-test@0.13.0-rc.1
```

```
features/
  counter.feature
test/
  features.test.js
  steps/counter.steps.js
```

```gherkin
# features/counter.feature
Feature: Counter
  Scenario: increment once
    Given a counter at 0
    When I add 5
    Then the counter is 5
```

```js
// test/features.test.js
const path = require('node:path');
const { runFeatures } = require('gherkin-node-test');

runFeatures(path.join(__dirname, '..', 'features'), {
  // feature basename → its step definer
  'counter': require('./steps/counter.steps'),
}, { wip: [] });   // features (or scenarios) still bootstrapping — see the ratchet
```

```js
// test/steps/counter.steps.js
const assert = require('node:assert');

module.exports = (reg) => {
  reg.define(/^a counter at (\d+)$/,   (w, n) => { w.count = Number(n); });
  reg.define(/^I add (\d+)$/,          (w, n) => { w.count += Number(n); });
  reg.define(/^the counter is (\d+)$/, (w, n) => assert.strictEqual(w.count, Number(n)));
};
```

```sh
node --test    # or: bun test   # or: deno test --allow-read --no-check
```

Each scenario becomes one test named `Feature :: Scenario`. A fresh
`world` object is created per scenario; `Background` steps run before each one.
Alongside the scenarios, `runFeatures` registers the guard tests described
above (ambiguity, unbound steps, orphaned definer keys).

If a step is missing, the guard failure hands you the definition:

```
✖ counter :: step definitions are complete and unambiguous
  unbound steps would register as TODO (passing); bind them or add 'counter' to wip:

  // I add 5
  reg.define(/^I add (\d+)$/, (w, p1) => {
    throw new Error('pending: implement this step');
  });
```

## Writing the feature files: the `/scope` skill

The runner enforces a contract it does not help you write. This repo ships an
[Agent Skills](https://agentskills.io) skill for the step before: `/scope`, a
structured scoping interview that turns a project idea into lint-clean
`.feature` files in this dialect, plus an explicit out-of-scope fence. You are
the visionary — you answer one question at a time and never touch the feature
files; the interview stays in behavior space and refuses to record anything
that can't be phrased as an observable outcome.

Two commands in Claude Code:

```
/plugin marketplace add bingh0/gherkin-node-test
/plugin install scope@gherkin-node-test
```

It is a plain `SKILL.md`, so it also loads in VS Code / GitHub Copilot by
copying one directory. Full instructions for both, plus verification and
troubleshooting: **[plugins/scope/README.md](plugins/scope/README.md)**.

The skill versions on its own line — currently **scope 5.6.0**, grounded
against **gherkin-node-test 0.12.0** and **docketry 0.2.0**. It probes the linter's behavior rather
than trusting a version string, and refuses to certify output it could not
check.

## Why a green suite lies: the failure ladder

The table under [Why another BDD tool](#why-another-bdd-tool) is the
mechanical floor — the lies a runner can refuse. Above that floor a suite
can be all green and still prove nothing, and it does so in a small number
of specific ways. **[docs/failure-ladder.md](docs/failure-ladder.md)** is
the map: two families — **hollow** (`cino:`, *completion in name only*:
something exists, is green, and proves nothing) and **absent** (`blind:`:
nothing was ever written) — each address naming the lie, the tell, the
catch, and a dated specimen. The question that names every rung is *where
does the lie live, and who wrote the ground truth?* Typing an address
(`cino:binding`, `blind:surface`) is a complete instruction to a build
agent; `/scope` routes its interview against the ladder and `/audit`
grades with its addresses. One copy, versioned by its specimens; every
other repository in the aBDD family links here.

## The binding ratchet

That guard failure is half of the design's central mechanism. The other half
is the `wip` list — together they form a **ratchet**: binding coverage (the
fraction of your feature files' steps wired to executable code) can move
forward freely, and can never slip backward silently.

The decay path the ratchet closes is induced by *normal editing*, not by bad
tests: reword one step in a `.feature` file and its regex no longer matches;
the scenario becomes unbound; `node:test` registers it as TODO — which is
**reported as passing** — and a feature you believed was tested is now tested
by nothing, with no signal emitted. In a workflow where feature files are
edited constantly (by you or by an agent), that path would be exercised
weekly.

So the guard fails the suite on *any* unbound step, and the `wip` list is the
one sanctioned exception:

- **Bootstrapping**: add a new feature's basename to `wip` and bind steps one
  at a time. Its unbound scenarios still *register* — visibly, as TODO — they
  just don't fail the suite. Honest green, with the debt on display.
- **The click**: when the last step binds, remove the feature from `wip`.
  That's the pawl dropping into the next tooth — from this commit forward the
  feature cannot silently lose coverage again.
- **Backward motion is loud in exactly two ways**, both reviewable diffs:
  the suite goes red (with a paste-ready, throwing definition per missing
  step), or someone re-adds the feature to `wip` — a one-line, grep-able
  confession in the test file. There is no third path.

`wip` is therefore a **debt register**: `grep wip test/features.test.js`
tells you exactly which features are not yet fully enforced. It relaxes
*only* unbound-ness — ambiguity stays a hard error even for wip features
("not fully bound yet" never means "allowed to be ambiguous").

### Scenario-scoped wip

A basename holds a *whole* feature open — the right grain while
bootstrapping, but too coarse for a feature that is 10/12 bound with two
scenarios waiting on an interface that doesn't exist yet. Wip-ing the whole
feature would relax the ratchet for the ten bound scenarios too. So `wip`
entries come in a second shape:

```js
runFeatures('features', definers, {
  wip: [
    'checkout',                      // whole feature still bootstrapping
    { feature: 'smoothing',          // 10/12 bound: hold open ONLY these two,
      scenarios: [                   //   by source title (an outline's title
        'resumes after a gap',       //   covers every expanded row)
        'streams the tail <mode>',
      ] },
  ],
});
```

The named scenarios register as TODO exactly like whole-feature wip; every
*other* scenario in the feature keeps the full can't-silently-lose-a-binding
guarantee. Two properties keep the finer grain honest:

- **Scenario wip means "expected-unbound", never "skip".** A listed scenario
  whose steps all happen to be bound runs normally — this lever cannot
  suppress executable code. To pend it, leave its distinguishing step
  unbound; there always is one (the step touching the unbuilt interface).
- **Both wip shapes are ratcheted against rot.** An entry whose feature — or
  scenario — has become fully bound *fails the suite* until the entry is
  removed: an allowlist that could go stale silently would hold the ratchet
  open for nothing. Likewise an entry naming a feature or scenario that no
  longer exists fails loudly; renaming can't strand debt off the register.

Under a wip'd feature, the TODOs you see are exactly the ones the register
declares — a reviewer can tell "intentionally pending" from "someone broke a
binding" by grepping the entry.

Three companion rules seal the ratchet's other entrances: the orphan-definer
guard (renaming a `.feature` file can't silently strand its steps),
skip-still-binds (`@skip` means "don't run", never "don't bind" — otherwise
a tag would be a hole in the ratchet), and the unused-definition guard, the
ratchet's dual: a definition no scenario consumes is a registered failing
test naming the pattern and its feature. The pair holds the ledger taut from
both sides — the ratchet catches scenarios without definitions, the guard
catches definitions without scenarios; the guard carries no register of its
own, because the sanctioned way to keep a definition is to write the
scenario it serves and hold *that* in the wip register.

## The run manifest

Everything above makes a run that *happens* honest. It cannot make a run
happen: a feature directory nobody points `runFeatures` at is green by
absence — spec present, enforcement quietly missing, invisible in any diff of
the feature files. Results can't expose that class, because the lie is that
no result exists. (The nearby misses *are* refused: a missing feature
directory, a path that isn't a directory, and a directory with no `.feature`
files each fail the run with a registered test naming the path and the fix —
never a raw stack, never a silently green zero-scenario run.) The fix for
the far miss is one written sentence per run: **the runner writes down what
ran, so a reader can notice what didn't.**

```js
runFeatures('features', definers, {
  manifest: 'features/run-manifest.ndjson',   // opt-in, one per feature dir
});
```

Every registered scenario becomes one NDJSON row — sorted, fixed key order:

```json
{"file":"counter.feature","title":"increment once","status":"passed"}
{"file":"counter.feature","title":"resumes after a gap","status":"unbound"}
{"file":"counter.feature","title":"streams the tail live [1]","status":"skipped"}
```

Commit the manifest. A tool (or a reviewer) joining it against the `.feature`
files in the tree sees the silent class structurally: a feature file with no
rows in any manifest is coverage that isn't running.

The format is a contract, held deliberately small — and the file explains
itself: every account opens with an in-band schema declaration,
`{"run-manifest":1}`, so a reader holding nothing but the file knows what
they have. The key names the *format*, not the tool: the Rust sibling
writes byte-identical accounts. The version bumps only on a change that
would mislead a version-1 reader (a changed row shape or sort order — not
a new status value).

- **Rows are `{file, title, status}` and nothing else.** No timestamps, no
  durations — volatile fields would churn git for nothing. The manifest's
  bytes change **only when results change**; *when* comes from the commit
  that touched it. Identity is path + title (outline rows land individually,
  `title [n]`); there is no invented ID scheme. `file` is recorded **relative
  to the manifest file's own directory** — the account must not change with
  the machine or checkout path that produced it, so an absolute `dir`
  argument (the robust idiom under vitest) never leaks machine paths into
  committed bytes, and downstream joins stay portable.
- **Statuses are runtime-independent.** `passed` and `failed` come from
  execution; `skipped` (@skip) and `unbound` (the wip register's grain) come
  from *registration* — those bodies run nowhere or inconsistently, and a
  status that varied by runtime would break bytes-follow-results. `todo`
  comes from execution too, safely: the @todo inversion runs its body on
  every runtime, so the row is deterministic — `todo` means *declared and
  still failing*, and a stale @todo (one that passes) writes `failed`, so a
  red run's account explains the red. The same run writes the same bytes on
  Node, Bun, Deno, vitest, and every OS (`\` normalizes to `/`).
- **A partial run never writes, and a manifest is never deleted.** The file is
  placed once, when every registered scenario's outcome has been observed. A
  name-filtered (`--test-name-pattern` / `-t` / `--filter`), bailed or crashed
  run leaves the previous manifest untouched rather than overwriting a full
  account with a partial one. A red run is not always a partial one. A run in
  which a scenario failed in a step has an outcome for every scenario: it
  places its manifest, with that scenario's row `failed`, over the previous
  one. A run that is red for a reason no row can hold (a failure outside a
  step, a pending timer, every scenario unmet, a failed check of the runner's
  own) places nothing and leaves the previous manifest. A manifest is the
  account of the last run that placed one, green or red: whether the latest
  run passed is read from the run itself, never from the file, and an older
  manifest beside a later red run of the second kind is there by design. See
  [when the manifest is placed](#when-the-manifest-is-placed-and-when-it-is-withheld).
- **A re-run body is refused loudly.** vitest's `retry` and `repeats` re-run
  the same test body — and assign *opposite* verdicts to the same rerun
  sequence (fail-then-pass passes under retry, fails under repeats), which
  is indistinguishable from inside the body. Rather than silently pick one
  meaning, the second invocation fails the run with an error naming the fix
  (same doctrine as the `@only` rejection), and the manifest is not written.
  Deterministic suites never see this: retry only re-runs failures. Bun's
  `--rerun-each` re-runs whole files and is naturally immune.
- **The runner stays stateless.** The manifest is a reporter, not a memory:
  nothing is ever read back, nothing gates on it, registration is unchanged.
  Failure history, flakiness, change dating — all derivable by downstream
  tooling from the committed manifest's git history, none of it this
  library's business.

When a step fails, the runner prints one information line to stderr just
before the failure reaches the runtime:

```
gherkin-node-test: <feature file>: scenario "<title>": step `<Keyword> <text>` (line <N>) failed; role: <Given|When|Then|unresolved>
```

It names the feature file, the scenario, the step as written, its line, and
the step's role: its keyword with `And`, `But` and `*` resolved to the `Given`,
`When` or `Then` they follow, across a `Background`, the way the `vague-then`
lint rule resolves them. It covers any failure inside the step loop (a failed
assertion, an undefined step, an args-consumption refusal); an ambiguous step
fails before any step runs and gets no line. When no step failed and a deferred
cleanup threw, the line reads `... scenario "<title>": cleanup failed`. A step
with no `Given`, `When` or `Then` before it has the role `unresolved`. The
failure itself is unchanged: the runtime receives the object the step threw.
The line is information only. No verdict, manifest row or exit code depends on
the role, and no tool should count or discard a catch by a step's role: in one
measured project, a quarter of the real catches failed in a `When`.

On Node 22, `node --test` prints TAP when its output is not a terminal (a pipe,
a CI log), and each line of the runner then arrives with `# ` before it:
`# gherkin-node-test: ...`. On a terminal, or with `--test-reporter=spec`, Node
22 prints the line as shown here. Node 24 prints it so in every case.

One manifest per `runFeatures` call — which the one-call rule makes one per
feature directory, and enforced in-process: a second call claiming an
already-claimed path is refused loudly (a registered failing test — its
scenarios still run; only its manifest is withheld), since two accounts
sharing one path would silently overwrite each other. Two test files that run
in processes of their own (Node, Deno, and vitest with its default isolation)
are not seen together: give each folder its own path, or the last to end
overwrites the other, green. A directory that registers zero scenarios writes
a zero-byte file — visibly empty is an account; an absent file would read as
"never ran". Point the path anywhere; the directory must exist (the writer
never `mkdir`s — a write failure is loud: where a scenario fails by itself,
its failure is reported and the failed write is named beside it). Under Deno,
opting in needs `--allow-write=<that directory>` on top of the usual
`--allow-read`.

On vitest a feature directory can be split over several test files
([sharding](#sharding-a-feature-directory-over-vitests-workers)). It is still
one manifest per feature directory, with the same bytes: each test file hands
its rows to the reporter, and the reporter writes the file once, after a full
run.

### When the manifest is placed, and when it is withheld

The edge of the verdict, in one sentence: **the verdict covers what a step
returned or awaited, and the process's exit; it does not cover work the step
detached.**

- **Written beside, then moved in.** The account is first written to
  `<manifest>.pending` beside the manifest, and moved into place only when it
  is complete, so a reader finds the whole old manifest or the whole new one,
  never a fragment. Until the placing, the pending file is the run's account.
  `.gitignore` both `<manifest>.pending` and `<manifest>.pending.*`; they are
  left on disk only by a killed run, a failed placing, or a run that was withheld
  or refused after its last outcome was written, a run red for a check of the
  runner's own included. The next placing run replaces
  `<manifest>.pending`. A `<manifest>.pending.*` file, which a run writes for a
  moment on its way to either, is removed by a later run once it is more than
  about 60 seconds old, so a killed run's can stay until then. A file under the pending name that does not carry the
  runner's mark is not touched: `error[foreign-pending-file]`.
- **When.** On Node the manifest is placed when the process ends, after the
  work the process waits for; on Deno when the test file ends (the last hook
  Deno gives); on vitest with the reporter when the vitest process ends; on
  Bun by the check that follows the tests (`gnt-bun-test`, [below](#bun-gnt-bun-test-and-the-check-after-the-tests)).
  So code that reads the manifest inside the run that writes it (a test after
  `runFeatures`, an end hook) finds no manifest of this run: read it after the
  process has ended.
- **A red run that no row explains places nothing.** Where a `runFeatures`
  call is red for a check of the runner's own (a dead definition, an unbound
  step) and no row of its manifest reads `failed`, the manifest is withheld,
  the older one stays, and one line says so:

  ```
  gherkin-node-test: the manifest <path> was withheld: the run is red and no row of it reads failed. A manifest already in that place is not this run's.
  ```

  The one exception: where the manifest was placed and only its pending file
  could not be removed, the run is red and that manifest stays.
- **An early exit is red.** `error[early-exit]` turns a success exit red, and
  its line says which case it is: while a scenario was running; after a
  scenario had failed; after one of the runner's own checks had failed; before
  every scenario had run; before every check of the runner had run. The
  `runFeatures` call that was cut places no manifest. An exit inside a step
  definer is judged too. The last two cases, and a definer's exit, hold where
  the runner can tell a whole run from a selected one: on Node and on Bun
  through the check. Not judged for them: on Node, a run narrowed by
  `--test-name-pattern`, `--test-skip-pattern`, `--test-only`, a tag filter or
  a shard, a later attempt under `--test-rerun-failures`, and `run()` with
  `isolation: 'none'` (`run-isolation-none`); Deno and plain `bun test`
  (`exit-before-end`, both [below](#what-still-differs-between-runtimes)). A
  run narrowed by a name or skip pattern on Node, or by a name filter on Bun
  through the check, in which no scenario ran before such an exit is red with
  the line of the [filter guard](#one-behavior-on-all-three-runtimes); under
  `--test-only`, a tag filter or a shard, and in a later attempt under
  `--test-rerun-failures`, it is green with no line. On Deno an exit in a test
  of your own, or at the top level after the call, while no scenario had run
  yet and one was to run, is red with the filter guard's line, although no
  filter was given. An exit with 0 after every scenario passed and every check
  passed stays green on Node and Deno, with no line, and the manifest is
  placed during the exit; on Bun through the check it is red
  (`bun-report-missing`), because Bun then writes no report. A test file that
  ends before every outcome is recorded places nothing; the Bun check and
  vitest's reporter say so with `error[unplaced-manifest]`.
- **A failure outside a step withholds it.** A failure that did not come
  through a step (an unhandled rejection, an error thrown by a timer) turns
  the run red with one `error[failure-outside-step]` line and no manifest, on
  Node, Deno, and vitest with the reporter (`vitest-own-handler`,
  [below](#what-still-differs-between-runtimes), is the exception). On Bun the
  check does this work. A manifest answers for its own call: a refusal raised
  by another test file of the same run makes the run red through that file,
  and Node, Deno and vitest without the reporter still place the manifest; Bun
  through the check and vitest with the reporter place nothing. (For another
  test file's plain failing test, see `bun-other-file-red`
  [below](#what-still-differs-between-runtimes).)
- **A failed placing is red.** `error[manifest-placing-failed]`, with the
  reason the file system gave. The line says whether the manifest could not be
  placed, or was placed and its pending file could not be removed. On Windows,
  while another program or run holds the file (`EPERM`, `EBUSY`, `EACCES`),
  three things are tried again first, each call for about 2 seconds: the rename
  that places a file, the look at the pending file and at the manifest's real
  place (a link is followed), and the removal of the run's own pending file.
  Nothing else is: on Bun the check looks at the pending file and then reads its
  rows, and that read is tried once and is red with the system's error.
- **Runs of one project at once.** Each places a whole manifest and ends by its
  own scenarios; the last to place is the one that stays. The exception: a run
  that stands still for more than about 60 seconds between writing a temporary
  file and moving it into place can have it cleared by another run, and then
  ends red. The age is the distance between the runner's clock and the date the
  file system gave the file, so a live run's file reads as old too, with the
  same end, where a file server's clock is more than about 60 seconds from this
  machine's, or where the runner's clock was moved that far: by Bun's
  `jest.useFakeTimers`, left in place and advanced, or by a setup file or
  preload that fakes both `Date` and `performance` before the runner loads. A
  step's fake date does not move it. On Bun a run that another run overtook is
  red, most often with `bun-foreign-run`.
- **Relative paths.** A feature folder and a manifest path given as relative
  paths are resolved once, at the `runFeatures` call, so a step that changes the
  working folder moves neither. A message names the manifest by the path you asked for,
  seen from the folder of that call.
- **Every scenario unmet is red, and places nothing.** A run in which every
  scenario needs what this host lacks is red (`error[all-unmet]`) and places
  no manifest, on every runtime; an older manifest stays.

#### Pending timers and workers

A run with work still pending is not done, so it is red and places no
manifest:

- **`error[pending-timer]`**: a timer set while a scenario ran (in a step, in
  a deferred cleanup, or left by an earlier scenario) is still pending when
  the test file ends. The line names each scenario that was running when a
  timer was set. A timer marked `unref()` counts too. On Node the run is
  judged at the end of the test file, although Node would wait for the timer.
  A call bound with `bindRunner` is judged when the process ends, so a timer
  Node waited for is green there (`bound-pending-timer`,
  [below](#what-still-differs-between-runtimes)).
- **Does not count**: a timer set while no scenario runs, a timer that fired
  or was cleared, a timer the host's own end hook clears (registered after the
  call; not on Bun), `setImmediate`, and the time limits the runtime keeps for
  you (`AbortSignal.timeout`, a socket's, a child process's; on Bun before
  1.5.0 a child process's counts). Code that fails on such a time limit after the test file ended is not seen.
- **Patterns it meets, and what to expect.** A bounded wait raced against
  other work (`Promise.race([work, timeout(5000)])`) leaves its timer pending
  when the work wins: clear it when the race settles. Node's own `fetch()` leaves
  a 499 ms timer of its own when a fetch ends shortly before the test file
  does: red on Node and vitest. Measured on three consumer projects: a measurement during the build found at
  least 3 of 62 test files ending with a timer pending; the census run with the
  release candidate itself found none in the 51 test files it ran to their end. The fix is always the same: await the work, or clear the timer,
  in the step or in a `world.defer` cleanup.
- **`error[unreported-worker]`**: a step that starts a worker of the kind its
  runtime cannot report on (a `node:worker_threads` worker on Deno, a global
  `Worker` on Bun) turns the run red, whether the worker fails or not. The
  ways out: the other kind of worker, or a host need on the scenario.
- A refusal raised inside a worker thread turns the parent run red and
  withholds its manifest, when it is raised before the parent's test file
  ends.

## Host needs: a scenario this host cannot run

Some scenarios need something a host may lack: a sandbox, a second display, a
Windows file system. Declare the need once, tag the scenarios, and pass the
declaration to the call:

```gherkin
  @needs:sandbox
  Scenario: a job runs in a sandbox
```

```js
const { runFeatures, need } = require('gherkin-node-test');

runFeatures(path.join(__dirname, 'features'), definers, {
  manifest: path.join(__dirname, 'features', 'run-manifest.ndjson'),
  needs: [need('sandbox', 'These scenarios start a sandbox, and this host cannot make one.', () => canMakeSandbox())],
});
```

On a host whose check answers `false`, the scenario is not run and is
recorded in the manifest with the status **`unmet`**; its step code is kept.
One line names it:

```
gherkin-node-test: <dir>/features/jobs.feature:7: unmet: "Jobs :: a job runs in a sandbox" was not run on this host. It needs sandbox: These scenarios start a sandbox, and this host cannot make one.
```

- **The tag** is `@needs:` and the need's name: lowercase letters, digits and
  hyphens, beginning with a letter. Several needs are several tags. A word
  that looks like a need tag and is not one is refused
  (`error[near-miss-need-tag]`), `needs:x` with no `@` included, also in a
  project that declares no need. `@needs_x` is an ordinary tag.
- **The declaration** is `need(name, explanation, check)`: the explanation is a
  sentence, printed beside each scenario this host cannot run; the check is
  run once, at once, and must answer `true` or `false` (a promise is not an
  answer); it depends on the host only. A fault in a declaration is refused at
  the line that calls `need()`.
- **`everyNeedMet: true`** declares that this host has every need (a CI host
  that must run everything): a check that answers `false` there is red
  (`error[host-lacks-need]`).
- **Manifests can differ between hosts.** A host that lacks a need writes
  `unmet` where another writes `passed`. Readers of the manifest must know the
  status: gherkin-trace reads it from 0.3.0, and the need tags
  from 0.4.0; versions before 0.3.0 refuse a manifest that holds `unmet`.
- A run in which every scenario is unmet is red and places no manifest
  (`error[all-unmet]`).

### A scenario the test file skips is red

A scenario the test file skips itself (a wrapper around the test function that
calls `test.skip`, a bound runner that skips) turns the full run red under
`untagged-skip`, one line for each scenario, and the run writes no manifest
and leaves the older one. A call that asks for no manifest is judged too.
Skip on a host by a declared need instead. Before (red in 0.13.0):

```js
const hostTest = Object.assign(
  (name, fn) => (HOST_SKIPS.has(name) ? test.skip(name, fn) : test(name, fn)),
  { skip: test.skip, todo: test.todo },
);
bindRunner(hostTest).runFeatures(dir, definers, { manifest });
```

```
gherkin-node-test: <dir>/features/jobs.feature:7: error[untagged-skip]: the test file skipped the scenario "Jobs :: a job runs in a sandbox", and no need tag on it names a need this host lacks. Tag it @needs:<name> and declare that need, in place of the skip in the test file.
```

After: tag the scenarios `@needs:sandbox` and pass `needs`, as above.

**What a full run is, for this judgement.** A run is judged for a scenario
the test file skips only when it is a full run. On Bun through `gnt-bun-test`
and on vitest with the reporter, a run of some test files, or a name filter,
is not judged. On Node and Deno a run of one test file by its path is judged:
the runtime gives the test file no sign of it. On Node a name filter
(`--test-name-pattern`, `--test-skip-pattern`, `--test-only`), a tag filter, a
later attempt under `--test-rerun-failures` or a `--test-shard=N/M` run with M
above 1 is not judged. A test file that skips every scenario and
the runner's own checks of a call that asked for a manifest is red on Node,
Bun (through `gnt-bun-test`) and vitest (with the reporter). What differs by
runtime is listed under [what still differs](#what-still-differs-between-runtimes).

## Runs on Bun and Deno — natively

**Bun.** Under Bun this runner registers scenarios directly on
[`bun:test`](https://bun.sh/docs/cli/test), not through Bun's `node:test`
compatibility shim (which Bun's own docs mark partial, and which deliberately
drops the `only:` option). Same feature files, same guards, same ratchet —
`bun test` instead of `node --test` (and, with a manifest, `gnt-bun-test`,
below). Verified against Bun 1.5.0; the CI bun
lane, on the latest Bun, runs this repo's entire suite, subprocess proofs included, to keep this
section true.

### Bun: `gnt-bun-test` and the check after the tests

On Bun the runner sees no failure outside a step, and Bun ends a test file
before late work runs. So on Bun a manifest is placed only by a check that runs
Bun and then compares three accounts: the pending files the runner wrote (each
carries a SHA-256 of its rows and the run's id), how Bun ended (its exit code),
and Bun's own JUnit report. A project that asks for a manifest runs its tests
through the package's command:

```json
{ "scripts": { "test": "gnt-bun-test" } }
```

`bun run test` then runs `bun test` under the check; arguments go to
`bun test`. (In this repository the command is `bun ./bun-check.js`.)

- **A plain `bun test` of a full run with a manifest is red** with
  `error[no-bun-check]` and places nothing, whatever runner is bound with
  `bindRunner`. A project with no manifest is untouched. A runner bound in a
  plain Bun program (`bun file.js`) places no manifest.
- **The inner loop is unchanged.** `bun test -t "<Feature> :: <Scenario>"
  <file>` is a filtered run and needs no check; `gnt-bun-test -t ...` or with
  test paths runs Bun and places nothing.
- **What it leaves.** Nothing on success. After a refusal, the pending file
  `<manifest>.pending` beside the manifest, as that run's record, until the next
  run replaces it. A check killed with SIGKILL also leaves its run folder
  `gnt-bun-*` in the system's temporary folder.
- **Bun's report.** A report path in the project's `bunfig.toml`
  (`[test.reporter] junit = "<path>"`) is read where it is and left there;
  otherwise the check's own report is written outside the project and removed.
- An end hook that ends the process (even with 0) after the tests stops Bun
  before its report, so the check refuses, with a manifest asked for or not.
- With `--pass-with-no-tests`, no test file at all and no `preload` in
  `bunfig.toml`, the check ends with 0, as Bun does. A run whose test files
  register no test is red, with that flag and without: by
  `bun-report-missing`, or, where one of them fails to load, by Bun's own exit
  code, and by `bun-report-missing` where an exit listener set that code to 0;
  for an exit listener that hides a missing folder there, see
  `bun-refusal-exit-listener`
  [below](#what-still-differs-between-runtimes).
- The check takes the arguments of `bun test` that leave its judgement whole,
  `--parallel` and `--isolate` among them, and refuses any other
  (`bun-check-argument`), such as `--rerun-each`, `--concurrent`, `--bail`, and
  of Bun 1.5.0 `--isolate=modules`, `--files-from` and `--check`.
- The check refuses a set `BUN_OPTIONS` (unset it; give the check its
  arguments) and `concurrentTestGlob` in `bunfig.toml` (remove it).
- The check's own refusals: `bun-report-unchanged`, `bun-report-missing`,
  `bun-report-scenarios-differ`, `bun-foreign-run`, `bun-start-failed`,
  `bun-exit-disagrees`, `bun-report-disagrees`, `bun-pending-file-changed`,
  `bun-check-argument`, `bun-shared-manifest`, and `unplaced-manifest` and
  `manifest-placing-failed` in the check's wording. Each is in
  [the table of named refusals](#named-refusals).

**Deno.** Under Deno the same code runs through `node:test` — and that *is*
native here: Deno's `node:test` is not a partial reimplementation but a
faithful polyfill that bridges registrations to the built-in `Deno.test`
runner. So there is no Deno-specific registration path to maintain —
`deno test --allow-read --no-check` runs the same feature files and guards.
(`--no-check` leaves out Deno's type check, which with this package loaded
stops at `Could not find a matching package for 'npm:@types/node'` in a
project that has not installed `@types/node`; with `@types/node` installed the
command runs without the flag. Deno needs
read permission for the `.feature` files, and nothing else: the library reads
no env vars and spawns nothing. Opting into the [run
manifest](#the-run-manifest) adds `--allow-write=<its directory>` — the one
write the library ever performs. Add
`--allow-run --allow-env --allow-write=fixtures/.manifest-out` only when
running this repo's *own* suite, whose `test/runner.test.js` spawns
subprocesses and whose manifest tests write.) Verified against Deno 2.9.6; a
CI deno lane keeps this true.

### One behavior on all three runtimes

The guarantees are identical everywhere, by construction: **where the
runtimes' own test runners would diverge dangerously, this runner rejects the
construct loudly instead of behaving three different ways.** Two rules exist
solely for that:

**`@only` is rejected — it never focuses anything.** The three runners' focus
semantics are irreconcilable: Node keeps `only:` inert unless you also pass
`--test-only`; Bun and Deno focus the tagged scenario's whole file on **every**
run, no flag — and Deno exits `0` doing it, so a committed `@only` would
silently narrow a CI run to the focused scenarios *while staying green*. That
is exactly the false green this runner exists to prevent, so the tag maps to
nothing on any runtime: it registers a failing test
(`<feature basename> :: @only is not supported`) whose message names the fix. The
rejection is *additive* — every scenario, tagged or not, still registers and
runs, so the rejection never narrows the suite it polices. To actually focus
one scenario, use your runner's per-run filter — a CLI argument that *cannot
be committed into the suite*:

```sh
node --test --test-name-pattern "increment"
bun test -t "increment"
deno test --allow-read --no-check --filter "increment"
```

(Two cautions on runner-native focus, both runner behavior rather than this
library's: Node's `--test-only` flag is useless here — nothing is ever
only-marked, so it filters out every test and reports a green zero-test run.
And under Bun and Deno, a `test.only(...)` of your *own* in the same file as
`runFeatures` focus-filters this library's scenarios **and guards** out,
because their focus is file-wide. A feature test file that contains exactly
one `runFeatures` call and nothing else — the shape the one-call rule below
pushes you toward anyway — has neither problem.)

**One `runFeatures` call per test file.** Deno silently swallows a top-level
throw once an earlier `test()` has been registered in the same file — which is
exactly where a *second* call's load-time errors (a non-function definer, an
unparseable feature file) would vanish with exit `0`. So a second call in the
same test file is refused, uniformly: it registers a single failing test
naming the rule and does nothing else, and the first call is untouched. One
call per file, with no test of your own above it, keeps every load error ahead
of every registration — loud on all three runtimes. (With a test of your own
above the call, Deno swallows it: `deno-load-error`,
[below](#what-still-differs-between-runtimes).) (The refusal is *registered*,
not thrown, for the same swallow reason.)

**`@todo` is one behavior everywhere too — by inversion (0.9.0).** The
runtimes' own todo modes are irreconcilable (Node reports a failing todo as
*passing*, Bun runs todo bodies only under `--todo`, Deno never runs them),
so the tag's semantics live in the registered body instead: a @todo
scenario runs as a plain test on every runtime, its declared failure is
printed and gates nothing — and the run that would first turn it *green*
goes red instead, naming the stale tag. Declared debt is visible while it
lasts and self-retiring when it's paid: the only exit is deleting the tag,
a one-line reviewed diff.

**A name filter that runs no scenario is red.** `node --test
--test-name-pattern=<typo>` and `deno test --filter <typo>` run nothing and
exit `0`: a green that observed nothing. (The rule is `runFeatures`'s; a file that
calls `runFeatureFile` has no such guard.) When a `runFeatures` call registered
at least one runnable scenario (a bound scenario, `@todo` included) and the
file ends with none of them run, the run is red and stderr carries one line:

```
gherkin-node-test: the filter "<f>" ran no scenario in "<feature dir>"; if it names a scenario of another test file, run that file with the filter
```

The runner's own check tests, `@skip` scenarios and unbound scenarios do not
count as runnable. A directory with nothing runnable is not this failure. A
feature folder that is missing or empty is red under a filter too, on Node, Bun
and Deno. A
test that already failed in the file outranks the refusal: you get the
failure and no line. The manifest is untouched: a filtered run still does not
write it.

### What still differs between runtimes

Every runtime reports the same verdict for every scenario for what its steps
returned or awaited. The edge, in the sentence both runners' READMEs share:
the verdict covers what a step returned or awaited, and the process's exit; it
does not cover work the step detached. Beyond that edge, this is the list of
the known differences a project is likely to meet; the gap files hold a few
contrived ones more. Each difference has a short name. Each is pinned by a test that
expects it and turns red when the runtime closes it (the files
`test/gaps-<runtime>.test.js` list each difference and its test), except those
marked *(no test yet)*, which are declared from the build and not yet pinned.

The manifest, the verdict and late work:

- `late-listener` (Node, Deno): a failure in your own exit listener (Node) or
  unload listener (Deno) registered after `runFeatures` comes after the
  placing: red, and this run's manifest stays placed.
- `deno-in-flight` (Deno): work still in flight when `deno test` ends a test
  file (a child process, a socket, a stream, an end hook's unhandled
  rejection) runs after the placing, or never: a failure from it is red but
  finds this run's manifest placed; work that never runs is not seen.
- `deno-node-worker` (Deno): a failing `node:worker_threads` worker is reported
  by Deno to nobody: green, the manifest placed.
- `deno-browser-worker` (Deno): a failing browser-kind worker nobody listens to
  is red; one your code listens to is red unless your listener calls
  `event.preventDefault()`. On Node a listener on the worker is enough.
- `bun-browser-worker` (Bun): Bun does not report a failing browser-kind
  worker, so a step that starts one is red by `unreported-worker` whether it
  fails or not.
- `unreported-worker` (each runtime, its own kind): through `executeSteps`, a
  worker of the kind the runtime cannot report on is green with no line.
- `bun-own-red` (Bun): a failure while a scenario runs reaches no listener of
  the runner; Bun fails the running test itself. Without a manifest, a 0 ms
  timer the last step leaves fails in Bun's own red.
- `vitest-late-failure` (vitest with the reporter): *(no test yet)* a failure due later than
  one turn after the last scenario can arrive after vitest ended the file.
- `vitest-no-reporter-end` (vitest): *(no test yet)* without the reporter the manifest is
  placed at the end of the last test file, so a failure after it is not seen;
  in watch mode the reporter places at each re-run's end.
- `vitest-worker-gone` (vitest with the reporter): *(no test yet)* a worker error vitest loses
  (the worker is gone before the run ends) is not seen: green, the manifest
  placed.
- `vitest-exitcode-latch` (vitest with the reporter): *(no test yet)* a late failure that only
  sets `process.exitCode = 1` in a run that is already red does not withhold
  the manifest.
- `vitest-two-runs` (vitest with the reporter): *(no test yet)* two vitest runs started one
  after another in one process share the process end; the failure of the
  second withholds the first's manifest.
- `vitest-all-unmet` (vitest): without the reporter an all-unmet run is judged
  per run, not per test file.
- `isolation-none-path` (Node): under `--test-isolation=none` (on Node 22 the
  flag is `--experimental-test-isolation=none`), two spellings of
  one manifest path are not caught as one path. The reverse *(no test yet)*,
  where several test files share one copy of the runner (there, on Bun through
  the check, and on vitest with `isolate: false`): one relative path written
  from two working folders names two files and is refused as one path. Write one
  of them as a full path.
- `failing-todo` (Node): under `node --test`, a red that the runner judges as
  the process ends is lost beside a failing `todo` test of your own: the line
  is printed and the run ends with 0. So it is with a call of which the test
  file skips every scenario (`untagged-skip`), with `manifest-placing-failed`,
  and, for a call bound with `bindRunner`, with a timer marked `unref()` that
  is still pending and with `early-exit` where no failing test of Node's own
  shows the fault: a scenario of that call failed and your runner did not
  report it, or your runner ran none of its scenarios and an exit listener
  registered before the runner ends the process *(the `early-exit` half: no
  test yet)*.
  For a call of the package's own `runFeatures`, `early-exit` and a pending
  timer are red, and so is a skip where another scenario of the call ran.
  On Node 22 one more, for a call made inside a `describe`: a test-file skip, a
  pending timer, a name filter that left no scenario to run, and a call of
  which every scenario is unmet (`all-unmet`) print their line there and end
  with 0 beside a failing `todo` test, under `node --test`. Node 24 is red for
  each.
- `earlier-exit-listener` (Node, Bun): an exit listener registered before the
  runner that only sets `process.exitCode = 0` hides a failed check of the
  runner's own under `node <file>` and isolation none. It hides also a failing
  test of your own in the same places. On Bun it does so only where `bun test`
  runs the exit listeners (`bun-refusal-exit-listener`) and no manifest is
  asked for: where a test file of the run holds a refusal that it caught, or a
  feature folder that cannot be found, or uses `node:test` (a call of one of
  its test or hook functions, or of its `mock`). There it hides a test-file
  skip too (on plain Bun with a manifest asked for as well); a failed scenario
  stays red, but for a call bound with `bindRunner` to `node:test`'s `test` or
  to a test function of your own, where it is hidden too. *(The `node:test`
  half and the skip: no test yet)*
- `bun-refusal-exit-listener` (Bun): `bun test` does not run a test file's
  exit listeners when the run ends by itself, unless the run used `node:test`.
  The runner keeps it so: an exit listener of yours, or of a package you use,
  then neither hides a red run nor turns a green one red, wherever it is
  registered. But where a test file of the run holds a refusal, caught or not
  (`no-bun-check` is one: plain `bun test` with a manifest asked for), or a
  feature folder that cannot be found, the runner uses `node:test`, and the
  listeners of every test file run. One that sets `process.exitCode = 0` then
  hides every red of that run, in any of its test files: the refusal or the
  missing folder, a failed scenario, a failed check, a test-file skip, a
  pending timer, a failing test of your own. One registered after the runner
  hides them all; for one registered before it, see `earlier-exit-listener` (a
  refusal that nobody caught stays red). Through the Bun check with a manifest asked for the run
  stays red, but for two cases. First, the only call that asks for a manifest
  is itself refused, or its feature folder cannot be found: nothing is left
  that asks for the manifest, so the run ends with 0, no manifest is placed
  and an older one stays (where no test file registers a test, a refusal is
  red still, `bun-report-missing`). Second, a test file whose load ends in an
  error, where Bun runs the listeners (a refusal or a missing folder in that
  same file, caught before the error or the error itself; `node:test` used by
  any file), beside another file that asks for the manifest and a listener
  registered after the runner; the run ends with 0 and the manifest is placed.
  From Bun 1.5.0 the second case is so only of a test file that does not
  parse, or that imports one *(no test yet)*; any other error at load is red, and the manifest is not placed *(before 1.5.0: no test on CI, which
  runs the latest Bun)*. The listeners run also where a test
  file of the run uses `node:test` itself, as in 0.12.1, or where
  `BUN_TEST_DRAIN_EVENT_LOOP=1` is set. This rests on behaviour Bun does not
  document.
- `later-exit-listener` (Node, Bun): *(no test yet)* one registered after the
  runner that sets the code back to 0, or exits with 0, hides a failed
  scenario, a failed check of the runner's own, a test-file skip, a pending
  timer, a name filter that left no scenario to run or a run in which this
  host could run no scenario (`all-unmet`) under
  `node <file>` and isolation none (for a failed scenario the manifest is
  placed with its row `failed`). On Bun it hides a failed scenario or a failed
  check only where `bun test` runs the exit listeners
  (`bun-refusal-exit-listener`): where a test file of the run holds a refusal,
  caught or not, or a feature folder that cannot be found, or uses `node:test`,
  and no manifest is asked for; and on plain Bun with a manifest asked for,
  which places none.
- `exit-listener-lost` (Node, Bun; one case on Deno): a step that removes the
  exit listeners and exits with 0 in the same step, or a hook of yours that
  removes them before a later exit, ends green with no line (Node and plain
  Bun; through the Bun check it is red, `bun-report-missing`, and so is the
  exit in a definer below). On Node a clean run whose end hook removes them
  places no manifest. Under `node <file>` and isolation none, a failed scenario
  ends 0, and the manifest is not placed, where a listener that you prepend
  after the call exits with 0, or where a listener registered before the runner
  calls `process.reallyExit(0)` or an exit function saved before the call
  (`saved-exit`). On Bun the same is so only where `bun test` runs the exit
  listeners (`bun-refusal-exit-listener`), and through the Bun check only where
  no manifest is asked for. An exit inside a definer beside an earlier listener
  that calls `process.exit(0)` is green with no line, under `node --test` and
  on Deno too. *(Bun, Deno, isolation none and the saved function: no test
  yet)*
- `end-hook-after-skip` (Node, Deno): *(the Deno half: no test yet)* under
  `node --test` and `deno test`, in a run red by `untagged-skip`, an end hook
  you registered after the call does not run. On Node 22 it does run where the
  call is inside a `describe`: a hook of a `describe` that throws ends with 0
  there, so the runner sets the exit code and throws nothing. The run stays
  red where that hook ends the process with 0, sets the code to 0, or adds or
  removes exit listeners. It ends with 0, the line printed, where that hook
  throws, or where an end hook of another `describe` of the file throws: Node
  22 then loses the exit code. So it is there with a pending timer, a name
  filter that left no scenario to run and `all-unmet` too. Node 24 is red for
  each.
- `caught-parse-error` (every runtime; through the Bun check and on vitest,
  where the file has another test): an error with no name at load, which your
  test file catches, ends green with no line: a feature file that does not
  parse or cannot be read, a definer that is not a function or that throws,
  wrong options (`null`, a `manifest` that is a number). *(tested on Node for
  the refusal of a tag line; the rest: no test yet)*
- `deno-load-error` (Deno): with a test of your own above the `runFeatures`
  call, the errors of `caught-parse-error` are lost with no `try` at all:
  green, no scenario is registered, no line, the older manifest stays.
  *(tested for the refusal of a tag line; the rest: no test yet)* A refusal
  with a name is red there.
- `folder-fault-filter` (vitest): a feature folder that does not exist is
  green under a name filter that picks another test.
- `vitest-own-handler` (vitest with the reporter): *(no test yet)* where your
  test file listens for `unhandledRejection` itself, a failure outside a step is
  green and the manifest is placed.
- `exit-code-in-step` (every runtime): *(no test yet)* a step that sets
  `process.exitCode = 3` while everything passes: Node is red, with no line
  and the manifest placed; Bun through the check is red (`bun-exit-disagrees`)
  and places nothing; Deno and vitest are green, with the manifest placed.
- `hook-fails-row` (Node, Deno, vitest): *(no test yet)* a scenario that passes
  and whose `afterEach` hook of yours fails has the row `passed`; the run is red
  on Node and vitest and green on Deno. The same false row comes from an
  `expect.soft` of vitest that fails in a step: the run is red and the row reads
  `passed`.
- `dropped-promise` (every runtime; through the Bun check where no manifest is
  asked for): a wrapper around the test function that does not return the
  promise hides a step that never settles: green, no line, the manifest not
  placed. *(Bun and vitest: no test yet)*
- `swallowed-failure` (every runtime; through the Bun check where no manifest is
  asked for): *(no test yet)* a wrapper that catches a scenario's failure and
  does not pass it on ends green; Node, Deno and vitest place the manifest with
  the row `failed`.
- `process-copy` (Node, Deno, plain Bun): *(no test yet)* a step that leaves
  `globalThis.process` replaced by a copy (`{ ...process }`) loses the exit code
  of the runner: an exit with 0 in a later step, or under `node <file>` and
  isolation none a pending timer or a test-file skip, ends 0 with a line that
  says the run is red. On plain Bun a pending timer stays red there.
- `vitest-file-functions` (vitest with the reporter): a step that replaces the
  file functions (`fs.writeFileSync` and the like) and leaves them replaced is
  green with no line, and the older manifest stays. Node, Deno and Bun through
  the check are red.
- `caught-refusal-green` (Node, Deno, vitest): a refusal raised by the call's
  own step registry (a `late-definition`), which a step catches and a run on a
  stub runner then shows, leaves the run green with no line; the manifest is
  withheld, and the older one stays. On Bun through the check the same run is
  red, and one line says that the manifest was withheld and why. In a vitest
  shard it is red too, with the reporter's line
  `no manifest part for "<feature>" on a full run`.
- `shard-older-window` (vitest with the reporter): a refusal raised by a
  registry of no call (a stub run's own), which a step catches and that stub
  run shows, is green with the manifest placed on Node, Deno, Bun through the
  check and a whole-directory call on vitest. In a shard it withholds the
  shard's part: red, with the same line of the reporter.
- `uncalled-registry-refusal` (every runtime): a refusal raised by a registry
  of no call, which a step catches and nothing shows, is red everywhere with
  the refusal's line. Node, Deno and vitest without the reporter place this
  run's manifest on that red run; Bun through the check and vitest with the
  reporter place nothing.

Pending timers:

- `esm-timers` (Deno; Bun before 1.5.0): a timer made through a static
  ES-module import of `node:timers` is not seen; on Deno a static
  `node:timers/promises` is counted when the runner loaded first. On Bun before
  1.5.0 neither import is seen, but for the default import of `node:timers`
  *(no test on CI, which runs the latest Bun)*; from 1.5.0 both are.
- `timer-copy` (every runtime): a timer made through a copy of a timer
  function taken before the runner loaded is not seen.
- `scheduler-wait` (every runtime): *(no test yet)* a wait through
  `scheduler.wait` of `node:timers/promises` is not counted.
- `bound-pending-timer` (Node; Bun where no manifest is asked for): a call
  bound with `bindRunner` is judged when the process ends, so a timer that
  Node waited for is green and the manifest is placed. Deno is red
  (`pending-timer`), and so is Bun through the check where a manifest is
  asked for; with none, Bun does not judge a bound call's timer. Node is red
  for a timer marked `unref()`.
- `fake-timer` (Node, Deno, Bun, vitest): *(the vitest half: no test yet)* a timer set
  under the runtime's own fake timers and left pending is not counted, nor on
  Bun from 1.5.0; there a timer made through `node:timers` is a real one, and
  counts. On Bun before 1.5.0 it is red (`pending-timer`) while the fake timers
  are still on *(no test on CI, which runs the latest Bun)*.
- `timer-in-timer` (every runtime): a timer set by a timer's callback after
  every scenario's life is not counted.
- `fetch-timer` (Node, vitest): the global `fetch` leaves a timer of its own
  that counts.
- `time-limits-kept` (every runtime): the time limits the runtime keeps for
  you (an abort signal's, a socket's, a child process's) do not count; a
  failure of the code attached to them after the file ended is not seen. On
  Bun before 1.5.0 a child process's does count, and is red (`pending-timer`)
  while the child runs *(no test on CI, which runs the latest Bun)*.
- `end-hook-order` (Bun, vitest): *(the vitest half: no test yet)* on Bun a host end hook registered after the call
  clears a timer too late to count; on vitest one registered before the call
  clears it after the judgement. Under `bun test --bail`, with no manifest
  asked for, a failing scenario of the call, or a failing test of your own
  later in the same test file, ends the run before the timers are judged: red
  by that failure, with no `pending-timer` line *(no test yet)*.
- `describe-judged` (vitest): *(no test yet)* a call inside a `describe` is judged at the end
  of that `describe`.

A scenario the test file skips:

- `one-file-by-path` (Node, Deno, Bun without the check): a run of one test
  file by its path is judged (the runtime gives no sign of it).
- `node-shard` (Node): a `--test-shard=N/M` run (M above 1) is not judged, nor
  is a run filtered by test tags (`--experimental-test-tag-filter`), nor a
  later attempt under `--test-rerun-failures`, which leaves out what passed
  before. Such a run places no manifest.
- `run-isolation-none` (Node): `node:test` `run()` with `isolation: 'none'` and
  name patterns in its options is judged; the filter cannot be read. A success
  exit before every scenario has run is therefore not judged under `run()` with
  `isolation: 'none'`, with name patterns or without: green, no line. Both
  hold too for `node --test` with isolation none and a Node configuration file. A
  failed scenario or a failed check before the exit is judged. On Node 22.17
  `run()` with isolation none does not apply `testNamePatterns`, and a
  configuration file takes a name filter under `nodeOptions` only. The runner
  does not read that one: in a run that asks for a manifest, the scenarios it
  left out are named as skipped by the test file (red). On Node 24 and 26 the
  same is so with isolation none and under `node <file>`.
- `deno-filter` (Deno): the name filter cannot be read, so a test file that
  skips every title of a call with a manifest is green with no manifest.
- `filter-unreadable` (Deno, Bun without the check): a name filter that keeps
  every check of the call and leaves a scenario out names it as a skip.
- `deno-fail-fast` (Deno): `--fail-fast` names the scenarios it did not run as
  skipped by the test file (red either way).
- `bun-no-check-skip` (Bun without the check): a test file that skips every
  title of a call with a manifest is green.
- `no-manifest-no-judgement` (Node, Bun): a call with no manifest whose test
  file skips every title is green (a stub looks the same).
- `deno-no-manifest-skip` (Deno): the same shape is green on Deno.
- `vitest-no-manifest-skip` (vitest): the same shape is red on vitest with the
  reporter.
- `describe-skip` (Node, Deno, Bun): `describe.skip` around the call registers
  nothing on Node and Deno, so no scenario is named; on Bun the call runs and
  its end hook does not, and through the check the run is red by the check's
  own `unplaced-manifest` line.
- `user-exit` (Deno, Bun without the check; Node for an exit listener): an
  explicit exit in your own exit
  listener or end hook, after every scenario ran, can hide a test-file skip.
  On Deno only an `unload` listener registered before the call hides it. On
  plain Bun an end hook registered before the call hides it, and one
  registered after the call leaves the `untagged-skip` line and ends 0. On
  Node an end hook that exits leaves that run red (`untagged-skip` or
  `early-exit`). An exit listener registered after the call hides the skip
  under `node <file>` and isolation none: the `untagged-skip` line is printed
  and the run ends with 0. On Bun through the check it is red by
  `early-exit`.
- `bun-exit-hides-skip` (Bun): the same exit on plain Bun ends 0; through the
  check the run is red, and the skip is named where the hook was registered
  after the call.
- `exit-before-end` (Deno, Bun without the check): a success exit between
  scenarios, before every scenario has run, is not judged: the run is green
  with no line, and an older manifest stays in place. Deno's name filter
  cannot be read, and plain `bun test` gives no sign of one, so a cut run
  cannot be told from a selected one there. Node and Bun through the check
  turn it red (`early-exit`). An exit inside a definer is green on Deno and
  plain Bun too. One case on Node is not judged either: a test file run
  directly (`node file.js`) where another module makes the `runFeatures` call
  after an `await` or a timer. On Deno an exit after the last scenario and
  before the runner's own checks is green where nothing is wrong, and the
  older manifest stays. Where no scenario had run yet and one was to run, an
  exit in a test of your own or at the top level after the call is red on Deno
  with the filter guard's line, although no filter was given.
- `exit-before-call` (Node, Deno, plain Bun): *(Deno and plain Bun: no test
  yet)* an exit with 0 above the `runFeatures` call, or
  inside the check function of a `need(...)`, which runs before the call is
  made, is green with no line. Through the Bun check it is red
  (`bun-report-missing`).
- `definer-exit-parked` (Node): an exit inside a definer under a name filter
  is red with the filter guard's line, also over a folder whose scenarios are
  all `@skip` or held, whose natural end under that filter is green.
- `bun-later-file` (Bun without the check): Bun loads a test file when the one
  before it has ended. An end hook of an earlier test file that ends the process
  with 0 leaves the later files unloaded: green, no line. Through the check the
  run is red (`bun-report-missing`), with a manifest or without.
- `bound-runner-exit` (Node, Bun through the check): a call bound with
  `bindRunner` to a runner of your own, or to a stub in a test, is judged for a
  success exit like any other: the runner sees that scenarios have not run, not
  why. So a program whose own filter leaves scenarios out and that then calls
  `process.exit(0)` is red (`early-exit`), and so is an end hook that exits
  with 0 beside a stub that ran none, or only some, of its scenarios; where the
  stub made one fail on purpose, the line names that one, in a selected run and on
  Deno too. Plain Bun judges no bound call. Under one Bun process
  the calls of all test files are read together, so the stub may be in one file
  and the end hook in another.
- `saved-exit` (Node, Bun): an exit through a reference to `process.exit` that
  your code took before the `runFeatures` call is not seen as an exit call,
  nor is one that a function your code put in its place before the call makes
  later; on Bun before 1.5.0, neither is one through
  `import { exit } from 'node:process'` *(no test on CI, which runs the latest
  Bun)*; on Node and from Bun 1.5.0 it is seen. A run cut short
  between scenarios by an exit that is not seen has no
  `early-exit` line (inside a step it has one, except on Bun through the check
  where a manifest was asked for): where a manifest was asked for it is red by
  other lines (`untagged-skip` on Node, the check's own on Bun), and with none
  it can end green on Node and plain Bun; through the check it is red
  (`bun-report-missing`).
- `lower-level-entry` (every runtime): `runFeature`, `runFeatureFile`,
  `executeSteps` and `parseFeature` called directly are not judged for skips
  or an exit before every scenario has run; `executeSteps` and `parseFeature`
  are not judged for pending timers or workers either. `runFeatureFile` with a
  mistyped name filter runs nothing; it ends with 0 and no line on Node and
  Deno, and is red on Bun (Bun's own error).
- `bound-runner-skip` (Bun): *(no test yet)* another runner bound in a plain Bun program is
  not judged for test-file skips.
- `bun-plain-program` (Bun): *(no test yet)* a runner bound in a plain Bun program refuses at
  its last scenario (`no-bun-check`); vitest run by Bun with no reporter and a
  bound runner is refused the same way.
- `vitest-needs-reporter` (vitest): without the reporter a test-file skip is
  not judged.
- `late-ctx-skip` (vitest): a skip asked of vitest after the scenario's body
  began is not a skip; the row is the body's.
- `vitest-retry-skip` (vitest): a retry or repeat beside a skip prints both the
  re-invocation refusal and `untagged-skip` (red either way).
- `vitest-two-calls` (vitest): *(no test yet)* two calls over one folder in one test file are
  told apart only by their manifest path; a skip in one is hidden by a run of
  the other.
- `vitest-only` (vitest): a `.only` in a test file names every scenario next to
  it as skipped by the test file, with the advice to tag it.
- `vitest-per-project` (vitest): a test-file skip is judged per test file and
  vitest project.
- `vitest-sharding` (vitest): the same shard file in two vitest projects is a
  double claim; `--shard` is said out loud; a `describe.skip` around a call
  still runs the call. *(no test yet)* A sharded run compares no feature text:
  shards that read different texts of a file changed during the run can end
  green over a manifest that matches neither.

The Bun check:

- `check-sigkill` (Bun): a check killed with SIGKILL leaves its run folder; the
  run goes on.
- `bun-between-tests` (Bun): a test file that claims nothing and does not
  parse, or imports a file that does not, beside a scenario that failed as
  recorded: Bun prints the error and its report does
  not show it, so the manifest is placed on that red run. Before Bun 1.5.0 that
  is so of every failure between tests, such as an error at load or an
  unhandled rejection *(no test on CI, which runs the latest Bun)*.
- `bun-message` (Bun): a failure whose message Bun rewrites cannot be told
  from the scenario's own.
- `bun-foreign-run` (Bun): two checks at once in one project may refuse one
  another: a run that another run overtook is red, where on the other runtimes
  runs of one project at once each end by their own scenarios.
- `bun-other-file-red` (Bun): a failing plain test in another test file of the
  run is red on every runtime; through the check it also withholds the
  manifest (`bun-exit-disagrees`), where Node, Deno and vitest place it.
- `bun-refusal-twice` (Bun, through the check too): the line of a refusal that no
  test showed is printed twice where a test of the same file ran.
- `bun-filter-unmet` (Bun): *(no test yet)* a name filter that reaches only unmet scenarios
  runs no end hook and exits 0.

From earlier releases:

- **Reporter output** (test counts, summary format) is each runtime's own.
  `reporter-output` (Bun): Bun prints no line for a passing test when the
  environment holds a coding agent's variable (`AGENT=1` or `CLAUDECODE=1`);
  without one it prints the line, on a terminal or off one.
- **Permissions**: only Deno needs a flag (`--allow-read`).
- **The empty-filter refusal is per test file.** A filter aimed at a scenario
  in another test file reddens this one. That is deliberate: aim the filter at
  the file (`node --test --test-name-pattern=<x> test/that.test.js`).
- **The filter text is named on node only.** Bun and Deno cannot expose it, so
  their line begins `gherkin-node-test: a name filter ran no scenario in ...`.
  On Bun a filter that matches no test at all is refused by Bun itself (`regex
  ... matched 0 tests`, exit `1`) without naming the directory; in a run of
  several files, Bun does not run the end-of-file hook in a file where zero
  tests matched while another file had matches, so that file is not refused.
  A filter that reaches only wip-held scenarios is green under `bun test`
  (the hook does not run).
- **Node only: a skip pattern and a second filter.** A `--test-skip-pattern`
  that leaves no scenario to run is red (`the skip pattern "<p>" left no
  scenario to run in "<feature dir>"; nothing ran`), a filter that matches only
  wip-held scenarios says so (`matched no runnable scenario, only wip-held ones`), and a second,
  different `--test-name-pattern` is refused at load: no scenario runs and the
  error names both filters; run them one at a time.
- **Node: `--test-only` can still run no scenario and stay green.** With no
  name or skip pattern the guard cannot tell that case from other causes, so it
  leaves it alone.
- **vitest is covered only with the reporter.** With every test filtered out,
  vitest runs no `afterAll` and no exit handler, so a filter that matches
  nothing exits `0` there. The [sharding reporter](#sharding-a-feature-directory-over-vitests-workers)
  closes this per *run* rather than per file (see below); without it, vitest
  stays a known deviation.

One footnote: `bun test` and `deno test` run those runtimes' own test
runners; `bun run test` runs this package's `test` script (`node --test`).
Both work — they're just different runtimes.

### What a clean run is, and what 0.13.0 does not yet meet

The rule for both runners: a clean run is a run of feature files that pass the
strict lint, apart from what the project has allowed, in which at least one
scenario was to run, every scenario that was to run ran and passed, every check
of the runner's own that the selection lets run passed, and the runner refused
nothing. Four things account for a scenario that does not run: a `@skip` the
project allows, the `wip` register, a declared need this host lacks, and the
selection of the run. A `@todo` that fails as declared counts as passed. The rule
also asks that a run names what did not run, and why. 0.13.0 does not meet all of
it. A green run can still hide this:

- **Nothing ran.** A folder whose scenarios are all `@skip` or all held is
  green, places its manifest, and no line says that nothing ran. So a new folder
  whose first scenarios are all held is an honest green in 0.13.0; from 0.14 it
  is red until one scenario is bound.
- **The lint did not run.** The runner does not run the strict lint and does not
  say so. Gate on it in a test of your own
  ([from the first commit](#lint-from-the-first-commit)).
- **What did not run is not always named.** The runner prints a line of its own
  only for an unmet scenario; a `@skip` or held one is left to the runtime's
  report. An early exit does not name the scenarios it never reached, and a
  selected run does not say that it was one.
- **A selection in which nothing ran** can be green: see `bun-filter-unmet` and
  `--test-only` [above](#what-still-differs-between-runtimes).
- **Some faults of a feature file pass in silence**: `scenario:` or `then` in
  lower case (the strict lint finds these), a tag such as `@skip,@slow`, and the
  files that are [not read](#supported-grammar).
- **The gaps of the list above** that end green.

### What differs from the Rust runner

[gherkin-cargo-test](https://github.com/bingh0/gherkin-cargo-test) is this
runner's sibling for Rust, with the same feature files and the same manifest.
It judges a run from a second process; this one judges from inside the test
process. So these stay different:

| Case | This runner | The Rust runner |
|---|---|---|
| An exit with 0 right after the last scenario, with a manifest asked for | placed, green on Node and Deno; red on Bun through the check | red |
| Two calls in one process, one cut short | on Node and Deno the other call, where it had finished, places its manifest; on Bun through the check neither does | one run for a process: a second `run()` is refused (`second-run`), red |
| A step that starts work and does not wait for it | red where the runner sees it fail or still pending | green: a thread still running when the last scenario ends, or one that panics and that no step joined, is not seen |
| An exit with 0 while steps are being defined | red, `early-exit`, on Node and on Bun through the check; green on Deno and plain Bun | red, `copy-stopped` |
| A selected run cut after one of its scenarios passed | green on Node, Bun and Deno | red |
| Every scenario ran, one failed, and an exit came before the runner's own checks | red; the manifest is placed on Node and Deno, not on Bun through the check | red; not placed |
| A selection in which no scenario ran, ended by an exit with 0 | red with the filter guard's line on Node under a name or skip pattern, on Deno, and on Bun through the check; green on Node under `--test-only`, a tag filter or a shard, and on plain Bun | `copy-stopped` where no scenario was to run and no check of the runner's own was left to run, else `early-exit`; also for a `--list` or a `--bench` that was cut short |
| A feature folder written relative to a Windows drive | quoted as written in the older messages | resolved once and shown as any other path |
| A fault of the feature folder under a name filter | red on Node, Bun and Deno; green on vitest | red |
| A name filter over a folder whose scenarios are all `@skip` or held | green on Node, Deno and vitest; on Bun green where it matches one of them, red where it matches no test (Bun's own error) | red |
| `early-exit` where several scenarios run at once | names one | names them all |
| Runs that only flags make (`--list`, `--bench`, `--ignored` where no scenario is `@skip` or held) | no such flags | run no scenario and end with 0, unless a refusal or a fault of a file or of the folder is on record |
| A project's own runner | judged on Node and on Bun through the check (`bound-runner-exit`) | shut out |
| A refusal in one call | withholds the manifest of that call; on Bun through the check, and on vitest with the reporter, of every call of the run | withholds the manifest of the process, which has one run; two refusals do not: `unmet-scenario`, which is judged as any failed test is, and `manifest-placing-failed` where the manifest is already in its place |
| The pending file of a manifest withheld because no row explains the red | stays | none is written |
| A feature file that does not parse, where the caller catches the error | green, no line (`caught-parse-error`) | nothing reaches the caller: the fault is a failing test of that file (`<feature> :: parses`), nothing of the file runs, the other files run, and the run is red |

## And under vitest — via the adapter

The three runtimes above are the native path: scenarios register on the
runtime's built-in runner. Vitest is the one *external* runner with a
first-class adapter:

```ts
// test/features.test.ts
import { expect } from 'vitest';
import { runFeatures } from 'gherkin-node-test/vitest';

runFeatures('features', {
  counter: (reg) => {
    reg.define(/^a counter at (\d+)$/, (w, n) => { w.count = Number(n); });
    reg.define(/^I add (\d+)$/, (w, n) => { w.count += Number(n); });
    reg.define(/^the counter is (\d+)$/, (w, n) => expect(w.count).toBe(Number(n)));
  },
});
```

That is the whole integration: a plain spec file, collected by vitest like any
other. No plugin, no codegen, no `.feature`-to-`.spec` scaffolding. Everything
carries over — scoped registries, the binding ratchet and `wip` list, the
guard tests, the `@only` and duplicate-title rejections — because the adapter
is nothing but `bindRunner(vitest.test)`: the same registration code pointed at
vitest's `test()` instead of the runtime's.

Why it exists: **it removes the second parser.** Under vitest-cucumber or
cucumber-js, the executor parses your feature files with a different grammar
than the linter that gates them, and any line the two parsers read differently
is a place where the executed contract silently diverges from the linted one
(see [the two-parser rule](#the-linter-role--under-someone-elses-runner)).
Under the adapter, the parse that lints the file *is* the parse that runs it.

Details worth knowing:

- `vitest` is an **optional peer dependency** — only the
  `gherkin-node-test/vitest` entry imports it, so node/bun/Deno consumers never
  install it.
- The one-`runFeatures`-call-per-file rule is **native-runner-only** and does
  not apply under the adapter. It guards a Deno-specific load-throw swallow
  that vitest doesn't have (a collection-time throw is reported loudly), and
  vitest's watch mode re-executes a spec file in a worker whose module cache
  survives — the guard's bookkeeping would misread that re-run as a second
  call.
- Unbound-step placeholders register as `test.todo`; vitest reports them as
  todo and never runs their bodies, and the unbound-step *ratchet* still
  fails the suite through the guard test, exactly as on the native runtimes.
  `@todo` scenarios register as plain tests (the inversion carries the tag's
  semantics), so they behave under vitest exactly as everywhere else.
- `bindRunner(testFn)` is exported from the main entry too, for any other
  runner exposing the method-form shape: `test(name, fn)` plus
  `.skip(name, fn)` and `.todo(name, fn)`. The shape is strict about todo
  taking a *body* — jest is **not** this shape (its `test.todo` rejects a
  second argument, and the throwing todo body can't be dropped to accommodate
  it: it's load-bearing under `bun test --todo`). The vitest entry is the only
  binding this package ships and CI-tests; anything else, you're holding the
  binding.

### Sharding a feature directory over vitest's workers

One `runFeatures(dir, …)` call puts every feature of the directory in one test
file, so on vitest they all run on one worker. To spread them, give each test
file `only` (the feature basenames it runs) and add the reporter:

```ts
// vitest.config.ts
export default defineConfig({
  test: { reporters: ['default', 'gherkin-node-test/vitest/reporter'] },
});

// features-a.test.ts — and one more file per shard
import { runFeatures } from 'gherkin-node-test/vitest';
import { wip } from './wip';
runFeatures('features', { alpha: defineAlpha }, { only: ['alpha'], wip, manifest: 'features/run-manifest.ndjson' });
```

Nothing the whole-directory call gives is lost. Every shard still lists the
whole directory; it parses, registers and runs only its `only` features.
Pass the same `wip` list and the same `manifest` to every shard.

- **The debt register.** A shard uses the `wip` entries for its own features
  (both directions of the ratchet, unchanged) and ignores entries for features
  that belong to other shards. An entry naming *no* feature file fails exactly
  once per run, in the shard that runs the first feature file (sorted).
- **The manifest** is written by the reporter, after a full run, once every
  claimed feature has its part: the same bytes the single call writes. A
  name-filtered run, a run of some files only, a bailed run, or a run with an
  unhandled error or a spec that failed to collect writes nothing and leaves an
  existing manifest untouched. On a full run a claimed feature with no part is a
  named red, never a silently stale manifest. A scenario body vitest runs a second time (`retry`, `repeats`)
  withdraws its shard's part, so the directory's manifest is not written; the
  failing test says why, as on the single call.
- **A directory with a problem writes no manifest.** Any red below, for a
  directory, also means the reporter leaves that directory's manifest alone.
- **Scenarios the test file itself skips** are red under `untagged-skip`, in
  a shard as in a whole-directory call, one line for each scenario, and the
  manifest is not written (see [a scenario the test file skips is
  red](#a-scenario-the-test-file-skips-is-red)). A shard whose own checks did
  not run keeps its older line beside them. Skip on a host by a declared need.
- **Red runs** (named in the output): a feature file in a sharded directory that
  no test file runs (full runs only); a feature file run by two test files, or by
  one test file in two vitest projects; a whole-directory call and shards over
  the same directory in one run; shards of one directory that disagree about
  `manifest`, about the `wip` list, or about how the directory is spelled (a
  symlink to it counts); two directories sharing one manifest path, where at
  least one of the two is sharded. (Two whole-directory calls in two test files
  that share one are refused only when one worker runs both, `isolate: false`,
  and both write the path alike; otherwise the run is green and one account is
  lost.) A name in `only` with no feature file, and a definer for a feature not
  in `only`, are failing tests.
- **No reporter, no run.** A call with `only` in a run without the reporter
  registers one failing test saying to add it, and nothing else. A reporter
  counts only for its own run: the variable that names its run directory carries
  the reporter's process id, and a vitest started from inside another run (in a
  forks or a threads pool, whatever its own pool), or with a stale variable,
  does not accept it. A whole-directory call then
  behaves exactly as without the reporter.
- Several feature directories, each with its own manifest, work in one run.
- **The filter guard, per run.** With the reporter, a name filter (`-t`) that
  runs no scenario and no test of your own *anywhere in the run* (a plain unit
  test beside the feature runners that the filter matches makes it an honest
  run) is red, for sharded and whole-directory calls alike: the run has a name pattern, `runFeatures` calls registered at
  least one runnable scenario (bound scenarios, `@todo` included; `@skip`,
  wip-held placeholders and the runner's own checks never count), and none ran.
  It is per run, not per file, because with one feature per test file a filter
  naming one feature legitimately runs nothing in the others. One stderr line
  names the pattern. A test that already failed outranks it. The general line
  names the causes it cannot tell apart (a misspelled filter, a scenario in a
  test file outside the run, only skipped scenarios, only the runner's own
  checks). When the pattern
  matched only wip-held scenarios (each call reports which of its tests are
  wip-held placeholders) the line says "only wip-held ones"; a consumer's own
  `test.todo` gets the general line. Only the global
  `-t` pattern is read. Without the reporter, vitest stays uncovered.

Limits: `only` is vitest-only. Native node, bun and Deno runs get the one
failing test above; run the whole directory there.

- **The variable.** Shards and reporter meet in a temp directory the reporter
  makes at init and removes at exit, published to workers in the environment
  variable `GNT_SHARD_DIR` (`<reporter pid>:<directory>`). A vitest setup file
  that clears or rebuilds `process.env` must leave it, or the worker sees no
  reporter: shards fail with "add the reporter" (the message names the
  variable), and the filter guard on a whole-directory call is silently off
  (when a name filter is given and no `runFeatures` call reported at all, in a
  run of all test files, the reporter prints a note saying so; in a run of some
  test files it says nothing, since a plain unit-test file with `-t` is the
  everyday case).
- **Versions.** The reporter needs vitest 3.0 or newer (the
  `onTestRunStart`/`onTestRunEnd` hooks and `globTestSpecifications()`) and
  refuses to start on an older one with one error naming the minimum; the
  package's own peer range is unchanged. The whole sharding lane (scenarios and
  edge tests) was run on vitest 3.2.7, 4.1.12 and 5.1.0 (forks and threads
  pools, `retry`, nested runs, test-file skips, `--shard`, `--watch`); nothing
  was run below 3.2. Two vitest internals are read, and were seen on those three
  versions: the worker's `__vitest_worker__.filepath` and
  `.ctx.projectName`, and, on vitest 3, `configOverride`/`config` for the name
  pattern (vitest 4 and up have `getGlobalTestNamePattern()`).
- **`--shard i/n`** runs a part of the test files, so no manifest is written
  and unrun feature files are not checked; the reporter prints one note saying
  so when a sharded directory is in the run.
- **`--watch`.** The initial watch run is a full run and writes the manifest
  (tested). A re-run of some files is partial and writes nothing; the reporter
  empties its run directory at the start of every re-run (not tested).
- Not tested by this lane: the `vmThreads`/`vmForks` pools (one review pass
  during the build ran full runs and nested runs on them by hand), `--changed`.
- **Windows.** The reporter compares a test module's id with the worker's test
  file path after normalising separators and the drive letter's case (unit
  tested with Windows-shaped inputs); the sharding lane runs on ubuntu, windows
  and macos in CI.

Two things about how you start vitest. A `--reporter` flag on the command line
replaces the config's `reporters`, so it drops this reporter and every shard
then fails with the one test above: put extra reporters in the config. And a
test-file path on the command line makes the run partial (no manifest, no
check for feature files nobody runs): to run only the shards as a full run,
narrow `include` in a config.

The sharding scenarios (`features/vitest`) start a real vitest, so they run in
a CI job of their own (`npm run test:sharding`, on Linux, macOS and Windows);
the node, bun and Deno lanes run with nothing installed and do not see them.

## Running the suite

This section is for a project starting on this runner, and for the build agent
that works in it. It assumes nothing about the machine. Except where it names a
flag, a function or a file of this package, it describes practice, not runner
features.

### The loop

- **While working**, run one feature or one scenario: one name filter per run,
  aimed at the test file that holds it. A scenario is named `Feature :: Scenario`,
  and the filter matches a part of that name.

  | Runtime | One scenario |
  |---|---|
  | node | `node --test --test-name-pattern "<Feature> :: <Scenario>" test/<file>.test.js` |
  | bun | `bun test -t "<Feature> :: <Scenario>" test/<file>.test.js` |
  | Deno | `deno test --allow-read --no-check --filter "<Feature> :: <Scenario>" test/<file>.test.js` |
  | vitest | `vitest run -t "<Feature> :: <Scenario>"` (add the test file's path to run that file only) |

  On node a second, different `--test-name-pattern` is refused: run them one at
  a time. A filter that runs no scenario is red, and the red means the
  selection is wrong, not the code. On vitest that red needs the
  [reporter](#sharding-a-feature-directory-over-vitests-workers) in the config,
  and it is judged over the whole run, not per test file. The rules and the per-runtime differences
  are in [One behavior on all three runtimes](#one-behavior-on-all-three-runtimes).
- **Before handing work back**, run the whole suite, once.
- **Per stage**, run target-only mutants for what changed, each against its
  named target scenario. **Per release**, run the full mutation table. This
  package has no mutation runner; the project's own scripts do it.
- **Run long commands in the foreground with a time limit** (for example
  `timeout`). Do not start a background run and then loop, sleeping and
  checking: with a limit in the foreground, a run that died is found at once.

### What a faster suite is for

Mutation is `cino:binding`'s catch and no other rung's: doctor the world so the
Then should fail, and watch it fail. It says nothing about the rungs above it
in the [failure ladder](#why-a-green-suite-lies-the-failure-ladder). Spend the
time a faster suite frees on the catches mutation cannot reach: name the
foreign system on the far side of the boundary and assert what it observes;
replay a recording of the foreign system through the door as it is installed;
count a universal against the foreign system's own list or record. A report that
ran only mutation says it reviewed one rung. It never says "verified".

### Lint from the first commit

Gate on the strict lint in CI from the first commit, so findings never pile up.
This package has no lint command. The gate is a guard test that calls
`lintFeature(text, file, { strict: true })` on every `.feature` file and fails
on any finding, as in [the linter role](#the-linter-role--under-someone-elses-runner).

One rule goes with it. When strict lint flags a vague Then (`vague-then`), the
fix is a stronger binding, or a recorded ruling that narrows the promise.
Rewording the step down to what the binding already proves narrows the contract
quietly.

### Raising a limit

A concurrency level, a thread count, a harness cap or the number of mutants run
at once goes up only after repeated green, unmutated whole runs at the new
value, under the load it will really see. Record the measurement where the
default lives.

How many heavy runs fit at once (`ABDD_HEAVY_JOBS`) and the machine's time
factor for waits (`ABDD_TIME_SCALE`) are machine conventions, set in the
machine's environment and not in the repository. gherkin-node-test reads
neither. See [docs/machine-settings.md](docs/machine-settings.md).

### The step-role line

The `role:` on a failed step's stderr line is information. No tool counts or
discards a catch by a step's role.

### A block for the project's AGENTS.md

A build agent starting a project copies the block below into the project's own
`AGENTS.md` (or `CLAUDE.md`) itself, as its first act, from the README of the
runner version the project pinned. It fills in the test file names.

```markdown
## Running tests (gherkin-node-test; reasons: https://github.com/bingh0/gherkin-node-test#running-the-suite)
- Run one scenario with one name filter, aimed at the test file that holds it:
  - node: `node --test --test-name-pattern "<Feature> :: <Scenario>" test/<file>.test.js`
  - bun: `bun test -t "<Feature> :: <Scenario>" test/<file>.test.js`
  - Deno: `deno test --allow-read --no-check --filter "<Feature> :: <Scenario>" test/<file>.test.js`
  - vitest: `vitest run -t "<Feature> :: <Scenario>"`
- On vitest keep `gherkin-node-test/vitest/reporter` in the config's `reporters`.
  Never pass `--reporter` on the command line: it drops that reporter. A run of
  some files, or with a name filter, writes no run manifest: that is correct.
- A second name filter is refused on node. A filter that ran no scenario is red:
  the selection is wrong, not the code.
- On Bun, run the whole suite through `gnt-bun-test` when a call asks for a
  manifest: a plain `bun test` full run is then red (`no-bun-check`). A
  filtered `bun test -t` run needs no check.
- Skip a scenario on a host only with a need tag (`@needs:<name>`, declared
  with `need()`); a skip in the test file is red (`untagged-skip`).
- A line `<place>: error[<name>]: <message>` ends with its fix; the README's
  table of named refusals lists every name.
- Run the whole suite once before handing work back.
- During a stage run target-only mutants for what changed. Before a release run
  the full mutation table.
- Run long commands in the foreground with a time limit, never in the
  background with a sleep loop.
- Run the strict lint in CI from the first commit: a guard test calling
  `lintFeature(text, file, { strict: true })` on every `.feature` file.
- Fix a vague Then (`vague-then`) with a stronger binding or a recorded ruling.
  Never reword the step down to what the binding already proves.
- Raise a concurrency level, thread count or number of mutants at once only
  after repeated green unmutated whole runs at the new value under its real
  load. Record the measurement where the default lives.
- Use one time factor for waits (ABDD_TIME_SCALE, 1.0 when unset).
- Start no more heavy runs at once than the machine's limit (ABDD_HEAVY_JOBS),
  counted across all agents. When it is unset, run one at a time.
- Mutation is `cino:binding`'s catch alone. Spend the time a faster suite frees
  on the other catches: assert what the far-side system observes, replay a
  recording of it through the installed door, count a universal against its own
  list or record. A report that ran only mutation says it reviewed one rung,
  never "verified".
- The step-role line on a failed step is information. Never count or discard a
  catch by a step's role.
```

## N-version verification

Because the feature files are language-neutral and strictly separated from
step code, they support a workflow that used to be priced out of reach:
**independent implementations of the same spec, diffed against each other.**
Classic N-version programming meant paying two teams; with coding agents, a
second implementation of a pure kernel costs one prompt. The features are
the shared contract — this runner and its Rust sibling
[gherkin-cargo-test](https://github.com/bingh0/gherkin-cargo-test) parse the
same dialect, so one `.feature` suite can drive both implementations
**verbatim**.

The mechanics, beyond running the same scenarios against both:

1. Drive both implementations with **identical generated inputs** — a
   deterministic PRNG implementable bit-for-bit in both languages (e.g.
   mulberry32: integer ops that JS and Rust/Go/C agree on exactly), so both
   sides see the same doubles in the same order.
2. Compare a **checksum over every output** (not just pass/fail). Agreement
   to full float precision is the strongest correctness evidence available
   to someone who cannot read the code; disagreement localizes a bug to one
   side before any user ever sees it.
3. A behavioral divergence that **no scenario catches** is a spec gap with
   two witnesses — feed it back into the feature file.

When it's worth it: pure, deterministic kernels — parsers, numeric and
financial code, codecs, business rules — where subtle bugs (boundary
conditions, float behavior) would otherwise be silent; any port, where the
old implementation verifies the new one for free; anywhere the human
auditing the system reads only the features. When it isn't: I/O-heavy glue
and UI code, whose behavior *is* the environment rather than a function of
its inputs.

Proven in practice: a TypeScript signal-processing kernel and its
agent-written Rust port, bound to md5-identical feature files, matched to
six decimal places over thousands of PRNG-generated inputs — on the first
comparison.

## Supported grammar

| Construct | Notes |
|---|---|
| `Feature:` | exactly one per file, required |
| `Background:` | optional, at most one, must precede every `Scenario` |
| `Scenario:` | free-text title |
| `Scenario Outline:` | requires exactly one `Examples:` table |
| `Examples:` | a header row then ≥1 data row, `\|`-delimited |
| `<placeholder>` | substituted from the Examples columns — in step text **and** step data tables of the outline; every `<name>` there must match a column (`<constructor>` and the like, names every JavaScript object has, are not caught). In a `Background` or a plain `Scenario`, `<name>` is ordinary text |
| Steps | `Given` `When` `Then` `And` `But` `*`, followed by step text |
| Step data tables | `\|` rows after a step attach to it; the step function receives a **`DataTable`** as its last argument |
| Tags | `@skip` → skipped (steps must still bind); `@todo` → inverted (runs everywhere, expected to fail, gates nothing — a *passing* @todo fails the run naming the stale tag); `@only` → **rejected loudly** (focus with your runner's per-run filter instead); the three are mutually exclusive; tags on `Feature:` apply to all its scenarios below it (a scenario written above the `Feature:` line is accepted and does not get them); any other tag is carried on `scenario.tags` with no runtime effect. A line that begins with `@` holds only tags, each with its own `@` and a space between them: tags written together are one tag, with no refusal (`@a@skip` runs the scenario, `@a@needs:net` is no need tag), and a lone `@` passes; a `#` that begins a word after a tag begins a comment, and a `#` inside a tag is part of it |
| `# comment` | ignored anywhere |
| Feature narrative | the `As a… / I want… / So that…` prose block is ignored |

The feature folder is read flat: a file in a sub-folder, or one whose name does
not end in exactly `.feature` (`b.FEATURE`), is not read, and no line says so.
Give a sub-folder a `runFeatures` call of its own.

Table cells honor the Gherkin escapes `\|` (literal pipe), `\\` (literal
backslash) and `\n` (newline; at the edge of a cell it is trimmed away); a
backslash before any other character is literal, so cells like `C:\Temp` or
`Cmd+\` need no escaping.

Tag semantics: `@skip` never executes the scenario (but its steps must still
be *bound* — skip means "don't run", never "don't bind"); `@todo` is inverted
(xfail): the body runs on every runtime, an expected failure is printed and
gates nothing, and a @todo that *passes* fails the run naming the stale tag
(one whose steps pass and whose cleanup fails still counts as failing) —
remove the tag and the scenario gates normally; `@only` is **rejected as a
failing test on every runtime** — see
[One behavior on all three runtimes](#one-behavior-on-all-three-runtimes) for
why, and for the per-runner focus alternatives. The three are mutually
exclusive — the runtimes disagree on what a combination would mean, so a
combination is a parse error.

### Scenario Outline: one scenario, many values

When the same behavior should hold across a spread of inputs — the usual
suspects plus the extremes — write it once as a `Scenario Outline` and put the
values in the `Examples` table:

```gherkin
Scenario Outline: the counter reflects adding <amount>
  Given a counter at 0
  When I add <amount>
  Then the counter is <amount>

  Examples:
    | amount           |
    | 5                |
    | -3               |
    | 0.5              |
    | 9007199254740991 |
```

Each row expands into its own independent test — fresh `world`, `Background`
re-run — named with the substituted title and a row suffix:
`Counter :: the counter reflects adding -3 [2]`. Placeholders substitute in
step text **and** step data tables; a `<name>` with no matching column is a
parse error, not a silent leak into the step text.

Table-cell substitution matters when the varying value has no natural home in
the step sentence — it lives in a data-table cell instead, and the step text
never mentions the placeholder at all:

```gherkin
Scenario Outline: rejects a malformed <field>
  Given a submission
    | field   | value   |
    | email   | a@b.c   |
    | <field> | <value> |
  Then the submission is rejected

  Examples:
    | field | value |
    | phone | nope  |
    | zip   | -1    |
```

One honest caveat: expansion is text substitution, so the *step definitions*
decide what actually binds. The quick-start steps match `(\d+)` — the `-3` and
`0.5` rows won't bind until you widen that to something like
`(-?\d+(?:\.\d+)?)`. Forgetting isn't a quiet pass: the unbound-step guard
fails loudly and hands you the stub for the exact expanded text. And an
outline with a single `Examples` row gets a [lint warning](#the-linter-role--under-someone-elses-runner)
— that's a plain `Scenario` with extra ceremony, and usually a missing case.

### Step matching and `DataTable`

Steps are matched by **`RegExp` or exact string** — capture groups become step
arguments. There are no Cucumber Expressions (`{int}`, `{string}`); write a
regex.

A step with a data table receives a `DataTable` as its **last** argument,
API-compatible with cucumber-js so step code (and muscle memory) ports both
ways:

```gherkin
Given these users
  | name  | role  |
  | ada   | admin |
```

```js
reg.define(/^these users$/, (w, table) => {
  table.raw();       // [['name','role'],['ada','admin']]  (defensive copy)
  table.rows();      // rows minus the header
  table.hashes();    // [{ name: 'ada', role: 'admin' }]
  table.rowsHash();  // two-column table → { key: value } map
  table.transpose(); // columns become rows → new DataTable
});
```

### Scenario-scoped cleanup: `world.defer(fn)`

A cleanup registered inside another cleanup is not run. Return `Promise.all(list)`
from a step, not the list: an array of promises is not awaited.
Cleanup runs after the scenario in reverse (LIFO) order — **including when a
step failed**. The step failure, if any, outranks cleanup errors; if the steps
passed, the first cleanup error fails the scenario. (`defer` is a reserved key
on the world object.)

```js
reg.define(/^a scratch dir$/, (w) => {
  w.dir = fs.mkdtempSync(prefix);
  w.defer(() => fs.rmSync(w.dir, { recursive: true, force: true }));
});
```

### Typed worlds (TypeScript, opt-in)

The world defaults to `Record<string, any>` and every runtime guard works
exactly the same either way. TypeScript consumers can opt into a typed
world — `StepRegistry<W>` threads `W` to every step, and `Definer<W>` is
the seam for step modules handed to `runFeatures`:

```ts
import { runFeatures, type Definer } from 'gherkin-node-test';

type CounterWorld = { count?: number };  // the ACCRETED shape — the world is born {}

const counter: Definer<CounterWorld> = (reg) => {
  reg.define(/^a counter at (\d+)$/, (w, n) => { w.count = Number(n); });
  reg.define(/^the count is (\d+)$/, (w, n) => { assert.strictEqual(w.count, Number(n)); });
};

runFeatures('features', { counter });  // one world PER FEATURE — no type param here
```

Step args are typed `string | DataTable` — captures arrive as strings, so
the `Number()` coercion stays in view instead of silently concatenating.
A handler that annotates its parameters says what its sentence produces:
`(w, start: string, table: DataTable) => ...` is accepted, and the compiler
then refuses to read `table` as a string. A parameter typed as anything the
step cannot receive (`number`) is still a compile error.
Be honest about what this buys: it is enforced by *your* build, not by the
runner, and it proves a world key is spelled consistently — never that a
step has assigned it. Keep `W`'s fields optional; a required field on a
world that is born `{}` is a type-level claim no `Given` has made true yet.
Node runs a `.ts` test file as it is from 22.18. Node 22.17 needs
`--experimental-strip-types` (`node --experimental-strip-types --test`);
without it, its `node --test` does not look for `.ts` test files, and in a
project whose test files are all `.ts` it ends with 0 tests and exit `0`.

The run-time half — *assigned* is a fact no type can promise — has a
recipe, not a guarantee: a throwing accessor, used wherever a Then reads
what a Given should have set (from the gh#4 step-fidelity audit —
@llowrey):

```ts
// Every unset-read becomes an immediate, explanatory failure — instead of
// an `undefined` coasting through a negative assertion, where it passes.
const required = <T,>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`world.${what} read before any step set it`);
  return value;
};

reg.define(/^the count is (\d+)$/, (w, n) => {
  assert.strictEqual(required(w.count, 'count'), Number(n));
});
```

Why it exists at all: the practice of [auditing agent-written step
code](docs/workflow.md#auditing-the-step-layer) — the field report behind
this feature was a reviewer drowning in `as MyWorld` casts while checking
that the robot was actually testing things.

## Deliberately unsupported — and rejected loudly

The design rule: **parse the supported subset correctly; reject everything else
with a `file:line` error; never parse a feature file vacuously.** Each of these
throws `GherkinSyntaxError` with the offending line number:

| Rejected | Why it's rejected, not ignored |
|---|---|
| Doc strings (`"""` / ` ``` `) | would be mis-read line-by-line as steps |
| Multiple `Examples:` per Outline | the 2nd header row would corrupt the expansion |
| `Examples:` with no data rows / no header | would expand to zero (vacuous) scenarios |
| Ragged table rows (Examples **or** step tables) | column misalignment would pass silently |
| A table row missing its closing `\|` | the trailing cell would be silently dropped |
| A table row with no preceding step | the data would silently belong to nothing |
| Unknown `<placeholder>` | almost always a typo; would leak `<name>` into a step |
| A `Scenario`/`Scenario Outline` with no steps | would run zero assertions and pass vacuously |
| A `Feature:` with no scenarios | a header plus narrative registers nothing and reads as a passing file — the same vacuous pass, one level up. (This is also the one shape a *prose requirement* file takes: someone wrote the spec down, and nothing checks any of it) |
| A step *after* its `Examples:` table | malformed ordering; the step would mis-attach |
| Tags anywhere but immediately before `Feature:` / `Scenario:` / `Scenario Outline:` | a mis-placed `@skip` would silently not skip |
| A word with no `@` on a tag line (`@skip marks one that is not run`) | prose that begins with a tag would skip the scenario below it. (Not refused: tags written together, such as `@a@skip`, which is one tag and skips nothing, and a lone `@`) |
| A near-miss semantic tag (`@Skip`, `@SKIP`, `@Only`, …) | would be silently inert — `@Skip` would run a scenario meant to be skipped, `@Only` would dodge the loud `@only` rejection |
| Combined semantic tags (`@skip @only` on one scenario) | `node:test` takes them as options with its own precedence, `bun:test` as mutually exclusive methods — a combination can't mean the same thing on both, so it must not mean anything silently |
| `Rule:` (Gherkin 6) | grouping would be silently flattened |
| A step before any `Scenario`/`Background` | would be silently discarded |
| A 2nd `Feature:` / `Background:`, or `Background:` after a `Scenario` | ambiguous scope |

Two non-features by design, with no dedicated error: **Cucumber Expressions**
(write a regex) and **i18n** (English keywords only — a non-English keyword
reads as narrative; if that empties a scenario, the no-steps guard fires, so it
still can't pass vacuously).

## Named refusals

Every refusal added in 0.13.0, but one, carries a short fixed name and its place.
(The one: a word with no `@` on a tag line is a plain `GherkinSyntaxError` with
its file and line.)

```
<place>: error[<name>]: <message>
```

The place is the feature file and line when the fault is in a feature file,
and the file and line of the code when it is in step code or a declaration.
Where the runner cannot find the place it says so ("The place of this ...
could not be found.") and names no file. The message ends with its fix. A
refusal at load also registers a failing test of its own, so no runtime can
swallow it, and a named refusal that user code catches still ends the run
red (`caught-refusal-green` is the exception). The
run stops at the first refusal. Refusals that existed in 0.12.1 keep their
words and have no name.

| Name | What triggers it | The fix |
|---|---|---|
| `whole-sentence` | a regular-expression pattern without `^`, without `$`, with a `\|` outside every group, or with the multi-line flag (also as an inline `(?m:...)` group) | write it as the form the message shows |
| `stateful-flag` | a pattern with the global (`g`) or sticky (`y`) flag | remove the flag |
| `unreadable-pattern` | an object that looks like a regular expression whose source and flags cannot be read | pass a plain regular expression or an exact string |
| `unreadable-handler` | a handler whose parameters cannot be read: a bound or native function, a Proxy, a class | pass a plain function, such as `(w, amount) => { ... }` |
| `late-definition` | `define` after the registry's first lookup | define every step before the first scenario runs |
| `invisible-character` | a feature file holds a character a reader cannot see for what it is (the message names line, column and character) | remove or replace it; build such a text in step code |
| `not-utf8` | a feature file whose bytes are not valid UTF-8 | save the file as UTF-8 |
| `duplicate-feature-name` | two feature files of one folder declare one feature name | give each feature file its own name |
| `duplicate-test-name` | two scenarios of different files have one test name | rename one, avoiding ` :: ` inside a feature name or title |
| `undeclared-need` | `@needs:<name>` names a need the call's `needs` do not declare | declare it once, or remove the tag |
| `unused-need` | a declared need that no scenario of the folder carries | remove it, or tag the scenarios that need it |
| `unexplained-need` | a need with no explanation, or one word | explain it in a sentence |
| `undecided-need` | a need's check raised an error or answered other than `true` or `false` | make the check answer `true` or `false`, at once |
| `duplicate-need` | one need declared twice | keep one declaration |
| `invalid-need-name` | a need name a tag cannot spell | lowercase letters, digits and hyphens, beginning with a letter |
| `near-miss-need-tag` | a tag word that looks like a need tag and is not one | write `@needs:<name>`, each tag after its own `@` |
| `malformed-needs` | `everyNeedMet` given anything but `true` | leave it out, or pass `true` |
| `host-lacks-need` | `everyNeedMet: true`, and a need's check answered no | give the host what it lacks, or stop declaring that it has every need |
| `all-unmet` | no scenario ran: every one needs what this host lacks | run on a host that has the need, or choose other scenarios |
| `untagged-skip` | the test file skipped a scenario that no need tag explains | tag it `@needs:<name>` and declare the need |
| `pending-timer` | a timer still pending when the test file ended | await the work, or clear the timer before the scenario ends |
| `unreported-worker` | a step started a worker whose failures the runtime cannot report | use the other kind of worker, or tag the scenario with a need |
| `failure-outside-step` | a failure that did not come through a step | await or handle the work that failed; in a worker listener, call `event.preventDefault()` |
| `early-exit` | the process ended with code 0 while a scenario ran, after one failed, after a check of the runner's own failed, or before every scenario or every check of the runner had run | remove the exit call, or, where a scenario was running, let the step fail |
| `unplaced-manifest` | a test file asked for a manifest and ended before every outcome was recorded | let that file's run reach its end |
| `manifest-placing-failed` | the manifest could not be written or placed (seen while the test file loads, during the run or at its end), or was placed and its pending file could not be removed | make the manifest's path one the process can write; a pending file that stayed: remove it, and let the process remove files in its folder |
| `foreign-pending-file` | a file under the pending file's name without the runner's mark | move or remove it |
| `no-bun-check` | a full run with a manifest on Bun with no check running | run the tests through `gnt-bun-test` |
| `bun-report-unchanged` | Bun's report has the hash it had before the run | make the report path one Bun can write |
| `bun-report-missing` | the run wrote no report, with a manifest asked for or not: its folder does not exist, no test file registers a test (from Bun 1.5.0 the report is there and lists none), or the process ended before Bun wrote it | create the report's folder or change the path; register a test; else find in Bun's output why |
| `bun-report-scenarios-differ` | the report cannot be read as Bun's JUnit report | one run at a time on a report |
| `bun-foreign-run` | the pending file carries another run's id | run the tests again, one run at a time |
| `bun-start-failed` | the check could not start (its configuration, its temporary folder) | the fix the message names |
| `bun-exit-disagrees` | Bun's exit, or a failure in its report, a test's or one between tests, that the pending files do not explain | fix that failure, or move its test out of this run |
| `bun-report-disagrees` | Bun's report and the runner's record disagree about a scenario's failure | find what failed while that scenario ran |
| `bun-pending-file-changed` | the pending file's rows do not match its hash | leave the pending file alone while the tests run |
| `bun-check-argument` | an argument, `BUN_OPTIONS` or a `bunfig.toml` setting the check does not accept | the fix the message names for it |
| `bun-shared-manifest` | two test files of one run ask for one manifest | give each `runFeatures` call its own manifest |

Not in this package: `copy-start-failed`, `copy-stopped`, `second-run`,
`copy-end-unknown`, `copy-report-failed` and `unmet-scenario` are the Rust
runner's; `needs-disagree` is reserved and not built.

### Whole-sentence patterns

A regular-expression pattern is checked when it is defined. The whole-sentence
check comes before the flag check, so a pattern with both faults meets
`whole-sentence`, whose message says what the flag would do and shows a form
that leaves it out. Every form a refusal shows is itself accepted by both
checks. An inline modifier group that turns the multi-line flag on is the
flag written another way and is refused; inline modifier groups need a
JavaScript engine that has them. For a pattern whose body begins with a
lookbehind or a non-word-boundary assertion, the message adds that nothing
comes before a whole sentence. An exact string is accepted as it is.

- A correct pattern written another way (two anchored alternatives joined by a
  bar, anchors inside a group) is refused; the message says it may still be
  correct.
- The registry matches with a fresh built-in copy made from the source and
  flags the check read; the object `find` returns is that copy, not the
  object passed in. A Proxy or subclass that reports one source and would
  match with another is matched as what it reports.
- `StepRegistry.steps` is a read-only snapshot: a definition enters only
  through `define`.

### Handlers the guard cannot read

`define` refuses a handler whose parameters cannot be read, after the
pattern's two checks: the guard reads the handler's real source (never its own
`toString`). A handler that is not a function is accepted at definition and
fails when the step runs, as before. Limits: code that runs before the runner
loads can replace `Function.prototype.toString`; Bun drops comments and may
reformat a function's source, so the verdict is the same and the text differs.

### Frozen definitions

A registry is closed by its first lookup: `find` (also one that finds
nothing), the registration of a feature's tests, `runSteps` or `executeSteps`
(also on an empty list). Reading `StepRegistry.steps` is not a lookup. A
`define` after it is `late-definition`, judged before the pattern checks. A
tool that grew its registry between two runs must define everything first;
a step that defines a step, and an async definer that defines after an
`await`, meet the same refusal. A duck-typed registry (its own `find` and
`steps`) is not frozen by the runner.

### Refused characters and files that are not UTF-8

A feature file read by `runFeatures`, `runFeatureFile` or a shard is refused
when it holds one of 236 characters: bidirectional controls, zero-width and
invisible characters, the tag characters, the space look-alikes (the Hangul
fillers, the Braille blank, the Mongolian vowel separator), the Mongolian
selectors `U+180B` to `U+180D` and `U+180F`, every control character except
the tab and the line feed, and some of the format characters that are not
shown. The list is fixed: other invisible characters are not refused. The
variation selectors `U+FE00` to `U+FE0F` and `U+E0100` to `U+E01EF` are not
refused. A flag emoji built from tag characters, and an emoji built with a
zero-width joiner, are refused. A single leading byte-order mark is skipped.

- The column counts from 1 in Unicode characters; a skipped byte-order mark
  still takes column 1 of line 1; a tab is one column. An editor that counts
  another way differs after an emoji, a combining accent or wide text.
- A file whose bytes are not well-formed UTF-8 is `not-utf8`, naming the first
  bad byte and its line (counted in line feed bytes); no byte is read as a
  replacement character. A valid file that holds `U+FFFD` is accepted. A
  UTF-16 or UTF-32 file with no mark and only ASCII letters is refused as
  `U+0000`.
- `parseFeature` and `lintFeature` take text, not bytes; `runFeature` and
  `executeSteps` take an object already built and scan nothing. The list does
  not follow later versions of Unicode.

### Feature names and test names

Two feature files of one folder with one feature name are refused at load,
naming both files and lines; two scenarios of different files with one test
name likewise. Names are compared as written: names that differ only in letter
case are two names, and look-alike spellings and doubled spaces pass. With
three files declaring one name, the refusal names the first two. Each vitest
shard reads every file's names, also under `--shard`.

## The linter role — under someone else's runner

Everything above assumes this is your runner. It doesn't have to be:
`lintFeature(text, filename?)` exposes the same loud dialect gate, plus
deterministic spec lints, as a **pure function** — text in, findings out. No
filesystem, no environment, no test registration, so it behaves identically on
Node, Bun, and Deno, and directory walking stays in *your* code.

The use case: your project runs its features on another executor
(vitest-cucumber, cucumber-js) but you want its `.feature` files held to this
dialect — say, because they must stay portable to a second implementation, or
because you want the spec-quality floor without changing runners. One guard
test in your existing suite does it:

```ts
// feature-guards.test.ts (vitest example) — every .feature under tests/ lints clean.
import { readdirSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { test, expect } from 'vitest';
import { lintFeature } from 'gherkin-node-test';

// Known debt, by [file, rule] — e.g. ['tests/legacy.feature', 'no-then'].
// An entry that no longer fires fails the test, so the list can only shrink.
const ALLOW: Array<[string, string]> = [];

test('every feature file is in-dialect and non-vacuous', () => {
  const files = readdirSync('tests', { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.feature'))
    .map((f) => join('tests', f).split(sep).join('/')); // keys match on Windows too
  expect(files, 'no .feature files under tests/').not.toEqual([]);
  const problems: string[] = [];
  const used = new Set<string>();
  for (const file of files) {
    for (const f of lintFeature(readFileSync(file, 'utf8'), file)) {
      const key = JSON.stringify([file, f.rule]);
      if (ALLOW.some(([a, r]) => a === file && r === f.rule)) used.add(key);
      else problems.push(`${file}:${f.line}: ${f.severity}[${f.rule}]: ${f.message}`);
    }
  }
  for (const [file, rule] of ALLOW) {
    if (!used.has(JSON.stringify([file, rule]))) problems.push(`stale ALLOW entry (${file}, ${rule}) — delete it`);
  }
  expect(problems).toEqual([]);
});
```

A failure lists every finding as `file:line: severity[rule]: message` — the
same line the Rust sibling's guard prints:

```
tests/features/counter.feature:34: warn[no-then]: Scenario "skipped scenarios do not run" has no Then step — it runs code but asserts nothing
```

Every finding fails the test, warnings included. A warning you have decided
to keep goes in `ALLOW`, per file and rule, like the runner's `wip` list; an
entry that stops firing fails the test, so the register only shrinks. Pass
`{ strict: true }` to also reject committed `@skip` and `@only` tags. The
walk is recursive because a foreign executor's layout puts features where it
likes; the Rust sibling reads its `features/` flat, matching its own runner's
discovery.

Findings carry `{ rule, severity, line, message }`:

| Rule | Severity | Fires on |
|---|---|---|
| `dialect` | error | anything the [rejection table](#deliberately-unsupported--and-rejected-loudly) rejects — the exact `GherkinSyntaxError`, as a finding (the parser stops at the first violation, so it arrives alone) |
| `no-scenarios` | error | a `Feature:` header with no scenarios under it — the file enforces nothing and reads as passing. The same parser refusal as `dialect` (and so also always alone), under its own rule name: "add a scenario or delete the file" is a different remedy than "fix this line" |
| `no-then` | warn | a scenario whose steps never resolve to `Then` — runs code, asserts nothing (`And`/`But`/`*` inherit the preceding primary keyword, across a `Background`) |
| `vague-then` | warn | a `Then`-resolved step containing *works · correctly · properly · as expected · handles · appropriate* — words that assert nothing checkable. The finding also names the trap in the fix: rewording the step down to what its binding proves narrows the contract, so either strengthen the binding or record the narrowing as a ruling. |
| `single-row-outline` | warn | a `Scenario Outline` with one `Examples` row — a scenario with extra ceremony, and usually a missing case |
| `near-miss-keyword` | warn | a silently dropped line that was almost certainly meant as syntax: a wrong-case step keyword inside a scenario or `Background` body (`when I add 5`, `GIVEN a counter`), or — anywhere — a construct header that isn't the one exact form the parser recognizes (`scenario: b`, `Scenario : b`, `SCENARIO OUTLINE: b`). Prose trips it too when a Feature description wraps a sentence so that a line begins with a construct word and a colon (`…would pass every contract` / `scenario: the wrong session moved, …`); rewrap the line. |
| `dropped-prose` | warn | any *other* line inside a scenario, outline, or `Background` body that the parser dropped as narrative — and any non-tag, non-comment line *above* the `Feature:` header. The floor under `near-miss-keyword`: no dropped line goes unaccounted. Prose in a body reads like a requirement and enforces nothing; make it a step, or a `#` comment if it's commentary. The `Feature` narrative (below the header) stays exempt — prose is its job |
| `duplicate-title` | error | a `Scenario` or `Scenario Outline` title already used earlier in the file — compared pre-expansion, because two outlines sharing a title expand to **byte-identical** test names (the `[n]` suffix indexes rows within one outline, not across outlines) |
| `unused-column` | warn | an `Examples` column no `<placeholder>` in the outline's title, steps, or step tables ever references — a case someone wrote down that no assertion consumes. Reported at the header row's line |
| `strict-tag` | error (strict only) | a `@skip` or `@only` tag, in strict mode. Reviewed output carries no silent debt or focus: a committed skip hides a scenario from every run with no ledger entry, and focus is a per-run CLI flag. `@todo` is deliberately exempt — the stale-@todo inversion polices it at *run* time, so a committed @todo is honest, visible, self-retiring debt |

Outline findings are reported once per source construct, not once per expanded
row — except a vagueness introduced *by* a placeholder substitution, which is
reported for exactly the rows that produce it.

**Strict mode** is one bit: `lintFeature(text, filename, { strict: true })`
promotes every warning to an error — same rule, same line, same message,
nothing removed or reworded — and adds the strict-only `strict-tag` rule. A
strict-clean file is clean in default mode by construction, and there is no
relaxed mode: strict promotes, nothing demotes. New rules enter the gate only
through the four admission tests of
[`docs/lint-admission.md`](https://github.com/bingh0/gherkin-node-test/blob/v0.13.0-rc.1/docs/lint-admission.md), which also binds the Rust
sibling in lockstep — finding text is kept byte-identical across the two
implementations (where one outline has two faults, each may name another
first), held there by a differential parity corpus.

`near-miss-keyword` is the counterpart to the near-miss *tag* the parser already
rejects outright (`@Skip`, `@Only`). Keywords are exact; anything else on a
step line is narrative, and narrative is ignored without a finding — that is how
the `As a… / I want…` block is skipped, and it cannot change. The no-steps guard
and `no-then` between them catch a dropped step only when it was a scenario's
only step, or its only `Then`. A near miss in a scenario that still has a `Given`
and a `Then` is otherwise invisible. The *step* half of the rule is scoped to
scenario and `Background` bodies, because the `Feature` narrative is prose by
design — and a *correctly* cased step out there is already the `dialect` error
"step before any Scenario or Background".

The *construct* half is not scoped: a lowercase `scenario:` is worse than a
lowercase `when`, because the scenario never exists and its steps silently merge
into the previous scenario — unseeable by the no-steps guard and `no-then`
precisely because there is no scenario to inspect. The trailing colon makes a
construct near miss syntax-shaped wherever it appears, so wrong spacing is
flagged along with wrong case (`Scenario : b`, `ScenarioOutline: b`). `Rule:` is
exempt: the exact form is itself a `dialect` error in this subset, so a near
miss is not a rescue — and `rule: never deploy on Friday` is plausible prose.
The rule reads the narrative lines off the parse (`parseFeature` records what it
drops), so what the linter checks and what the parser drops cannot drift apart.

`duplicate-title` guards the library's *own* prescription. The `@only`
rejection tells you to focus one scenario by title pattern
(`--test-name-pattern` / `-t` / `--filter`) — and a duplicated title breaks
that silently: the pattern matches every copy, and failure reports cannot tell
them apart. So the runner refuses it the same way it refuses `@only`: a
registered failing test, additive — both copies still register and run,
nothing narrows. In practice a duplicate is a copy-paste-edit where the rename
was forgotten; check whether the *body* edit was forgotten too.

`unused-column` is the inverse of the `unknown <placeholder>` dialect error,
and deliberately softer: a leading label column (`| case | … |`) kept for the
human reader is legitimate style, so an unreferenced column warns rather than
errors. Repos where every column must be load-bearing escalate the warn in
their guard test.

Severity is descriptive, not policy. `dialect` is an error because the runner
would refuse the file, and `duplicate-title` because the runner refuses it
too; the remaining lints warn because adopting them on an existing suite needs
a debt register, and that register — the `ALLOW` list in the guard test
above, per file and rule — belongs in the guard test, where it's grep-able
and where a stale entry fails, not hidden in a config file.

**The two-parser rule.** When the linter and the executor are different
parsers, the executor's interpretation of a feature file is the authoritative
one — the linter gates *dialect membership and spec quality*, never meaning.
Keep drafting inside the conservative intersection (no escapes in table cells,
no exotic placeholder tricks) and the two parsers have nothing to disagree
about; pin the version of this package, and the pinned version *is* your
de-facto dialect version.

### The step lint: what `rest-signature` reads

`lintStepDefinitionSource` also sights a rest parameter in a step callback
(`rest-signature`, warn; it blocks no run). The sightings are on rest forms in
a `.define(` statement, in a function type taking a pattern and a callback,
and in a type alias of a function type; the older sighting `(w, ...args) =>`
still fires anywhere in a file, so a plain helper `function f(prefix, ...cols)
{` is sighted too. A spread in a call or an array is not sighted. Sanction a
sighting with `// step-lint: allow rest-signature -- <reason>`; inside a JSDoc
block the marker is a line of the block that begins with ` * `.

The rest-form lint (`rest-signature`) reads a rest parameter in a step callback and in a step callback's type, written in TypeScript or in a JSDoc `@typedef`, `@callback` or wrapper type of a step definer. It does not read: a multi-line signature or type alias a formatter writes, a generic default on a type alias, a callable object type, an interface call signature, a bare `define(` or bracket call whose callback is typed, a typed step function declared apart, a return type that holds parentheses, a wrapper with an optional callback, a leading parameter, a generic callback or the pattern written `string | RegExp`, a bare function type in `@type`, `@param` or `@returns`, the tags `@arg`, `@argument`, `@property` and `@satisfies`, the Closure `function(...)` type, an inline `/** @type {...} */ (x)` cast, a JSDoc type or a tag that spans or shares a line, and a marker written ` * // step-lint:`.

## When *not* to use this

- You want tag-expression filtering, parallel workers, retries, HTML
  living-documentation reports, or attachments → **cucumber-js**. That's a
  platform; this is a file.
- You're on Vitest → not a reason anymore: use
  [`gherkin-node-test/vitest`](#and-under-vitest--via-the-adapter). Reach for
  **vitest-cucumber** instead if you *want* its generated-spec workflow
  (`.feature` → scaffolded `.spec.ts`) rather than step registries. On Jest →
  **jest-cucumber** (jest's `test.todo` rejects a body, so `bindRunner` does
  not fit it — see the adapter section).
- You need the full Gherkin grammar (doc strings, `Rule:`, i18n) →
  **@cucumber/gherkin** is the real parser.

The niche here is exactly: Gherkin on the runtime's built-in runner —
`node:test`, `bun:test`, or Deno — zero dependencies, loud by construction.

## API

| Export | Purpose |
|---|---|
| `runFeatures(dir, definers, { wip, manifest, only, needs, everyNeedMet }?)` | **high-level runner**: discover every `.feature`, scoped registries, guard tests; `wip` takes basenames or `{ feature, scenarios }`; `manifest` opts into the [run manifest](#the-run-manifest); **one call per test file** (a second call is refused loudly); `only` makes it a [shard](#sharding-a-feature-directory-over-vitests-workers) (vitest, with the reporter); `needs` takes the [host needs](#host-needs-a-scenario-this-host-cannot-run) declared with `need()`; `everyNeedMet: true` declares that this host has every need |
| `need(name, explanation, check)` | declare one host need for the tag `@needs:<name>`: a sentence printed beside each scenario this host cannot run, and a check that answers `true` or `false` at once; pass the result in `needs` |
| `parseFeature(text, filename?)` | parse → `{ feature, background, scenarios, outlines }`; throws `GherkinSyntaxError` |
| `lintFeature(text, filename?)` | **linter**: dialect gate + spec lints as `{ rule, severity, line, message }[]` — pure text-in/findings-out, for use under another runner |
| `lintStepDefinitionSource(text, filename?, config?)` | **step-source linter**: the other side of the contract — `unearned-absence` (literal-needle negations, in the spellings it reads) and `rest-signature` sightings, warn-class, sanctioned by a statement-attached `// step-lint: allow <rule> -- <reason>` marker whose staleness is itself sighted; `config.rules` adds `{ pattern, reason }` pairs (all sharing the rule name `custom` — one `allow custom` marker sanctions every config rule on that statement). Scan everything your steps import — the field incident behind this rule came from files outside the lint's roots. It reads code and JSDoc blocks; see [what `rest-signature` reads](#the-step-lint-what-rest-signature-reads). |
| `StepRegistry` | `.define(pattern, fn)` / `.find(text)`; `.steps` is a read-only snapshot; the first lookup closes the registry ([frozen definitions](#frozen-definitions)); optionally generic — [`StepRegistry<W>`](#typed-worlds-typescript-opt-in) types the world |
| `Definer<W>`, `Registry<W>`, `StepFn<W>` *(types)* | the [typed-world](#typed-worlds-typescript-opt-in) seams; also re-exported by the vitest entry |
| `executeSteps(steps, registry, world?)` | run a flat step list against a shared world (installs `world.defer`); every invocation passes the args-consumption check — produced vs declared, defaults refused, rest exempt; it is a lookup, so define every step before the first one |
| `runFeature(parsed, registry)` | register one runner test per scenario (`@skip`/`@todo` mapped; `@only`, duplicate titles, and unconsumed definitions → failing test; unbound → TODO) — the registry is one feature's, so a registry shared across files answers for full consumption in each |
| `runFeatureFile(file, registry)` | read + parse + run a single `.feature` file |
| `gherkin-node-test/vitest/reporter` *(default export)* | the vitest reporter that [sharding](#sharding-a-feature-directory-over-vitests-workers) and the filter guard on vitest need: add it to `reporters` in the vitest config; needs vitest 3.0 or newer |
| `gnt-bun-test` *(command)* | on Bun, runs `bun test` under [the check that places the manifest](#bun-gnt-bun-test-and-the-check-after-the-tests); its arguments go to `bun test` |
| `bindRunner(testFn)` | rebind `runFeature`/`runFeatureFile`/`runFeatures` to a method-form `test` function (`.skip`/`.todo`) — how [`gherkin-node-test/vitest`](#and-under-vitest--via-the-adapter) is built |
| `DataTable` | cucumber-compatible step table: `raw` / `rows` / `hashes` / `rowsHash` / `transpose` |
| `buildSnippet(text)` | paste-ready step definition for an unbound step (body throws) |
| `GherkinSyntaxError` | thrown on unsupported/malformed syntax; carries `.line` |

## Provenance

Extracted from [ccr](https://github.com/bingh0/ccr), where it runs ~15 feature
files / ~180 scenarios as the acceptance layer of a shipping CLI — written and
hardened *by* the agent-driven BDD workflow it advocates, including adversarial
review of its own guards (the closing-pipe check exists because that review
found the naive parser silently dropping a cell). The self-test suite
(`test/harness.test.js`) includes a rejection test for every guard above, a
self-proving `@skip` scenario whose only step throws, and an eval of a
generated snippet proving it's valid JS that matches its own step and fails
until implemented.

MIT © Bing Ho
