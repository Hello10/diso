import { nodes } from "./dom";
import { createScope, type Signal, signal } from "./signals";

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
	setup: Setup<Record<string, unknown>>;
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
 * Define a custom element. `setup` returns what to draw, and reads the
 * element's props as signals.
 *
 * ```ts
 * define("x-count", { props: { start: 0 } }, ({ start }) => {
 *   const count = signal(start.value);
 *   return html`<button @click=${() => count.value++}>${() => count.value}</button>`;
 * });
 * ```
 */
export function define(name: string, setup: Setup<Record<never, never>>): void;
export function define<P extends Record<string, unknown>>(
	name: string,
	options: Options<P>,
	setup: Setup<P>,
): void;
export function define(
	name: string,
	first: Options<Record<string, unknown>> | Setup<Record<string, unknown>>,
	second?: Setup<Record<string, unknown>>,
): void {
	const options = typeof first === "function" ? {} : first;
	const setup = (typeof first === "function" ? first : second) as Setup<
		Record<string, unknown>
	>;
	const defaults = options.props ?? {};
	const styles = options.styles ?? "";
	const shadow = options.shadow ?? styles !== "";
	definitions.set(name, { defaults, styles, shadow, setup });
	if (typeof customElements === "undefined") return;

	const names = Object.keys(defaults);
	let sheet: CSSStyleSheet | undefined;
	/** Each element's props. Kept here so the property accessors below can reach them. */
	const all = new WeakMap<HTMLElement, Record<string, Signal<unknown>>>();
	const propsOf = (host: HTMLElement): Record<string, Signal<unknown>> =>
		all.get(host) as Record<string, Signal<unknown>>;

	class Host extends HTMLElement {
		static observedAttributes = names.map(kebab);
		#stop?: () => void;

		constructor() {
			super();
			all.set(this, makeProps(defaults));
		}

		attributeChangedCallback(
			attribute: string,
			_: string | null,
			value: string | null,
		): void {
			const name = camel(attribute);
			const prop = propsOf(this)[name];
			if (prop) prop.value = fromAttribute(value, defaults[name]);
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
			// A property set before the element was defined sits on the element itself, hiding the prop.
			const self = this as unknown as Record<string, unknown>;
			for (const name of names) {
				if (!Object.hasOwn(this, name)) continue;
				const value = self[name];
				delete self[name];
				self[name] = value;
			}
			const root = shadow
				? (this.shadowRoot ?? this.attachShadow({ mode: "open" }))
				: this;
			if (styles && root instanceof ShadowRoot) {
				if (!sheet) {
					sheet = new CSSStyleSheet();
					sheet.replaceSync(styles);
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
						drawn = setup(propsOf(this), this);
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

	for (const name of names) {
		Object.defineProperty(Host.prototype, name, {
			get(this: Host) {
				return propsOf(this)[name]?.value;
			},
			set(this: Host, value: unknown) {
				const prop = propsOf(this)[name];
				if (prop) prop.value = value;
			},
		});
	}
	customElements.define(name, Host);
}
