import type { Chrome } from "./chrome";
import type { Theme } from "./theme";

/** What a project shows: its sheets, drawn in the order written. */
export interface Content {
	/**
	 * Returns the project's sheets: anything a hype template takes. It is
	 * given the project's title, for its top heading.
	 */
	draw: (title: string) => unknown;
}

/**
 * One project of a portfolio. What it shows is either on the project itself,
 * as `draw`, or fetched the first time it is opened, by `load`.
 */
export interface Project extends Partial<Content> {
	/** Where the project is served, such as `/bandrider`. */
	path: string;
	title: string;
	/** A line under the title on the cover and in the contents. */
	summary?: string;
	/** When the work was made, as it should read: "2025", "2025–2026". */
	year?: string;
	/** What the author did on it: "Design, engineering". */
	role?: string;
	/** An image that stands for the project in the contents. */
	cover?: string;
	/**
	 * Leave the project out of the header, the contents and the numbering, for
	 * pages that are not a project, such as a closing page. It is still printed.
	 */
	unlisted?: boolean;
	/** Fetches what the project shows, the first time it is opened. */
	load?: () => Promise<Content>;
}

/** A link on the cover and in the header, such as the author's site. */
export interface Link {
	label: string;
	href: string;
}

/**
 * A small mark shown beside the author in the header, such as the logo of
 * the studio the work was made at. Folio has none of its own.
 */
export interface Logo {
	/** The image's address. */
	src: string;
	/** What the image is, for a reader who cannot see it. */
	alt: string;
	/** Where it goes when followed, such as the studio's site. The start page unless given. */
	href?: string;
}

/** The size of a printed sheet, which every sheet on screen keeps the shape of. */
export interface Sheet {
	/** A CSS length, such as `11in` or `297mm`. */
	width: string;
	height: string;
}

/** A portfolio: who made it, and their projects in the order they are shown. */
export interface Portfolio {
	/** The portfolio's title, on the cover and in the browser tab. */
	title: string;
	/** Whose work it is. */
	author: string;
	/** One or two sentences on the work, on the cover. */
	description?: string;
	/** Links on the cover and in the header: a site, an email address. */
	links?: Link[];
	/** A small mark beside the author in the header. None unless given. */
	logo?: Logo;
	/**
	 * Where the portfolio is served, when that is not the root of its site:
	 * `/work` for a portfolio at `example.com/work`. In a Vite project this is
	 * `import.meta.env.BASE_URL`, which is what Vite's `base` is set to.
	 */
	base?: string;
	projects: Project[];
	/** How the pages look: type, colour, sizes, spacing and the sheet's size. */
	theme?: Theme;
	/** What surrounds the pages on screen: navigation, flow, header and footer. */
	chrome?: Chrome;
	/** The printed sheet, where `theme.sheet` does not give it. Landscape US Letter unless given. */
	sheet?: Sheet;
	/**
	 * Whether the PDF has a contents sheet after the cover, with a card for
	 * each project. The site's start page always has it. `true` unless given.
	 */
	contents?: boolean;
	/** The name of the PDF the build writes. `portfolio.pdf` unless given. */
	pdf?: string;
}

export const LETTER_LANDSCAPE: Sheet = { width: "11in", height: "8.5in" };

/** Where the whole portfolio is shown as one page: what the PDF is printed from. */
export const PRINT = "/print";

/** The path the page for an unknown address is served at. */
export const NOT_FOUND = "/404";

/** Where the portfolio is served, with no slash at its end: "" at the root. */
export const baseOf = (portfolio: Portfolio): string =>
	(portfolio.base ?? "").replace(/\/+$/, "");

/** A path within the portfolio as its address on the site. */
export const addressOf = (portfolio: Portfolio, path: string): string =>
	`${baseOf(portfolio)}${path}`;

/** The PDF's file name. */
export const pdfOf = (portfolio: Portfolio): string =>
	portfolio.pdf ?? "portfolio.pdf";

/** The sheet's size. */
export const sheetOf = (portfolio: Portfolio): Sheet =>
	portfolio.theme?.sheet ?? portfolio.sheet ?? LETTER_LANDSCAPE;

/** A project's title as the browser tab shows it. */
export const tabTitle = (portfolio: Portfolio, title?: string): string =>
	title && title !== portfolio.title
		? `${title} · ${portfolio.title}`
		: portfolio.title;

/** The projects listed in the header and the contents, and numbered. */
export const listed = (portfolio: Portfolio): Project[] =>
	portfolio.projects.filter((project) => !project.unlisted);
