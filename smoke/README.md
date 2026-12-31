# Smoke tests (CI, D109, D159)

One small file per runtime. Each loads the package, runs the one scenario of
`features/tiny.feature` and needs nothing else: CI runs it in a job that
installs only that runtime. It turns red if the package reaches for another
runtime. These files carry names no runtime's test discovery matches, so a
whole-suite run does not pick them up; each is run by its path:

- Node: `node --test smoke/node.smoke.js`
- Bun: `bun test ./smoke/bun.smoke.js` (no manifest is asked for, so no check)
- Deno: `deno test --allow-read --no-check smoke/deno.smoke.js`
- vitest: `npx vitest run --config smoke/vitest.config.mjs`
