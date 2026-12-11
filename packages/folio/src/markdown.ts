import { type MarkdownOptions, readMarkdown } from "@diso.io/doc/vite";
import type MarkdownIt from "markdown-it";
import type Token from "markdown-it/lib/token.mjs";

export type { MarkdownOptions };

/** Says how a sheet is laid out, written anywhere on it: `<!-- sheet: full -->`. */
const LAYOUT = /^\s*<!--\s*sheet:\s*([\w-]+)\s*-->\s*$/;

/** An HTML block that is a picture or a live element rather than words. */
const MEDIA_HTML =
	/^\s*<(?:video|audio|figure|iframe|img|picture|svg|canvas|[a-z][\w]*-[\w-]*)\b/i;

/** The tokens of one block at the top of the page: an element and all it holds. */
function blocks(tokens: Token[]): Token[][] {
	const out: Token[][] = [];
	for (let at = 0; at < tokens.length;) {
		const start = tokens[at] as Token;
		let end = at;
		if (start.nesting === 1) {
			let depth = 0;
			for (; end < tokens.length; end += 1) {
				depth += (tokens[end] as Token).nesting;
				if (depth === 0) break;
			}
		}
		out.push(tokens.slice(at, end + 1));
		at = end + 1;
	}
	return out;
}

/** A paragraph that holds only pictures. */
function isPictures(block: Token[]): boolean {
	if (block[0]?.type !== "paragraph_open") return false;
	const children = block[1]?.children ?? [];
	return (
		children.some((child) => child.type === "image") &&
		children.every(
			(child) =>
				child.type === "image" ||
				child.type === "softbreak" ||
				(child.type === "text" && child.content.trim() === ""),
		)
	);
}

/**
 * A paragraph that holds only a live element, such as `<my-piece></my-piece>`:
 * Markdown reads an element it does not know as words unless it is alone.
 */
function isElement(block: Token[]): boolean {
	if (block[0]?.type !== "paragraph_open") return false;
	const children = (block[1]?.children ?? []).filter(
		(child) => !(child.type === "text" && child.content.trim() === ""),
	);
	return (
		children[0]?.type === "html_inline" &&
		MEDIA_HTML.test(children[0].content) &&
		children.every(
			(child) => child.type === "html_inline" || child.type === "softbreak",
		)
	);
}

const isMedia = (block: Token[]): boolean =>
	isPictures(block) ||
	isElement(block) ||
	(block.length === 1 &&
		block[0]?.type === "html_block" &&
		MEDIA_HTML.test(block[0].content));

/**
 * Has Markdown read as a portfolio's sheets. A rule (`---`) starts a new
 * sheet. On each sheet the words are put together and the pictures and live
 * elements beside them, so a sheet lays out as one spread. A paragraph of
 * pictures becomes a figure, captioned with each picture's title.
 */
export function sheets(md: MarkdownIt): void {
	md.set({ html: true, typographer: true });
	md.core.ruler.push("folio_sheets", (state) => {
		const make = (content: string): Token => {
			const token = new state.Token("html_block", "", 0);
			token.content = content;
			return token;
		};
		const pages: Token[][] = [[]];
		for (const token of state.tokens) {
			if (token.type === "hr" && token.level === 0) pages.push([]);
			else pages.at(-1)?.push(token);
		}
		const out: Token[] = [];
		for (const page of pages) {
			let layout = "";
			const words: Token[] = [];
			const media: Token[][] = [];
			for (const block of blocks(page)) {
				const first = block[0] as Token;
				const named =
					first.type === "html_block" ? LAYOUT.exec(first.content) : null;
				if (named) {
					layout = named[1] as string;
					continue;
				}
				if (!isMedia(block)) {
					words.push(...block);
					continue;
				}
				if (isElement(block)) {
					// Drawn as the element alone, without a paragraph around it.
					(block[0] as Token).hidden = true;
					(block.at(-1) as Token).hidden = true;
				}
				if (isPictures(block)) {
					const open = block[0] as Token;
					const close = block.at(-1) as Token;
					open.tag = "figure";
					close.tag = "figure";
					open.attrJoin("class", "folio-figure");
					const captions = (block[1]?.children ?? [])
						.map((child) =>
							child.type === "image" ? child.attrGet("title") : null,
						)
						.filter((title): title is string => Boolean(title));
					if (captions.length > 0) {
						block.splice(
							-1,
							0,
							make(
								`<figcaption>${captions.map((each) => md.utils.escapeHtml(each)).join(" ")}</figcaption>`,
							),
						);
					}
				}
				media.push(block);
			}
			if (words.length === 0 && media.length === 0) continue;
			const kind =
				layout ||
				(media.length === 0 ? "text" : words.length === 0 ? "full" : "split");
			out.push(
				make(
					`<section class="folio-sheet" data-layout="${md.utils.escapeHtml(kind)}">`,
				),
			);
			if (words.length > 0) {
				out.push(make(`<div class="folio-words">`), ...words, make(`</div>`));
			}
			if (media.length > 0) {
				out.push(
					make(`<div class="folio-media" data-count="${media.length}">`),
					...media.flat(),
					make(`</div>`),
				);
			}
			out.push(make(`</section>`));
		}
		state.tokens = out;
	});
}

/** Reads Markdown as sheets, after whatever the site asks of the reader. */
export const sheetOptions = (
	options: MarkdownOptions = {},
): MarkdownOptions => ({
	...options,
	markdown: (md) => {
		sheets(md);
		options.markdown?.(md);
	},
});

/** What marks the module that holds what a Markdown project shows. */
export const CONTENT = "?folio";

/**
 * A Markdown file as the source of a module whose default export is the
 * project: its `title`, and a `load` that fetches its sheets.
 */
export function compileProject(
	source: string,
	file: string,
	options: MarkdownOptions = {},
): string {
	const { title } = readMarkdown(source, file, sheetOptions(options));
	return [
		`export default {`,
		`\ttitle: ${JSON.stringify(title)},`,
		`\tload: () => import(${JSON.stringify(`${file}${CONTENT}`)}).then((made) => made.default),`,
		`};`,
		``,
	].join("\n");
}

/**
 * A Markdown file as the source of a module whose default export is what the
 * project shows: its `draw`. A picture beside the file is imported, so the
 * build serves it.
 */
export function compileSheets(
	source: string,
	file: string,
	options: MarkdownOptions = {},
): string {
	const { markup, slots, assets } = readMarkdown(
		source,
		file,
		sheetOptions(options),
	);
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
		`\tdraw: (heading) => html(${["strings", ...values].join(", ")}),`,
		`};`,
		``,
	].join("\n");
}
