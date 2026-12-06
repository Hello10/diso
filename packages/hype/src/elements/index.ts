/**
 * Custom elements. `define` names an element, its props and what it draws;
 * the props are signals, so the element follows them. An element is written
 * as a function, or as a class when other code calls its methods.
 */

import { nodes } from "../rendering/dom";
import { createScope, type Signal, signal } from "../signals";

/** A custom element's props as signals, one for each name in its `props`. */
export type Props<P> = { readonly [K in keyof P]: Signal<P[K]> };

/**
 * Runs each time the element enters the page and returns what to draw. `host`
 * is the element itself; it does not exist when rendering to a string, so use
 * it only inside `onMount` and event handlers.
 */
export type Setup<P> = (props: Props<P>, host: HTMLElement) => unknown;

export interface Options<P> {
	/**
	 * The element's props and their defaults. Each can be set as a property, or
	 * as an attribute named in kebab-case (`videoId` is `video-id`). An attribute
	 * is read as the type of its default: a boolean is whether the attribute is
	 * present, a number is parsed, anything else is the attribute's text.
	 */
	props?: P;
	/** CSS for the element alone. Giving it draws the element in a shadow root. */
	styles?: string;
	/** Draw in a shadow root, so content placed inside the element shows through `<slot>`. */
	shadow?: boolean;
}

export interface Definition {
	defaults: Record<string, unknown>;
	styles: string;
	shadow: boolean;
	/** What the element draws with these props, where there is no page. */
	draw: (props: Record<string, Signal<unknown>>) => unknown;
}

/** Every element defined, by tag name. The string renderer draws from it. */
export const definitions = new Map<string, Definition>();

const kebab = (name: string): string =>
	name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
export const camel = (name: string): string =>
	name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase());

/** A prop's value from an attribute's text, read as the type of the prop's default. */
export function fromAttribute(text: string | null, fallback: unknown): unknown {
	if (typeof fallback === "boolean") return text !== null;
	if (text === null) return fallback;
	if (typeof fallback === "number") return Number(text);
	return text;
}

export function makeProps(
	defaults: Record<string, unknown>,
): Record<string, Signal<unknown>> {
	return Object.fromEntries(
		Object.entries(defaults).map(([name, value]) => [name, signal(value)]),
	);
}

let mounts: Array<() => void> | null = null;

/**
 * Run `fn` once the element's content is in the page. Call it inside `define`'s
 * setup. It never runs when rendering to a string.
 */
export function onMount(fn: () => void): void {
	mounts?.push(fn);
}

/** CSS as a string. A tag so editors highlight it; it does nothing else. */
export function css(
	strings: TemplateStringsArray,
	...values: unknown[]
): string {
	return String.raw({ raw: strings }, ...values);
}

/**
 * The browser's `HTMLElement`. Where there is no page there is none, and a
 * class still has to be made to call its `draw`, so an empty class stands in.
 */
const HTMLElement = (globalThis.HTMLElement ??
	class {}) as typeof globalThis.HTMLElement;

const sheets = new WeakMap<typeof HypeElement, CSSStyleSheet>();

/**
 * A custom element written as a class. Extend it, give `draw`, and pass the
 * class to `define`. The class is the element itself, so its methods are
 * called on the element, and it can implement an interface other code relies
 * on.
 *
 * ```ts
 * interface Counter {
 *   reset(): void;
 * }
 *
 * class XCount extends HypeElement<typeof XCount.props> implements Counter {
 *   static props = { start: 0 };
 *   count = signal(0);
 *
 *   reset() {
 *     this.count.value = this.props.start.value;
 *   }
 *
 *   draw() {
 *     return html`<button @click=${() => this.count.value++}>${() => this.count.value}</button>`;
 *   }
 * }
 *
 * define("x-count", XCount);
 * document.querySelector<XCount>("x-count")?.reset();
 * ```
 *
 * When a page is written to a string there is no page for the element to be
 * in, so reach for the page (`this.querySelector`, `this.dispatchEvent`) only
 * inside `onMount`, event handlers and methods, never in `draw` itself.
 */
export abstract class HypeElement<
	P extends object = Record<never, never>,
> extends HTMLElement {
	/**
	 * The element's props and their defaults. Each can be set as a property, or
	 * as an attribute named in kebab-case (`videoId` is `video-id`). An attribute
	 * is read as the type of its default: a boolean is whether the attribute is
	 * present, a number is parsed, anything else is the attribute's text.
	 */
	static props: object = {};
	/** CSS for the element alone. Giving it draws the element in a shadow root. */
	static styles = "";
	/** Draw in a shadow root, so content placed inside the element shows through `<slot>`. */
	static shadow?: boolean;

	static get observedAttributes(): string[] {
		return Object.keys(this.props).map(kebab);
	}

	/**
	 * The element's props as signals, one for each name in `static props`.
	 * `HypeElement<typeof XCount.props>` types them from the defaults.
	 */
	readonly props: Props<P>;
	#stop?: () => void;

	constructor() {
		super();
		this.props = makeProps(this.#defaults) as Props<P>;
	}

	/** Runs each time the element enters the page and returns what to draw. */
	abstract draw(): unknown;

	get #kind(): typeof HypeElement {
		return this.constructor as typeof HypeElement;
	}

	get #defaults(): Record<string, unknown> {
		return this.#kind.props as Record<string, unknown>;
	}

	get #signals(): Record<string, Signal<unknown>> {
		return this.props as Record<string, Signal<unknown>>;
	}

	attributeChangedCallback(
		attribute: string,
		_: string | null,
		value: string | null,
	): void {
		const name = camel(attribute);
		const prop = this.#signals[name];
		if (prop) prop.value = fromAttribute(value, this.#defaults[name]);
	}

	connectedCallback(): void {
		// Moved within the page: it never stopped.
		if (this.#stop) return;
		// The page is still being read, so markup written for this element may not
		// all be here yet. Draw once it is, so that drawing replaces all of it.
		if (this.ownerDocument.readyState === "loading") {
			this.ownerDocument.addEventListener(
				"DOMContentLoaded",
				() => {
					if (this.isConnected) this.connectedCallback();
				},
				{ once: true },
			);
			return;
		}
		const { styles, shadow = styles !== "" } = this.#kind;
		// A property set before the element was defined sits on the element itself, hiding the prop.
		const self = this as unknown as Record<string, unknown>;
		for (const name of Object.keys(this.#defaults)) {
			if (!Object.hasOwn(this, name)) continue;
			const value = self[name];
			delete self[name];
			self[name] = value;
		}
		const root = shadow
			? (this.shadowRoot ?? this.attachShadow({ mode: "open" }))
			: this;
		if (styles && root instanceof ShadowRoot) {
			let sheet = sheets.get(this.#kind);
			if (!sheet) {
				sheet = new CSSStyleSheet();
				sheet.replaceSync(styles);
				sheets.set(this.#kind, sheet);
			}
			root.adoptedStyleSheets = [sheet];
		}
		this.#stop = createScope(
			() => {
				const outer = mounts;
				const mounted: Array<() => void> = [];
				mounts = mounted;
				let drawn: unknown;
				try {
					drawn = this.draw();
				} finally {
					mounts = outer;
				}
				// Replaces markup the string renderer wrote here, and anything else inside.
				root.replaceChildren(...nodes(drawn));
				for (const fn of mounted) fn();
			},
			false,
			null,
		).stop;
	}

	disconnectedCallback(): void {
		// A move is a removal followed at once by an insertion, so wait to see which this is.
		queueMicrotask(() => {
			if (this.isConnected) return;
			this.#stop?.();
			this.#stop = undefined;
		});
	}
}

/** A class that extends `HypeElement`, as `define` takes it. */
export interface ElementClass<P extends object> {
	new (): HypeElement<P>;
	props: P;
	styles: string;
	shadow?: boolean;
}

/**
 * Define a custom element, from a function or from a class.
 *
 * As a function, `setup` returns what to draw, and reads the element's props
 * as signals.
 *
 * ```ts
 * define("x-count", { props: { start: 0 } }, ({ start }) => {
 *   const count = signal(start.value);
 *   return html`<button @click=${() => count.value++}>${() => count.value}</button>`;
 * });
 * ```
 *
 * As a class, it extends `HypeElement`: see there.
 *
 * ```ts
 * define("x-count", XCount);
 * ```
 */
export function define(name: string, setup: Setup<Record<never, never>>): void;
export function define<P extends object>(
	name: string,
	element: ElementClass<P>,
): void;
export function define<P extends Record<string, unknown>>(
	name: string,
	options: Options<P>,
	setup: Setup<P>,
): void;
export function define(
	name: string,
	first:
		| Options<Record<string, unknown>>
		| Setup<Record<string, unknown>>
		| ElementClass<Record<string, unknown>>,
	second?: Setup<Record<string, unknown>>,
): void {
	const element = isClass(first) ? first : fromSetup(first, second);
	const { styles } = element;
	const defaults = element.props as Record<string, unknown>;
	definitions.set(name, {
		defaults,
		styles,
		shadow: element.shadow ?? styles !== "",
		draw: (props) => {
			const made = new element();
			(made as { props: unknown }).props = props;
			return made.draw();
		},
	});
	if (typeof customElements === "undefined") return;

	for (const prop of Object.keys(defaults)) {
		Object.defineProperty(element.prototype, prop, {
			configurable: true,
			get(this: HypeElement<Record<string, unknown>>) {
				return this.props[prop]?.value;
			},
			set(this: HypeElement<Record<string, unknown>>, value: unknown) {
				const signal = this.props[prop];
				if (signal) signal.value = value;
			},
		});
	}
	customElements.define(name, element);
}

const isClass = (
	value: unknown,
): value is ElementClass<Record<string, unknown>> =>
	typeof value === "function" && value.prototype instanceof HypeElement;

/** A function's element as a class, so there is one kind of element underneath. */
function fromSetup(
	first: Options<Record<string, unknown>> | Setup<Record<string, unknown>>,
	second?: Setup<Record<string, unknown>>,
): ElementClass<Record<string, unknown>> {
	const options = typeof first === "function" ? {} : first;
	const setup = (typeof first === "function" ? first : second) as Setup<
		Record<string, unknown>
	>;
	return class extends HypeElement<Record<string, unknown>> {
		static override props = options.props ?? {};
		static override styles = options.styles ?? "";
		static override shadow = options.shadow;

		draw(): unknown {
			return setup(this.props, this);
		}
	};
}
