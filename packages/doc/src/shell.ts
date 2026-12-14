import {
	createMemoryHistory,
	type MatchResult,
	type RouteConfig,
	useRouter,
} from "@diso.io/groutcho";
import {
	computed,
	define,
	effect,
	html,
	nothing,
	onCleanup,
	onMount,
	signal,
} from "@diso.io/hype";

import { search } from "./search";
import {
	type Content,
	type Group,
	isGroup,
	markdownPath,
	nameOf,
	NOT_FOUND,
	type Page,
	pagesOf,
	type Site,
	groupsOf,
	tabTitle,
} from "./site";
import { theme } from "./theme";

const notFound: Page = {
	path: NOT_FOUND,
	title: "Not found",
	draw: () =>
		html`<h1>Not found</h1>
			<p>There is no page here. <a href="/">Go to the start</a>.</p>`,
};

const notFoundOf = (pages: Page[]): Page =>
	pages.find((page) => page.path === NOT_FOUND) ?? notFound;

/** The site's pages, with a page for unknown addresses unless the site has its own. */
export function allPages(site: Site): Page[] {
	const pages = pagesOf(site.pages);
	return pages.some((page) => page.path === NOT_FOUND)
		? pages
		: [...pages, notFound];
}

/** What each page shows, once it is known. */
const contents = new WeakMap<Page, Content>();

/** What a page shows, if it is here already: its own `draw`, or what `load` brought. */
function contentNow(page: Page): Content | undefined {
	const have = contents.get(page);
	if (have || page.load) return have;
	const own: Content = {
		draw: page.draw ?? (() => nothing),
		...(page.headings ? { headings: page.headings } : {}),
		...(typeof page.markdown === "string" ? { markdown: page.markdown } : {}),
	};
	contents.set(page, own);
	return own;
}

/** What a page shows, fetched if it has to be. A page is fetched once. */
export async function contentOf(page: Page): Promise<Content> {
	const have = contentNow(page);
	if (have) return have;
	const loaded = await (page.load as () => Promise<Content>)();
	contents.set(page, loaded);
	return loaded;
}

/** Whether something is listed in the navigation: a page that is, or a group that holds one. */
const isListed = (item: Page | Group): boolean =>
	isGroup(item)
		? item.pages.some(isListed)
		: item.path !== NOT_FOUND && !item.unlisted;

/** Scroll to what the address names: the element a `#fragment` is the id of, or the top. */
function scrollToAddress(): void {
	let id = window.location.hash.slice(1);
	try {
		id = decodeURIComponent(id);
	} catch {
		// Not an encoded id, so it is looked for as written.
	}
	const target = id ? document.getElementById(id) : null;
	if (target) target.scrollIntoView();
	else window.scrollTo(0, 0);
}

/**
 * Define `<diso-docs>` as this site: its header, navigation, the page for the
 * current address, and the headings on that page. A link to another page of
 * the site, written anywhere inside it, goes there without loading the page
 * again.
 *
 * ```ts
 * docs({ title: "My library", pages: [{ path: "/", ...readme }] });
 * ```
 *
 * ```html
 * <diso-docs></diso-docs>
 * ```
 */
export function docs(site: Site): void {
	const pages = allPages(site);
	const routes: Record<string, RouteConfig> = Object.fromEntries(
		pages.map((page) => [
			page.path,
			{ pattern: page.path, page, title: tabTitle(site, page) },
		]),
	);

	const start = (): void =>
		define("diso-docs", { props: { path: "" } }, ({ path }, host) => {
			const { match, go } = useRouter(
				{
					routes,
					redirects: {
						NotFound: (found: MatchResult | false) =>
							found ? false : NOT_FOUND,
					},
					// A path is given when the page is being written to a string.
					...(path.value ? { history: createMemoryHistory(path.value) } : {}),
				},
				// The page is drawn after the address changes, so scroll once it is.
				{ scrollBehavior: () => setTimeout(scrollToAddress) },
			);
			const page = computed(() => match.value.route?.page as Page | undefined);
			// What is on screen: the page for the address once its content is here.
			// Until then the page before it stays.
			const shown = signal<{ page: Page; content: Content } | undefined>(
				undefined,
			);
			effect(() => {
				const now = page.value;
				if (!now) return;
				const content = contentNow(now);
				if (content) {
					shown.value = { page: now, content };
					return;
				}
				void contentOf(now).then((loaded) => {
					if (page.value !== now) return;
					shown.value = { page: now, content: loaded };
					setTimeout(scrollToAddress);
				});
			});

			const onClick = (event: MouseEvent): void => {
				if (
					event.defaultPrevented ||
					event.button !== 0 ||
					event.metaKey ||
					event.ctrlKey ||
					event.shiftKey ||
					event.altKey
				) {
					return;
				}
				const anchor = (event.target as Element).closest("a");
				if (!anchor || anchor.target || anchor.hasAttribute("download")) return;
				const to = new URL(anchor.href, window.location.href);
				if (to.origin !== window.location.origin) return;
				// A link to a place on this page is the browser's to follow, and so is one to a file.
				if (to.pathname === window.location.pathname && to.hash) return;
				if (/\.\w+$/.test(to.pathname)) return;
				// So is one to something else the site's host serves beside the docs.
				if (!routes[to.pathname.replace(/(.)\/$/, "$1")]) return;
				event.preventDefault();
				go(`${to.pathname}${to.search}${to.hash}`);
			};
			onMount(() => {
				host.addEventListener("click", onClick);
				onCleanup(() => host.removeEventListener("click", onClick));
				if (window.location.hash) scrollToAddress();
			});

			/** The listed pages, in the order the navigation has them. */
			const ordered = pagesOf(site.pages).filter(isListed);

			const item = (each: Page): unknown =>
				html`<li>
					<a
						href=${each.path}
						aria-current=${() => (page.value === each ? "page" : null)}
						>${each.title}</a
					>
				</li>`;

			const titled = (group: Group): unknown =>
				group.link
					? html`${group.title}
							<a class="docs-group-link" href=${group.link.href}
								>${group.link.label}</a
							>`
					: group.title;

			// A group inside a group opens when the page being read is in it, or
			// when the reader opens it, and then stays open until the reader closes
			// it: reading another page never closes one, so the list does not jump.
			const group = (each: Group, depth: number): unknown => {
				const inside = pagesOf(each.pages);
				const chosen = signal<boolean | undefined>(undefined);
				const reading = (): boolean =>
					page.value !== undefined && inside.includes(page.value);
				effect(() => {
					if (reading()) chosen.value = true;
				});
				const open = (): boolean => chosen.value ?? reading();
				return html`<li>
					<details ?open=${open}>
						<summary
							@click=${(event: Event) => {
								// Opening a group goes to its first page.
								event.preventDefault();
								const first = inside.find(isListed);
								if (open()) {
									chosen.value = false;
									return;
								}
								chosen.value = true;
								if (first) go(first.path);
							}}
						>
							${titled(each)}
						</summary>
						${list(each.pages, depth + 1)}
					</details>
				</li>`;
			};

			// A group at the top is a heading.
			const list = (items: Array<Page | Group>, depth: number): unknown =>
				html`<ul>
					${items.filter(isListed).map((each) => {
						if (!isGroup(each)) return item(each);
						return depth === 0
							? html`<li>
									<h2>${titled(each)}</h2>
									${list(each.pages, 1)}
								</li>`
							: group(each, depth);
					})}
				</ul>`;

			return html`
				<header class="docs-header">
					<div class="docs-brand">
						${
							site.logo
								? html`<a
										class=${site.logo.invert ? "docs-logo docs-logo-invert" : "docs-logo"}
										href=${site.logo.href ?? "/"}
										><img src=${site.logo.src} alt=${site.logo.alt}
									/></a>`
								: nothing
						}
						<a class="docs-title" href="/">${site.title}</a>
					</div>
					${search(host)}
					<nav>
						${(site.links ?? []).map(
							(link) => html`<a href=${link.href}>${link.label}</a>`,
						)}
						${theme()}
					</nav>
				</header>
				<div
					class=${() => (shown.value?.page.wide ? "docs-body wide" : "docs-body")}
				>
					<nav class="docs-nav" aria-label="Pages">${list(site.pages, 0)}</nav>
					<main class="docs-page">
						<article data-path=${() => shown.value?.page.path}>
							${() => {
								// The groups the page is in, above it: where it is in the site.
								const now = shown.value?.page;
								const groups = now ? (groupsOf(site.pages, now) ?? []) : [];
								if (groups.length === 0) return nothing;
								// What the nearest group documents, such as its package.
								const link = [...groups]
									.reverse()
									.find((each) => each.link)?.link;
								return html`<p class="docs-crumbs">
									${groups.map((each) => each.title).join(" › ")}
									${
										link
											? html`<a href=${link.href}>${link.label}</a>`
											: nothing
									}
								</p>`;
							}}
							${() => {
								const now = shown.value;
								return now?.content.draw(now.page.title);
							}}
						</article>
						${() => {
							// The pages before and after this one, as the navigation orders them.
							const at = shown.value ? ordered.indexOf(shown.value.page) : -1;
							if (at === -1) return nothing;
							const turn = (to: Page | undefined, way: string): unknown =>
								to
									? html`<a
											class=${`docs-turn-${way.toLowerCase()}`}
											href=${to.path}
										>
											<small>${way}</small>
											${nameOf(site, to).join(" › ")}
										</a>`
									: nothing;
							return html`<nav
								class="docs-turn"
								aria-label="Previous and next page"
							>
								${turn(ordered[at - 1], "Previous")}
								${turn(ordered[at + 1], "Next")}
							</nav>`;
						}}
						${() => {
							const now = shown.value?.page;
							if (!now?.markdown) return nothing;
							return html`<p class="docs-markdown">
								<a href=${markdownPath(now)}>This page as Markdown</a>
							</p>`;
						}}
					</main>
					<nav class="docs-headings" aria-label="On this page">
						${() => {
							const headings = shown.value?.content.headings ?? [];
							if (headings.length === 0) return nothing;
							return html`<h2>On this page</h2>
								<ul>
									${headings.map(
										(heading) =>
											html`<li class=${`level-${heading.level}`}>
												<a href=${`#${heading.id}`}>${heading.text}</a>
											</li>`,
									)}
								</ul>`;
						}}
					</nav>
				</div>
			`;
		});

	// Writing to a string: everything a page shows was fetched before this.
	if (typeof window === "undefined") {
		start();
		return;
	}
	// In the page: fetch what the first page shows before drawing, so the
	// markup written for it stays on screen until the same content replaces it.
	const here = window.location.pathname.replace(/(.)\/$/, "$1");
	const first = pages.find((page) => page.path === here) ?? notFoundOf(pages);
	void contentOf(first).then(start, start);
}
