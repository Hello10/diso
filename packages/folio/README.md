# @diso.io/folio

Portfolio sites. A portfolio is a list of projects, each drawn as sheets:
pages of a fixed size, made with [hype](../hype) components, shown on screen
as an app and printed from the same markup as a PDF. What a reviewer reads in
the PDF is what a visitor sees on the site, and the site can hold what paper
cannot: video, and live elements.

It is built the way [doc](../doc) builds a docs site: the build writes every
page as HTML with its content in it.

**[See the example](../../apps/diso.io/examples/folio): a whole portfolio, running, with its code.**

```sh
npm install @diso.io/folio @diso.io/hype @diso.io/groutcho playwright-core
```

## A portfolio

```ts
// src/portfolio.ts
import type { Portfolio } from "@diso.io/folio";

import closing from "../projects/closing";
import motion from "../projects/motion";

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
| `title`, `author`, `description`, `links` | What the cover shows. The header shows the title, with the author under it. |
| `logo` | A small mark beside the title in the header: `{ src, alt, href }`, such as a studio's logo linked to its site. None unless given, and not printed. |
| `projects` | The projects, in the order they are shown and printed. |
| `theme` | How the pages look: type, colour, sizes, and the printed sheet. See [Theme](#theme). |
| `chrome` | What surrounds the pages on screen: navigation, how they are moved through, header and footer. See [Chrome](#chrome). |
| `base` | Where the portfolio is served when that is not the root of its site, such as `/work`. In a Vite project, `import.meta.env.BASE_URL`. |
| `contents` | `false` leaves the contents sheet out of the PDF. The cover lists the projects either way. |
| `pdf` | The PDF's file name. `portfolio.pdf` unless given. |

A project is a `path`, a `title`, and what it shows: `draw`, or `load` to fetch
it when it is first opened. `summary`, `year`, `role` and `cover` describe it
in the contents, the cover has its `summary` under its title, and each of its
sheets is headed with its number, title, year and role. An `unlisted` project, such as a closing page, is printed but
not numbered, listed or put in the header.

## A project

A project is a module that gives its `title` and draws its sheets.

```ts
// projects/motion.ts
import { figure, sheet } from "@diso.io/folio";
import { html } from "@diso.io/hype";

import hero from "./images/hero.jpg";
import one from "./images/one.jpg";
import two from "./images/two.jpg";

export default {
	title: "Motion system",
	draw: (title: string) => [
		sheet({
			words: html`<h1>${title}</h1><h2>Problem</h2><p>What it was for.</p>`,
			media: [figure({ src: hero, alt: "Hero frame" }, "The caption.")],
		}),
		sheet({
			layout: "grid",
			words: html`<h2>Process</h2><p>How it was made.</p>`,
			media: [figure(one), figure(two), html`<my-piece></my-piece>`],
		}),
	],
};
```

`sheet` takes the sheet's `words`, its `media`, and a `layout`. Each thing in
`media` is given its own room: a `figure`, a `<video>`, or a live element
defined with hype. `figure` takes a picture or several, set side by side, and
a caption. `class="folio-screen-only"` and `class="folio-print-only"` show
something in only one of them: a video on screen, its poster on paper.

[Pages](#pages) has the starters, which are shorter to write for the common
layouts, and `page` for a sheet of its own shape.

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

`/` shows the whole portfolio as one long page, as its PDF is: the cover,
then every project's sheets in order. Each project's path opens that long
page at the project, and `/print` is what the PDF is printed from. The navigation scrolls
to each project and marks the one being read, and the PDF's button is always
there.

## Making it yours

A portfolio is personal, so what it looks like is set in three places, each
on its own. None depends on another, and each can be left alone.

| | Sets | Where |
| --- | --- | --- |
| [Pages](#pages) | What is on a page and how it is laid out. | Each project's `draw`. |
| [Theme](#theme) | Type, colour, sizes, spacing, the sheet. | `portfolio.theme`. |
| [Chrome](#chrome) | Navigation, scrolling, sections, header, footer. | `portfolio.chrome`. |

[The example portfolio](../../apps/diso.io/examples/folio) uses all three: one of each starter, a
page drawn freely, a serif theme on A4, and a side navigation over one long
scroll. Its page shows it running beside each of its files.

### Pages

There are three ways to make a page, from least work to most freedom.

**Starters** are the common layouts, each one function that takes what goes
on the page.

```ts
import { figure, starters } from "@diso.io/folio";

draw: (title: string) => [
	starters.title({ kicker: "2025", heading: title, body: "What it was." }),
	starters.split({ heading: "Problem", body: "Why.", media: [figure(hero)], share: "1/2" }),
	starters.quote({ quote: "What a venue told us.", by: "A stage manager" }),
	starters.compare({ heading: "Iteration", before: v1, after: v2 }),
];
```

| Starter | |
| --- | --- |
| `title` | A project's opening page: its title large, a line under it. |
| `split` | Words beside pictures. `side` is where the words are, `share` their width: `1/4`, `1/3`, `1/2` or `2/3`. |
| `grid` | Words above, pictures below in `columns`. |
| `text` | Words alone, in 1, 2 or 3 `columns`. |
| `full` | One `picture` to the edges, words over its foot. |
| `quote` | A sentence alone on the page, and who said it. |
| `compare` | Two pictures side by side, labelled. "Before" and "After" unless `labels` says. |
| `gallery` | Pictures alone, in `columns`. |

Each takes `kicker`, `heading` and `body` for its words. `body` is a
paragraph as text, or a hype template for anything more.

**`sheet`** is what the starters are made of. It takes any markup for
`words`, and `set` gives a page its own values: `set: { margin: "8cqw" }`
sets `--folio-margin` for that page alone.

**`page`** is a sheet with nothing decided: it holds what it is given, laid
out by the page's own CSS. `bleed` takes the margin away.

```ts
import { page } from "@diso.io/folio";

page(html`<div class="poster"><h1>Loud</h1></div>`, { bleed: true, name: "poster" });
```

```css
[data-layout="poster"] .poster { display: grid; place-items: center; height: 100%; }
[data-layout="poster"] h1 { font-size: 14cqw; }
```

Sizes in `cqw` are measured against the sheet's width, so the page prints as
it shows.

### Theme

```ts
theme: {
	fonts: { body: '"Source Serif 4", serif', display: '"Canela", serif' },
	colors: { paper: "#f9f5ee", desk: "#e9e2d4", accent: "#b4532a" },
	scale: { base: "1.5cqw", h1: "5em" },
	margin: "5.5cqw",
	sheet: { width: "297mm", height: "210mm" },
}
```

| | |
| --- | --- |
| `fonts` | `body`, `display` (headings), `mono`. |
| `colors` | `text`, `quiet` (captions, running lines), `paper` (a sheet), `desk` (behind the sheets), `accent`, `line`. |
| `scale` | `base`, the size of words against the sheet's width, then `h1`, `h2`, `h3` and `caption` against `base`. |
| `margin`, `gap` | The margin inside a sheet, and the room between its words and pictures. |
| `sheet` | The printed size, `{ width, height }` as CSS lengths. Landscape US Letter unless given. |

Folio's own values are plain on purpose: a system font, black on white, a
grey accent. A portfolio that wants a look says so here.

Each value is a CSS value, set as a `--folio-*` variable, so a stylesheet
can set the same variables instead, and a page can set its own with `set`.
Fonts are loaded by the app, with `@font-face` or a link in `index.html`.

### Chrome

```ts
chrome: {
	nav: "side",
	flow: "paged",
	footer: ({ portfolio }) => html`<p>© ${portfolio.author}</p>`,
	running: { right: ({ number }) => `No. ${number}` },
}
```

| | |
| --- | --- |
| `nav` | Where the projects are listed. `side`, the default, is down the left of a wide window and across the top of a narrow one. `top` is across the top at any width. `none` lists none. The PDF's button is in all three. |
| `flow` | `scroll` lays the sheets down the page. `paged` shows one at a time, fitted to the window, turned with the arrow keys, the space bar or a scroll. |
| `sections` | `single`, the default, puts every project on one page, so the whole portfolio is one long scroll, as its PDF is. The navigation scrolls within it and marks the project being read. `routes` gives each project its own address. |
| `header` | A function that draws the header in place of the one built in, or `false` for none. It is given the portfolio, the listed projects, the project shown, and the PDF's address. |
| `footer` | A function that draws a footer under the sheets. |
| `divider` | Between one project and the next on the long page, a line that says another has begun: its number, title, year and role. A function draws something else, and `false` leaves it out. It is not printed. |
| `turn` | `false` leaves out the links to the project before and after. |
| `navSwitch` | `false` leaves out the button that moves the projects between the side and the top. With it a reader with a wide window chooses, starting from `nav`, and the choice is remembered in their browser. There is none in a narrow window or with `nav: "none"`. |
| `zoom` | `false` leaves out the zoom. With it a reader shows the sheets larger than the window they start fitted to, in steps up to 300%, from the header's buttons or with `+`, `-` and `0`, and drags a larger sheet to move over it. On a small screen, where a sheet flows, there is none. |
| `running` | The small line at the head of each sheet and the page number in print. `left` and `right` give its two ends, `pageNumbers: false` leaves the numbers out, and `false` leaves out both. |

None of the chrome is printed but the running line, which is part of each
sheet.

## The build

```ts
// vite.config.ts
import folio from "@diso.io/folio/vite";

export default defineConfig({
	plugins: [folio({ portfolio: "src/portfolio.ts" })],
});
```

The build writes each page as HTML with its content in it, then opens
`/print` in a headless browser and prints it, one sheet a page, to the PDF,
and says how many pages and megabytes it came to. It prints with the browser
at `FOLIO_CHROME` when that is set, then Playwright's Chromium, then Google
Chrome. `pdf: { executablePath }` names another, and `pdf: false` leaves the
PDF out.

While developing there is no built PDF, so the dev server prints one when
the PDF's link is followed, from the pages as they are then. It takes a few
seconds.

`printPdf` from `@diso.io/folio/pdf` is what both use. It prints a built
site from its folder, or a running one from its address.

```ts
import { printPdf } from "@diso.io/folio/pdf";

const { pages, bytes } = await printPdf({ dir: "dist", out: "dist/portfolio.pdf" });
```
