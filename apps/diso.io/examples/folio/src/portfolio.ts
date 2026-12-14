import type { Portfolio } from "@diso.io/folio";

import chrome from "./chrome";
import free from "./projects/free";
import garden from "./projects/garden";
import theme from "./theme";

/** The portfolio: whose it is, its projects in order, and the two things that set its look. */
const portfolio: Portfolio = {
	title: "Folio example",
	author: "Someone Anywhere",
	description:
		"One of everything: each starter, a free page, a theme and a chrome.",
	links: [{ label: "Docs", href: "https://diso.io/folio" }],
	// Where it is served. The docs site serves it under /folio/example/live,
	// and its dev server says so itself.
	base: import.meta.env.VITE_FOLIO_BASE ?? import.meta.env.BASE_URL,
	projects: [
		{
			path: "/garden",
			...garden,
			summary: "One of each starter.",
			year: "2026",
			role: "Layout",
		},
		{
			path: "/free",
			...free,
			summary: "Pages drawn freely.",
			year: "2026",
			role: "CSS",
		},
	],
	theme,
	chrome,
};

export default portfolio;
