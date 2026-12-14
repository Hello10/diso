import { html, renderToString } from "@diso.io/hype";

import {
	addressOf,
	NOT_FOUND,
	type Portfolio,
	PRINT,
	tabTitle,
} from "./portfolio";
import { contentOf, folio } from "./shell";

/** One page of a portfolio as markup. */
export interface RenderedPage {
	/** The page's path within the portfolio, without the portfolio's `base`. */
	path: string;
	/** The title the browser tab shows. */
	title: string;
	/** What goes inside `<diso-folio>` when this page is the one shown. */
	html: string;
}

const OPEN = /^<diso-folio[^>]*>/;
const CLOSE = /<\/diso-folio>$/;

/**
 * Every page of a portfolio as markup: the cover, each project, the whole of
 * it at `/print`, and the page for unknown addresses. Needs no DOM.
 */
export async function renderPages(
	portfolio: Portfolio,
): Promise<RenderedPage[]> {
	await Promise.all(portfolio.projects.map(contentOf));
	folio(portfolio);
	const pages = [
		{ path: "/", title: tabTitle(portfolio) },
		...portfolio.projects.map((project) => ({
			path: project.path,
			title: tabTitle(portfolio, project.title),
		})),
		{ path: PRINT, title: tabTitle(portfolio) },
		{ path: NOT_FOUND, title: tabTitle(portfolio, "Not found") },
	];
	return pages.map((page) => ({
		...page,
		html: renderToString(
			html`<diso-folio path=${addressOf(portfolio, page.path)}></diso-folio>`,
		)
			.replace(OPEN, "")
			.replace(CLOSE, ""),
	}));
}
