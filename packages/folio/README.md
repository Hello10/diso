# @diso.io/folio

Portfolio sites. A portfolio is a list of projects, each written as sheets:
pages of a fixed size, drawn on screen as a [hype](../hype) app and printed
from the same markup as a PDF. What a reviewer reads in the PDF is what a
visitor sees on the site, and the site can hold what paper cannot: video, and
live elements.

It is built the way [doc](../doc) builds a docs site: Markdown files are
imported as pages, and the build writes every page as HTML with its content
in it.

```sh
npm install @diso.io/folio @diso.io/hype @diso.io/groutcho playwright-core
```

## A portfolio

```ts
// src/portfolio.ts
import type { Portfolio } from "@diso.io/folio";

import closing from "../projects/closing.md";
import motion from "../projects/motion.md";

const portfolio: Portfolio = {
	title: "Portfolio",
	author: "Ada Lovelace",
	description: "The question the work asks, in a sentence.",
	links: [{ label: "Site", href: "https://example.com" }],
	projects: [
		{ path: "/motion", ...motion, summary: "A motion system.", year: "2025", role: "Design" },
		{ path: "/closing", ...closing, unlisted: true },
	],
};

export default portfolio;
```

| | |
| --- | --- |
| `title`, `author`, `description`, `links` | What the cover shows. |
| `projects` | The projects, in the order they are shown and printed. |
| `sheet` | The printed size, `{ width, height }` as CSS lengths. Landscape US Letter unless given. |
| `contents` | `false` leaves the contents sheet out of the PDF. The cover lists the projects either way. |
| `pdf` | The PDF's file name. `portfolio.pdf` unless given. |

A project is a `path`, a `title`, and what it shows: `draw`, or `load` to fetch
it when it is first opened. `summary`, `year`, `role` and `cover` describe it
in the contents, and each of its sheets is headed with its number, title,
year and role. An `unlisted` project, such as a closing page, is printed but
not numbered, listed or put in the header.

## A project in Markdown

A Markdown file imported as a module gives `title` and `load`. Its first
heading is the title. A rule, `---`, starts a new sheet. On each sheet the
words go together and the pictures beside them:

```md
# Motion system

## Problem

What it was for.

![Hero frame](./images/hero.jpg "The caption, from the picture's title.")

---

## Process

<!-- sheet: grid -->

How it was made.

![One](./images/one.jpg) ![Two](./images/two.jpg) ![Three](./images/three.jpg)
```

A paragraph of pictures is one figure, the pictures side by side. An HTML
block that is a `<video>`, `<iframe>`, `<figure>`, `<svg>` or a custom element
is laid out as a picture, so a live element sits on a sheet like an image.
`class="folio-screen-only"` and `class="folio-print-only"` show something in
only one of them: a video on screen, its poster on paper.

| Layout | |
| --- | --- |
| `split` | Words beside pictures. What a sheet with both is unless it says. |
| `split-right` | Pictures beside words. |
| `grid` | Words above, pictures in a row below. |
| `text` | Words only, in two columns. What a sheet with no pictures is. |
| `full` | One picture to the edges, with any words over its foot. What a sheet with no words is. |

Every size on a sheet is measured against the sheet's width, so a sheet on a
screen is the printed page at another size. On a small screen sheets stop
being pages and flow.

## The page that holds it

```ts
// src/main.ts
import "@diso.io/folio/style.css";
import { folio } from "@diso.io/folio";
import portfolio from "./portfolio";

folio(portfolio);
```

```html
<body>
	<diso-folio></diso-folio>
	<script type="module" src="/src/main.ts"></script>
</body>
```

`/` shows the cover and the contents, each project's path its sheets, and
`/print` every sheet in order. The header links each project and the PDF. The
look is set with `--folio-*` values on `:root`.

## The build

```ts
// vite.config.ts
import folio from "@diso.io/folio/vite";

export default defineConfig({
	plugins: [folio({ portfolio: "src/portfolio.ts", pdf: { maxPages: 20, maxBytes: 20_000_000 } })],
});
```

The build writes each page as HTML with its content in it, then opens
`/print` in a headless browser and prints it, one sheet a page, to the PDF.
It fails when the PDF has more pages or bytes than `pdf` allows. It prints
with Playwright's Chromium, then Google Chrome, or the browser at
`FOLIO_CHROME`. `pdf: false` leaves the PDF out.

For TypeScript to know what a Markdown import is, add
`"@diso.io/folio/markdown"` to `compilerOptions.types`.
