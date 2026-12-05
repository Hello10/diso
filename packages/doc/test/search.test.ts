import { describe, expect, it } from "vite-plus/test";

import { find } from "../src/search";

const entries = [
	{
		path: "/",
		page: "Lib",
		heading: "",
		id: "",
		text: "A library of signals.",
	},
	{
		path: "/guide",
		page: "Guide",
		heading: "Install",
		id: "install",
		text: "Install it with npm, then import the signals you need.",
	},
	{
		path: "/guide",
		page: "Guide",
		heading: "Signals",
		id: "signals",
		text: "A signal holds a value.",
	},
	{
		path: "/signals",
		page: "Signals",
		heading: "",
		id: "",
		text: "Everything about them.",
	},
];

describe("find", () => {
	it("finds nothing for nothing", () => {
		expect(find(entries, "  ")).toEqual([]);
	});

	it("puts a page's start and a heading ahead of a mention in text", () => {
		expect(
			find(entries, "signals").map((result) => `${result.path}#${result.id}`),
		).toEqual(["/signals#", "/guide#signals", "/#", "/guide#install"]);
	});

	it("wants every word, in any case, anywhere in the entry", () => {
		expect(find(entries, "NPM guide").map((result) => result.id)).toEqual([
			"install",
		]);
		expect(find(entries, "npm nowhere")).toEqual([]);
	});

	it("shows the text around what was found", () => {
		const long = `${"before ".repeat(30)}needle ${"after ".repeat(30)}`;
		const [result] = find(
			[{ path: "/", page: "P", heading: "", id: "", text: long }],
			"needle",
		);
		expect(result?.snippet).toMatch(/^….*needle.*…$/);
		expect(result?.snippet.length).toBeLessThan(130);
	});
});
