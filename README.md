# diso

Distributed social tools for a federated web — art, music, and personal sites.
Built by [Hello10](https://hello10.com).

> **Status: work in progress.** APIs and packages are settling; published
> versions are betas. The sites at [diso.io](https://diso.io) and diso.mu are
> under construction.

## What's here

This is the `@hello10/diso` monorepo. Libraries publish under the **`@diso.io`**
npm scope; each package family has its own README with full docs.

| Package | What |
| --- | --- |
| [`groutcho`](packages/groutcho) | Declarative routing — `@diso.io/groutcho` for hype, over a framework-agnostic URLPattern core (`-core`) that also has Lit and React bindings (`-lit`, `-react`) |
| [`bark`](packages/bark) | Unified observability — logs, timing, and errors as correlated records across browser and Cloudflare Workers (`@diso.io/bark`) |
| [`hype`](packages/hype) | Signals, `html` templates and custom elements that draw in the page or to a string (`@diso.io/hype`) |
| [`doc`](packages/doc) | Docs sites: a list of pages drawn as a hype app, with Markdown pages, static markup for crawlers and Markdown for programs (`@diso.io/doc`) |
| [`folio`](packages/folio) | Portfolio sites: projects drawn as sheets with hype components, shown as an app and printed from the same source as a PDF (`@diso.io/folio`) |

| App | What |
| --- | --- |
| [`apps/diso.io`](apps/diso.io) | Docs site for the `@diso.io/*` libraries — each package's README is a page (`diso.io/hype`, `diso.io/bark`); built with `@diso.io/doc` |
| [`apps/diso.mu`](apps/diso.mu) | Placeholder |

## Develop

```sh
curl -fsSL https://vite.plus | bash   # once per machine; then `vp env on`
vp install          # also installs the pre-commit hook (vp staged)
vp run build        # turbo: all packages (vp pack -> ESM + .d.ts), cached
vp run test         # turbo: all test suites (vp test), cached
vp check            # format, lint, and type checks
vp check --fix
vp run site         # run the diso.io docs site locally
vp run watch        # rebuild the packages as they change
vp run verify       # build + test + check (the release gate)
```

Run `vp run build` once on a fresh clone before `vp check` or committing: the
groutcho packages resolve `@diso.io/groutcho-core` through its `dist`, so type
checking (and the pre-commit hook) fails until it exists.

Stack: pnpm workspaces · [Turborepo](https://turborepo.dev) task graph/caching ·
TypeScript (strict) · [Vite+](https://viteplus.dev) (tsdown pack, Vitest, Oxlint, Oxfmt).
Node and pnpm are pinned in `devEngines` in `package.json` and managed by the
global `vp` CLI ([docs](https://viteplus.dev/guide/env)). Shared configs come
from [`hello10/configs`](https://github.com/hello10/configs):
`@hello10/config-typescript` and `@hello10/config-vite-plus` (lint, format,
staged); `pack` and `test` live in each package's `vite.config.ts`.

## Release

Libraries version and publish together per family via **pnpm** (which rewrites
`workspace:*` deps — don't publish with plain npm):

```bash
pnpm version:beta    # bump prerelease across packages
pnpm publish:beta    # verify (build + typecheck + lint + test), publish @beta, then tag:latest
pnpm publish:stable  # verify, publish @latest (stable)
pnpm tag:latest      # point @latest at each package's current version
```

Until 1.0.0 every release is a beta, so `publish:beta` moves `latest` as well
as `beta`: both name the newest version of every package, and a plain
`npm install @diso.io/<pkg>` gets it. From 1.0.0 on, take `tag:latest` out of
`publish:beta`. `publish:stable` moves `latest`, and betas are then opt-in:
`npm install @diso.io/<pkg>@beta`.
