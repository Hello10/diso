import { html } from "@diso.io/hype";
import { describe, expect, it } from "vite-plus/test";

import { pages, renderIndex, renderPages, renderSearch } from "../src/index";
import type { Site } from "../src/index";

// This file runs in Node with no DOM: writing a site's pages must not need one.

const h = html;

const site: Site = {
	title: "Lib",
	description: "A library.",
	links: [{ label: "GitHub", href: "https://github.com/x/lib" }],
	pages: [
		{ path: "/", title: "Lib", draw: () => h`<h1>Lib</h1><p>Start here.</p>` },
		{
			title: "Learn",
			pages: [
				{
					path: "/guide",
					title: "Guide",
					headings: [{ level: 2, text: "Install", id: "install" }],
					draw: () => h`<h1>Guide</h1><h2 id="install">Install</h2>`,
					markdown: "# Guide\n\n## Install\n",
				},
			],
		},
	],
};

describe("renderPages", async () => {
	const pages = await renderPages(site);
	const at = (path: string) => {
		const page = pages.find((each) => each.path === path);
		if (!page) throw new Error(`no page at ${path}`);
		return page;
	};

	it("has no DOM to lean on", () => {
		expect(typeof document).toBe("undefined");
	});

	it("writes every page and one for unknown addresses", () => {
		expect(pages.map((page) => page.path)).toEqual(["/", "/guide", "/404"]);
	});

	it("titles each page for the browser tab", () => {
		expect(at("/").title).toBe("Lib");
		expect(at("/guide").title).toBe("Guide · Lib");
		expect(at("/404").title).toBe("Not found · Lib");
	});

	it("writes the page's own content", () => {
		expect(at("/").html).toContain("<p>Start here.</p>");
		expect(at("/").html).not.toContain("Install");
		expect(at("/guide").html).toContain('<h2 id="install">Install</h2>');
		expect(at("/404").html).toContain("There is no page here.");
	});

	it("writes the navigation with the current page marked", () => {
		const guide = at("/guide").html;
		expect(guide).toContain("<h2>Learn</h2>");
		expect(guide).toMatch(
			/<a\s+href="\/guide"\s+aria-current="page"\s*>Guide<\/a/,
		);
		expect(guide).toMatch(/<a\s+href="\/"\s*>Lib<\/a/);
		expect(guide).toContain('href="https://github.com/x/lib"');
		expect(guide).not.toContain(">Not found</a");
	});

	it("lists the headings on the page", () => {
		expect(at("/guide").html).toContain('<a href="#install">Install</a>');
		expect(at("/").html).not.toContain("<h2>On this page</h2>");
	});

	it("links a page that has Markdown to it", () => {
		expect(at("/guide").html).toMatch(
			/<a href="\/guide\.md">This page as Markdown<\/a>/,
		);
		expect(at("/").html).not.toContain("This page as Markdown");
	});

	it("gives a wide page the full width", async () => {
		const [wide] = await renderPages({
			title: "Lib",
			pages: [{ path: "/", title: "Lib", wide: true, draw: () => h`<p>x</p>` }],
		});
		expect(wide?.html).toMatch(/<div\s+class="docs-body wide"\s*>/);
		expect(at("/").html).toMatch(/<div\s+class="docs-body"\s*>/);
	});

	it("leaves an unlisted page out of the navigation", async () => {
		const [start] = await renderPages({
			title: "Lib",
			pages: [
				{ path: "/", title: "Lib", draw: () => h`<p>x</p>` },
				{
					path: "/play",
					title: "Play",
					unlisted: true,
					draw: () => h`<p>y</p>`,
				},
			],
		});
		expect(start?.html).not.toContain('href="/play"');
	});

	it("leaves the element's own tag out", () => {
		expect(at("/").html).not.toContain("diso-docs");
	});
});

describe("a page's Markdown", () => {
	it("is served beside the page", async () => {
		const pages = await renderPages(site);
		expect(pages.find((page) => page.path === "/guide")?.markdown).toEqual({
			path: "/guide.md",
			text: "# Learn › Guide\n\n## Install\n",
		});
		expect(pages.find((page) => page.path === "/")?.markdown).toBeUndefined();
	});
});

describe("renderIndex", () => {
	it("lists the pages by group, as Markdown where a page has any", () => {
		expect(renderIndex(site)).toBe(
			[
				"# Lib",
				"",
				"> A library.",
				"",
				"## Docs",
				"",
				"- [Lib](/)",
				"",
				"## Learn",
				"",
				"- [Guide](/guide.md)",
				"",
			].join("\n"),
		);
	});
});

describe("a site of groups inside groups", async () => {
	const draw = () => h`<h1>x</h1>`;
	const nested: Site = {
		title: "Kit",
		pages: [
			{ path: "/", title: "Kit", draw },
			{
				title: "router",
				pages: [
					{ path: "/router", title: "Guide", draw },
					{
						path: "/router/reference",
						title: "Reference",
						draw,
						markdown: "# r",
					},
					{
						title: "Other frameworks",
						pages: [
							{
								title: "React",
								pages: [
									{ path: "/router/react", title: "Guide", draw },
									{ path: "/router/react/reference", title: "Reference", draw },
								],
							},
						],
					},
				],
			},
			{ title: "logs", pages: [{ path: "/logs", title: "Logs", draw }] },
		],
	};
	const rendered = await renderPages(nested);
	const at = (path: string) => rendered.find((each) => each.path === path);

	it("lists a group at the top as a heading and a group inside it as one that opens", () => {
		const markup = at("/router")?.html ?? "";
		expect(markup).toContain("<h2>router</h2>");
		expect(markup).toMatch(
			/<details\s*>\s*<summary\s*>\s*Other frameworks\s*<\/summary>/,
		);
		expect(markup).toMatch(/<details\s*>\s*<summary\s*>\s*React\s*<\/summary>/);
	});

	it("opens the groups the page being read is in", () => {
		const markup = at("/router/react/reference")?.html ?? "";
		expect(markup).toMatch(
			/<details\s+open\s*>\s*<summary\s*>\s*Other frameworks\s*<\/summary>/,
		);
		expect(markup).toMatch(
			/<details\s+open\s*>\s*<summary\s*>\s*React\s*<\/summary>/,
		);
	});

	it("names a page by its groups when another page has its title", () => {
		expect(at("/router/react/reference")?.title).toBe(
			"Reference · React · Other frameworks · router · Kit",
		);
		expect(at("/logs")?.title).toBe("Logs · Kit");
	});

	it("shows the groups a page is in above it, and heads its Markdown with them", () => {
		expect(at("/router/react/reference")?.html).toMatch(
			/<p class="docs-crumbs">\s*router › Other frameworks › React\s*<\/p>/,
		);
		expect(at("/")?.html).not.toContain("docs-crumbs");
		expect(at("/router/reference")?.markdown?.text).toBe(
			"# router › Reference",
		);
	});

	it("lists the pages by their top group in the index", () => {
		expect(renderIndex(nested)).toBe(
			[
				"# Kit",
				"",
				"## Docs",
				"",
				"- [Kit](/)",
				"",
				"## router",
				"",
				"- [Guide](/router)",
				"- [Reference](/router/reference.md)",
				"- [Other frameworks › React › Guide](/router/react)",
				"- [Other frameworks › React › Reference](/router/react/reference)",
				"",
				"## logs",
				"",
				"- [Logs](/logs)",
				"",
			].join("\n"),
		);
	});

	it("labels what search finds the same way", async () => {
		const entries = await renderSearch(nested);
		expect(entries.find((each) => each.path === "/router/react")?.page).toBe(
			"router › Other frameworks › React › Guide",
		);
		expect(entries.find((each) => each.path === "/logs")?.page).toBe("Logs");
	});
});

describe("pages", () => {
	const draw = () => h`<p>x</p>`;
	const files = {
		"../docs/index.md": { title: "Start", draw },
		"../docs/install.md": { title: "Install", draw },
	};

	it("lists a folder's pages in the order and groups given", () => {
		expect(
			pages(files, ["index", { title: "Guide", pages: ["install"] }]),
		).toEqual([
			{ path: "/", title: "Start", draw },
			{ title: "Guide", pages: [{ path: "/install", title: "Install", draw }] },
		]);
	});

	it("names a page in a folder by its path there, and serves it there", () => {
		const nested = {
			"../../docs/index.md": { title: "Start", draw },
			"../../docs/guide/index.md": { title: "Guide", draw },
			"../../docs/guide/install.md": { title: "Install", draw },
		};
		expect(
			pages(nested, [
				"index",
				{ title: "Guide", pages: ["guide/index", "guide/install"] },
			]),
		).toEqual([
			{ path: "/", title: "Start", draw },
			{
				title: "Guide",
				pages: [
					{ path: "/guide", title: "Guide", draw },
					{ path: "/guide/install", title: "Install", draw },
				],
			},
		]);
	});

	it("refuses a name with no file and a file with no name", () => {
		expect(() => pages(files, ["index", "install", "nope"])).toThrow(
			'there is no file for the page "nope"',
		);
		expect(() => pages(files, ["index"])).toThrow(
			"these files are not listed as pages: install",
		);
	});
});

describe("renderSearch", () => {
	it("cuts each page at its headings and keeps only what is read", async () => {
		const entries = await renderSearch({
			title: "Lib",
			pages: [
				{
					path: "/guide",
					title: "Guide",
					draw: () =>
						h`<h1>Guide</h1><p>Start &amp; go.</p><h2 id="install">Install <code>it</code></h2><p>Run  this.</p><svg><text>drawn</text></svg><style>p { color: red }</style><h2 id="empty">Empty</h2>`,
				},
			],
		});
		expect(entries).toEqual([
			{
				path: "/guide",
				page: "Guide",
				heading: "Guide",
				id: "",
				text: "Start & go.",
			},
			{
				path: "/guide",
				page: "Guide",
				heading: "Install it",
				id: "install",
				text: "Run this.",
			},
			{
				path: "/guide",
				page: "Guide",
				heading: "Empty",
				id: "empty",
				text: "",
			},
		]);
	});
});

describe("a page that is fetched when it is opened", () => {
	const lazy: Site = {
		title: "Lib",
		pages: [
			{ path: "/", title: "Lib", draw: () => h`<p>start</p>` },
			{
				path: "/guide",
				title: "Guide",
				markdown: true,
				load: () =>
					Promise.resolve({
						draw: () => h`<h1>Guide</h1><p>fetched</p>`,
						headings: [{ level: 2, text: "Install", id: "install" }],
						markdown: "# Guide\n",
					}),
			},
		],
	};

	it("is written with what it shows, its headings and its Markdown", async () => {
		const guide = (await renderPages(lazy)).find(
			(page) => page.path === "/guide",
		);
		expect(guide?.html).toContain("<p>fetched</p>");
		expect(guide?.html).toContain('<a href="#install">Install</a>');
		expect(guide?.html).toContain(
			'<a href="/guide.md">This page as Markdown</a>',
		);
		expect(guide?.markdown).toEqual({ path: "/guide.md", text: "# Guide\n" });
	});

	it("is searched and listed like any other", async () => {
		expect((await renderSearch(lazy)).map((entry) => entry.text)).toContain(
			"fetched",
		);
		expect(renderIndex(lazy)).toContain("- [Guide](/guide.md)");
	});
});
