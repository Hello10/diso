import { describe, expect, it } from "vite-plus/test";

import { html } from "../src/index";
import { compile, type Template } from "../src/templates";

// Under another name so the formatter leaves the templates exactly as written.
const h = html;

const parts = (template: Template) => compile(template.strings).parts;
const tokens = (template: Template) => compile(template.strings).tokens;
const x = "x";

describe("compile", () => {
	it("reads a value between tags as content", () => {
		expect(parts(h`<p>${x}</p>`)).toEqual([{ kind: "node", at: 0 }]);
		expect(tokens(h`<p>${x}</p>`)).toEqual(["<p>", { part: 0 }, "</p>"]);
	});

	it("reads a value after name= as an attribute, quoted or not", () => {
		const attr = { kind: "attr", name: "href", at: 0, strings: ["", ""] };
		expect(parts(h`<a href=${x}>y</a>`)).toEqual([attr]);
		expect(parts(h`<a href="${x}">y</a>`)).toEqual([attr]);
		expect(parts(h`<a href='${x}'>y</a>`)).toEqual([attr]);
		expect(tokens(h`<a href="${x}" id="a">y</a>`)).toEqual([
			"<a ",
			{ part: 0 },
			' id="a">y</a>',
		]);
	});

	it("reads literal text and several values in one attribute", () => {
		expect(parts(h`<a class="a ${x} b ${x}" href=/x/${x}>y</a>`)).toEqual([
			{ kind: "attr", name: "class", at: 0, strings: ["a ", " b ", ""] },
			{ kind: "attr", name: "href", at: 2, strings: ["/x/", ""] },
		]);
	});

	it("reads ?name, .name and @name, keeping the case of the name", () => {
		expect(
			parts(h`<x-y ?open=${x} .todayKey=${x} @my-event=${x}></x-y>`),
		).toEqual([
			{ kind: "bool", name: "open", at: 0 },
			{ kind: "prop", name: "todayKey", at: 1 },
			{ kind: "event", name: "my-event", at: 2 },
		]);
	});

	it("is not fooled by > or = in text, attribute values and comments", () => {
		expect(parts(h`<p title="a > b">x=${x}</p>`)).toEqual([
			{ kind: "node", at: 0 },
		]);
		expect(parts(h`a < b and c=${x}`)).toEqual([{ kind: "node", at: 0 }]);
		expect(parts(h`<!-- <a href= --><b>${x}</b>`)).toEqual([
			{ kind: "node", at: 0 },
		]);
	});

	it("reads tags and attributes laid out over several lines", () => {
		const template = h`<a
			href=${x}
			class = "b"
			>y</a
		>`;
		expect(parts(template)).toEqual([
			{ kind: "attr", name: "href", at: 0, strings: ["", ""] },
		]);
	});

	it("records where a custom element's content begins and ends, and what is on its tag", () => {
		const template = h`<x-card heading="A &amp; B" wide .item=${x}><b>in</b></x-card>`;
		const tag = {
			name: "x-card",
			attrs: { heading: "A & B", wide: "" },
			parts: [0],
		};
		expect(tokens(template)).toEqual([
			'<x-card heading="A &amp; B" wide ',
			{ part: 0 },
			">",
			{ open: tag },
			"<b>in</b>",
			{ close: tag },
			"</x-card>",
		]);
	});

	it("compiles a template once", () => {
		const make = () => h`<p>${x}</p>`;
		expect(compile(make().strings)).toBe(compile(make().strings));
	});

	it("says what is wrong with a value it cannot place", () => {
		expect(() => parts(h`<p ${x}></p>`)).toThrow(
			"a value in a tag must be the value of an attribute",
		);
		expect(() => parts(h`<${x}></p>`)).toThrow("a value cannot be a tag name");
		expect(() => parts(h`<!-- ${x} -->`)).toThrow(
			"a value cannot go inside a comment",
		);
		expect(() => parts(h`<textarea>${x}</textarea>`)).toThrow(
			"a value cannot go inside <textarea>",
		);
		expect(() => parts(h`<a @click="go ${x}">y</a>`)).toThrow(
			"@click takes one value and nothing else",
		);
	});

	it("says when a custom element is not closed", () => {
		expect(() => parts(h`<x-a>${x}`)).toThrow("<x-a> is never closed");
		expect(() => parts(h`<x-a><x-b></x-a>${x}`)).toThrow(
			"<x-b> is never closed",
		);
	});

	it("allows a value after a text element has closed", () => {
		expect(parts(h`<textarea>a < b</textarea>${x}`)).toEqual([
			{ kind: "node", at: 0 },
		]);
	});
});
