import { html } from "@diso.io/hype";
import { describe, expect, it } from "vite-plus/test";

import { renderPages, type Portfolio } from "../src/index";

// This file runs in Node with no DOM: writing a portfolio's pages must not need one.

const portfolio: Portfolio = {
	title: "Work",
	author: "Ada",
	description: "A question.",
	projects: [
		{
			path: "/one",
			title: "One",
			year: "2025",
			draw: () => html`<section class="folio-sheet"><h1>One</h1></section>`,
		},
		{
			path: "/end",
			title: "End",
			unlisted: true,
			draw: () => html`<section class="folio-sheet"><p>Fin.</p></section>`,
		},
	],
};

describe("renderPages", async () => {
	const pages = await renderPages(portfolio);
	const at = (path: string) =>
		pages.find((page) => page.path === path)?.html ?? "";

	it("writes the cover, each project, the print page and the missing page", () => {
		expect(pages.map((page) => page.path)).toEqual([
			"/",
			"/one",
			"/end",
			"/print",
			"/404",
		]);
	});

	it("lists only listed projects on the cover", () => {
		expect(at("/")).toContain("Ada");
		expect(at("/")).toContain('href="/#one"');
		expect(at("/")).not.toContain('<a href="/end"');
	});

	it("puts every sheet on the print page, in order", () => {
		const print = at("/print");
		expect(print.indexOf("folio-cover")).toBeLessThan(
			print.indexOf("<h1>One</h1>"),
		);
		expect(print.indexOf("<h1>One</h1>")).toBeLessThan(print.indexOf("Fin."));
	});

	it("heads a project's sheets with its number and title", () => {
		expect(at("/one")).toContain(
			"--folio-running-left: &quot;01\u2003One&quot;",
		);
		expect(at("/one")).toContain("--folio-running-right: &quot;2025&quot;");
	});
});
