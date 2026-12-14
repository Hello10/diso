import { figure, starters } from "@diso.io/folio";
import { html } from "@diso.io/hype";

import { picture } from "../picture";

/** A project made of one of each starter. */
export default {
	title: "A garden of starters",
	draw: (title: string) => [
		starters.title({
			kicker: "Project one",
			heading: title,
			body: "Every page here is one function call. Copy the one that is nearly right.",
		}),
		starters.split({
			heading: "Split",
			body: "Words on one side and pictures on the other. This one gives the words half the width.",
			share: "1/2",
			media: [figure(picture("one", "#c9d6c3"), "A caption under a picture.")],
		}),
		starters.split({
			heading: "Split, the other way",
			body: "The words on the right, with a quarter of the width, and two pictures.",
			side: "right",
			share: "1/4",
			media: [
				figure(picture("two", "#d6c3c9")),
				figure(picture("three", "#c3c9d6")),
			],
		}),
		starters.grid({
			heading: "Grid",
			body: "Words above, pictures below in as many columns as asked for.",
			columns: 3,
			media: ["a", "b", "c", "d", "e", "f"].map((each) =>
				figure(picture(each, "#e0d6b8", 1200, 800), `Picture ${each}`),
			),
		}),
		starters.text({
			heading: "Text",
			columns: 3,
			body: html`<p>
					Words alone, in columns. A page of text is where an argument is made
					at length, and where a reader slows down.
				</p>
				<p>
					The heading runs across the columns. Paragraphs flow from one to the
					next.
				</p>
				<p>Three columns here; two unless a page says.</p>`,
		}),
		starters.quote({
			quote: "A portfolio should look like its author, not like its framework.",
			by: "The reason for this page",
		}),
		starters.compare({
			heading: "Compare",
			body: "Two pictures to tell apart.",
			before: picture("before", "#d0d0d0"),
			after: picture("after", "#f0c8a0"),
		}),
		starters.gallery({
			columns: 4,
			media: Array.from({ length: 8 }, (_, index) =>
				figure(
					picture(
						String(index + 1),
						index % 2 ? "#c3d6d2" : "#d6cfc3",
						1000,
						1000,
					),
				),
			),
		}),
		starters.full({
			heading: "Full",
			body: "One picture to the edges, with words over its foot.",
			picture: picture("full bleed", "#b8c4d6"),
		}),
	],
};
