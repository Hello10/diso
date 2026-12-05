# diso.io

Docs site for the `@diso.io/*` libraries, built with
[`@diso.io/doc`](../../packages/doc). Every page is a package's own README;
`src/site.ts` lists them, and `src/home.md` is the page at `/`.

```bash
pnpm --filter diso-io dev      # or: pnpm site   (from the repo root)
pnpm --filter diso-io build
```

The build writes each page to `dist/` as HTML with its content in it, as
Markdown, and an `llms.txt` that lists them. Links between READMEs are turned
into site paths by `link` in `vite.config.ts`.
