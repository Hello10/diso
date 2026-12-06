// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vite-plus/test";

import {
	css,
	define,
	HypeElement,
	html,
	onCleanup,
	onMount,
	render,
	renderToString,
	signal,
} from "../src/index";

// Under other names so the formatter leaves the templates exactly as written.
const h = html;
const c = css;

const settled = (): Promise<void> => Promise.resolve();
beforeEach(() => document.body.replaceChildren());
const clean = (markup: string): string => markup.replace(/<!--.*?-->/g, "");

describe("define", () => {
	it("draws what setup returns inside the element", () => {
		define("d-hello", () => h`<b>hello</b>`);
		document.body.innerHTML = "<d-hello></d-hello>";
		expect(clean(document.body.innerHTML)).toBe(
			"<d-hello><b>hello</b></d-hello>",
		);
	});

	define(
		"d-props",
		{
			props: {
				label: "none",
				videoId: "",
				size: 1,
				open: false,
				item: null as null | { id: number },
			},
		},
		({ label, videoId, size, open, item }) =>
			h`<i>${() => `${label.value}|${videoId.value}|${size.value + 1}|${open.value}|${item.value?.id ?? "-"}`}</i>`,
	);
	type PropsElement = HTMLElement & {
		label: string;
		size: number;
		item: { id: number } | null;
	};

	it("starts from the defaults", () => {
		document.body.innerHTML = "<d-props></d-props>";
		expect(document.body.textContent).toBe("none||2|false|-");
	});

	it("reads attributes by the type of each default, in kebab-case", async () => {
		document.body.innerHTML = `<d-props label="a" video-id="v1" size="4" open></d-props>`;
		expect(document.body.textContent).toBe("a|v1|5|true|-");
		const element = document.querySelector("d-props") as HTMLElement;
		element.setAttribute("label", "b");
		element.removeAttribute("open");
		element.removeAttribute("size");
		await settled();
		expect(document.body.textContent).toBe("b|v1|2|false|-");
	});

	it("takes properties, and gives them back", async () => {
		document.body.innerHTML = "<d-props></d-props>";
		const element = document.querySelector("d-props") as PropsElement;
		element.item = { id: 7 };
		element.size = 9;
		await settled();
		expect(document.body.textContent).toBe("none||10|false|7");
		expect(element.size).toBe(9);
		expect(element.label).toBe("none");
	});

	it("takes values from a template: attributes, ?booleans and .properties", async () => {
		const label = signal("a");
		render(
			h`<d-props label=${() => label.value} ?open=${true} .item=${{ id: 3 }}></d-props>`,
			document.body,
		);
		expect(document.body.textContent).toBe("a||2|true|3");
		label.value = "b";
		await settled();
		expect(document.body.textContent).toBe("b||2|true|3");
	});

	it("takes a function as a property when it is wrapped in one", () => {
		define(
			"d-callback",
			{ props: { format: null as null | ((n: number) => string) } },
			({ format }) => h`<i>${() => format.value?.(2) ?? "none"}</i>`,
		);
		const format = (n: number): string => `#${n}`;
		const template = h`<d-callback .format=${() => format}></d-callback>`;
		render(template, document.body);
		expect(document.body.textContent).toBe("#2");
		expect(renderToString(template)).toBe(
			"<d-callback ><i>#2</i></d-callback>",
		);
	});

	it("keeps a property that was set before the element was defined", () => {
		document.body.innerHTML = "<d-late></d-late>";
		const element = document.querySelector("d-late") as HTMLElement & {
			item: string;
		};
		element.item = "early";
		define(
			"d-late",
			{ props: { item: "" } },
			({ item }) => h`<i>${() => item.value}</i>`,
		);
		expect(document.body.textContent).toBe("early");
	});

	it("runs onMount once the content is in the element, and onCleanup when it leaves", async () => {
		const log: string[] = [];
		define("d-life", (_, host) => {
			onMount(() => {
				log.push(`mount ${host.querySelector("b")?.textContent}`);
				onCleanup(() => log.push("cleanup from mount"));
			});
			onCleanup(() => log.push("cleanup"));
			return h`<b>in</b>`;
		});
		document.body.innerHTML = "<d-life></d-life>";
		expect(log).toEqual(["mount in"]);
		document.body.replaceChildren();
		await settled();
		expect(log).toEqual(["mount in", "cleanup", "cleanup from mount"]);
	});

	it("stops its effects when it leaves the page", async () => {
		const count = signal(0);
		let reads = 0;
		define(
			"d-stop",
			() =>
				h`${() => {
					reads += 1;
					return count.value;
				}}`,
		);
		document.body.innerHTML = "<d-stop></d-stop>";
		document.body.replaceChildren();
		await settled();
		count.value = 1;
		await settled();
		expect(reads).toBe(1);
	});

	it("keeps its state when it is moved within the page", async () => {
		let setups = 0;
		define("d-move", () => {
			setups += 1;
			const count = signal(0);
			return h`<button @click=${() => count.value++}>${() => count.value}</button>`;
		});
		document.body.innerHTML = "<d-move></d-move><section></section>";
		const element = document.querySelector("d-move") as HTMLElement;
		(element.querySelector("button") as HTMLButtonElement).click();
		(document.querySelector("section") as HTMLElement).append(element);
		await settled();
		expect(setups).toBe(1);
		expect(element.textContent).toBe("1");
	});

	it("starts again when it comes back after leaving", async () => {
		let setups = 0;
		define("d-return", () => {
			setups += 1;
			return h`<b>in</b>`;
		});
		document.body.innerHTML = "<d-return></d-return>";
		const element = document.querySelector("d-return") as HTMLElement;
		element.remove();
		await settled();
		document.body.append(element);
		expect(setups).toBe(2);
		expect(clean(element.innerHTML)).toBe("<b>in</b>");
	});

	it("does not follow signals read in setup itself", async () => {
		const count = signal(0);
		let setups = 0;
		define("d-untracked", () => {
			setups += 1;
			return h`<b>${count.value}</b>`;
		});
		document.body.innerHTML = "<d-untracked></d-untracked>";
		count.value = 1;
		await settled();
		expect(setups).toBe(1);
	});

	it("draws in a shadow root with its styles, showing its children through a slot", () => {
		define(
			"d-card",
			{ styles: c`b { color: red; }` },
			() => h`<b><slot></slot></b>`,
		);
		document.body.innerHTML = "<d-card>kept</d-card>";
		const element = document.querySelector("d-card") as HTMLElement;
		const shadow = element.shadowRoot as ShadowRoot;
		expect(clean(shadow.innerHTML)).toBe("<b><slot></slot></b>");
		expect(element.textContent).toBe("kept");
		expect(shadow.adoptedStyleSheets.length).toBe(1);
	});

	it("draws in a shadow root without styles when asked", () => {
		define("d-shadow", { shadow: true }, () => h`<slot></slot>`);
		document.body.innerHTML = "<d-shadow>kept</d-shadow>";
		const element = document.querySelector("d-shadow") as HTMLElement;
		expect(element.shadowRoot).not.toBeNull();
		expect(element.textContent).toBe("kept");
	});

	it("waits for the page to be read before drawing", () => {
		define("d-wait", () => h`<b>drawn</b>`);
		Object.defineProperty(document, "readyState", {
			value: "loading",
			configurable: true,
		});
		const element = document.createElement("d-wait");
		document.body.append(element);
		// What the string renderer wrote arrives after the element itself.
		element.innerHTML = "<b>written</b>";
		Object.defineProperty(document, "readyState", {
			value: "complete",
			configurable: true,
		});
		document.dispatchEvent(new Event("DOMContentLoaded"));
		expect(clean(element.innerHTML)).toBe("<b>drawn</b>");
	});

	it("draws over the markup renderToString wrote for it", async () => {
		define("d-static", { props: { name: "" } }, ({ name }) => {
			const count = signal(0);
			return h`<button @click=${() => count.value++}>${() => name.value} ${() => count.value}</button>`;
		});
		const written = renderToString(h`<d-static name="Ada"></d-static>`);
		expect(written).toBe(
			'<d-static name="Ada"><button >Ada 0</button></d-static>',
		);
		// As a page would have it: the whole element is there before it starts.
		const page = document.createElement("template");
		page.innerHTML = written;
		document.body.append(page.content);
		const button = document.querySelector("button") as HTMLButtonElement;
		expect(document.querySelectorAll("button").length).toBe(1);
		button.click();
		await settled();
		expect(button.textContent).toBe("Ada 1");
	});
});

describe("define with a class", () => {
	interface Counter {
		reset(): void;
	}

	class Count extends HypeElement<typeof Count.props> implements Counter {
		static override props = { start: 0, label: "" };
		count = signal(0);
		mounted = 0;

		reset(): void {
			this.count.value = this.props.start.value;
		}

		draw(): unknown {
			this.count.value = this.props.start.value;
			onMount(() => this.mounted++);
			return h`<button @click=${() => this.count.value++}>${() => this.props.label.value} ${() => this.count.value}</button>`;
		}
	}
	define("c-count", Count);

	const make = (markup: string): Count => {
		document.body.innerHTML = markup;
		return document.querySelector("c-count") as Count;
	};

	it("is the element itself", () => {
		const element = make("<c-count></c-count>");
		expect(element).toBeInstanceOf(Count);
		expect(element).toBeInstanceOf(HTMLElement);
		expect(clean(element.innerHTML)).toBe("<button> 0</button>");
	});

	it("reads attributes and properties as props", async () => {
		const element = make('<c-count start="3" label="n"></c-count>');
		expect(clean(element.innerHTML)).toBe("<button>n 3</button>");
		(element as unknown as { label: string }).label = "m";
		await settled();
		expect(clean(element.innerHTML)).toBe("<button>m 3</button>");
	});

	it("has its methods called on the element, and follows its own signals", async () => {
		const element = make('<c-count start="2"></c-count>');
		const counter: Counter = element;
		element.querySelector("button")?.click();
		await settled();
		expect(clean(element.innerHTML)).toBe("<button> 3</button>");
		counter.reset();
		await settled();
		expect(clean(element.innerHTML)).toBe("<button> 2</button>");
	});

	it("runs onMount called in draw", () => {
		expect(make("<c-count></c-count>").mounted).toBe(1);
	});

	it("draws in a shadow root with its styles", () => {
		class Styled extends HypeElement {
			static override styles = c`b { color: red; }`;
			draw(): unknown {
				return h`<b><slot></slot></b>`;
			}
		}
		define("c-styled", Styled);
		document.body.innerHTML = "<c-styled>inside</c-styled>";
		const element = document.querySelector("c-styled") as Styled;
		expect(clean(element.shadowRoot?.innerHTML ?? "")).toBe(
			"<b><slot></slot></b>",
		);
		expect(element.shadowRoot?.adoptedStyleSheets.length).toBe(1);
	});
});
