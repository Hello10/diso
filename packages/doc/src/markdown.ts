import MarkdownIt from "markdown-it";

import type { Heading } from "./site";

export interface MarkdownOptions {
	/** Change how Markdown is read, such as drawing a kind of fenced block. */
	markdown?: (md: MarkdownIt) => void;
	/**
	 * Where a link in a Markdown file goes on the site. Given the link as
	 * written and the file it is in. By default a link to another Markdown
	 * file loses its `.md`, and one to an `index.md` or `README.md` goes to its
	 * folder.
	 */
	link?: (href: string, file: string) => string;
}

/** A heading as the fragment that links to it, the way GitHub makes one. */
export function slug(heading: string): string {
	return heading
		.toLowerCase()
		.replace(/[^\p{L}\p{N}\s_-]/gu, "")
		.trim()
		.replace(/\s/g, "-");
}

const ELSEWHERE = /^(?:[a-z][a-z\d+.-]*:|\/|#)/i;

function siteLink(href: string): string {
	if (ELSEWHERE.test(href)) return href;
	const page = /^(.*?)(?:(?:index|README)\.md|\.md)(#.*)?$/.exec(href);
	if (!page) return href;
	return `${page[1] || "./"}${page[2] ?? ""}`;
}

/** Stands in the markup where a file the page shows will be named. */
const asset = (index: number): string => `docasset${index}docasset`;
const ASSET = /docasset(\d+)docasset/;

/** What a Markdown file says, before it is made a module. */
export interface Read {
	/** The text of the first top-level heading. */
	title: string;
	headings: Heading[];
	/** The markup, cut where a file the page shows is named. */
	markup: string[];
	/** Those files, as the Markdown file refers to them: one between each two pieces of markup. */
	assets: string[];
}

export function readMarkdown(
	source: string,
	file: string,
	options: MarkdownOptions = {},
): Read {
	const md = new MarkdownIt();
	options.markdown?.(md);
	const link = options.link ?? siteLink;

	const env = {};
	const tokens = md.parse(source, env);
	let title = "";
	const headings: Heading[] = [];
	const used = new Map<string, number>();
	const found: string[] = [];

	tokens.forEach((token, index) => {
		if (token.type === "heading_open") {
			const text = (tokens[index + 1]?.children ?? [])
				.filter(
					(child) => child.type === "text" || child.type === "code_inline",
				)
				.map((child) => child.content)
				.join("");
			const level = Number(token.tag.slice(1));
			if (level === 1) {
				title ||= text;
				return;
			}
			const base = slug(text);
			const count = used.get(base) ?? 0;
			used.set(base, count + 1);
			const id = count ? `${base}-${count}` : base;
			token.attrSet("id", id);
			if (level <= 3) headings.push({ level, text, id });
		}
		for (const child of token.children ?? []) {
			const href = child.attrGet("href");
			if (child.type === "link_open" && href !== null) {
				child.attrSet("href", link(href, file));
			}
			const src = child.attrGet("src");
			if (child.type === "image" && src !== null && !ELSEWHERE.test(src)) {
				child.attrSet("src", asset(found.length));
				found.push(src.startsWith(".") ? src : `./${src}`);
			}
		}
	});

	const pieces = md.renderer.render(tokens, md.options, env).split(ASSET);
	return {
		title,
		headings,
		markup: pieces.filter((_, index) => index % 2 === 0),
		assets: pieces
			.filter((_, index) => index % 2 === 1)
			.map((index) => found[Number(index)] as string),
	};
}

/** What marks the module that holds what a Markdown page shows. */
export const CONTENT = "?content";

/**
 * A Markdown file as the source of a module whose default export is the page:
 * its `title`, and a `load` that fetches what it shows. The page is small, so
 * every page of a site can be listed without any being downloaded.
 */
export function compileMarkdown(
	source: string,
	file: string,
	options: MarkdownOptions = {},
): string {
	const { title } = readMarkdown(source, file, options);
	return [
		`export default {`,
		`\ttitle: ${JSON.stringify(title)},`,
		`\tmarkdown: true,`,
		`\tload: () => import(${JSON.stringify(`${file}${CONTENT}`)}).then((made) => made.default),`,
		`};`,
		``,
	].join("\n");
}

/**
 * A Markdown file as the source of a module whose default export is what the
 * page shows: its `headings` and `draw`. An image beside the file is imported,
 * so the site's build serves it. With `source`, it carries the Markdown itself
 * as `markdown`; the build asks for that, the page in the browser does not.
 */
export function compileContent(
	source: string,
	file: string,
	options: MarkdownOptions = {},
	{ source: keep = false } = {},
): string {
	const { headings, markup, assets } = readMarkdown(source, file, options);
	// The markup between the assets is a template's literal text; the assets are its values.
	const values = assets.map((_, index) => `asset${index}`);
	return [
		`import { html } from "@diso.io/hype";`,
		...assets.map(
			(path, index) => `import asset${index} from ${JSON.stringify(path)};`,
		),
		`const text = ${JSON.stringify(markup)};`,
		`const strings = Object.freeze(Object.assign(text, { raw: text }));`,
		`export default {`,
		`\theadings: ${JSON.stringify(headings)},`,
		`\tdraw: () => html(${["strings", ...values].join(", ")}),`,
		...(keep ? [`\tmarkdown: ${JSON.stringify(source)},`] : []),
		`};`,
		``,
	].join("\n");
}
