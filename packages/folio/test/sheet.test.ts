import { html, renderToString } from "@diso.io/hype";
import { describe, expect, it } from "vite-plus/test";

import { figure, sheet } from "../src/index";

const draw = (value: unknown): string => renderToString(value);

describe("sheet", () => {
	it("puts words and pictures in their own parts", () => {
		const markup = draw(
			sheet({ words: html`<p>Words.</p>`, media: [figure("/a.png", "Cap")] }),
		);
		expect(markup).toContain('data-layout="split"');
		expect(markup).toMatch(/<div class="folio-words"><p>Words.<\/p><\/div>/);
		expect(markup).toContain('<div class="folio-media" data-count="1">');
		expect(markup).toContain("<figcaption>Cap</figcaption>");
	});

	it("lays out a sheet by what is on it", () => {
		expect(draw(sheet({ words: "Words." }))).toContain('data-layout="text"');
		expect(draw(sheet({ media: [figure("/a.png")] }))).toContain(
			'data-layout="full"',
		);
	});

	it("takes the layout it is given", () => {
		expect(draw(sheet({ layout: "grid", words: "Words." }))).toContain(
			'data-layout="grid"',
		);
	});

	it("takes a live element as a picture", () => {
		const markup = draw(
			sheet({ words: "Words.", media: [html`<my-piece></my-piece>`] }),
		);
		expect(markup).toMatch(/folio-media[^>]*>\s*<my-piece/);
	});
});

describe("figure", () => {
	it("sets several pictures over one caption, each with what it shows", () => {
		const markup = draw(
			figure(["/a.png", { src: "/b.png", alt: "After" }], "One change."),
		);
		expect(markup.match(/<img /g)).toHaveLength(2);
		expect(markup).toContain('alt="After"');
		expect(markup.match(/<figcaption>/g)).toHaveLength(1);
	});
});
