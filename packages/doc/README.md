# @diso.io/doc

Docs sites for libraries. A site is a list of pages, drawn as a
[hype](../hype) app and routed by [groutcho](../groutcho/hype). A Markdown file
is one kind of page. The build also writes every page as an HTML file with its
content in it, and as Markdown with an index, so the site is read by people,
by crawlers and by programs.

```sh
npm install @diso.io/doc @diso.io/hype @diso.io/groutcho
```

## A site

A site is a title and its pages, in the order they are listed.

```ts
// src/site.ts
import type { Site } from "@diso.io/doc";

import guide from "../docs/guide.md";
import readme from "../README.md";
import playground from "./playground";

const site: Site = {
	title: "My library",
	description: "What the library is for, in a sentence or two.",
	links: [{ label: "GitHub", href: "https://github.com/me/my-library" }],
	pages: [
		{ path: "/", ...readme },
		{ path: "/guide", group: "Learn", ...guide },
		{ path: "/playground", group: "Learn", ...playground },
	],
};

export default site;
```

| | |
| --- | --- |
| `path` | Where the page is served, such as `/` or `/guide/install`. |
| `title` | The page's name in the navigation and the browser tab. |
| `group` | The heading the page is listed under. Pages without one come first. |
| `draw` | A function returning what the page shows: anything a hype template takes. |
| `headings` | The headings on the page, listed beside it. |
| `markdown` | The page as Markdown, served beside it for programs. |
| `load` | A function that fetches `draw`, `headings` and `markdown` the first time the page is opened, in place of giving them. |
| `wide` | Give the page the full width, with no navigation or headings beside it. |
| `unlisted` | Leave the page out of the navigation, for one the header links to. |

A Markdown file imported as a module gives `title` and `load`, so it is spread
into a page as above. A visitor downloads a Markdown page's content when they
open it, and never the content of pages they do not open.

## A folder of pages

`pages` lists a folder's files in the order and groups given, so a site with
many pages names each once.

```ts
import { pages, type Site } from "@diso.io/doc";

const site: Site = {
	title: "My library",
	pages: pages(import.meta.glob("../docs/*.md", { eager: true, import: "default" }), [
		{ pages: ["index"] },
		{ group: "Guide", pages: ["install", "theming"] },
	]),
};
```

A page is named by its file's name without the extension. `index` is served at
`/` and the rest at their names. A name with no file, and a file that is not
named, are both errors.

## A page that is not Markdown

Any page can be written as a module. `draw` returns a hype template, so the
page can hold elements, state and anything else the browser runs.

```ts
// src/playground.ts
import { html, signal } from "@diso.io/hype";

const count = signal(0);

export default {
	title: "Playground",
	draw: () => html`
		<h1>Playground</h1>
		<button @click=${() => count.value++}>clicked ${() => count.value} times</button>
	`,
};
```

A page that is large, or that few visitors open, can be fetched when it is
opened. Give `load` in place of `draw`, and have the module export what the
page shows:

```ts
{
	path: "/playground",
	title: "Playground",
	load: () => import("./playground").then((made) => made.default),
}
```

The page already on screen stays until the new one has arrived.

## The page that holds it

`docs(site)` defines the `<diso-docs>` element as the site: a header, the
navigation, the page for the current address, and the headings on that page.

```ts
// src/main.ts
import "@diso.io/doc/style.css";

import { docs } from "@diso.io/doc";

import site from "./site";

docs(site);
```

```html
<!-- index.html -->
<body>
	<diso-docs></diso-docs>
	<script type="module" src="/src/main.ts"></script>
</body>
```

A link to another page of the site, written anywhere inside it, goes there
without loading the page again. An address with no page shows a "Not found"
page; give the site its own by adding a page at `/404`.

The header has a search box. It finds pages and the headings inside them by
the words typed, and fetches its index the first time it is used. `/` puts the
cursor in it, Enter opens the first result and Escape clears it.

The look is `@diso.io/doc/style.css`. Change it by setting the `--docs-*`
values on `:root`, or by writing rules after it. The site is drawn directly in
the page, with no shadow root, so the page's own CSS applies to everything.

## The build

The Vite plugin reads Markdown files as pages and writes the site's files.

```ts
// vite.config.ts
import docs from "@diso.io/doc/vite";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [docs({ site: "src/site.ts" })],
});
```

For TypeScript to know what a Markdown import and a stylesheet import are, add
the types:

```json
{ "compilerOptions": { "types": ["vite/client", "@diso.io/doc/markdown"] } }
```

| Option | |
| --- | --- |
| `site` | The module whose default export is the site, from the project root. |
| `markdown` | A function given the [markdown-it](https://github.com/markdown-it/markdown-it) reader, to change how Markdown is read: drawing a kind of fenced block, for example. |
| `link` | A function given a link as written and the file it is in, returning where it goes on the site. |

In a Markdown page:

- The first top-level heading is the page's title.
- Each heading gets the `id` GitHub would give it, so a `#fragment` link that
  works on GitHub works on the site.
- A link to another Markdown file goes to that page: `guide.md` becomes
  `guide`, and `index.md` or `README.md` becomes its folder. This is right when
  pages are served where their files are. When they are not, give `link`.
- An image beside the file is served by the build.

A fenced block can become a live element: have `markdown` write a custom
element for it, and define that element with hype. It is drawn when the site is
built and comes alive in the page. `readMarkdown` and `slug`, from
`@diso.io/doc/vite`, are there for a site's own tests.

## What the build writes

For a site with pages at `/` and `/guide`:

```
dist/
  index.html     the page at /, with its content in it
  guide.html     the page at /guide
  404.html       the page for unknown addresses
  index.md       the page at / as Markdown
  guide.md
  llms.txt       the site's title, description and pages, linked as Markdown
  search.json    the text of every page, by heading, for the search box
```

- **For people and crawlers**, each HTML file holds the page's whole content,
  so it reads before any script runs and without one. When the script loads,
  the site draws over it and is an app from then on.
- **For programs**, each page that has Markdown is served as Markdown at its
  path with `.md` on the end, and [`/llms.txt`](https://llmstxt.org/) lists
  them. Each HTML file links to both.

A host that serves `guide.html` at `/guide` needs nothing more. Cloudflare
Workers static assets and GitHub Pages both do.

## What it does not do yet

- Docs for more than one version of a library.
- An API reference made from the comments in the code.
- Highlight code.
