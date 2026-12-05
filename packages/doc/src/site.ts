/** A heading inside a page, for the list of what is on it. */
export interface Heading {
	/** 2 for `<h2>`, 3 for `<h3>`. */
	level: number;
	text: string;
	/** The heading element's `id`, which a `#fragment` link goes to. */
	id: string;
}

/** What a page shows. */
export interface Content {
	/** Returns what the page shows: anything a hype template takes. */
	draw: () => unknown;
	/** The headings on the page, listed beside it. */
	headings?: Heading[];
	/**
	 * The page as Markdown, served beside it with `.md` on the end for a reader
	 * that is a program. A Markdown file imported as a page carries its own
	 * while the site is being built.
	 */
	markdown?: string;
}

/**
 * One page of a site. What it shows is either on the page itself, as `draw`,
 * or fetched when the page is first opened, by `load`. A Markdown file
 * imported as a module gives `title`, `markdown` and `load`.
 */
export interface Page extends Partial<Omit<Content, "markdown">> {
	/** Where the page is served, such as `/` or `/guide/install`. */
	path: string;
	title: string;
	/** The heading the page is listed under in the site's navigation. Pages without one come first. */
	group?: string;
	/**
	 * Fetches what the page shows, the first time it is opened. With it, the
	 * page's content is not part of what every visitor downloads.
	 *
	 * ```ts
	 * { path: "/playground", title: "Playground", load: () => import("./playground").then((m) => m.default) }
	 * ```
	 */
	load?: () => Promise<Content>;
	/**
	 * `true` says the page has Markdown without carrying it: what a Markdown
	 * file's page has in the browser.
	 */
	markdown?: string | true;
	/** Give the page the full width, with no navigation or headings beside it. */
	wide?: boolean;
	/** Leave the page out of the navigation, for one the header links to. */
	unlisted?: boolean;
}

/** A link in the site's header, such as its repository. */
export interface Link {
	label: string;
	href: string;
}

/** A docs site: its pages, in the order they are listed. */
export interface Site {
	title: string;
	/** One or two sentences on what the site documents. */
	description?: string;
	pages: Page[];
	links?: Link[];
}

/** One part of a page as search reads it: a heading and the text under it. */
export interface SearchEntry {
	/** The page's path. */
	path: string;
	/** The page's title. */
	page: string;
	/** The heading the text is under, or empty for what comes before the first. */
	heading: string;
	/** The heading's `id`, or empty. */
	id: string;
	text: string;
}

/** Where the site's search index is served. */
export const SEARCH_INDEX = "/search.json";

/** The path the page for an unknown address is served at. */
export const NOT_FOUND = "/404";

/** A page's title as the browser tab shows it. */
export function tabTitle(site: Site, page: Page): string {
	return page.title === site.title
		? site.title
		: `${page.title} · ${site.title}`;
}

/** Where a page's Markdown is served: the page's path with `.md` on the end. */
export function markdownPath(page: Page): string {
	return page.path === "/" ? "/index.md" : `${page.path}.md`;
}

/**
 * The pages of a folder, in the order and groups given. `files` is each
 * file's page by its path, as `import.meta.glob` gives them; a page is named
 * here by its file's name without the extension. The page named `index` is
 * served at `/`, and the rest at their names.
 *
 * ```ts
 * pages(import.meta.glob("../docs/*.md", { eager: true, import: "default" }), [
 *   { group: "Guide", pages: ["index", "install"] },
 * ]);
 * ```
 *
 * A name with no file, and a file that is not named, are both errors, so the
 * list and the folder cannot drift apart.
 */
export function pages(
	files: Record<string, unknown>,
	groups: ReadonlyArray<{ group?: string; pages: readonly string[] }>,
): Page[] {
	const named = new Map(
		Object.entries(files).map(([file, page]) => [
			(file.split("/").pop() ?? file).replace(/\.[^.]+$/, ""),
			page as Omit<Page, "path" | "group">,
		]),
	);
	const listed = groups.flatMap((group) =>
		group.pages.map((name) => {
			const page = named.get(name);
			if (!page)
				throw new Error(`doc: there is no file for the page "${name}"`);
			named.delete(name);
			return {
				...page,
				path: name === "index" ? "/" : `/${name}`,
				...(group.group ? { group: group.group } : {}),
			};
		}),
	);
	if (named.size > 0) {
		throw new Error(
			`doc: these files are not listed as pages: ${[...named.keys()].join(", ")}`,
		);
	}
	return listed;
}
