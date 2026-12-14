import type { Theme } from "@diso.io/folio";

/** How the pages look: type, colour, sizes, spacing and the printed sheet. */
const theme: Theme = {
	fonts: {
		body: '"Iowan Old Style", "Palatino Linotype", Georgia, serif',
		display: '"Helvetica Neue", Helvetica, Arial, sans-serif',
	},
	colors: {
		paper: "#faf6ee",
		desk: "#e9e3d6",
		accent: "#d4380d",
		quiet: "#7a7263",
	},
	scale: { base: "1.55cqw", h2: "2.2em" },
	margin: "5.5cqw",
	sheet: { width: "297mm", height: "210mm" },
};

export default theme;
