docket: 1

# gherkin-node-test and gherkin-cargo-test 0.13.0. Scope 5.6.0, interview opened 2026-11-28.
# Staging record (D1): this folder holds the 0.13.0 docket, fence, ledger, design doc and draft scenarios.
# Seed: prep-0.13/SCOPE-SEED.md on the branch 0.13/prep. Visionary: the owner.

N1 2026-11-28 [I>V] user 5
  need: I need a green run and its manifest to be a full account of what was bound, read and finished, or the run to say what it left out; today nine known ways let a run go green without earning it: a pattern that binds part of a sentence, a pattern whose flags make matching depend on history, a handler that cannot be read, a step defined mid-run, an invisible character in a feature file, an early exit, a failure outside every scenario, a callback the lint cannot see, and a host skip the runner cannot see [I>V]
# Phase 0. The interviewer's second draft, accepted as written ("the vision sentence is good"), restated here in the first person. The first draft was sent back: it did not name the specific false greens. Beneficiary "user" is the agents and people who trust the green, and the consumer whose change gate reads the runner's records. Weight is the interviewer's guess

D1 2026-11-28 [I+V]
  trig: `0.13.0` is released, and work on the version that brings typed step definitions has not started [I+V]
  resp: every feature file of both runners, as it stands at `0.13.0`, is transcribed into the current record (a ruling behind each scenario, the fence and the needs in the current form); the port of those suites to typed step definitions is then measured against that baseline. Until then the `0.13.0` interview keeps its record for the new work only, in a staging folder, and the old scenarios and the old fence stay as they are [I+V]
  sib: none -- a record kept for half the corpus and read as the whole is what this prevents, not a behaviour
  -> fence-deferred record-transcription
  serves: N1
  touches: none
# Phase 0, the record's home. Put as three options (staging folder, straight into features with the debt reported, transcribe first); the owner chose "discuss first", then: "after 0.13 is done and out -> port to current state feature files (0.13 gnt compliant) - prior to starting 0.13 next (or whatever version will have typed step defs) -> and then measure that port to typed step defs". The interviewer drafted the sequence; the owner fixed its timing. Checked: 88 scenarios in 7 files under features/ carry no ruling tag, the fence is OUT-OF-SCOPE.md of 2026-08-02 in numbered form, and no DOCKET.md, USER-NEEDS.md or DESIGN.md exists (ls and grep, 2026-11-28)
# roads not taken: transcribe before scoping 0.13.0 (delays the announced release, and 0.13.0 rewords reviewed sentences, so it would be done twice); the record straight into features/ (the strict check then fails on the old scenarios every time); one catch-all ruling tagged onto every old scenario (passes the check and records nothing true; the interviewer's own exclusion)

D2 2026-11-28 [I>V]
  resp: four actors act on the runners in `0.13.0`: the step author, an agent or person writing step definitions and feature files, for whom a definition or file that would bind wrongly is refused at once in a text naming what is wrong and where; the reader of the verdict, an agent or person who sees green or red or a change gate that reads the manifest, for whom green and the manifest account for everything, or the run is red, or it says what it left out; the host, the runtime and machine, which acts by exiting early, by running work nobody waited for and by lacking what a scenario needs, and on which the same suite gives the same verdict, any difference being declared; and the project that declares a host skip, whose skip and reason are visible in the run and in the manifest [I>V]
  -> boundary
  serves: N1
  touches: none
# Phase 1. The interviewer drew the four from the seed and said so; the owner: "agree with 4 actors"

D3 2026-11-28 [I>V]
  resp: the feature files scoped for `0.13.0` hold only new `0.13.0` scenarios, each in the current form with the tag of the ruling it proves; they are files of their own, named for the behaviour, kept apart from the older scenarios of both runners; no older scenario is copied, moved or retagged, and an older scenario is edited only where `0.13.0` makes its sentence false, each such edit recorded as a sanctioned change; whether the new files merge into the older ones is decided by the transcription D1 defers [I>V]
  -> structural
  serves: N1
  touches: D1
# Phase 1. The owner refused to go on until the shape was agreed in so many words; the interviewer's five-point statement was accepted: "that's exactly what i understood the plan to be. these new scenarios are clearly separate from the 88 old scenarios, a couple of obligatory tweaks of the old scenarios, well documented, and then we port after 0.13 -> which will involve a more complex merge process". Known obligatory edit so far: "The verdict does not depend on the runtime" in honest-run.feature (seed, unit 10)
# roads not taken: each refusal placed inside the older feature file it extends, with no new file (the seed's placement, settled from the record by a reviewer on 2026-11-20 and never ratified; put to the owner and not taken, since it mixes tagged and untagged scenarios in one file before the transcription)

N2 2026-11-28 [I>V] author 5
  need: When the runner refuses something I wrote, I need it to tell me what is wrong and where, so the fix is one line [I>V]
# Phase 1½. The interviewer's draft from the seed's rulings ("naming file, line, column and the character"); accepted as written. The beneficiary is the step author. Weight is the owner's: the draft guessed 4

N3 2026-11-28 [I>V] user 4
  need: I need both runners, on every runtime, to give the same verdict on the same suite, and to declare it where they cannot [I>V]
# Phase 1½. Drafted from the owner's standing rule that every fix is shown on Node, Bun, Deno and vitest; accepted as written. Weight confirmed by the owner

N4 2026-11-28 [I>V] user 5
  need: Where the runner cannot see something, I need its report to be transparent and honest, so an agent can tell the user and fix the tests [I>V]
# Phase 1½. Drafted around the owner's words of 2026-11-20 on detached work ("transparent & honest"); accepted as written. Overlaps the second half of N1 and is kept apart because he ruled on it in his own words. Weight is the owner's: the draft guessed 4

N5 2026-11-28 [I>V] consumer 5
  need: I need to skip scenarios a host cannot run, without hiding the skip from the runner [I>V]
# Phase 1½. Drafted from the seed, unit 9, with no words of the owner's behind it; accepted as written. The beneficiary is a consumer project. Weight is the owner's: the draft guessed 4

N6 2026-11-28 [I+V] maintainer 3
  need: I need gnt and gct to be built without the aBDD toolchain: the aBDD tools are a development dependency, never a build dependency [I+V]
# Phase 1½. The draft read "stand alone: installed, built and tested with nothing but themselves", from the owner's worry that full aBDD "requires the full toolchain and it can't stand alone". His correction: "it's more that they can be built without aBDD chain - so aBDD tools are *dev* dependency and not *build* dependency weight 3". The interviewer's earlier proposal that the docket lint stay out of the test command and CI was not ruled and is not recorded as a ruling

# Phase 1½ boundary question (2026-11-28): "of what you've told me so far, what are you assuming to be true?" The owner: "nothing, continue". Assumptions surfaced this phase: none

D4 2026-11-28 [I>V]
  trig: a step author defines a regex pattern written in the whole-sentence form, which starts with `^`, ends with `$`, keeps any `|` inside a group and has no multi-line flag, or defines an exact string [I>V]
  resp: the runner accepts it, and it binds only a sentence it matches from first character to last [I>V]
  sib: D5
  serves: N1
  touches: none
# Phase 2, unit 1. The owner's ruling of 2026-11-20 (refuse, in both runners; selected from the agent's options), read back from the seed on 2026-11-28 and not reopened. Evidence: prep-0.13/spikes/binding/REPORT.md B1, B5; cost zero on about 5,150 of the owner's definitions and on the consumer's 2,468 (his count, not rerun here)

D5 2026-11-28 [I>V] !
  trig: a step author defines a regex pattern that is not written in the whole-sentence form, for {no `^` at the start | no `$` at the end | a `|` outside every group | the multi-line flag} [I>V]
  resp: both runners refuse it when it is defined and bind nothing; the refusal names the pattern, says it is not written in the whole-sentence form and which part of the form it lacks, shows the accepted form, and says that the pattern may still be a correct one and why it is refused all the same: the check reads how a pattern is written, never what it means [I+V]
  spread: A pattern with <fault> is refused when it is defined
  serves: N1 N2 N4
  touches: D4
# Phase 2, unit 1. The prototype's text told the author of a correct but unusually written pattern that it "does not cover the whole step sentence", which is untrue for that author (7 of 46 correct spellings refused in JavaScript, 10 of 50 in Rust; no loose pattern accepted: spikes/binding/REPORT.md B1). Put as three options after a plain-words briefing the owner asked for. The owner: "A2 - always catch the wrong, if it's a false positive, the message indicates it may be and why"
# roads not taken: keep the prototype's message (a rare author is told something untrue); a smarter check that accepts correct but odd patterns (more code, two accepted styles); the runner tightening the pattern itself, warning only, or leaving it (declined on 2026-11-20)

D6 2026-11-28 [I>V] !
  trig: in the Rust runner a step author defines a pattern whose flag marker, such as the one for ignoring case, comes before the `^` [I>V]
  resp: the runner refuses it as it refuses any pattern that does not start with `^`, and the accepted form it shows has the marker after the `^`; there is one spelling and one rule in both runners [I>V]
  serves: N1 N2 N3
  touches: D4 D5
# Phase 2, unit 1, the seed's open point. Three options after a plain-words briefing (anchor first; either order; marker first). The owner: "R1 - one spelling, one rule. no ambiguity, most folks are using agents that don't care either way". The prototype allowed the marker first (its constant ALLOW_LEADING_FLAGS, spikes/binding/REPORT.md B1); this ruling turns that off
# roads not taken: either order accepted (two spellings of one meaning, an exception in Rust only); marker first required (the rule would read differently in the two runners)

D7 2026-11-28 [I>V]
  trig: a step author defines two whole-sentence patterns of which one is the other plus an ending, and a feature holds a sentence for each [I>V]
  resp: each sentence runs the code of its own definition and the runner reports no collision between the two [I>V]
  sib: none -- a pair wrongly reported as colliding is what this forbids
  serves: N1
  touches: D4
# Phase 2, unit 1. The consumer's ask of 2026-11-26 (he will split 78 optional-group definitions into such pairs; his example: "the pairing fails" and "the pairing fails with the reason X"). It follows from D4; the question was whether the reviewed contract shows it. Three options (a reviewed scenario; unreviewed tests only; nothing). The owner: "S1 - add the reviewed scenario"

D8 2026-11-28 [I>V] !
  trig: in the JavaScript runner a step author defines a regex pattern that carries {the global flag | the sticky flag} [I>V]
  resp: the runner refuses it when it is defined and binds nothing; the refusal names the pattern and the flag, says what the flag would do to the step, and says to remove it [I>V]
  spread: A pattern carrying <flag> is refused when it is defined
  serves: N1 N2
  touches: D4 D5
# Phase 2, unit 2. Settled from the record by a reviewer on 2026-11-20 and shown to the owner as "settled unless you overrule"; put to him on 2026-11-28 as three options after a plain-words briefing (refuse; the runner removes the flag; the runner resets the pattern before each use). The owner: "F1". Evidence: spikes/binding/REPORT.md B2 (today the global flag is green with a handler that receives no arguments; cost zero in 5,150 definitions). The Rust runner has no such flags. The owner asked whether this goes away with Rust's regex in WebAssembly: not in 0.13.0, which keeps JavaScript's engine; later it holds for as long as the old define form takes a JavaScript pattern
# roads not taken: the runner removes the flag itself (it changes what the author wrote without telling them); the runner resets the pattern before each use (hides the problem and keeps accepting a flag that means nothing on a step)

D9 2026-11-28 [I>V]
  trig: the JavaScript runner refuses a definition while a test file is loading, on {Node | Bun | Deno | vitest}, whether or not the file registered a test of its own earlier [I>V]
  resp: the runner raises the error at the point of the fault and also registers a failing test of its own, so the run is red and the file does not load past the refused definition [I>V]
  sib: none -- a refusal swallowed into a green run is what this forbids
  spread: A refused definition makes the run red on <runtime>
  serves: N1 N3
  touches: D5 D8
# Phase 2, applies to every refusal at definition. Settled from the record by a reviewer on 2026-11-20 after the prototype corrected the ruling sheet: on Deno an error raised by a definer is swallowed (exit 0, no output) when the file registered a test earlier (spikes/binding/REPORT.md B2, "Deno proof"; both together proven red on all four lanes). Put to the owner as three options after a plain-words briefing. The owner: "G1 - red everywhere, stops at the fault"
# roads not taken: raise the error only and document the Deno gap (one runtime can still go green); register the failing test only (the file keeps loading past a refused definition)

D10 2026-11-28 [I>V]
  trig: in the JavaScript runner a step author defines a step whose handler is a plain function, including one whose source merely mentions the text a native function prints in a comment or a string [I>V]
  resp: the runner accepts the definition, and the guard that checks a handler takes what its sentence produces checks this handler like any other [I>V]
  sib: D11
  serves: N1
  touches: none
# Phase 2, unit 3. The seed's "also fixed, not in question": today a comment or string containing `[native code]` switches the guard off (spikes/binding/REPORT.md B3 (a): red on all four lanes with the fix, where Node, Deno and vitest are green today). Said to the owner in the briefing as fixed either way; he raised nothing against it

D11 2026-11-28 [I>V] !
  trig: in the JavaScript runner a step author defines a step whose handler has parameters the runner cannot read: a bound function, a Proxy or a native function [I>V]
  resp: the runner refuses it when it is defined and binds nothing; the refusal names the pattern, says the handler's parameters cannot be read and that the guard therefore cannot check what it takes, and says to pass a plain function [I>V]
  serves: N1 N2
  touches: D9 D10
# Phase 2, unit 3. The owner's ruling of 2026-11-20 (refuse; selected), read back and not reopened. It REVERSES a recorded design of August 2026 that has no docket entry to point at: "an unreadable source (native or bound functions) fails open rather than guessing" (docs/lint-admission.md, the args-consumption entry, lines 228 to 230). Timing put as two options after a plain-words briefing. The owner: "H1 - refuse at definition, same as the others". The prototype refused when the step runs (spikes/binding/REPORT.md B3 (b)); refusal at definition is not built or timed. Cost: zero native-form handlers in 5,150 definitions
# roads not taken: refuse when the step runs (the author hears later and only for steps that run; a rarely used step carries the bypass unseen); keep failing open (the August design)

D12 2026-11-28 [I>V]
  trig: in the JavaScript runner a step's handler carries a description of its own that shows parameters its real source does not have [I>V]
  resp: the runner reads the handler's real source, which a function cannot replace, and the handler is accepted or refused as its real parameters deserve [I>V]
  sib: none -- a guard passed by a false description is what this forbids
  serves: N1
  touches: D10 D11
# Phase 2, unit 3, the seed's second open point. Two options after a plain-words briefing (read the real source; keep trusting the function's own description). The owner: "L1 - read the real source". Evidence: spikes/binding/REPORT.md b3c (a handler with a lying own `toString` is green today and red with the fix, 2 lines; zero such handlers in 5,150 definitions)
# roads not taken: keep trusting the function's own description (the cheapest way round the guard stays open and unseen)

D13 2026-11-28 [I>V]
  trig: in the JavaScript runner every step is defined before the runner first looks up a sentence [I>V]
  resp: the set of definitions the runner checked is the set that runs: each sentence runs the code of a definition that was part of the check [I>V]
  sib: D14
  serves: N1
  touches: D4
# Phase 2, unit 4. The wanted side of D14, drafted by the interviewer from the briefing the owner answered

D14 2026-11-28 [I>V] !
  trig: in the JavaScript runner a step is defined after the runner has looked up any sentence: by a step's own code during a run, or by a hand-built tool between two runs of its own [I>V]
  resp: the runner refuses the definition, saying that the set of definitions is frozen once matching has started and that every step is defined before the first scenario runs; the definitions already checked are unchanged [I>V]
  serves: N1 N2
  touches: D9 D13
# Phase 2, unit 4. Settled from the record by a reviewer on 2026-11-20 and shown to the owner as "settled unless you overrule"; the consumer agrees (2026-11-26). Put on 2026-11-28 as three options after a plain-words briefing (frozen from the first lookup; frozen only while a run is in progress; no freeze). The owner: "M1 - frozen from the first lookup, one rule". This answers both of the seed's open points: a bare lookup counts, and a registry may not grow between two low-level runs. Evidence: spikes/binding/REPORT.md B4 (today a rival definition added mid-run takes over a sentence, green on all four lanes; zero consumers define late; the README does not forbid growth between two `executeSteps` runs, so this is a change for a low-level user). The Rust runner cannot do this
# roads not taken: frozen only while a run is in progress (needs "between runs" defined, and late definitions re-checked, which nothing does); no freeze

D15 2026-11-28 [I>V]
  trig: a feature file holds none of the refused invisible characters, or holds a single byte-order mark as its very first character [I>V]
  resp: both runners read the file, skip the leading mark, and give the same steps, titles and cells from it [I>V]
  sib: D16
  serves: N1 N3
  touches: none
# Phase 2, unit 5. The wanted side of D16, from the owner's ruling of 2026-11-20 (skip one byte-order mark at the very start)

D16 2026-11-28 [I>V] !
  trig: a feature file holds {`U+2028` | `U+2029` | a carriage return not followed by a line feed | `U+0085` | `U+FEFF` away from the start} anywhere: in a step, a title, a tag line, a table cell, a comment line, as the last character of the file, or as a second byte-order mark after the first [I>V]
  resp: both runners refuse the file in the same words, naming the file, the line, the column and the character, and run nothing from it [I>V]
  spread: A feature file holding <character> is refused
  serves: N1 N2 N3
  touches: D15
# Phase 2, unit 5. The owner's ruling of 2026-11-20 (refuse the five anywhere; selected), read back and not reopened. The corner cases put on 2026-11-28 as three options after a plain-words briefing (no exceptions; comments exempt; all three corners tolerated). The owner: "P1 - invisible characters are inherently dangerous; one looks no further than python or R or shell scripts to see what damage then can wreak". Evidence: spikes/characters/REPORT.md (both runners agree on 115 of 115 new cases with identical text; the reference Cucumber parser silently drops a step in some positions; none of 175 real feature files is refused). Follows: gct's "accepted asymmetry" note of 2026-07-23 becomes false and is removed
# roads not taken: comments exempt (an exception, and line numbers can still drift between tools); all three corners tolerated; trimming a shared list of characters without refusing, and a JavaScript-only change (the prototype's options 2 and 3, declined on 2026-11-20)

D17 2026-11-28 [I>V]
  trig: every scenario of a run reaches its end and the process then ends by itself [I>V]
  resp: the result the process reports to the system is the verdict of the run: success only when every scenario that ran passed [I>V]
  sib: D18
  serves: N1
  touches: none
# Phase 2, unit 6. The wanted side of D18, drafted by the interviewer from the briefing the owner answered

D18 2026-11-28 [I>V] !
  trig: something ends the process with a success code while a scenario is running, or ends it with a success code after a scenario has failed [I>V]
  resp: the run is red in both runners and one line says the process ended early; the JavaScript runner names the scenario that was running; the Rust runner, which runs several scenarios at once, names every scenario that was running, and that difference is a row in its table of differences; a process that ends with a failure code keeps that code [I>V]
  serves: N1 N2 N3 N4
  touches: D17
# Phase 2, unit 6. The owner's ruling of 2026-11-20 (both runners fix it; the Rust runner by running itself as a supervised copy, no unsafe code and no new dependency; selected), read back and not reopened. What the Rust runner names was put on 2026-11-28 as three options after a plain-words briefing (name all that were running; run one at a time; name none). The owner: "E1". He asked whether the JavaScript runner can run in parallel too: it does, across test files, each in a process of its own, and inside one process scenarios run one at a time, so an early exit there has exactly one scenario to name. Evidence: spikes/verdict/REPORT.md V1 (red on Node, Bun, Deno; vitest already red) and V4 (supervisor: exit 0 with no finished token gives 101; code 3 passes through)
# roads not taken: the Rust runner runs one scenario at a time (every Rust suite slower for a rare message); the Rust runner names none; an exit handler written with unsafe code (it cannot read the exit code, so code 3 would become 101; declined on 2026-11-20)

D19 2026-11-28 [I>V]
  resp: two limits of the early-exit rule are stated in both READMEs and not fixed: code that runs later than the runner's own check and resets the result to success still wins; and the scenario named is the one running when the process ended, which may not be the one that started the work [I>V]
  -> fence-declined early-exit-limits
  serves: N4
  touches: D18
# Phase 2, unit 6. The owner's ruling of 2026-11-20 ("limits to state, not fix"), read back. Evidence: spikes/verdict/REPORT.md V1, "Honest boundary" (a listener registered after the runner's that resets the code is green on Node, Bun and Deno; `process.exitCode` cannot be locked)

D20 2026-11-28 [I>V]
  trig: the Rust runner's supervised copy is killed or interrupted from outside before it finished: an interrupt from the keyboard, a kill by a job that timed out, or the system ending it [I>V]
  resp: the supervising program reports the run as red, on every operating system alike [I>V]
  sib: none -- a half-finished run reported as a success is what this forbids
  serves: N1 N3
  touches: D18
# Phase 2, unit 6, the seed's second open point. Two options after a plain-words briefing (red; pass on whatever the system reported for the copy). The owner: "K1 - a killed run is red". The JavaScript runner has nothing to decide: a killed process reports nothing and the system records a failure. Evidence: spikes/verdict/REPORT.md V4 ("a signal-killed child is red (my choice)")
# roads not taken: pass on what the system reported (the result would differ between operating systems)

D21 2026-11-28 [I>V]
  trig: a run is refused or broken while an older run manifest is on disk [I>V]
  resp: the runner leaves the older manifest exactly as it is; no run ever deletes a manifest [I>V]
  sib: none -- a reader losing the last full account is what this forbids
  serves: N1 N4
  touches: none
# Phase 2, unit 7. The owner's ruling of 2026-11-20 ("a refused or broken run never deletes an older manifest"; selected), read back on 2026-11-28 with no question. The prototype removed a stale file (spikes/verdict/REPORT.md V2 (b), V3); this ruling forbids that

D22 2026-11-28 [I>V]
  trig: a test file ends while timers that a step started are still pending [I>V]
  resp: the runner does not wait for them; it prints one report line at the end of that test file saying that timers a step started are still pending and that their failures cannot be seen; the README documents the behaviour and gives one line of general mitigation [I>V]
  sib: none -- a silent end that hides unfinished work is what this forbids
  serves: N4
  touches: none
# Phase 2, unit 7. The owner's ruling of 2026-11-20, in his words: the report is "transparent & honest"; an agent can then tell the user and, per project, rewrite tests or add a timing guard. Read back on 2026-11-28 with no question. Evidence: spikes/verdict/REPORT.md V2 (c) (a wait with a cap risks a false red under a short hook timeout on Bun; promises with no timer behind them, intervals and immediates cannot be seen at all)
# roads not taken: wait at the end of a test file for pending work, with a cap (declined on 2026-11-20)

D23 2026-11-28 [I>V]
  resp: the Rust runner installs no panic hook; its README says that a panic on a thread no scenario waited for is not seen by the runner, and names scoped threads, or joining a thread and unwrapping its result, as the fix [I>V]
  -> fence-declined rust-panic-hook
  serves: N4
  touches: D22
# Phase 2, unit 7. The owner's ruling of 2026-11-20, in words ("no panic hook; document, and name std::thread::scope"), read back on 2026-11-28 with no question. Evidence: spikes/verdict/REPORT.md V4 (a hook gives two false reds, for an expected panic in a joined thread and for a thread that catches its own panic, and is lost when a consumer replaces it)

D24 2026-11-28 [I>V]
  resp: both READMEs carry one shared sentence on the edge of the verdict: the verdict covers what a step returned or awaited, and the process's exit; it does not cover work the step detached [I>V]
  -> structural
  serves: N3 N4
  touches: D18 D22 D23
# Phase 2, unit 7. From the seed ("the shared sentence both READMEs need"), read back on 2026-11-28 with no question. The consumer accepts the sentence as written and withdraws "work the handler started is awaited" for detached work (2026-11-26)

D25 2026-11-29 [I>V]
  trig: a run sees a failure that belongs to no scenario, on a runtime that lets the runner see it: Node, Deno, or vitest with its reporter [I>V]
  resp: the runner writes no manifest for that run and prints one line saying the manifest was withheld and why; a reader finds a truthful manifest or none [I>V]
  sib: none -- a clean account of a red run is what this forbids
  serves: N1 N4
  touches: D21
# Phase 2, unit 7. Settled from the record by a reviewer on 2026-11-20 and shown to the owner as "settled unless you overrule"; the consumer's ask of 2026-11-26 is that a manifest never gives a clean account of a red run, and he takes withholding or a manifest with no passed rows. Put on 2026-11-28 and 29 as options after a plain-words briefing (withhold; withhold plus a Bun experiment; a manifest with no passed rows; correct the running scenario's row). The owner did not pick a letter: he proposed a plan for Bun that builds on withholding and asked "are you agreeable with that plan?"; the interviewer reads that as taking the withholding and says so here. Evidence: spikes/verdict/REPORT.md V2 (b). Bun is not covered by this entry: its ruling follows
# roads not taken: a manifest with no passed rows (a new kind of manifest every reader must learn); the running scenario's row corrected (it blames whichever scenario was running, so the corrected row can be false)

D26 2026-11-29 [I>V]
  trig: a run on Bun meets a failure that belongs to no scenario [I>V]
  resp: the runner on Bun cannot see such a failure from inside the process, and the README says so beside the other differences between runtimes; before the build one small experiment tests whether a scenario that Bun cut off, started and never finished, is a reliable sign; if it is, the runner on Bun withholds the manifest on that sign and the README says which cases remain unseen; if it is not, the declared gap stands [I>V]
  sib: none -- a gap that is known and not declared is what this forbids
  serves: N3 N4
  touches: D21 D25
# Phase 2, unit 7. The owner asked whether Bun can be made to give visibility. Probe on Bun 1.4.4, 2026-11-29 (a scratch test file): the uncaught-error, unhandled-rejection and global error hooks saw nothing, the exit and before-exit hooks did not run at the natural end of `bun test`, an end-of-file hook saw no result; Bun itself turned the run red and failed and cut off the test that was running. The owner's plan, in his words: "we have precedent of using an external reporter in the case of vitest, we could do the same for bun - either by checking the cut-off scenario if it reliably occurs, or by checking bun's report file, or both. i'm ok with complete honesty and transparency - in the absence of a reporter, gnt runner cannot ascertain failures under bun, and if a reporter is then built, that manifest integrity was verified by external reporter". Then, to the four options: "w1b". NOT RULED: where the statement lives when no check ran (printed by the run only; in the manifest; or no manifest on Bun without a check), put as T1, T2, T3 and parked until the experiment reports; and Bun's report file as a second check, which would run after the tests and must not collide with D21. Unreconciled: the prototype reports Bun writing a manifest with `passed` in one cell (spikes/verdict/REPORT.md V2 (b), B1)

D27 2026-11-29 [V]
  trig: the runner cannot establish that the manifest of a run is correct and true, as on Bun where nothing has verified it [V]
  resp: no manifest is written, named or placed in its real location unless it is in fact correct and true; a temporary manifest pending outside verification is fine; detection inside Bun itself, if it is reliable, is preferred because it is simpler [V]
  sib: none -- a manifest in its real place that may be untrue is what this forbids
  serves: N1 N4
  touches: D21 D25 D26
# Phase 2, unit 7. This rules the question D26 parked. The owner, 2026-11-29: "going back to T, my preference is to not have an actual manifest written or named or placed in the right location unless it is, in fact, correct & true. therefore, a temporary manifest or something like that pending external verification is fine. i agree, simple is good, if we can reliable use bun to detect, that's preferred". It also settles the collision with D21: a manifest that was never put in place needs no deleting
# roads not taken: the statement printed by the run only, the manifest unchanged (T1: a reader holding only the file cannot tell); the manifest itself says whether it was verified (T2: a format change, and the file differs by runtime)

D28 2026-11-29 [I>V] amends D25
  trig: a run sees a failure that did not come through a step, whether it lands while a scenario is still running or outside every scenario, on a runtime that lets the runner see it: Node, Deno, or vitest with its reporter [I>V]
  resp: the runner writes no manifest for that run and prints one line saying the manifest was withheld and why; no row is guessed, and a reader finds a truthful manifest or none [I>V]
  sib: none -- a clean account of a red run is what this forbids
  serves: N1 N4
  touches: D21 D25 D27
# Phase 2, unit 7, the seed's unruled item, raised by the consumer on 2026-11-26: a failure the runtime pinned on the right scenario while the manifest row says `passed` (specimen: a manifest of three rows, all `passed`, from a red run). The runner cannot tell this case from the one where an earlier scenario started the work. Three options after a plain-words briefing (withhold; mark the running scenario's row failed; leave it and document). The owner: "x1". Restates D25 in full with the wider trigger
# roads not taken: mark the running scenario's row failed (in the neighbouring case it marks an innocent scenario); leave the row as passed and document it as outside the verdict (the runtime did see the failure and did name the scenario)

D29 2026-11-29 [I>V]
  trig: on Deno a timer that a step set fires while a later scenario is running, and its code fails [I>V]
  resp: the run is red on Deno as it is on Node, Bun and vitest, and one line says a failure outside every scenario was seen while the named scenario ran [I>V]
  sib: none -- one runtime green where three are red is what this forbids
  serves: N1 N3
  touches: D28
# Phase 2, unit 7. Settled from the record by a reviewer on 2026-11-20 and shown to the owner as "settled unless you overrule". Put on 2026-11-29 as two options after a plain-words briefing (the runner makes Deno red; leave it and document). The owner: "Y1 - four runtimes, one verdict". Evidence: spikes/verdict/REPORT.md V2 (a) (exit 1 where it was 0; about 10 lines; Node, Bun and vitest unchanged). Under D28 the manifest of such a run is withheld

D30 2026-11-29 [I>V]
  trig: on vitest with its retry setting on, a scenario fails and vitest runs it a second time [I>V]
  resp: the run is refused and red as today, and it leaves no manifest: on vitest the runner writes the manifest only at the end of the test file, after any retries; a suite with the setting on that never needed a retry still gets its manifest [I>V]
  sib: none -- a manifest left by a run the runner refused is what this forbids
  serves: N1
  touches: D21 D27
# Phase 2, unit 7. Settled from the record by a reviewer on 2026-11-20 and shown to the owner as "settled unless you overrule". Put on 2026-11-29 as two options after a plain-words briefing (wait for the end of the file; leave it). The owner: "z1". Evidence: spikes/verdict/REPORT.md V3 (reproduced when the retried scenario is the last of its file; the retry setting cannot be read when tests are registered; deferring the write on the other lanes broke the runner's own manifest tests, so they are unchanged)

D31 2026-11-29 [I>V]
  trig: on Deno a step starts a worker whose code fails, and nothing in the step listens for that failure [I>V]
  resp: the runner on Deno does not see it, where Node, Bun and vitest turn the run red, and the README says so beside the sentence on where the verdict ends; before the build one small experiment, alongside the one for Bun, looks for a way to see it; if one is found Deno turns red like the others and the README line is dropped; if not, the declared gap stands [I>V]
  sib: none -- a gap that is known and not declared is what this forbids
  serves: N3 N4
  touches: D24 D26 D29
# Phase 2, unit 7, the seed's open point. Three options after a plain-words briefing (declare the gap; declare it and run one small experiment; hold the release until fixed). The owner: "v2". Evidence: the interviewer's probe of 2026-11-20 (a step starts a worker that throws after 50 ms while a second scenario runs: red on Node, Bun and vitest, green on Deno; the listener of D29 does not catch it; with an error listener attached by the step it is green on Node and Bun too, which is the author handling it). The 0.12.1 notes say the Deno worker case is not promised
# roads not taken: declare the gap with no experiment; hold 0.13.0 until it is fixed (no fix is known)

D32 2026-11-29 [I>V] !
  trig: a name filter matches only a scenario that has no step code and is listed in no debt register, so nothing runs [I>V]
  resp: the run is red as today and the message gives the true reason: the matched scenario has no step code and is in no register; it no longer says the filter matched only scenarios held in the register [I>V]
  serves: N2
  touches: none
# Phase 2, unit 7, the seed's open point (a wording fault in every lane). Three options after a plain-words briefing (true reason with a reviewed scenario; wording fixed with an ordinary test only; leave it). The owner: "q1". Evidence: index.js line 2244, "matched no runnable scenario, only wip-held ones" (grep, 2026-11-29)

D33 2026-11-29 [I>V]
  trig: the step lint reads step code in which a callback or a wrapper type takes whatever arrives in the rest form, written with type annotations, without the world parameter, or destructured [I>V]
  resp: the lint sights it by default as it sights the plain spelling: each finding names the rule, the line and the marker that would sanction it, and a marker with a reason sanctions the use; the lint stays advisory and blocks no run [I>V]
  sib: none -- a way round the guard that the lint cannot see is what this forbids
  serves: N1 N4
  touches: D10
# Phase 2, unit 8. Settled from the record by a reviewer on 2026-11-20 and shown to the owner as "settled unless you overrule". Put on 2026-11-29 as three options after a plain-words briefing (widen, on by default; widen, off unless switched on; do not widen). The owner: "u1". Built on the branch 0.13/lint-rest (15eaa69, 479ad63; needs a rebase). The one unit with a measured cost: 48 findings on treecontext-mcp's guard files (37 step callbacks, 11 wrapper types), whose guard test requires zero; that project has been told. Not measured: the consumer's suites (he reports a `defineTable` wrapper in rest form covering 20 table steps). A widened rule goes through docs/lint-admission.md
# roads not taken: widened but off unless a project switches it on (the projects that need it will not know to); not widened

D34 2026-11-29 [I>V]
  trig: the guard refuses a step because its handler does not take what its sentence produces, or defaults a parameter [I>V]
  resp: the refusal names only fixes that resolve the mismatch: take the value plainly, or make that part of the pattern produce no value; it no longer offers the rest form as a remedy; the rest form stays legal for wrapper code and stays documented in the README [I>V]
  sib: none -- a refusal that recommends the way round itself is what this forbids
  serves: N2
  touches: D11 D33
# Phase 2, unit 8, the seed's "worth raising". Three options after a plain-words briefing (stop recommending the rest form; keep it and add that the lint will flag it; leave the message). The owner: "j1". Evidence: index.js lines 1440 to 1455, two refusal texts ending "or take rest (w, ...args)" and "or declare rest (w, ...args)" (read 2026-11-29)

D35 2026-11-29 [I+V]
  trig: a scenario cannot run on some hosts, and its feature file carries a tag on it naming what the scenario needs of a host; the project declares each such need once, with the check that decides whether this host has it [I+V]
  resp: the runner knows from the tag and the declaration, and from nothing else, which scenarios this host cannot run and what they lack; the need's name is the reason a reader sees; nothing is declared twice [I+V]
  sib: D36
  serves: N5 N1
  touches: none
# Phase 2, unit 9 (declared host skips; the owner ruled on 2026-11-20 that it is scoped for 0.13.0, nothing designed). First decision: where the skip is declared. Three options after a plain-words briefing (a tag in the feature file; a setting in the test file; both, per scenario, the interviewer's recommendation). The owner challenged the double declaration: "why is the double declaration, other than being tedious and requiring agreement, 'each doing one job'". The interviewer withdrew its recommendation and put a fourth: the scenario names what it needs, the project says once per need what this host has. The owner: "s4, you see this is much clearer and there's one source of truth". Real shapes read: treecontext-mcp skips by operating system, by not being Linux, by running as administrator, and by a probe for a sandbox tool (grep of its tests, 2026-11-29). To the parser the tag is an ordinary tag, as a ruling-id tag is; the old fence's item 7 (dialect widening declined, 2026-08-02) is about grammar and is not touched, in the interviewer's reading
# roads not taken: a tag only, naming a fixed thing such as an operating system (no condition that code computes); the test file only (invisible to a reader of the feature file); both, with each scenario named in the test file too (named twice, two lists to keep in step)

D36 2026-11-29 [I>V] !
  trig: a feature file's tag names a need the project has not declared, or the project declares a need that no scenario's tag names [I>V]
  resp: the run is red and the message names the need and which side is missing [I>V]
  serves: N5 N2
  touches: D35
# Phase 2, unit 9. Stated in the fourth option the owner took: "a requirement used in a feature file must be declared, and a declared one must be used"

D37 2026-11-29 [I>V]
  trig: a full run ends on a host that lacks what some scenarios need [I>V]
  resp: the manifest is written, and the row of each such scenario carries a status of its own meaning that this host could not run it, distinct from the status of a scenario tagged to be skipped; the row keeps its three fields and the reason is the need named in the feature file's tag; manifests therefore differ between hosts that differ in what they have, the README says so in place of its promise of the same bytes on every operating system, and a project commits the manifest of the host that runs the most [I>V]
  sib: D39
  serves: N5 N1 N4
  touches: D27 D35
# Phase 2, unit 9, second decision. Three options after a plain-words briefing (a new status value, three fields kept; a fourth field with the need's name; a host that skipped anything writes no manifest). The owner: "a1". Checked: the README's manifest contract says rows are file, title and status "and nothing else", that a new status value does not bump the format's version, and that "the same run writes the same bytes on Node, Bun, Deno, vitest, and every OS" (README lines 296 to 320); the reviewed scenario "the bytes do not depend on the runtime" in run-manifest.feature speaks of runtimes on one host and still holds. The name of the status is not ruled
# roads not taken: a fourth field in every row (a change of row shape, which the format treats as a version change; the old fence declined fields added for convenience); no manifest from a host that skipped anything (a project with needs split across hosts would never get one)

D38 2026-11-29 [I>V]
  trig: a scenario's tag names a need this host lacks [I>V]
  resp: the scenario is not run on this host, but every one of its sentences must still have step code behind it here and that step code counts as used, exactly as for a scenario tagged to be skipped; a sentence with no step code is a failure on every host [I>V]
  sib: none -- a scenario left to rot on the hosts that skip it is what this forbids
  serves: N5 N1
  touches: D35 D36
# Phase 2, unit 9, third decision. Two options after a plain-words briefing (bind on every host, the rule of the ordinary skip; no step code needed where the scenario cannot run). The owner: "b1". The existing rule is held by reviewed scenarios: "a skipped scenario's steps must still bind" and "a skipped scenario still consumes its definitions" (features/binding-ratchet.feature lines 48 and 71). Consequence for a project: step code must load on every host, so anything host-specific sits inside the step
# roads not taken: no step code needed on a host that cannot run the scenario (a second skip rule, and declaring a need would switch off the binding check)

D39 2026-11-29 [I>V] !
  trig: a scenario ends a run with no result because the test file itself skipped it, and no tag on it names a need [I>V]
  resp: the run is red, naming the scenario and saying to declare what it needs of a host; the note-and-no-manifest exception of `0.12.1` for a wrapper skip is gone, so there is one way to skip a scenario on a host [I>V]
  serves: N1 N5 N2
  touches: D35 D37
# Phase 2, unit 9, fourth decision. Three options after a plain-words briefing (remove the exception in 0.13.0; keep it one more release with a warning; keep it for good). The owner: "c1". The exception is README lines 603 to 626, "the one place where a green run stands without a full account" (read 2026-11-29). Cost: a project that wraps the test function today, treecontext-mcp among them, converts when it upgrades
# roads not taken: the exception kept one more release with a warning (two ways to green for a release); the exception kept for good

D40 2026-11-29 [I>V]
  trig: a feature file carrying a tag that names a host need is run by the Rust runner [I>V]
  resp: the Rust runner does in `0.13.0` what the JavaScript runner does: the same tag, each need declared once with its check, step code in place on every host, the same manifest status and the same messages; the tag has one meaning in both runners [I>V]
  sib: none -- a tag one runner obeys and the other ignores is what this forbids
  serves: N3 N5
  touches: D35 D36 D37 D38
# Phase 2, unit 9, fifth decision. Three options after a plain-words briefing (the same in 0.13.0; later, refusing the tag until then; ignore the tag and record the difference). The owner: "g1". This lengthens the Rust runner's list for 0.13.0 beyond the seed's (units 1, 5, 6 and documentation). The Rust runner has no wrapper-skip exception to remove (its README has none: grep, 2026-11-29)
# roads not taken: the Rust runner follows later and refuses the tag until then; the Rust runner ignores the tag and records the difference

D41 2026-11-29 [I>V]
  trig: the project declares a host need together with one sentence explaining it, and a scenario whose tag names that need is not run on this host [I>V]
  resp: the run reports the scenario by name as not run on this host and prints the need and its explanation beside it; the explanation is written once per need, never once per scenario [I>V]
  sib: D42
  serves: N5 N4
  touches: D35 D37
# Phase 2, unit 9, sixth decision. Three options after a plain-words briefing (the need's name is the whole reason; one required sentence per need, printed beside the skip; an optional explanation). The owner: "n2". The interviewer said in the briefing that the check is crude: it cannot judge whether the sentence is true, only that someone wrote one. Precedent: the step lint, where a marker without a reason sanctions nothing

D42 2026-11-29 [I>V] !
  trig: the project declares a host need with no explanation, or with an explanation of a single word [I>V]
  resp: the runner refuses the declaration, naming the need and saying that it must be explained in a sentence [I>V]
  serves: N5 N2
  touches: D41
# Phase 2, unit 9, sixth decision, the refusal side of D41

D43 2026-11-29 [I>V]
  trig: one suite of feature files and step code is run under Node, Bun, Deno and vitest [I>V]
  resp: every runtime reports the same verdict for every scenario for what its steps returned or awaited; beyond that edge the README lists each known difference between runtimes by name [I>V]
  sib: none -- a reviewed promise wider than what the runners deliver is what this forbids
  serves: N3 N4
  touches: D3 D22 D24 D26 D31
# Phase 2, unit 10. A sanctioned change to an older reviewed scenario, the first obligatory edit under D3: features/honest-run.feature, "the verdict does not depend on the runtime", whose Then reads "every runtime reports the same verdict for every scenario" (lines 144 to 147, read 2026-11-29). Direction: rewords, a narrowing. Three options after a plain-words briefing (narrow the sentence to the edge of D24; keep it and treat every difference as a defect; remove the scenario). The owner: "o1"
# roads not taken: keep the sentence as it is (false while any gap remains, and two gaps have no known fix); remove the scenario (the promise that does hold leaves the contract too)

D44 2026-11-29 [I>V]
  resp: the Rust runner's README is corrected in two places: its sentence that there is "nothing to refuse" about a dropped data table is replaced by the wording drafted in the preparation report, and its note of `2026-07-23` accepting a difference between the runners on invisible characters is removed [I>V]
  -> structural
  serves: N3 N4
  touches: D16
# Phase 2, unit 10, the seed's documentation corrections, read back on 2026-11-29 with no question. Evidence: prep-0.13/REPORT.md item 6 (the corrected wording); the seed gives the false sentence at gct README line 772, and the README has moved since (the args-consumption row of the deviations table, read 2026-11-29)

D45 2026-11-29 [I>V]
  resp: every refusal of `0.13.0` arrives as a refusal from the first day; none is a warning first [I>V]
  -> structural
  serves: N1
  touches: D5 D8 D11 D14 D16 D39
# Process item from the seed. Settled from the record by a reviewer on 2026-11-20 and shown to the owner as "settled unless you overrule". Put on 2026-11-29 as two options after a plain-words briefing (errors from the first day; warnings in 0.13.0 and errors in the release after). The owner: "r1". Measured cost: zero on about 5,150 of the owner's definitions and 175 feature files and on the consumer's 2,468 definitions (his count), except tests that do the thing on purpose, the 48 advisory lint findings of D33 and the wrapper skips of D39
# roads not taken: warnings first (every false green stays open another release, and the release would not do what its notes announced)

D46 2026-11-29 [I>V]
  resp: `0.13.0` is one release of both runners together; the Rust runner takes the whole-sentence rule, the invisible characters, the early exit, host needs and the documentation, and the JavaScript runner takes those and the rest [I>V]
  -> structural
  serves: N3
  touches: D40
# Process item from the seed ("one 0.13.0 for both runners; gct carries a shorter list"), settled from the record by a reviewer on 2026-11-20; read back on 2026-11-29 with no question, with host needs added to the Rust list by D40

D47 2026-11-29 [I>V]
  resp: a release candidate of both runners is published before `0.13.0`; the owner's projects upgrade to it and the consumer is invited to try it on his suites; what it breaks is fixed before the real release [I>V]
  -> structural
  serves: N1 N3
  touches: D45 D46
# Process item from the seed ("a release candidate before 0.13.0 has been suggested and not ruled"). Three options after a plain-words briefing (a release candidate first; no candidate, a trial on scratch copies of the owner's projects as for 0.12.1; publish directly). The owner: "t1". The consumer's suites have never been run against any of this (his counts of 2026-11-26 came from his own scripts)
# roads not taken: a trial on scratch copies only (it never touches the consumer's suites); publish directly

# Phase 2 closed 2026-11-29: units 1 to 10 and the three process items are ruled (D4 to D47). Phase 3, coverage forcing, opens

D48 2026-11-29 [I>V] !
  trig: every scenario of a run is one this host cannot run, so no scenario runs; or a name filter matches only such scenarios [I>V]
  resp: the run is red, as it is when a filter runs nothing, and the message names the needs this host lacks; a run in which nothing ran is never green [I>V]
  serves: N1 N5
  touches: D35 D37 D41
# Phase 3, host needs, first edge. Two options after a plain-words briefing (red, the rule of the empty filter; green with a prominent line). The owner: "e1". The existing rule: a filter under which no scenario ran fails the run (both READMEs). Cost: a project does not point the runner at a suite on a host that can run none of it
# roads not taken: green with a line saying no scenario ran on this host (an agent reading only the colour sees green, and a check that is wrong on every host goes unnoticed)

# Bound scenarios touched by the rulings so far (grep of features/ and features/vitest/, 2026-11-29): features/honest-run.feature "the verdict does not depend on the runtime" (reworded, D43); features/vitest/sharding.feature "scenarios the test file itself skips leave the manifest unwritten, and the run says so" (its verdict flips from green to red, D39). Not touched: sharding "a shard whose own checks are skipped is red"; sharding "a name filter that reaches only wip-held scenarios is red and says so" (D32 is the unbound case); step-lint "a rest-form signature is sighted, not refused"; args-consumption "a rest-form definition consumes whatever arrives"; run-manifest "the bytes do not depend on the runtime"

D49 2026-11-29 [I>V]
  trig: a tag naming a host need sits on a feature, on a scenario outline, or beside other need tags on one scenario [I>V]
  resp: on a feature it applies to every scenario in the file and on an outline to every row, as tags do today; a scenario naming several needs is not run when the host lacks any of them, and the run names each need it lacks [I>V]
  sib: none -- a need tag that reaches fewer scenarios than its place says is what this forbids
  serves: N5
  touches: D35 D41
# Phase 3, host needs. Read in by the interviewer as following from D35, D41 and the existing rule that a feature's tags apply to all its scenarios; shown to the owner on 2026-11-29 as a consequence, not asked as a choice

D50 2026-11-29 [I>V]
  trig: the check the project declared for a host need raises an error, or answers something other than yes or no, or the project declares the same need twice [I>V]
  resp: the run is red and names the need; a need is never taken as present or lacking on a guess, and it has one declaration [I>V]
  sib: none -- a skip decided by a check that did not answer is what this forbids
  serves: N5 N2
  touches: D35 D36
# Phase 3, host needs. Read in as following from D35 ("one source of truth") and D36; shown to the owner as a consequence

D51 2026-11-29 [I>V]
  trig: a scenario carries a need tag together with the skip tag or the todo tag [I>V]
  resp: on a host that lacks the need the scenario is reported, and recorded in the manifest, as one this host could not run; on a host that has it, the other tag acts exactly as it does today [I>V]
  sib: none -- a host skip hidden behind another tag's status is what this forbids
  serves: N5 N1
  touches: D37 D38
# Phase 3, host needs. Read in as following from D37 and D38; shown to the owner as a consequence

D52 2026-11-29 [I>V]
  trig: a project whose feature files carry no need tag upgrades to `0.13.0`, with none of the things `0.13.0` refuses in it [I>V]
  resp: its runs, its messages and the bytes of its manifest are what they were; the skip tag keeps its meaning and its status [I>V]
  sib: none -- a change felt by a project that uses none of this is what this forbids
  serves: N3
  touches: D37
# Phase 3, what must survive. Read in as following from D37 (a new status value only for a host skip) and the README's manifest contract; shown to the owner as a consequence

D53 2026-11-29 [I>V]
  trig: on vitest a directory's features are run by several test files, and a need is declared for the directory [I>V]
  resp: whether a declared need is used, and whether a used need is declared, is judged for the directory as a whole and never per test file, as the debt register is today [I>V]
  sib: none -- a need wrongly called unused by a test file that runs one feature is what this forbids
  serves: N5
  touches: D36
# Phase 3, each instance stays its own. Read in as following from D36 and the 0.12.1 rule that the debt register is judged for the whole directory under sharding (features/vitest/sharding.feature); shown to the owner as a consequence

D54 2026-11-29 [I>V]
  trig: a step author defines, in the JavaScript runner, a whole-sentence pattern carrying the flag for ignoring case, or in the Rust runner a pattern whose marker for ignoring case follows the `^` [I>V]
  resp: the runner accepts it, and it binds a sentence that differs from the pattern only in capital letters [I>V]
  sib: D8
  serves: N1
  touches: D4 D6
# Phase 3, units 1 and 2: the accepted side of the refusals D6 and D8. Read in as following from D4, D6 and D8; shown to the owner as a consequence. D6 is its second failure case (the sib line takes one id)

D55 2026-11-29 [I>V]
  trig: a name filter matches only scenarios held in the debt register, so nothing runs [I>V]
  resp: the run is red and the message says the filter matched only scenarios held in the register, as it does today [I>V]
  sib: D32
  serves: N2
  touches: none
# Phase 3, unit 7: the side of D32 that stays as it is. Held today by "a name filter that reaches only wip-held scenarios is red and says so" (features/vitest/sharding.feature line 112)

D56 2026-11-29 [I>V]
  trig: on a host that lacks what some scenarios need, at least one scenario runs, and every scenario that runs passes [I>V]
  resp: the run is green, each scenario this host could not run is reported by name with its need, and the manifest is written with their rows [I>V]
  sib: D48
  serves: N5 N1
  touches: D37 D41
# Phase 3, host needs: the accepted side of D48. Read in as following from D35, D37 and D41; shown to the owner as a consequence

D57 2026-11-29 [I>V]
  trig: every scenario of a run has passed and something then ends the process with a success code [I>V]
  resp: the run stays green and no line is printed about the exit [I>V]
  sib: none -- an honest exit after a clean run turned red is what this forbids
  serves: N1
  touches: D17 D18
# Phase 3, unit 6: the edge of D18. Read in as following from D17 and D18. Evidence: spikes/verdict/REPORT.md V1, X5 (an exit with code 0 in the user's own end hook after a fully green run stays green on Node, Bun and Deno)

# 2026-11-29: D49 to D57 were shown to the owner in one table as consequences of earlier rulings, with the second sanctioned change (the sharding scenario, D39). The owner: "none are wrong, continue"

D58 2026-11-29 [I>V]
  trig: in the Rust runner a step author defines a pattern that starts with `^` and whose marker for ignoring case follows it [I>V]
  resp: the runner accepts it, and it binds a sentence that differs from the pattern only in capital letters [I>V]
  sib: D6
  serves: N1 N3
  touches: D54
# Phase 3, unit 1: the accepted side of D6 in the Rust runner, split out of D54 because a sib line takes one id. Covered by the owner's answer to the table of 2026-11-29

D59 2026-11-29 [I>V]
  trig: the Rust runner's supervising program cannot start its supervised copy [I>V]
  resp: the run is red and says why; the runner never falls back to running without supervision, and nothing switches supervision off [I>V]
  sib: none -- an unsupervised run reported as if it were supervised is what this forbids
  serves: N1
  touches: D18 D20
# Phase 3, unit 6, the one edge that was a real choice. Three options after a plain-words briefing (no switch, red if the copy cannot start; a documented switch whose runs say so and write no manifest; a switch with no other effect). The owner: "x1"
# roads not taken: a documented switch that turns supervision off, with a line on every run and no manifest; a switch with no other effect (the early-exit false green returns behind it)

D60 2026-11-29 [I>V]
  trig: a developer or a tool needs the Rust runner's tests to run as a single process, for example under a debugger [I>V]
  resp: `0.13.0` gives no supported way to do it; the question is reopened when someone actually needs it [I>V]
  sib: none -- a need nobody has voiced built into the release is what this avoids
  -> fence-deferred rust-single-process
  serves: N1
  touches: D59
# Phase 3, unit 6. The deferral that goes with D59, stated in the option the owner took ("that goes on the fence as deferred, to be reopened when someone actually needs it")

# Phase 3 boundary question (2026-11-29): "of what you've told me so far, what are you assuming to be true?", with one example offered (that a project can always write a check for a host need). The owner: "nothing, continue". Assumptions surfaced this phase: none (Phase 1½: none). Phase 3¼, the checklist sweep, opens

# Phase 3¼ triage (2026-11-29), one structured multi-select over the ten checklist categories: the owner ticked all ten (in the first group he also ticked "none of these three" beside all three; taken as ticked and said so to him). No category goes to the fence unasked

D61 2026-11-29 [I>V]
  trig: a real project meets several refused definitions on upgrading and has to run once per refusal [I>V]
  resp: until then the runner keeps one refusal per run, stopping at the first fault as D9 says; reporting every refused definition at once, or a separate check that lists what would be refused, is reopened on that evidence [I>V]
  sib: none -- machinery built for a loop nobody has met is what this avoids
  -> fence-deferred refusals-all-at-once
  serves: N2
  touches: D9
# Phase 3¼, usability (a checklist category, not derived from anything the owner said). Three options after a plain-words briefing (keep one refusal per run; report every refused definition in the file at once, which changes D9; a separate check that lists what would be refused). The owner: "g1". Nothing in about 7,600 measured definitions would be refused today

D62 2026-11-29 [I>V]
  resp: a manifest is written beside its real place and moved in only when it is complete, so a reader finds the whole old manifest or the whole new one and never a fragment, whatever interrupts the write [I>V]
  -> structural
  serves: N1 N4
  touches: D21 D27
# Phase 3¼, reliability (a checklist category, not derived from anything the owner said). Checked: the runner writes the manifest straight over the old one (index.js line 1960, `fs.writeFileSync(manifestPath, …)`; no rename anywhere in index.js; grep, 2026-11-29), so an interrupted write can leave a fragment in the real place, against D21 and D27. Three options after a plain-words briefing (write beside and move in; leave it and document the risk; the same with a reviewed scenario that interrupts a write). The owner: "h1". No reviewed scenario: an interrupted write is hard to stage reliably on four runtimes
# roads not taken: leave the write as it is and document the risk; add a reviewed scenario that interrupts a write (likely flaky, or only loosely tied to the real fault)

# Phase 3¼, availability (a checklist category): put as three options after a plain-words briefing (nothing further; state "red or withheld, never a quieter fallback" as a rule of its own; a case the interviewer missed). The owner: "v1". Recorded as covered by D27, D50 and D59; no new ruling and no need

D63 2026-11-29 [I>V]
  resp: `0.13.0` makes no promise about how much time its checks add to a run; correctness comes first, and a suite that slows down noticeably is a report to act on when it comes [I>V]
  -> fence-declined performance-promise
  serves: N1
  touches: D47
# Phase 3¼, performance (a checklist category, not derived from anything the owner said). Three options after a plain-words briefing (no promise; time the release candidate against 0.12 on the largest real suite and report before release, the interviewer's recommendation; a fixed limit named now). The owner: "p1". Known: the pieces were measured singly in the prototypes and are small (the Rust supervisor about 5 ms against 3 ms per process, plus one small file write per scenario start and end); the whole of 0.13.0 has not been timed on a real suite
# roads not taken: time the release candidate and report before release; a fixed limit named now (a guess today)

D64 2026-11-29 [I>V]
  resp: both READMEs say where the runners' guard ends: they guard against accident and against the cheap shortcut to a green result, and not against code written to deceive them; `0.13.0` adds nothing against deliberate deception [I>V]
  -> fence-declined deliberate-deception
  serves: N4
  touches: D18 D24
# Phase 3¼, security (a checklist category, not derived from anything the owner said). Part of the option the owner took ("state the line, and also refuse terminal control codes"); the third option, hardening against deliberate deception, was not taken (open-ended: the code under test runs with the runner's own powers)

D65 2026-11-29 [I>V]
  trig: a feature file holds a character with which a terminal control code begins, `U+001B` or `U+009B`, anywhere in it [I>V]
  resp: both runners refuse the file by the same rule and in the same words as for the invisible characters of D16, naming the file, the line, the column and the character, and run nothing from it [I>V]
  sib: none -- a title or a step that makes the runner's printed output look like something it is not is what this forbids
  serves: N1 N2 N3
  touches: D15 D16
# Phase 3¼, security. Checked: a scenario title carrying `ESC[32m…ESC[0m` passes the strict lint with zero findings today (a scratch feature file, gnt at 92aa1c5, 2026-11-29). Three options after a plain-words briefing (state the line and add nothing; state it and refuse terminal control codes; harden against deliberate deception). The owner: "k2". This widens unit 5 beyond what was measured: the prototype's 115 cases hold none of these, so both runners need new cases. The two characters named are the interviewer's reading of "terminal control codes" (the escape character, and the single character some terminals take for the same opening); whether other control characters join them is NOT ruled and is settled with the new test cases
# roads not taken: state the line only, control codes deferred until one turns up in a real file

N7 2026-11-29 [I>V] maintainer 3
  need: I need what the READMEs say about the runtimes to stay true as the runtimes change, without my re-checking it by hand [I>V]
# Phase 3¼, ops burden: the first need to arrive through the checklist sweep. The interviewer's wording of the need behind the owner's choice of D66, shown to him with that entry. Weight is the interviewer's guess

D66 2026-11-29 [I>V]
  resp: each difference between runtimes that a README declares is backed by a small test that expects the gap: it passes while the gap exists and turns red when the runtime closes it, and that red is the signal to remove the README line and the runner's allowance for it [I>V]
  -> structural
  serves: N7 N3 N4
  touches: D22 D26 D31 D43
# Phase 3¼, ops burden (a checklist category, not derived from anything the owner said). Three options after a plain-words briefing (a test that expects each gap; a dated list naming runtime versions, updated on report; a manual re-check in the release checklist). The owner: "b1". The probes exist from the prototypes (prep-0.13/spikes/verdict; the interviewer's Bun probe of 2026-11-29)
# roads not taken: a dated list updated when someone reports a change (it drifts silently); a manual re-check before each release (it relies on someone doing it every time)

D67 2026-11-29 [I>V] amends D22
  trig: a test file ends while timers that a step started are still pending [I>V]
  resp: the runner does not wait for them; it prints one report line at the end of that test file saying that timers are still pending, that their failures cannot be seen, and which scenarios were running when those timers were set; the line says "set while this scenario was running" and never "set by", since leftover work of an earlier scenario can set a timer; the README documents the behaviour and gives one line of general mitigation [I>V]
  sib: none -- a silent end that hides unfinished work is what this forbids
  serves: N4 N2
  touches: D22
# Phase 3¼, diagnosability (a checklist category; N2 and N4 already cover it, so it was confirmed and one remaining gap put). Three options after a plain-words briefing (the line also names the scenarios running when the pending timers were set; keep the line as ruled; a different case). The owner: "d1". Restates D22 in full with the scenarios added. To report pending timers the runner already notes each timer as it is set (spikes/verdict/REPORT.md V2 (c), the timer wrapper)

D68 2026-11-29 [I>V]
  resp: the readers of the manifest learn the new status before any manifest carries it: gherkin-trace is taught the value and released before the release candidate, and the consumer is told that a new status value is coming so that he can check his change gate; the manifest's format version does not change [I>V]
  -> structural
  serves: N1 N3
  touches: D37 D47
# Phase 3¼, evolvability (a checklist category, not derived from anything the owner said). A correction to what the interviewer told the owner at D37: the README does say a new status value needs no version change, but gherkin-trace accepts exactly five values and throws on any other (gherkin-trace src/manifest.js lines 7 and 50: `STATUSES = new Set(['passed','failed','skipped','todo','unbound'])`, read 2026-11-29); the failure is loud by design. How the consumer's gate treats an unknown status is not known. Three options after a plain-words briefing (keep the new status and update the readers first; use the existing skipped status; raise the format version). The owner: "m1"
# roads not taken: the existing skipped status for a host skip (the manifest alone no longer says which it was; a scenario with both tags is ambiguous); a new format version (every reader must be updated, even for projects that never use host needs)

D69 2026-11-29 [I>V]
  resp: the release notes of `0.13.0` carry an upgrade section in one place: every new refusal with its message and its one-line fix, how to turn a wrapper skip into a declared host need, the new manifest status, and the list of differences between runtimes [I>V]
  -> structural
  serves: N2 N4
  touches: D39 D45 D68
# Phase 3¼, lifecycle (a checklist category; arrival and replacement were already ruled in D1, D45, D46, D47 and D68, so one remaining point was put). Three options after a plain-words briefing (an upgrade section in the release notes; release notes as usual; something else). The owner: "f1"

D70 2026-11-29 [I>V]
  resp: every refusal `0.13.0` adds, by the runner, the parser or the lint, gets its admission record in the admission document with the four tests answered before the release candidate, and the release-gate review checks that each record is there [I>V]
  -> structural
  serves: N1 N2
  touches: D33 D45 D47
# Phase 3¼, compliance (a checklist category, not derived from anything the owner said). The house rule: docs/lint-admission.md, ratified by the owner 2026-08-03, "the admission test for any proposed strict rule — parser refusal, lint rule, runner refusal" (lines 3 to 6, read 2026-11-29); the seed applied it only to the widened lint rule. Three options after a plain-words briefing (a record for every refusal before the release candidate; a record for the lint rule only; records for all after release). The owner: "y1". The prototype already notes, for unreadable handlers, that the cheapest way round is the rest form, which the lint sights and does not refuse (spikes/binding/REPORT.md B3)
# roads not taken: a record for the widened lint rule only (the document's own scope not followed); records after release (a refusal could ship that fails one of the four tests)

D71 2026-11-29 [I>V]
  trig: a runner refuses something by a refusal that `0.13.0` adds [I>V]
  resp: the message carries the refusal's short fixed name; the upgrade section, the admission records and any tool refer to that name, and a name once published does not change [I>V]
  sib: none -- a refusal that tools can recognise only by matching its wording is what this forbids
  serves: N2
  touches: D69 D70
# Phase 3¼, the sweep's closing domain question (provenance: the interviewer's own priors about test runners, named as such). Three priors put; for the third, three options (a fixed name in the message; names in the documents only; no names). The owner: "z1". Checked: the runner's refusals today are sentences with no rule name, where lint findings carry one (index.js; README)

D72 2026-11-29 [I>V]
  resp: `0.13.0` gives no switch that turns a single refusal off, and no editor support such as marking a loose pattern as it is typed [I>V]
  -> fence-declined refusal-switch-and-editor-support
  serves: N1
  touches: D59
# Phase 3¼, the closing domain question: the two priors the interviewer set aside, shown to the owner, who raised nothing against them. The switch was already declined on 2026-08-02 (the old fence, item 8: "there is no per-rule severity configuration, ever"); editor support is a separate product

# Phase 3¼ closed 2026-11-29: ten categories asked, ten rulings (D61 to D70), one need that arrived only through the sweep (N7), the closing domain question (D71, D72)

D73 2026-11-29 [I]
  trig: the Rust runner or gherkin-trace cannot be updated in step with the JavaScript runner for `0.13.0` [I]
  resp: gct and gt will need lock step updates as well [V]
  sib: none -- a release that moves one of the three and leaves the others behind is what this guards
  -> fence-assumption lockstep-of-three
  serves: N3
  touches: D46 D68
# Phase 3¼ boundary question (2026-11-29): "of what you've told me so far, what are you assuming to be true?" The owner: "gct and gt will need lock step updates as well". The response is his words; the reopening condition is the interviewer's and awaits his ratification. Assumptions surfaced by the boundary question so far: Phase 1½ none, Phase 3 none, Phase 3¼ one (this entry)

D74 2026-11-29 [V] ratifies D73
  resp: yes, that condition is right, continue [V]
  touches: D73
# The interviewer's reopening condition was put to the owner in so many words ("Reopened if: the Rust runner or gherkin-trace cannot be updated in step with the JavaScript runner for 0.13.0"). The owner: "yes, that condition is right, continue"

# Phase 3½, adversarial pushback, opens 2026-11-29

# Phase 3½, objection 1 (the interviewer's, and a rule-7 miss of its own at D27): D27 contradicts the existing reviewed scenario "the bytes do not depend on the runtime" (features/run-manifest.feature lines 55 to 58: one suite under node and again under bun, the two accounts byte-for-byte identical), which needs Bun to write a manifest. Three options (run the Bun experiment of D26 now and rule on its result; hold D27 strictly and change the old scenario to compare Node with Deno; soften D27 for Bun). The owner: "a1". The experiment, with the Deno worker experiment of D31, was started on 2026-11-29 as one Sonnet builder in the background (work folder prep-0.13/spikes/outside/); one Opus review follows its report. NOT RULED until it reports

D75 2026-11-29 [I>V]
  resp: both READMEs state what the manifest file is: the account of the last complete, verified run; whether the latest run passed is read from the run itself and never from the file; the consumer is told, since his change gate reads manifests; an older manifest left beside a later red run is by design [I>V]
  -> structural
  serves: N1 N4
  touches: D21 D27 D28
# Phase 3½, objection 2 (the interviewer's): D21 and D28 together leave an older manifest, every row passed, in its real place beside a red run whose own manifest was withheld, where the consumer asked that a manifest never give a clean account of a red run. In its defence: a filtered or crashed run has always left the previous manifest untouched (README, "a partial run never writes"). Three options (keep it and say plainly what the file is; a marker file beside the old manifest; reverse D21). The owner: "b1". The objection is rejected as a change and kept as a statement in the READMEs
# roads not taken: a marker beside the old manifest when a run withholds its own (a new file that changes on every red run and that the runner must later remove); reverse D21 so that a red run removes the old manifest (ruled against on 2026-11-20; a crash would cost the last good account)

D76 2026-11-29 [I>V]
  trig: a project tells the runner that this host is expected to have everything its scenarios need, and the check of every declared need answers that the host has it [I>V]
  resp: the run goes on as usual and no scenario is skipped for a host need [I>V]
  sib: D77
  serves: N5 N1
  touches: D35 D56
# Phase 3½, objection 3: the accepted side of D77

D77 2026-11-29 [I>V] !
  trig: a project tells the runner that this host is expected to have everything its scenarios need, and the check of a declared need answers that the host lacks it [I>V]
  resp: the run is red in both runners and names the need; on such a host a need that is false, or that has quietly stopped being satisfiable, fails; under vitest sharding it is judged for the directory as a whole [I>V]
  serves: N5 N1 N2
  touches: D39 D48 D53 D76
# Phase 3½, objection 3 (the interviewer's): with the wrapper skip gone (D39), the cheapest way to silence a failing scenario is a need whose check is never satisfied, with one plausible sentence; the scenario then runs on no host and every run is green; D48 does not catch it, and no single host can. In its defence: no worse than the skip tag, and visible in the feature file, the run's output and the manifest. Three options (accept it and name it; a host can declare that it has everything; defer that). The owner asked "how hard would c2 be to implement"; the interviewer's estimate, not built: one setting per runner, one comparison after the needs' checks, ten to twenty lines each, delivered as D9; it then changed its recommendation from the first option to the second. The owner: "c2". How the project says it is not ruled beyond "a setting handed to the runner in the test file"

D78 2026-11-29 [I>V]
  resp: on a host that has not been declared to have everything, the runner cannot tell a real need from a false one, since one host cannot see what another has; reading that is left to whoever reads the feature file and the manifest, and the admission record for host needs names it as the cheapest way round [I>V]
  -> fence-declined false-need-on-an-undeclared-host
  serves: N4
  touches: D70 D77
# Phase 3½, objection 3: what D77 leaves open, said in the briefing the owner answered

D79 2026-11-29 [I>V]
  trig: the transcription of the older scenarios that D1 defers begins [I>V]
  resp: the refusals of earlier releases get their short fixed names then, one by one, as part of that pass; in `0.13.0` only the refusals it adds carry a name, and the upgrade section says so [I>V]
  sib: none -- older messages reworded inside a release that keeps edits to older scenarios to a couple is what this avoids
  -> fence-deferred names-for-older-refusals
  serves: N2
  touches: D1 D3 D71
# Phase 3½, objection 4 (the interviewer's): D71 leaves about eight named refusals beside unnamed older ones, and its reason applies to the old ones equally; naming an older refusal rewords a message that existing reviewed scenarios and other projects' tests quote. Three options (new ones now, older ones in the port after 0.13.0; every refusal in 0.13.0; older ones left as sentences for good). The owner: "n1"
# roads not taken: every refusal named in 0.13.0 (more messages change and more older scenarios are touched); older refusals left unnamed for good

D80 2026-11-29 [V]
  resp: the coming in `0.13` was the minimum expected but not a guarantee it was the only things expected [V]
  -> boundary
  serves: N4
  touches: D14 D39 D65 D69
# Phase 3½, objection 5 (the interviewer's): the 0.12.1 notes' section "Coming in 0.13.0" says each item "has been decided", and three rulings that can break a working project are not on it (D65 terminal control codes; D39 the wrapper exception removed, which the notes call "the stopgap" without saying it goes; D14 a hand-built tool growing its definitions between runs); nothing published is contradicted, D27 on Bun being still open. Three options (publish an updated list once the contract is signed; say nothing until the release candidate; move the unannounced breaking items to the release after). The owner rejected the premise and took none: his words are the response. The interviewer's reading: no updated list is owed; the additions are told in the release candidate's notes and upgrade section (D69)

D81 2026-11-29 [I>V]
  resp: a need cannot be attached to a single row of an outline's table, and a project's declaration names no row; a row that needs of a host what its neighbours do not is moved out into a scenario or a table of its own and tagged there; the grammar of feature files is unchanged, and the upgrade section says how to split [I>V]
  -> fence-declined need-on-a-single-row
  serves: N5 N3
  touches: D35 D49 D69
# Phase 3½, objection 6 (the interviewer's, from reading the one real consumer's code): treecontext-mcp skips thirteen scenarios by host (seven on Windows, six where a sandbox cannot be made; about four real needs), and several are single rows of an outline, skipped by title ending in a row number (tests/journal/shard.ts lines 32 to 86, read 2026-11-29); under D49 a tag on the outline would skip every row, so a host would stop running rows it runs today, with no failure to show it. Three options (move such a row out and tag it there; allow a need on a single row, a change to the grammar; let the declaration name rows). The owner: "r1". Cost: about four tables split in treecontext-mcp, in reviewed feature files
# roads not taken: a need attached to a single row (a change to the grammar in both runners; dialect widening was declined on 2026-08-02); the project's declaration naming rows (the second place D35 rejected)

# Phase 3½ closed by the owner on 2026-11-29 ("end adversarial pass, am awaiting outcomes of experiments and probes"), objection 1 excepted. Six objections, all the interviewer's: three changed the contract (3: D76 to D78; 4: D79; 6: D81), one was kept as a statement (2: D75), one was rejected on its premise (5: D80), one is open on an experiment (1). The builder's report on the Bun and Deno experiment is saved unreviewed at prep-0.13/spikes/outside/REPORT.md; one Opus review is running

# Phase 3½ boundary question (2026-11-29), with one example offered (that a project has a host where "has everything" is true and remembers to say so). The owner: "nothing, continue". Assumptions surfaced by the boundary question so far: Phase 1½ none, Phase 3 none, Phase 3¼ one (D73), Phase 3½ none. Phase 4, the fence, opens

# 2026-11-29, the experiment ordered by D26 and D31 and moved forward by objection 1 has reported and been reviewed once (prep-0.13/spikes/outside/REPORT.md by the Sonnet builder; REVIEW.md from the Opus reviewer's report, read it first). BUN: no in-process sign is reliable. The builder's sign (an after-each hook that finds a started, unfinished scenario body) fires in B1, B1m, B2, B3 every time, but the review found nine shapes where Bun fails a scenario and the manifest is still written `passed` (a failure on a microtask or the next tick with no awaited step after it; a user hook registered before the runner's; a failure between tests; near-equal timings; two feature files with the same feature name and scenario title; two test files in one run), and a false fire on a healthy suite under `bun test --concurrent` (3/3). Bun's own report file does show the failure on the scenario Bun failed in the tested cells, but shows none for a failure "between tests", where only the exit code is red. DENO WORKER: an unlistened web Worker is seen through the global error event (the 0.13 prototype goes red, 3/3); a `node:worker_threads` Worker is not; a listener the runner adds to every worker turns red into green on Node, vitest and Bun; an author's listener that does not prevent the default makes Deno red where Node and Bun are green. Side findings: gnt does not refuse two feature files with the same feature name and scenario title; on Bun, work left by one test file can fail during the next file. Usage: builder about 151K tokens and 15 min, reviewer about 164K tokens and 12 min

D82 2026-11-29 [I>V] amends D26
  trig: a full run ends on Bun, and the project runs the check that follows the tests [I>V]
  resp: the runner on Bun, which cannot see from inside a failure that did not come through a step, writes its manifest under a temporary name; the check, run after the tests, compares it with how the Bun process ended and with Bun's own report file, and moves it into its real place only if they agree; the manifest then in place is byte-for-byte what Node writes for the same results [I>V]
  sib: D83
  serves: N1 N3 N4
  touches: D26 D27 D62 D75
# Phase 3½, objection 1, ruled after the experiment (see the note above; REVIEW.md). Three options after a plain-words briefing (build the outside check for Bun in 0.13.0; no check yet, Bun writes no real manifest; reverse D27 for Bun). The owner: "b1". It carries out his plan of D26's note (an outside check as vitest has; a temporary manifest pending verification). Restates D26 in full: the in-process sign D26 hoped for is not reliable in either direction. SANCTIONED CHANGE 3 to an older reviewed scenario: features/run-manifest.feature "the bytes do not depend on the runtime" (Given one suite run to completion under node and again under bun) is reworded to compare Node with Bun after the check; direction: rewords. NOT RULED: the check's exact rules, which need their own test table (Bun's report file shows no failure for an error "between tests", where only the exit code is red); how the project runs the check
# roads not taken: no check in 0.13.0 and no real manifest on Bun until one is built (Bun-only projects lose their manifest); reverse D27 for Bun and declare that its manifest may be untrue

D83 2026-11-29 [I>V] !
  trig: a full run ends on Bun and the check finds that the manifest disagrees with how the process ended or with Bun's own report file, or the project does not run the check [I>V]
  resp: no manifest is put in its real place; with the check, it says what disagreed; without it, the run says that on Bun a manifest is put in place only by the check [I>V]
  serves: N1 N4 N2
  touches: D27 D82
# Phase 3½, objection 1: the refusal side of D82, stated in the option the owner took

D84 2026-11-29 [I>V] amends D31
  trig: on Deno a step starts a worker whose code fails [I>V]
  resp: a worker of the browser kind that nobody listens to turns the run red on Deno, through the same listener as D29; where the author's own code listens to the worker without marking the failure as handled, the run is red on Deno although it is green on Node and Bun, the message says to mark the failure as handled, and the README lists the difference; the failure of a worker of the Node kind is not seen on Deno, and the README says so, with a test that expects the gap [I>V]
  sib: none -- a worker failure green on one runtime with nothing said is what this forbids
  serves: N3 N4 N2
  touches: D29 D31 D66
# Ruled after the experiment (REVIEW.md, claim B). Three options after a plain-words briefing (accept the Deno-only red and say so; the runner tracks whether the author listens; ignore worker failures on Deno). The owner: "l1 - as long as there's a path to fix it?". The interviewer's answer: for an author, one line (mark the failure as handled in the listener; the prototype is green on Deno with it, 3/3); for the difference itself, D85. Restates D31 in full. Ruled out by the experiment: a listener the runner adds to every worker (it turns red into green on Node, vitest and Bun)

D85 2026-11-29 [I>V]
  trig: a project is stopped by the Deno-only red of D84 and marking the failure as handled is not open to it, or Deno changes how it announces a worker's failure [I>V]
  resp: until then the runner on Deno does not try to tell whether an author listens to a worker; that is reopened on that evidence [I>V]
  sib: none -- tracking every worker a step creates, untested, is what this avoids
  -> fence-deferred deno-author-listener
  serves: N3
  touches: D84
# The path the owner asked for, beyond the author's one-line fix: the second option of D84's briefing, deferred with its reopening condition; D66's test turns red if Deno's behaviour changes

D86 2026-11-29 [I+V]
  resp: the runners' own test commands prove behaviour only: unit tests and the feature files, which each runner runs itself, and they need nothing of the aBDD toolchain; the docket lint and gherkin-trace are a separate development step, run where the scope interview and the release gate run them; nothing needed to build or to use the runners depends on them [I+V]
  -> structural
  serves: N6
  touches: D1
# Phase 4. The interviewer's proposal read "nothing in building or testing the runners depends on them"; the owner asked what "testing" meant ("wont' they be needed for the acceptance criteria and unit tests?"), and the proposal was restated as two options after a plain-words briefing (the test command proves behaviour only; the tools are development dependencies in the full sense and the docket lint is part of the project's checks). The owner: "t1, with the plan for t2 in the 0.14 series if needed". The reason given for the first: docketry is itself tested with gnt, and until the port only the new scenarios have rulings

D87 2026-11-29 [I>V]
  trig: the series after `0.13.0` begins and the record checks are needed inside the runners' regular checks [I>V]
  resp: the plan for `t2` in the `0.14` series if needed [V]
  sib: none -- a lint with almost nothing to check wired into every run is what this avoids
  -> fence-deferred docket-lint-in-the-checks
  serves: N6
  touches: D1 D86
# Phase 4. The second option of D86's briefing, deferred in the owner's words; "t2" is that option: the tools as development dependencies in the full sense, the docket lint part of the project's checks, docketry pinned to a released version

D88 2026-11-29 [I>V]
  trig: the joint proposal on typed step arguments is complete and the transcription D1 defers is done [I>V]
  resp: typed step arguments, and sentence templates in place of regex patterns, are not in `0.13.0`; this includes how a table cell becomes a value and the empty-text and escape questions the consumer raised; they are scoped then [I>V]
  sib: none -- a second large change folded into a release of refusals is what this avoids
  -> fence-deferred typed-step-arguments
  serves: N1
  touches: D1
# Phase 4, the seed's first fence candidate, put as the interviewer's proposal. The 0.12.1 notes already say "Not in 0.13.0: typed step arguments, or sentence templates in place of regex patterns". The owner on the whole fence and the proposals: "ok i'm okay with everything including the new proposals (as re-worded)"

D89 2026-11-29 [I>V]
  resp: no runner checks what a handler does with the values it is given; the consumer withdrew that request, and the experiments of both sides agree that no runner can do it [I>V]
  -> fence-declined what-a-handler-does-with-its-values
  serves: N4
  touches: D10 D34
# Phase 4, a seed fence candidate, put as the interviewer's proposal and accepted with the fence

D90 2026-11-29 [I>V]
  trig: a written format exists for a record of what is bound without running anything [I>V]
  resp: `0.13.0` writes no such record, which the consumer asked for; it is taken up when the format is written [I>V]
  sib: none -- a record written before its format is agreed is what this avoids
  -> fence-deferred bind-only-record
  serves: N1
  touches: none
# Phase 4, a seed fence candidate, put as the interviewer's proposal and accepted with the fence

# Phase 4, 2026-11-29: the fence was read back in full (declined D19 D23 D63 D64 D72 D78 D81 D89; deferred D1 D60 D61 D79 D85 D87 D88 D90; assumption D73). The owner: "ok i'm okay with everything including the new proposals (as re-worded)". The seed's other fence candidates are roads not taken on entries in effect: waiting at the end of a test file (D22, D67), a panic hook (D23), deleting a manifest (D21, D75)

D91 2026-11-29 [I>V]
  trig: a run of either runner has ended, whether it finished, failed or was killed, and a later run starts in the same project [I>V]
  resp: the only things a run leaves in a project's folders are the manifest in its real place and, on Bun before the check has run, one temporary manifest under a fixed, recognisable name; a later run clears any temporary file of its own that an earlier run left [I>V]
  sib: none -- a leftover temporary manifest committed by mistake or read as the real one is what this forbids
  serves: N1 N4
  touches: D62 D82 D18
# Phase 4, the fence rule (a fence may decline a promise, never a writer). Code that writes and had no scenario: the temporary manifest (D62, D82), the Rust supervisor's file of running scenarios and its finished marker (D18; spikes/verdict/REPORT.md V4), and Bun's own report file, which the check reads. Three options after a plain-words briefing (one reviewed scenario on what a run may leave behind, the rest in the design tier; all in the design tier; all reviewed). The owner: "f1 yes, scenarios for what/where/how temp file lifecycle - how they are named, what they contain, where they are held, how are they handled. i see this as critical logic"

D92 2026-11-29 [I+V]
  resp: the design tier carries scenarios for the whole life of every temporary file the runners write: how it is named, what it contains, where it is held, and how it is handled when a run finishes, fails or is killed; the builder may not leave any of these unspecified [I+V]
  -> structural
  serves: N1 N4
  touches: D91
# Phase 4, the fence rule. The interviewer's option left "the rest" to the builder; the owner made it a requirement and named its four parts, calling it critical logic

D93 2026-11-29 [I+V] amends D92
  resp: the design tier carries scenarios for the whole life of every temporary file the runners write: how it is named, what it contains, where it is held, and how it is handled when a run finishes, fails or is killed; the builder may not leave any of these unspecified; and since any of it may differ by operating system, those scenarios are run on every operating system the runners support [I+V]
  -> structural
  serves: N1 N4 N3
  touches: D91 D92
# Phase 4. The owner added, a moment after D92: "because they may be os specific for all we know". Restates D92 in full with the operating systems added (the interviewer's wording of what follows from his reason)

D94 2026-11-29 [I>V]
  trig: on Bun the check of D82 finds a disagreement anywhere in a run that covered several test files or several feature folders [I>V]
  resp: no manifest of that run is put in its real place, since work left by one test file can fail during the next and the runner cannot tell whose it was; no row is guessed [I>V]
  sib: none -- a manifest put in place for the file whose leftover work failed elsewhere is what this forbids
  serves: N1 N4
  touches: D28 D82 D83
# Phase 4, a side finding of the experiment's review, read in as following from D28 and D82: with two test files in one Bun run, work left by the first failed during the second, Bun failed a scenario of the second, and the first file's manifest was written all `passed` (REVIEW.md, 5/5). Shown to the owner as a consequence

D95 2026-11-29 [I>V]
  trig: the feature files of one folder each declare a feature name of their own [I>V]
  resp: every scenario's test name, built from its feature's name and its title, points at exactly one scenario [I>V]
  sib: D96
  serves: N2 N1
  touches: none
# Phase 4, a side finding of the experiment's review: the accepted side of D96

D96 2026-11-29 [I>V] !
  trig: two feature files in one folder declare the same feature name [I>V]
  resp: the run is red in both runners and names both files; a test name is a unique handle across files as a title is within one [I>V]
  serves: N2 N1
  touches: D9 D45 D70 D71 D95
# Phase 4, a side finding of the experiment's review: gnt accepts two feature files with the same feature name and scenario title, the two scenarios get identical test names, and in the experiment that collision hid a failure (REVIEW.md, cell DUPB, 5/5). The existing duplicate-title check looks inside one file. Measured: zero cases in about 190 feature files of seven of the owner's repositories (script, 2026-11-29). Three options after a plain-words briefing (refuse it in 0.13.0; defer it to the port; leave it). The owner: "d1". Not checked: whether the Rust runner's test names collide the same way
# roads not taken: defer it to the port after 0.13.0; leave it (the manifest tells the two apart by path, the test names do not)

# Phase 4 closed 2026-11-29. Phase 5, readback, opens

D97 2026-11-29 [I>V]
  trig: on Bun a step starts a worker of the browser kind whose code fails, and nothing listens for that failure [I>V]
  resp: the run is green on Bun and nothing reaches the runner or the check of D82; the README says so beside the other differences between runtimes, with a test that expects the gap [I>V]
  sib: none -- a gap that is known and not declared is what this forbids
  serves: N3 N4
  touches: D66 D82 D84
# Phase 5. The owner asked "are we settled on bun/deno differences after the experiments?"; going through them the interviewer found this one unruled: the experiment measured a failing web Worker on Bun as exit 0 with no event of any kind, where a `node:worker_threads` Worker is red (REPORT.md, the plain table; the review reran Bun web and Bun wt). Read in as following from D84 and D66 (a gap with no known fix is declared and has a test) and shown to the owner as a consequence

D98 2026-11-29 [I>V]
  resp: the runner adds no listener that changes a runtime's own verdict; every listener it installs is shown, on each runtime it is installed on, to leave a run that was red without it red [I>V]
  -> structural
  serves: N1 N3
  touches: D29 D84
# Phase 5. A hazard the experiment measured twice: a listener for uncaught errors added under vitest turned a red run green (exit 0 in 5/5, where it was 1 without it), and a listener the runner adds to every worker turned red into green on Node, vitest and Bun worker_threads (REVIEW.md). Read in as a constraint on the build and shown to the owner

# Phase 5, 2026-11-29. First closing question ("walking the vision end to end, is anything missing?"): the owner first asked whether the Bun and Deno differences were settled after the experiments (answered with a table; D97 and D98 read in and shown), then: "nothing missing, continue"

# Phase 5, second closing question ("what should we have asked that we didn't?"), with three kinds of answer offered and two of the interviewer's own late checks named (the reader check behind D68; the Bun sign recommended before the experiment). The owner: "nothing, continue". Protocol critiques from this question: none

# Phase 5 boundary question (2026-11-29), with one example offered (that a project runs the Bun check and that Bun's report file keeps saying what it says today). The owner: "nothing, continue". Assumptions surfaced by the boundary question over the whole run: Phase 1½ none, Phase 3 none, Phase 3¼ one (D73), Phase 3½ none, Phase 5 none. The behaviour interview is closed. Phase 5½, the electives offer, opens

D99 2026-11-29 [I>V]
  resp: the Rust runner catches an early exit by the test program running itself as a supervised copy, with no unsafe code and no new dependency [I>V]
  -> means N1
  serves: N1
  touches: D18 D20 D59
# Phase 5½, electives. The offer was put with four technical constraints already on record and two places where a preference was invited (how a Bun project runs the check of D82; how a project says a host has everything, D77). The owner: "make it so, continue". The four are carried as his; the two invited places stay the builder's call. This one: his ruling of 2026-11-20 (seed, unit 6). Alias E1

D100 2026-11-29 [I>V]
  resp: the JavaScript runner keeps zero dependencies; nothing ruled for `0.13.0` adds one [I>V]
  -> structural
  serves: N6
  touches: none
# Phase 5½, electives, carried on "make it so". The README's deviations table states "zero dependencies" for the JavaScript runner. Alias E2

D101 2026-11-29 [I>V]
  resp: every change of `0.13.0` in the JavaScript runner is shown on Node, Bun, Deno and vitest before it counts as done [I>V]
  -> means N3
  serves: N3
  touches: D9 D98
# Phase 5½, electives, carried on "make it so". The owner's standing rule (seed, process facts). Alias E3

D102 2026-11-29 [I>V]
  resp: both repositories track the latest stable version of every dependency, unless a bump breaks [I>V]
  -> structural
  serves: N3
  touches: none
# Phase 5½, electives, carried on "make it so". The owner's ruling of 2026-10-30 for every aBDD repository. Alias E4

# Phase 5½ closed 2026-11-29: the offer was taken as "make it so"; four constraints carried (D99 to D102, aliases E1 to E4), none added. Nothing is drafted before this line

# Gate mode, decided 2026-11-29 before any audit of a drafted corpus: INTERACTIVE, with the record answering first. Three options after a plain-words briefing (interactive with the record answering first; interactive with every reviewer question put directly; cold). The owner: "g1". Drafting begins after this line

# Post-draft pass, 2026-11-29 (gate: interactive, the record answers first). Draft by one Opus agent: first 12 feature files, 65 scenarios, 17 outlines; after one fix round 13 feature files, 71 scenarios, 22 outlines, scope-clean and strict docket lint exit 0 both times. Two Opus reviewers in fresh contexts: A, the scenarios against the rulings (82 scenarios and outlines read; 32 drafting defects, 18 missing clauses, 6 contract questions); B, the fence, ledger and design document (21 drafting defects, 9 contract questions, 3 possible needs, nothing gone from the seed). All drafting defects fixed by the drafter except those waiting on the owner. Settle round: one Sonnet agent argued the record settles; the interviewer judged. Of 41 merged questions: 10 are restatements of one ruling's own words (drafting, no entry), 1 is settled across rulings (D103 below), 12 are left to design, 9 groups return to the owner. Files: prep-0.13/scope-gate/ (drafter-questions.md, review-scenarios.md, review-documents.md, settle-round.md)

D103 2026-11-29 [I]
  trig: in either runner every scenario of a run has passed and something then ends the process with a success code [I]
  resp: the run stays green and no line is printed about the exit, in the Rust runner as in the JavaScript runner [I]
  sib: none -- an honest exit after a clean run turned red in one runner only is what this forbids
  serves: N1 N3
  touches: D17 D18 D46 D57
# settled from the record: gate question Dr11, raised by the drafter (D57 names no runner; its evidence is Node, Bun and Deno). D57's note reads "the edge of D18. Read in as following from D17 and D18"; D18: "the run is red in both runners"; D46: the Rust runner takes "the early exit"; an edge of a rule that holds in both runners holds in both. objection: the evidence names only the JavaScript runtimes -- falls to D57's own lineage, the evidence being a note; whether the Rust runner can do it is a fact of the build, not of the contract. judged by the interviewer; awaiting ratification

D104 2026-11-29 [V] ratifies D103
  resp: holds for rust runner too [V]
  touches: D103
# The derivation was put to the owner first (D57's note, D18, D46), then the settlement and the drafter's objection, as one decision point (ratify, return, discuss first)

D105 2026-11-29 [V] amends D27
  trig: the runner cannot establish that the manifest of a run is correct and true, as on Bun where nothing has verified it [V]
  resp: if you know it's green but maybe through a nonstandard channel, the manifest can be placed; if you cannot tell, regardless of the reason, and there's no way to discern, then the final manifest cannot be put in the right location as if green; for each "unknown" scenario we try to identify the fix to allow a manifest to be written; a temporary manifest pending outside verification is fine [V]
  sib: none -- a manifest in its real place that contradicts the result of its own run is what this forbids
  serves: N1 N4
  touches: D21 D27 D28 D67 D82 D83 D84 D97
# Gate question 1 of 9 (S1, raised by the drafter: D27's wording is general, yet D84, D97 and D67 write a manifest where the runner has declared it cannot see). Three options after a plain-words briefing (a manifest never contradicts the result of its own run; literal, no manifest wherever a declared blind spot exists; the first plus one more paragraph of documentation). The owner: "y1 - if you know it's green but maybe through a nonstandard channel, the manifest can be placed. if you cannot tell, regardless of the reason, and there's no way to discern, then the final manifest cannot be put in the right location as if green. for each "unknown" scenario we try to identify the fix to allow a manifest to be written." Restates D27 in full; the response is his words, with D27's clause on the temporary manifest kept. The interviewer's reading, said back to him: on Bun the runtime knows the run is red and the runner does not, so the manifest waits for the check (the nonstandard channel); in a declared blind spot the runtime itself ends green and nothing anywhere saw a failure, so the manifest agrees with the result of its run and is placed, the README declaring the blind spot; and wherever a manifest cannot be placed, finding the channel that would let it be is owed

D106 2026-11-29 [I>V]
  trig: the runner has evidence that a run is not completely green or is not done: timers that a step started are still pending when a test file ends, or a step started a worker of a kind this runtime cannot report on [I>V]
  resp: there's evidence that the run is not completely green (or it's not done), so those should not have a manifest; the cause is unknown, and the agent and developer have to figure out why it isn't green; we provide whatever diagnostic information about why it wasn't ruled green as a starting point to help narrow down causes [V]
  sib: none -- a manifest placed as if green over a run the runner knows it cannot judge is what this forbids
  serves: N1 N4 N2
  touches: D67 D84 D97 D105
# Gate question 1 of 9, continued. The owner challenged the interviewer's reading of D105 ("so those blind spots make me uncomfortable - because - correct me if i am wrong - you *cannot tell* if they are truly green?"); he was right. The interviewer separated three situations (the runtime knows and the runner does not, as on Bun; a failure nobody reports, as with a worker; work abandoned before it ran) and put three options (hold the manifest back whenever the runner can tell that something it cannot judge happened; keep the manifest and declare the blind spots; no final manifest on any runtime with a declared blind spot). The owner took the first; the response is his words. It widens D67 (the pending-timers line now goes with no manifest) and D84 and D97 (a started worker the runtime cannot report on holds the manifest back). NOT RULED: whether such a run is itself red or keeps the runtime's verdict. NOT PROVEN: that the runner can reliably notice a started worker without listening to it (the experiment showed one way of obtaining a worker that a watch would miss); abandoned work that is not a timer cannot be detected at all (spikes/verdict/REPORT.md V2 (c)) and stays a declared limit. Cost unmeasured: a suite that leaves timers running at the end of a test file gets no manifest on that runtime
# roads not taken: keep the manifest in a declared blind spot and say so in the README (the interviewer's first reading); no final manifest on any runtime that has a declared blind spot

N8 2026-11-29 [V] user 5
  need: the point of aBDD and particularly gnt/gct is the green is everything passed without any ambiguity; red and failure means something isn't right; it could be very minor, a typographical error, a late run, invisible characters, and we try to declare the error as clearly as possible, but it's up to the builder agent and developer to fix it; then there's confidence that when it passes, there were no false greens, hollow promises, blinds, or reward hacking, all to the best of our ability to discern [V]
# Gate, 2026-11-29. The owner's words, given when asked whether a run with evidence that it is not completely green is itself red. A reviewer had already named "one rule, one way to green" as a need he voiced that no N entry held (review B, possible blind:need). Weight is the interviewer's guess. It stands beside N1, which it states more strongly

D107 2026-11-29 [I>V]
  trig: the runner has evidence that a run is not completely green or is not done, as in D106 [I>V]
  resp: the run is red, never green with something unresolved behind it; the message declares as clearly as it can what the evidence is, and fixing it is the builder agent's and the developer's [I>V]
  sib: none -- a green light with an unresolved doubt behind it is what this forbids
  serves: N8 N1 N4 N2
  touches: D45 D67 D70 D106
# Gate question 1 of 9, continued: what "not ruled green" means for the run itself. Three options after a plain-words briefing (the run is red; the run keeps the runtime's verdict and only the manifest is withheld; the second now with the first named as the intended end, the interviewer's recommendation for want of any measurement). The owner invited pushback and ruled on principle: N8 above is his answer. The response here is the interviewer's wording of the first option under that principle. Cost UNMEASURED: a suite that leaves a timer running at the end of a test file goes from green to red on upgrading; timers set by libraries the author does not own are the likely source of reds the author cannot easily fix. The worker half waits on proof that a started worker can be noticed (D106)
# roads not taken: the run keeps the runtime's verdict and only the manifest is withheld (a green light with something unresolved behind it); that state now, with red as the intended end once the release candidate has shown the cost

D108 2026-11-29 [I+V]
  resp: before the release candidate the rule of D107 is measured on the owner's projects: how many test files end with a pending timer on each runtime, and whether those timers are the tests' own or a library's; a count that is not near zero comes back to the owner before the candidate; and the documentation tells users which patterns the rule meets and what to expect [I+V]
  -> structural
  serves: N8 N2
  touches: D47 D69 D107
# Gate question 1 of 9, closed. The interviewer pushed back on one point only, ruling D107 red without counting what it hits (timers started by libraries the author does not own; every other refusal of 0.13.0 was counted on about 7,600 definitions first), and put three options (measure before the release candidate; let the candidate be the measurement; do not count a timer the test did not start itself). The owner: "m1 - measure before the release candidate. definitely ok to to perform experiments and check the potential blast radius - then the documentation can alert users as to what patterns and what to expect". The documentation clause is his addition
# roads not taken: no measurement before the candidate; a timer the test did not start itself is not counted (the runner cannot reliably tell whose timer it is, and "not mine" becomes a place to hide)

D109 2026-11-29 [I>V]
  resp: on Bun the runners' own tests run the check of D82 as any Bun project would, and the existing reviewed scenarios that expect a manifest in place after a full run hold after it; their wording is kept, and on Bun "after a full run" is read as "after a full run and its check" [I>V]
  -> structural
  serves: N8 N3
  touches: D3 D82 D83 D101
# Gate question 2 of 9 (S30; raised independently by both reviewers). The runners' own suite runs under `bun test` on three operating systems (.github/workflows/ci.yml lines 38 to 50), and the manifest scenarios of features/run-manifest.feature ("a full run writes one account of every scenario", "failure is recorded, not hidden", "a stale todo is recorded as the failure it is", "a doctored account changes nothing", "identical results write identical bytes") expect a manifest in place; under D82 and D83 a Bun run without the check puts none there. SANCTIONED CHANGE 4, for the group; direction: rewords (a reading, on Bun only). Three options after a plain-words briefing (the runners' own tests run the check; these scenarios are not run on Bun; the runners' own tests are exempted from the temporary-name rule). The owner: "z1"
# roads not taken: these scenarios not run on the Bun lane (Bun proves less about the manifest than the other runtimes); a test-only exemption from the temporary-name rule (a way round a rule)

D110 2026-11-29 [I]
  trig: in the JavaScript runner a scenario ends a run with no result because the test file itself skipped it, and no tag on it names a need, so the run is red by D39 [I]
  resp: that run writes no manifest, since the outcome of one of its scenarios was never observed, and an older manifest on disk is left as it is; the runner's own checks of that test file still run [I]
  sib: none -- a manifest written for a run in which one scenario has no outcome is what this forbids
  serves: N1 N8
  touches: D3 D21 D39 D40
# settled from the record: gate questions Dr3 and O5, raised by the drafter and reviewer B (the sharding scenario D39 flips: does the red run write a manifest, and with which row; does the step "that shard's own checks ran and passed" stay; does D39 reach the Rust runner). D39 changes the verdict and removes "the note-and-no-manifest exception", saying nothing of a manifest; D21: no run deletes an older manifest; D3: an older scenario is edited only where 0.13.0 makes its sentence false, and neither "that shard's own checks ran and passed" nor "the manifest on disk is untouched" becomes false. verified: the existing contract already says "A partial run never writes. The file is written exactly once, when every registered scenario's outcome has been observed" (README, the manifest section), and a scenario the test file skipped has no observed outcome; the Rust runner's README has no way for a test file to skip a scenario itself (grep, 2026-11-29), so D39 is the JavaScript runner's, which D40's note already says. objection (the drafter's): the older rule says a red run still writes its failed rows -- falls to the same README sentence, a failed row being an observed outcome and a skipped test not. judged by the interviewer; awaiting ratification

D111 2026-11-29 [V] ratifies D110
  resp: so to me, this is red - the incorrect wrapping for os/platform specific scenarios - and a simple fix to make to unambiguous through the whole chain - feature file scenario - gherkin runner - acceptance criteria - tests [V]
  touches: D110
# The derivation was put to the owner (the README's "A partial run never writes", D21, D3, the Rust runner having no such skip); he asked for it to be explained further, then for the interviewer's recommendation (ratify: it follows D106 and D107, no row could be true, it changes as little as possible), then gave his own logic, recorded here as the ratification

D112 2026-11-29 [I>V] amends D52
  trig: a project whose feature files carry no need tag runs under `0.13.0` [I>V]
  resp: its manifest never carries the status that means a host could not run a scenario, only the statuses that exist today, and it sees no message about needs; everything else `0.13.0` changes applies to it as to any project and is listed in the upgrade section [I>V]
  sib: none -- the new status reaching the manifest of a project that never used a need is what this forbids
  serves: N3 N8
  touches: D37 D52 D68 D69
# Gate question 4 of 9 (S28; both reviewers): D52 as worded ("its runs, its messages and the bytes of its manifest are what they were") is contradicted for a project with no need tag by D28, D29, D82, D83 and D107. Put as three options (narrow it to host needs; withdraw it; keep it). The owner challenged the clause itself: "what is the purpose of the "nothing changes" clause? aren't we deliberately introducing potentially breaking changes - why would we think nothing changes from earlier feature files & step defs?" The interviewer: the broad wording was its own and wrong; the purpose is one regression guard, that host needs cost nothing to a project that does not use them, whose consumer is a manifest reader not yet taught the new status (D68: gherkin-trace throws on an unknown status). Two options then (keep the clause in that narrow form; drop it). The owner: "n1". Restates D52 in full, narrowed
# roads not taken: drop the clause (the guard would rest on the build's own tests); keep D52 as first worded (contradicted by five rulings)

D113 2026-11-29 [I+V] amends D47
  resp: the release candidates come one after the other: first a candidate of the JavaScript runner; once it is out, the owner turns to the Rust runner's candidate and works through what is specific to Rust; the owner's projects upgrade to each candidate, the consumer is invited to try them on his suites, and what they break is fixed before the real release [I+V]
  -> structural
  serves: N1 N3
  touches: D45 D46 D47 D73
# Gate question 5 of 9 (S19). The owner, to the split put to him: "when gct 0.13 gets built, let's revisit ambiguous greens. overall, if it is *impossible* in rust, obviously it's not needed - but we have to be certain of that - after gnt 0.13 rc is out, i will pivot to gct 0.13 rc and work through these rust specific issues". Restates D47 in full with the order of the two candidates, which is his. D46 (one 0.13.0 of both runners) and D73 (the three move in step) are not changed by it, in the interviewer's reading

D114 2026-11-29 [I+V] amends D46
  resp: `0.13.0` is one release of both runners together; both runners take the whole-sentence rule with its case-ignoring forms, the invisible characters and control codes, the early exit with the supervised copy and the clean exit that stays green, host needs in full, the manifest rules (never deleted, never a fragment, nothing else left on disk), a fixed name on each new refusal, and the refusal of two feature files that share a feature name; the JavaScript runner alone takes what does not exist in Rust: the two pattern flags, unreadable handlers, definitions frozen after the first lookup, the delivery of a refusal at load, timers, workers, the retry, the Bun check, the step lint, the wrapper skip and the name-filter messages; that each of these is impossible in Rust is made certain while the Rust candidate is built, and a scenario that reaches both runners is in both repositories in the same words [I+V]
  -> structural
  serves: N3
  touches: D40 D46 D65 D71 D91 D96
# Gate question 5 of 9. D46's list for the Rust runner was stated before D65, D71, D91, D95 and D96 said "both runners"; the interviewer put the split as a table sorted from each ruling's own words. The owner did not pick a letter; his words are in D113's note: "if it is *impossible* in rust, obviously it's not needed - but we have to be certain of that". Restates D46 in full; the certainty clause is his; the last clause (both repositories, the same words) is the seed's rule, put to him in the option and not objected to

D115 2026-11-29 [I+V]
  trig: the Rust runner's `0.13.0` candidate is being built [I+V]
  resp: ambiguous greens in the Rust runner are revisited then: a thread a step started that is still running or has crashed when the run ends, which D23 documents and does not detect, and anything on the JavaScript-only side of D114 that turns out to have a Rust counterpart; if it is impossible in Rust it is not needed, but that has to be certain [I+V]
  sib: none -- a doubtful green left in one runner because nobody looked is what this guards
  -> fence-deferred rust-ambiguous-greens
  serves: N8 N3
  touches: D23 D106 D107 D114
# Gate question 5 of 9. The interviewer named the gap: N8 and D107 rule evidence of an unfinished run red for timers and workers, which are JavaScript things, while D23 leaves the Rust thread case documented because a panic hook gave false reds. Three options (confirm the split, the thread case a named exception; confirm and reopen the thread case now; change the split). The owner's answer is the response's last clause and the trigger

# 2026-11-30, the measurement D108 orders has reported and been reviewed once (prep-0.13/spikes/pending/REPORT.md by the Sonnet builder, about 221K tokens; REVIEW.md from the Opus reviewer's report, about 204K tokens; read REVIEW.md first). TIMER RULE: the builder counted 1 of 62 test files across five of the owner's projects; the review found that an UNDER-COUNT: at least 3 of 62, all in treecontext-mcp, all the same test helper (a five-second wait left pending when a process exit wins a race, tests/journal/proc.ts:26), two of them through a deferred cleanup, which the builder's observer dropped. No library's timer was pending at the end of any file checked against the runtime's own count (49 of treecontext-mcp's 51 scenario files; all gnt, gherkin-trace and ccr files on Node). Four of the five projects set no timer inside a step. The observer also misses timers/promises setInterval, AbortSignal.timeout, a timer function captured before it loads, socket and child-process timeouts on some runtimes; and after a fetch with keep-alive it reports a pending immediate, a risk in the other direction seen in a planted case only. WORKER START: observable without a listener and without changing any verdict on Node and vitest in every way tried, on Deno by two means together, on Bun only in part (a named import of the Node-kind worker is not seen). The consumer's suites were not measured

D116 2026-11-30 [I>V]
  resp: the names users will see are proposed by the builder in one list as its first step and approved by the owner before anything is published under them: the status value for a scenario a host could not run, the spelling of a need tag, the short fixed name of each new refusal, and where and how a project declares a need and its check [I>V]
  -> structural
  serves: N2 N5
  touches: D35 D37 D71 D77
# Gate question 6 of 9 (S8, S9, S10: the drafter and reviewer B found these unnamed and nobody assigned to name them; D71 rules that a published name does not change). Three options after a plain-words briefing (the builder proposes one list and the owner approves it before publication; rule the names now; the builder decides). The owner: "w1"
# roads not taken: rule the names in the interview (a dozen decisions made before anyone has seen them in a real message); the builder decides (names that can never change chosen without the owner's eye)

D117 2026-11-30 [I>V] amends D106
  trig: the runner has evidence that a run is not completely green or is not done: a timer set during a scenario's life, by a step, by a cleanup the scenario deferred, or by work an earlier scenario left behind, is still pending when a test file ends; or a step started a worker of a kind this runtime cannot report on [I>V]
  resp: there's evidence that the run is not completely green (or it's not done), so those should not have a manifest; the cause is unknown, and the agent and developer have to figure out why it isn't green; we provide whatever diagnostic information about why it wasn't ruled green as a starting point to help narrow down causes [V]
  sib: none -- a manifest placed as if green over a run the runner knows it cannot judge is what this forbids
  serves: N1 N4 N2 N8
  touches: D67 D84 D97 D105 D106 D107 D108
# 2026-11-30, after the reviewed measurement. Restates D106 in full; the response is unchanged and is the owner's words; the trigger now names a deferred cleanup and leftover work, since two of the three test files the review found end with a timer set in a cleanup, and D67 already names leftover work. Shown to the owner as following from his rulings ("a run that is not done, whoever left the work"), with: exactly which kinds of pending work count is settled by the builder with a table of test cases starting from the review's twenty patterns (NOT RULED here), and on Bun the worker half stays a declared limit until a channel is found (a named import of the Node-kind worker is not seen there)

D118 2026-11-30 [I>V]
  trig: on Bun the check of D82 needs Bun's own report file for a run [I>V]
  resp: the report file is the check's own unless the project already asked Bun for one: by default the check has Bun write it outside the project's folders, reads it and removes it, and it is a temporary file in the sense of D93, with scenarios for its whole life; where the project's own Bun configuration names a report file, that file is the project's, the check reads it where it is and leaves it there, and it refuses, saying so, when it cannot show that the file belongs to this run [I>V]
  sib: none -- a report file left in a project by the check, or an older run's report read as this run's, is what this forbids
  serves: N1 N4 N8
  touches: D82 D83 D91 D93
# Gate question 7 of 9 (S33; reviewer B: no ruling says who sets up Bun's report file, where it lives or who removes it, and D93 names files "the runners write"). Checked on Bun 1.4.4 before the options were put (scratch runs, 2026-11-30): Bun writes a report only when asked and one file per run; the command line can place it outside the project; a report path in the project's own Bun configuration wins over the command line (3 of 3), so the check cannot always choose the place; a run that asks for no report leaves an older report untouched; none of the owner's projects asks Bun for a report today. Three options after a plain-words briefing (always the check's own file, a project whose configuration sends the report elsewhere being refused; always the project's file, D91 gaining an exception; the check's own unless the project already asked for one, the interviewer's recommendation: a report a project wants for its own continuous integration is nothing wrong, so refusing it would be a red with no fault behind it). The owner: "c". D91 stands as worded in the interviewer's reading: a file the project asked Bun for is not a thing the run left. ASSUMED, a design matter: the check starts Bun itself. NOT RULED: how the check shows that the project's report belongs to this run
# roads not taken: always the check's own file (a project with its own report goes red for no fault of its tests); always the project's file (a setup step more, a file left in the project, the old-file risk on every run)

D119 2026-11-30 [I>V]
  trig: either runner refuses something under a rule that `0.13.0` adds [I>V]
  resp: the refusal names a place as well as the fault: the feature file and line when the fault is in a feature file, the file and line of the code when it is in step code or in a declaration; where the runner cannot find the place it says so and does not guess [I>V]
  sib: none -- a refusal that names the fault and leaves its author to search for it is what this forbids
  serves: N2
  touches: D14 D36 D42 D50 D77
# Gate question 8 of 9 (S36; reviewer B: N2 asks for "what is wrong and where", and D14, D36, D42, D50 and D77 name the what only). Checked before the options were put: the runner knows the file and line of every tag; the JavaScript runner already reads its caller's file from the call stack (index.js, `callerFile`), the same frame carrying the line, and allows for no frame being readable; the Rust runner already records the caller's file and line for its definitions (harness.rs, `#[track_caller]`). The places shown to the owner: D14 the late definition; D36 the tag, or the declaration, whichever side exists; D42 and D50 the declaration, both declarations for a need declared twice; D77 the declaration whose check answered no. Three options after a plain-words briefing (one rule for every refusal `0.13.0` adds, the interviewer's recommendation; a place only where one line holds the fault; left to message design). The owner: "a". Where a project declares a need is the builder's proposal under D116
# roads not taken: a place only where one line holds the fault (a judgment per refusal, reopened by every new one); left to message design (the "where" of a weight-5 need held by nothing for these five)

N9 2026-11-30 [I+V] maintainer 3 amends N6
  need: I need gnt and gct to be built without the aBDD toolchain [V]
# Gate question 9 of 9, part 1 (R1; reviewer B: N6's second half, "a development dependency, never a build dependency", is a packaging mechanism and fails the swap test; the words being the owner's, the fix was left to him). Three options after a plain-words briefing (split it, the need keeping the first half and the second half recorded word for word as the means that serves it; keep N6 whole on his say-so; drop N6 as a need). The owner first asked whether adopting the aBDD toolchain meant needing it at build time; the answer, checked: no, the JavaScript runner has zero dependencies and neither docketry nor gherkin-trace among its development dependencies (package.json, 2026-11-30), it runs its own feature files with itself, and the docket lint is a separate step run at scoping and at the release gate (D86). The owner then: "a". Restates N6 with its first half alone; the weight is his, unchanged

D120 2026-11-30 [I+V]
  resp: the aBDD tools are a development dependency of the runners, never a build dependency [V]
  -> means N6
  serves: N6
  touches: D86 D87 D100
# Gate question 9 of 9, part 1: the second half of N6 as the owner worded it on 2026-11-28, moved from the need to the means that serves it, still binding. Said to him with the option: "development dependency" means a maintainer of the runners may use the aBDD tools, not that a contributor must install them to build or test

N10 2026-11-30 [I>V] user 4 amends N3
  need: I need both runners, on every runtime and operating system they support, to give the same verdict on the same suite, and to declare it where they cannot [I>V]
# Gate question 9 of 9, part 2 (S41; reviewer B, a possible need in the owner's words with no N entry: D93 "because they may be os specific for all we know", D20 "on every operating system alike"; N3 named runtimes only). Checked: the runners' own continuous integration already runs the Bun lane on Linux, macOS and Windows (.github/workflows/ci.yml). Three options after a plain-words briefing (widen N3, the interviewer's recommendation; a separate need; no change). The owner: "o1". Restates N3 in full with the operating systems added; the weight is the one he confirmed for N3
# Gate question 9 of 9, part 2, the other possible need (S40, simplicity; one remark of the owner's at D27, "simple is good, if we can reliable use bun to detect, that's preferred", after which the experiment showed the simple way unreliable and he chose the outside check, D82). Two options (no entry, the interviewer's recommendation: a preference between two means, N8 holding one way to green; a need of its own at low weight, capped by N1 and N8). The owner: "s1". No entry. The third possible need the reviewer named ("one rule", "one source of truth") is held by N8

N11 2026-11-30 [I>V] user 4 amends N10
  need: I need both runners, on every runtime and operating system they support, to give the same verdict on the same suite, and to declare it where they cannot [I>V]
  tension: N1 -- on Deno a worker failure the author listens to without marking it handled is red although Node and Bun are green, so honesty about the failure caps the same verdict there, by D84
  tension: N4 -- the same choice of D84, a failure reported where it can be seen in preference to a verdict made alike by hiding it
# Gate question 9 of 9, part 3 (S26; reviewer B: the owner made trade-offs between needs and the docket has no tension line). Four were shown to him in a table, each checked against its ruling's own text: D84 (the Deno-only red; N1 and N4 over N3); D18 (the Rust runner names every scenario that was running and the JavaScript runner one, running Rust scenarios one at a time having been declined as slower; speed over N3, speed being no recorded need and D63 declining any performance promise); D33 (the lint sights the wider rest forms and stays advisory; N1 held back); D81 (no need on a single row, the grammar unchanged; N5 held back). Three options (record all four, the interviewer's recommendation; only D84, the one case where both sides are recorded needs; none). The owner: "a. yes, some are decisions that while technically make gnt and gct perform difference in operation (faster in the case of gct), the final result should be the same - the manifest, etc." Restates N10 in full with the tension lines. The grammar's tension line joins two needs, so D84's is written here; the three whose winning side is no recorded need are written in prose on their ledger rows by the fix round: N3 (D18: the runners may differ in operation, in speed and in how many scenarios an early-exit line names, and not in the result), N1 (D33: a sighted way round the guard still runs), N5 (D81: a row with its own need is split out, the grammar staying as it is)
# The owner's addition, read by the interviewer as the measure for N3: a difference between the runners in how they operate is a trade-off he accepts; a difference in the final result, the verdict and the manifest, is not, except where a ruling declares one (D84 on Deno; D23 and D115 for a thread in the Rust runner, to be revisited)

N12 2026-11-30 [I+V] user 5 amends N1
  need: the point of aBDD and particularly gnt/gct is the green is everything passed without any ambiguity; red and failure means something isn't right; it could be very minor, a typographical error, a late run, invisible characters, and we try to declare the error as clearly as possible, but it's up to the builder agent and developer to fix it; then there's confidence that when it passes, there were no false greens, hollow promises, blinds, or reward hacking, all to the best of our ability to discern; and a green run and its manifest are a full account of what was bound, read and finished, or the run says what it left out [I+V]
# Gate question 9 of 9, part 4, at the weights. The owner, shown all eight needs with five of them at weight 5, asked "are n1 and n8 able to be consolidated?" The interviewer: they are one need said twice, N8 the principle in his words and N1 the interviewer's earlier wording for this release with a list attached; the one clause N8 lacks is "or the run says what it left out", which carries D37 (a host that could not run some scenarios is still green, those scenarios recorded under a status of their own) and D105 (a declared blind spot does not by itself turn a run red). Three options after a plain-words briefing (merge under N1's number, the interviewer's recommendation; keep both with a note; keep both and cut them apart as verdict and record). The owner: "A". Restates N1 in full: the owner's words of N8 unchanged, then the account clause of N1, which is the interviewer's and was accepted on 2026-11-28. The list of nine false greens leaves the need and goes to DESIGN.md as the scope of this release (fix round). The rulings that name N8 in their serves line (D107 D108 D109 D110 D112 D115 D117 D118) are read as serving N1; each also serves another need. Weight is the interviewer's guess until the owner sets it

D121 2026-11-30 [I>V] reverses N8
  resp: N8 is withdrawn as a need of its own; its words are the first part of N1 as N12 restates it [I>V]
  touches: N8 N12
# Gate question 9 of 9, part 4: the other half of the merge the owner took with "A"

D122 2026-11-30 [V] ratifies D121
  resp: A [V]
  touches: D121
# The owner's answer to the three options on N1 and N8 (merge under the number of N1; keep both; cut them apart as verdict and record), the first being the merge with N8 withdrawn as a separate row

N13 2026-11-30 [I>V] consumer 4 amends N5
  need: I need to skip scenarios a host cannot run, without hiding the skip from the runner [I>V]
# Gate question 9 of 9, part 4, the weights (S38, U1). The owner asked for all the weights in one list to recalibrate, and was shown them with the note that five of eight stood at 5. He asked whether N2 and N4 are the same thing (the interviewer: no, N2 is what the runner can see and must say precisely, N4 what it cannot see and must declare; 6 of their 26 and 29 rulings are shared; both kept), then: "n5 4". Restates N5 in full with the weight he set; the words are unchanged
# Gate question 9 of 9, part 4, closed. After the merge of N8 into N1 (N12) the owner was shown the seven needs and their weights (N1 5, N2 5, N3 4, N4 5, N5 4, N6 3, N7 3), the weights of N1 and N7 marked as the interviewer's guesses. The owner: "confirm". All seven weights are now his. The gate read is complete: nine groups returned and put; entries from the gate D104 to D122 and N8 to N13

D123 2026-11-30 [I+V] amends D113
  resp: the release candidates of the two runners are published at the same time; the JavaScript runner's candidate is built first and held, the Rust runner's is then brought to parity and what is specific to Rust is worked through, and only then are both published together; the owner's projects upgrade to each candidate, the users of each runner are invited to try them on their suites, and what they break is fixed before the real release [I+V]
  -> structural
  serves: N1 N3
  touches: D45 D46 D47 D68 D73 D113 D114 D115
# After the gate, 2026-11-30, at the week's work plan. The owner laid out the order (finish the JavaScript runner's candidate "but do not release yet", bring the Rust runner to parity, then gherkin-trace, then release all three); the interviewer pointed out that D113 had the JavaScript candidate published before the turn to Rust, and asked which he meant. The owner: "i think we should release rc versions of gnt and gct 0.13 series at the same time. [...]" (his reason, about who uses which runner, is left out of the public record). Restates D113 in full with the publication made simultaneous; the order of the work is unchanged and is his of 2026-11-29. Who is invited to try each candidate follows from his sentence: the users of each runner (D47 said "the consumer"). D68 stands: gherkin-trace is taught the new status and released before the candidates. Consequence said to him: what D115 revisits in Rust is settled before either candidate is seen
# roads not taken: the JavaScript candidate published first and the Rust one after (D113 as first ruled: each runner's heavier user would have seen only one half of the pair)

D124 2026-11-30 [I>V] amends D117
  trig: the runner has evidence that a run is not completely green or is not done: a timer set during a scenario's life, by a step, by a cleanup the scenario deferred, or by work an earlier scenario left behind, is still pending when a test file ends; or a step started a worker of a kind this runtime cannot report on, whether or not that worker's code fails [I>V]
  resp: there's evidence that the run is not completely green (or it's not done), so those should not have a manifest; the cause is unknown, and the agent and developer have to figure out why it isn't green; we provide whatever diagnostic information about why it wasn't ruled green as a starting point to help narrow down causes; for a worker the message names its kind and the two ways out: a kind of worker this runtime does report on, or a host need on the scenario so that this runtime records it as not run here [I+V]
  sib: none -- a manifest placed as if green over a run the runner knows it cannot judge is what this forbids
  serves: N1 N4 N2
  touches: D35 D67 D84 D97 D105 D106 D107 D108 D117
# After the gate, 2026-11-30, question 1 of the fix round (raised by the drafter: as worded D117 fires when such a worker is started, so a step whose worker runs cleanly is red on that runtime). Checked before the options were put: the kinds are the Node kind on Deno and the browser kind on Bun, and the runner can see both start in the ways tried (spikes/pending/REVIEW.md); none of the owner's five projects starts a worker in a step (search of their step and test files, 2026-11-30). Three options after a plain-words briefing (red whenever such a worker is started, the message giving both ways out, the interviewer's recommendation: the runner cannot tell a clean worker from a failed one there, and the author has a one-line fix, the condition the owner set at D84; red only on a sign of failure, there being none; green with a line and no manifest, the state D107 forbids). The owner: "A". Restates D117 in full; the response is his words of D106 with the last clause added from the option he took
# roads not taken: red only when there is a sign that the worker failed (on these runtimes there is none, so the green D106 ruled out would return); green with a printed line and no manifest (a green light with a doubt behind it)
# Correction to the note on D117: its example for Bun ("a named import of the Node-kind worker is not seen there") is not a kind Bun cannot report on, since Bun does report the failure of a Node-kind worker (the note on D97); the kind Bun cannot report on is the browser kind. What stays a declared limit on Bun is a browser-kind worker obtained in a way the runner does not notice

D125 2026-11-30 [I] amends D84
  trig: on Deno a step starts a worker whose code fails, or a worker of the Node kind [I]
  resp: a worker of the browser kind that nobody listens to turns the run red on Deno, through the same listener as D29; where the author's own code listens to the worker without marking the failure as handled, the run is red on Deno although it is green on Node and Bun, the message says to mark the failure as handled, and the README lists the difference; a worker of the Node kind, whose failure Deno does not report, turns the run red on Deno and leaves no manifest whenever a step starts one, by D124, and the README says so, with a test that expects Deno to report nothing of such a failure [I]
  sib: none -- a worker failure green on one runtime with nothing said is what this forbids
  serves: N3 N4 N2
  touches: D29 D31 D66 D84 D107 D124
# settled from the record: raised by the drafter (D84 as written says the failure of a Node-kind worker "is not seen on Deno, and the README says so", a green; D106's note says it widens D84, and no entry restated it). D107: a run with such evidence is red; D124: whenever such a worker is started. Restates D84 in full with its last clause brought into line; the first two clauses are unchanged. awaiting ratification

D126 2026-11-30 [I] amends D97
  trig: on Bun a step starts a worker of the browser kind [I]
  resp: the run is red on Bun and leaves no manifest, by D124, whether or not the worker's code fails and whether or not anything listens to it, since Bun reports nothing of such a worker's failure; the README says so beside the other differences between runtimes, with a test that expects Bun to report nothing of such a failure [I]
  sib: none -- a gap that is known and not declared is what this forbids
  serves: N3 N4
  touches: D66 D82 D84 D97 D107 D124
# settled from the record: raised by the drafter (D97 as written says "the run is green on Bun"; D106's note says it widens D97, and no entry restated it). Same derivation as D125. Restates D97 in full. awaiting ratification

D127 2026-11-30 [V] ratifies D125
  resp: a [V]
  touches: D125
# The derivation was put to the owner first (D107: a run with such evidence is red; D124: the evidence is the worker being started; the first two clauses of D84 unchanged), with the note that the small test behind each README line (D66) now also signals when the rule can be relaxed for a runtime; three options (ratify both, send back, discuss first). His answer covers D125 and D126

D128 2026-11-30 [V] ratifies D126
  resp: a [V]
  touches: D126
# The same answer as D127, D125 and D126 having been put to the owner together

D129 2026-11-30 [I>V]
  trig: on Bun the check that follows the tests puts no manifest in its real place, because the manifest disagrees with how Bun ended or with Bun's report file, or because it cannot show that the project's report file belongs to this run [I>V]
  resp: the check ends with a failure code, although every test may have passed, and says what stopped it and how to put it right [I>V]
  sib: none -- a green result beside a manifest on disk that an earlier run wrote is what this forbids
  serves: N1 N4 N2
  touches: D21 D75 D83 D107 D118
# After the gate, 2026-11-30, question 3 of the fix round (raised by the drafter: D83 and D118 say what becomes of the manifest and that the check says why, and neither says how the check itself ends). Three options after a plain-words briefing (a failure code whenever the check places no manifest, the interviewer's recommendation: by D21 the older manifest is still on disk, and a green result would leave it to be read as this run's; Bun's own code with the reason printed; a failure code for a disagreement only). The owner: "a". Not ruled: the case of a project that does not run the check at all, which D83 already settles (no manifest, and the run says so)
# roads not taken: the check ends with Bun's own code (green beside an out-of-date manifest, one printed line the only sign); a failure code for a disagreement and Bun's own code for the report file (two rules for one command)

# The owner's read, 2026-11-30 (depth: everything, in sittings, heaviest needs first, each scenario in full with what it does not prove). Sitting 1 of 5: manifest-integrity.feature, sixteen scenarios and outlines shown. His corrections by scenario number, each applied as drafting unless an entry below says otherwise: 1, rows for all the known refusals (now fifteen rows); 3, the clean-up after a successful move (a line added); 7 and 11, the failure code from the check (D129; lines added, the interviewer's proposal, agreed); 12, "wouldn't a failed run mean that a manifest shouldn't be generated, or a manifest is generated but it states the run failed? not clear what the reporting should be" (answered from the older reviewed contract: a complete run with a failing scenario writes a manifest whose row says failed; a run that could not finish or cannot be judged writes none; the rows reworded, and one scenario added for the Bun check placing a manifest that records a failure, read from D82); 15, "this needs to be cleaned up - what was the actual intent?" (rewritten to the harm: after a killed run of the Rust runner a later run that ends early names only its own scenarios). Scenarios 9, 10, 13, 14 and 16 led to D130, D131 and D132

D130 2026-11-30 [I+V] ! amends D83
  trig: a full run ends on Bun and the check finds that the manifest disagrees with how the process ended or with Bun's own report file; or a project that asked for a manifest starts a full run on Bun without the check [I+V]
  resp: no manifest is put in its real place; with the check, it says what disagreed; without the check the run is red, since a run with no manifest where one was asked for is not completely green, and the message says to run the tests through the check; a project that asked for no manifest is not touched by this [I+V]
  serves: N1 N4 N2
  touches: D27 D82 D83 D107 D129
# The read, sitting 1, scenario 10 (a Bun project that does not run the check stayed green with one printed line and an older manifest on disk). The owner: "this is an inconsistent state. it isn't completely green because the manifest and verdict do not agree - there's no manifest because it wasn't checked and returned to the proper location. a number of perfectly innocuous reasons, but there's no manifest, so by definition something went wrong (even if the run was green and the true manifest is just in the wrong location). am i oversimplifying the situation?" The interviewer: no; its own distinction (Bun's verdict can be trusted) was beside the point, a green result beside an out-of-date manifest being what it had argued against at D129; two limits put to him: the manifest is opt-in, so only a project that asked for one is reached, and the runner can know that no check is coming only if the check starts Bun and announces itself (the assumption of D118's note). Cost said to him: every Bun project with a manifest changes its test command on upgrading, or goes red with the fix in the message. The owner: "confirm p1/p2/p3". Restates D83 in full
# roads not taken: the run stays green and says that on Bun a manifest is put in place only by the check (D83 as first ruled)

D131 2026-11-30 [I>V]
  trig: on Bun the check has to show that a report file and a temporary manifest belong to the run it started [I>V]
  resp: before starting Bun the check records the `SHA-256` of whatever is at the report file's path, or that nothing is there; afterwards the file must exist with a different `SHA-256`, and must list exactly the scenarios of the temporary manifest; the temporary manifest carries a run id that the check made and handed to the runner, and the check places only a manifest that carries its own id; where any of these fails the check refuses, as D118 and D129 rule [I>V]
  sib: none -- an older run's report, or another run's manifest, taken for this run's is what this forbids
  serves: N1 N4
  touches: D82 D118 D129
# The read, sitting 1, scenario 9. The owner: "can we add more tags/metadata/signature/hash into the report file and run to help insure we are matching the right report to run? seems like we use a lot of sha256 around here." Checked on Bun 1.4.4 (scratch runs, 2026-11-30): Bun's report holds test names, file, line, timings and a host name, and no run id, no timestamp and no field a caller can add to, so the report itself cannot be signed; it can be tied to the run from outside. The four checks were put to him as the proposal; "confirm p1/p2/p3". Fills what D118's note left not ruled. Still assumed: the check starts Bun itself

D132 2026-11-30 [I+V] amends D91
  trig: a run of either runner has ended, whether it finished, failed or was killed, and a later run starts in the same project [I+V]
  resp: the only things a run leaves in a project's folders are the manifest in its real place and at most one temporary manifest for each manifest, beside it, under a name derived from that manifest, so the same for the same manifest and different for different ones; the temporary manifest carries a mark saying it is the runner's, the id of its run and a `SHA-256` of its rows; after a successful check it is gone, having been moved into place; after a failed check or a killed run it stays as a record of what that run saw, until the next run replaces it; a file under that name that does not carry the mark is never touched, and the run refuses and says so; a later run clears any other temporary file of its own that an earlier run left [I+V]
  sib: none -- a leftover temporary manifest committed by mistake or read as the real one, and a project's own file overwritten by a run, are what this forbids
  serves: N1 N4
  touches: D62 D82 D18 D91 D93 D131
# The read, sitting 1, scenarios 13, 14 and 16. The owner on the name: "reproducible/deterministic name - it doesn't need to literally be the same name everytime. i would argue same name creates collisions and overwrites, whereas reproducible/deterministic is safer but feel free to push back"; on clean-up: "we seem to be having a recurring question of temporary file clean up - what do you suggest? it doesn't seem to be a lot, and is a record in and of itself". The interviewer pushed back on one point: a name that differs with every run prevents overwrites and lets leftovers pile up, and clearing them needs a way to tell a dead run's file from a live one; it proposed "deterministic" as derived from the manifest, the run's identity inside the file, a second run overwriting the file and the first run's check refusing on the foreign run id; the leftover kept as a record until the next run replaces it; and a file of that name without the mark never touched. The owner: "confirm p1/p2/p3". Restates D91 in full. The words "on Bun before the check has run" leave the response, D62's temporary file existing for a moment on every runtime
# roads not taken: a name that differs with every run (leftovers accumulate; clearing them needs a liveness test); one name fixed for every manifest (D91 as first ruled read that way to the owner); clearing a leftover as soon as a check fails (the record of what that run saw is lost)

D133 2026-11-30 [I>V]
  resp: the manifest status of a scenario that a host could not run is spelled `unmet`; it is the first name approved from the list of D116, taken ahead of the rest so that gherkin-trace can be taught it before the release candidates [I>V]
  -> structural
  serves: N5 N2
  touches: D37 D68 D71 D116
# During the read, 2026-11-30. The owner asked whether work on gherkin-trace could start in parallel; it depends only on this name, and he asked for a recommendation. Checked: the five values today are `passed`, `failed`, `skipped`, `todo`, `unbound`, each one lowercase word (README; gherkin-trace src/manifest.js); gherkin-trace treats only `passed` as green. Put with four alternatives and the weakness of each (`host-skipped`: holds "skipped", so a loose match confuses the two kinds D68 kept apart, and the only hyphen; `unsupported`: the README's word for syntax the parser refuses; `unavailable`: vague; `unrunnable`: sounds permanent); the recommendation `unmet` for using the contract's own word, a need the host does not meet, and sitting beside `unbound`; its weakness, that read cold it does not say what was unmet. The owner: "ok with unmet"
# roads not taken: `host-skipped`; `unsupported`; `unavailable`; `unrunnable`

# The owner's read, sitting 2 of 5: failures-outside-a-step.feature and runs-that-end-early.feature, twenty-four scenarios and outlines shown. Four corrections proposed by the interviewer and agreed ("agree with corrections"), applied as drafting: the two D28 scenarios assert the failure code (D28's own reason speaks of a red run); the D30 scenario asserts the failure code in place of "the run is refused and red"; Bun leaves the scenario of a worker the author listens to (see D135); the D67 line is shown as part of the red run's message, one account and not two. The clean-exit scenarios (D57, D103) led to D134

D134 2026-11-30 [I+V]
  trig: a full run of a project that asked for a manifest has ended, with its check where one follows, in either runner and on any runtime, and no manifest of that run is in its real place [I+V]
  resp: if there's no manifest when it is requested, the run cannot be green by definition: the run is red and says why its manifest was not placed; a run that is not a full run places no manifest, as today, and is not touched by this [I+V]
  sib: none -- a green result with no account of the run, where an account was asked for, is what this forbids
  serves: N1 N4 N2
  touches: D17 D57 D75 D103 D107 D129 D130
# The read, sitting 2, the clean-exit scenarios: the interviewer pointed out that nothing covered a clean run that something ends before its manifest is placed, a green with no manifest. The owner: "for sc 22-23, it stands to reason if there's no manifest (when it is requested) cannot be green by definition?" He had said the same of Bun in sitting 1 ("there's no manifest, so by definition something went wrong"), which D130 rules for a run without the check; this is the general rule and D130 its instance. Checked against the record: every ruling that withholds a manifest already makes the run red (D28 by its reason, D30, D110, D124, D129, D130); D57 and D103 keep a clean exit green, which now holds where the manifest asked for is already in place or none was asked for; a run of some test files or with a name filter writes no manifest and is correct as it is (README, the manifest section), hence the last clause, the interviewer's. The runner can turn an exiting process red: it is the mechanism of D18
# roads not taken: none put; the owner stated the rule

D135 2026-11-30 [I] amends D125
  trig: on Deno a step starts a worker whose code fails, or a worker of the Node kind [I]
  resp: a worker of the browser kind that nobody listens to turns the run red on Deno, through the same listener as D29; where the author's own code listens to the worker without marking the failure as handled, the run is red on Deno although it is green on Node, the message says to mark the failure as handled, and the README lists the difference; a worker of the Node kind, whose failure Deno does not report, turns the run red on Deno and leaves no manifest whenever a step starts one, by D124, and the README says so, with a test that expects Deno to report nothing of such a failure [I]
  sib: none -- a worker failure green on one runtime with nothing said is what this forbids
  serves: N3 N4 N2
  touches: D29 D31 D66 D84 D107 D124 D125 D126
# settled from the record: found by the interviewer at the read, sitting 2. D125 kept the words of D84 "green on Node and Bun" for a browser-kind worker the author listens to; D126, ratified with it, makes any browser-kind worker a step starts red on Bun. The two cannot both hold on Bun; D126 is the rule there. Restates D125 in full with "and Bun" removed and nothing else changed. awaiting ratification

D136 2026-11-30 [V] ratifies D135
  resp: i accept your recommendations [V]
  touches: D135
# The read, sitting 3. D135 was put to the owner as the interviewer's own mistake (D125 kept "green on Node and Bun" where D126 makes Bun red), with the corrections proposed for the sitting; his one answer covers both

# The owner's read, sitting 3 of 5: whole-sentence-patterns.feature, step-code-the-runner-reads.feature, frozen-definitions.feature and invisible-characters.feature, twenty-five scenarios and outlines shown. Corrections proposed by the interviewer and accepted ("i accept your recommendations"), applied as drafting: the refusals of D5, D6, D8 and D11, and the D14 scenario of a tool between two runs, name the file and line of the definition (D119 reaches every refusal `0.13.0` adds; these named the pattern only); the D14 scenario of a definition made during a run asserts the failure code. The refused set of characters was raised by the interviewer as what the file does not prove; see the entry that follows

D137 2026-11-30 [I>V]
  trig: a feature file holds, anywhere in it, a character that makes text display in another order than it is stored, a character that cannot be seen, or a character that looks like an ordinary space and is not one: the bidirectional controls `U+061C`, `U+200E`, `U+200F`, `U+202A` to `U+202E` and `U+2066` to `U+2069`; the zero-width and invisible characters `U+00AD`, `U+034F`, `U+180E`, `U+200B`, `U+200C`, `U+200D` and `U+2060` to `U+2064`; the space look-alikes `U+00A0`, `U+1680`, `U+2000` to `U+200A`, `U+202F`, `U+205F` and `U+3000` [I>V]
  resp: both runners refuse the file by the same rule and in the same words as for the invisible characters of D16, naming the file, the line, the column and the character, and run nothing from it; the refused set is this fixed list of character numbers, the same in both runners, and does not follow later versions of Unicode [I>V]
  sib: none -- a sentence that a reader sees one way and the runner matches another is what this forbids
  serves: N1 N2 N3
  touches: D15 D16 D65 D69 D70
# The read, sitting 3, raised by the interviewer as what invisible-characters.feature does not prove: the release names "an invisible character in a feature file" among its false greens and refuses seven characters, five that the runners could break lines on differently and two that begin a terminal control code; nothing ruled the rest. The owner: "i see why they are an issue - your recommendation is unclear, but i feel they should be accounted for in the scenario and not allowed - am i misreading?" Measured before the options were put (a scan of every feature file under the owner's projects, 13,709 files with their copies in worktrees, 2026-11-30): bidirectional controls in none; zero-width characters in one deliberate test file of an evidence folder; space look-alikes in one real file, a docketry scenario that holds a non-breaking space on purpose to test a near-miss, and in two evidence files. Cost that cannot be measured, said to him: Persian and several Indic scripts spell ordinary words with a zero-width character, Arabic and Hebrew text carries direction marks, French typography puts a non-breaking space before some punctuation. Three options after a plain-words briefing (refuse all three groups, the interviewer's recommendation; the bidirectional and zero-width groups only; keep the seven and say so). The owner: "A". Follows for the build: the docketry scenario names its character by number and builds the text in step code; the upgrade section lists the set (D69); the refusal has its admission record (D70)
# roads not taken: space look-alikes left allowed (a pasted non-breaking space, the commonest of the three, still passes and shows as a sentence with no step code); the seven only, the rest declared unchecked (the headline false green left open for most invisible characters)

D138 2026-11-30 [I+V]
  trig: a user asks to write feature files in a language whose spelling needs a character that D137 refuses [I+V]
  resp: until then there is no escaped form and no allowance for these characters; a text that needs one names it by its number and builds it in step code; when the request comes, an escaped form written visibly in the feature file is one answer to weigh, and a declaration of the characters a project admits another [I+V]
  sib: none -- an escape syntax added to both runners for a user nobody has met is what this avoids
  -> fence-deferred refused-characters-other-languages
  serves: N3
  touches: D88 D137
# The read, sitting 3. The owner, taking the first option of D137: "if there's a request for these other languages, would escaping them be allowed?" The interviewer: yes in principle, an escape is visible to a reader and so keeps "a feature file means what a reader sees in it"; it is a change to the grammar of feature files in both runners, and the escape questions the consumer raised are already deferred with typed step arguments (D88); for a language that needs the character inside ordinary words an escape in every word would be unreadable, and a declaration by the project of the characters it admits is the likelier answer; which of the two is decided on the request

# The owner's read, sitting 4 of 5: host-needs.feature, how-a-refusal-arrives.feature, feature-names.feature, name-filters.feature and step-lint-rest-form.feature, twenty-four scenarios and outlines shown. Proposed by the interviewer and accepted ("accept recs"): a row for the characters of D137 in the outline of fixed names (D71), applied as drafting; and D139

D139 2026-11-30 [I>V] ! amends D36
  trig: a feature file's tag names a need the project has not declared, in any run; or, in a full run, the project declares a need that no scenario's tag names [I>V]
  resp: the run is red and the message names the need and which side is missing; whether a declared need is used is judged on a full run only, so a run of some test files, or a run with a name filter, is never red for a declared need that the scenarios it runs do not use [I>V]
  serves: N5 N2
  touches: D35 D36 D53 D119 D134
# The read, sitting 4, raised by the interviewer as what the scenario of an unused need does not prove: a run of one test file whose scenarios do not use a need that scenarios elsewhere do use would be red as D36 was worded; D53 already rules the same thing out on vitest, where a directory is judged as a whole, and nothing ruled it for a single test file or a name filter on the other runtimes. Put with the recommendation to judge it on full runs only. The owner: "accept recs". Restates D36 in full; the first half, a tag naming an undeclared need, holds in every run as before
# roads not taken: none put beyond the wording of D36 as it stood (a partial run red for a need its own scenarios do not use)

# The owner's read, sitting 5 of 5: host-skips-in-the-verdict.feature, sixteen scenarios and outlines shown, with the approved status `unmet` (D133) written into the scenarios that had said "a status meaning this host could not run it". Proposed by the interviewer and agreed ("i agree with sitting 5 recs"): one wording pass over the thirteen files in which "the run is red" and "the run is green" in a Then become what an outsider observes, a failure code or a success code from the process; no meaning changes. Shown as what the file does not prove and left as ruled: which host's manifest a project commits (a README sentence, nothing enforces it); a false need on a host not declared to have everything (D78)

D140 2026-11-30 [I>V]
  resp: a need tag is spelled `@needs:` followed by the need's name, as in `@needs:sandbox`; the name is lowercase letters, digits and hyphens and begins with a letter; a scenario with several needs carries several such tags; it is the second name approved from the list of D116, taken ahead of the rest because gherkin-trace has to tell a need tag from any other tag by its text alone [I>V]
  -> structural
  serves: N5 N2
  touches: D35 D49 D116 D133
# During the read, 2026-11-30, asked for by the gherkin-trace side, which reads old revisions of feature files and nothing else, and needs a need tag to be recognisable from its text, free of collision with tags in use, and to yield the need's name. Counted first: in five of the owner's projects 1,356 ruling-id tags, 46 of a second id shape, 34 plain words and the three built-in tags, none holding a colon. Put with four alternatives and the weakness of each (`@needs-sandbox`: a project's plain tag of that shape would be read as a need; `@requires:sandbox`: a second word for one idea; `@host:sandbox`: reads as naming a host; a plain word: not recognisable, collides with ordinary tags). The owner: "attack your own needs recommendation. if it holds up, send proposal to gt instance". The attack, run the same day: today's parser and strict feature lint take the tag whole and report nothing; the docket lint reports nothing with such tags in a corpus; the Rust runner splits tags on spaces as the JavaScript runner does; tags do not reach test names, so the colon cannot disturb a name filter; an older runner treats the tag as inert, so the scenario runs and fails loudly on a host that lacks the need, never green; gherkin-trace already carries a scenario's tags. Weaknesses that stand: "need" is also the ledger's word for a user need, a mild clash of vocabulary; written outside backticks on a code-hosting site the tag reads as a mention of a user, as the built-in tags do; not checked against editors' syntax colouring. Held up

D141 2026-11-30 [I>V]
  trig: a tag in a feature file is nearly a need tag and is not one: {`@need:sandbox` | `@Needs:sandbox` | `@needs:Sandbox` | `@needs:`} [I>V]
  resp: both runners refuse the feature file, naming the tag, the file and the line and saying how a need tag is written, by the rule that already refuses a near-miss of the skip tag; nothing from the file runs [I>V]
  sib: none -- a tag that is almost a need tag and silently does nothing is what this forbids
  spread: A tag that is nearly a need tag is refused: <tag>
  serves: N5 N2 N1
  touches: D36 D119 D140
# Part of the recommendation the owner read with D140 ("near-misses are refused loudly, by the rule that already protects the skip tag"). Not ruled, raised by the attack and left on the builder's list: whether every other tag that begins with the letters of "need" (such as one written with a hyphen in place of the colon) is refused as a near-miss too; the interviewer leans yes, at the cost that a project's existing plain tag of that shape must be renamed

D142 2026-11-30 [V] signs D141
  resp: i agree with sitting `5` recs and sign the contract [V]
  touches: D141
# The owner's read is complete: depth "everything", five sittings on 2026-11-30, every scenario and outline shown in full with what it does not prove, each rewrite shown again after its sitting. Signed state: 13 feature files, 86 scenarios, 31 scenario outlines; entries D1 to D141 and N1 to N13 as in effect at this date. The read added D130 to D141; its corrections are recorded by sitting in the notes above

# After the signature, 2026-11-30: the build's first step, the list of names D116 orders. Drafted by one Opus agent (scope/0.13/NAMES-PROPOSAL.md); the owner asked whether an adversarial review had found it complete, and it had not been run. Then, one after another: a census of the docket by the interviewer (every ruling in effect that refuses or turns a run red against the names); an Opus adversarial review, read-only (scope/0.13/NAMES-REVIEW.md: five blockers, two of which overturned recommendations the interviewer had already put to the owner, on the near-miss rule and on placing the manifest); a fix round by the original proposer; a second read by a different model, which could run nothing (scope/0.13/NAMES-REVIEW-2.md, "not yet"); a triage by the original proposer, which reproduced what can be run on Bun and Deno (65 findings: 34 real, 27 questions of design, 3 not real, 1 unreachable). Revision 3 is in two parts: A, what a user types or reads, put to the owner; B, 31 questions of design handed to the units that build them and not put for approval. Process ruled by the owner on the way: reviews run one after another and not side by side; an outside-model review goes through one dispatcher

D143 2026-11-30 [I>V]
  resp: the names of part A of the proposal, revision `3`, are approved: every refusal and red that `0.13.0` adds prints as its place, then the word `error` with the name in square brackets, then its message, the form the lint already prints; the names listed there are the names; six of them are reserved, their meaning fixed and their wording settled in the build (`bun-exit-disagrees`, `bun-report-disagrees`, `needs-disagree`, `bun-pending-file-changed`, `bun-check-argument`, `bun-shared-manifest`); the messages of the Bun check carry names as a runner's refusals do; a need is declared with `need(name, explanation, check)` in a list passed as `needs`, and in the Rust runner with `.need(...)`; a host that has every need is declared with `everyNeedMet: true`, and in the Rust runner with `.every_need_met()`; a pending file is its manifest's name with `.pending` added; the Bun check is the command `gnt-bun-test`, and its environment variable is `GNT_BUN_RUN`; a name once published does not change, and wording may still be improved before publication [I>V]
  -> structural
  serves: N2 N5
  touches: D71 D116 D133 D140
# The owner: "approve a, acception recomend four choicies, allow n11". He had said of the list "these names don't mean much to me" and asked that the review find it complete and sound; the basis put to him: every refusal `0.13.0` adds has a name, each name attacked twice by different models, the real findings reproduced before they were fixed. Settles what DESIGN.md listed as not ruled: whether the Bun check's messages carry names (yes, the third of the four choices). Not approved, by design: part B of the proposal. For the owner to do before publication: reserve the package name `gnt-bun-test` on the registry

D144 2026-11-30 [I>V] amends D141
  trig: a tag line in a feature file holds something that is nearly a need tag and is not one: a tag that begins `@need` or `@needs`, in any letter case, followed by {`:` | `=` | `(` | `/` | `.`} and not a correct need tag; a bare `@needs` or `@need`; a word with no `@` on a tag line that holds a need tag; a word that begins `need:` or `needs:` with no `@`; or, where the project declares a need, a tag `@need-` or `@needs-` followed by that need's name, or a tag of another word, a colon and that need's name [I>V]
  resp: both runners refuse the feature file, naming the tag or the word, the file and the line and saying how a need tag is written, by the rule that already refuses a near-miss of the skip tag; nothing from the file runs; a project that uses no need tag and declares no need meets this only for a bare `@needs` or `@need` and for a tag that begins with one of them and one of the five marks [I>V]
  sib: none -- a tag that is almost a need tag and silently does nothing is what this forbids
  spread: A tag that is nearly a need tag is refused: <tag>
  serves: N5 N2 N1
  touches: D36 D112 D119 D140 D141
# The first of the four choices, with the rule of the proposal's part A. History: the interviewer first leaned to refusing every tag that begins with the letters of "need"; the adversarial review showed that this gives a message about needs to a project that uses none, against D112; the narrower rule keeps to tags no project would write as ordinary tags, and lets the runner, which knows the declarations, catch a hyphen in place of the colon. On a bare `@needs` or `@need` the owner took the recommendation to refuse it, which catches a need written with a space in place of the colon, at the cost that a project with a plain tag spelled exactly so sees a message about needs: an exception to the letter of D112 that he accepted; a scan of 11,670 feature files of his projects found no such tag. Restates D141 in full
# roads not taken: every tag that begins with the letters of "need" (a needs message for an ordinary tag such as one ending in "-review"); the four shapes of D141 only (a capital letter or an underscore passes in silence); a bare `@needs` left alone (a need written with a space is silently inert)

D145 2026-11-30 [I>V]
  trig: two scenarios in one folder would get the same test name, as when a feature name or a title holds the mark that joins a feature's name to a title [I>V]
  resp: both runners refuse the pair under the name `duplicate-test-name`, naming both scenarios and their files and lines, so that a test name points at exactly one scenario [I>V]
  sib: none -- two scenarios behind one test name, of which a report can show only one, is what this forbids
  serves: N2 N1
  touches: D95 D96 D119 D143
# The second of the four choices. Found by the second review and proved from the code by the proposer: D95 promises that a test name points at one scenario, and D96 refuses two feature files with one feature name, yet a feature name or a title that itself holds the joining mark can make two different pairs spell one test name. Three options (refuse the pair, the recommendation; refuse the mark inside names and titles in the parser, which narrows the grammar for a rare case; leave it, D95 then being false for such a pair). The owner took the recommendation
# roads not taken: the joining mark refused inside feature names and titles; left as it was

D146 2026-11-30 [I>V] amends D35
  trig: a scenario cannot run on some hosts, and its feature file carries a tag on it naming what the scenario needs of a host; the project declares each such need once for each feature directory that uses it, with the check that decides whether this host has it [I>V]
  resp: the runner knows from the tag and the declaration, and from nothing else, which scenarios this host cannot run and what they lack; the need's name is the reason a reader sees; nothing is declared twice within a directory, and one need declared from two places in one process is refused [I>V]
  sib: D36
  serves: N5 N1
  touches: D35 D50 D53 D139 D143
# The fourth of the four choices: D35 said "the project declares each such need once", and no runtime sees a whole project in one process, so a rule per project could not be checked; per feature directory is how the debt register and the manifest already work. The guard against one need declared from two places with different checks was the adversarial review's condition for this choice; how the guard is built is a question of the build (part B). Cost said to the owner: one shared list passed to every directory is red with an unused need in each, so a project splits its list. Restates D35 in full
# roads not taken: per project (no runtime can judge it)

N14 2026-11-30 [I>V] user 4 amends N11
  need: I need both runners, on every runtime and operating system they support, to give the same verdict on the same suite, and to declare it where they cannot [I>V]
  tension: N1 -- on Deno a worker failure the author listens to without marking it handled is red although Node is green, so honesty about the failure caps the same verdict there, by D135
  tension: N4 -- the same choice of D135, a failure reported where it can be seen in preference to a verdict made alike by hiding it
# The owner allowed this correction ("allow n11"). N11's first tension line said "although Node and Bun are green"; D126 makes Bun red for any browser-kind worker a step starts, and D135 removed the same two words from D84's line. Restates N11 in full; the need's words and its weight are unchanged

D147 2026-11-30 [V] ratifies D146
  resp: approve a, acception recomend four choicies, allow `n11` [V]
  touches: D146
# D35 carries the owner's own correction, so its restatement needs his word; this is the answer he gave to the four choices, the fourth of which is D146

D148 2026-12-01 [I>V] amends D9
  trig: the JavaScript runner refuses a definition while a test file is loading, on {Node | Bun | Deno | vitest}, whether or not the file registered a test of its own earlier [I>V]
  resp: the runner raises the error at the point of the fault and out of the test file, so that nothing of the file after the refused definition runs, and also registers a failing test of its own; the run is red on every runtime and shows the refusal with its name and its place, as the failed test file on Node, Bun and vitest, which discard a file's registered tests when an error leaves it, and as the runner's failing test on Deno, which swallows such an error; a refusal once raised is on record, and the run is red from that record whatever the user's code does with the error [I>V]
  sib: none -- a refusal swallowed into a green run is what this forbids
  spread: A refused definition makes the run red on <runtime>
  serves: N1 N3
  touches: D5 D8 D9 D119 D143
# The build, unit 1 (the refusal frame), 2026-12-01. The builder and an independent reviewer each ran every runtime: when an error leaves a test file while it loads, Node, Bun and vitest discard every test that file registered and report the file as failed, and Deno swallows the error and runs the registered tests; so D9's "raises the error at the point of the fault" and its scenario's "the run lists a failing test of the runner's own" can both hold on Deno only. The unit as first built caught the refusal and delivered it as a failing test; the review then found three ways for code after the call to hide it. Two options after a plain-words briefing (raise it out of the file, the interviewer's recommendation: nothing after the fault runs, so there is no "after" to guard; keep it caught and delivered, every runtime listing one named test and the rest of the file running on). The owner: "is red different per runtime a big issue? if not, A is fine". The interviewer's answer to his question: no; the verdict is red on all four, which is what N3 asks, and the refusal's name and place are in the output of each, so a tool finds it by one pattern; only which line of the report carries it differs. Restates D9 in full; the last clause is the review's finding F1 and F2 made a rule. SANCTIONED EDIT of the staged scenarios of this ruling, both outlines: "the run lists a failing test of the runner's own that carries the refusal" becomes "the run shows the refusal, with its name and its place", and a line is added that nothing of the test file after the refused definition runs
# roads not taken: the refusal caught inside the runner and delivered as a named failing test on every runtime (the rest of the test file keeps running in a state the runner has refused)

D149 2026-12-01 [I>V]
  trig: a feature file's bytes are not valid `UTF-8` [I>V]
  resp: both runners refuse the file under a name of its own, naming the file and, where it can be found, the line of the first bad byte, and saying to save the file as `UTF-8`; nothing from the file runs; neither runner reads such a file by putting a replacement character where the bad bytes were [I>V]
  sib: none -- a file that one runner reads and the other cannot, with a refused character passing disguised as a replacement character, is what this forbids
  serves: N1 N3 N2
  touches: D16 D119 D137 D143
# The build, unit 5 (refused characters), 2026-12-01: found by the first review and raised again by the second. Run by the builder on Node, Bun and Deno, all alike: a byte that is not valid UTF-8 becomes `U+FFFD` and the file is read; a no-break space saved in an older one-byte encoding becomes one `U+FFFD`, so the character D137 refuses passes disguised; a file in a two-byte encoding is refused only by chance, as holding no feature line. The Rust runner's file reading fails on the same files. No ruling covered the encoding of a feature file. Three options after a plain-words briefing (both runners refuse it under a name of its own, the interviewer's recommendation; add `U+FFFD` to the refused list, which is a visible character and leaves the two runners different in words; leave it and declare the difference). The owner: "A and A btw", the first for this question. The name is proposed by the build as `not-utf8` and goes to the owner with the rest of the builder's list (D116)
# roads not taken: the replacement character added to the refused list; the difference between the runners declared and left

D150 2026-12-01 [I>V] amends D137
  trig: a feature file holds, anywhere in it, a character that makes text display in another order than it is stored, a character that cannot be seen, a character that looks like an ordinary space and is not one, or a control character: the bidirectional controls `U+061C`, `U+200E`, `U+200F`, `U+202A` to `U+202E` and `U+2066` to `U+2069`; the zero-width and invisible characters `U+00AD`, `U+034F`, `U+070F`, `U+17B4`, `U+17B5`, `U+180B` to `U+180F`, `U+200B`, `U+200C`, `U+200D`, `U+2060` to `U+2065`, `U+206A` to `U+206F`, `U+FFF9` to `U+FFFB`, `U+1BCA0` to `U+1BCA3`, `U+1D173` to `U+1D17A`, and the tag characters `U+E0001` and `U+E0020` to `U+E007F`; the space look-alikes `U+00A0`, `U+115F`, `U+1160`, `U+1680`, `U+2000` to `U+200A`, `U+202F`, `U+205F`, `U+2800`, `U+3000`, `U+3164` and `U+FFA0`; and the control characters `U+0000` to `U+0008`, `U+000B`, `U+000C`, `U+000E` to `U+001F`, `U+007F` and `U+0080` to `U+009F`, of which D16 and D65 already name four [I>V]
  resp: both runners refuse the file by the same rule and in the same words as for the invisible characters of D16, naming the file, the line, the column and the character, and run nothing from it; the refused set is this fixed list of character numbers, the same in both runners, and does not follow later versions of Unicode; the variation selectors `U+FE00` to `U+FE0F` and `U+E0100` to `U+E01EF` are not refused, since emoji and symbols need them [I>V]
  sib: none -- a sentence that a reader sees one way and the runner matches another is what this forbids
  serves: N1 N2 N3
  touches: D15 D16 D65 D69 D70 D137 D138
# The build, unit 5, 2026-12-01. The second review listed, as information, characters that are not on the fixed list and behave like those on it; the builder scanned every feature file of the repository for each group and found none. The groups put to the owner with what each does to what a reader sees: tag characters (invisible, used to hide text); Hangul fillers and the Braille blank (shown as empty space); other control characters (some erase or overwrite what a terminal printed, some open terminal commands as the two of D65 do); the Mongolian variation selectors beside the one already listed; deprecated format and interlinear annotation characters; other format characters that are not shown. Three options (add every group except the variation selectors, the interviewer's recommendation: each meets a reason already given for refusing its neighbours; add only the tag characters and the blank look-alikes; leave the list as ruled). The owner: "A and A btw", the second for this question. Cost said to him: the list grows by about 130 characters, and a flag emoji built from tag characters is refused. Restates D137 in full with the list widened; the tab, the line feed, and a carriage return before a line feed stay as D15 and D16 rule them
# roads not taken: only the tag characters and the blank look-alikes (control characters that rewrite a terminal's output stay allowed); the list left as ruled

D151 2026-12-01 [I>V]
  resp: where the runner places the manifest itself, on Node and on Deno, it places it when the process ends, after every piece of work the run left behind has finished or failed, and no longer one turn of the event loop after the last scenario; until then the run's account is the pending file of D132; a failure the runner sees at any time before the process ends therefore withholds the manifest, as D28 says; a test that reads the manifest of its own run from inside that run no longer finds it, as on vitest since D30 [I>V]
  -> structural
  serves: N1 N4
  touches: D21 D28 D30 D62 D105 D132 D134
# The build, unit 9 (failures outside a step), 2026-12-01: the first review's finding F2, shown twice with real processes. On Node a failure that arrives more than one turn of the event loop after the last scenario (a file read's callback, a Node-kind worker, a child process) is seen, turns the run red and prints its line, but the manifest of that run, every row passed, was placed a moment earlier; on Deno the same holds for timers of 5 and 30 ms. D28's words cover the case and D105 forbids its result, so it could not stand as a limit without a ruling. Two options after a plain-words briefing (declare the limit beside D28, "within one turn of the event loop"; place at the end of the process, the interviewer's recommendation: one shape on every runtime, pending first and a later judge that places, as vitest's reporter does and as the Bun check will). Cost said to him: unit 7's sequence changes, the builder counted 16 tests that read a manifest inside their own run, and D134's order changes. The owner: "D28 B". Deno is the interviewer's reading of "place at the end of the process", since the same gap was measured there; whether the whole placing can run inside an exit listener was not checked before the ruling and is the build's to show. Bun stays with the Bun check (D82, D130)
# roads not taken: the limit declared beside D28 (a red run with a manifest of passed rows in its real place, which D105 forbids by name)

D152 2026-12-01 [I>V] amends D21
  trig: a call of the runner that owns a manifest is refused or broken while an older manifest of that call is on disk [I>V]
  resp: the runner leaves the older manifest exactly as it is; no run ever deletes a manifest; a manifest answers for its own call: a refusal raised by another test file of the same run makes the run red through that file and does not withhold this call's manifest, whose rows are a true account of its own scenarios; where one judge places for the whole run, as vitest's reporter does, it may withhold more than this asks [I>V]
  sib: none -- a reader losing the last full account is what this forbids
  serves: N1 N4
  touches: D28 D105 D134 D151
# The build, unit 7 (the manifest core), 2026-12-01: the first review's finding F1. A refusal in another test file of the same run left the run red and this call's manifest replaced, on Node with a process for each file, on Node with `--test-isolation=none`, on Bun and in a vitest call of a whole folder, as in 0.12.1; D21's "a run" read as the whole run was not met. In separate processes the runner cannot see the other file at all. Three options after a plain-words briefing (a manifest answers for its own call, declared, the interviewer's recommendation: every row placed is true, and one plain rule holds whatever way a runtime splits its processes; count every refusal the process has on record, which makes Bun and Node without isolation withhold while Node's default still replaces; a signal across processes such as a marker file, new machinery with a stale-marker problem of its own). The owner: "D21 A". Restates D21 in full with the scope of "a run" made explicit; vitest's reporter path stays stricter, on the safe side, and the README says so. Not re-run since unit 9 moved a whole-folder call's placing to the reporter: whether vitest's whole-folder case now withholds
# roads not taken: every refusal on the process's record counted (the same project behaves differently by process layout); a marker file read by every placing (new machinery, stale markers)

D153 2026-12-01 [I>V]
  resp: the feature files keep one corpus for all runtimes, and each scenario takes one of three forms: a promise that is the same on every runtime is one outline with a row for each runtime, so that each row is bound and fails by itself; a promise that differs on a runtime is a scenario for that runtime alone, carrying the tag of the ruling that makes it differ; a declared gap is a scenario that pins what that runtime does today, kept in one file for each runtime, which reads as that runtime's list of limits; a difference that needs a ruling gets its own scenario, and a difference only in how the runner gets there stays a row; no scenario names several runtimes in one step; the rule holds for every scenario bound from now on, and the signed scenarios that name several runtimes in one step are reworded when the corpus is transcribed after the release (D1), not before [I>V]
  -> structural
  serves: N1 N3 N14
  touches: D1 D3 D43 D109 D148 D151
# The build, after unit 9b, 2026-12-01. The owner: "it seems that node, deno, and bun have very divergent behaviors (which is contrary to the way that bun and deno presents themselves) ... would it make sense to have distinct feature files and scenarios dedicated to each engine, or try to have common scenarios when possible for when the engines overlap?" The interviewer's answer: the runtimes differ mostly in mechanism (when a test file ends, which hooks exist, what the runtime reports by itself) and the promise to the user is the same, so one corpus; but a step such as "When the suite runs on Node, on Deno, and on vitest with its reporter" let one binding choose the one timing that works on all of them, which hid the fault D151 closes, and another scenario's example was wrong for three runtimes. Three forms proposed, with the cost said: rewording signed scenarios changes a signed contract, so not now. The owner: "i think we need to consider best long term maintenance shape for the feature files, so if this is your recommendation for best maintainability, i'm ok with it". It is the interviewer's recommendation for that purpose. Unit 15 already owes a test for each declared runtime gap (D43, D109): those become the files of gaps
# roads not taken: a corpus for each runtime (three times the reading, and three versions of one promise drift apart; N14's same verdict is then visible nowhere); scenarios that name several runtimes in one step, as signed (one green covers a runtime where the binding was narrowed)

D154 2026-12-01 [I>V] amends D151
  resp: where the runner places the manifest itself, on Node and on Deno, it places it at the last moment the runtime gives it, and no longer one turn of the event loop after the last scenario: on Node when the process ends, after every piece of work the run left behind has finished or failed; on Deno when the test file ends, which is the last hook Deno gives; until then the run's account is the pending file of D132; a failure the runner sees before that moment withholds the manifest, as D28 says; a test that reads the manifest of its own run from inside that run no longer finds it, as on vitest since D30; two limits are declared and each is pinned by a scenario in its runtime's file of gaps (D153): on Deno, work still in flight when the test file ends (a timer, a late file read, a child process) runs after the placing or never, so a failure from it finds this run's manifest placed, timers excepted where the pending-timer check judges them first; on Node and on Deno, a failure inside a user's own exit or unload listener registered after the runner's comes after the placing [I>V]
  -> structural
  serves: N1 N4
  touches: D19 D21 D28 D30 D62 D105 D117 D132 D134 D153
# The build, unit 9b, 2026-12-01, the owner's review of D151 after the unit was merged. Three points put to him: D151's "after every piece of work the run left behind has finished or failed" is not true on Deno, where `deno test` ends a test file with work in flight and gives no later hook (the unit's oracle: 4 of 29 cells off on Deno, 0 on Node in every mode); "at any time before the process ends" has one hole on both runtimes, a user's listener registered after the runner's; and Deno was in D151 by the interviewer's reading of "D28 B", not by his word. Two questions, each with a recommendation (keep Deno: the placing at the end of the test file still closes most of the gap there and both runtimes keep one shape; amend the words with the two limits named, the alternative being the README only, which leaves the docket saying what the code does not do). The owner: "agree with your d151 rec to keep deno with the amended text". Restates D151 in full; the limits' wording is the interviewer's
# roads not taken: Node only (Deno keeps the one-turn placing and the wider gap); D151 left as worded with the limits in the README alone

D155 2026-12-01 [I>V] amends D67
  trig: a test file ends while timers set during a scenario's life are still pending [I>V]
  resp: the runner judges on every runtime at one moment, when the last scenario of the test file has ended, its cleanups have run and the host's own end-of-file hooks have run, and before any manifest is placed; a timer pending then is red and leaves no manifest on Node as on Deno, Bun and vitest, although Node itself waits for a timer that keeps the process alive and the runner would see a failure in it; the runner does not wait for the timers and does not end the process to cut them short; it prints one report line at the end of that test file saying that timers are still pending and which scenarios were running when those timers were set; where the runtime drops pending timers when the test file ends (Deno, Bun, vitest, and Node when it is told to end at once) the line says that their failures cannot be seen; on Node otherwise it says that the run left work behind when its scenarios ended; the line says "set while this scenario was running" and never "set by", since leftover work of an earlier scenario can set a timer; the README documents the behaviour and gives one line of general mitigation [I>V]
  sib: none -- a silent end that hides unfinished work is what this forbids, and so is a step that is green on one runtime and red on the others for the same leftover timer
  serves: N4 N2 N14
  touches: D22 D67 D107 D117 D151 D153 D154
# The build, before unit 10, 2026-12-01, question 1 of the unit's table of which pending work counts (`scope/0.13/briefs/unit-10-pending-table.md`). Measured for the table (Node 24.22.3): after the tests end, Node waits for a timer that keeps the process alive, run as `node --test`, with `--test-isolation=none` and as a plain file; under `--test-force-exit` it does not. Since D151 the runner still watches when such a timer fires, so D67's "their failures cannot be seen" is no longer true there. Two options after a plain-words briefing (one rule on every runtime, judged when the scenarios have ended, the interviewer's recommendation: a suite cannot then be green on Node and red on the other three for the same step; Node judges when the process ends, so that a timer Node waited for does not count). The owner: "1A". Restates D67 in full with the moment and the Node wording added; the wording is the interviewer's. By D153 the Node line is a scenario of its own, added by unit 10; the signed scenarios are not reworded
# roads not taken: Node judges at the end of the process (more exact, but the same step is green on Node and red elsewhere, and green on Node turns red when `--test-force-exit` is added)

D156 2026-12-01 [I>V]
  trig: a timer set during a scenario's life and marked so that the runtime does not keep the process alive for it is still pending when a test file ends [I>V]
  resp: it counts as any other pending timer of D124: the run is red and leaves no manifest, and the line of D155 names the scenario that was running when it was set [I>V]
  sib: none -- a mark on a leftover timer that silences the rule is what this forbids
  serves: N8 N1
  touches: D108 D117 D124 D155
# Question 2 of the same table. No runtime waits for such a timer, so its code may never run. The reviewed measurement of 2026-11-30 found none pending at the end of any test file of the owner's projects. Two options (it counts, the interviewer's recommendation; it does not count, the mark read as the author's word that the timer is not part of the run). The owner: "2A". If the release candidate shows a library that leaves one, the count goes back to the owner by D108
# roads not taken: a timer so marked does not count (any leftover timer can be marked)

D157 2026-12-01 [I>V]
  trig: a time limit that the runtime keeps for the author and that is not made through the timer functions (the time limit of an abort signal, of a socket, of a child process) is still pending when a test file ends [I>V]
  resp: it does not count as a pending timer and the run is not red for it; this is a declared limit: the README names the three kinds and says that code the author attached to such a limit and that fails after the test file has ended is not seen; each runtime's file of gaps pins it with a scenario (D153) [I>V]
  sib: none -- a known gap that is not declared is what this forbids
  serves: N3 N4
  touches: D43 D109 D117 D124 D153 D155
# Question 3 of the same table. The usual way to give a request a time limit leaves the limit pending after the request has answered, and the author cannot cancel it; the runtime's own count does not list it (measured on Node 24.22.3) and the measurement's wrapper saw these three on no runtime or only some. Two options (not counted and declared, the interviewer's recommendation: what fires is the runtime's code, and counting would turn every suite that uses the usual pattern red with no fix but rewriting it; counted wherever the runner can see them, which is uneven across runtimes and unmeasured on the owner's projects). The owner: "3A"
# roads not taken: counted wherever the runner can see them

D158 2026-12-01 [I>V]
  trig: a timer made through a copy of a timer function that some code took before the runner loaded is still pending when a test file ends [I>V]
  resp: where the runtime gives its own list of what keeps the process alive (Node, Deno, vitest) the runner reads that list at the moment of D155, and a timer in it that the runner did not see being set turns the run red and leaves no manifest, with a line that says a timer is pending and that the runner cannot say which scenario was running; on Bun, which gives no such list, this is a declared limit, named in the README and pinned in Bun's file of gaps (D153); the second witness is kept only if the builder shows that it raises no false alarm on the planted patterns and on this repository's own suites; if it does raise one, the limit is declared on every runtime and the builder says so [I>V]
  sib: none -- a quiet way round the pending-timer rule is what this forbids, and so is a red the author did nothing to earn
  serves: N1 N8 N3
  touches: D108 D117 D124 D153 D155 D156
# Question 4 of the same table. The runner notes timers by wrapping the timer functions; a copy taken earlier is not wrapped, and on Bun whether it is seen depends on the order of the test files (spikes/pending/REVIEW.md). Measured on Node 24.22.3: the runtime's list shows a timer that keeps the process alive and not one marked otherwise, so the second witness cannot see the kind of D156 made through an early copy; that stays a limit. Two options (a second witness where the runtime has one, on a condition the builder must show, the interviewer's recommendation; a declared limit on every runtime). The owner: "4A"
# roads not taken: a declared limit on every runtime (an early copy is then a quiet way round the rule on all four)

D159 2026-12-02 [I>V]
  resp: since a test of `0.13.0` starts Node, Bun, Deno and vitest from one test file (D153), every runtime lane of CI installs all four runtimes and the packages of the project, on Linux, macOS and Windows, so that every row is proved on every operating system; beside them, one small lane for each runtime installs only that runtime and runs a smoke test, which turns red if the package itself reaches for another runtime [I>V]
  -> structural
  serves: N3 N4 N1
  touches: D39 D93 D109 D153
# The build, before unit 15, 2026-12-02. Unit 1's first review (F8): as the workflow stands each lane installs one runtime, and every 0.13 row that starts another one is red there. Three options after a plain-words briefing (every lane installs all four; lanes that install all four on each operating system, the others holding foreign rows by declared host needs; one lane on Linux with a Windows leg, which D93 no longer allows). The interviewer first recommended the second, for its cost; the owner pointed out that the repository is public, so GitHub's hosted runners cost nothing, and the interviewer then recommended the first with one smoke lane per runtime to keep the proof that a project with one runtime runs. The owner: "A with the guard". The Bun lanes run the check (D109) in either case
# roads not taken: lanes that hold the rows of a missing runtime by declared host needs (more machinery in the project's own tests, and a risk of rewording signed scenarios); one lane on Linux with a Windows leg (macOS unproved, against D93)

D160 2026-12-03 [I>V] amends D39
  trig: a test file skips a scenario itself, with no need tag naming a need this host lacks, in a run that is not a full run (one test file by path, a name filter) [I>V]
  resp: that run is not judged for the skip on any runtime; a full run judges it, on all four runtimes alike [I>V]
  sib: none -- a skip that a full run lets through is what this forbids
  serves: N1 N3 N5 N2
  touches: D39 D110 D134
# The build, after unit 13's review (its F6), 2026-12-03. As built, a run of one test file by path was judged on Node and Deno and not on Bun or vitest. Two options after a plain-words briefing (full runs only, on all four, the interviewer's recommendation: it matches the manifest rule, a run that is not full writes no manifest, and gives one verdict on every runtime; every run where the runtime lets the runner see it, with the rest declared). The owner: "Full runs only". Restates D39 with the full run added; the wording is the interviewer's
# roads not taken: every run where the runtime allows (runtimes differ)

D161 2026-12-03 [I>V]
  trig: on a full run a test file skips every scenario of a runner call that asked for a manifest, and the call's own checks with them, so that no manifest is placed [I>V]
  resp: the run is red where the runner can tell such a skip from a name filter (Node, Bun, vitest), with `untagged-skip` naming the scenarios; on Deno, where the filter cannot be read, it is a declared limit, named in the README and pinned in Deno's file of gaps (D153) [I>V]
  sib: none -- a test file that skips everything to reach green with no manifest is what this forbids
  serves: N1 N5
  touches: D39 D134 D153 D160
# The build, unit 13's question 2 (and Q10 of its second read), 2026-12-03. As built such a run was green with no manifest on all four runtimes (a vitest shard red). The owner had said in the read, sitting 2: "if there's no manifest (when it is requested) cannot be green by definition". Two options (red where the runtime can tell it from a filter, declared on Deno, the interviewer's recommendation; a limit everywhere). The owner: "Red where visible"
# roads not taken: a declared limit on every runtime

D162 2026-12-03 [I>V] amends D39
  trig: on a full run a test file skips a scenario itself, with no need tag naming a need this host lacks, in a runner call that asked for no manifest [I>V]
  resp: the run is red with `untagged-skip`, as for a call that asked for a manifest; there is one way to skip a scenario on a host whether or not the run keeps an account [I>V]
  sib: none -- a second way to skip, open to any call that drops its manifest, is what this forbids
  serves: N1 N5 N2
  touches: D39 D110 D160
# The build, unit 13's question 3 (and Q9 of its second read), 2026-12-03. As built only a call that asked for a manifest was judged. D39's words name no manifest. Two options (red too, the interviewer's recommendation; only with a manifest). The owner: "Red too"
# roads not taken: only a call that asked for a manifest is judged

D163 2026-12-03 [I>V]
  trig: a full run ends on vitest with the reporter, and a failure that came through no step lands after vitest has ended the test file of the last scenario [I>V]
  resp: the reporter places the manifest only once the whole vitest run has ended, as Node and Deno place theirs when the process ends (D151); a failure that lands before then withholds it and the run is red (D28) [I>V]
  sib: none -- a green run with its manifest placed and a failure after it is what this forbids
  serves: N1 N3
  touches: D28 D105 D151
# The gate of unit 12 found it: on vitest with its reporter a failure behind a file read in the last scenario arrived after the file ended and the run was green with its manifest placed (3 of 60 and 2 of 60 loaded runs; a failure due at once red 60 of 60; never seen unloaded). Two options (place at the end of the run, the interviewer's recommendation; a declared limit pinned by a gap test). The owner: "Place at run end"
# roads not taken: a declared limit

D164 2026-12-03 [I>V] amends D130
  trig: a full run with a manifest ends on Bun, the runner bound with `bindRunner` to a function other than `bun:test`'s own test function [I>V]
  resp: the manifest goes through the check of D82 as for any Bun run; without the check it is not placed and the run is red (`no-bun-check`), whatever runner is bound [I>V]
  sib: none -- a bound runner as a way round the check is what this forbids
  serves: N1 N3 N4 N2
  touches: D27 D82 D109 D130
# Unit 11's first review, F2. As built, a runner bound to anything but `bun:test`'s own test function placed its manifest with no check. Closing it moves twelve or more of this repository's in-process test files under the check. Two options (close it, the interviewer's recommendation; a declared limit). The owner: "Close it"
# roads not taken: a declared limit for bound runners on Bun

D165 2026-12-03 [I>V]
  trig: a run in which every scenario is unmet on this host ends red (`all-unmet`, D48) [I>V]
  resp: it places no manifest and leaves an older one byte for byte, on every runtime, as every other red run does (D21) [I>V]
  sib: none -- a red run that places its manifest is what this forbids
  serves: N1 N3
  touches: D21 D37 D48 D51 D56
# Unit 12's question 1 and its gate. As built, Node, Deno and vitest placed the manifest of an all-unmet run and Bun placed nothing. Two options (withhold it on every runtime, the interviewer's recommendation, with the signed scenarios of D37 and D51 that read such a manifest bound to a run that has a runnable scenario beside, their sentences unchanged; place it everywhere). The owner: "Withhold it"
# roads not taken: place it on every runtime, Bun's check included

D166 2026-12-03 [I>V] amends D71
  trig: `0.13.0` raises or prints a red of its own that has no name in the frame (the refusal of an unreadable pattern object at definition; the red printed when a manifest is placed at the end of the process) [I>V]
  resp: each gets a name in the frame of D71 and an admission record (D70); the builder proposes the name and words, and they are listed for the owner in the release candidate's notes (D143) [I>V]
  sib: none -- a refusal that looks unlike every other is what this forbids
  serves: N2 N4
  touches: D70 D71 D143
# Unit 16's review (F4) and its second read (Q16). Two options (name them, the interviewer's recommendation; leave them unnamed, declared as exceptions in the records). The owner: "Name them"
# roads not taken: unnamed, as declared exceptions

D167 2026-12-03 [I>V] amends D33
  resp: for `0.13.0` "however it is spelled" is measured by the census of real projects: the step lint also sights the rest form in a JSDoc wrapper type, which a real project uses; spellings no project uses (a multi-line signature a formatter writes, a generic default, a bare `define(` call and the others unit `14` lists in its hand-over) are a declared limit, named in the README [I>V]
  -> structural
  serves: N1 N4
  touches: D33 D70
# Unit 14's questions Q4 and Q6. Two options (the census is the measure, the interviewer's recommendation; every spelling). The owner: "Census is the measure"
# roads not taken: every spelling, the lint blocking nothing either way

D168 2026-12-03 [V] ratifies D164
  resp: Close it [V]
  touches: D164
# D164 restates a ruling the owner made himself (D130); asked as its own question with two options after a plain-words briefing, the owner chose the first, recorded here as the ratification

D169 2026-12-06 [I>V] amends D152
  trig: a step raises a refusal from a registry that is not one of the call's, and catches it, in a call that asked for a manifest, on a runtime where the call's recorder counted every refusal raised while it lived: Bun, vitest's placing at the end of a file, and a whole call under the vitest reporter [I>V]
  resp: the question of D152 is asked the same way on every runtime for a whole call: a refusal withholds the call's manifest only when a registry of that call raised it, or no registry did; Bun, vitest's placing at the end of a file and a whole call under the vitest reporter no longer withhold for a refusal of another registry; where Bun's check ends red on a withheld manifest, one line says that the manifest was not placed and why, as D134 requires; a shard under the vitest reporter keeps the older window, and the reporter says which part is missing [I>V]
  sib: none -- one suite that gets its manifest on two runtimes and a silent red on a third is what this ends
  serves: N3 N1 N4
  touches: D134 D152
# The build, unit 29, 2026-12-06: the first review's finding F1. With a manifest asked for the 0.13 scenarios, a full run on Bun through the check ended red with nothing printed: the contract's own steps raise 51 refusals on purpose from registries of their own, and Bun's recorder counted them where Node's and Deno's did not. Three options after a plain-words briefing (Bun takes the question Node and Deno ask, the interviewer's recommendation; Bun stays stricter and the difference is declared; Node and Deno take Bun's stricter rule). The owner: "with extra code or helpers, we try to have as close of a behavior between all 3 engines that we can, and document the differences. if it's incredibly expensive or technically infeasible, we note it. it seems in this specific instance, we can commonize the behaviors of the manifest to be close enough?" On 2026-12-07 he took the same change for a whole call under the vitest reporter ("ok on the fixes"), which a reviewer had found green with no manifest and no line
# roads not taken: Bun left stricter with a declared difference (the contract's steps would raise their refusals in child processes on Bun only); every refusal on the process's record counted on every runtime (D152's own road not taken, and the runner's own suite rewritten)

D170 2026-12-07 [I>V]
  trig: the transcription of the older scenarios that D1 defers begins, or a project is misled by an older manifest left in place under a green run [I>V]
  resp: until then, on Node and Deno a refusal of the call's own registry that a stub run showed and the step caught ends green with the manifest withheld and no line; the README lists it among the differences between runtimes, and a test pins it as it is; bringing Node and Deno to Bun's answer, red with one line, turns runs red that are green today and waits for a census of real projects [I>V]
  sib: none -- a change of verdict on the main runtime inside a release that goes out as built is what this avoids
  -> fence-deferred green-with-a-withheld-manifest
  serves: N1 N4
  touches: D134 D169
# The build, unit 29, 2026-12-07: the review of step c, finding F1, second case. D134 says such a run cannot be green. Two options after a plain-words briefing (close it now on Node and Deno; declare it and close it with the port, the interviewer's recommendation). The owner had asked that 0.13 stay "lean and focused without major changes to feature files or major breakage risk"; on the two cases together: "ok on the fixes"
# roads not taken: closed in 0.13 (a few lines of code, and a green run turned red with no census of who meets it)


D171 2026-12-11 [I>V]
  resp: the rename is tried again for a short bounded time, about `2 seconds` in all, with a wait that grows from about `10 milliseconds`; when the time is spent the last error is raised and the placing fails as before, loudly and with the earlier manifest whole; only on Windows, for the codes `EPERM`, `EBUSY` and `EACCES`: any other code, and any other system, is raised at once, because there the same codes mean a true permission fault; the write, the exclusive create and the removal of a pending file are not tried again; the retry does not survive a second run that begins placing within its wait, because that run clears the first run's transient file and the first run then ends red with `ENOENT`, which is not tried again (a declared limit, pinned by a test); this holds for any runner that places a file by rename, gnt and gct alike [I>V]
  sib: none -- a correct run that is red because another run ended at the same instant is a false red on a platform the runner supports; a fault that is true must still end red, and does, after the bound
  -> structural
  serves: N1 N4
  touches: D132 D134
# The build, unit 31, 2026-12-11: the second release candidate's one red in CI (the case: on Windows a rename that places a file fails with `EPERM`, `EBUSY` or `EACCES` while another process holds the target or replaces it at the same instant), `node 24` on Windows, the test of two runs of one project at once; the same test passed on the two other Node lines and on all three in the first candidate, so it is a race, not a fault of the test. The owner ruled "retry the rename". The bound (2 seconds, first wait 10 milliseconds; the same bound in `RENAME_RETRY_BOUND_MS`) is the builder's proposal, marked for him: the convention it follows (the `graceful-fs` package, which npm uses) waits up to 60 seconds, too long for a runner that is ending
# roads not taken: a declared limit, with the test not judged on Windows; leaving it as it is
