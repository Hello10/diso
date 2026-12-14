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
	/**
	 * Returns what the page shows: anything a hype template takes. It is given
	 * the page's title, which a Markdown page shows as its top heading.
	 */
	draw: (title: string) => unknown;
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

/**
 * A small mark shown beside the title in the header, such as the logo of who
 * makes what the site documents. Doc has none of its own.
 */
export interface Logo {
	/** The image's address. */
	src: string;
	/** What the image is, for a reader who cannot see it. */
	alt: string;
	/** Where it goes when followed, such as the maker's site. The start page unless given. */
	href?: string;
	/** `true` for a dark mark of one colour, which is then drawn light in the dark theme. */
	invert?: boolean;
}

/** A link in the site's header, such as its repository. */
export interface Link {
	label: string;
	href: string;
}

/**
 * Pages listed together under a title in the site's navigation. A group can
 * hold groups, as deep as the site needs.
 */
export interface Group {
	title: string;
	/**
	 * Shown small beside the title, such as the name of the package the group
	 * documents, linked to where it is published.
	 */
	link?: Link;
	pages: Array<Page | Group>;
}

/** A docs site: its pages and groups of pages, in the order they are listed. */
export interface Site {
	title: string;
	/** One or two sentences on what the site documents. */
	description?: string;
	pages: Array<Page | Group>;
	links?: Link[];
	/** A small mark beside the title in the header. None unless given. */
	logo?: Logo;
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

/** Where the reader's choice of theme is kept in the browser. */
export const THEME_KEY = "docs-theme";

/** Where the site's search index is served. */
export const SEARCH_INDEX = "/search.json";

/** The path the page for an unknown address is served at. */
export const NOT_FOUND = "/404";

export const isGroup = (item: Page | Group): item is Group => "pages" in item;

/** Every page in a list of pages and groups, in order. */
export function pagesOf(items: ReadonlyArray<Page | Group>): Page[] {
	return items.flatMap((item) => (isGroup(item) ? pagesOf(item.pages) : item));
}

/** The groups a page is in, outermost first. */
export function groupsOf(
	items: ReadonlyArray<Page | Group>,
	page: Page,
): Group[] | undefined {
	for (const item of items) {
		if (item === page) return [];
		const inside = isGroup(item) ? groupsOf(item.pages, page) : undefined;
		if (inside) return [item as Group, ...inside];
	}
	return undefined;
}

/** The titles of the groups a page is in, outermost first. */
export const placeOf = (
	items: ReadonlyArray<Page | Group>,
	page: Page,
): string[] => (groupsOf(items, page) ?? []).map((group) => group.title);

/**
 * What a page is called where its place in the site does not show: its title,
 * after the titles of its groups when another page has the same title.
 */
export function nameOf(site: Site, page: Page): string[] {
	const same = pagesOf(site.pages).filter((each) => each.title === page.title);
	return same.length > 1
		? [...placeOf(site.pages, page), page.title]
		: [page.title];
}

/** A page's title as the browser tab shows it. */
export function tabTitle(site: Site, page: Page): string {
	return page.title === site.title
		? site.title
		: [...nameOf(site, page).reverse(), site.title].join(" · ");
}

/** Where a page's Markdown is served: the page's path with `.md` on the end. */
export function markdownPath(page: Page): string {
	return page.path === "/" ? "/index.md" : `${page.path}.md`;
}

/** A folder's pages by name, as `pages` takes them: a name, or names under a title. */
export type Named =
	| string
	| { title: string; link?: Link; pages: readonly Named[] };

/**
 * The pages of a folder, in the order and groups given. `files` is each
 * file's page by its path, as `import.meta.glob` gives them. A page is named
 * here by its file's path inside the folder, without the extension, and is
 * served there: `guide/install.md` is `guide/install`, at `/guide/install`.
 * An `index` is served at its folder: the one at the top at `/`.
 *
 * ```ts
 * pages(import.meta.glob("../docs/**\/*.md", { eager: true, import: "default" }), [
 *   "index",
 *   { title: "Guide", pages: ["guide/install", "guide/theming"] },
 * ]);
 * ```
 *
 * A name with no file, and a file that is not named, are both errors, so the
 * list and the folder cannot drift apart.
 */
export function pages(
	files: Record<string, unknown>,
	names: readonly Named[],
): Array<Page | Group> {
	// The folder is as much of their paths as every file shares.
	const folders = Object.keys(files).map((file) =>
		file.split("/").slice(0, -1),
	);
	const first = folders[0] ?? [];
	const differs = first.findIndex((part, index) =>
		folders.some((folder) => folder[index] !== part),
	);
	const depth = Math.min(
		differs === -1 ? first.length : differs,
		...folders.map((folder) => folder.length),
	);
	const named = new Map(
		Object.entries(files).map(([file, page]) => [
			file
				.split("/")
				.slice(depth)
				.join("/")
				.replace(/\.[^.]+$/, ""),
			page as Omit<Page, "path">,
		]),
	);
	const list = (items: readonly Named[]): Array<Page | Group> =>
		items.map((item) => {
			if (typeof item !== "string") {
				return {
					title: item.title,
					...(item.link ? { link: item.link } : {}),
					pages: list(item.pages),
				};
			}
			const page = named.get(item);
			if (!page)
				throw new Error(`doc: there is no file for the page "${item}"`);
			named.delete(item);
			return { ...page, path: `/${item}`.replace(/\/?index$/, "") || "/" };
		});
	const listed = list(names);
	if (named.size > 0) {
		throw new Error(
			`doc: these files are not listed as pages: ${[...named.keys()].join(", ")}`,
		);
	}
	return listed;
}
