# Lint-rule admission — the strictness doctrine

*Ratified by the owner 2026-08-03, after an adversarial debate held for
that purpose. Governs gnt and, in lockstep, gct. This document is the
admission test for any proposed strict rule — parser refusal, lint rule,
runner refusal — and the record of why the default is what it is.*

## The default, and its limit

gnt defaults to **strict and loud**. The tools are designed for a coding
agent workforce, where the cost asymmetry is extreme: silent wrongness
compounds at machine speed; loud wrongness costs one retry loop. Red is
information, and agents do not get discouraged by it. Choosing gnt over a
mainstream Gherkin toolchain is a conscious opt-in to this posture.

But strictness is not a virtue in itself, for a specific reason:
**strictness does not create diligence; it redirects pressure to the
cheapest legal response.** The canonical cautionary example is the Rust
borrow checker — agents largely satisfy it by cloning, not by
restructuring ownership. Rust got away with that because the cheap move is
semantically safe. gnt's cheapest move is not: for a runner that polices a
spec, the weakest legal joint is *editing the spec until it passes*, which
is the worst failure mode agent-driven BDD has. Every strict rule added
here increases the pressure gradient toward that joint. Hence the four
tests below — every proposed rule must pass all four, or it does not ship
as an error.

## The four admission tests

### 1. Unique remedy

The refusal must name the line, the rule, and a fix derivable from the
finding alone. A red that teaches is a feature; a red that says "no" is a
tax. (The dialect gate's existing preamble — "the author can fix the file
from the findings alone" — is this test; it is hereby promoted from
description to admission requirement.)

### 2. Cheapest-legal-move audit

Before a rule ships, name the *easiest* way an agent can turn its red
green. That easiest way must be the desired behavior — or at minimum a
diff in a reviewed artifact where a human will see it. If a rule's
cheapest appeasement is spec-weakening or phrase-shuffling, the rule is
unsound as a gate no matter how real the smell it detects.

Rules that fail this test are not discarded — they are **relocated** to a
layer with no green to game:

| Layer | Nature | Gates? | Watches |
| --- | --- | --- | --- |
| gnt lint | mechanical | yes | a file, now |
| gherkin-trace | temporal | never | change over history |
| /audit | judgment | never | state, on demand |

gt's attention routing cannot be Goodharted the way a lint can, because
its findings are ranked for a human and only the human retires them.
/audit holds the judgment-heavy snapshot checks (e.g. identical-binding
detection, per the fence). The rule of thumb: **gt watches change, /audit
judges state, lint gates only what is mechanically and uniquely fixable.**

### 3. Subset, never divergence

New strictness may *refuse* standard Gherkin; it may never *reinterpret*
it. gnt's dialect works with near-zero training corpus of its own because
it is a strict subset of a language agents know deeply — the restrictions
prune well-trained priors, loudly, and agents adapt in one retry. The
moment a construct means something different in gnt than in mainstream
Gherkin, every agent's prior becomes a standing error source that no
amount of loudness retires — the model intermingles the two semantics
unpredictably, in both directions. (Field-confirmed pain: the same
mechanism that makes version-upgraded libraries hard for agents — priors
for y and y.next blend and cannot be unwound.) Refusal is cheap forever;
divergence is expensive forever.

### 4. Loudness stays rare, and never faces the reviewer

Loudness is a budget, not a stance: red is signal only while red is
exceptional. If a rule fires on a meaningful fraction of honest agent
output, it is a phrasing tax, not a defect detector — demote it. Heuristic
rules (the vague-then class) stay warnings in default mode; `--strict`
may promote them, nothing demotes (the fence's no-relaxed-mode ruling
stands). And the audience boundary is absolute: builder-facing surfaces
get the reds; reviewer-facing surfaces (feature files, fences, manifests,
reports) get curated quiet, because reviewer attention is the scarcest
resource in the system and the entire trust model routes through it.

## Standing consequences

- Every existing lint and refusal rule is to be reviewed against these
  four tests at the next visionary review of `features/*.feature`; the
  dialect-gate feature's preamble should reference this document once
  ratified.
- The class of checks test 2 evicts from lint is proposed for gt as a
  signal family (`gherkin-trace` — public beta on npm; named here as
  provenance, its scoping record of 2026-08-03 lives in that repo) and for
  /audit as checklist lines — each through its own repo's gate.
- This doctrine binds gct identically; divergence between the siblings on
  an admission decision is itself a defect.

## Admission records

*One entry per rule shipped after ratification — a rule may enter as a stub
at anchor time, completed when it ships; anchor scenarios live with the
contract they extend (`features/dialect-gate.feature` for parser and lint
rules, the runner's own feature files for runner refusals). Rules that
predate the doctrine were reviewed at the 2026-08-03 visionary review.*

### `dropped-prose` — 0.9.0, warn (error under strict)

1. **Unique remedy**: the finding quotes the dropped line and names it; the
   fix — make it a step, or a `#` comment if it is commentary — is stated in
   the message.
2. **Cheapest legal move**: prefix the line with `#`. That is desired: prose
   that reads like a requirement becomes visibly non-enforcing, in a reviewed
   diff. Deleting the line is the same diff, and converting it to a real step
   is strictly better. No phrasing shuffle clears it.
3. **Subset**: the parse is unchanged — mainstream Gherkin also treats these
   lines as inert description; gnt only refuses to stay *silent* about the
   ones inside a body. Nothing is reinterpreted.
   *Extended 2026-08-03 (owner ruling): lines ABOVE the `Feature:` header are
   covered too, with their own remedy text — they are under no Feature, so
   the narrative exemption cannot apply; only tags and `#` comments live up
   there. This closed the last silent-drop hole for files that parse; a
   refused file reports its refusal alone, which is the established
   dialect-finding-is-always-alone precedent, and refusals are loud.*
4. **Loudness**: warn by default (the `near-miss-keyword` precedent — adopting
   the rule on an existing suite needs the consumer's own debt register);
   strict promotes it. It fires only on in-body prose, which honest agent
   output essentially never emits — the Feature narrative, the sanctioned home
   of prose, stays exempt.

### `no-scenarios` — 0.9.0 as its own rule name (error; refusal since 0.5.0)

1. **Unique remedy**: names the Feature line; "the file enforces nothing" plus
   the rule name derive the fix — add a scenario or delete the file. A
   construct near miss that emptied the file is named in the hint.
2. **Cheapest legal move**: write a scenario or delete the file — both diffs
   in a reviewed artifact; there is no quieter appeasement.
3. **Subset**: a refusal, not a reinterpretation — mainstream Gherkin parses
   the file to an empty feature; gnt refuses it loudly.
4. **Loudness**: an error, but structurally rare — it fires on a file that
   enforces nothing at all, never on honest scenario-bearing output.

### strict mode (`opts.strict` / `lint_feature_strict`) and `strict-tag` — 0.9.0

The bit itself: promotion only (same rule, line, message), no relaxed mode,
per the fence. `strict-tag` is the one strict-only rule, and it covers
`@skip` and `@only` — **not `@todo`**, by visionary ruling (2026-08-03
review, position 17): the stale-@todo run-time inversion supersedes any lint
on the tag — a committed @todo that still fails is honest, visible,
self-retiring debt, and one that passes is already red. `@only`'s inclusion
was ratified with its own anchor scenario (2026-08-03 owner ruling); it
protects lint-only consumers whose runner never reaches gnt's @only
refusal. Accepted parity cost, same ruling: the message's remedy names the
JS runners' focus flags on both siblings — finding text is byte-contracted,
and gct's own runner refusal supplies the `cargo test` phrasing at run time.

1. **Unique remedy**: names the tag, at the header line of each construct the
   tag reaches (a feature-level tag lands on every scenario it hides); each
   message states the tag's own fix (@skip: make it pass or delete it;
   @only: use the per-run focus flag).
2. **Cheapest legal move**: delete the tag — the scenario then runs and gates
   honestly (or fails visibly), and the deletion is a reviewed diff.
3. **Subset**: tags carry no standard Gherkin semantics to diverge from; the
   default mode is unchanged, and strict refuses rather than reinterprets.
4. **Loudness**: strict-only by construction — the reviewer-facing default
   stays quiet; a repo opts its builder surfaces into the red.

### `unearned-absence` / `lintStepDefinitionSource` — 0.11.0, warn (step-source lint, gh#4 §4.2)

*Anchor scenarios live in `features/step-lint.feature`. They entered as a
wip-held stub with this entry and cleared from the wip register when the
lint landed — the stub's promise, kept same-day. The default was ratified
2026-08-25 on the pre-registered measurement (six corpora, 2,689
definitions, burden ≤3.3% against the 2.4% field reference —
measurement note in the maintainers' records): one default rule,
warn-class, firing on literal-needle negations across every assertion
dialect in use; the companion `rest-signature` sighting rides with it per
its own prior ruling, and a sanction marker whose rule no longer fires is
itself sighted (`stale-marker`). Statements, not lines, are the unit —
wrapped chains rejoin tight, so a formatter can neither detach a marker
nor hide a negation. Pure text-in/findings-out — never a gate.*

1. **Unique remedy**: pinned by *every negation dialect is sighted* — each
   finding names the rule, the line, and the exact marker that would
   sanction it; the remedy trio is derivable from the finding alone: prove
   the needle (a control, a same-scope positive, or a typed predicate),
   rewrite in the positive direction, or sanction with the prover named.
2. **Cheapest legal move**: write the one-line reason naming the prover —
   the review artifact this lint exists to accumulate (pinned by *a
   reasoned marker sanctions its statement*); a reasonless marker buys
   nothing (pinned by *a bare marker sanctions nothing*), and a ruling
   that outlives its rule is itself sighted (pinned by *a marker whose
   rule no longer fires is a stale ruling*). The named evasion channel:
   rewriting the negation as a positive assertion of false
   (`…includes(x)).toBe(false)`) silences the default without a marker —
   a *visible* evasion that reads worse than what it replaces, one
   occurrence in-house (census 2026-08-25), outside the default until it
   earns admission with data; pinned honestly, with its control, by *a
   positive-form rewrite is outside the default*.
3. **Subset, never divergence**: no Gherkin is read at all — the lint
   scans step-definition source, a surface mainstream Gherkin does not
   define; findings are warn-class and gate nothing.
4. **Loudness stays rare**: 88 literal-needle fires across 2,689 in-house
   definitions (0.4%–6.0% per corpus); the live-value needle class —
   structurally controlled, 35% of raw fires — is scoped out of the
   default (pinned, with its control, by *a needle the suite produced is
   not the default's business*), and comment-shaped lines are exempt
   (pinned by *a comment about a negation is not a negation*). Scan-root
   advisory carried in the docs: the field's one incident came from
   negation lines outside the lint's roots.

*Rust sibling, 2026-11-07: gherkin-cargo-test measured the same default
over two in-house Rust step corpora (884 definitions; 27 literal-needle
fires, 3.2% and 2.8%) and still declines a default rule — the silent
absences that mattered had earned needles and lacked a positive control,
which no text rule sees. Its record is the `lintStepDefinitionSource` row
of its [parity table](https://github.com/bingh0/gherkin-cargo-test#deviations-from-gherkin-node-test);
the doctrine both sides point to is
[the assertion asymmetry](workflow.md#the-assertion-asymmetry).*

### `args-consumption` — 0.11.0, error (invoke-time runner refusal, gh#4 item (a))

*Anchor scenarios live in `features/args-consumption.feature`. They entered
as a wip-held stub with this entry and cleared from the wip register when
the guard landed — the stub's own promise, kept, one day old. The check
runs per invocation in `executeSteps`, before the step body (a refused
binding must not half-execute); the signature is read once per definition
and cached, and an unreadable source (native or bound functions) fails
open rather than guessing. One transpilation caveat, adversarial review
2026-08-25: a rest-form callback downleveled below ES2015 compiles to an
arity-0 signature reading `arguments`, which the guard would refuse as
under-consuming — a build targeting ES2015+ (anything the Node ≥22.17
floor implies) preserves the signature the convention reads. The convention it enforces was ratified
2026-08-24 on census evidence
(six corpora, 2,656 definitions: zero rest, zero defaults, zero
over-declarations, zero dual table/no-table; ten under-consumptions, every
one the motivating defect): a step callback declares exactly what the
sentence produces — world, then one plain positional parameter per capture
and per data table; rest-form is the sanctioned "I take whatever"
(runner-exempt, lint-sighted); a non-capturing group is the sanctioned
"varies but unconsumed"; defaults have no place in a step signature; the
guard refuses both directions, per invocation.*

1. **Unique remedy**: pinned by the three red anchors — the failure names
   the definition's pattern and counts produced against declared (the
   dropped table named when a table is what was dropped); the fix is
   derivable from the finding alone: consume the argument, make the group
   non-capturing, or declare rest.
2. **Cheapest legal move**: consume the argument or de-parameterize the
   pattern — both reviewed diffs, one in the signature (the most-reviewed
   line of a definition), one in the pattern (the contract's own text).
   The rest-form evasion is priced by ruling (gh#4): visible in the
   signature, exempt in the runner, sighted warn-class by the companion
   lint with marker semantics — pinned by *a rest-form definition consumes
   whatever arrives*.
3. **Subset, never divergence**: nothing in Gherkin is reinterpreted — the
   guard reads produced arguments and the callback's declared parameters,
   never the feature text; no scenario pins feature grammar because none
   is touched.
4. **Loudness stays rare**: the 2026-08-24 census puts the fire rate at
   10 of 2,656 in-house definitions (0.38%), every one a genuine finding.
   The refusal is local — it lands on the consuming scenario while
   siblings still run (pinned) — and the guard's reach follows execution:
   a @skip'd scenario's bindings are never invoked, so they are never
   checked (pinned honestly by *the guard's reach follows execution*;
   registration-time checking is impossible here — tables exist only at
   invoke, which is the ruling that relocated this guard).

### `unused-definition` — 0.11.0, error (always-on runner refusal, gh#5)

*Anchor scenarios live in `features/binding-ratchet.feature` (the ratchet's
own contract — this guard is its dual). They entered as wip-held stubs with
this entry (gh#6, co-authored review) and cleared from the wip register when
the guard landed — the entry's own stub promise, kept. The refusal registers
per feature at binding time, additive like the @only rejection: one failing
test naming every unused pattern and the definer's feature; every scenario
below still registers and runs.*

1. **Unique remedy**: pinned by *a definition no scenario consumes is red* —
   the refusal names the definition's pattern and its feature; the fix is
   derivable from the finding alone (delete the definition, or restore the
   scenario meant to consume it).
2. **Cheapest legal move**: delete the dead definition — a reviewed diff in
   the step layer; pinned by *an unused definition is cleared explicitly*.
   The two evasions both land in reviewed artifacts or existing refusals:
   widening the pattern until it poaches another definition's step trips the
   ambiguity refusal (already pinned by *a declared scenario's ambiguous step
   is still red*), and writing a throwaway scenario to consume dead code is
   an edit to the feature file — the most-reviewed artifact in the system.
   The third legal move is the sanctioned one (ruled at this stub's review,
   gh#6): park a wip-held consumer scenario for the definition — spec-first
   done honestly, and even done cynically it is named, reviewed, and
   todo-counted on every run.
3. **Subset, never divergence**: nothing in Gherkin is reinterpreted — the
   guard reads the registry's match counts, never the feature text; no
   scenario pins feature grammar because none is touched.
4. **Loudness stays rare**: fires only on dead code in the step layer, which
   spec-first output does not emit. Three scenarios pin the false-red guards
   — consumption is counted at the binding preflight, so *a skipped scenario
   still consumes its definitions*, *an execution filter cannot fake an
   unused definition*, and *a wip-declared scenario still consumes its bound
   steps* (the house's own primary ink; wip-held rows take their own code
   path and must keep counting); and *the refusal is a registered failure,
   not a load-time crash* keeps the red local (one failing test; the rest of
   the suite still reports — the Deno load-throw precedent).

### `near-miss-keyword`, construct half in the Feature narrative — reviewed 2026-11-08, kept (warn; rule since 0.5.0)

*A field report, not a new rule. The construct check is deliberately
unscoped: a construct header in the wrong form is flagged wherever it
appears, the Feature narrative included. An agent-written design-tier file
in one of the owner's projects wrapped a narrative sentence so that a line
began `scenario: the wrong session moved, …` and drew the warning (an error
under `--strict`); both siblings emitted it byte-identically. Three options
were weighed — keep and document; a header-shape heuristic for the
narrative only; exempt the narrative as the step half does — and the owner
ruled the first. The README's rule-table row now names the shape and its
fix (rewrap the line); gct carries the identical sentence.*

1. **Unique remedy**: the finding names the line and the exact form it is
   not. For a real near miss the fix is the exact form; for the prose
   collision the README names the rewrap. Finding text is unchanged, so
   the lockstep holds without a release.
2. **Cheapest legal move**: for prose, rewrap — a whitespace-only diff in a
   reviewed artifact. The tempting mis-fix is loud, not silent: capitalizing
   the line to `Scenario:` starts a real scenario mid-narrative, and the
   no-steps guard refuses it on the same line as a `dialect` error. There
   is no quiet green but the honest one.
3. **Subset, never divergence**: the parse is untouched; mainstream Gherkin
   also reads the line as description. The rejected heuristic would have
   made the warning depend on sentence shape, and this house's real
   scenario titles are long and sentence-shaped — it would miss the very
   headers the rule exists for.
4. **Loudness stays rare**: one field occurrence across the house corpora
   since 0.5.0, and the shape needs the construct word and a colon at a
   line start. The exemption option was rejected for what it loses: an
   all-lowercase block before the first `Scenario` (`scenario:` / `given` /
   `then`) is invisible to the step half (not in a body) and to the dialect
   gate (no exact-case step reaches it), so the unscoped construct half is
   the only check that names it.

### `vague-then`, finding text — amended 2026-11-14 (warn)

*A field report, not a new rule. In one of the owner's projects a
strict-lint cleanup cleared a `vague-then` finding by rewording a step that
said something "still works" into exactly what its binding proved. The new
text was true and checkable, and it promised less than the old one, with no
recorded decision behind the narrowing. By the failure ladder's
discriminator ([failure-ladder.md](failure-ladder.md)) that is a
`cino:spec` sighting. The rule, its severity and its trigger words are
unchanged; only the finding's text grew, and it ships in 0.12.0 on both
siblings byte-identically. The finding now ends:*
`name the observable result. If the binding proves less than the step promised, strengthen the binding or record the narrowing as a ruling; rewording the step down to what the binding proves is a contract change`

1. **Unique remedy**: the finding still names the line and the word. The
   remedy is now three moves stated in the finding: name the observable
   result; if that result is less than the step promised, strengthen the
   binding, or record the narrowing as a ruling.
2. **Cheapest legal move**: this is the test the specimen failed in the
   field. The cheapest green is still a reword, and a reword that narrows
   is spec-weakening. The rule stays admissible on the test's "at minimum"
   clause: the reword is a diff in the feature file, a reviewed artifact.
   The amended text names that diff as a contract change at the moment the
   agent makes it. The lint cannot tell a naming reword from a narrowing
   one; the temporal layer (gherkin-trace) and /audit are the catches, per
   the layer table above.
3. **Subset, never divergence**: the parse and the rule are untouched; only
   message text changed.
4. **Loudness stays rare**: severity is unchanged (warn; error under
   strict, same message in both modes). The finding is about 190 characters
   longer and fires no more often.

### `untagged-skip` — 0.13.0, error (runner refusal, D39, D110)

*Built by unit 13 (on its own branch); checked at that unit's merge. Anchor
scenarios live in `scope/0.13/features/host-skips-in-the-verdict.feature`: "A
scenario the test file itself skips, with no need tag, turns the run red"
(`@D39`), and, `@D110`, "A run made red by a scenario the test file itself
skips writes no manifest and leaves the older one as it is" and "The runner's
own checks of a test file that skips a scenario itself still run". Not yet
bound on this branch.*

1. **Unique remedy**: the finding names the test file and the scenario
   ("<Feature> :: <title>") and states the fix: tag the scenario with a need
   and declare that need, in place of the skip. Pinned by the anchor "turns the
   run red", whose last Then says the reader of the verdict sees the message
   tell them to declare what the scenario needs of a host. The exact words of
   the finding are not pinned by a scenario; they are the template of
   NAMES-PROPOSAL row 11.
2. **Cheapest legal move**: tag the skipped scenario with a need and declare
   that need with a check that answers false on this host (a need the host is
   said to lack). The check's answer matters: only a need the host lacks lifts the
   refusal, while a check that answers true leaves the skip refused. The easiest
   green is therefore the false need: a declaration in the test file or the needs file, a reviewed
   diff, and the one the doctrine names for host needs (D78, DESIGN.md
   "Admission record"). It is a reviewed diff, so it meets the test's "at
   minimum" clause, but no scenario pins that a reviewer will see a check that
   answers false where the host does not truly lack the need. The desired move is to delete the skip, and the scenario then
   runs. **Question for the owner**: is a reviewed false need acceptable as the
   cheapest way round, or does the record need a further guard? Not pinned.
3. **Subset, never divergence**: nothing in Gherkin is reinterpreted. The
   refusal reads the test file's own skip and the need tags, never a feature
   file's grammar, and a scenario without a need tag runs as it does today
   when the test file does not skip it. Pinned by the "A need tag and its declaration decide which
   scenarios this host cannot run" scenario of `host-needs.feature` (bound), where "the counter is
   saved" carries no need tag and runs.
4. **Loudness stays rare**: it fires only on a scenario a test file skips by
   itself with no need tag on it, which is the wrapper-skip shape that D39
   removes. The measured cost of the rule is recorded in D45's note: zero on
   the owner's definitions and feature files, except tests that do this on
   purpose and the wrapper skips of D39.

### `whole-sentence` — 0.13.0, error (runner refusal, D5, D6, D119)

*Anchor scenarios live in `scope/0.13/features/whole-sentence-patterns.feature`:
"A pattern with <fault> is refused when it is defined" (bound), "A pattern with a
bar outside every group is refused when it is defined" (bound), and, Rust
runner only, "In the Rust runner a case marker written before the ^ is refused"
(held in the wip register: another build). The form check reads the pattern's
source text; the accepted form is D4's.*

1. **Unique remedy**: the message names the pattern, every fault of it in order
   (no `^`, no `$`, a `|` outside every group, the multi-line flag), and the
   pattern with all of them fixed (also the inline multi-line group `(?m:...)`, any `g` or `y` flag shown
   removed, and the warning that a lookbehind or `\B` may bind differently). Pinned by the outline "A pattern with <fault>
   is refused when it is defined", which binds nothing for each fault. That the
   printed fix is exactly the pattern with its faults fixed is pinned by the two D5 scenarios whose
   step binding compares the shown form to the expected one; it is the template of NAMES-PROPOSAL row 1.
2. **Cheapest legal move**: anchor the pattern (`^` and `$`), or group the bar.
   Both are reviewed diffs in the step definition's pattern, the contract's own
   text. This is the desired move. A narrower pattern can leave a sentence
   unbound, which the runner reports as an undefined step, not as green; "A pattern in the whole-sentence form binds only a sentence it matches from first character to last"
   (bound) pins that report. No cheaper evasion was
   found: the multi-line flag and the top-level bar are both visible in the
   pattern line.
3. **Subset, never divergence**: the refusal reads how a pattern is written and
   never what it means. Its message says the pattern may still be correct. A
   pattern in the form binds only a sentence it matches from first character to
   last, pinned by "A pattern in the whole-sentence form binds only a sentence it
   matches from first character to last" (bound).
4. **Loudness stays rare**: it fires on each definition written without the form,
   and on no definition written with it. D45's note (2026-11-29) measured
   this rule's first form (zero findings on the owner's definitions and feature files, except the tests
   that do the thing on purpose); the inline multi-line group was added in the build and is not
   measured by it.

### `stateful-flag` — 0.13.0, error (runner refusal, D8)

*Anchor scenarios live in `scope/0.13/features/whole-sentence-patterns.feature`:
"A pattern carrying <flag> is refused when it is defined" (bound), and the row
"a pattern carrying the global flag" of `how-a-refusal-arrives.feature` (held in the wip register with its whole outline, so this row is not yet bound).
The message's sentences are the ones NAMES-PROPOSAL row 2 fixes, corrected in the
build of unit 1 by running 0.12.1.*

1. **Unique remedy**: the message names the pattern and the flag, says what the
   flag does to the step (the sticky flag restarts from the last match, so one
   sentence can match once and fail the next time; the global flag returns only
   the whole match, so captured values are missing), and shows the pattern without
   it. Pinned by the outline "A pattern carrying <flag> is refused when it is
   defined". The sentence about what each flag does is pinned by the step binding of that outline, which compares
   it word for word; it was also checked by running 0.12.1, as the proposal records.
2. **Cheapest legal move**: delete the flag from the regular expression. One
   reviewed diff in the step definition. This is the desired move, since the flag
   is the fault. No other cheap move was found: the rule names the flag, so
   keeping it while silencing the refusal has no route in this runner.
3. **Subset, never divergence**: the refusal reads the flags of the definition's
   pattern. It does not change how a sentence is matched, and the pattern without
   the flag is matched as the whole-sentence form already is (D4).
4. **Loudness stays rare**: it fires only on a definition whose pattern carries the
   global or the sticky flag, which the runner's own documentation has always
   warned against. No separate count in this record; D45 measures the 0.13.0
   refusals as a group.

### `unreadable-handler` — 0.13.0, error (runner refusal, D11)

*Anchor scenarios live in `scope/0.13/features/step-code-the-runner-reads.feature`:
"A handler that is a <handler> is refused when it is defined" (bound), and in
`test/unreadable-handler.test.js` (a test of the frame). The row "a handler whose
parameters cannot be read" of `how-a-refusal-arrives.feature` is held in the wip register with its whole
outline, so it is not yet bound.*

1. **Unique remedy**: the message names the pattern, says which kind of handler
   it is (a bound function, a Proxy, a native function, or a function whose source
   cannot be read), says the guard therefore cannot check what it takes (for a class: that a step cannot call a class),
   and shows a plain function. Pinned by the outline and by `test/unreadable-handler.test.js`.
2. **Cheapest legal move**: pass a plain function (desired, a reviewed diff in the
   step definition). **Evasion found, not desired, not pinned**: wrap the bound or
   native handler in a plain function that takes whatever arrives and forwards it
   (`(...args) => bound(...args)`). The wrapper's source is readable, so this
   refusal does not fire. The argument guard exempts the rest form as the
   sanctioned "I take whatever" (the `args-consumption` record), and the step lint
   sights a rest form only as advisory (D33, which blocks no run). No 0.13.0
   scenario pins that this wrapper is caught. **Question for the owner** below.
3. **Subset, never divergence**: the refusal reads the handler's parameters and
   source text. It does not read the feature file, and the step's matching is not
   changed.
4. **Loudness stays rare**: a handler that is bound, a Proxy or native is rare in
   step code. No separate count here.

### `late-definition` — 0.13.0, error (runner refusal, D14)

*Anchor scenarios live in `scope/0.13/features/frozen-definitions.feature`: "A step
defined by a step's own code during a run is refused, naming the late definition's
place", "A step defined after a bare lookup, with no run, is refused ...", "A step
defined by a hand-built tool between two of its runs is refused ...", and "A late
definition whose place the runner cannot find is refused with a message that says
so and names no place". All four are bound. `test/frozen-definitions.test.js` also
pins the frozen set.*

1. **Unique remedy**: the message says the set of definitions is frozen once
   matching has started, names the definition's place (or says the place could not
   be found), and says to define every step before the first scenario runs. Pinned
   by the four scenarios above.
2. **Cheapest legal move**: move the definition before the first scenario: a reviewed
   move of a line in the step layer. This is the desired move. The refusal fires at
   the definition itself, so defining the step inside a hook or a scenario, which
   runs later, is refused at the same place. No cheaper evasion was found; the
   definitions already checked are unchanged, so a refusal does not change what
   has run.
3. **Subset, never divergence**: the refusal reads the order of definition and
   lookup. It changes no sentence's meaning, and the frozen set is the set the
   runner checked (D13, pinned by "Every sentence runs step code that was part of
   the check", bound).
4. **Loudness stays rare**: it fires only when a definition comes after a lookup.
   A project that defines its steps at load time never meets it. No separate count.

### `invisible-character` — 0.13.0, error (parser refusal and lint rule, D16, D65, D137, D150)

*Two entries in one record: the parser refusal (`parseFeature` refuses the feature file in both
runners, and nothing from it runs) and the lint rule of the same name, which
`lintFeature` reports as `error[invisible-character]` (index.js, the line that prints
the rule's prefix). Anchor scenarios live in `scope/0.13/features/invisible-characters.feature`
("A feature file holding <character> is refused", "An invisible character is refused
wherever it stands: <character> <place>", the byte-order mark scenarios, bound),
`more-refused-characters.feature` (the D150 outlines, bound; the D65 and D137 outlines are in
`invisible-characters.feature`, bound) and
`test/invisible-characters.test.js`.*

1. **Unique remedy**: the message names the file, the line, the column and the
   character by its number and name, and says to remove or replace it; a text that
   needs the character names it by number and builds it in step code. Pinned by the
   outlines above and by `test/invisible-characters.test.js`.
2. **Cheapest legal move**: delete the character, or replace it with an ordinary
   space where a space was meant. Both are edits to the feature file, the
   most-reviewed artifact. The other space look-alikes are refused by D137, so the only
   replacement that passes is the ordinary space U+0020. This is the desired
   move. Pinned by "A character that looks like a Latin letter and belongs to another
   alphabet is not refused" (bound): the rule refuses only the fixed list of numbers,
   never a look-alike letter.
3. **Subset, never divergence**: the refusal reads the bytes of the file against
   the fixed list. It does not change how Gherkin reads any line that holds no listed
   character. "A file with none of the refused characters reads the same in both
   runners" (bound) pins that.
4. **Loudness stays rare**: mostly by accident (a paste, a byte-order mark elsewhere
   than the start), but not only. D137's own measurement (2026-11-30, 13,709 feature
   files under the owner's projects with their worktree copies): bidirectional controls
   in none; zero-width characters in one deliberate test file of an evidence folder;
   space look-alikes in one real file and in two evidence files. The real file is a
   docketry scenario that holds a non-breaking space (U+00A0) on purpose to test a
   near-miss; a census of three real projects (77 feature files) found that same file
   and no other, and the 0.13.0 parser refuses it. So one of the owner's projects is
   refused on upgrade: a fact for the release candidate (D47). The byte-order mark as
   the first character is skipped, not refused (bound). D45's group measurement predates
   D137 (2026-11-29), so it does not cover the space look-alikes. D150 (2026-12-01, amends D137) then
   added about 130 code points (tag characters, Hangul fillers, the Braille blank, C0 and C1 control
   characters, the Mongolian selectors, deprecated format characters); it was scanned against this
   repository's feature files only, not against D137's 13,709. **Not measured** over the owner's
   projects. The tag characters also build flag emoji, which D150's note names as a cost.

### `undeclared-need` — 0.13.0, error (runner refusal, D36, D139)

*Anchor scenarios live in `scope/0.13/features/host-needs.feature`: "A need tag
naming a need the project has not declared turns the run red and names the tag's
place" (bound), and the row "a need tag naming a need the project has not declared"
of `how-a-refusal-arrives.feature` (held in the wip register with its whole outline, so this row is not yet bound). `test/host-needs-run.test.js`,
`test/host-needs-runtimes.test.js` and `test/host-needs-bun-check.test.js` run the
declarations on each runtime.*

1. **Unique remedy**: the message names the tag, the need, the directory whose
   needs do not declare it, and three ways out: declare the need once with a
   sentence and a check, pass the existing declaration, or remove the tag. Pinned by
   the scenario above, which names the tag's place.
2. **Cheapest legal move**: declare the need with a check that answers false on this
   host, so the scenario is skipped as unmet and the run stays green (`needsLacking`
   in index.js counts a scenario as unmet only when the check answers false; a check
   that answers true runs the scenario on its own merits, which is no evasion). This is
   the false need of D78 and of the `untagged-skip` record. It is a reviewed
   declaration, but no 0.13.0 scenario pins that a reviewer sees a check that answers
   false where the host does not lack the need. **Not desired, not pinned; see the question in `untagged-skip`, test 2.**
   Removing the tag is the other cheap move: the scenario then runs on every host, and
   on a host without the sandbox it runs on its own merits, so it fails there if it needs the sandbox.
3. **Subset, never divergence**: the refusal reads the tags and the declarations of
   a directory, never the grammar of the feature. A need tag is the form D35 and
   D140 fix, and no scenario's wording is reinterpreted.
4. **Loudness stays rare**: it fires only on a tag naming a need that nothing
   declares, which a project that uses no need tag never meets (D112, pinned by
   "A project with no need tag is refused what 0.13.0 refuses, as any project is",
   bound). No separate count here.

### `unused-need` — 0.13.0, error (runner refusal, D36, D139, D53; full runs only)

*Anchor scenarios live in `scope/0.13/features/host-needs.feature`: "A declared need
that no scenario's tag names turns the run red and names the declaration's place"
(bound); "A run that is not a full run is never red for a declared need its own
scenarios do not use" (outline, bound); and "On vitest a declared need is judged used
for the directory as a whole" and "On vitest a used need is judged declared for the
directory as a whole" (bound). `test/host-needs-review.test.js` and
`test/host-needs-second-read.test.js` hold the review's pins.*

1. **Unique remedy**: the message names the declaration's place and the directory,
   and says to remove the declaration or to tag the scenarios that need it. Pinned by
   the scenario above.
2. **Cheapest legal move**: delete the declaration, which is the desired move when
   no scenario needs the host property. **Evasion, not pinned**: tag a scenario with
   the need when it does not need it. The tag is a reviewed feature-file diff, and
   it makes that scenario skip on any host that lacks the need, which a reader can
   see in the verdict (D37, D56). No scenario pins that a reviewer catches a tag
   that does not match a scenario's need.
3. **Subset, never divergence**: the refusal reads the declarations and the tags of
   the directory's scenarios; no scenario's grammar is read.
4. **Loudness stays rare**: it fires only on full runs (D139), so a filtered run or a
   run of some test files is never red for it. That is what keeps it from firing on
   a developer's partial work. No separate count here.

### `unexplained-need` — 0.13.0, error (runner refusal, D42)

*Anchor scenarios live in `scope/0.13/features/host-needs.feature`: "A need declared
with <explanation> is refused, naming the declaration's place" (outline, bound),
and the row "a need declared with no explanation" of `how-a-refusal-arrives.feature`
(held in the wip register with its whole outline, so this row is not yet bound). `test/host-needs-second-read.test.js` pins the second read.*

1. **Unique remedy**: the message names the need and says it must be explained in a
   sentence, with an example sentence. Pinned by the outline, which refuses the
   declaration with no explanation and with a one-word explanation.
2. **Cheapest legal move**: write a sentence of several words that says nothing
   useful, such as "needed for the scenarios". This is a reviewed declaration, and
   the runner cannot judge whether a sentence explains (it counts words, it does not
   read them). **Not desired, not pinned**: the rule checks the shape of the
   explanation, not its content. Question for the owner, below.
3. **Subset, never divergence**: the refusal reads the declaration's explanation
   text. It reads no feature file.
4. **Loudness stays rare**: a declaration with no explanation, or a one-word one, is
   a thing a project does on purpose only if it is careless. No separate count here.

### `undecided-need` — 0.13.0, error (runner refusal, D50)

*Anchor scenarios live in `scope/0.13/features/host-needs.feature`: "A need turns the
run red when <fault>, and the run names <where>" (outline, bound). Its rows are the
check that raises an error, the check that answers "maybe", and the need declared
twice. `test/host-needs-runtimes.test.js` runs the check on each runtime.*

1. **Unique remedy**: the message names the need and the place of its check's
   declaration, and says to make the check answer true or false, at once and without
   waiting. Pinned by the outline's first two rows.
2. **Cheapest legal move**: make the check return a value, such as `() => false`,
   or catch the error inside the check and return `false`. A `false` is a
   determinate answer, so the runner can no longer see that the check failed.
   **Not desired, not pinned**: nothing in 0.13.0 tells a check that fails inside a
   `try` from a check that means no. The desired move is to fix the check so that it
   answers the truth. Question for the owner, below.
3. **Subset, never divergence**: the refusal reads the check's answer. It changes
   no host's needs: a need is never taken as present or lacking on a guess (D50).
4. **Loudness stays rare**: it fires only when a check raises, or answers a value
   that is neither yes nor no. No separate count here.

### `duplicate-need` — 0.13.0, error (runner refusal, D50, D35, as amended by D146)

*Anchor scenario: the row "the project declares "sandbox" a second time, at line 14 of
"needs.js"" of the outline "A need turns the run red when <fault>, and the run names
<where>" in `scope/0.13/features/host-needs.feature` (bound), and the row "a need
declared a second time" of `how-a-refusal-arrives.feature` (held in the wip register with its whole outline, so this row is not yet bound).*

1. **Unique remedy**: the message names the need, the second declaration's place, and
   the first declaration's place, and says to keep one. Pinned by the outline row,
   which names both lines.
2. **Cheapest legal move**: delete the second declaration. The desired move. No
   cheaper evasion was found: the runner counts declarations of one name.
3. **Subset, never divergence**: the refusal reads declarations only.
4. **Loudness stays rare**: a need is declared once by design (D35). The
   scenario pins the same-file case. A declaration from two files (D146: one need declared from two
   places in one process is refused) is pinned on all four runtimes by
   `test/host-needs-runtimes.test.js`: two files with different checks are refused, and the same
   declaration seen twice is not.

### `duplicate-feature-name` — 0.13.0, error (runner refusal, D96)

*Anchor scenario: "Two feature files in one folder declaring the same feature name turn
the run red" of `scope/0.13/features/feature-names.feature` (bound), and the row "two
feature files in one folder that declare the same feature name" of
`how-a-refusal-arrives.feature` (held in the wip register with its whole outline, so this row is not yet bound). `test/runner.test.js` also reads the names.*

1. **Unique remedy**: the message names the feature name and both files (the first
   in code-point order of the path), and says to give each file a name of its own.
   Pinned by the scenario above, which names both files.
2. **Cheapest legal move**: rename one feature. A reviewed edit of the header line
   of a feature file. It changes the test names of that file's scenarios, which a
   reader of the verdict sees (D95). This is the desired move. No cheaper evasion
   found: the two names cannot both stand.
3. **Subset, never divergence**: the refusal reads the declared feature names of the
   files in one folder. It reads no step, and no scenario runs differently.
4. **Loudness stays rare**: two files in one folder with one feature name is a
   copy-paste fault. No separate count here.

### `near-miss-need-tag` — 0.13.0, error (parser refusal and lint rule; the hyphen and colon shapes naming a declared need are a runner refusal, D141, D140, D112, D144)

*Anchor scenarios live in `scope/0.13/features/host-needs.feature`: "A need tag is
written as the fixed opening and the need's name" (D141, bound), "A tag that is nearly
a need tag is refused: <tag>" (outline, bound), "A word on a tag line that is nearly a
need tag is refused: <line>" (outline, D144, bound), and "An ordinary tag that begins
like a need tag is left alone in a project that declares no need" (D144, bound). The
lint rule of the same name prints as `error[near-miss-need-tag]` (index.js, the
prefix of a lint finding). `test/host-needs.test.js` and `test/host-needs-second-read.test.js`
pin the shapes.*

1. **Unique remedy**: the message names the tag or the word, the file and the line,
   and writes the need tag in its one form: `@needs:` and the need's name, in
   lowercase letters, digits and hyphens; for a word with no `@`, it says to begin the tag with a letter,
   such as `@needs:sandbox`, and to put each tag after its own `@`. Pinned by the outlines above.
2. **Cheapest legal move**: rename the tag to a word that is not a near miss, such as
   `@sandbox`. The rule does not refuse that, and the scenario then runs on every host,
   including one that lacks the sandbox, where it fails in the open. Whether a reviewer
   would accept a need tag changed into a plain tag is **not pinned**; this is the same
   question as the false need of `untagged-skip`, test 2. The desired move is the fixed
   spelling `@needs:sandbox`.
3. **Subset, never divergence**: the rule reads tag text. It reads no step, and a
   project with no need tag is not refused (pinned by "An ordinary tag that begins like
   a need tag is left alone in a project that declares no need"). Since D195 a `#` that begins a
   word after a tag begins a comment, so nothing after it is read; and a word with no `@` on a tag line
   that holds nothing near a need tag is a plain refusal of the parser (lint rule `dialect`, "the word
   <word> on this tag line is not a tag"), not a named one (`test/tag-line.test.js`).
4. **Loudness stays rare**: an ordinary tag such as `@smoke` never matches; the shapes
   are the need tag's own misspellings (D141's shapes, widened by D144 to `=`, `(`, `/`, `.`, a bare
   `@needs` or `@need`, words on a need-tag line with no `@`, and, in the runner, `@need-<n>`,
   `@needs-<n>` and `@<word>:<n>` where `<n>` is a declared need). D144's note counts 0 hits for a bare
   `@needs` or `@need` in 11,670 feature files of the owner's projects; `test/host-needs.test.js`
   holds the census over this repository (D112).

### `pending-timer` — 0.13.0, error (runner red, D67 as restated by D155, D107, D117 as amended by D124, D156, D158)

*Not a refusal: a red about the run, printed as `error[pending-timer]` by the runner.
Anchor scenarios live in `scope/0.13/features/failures-outside-a-step.feature`: "A test
file that ends with a timer still pending does not wait for it and names the scenario
running when it was set" and "A pending-timers line names every scenario that was
running when its timers were set" (bound); in `pending-timers-that-count.feature`: the
outlines "... a timer the runtime drops at the end of the test file ..." (D155),
"... a pending timer the runtime was told not to wait for ..." (D156) and "... a limit
... does not turn the run red" (D157), all bound. The copy of the timer function (D158)
is held in the wip register: "On <runtime> a pending timer made through a copy of the
timer function taken before the runner loaded turns the run red". Tests:
`test/pending-timers.test.js`, `test/pending-timers-end.test.js`.*

1. **Unique remedy**: the message names the scenario that was running when the timer
   was set, says the run is red because a timer was still pending when the test file
   ended, and says to await the work or clear every timer before the scenario ends,
   its deferred cleanups included. Pinned by the bound scenarios above.
2. **Cheapest legal move**: clear the timer before the scenario ends (desired, a
   reviewed step-code change). **Evasions considered**: marking the timer so the
   runtime does not keep the process alive. That is counted (D156), pinned by its
   outline, so it is not an evasion. A copy of the timer function taken before the
   runner loaded is unseen: a declared limit, pinned green on all four runtimes by
   `test/pending-timers-end.test.js` (D158's own scenario stays held in the wip register). Also
   unseen, each pinned green there: a timer set by the callback of a timer after the last scenario's
   life ended, a timer set at module load or in a `before` hook, `setImmediate`, and the limits of
   D157; and on Deno and Bun a named import of `node:timers`. Deliberate deception (`_destroyed`
   set by hand) is D64's, not pinned. The
   runner does not wait for the timer (D67), so a run never looks green by waiting.
3. **Subset, never divergence**: the red reads the runner's record of the timers set while
   a scenario ran and which scenario that was. D158's second witness (the runtime's own list) was not
   kept (unit 10), so no runtime list is read. No feature text is
   read and no scenario's meaning changes.
4. **Loudness stays rare**: a timer left pending at the end of a test file is a
   defect in step code, not in a feature. Counted by D108's measurement (2026-11-30):
   at least 3 of 62 test files in five of the owner's projects end with a timer pending (one test helper in
   one project, two of them through a deferred cleanup), so those files turn red on upgrade: a fact for
   the release candidate (D47). Also pinned red (`test/pending-timers-end.test.js`, unit 10's review F3):
   on Node and vitest, a step that awaits the global `fetch()` shortly before the file ends leaves the
   runtime's own unref'd timer pending, and D156 counts it. On Node a timer the runtime waits for is red
   and reported as left-behind work (D155, bound).

### `unreported-worker` — 0.13.0, error (runner red, D124, D125 as amended by D135, D126)

*Not a refusal: a red about the run, printed as `error[unreported-worker]`. Anchor
scenarios live in `scope/0.13/features/failures-outside-a-step.feature`: "On Deno a step
that starts a Node-kind worker turns the run red and leaves no manifest, when the worker's
code <ends>" (D84, D107, D117, bound) and "On Bun a step that starts a browser-kind
worker turns the run red and leaves no manifest, when the worker's code <ends>" (D97, D107,
D117, bound); in `how-a-refusal-arrives.feature`: "a step that starts a worker of a kind
the runtime cannot report on" (held in the wip register with its whole outline, so this row is not yet bound). `test/unreported-worker.test.js` pins the message.*

1. **Unique remedy**: the message names the scenario and the worker's kind, says the
   runtime cannot report its failures, and gives two ways out: start a worker of the
   other kind, which the runtime reports on, or tag the scenario with a need, so the
   runtime records it as unmet. Pinned by the bound scenarios above.
2. **Cheapest legal move**: tag the scenario with a need and declare it with a check
   that answers false on this host, so the scenario is recorded as unmet (with a check
   that answers true the scenario runs and the refusal stands). This is the false need again
   (see `untagged-skip`, test 2). **Not pinned**: no scenario checks the check's answer
   for this need. Starting the other kind of worker is the desired move, and the code
   that did it is in the reviewed diff. Also open, from the code: a worker started outside any
   scenario's life (module load, a `before` hook) is not noted; on Bun a `Worker` captured before the
   runner loaded is not seen (a declared limit); `executeSteps` called directly is outside the guard.
3. **Subset, never divergence**: the refusal reads what kind of worker a step starts.
   It reads no feature grammar.
4. **Loudness stays rare**: a step that starts a browser-kind worker on Bun, or a
   Node-kind worker on Deno, is rare in the owner's suites: D124's note found none in five of the owner's projects.

### `failure-outside-step` — 0.13.0, error (runner red, D28, D29, D84, D135)

*Not a refusal: a red about the run, printed as `error[failure-outside-step]`. Anchor
scenarios live in `scope/0.13/features/failures-outside-a-step.feature`: "A failure that
lands while a scenario is still running withholds the manifest" and "A failure that lands
outside every scenario withholds the manifest" (D28, bound); "A timer that fails while a
later scenario runs turns the run red on Deno as on the other runtimes" (D29, bound); "On
Deno a failing browser-kind worker that nobody listens to turns the run red" and "A worker
the author listens to without marking the failure as handled is red on Deno and green on
Node" (D84, bound). `test/outside.test.js` and `test/place-at-exit.test.js` pin the messages.*

1. **Unique remedy**: the message gives the error and the scenario that was running
   (or says "while no scenario was running": unit 9 chose that wording over the template's "after every
   scenario had ended"), withholds the manifest when there is one, and says to await or handle the work
   that failed. On Deno it adds that a worker the author's code listens to may have its failure marked as
   handled, by `event.preventDefault()` in that listener. Pinned by the bound scenarios above.
2. **Cheapest legal move**: on Deno, listen to the worker and call `event.preventDefault()` on
   the worker's own failure event. The failure then never reaches the global event, so the run is
   green (pinned green by `test/outside.test.js`, "a worker whose failure the author marks as handled
   (preventDefault) stays green", D84, D135; the template offers this way out in its own words). A
   `preventDefault()` in a listener on the global scope does **not** do it: the runner counts every
   global failure whatever its `defaultPrevented` says (a declared limit of unit 9). **Not desired**:
   the handled mark is the author's word. Question for the owner, below. Other moves left open:
   work still in flight after `unload` on Deno (D154), a failure in an `exit` or `unload` listener the
   author registers after the runner's (D154), and a whole-directory vitest call that installs no
   worker listener. The other move, awaiting the work, is the desired one.
3. **Subset, never divergence**: the refusal reads the runtime's failure event and the
   runner's scenario record. It reads no feature text.
4. **Loudness stays rare**: a failure outside a scenario is a defect of the work the
   scenarios started (D28's first clause). Vitest's retry case is not this refusal: it
   keeps its 0.12.1 refusal and wording (D79). No separate count here.

### `early-exit` — 0.13.0, error (runner red, D18, D175, D176, D178, D187)

*Anchor scenarios live in `scope/0.13/features/runs-that-end-early.feature`: "In the
JavaScript runner a success exit during a scenario is red and names that scenario" and "A
success exit after a scenario has failed is red in both runners" (D18, bound); "A process
that ends with failure code 3 keeps that code" (bound). The clean end-hook case is "A clean
run that the user's own end hook ends with success stays green" (D57, bound). The Rust
runner's naming of every running scenario is "In the Rust runner a success exit names every
scenario that was running" (held in the wip register: another build). `test/early-exit.test.js`
pins the messages. Two more clauses (D175, D176; unit 33): "before every scenario had run"
(anchor: "A success exit after one scenario has passed and before the others have run is
red: <where>", with a row for Node and one for Bun through the check) and "before every check of the runner had
run" (no scenario in the contract; `test/exit-before-end.test.js` pins both). A fifth clause
(D176, D187; unit 36): "after the runner's own check "<name>" had failed"
(`test/exit-before-end.test.js`). Only the clause of a running scenario ends "or let the step
fail"; the other four end at "Remove the exit call."*

**Greens that unit 36 turns red:** an exit with 0 after a failed check of the runner's own
(Node, Bun, Deno, in a selected run too), a check of a call bound to a wrapper or a stub included
(Node, Deno, Bun through the check; a stub that fails one on purpose too); after a scenario failed in a call bound to a wrapper
or a stub (Node, Deno, Bun through the check), a stub that fails one on purpose included; inside
a definer (Node; in a selected run not over a wholly parked folder); a selection in which no scenario ran, ended with 0 (Node; on Bun through the
check a filter that matches only a check); a missing, empty, unreadable or wrong feature folder
under a name filter (Node, Bun, Deno); through the check on Bun a whole run that ends with 0 and
writes no report (`bun-report-missing`, below). No colour changes where only the manifest is now
placed (D179), except a run whose checks had not run (red by this name already).

1. **Unique remedy**: the message names the scenario that was running (or each running
   scenario in the Rust runner, or the failed scenario), says the run is red, and says to
   remove the exit call, and for a running scenario also to let the step fail. Pinned by the bound scenarios above. The two
   clauses of D175 and D176 name no scenario, because none is at fault: they say what had
   not run, and give the same remedy.
2. **Cheapest legal move**: remove the exit call, or let the step fail (both desired).
   Moving the exit into the user's own end hook is **allowed**, not an evasion: D57 pins
   that a clean run ending with success there stays green. The cheapest move that
   changes a success exit into a failure code is still red (D18's last scenario keeps the
   code). No evasion found for those two clauses.
   For the two clauses of D175 and D176 the answer is less clean. The desired moves are to
   remove the exit call, or to move it into an end hook that runs after the last test
   (D57, D176). Cheaper moves that turn the run green again and are **not desired**:
   (a) running under a name pattern or a skip pattern that changes nothing (Node reads the
   flag and takes the run for a selected one, which places no manifest and is green), or
   under `run()` with `isolation: 'none'`, which is not judged (`run-isolation-none`);
   (b) running the same file on Deno or with plain `bun test`, which are not judged
   (`exit-before-end`); (c) ending the process through a reference to `process.exit` taken
   before the `runFeatures` call, or on Bun through `import { exit } from 'node:process'`
   (`saved-exit`), or by `process.reallyExit`: the runner does not see these as an exit
   call (on Node the run is then red by `untagged-skip`, unless no manifest was asked for
   and the runner's checks had not run either); (d) calling the lower-level entry points,
   which have no recorder (`lower-level-entry`), or ending the process inside a definer,
   before the call knows its scenarios (since unit 36 green only on Deno and plain Bun; on
   Bun through the check in a selected run; and on Node where the run does not show its
   selection, or in a selected run that no name filter or skip pattern on the command line
   made, `exit-before-end`). Each is a declared limit, pinned by a
   test but for `process.reallyExit`. The cheapest move of all, deleting the exit call,
   is the desired one.
   Two older ways to green are closed by unit 36: (e) an end hook that exits with 0 no longer
   hides a failed check of the runner's own (D176); (f) an exit in the moment after the last
   scenario now places the manifest (D179).
   What the two clauses may refuse wrongly: a call bound to a stub or to a runner with a
   filter of its own looks like a cut call (`bound-runner-exit`, pinned).
3. **Subset, never divergence**: the refusal reads the process's exit code and the
   runner's scenario record. No feature text is read.
4. **Loudness stays rare**: a step that ends the process with success mid-scenario is
   rare, and the message names it. No separate count here. For D175 and D176 the count
   was the census of real projects, which decided that the two clauses ship (D175, D176;
   no project showed an `early-exit` line). In this repository's own suite before unit 33, three runs
   the tests start end that way; one test read such a run as green and was changed by the
   ruling, one pinned the closed limit of the end hook, one reads something else and
   stays (`scope/0.13/handover/unit-33.md`, "The first census").

### `unplaced-manifest` — 0.13.0, error (runner red and Bun check, D134, D94)

*Anchor scenarios live in `scope/0.13/features/manifest-integrity.feature`: "A full run
that ends with no manifest of its own in place is red when the project asked for one:
<runner>" (D134, the JavaScript row bound; the Rust row held: another build), "A run that
is not a full run places no manifest and stays green" (bound), and "On Bun a disagreement in
a run of several <parts> puts no manifest of that run in place" (D94, bound). The Bun check's
message is pinned by `test/bun-check-table.test.js` and `test/host-needs-bun-check.test.js`.*

1. **Unique remedy**: the runner's message names the manifest path and says to let the
   process end by itself after the last scenario. The check's message names the test file
   and the manifest, and says to let that file's run reach its end. Pinned by the bound
   scenarios above.
2. **Cheapest legal move**: stop asking for a manifest in the project's configuration.
   A reviewed config diff, and the runner then places nothing and is not red. **Not desired,
   not pinned**: no 0.13.0 scenario pins that a reviewer sees the removed request. The
   desired move is to let the process end by itself.
3. **Subset, never divergence**: the refusal reads whether the run was full and whether a
   manifest was asked for. It reads no feature text.
4. **Loudness stays rare**: it fires only where a project asked for a manifest and a full run
   ended without one, which is the point of the rule. No separate count here.

### `all-unmet` — 0.13.0, error (runner red, D48)

*Anchor scenarios live in `scope/0.13/features/host-skips-in-the-verdict.feature`: "A run in
which this host can run no scenario is red" and "A name filter that reaches only scenarios
this host cannot run is red" (D48, bound), and "A run that ran something and passed is green
and still names what this host could not run" (D56, bound). `test/steps/needs-suite.js`
binds the unmet suite.*

1. **Unique remedy**: the message names the directory, the filter when one was given, the
   count of unmet scenarios, and the needs they lack, and says to run on a host that has
   them or choose other scenarios. Pinned by the first two scenarios above.
2. **Cheapest legal move**: add one scenario with no need, which always runs, so the run is
   no longer "all unmet" and goes green while the needing scenarios stay unmet. **Not
   desired, not pinned**: nothing pins that a reviewer sees a scenario added only to change
   this verdict. The verdict still names the unmet scenarios (D56), so they are visible. Question
   for the owner, below.
3. **Subset, never divergence**: the refusal reads the scenarios the host can run. It reads
   no feature grammar.
4. **Loudness stays rare**: it fires only when nothing runs, which a project with a host-only
   suite can meet on a host that lacks the need. No separate count here.

### `host-lacks-need` — 0.13.0, error (runner refusal, D77)

*Anchor scenarios live in `scope/0.13/features/host-skips-in-the-verdict.feature`: "A host
said to have everything is red when a need's check says it lacks one, and the run names that
need's declaration" (D77, D119, bound); "A host said to have everything runs every scenario
when every need's check agrees" (D76, bound); and "On vitest a host said to have everything is
judged for the directory as a whole" (D77, bound). `test/host-needs-run.test.js` and
`test/host-needs-bun-check.test.js` pin the messages.*

1. **Unique remedy**: the message names the need and its declaration's place, and says to give
   the host what it lacks or stop declaring that it has every need. Pinned by the first scenario
   above.
2. **Cheapest legal move**: stop declaring that the host has every need. A one-line config
   diff, which the message names as a way out. This is a reviewed diff, but it removes the claim
   that a host is complete and so removes the red. **Not desired, not pinned**: no 0.13.0
   scenario pins that the removal is visible in the verdict. The desired move is to give the host
   what it lacks.
3. **Subset, never divergence**: the refusal reads the host's declaration and the check's answer.
   It reads no feature text.
4. **Loudness stays rare**: only hosts declared to have every need meet it, and those are the
   hosts where a silent false need costs most. No separate count here.

### `no-bun-check` — 0.13.0, error (runner refusal, Bun, D130)

*Anchor scenarios live in `scope/0.13/features/manifest-integrity.feature`: "On Bun a full run
started without the check is red when the project asked for a manifest" and "On Bun a project
that asked for no manifest runs without the check as before" (D130, bound). The check's own
scenarios (D82, D83, D129) are in the same file. `test/host-needs-bun-check.test.js`,
`test/bun-check.test.js` and `test/steps/bun-check.steps.js` bind the message.*

1. **Unique remedy**: the message names the manifest, says it is put in place only by the
   check that follows the tests, says that `GNT_BUN_RUN` is not set (or does not name a running check),
   and says to run the tests through `gnt-bun-test`; if that was done, a setup file or preload has
   cleared `GNT_BUN_RUN`. Pinned by the
   first scenario above.
2. **Cheapest legal move**: run the tests through the check (desired). A variable set by hand is
   **not** enough: the runner accepts a run only when the preload that the check wrote leaves its
   mark in the process, and a hand-set variable carries no mark (`index.js`, the comment on
   `BUN_RUN_ENV`). **Not pinned**: copying the check's preload by hand is not pinned against, and
   no 0.13.0 scenario tries it. Since D164 (unit 18) a test file that wraps Bun's `test` through `bindRunner` is held like the
   runner's own: with no check the full run is refused. Also open, reasoned from `index.js`, not run: a name filter that leaves out every check test means no judgement runs; and a mark
   set by hand on the global the check uses is deliberate deception (D64).
3. **Subset, never divergence**: the refusal reads whether a check ran. It reads no feature text.
4. **Loudness stays rare**: only a full run on Bun with a manifest asked for and no check meets it;
   the message says what to run. No separate count here.

### `foreign-pending-file` — 0.13.0, error (runner refusal and Bun check, D132)

*Anchor scenarios live in `scope/0.13/features/manifest-integrity.feature`: "A file under the
temporary manifest's name that is not the runner's is never touched" and "A later run clears only
temporary files of its own" (D132, bound), and the row "a file under a pending file's name that
does not carry the runner's mark" of `how-a-refusal-arrives.feature` (held in the wip register with its whole outline, so this row is not yet bound). `test/bun-check-table.test.js`
and `test/manifest-core.test.js` pin the rows.*

1. **Unique remedy**: the message names the file, says it has the pending file's name without the
   runner's mark and so is not touched, and says to move or remove it. Pinned by the first scenario
   above.
2. **Cheapest legal move**: remove or move the file (desired: a reviewed deletion of a file the
   runner refuses to touch). **Not pinned**: copying the runner's mark into the file by hand would
   make the runner accept it. No scenario pins that the mark cannot be copied.
3. **Subset, never divergence**: the refusal reads the file's first line and name only. No feature
   text is read.
4. **Loudness stays rare**: a file under this name is left only by an earlier run that was killed
   or is a user's own file. No separate count here.

### `copy-start-failed` — 0.13.0, error (Rust runner refusal, D59; a stub)

*A stub, as the document allows a rule to enter so and be completed when it ships. The name is
reserved in `REFUSAL_NAMES` as `unbuilt('gct')`: the supervised copy is the Rust runner's
(gherkin-cargo-test), built in another repository. Anchor scenario, held in the wip register of
`test/features-0.13.test.js`: "A Rust run whose supervised copy cannot start is red and says why"
(`scope/0.13/features/runs-that-end-early.feature`, D59). Nothing in this repository pins the message.*

1. **Unique remedy**: the message names the binary and the cause, and says no scenario
   ran and to fix the cause named. Pinned by the held scenario once it is bound.
2. **Cheapest legal move**: not yet decided: the copy's supervision cannot be switched off (D59: "the
   runner never falls back to running without supervision"). **Not pinned** here.
3. **Subset, never divergence**: the refusal reads the start of the supervised copy only.
4. **Loudness stays rare**: a copy that cannot start is a broken install. No count here.

### `copy-stopped` — 0.13.0, error (Rust runner red, D20, D18; a stub)

*A stub. The name is reserved in `REFUSAL_NAMES` as `unbuilt('gct')`. Anchor scenarios, held in the
wip register: "The Rust runner's supervised copy stopped from outside is red: <how>" (D20) and "In the
Rust runner a clean run that something then ends with success stays green" (D103); both in
`scope/0.13/features/runs-that-end-early.feature`. Built in the Rust repository, not here.*

1. **Unique remedy**: the message names the signal or the code, and says to find in the output above
   which step ended the process or what outside it did. Pinned by the held scenario once bound.
2. **Cheapest legal move**: a supervised copy that exits with code 0 before it finished is
   `early-exit`, not this name (A2 row 24). **Not pinned** here.
3. **Subset, never divergence**: the refusal reads how the copy ended. No feature text is read.
4. **Loudness stays rare**: a copy stopped from outside is a job's time limit or an interrupt. No count here.

### `second-run` — gherkin-cargo-test 0.13.0, error (Rust runner red, D203; a stub)

*A stub, the Rust runner's alone. A second call of `run()` in one process is refused, so that one process gives one verdict. The name has no entry in this runner's `REFUSAL_NAMES`,
because this runner never prints it; it is built and tested in the Rust repository. Nothing in this
repository pins the message, which is row by row in `scope/0.13/NAMES-PROPOSAL.md`.*

1. **Unique remedy**: call `run()` once, as the last act of `main`, and give each feature folder a test target of its own.
2. **Cheapest legal move**: the same as the remedy. A `main` that loops over folders never makes the second call, and is
   declared in that runner's README (D203). **Not pinned** here.
3. **Subset, never divergence**: it reads the calls of one process. No feature text is read.
4. **Loudness stays rare**: a target that calls `run()` twice; none was found when it was ruled. No count here.

### `copy-end-unknown` — gherkin-cargo-test 0.13.0, error (Rust runner red, D205, D166; a stub)

*A stub, the Rust runner's alone. The supervised copy ran, and the system does not say how it ended. The name has no entry in this runner's `REFUSAL_NAMES`,
because this runner never prints it; it is built and tested in the Rust repository. Nothing in this
repository pins the message, which is row by row in `scope/0.13/NAMES-PROPOSAL.md`.*

1. **Unique remedy**: do not start the test binary with SIGCHLD ignored, and let no code in `main` wait for a process it
   did not start.
2. **Cheapest legal move**: the same as the remedy; an end that is not known is never read as green. **Not pinned** here.
3. **Subset, never divergence**: it reads the system's answer about the copy only.
4. **Loudness stays rare**: an end that almost nobody meets (D205). No count here.

### `copy-report-failed` — gherkin-cargo-test 0.13.0, error (Rust runner red, D205, D166; a stub)

*A stub, the Rust runner's alone. The supervised copy cannot write its report. The name has no entry in this runner's `REFUSAL_NAMES`,
because this runner never prints it; it is built and tested in the Rust repository. Nothing in this
repository pins the message, which is row by row in `scope/0.13/NAMES-PROPOSAL.md`.*

1. **Unique remedy**: make sure the process can write in the system's temporary folder, and run again.
2. **Cheapest legal move**: the same as the remedy; what is not reported is not judged as passed. **Not pinned** here.
3. **Subset, never divergence**: it reads the system's error for the write only.
4. **Loudness stays rare**: a full disk or a limit on file size. No count here.

### `unmet-scenario` — gherkin-cargo-test 0.13.0, error (Rust runner red, D205, D189; a stub)

*A stub, the Rust runner's alone. `--ignored` or `--include-ignored` started a scenario whose need this host lacks. The name has no entry in this runner's `REFUSAL_NAMES`,
because this runner never prints it; it is built and tested in the Rust repository. Nothing in this
repository pins the message, which is row by row in `scope/0.13/NAMES-PROPOSAL.md`.*

1. **Unique remedy**: run the scenario on a host that has the need, or leave the flag out.
2. **Cheapest legal move**: leave the flag out: the scenario then reads as unmet, which is the truth on that host. **Not pinned** here.
3. **Subset, never divergence**: it reads the need tags and the answers of the declared checks, as the unmet status does.
4. **Loudness stays rare**: only under one of the two flags, on a host that lacks a need. No count here.

### `bun-report-unchanged` — 0.13.0, error (Bun check, D118, D131, D129)

*Anchor scenario: "On Bun the check refuses when it cannot show that what it reads belongs to the
run it started: <case>", row "the report did not change", in `scope/0.13/features/manifest-integrity.feature`
(bound). `test/bun-check-table.test.js` pins the message.*

1. **Unique remedy**: the message names the report path and says this run did not write it, and
   says to make the path in the project's configuration one that Bun can write. Pinned by the row.
2. **Cheapest legal move**: a hand edit of the report file changes its hash, and the check then reads a
   report that is not Bun's. **Not pinned**: the check compares the hash before and after Bun, not the
   bytes against Bun's own writing, so a hand edit made in the window is the gap. The desired move is the
   one the message gives: a path Bun writes, and a run that writes it.
3. **Subset, never divergence**: the check reads a file's hash and its scenario names, never the
   feature text.
4. **Loudness stays rare**: a report path that Bun does not write is a configuration fault. No count.

### `bun-report-missing` — 0.13.0, error (Bun check, D118, D131, D129)

*Anchor scenario: "On Bun the check refuses when it cannot show that what it reads belongs to the run it
started: <case>", row "no report was written" (bound). `test/bun-check-table.test.js` and
`test/bun-check.test.js` pin the folder case. Since unit 36 (D177) it is also said of a whole run
that ends with 0 and wrote no report, with no manifest asked for (anchor: "On Bun through the check a
clean run that the user's own end hook ends with success is red, even where no manifest was asked
for"). Greens turned red: such a clean run; an end hook of an earlier test file that hid the later
ones; an exit through a saved reference. One exception (unit 37): Bun told `--pass-with-no-tests` that
finds no test file at all, with no `preload` in the project's configuration, ends 0. Where the report's
folder exists the message also says "Bun writes no report where the process ends before Bun has written it,
nor, before Bun 1.5.0, where no test file registers a test." From Bun 1.5.0 (unit 40) a run whose test files
register no test leaves a report with no test in it, and the message says that instead (the words are open
until the final release).*

1. **Unique remedy**: the message names the report path, and says either to create the folder or change the path, or to
   find in Bun's output why no report was written. Pinned by the row.
2. **Cheapest legal move**: create an empty file at the path. Reasoned from `bun-check.js`, not run: made before the
   check, it gives the same hash before and after, so `bun-report-unchanged` refuses it; made during the
   run, the report is not a JUnit document, and `bun-report-scenarios-differ` refuses it by its unreadable-report
   form, not by a scenario that differs. The desired move is the second route the message offers.
3. **Subset, never divergence**: reads the path and the folder only.
4. **Loudness stays rare**: Bun writes its report on each run that the check started. No count.

### `bun-report-scenarios-differ` — 0.13.0, error (Bun check, D131, D129)

*Anchor scenario: "On Bun the check refuses when it cannot show that what it reads belongs to the run it
started: <case>", row "the scenarios do not match" (bound). `test/bun-check-table.test.js` pins the join.*

1. **Unique remedy**: the message names the report path, the test file, and the scenario that one of the two
   files holds and the other does not; it says to check that no other run writes the report at the same time,
   and to run the tests again; when the report cannot be read as a JUnit report, it says so and names no
   test file or scenario. Pinned by the row (the unreadable form is not pinned by a scenario).
2. **Cheapest legal move**: delete the scenario from the report or the pending file. Not a legal move:
   the two are written by the same run, and editing either is a hand edit of a file the runner wrote.
   A hand edit of the pending file is detected by `bun-pending-file-changed`, pinned by
   `test/bun-check-table.test.js`; a hand edit of the report is not pinned. The desired move is to run again.
3. **Subset, never divergence**: the check joins the report's entries with the pending file's rows, by test
   name. B1's join rule decides which entries take part. No feature text is read.
4. **Loudness stays rare**: a concurrent run is the normal cause. No count.

### `bun-foreign-run` — 0.13.0, error (Bun check, D131, D132, D129)

*Anchor scenario: "On Bun the check refuses when it cannot show that what it reads belongs to the run it
started: <case>", row "another run's manifest" (bound). `test/bun-check-table.test.js` pins the run id.*

1. **Unique remedy**: the message names the path and the two run ids, and says to run the tests again, one
   run at a time. Pinned by the row.
2. **Cheapest legal move**: run the tests again, one run at a time (desired). **Not desired, not
   pinned**: rewriting the run id in the first line of the pending file by hand passes the id check, and
   the SHA-256 of D132 does not catch it: the hash covers the rows after that line, not the line that
   holds the run id (`pendingText` in `index.js` and the check in `bun-check.js` both hash the rows
   only). A gap in D132's design, reasoned from the two functions, not run. Question for the owner, below.
3. **Subset, never divergence**: the check reads run ids. No feature text.
4. **Loudness stays rare**: two runs at once on one project. No count.

### `bun-start-failed` — 0.13.0, error (Bun check, D129, D118)

*Anchor: none by a named scenario. `test/bun-check.test.js` pins two of the four cases (a temporary folder inside the project, and a
`bunfig.toml` the check cannot read); the run folder and Bun's start are not pinned by any test. The message is the template of NAMES-PROPOSAL row 29.*

1. **Unique remedy**: the message names which of the four cases held (the run folder, a temporary folder inside the
   project, an unreadable `bunfig.toml`, Bun's start). For the first two it says to point TMPDIR (TEMP on
   Windows) at a writable folder outside the project; for the `bunfig.toml` it says to write the report
   path as `[test.reporter] junit = "<path>"` or leave it out; for Bun's start it prints no fix. **Not pinned** by a scenario; pinned by the test.
2. **Cheapest legal move**: move TMPDIR outside the project (desired). No cheaper evasion found; the
   refusal names the folder it refuses.
3. **Subset, never divergence**: the check reads its own folders. No feature text.
4. **Loudness stays rare**: a project that keeps its temporary folder inside the project. No count.

### `bun-exit-disagrees` — 0.13.0, error (Bun check, D82, D83 as amended by D130, D129)

*Anchor scenarios: the row "the Bun process ended with a failure code" of "On Bun the check puts no manifest
in place when the manifest disagrees with <source>" in `scope/0.13/features/manifest-integrity.feature`
(bound). `test/bun-check-table.test.js` holds the rule for a failure that no pending file explains.*

1. **Unique remedy**: the message names the exit code and the failure that no pending file explains, or says a failure came between tests, and says to find that error in Bun's output and fix it, or to move
   its test out of this run. Pinned by the
   row (the first form) and by the table (the second).
2. **Cheapest legal move**: move the failing test out of this run (the message offers it), or make every test file of the run claim nothing, or pass the check a partial argument, so the
   check does not judge (a failing file that claims nothing is still refused while any other file claims:
   `test/bun-check-table.test.js`, pinned; the two ways out are read from `bun-check.js`, not run). The desired move is to fix the failure.
3. **Subset, never divergence**: the check compares the process's exit code and the report with the pending
   files. No feature text.
4. **Loudness stays rare**: a failure between tests is the defect D82 names: work left by one file failing in
   another. No count.

### `bun-report-disagrees` — 0.13.0, error (Bun check, D82, D83 as amended by D130, D94, D129)

*Anchor scenario: the row "Bun's own report file shows a failure for the scenario "the counter is saved"" of
"On Bun the check puts no manifest in place when the manifest disagrees with <source>" in
`scope/0.13/features/manifest-integrity.feature` (bound). The status join is `test/bun-check-table.test.js`.*

1. **Unique remedy**: the message names the report path, the test, and the status the report shows and
   the status the pending file records, and says to find what failed while that test ran. When both the report and the runner say failed with
   different messages, it names both messages; for a check of the runner's own, it names no pending file.
   Pinned by the row and by the table (the variants are read from the message, not each pinned).
2. **Cheapest legal move**: change the status in the pending file by hand. The SHA-256 of D132 refuses a
   changed pending file (`bun-pending-file-changed`), so this is refused unless the hash is recomputed too
   (see that record, test 2); and a status changed to failed does not turn Bun's exit code green. A
   declared limit: a failure whose message cannot be shown (a thrown non-error, an `AggregateError`, a
   control character) is recorded as none, so a second failure on the same test is not told apart
   (`test/bun-check-table.test.js`). The desired move is the fix the message names.
3. **Subset, never divergence**: the check joins statuses. No feature text.
4. **Loudness stays rare**: a failure in Bun's report that the runner did not see is a defect the check exists
   for. No count.

### `invalid-need-name` — 0.13.0, error (runner refusal, NAMES-PROPOSAL row 32, implied by D35 and D140)

*Anchor: none by a named scenario. `test/host-needs-second-read.test.js` and `test/host-needs-runtimes.test.js`
pin the declaration; `test/refusal-frame.test.js` pins the name. The rule is implied by D140's name grammar.*

1. **Unique remedy**: the message names the need and the form a name takes, with an example. **Not pinned**
   by a scenario; pinned by the tests named.
2. **Cheapest legal move**: rename the need to a legal name (desired). **Not pinned**: the rename also changes
   every tag that named the old one; the undeclared-need refusal then fires for the tags not renamed (visible).
3. **Subset, never divergence**: the refusal reads the declared name. No feature text.
4. **Loudness stays rare**: a name written with a capital or an underscore. No count.

### `malformed-needs` — 0.13.0, error (runner refusal, NAMES-PROPOSAL row 33, implied)

*Anchor: none by a named scenario. `test/host-needs-runtimes.test.js` and `test/refusal-frame.test.js` pin the
four cases (no check, a non-string explanation, a non-array list, and a value other than true for everyNeedMet).*

1. **Unique remedy**: the message names the declaration's place and the case; for a list that is not an array and
   for `everyNeedMet`, it gives the form that is right; for a need with no check or a non-string
   explanation it states the fault only. **Not pinned** by a scenario; pinned by the tests named.
2. **Cheapest legal move**: give the malformed value a form that is well-formed but false (a check that
   answers false, an explanation that is a string of words). **Not pinned**: the rules for explanation and
   check are D42 and D50, which are pinned separately. The desired move is to fix the declaration.
3. **Subset, never divergence**: the refusal reads the declaration's shape. No feature text.
4. **Loudness stays rare**: a malformed declaration is a typing fault. No count.

### `duplicate-test-name` — 0.13.0, error (runner refusal, D95, D145, D96)

*Anchor scenario: "Two scenarios that would share one test name are refused" of `scope/0.13/features/feature-names.feature`
(D145, bound), and the row "two scenarios that would share one test name" of `how-a-refusal-arrives.feature` (held in the wip register with its whole outline, so this row is not yet bound). `test/runner.test.js` also reads the names.*

1. **Unique remedy**: the message names both scenarios, their files and their lines, and says to rename one,
   avoiding " :: " inside a feature name or title. Pinned by the scenario above.
2. **Cheapest legal move**: rename one scenario (desired). A reviewed title edit. No cheaper evasion found.
3. **Subset, never divergence**: the check reads the names the runner builds. The title and the feature name
   are not reinterpreted; the scenario still runs with its own title.
4. **Loudness stays rare**: a title that holds the joining mark of the test name. No count.

### `needs-disagree` — 0.13.0, error (runner refusal, D53, D77; a stub, reserved)

*A stub: the name is reserved in `REFUSAL_NAMES` as `unbuilt('gnt', true)`, and no refusal raises it yet.
Its meaning is in NAMES-PROPOSAL row 35: the calls of one run that pass `needs` disagree. Why reserved: what each
process reports and when is B3's design. Nothing in this repository pins the message.*

1. **Unique remedy**: not settled; the message is the wording to be settled in the build (row 35). **Not pinned**.
2. **Cheapest legal move**: not settled; the disagreement is between processes, so the evasion is in the
   declaration that all of them read. **Not pinned**.
3. **Subset, never divergence**: the refusal would read the calls' declarations only, when built.
4. **Loudness stays rare**: a directory's processes that disagree are rare by design. Not measured.

### `bun-pending-file-changed` — 0.13.0, error (Bun check, D132)

*Anchor: none by a named scenario. `test/bun-check-table.test.js` pins the SHA-256 row of the pending file, and
`scope/0.13/features/DESIGN.md` names the rule. The message is the template of NAMES-PROPOSAL row 36.*

1. **Unique remedy**: the message names the pending file, says its rows do not match the SHA-256 on its first line,
   and says to leave it alone while the tests and the check run, then run them again. Pinned by the table test.
2. **Cheapest legal move**: recompute the SHA-256 of the rows and write it into the first line by hand.
   Reasoned from D132, not run: the hash sits in the same file it guards, so a hand edit with a recomputed hash
   passes. **Not pinned**: this is a gap in the design of D132, not a test failure. Question for the owner, below.
3. **Subset, never divergence**: the check reads the file's hash and rows. No feature text.
4. **Loudness stays rare**: a changed pending file is written only by a hand edit or a second writer. No count.

### `bun-check-argument` — 0.13.0, error (Bun check, D118)

*Anchor: none by a named scenario. `test/bun-check.test.js` pins the refused arguments; `bun-check.js` holds the
table `REFUSED` with each reason and fix. The message is the template of NAMES-PROPOSAL row 37.*

1. **Unique remedy**: the message names the argument, its reason, and the fix for it, and says no test ran. The same
   name is raised for a non-empty `BUN_OPTIONS` (fix: unset it and give the arguments on the command
   line) and for `concurrentTestGlob` in `bunfig.toml` (fix: remove it).
   Pinned by the test, which runs every refused argument in the table.
2. **Cheapest legal move**: leave the argument out, or run `bun test` with the argument directly. Leaving it
   out is the desired move. Running `bun test` directly is refused by `no-bun-check` on a full run that asked for a
   manifest; a filtered run needs no check (D130). So the direct route is red where it counts. Pinned by
   `no-bun-check`'s scenarios. Also open, reasoned from `bun-check.js`, not run: a positional test path
   marks the run partial and the check skips its judgement; a `--preload` or a `[test] preload` that
   changes the check's own folder is deliberate deception (D64); `--config=` naming a missing file skips
   the reading of `bunfig.toml`.
3. **Subset, never divergence**: the check reads its arguments. No feature text.
4. **Loudness stays rare**: the table lists the options Bun 1.4.4 reads that would send a full run around the
   check, such as `--watch` and `--bail`, plus every option the check does not know. The rule refuses an unknown
   option too, which is wide; the cost is unmeasured here.

### `bun-shared-manifest` — 0.13.0, error (Bun check, NAMES-PROPOSAL row 38, implied by D82)

*Anchor: none by a named scenario. `test/bun-check-table.test.js` and `test/host-needs-bun-check.test.js` pin the
shared-manifest case under `--parallel`.*

1. **Unique remedy**: the message names both test files and the manifest, and says to give each file's
   runFeatures call a manifest of its own. Pinned by the tests named.
2. **Cheapest legal move**: give the two calls the same path spelled differently. `./m.json` and `m.json` do not
   work: the runner resolves the path before it records the claim, so both spell one name and the check
   refuses them. On a case-insensitive file system a different case (`M.ndjson` and `m.ndjson`) may pass,
   because the runner resolves symbolic links only and leaves the case alone: reasoned from `realManifestPath`,
   not run, **not pinned**. Question for the owner, below.
3. **Subset, never divergence**: the check reads the manifest paths the calls give. No feature text.
4. **Loudness stays rare**: two test files that name one manifest is a copy-paste fault. No count.

### `not-utf8` — 0.13.0, error (runner refusal at the file read, D149; the name approved by D191)

*Anchor scenario: "A feature file whose bytes are not valid UTF-8 is refused by both runners" of
`scope/0.13/features/more-refused-characters.feature` (D149, bound). `test/not-utf8.test.js` and
`test/invisible-characters-runtimes.test.js` pin the message on each runtime. The name is in `REFUSAL_NAMES`
and not in the proposal's table of 38 names; the proposal was not edited (see the hand-over).*

1. **Unique remedy**: the message names the file, the line of the first bad byte where it can be found, and
   says to save the file as UTF-8. Pinned by the scenario above. The refusal is raised by the runner's
   file read (`readFeatureText`), not by `parseFeature`, which takes a string.
2. **Cheapest legal move**: re-save the file as UTF-8 (desired). **Not desired, not pinned**: replacing the bad
   bytes with a replacement character (U+FFFD) is **not** refused: U+FFFD is not on the refused list
   (D149's roads not taken), so the file becomes valid UTF-8 and is read. It is an edit of the feature
   file like any other, and it is what D149 forbids the runners to do on their own, not what an author
   may do. No cheaper evasion found.
3. **Subset, never divergence**: the refusal reads the file's bytes. The rule does not reinterpret text that is
   valid UTF-8.
4. **Loudness stays rare**: a feature file saved in a legacy encoding. No count.

### `unreadable-pattern` — 0.13.0, error (runner refusal at definition, D166; the name approved by D191)

*Anchor: no scenario; D166 names it. `test/refusal-frame.test.js` pins the words and, on the runtime that runs
the suite, a real process of `fixtures/refusal/cases/unreadable-pattern.fixture.js`; `test/whole-sentence.test.js`
pins the two shapes (a Proxy with no way to read it, a getter that throws). In 0.13.0 the refusal was first a
bare `TypeError` with new words and no name; D166 gave it this name and this record. It is raised at the `define`
that was given the object, the place is that line, and nothing is bound.*

1. **Unique remedy**: the message says the pattern looks like a regular expression and its source and flags cannot
   be read, and says to pass a plain regular expression or an exact string. One cause (an object that passes for a
   regular expression and will not give its source or flags), one fix.
2. **Cheapest legal move**: pass `/^...$/` written out, or the exact string. No cheaper evasion: the registry
   matches only with a source and flags it read, so an object that hides them can never be matched with.
3. **Subset, never divergence**: the refusal reads the pattern object, never a feature file. A real regular
   expression, of this realm or another, is read and never meets it.
4. **Loudness stays rare**: a Proxy, or an object that inherits from `RegExp.prototype` without being a regular
   expression, whose source or flags cannot be read. A real regular expression, a subclass with a throwing
   getter included, is read through its own slots and is accepted. No project of the census passes one; no
   count was needed.

### `manifest-placing-failed` — 0.13.0, error (runner red while the test file loads, during the run or at its end, D166, D194; the name approved by D191)

*Anchor: no scenario; D166 names it (D134 rules that a placing that fails turns the run red). `test/place-at-exit.test.js`
pins the line on Node (three spellings), on Deno and, since the first review of unit 20, on the Bun check (one manifest, and two with one of them broken: the other is placed); `test/refusal-frame.test.js` pins the whole words. Printed, not
raised: at that moment no user code runs. It was first a line with new words and no name (unit 9b).*

1. **Unique remedy**: the line names the manifest as its place, gives the first line of what the file system
   answered, says the run is red, and says to make the manifest's path one the process can write (a file, in a
   folder that exists).
2. **Cheapest legal move**: fix the path or the folder, as the line says. Not desired and not pinned: leaving
   the manifest off (`manifest` unset) makes the line vanish and the run green, but then no manifest is
   asked for, which is the author's own word, not an evasion of this line.
3. **Subset, never divergence**: the line reads the file system's answer and the path given to the runner. It
   reads no feature text.
4. **Loudness stays rare**: the manifest's path names a directory, a file the process cannot replace, or a
   folder it cannot write. No count.
   Limit, not run (Windows): `EPERM` or `EBUSY` on a manifest another process holds open for longer than the
   rename is tried again (about 2 seconds, D171, D173) prints this line with a fix sentence ("a file in a folder
   that exists") that does not fit it (unit 20's Q6).

*Second case, D173 (unit 32): the manifest was placed and this run's pending file could not be removed. Same name, its
own words (open until the final release, D200): "the manifest was placed, and its pending file could not be removed:
<reason>. The run is red. Remove that file, make sure this process can remove files in its folder, and run again." The
four tests: the remedy is to remove the file and let the process remove files in its folder; the cheapest move is the
same; it reads only the file system's answer; it is loud only when a removal or the look before it fails after the
move. `test/rename-retry.test.js` pins it on Node, the Bun check and the reporter; `test/refusal-frame.test.js` pins
the whole words.*

### `rest-signature`, scan widened — amended 2026-11-20 (warn), ships in 0.13.0

*A field report, not a new rule. A findings note of 2026-11-18 from the
owner's field work (section 2) showed by experiment that the rest-form
sighting read only one spelling: the world as a plain name, then a rest with
no type. `(w: W, ...args: string[])`, a rest type holding parentheses, a
callback with only a rest, and a destructured world followed by a rest all
gave no finding, so the runner's exemption (the args-consumption guard cannot
count rest) went unsighted in every TypeScript suite. The rule, its name, its
severity, its message and its marker are unchanged. The 0.12.0 sighting is kept
exactly as it was, wherever it fires. The widening adds one scan, and it runs
only on a statement that is a step callback or a step callback's type: a
statement that calls `.define(`, one that declares a function type taking a
pattern and a callback, `(re: RegExp | string, fn: (` (the pattern first, the
callback typed), or a type alias of a function type, `type Step = (` (a
generic parameter list on the alias may not hold `=`). There the scan balances each parenthesized group,
splits it at top-level commas, and asks whether any part starts with the rest
marker and whether the group is followed by an arrow or a body, with or
without a return-type annotation between; the annotation may hold none of
`=`, `;`, `{`, `}`, `(` or `)`, so a return type that holds a function type or a
parenthesis hides the rest (a limit; the lint is advisory). It is still a text scan over the files it is
given: no parser, no dependency, and a rest-form helper is still sighted only
in the file that holds it.*

*Anchor scenarios: `scope/0.13/features/step-lint-rest-form.feature`, bound by
`test/steps/step-lint-rest-form.steps.js` on Node, Bun, Deno and vitest; the
two negatives (a spread is not a parameter; a helper, a spy or a cast is not a
step callback) are pinned in `test/step-lint-rest-form.test.js`.*

*Why the type-alias context was added on 2026-12-02 (unit 14). The scan
brought over from the branch `0.13/lint-rest` sighted every spelling except the
wrapper type the 0.13 scenarios name, `type TableStep = (w: World, ...args:
string[]) => void`. A type alias of a function type is sighted whatever its parameters (so
`type Logger = (...m: unknown[]) => void` is sighted too: a limit, loud); the gate is one more
context, and no other statement is widened by it.*

*What is read and what is not, since 2026-12-03 (D167). "However it is spelled" is
measured by the census of real projects, not by every spelling. The scan now also
reads a rest form a JSDoc block declares: `@typedef {<function type with a rest>}
Name` (the alias of a step callback type, as `type X = (` is); `@callback Name`
with a `@param {...T} name` in its block; and `@type`, `@param` or `@returns`
whose type is the wrapper type `(pattern: RegExp[ | string], fn: (...) => ...)`,
the shape the census holds (two types in one consumer). The block is the unit
that a marker sanctions: a reasoned `step-lint: allow rest-signature` line
inside the block (the finding names the line: ` * step-lint: allow rest-signature -- <why>`), which
also sanctions the rest-form statement directly below the block. The finding is on the tag's line.
`stepLintStatements` is unchanged (unit 14's Q6): a JSDoc line is a comment to
it, and the scan of blocks is a second pass. Not read, a declared limit (each
pinned by a test named "limit (D167)", and named in the README): a bare function
type in `@type`, `@param` or `@returns` (it cannot be told from a helper); a
JSDoc type that spans lines; a type alias broken after `=`, as a formatter writes
a long one; a generic default on a type alias; a callable object type or an
interface call signature; a wrapper with an optional callback `fn?:` or with the
pattern written `string | RegExp`; a bare `define(` call or a bracket call `reg['define'](` whose callback is typed or has no world (a callback written `(w, ...args)` is sighted on both); a typed step function
declared apart; a step signature broken over lines (`({` newline `page,` newline `}, ...args) =>`, unit 14's Q6); a return type that holds parentheses; the synonyms `@arg` and
`@argument`; an inline cast `/** @type {...} */ (x)` in the middle of a line; a marker written
` * // step-lint:` in a block; a second tag on one line (JSDoc reads a tag at the start of a line); `@property`, `@satisfies` and the Closure
`function(World, ...string)` type; a wrapper with a leading parameter or a generic callback; a marker on the opener line
sanctions its block only, not the code below it. Loud, not declared away: a block opener inside a non-JSDoc
comment or a backslash-continued string is read as a block; a `@typedef` is sighted when any rest sits
anywhere in its type (an object type with a method, `Parameters<...>`), and any `@callback` with a
rest `@param` is (a logger); a template literal with a line that begins with the JSDoc opener is
read as a block and its sighting is reported twice. A
spelling of the list a project later uses is a finding for the owner, not a
silent widening.*

*Why the first form was narrowed before it shipped.* The first form scanned
every statement. On consumer A's guard roots (96 files, measured 2026-11-20:
the two runner files, every `*.steps.ts`, the journal harness files, and the
helpers) it gave 71 findings where 0.12.0 gives 0. 23 of the 71 were not step
callbacks: helpers taking `...params` or `...args` (`git`, `raw`, `sql`),
spies and stand-ins on `console.error` and stdout, and a `.bind` cast. The
narrowing removes exactly those.

1. **Unique remedy**: unchanged. The finding names the line and the marker
   that records the ruling.
2. **Cheapest legal move**: unchanged. Declare the parameters the sentence
   produces, or record the ruling with the marker, a reviewed line beside
   the signature.
3. **Subset, never divergence**: nothing in Gherkin is touched.
4. **Loudness stays rare**: measured with the old and new scan on the same
   files.
   - 2026-11-20, consumer A's guard roots (96 files): 0.12.0, 0 findings;
     first form, 71; narrowed form, 48. Of the 48, 37 are step callbacks and
     11 are the type of a define wrapper. None is something else.
   - 2026-12-02, the same definition of the roots on the tree as it stands
     (206 files: 51 runner shards, 91 `*.steps.ts`, 12 journal harness
     files, 52 helpers): 0.12.0, 0 findings; this scan, 64 (53 step
     callbacks, 11 wrapper types). The type-alias gate adds none there. The
     number moved from 48 because the files moved, not the scan: the
     roots now hold 206 files where the 2026-11-20 set held 96, and the
     `*.steps.ts` set alone (91 files) gives 63. Consumer A's guard test
     requires zero findings, so it is red on upgrade until each is declared or
     carries a reasoned marker.
   - 2026-12-02, consumer B's `*.steps.*` (14 files): 0.12.0, 0; this scan,
     0 (its 14 `unearned-absence` findings are the other rule and unchanged).
     Consumer C's `test/steps/*.ts` (13 files): 0.12.0, 0; this scan, 1, the
     type `export type StepFn = (w: World, ...args: string[]) => void |
     Promise<void>;` in `bind.ts`, which the type-alias gate sights. Without
     the gate it is 0.
   - 2026-12-03 (D167), the JSDoc reading, the same roots read before and
     after: consumer A (210 files): 64 and 64; consumer B (18 files in `test/`):
     0 and 2, the two JSDoc wrapper types (a `@returns` in `world.js`, a `@param`
     in `dilution-needs.steps.js`; true rest forms in a step definer's type);
     consumer C (15 files): 1 and 1; this repository's `test/` and `fixtures/`:
     2 and 2. Every JS and TS file of each project, not only its step roots: B
     0 and 2, C 1 and 1, A unchanged at 138 and 138 (its whole tree), this
     repository 2 and 3. The one new is this repository's own `@typedef StepFn`
     in `index.js` (the type of every step callback, a true rest form), which
     carries a reasoned marker. No other rule's findings changed in any file.
   - this repository, 2026-12-02: `test/steps/*.js` (25 files) and `index.js`:
     0.12.0, 0; this scan, 0. The house scenario's roots are clean. One
     sighting in `test/unreadable-handler.test.js` is the same under 0.12.0
     and this scan, outside those roots.
   - 2026-11-20, this repository: `test/steps/` and `index.js`: 0.12.0, 0;
     first form, 1 (a `console.error` stand-in in `honest-run.steps.js`, which
     then needed a marker); narrowed form, 0. That stand-in is no longer
     sighted, so no marker is kept there.
   - 2026-11-20, consumer D's `test/`, `scripts/` and `src/` folders: no new
     findings from the first form, so none from the narrowed one.
   The narrowed scan cannot tell a step callback with a rest from a callback
   written for the same call that happens to take one by design; that is
   the case the marker records. Known misread, loud direction: a ternary
   branch `c ? f(spread) : g =>` on a `.define(` statement reads as a return
   type.
