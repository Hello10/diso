import { describe, expect, it } from "vite-plus/test";

import {
	compileContent,
	compileMarkdown,
	readMarkdown,
	slug,
} from "../src/markdown";

const markup = (source: string): string =>
	readMarkdown(source, "a.md").markup.join("");

describe("readMarkdown", () => {
	it("takes the title from the first heading", () => {
		expect(
			readMarkdown("# Hello `there`\n\ntext\n\n# Again", "a.md").title,
		).toBe("Hello there");
	});

	it("lists the second and third level headings and gives each an id", () => {
		const page = readMarkdown(
			"# T\n\n## One two\n\n### `code` here\n\n#### Deep\n",
			"a.md",
		);
		expect(page.headings).toEqual([
			{ level: 2, text: "One two", id: "one-two" },
			{ level: 3, text: "code here", id: "code-here" },
		]);
		expect(page.markup[1]).toContain('<h2 id="one-two">One two</h2>');
		expect(page.markup[1]).toContain('<h4 id="deep">Deep</h4>');
		// The site writes the top heading, so its own text is cut out.
		expect(page.markup[0]).toBe("<h1>");
		expect(page.slots).toEqual(["heading"]);
	});

	it("keeps repeated headings apart", () => {
		const page = readMarkdown("## Use\n\n## Use\n", "a.md");
		expect(page.headings.map((heading) => heading.id)).toEqual([
			"use",
			"use-1",
		]);
	});

	it("points a link to another Markdown file at that page", () => {
		const made = markup(
			"[a](other.md) [b](guide/README.md#x) [c](index.md) [d](https://x.dev/a.md) [e](#here) [f](/a.md)",
		);
		expect(made).toContain('href="other"');
		expect(made).toContain('href="guide/#x"');
		expect(made).toContain('href="./"');
		expect(made).toContain('href="https://x.dev/a.md"');
		expect(made).toContain('href="#here"');
		expect(made).toContain('href="/a.md"');
	});

	it("lets the site say where a link goes", () => {
		const page = readMarkdown("[a](../core)", "/repo/hype/README.md", {
			link: (href, file) => `${file}:${href}`,
		});
		expect(page.markup[0]).toContain('href="/repo/hype/README.md:../core"');
	});

	it("cuts the markup at an image beside the file and leaves one from elsewhere", () => {
		const page = readMarkdown(
			"![one](one.jpg) ![two](https://x.dev/two.jpg) ![three](./img/three.png)",
			"a.md",
		);
		expect(page.assets).toEqual(["./one.jpg", "./img/three.png"]);
		expect(page.slots).toEqual([0, 1]);
		expect(page.markup).toEqual([
			'<p><img src="',
			'" alt="one"> <img src="https://x.dev/two.jpg" alt="two"> <img src="',
			'" alt="three"></p>\n',
		]);
	});

	it("writes code as text", () => {
		expect(markup("```ts\nhtml`<b>${x}</b>`;\n```\n")).toContain(
			"`&lt;b&gt;${x}&lt;/b&gt;`",
		);
	});

	it("draws a fenced block with the site's function for its word", () => {
		const page = readMarkdown(
			"```shout loud\nhi\n```\n\n```ts\nconst a = 1;\n```\n",
			"a.md",
			{
				blocks: {
					shout: (content, info) => `<p>${content.toUpperCase()} ${info}</p>`,
				},
			},
		);
		expect(page.markup.join("")).toContain("<p>HI loud</p>\n");
		expect(page.markup.join("")).toContain('<pre><code class="language-ts">');
	});

	it("does not show a paragraph that is only a comment", () => {
		const shown = markup("one\n\n<!-- usage:start -->\n\ntwo <!-- kept -->\n");
		expect(shown).not.toContain("usage:start");
		expect(shown).toContain("<p>one</p>");
		expect(shown).toContain("kept");
	});

	it("makes a section of each second-level heading and what follows it", () => {
		expect(markup("# T\n\nintro\n\n## A\n\na\n\n## B\n\nb\n")).toMatch(
			/<p>intro<\/p>\n<section>\n<h2 id="a">A<\/h2>\n<p>a<\/p>\n<\/section>\n<section>\n<h2 id="b">B<\/h2>\n<p>b<\/p>\n<\/section>\n$/,
		);
	});
});

describe("compileMarkdown", () => {
	it("makes a page that fetches what it shows", () => {
		const code = compileMarkdown("# T\n\ntext\n", "/docs/a.md");
		expect(code).toContain('title: "T",');
		expect(code).toContain("markdown: true,");
		expect(code).toContain('load: () => import("/docs/a.md?content")');
		expect(code).not.toContain("text");
	});
});

describe("compileContent", () => {
	const source = "# T\n\n## Use\n\n![one](one.jpg)\n";

	it("makes a module that imports the page's images and draws with them", () => {
		const code = compileContent(source, "a.md");
		expect(code).toContain('import { html } from "@diso.io/hype";');
		expect(code).toContain('import asset0 from "./one.jpg";');
		expect(code).toContain('headings: [{"level":2,"text":"Use","id":"use"}],');
		expect(code).toContain(
			"draw: (heading) => html(strings, heading, asset0),",
		);
	});

	it("carries the Markdown itself only when asked to", () => {
		expect(compileContent(source, "a.md")).not.toContain("markdown:");
		expect(compileContent(source, "a.md", {}, { source: true })).toContain(
			`markdown: ${JSON.stringify(source)},`,
		);
	});
});

describe("slug", () => {
	it("is the fragment GitHub gives a heading", () => {
		expect(slug("What it does not do")).toBe("what-it-does-not-do");
		expect(slug("Rendering to a string!")).toBe("rendering-to-a-string");
		expect(slug("`define(name, options)`")).toBe("definename-options");
	});
});
