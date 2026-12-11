/** What a project shows: its sheets, drawn in the order written. */
export interface Content {
	/**
	 * Returns the project's sheets: anything a hype template takes. It is
	 * given the project's title, which a Markdown project shows as its top
	 * heading.
	 */
	draw: (title: string) => unknown;
}

/**
 * One project of a portfolio. What it shows is either on the project itself,
 * as `draw`, or fetched the first time it is opened, by `load`. A Markdown
 * file imported as a module gives `title` and `load`.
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
	projects: Project[];
	/** The printed sheet. Landscape US Letter unless given. */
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

/** The PDF's file name. */
export const pdfOf = (portfolio: Portfolio): string =>
	portfolio.pdf ?? "portfolio.pdf";

/** The sheet's size. */
export const sheetOf = (portfolio: Portfolio): Sheet =>
	portfolio.sheet ?? LETTER_LANDSCAPE;

/** A project's title as the browser tab shows it. */
export const tabTitle = (portfolio: Portfolio, title?: string): string =>
	title && title !== portfolio.title
		? `${title} · ${portfolio.title}`
		: portfolio.title;

/** The projects listed in the header and the contents, and numbered. */
export const listed = (portfolio: Portfolio): Project[] =>
	portfolio.projects.filter((project) => !project.unlisted);
