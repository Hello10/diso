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

import type { ChromeContext } from "./chrome";
import {
	type Content,
	listed,
	addressOf,
	baseOf,
	NOT_FOUND,
	pdfOf,
	type Portfolio,
	PRINT,
	type Project,
	sheetOf,
	tabTitle,
} from "./portfolio";
import { themeStyle } from "./theme";

/** What each project shows, once it is known. */
const contents = new WeakMap<Project, Content>();

/** What a project shows, if it is here already: its own `draw`, or what `load` brought. */
function contentNow(project: Project): Content | undefined {
	const have = contents.get(project);
	if (have || project.load) return have;
	const own: Content = { draw: project.draw ?? (() => nothing) };
	contents.set(project, own);
	return own;
}

/** What a project shows, fetched if it has to be. A project is fetched once. */
export async function contentOf(project: Project): Promise<Content> {
	const have = contentNow(project);
	if (have) return have;
	const loaded = await (project.load as () => Promise<Content>)();
	contents.set(project, loaded);
	return loaded;
}

/** The portfolio's own pages: its cover, the whole of it in print, and the page for unknown addresses. */
type Place = "cover" | "print" | "missing";

interface Route {
	place?: Place;
	project?: Project;
}

/** The sizes a reader can show the sheets at: 1 is fitted to the window. */
const ZOOMS = [1, 1.25, 1.5, 2, 3];

/** Where a reader's choice of where the projects are listed is kept. */
const NAV_KEY = "folio-nav";

/** What the button that moves the projects does, from where they are. */
const switchLabel = (nav: string): string =>
	nav === "side"
		? "List the projects across the top"
		: "List the projects down the side";

/** Whether a key was pressed while writing in a field, where it is the field's. */
const typing = (event: KeyboardEvent): boolean =>
	Boolean(
		(event.target as HTMLElement | null)?.closest(
			"input, textarea, select, [contenteditable]",
		),
	);

/** What a link reads as, without the `mailto:` or `https://`. */
const shortHref = (href: string): string =>
	href
		.replace(/^mailto:/, "")
		.replace(/^https?:\/\//, "")
		.replace(/\/$/, "");

/** A project's place on a page that holds every project: its path as an id. */
const anchorOf = (project: Project): string =>
	project.path.replace(/^\/+|\/+$/g, "").replace(/\//g, "-") || "start";

/** Where a link to a project goes: its own address, or its place on the start page. */
const hrefOf = (portfolio: Portfolio, project: Project): string =>
	portfolio.chrome?.sections !== "routes"
		? `${addressOf(portfolio, "/")}#${anchorOf(project)}`
		: addressOf(portfolio, project.path);

/**
 * The first sheet: the title, whose work it is, the projects with what each
 * is in a line, and how to reach the author.
 */
export const coverSheet = (portfolio: Portfolio): unknown => html`
	<section class="folio-sheet folio-cover" data-layout="cover">
		<div class="folio-words">
			<p class="folio-author">${portfolio.author}</p>
			<h1>${portfolio.title}</h1>
			${
				portfolio.description
					? html`<p class="folio-description">${portfolio.description}</p>`
					: nothing
			}
			<ol class="folio-index">
				${listed(portfolio).map(
					(project) =>
						html`<li>
							<a href=${hrefOf(portfolio, project)}>${project.title}</a>
							${project.summary ? html`<span>${project.summary}</span>` : nothing}
						</li>`,
				)}
			</ol>
			${
				(portfolio.links ?? []).length > 0
					? html`<ul class="folio-links">
							${(portfolio.links ?? []).map(
								(link) =>
									html`<li>
										<span>${link.label}</span>
										<a href=${link.href}>${shortHref(link.href)}</a>
									</li>`,
							)}
						</ul>`
					: nothing
			}
		</div>
	</section>
`;

/** The projects, numbered, each with what it is and when. */
export const contentsSheet = (portfolio: Portfolio): unknown => html`
	<section class="folio-sheet folio-contents" data-layout="contents">
		<div class="folio-words">
			<h2>Projects</h2>
			<ol>
				${listed(portfolio).map(
					(project, index) =>
						html`<li>
							<a href=${hrefOf(portfolio, project)}>
								${
									project.cover
										? html`<img src=${project.cover} alt="" />`
										: nothing
								}
								<span class="folio-number"
									>${String(index + 1).padStart(2, "0")}</span
								>
								<strong>${project.title}</strong>
								${project.summary ? html`<span>${project.summary}</span>` : nothing}
								<small
									>${[project.year, project.role].filter(Boolean).join(" · ")}</small
								>
							</a>
						</li>`,
				)}
			</ol>
		</div>
	</section>
`;

const missingSheet = (portfolio: Portfolio): unknown => html`
	<section class="folio-sheet" data-layout="text">
		<div class="folio-words">
			<h1>Not found</h1>
			<p>
				There is nothing here.
				<a href=${addressOf(portfolio, "/")}>Go to the start</a>.
			</p>
		</div>
	</section>
`;

/**
 * What stands between one project and the next where every project is on one
 * page: the number and title of the project that begins. It is on screen
 * only, since in the PDF a new project begins a new page.
 */
function divider(
	portfolio: Portfolio,
	project: Project,
	number: string,
): unknown {
	const given = portfolio.chrome?.divider;
	if (project.unlisted || given === false) return nothing;
	const what = [project.year, project.role].filter(Boolean).join(" · ");
	return html`<header class="folio-divider">
		${
			given
				? given({ project, number })
				: html`<span class="folio-divider-number">${number}</span>
						<span class="folio-divider-title">${project.title}</span>
						${what ? html`<span class="folio-divider-what">${what}</span>` : nothing}`
		}
	</header>`;
}

/** A project's sheets, headed with its number, title and when it was made. */
function projectSheets(
	portfolio: Portfolio,
	project: Project,
	content: Content,
): unknown {
	const number = String(listed(portfolio).indexOf(project) + 1).padStart(
		2,
		"0",
	);
	const running = portfolio.chrome?.running;
	// Each sheet of a listed project is headed with a running line: its number
	// and title, and what it was, unless the chrome gives others.
	const lined = !project.unlisted && running !== false;
	const left =
		(running || undefined)?.left?.({ project, number }) ??
		`${number}\u2003${project.title}`;
	const right =
		(running || undefined)?.right?.({ project, number }) ??
		[project.year, project.role].filter(Boolean).join(" · ");
	const style = lined
		? `--folio-running-left: ${cssString(left)}; --folio-running-right: ${cssString(right)}`
		: "";
	return html`<article
		class=${lined ? "folio-project" : "folio-project folio-unlisted"}
		id=${anchorOf(project)}
		data-path=${project.path}
		style=${style}
	>
		${divider(portfolio, project, number)}${content.draw(project.title)}
	</article>`;
}

/** The sheet's size as the `--folio-sheet-*` values its layout is measured in. */
const sizeStyle = (portfolio: Portfolio): string => {
	const { width, height } = sheetOf(portfolio);
	// The sheet's shape on screen, when both sides are in the same unit.
	const unit = (length: string): string => length.replace(/^[\d.]+/, "");
	const ratio =
		unit(width) === unit(height)
			? `--folio-sheet-ratio: ${Number.parseFloat(width)} / ${Number.parseFloat(height)};`
			: "";
	return `--folio-sheet-width: ${width}; --folio-sheet-height: ${height}; ${ratio} ${themeStyle(portfolio.theme)}`;
};

/** Text as a CSS string, for `content: var(...)`. */
const cssString = (text: string): string =>
	`"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, " ")}"`;

/** Every project with its content, for the page the PDF is printed from. */
const everything = (portfolio: Portfolio): unknown =>
	html`${coverSheet(portfolio)}${portfolio.contents === false ? nothing : contentsSheet(portfolio)}${portfolio.projects.map(
		(project) => {
			const content = contentNow(project);
			return content ? projectSheets(portfolio, project, content) : nothing;
		},
	)}`;

/**
 * Define `<diso-folio>` as this portfolio: a header with the projects, and the
 * sheets for the current address. At `/` it shows the cover and the contents,
 * at a project's path that project's sheets, and at `/print` every sheet in
 * order, which is what the PDF is printed from.
 *
 * ```ts
 * folio({ title: "Work", author: "Me", projects: [{ path: "/one", ...one }] });
 * ```
 *
 * ```html
 * <diso-folio></diso-folio>
 * ```
 */
export function folio(portfolio: Portfolio): void {
	const home = addressOf(portfolio, "/");
	const missing = addressOf(portfolio, NOT_FOUND);
	const routes: Record<string, RouteConfig> = {
		[home]: {
			pattern: home,
			page: { place: "cover" },
			title: tabTitle(portfolio),
		},
		[addressOf(portfolio, PRINT)]: {
			pattern: addressOf(portfolio, PRINT),
			page: { place: "print" },
			title: tabTitle(portfolio),
		},
		[missing]: {
			pattern: missing,
			page: { place: "missing" },
			title: tabTitle(portfolio, "Not found"),
		},
		...Object.fromEntries(
			portfolio.projects.map((project) => [
				addressOf(portfolio, project.path),
				{
					pattern: addressOf(portfolio, project.path),
					page: { project },
					title: tabTitle(portfolio, project.title),
				},
			]),
		),
	};
	const pdf = addressOf(portfolio, `/${pdfOf(portfolio)}`);
	const chrome = portfolio.chrome ?? {};
	const single = chrome.sections !== "routes";
	const paged = chrome.flow === "paged";
	/** What the start page needs before it is drawn: every project, when it holds them all. */
	const needs = (now: Route): Project[] =>
		now.project
			? [now.project]
			: now.place === "print" || (single && now.place === "cover")
				? portfolio.projects
				: [];
	/** Scroll to what the address names: the project a `#fragment` is the id of, or the top. */
	const scrollToAddress = (behavior: ScrollBehavior = "auto"): void => {
		const target = document.getElementById(window.location.hash.slice(1));
		// A project has no box of its own, so its first sheet is what is scrolled to.
		if (target) {
			(
				target.querySelector(".folio-divider, .folio-sheet") ?? target
			).scrollIntoView({
				behavior,
			});
		} else window.scrollTo({ top: 0, behavior });
	};

	const start = (): void =>
		define("diso-folio", { props: { path: "" } }, ({ path }, host) => {
			const { match, go } = useRouter(
				{
					routes,
					redirects: {
						NotFound: (found: MatchResult | false) => (found ? false : missing),
					},
					...(path.value ? { history: createMemoryHistory(path.value) } : {}),
				},
				{ scrollBehavior: () => setTimeout(scrollToAddress) },
			);
			const route = computed(() => (match.value.route?.page ?? {}) as Route);
			// What is on screen: the route once what it shows is here. Until then
			// the one before it stays.
			const shown = signal<Route | undefined>(undefined);
			effect(() => {
				const now = route.value;
				const wanted = needs(now);
				if (wanted.every(contentNow)) {
					shown.value = now;
					return;
				}
				void Promise.all(wanted.map(contentOf)).then(() => {
					if (route.value !== now) return;
					shown.value = now;
					setTimeout(scrollToAddress);
				});
			});

			/** Which of these sheets is nearest the middle of the window. */
			const nearest = (sheets: HTMLElement[]): number => {
				const middle = window.innerHeight / 2;
				const distance = (sheet: HTMLElement): number => {
					const box = sheet.getBoundingClientRect();
					return Math.abs((box.top + box.bottom) / 2 - middle);
				};
				return sheets.reduce(
					(found, _, index) =>
						distance(sheets[index] as HTMLElement) <
						distance(sheets[found] as HTMLElement)
							? index
							: found,
					0,
				);
			};

			// How large the sheets are shown. They start fitted to the window, and
			// a reader makes them larger to see what is small on them.
			const zooms = chrome.zoom !== false;
			const zoom = signal(1);
			/** Show the sheets at a size, keeping what is in the middle of the window there. */
			const zoomTo = (to: number): void => {
				if (to === zoom.value) return;
				const room = host.querySelector<HTMLElement>(".folio-sheets");
				const sheets = [...host.querySelectorAll<HTMLElement>(".folio-sheet")];
				const held = sheets[nearest(sheets)];
				if (!room || !held) {
					zoom.value = to;
					return;
				}
				const middle = {
					x: room.getBoundingClientRect().left + room.clientWidth / 2,
					y: window.innerHeight / 2,
				};
				// Where the middle of the window is on the sheet, as shares of its sides.
				const was = held.getBoundingClientRect();
				const share = {
					x: (middle.x - was.left) / was.width,
					y: (middle.y - was.top) / was.height,
				};
				zoom.value = to;
				requestAnimationFrame(() => {
					const now = held.getBoundingClientRect();
					room.scrollLeft += now.left + share.x * now.width - middle.x;
					window.scrollBy(0, now.top + share.y * now.height - middle.y);
				});
			};
			/** One step larger or smaller. */
			const zoomBy = (by: 1 | -1): void => {
				const at = ZOOMS.indexOf(zoom.value) + by;
				zoomTo(ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, at))] ?? 1);
			};
			const onZoomKey = (event: KeyboardEvent): void => {
				if (event.metaKey || event.ctrlKey || event.altKey || typing(event)) {
					return;
				}
				if (event.key === "+" || event.key === "=") zoomBy(1);
				else if (event.key === "-" || event.key === "_") zoomBy(-1);
				else if (event.key === "0") zoomTo(1);
				else return;
				event.preventDefault();
			};
			// A sheet larger than the window is moved over by dragging it.
			const onDrag = (event: MouseEvent): void => {
				if (zoom.value === 1 || event.button !== 0) return;
				const target = event.target as Element;
				const room = host.querySelector<HTMLElement>(".folio-sheets");
				if (
					!room ||
					!target.closest(".folio-sheet") ||
					target.closest("a, button, input, textarea, select, video, iframe")
				) {
					return;
				}
				event.preventDefault();
				let { clientX: x, clientY: y } = event;
				const move = (to: MouseEvent): void => {
					room.scrollLeft -= to.clientX - x;
					window.scrollBy(0, y - to.clientY);
					x = to.clientX;
					y = to.clientY;
				};
				const end = (): void => {
					window.removeEventListener("mousemove", move);
					window.removeEventListener("mouseup", end);
				};
				window.addEventListener("mousemove", move);
				window.addEventListener("mouseup", end);
			};

			// Where the projects are listed. The portfolio says where they start,
			// and a reader with a wide window moves them, which is remembered.
			const nav = signal(chrome.nav ?? "side");
			const switches = chrome.navSwitch !== false && nav.value !== "none";
			const switchNav = (): void => {
				nav.value = nav.value === "side" ? "top" : "side";
				try {
					localStorage.setItem(NAV_KEY, nav.value);
				} catch {
					// Not remembered where the browser keeps nothing.
				}
			};

			/** Turn to the sheet after or before the one in the middle of the window. */
			const turnSheet = (by: 1 | -1): void => {
				const sheets = [...host.querySelectorAll<HTMLElement>(".folio-sheet")];
				const at = nearest(sheets);
				const to = sheets[at + by];
				if (to) {
					to.scrollIntoView({ block: "center", behavior: "smooth" });
					return;
				}
				// Past a project's last sheet is the next project, and before its first the one before.
				const project = shown.value?.project;
				if (!project) return;
				const next =
					portfolio.projects[portfolio.projects.indexOf(project) + by];
				if (next) go(addressOf(portfolio, next.path));
			};
			const onKey = (event: KeyboardEvent): void => {
				if (event.metaKey || event.ctrlKey || event.altKey || typing(event)) {
					return;
				}
				// A sheet larger than the window is scrolled over with the same keys.
				if (zoom.value !== 1) return;
				const by = ["ArrowRight", "ArrowDown", "PageDown", " "].includes(
					event.key,
				)
					? 1
					: ["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)
						? -1
						: 0;
				if (by === 0) return;
				event.preventDefault();
				turnSheet(by);
			};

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
				if (/\.\w+$/.test(to.pathname)) return;
				event.preventDefault();
				// A place on this page is scrolled to, as a reader of a long
				// document would scroll there.
				if (to.pathname === window.location.pathname) {
					window.history.pushState(null, "", `${to.pathname}${to.hash}`);
					scrollToAddress("smooth");
					return;
				}
				go(`${to.pathname}${to.search}${to.hash}`);
			};

			// On the page that holds every project, the one being read: the last
			// whose first sheet has reached the upper part of the window.
			const reading = signal<Project | undefined>(undefined);
			let waiting = false;
			const read = (): void => {
				waiting = false;
				let found: Project | undefined;
				for (const each of host.querySelectorAll<HTMLElement>(
					".folio-project",
				)) {
					const first = each.querySelector(".folio-sheet");
					if (!first) continue;
					if (first.getBoundingClientRect().top > window.innerHeight * 0.4) {
						break;
					}
					found = portfolio.projects.find(
						(project) => project.path === each.dataset.path,
					);
				}
				reading.value = found;
			};
			const onScroll = (): void => {
				if (waiting) return;
				waiting = true;
				requestAnimationFrame(read);
			};
			onMount(() => {
				host.addEventListener("click", onClick);
				onCleanup(() => host.removeEventListener("click", onClick));
				if (paged) {
					window.addEventListener("keydown", onKey);
					onCleanup(() => window.removeEventListener("keydown", onKey));
				}
				if (switches) {
					try {
						const kept = localStorage.getItem(NAV_KEY);
						if (kept === "side" || kept === "top") nav.value = kept;
					} catch {
						// Where the portfolio says, when the browser keeps nothing.
					}
				}
				if (zooms) {
					window.addEventListener("keydown", onZoomKey);
					host.addEventListener("mousedown", onDrag);
					onCleanup(() => {
						window.removeEventListener("keydown", onZoomKey);
						host.removeEventListener("mousedown", onDrag);
					});
				}
				if (single) {
					window.addEventListener("scroll", onScroll, { passive: true });
					onCleanup(() => window.removeEventListener("scroll", onScroll));
				}
				if (window.location.hash) scrollToAddress();
			});

			const body = (): unknown => {
				const now = shown.value;
				if (!now) return nothing;
				if (now.project) {
					const content = contentNow(now.project);
					return content
						? projectSheets(portfolio, now.project, content)
						: nothing;
				}
				if (now.place === "print") return everything(portfolio);
				if (now.place === "missing") return missingSheet(portfolio);
				if (single) return everything(portfolio);
				return html`${coverSheet(portfolio)}${contentsSheet(portfolio)}`;
			};

			const turns = (): unknown => {
				const project = shown.value?.project;
				if (!project || chrome.turn === false) return nothing;
				const at = portfolio.projects.indexOf(project);
				const turn = (to: Project | undefined, way: string): unknown =>
					to
						? html`<a
								class=${`folio-turn-${way.toLowerCase()}`}
								href=${addressOf(portfolio, to.path)}
							>
								<small>${way}</small>${to.title}
							</a>`
						: html`<a class=${`folio-turn-${way.toLowerCase()}`} href=${home}>
								<small>${way}</small>Contents
							</a>`;
				return html`<nav
					class="folio-turn"
					aria-label="Previous and next project"
				>
					${turn(portfolio.projects[at - 1], "Previous")}
					${turn(portfolio.projects[at + 1], "Next")}
				</nav>`;
			};

			const context = (): ChromeContext => {
				const project = shown.value?.project;
				return {
					portfolio,
					projects: listed(portfolio),
					pdf,
					...(project ? { project } : {}),
				};
			};

			// What the chrome asks for, as classes the stylesheet reads. The page
			// the PDF is printed from has none of it.
			const always = [
				"folio",
				...(chrome.running === false ? ["folio-no-running"] : []),
				...(chrome.running === false ||
				(chrome.running || undefined)?.pageNumbers === false
					? ["folio-no-numbers"]
					: []),
			];
			const names = (): string =>
				[
					...always,
					`folio-nav-${nav.value}`,
					`folio-flow-${chrome.flow ?? "scroll"}`,
					`folio-sections-${chrome.sections ?? "single"}`,
				].join(" ");
			const printing = [...always, "folio-printing"].join(" ");

			const header = (): unknown => {
				if (chrome.header === false) return nothing;
				if (chrome.header) {
					return html`<div class="folio-header-own">
						${chrome.header(context())}
					</div>`;
				}
				return html`<header class="folio-header">
					<div class="folio-brand">
						${
							portfolio.logo
								? html`<a class="folio-logo" href=${portfolio.logo.href ?? home}
										><img src=${portfolio.logo.src} alt=${portfolio.logo.alt}
									/></a>`
								: nothing
						}
						<div class="folio-names">
							<a class="folio-title" href=${home}>${portfolio.title}</a>
							<span class="folio-byline">${portfolio.author}</span>
						</div>
					</div>
					<nav aria-label="Projects">
						${
							chrome.nav === "none"
								? nothing
								: listed(portfolio).map(
										(project) =>
											html`<a
												href=${hrefOf(portfolio, project)}
												aria-current=${() =>
													shown.value?.project === project
														? "page"
														: !shown.value?.project && reading.value === project
															? "location"
															: null}
												>${project.title}</a
											>`,
									)
						}
					</nav>
					<div class="folio-tools">
						${
							switches
								? html`<button
										type="button"
										class="folio-nav-switch"
										data-to=${() => (nav.value === "side" ? "top" : "side")}
										aria-label=${() => switchLabel(nav.value)}
										title=${() => switchLabel(nav.value)}
										@click=${switchNav}
									></button>`
								: nothing
						}
						${
							zooms
								? html`<div class="folio-zoom" role="group" aria-label="Zoom">
										<button
											type="button"
											aria-label="Zoom out"
											title="Zoom out (−)"
											?disabled=${() => zoom.value === ZOOMS[0]}
											@click=${() => zoomBy(-1)}
										>
											−
										</button>
										<button
											type="button"
											class="folio-zoom-fit"
											aria-label="Fit to the window"
											title="Fit to the window (0)"
											@click=${() => zoomTo(1)}
										>
											${() => `${Math.round(zoom.value * 100)}%`}
										</button>
										<button
											type="button"
											aria-label="Zoom in"
											title="Zoom in (+)"
											?disabled=${() => zoom.value === ZOOMS[ZOOMS.length - 1]}
											@click=${() => zoomBy(1)}
										>
											+
										</button>
									</div>`
								: nothing
						}
						<a class="folio-pdf" href=${pdf} download>PDF</a>
					</div>
				</header>`;
			};

			const footer = (): unknown =>
				chrome.footer
					? html`<footer class="folio-footer">
							${chrome.footer(context())}
						</footer>`
					: nothing;

			return html`
				<div
					class=${() =>
						shown.value?.place === "print"
							? printing
							: zoom.value === 1
								? names()
								: `${names()} folio-zoomed`}
					style=${() =>
						zoom.value === 1
							? sizeStyle(portfolio)
							: `${sizeStyle(portfolio)} --folio-zoom: ${zoom.value};`}
				>
					${chrome.header ? () => header() : header()}
					<div class="folio-main">
						<main class="folio-sheets">${body}</main>
						${turns} ${chrome.footer ? () => footer() : nothing}
					</div>
				</div>
			`;
		});

	// Writing to a string: everything a page shows was fetched before this.
	if (typeof window === "undefined") {
		start();
		return;
	}
	// In the page: fetch what the first page shows before drawing, so the
	// markup written for it stays until the same content replaces it.
	const base = baseOf(portfolio);
	const within = window.location.pathname.startsWith(base)
		? window.location.pathname.slice(base.length) || "/"
		: window.location.pathname;
	let here = within.replace(/(.)\/$/, "$1");
	// When every project is on the start page, a project's own address is its
	// place on that page: the reader lands in the long scroll, at the project.
	const asked = portfolio.projects.find((project) => project.path === here);
	if (single && asked) {
		window.history.replaceState(null, "", `${home}#${anchorOf(asked)}`);
		here = "/";
	}
	const wanted =
		here === PRINT || (single && here === "/")
			? portfolio.projects
			: portfolio.projects.filter((project) => project.path === here);
	void Promise.all(wanted.map(contentOf)).then(start, start);
}
