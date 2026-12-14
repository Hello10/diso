import { html, nothing } from "@diso.io/hype";

import { figure, type Picture, sheet } from "./sheet";

/** The words most pages open with. Text is set as it is; a template is placed as given. */
export interface Words {
	/** The small line above the heading: a section, a date. */
	kicker?: unknown;
	heading?: unknown;
	/** 1 for a project's first page, whose heading is its title. 2 unless given. */
	level?: 1 | 2;
	/** A paragraph as text, or anything a hype template takes. */
	body?: unknown;
}

const words = ({ kicker, heading, level = 2, body }: Words): unknown => {
	if (kicker === undefined && heading === undefined && body === undefined) {
		return undefined;
	}
	return html`${kicker === undefined ? nothing : html`<p class="folio-kicker">${kicker}</p>`}
	${
		heading === undefined
			? nothing
			: level === 1
				? html`<h1>${heading}</h1>`
				: html`<h2>${heading}</h2>`
	}
	${typeof body === "string" ? html`<p>${body}</p>` : (body ?? nothing)}`;
};

/** A share of the sheet's width as the two parts it leaves: `1/3` is 1 part to 2. */
const parts = (share: string): [number, number] => {
	const [a = 1, b = 3] = share.split("/").map(Number);
	return [a, b - a];
};

/**
 * A project's opening page: its title large, with a line or two under it.
 *
 * ```ts
 * starters.title({ kicker: "2025", heading: title, body: "What it was." });
 * ```
 */
const title = (given: Omit<Words, "level"> & { media?: unknown[] }): unknown =>
	sheet({
		layout: "title",
		words: words({ ...given, level: 1 }),
		...(given.media ? { media: given.media } : {}),
	});

/**
 * Words on one side, pictures on the other. `side` is where the words are,
 * and `share` how much of the width they take: `1/3` unless given.
 *
 * ```ts
 * starters.split({ heading: "Problem", body: "…", media: [figure(hero)], share: "1/2" });
 * ```
 */
const split = (
	given: Words & {
		media: unknown[];
		side?: "left" | "right";
		share?: "1/4" | "1/3" | "1/2" | "2/3";
	},
): unknown => {
	const [a, b] = parts(given.share ?? "1/3");
	return sheet({
		layout: given.side === "right" ? "split-right" : "split",
		// With no share given the stylesheet's own, about a third, stands.
		...(given.share ? { set: { words: `${a}fr`, pictures: `${b}fr` } } : {}),
		words: words(given),
		media: given.media,
	});
};

/**
 * Words above, pictures in a row below, or in `columns` when there are more
 * than fit one row.
 */
const grid = (given: Words & { media: unknown[]; columns?: number }): unknown =>
	sheet({
		layout: "grid",
		set: { columns: given.columns },
		words: words(given),
		media: given.media,
	});

/** Words alone, in two columns unless `columns` says. */
const text = (given: Words & { columns?: 1 | 2 | 3 }): unknown =>
	sheet({
		layout: "text",
		set: { "text-columns": given.columns },
		words: words(given),
	});

/** One picture to the sheet's edges, with any words laid over its foot. */
const full = (given: Words & { picture: Picture }): unknown =>
	sheet({
		layout: "full",
		words: words(given),
		media: [figure(given.picture)],
	});

/** A sentence that stands alone on the sheet, and who said it. */
const quote = (given: { quote: unknown; by?: unknown }): unknown =>
	sheet({
		layout: "quote",
		words: html`<blockquote>${given.quote}</blockquote>
			${given.by === undefined ? nothing : html`<p class="folio-by">${given.by}</p>`}`,
	});

/**
 * Two pictures side by side to be told apart: before and after, one version
 * and the next. Each is labelled.
 */
const compare = (
	given: Words & {
		before: Picture;
		after: Picture;
		/** What the two are called. "Before" and "After" unless given. */
		labels?: [unknown, unknown];
	},
): unknown => {
	const [first, second] = given.labels ?? ["Before", "After"];
	return sheet({
		layout: "grid",
		set: { columns: 2 },
		words: words(given),
		media: [figure(given.before, first), figure(given.after, second)],
	});
};

/** Pictures alone, filling the sheet in `columns`: three unless given. */
const gallery = (given: { media: unknown[]; columns?: number }): unknown =>
	sheet({
		layout: "gallery",
		set: { columns: given.columns ?? 3 },
		media: given.media,
	});

/**
 * Pages to start from: the common layouts, each a function that takes what
 * goes on the page and returns a sheet. Each is a few lines over `sheet`, so
 * one that is nearly right is copied and changed.
 */
export const starters = {
	title,
	split,
	grid,
	text,
	full,
	quote,
	compare,
	gallery,
};

/**
 * A page drawn freely: a sheet of the portfolio's size with whatever is given
 * placed in it, laid out by the page's own CSS. Sizes in `cqw` are measured
 * against the sheet's width, so it prints as it shows. `bleed` takes the
 * margin away, for a page that runs to the edges.
 *
 * ```ts
 * page(html`<div class="my-poster">…</div>`, { bleed: true, name: "poster" });
 * ```
 */
export function page(
	content: unknown,
	{ bleed = false, name = "free" }: { bleed?: boolean; name?: string } = {},
): unknown {
	return html`<section
		class=${bleed ? "folio-sheet folio-bleed" : "folio-sheet"}
		data-layout=${name}
	>
		${content}
	</section>`;
}
