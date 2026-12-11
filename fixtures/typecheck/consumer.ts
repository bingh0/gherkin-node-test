// Compile-time consumer: pins that BOTH entry points type-check as a strict
// TypeScript consumer sees them — `skipLibCheck: false`, so errors inside the
// shipped .d.ts files fail here instead of in a user's build. (The regression
// class this exists for: vitest.d.ts once annotated with `StepRegistry` as a
// type, which an `export =` module only exports as a value.) Run via
// `npm run typecheck`; the CI vitest lane runs it too. Never executed.
import {
  bindRunner, GherkinSyntaxError, lintFeature, need, parseFeature, StepRegistry,
  runFeatures, type DataTable, type Definer, type ManifestStatus, type NeedDeclaration, type ParsedFeature, type Registry, type StepFn,
} from 'gherkin-node-test';
import * as vitestEntry from 'gherkin-node-test/vitest';
import Reporter from 'gherkin-node-test/vitest/reporter';

export function typecheckMainEntry(): void {
  const parsed = parseFeature('Feature: F\nScenario: s\n  Given a\n  Then b\n', 'f.feature');
  const outline = parsed.outlines[0];
  // 0.6.0 OutlineMeta surface:
  const cols: string[] = outline ? outline.header : [];
  const refs: string[] = outline ? outline.placeholders : [];
  const headerLine: number = outline ? outline.headerLine : 0;
  void cols; void refs; void headerLine;

  for (const f of lintFeature('Feature: F\n', 'f.feature')) {
    // 0.6.0 rule names are part of the LintFinding union:
    if (f.rule === 'duplicate-title' || f.rule === 'unused-column') void f.severity;
  }

  // 0.13.0: a refused character, as the parser raises it and as the lint reports it.
  try {
    parseFeature('Feature: F\u200B\n', 'f.feature');
  } catch (e) {
    if (e instanceof GherkinSyntaxError && e.rule === 'invisible-character') {
      const column: number | undefined = e.column;
      const codePoint: number | undefined = e.codePoint;
      void column; void codePoint;
    }
  }
  for (const f of lintFeature('Feature: F\u200B\n', 'f.feature')) if (f.rule === 'invisible-character') void f.line;
  const found = new GherkinSyntaxError('f.feature:1: error[invisible-character]: x', 1, 'invisible-character', { column: 1, codePoint: 0x200B });
  void found;

  const reg = new StepRegistry();
  reg.define(/^a$/, (w) => { void w; });
  const bound = bindRunner((() => {}) as any);
  bound.runFeature(parsed, reg);
  // 0.8.0 run manifest through the bound surface (never executed — types only).
  bound.runFeatures('features', {}, { manifest: 'features/run-manifest.ndjson' });
  // 0.12.1 sharding: `only` through both entries, and the reporter class.
  bound.runFeatures('features', {}, { only: ['a', 'b'], wip: ['c'], manifest: 'm.ndjson' });
  vitestEntry.runFeatures('features', {}, { only: ['a'] });
  const reporter = new Reporter();
  reporter.onInit({});
}

// Typed worlds. W describes the world's ACCRETED shape (it is born {}), so
// fields stay optional — the generic proves keys are spelled consistently,
// never that a step has assigned them. All compile-time, consumer-side; the
// runtime guards owe nothing to any of this.
type CounterWorld = { count?: number; errors?: string[] };
export function typecheckTypedWorld(): void {
  const reg = new StepRegistry<CounterWorld>();
  reg.define(/^a counter at (\d+)$/, (w, n) => {
    if (typeof n === 'string') w.count = Number(n); // args are string | DataTable: coercion in view
    w.defer(() => { w.count = 0; });                // defer arrives typed, no cast
  });
  // @ts-expect-error — a misspelled world key is a compile error under a typed W
  reg.define(/^x$/, (w) => { w.cuont = 1; });
  // @ts-expect-error — step args arrive as string | DataTable, never pre-coerced number
  reg.define(/^y (\d+)$/, (w, n: number) => { void w; void n; });

  // Definer<W> is the annotation seam: it types a step module handed to
  // runFeatures, whose definers record stays Definer<any> (one world PER
  // FEATURE — a type param on runFeatures itself would collapse them).
  const definer: Definer<CounterWorld> = (r) => r.define(/^a$/, (w) => { void w.count; });
  const bound = bindRunner((() => {}) as any);
  bound.runFeatures('features', { counter: definer });
  // Registry<W> now comes from the main entry too, not just the vitest one.
  const alias: Registry<CounterWorld> = reg;
  void alias;
}

// A handler can declare what its sentence produces: captures as string, a
// table as DataTable, with no cast and no helper. The args list is inferred
// from the handler's own parameters, so a table declared as DataTable cannot
// be read as a string, and the existing union stays the default for a handler
// that declares nothing.
export function typecheckTableStep(): void {
  const reg = new StepRegistry<CounterWorld>();
  reg.define(/^a table$/, (w, table: DataTable) => { void w; void table.hashes(); });
  reg.define(/^a counter at (\d+) with$/, async (w, start: string, table: DataTable) => {
    w.count = Number(start) + table.raw().length;
  });
  reg.define(/^a counter at (\d+)$/, (w, start: string) => { w.count = Number(start); });
  reg.define(/^no arguments$/, () => {});
  reg.define(/^anything (\d+)$/, (w, ...rest) => { void w; void rest; });
  reg.define(/^unread (\d+)$/, (w, _n: unknown) => { void w; });
  // @ts-expect-error — a table declared as DataTable cannot be read as a string
  reg.define(/^a table$/, (w, table: DataTable) => { void w; table.toUpperCase(); });
  // @ts-expect-error — a capture declared as string cannot be read as a table
  reg.define(/^a counter at (\d+)$/, (w, start: string) => { void w; start.hashes(); });
  // @ts-expect-error — nothing arrives as a number, with or without a table
  reg.define(/^a counter at (\d+) with$/, (w, start: number, table: DataTable) => { void w; void start; void table; });
  // @ts-expect-error — a parameter typed narrower than what can arrive is still refused
  reg.define(/^a counter at (\d+)$/, (w, start: string | number) => { void w; void start; });
  // The same registry class backs the vitest entry:
  new vitestEntry.StepRegistry().define(/^a table$/, (w, table: DataTable) => { void w; void table.hashes(); });
}

export function typecheckVitestEntry(): void {
  const reg = new vitestEntry.StepRegistry();
  // 0.7.0 exported types: Registry/Definer spare consumers the
  // InstanceType<typeof StepRegistry> dance the export = shape forces.
  const definer: vitestEntry.Definer = (r: vitestEntry.Registry) => r.define(/^a$/, () => {});
  // 0.7.0 WipEntry union: basenames and scenario-scoped entries mix freely.
  const wip: vitestEntry.WipEntry[] = ['backlog', { feature: 'partial', scenarios: ['pending thing'] }];
  // 0.8.0 run manifest: the opt-in path types on both entry points.
  vitestEntry.runFeatures('features', { counter: definer }, { wip, manifest: 'features/run-manifest.ndjson' });
  vitestEntry.runFeature(vitestEntry.parseFeature('Feature: F\nScenario: s\n  Given a\n  Then b\n'), reg);
  void vitestEntry.lintFeature('Feature: F\n');
  // 0.13.0 host needs: the same declaration type from both entry points.
  const sandbox: vitestEntry.NeedDeclaration = vitestEntry.need('sandbox', 'These scenarios start a sandbox.', () => true);
  vitestEntry.runFeatures('features', {}, { needs: [sandbox], everyNeedMet: true });
}

export function typecheckHostNeeds(): void {
  // 0.13.0: a declaration is opaque; two copies of the package accept each other's.
  const declared: NeedDeclaration = need('sandbox', 'These scenarios start a sandbox.', () => false);
  bindRunner(() => {}).runFeatures('features', {}, { needs: [declared] });
  // @ts-expect-error everyNeedMet takes only true
  bindRunner(() => {}).runFeatures('features', {}, { needs: [declared], everyNeedMet: false });
  // @ts-expect-error a plain object is not a declaration
  bindRunner(() => {}).runFeatures('features', {}, { needs: [{ name: 'sandbox' }] });
  // @ts-expect-error the check answers a boolean
  need('sandbox', 'These scenarios start a sandbox.', () => 'yes');
  const rule: string = new GherkinSyntaxError('m', 1, 'near-miss-need-tag', undefined, { tag: '@need:x' }).rule;
  void rule;
  // The main entry's runFeatures takes the same options, and a status an unmet scenario is recorded with is part of the type.
  runFeatures('features', {}, { needs: [declared], everyNeedMet: true });
  const status: ManifestStatus = 'unmet';
  void status;
  // A lint finding can be this rule; a hand-built ParsedFeature needs no tagLines.
  for (const f of lintFeature('Feature: F\n')) if (f.rule === 'near-miss-need-tag') void f.severity;
  const built: ParsedFeature = { feature: 'F', featureLine: 1, background: [], scenarios: [], outlines: [], narrative: [], file: 'f.feature' };
  void built;
  // A register hook is told the reason of an unmet scenario's skip: a string as well as a boolean.
  runFeatures('features', {}, { needs: [declared] }, (_title, opts) => {
    const skip: boolean | string | undefined = opts.skip;
    const narrowed: string | true | undefined = skip === false ? undefined : skip;
    void narrowed;
    // @ts-expect-error opts.skip is no longer a bare boolean
    const onlyBoolean: boolean | undefined = opts.skip;
    void onlyBoolean;
  });
}

// Two shapes a consumer wrote against 0.12.0 that must keep compiling whatever
// happens to the typing of `define`: a subclass that overrides it with the
// non-generic signature, and a value typed as the registry's own `define`
// assigned a non-generic function.
export class LoggingRegistry<W = Record<string, any>> extends StepRegistry<W> {
  override define(pattern: RegExp | string, fn: StepFn<W>): this {
    return super.define(pattern, fn);
  }
}
export function typecheckDefineShapes(): void {
  const viaType: StepRegistry<CounterWorld>['define'] = function (this: any, pattern: RegExp | string, fn: StepFn<CounterWorld>) {
    void pattern; void fn;
    return this;
  };
  void viaType;
  void new LoggingRegistry<CounterWorld>().define(/^a$/, (w) => { void w.count; });
}
