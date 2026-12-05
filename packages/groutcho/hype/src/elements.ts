import type {
	Component,
	Input,
	MatchResult,
	Params,
	Route,
	RouteConfig,
	RouterStore,
} from "@diso.io/groutcho-core";
import {
	type Computed,
	computed,
	define,
	effect,
	html,
	nothing,
	onCleanup,
	type Signal,
	signal,
} from "@diso.io/hype";

import { pageRouter } from "./router";

// Naming: element tags use the `diso-` namespace shared by all `@diso.io/*`
// libraries. Do not use per-library prefixes (no `<groutcho-*>`).

/** How an outlet turns a match into content. */
export type RenderPage = (match: MatchResult) => unknown;

/**
 * Layout function shape. Receives the current match and the inner content
 * (the page, or a nested layout). Layouts compose outermost-first.
 */
export type LayoutFn = (match: MatchResult, children: unknown) => unknown;

/** The router an element uses, a store given to it or else the page's, and its current match. */
function follow(given: Signal<RouterStore | null>): {
	router: Computed<RouterStore | null>;
	match: Computed<MatchResult | null>;
} {
	const router = computed(() => given.value ?? pageRouter.value);
	const match = signal<MatchResult | null>(null);
	effect(() => {
		const store = router.value;
		match.value = store ? store.getSnapshot() : null;
		if (!store) return;
		onCleanup(
			store.subscribe((next) => {
				match.value = next;
			}),
		);
	});
	return { router, match };
}

function callPage(page: Component, match: MatchResult): unknown {
	if (typeof page === "function") return (page as RenderPage)(match);
	return page ?? nothing;
}

function walkLayouts(
	route: Route | null,
	inner: unknown,
	match: MatchResult,
): unknown {
	const layout = route?.layout as RouteConfig["layout"];
	if (!layout) return inner;
	const chain = Array.isArray(layout) ? layout : [layout];
	// Outermost first: fold right so index 0 wraps everything else.
	return chain.reduceRight<unknown>(
		(child, each) => (each as LayoutFn)(match, child),
		inner,
	);
}

/**
 * Draws the page for the current match, inside `route.layout` if present. It
 * draws directly inside itself, so the surrounding CSS applies to the page.
 *
 * ```html
 * <diso-outlet></diso-outlet>
 * ```
 *
 * `.store` gives it a router other than the page's. `.renderPage` replaces the
 * default handling of `route.page`.
 */
define(
	"diso-outlet",
	{
		props: {
			store: null as RouterStore | null,
			renderPage: null as RenderPage | null,
		},
	},
	({ store, renderPage }) => {
		const { router, match } = follow(store);
		return () => {
			const current = router.value;
			const now = match.value;
			if (!current || !now) return nothing;
			const errorPage = (): Component =>
				(now.route?.errorPage as Component) ?? current.errorPage;
			// A match that carries an error draws the route's or the store's errorPage.
			if (now.error && errorPage()) return callPage(errorPage(), now);
			if (renderPage.value) return renderPage.value(now);
			try {
				const inner = callPage(now.route?.page as Component, now);
				return walkLayouts(now.route, inner, now);
			} catch (error) {
				current.setError({
					message: error instanceof Error ? error.message : String(error),
					cause: error,
				});
				return errorPage() ? callPage(errorPage(), now) : nothing;
			}
		};
	},
);

const linkProps = {
	/** A url or route name to go to. */
	to: "",
	/** Params used with a route-name `to`, and to build the href. */
	params: null as Params | null,
	/** A full input object; takes precedence over `to` and `params`. */
	input: null as Input | null,
	/** A router other than the page's. */
	store: null as RouterStore | null,
};

type LinkProps = {
	[K in keyof typeof linkProps]: Signal<(typeof linkProps)[K]>;
};

function link(
	{ to, params, input, store }: LinkProps,
	className: (match: MatchResult | null) => string | null,
): unknown {
	const { router, match } = follow(store);
	const target = (): Input => {
		if (input.value !== null) return input.value;
		if (params.value && to.value && !to.value.includes("/")) {
			return { route: { name: to.value, params: params.value } };
		}
		return to.value;
	};
	const href = (): string => {
		const now = target();
		const fallback = typeof now === "string" ? now || "#" : "#";
		if (!router.value) return fallback;
		try {
			return router.value.match(now).url ?? fallback;
		} catch {
			return fallback;
		}
	};
	const onClick = (event: MouseEvent): void => {
		// Modifier and middle clicks are the browser's.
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
		if (!router.value) return;
		event.preventDefault();
		router.value.go(target());
	};
	return html`<a
		part="a"
		href=${href}
		class=${() => className(match.value)}
		@click=${onClick}
		><slot></slot
	></a>`;
}

/**
 * An `<a>` that goes through the router instead of reloading. Set `to` to a
 * url or a route name (with optional `.params`), or pass a full `.input`.
 * Style the `<a>` from outside with `::part(a)`.
 *
 * ```html
 * <diso-link to="Home">Home</diso-link>
 * <diso-link to="/show/hi">Show</diso-link>
 * ```
 */
define("diso-link", { shadow: true, props: linkProps }, (props) =>
	link(props, () => null),
);

/**
 * A `<diso-link>` that puts `active-class` on its `<a>` when the current match
 * is the same route (a route-name `to`) or under the same path (a path `to`).
 * `active-exact` requires the path to be equal.
 *
 * ```html
 * <diso-nav-link to="Home" active-class="on">Home</diso-nav-link>
 * ```
 */
define(
	"diso-nav-link",
	{
		shadow: true,
		props: { ...linkProps, activeClass: "active", activeExact: false },
	},
	({ activeClass, activeExact, ...props }) =>
		link(props, (match) => {
			const to = props.to.value;
			if (!match || !to) return null;
			if (!to.includes("/")) {
				return match.route?.name === to ? activeClass.value : null;
			}
			const path = (match.url ?? "").split(/[?#]/)[0] ?? "";
			const active = activeExact.value
				? path === to
				: path === to || path.startsWith(`${to}/`);
			return active ? activeClass.value : null;
		}),
);

type LinkElement = HTMLElement & {
	to: string;
	params: Params | null;
	input: Input | null;
	store: RouterStore | null;
};

declare global {
	interface HTMLElementTagNameMap {
		"diso-outlet": HTMLElement & {
			store: RouterStore | null;
			renderPage: RenderPage | null;
		};
		"diso-link": LinkElement;
		"diso-nav-link": LinkElement & {
			activeClass: string;
			activeExact: boolean;
		};
	}
}
