import { html, renderToString } from "@diso.io/hype";

import { allPages, contentOf, docs } from "./shell";
import {
	markdownPath,
	NOT_FOUND,
	type Page,
	type SearchEntry,
	type Site,
	tabTitle,
} from "./site";

/** One page of a site as markup. */
export interface RenderedPage {
	path: string;
	/** The title the browser tab shows. */
	title: string;
	/** What goes inside `<diso-docs>` when this page is the one shown. */
	html: string;
	/** The page as Markdown and where to serve it, when the page has any. */
	markdown?: { path: string; text: string };
}

const OPEN = /^<diso-docs[^>]*>/;
const CLOSE = /<\/diso-docs>$/;

/**
 * Every page of a site as markup, the page for unknown addresses included.
 * Needs no DOM. The markup is what `<diso-docs>` draws in the page, so a
 * crawler reads the same site a visitor sees.
 */
export async function renderPages(site: Site): Promise<RenderedPage[]> {
	const pages = allPages(site);
	// Fetch what every page shows first: writing to a string does not wait.
	const contents = await Promise.all(pages.map(contentOf));
	docs(site);
	return pages.map((page, index) => {
		const markdown = contents[index]?.markdown;
		return {
			path: page.path,
			title: tabTitle(site, page),
			html: renderToString(html`<diso-docs path=${page.path}></diso-docs>`)
				.replace(OPEN, "")
				.replace(CLOSE, ""),
			...(markdown === undefined
				? {}
				: { markdown: { path: markdownPath(page), text: markdown } }),
		};
	});
}

/**
 * The site's `/llms.txt`: its title, its description, and its pages by group,
 * each linked as Markdown when the page has any. It is the index a program
 * reads to find the pages, in the form https://llmstxt.org/ gives.
 */
export function renderIndex(site: Site): string {
	const groups = new Map<string, Page[]>();
	for (const page of site.pages) {
		if (page.path === NOT_FOUND) continue;
		const name = page.group ?? "Docs";
		groups.set(name, [...(groups.get(name) ?? []), page]);
	}
	const lines = [`# ${site.title}`, ""];
	if (site.description) lines.push(`> ${site.description}`, "");
	for (const [name, pages] of groups) {
		lines.push(`## ${name}`, "");
		for (const page of pages) {
			const to = page.markdown ? markdownPath(page) : page.path;
			lines.push(`- [${page.title}](${to})`);
		}
		lines.push("");
	}
	return lines.join("\n");
}

/** Markup that is not prose: drawings, styles, scripts, and shadow roots. */
const NOT_PROSE = /<(svg|style|script|template)\b[\s\S]*?<\/\1>/g;
const HEADING = /<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/g;
const WRITTEN: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
};

/** Markup as the text a reader sees. */
const prose = (markup: string): string =>
	markup
		.replace(/<[^>]*>/g, " ")
		.replace(
			/&(?:amp|lt|gt|quot|#39);/g,
			(written) => WRITTEN[written] as string,
		)
		.replace(/\s+/g, " ")
		.trim();

/**
 * The site's search index: every page cut at its headings, each piece as
 * plain text. The page reads it only when someone searches. Needs no DOM.
 */
export async function renderSearch(site: Site): Promise<SearchEntry[]> {
	const entries: SearchEntry[] = [];
	for (const page of site.pages) {
		if (page.path === NOT_FOUND) continue;
		const { draw } = await contentOf(page);
		const markup = renderToString(draw()).replace(NOT_PROSE, " ");
		let from = 0;
		let heading = "";
		let id = "";
		const add = (to: number): void => {
			const text = prose(markup.slice(from, to));
			if (text || heading) {
				entries.push({ path: page.path, page: page.title, heading, id, text });
			}
		};
		for (const found of markup.matchAll(HEADING)) {
			add(found.index);
			from = found.index + found[0].length;
			heading = prose(found[3] ?? "");
			id = /\bid="([^"]*)"/.exec(found[2] ?? "")?.[1] ?? "";
		}
		add(markup.length);
	}
	return entries;
}
