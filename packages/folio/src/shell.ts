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

import {
	type Content,
	listed,
	NOT_FOUND,
	pdfOf,
	type Portfolio,
	PRINT,
	type Project,
	sheetOf,
	tabTitle,
} from "./portfolio";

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

/** What a link reads as, without the `mailto:` or `https://`. */
const shortHref = (href: string): string =>
	href
		.replace(/^mailto:/, "")
		.replace(/^https?:\/\//, "")
		.replace(/\/$/, "");

/** The first sheet: the title, whose work it is, and how to reach them. */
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
						html`<li><a href=${project.path}>${project.title}</a></li>`,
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
							<a href=${project.path}>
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

const missingSheet = html`
	<section class="folio-sheet" data-layout="text">
		<div class="folio-words">
			<h1>Not found</h1>
			<p>There is nothing here. <a href="/">Go to the start</a>.</p>
		</div>
	</section>
`;

/** A project's sheets, headed with its number, title and when it was made. */
function projectSheets(
	portfolio: Portfolio,
	project: Project,
	content: Content,
): unknown {
	const number = listed(portfolio).indexOf(project) + 1;
	const meta = [project.year, project.role].filter(Boolean).join(" · ");
	// Each sheet of a listed project is headed with its number and title, and what it was.
	const style = project.unlisted
		? ""
		: [
				`--folio-number: ${cssString(String(number).padStart(2, "0"))}`,
				`--folio-project: ${cssString(project.title)}`,
				`--folio-meta: ${cssString(meta)}`,
			].join("; ");
	return html`<article
		class=${project.unlisted ? "folio-project folio-unlisted" : "folio-project"}
		data-path=${project.path}
		style=${style}
	>
		${content.draw(project.title)}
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
	return `--folio-sheet-width: ${width}; --folio-sheet-height: ${height}; ${ratio}`;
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
	const routes: Record<string, RouteConfig> = {
		"/": { pattern: "/", page: { place: "cover" }, title: tabTitle(portfolio) },
		[PRINT]: {
			pattern: PRINT,
			page: { place: "print" },
			title: tabTitle(portfolio),
		},
		[NOT_FOUND]: {
			pattern: NOT_FOUND,
			page: { place: "missing" },
			title: tabTitle(portfolio, "Not found"),
		},
		...Object.fromEntries(
			portfolio.projects.map((project) => [
				project.path,
				{
					pattern: project.path,
					page: { project },
					title: tabTitle(portfolio, project.title),
				},
			]),
		),
	};
	const pdf = `/${pdfOf(portfolio)}`;

	const start = (): void =>
		define("diso-folio", { props: { path: "" } }, ({ path }, host) => {
			const { match, go } = useRouter(
				{
					routes,
					redirects: {
						NotFound: (found: MatchResult | false) =>
							found ? false : NOT_FOUND,
					},
					...(path.value ? { history: createMemoryHistory(path.value) } : {}),
				},
				{ scrollBehavior: () => setTimeout(() => window.scrollTo(0, 0)) },
			);
			const route = computed(() => (match.value.route?.page ?? {}) as Route);
			// What is on screen: the route once what it shows is here. Until then
			// the one before it stays.
			const shown = signal<Route | undefined>(undefined);
			effect(() => {
				const now = route.value;
				if (!now.project) {
					if (now.place === "print") {
						void Promise.all(portfolio.projects.map(contentOf)).then(() => {
							if (route.value === now) shown.value = now;
						});
						if (portfolio.projects.every(contentNow)) shown.value = now;
						return;
					}
					shown.value = now;
					return;
				}
				if (contentNow(now.project)) {
					shown.value = now;
					return;
				}
				void contentOf(now.project).then(() => {
					if (route.value === now) shown.value = now;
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
				if (to.pathname === window.location.pathname && to.hash) return;
				if (/\.\w+$/.test(to.pathname)) return;
				event.preventDefault();
				go(`${to.pathname}${to.search}${to.hash}`);
			};
			onMount(() => {
				host.addEventListener("click", onClick);
				onCleanup(() => host.removeEventListener("click", onClick));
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
				if (now.place === "missing") return missingSheet;
				return html`${coverSheet(portfolio)}${contentsSheet(portfolio)}`;
			};

			const turns = (): unknown => {
				const project = shown.value?.project;
				if (!project) return nothing;
				const at = portfolio.projects.indexOf(project);
				const turn = (to: Project | undefined, way: string): unknown =>
					to
						? html`<a
								class=${`folio-turn-${way.toLowerCase()}`}
								href=${to.path}
							>
								<small>${way}</small>${to.title}
							</a>`
						: html`<a class=${`folio-turn-${way.toLowerCase()}`} href="/">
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

			return html`
				<div
					class=${() =>
						shown.value?.place === "print" ? "folio folio-printing" : "folio"}
					style=${sizeStyle(portfolio)}
				>
					<header class="folio-header">
						<a class="folio-title" href="/">${portfolio.author}</a>
						<nav aria-label="Projects">
							${listed(portfolio).map(
								(project) =>
									html`<a
										href=${project.path}
										aria-current=${() =>
											shown.value?.project === project ? "page" : null}
										>${project.title}</a
									>`,
							)}
							<a class="folio-pdf" href=${pdf} download>PDF</a>
						</nav>
					</header>
					<main class="folio-sheets">${body}</main>
					${turns}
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
	const here = window.location.pathname.replace(/(.)\/$/, "$1");
	const wanted =
		here === PRINT
			? portfolio.projects
			: portfolio.projects.filter((project) => project.path === here);
	void Promise.all(wanted.map(contentOf)).then(start, start);
}
