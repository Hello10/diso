import {
	createRouter,
	type GoOptions,
	type Input,
	type MatchResult,
	type Route,
	type RouterStore,
	type RouterStoreConfig,
} from "@diso.io/groutcho-core";
import { type Computed, onCleanup, signal } from "@diso.io/hype";

export type ScrollBehavior =
	| "top"
	| "preserve"
	| "restore"
	| ((prev: MatchResult, current: MatchResult) => void);

export interface RouterOptions {
	/**
	 * Mirror the router's title to `document.title`. Defaults to `true`. Turn
	 * off when the host page owns the title.
	 */
	manageTitle?: boolean;
	/**
	 * How to reset scroll after each nav. Defaults to `"top"`. A function gets
	 * `(prev, current)` and scrolls however it wants.
	 */
	scrollBehavior?: ScrollBehavior;
}

/** A router store as signals. */
export interface RouterBinding {
	readonly store: RouterStore;
	/** The current match. */
	readonly match: Computed<MatchResult>;
	/** The current title. */
	readonly title: Computed<string>;
	readonly go: (input: Input, options?: GoOptions) => MatchResult;
	/** Look up a route by name. */
	readonly get: (name: string) => Route;
}

/**
 * The page's router: the store `<diso-outlet>` and `<diso-link>` use when none
 * is given to them, and the one `useRouter()` returns.
 */
export const pageRouter = signal<RouterStore | null>(null);

function isStore(value: RouterStore | RouterStoreConfig): value is RouterStore {
	return typeof (value as RouterStore).getSnapshot === "function";
}

function bind(store: RouterStore): RouterBinding {
	const match = signal(store.getSnapshot());
	const title = signal(store.title);
	onCleanup(
		store.subscribe((next) => {
			match.value = next;
		}),
	);
	onCleanup(
		store.onTitle((next) => {
			title.value = next;
		}),
	);
	return {
		store,
		match,
		title,
		go: (input, options) => store.go(input, options),
		get: (name) => store.get(name),
	};
}

/**
 * Use a router in an element. Call it in the element's setup.
 *
 * Given a config, it creates the router, makes it the page's router, keeps
 * `document.title` and scroll in step with it, and destroys it when the
 * element leaves the page. Given a store, it does the same without owning the
 * store. Given nothing, it returns the page's router.
 *
 * ```ts
 * define("my-app", () => {
 *   const { match } = useRouter({ routes });
 *   return html`<h1>${() => match.value.route?.name}</h1><diso-outlet></diso-outlet>`;
 * });
 * ```
 */
export function useRouter(
	source?: RouterStore | RouterStoreConfig,
	options: RouterOptions = {},
): RouterBinding {
	if (!source) {
		const store = pageRouter.value;
		if (!store) {
			throw new Error(
				"groutcho: there is no router yet. Call useRouter(config) in the element that holds the page.",
			);
		}
		return bind(store);
	}

	const owns = !isStore(source);
	const store = isStore(source) ? source : createRouter(source);
	const binding = bind(store);

	if (!pageRouter.value) {
		pageRouter.value = store;
		onCleanup(() => {
			if (pageRouter.value === store) pageRouter.value = null;
		});
	}

	if (options.manageTitle !== false && typeof document !== "undefined") {
		document.title = store.title;
		onCleanup(
			store.onTitle((title) => {
				document.title = title;
			}),
		);
	}

	const behavior = options.scrollBehavior ?? "top";
	if (typeof window !== "undefined") {
		onCleanup(
			store.onGo((prev, current) => {
				if (typeof behavior === "function") behavior(prev, current);
				else if (behavior === "top") window.scrollTo(0, 0);
				// "preserve" / "restore": no-op for now.
			}),
		);
	}

	// Only tear down a store this call created.
	if (owns) onCleanup(() => store.destroy());
	return binding;
}
