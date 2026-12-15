import type { Portfolio, Project } from "./portfolio";

/** What the parts of the chrome are given to draw from. */
export interface ChromeContext {
	portfolio: Portfolio;
	/** The projects the navigation lists. */
	projects: Project[];
	/** The project being shown, if one is. */
	project?: Project;
	/** Where the PDF is served. */
	pdf: string;
}

/** What a sheet's running line is given. */
export interface RunningContext {
	project: Project;
	/** The project's number among those listed, as it is written: "02". */
	number: string;
}

/**
 * What surrounds the sheets on screen: where the navigation is, how a reader
 * moves through the sheets, and what is above and below them. None of it is
 * printed, but for the running line, which is part of each sheet.
 *
 * ```ts
 * chrome: { nav: "side", flow: "paged", footer: () => html`<p>© Ada</p>` }
 * ```
 */
export interface Chrome {
	/**
	 * Where the projects are listed. `side` lists them down the left of a wide
	 * window and across the top of a narrow one. `top` keeps them across the
	 * top at any width. `none` leaves a header with the title, the author and the PDF
	 * alone. `side` unless given. The PDF's button is in all three.
	 */
	nav?: "top" | "side" | "none";
	/**
	 * How the sheets are moved through. `scroll` lays them down the page.
	 * `paged` shows one at a time, fitted to the window, turned with the arrow
	 * keys, the space bar or a scroll. `scroll` unless given.
	 */
	flow?: "scroll" | "paged";
	/**
	 * How the projects are divided. `single` puts every project on the start
	 * page, one after another, so the whole portfolio is one long scroll, as
	 * its PDF is: the navigation scrolls within it and marks the project being
	 * read. `routes` gives each project its own address. `single` unless given.
	 */
	sections?: "routes" | "single";
	/** Draws the header in place of the one built in, or `false` for none. */
	header?: false | ((context: ChromeContext) => unknown);
	/** Draws a footer under the sheets. None unless given. */
	footer?: false | ((context: ChromeContext) => unknown);
	/** `false` leaves out the links to the project before and after. */
	turn?: boolean;
	/**
	 * What stands between one project and the next where every project is on
	 * one page, so a reader scrolling sees that another has begun: the number,
	 * title, year and role of the project, unless a function draws something
	 * else. `false` leaves it out. It is not printed.
	 */
	divider?: false | ((context: RunningContext) => unknown);
	/**
	 * The small line at the head of each sheet of a listed project, and the
	 * page number at its foot in print. `false` leaves both out. `left` and
	 * `right` give the line's two ends as text: the number and title, and the
	 * year and role, unless given.
	 */
	running?:
		| false
		| {
				left?: (context: RunningContext) => string;
				right?: (context: RunningContext) => string;
				/** `false` leaves the page numbers out of the print. */
				pageNumbers?: boolean;
		  };
}
