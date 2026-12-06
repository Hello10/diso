import { describe, expect, it } from "vite-plus/test";

import {
	computed,
	css,
	define,
	HypeElement,
	html,
	nothing,
	onMount,
	renderToString,
	signal,
	svg,
	raw,
} from "../src/index";

// This file runs in Node with no DOM: rendering to a string must not need one.

// Under other names so the formatter leaves the templates exactly as written.
const h = html;
const c = css;

describe("an attribute written in a template", () => {
	it("reaches an element's prop as the text it stands for", () => {
		define(
			"x-says",
			{ props: { text: "" } },
			({ text }) => h`<p>${text.value}</p>`,
		);
		expect(
			renderToString(
				h`<x-says text="a &quot;b&quot; &amp; c &lt; d &#39;e&#x27;"></x-says>`,
			),
		).toContain("<p>a &quot;b&quot; &amp; c &lt; d 'e'</p>");
	});
});

describe("raw", () => {
	it("places a string of markup as it is", () => {
		const drawing =
			'<svg viewBox="0 0 10 10"><path d="M0 0L10 10"/><text x=\'1\'>a &amp; b</text></svg>';
		expect(renderToString(h`<div>${raw(drawing)}</div>`)).toBe(
			`<div>${drawing}</div>`,
		);
	});
});

describe("renderToString", () => {
	it("has no DOM to lean on", () => {
		expect(typeof document).toBe("undefined");
		expect(typeof customElements).toBe("undefined");
	});

	it("writes content, escaped", () => {
		expect(renderToString(h`<p>${"a < b & c"}</p>`)).toBe(
			"<p>a &lt; b &amp; c</p>",
		);
	});

	it("writes nothing for null, undefined, false and nothing", () => {
		expect(
			renderToString(h`<p>${null}${undefined}${false}${nothing}${0}</p>`),
		).toBe("<p>0</p>");
	});

	it("writes nested templates and lists", () => {
		const items = ["a", "b"];
		expect(
			renderToString(h`<ul>${items.map((item) => h`<li>${item}</li>`)}</ul>`),
		).toBe("<ul><li>a</li><li>b</li></ul>");
	});

	it("calls a function for its value", () => {
		const count = signal(2);
		const double = computed(() => count.value * 2);
		expect(
			renderToString(
				h`<p title=${() => count.value}>${() => double.value}</p>`,
			),
		).toBe('<p title="2">4</p>');
	});

	it("writes attributes, leaving out one whose value is null or undefined", () => {
		expect(
			renderToString(
				h`<a href=${'/a?b="c"'} class="x ${"y"} z" title=${null} id=${undefined} aria-busy=${false}>t</a>`,
			),
		).toBe(
			'<a href="/a?b=&quot;c&quot;" class="x y z"   aria-busy="false">t</a>',
		);
	});

	it("writes a boolean attribute when true, and never a listener or a property", () => {
		const never = (): void => {
			throw new Error("called");
		};
		expect(
			renderToString(
				h`<button ?disabled=${true} ?hidden=${false} @click=${never} .value=${"v"}>go</button>`,
			),
		).toBe("<button disabled   >go</button>");
	});

	it("writes svg templates", () => {
		expect(renderToString(h`<svg>${svg`<rect width=${4}></rect>`}</svg>`)).toBe(
			'<svg><rect width="4"></rect></svg>',
		);
	});
});

describe("renderToString with elements", () => {
	define(
		"s-greeting",
		{
			props: {
				name: "you",
				times: 1,
				loud: false,
				item: null as null | { id: number },
			},
		},
		({ name, times, loud, item }) =>
			h`<b>${() => (loud.value ? "HEY" : "hi")} ${() => name.value} x${() => times.value + 1}${() => (item.value ? ` #${item.value.id}` : "")}</b>`,
	);

	it("writes an element's own content inside it, from its defaults", () => {
		expect(renderToString(h`<s-greeting></s-greeting>`)).toBe(
			"<s-greeting><b>hi you x2</b></s-greeting>",
		);
	});

	it("reads props from literal attributes, by the type of each default", () => {
		expect(
			renderToString(
				h`<s-greeting name="A &amp; B" times="4" loud></s-greeting>`,
			),
		).toBe(
			'<s-greeting name="A &amp; B" times="4" loud><b>HEY A &amp; B x5</b></s-greeting>',
		);
	});

	it("reads props from attribute values, ?booleans and .properties", () => {
		expect(
			renderToString(
				h`<s-greeting name=${"Ada"} ?loud=${true} .item=${{ id: 7 }}></s-greeting>`,
			),
		).toBe('<s-greeting name="Ada" loud ><b>HEY Ada x2 #7</b></s-greeting>');
	});

	it("leaves out what was written inside an element that draws in itself", () => {
		expect(
			renderToString(
				h`<s-greeting><i>${"gone"}</i></s-greeting><p>${"kept"}</p>`,
			),
		).toBe("<s-greeting><b>hi you x2</b></s-greeting><p>kept</p>");
	});

	it("writes elements inside elements", () => {
		define("s-outer", () => h`<s-greeting name="in"></s-greeting>`);
		expect(renderToString(h`<s-outer></s-outer>`)).toBe(
			'<s-outer><s-greeting name="in"><b>hi in x2</b></s-greeting></s-outer>',
		);
	});

	it("writes a shadow root with its styles, keeping what was written inside", () => {
		define(
			"s-card",
			{ styles: c`b { color: red; }` },
			() => h`<b><slot></slot></b>`,
		);
		expect(renderToString(h`<s-card>${"kept"}</s-card>`)).toBe(
			'<s-card><template shadowrootmode="open"><style>b { color: red; }</style><b><slot></slot></b></template>kept</s-card>',
		);
	});

	it("leaves an element that is not defined as it was written", () => {
		expect(renderToString(h`<s-unknown a="b">${"x"}</s-unknown>`)).toBe(
			'<s-unknown a="b">x</s-unknown>',
		);
	});

	it("never runs onMount", () => {
		let mounted = false;
		define("s-mount", () => {
			onMount(() => {
				mounted = true;
			});
			return h`ok`;
		});
		expect(renderToString(h`<s-mount></s-mount>`)).toBe(
			"<s-mount>ok</s-mount>",
		);
		expect(mounted).toBe(false);
	});
});

describe("renderToString with an element written as a class", () => {
	interface GreetingProps {
		name: string;
	}
	class Greeting extends HypeElement<GreetingProps> {
		static override props: GreetingProps = { name: "you" };
		static override styles = c`b { color: red; }`;
		draw(): unknown {
			return h`<b>hi ${() => this.props.name.value}</b>`;
		}
	}
	define("s-class", Greeting);

	it("writes what the class draws, with its props and styles", () => {
		expect(renderToString(h`<s-class name="Ada"></s-class>`)).toBe(
			'<s-class name="Ada"><template shadowrootmode="open"><style>b { color: red; }</style><b>hi Ada</b></template></s-class>',
		);
	});
});
