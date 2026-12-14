import type { Chrome } from "@diso.io/folio";
import { html } from "@diso.io/hype";

/** What surrounds the pages on screen. None of it is printed but the running line. */
const chrome: Chrome = {
	nav: "side",
	// One long scroll through every project, as the PDF reads.
	sections: "single",
	flow: "scroll",
	footer: ({ portfolio: { author } }) =>
		html`<p>© ${author}. Made with folio.</p>`,
	running: {
		left: ({ project }) => project.title,
		right: ({ number }) => `No. ${number}`,
	},
};

export default chrome;
