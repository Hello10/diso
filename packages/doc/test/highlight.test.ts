import { describe, expect, it } from "vite-plus/test";

import { highlight } from "../src/highlight";
import { readMarkdown } from "../src/markdown";

const span = (kind: string, text: string): string =>
	`<span class="docs-code-${kind}">${text}</span>`;

describe("highlight", () => {
	it("marks the comments, strings, keywords and numbers in a script", () => {
		expect(highlight('const a = "b"; // c\nlet n = 12;', "ts")).toBe(
			`${span("keyword", "const")} a = ${span("string", '"b"')}; ${span("comment", "// c")}\n${span("keyword", "let")} n = ${span("number", "12")};`,
		);
	});

	it("marks what is called or declared as a function, and types", () => {
		expect(highlight("function make<T>(count: number): Thing<T>", "ts")).toBe(
			`${span("keyword", "function")} ${span("name", "make")}&lt;${span("type", "T")}&gt;(count: ${span("type", "number")}): ${span("type", "Thing")}&lt;${span("type", "T")}&gt;`,
		);
		expect(highlight("if (ok) run(LIMIT)", "ts")).toBe(
			`${span("keyword", "if")} (ok) ${span("name", "run")}(LIMIT)`,
		);
	});

	it("leaves a keyword inside a string or a longer name alone", () => {
		expect(highlight('"if" + iffy + format', "ts")).toBe(
			`${span("string", '"if"')} + iffy + format`,
		);
	});

	it("takes a template that spans lines as one string", () => {
		expect(highlight("html`<p>\n</p>`", "ts")).toBe(
			`html${span("string", "`&lt;p&gt;\n&lt;/p&gt;`")}`,
		);
	});

	it("marks tags, attribute values and comments in markup", () => {
		expect(highlight('<a href="/x">it\'s</a><!-- c -->', "html")).toBe(
			`${span("keyword", "&lt;a")} href=${span("string", '"/x"')}${span("keyword", "&gt;")}it's${span("keyword", "&lt;/a")}${span("keyword", "&gt;")}${span("comment", "&lt;!-- c --&gt;")}`,
		);
	});

	it("marks comments and strings in a shell command", () => {
		expect(highlight('npm i a#b "c d" # note', "sh")).toBe(
			`npm i a#b ${span("string", '"c d"')} ${span("comment", "# note")}`,
		);
	});

	it("marks strings, numbers and words in JSON", () => {
		expect(highlight('{ "a": -1.5, "b": true }', "json")).toBe(
			`{ ${span("string", '"a"')}: ${span("number", "-1.5")}, ${span("string", '"b"')}: ${span("keyword", "true")} }`,
		);
	});

	it("returns nothing for a language it does not know", () => {
		expect(highlight("a < b", "python")).toBeUndefined();
	});
});

describe("a fenced block in Markdown", () => {
	const markup = (source: string): string =>
		readMarkdown(source, "a.md").markup.join("");

	it("is highlighted when its language is known", () => {
		expect(markup("```ts\nconst a = 1;\n```\n")).toContain(
			`<pre><code class="language-ts">${span("keyword", "const")} a = ${span("number", "1")};\n</code></pre>`,
		);
	});

	it("is shown plain, and escaped, otherwise", () => {
		expect(markup("```\na < b\n```\n")).toContain(
			"<pre><code>a &lt; b\n</code></pre>",
		);
		expect(markup("```python\na < b\n```\n")).toContain(
			'<pre><code class="language-python">a &lt; b\n</code></pre>',
		);
	});
});
