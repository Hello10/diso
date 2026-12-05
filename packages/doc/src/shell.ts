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
	markdownPath,
	NOT_FOUND,
	type Page,
	type Site,
	tabTitle,
} from "./site";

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
	return site.pages.some((page) => page.path === NOT_FOUND)
		? site.pages
		: [...site.pages, notFound];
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

/** The pages listed in the navigation, by group, in the order they are given. */
function groups(site: Site): Array<{ name: string; pages: Page[] }> {
	const all: Array<{ name: string; pages: Page[] }> = [];
	for (const page of site.pages) {
		if (page.path === NOT_FOUND || page.unlisted) continue;
		const name = page.group ?? "";
		let group = all.find((each) => each.name === name);
		if (!group) {
			group = { name, pages: [] };
			// Pages without a group come first.
			if (name) all.push(group);
			else all.unshift(group);
		}
		group.pages.push(page);
	}
	return all;
}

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
	const listed = groups(site);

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
				event.preventDefault();
				go(`${to.pathname}${to.search}${to.hash}`);
			};
			onMount(() => {
				host.addEventListener("click", onClick);
				onCleanup(() => host.removeEventListener("click", onClick));
				if (window.location.hash) scrollToAddress();
			});

			const item = (each: Page): unknown =>
				html`<li>
					<a
						href=${each.path}
						aria-current=${() => (page.value === each ? "page" : null)}
						>${each.title}</a
					>
				</li>`;

			return html`
				<header class="docs-header">
					<a class="docs-title" href="/">${site.title}</a>
					${search(host)}
					<nav>
						${(site.links ?? []).map(
							(link) => html`<a href=${link.href}>${link.label}</a>`,
						)}
					</nav>
				</header>
				<div
					class=${() => (shown.value?.page.wide ? "docs-body wide" : "docs-body")}
				>
					<nav class="docs-nav" aria-label="Pages">
						${listed.map(
							(group) => html`
								${group.name ? html`<h2>${group.name}</h2>` : nothing}
								<ul>
									${group.pages.map(item)}
								</ul>
							`,
						)}
					</nav>
					<main class="docs-page">
						<article data-path=${() => shown.value?.page.path}>
							${() => shown.value?.content.draw()}
						</article>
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
