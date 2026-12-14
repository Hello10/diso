import "./poster.css";
import { figure, page, sheet } from "@diso.io/folio";
import { html } from "@diso.io/hype";

import { picture } from "../picture";

/** A project that leaves the starters behind. */
export default {
	title: "Free pages",
	draw: (title: string) => [
		page(
			html`<div class="poster">
				<i></i>
				<h2>${title}</h2>
				<p>A page drawn by its own CSS, on the same sheet, in the same PDF.</p>
			</div>`,
			{ bleed: true, name: "poster" },
		),
		// `sheet` is what the starters are made from.
		sheet({
			layout: "split",
			set: { words: "2fr", pictures: "3fr" },
			words: html`<h2>Made from <code>sheet</code></h2>
				<p>The starters are a few lines each over this one function.</p>`,
			media: [figure(picture("sheet", "#d6c3c3"))],
		}),
	],
};
