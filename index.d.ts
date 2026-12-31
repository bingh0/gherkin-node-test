// Hand-maintained since 0.10.0 — this file is source, not generated output.
// (The old `types` script regenerated it from JSDoc with `export =` beside
// sibling `export type`s — invalid under TypeScript 5.x, TS2309, gh#2; the
// namespace shape below is valid on every supported TypeScript line. CI
// typechecks fixtures/typecheck under BOTH majors — keep it that way.)
declare namespace gnt {
/**
 * Bind the runner entry points to a host test function instead of the
 * runtime's built-in runner. This is the supported way to run features under
 * vitest — the `gherkin-node-test/vitest` entry is exactly
 * `bindRunner(vitest.test)` — or under any runner exposing the method-form
 * shape `test(name, fn)` with `.skip(name, fn)` and `.todo(name, fn)`.
 *
 * Everything else is unchanged: scoped registries, the unbound-step ratchet,
 * the @only and duplicate-title rejections all register through the bound
 * test function. Only the one-runFeatures-call-per-file guard is bypassed —
 * see runFeatures for why it is native-runner-only.
 * @param {any} testFn a `test` function with `.skip` and `.todo` methods
 * @returns {{ runFeature: (parsed: ParsedFeature, registry: StepRegistry<any>) => void,
 *             runFeatureFile: (file: string, registry: StepRegistry<any>) => void,
 *             runFeatures: (dir: string, definers: Record<string, Definer<any>>, opts?: { wip?: Iterable<WipEntry>, manifest?: string, only?: readonly string[], needs?: readonly NeedDeclaration[], everyNeedMet?: true }) => void }}
 */
export function bindRunner(testFn: any): {
    runFeature: (parsed: ParsedFeature, registry: StepRegistry<any>) => void;
    runFeatureFile: (file: string, registry: StepRegistry<any>) => void;
    runFeatures: (dir: string, definers: Record<string, Definer<any>>, opts?: {
        wip?: Iterable<WipEntry>;
        manifest?: string;
        only?: readonly string[];
        needs?: readonly NeedDeclaration[];
        everyNeedMet?: true;
    }) => void;
};
export type Step = {
    keyword: string;
    text: string;
    line: number;
    table?: string[][];
};
export type Scenario = {
    name: string;
    steps: Step[];
    line: number;
    tags: string[];
};
export type OutlineMeta = {
    name: string;
    line: number;
    rows: number;
    header: string[];
    headerLine: number;
    placeholders: string[];
};
export type NarrativeLine = {
    line: number;
    text: string;
    inBody: boolean;
};
export type ParsedFeature = {
    feature: string;
    featureLine: number;
    background: Step[];
    scenarios: Scenario[];
    outlines: OutlineMeta[];
    narrative: NarrativeLine[];
    /** Every tag word of the file with the line it stands on, in file order. */
    tagLines?: TagLine[];
    file: string;
};
export type TagLine = {
    tag: string;
    line: number;
};
export type StepFn<W = Record<string, any>, A extends (string | DataTable)[] = (string | DataTable)[]> = (world: W & {
    defer(fn: (world: W) => (void | Promise<void>)): void;
}, ...args: A) => (void | Promise<void>);
export type Definer<W = Record<string, any>> = (reg: StepRegistry<W>) => unknown;
export type Registry<W = Record<string, any>> = StepRegistry<W>;
/** @typedef {{ keyword: string, text: string, line: number, table?: string[][] }} Step */
/** @typedef {{ name: string, steps: Step[], line: number, tags: string[] }} Scenario */
/** @typedef {{ name: string, line: number, rows: number, header: string[], headerLine: number, placeholders: string[] }} OutlineMeta */
/** @typedef {{ line: number, text: string, inBody: boolean }} NarrativeLine */
/** @typedef {{ feature: string, featureLine: number, background: Step[], scenarios: Scenario[], outlines: OutlineMeta[], narrative: NarrativeLine[], file: string }} ParsedFeature */
/**
 * A step implementation. `W` is the world's ACCRETED shape — what the steps
 * build up over a scenario, not a constructor contract: the world is born
 * `{}`, so a field in `W` proves its key is spelled consistently, never that
 * a step has assigned it yet. Enforced by the consumer's own type-check, not
 * by the runner — the runtime guards below owe nothing to it. Args arrive as
 * the regex capture strings plus, when the step has a table, a trailing
 * DataTable — typed as the union because that is what actually arrives; a
 * captured number is a string until the step coerces it.
 * @template [W=Record<string, any>]
 * @typedef {(world: W & { defer(fn: (world: W) => (void | Promise<void>)): void }, ...args: (string | DataTable)[]) => (void | Promise<void>)} StepFn
 */
/**
 * A step-definer module: receives a feature's scoped registry, defines its
 * steps. The annotation seam for typed worlds — `Definer<MyWorld>` is how a
 * definer passed to runFeatures gets a typed `world` without a cast.
 * `unknown` return, deliberately: define() returns `this`, and definers
 * routinely trail-return the registry by accident.
 * @template [W=Record<string, any>]
 * @typedef {(reg: StepRegistry<W>) => unknown} Definer
 */
/**
 * The instance type of a (possibly typed) registry, exported so consumers of
 * the `export =` entry never have to spell `InstanceType<typeof StepRegistry>`.
 * @template [W=Record<string, any>]
 * @typedef {StepRegistry<W>} Registry
 */
/**
 * Thrown when a feature file uses syntax this parser does not support, or a
 * malformed construct it would otherwise mis-read. The message is prefixed with
 * `file:line:` and `.line` carries the 1-based line number.
 */
export class GherkinSyntaxError extends Error {
    line: number;
    rule: "dialect" | "no-scenarios" | "invisible-character" | "near-miss-need-tag";
    /** Only for the rule `near-miss-need-tag`: the tag, or the word of the tag line, that is nearly a need tag. */
    near?: {
        tag?: string;
        word?: string;
    };
    /** Only for the rule `invisible-character`: the 1-based column, counted in Unicode code points. */
    column?: number;
    /** Only for the rule `invisible-character`: the number of the refused character. */
    codePoint?: number;
    /**
     * @param {string} message @param {number} line
     * @param {'dialect' | 'no-scenarios' | 'invisible-character' | 'near-miss-need-tag'} [rule] which lint rule this refusal
     *   surfaces as — the parser's refusals are the error tier of the lint, and
     *   lintFeature must not have to re-derive which rule fired from message
     *   text. 'dialect' unless the refusal has its own ratified rule name.
     * @param {{ column: number, codePoint: number }} [found] for the rule
     *   'invisible-character': where the refused character stands and its number.
     * @param {{ tag?: string, word?: string }} [near] for the rule
     *   'near-miss-need-tag': the tag, or the word of the tag line, that is nearly a need tag.
     */
    constructor(message: string, line: number, rule?: 'dialect' | 'no-scenarios' | 'invisible-character' | 'near-miss-need-tag', found?: {
        column: number;
        codePoint: number;
    }, near?: {
        tag?: string;
        word?: string;
    });
}
/**
 * A step's data table, API-compatible with cucumber-js's DataTable so step code
 * (and muscle memory) ports both ways.
 */
export class DataTable {
    /** @type {string[][]} */
    rawTable: string[][];
    /** @param {string[][]} raw */
    constructor(raw: string[][]);
    /** @returns {string[][]} a defensive copy of every row */
    raw(): string[][];
    /** @returns {string[][]} all rows except the first (header) row */
    rows(): string[][];
    /** @returns {Record<string, string>[]} one object per non-header row, keyed by the header row */
    hashes(): Record<string, string>[];
    /** @returns {Record<string, string>} a two-column table as a key → value map */
    rowsHash(): Record<string, string>;
    /** @returns {DataTable} columns become rows */
    transpose(): DataTable;
}
/**
 * @param {string} text     raw .feature file contents
 * @param {string} [filename] used only to prefix error messages
 * @returns {ParsedFeature}
 */
export function parseFeature(text: string, filename?: string): ParsedFeature;
export type LintSeverity = 'error' | 'warn';
export type LintFinding = {
    rule: 'dialect' | 'no-scenarios' | 'invisible-character' | 'near-miss-need-tag' | 'no-then' | 'vague-then' | 'single-row-outline' | 'near-miss-keyword' | 'dropped-prose' | 'duplicate-title' | 'unused-column' | 'strict-tag';
    severity: LintSeverity;
    line: number;
    message: string;
};
/**
 * Lint one feature file's text: the dialect gate plus deterministic spec
 * lints. Pure text-in/findings-out — no filesystem, no environment, no test
 * registration — so it behaves identically on Node, Bun, and Deno, and
 * directory walking stays in the consumer. This is the supported way to use
 * gherkin-node-test as a LINTER inside a repo whose runner is something else
 * (vitest-cucumber, cucumber-js): the linter gates dialect membership and
 * spec quality; the executor's interpretation of the file stays authoritative.
 *
 * Rules:
 *  - `dialect` (error): the text is outside the supported subset — the exact
 *    GherkinSyntaxError the runner would throw, as a finding. The parser stops
 *    at the first violation, so a dialect finding is always alone.
 *  - `no-scenarios` (error): a Feature header with no scenarios under it — the
 *    file enforces nothing and reads as passing to the runner, the linter, and
 *    a human scanning green output. Surfaced by the same parser refusal as
 *    `dialect` (and so also always alone), but under its own rule name: "add a
 *    scenario or delete the file" is a different remedy than "fix this line".
 *  - `invisible-character` (error): a character from the fixed list of refused
 *    characters (invisible, zero-width, direction-changing, tag, space
 *    look-alike, line separator, a control character other than the tab and
 *    the line feed, or a format character that is not shown: 236 numbers, one
 *    fixed list; the variation selectors are not on it) anywhere in the
 *    file. The text is the runner's refusal without its place and name, and
 *    `line` is the line of the character. Alone, like `dialect`.
 *  - `no-then` (warn): a scenario whose own steps never resolve to Then — it
 *    runs code but asserts nothing. And/But/* inherit the preceding primary
 *    keyword (a Background is walked first, so a scenario continuing the
 *    Background's context is resolved correctly).
 *  - `vague-then` (warn): a Then-resolved step containing a word from the
 *    banned-vagueness list above.
 *  - `single-row-outline` (warn): a Scenario Outline with one Examples row —
 *    a scenario with extra ceremony, and usually a missing case.
 *  - `duplicate-title` (error): a Scenario or Scenario Outline title already
 *    used earlier in the file. Titles are the runner's only handle on a
 *    scenario — the library rejects @only precisely so that one scenario is
 *    focused via `--test-name-pattern` / `-t` / `--filter`, and a duplicated
 *    title breaks that prescription silently: the pattern matches both copies,
 *    failure reports cannot tell them apart, and two outlines sharing a title
 *    expand to byte-identical test names (the [n] suffix indexes rows within
 *    one outline, not across outlines). Compared pre-expansion, per file.
 *  - `unused-column` (warn): an Examples column no `<placeholder>` in the
 *    outline's title, steps, or step tables ever references — a case someone
 *    wrote down that no assertion consumes. The inverse direction (a
 *    placeholder with no matching column) is already a dialect error. Reported
 *    at the header row's line. Deliberately a warn: a leading label column
 *    (`| case | … |`) that exists for the human reader is a legitimate style,
 *    and repos that ban it can escalate the finding themselves.
 *  - `near-miss-keyword` (warn): a silently dropped line that was almost
 *    certainly meant as syntax, read off the parser's own record of the lines
 *    it ignored as narrative. Two shapes:
 *      - inside a scenario or Background body, a line whose first word matches
 *        a step keyword case-insensitively but not exactly (`when I add 5`,
 *        `GIVEN a counter`) — the requirement it stated is gone;
 *      - anywhere, a line shaped like a construct header but not in the one
 *        exact form the parser recognizes (`scenario: b`, `Scenario : b`,
 *        `SCENARIO OUTLINE: b`) — the construct never starts, and what follows
 *        it silently belongs to whatever came before (a lowercase `scenario:`
 *        merges its steps into the PREVIOUS scenario, unseeable by the
 *        no-steps guard and `no-then` because the scenario never exists).
 *    This is the same hazard as a near-miss semantic tag (`@Skip`), which the
 *    parser rejects outright; a near-miss step or construct keyword still
 *    parses, so it surfaces here instead. The step check is scoped to bodies
 *    because the Feature narrative is prose by design and may open a sentence
 *    with "when" or "and"; the construct check is not scoped, because the
 *    trailing colon makes the line syntax-shaped wherever it appears. `Rule:`
 *    is exempt from the construct check — see CONSTRUCT_BY_KEY. The no-steps
 *    guard and `no-then` between them catch a dropped step only at the
 *    extremes (a scenario's only step, or its only Then); a near miss in a
 *    scenario that keeps a Given and a Then is otherwise invisible.
 *  - `dropped-prose` (warn): any OTHER line inside a scenario, Scenario
 *    Outline, or Background body that the parser dropped as narrative — the
 *    floor under `near-miss-keyword`, so that no in-body line vanishes without
 *    a finding. Prose in a body reads like a requirement and enforces nothing
 *    ("the balance must never go negative"); the remedy is to make it a step
 *    or mark it a `#` comment, which is visibly non-enforcing. A line already
 *    claimed by a near-miss finding is not double-reported: near miss is the
 *    sharper diagnosis. The Feature narrative stays exempt — prose is its job.
 *  - `strict-tag` (error, strict mode only): a `@skip` or `@only` tag.
 *    Reviewed output carries no silent debt or focus: a skip hides a
 *    scenario from every run with no ledger entry, and focus is a per-run
 *    CLI flag by the @only doctrine. `@todo` is deliberately exempt
 *    (visionary ruling, 2026-08-03): the stale-@todo inversion polices it at
 *    run time, so a committed @todo is honest, visible, self-retiring debt.
 *    Reported at the header line of each construct the tag reaches — a
 *    feature-level tag lands on every scenario it hides.
 *
 * Findings from a Scenario Outline are reported once per source construct,
 * not once per expanded row — except a vague-then introduced BY a placeholder
 * substitution, which is reported for exactly the rows that produce it.
 *
 * Severity is descriptive, not policy: `dialect` is an error because the
 * runner would refuse the file, and `duplicate-title` is an error because the
 * runner refuses it too (a registered failing test, same mechanism as @only);
 * the remaining lints warn because adopting them on an existing suite needs a
 * debt register, and that register (a wip-style allowlist, filtering by rule)
 * belongs to the consumer.
 *
 * New rules must pass the four admission tests in docs/lint-admission.md
 * before they appear here — and every rule admitted here must be pinned by a
 * scenario in features/dialect-gate.feature, or it is untested contract.
 * Admission records for shipped rules live in that document's appendix.
 *
 * Strict mode (`opts.strict`) is one bit: every warning above is promoted to
 * an error — same rule, same line, same message — and the strict-only rules
 * (`strict-tag`) join in. Nothing is ever removed or reworded by promotion,
 * so a strict-clean file is clean in default mode by construction. There is
 * no relaxed mode, per the fence: `--strict` promotes, nothing demotes.
 *
 * @param {string} text     raw .feature file contents
 * @param {string} [filename] used only to prefix the dialect finding's message
 * @param {{ strict?: boolean }} [opts]
 * @returns {LintFinding[]} sorted by line, then declaration order
 */
export function lintFeature(text: string, filename?: string, opts?: {
    strict?: boolean;
}): LintFinding[];
/**
 * Lint step-definition source for hollow-binding text shapes — the
 * companion to lintFeature, aimed at the other side of the contract.
 * One default rule, `unearned-absence` (literal-needle negations across
 * every assertion dialect), plus `rest-signature` sighting; sanction is a
 * statement-attached `// step-lint: allow <rule> -- <reason>` marker, and
 * a marker whose rule no longer fires is itself a `stale-marker` finding.
 * Pure text-in/findings-out, all warn-class, never a gate. Scan-root
 * coverage is the caller's job: scan everything your steps import.
 * @returns sorted by line
 */
export function lintStepDefinitionSource(text: string, filename?: string, config?: {
    rules?: {
        pattern: RegExp | string;
        reason: string;
    }[];
}): {
    rule: string;
    severity: 'warn';
    line: number;
    message: string;
}[];
/**
 * @template [W=Record<string, any>] the world this registry's steps share —
 *   see StepFn for what `W` does and does not prove
 */
export class StepRegistry<W = Record<string, any>> {
    /**
     * The definitions, in the order they were made: a frozen snapshot of frozen
     * entries. A definition enters only through `define`; pushing to it,
     * replacing it or changing an entry throws a TypeError.
     */
    readonly steps: readonly {
        readonly re: RegExp;
        readonly fn: StepFn<W>;
    }[];
    constructor();
    /**
     * A registry is closed by its first lookup, whoever makes it (`find`, the
     * registration of a feature's tests, `executeSteps`): a definition made after
     * that is refused before anything else is checked, binding nothing, as
     * `error[late-definition]` (0.13.0, D13, D14). Define every step first.
     *
     * A regular-expression pattern is accepted only in the whole-sentence form: it
     * starts with `^`, ends with `$`, keeps any `|` inside a group and has no
     * multi-line flag, the flag `m` or an inline `(?m:...)` group. Anything else is
     * refused here, binding nothing: `error[whole-sentence]` (0.13.0, D5); the check
     * reads how a pattern is written, never what it means. An exact string is
     * accepted as it is. A pattern carrying the global (g) or sticky (y) flag is
     * refused too, after that check: `error[stateful-flag]` (0.13.0, D8). A
     * handler whose parameters cannot be read (a bound function, a Proxy, a native
     * function, a class) is refused after both: `error[unreadable-handler]` (0.13.0,
     * D11); the guard reads a handler's real source, never its own `toString` (D12). A
     * regular expression is matched through a fresh built-in copy made from the
     * source and flags the check read.
     * @param {RegExp | string} pattern RegExp (capture groups become step args) or exact string
     * @param {StepFn<W>} fn
     * @returns {this}
     */
    define(pattern: RegExp | string, fn: StepFn<W>): this;
    define<A extends (string | DataTable)[]>(pattern: RegExp | string, fn: StepFn<W, A>): this;
    /**
     * The first definition that matches, or null. The first call closes the
     * registry to new definitions, whether or not anything matches (D14).
     * @param {string} text
     * @returns {{ fn: StepFn<W>, args: string[], re: RegExp } | null}
     */
    find(text: string): {
        fn: StepFn<W>;
        args: string[];
        re: RegExp;
    } | null;
}
/**
 * Build a paste-ready step definition for an unbound step: numbers become
 * (\d+) / ([\d.]+) captures, "quoted strings" become "([^"]*)", everything
 * else is regex-escaped. The generated body THROWS — an empty body would turn
 * the pasted definition into an instant vacuous pass, the exact failure mode
 * this harness exists to prevent.
 * @param {string} text step text as written in the feature file
 * @returns {string}
 */
export function buildSnippet(text: string): string;
/**
 * Run a flat list of steps against a shared world. Throws on an ambiguous
 * step (before any step runs), an undefined step, or a failing assertion.
 * Exposed so the harness self-test can drive it without going through
 * node:test.
 *
 * `world.defer(fn)` registers scenario-scoped cleanup: deferred functions run
 * in reverse (LIFO) order after the steps, INCLUDING when a step failed — so a
 * failing assertion can't leak temp dirs/processes. The step failure, if any,
 * outranks cleanup errors; with no step failure the first cleanup error throws.
 * (`defer` is a reserved key on the world.)
 * @template [W=Record<string, any>]
 * @param {Step[]} steps
 * @param {StepRegistry<W>} registry
 * @param {W} [world]
 * @returns {Promise<W>}
 */
export function executeSteps<W = Record<string, any>>(steps: Step[], registry: StepRegistry<W>, world?: W): Promise<W>;
/**
 * Register one runner test per scenario. Scenarios whose steps aren't all
 * defined register as TODO (see runFeatures for the guard that keeps TODO from
 * silently swallowing a bound feature). Tag mapping: @skip → skipped; @todo →
 * inverted (xfail) as a plain test: the body runs on every runtime, an
 * expected failure is printed and gates nothing, and a @todo that PASSES is
 * red naming the stale tag. (Plain registration means the JS runtimes show
 * no todo marker for these — todo-ness lives in the printed line, the
 * feature file, and the manifest row; the cargo sibling's harness supports
 * kind markers and keeps its [todo] label — accepted asymmetry, ratified
 * 2026-08-03.) @only maps to NOTHING — it registers a failing test
 * instead, because the runners' focus semantics are irreconcilable: Node keeps
 * only: inert without --test-only; Bun and Deno focus the file on every run
 * with no flag, and Deno exits 0 doing it, so a committed @only would silently
 * narrow a CI run there. Rejection is uniform, additive (every scenario still
 * registers and runs — nothing narrows), and REGISTERED rather than thrown, so
 * Deno's load-throw swallow can't eat it. Focus one scenario with the runner's
 * own per-run flag instead: `node --test --test-name-pattern <re>`,
 * `bun test -t <re>`, or `deno test --filter <text>` — a CLI argument can't be
 * committed into the suite, which is the point.
 * @template [W=Record<string, any>]
 * @param {ParsedFeature} parsed
 * @param {StepRegistry<W>} registry
 * @param {typeof registerTest} [register] test-registration hook; supplied by
 *   bindRunner, defaults to the runtime's native runner
 * @param {ManifestRecorder | null} [recorder] run-manifest recorder; supplied
 *   by runFeatures when its `manifest` option is set
 */
export function runFeature<W = Record<string, any>>(parsed: ParsedFeature, registry: StepRegistry<W>, register?: typeof registerTest, recorder?: ManifestRecorder | null): void;
/**
 * @template [W=Record<string, any>]
 * @param {string} file
 * @param {StepRegistry<W>} registry
 * @param {typeof registerTest} [register] test-registration hook; supplied by
 *   bindRunner, defaults to the runtime's native runner
 */
export function runFeatureFile<W = Record<string, any>>(file: string, registry: StepRegistry<W>, register?: typeof registerTest): void;
export type ManifestStatus = 'passed' | 'failed' | 'skipped' | 'todo' | 'unbound' | 'unmet';
}
/**
 * Register one test on the active runner. node:test takes skip/todo as
 * options; bun:test takes them as methods. At most one of the two is ever
 * set (the parser rejects combined semantic tags), so the method chain cannot
 * silently invent a precedence the other runner disagrees with. The runners'
 * focus mechanisms (only: / test.only) are never used — @only is rejected
 * instead (see runFeature), because focus behaves three different ways on the
 * three runtimes.
 * @param {string} title
 * @param {{ skip?: boolean | string, todo?: boolean | string }} opts
 * @param {() => (void | Promise<void>)} fn
 */
declare function registerTest(title: string, opts: {
    skip?: boolean | string;
    todo?: boolean | string;
}, fn: () => (void | Promise<void>)): void;
/**
 * The recorder behind runFeatures' `manifest` option: a written account of
 * what ran — every registered scenario as one `{file, title, status}` row —
 * so a downstream reader can notice what DIDN'T run. A feature file absent
 * from the runner is absent from every manifest, and that absence is
 * detectable by joining manifests against the feature-file tree; test results
 * alone can never show it. Rows are scenarios only (path + title is the whole
 * identity scheme — rename resolution is a reader's competence, not this
 * file's); guard tests have no feature-file identity and fail the run
 * loudly on their own channel, so they are not rows.
 *
 * Reporter-shaped, deliberately: it observes outcomes and writes bytes; it
 * never gates a test, never reads a previous manifest, never alters what
 * registers — the runner stays stateless.
 *
 * Determinism rules, so a committed manifest's bytes change only when results
 * change:
 *  - No timestamps, no durations — volatile fields churn git for nothing;
 *    dating comes from the commit that touches the file.
 *  - Rows sort by file, then title, then status (code-point order) and
 *    serialize as NDJSON with fixed key order; `file` is recorded RELATIVE to
 *    the manifest file's own directory and `\` normalizes to `/`, so the same
 *    run writes the same bytes on every platform, at every checkout path, and
 *    however the caller spelled the feature dir — an absolute `dir` argument
 *    must not leak machine paths into committed bytes.
 *  - @skip / unbound are recorded at REGISTRATION, never from body
 *    execution: those bodies run nowhere or inconsistently (the runtimes
 *    disagree about todo-mode bodies — node always executes them, bun only
 *    under --todo, Deno never). @todo records from EXECUTION since the
 *    inversion made its body run everywhere: 'todo' while the declared debt
 *    still fails, 'failed' when the tag has gone stale — a red run's
 *    account must explain the red (ratified 2026-08-03). Plain bound
 *    scenarios record passed or failed.
 *  - The file is written exactly ONCE, when every expected outcome has been
 *    recorded. A filtered (--test-name-pattern / -t / --filter), bailed, or
 *    crashed run never writes — a partial account must not overwrite a full
 *    one. A write failure (missing directory, missing Deno --allow-write) is
 *    loud: it throws from the last scenario's body — unless that scenario
 *    itself failed, in which case its own failure outranks the write failure
 *    (executeSteps' cleanup precedence), and the next full run stays loud.
 *  - The FIRST LINE is the in-band schema declaration (`{"run-manifest":1}`)
 *    — see MANIFEST_VERSION_LINE for the versioning rule. Zero rows write
 *    the declaration line alone (unreachable from the public path: an empty
 *    feature directory is refused before a recorder exists, and every
 *    parsed file carries at least one scenario).
 *  - A RE-INVOKED scenario body is refused loudly, the @only doctrine one
 *    level up. vitest's retry and repeats both re-run the same registered
 *    body, and they assign OPPOSITE verdicts to the same observed sequence
 *    (fail-then-pass is a pass under retry, a fail under repeats) — from
 *    inside the body the two modes are indistinguishable, so no recording
 *    rule can be honest in both. The second invocation throws a named error
 *    (failing the run on every runtime) and poisons the recorder: nothing
 *    further is written. A run without failures never triggers retry, so
 *    deterministic suites never see the refusal; bun's --rerun-each re-runs
 *    whole files (fresh recorder per run) and is naturally immune.
 * @param {string} manifestPath
 */
declare function createManifestWriter(manifestPath: string): {
    /**
     * Record a status known at registration time (@skip / @todo / unbound).
     * @param {string} file @param {string} title @param {gnt.ManifestStatus} status
     */
    static(file: string, title: string, status: gnt.ManifestStatus): void;
    /**
     * Wrap a scenario body: its resolution records a row (the failure still
     * propagates — recording never swallows it). A plain bound scenario maps
     * resolve → 'passed', throw → 'failed'. The @todo inversion passes its
     * own mapping: the INVERTED body resolving means the debt still fails
     * (row 'todo'), and it throwing means the tag went stale — the run is
     * red and the account must be able to explain it, so the row is
     * 'failed', never a green-looking declaration (ratified 2026-08-03,
     * owner queue). Both mappings are execution-recorded and deterministic:
     * @todo bodies run on every runtime since the inversion.
     * @param {string} file @param {string} title
     * @param {() => Promise<void>} fn
     * @param {{ ok: gnt.ManifestStatus, err: gnt.ManifestStatus }} [statuses]
     * @returns {() => Promise<void>}
     */
    wrap(file: string, title: string, fn: () => Promise<void>, statuses?: {
        ok: gnt.ManifestStatus;
        err: gnt.ManifestStatus;
    }): () => Promise<void>;
    /** Every registration has happened; write now if nothing is pending. */
    done(): void;
};
declare namespace gnt {
export type ManifestRecorder = ReturnType<typeof createManifestWriter>;
export type WipEntry = string | {
    feature: string;
    scenarios: string[];
};
/**
 * One `wip` allowlist entry: a feature basename (the whole feature is still
 * bootstrapping) or `{ feature, scenarios }` (only those scenarios are, named
 * by source title). A structured shape rather than a `"base::title"` string
 * because titles are free text — no delimiter is safe to split on.
 * @typedef {string | { feature: string, scenarios: string[] }} WipEntry
 */
/**
 * Discover and run every *.feature in `dir`, each against its OWN scoped
 * registry — one feature's step patterns can never match another feature's
 * steps, so there is no global step namespace to collide in.
 *
 * Guards registered alongside the scenarios:
 *  - every key in `definers` and every feature named in `wip` must match an
 *    existing feature file (a renamed feature can't silently strand its steps
 *    — or its allowlist entry);
 *  - within each feature, every step must match exactly one definition — no
 *    ambiguity, and (unless allowed by `wip`) no unbound steps, because
 *    unbound scenarios register as TODO, which node:test reports as PASSING.
 *    The failure message includes a paste-ready snippet per missing step.
 *    @skip'd scenarios are ratcheted too: skip means "don't run", never
 *    "don't bind";
 *  - `wip` itself is ratcheted: an entry whose feature (or scenario) has
 *    become fully bound FAILS until the entry is removed — an allowlist that
 *    could rot silently would hold the unbound-step ratchet open for nothing.
 *
 * `wip` entries come in two shapes. A feature basename holds the whole
 * feature open. `{ feature, scenarios }` holds open only the named scenarios
 * — by SOURCE title, so an outline's title covers every expanded row — and
 * keeps the full ratchet on the rest of the feature. Scenario wip means
 * "expected-unbound", never "skip": a listed scenario whose steps all happen
 * to be bound runs normally (and trips the staleness guard). The two shapes
 * are mutually exclusive per feature — a basename entry would silently
 * swallow a scenario list for the same feature, so that combination throws.
 *
 * One runFeatures call per test file, enforced: a second call in the same
 * test file registers a single failing test naming the fix and does nothing
 * else. See filesWithRunFeatures above for why (Deno silently swallows a
 * load-time throw once an earlier call has registered a test — a second call
 * is exactly where a bad definer or an unparseable feature would vanish).
 * Give each feature directory its own test file.
 *
 * Two things a run says on stderr (0.12.0). When a step fails, one line names
 * the feature file, the scenario, the step as written, its line and its role
 * — And, But and * resolved to the Given, When or Then they follow — just
 * before the failure propagates; what the step threw is rethrown untouched,
 * and the line is information only. And a name filter that runs no scenario
 * is red, per test file, on node, bun and Deno: this call registered a
 * runnable scenario and the file ended with none run. The runner's own
 * checks never count; a test that already failed outranks the refusal. On
 * node a skip pattern that leaves nothing to run is red too, and a second,
 * different --test-name-pattern is refused at load. Bound to vitest
 * (bindRunner), covered only with the reporter, per run. See the README for the lines'
 * exact text and the per-runtime limits.
 *
 * `manifest` (opt-in) names a file to receive the run manifest: one sorted
 * `{file, title, status}` NDJSON row per registered scenario (post-expansion —
 * outline rows land individually, exactly as they registered), written only
 * when the full run has been observed. See createManifestWriter for the
 * format and determinism rules. One manifest per runFeatures call — and since
 * the rule above is one call per test file, per feature directory. A second
 * call claiming a path this process already claimed is refused as a
 * registered failing test (see manifestClaims); calls in parallel processes
 * are out of any guard's sight — keep one path per feature directory.
 * Under Deno the write needs `--allow-write=<its directory>`.
 *
 * @param {string} dir directory containing .feature files
 * @param {Record<string, Definer<any>>} definers feature basename → step definer;
 *   annotate an entry `Definer<MyWorld>` to type its steps' world — the record
 *   stays `any` deliberately: each feature has its OWN world, and one type
 *   parameter here would collapse them all into one
 * @param {{ wip?: Iterable<WipEntry>, manifest?: string, only?: readonly string[], needs?: readonly NeedDeclaration[], everyNeedMet?: true }} [opts] features
 *   (or scenarios) still bootstrapping (TODO allowed); run-manifest output
 *   path; the feature basenames this call runs (a shard); `needs`: the host
 *   needs this folder's `@needs:<name>` tags name, each made by {@link need}
 *   (a scenario whose need this host lacks is not run and is recorded `unmet`;
 *   0.13.0); `everyNeedMet: true`: this host is declared to have every need,
 *   so a check that answers false is `error[host-lacks-need]` (0.13.0)
 * @param {typeof registerTest} [register] test-registration hook; supplied by
 *   bindRunner, defaults to the runtime's native runner
 */
export function runFeatures(dir: string, definers: Record<string, Definer<any>>, opts?: {
    wip?: Iterable<WipEntry>;
    manifest?: string;
    only?: readonly string[];
    /** The host needs that this folder's `@needs:<name>` tags name, each made by `need()` (0.13.0). */
    needs?: readonly NeedDeclaration[];
    /** Declares that this host has every need: a check that answers false is `error[host-lacks-need]` (0.13.0). */
    everyNeedMet?: true;
}, register?: typeof registerTest): void;
/**
 * A declaration of a host need, made by {@link need}. Opaque: pass it in the
 * option `needs` of `runFeatures` and read nothing from it. The string-literal
 * brand lets two copies of the package accept each other's declarations; at
 * run time the brand is the symbol `Symbol.for('gherkin-node-test.need')`.
 */
export type NeedDeclaration = {
    readonly __gherkinNodeTestNeed: 'gherkin-node-test/need';
};
/**
 * `need(name, explanation, check)`: one declaration of what a scenario needs of
 * a host. A scenario carries the tag `@needs:<name>`; the project declares the
 * need once for each feature directory and passes the declaration in `needs`.
 * Judged where it stands: the name (lowercase letters, digits and hyphens,
 * beginning with a letter), the explanation (a sentence of two or more words),
 * and the check, which is run once, at once, and must answer `true` or `false`
 * (a promise is not an answer). A fault is a refusal that names the line that
 * calls need().
 * @param name the need's name, as the tag spells it
 * @param explanation printed beside each scenario this host cannot run
 * @param check answers whether this host has the need; depends on the host only
 */
export function need(name: string, explanation: string, check: () => boolean): NeedDeclaration;

}
export = gnt;