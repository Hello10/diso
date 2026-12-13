import MarkdownIt from "markdown-it";

import { highlight } from "./highlight";
import type { Heading } from "./site";

export interface MarkdownOptions {
	/**
	 * What a fenced code block becomes, by the first word of its info string.
	 * Each is given the block's content and the rest of the info string, and
	 * returns the HTML to put in its place: a drawing, or an element the page
	 * brings alive.
	 *
	 * ```ts
	 * blocks: { dgrm: diagram }
	 * ```
	 */
	blocks?: Record<string, (content: string, info: string) => string>;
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

const COMMENT = /^\s*(?:<!--[\s\S]*?-->\s*)+$/;

/** The Markdown reader: code coloured, a site's `blocks` drawn, a section for each second-level heading, and no comments. */
function reader(blocks: NonNullable<MarkdownOptions["blocks"]>): MarkdownIt {
	const md = new MarkdownIt({
		highlight: (code, language) => highlight(code, language) ?? "",
	});

	const plain = md.renderer.rules.fence;
	md.renderer.rules.fence = (tokens, index, options, env, self) => {
		const token = tokens[index];
		const [word = "", ...rest] = token?.info.trim().split(/\s+/) ?? [];
		const block = Object.hasOwn(blocks, word) ? blocks[word] : undefined;
		if (!token || !block) {
			return plain?.(tokens, index, options, env, self) ?? "";
		}
		return `${block(token.content.replace(/\n$/, ""), rest.join(" "))}\n`;
	};

	// A paragraph that is only an HTML comment is a note to whoever edits the
	// file, and is not shown.
	md.core.ruler.push("comments", (state) => {
		state.tokens = state.tokens.filter((token, index, tokens) => {
			const inline =
				token.type === "inline"
					? token
					: token.type === "paragraph_open"
						? tokens[index + 1]
						: token.type === "paragraph_close"
							? tokens[index - 1]
							: undefined;
			return !(inline?.type === "inline" && COMMENT.test(inline.content));
		});
	});

	// A second-level heading and what follows it, up to the next, are a section.
	md.core.ruler.push("sections", (state) => {
		const sectioned: typeof state.tokens = [];
		let open = false;
		const mark = (html: string) => {
			const token = new state.Token("html_block", "", 0);
			token.content = html;
			sectioned.push(token);
		};
		for (const token of state.tokens) {
			if (token.type === "heading_open" && token.tag === "h2") {
				if (open) mark("</section>\n");
				mark("<section>\n");
				open = true;
			}
			sectioned.push(token);
		}
		if (open) mark("</section>\n");
		state.tokens = sectioned;
	});

	return md;
}

/** Stands in the markup where a file the page shows will be named. */
const asset = (index: number): string => `docasset${index}doc`;
/** Stands in the markup where the page's heading will be written. */
const HEADING = "docheadingdoc";
const SLOT = /doc(asset\d+|heading)doc/;

/** What a Markdown file says, before it is made a module. */
export interface Read {
	/** The text of the first top-level heading. */
	title: string;
	headings: Heading[];
	/**
	 * The markup, cut where the page's title is written and where a file the
	 * page shows is named. The site writes the heading, so the first top-level
	 * heading's own text is not in it.
	 */
	markup: string[];
	/** What goes between each two pieces of markup: the heading, or a file by its place in `assets`. */
	slots: Array<"heading" | number>;
	/** The files the page shows, as the Markdown file refers to them. */
	assets: string[];
}

export function readMarkdown(
	source: string,
	file: string,
	options: MarkdownOptions = {},
): Read {
	const md = reader(options.blocks ?? {});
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

	const rendered = md.renderer.render(tokens, md.options, env);
	const pieces = (
		title
			? rendered.replace(/<h1>[\s\S]*?<\/h1>/, `<h1>${HEADING}</h1>`)
			: rendered
	).split(SLOT);
	return {
		title,
		headings,
		markup: pieces.filter((_, index) => index % 2 === 0),
		slots: pieces
			.filter((_, index) => index % 2 === 1)
			.map((slot) => (slot === "heading" ? slot : Number(slot.slice(5)))),
		assets: found,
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
	const { headings, markup, slots, assets } = readMarkdown(
		source,
		file,
		options,
	);
	// The markup is a template's literal text; the heading and the assets are its values.
	const values = slots.map((slot) =>
		slot === "heading" ? slot : `asset${slot}`,
	);
	return [
		`import { html } from "@diso.io/hype";`,
		...assets.map(
			(path, index) => `import asset${index} from ${JSON.stringify(path)};`,
		),
		`const text = ${JSON.stringify(markup)};`,
		`const strings = Object.freeze(Object.assign(text, { raw: text }));`,
		`export default {`,
		`\theadings: ${JSON.stringify(headings)},`,
		`\tdraw: (heading) => html(${["strings", ...values].join(", ")}),`,
		...(keep ? [`\tmarkdown: ${JSON.stringify(source)},`] : []),
		`};`,
		``,
	].join("\n");
}
