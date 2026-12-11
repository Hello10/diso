import { readMarkdown } from "@diso.io/doc/vite";
import { describe, expect, it } from "vite-plus/test";

import { sheetOptions } from "../src/markdown";

const read = (source: string) =>
	readMarkdown(source, "/p/project.md", sheetOptions()).markup.join("@");

describe("sheets", () => {
	it("starts a sheet at each rule", () => {
		const markup = read("# T\n\nOne.\n\n---\n\nTwo.\n");
		expect(markup.match(/<section class="folio-sheet"/g)).toHaveLength(2);
	});

	it("puts words together and pictures beside them", () => {
		const markup = read(
			'Words.\n\n![a](https://x/a.png "Cap")\n\nMore words.\n',
		);
		expect(markup).toContain('data-layout="split"');
		expect(markup).toMatch(
			/<div class="folio-words"><p>Words.<\/p>\s*<p>More words.<\/p>\s*<\/div>/,
		);
		expect(markup).toContain('<div class="folio-media" data-count="1">');
		expect(markup).toContain("<figcaption>Cap</figcaption>");
	});

	it("takes a layout written on the sheet", () => {
		expect(read("<!-- sheet: grid -->\n\nWords.\n")).toContain(
			'data-layout="grid"',
		);
	});

	it("lays out a sheet by what is on it", () => {
		expect(read("Words.\n")).toContain('data-layout="text"');
		expect(read("![a](https://x/a.png)\n")).toContain('data-layout="full"');
	});

	it("lays out a live element as a picture", () => {
		const markup = read("Words.\n\n<my-piece></my-piece>\n");
		expect(markup).toMatch(/folio-media[^>]*>\s*<my-piece>/);
	});
});
