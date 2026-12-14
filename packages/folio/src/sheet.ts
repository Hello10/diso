import { html, nothing } from "@diso.io/hype";

/** How a sheet is laid out. */
export type Layout =
	/** Words beside pictures. What a sheet with both is unless it says. */
	| "split"
	/** Pictures beside words. */
	| "split-right"
	/** Words above, pictures in a row below. */
	| "grid"
	/** Words only, in two columns. What a sheet with no pictures is. */
	| "text"
	/** One picture to the edges, with any words over its foot. What a sheet with no words is. */
	| "full";

export interface SheetOptions {
	/** One of the layouts built in, or the name of one a stylesheet gives. */
	layout?: Layout | (string & {});
	/**
	 * CSS variables for this sheet alone, without their `--folio-`: `{ columns:
	 * 3 }` sets `--folio-columns`. A layout reads the ones it knows.
	 */
	set?: Record<string, string | number | undefined>;
	/** The sheet's words: anything a hype template takes. */
	words?: unknown;
	/** Its pictures and live elements, each given its own room. */
	media?: unknown[];
}

/**
 * One sheet of a project: a page of the portfolio, on screen and on paper.
 *
 * ```ts
 * sheet({
 *   words: html`<h2>Problem</h2><p>What it was for.</p>`,
 *   media: [figure(hero, "The hero frame.")],
 * });
 * ```
 */
export function sheet({
	layout,
	set = {},
	words,
	media = [],
}: SheetOptions): unknown {
	const style = Object.entries(set)
		.filter(([, value]) => value !== undefined)
		.map(([name, value]) => `--folio-${name}: ${value};`)
		.join(" ");
	const kind =
		layout ??
		(media.length === 0 ? "text" : words === undefined ? "full" : "split");
	return html`<section
		class="folio-sheet"
		data-layout=${kind}
		style=${style || null}
	>
		${words === undefined ? nothing : html`<div class="folio-words">${words}</div>`}
		${
			media.length === 0
				? nothing
				: html`<div class="folio-media" data-count=${String(media.length)}>
						${media}
					</div>`
		}
	</section>`;
}

/** A picture: where it is, and what it shows for a reader who cannot see it. */
export type Picture = string | { src: string; alt: string };

/**
 * A picture with its caption. Several pictures sit side by side over one
 * caption.
 *
 * ```ts
 * figure(hero, "The hero frame.");
 * figure([before, after], "One parameter changes.");
 * ```
 */
export function figure(
	pictures: Picture | Picture[],
	caption?: unknown,
): unknown {
	const list = Array.isArray(pictures) ? pictures : [pictures];
	return html`<figure class="folio-figure">
		${list.map((picture) =>
			typeof picture === "string"
				? html`<img src=${picture} alt="" />`
				: html`<img src=${picture.src} alt=${picture.alt} />`,
		)}
		${caption === undefined ? nothing : html`<figcaption>${caption}</figcaption>`}
	</figure>`;
}
