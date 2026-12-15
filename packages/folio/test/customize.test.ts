import { html, renderToString } from "@diso.io/hype";
import { describe, expect, it } from "vite-plus/test";

import {
	page,
	type Portfolio,
	renderPages,
	starters,
	themeStyle,
} from "../src/index";

const draw = (value: unknown): string => renderToString(value);

describe("themeStyle", () => {
	it("sets only what a theme gives, as the variables the stylesheet reads", () => {
		expect(
			themeStyle({
				fonts: { display: "Canela" },
				colors: { paper: "#fff8ee" },
				scale: { h1: "5em" },
				margin: "6cqw",
			}),
		).toBe(
			"--folio-display: Canela; --folio-paper: #fff8ee; --folio-h1: 5em; --folio-margin: 6cqw;",
		);
		expect(themeStyle()).toBe("");
	});
});

describe("starters", () => {
	it("gives the words of a split their share of the width", () => {
		const markup = draw(
			starters.split({
				heading: "Problem",
				body: "Why.",
				media: ["x"],
				share: "1/2",
				side: "right",
			}),
		);
		expect(markup).toContain('data-layout="split-right"');
		expect(markup).toContain("--folio-words: 1fr; --folio-pictures: 1fr;");
		expect(markup).toContain("<h2>Problem</h2>");
		expect(markup).toContain("<p>Why.</p>");
	});

	it("heads a title page with the project's title", () => {
		const markup = draw(starters.title({ kicker: "2025", heading: "Jump" }));
		expect(markup).toContain('data-layout="title"');
		expect(markup).toContain('<p class="folio-kicker">2025</p>');
		expect(markup).toContain("<h1>Jump</h1>");
	});

	it("labels the two pictures of a comparison", () => {
		const markup = draw(
			starters.compare({ before: "/a.png", after: "/b.png" }),
		);
		expect(markup).toContain("<figcaption>Before</figcaption>");
		expect(markup).toContain("<figcaption>After</figcaption>");
		expect(markup).toContain("--folio-columns: 2;");
	});

	it("keeps a grid to the columns asked for", () => {
		expect(draw(starters.gallery({ media: ["a", "b"], columns: 4 }))).toContain(
			"--folio-columns: 4;",
		);
	});
});

describe("page", () => {
	it("is a sheet with what it is given, to the edges with bleed", () => {
		const markup = draw(
			page(html`<div class="mine"></div>`, { bleed: true, name: "poster" }),
		);
		expect(markup).toContain('class="folio-sheet folio-bleed"');
		expect(markup).toContain('data-layout="poster"');
		expect(markup).toContain('<div class="mine"></div>');
	});
});

describe("chrome", async () => {
	const base: Portfolio = {
		title: "Work",
		author: "Ada",
		projects: [
			{
				path: "/one",
				title: "One",
				year: "2025",
				draw: () => starters.text({ body: "First." }),
			},
			{
				path: "/two",
				title: "Two",
				draw: () => starters.text({ body: "Second." }),
			},
		],
	};
	const at = async (portfolio: Portfolio, path: string): Promise<string> =>
		(await renderPages(portfolio)).find((each) => each.path === path)?.html ??
		"";

	it("names what it asks for, for the stylesheet", async () => {
		const markup = await at(
			{ ...base, chrome: { nav: "side", flow: "paged" } },
			"/one",
		);
		expect(markup).toContain(
			"folio-nav-side folio-flow-paged folio-sections-single",
		);
	});

	it("sets the theme where the sheets are", async () => {
		const markup = await at(
			{ ...base, theme: { colors: { accent: "red" } } },
			"/",
		);
		expect(markup).toContain("--folio-accent: red;");
	});

	it("puts every project on the start page when there is a single section", async () => {
		const markup = await at({ ...base, chrome: { sections: "single" } }, "/");
		expect(markup).toContain("First.");
		expect(markup).toContain("Second.");
		expect(markup).toContain('href="/#two"');
		expect(markup).toContain('id="two"');
	});

	it("draws a header and footer of the portfolio's own", async () => {
		const markup = await at(
			{
				...base,
				chrome: {
					header: ({ projects }) =>
						html`<p class="mine">${projects.length} projects</p>`,
					footer: ({ project }) => html`<p>End of ${project?.title}</p>`,
				},
			},
			"/one",
		);
		expect(markup).toContain('<p class="mine">2 projects</p>');
		expect(markup).not.toContain('class="folio-header"');
		expect(markup).toContain("End of One");
	});

	it("lists no projects in the header with no navigation", async () => {
		const markup = await at({ ...base, chrome: { nav: "none" } }, "/one");
		expect(markup).toContain('class="folio-pdf"');
		expect(markup).not.toContain("aria-current");
	});

	it("puts a button that moves the projects, or leaves it out", async () => {
		const moved = await at(base, "/one");
		expect(moved).toContain('class="folio-nav-switch"');
		expect(moved).toContain('data-to="top"');

		const fixed = await at({ ...base, chrome: { navSwitch: false } }, "/one");
		expect(fixed).not.toContain('class="folio-nav-switch"');

		const none = await at({ ...base, chrome: { nav: "none" } }, "/one");
		expect(none).not.toContain('class="folio-nav-switch"');
	});

	it("puts a zoom beside the PDF's button, or leaves it out", async () => {
		const zoomed = await at(base, "/one");
		expect(zoomed).toContain('class="folio-zoom"');
		expect(zoomed).toContain("100%");
		expect(zoomed).not.toContain("folio-zoomed");

		const fixed = await at({ ...base, chrome: { zoom: false } }, "/one");
		expect(fixed).not.toContain('class="folio-zoom"');
		expect(fixed).toContain('class="folio-pdf"');
	});

	it("takes the running line's two ends, or leaves it out", async () => {
		const lined = await at(
			{
				...base,
				chrome: {
					running: {
						left: ({ project }) => project.title,
						right: ({ number }) => `No. ${number}`,
					},
				},
			},
			"/one",
		);
		expect(lined).toContain("--folio-running-left: &quot;One&quot;");
		expect(lined).toContain("--folio-running-right: &quot;No. 01&quot;");
		const bare = await at({ ...base, chrome: { running: false } }, "/print");
		expect(bare).toContain("folio-no-running folio-no-numbers folio-printing");
		expect(bare).not.toContain("--folio-running-left");
	});
});

describe("base", () => {
	it("puts every address under where the portfolio is served", async () => {
		const pages = await renderPages({
			title: "Work",
			author: "Ada",
			base: "/work/",
			projects: [
				{
					path: "/one",
					title: "One",
					draw: () => starters.text({ body: "First." }),
				},
				{
					path: "/two",
					title: "Two",
					draw: () => starters.text({ body: "Second." }),
				},
			],
		});
		const one = pages.find((each) => each.path === "/one")?.html ?? "";
		expect(one).toContain("First.");
		expect(one).toContain('href="/work/"');
		expect(one).toContain('href="/work/#two"');
		expect(one).toContain('href="/work/portfolio.pdf"');
		expect(one).not.toContain('href="/two"');
	});
});

describe("divider", () => {
	const base: Portfolio = {
		title: "Work",
		author: "Ada",
		projects: [
			{
				path: "/one",
				title: "One",
				year: "2025",
				role: "Design",
				draw: () => starters.text({ body: "First." }),
			},
			{
				path: "/end",
				title: "End",
				unlisted: true,
				draw: () => starters.text({ body: "Last." }),
			},
		],
	};
	const start = async (portfolio: Portfolio): Promise<string> =>
		(await renderPages(portfolio)).find((each) => each.path === "/")?.html ??
		"";

	it("says where a listed project begins on the long page", async () => {
		const markup = await start(base);
		expect(markup).toContain('<span class="folio-divider-title">One</span>');
		expect(markup).toContain("2025 · Design");
		expect(markup.match(/class="folio-divider"/g)?.length).toBe(1);
	});

	it("is the chrome's to draw, or to leave out", async () => {
		const own = await start({
			...base,
			chrome: {
				divider: ({ number, project }) => `Part ${number}: ${project.title}`,
			},
		});
		expect(own).toContain("Part 01: One");
		expect(await start({ ...base, chrome: { divider: false } })).not.toContain(
			"folio-divider",
		);
	});
});
