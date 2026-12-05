// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from "vite-plus/test";

import { html, nothing, render, signal, svg, raw } from "../src/index";

// Under another name so the formatter leaves the templates exactly as written.
const h = html;

const settled = (): Promise<void> => Promise.resolve();
let root: HTMLElement;
beforeEach(() => {
	root = document.createElement("div");
	document.body.replaceChildren(root);
});
/** What is drawn, without the comments that mark where values go. */
const drawn = (): string => root.innerHTML.replace(/<!--.*?-->/g, "");

describe("raw", () => {
	it("draws a string of markup as elements, and again when it changes", async () => {
		const markup = signal('<svg viewBox="0 0 1 1"><path d="M0 0"/></svg>');
		render(h`<div>${() => raw(markup.value)}</div>`, root);
		const path = root.querySelector("path");
		expect(path?.namespaceURI).toBe("http://www.w3.org/2000/svg");
		markup.value = "<b>bold</b>";
		await settled();
		expect(drawn()).toBe("<div><b>bold</b></div>");
	});
});

describe("render", () => {
	it("draws content, nested templates and lists", () => {
		const items = ["a", "b"];
		render(
			h`<ul>${items.map((item) => h`<li>${item}</li>`)}</ul><p>${"a < b"}${null}${false}${nothing}${0}</p>`,
			root,
		);
		expect(drawn()).toBe("<ul><li>a</li><li>b</li></ul><p>a &lt; b0</p>");
	});

	it("replaces what was in the container", () => {
		root.innerHTML = "<i>old</i>";
		render(h`<b>new</b>`, root);
		expect(drawn()).toBe("<b>new</b>");
	});

	it("sets attributes, and removes one whose value is null or undefined", async () => {
		const title = signal<string | null>("a");
		render(
			h`<a href=${"/x"} class="one ${"two"}" title=${() => title.value} id=${null} aria-busy=${false}>t</a>`,
			root,
		);
		const a = root.querySelector("a") as HTMLAnchorElement;
		expect(a.getAttribute("href")).toBe("/x");
		expect(a.getAttribute("class")).toBe("one two");
		expect(a.getAttribute("title")).toBe("a");
		expect(a.hasAttribute("id")).toBe(false);
		expect(a.getAttribute("aria-busy")).toBe("false");
		title.value = null;
		await settled();
		expect(a.hasAttribute("title")).toBe(false);
	});

	it("updates an attribute made of several pieces when any of them changes", async () => {
		const id = signal("1");
		render(h`<a href="/item/${() => id.value}/${"edit"}">t</a>`, root);
		const a = root.querySelector("a") as HTMLAnchorElement;
		expect(a.getAttribute("href")).toBe("/item/1/edit");
		id.value = "2";
		await settled();
		expect(a.getAttribute("href")).toBe("/item/2/edit");
	});

	it("sets ?booleans, .properties and @events", async () => {
		const off = signal(true);
		let clicks = 0;
		render(
			h`<button ?disabled=${() => off.value} .value=${"v"} @click=${() => clicks++}>go</button>`,
			root,
		);
		const button = root.querySelector("button") as HTMLButtonElement;
		expect(button.hasAttribute("disabled")).toBe(true);
		expect(button.value).toBe("v");
		off.value = false;
		await settled();
		expect(button.hasAttribute("disabled")).toBe(false);
		button.click();
		expect(clicks).toBe(1);
		expect(root.innerHTML).not.toContain("hype:");
	});

	it("keeps the text node when a function's text changes", async () => {
		const count = signal(1);
		render(h`<p>${() => count.value}</p>`, root);
		const text = (root.querySelector("p") as HTMLElement).childNodes[1];
		count.value = 2;
		await settled();
		expect(drawn()).toBe("<p>2</p>");
		expect((root.querySelector("p") as HTMLElement).childNodes[1]).toBe(text);
	});

	it("replaces only the piece whose function reads the changed signal", async () => {
		const show = signal(false);
		const label = signal("a");
		render(
			h`<input /><div>${() => (show.value ? h`<b>${() => label.value}</b>` : nothing)}</div>`,
			root,
		);
		const input = root.querySelector("input");
		show.value = true;
		await settled();
		const b = root.querySelector("b");
		expect(drawn()).toBe("<input><div><b>a</b></div>");
		label.value = "b";
		await settled();
		expect(drawn()).toBe("<input><div><b>b</b></div>");
		expect(root.querySelector("b")).toBe(b);
		expect(root.querySelector("input")).toBe(input);
		show.value = false;
		await settled();
		expect(drawn()).toBe("<input><div></div>");
	});

	it("stops the effects of a piece that was replaced", async () => {
		const show = signal(true);
		const label = signal("a");
		let reads = 0;
		const read = (): string => {
			reads += 1;
			return label.value;
		};
		render(h`${() => (show.value ? h`<b>${read}</b>` : nothing)}`, root);
		show.value = false;
		await settled();
		label.value = "b";
		await settled();
		expect(reads).toBe(1);
	});

	it("redraws a list from a signal", async () => {
		const items = signal(["a", "b"]);
		render(
			h`<ul>${() => items.value.map((item) => h`<li>${item}</li>`)}</ul>`,
			root,
		);
		items.value = ["b", "c", "d"];
		await settled();
		expect(drawn()).toBe("<ul><li>b</li><li>c</li><li>d</li></ul>");
	});

	it("draws a function inside a list", async () => {
		const count = signal(1);
		render(h`<p>${["a", () => count.value, "b"]}</p>`, root);
		expect(drawn()).toBe("<p>a1b</p>");
		count.value = 2;
		await settled();
		expect(drawn()).toBe("<p>a2b</p>");
	});

	it("draws svg templates as svg elements", () => {
		render(h`<svg>${svg`<rect width=${4}></rect>`}</svg>`, root);
		const rect = root.querySelector("rect") as Element;
		expect(rect.namespaceURI).toBe("http://www.w3.org/2000/svg");
		expect(rect.getAttribute("width")).toBe("4");
	});

	it("draws rows of a table", () => {
		const rows = ["a", "b"];
		render(
			h`<table><tbody>${rows.map((row) => h`<tr><td>${row}</td></tr>`)}</tbody></table>`,
			root,
		);
		expect(root.querySelectorAll("td").length).toBe(2);
	});

	it("stops everything when the returned function is called", async () => {
		const count = signal(1);
		const stop = render(h`<p>${() => count.value}</p>`, root);
		stop();
		count.value = 2;
		await settled();
		expect(drawn()).toBe("<p>1</p>");
	});
});
