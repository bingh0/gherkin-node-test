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

D172 2026-12-24 [I>V] amends D132
  trig: a run of either runner has ended, whether it finished, failed or was killed, and a later run starts in the same project [I>V]
  resp: the only things a run leaves in a project's folders are the manifest in its real place and at most one temporary manifest for each manifest, beside it, under a name derived from that manifest, so the same for the same manifest and different for different ones; the temporary manifest carries a mark saying it is the runner's, the id of its run and a `SHA-256` of its rows; after a successful check it is gone, having been moved into place; after a failed check or a killed run it stays as a record of what that run saw, until the next run replaces it, at once and whatever its age; a file under that name that does not carry the mark is never touched, and the run refuses and says so; a later run clears any other temporary file of its own (the short-lived file a run writes on its way to the temporary manifest or to the manifest) only when that file is more than about `60 seconds` old, and leaves a younger one in place, since it may belong to another run that is placing at that moment; a run that clears after that time removes it; a file dated more than `60 seconds` ahead of this machine's clock counts as old [I>V]
  sib: none -- a run that removes a live run's file and turns a correct run red, a leftover temporary manifest committed by mistake or read as the real one, and a project's own file overwritten by a run, are what this forbids
  serves: N1 N4
  touches: D62 D82 D18 D91 D93 D131
# The build, unit 32, 2026-12-24. A review of the third release candidate found, by running it, that runs of one project at once were red in 0.13 and were not in 0.12.1: a later run cleared the short-lived file another live run had written and not yet renamed (29 of 240 runs red, six at once on a loaded machine; 0 of 240 on 0.12.1). The owner had saved this fix for 0.14 on 2026-12-11; on this evidence he reversed that, and accepted the plan; the wording is the main session's. The cost: a killed run's short-lived file can stay in the project until a run more than about 60 seconds later
# Reworded on 2026-12-29, before the entry was ratified: "the clock" reads "this machine's clock", which is what both runners use. It leaves one case open: a file server whose clock is off by more than 60 seconds; both READMEs are to name it. The entry amends D132, which the owner corrected himself, so it needed a sentence of his own: D188
# roads not taken: the clearing dropped, so leftovers pile up; a test of whether the writing process is alive (not the same on every system); saved for 0.14; the age judged by the file system's clock, which cures the file server (it changes both runners after both were reviewed)

D173 2026-12-24 [I>V] amends D171
  resp: on Windows, a call on a file that two runs of one project share (the rename that places a file, the removal of a run's own pending file, the look at the pending file, the look at the manifest's real place) that fails with `EPERM`, `EBUSY` or `EACCES` is tried again for about `2 seconds`, with a wait that grows from about `10 milliseconds`; a run makes several such calls, each with its own bound; when a call's time is spent its last error is raised: for a rename or a look the placing fails as before, loudly and with the earlier manifest whole; for the removal of the run's own pending file after the manifest was placed, the run is red and says that the manifest was placed and that its pending file could not be removed, and that manifest stays, since its rows are true of the run's scenarios; only on Windows and only for those three codes; the write and the exclusive create are not tried again; while clearing, a short-lived file of another run that cannot be looked at or removed for one of those codes is left for a later run, with no retry and no red; two or more runs of one project at once each place a whole manifest and each end by their own scenarios, the last to place being the one that stays, unless a run stands still for longer than about `60 seconds` between writing a short-lived file and moving it into place: another run then clears that file and the run that stood still ends red, loudly (a declared limit, in place of the one D171 had); on Bun through its check a run that another run overtook stays red, as D132 rules: the promise does not reach Bun; gnt and gct alike [I>V]
  sib: none -- a correct run that is red because another run ended at the same instant is a false red; a fault that is true must still end red, and does, after the bound
  -> structural
  serves: N1 N4
  touches: D132 D134 D172
# The build, unit 32, 2026-12-24, with D172; the owner accepted the plan, the wording is the main session's. The removal that fails after the placing is red rather than green: by D132 a pending file that stays is the mark of a failed check or a killed run, and a leftover that could be committed by mistake is what D132 forbids
# Answered on 2026-12-29 (it had been marked for the owner): red stands, and the manifest stays in its place. The half sentence "that manifest stays" is new; it is the one exception to D105, ruled with the rule on what a red run places (D185). In practice this happens on Windows only, when another program holds the file for more than about 2 seconds; the next run removes the leftover
# roads not taken: green with a line when only the removal fails; a retry on every system; a rewrite of a short-lived file that vanished

D174 2026-12-24 [I>V]
  resp: a feature folder and a manifest path given as relative paths are resolved once, when the call that runs the features is made, against the working folder of that moment; a step that changes the working folder afterwards changes neither the manifest's place nor the file a row names; a message prints a path as before [I>V]
  sib: none -- a green run whose manifest lands in another folder while the older one reads as current is what this forbids
  -> structural
  serves: N1 N4
  touches: D21 D62 D132
# The build, unit 32, 2026-12-24. The same review ran a step that changes the working folder: with a features folder there the run was green, the manifest landed in the new folder with rows that named the old one, and the older manifest stayed at the place asked for; without one the run was red with a raw ENOENT. The owner accepted the plan; the wording is the main session's
# roads not taken: a refusal of a changed working folder; a declared limit

D175 2026-12-24 [I>V]
  trig: something ends the process with a success code while no scenario is running and none has failed, and a scenario that was to run has not run, also while the steps are still being defined [I>V]
  resp: the run is red, with `early-exit` and the clause "before every scenario had run"; the manifest of a call that was cut is not placed and its earlier one stays as it was, while a call of the same process that ran whole may place its own, as D152 rules; this holds where the runner can tell a whole run from a selected one and sees the exit: Node by its flags, Bun through its check, the Rust runner; a selected run is not judged for it in the JavaScript runner, except where no scenario of it ran, as D184 rules, and in the Rust runner it is, by what the selection lets run, with the same name and clause; an exit before its tests are counted, so also while the steps are being defined, is `copy-stopped` in the Rust runner; where the JavaScript runner cannot tell, the run is not judged for it, and each such case is declared in the README and pinned: Deno, whose filter is not readable; plain Bun without the check; and on Node isolation `none` under `run()` or a configuration file, a test file run directly whose call another module makes later, an exit through a reference to `process.exit` taken before the call, and an exit before the call is made; and in the Rust runner, an exit made in the supervising process itself, by something that `main` started before `run()`; where the same test file holds a failing `todo` test of Node's own, the line is printed and `node --test` still ends with `0` [I>V]
  sib: none -- half a suite that ran, a success code for the system and an older manifest that reads as current is what this forbids
  serves: N1 N4 N3
  touches: D17 D18 D19 D57 D61 D134 D152 D160
# The third candidate, 2026-12-24: found by running it on Node. A test file whose code calls `process.exit(0)` after the first of three scenarios ended with exit code 0 and printed nothing, with or without a manifest asked for; where one was asked for, the older manifest stayed in place. Nothing had ruled this green: it was a choice of unit 13's fix round, which stopped naming such scenarios as skipped by the test file and left the exit code as given. The owner ruled that such a run is red wherever the runner can tell a whole run from a selected one, and that it goes into 0.13.0 only if a census of real projects is clean; the wording is the main session's, the two clauses are the sibling runner's drafts, taken as they stand so that the texts are one
# Reworded at the gate of unit 33, 2026-12-25, before the entry was merged. New: the exit while the steps are being defined (his ruling of that day; it was a declared gap); the manifest of a call that ran whole (it said "a manifest asked for is not placed", untrue where D152 lets another call place its own); the list of cases, which named two of them. Off the list, closed by D177: on Bun through the check a test file not yet loaded, and an exit through a saved reference, are red there by `bun-report-missing` and not by this clause. The case beside a failing `todo` test (Node's own option, not a scenario tagged `@todo`; run again on Node 26 on this day: the line, and exit code 0) is older than this entry and reaches D18 too. Neither `process.reallyExit` nor a test that removes the runner's exit listeners is seen (D19's kind of limit)
# Changed on 2026-12-29. The trigger said "a scenario of the run has not run", which by its letter is true of every `@skip` scenario beside one that passed; it now says "that was to run", as D176 explains it. The early-exit work goes into 0.13.0 in both runners (the owner's yes of that day); the census is repeated on the final commits. What a census can show here is that ordinary runs do not change: no project of the census ends its own test process. In the Rust runner the name and the clause are now those of this entry, with the exceptions D187 names
# roads not taken: naming each unrun scenario as skipped by the test file (it was not skipped: it was not reached); judging Deno and plain Bun too (a selected run there cannot be told from a cut one, so a run narrowed by a filter would turn red)

D176 2026-12-24 [I>V] amends D57
  trig: every scenario that was to run has run, none has failed, and something then ends the process with a success code [I>V]
  resp: a clean run stays green and no line is printed about the exit, unless another cause had already made it red; clean means that at least one scenario was to run, every scenario that was to run has run and passed, and every check of the runner's own that the selection lets run has passed; a scenario was to run when the selection chose it and it is not tagged `@skip`, not held in the debt register and not unmet on this host, unless the selection starts it; a `@todo` scenario that fails as declared counts as passed; a run that had no scenario to run is not clean: if something ends it with `0` before the runner's own work is done (every check of its own that the selection lets run, and its guard for a selection that ran nothing), it is red, and after that the exit changes nothing: the run keeps the colour of its natural end; a success exit after a check of the runner's own has failed is red, in a selected run too, with `early-exit` and the clause "after the runner's own check "<name>" had failed"; a success exit while such a check has not run is red, with `early-exit` and the clause "before every check of the runner had run", where D175 holds; two hosts turn a clean run that is ended so red themselves: vitest, which fails the exit call, and, in a whole run, the check on Bun, as D177 rules [I>V]
  sib: none -- a run that skipped or failed the runner's own checks, ended itself and stayed green is what this forbids
  serves: N1 N3
  touches: D17 D18 D57 D103 D104 D134 D175
# The third candidate, 2026-12-24, with D175. It amends D103 as well, which restates D57 for both runners: the header of an entry takes one target, so D103 is under `touches`. D57 and D103 said "every scenario of a run has passed", which a call whose scenarios all have their outcome from registration meets before one check of the runner has run
# Reworded at the gate of unit 33, 2026-12-25, before the entry was merged. The draft said that a check "has ended", which ruled a run with a failed check green; put to the owner as a question, he ruled "passed": "Clean means that every scenario that ran has passed, and every check of the runner's own that the selection lets run has passed" is the main session's sentence, accepted by him. A `@todo` scenario that fails as declared is no failure and counts as passed here, as before (pinned). One line for one exit: a scenario that was running or had failed is named first, then a failed check, then the two clauses of a cut run (the order is the main session's). Where plain Bun or a direct `Deno.exit` cannot show the runner a failed check, the build declares and pins it. It narrows D103, which the owner ratified in his own words (D104)
# "Unless the selection starts it" is the Rust runner's `--ignored` and `--include-ignored`. A scenario this host cannot run that such a flag starts was to run, and it fails, so that run is red (D189)
# Changed on 2026-12-29, after a second reader ran small cases against the JavaScript runner and the sibling's session read its own code. The sentence of 2026-12-25 had two faults by its letter: a run that had nothing to run was clean, and so was a whole run cut after the first of three scenarios, since the one that ran had passed. The owner took the new sentence as put to him. The clause for a run with no scenario to run is the sibling's, in shared terms; it changes nothing for a folder of only `@skip` or only held scenarios whose end hook exits after the checks (green at its natural end in both runners, D183). The Rust runner now prints `early-exit` after a failed check, where it printed `copy-stopped` (D187). His own words that ratify this entry are D180
# roads not taken: leaving D57 as it reads (an exit before the checks would stay green); "has ended" (one line in an end hook would hide missing steps and unused definitions); "every scenario that ran has passed" (a run cut in half is clean by it); "every scenario has its outcome and none has failed" (an honest run under a name filter is unclean by it)

D177 2026-12-25 [I>V]
  trig: a run that the check on Bun started ends with the code `0` and Bun has written no report of it, with a manifest asked for or without; a run given a name filter or test paths is not judged for it [I>V]
  resp: the check is red with `bun-report-missing` and places nothing, since without the report it cannot tell a run that went to its end from a cut one; so a clean run that its own end hook ends with `0` is red on Bun through the check, an exception to D57 that the owner accepted; plain Bun without the check is not touched by this [I>V]
  sib: none -- a test file that was never loaded, or half a suite, that the check lets pass as green is what this forbids
  serves: N1 N3 N4
  touches: D48 D57 D82 D103 D118 D129 D131 D134 D153 D175 D176
# The gate of unit 33, 2026-12-25. It amends no entry by its header: it is an exception to D57 and D176 for one host, in the form D153 gives (a scenario of its own, with the tag of the ruling that makes the runtime differ), and it widens D129, which spoke only of a run that asked for a manifest. It also ends the build's answer that a run without a manifest is not judged by the check at all (part B1, question 14 of the names). It closes the gaps `bun-later-file` and `saved-exit` on Bun. The check is new in 0.13.0, so it breaks no released use of it
# Measured on Bun 1.4.5, 2026-12-25: with a name filter that matches nothing and `--pass-with-no-tests` Bun writes its report; where Bun finds no test file at all and is told `--pass-with-no-tests`, it ends with 0 and writes none, so by this entry the check is red there. That agrees with D48 (a run in which nothing ran is never green), and it was not put to the owner on its own
# roads not taken: the two gaps declared as exceptions in D175 (a run cut short stays green through the check)

D178 2026-12-25 [I>V]
  resp: a call whose scenarios run through a function of the user's own given to `bindRunner`, a wrapper or a stub, is judged for a success exit as any other call is: by D18 where a scenario was running or had failed there, in a selected run too, and by D175 and D176 where they hold; so a stub that fails a scenario on purpose, or runs only some, is red when its process then exits with `0`, and the README says so; a natural end is not judged by this; plain Bun without the check does not see it, which is declared and pinned [I>V]
  -> structural
  serves: N1 N3
  touches: D18 D19 D175 D176
# The gate of unit 33, 2026-12-25. It amends nothing: it says that D18, D175 and D176 reach these calls, which unit 8 had left out (its limit "a scenario of a bound runner that failed is not watched"). Measured before the ruling: with such a failure the colour of the run on Node hung on whether Node's own report had left the process in time. The wording is the main session's
# roads not taken: such calls not judged (a suite run through a wrapper could be cut in half and stay green); judged only once one of their scenarios has run

D179 2026-12-25 [I>V]
  resp: where something ends a run with a success code after its last scenario, and that run would have placed its manifest at its natural end, clean in the sense of D176 or not, and the manifest is not yet written, the runner on Node and on Deno writes it and places it during the exit: when the process has ended the manifest of that run is in its real place, which is what D134 asks; this entry changes no colour: a clean run stays green, and a run with no scenario to run keeps the colour of its natural end (D176); a manifest that a refusal or a failure already seen withholds stays withheld; work the run left behind is not waited for, so a failure due after the exit is not seen; elsewhere D134 makes a run ended before its manifest is placed red: in the Rust runner, on vitest, and on Bun through the check; plain Bun, where such an exit hides the red of D130, is declared and pinned [I>V]
  sib: none -- a green run beside an older manifest that reads as current is what this forbids
  -> structural
  serves: N1 N4
  touches: D57 D130 D134 D151 D152 D154 D170 D176 D177
# The gate of unit 33, 2026-12-25. It amends nothing by its header. It carries out D134 for the one turn of the event loop between the last scenario and the writing of the pending file, and adds to D154 (which says when the manifest is placed) that an exit call is such a moment there too. Red was the other way to meet D134: it would turn one suite red now and then, by the timing of the exit. The outline tagged D134 in manifest-integrity.feature had a row "the JavaScript runner", bound on vitest; the row now reads "the JavaScript runner on vitest", since on Node and on Deno its case does not arise any more
# Reworded on 2026-12-29. It spoke of a clean run only; since D176 asks for at least one scenario to run, a folder whose scenarios are all `@skip` or held had fallen out of it, although the runner places its manifest there too and D134 asks for it. A run that the exit itself makes red (a check of the runner's own had not run) places by D185 on Node and on Deno; the Rust runner places nothing there
# roads not taken: red with `unplaced-manifest` on Node and Deno (a race decides the colour)

D180 2026-12-29 [V] ratifies D176
  resp: a clean run in gnt or gct is a where a properly linted set of features files runs without errors, unaccounted skips (ie nothing ran at all so it's clean!). diagnostic messaging should include anything outside of a complete run where everything ran without error (ie a tagged skip should be listed clearly), or if a lot of things were skipped because they do not match the correct format and cannot be run. [V]
  touches: D103 D104 D176
# His words as he typed them, slips included, in answer to the request for a sentence of his own on what a clean run is, for both runners. The filing is the main session's and is to be confirmed by him: the first sentence ratifies D176 for both runners, the second is a ruling of its own on what the runners must say. His words ask for more than D176 holds and more than 0.13.0 does: "properly linted" (neither runner runs the lint), and naming what was skipped because it could not be read. D181 and D182 refine them

D181 2026-12-29 [I>V]
  resp: the rule on a clean run, for both runners: a clean run is a run of feature files that pass the strict lint, apart from what the project has allowed, in which at least one scenario was to run, every scenario that was to run has run and passed, every check of the runner's own that the selection lets run has passed, and the runner has refused nothing; only four things account for a scenario that does not run: a `@skip` tag that the project has allowed, the debt register, a declared need that this host lacks, and the selection of the run; a scenario tagged `@todo` that fails as declared counts as passed; a scenario that does not run for any other reason makes the run unclean, and so does a run in which nothing ran; a run has two states, green and red, and a scenario that does not run and is accounted for leaves a run green; the runner itself judges a lint finding that the project has not allowed from `0.14`, and until then a project's own guard test does; what `0.13.0` does not yet meet is a list beside the rule in DESIGN.md [I>V]
  sib: none -- a run called clean over a file nobody linted, a skip nobody allowed or a refusal is what this forbids
  -> structural
  serves: N1 N3 N4
  touches: D17 D48 D56 D57 D176 D180
# 2026-12-29. It refines his words in D180: the first part of the statement he took with "accept it as the rule, strict form, defer the lines to 0.14". The wording is the main session's, attacked for each runner by a reader of its own and then read as a whole by the sibling's session. Its header amends nothing: D180 is in his own words. The word "clean" has two uses from here on: D176 says when an exit with success leaves a run green, in 0.13.0; this entry says what a clean run is, and asks for more
# What strict buys: a scenario or step keyword in lower case and a missing colon become errors. What neither strength of the lint finds: the files that are read wrongly or not read at all (on the list in DESIGN.md)
# roads not taken: the default lint, under which a committed `@skip` is no finding; the statement made true of 0.13.0 with no change of code (it would describe the runners and not what he asked for); a third state, yellow, between red and green (it ends with 0, so to a tool that reads the exit code it is green)

D182 2026-12-29 [I>V]
  trig: the build of `0.14` opens [I>V]
  resp: the rule on what a run says, for both runners: a complete run is a clean run in which every scenario ran; a run that is not complete says so and says why; each scenario that did not run is named by the runner with what accounts for it; a selected run says that it was one, and counts what the selection left out; a run in which nothing ran says so; what cannot be run as it is written is named: a feature file that cannot be read as one is refused, and a scenario whose steps have no code is refused unless the register holds it; nothing is passed over, or run as something else, in silence; three lines it asks for are built in `0.14` and not in `0.13.0`: a closing line on a green run that is not complete, a line saying that a run was a selected one, and a line for each `@skip` and each held scenario [I>V]
  sib: none -- a green run that leaves out scenarios and does not say so is what this forbids
  -> fence-deferred what-a-run-that-is-not-complete-says
  serves: N4 N1 N3
  touches: D55 D56 D75 D176 D180 D181
# 2026-12-29. The second part of the statement of D181, taken with the same words. It refines the second sentence of D180. The rule holds from this day and its lines are deferred: this entry carries the date on which they are owed. In 0.13.0 the runtime's own list names a `@skip` and a held scenario on Node, Bun and Deno, and the Rust runner puts a label before the name; on vitest, on Bun under a coding agent and under Node's `dot` print there is a count and no name
# roads not taken: the lines built in 0.13.0 (sized by reading only, and late)

D183 2026-12-29 [I>V]
  trig: the build of `0.14` opens [I>V]
  resp: a run in which nothing ran, because every scenario of it is tagged `@skip` or held in the debt register, is red by rule in both runners; this is built at the opening of `0.14`; in `0.13.0` such a run is green at its natural end in both, its manifest is placed where one was asked for, no line says that nothing ran, and both READMEs declare it; a run started with a flag that asks for an empty run is not meant (in the Rust runner `--list`, `--bench` and `--ignored`); in the JavaScript runner it is judged for the whole run where the runner sees the whole run, and declared where a test file judges alone; the full account of a run in which nothing ran is owed in `0.14` [I>V]
  sib: none -- a green result over a suite in which nothing ran is what this forbids
  -> fence-deferred nothing-ran-is-red
  serves: N1 N3 N4
  touches: D48 D55 D56 D134 D165 D176 D180 D181
# 2026-12-29. The owner: "i'll go with your recs, should be rare situation, but we need to eventually fully account for it." The last clause of the response is that condition. D48 already ends "a run in which nothing ran is never green", said of unmet scenarios; read wide, neither runner met it, and both pin the green
# A census of that day: no real project turns red by it (the smallest real call runs 8 scenarios). It turns one documented way of working red: a new folder whose first scenarios are all held, which both READMEs call honest green, is red until one scenario is bound. On Node and on Deno each test file is its own process and judges alone, so a file whose folder is all parked would be red although another file of the same run ran scenarios. Eleven tests of the JavaScript runner pin the green, two of them sentences of `binding-ratchet.feature`
# roads not taken: green stands (his own words of D180 say otherwise); built in 0.13.0

D184 2026-12-29 [I>V]
  resp: a selection in which no scenario ran is red also when something ends the process with `0` before the runner has said so; a selected run that is clean keeps its green when something ends it with `0`; in `0.13.0`, in both runners; the JavaScript runner prints the line its guard prints at a natural end, on Node where it can read the selection and the folder is not wholly parked, and through the check on Bun only where the filter matched nothing but a check of the runner's own; Deno and plain Bun do not show it, which is declared and pinned; the Rust runner prints `copy-stopped` where no scenario was to run and no check of the runner's own was left to run; one honest run is red by this in the JavaScript runner, and declared: a call made inside a `describe`, a filter that picks a plain test of the same file, and an end hook that ends the process with `0` [I>V]
  sib: none -- one exit call in an end hook that hides "the filter ran no scenario" is what this forbids
  -> structural
  serves: N1 N3 N2
  touches: D18 D48 D55 D57 D103 D175 D176
# 2026-12-29. Found by a second reader on Node: the guard for a filter that ran nothing is itself an end hook, so an end hook registered before the runner's call that exits with 0 came first, and the run was green with no line. The release 0.12.1 does the same. The older signed scenarios "a name filter that runs no scenario is red" and "a name filter that reaches only the runner's own checks is red" (`honest-run.feature`) were untrue behind that one line. The first sentence is the wording both sessions agreed on. The second was repaired the same day: it had said that such an exit stays green "where a selected scenario ran and passed", which was untrue where another selected scenario had failed (D18), where a check of the runner's own had failed (D176) and, in the Rust runner, where another selected scenario was still to run (D175). The owner took both
# The name of the line differs by structure: the Rust runner's supervising process has no line of the guard's to print. A selected run cut before its first scenario ran is `early-exit`, "before every scenario had run", in the Rust runner, and the guard's line in the JavaScript runner
# It is the one exception to D175's "a selected run is not judged for it in the JavaScript runner": a selection cut before its first scenario ran is red too. The line then gives advice that does not fit ("if it names a scenario of another test file, run that file with the filter")
# Tried in a scratch copy: eleven added lines, all six cases red on Node, the controls green. Not closed by it: on Bun a filter that reaches only a `@skip`, a held or an unmet scenario is green at its natural end already; beside a failing `todo` test of Node's own the red can be lost
# roads not taken: the JavaScript runner declares it in 0.13.0 and closes it in 0.14 (signed scenarios stay untrue behind one line of a test file); both runners declare it; the guard judging at every end and not only after an exit call (it turned an honest natural end red); eight lines with no look at the other calls of the process (an honest run of two test files turned red on Bun)

D185 2026-12-29 [I>V]
  resp: a call whose own account is red when it comes to place its manifest places it only if a row of it reads `failed`; a call is not red for another call's failure; in the Rust runner an exit that the supervised copy did not announce places no manifest, whatever its rows read; one red comes later, from the placing itself: the manifest is in its place and the run's own pending file cannot be removed; that manifest stays, since its rows are true of the run's scenarios; this is the one exception to D105; where a manifest is withheld for this reason alone, one notice says so, the same in both runners after the program's name and with no name in square brackets: "<program>: the manifest <path> was withheld: the run is red and no row of it reads failed. A manifest already in that place is not this run's."; in `0.13.0`, in both runners [I>V]
  sib: none -- a manifest whose every row reads passed, placed by a call that a check of the runner's own had turned red, is what this forbids
  -> structural
  serves: N1 N4 N3
  touches: D21 D28 D75 D105 D132 D134 D152 D165 D173
# 2026-12-29. Seen in both runners, and in 0.12.1: a run red for a check of the runner's own (a committed `@only`, a duplicate title, an unused definition) replaced the older manifest with one whose rows could all read `passed`, which D105 forbids. No run changes colour by this. It says "only if" and not "whenever": what withholds a manifest today (D28, D117, D134) still withholds it, a `failed` row or not
# D165 gives as its reason that every other red run places no manifest. That was too wide when it was written: a run with a failed scenario places its manifest (the read of 2026-11-30, scenario 12). D165's own rule, for a run in which every scenario is unmet, stands and agrees with this entry
# The first sentence was repaired the same day. It had said "a run that is red", which would have withheld the manifest of a call that ran whole beside another call that failed or was cut; D152 and the ruling of 2026-12-25 on two calls (D175) let that call place it. The owner took the repair
# A declared difference: the Rust runner has one call for a process, and there a refusal withholds every manifest of the process
# The second declared difference, named by the sibling's session: every scenario ran, one failed, and an exit came before the runner's own checks. The JavaScript runner places the manifest, since a row reads `failed`; the Rust runner does not, since its supervising process places only for a copy that said it had finished. It never places one too many
# The notice answers D134, which asks the run to say why its manifest was not placed. It is a notice and not a red of its own, so it has no name (D166 asks for one on every red). It is new in 0.13.0. It does not print for a run in which every scenario is unmet: D165 withholds that manifest before this question is asked
# roads not taken: kept as it is and declared; ruled now and built in 0.14 (0.13.0 would ship what the ruling forbids); nothing placed on any red (tried in the sibling: with a failed scenario beside an unused definition it withholds the `failed` row, and the older file goes on saying `passed`)

D186 2026-12-29 [I>V]
  resp: a feature folder that is missing, empty, unreadable or not a folder is red under a name filter too, as it is with no filter, and the run names the folder; in the Rust runner a feature file that cannot be read as one is red so too, and `--list` then ends with an error for such a target; in the JavaScript runner such a file is red under every selection already; on vitest under a name filter a fault of the folder stays green, which is declared; in `0.13.0`, in both runners [I>V]
  sib: none -- a filtered run that is green over a folder that is not there is what this forbids
  -> structural
  serves: N1 N2 N3
  touches: D48 D134 D176
# 2026-12-29. Seen: on Node and on Deno such a folder is green under any name filter with nothing printed, and on Bun and vitest where the filter matches a scenario elsewhere, although a good folder under the same filter can be red. The refusal was a failing test that the filter left out. Tried in a scratch copy: fifteen added lines, 60 of 60 runs red on Node, Bun and Deno, both signed scenarios about folders unchanged. A green run turns red, so the census goes with it (D170's precedent)
# roads not taken: kept and declared; in the Rust runner a judgement at the end of the run (a second mechanism beside the process's record); 0.14

D187 2026-12-29 [I>V]
  resp: `early-exit` has five middle parts, one text in both runners, except that the Rust runner's form for several scenarios running at once is its own: "while the scenario "<name>" was running"; "after the scenario "<name>" had failed"; "before every scenario had run"; "before every check of the runner had run"; "after the runner's own check "<name>" had failed"; with the first the line ends "Remove the exit call, or let the step fail."; with the other four it ends "Remove the exit call."; where several scenarios had failed the line names the first that failed; the Rust runner keeps `copy-stopped` for an exit with `0` before its tests are counted, where no scenario was to run and no check of the runner's own was left to run, and where a refusal on record or its own red end is the only cause that is known; a selected run cut short is `early-exit`, "before every scenario had run", there too [I>V]
  -> structural
  serves: N2 N3
  touches: D18 D116 D143 D175 D176
# The five parts, and the short ending for four of them, were approved on 2026-12-25; the short ending because only an exit made while a scenario runs can be a step's. On 2026-12-29 the owner approved three changes: "fail" for "throw" (Rust has no throw), the parts for a failed check and for scenarios not reached in the Rust runner too, and the first failed scenario in both (the Rust runner named the last). Where several scenarios run at once the Rust runner's first part reads "while these scenarios were running:" and names them all, as D18 says. No sentence of a feature file quotes the ending
# Why `copy-stopped` stays for an exit before the count: the supervising process cannot know then that no scenario ran. Why it stays where nothing was left to run: "before every scenario had run" would not be true there
# roads not taken: "throw" kept in both (advice that Rust cannot follow); "panic" in the Rust runner (two texts); one ending for all five parts

D188 2026-12-29 [V] ratifies D172
  resp: ratified, use this machine's clock [V]
  touches: D132 D172
# D172 restates D132, which the owner corrected himself, so it needed a sentence of his own; asked with the word already changed from "the clock" to "this machine's clock", recorded here as he typed it

D189 2026-12-29 [I>V] amends D56
  trig: on a host that lacks what some scenarios need, at least one scenario runs, and every scenario that runs passes, and no such scenario is started because `--ignored` or `--include-ignored` asks for it [I>V]
  resp: the run is green, each scenario this host could not run is reported by name with its need, and the manifest is written with their rows [I>V]
  sib: D48
  serves: N5 N1
  touches: D37 D41 D56 D176 D185
# 2026-12-29. "Such a scenario" is one that this host cannot run. The two flags are the Rust runner's: with one of them the test of such a scenario starts and fails with its unmet line, so the run is red although everything else passed. By its letter D56 called that run green. Its rows are those of the green plain run, none reads `failed`, so by D185 it places no manifest. Restates D56 in full; the response is unchanged. The way to green for a lane that always passes the flag is `--skip "[unmet]"` beside it
# roads not taken: such scenarios left out of the run with their lines printed (a test vanishes from the list); their tests let pass (a pass that checked nothing)

D190 2026-12-29 [I>V] amends D144
  trig: a tag line in a feature file holds something that is nearly a need tag and is not one: a tag that begins `@need` or `@needs`, in any letter case, followed by {`:` | `=` | `(` | `/` | `.`} and not a correct need tag; a bare `@needs` or `@need`; a word with no `@` on a tag line that holds a need tag; a word that begins `need:` or `needs:` with no `@`; or, where the project declares a need, a tag `@need-` or `@needs-` followed by that need's name, or a tag of another word, a colon and that need's name [I>V]
  resp: both runners refuse the feature file, naming the tag or the word, the file and the line and saying how a need tag is written, by the rule that already refuses a near-miss of the skip tag; nothing from the file runs; a project that uses no need tag and declares no need meets this only for a bare `@needs` or `@need` and for a tag that begins with one of them and one of the five marks, and for a word that begins `need:` or `needs:` with no `@` [I>V]
  sib: none -- a tag that is almost a need tag and silently does nothing is what this forbids
  spread: A tag that is nearly a need tag is refused: <tag>
  serves: N5 N2 N1
  touches: D36 D112 D119 D140 D141 D144
# 2026-12-29. D144 contradicted itself: its trigger lists the word with no condition, and its last clause left it out of what a project with no needs can meet. Both runners refuse it in every project, so no code changes. It is a second exception to the letter of D112. No such word was found in the real feature files that were read. Restates D144 in full; only the last clause is new. The comment after a tag that becomes tags, found on the way, is not ruled here
# roads not taken: the word refused only where a need is in use (an author who forgets the `@` in the first need tag of a project hears nothing, and both runners change)

D191 2026-12-29 [I>V]
  resp: three names of the frame are approved for both runners: `not-utf8` (a feature file that is not valid text, D149), `unreadable-pattern` (a pattern object whose source and flags cannot be read) and `manifest-placing-failed` (a manifest that could not be placed, D166); as with every name, once published it does not change [I>V]
  -> structural
  serves: N2 N4
  touches: D71 D116 D143 D149 D166
# 2026-12-29. The last three names that D116 asks the owner to approve, each proposed by the build. The approval is of the names. The words of the `manifest-placing-failed` line, and which path it prints for a linked manifest, are still open. The Rust runner has no use for `unreadable-pattern`: a pattern is a string there

D192 2026-12-29 [V] ratifies D191
  resp: approve the three names for both runners [V]
  touches: D191
# His words as he typed them, recorded in the form of D147, which holds his approval of the names list

D193 2026-12-29 [I>V] amends D174
  resp: a feature folder and a manifest path given as relative paths are resolved once, when the call that runs the features is made, against the working folder of that moment; a step that changes the working folder afterwards changes neither the manifest's place nor the file a row names; a message names the manifest by the path that was asked for, not by the file a link leads to, seen from the folder of the call, also after a step has changed or removed the working folder; a line whose place is the manifest's pending file names that file where it stands, which for a manifest that is a link is beside the file the link leads to; a place in code that a refusal names follows the working folder of the moment it is printed, in both runners; a manifest path written relative to a Windows drive is resolved once at the call and from then on shown as any other path, in both runners; a feature folder so written is treated the same by the Rust runner and is quoted as it was written by the JavaScript runner's older messages, a declared difference [I>V]
  sib: none -- a green run whose manifest lands in another folder while the older one reads as current, and a line that names the manifest by a path nobody wrote, are what this forbids
  -> structural
  serves: N1 N4 N2
  touches: D21 D62 D132 D174 D185
# 2026-12-29. Restates D174 in full; its last clause is new. D174 ended "a message prints a path as before", which could be read both ways: after a step changed the working folder, the JavaScript runner on Node and on Deno printed the manifest's path from the new folder (`../out/m.ndjson`), while Bun's check, the vitest reporter and the Rust runner printed it as asked for. Tried in a scratch copy of unit 32: eighteen added lines, no related test turned; it also brings back the runner's line where a step had removed its own working folder. The owner accepted it with the two entries beside it ("yes, accept"); the wording is the main session's
# The cost he was told: one run can print two kinds of path, the manifest's from the folder of the call and a place in code from the folder of the moment
# roads not taken: as built and declared; every path from the folder of the call (the Rust runner would have to follow for places in code)
# Two clauses were mended at the gate of unit 35 (2026-12-30), before the entry left its unit's branch, because the first wording was untrue of both runners as built. It said that a message prints the path "of its pending file, as it was asked for": for a linked manifest that names a file that does not exist, both runners name the pending file where it stands, and the signed scenario of D132 says the run refuses "naming the file"; the row the owner accepted speaks of the manifest's path only. And it said that the JavaScript runner shows a path relative to a Windows drive "as given": that is true of a feature folder quoted in its older messages and untrue of the manifest's path, which it resolves at the call (read from the code and from Node's path functions, not run on Windows). The mended words are the main session's, read against the Rust runner by its session (which gave "by the path that was asked for, not by the file a link leads to, seen from the folder of the call": neither runner keeps the spelling of a path), and are put to the owner with the questions of unit 35

D194 2026-12-29 [I>V]
  resp: in the JavaScript runner a manifest that cannot be written or placed prints `manifest-placing-failed` with the reason the file system gave, at every door and in the words both runners share, where a missing or read-only folder gave a raw error of the file system; for a manifest that is a link the line names the path as it was asked for, in both runners, and the reason inside the line carries the real path; where the run's own pending file could only not be looked at after the placing, the reason inside the line says so ("cannot look at", where a removal that failed reads "cannot remove"), the two verbs one text in both runners; the reason names the pending file where it stands, and the form of that path and the system's own words are each runner's; where the last test of a call fails by itself the line is printed beside that failure, and no door stays silent [I>V]
  sib: none -- a first use that ends in a raw error of the file system, and one fault named by two paths on two runtimes, are what this forbids
  -> structural
  serves: N2 N4
  touches: D79 D116 D143 D166 D173 D191 D193
# 2026-12-29. Two entries of the consolidated list, accepted by the owner in one sitting with D193 ("yes, accept"); the wording is the main session's. Before it the README said "A failed placing is red. `error[manifest-placing-failed]`" and the likeliest mistake of a first use, a folder that does not exist, printed a raw `ENOENT`. The Rust runner printed the name at every door already. The shared words are those of the names list; the words tried for it, "could not be written", were not put to him and are not used. It must be built with D193: alone it printed a wrong path after a changed folder
# For a linked manifest the JavaScript runner disagreed with itself: when placing failed, Node and Deno printed the link, and Bun's check and the vitest reporter the real file. The cost he was told: "remove that file" then stands beside the link's path; the reason gives the real one
# D79 puts names for older refusals at the port; this line is 0.13's own (D166), so it is not an older text
# The path inside that reason: built first as the manifest's path as asked for plus ".pending", after a statement of the Rust runner's session that it withdrew on 2026-12-30. Both runners name the pending file where it stands, which for a linked manifest is beside the file the link leads to; the Rust runner prints it absolute, the JavaScript runner from the folder of the call
# A first wording declared a silence where the last scenario fails by itself. The gate of unit 35 (2026-12-30) found it wider (a last failed check of the runner's own too) and, for that check on Node and Bun, a regression of what the reader is told: 0.12.1 printed the raw error of the file system there. The closing round of unit 35 prints the line in both cases, printed and not thrown, beside the test's own failure; the row the owner accepted, "at every door", then holds with no exception. The wording is the main session's
# roads not taken: the JavaScript runner left as it was and its README sentence narrowed; the name only for the write that fails during the run (half the size, two tests turned, five doors left raw); the real file printed for a linked manifest

D195 2026-12-29 [I>V]
  resp: a line of a feature file that begins with `@` holds only tags, each with its own `@`; a word with no `@` on such a line refuses the feature file, by a plain refusal of the parser with the file and the line and no name in square brackets, which names the first such word, and nothing from the file runs; a `#` that begins a word after a tag begins a comment that runs to the end of the line and holds no tag, while a `#` inside a tag stays part of the tag; a word that begins `need:` or `needs:`, and a word beside a need tag, keep the named refusal of D190; so two things change for D190: a need tag followed by such a comment is read as the need tag, where it was refused, and a project that declares no need meets a refusal for any word with no `@` on a tag line, from the parser and not as a near-miss of a need tag; in `0.13.0`, in both runners, with one text [I>V]
  sib: none -- a comment after a tag that parks a scenario, and a line of prose that begins with a tag and skips the scenario below it, are what this forbids
  -> structural
  serves: N1 N2 N3
  touches: D112 D119 D140 D144 D190
# 2026-12-29. Both runners ran the same nineteen small feature files and read these two alike: `@smoke # @skip was here once` parked the scenario below it, green, and a line of prose that began with `@skip` did the same. A scenario passed over in silence is a false green, so this went into the release candidate while the other families of parser faults were declared and left for 0.14 with the strict lint. The owner took the joint table of both sessions as put ("yes"); the wording is the main session's. The text, open until the final and one in both runners: "the word <word> on this tag line is not a tag — a line that begins with @ holds only tags, each with its own @; begin a line of prose with another word"
# A census ran this runner's changed parser over 335 tracked feature files of seven repositories: none is newly refused (1,990 tag lines, none with a `#`, none with a word that lacks its `@`); the Rust runner's session ran a census of its own before its build. Cucumber's own parser reads a `#` after a tag as a comment and refuses every word this refuses
# It touches D144 and D190 in the two places the response names, and amends neither by its header: their triggers and refusals stand. The costs he was told: a new refusal late; on Deno it is lost where the test file has a test of its own before the call, as every refusal of the parser is there (declared, 0.14)
# roads not taken: a `#` on a tag line refused too (it refuses legal Gherkin and makes the README's "a comment is ignored anywhere" untrue); a name in square brackets for the refusal (a name, an admission record and approved words, late); declared and left for 0.14

D196 2026-12-29 [I>V]
  resp: what D115 asks of the Rust runner's candidate is answered for threads: a thread that a step started and that is still running or has crashed when the run ends can be judged only with false reds, so the Rust runner installs no panic hook, as D23 has it, and the experiment that showed this is kept as a test, with a case for a thread still running; one difference stays and is declared: a step that starts work and does not wait for it is green in the Rust runner and red in the JavaScript runner, and the Rust runner's README admits that green [I>V]
  sib: none -- a doubtful green left in one runner because nobody looked is what this guards
  -> structural
  serves: N8 N3
  touches: D23 D106 D107 D114 D115
# 2026-12-29. D115 was deferred until the Rust runner's candidate was being built; this is its answer for threads. Three options were put by the Rust runner's session after an attack of its own on 2026-12-25 (a bare ruling; the ruling with the experiment kept as a test; a panic hook). The owner took the second ("ok"); the wording is the main session's. The cost he was told: one more test target and one more round of CI in the Rust runner (as built there: three kept cases, in a target of their own or in an existing one). The JavaScript runner changes nothing
# roads not taken: the finding recorded with no test (nothing would show it if a later Rust made the judgement possible); a panic hook (false reds, D23)

D197 2026-12-29 [I>V]
  trig: the build of `0.14` opens [I>V]
  resp: D114 was wrong on one point: the separate messages for a name filter that ran nothing, and the step lint, are possible in the Rust runner; in `0.13.0` the Rust runner corrects its one filter line to "no scenario ran", which is true also where a check of the runner's own ran; the three separate messages and the step lint are built in the Rust runner in `0.14` [I>V]
  sib: none -- a line that gives an untrue reason, and "impossible in Rust" left standing after it was shown possible, are what this forbids
  -> fence-deferred rust-filter-messages-and-step-lint
  serves: N2 N3
  touches: D32 D33 D55 D114 D115
# 2026-12-29. D114 gave the JavaScript runner alone "the step lint ... and the name-filter messages" as things that do not exist in Rust, and asked that this be made certain while the Rust candidate was built. It was looked at then: both are possible. The Rust runner's one line said "matched only ignored scenarios", untrue when a check of the runner ran. Three options (all three messages now; nothing; the one line now and the rest in 0.14); the owner took the third ("ok"); the wording is the main session's. The cost he was told: 0.13.0 ships a line without the full reason
# roads not taken: the three messages and the step lint in 0.13.0 (late, and the lint is a unit of its own); the line left as it was

D198 2026-12-29 [I>V]
  resp: twelve differences between the two runners stand by structure, and each is declared by a row in the table of differences of both READMEs: an exit with `0` right after the last scenario with a manifest asked for (the JavaScript runner on Node and Deno places it and is green, the Rust runner is red); two calls in one process, one cut short (the JavaScript runner only: the Rust runner has one run for a process); a step that starts work and does not wait (red in the JavaScript runner, green in the Rust runner); an exit with `0` while steps are being defined (both red; `early-exit` in the JavaScript runner, `copy-stopped` in the Rust runner); a selected run cut after one of its scenarios passed (red in the Rust runner, green in the JavaScript runner); every scenario ran, one failed, and an exit came before the runner's own checks (the JavaScript runner places the manifest, the Rust runner does not); a selection in which no scenario ran, ended by an exit with `0` (the JavaScript runner prints its guard's line, on Node; the Rust runner prints `copy-stopped`, also for a `--list` or `--bench` cut short); a feature folder written as a path relative to a Windows drive (resolved once and shown as any other path in the Rust runner, quoted as written in the JavaScript runner's older messages; the manifest's path is resolved in both); a fault of the feature folder under a name filter on vitest (green in the JavaScript runner); a name filter over a folder that is wholly parked (red in the Rust runner, green in the JavaScript runner on Node where the filter matches nothing); the first form of `early-exit` where several scenarios run at once (the Rust runner names them all); the runs that only the Rust runner's flags make (`--list`, `--bench`, and `--ignored` with nothing parked run no scenario and end with `0`); a project's own runner is a thirteenth, ruled with the Rust runner's unsupervised functions [I>V]
  sib: none -- two runners that differ where a reader of one README is not told are what this forbids
  -> structural
  serves: N3 N4
  touches: D18 D24 D43 D134 D152 D174 D175 D176 D179 D184 D185 D186 D187
# 2026-12-29. Part B of the consolidated list of both runners' sessions: differences that no ruling of words removes, because the Rust runner judges from a second process and the JavaScript runner from inside the test process, or because one runner has flags the other lacks. Put to the owner as one sitting; he confirmed ("ok, confirm"); the wording is the main session's. The older rows of both tables stay. Three rows leave the tables once the rulings of that day are built: an exit with 0 between two scenarios, an exit with 0 after a failed check of the runner's own, and which failed scenario the line names
# roads not taken: none was put; each difference has its own reason in the list, and the cost of removing it was named there where one exists

D199 2026-12-29 [I>V]
  resp: the JavaScript runner's own faults of `0.13` that a review of the candidate found go into the release candidate in the forms a second trial repaired: a handler that is a method named `class` is read again; fake timers left on when the last scenario ends no longer hang Deno or turn Bun red; on Deno a step that never settles ends red, and a wrapper that does not return its promise no longer hides a failed scenario; the runner's exit listener is put back after a step removed it, and an earlier exit listener that ends the process no longer gets ahead of the judgement; under `node <file>` and isolation `none` a filter that ran nothing and an all-unmet run end with a failure code; pending timers and test-file skips are red beside a failing `todo` test of Node's own; a step that replaces `JSON` functions no longer reaches the manifest's rows, and a write that file functions replaced is red; through the check on Bun, `--pass-with-no-tests` with no test file at all stays green, an exception to D177; declared and left for `0.14`: the reds judged at the exit that Node loses beside a failing `todo` test, a refusal at load that Deno loses where the test file has a test of its own before the call, an exit through a saved reference, and the other items of that review [I>V]
  sib: none -- a release candidate that is worse than the release before it where nobody declared it is what this forbids
  -> structural
  serves: N1 N3 N4
  touches: D10 D17 D18 D48 D124 D134 D155 D175 D177 D178
# 2026-12-29. Part C of the consolidated list. Three adversarial reviews ran the third candidate on 2026-12-24; a second agent then applied the proposed fixes together on a merge of units 32 and 33, tried each, and repaired most (several first forms turned honest runs red). The owner accepted the repaired forms as put ("accept"); they were not attacked a further time, and he was told so. The wording is the main session's. It changes one border the design paper had declared (an exit listener registered before the runner's): his yes covers that sentence
# The exception for Bun rests on an order Bun does not document (its preload runs only once a test file was found); if Bun changes it, such a package turns red again, the safe side. A package whose only test file registers no test stays red
# roads not taken: the first forms of the review (tried, several broke); each fault declared and left for 0.14 (a candidate with known regressions against 0.12.1)

D200 2026-12-29 [I>V]
  resp: `0.13.0` goes out in both runners as a release candidate first, `0.13.0-rc.1`, then a test period, then the final release with what the period showed; a release candidate on a registry is a publication: it freezes the names users see (the short fixed names, the Rust runner's variable and its feature's name), and it leaves the words of the messages open until the final release, which its notes say at their top; a name changes after the candidate only on the owner's word; into the candidate goes what closes a false green that is not declared or a fault that `0.13` has and `0.12.1` did not, and what can wait, declared, goes to `0.14`; the names for the red lines of `0.13` that had none stay in the candidate; the owner may add what is not a false green where he judges it critical [I>V]
  sib: none -- a name that changes after it was published, and a candidate that grows until it is never released, are what this forbids
  -> structural
  serves: N3 N2
  touches: D71 D113 D116 D123 D143
# 2026-12-29. Put to the owner in three parts by both runners' sessions as their judgement, not attacked by a second agent, and he was told so. The owner: "yes, that's ok for now, i reserve the right to change if there's something that comes up that isn't false green but i feel critical to address". The wording is the main session's; the last clause of the response is his reservation. It stands beside D143 ("wording may still be improved before publication": for words, publication is the final release) and D123 (both candidates at the same time). "Proposed, not yet approved" comes off every approved name at the candidate
# roads not taken: the final release at once (most of that day's rulings had not met code, several turn green runs red on purpose, and the censuses were thin); words frozen at the candidate too

D201 2026-12-29 [I>V]
  resp: in the Rust runner a full run is a run started with no name filter, no `--skip`, no `--ignored`, no `--list` and no `--bench`; `--include-ignored` leaves nothing out and stays a full run; this one definition decides both things that rest on a full run: only a full run places a manifest (D134), and only a full run judges whether a declared need is used (D139); a run that lists, a run of benchmarks and a selected run leave an older manifest byte for byte; the list of flags is the Rust runner's alone [I>V]
  sib: none -- a manifest whose every row was known before anything ran, placed over an older one by a run that started no scenario, is what this forbids
  -> structural
  serves: N1 N4
  touches: D134 D139 D176 D184 D185
# 2026-12-29. Entry A-3 of the consolidated list of both runners' sessions. Seen in the Rust runner's candidate: a `--list`, a `--bench` or a refused selected run replaced the manifest where every row is static. Four options were put (keep and declare; nothing placed under `--list` or a refused filter; one definition by the list of flags; `0.14`); the owner took the third ("C, agree with rec"); the wording is the Rust runner's session's. The cost he was told: a lane that passes `--skip slow` to every target no longer refreshes the manifest where nothing matches
# The JavaScript runner changes nothing: it has none of these flags, and what it reads as a full run was cured by its unit 33. The rule itself is shared and its Rust row is signed (the second scenario of D134). The fix for an exit with `0` in a run that had no scenario to run was not ruled with this; it is D176, which D180 ratifies, with D184 for a selection
# The option and its cost were put to him for the manifest. That the same definition governs D139, so that `--bench` over a need no scenario uses went from red to green, and that `--include-ignored` stays a full run, follow from the option as the Rust runner's paper has it; the first is put to him with the questions of that runner's build
# roads not taken: as built and declared; nothing placed under `--list` or a refused filter only; left for `0.14`

D202 2026-12-29 [I>V]
  resp: the Rust runner has one way to run features that gives a verdict, `run()`; the two functions that run scenarios in the caller's own process with nothing supervising, and the report they return, leave its public interface: they are renamed `__unsupervised_run_with` and `__unsupervised_build_trials`, hidden from the documentation, and compiled only under a cargo feature that a project must name, so a build that did not ask for them does not contain them, except that cargo joins the features of a workspace, where one member's choice reaches the others, which the README says; each call of one prints a line of the runner's own saying that this part of the run is not supervised; a manifest asked for inside them fails at the caller's line, since only `run()` places a manifest; a project's own runner is so judged in the JavaScript runner (D178) and shut out in the Rust runner, a difference for the table of differences of both READMEs [I>V]
  sib: none -- an exit with `0` over a failed scenario through a documented function, and an older manifest left under a green run that asked for a new one, are what this forbids
  -> structural
  serves: N1 N3 N4
  touches: D59 D134 D178 D198 D200
# 2026-12-29. Decisions 3 and 4 of the Rust runner's own list, with difference B-3 of the consolidated list, in two sittings. Seen: a `main` that calls `run_with` and does not read its report ends with `0` over a failed scenario; a step's exit with `0` there is green; and, new in `0.13`, a manifest asked for there was silently not written, where `0.12.0` wrote it. Options put: keep both, declared; hide both; keep both public with a named refusal and a warning for a report that is not read; keep now and hide in `0.14`. The owner: "ok, hide both, although is there a way to inject this test function during tests, and remove for release? or too risky/brittle?"
# His question was tried the same day: the two functions behind a cargo feature, switched on for the crate's own tests by a development dependency of the crate on itself. Put to him with the costs, he answered "i think we make it hardened ... this way, it's completely deliberate ...", and then "ok i agree with the updated plan" to the plan as updated, which was put with the question of a mark in the manifest (D209). The wording is the Rust runner's session's. The costs he was told: every caller's code stops compiling and the compiler does not point to the new name, so the notes say what to do; hidden is not gone, a project that names the feature has the functions; the published crate's own test targets must name the feature
# Decision 4 (the report should carry a refusal that `run()` ends red for) falls away. B-3 is a thirteenth difference beside the twelve of D198; its row is owed in both READMEs' tables and is in both since 2026-12-30. As built, and not yet put to him: the printed line and the text "only run() places a manifest". 2026-12-30: the owner named the feature `__unsupervised`, "like the hidden functions", after it was put to him with three other names; D200 freezes the name at the candidate. A mark in the manifest that says a build has the functions is D209's
# roads not taken: both kept and declared (a documented second road to green); both kept public with a named refusal (a public function can still hide a scenario); hidden one release later

D203 2026-12-29 [I>V]
  resp: in the Rust runner a second call of `run()` in one process, from the check of a need, from a definer or on another thread, and in the second process also after a caught panic, is refused where it comes before the supervised copy has ended; in the first process a panic inside `run()` ends that process at once with code `101`, so that a `main` which catches it there runs no further and makes no second call; whichever process the call was made in, the supervising process says one line under the name `second-run` with the place of that call, and the run ends red with code `101`, whatever the copy's scenarios reported; one process gives one verdict; the name `second-run` is admitted; the README lists the calls that are not heard and declares them: a thread's call after the copy has ended, a call beside `--help`, two versions of the crate in one test binary, and a `main` that calls `run()` in a loop over folders, which runs the first folder only and is green, since the second call is never made [I>V]
  sib: none -- a green run with scenarios never run, over a failed scenario or with an owed manifest missing, because the first run to end decided for both, is what this forbids
  -> structural
  serves: N1 N2 N4
  touches: D59 D71 D116 D166 D198 D202
# 2026-12-29. Decision 5 of the Rust runner's own list, with its late item X6. Measured before it: green in 10 of 10 tries with scenarios never run, in 9 of 10 over a failed scenario, in 10 of 10 with an owed manifest missing; older than `0.13`, not declared in the candidate. Options put: declare; refuse the second call under a name; two forms without a name that each close one road of four. The owner answered "B", the refusal under the name, with the line as put: "run() was called a second time in this process. One process gives one verdict, so the run is red. Call run() once, as the last act of main, and give each feature folder a test target of its own." The wording of the entry is the Rust runner's session's
# The cost he was told: a new public name, and a target that calls `run()` twice stops working (none was found); and that the loop over folders stays open. Where the copy cannot write its report the copy says the line itself. The other calls that are not heard were found in the build. The JavaScript runner's rule of one call for a test file is another rule and does not change
# 2026-12-30. Amended in one clause. Found in the build: a `main` that catches a panic of `run()` in the first process, started with an argument that is not Unicode, ended with `0` and no scenario run; declared nowhere. Built at the gate and then put to the owner with the other road (take it out, keep the refusal there, declare the green): the first process ends at once with `101`. He answered "2 A", the road as built. The cost he was told: code of `main` after a `catch_unwind` around `run()` does not run in the first process; clean-up after `run()` was never reliable, since `run()` does not return. A call that waits on another thread of the first process still gets its `second-run` line where the line can be said in time
# roads not taken: declared (a green over a failed scenario); a panic with no name (against D166); the first process left to go on after a caught panic (a green run in which nothing ran)

D204 2026-12-29 [I>V]
  resp: in the Rust runner the code of `main` before `run()` runs in both processes, and when the supervised copy comes to `run()` the two processes compare what they are about to run: the names and the bytes of the feature files, the manifest's place, and the names given to the builder (the feature names that definers are given for, what is held, the needs with their explanations, and whether every need is declared met); the place of the feature folder is not compared, so another folder with the same files runs in its stead, which the README declares; where they are not the same the copy runs no scenario and the run is red under `copy-start-failed`, saying which part differs; a copy that comes to `run()` in another working folder than the first process is refused under the same name, in words that tell `main` to take every path from a fixed place; the comparison does not reach values that code takes for its steps, so the README keeps a sentence for that road and does not call it closed; a second process that does not know it is the copy is declared; a `main` that starts copies without end is declared [I>V]
  sib: none -- a green run over other feature files than the first process read, or with its manifest in another place, in a project that `0.12.0` ran rightly, is what this forbids
  -> structural
  serves: N1 N2 N4
  touches: D59 D99 D174 D193 D200
# 2026-12-29. Decisions 2, 13, 12, 18 and 19 of the Rust runner's own list, put as one sitting in the form for the release candidate. New in `0.13`: a `main` that takes a path from its working folder and then changes folder could end green over other feature files, with scenarios parked, or with its manifest elsewhere; run in twelve forms. Options put for it: compare what the two processes are about to run; start the copy in the package folder (44 of 47 of the runner's own cases failed under it); declare. The owner: "yes, that's some meaty stuff. 0.14 will be an equally big release as 0.13 imo. i accept the rc form". The wording is the Rust runner's session's
# The weaknesses he was told: it does not reach values taken for the steps (a program's path, a settings file); it refuses a project whose `main` writes a time or a random value into its feature files; the files are read twice. No time factor of the machine is compared
# The words he approved for the moved folder (decisions 18 and 19), as put: "the supervised copy of <binary> could not start the run: it reached run() in the working folder <folder>, not the folder the first process was in. The code before run() runs in both processes, and the second one starts in the folder the first one had reached. Let main take every path it uses, and the folder it changes to, from env!("CARGO_MANIFEST_DIR") or from another fixed path, and none from the working folder. This run ran no scenario; the runner never runs without supervision. Fix the cause named and run again." The words that say which part differs are the build's and not yet put to him. As built, the binary is shown by its file name in every line of this name
# A second process that does not know it is the copy (decision 13) is red, `copy-stopped`, and one false green can be made by a `main` written for it; none was found in use; by reading, the comparison refuses that case too. The bound on copies without end (decision 12) is D209's
# roads not taken: the copy started in the package folder (refuses every correct program that itself runs under cargo and starts a test binary elsewhere); declared ("green over other feature files" against the release's first claim)

D205 2026-12-29 [I>V]
  resp: the Rust runner's own names of `0.13` are approved: the variable `GCT_SUPERVISED_RUN`, by which the second process knows that it is the supervised copy, and which a `main` that clears the environment must keep; `copy-end-unknown`, the red when the system does not say how the copy ended; `copy-report-failed`, the red of a copy that cannot write its report, which takes the one case of `manifest-placing-failed` whose advice was untrue; `unmet-scenario`, the failing test of a scenario this host cannot run that `--ignored` or `--include-ignored` started (D189); `undeclared-need` keeps its name where it is a failing test; with `second-run` (D203) these are every new name the Rust runner asked for; as D200 has it, the names are frozen at the release candidate and their words stay open until the final release [I>V]
  -> structural
  serves: N2 N4 N5
  touches: D71 D116 D143 D166 D189 D191 D200 D203
# 2026-12-29. Decisions 16 and 17 of the Rust runner's own list and its two failing tests of host needs. Options put: approve all; or approve `copy-end-unknown` and `copy-report-failed` only, with a word in D166 that the two failing tests are declared exceptions. The owner answered "A", approve all. The approval is of the names, each put with its words; the words are in the names list and stay open (D200). The cost he was told: names fixed for good for ends that almost nobody meets. The JavaScript runner has no use for the four: it has no second process, and it starts no scenario that a host cannot run
# Asked with them and accepted with them (decision 23, in the form for the candidate): what says "proposed, not yet approved" of an approved name comes off at the candidate (D200), and the section of the release notes that lists the names whose words the build chose or changed stays until the final release
# Before it `copy-end-unknown` and `copy-report-failed` were red lines with no name, against D166, and a full temporary folder printed `manifest-placing-failed` with the advice to make the manifest's path writable

D206 2026-12-29 [I>V]
  resp: where a run of the Rust runner ends red for a refusal on the process's record that no failed test has shown, the runner says that refusal itself, under its prefix, as its last line, so that under a panic hook of the project that prints nothing a refused definition does not end the run without one byte of text; under Rust's own hook the text then stands twice, which `0.13` accepts; still without text under such a hook, and declared: an invalid pattern and a definer's own panic, both older than `0.13`; a refusal raised where a need is declared; and a refusal that a step caught, beside a failed scenario [I>V]
  sib: none -- a named refusal that ends a run with code `101` and no text at all is what this forbids
  -> structural
  serves: N2 N4
  touches: D23 D71 D200
# 2026-12-29. Decision 11 of the Rust runner's own list. A refused definition was printed only by Rust's panic hook; new in `0.13` for a refused pattern. Options put: keep, declared; the runner says it too, as its last line; the refusal prints itself and unwinds without the hook (printed once; Rust's header and backtrace are lost and a project's own hook never sees the refusal). It was first put as declared, for `0.14`; the owner: "what do you think about silent red. feels to me like a 0.13 thing but i'm not strongly favoring that", then "ok into rc", then, to settle a message that could be read two ways, "sorry - as recommended, and add silent red". It is his use of the reservation of D200. The wording is the Rust runner's session's
# What was put to him was a refused definition, with the first two silent cases. The last two were found in the build, are declared in the README, and are put to him with that build's questions. A further one the README declared, a first report that the copy cannot write, is closed by a later unit of the Rust runner's build
# roads not taken: declared; printed once in `0.13` (many tests turn; it is D209's)

D207 2026-12-29 [I>V]
  resp: in the Rust runner a scenario whose test name begins with one of the four labels the runner puts before a test's name (`unbound`, `unmet`, `skip` or `todo`, each in square brackets) and goes on as the test name of another scenario of the folder is refused with that scenario under `duplicate-test-name`, with both places, as two equal test names are (D145); it is read from the names alone, whatever label the other scenario carries on this host, so that every host answers alike; until `0.14` the README declares two neighbours: a scenario named like one of the runner's own checks, and a feature file named with a label [I>V]
  sib: none -- a failing scenario that is never started because a parked one took its test name, under a tool that runs one test for one name, is what this forbids
  -> structural
  serves: N1 N2
  touches: D95 D96 D145
# 2026-12-29. Decision 24 of the Rust runner's own list. A feature named `Pay` with the label `skip` in square brackets before it, beside a parked scenario `Pay :: refund`: both get one test name, and under cargo-nextest (imitated, not installed) the parked entry wins and the failing scenario is never started; in `0.12.0` too. D145 already forbids two scenarios with one test name. Put as "repair now", with older fault (a) for `0.14`; the owner: "ok into rc". The wording is the Rust runner's session's. The JavaScript runner puts no label before a test's name
# The words are those of `duplicate-test-name` and so speak of " :: " also for a pair that a label made; whether they may name the label is put to the owner

D208 2026-12-29 [I>V]
  resp: three greens that the Rust runner cannot see are declared in its README: a thread that `main` left in the supervising process and that ends it with `0`; a `main` that returns before `run()` or never calls it; a test target without `harness = false`, where the runner is never called and the run reads `running 0 tests`; the quick start carries two guards against the last two, a `main` that returns `!` and a test of Rust's own harness that fails where `harness = false` is missing, and tests hold both guards in the README [I>V]
  sib: none -- a way to a green run that the runner cannot see and that no reader is told of is what this guards
  -> structural
  serves: N3 N4
  touches: D59 D115
# 2026-12-29. Decision 10 of the Rust runner's own list. Options put: say all three in the README; that, and two guards in the quick start that agents copy. The owner took the second with decision 11 ("sorry - as recommended, and add silent red"). The wording is the Rust runner's session's. The weaknesses he was told: the guards protect only a file that carries them; a project that upgrades must add the lines itself; a name filter leaves that test out. The first green could be closed only with `unsafe` code, which was not recommended. Found in the build and said in the README: a `main` that returns `!` and itself ends the process with `0` before `run()` still compiles
# The JavaScript runner has no second process and no harness switch; what it cannot see is in its own README

D209 2026-12-29 [I>V]
  trig: the build of `0.14` opens [I>V]
  resp: the Rust runner's own items that the release candidate declares and leaves: a feature file whose base name is not valid Unicode can be bound by a definer or a held entry meant for another file, and the run passes, which `0.14` refuses; a refusal printed once in place of twice (D206); a bound on copies that a `main` starts without end (D204); a refusal for a scenario named like one of the runner's own checks and for a feature file named with a label (D207); a mark on the manifest's first line that only a build with the unsupervised functions writes (D202), whose release the owner did not name; one more is declared with no repair named: a manifest row can name a file that is not there, where a folder on the way to it has a name that is not valid Unicode [I>V]
  sib: none -- a known green left in a candidate where no reader is told, and a list of what was left that nobody reopens, are what this guards
  -> fence-deferred rust-own-items-left-by-the-candidate
  serves: N1 N3 N4
  touches: D200 D202 D204 D206 D207
# 2026-12-29. What the sittings on the Rust runner's own list left for `0.14` under the rule of D200: into the candidate goes what closes a false green that is not declared or a fault that `0.13` has and `0.12.1` did not. The two older faults were put with decision 24: (a) the file name, recommended "refuse now" and moved to `0.14`, declared, when the list was put in the form for the candidate; (b) the manifest row, declared. The owner: "ok into rc" for what was put for the candidate, the rest as recommended. The wording is the Rust runner's session's
# The mark: he asked for the unsupervised functions to be hardened and agreed to a plan with a mark of one form (a key on the manifest's first line, written only when the feature is on); he did not name its release. The opening of `0.14` is the default both sessions recorded and told him, so that he can overrule it. Still his when it is designed: whether the shared manifest form may carry a key that only the Rust runner writes
# On 2026-12-30 the Rust runner's README declares four of these; the file name that is not valid Unicode and the missing mark are owed to that runner's text unit, before the candidate
# roads not taken: each of these in the candidate (a candidate that grows until it is never released, D200)

D210 2026-12-30 [I>V]
  resp: in the Rust runner a run whose report the supervising process cannot read is red under the name `copy-report-failed`, with the line "the report of the supervised copy cannot be read: <reason>. The run is red: what is not reported cannot be judged."; no manifest is placed; the exit code is the copy's own where that is not `0`, else `101`; a copy that a signal stopped keeps the line of `copy-stopped`, which is true there and names the cause; a second call of `run()` that the supervising process saw itself keeps its one line, since that call needs no report [I>V]
  sib: none -- a line that says the copy ended before it finished, where it may have finished, is what this forbids
  -> structural
  serves: N1 N4
  touches: D18 D200 D203 D205
# 2026-12-30. Item 6 of the sitting before the release candidate. As built before, the error of the read was thrown away and the run judged as one that reported nothing: `copy-stopped`, "ended ... before it finished". Options put: leave it and declare the line; the same name as for a report that cannot be written, with a second text; leave it for the candidate and move it later. The owner took the second. No run has met the case. The two ends that keep their line, for a signal and for a second call, are the builder's reading of the ruling and were not put to him
# roads not taken: the old line declared as one that can be untrue; the move after the names are frozen
