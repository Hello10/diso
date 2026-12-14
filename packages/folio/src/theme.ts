import type { Sheet } from "./portfolio";

/**
 * How a portfolio's pages look: its type, colour, sizes and spacing. Every
 * part is optional, and what is left out keeps its value from the stylesheet.
 * Each value is a CSS value, set as the `--folio-*` variable named beside it,
 * so a stylesheet can set the same variables instead.
 *
 * ```ts
 * theme: {
 *   fonts: { display: '"Canela", serif' },
 *   colors: { paper: "#f6f1e7", accent: "#d4380d" },
 *   scale: { h1: "5em" },
 * }
 * ```
 */
export interface Theme {
	fonts?: {
		/** `--folio-font`: what words are set in. */
		body?: string;
		/** `--folio-display`: what headings are set in. The body's face unless given. */
		display?: string;
		/** `--folio-mono`: what code is set in. */
		mono?: string;
	};
	colors?: {
		/** `--folio-text` */
		text?: string;
		/** `--folio-quiet`: captions, running lines, what is said under the breath. */
		quiet?: string;
		/** `--folio-paper`: a sheet's ground. */
		paper?: string;
		/** `--folio-desk`: what the sheets lie on, on screen. */
		desk?: string;
		/** `--folio-accent`: links under the pointer, rules beside a quote. */
		accent?: string;
		/** `--folio-line`: hairlines. */
		line?: string;
	};
	/** Sizes. `base` is measured against the sheet's width; the rest against `base`. */
	scale?: {
		/** `--folio-base`: the size of words on a sheet, such as `1.45cqw`. */
		base?: string;
		/** `--folio-h1` */
		h1?: string;
		/** `--folio-h2` */
		h2?: string;
		/** `--folio-h3` */
		h3?: string;
		/** `--folio-caption` */
		caption?: string;
	};
	/** `--folio-margin`: the margin inside a sheet, such as `4.5cqw`. */
	margin?: string;
	/** `--folio-gap`: the room between a sheet's words and its pictures. */
	gap?: string;
	/** The printed sheet, which every sheet on screen keeps the shape of. */
	sheet?: Sheet;
}

const NAMES: Array<[keyof Theme, string, string]> = [
	["fonts", "body", "font"],
	["fonts", "display", "display"],
	["fonts", "mono", "mono"],
	["colors", "text", "text"],
	["colors", "quiet", "quiet"],
	["colors", "paper", "paper"],
	["colors", "desk", "desk"],
	["colors", "accent", "accent"],
	["colors", "line", "line"],
	["scale", "base", "base"],
	["scale", "h1", "h1"],
	["scale", "h2", "h2"],
	["scale", "h3", "h3"],
	["scale", "caption", "caption"],
];

/** A theme as the CSS variables it sets, for a `style` attribute. */
export function themeStyle(theme: Theme = {}): string {
	const set: string[] = [];
	for (const [group, key, name] of NAMES) {
		const value = (theme[group] as Record<string, string> | undefined)?.[key];
		if (value) set.push(`--folio-${name}: ${value};`);
	}
	if (theme.margin) set.push(`--folio-margin: ${theme.margin};`);
	if (theme.gap) set.push(`--folio-gap: ${theme.gap};`);
	return set.join(" ");
}
