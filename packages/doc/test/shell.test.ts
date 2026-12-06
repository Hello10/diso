// @vitest-environment happy-dom
import { html, signal } from "@diso.io/hype";
import { afterEach, beforeAll, describe, expect, it } from "vite-plus/test";

import { docs } from "../src/index";

const h = html;
const tick = (): Promise<void> => new Promise((done) => setTimeout(done));

const typed = signal("");
/** How many times the page fetched on demand was fetched, and what lets it arrive. */
let fetches = 0;
let arrive = (): void => {};

const LINKED = { label: "@me/lib", href: "https://example.com/lib" };

beforeAll(() => {
	window.scrollTo = () => {};
	docs({
		title: "Lib",
		pages: [
			{
				path: "/",
				title: "Lib",
				draw: () =>
					h`<h1>Lib</h1>
						<a id="in-page" href="/guide#install">install</a>
						<a id="out" href="https://example.com/">out</a>
						<a id="file" href="/guide.md" target="_blank">file</a>`,
			},
			{
				title: "Learn",
				link: LINKED,
				pages: [
					{
						path: "/guide",
						title: "Guide",
						headings: [{ level: 2, text: "Install", id: "install" }],
						draw: () =>
							h`<h1>Guide</h1>
								<input @input=${(event: Event) => {
									typed.value = (event.target as HTMLInputElement).value;
								}} />
								<h2 id="install">Install</h2>`,
					},
					{
						title: "More",
						pages: [
							{ path: "/more/one", title: "One", draw: () => h`<h1>One</h1>` },
							{ path: "/more/two", title: "Two", draw: () => h`<h1>Two</h1>` },
						],
					},
				],
			},
			{
				path: "/later",
				title: "Later",
				load: () => {
					fetches += 1;
					return new Promise((done) => {
						arrive = () => done({ draw: () => h`<h1>Later</h1>` });
					});
				},
			},
		],
	});
});

async function open(path: string): Promise<HTMLElement> {
	window.history.replaceState({}, "", path);
	const site = document.createElement("diso-docs");
	document.body.append(site);
	await tick();
	return site;
}

function click(target: Element): MouseEvent {
	const event = new MouseEvent("click", { bubbles: true, cancelable: true });
	target.dispatchEvent(event);
	return event;
}

afterEach(async () => {
	document.body.replaceChildren();
	await tick();
});

describe("search", () => {
	const index = [
		{
			path: "/guide",
			page: "Guide",
			heading: "Install",
			id: "install",
			text: "Run npm.",
		},
	];
	let fetched: string[] = [];
	const type = (site: HTMLElement, text: string): HTMLInputElement => {
		const input = site.querySelector(".docs-search input") as HTMLInputElement;
		input.value = text;
		input.dispatchEvent(new Event("input", { bubbles: true }));
		return input;
	};

	/** Lets a held fetch go. */
	let release = (): void => {};
	let hold = false;

	beforeAll(() => {
		globalThis.fetch = ((url: string) => {
			fetched.push(url);
			const response = (): Response => new Response(JSON.stringify(index));
			if (!hold) return Promise.resolve(response());
			return new Promise<Response>((done) => {
				release = () => done(response());
			});
		}) as typeof fetch;
	});

	it("fetches the index only when the box is used, and once", async () => {
		fetched = [];
		hold = true;
		const site = await open("/");
		expect(fetched).toEqual([]);
		type(site, "npm");
		await tick();
		expect(site.querySelector(".docs-results")?.textContent).toBe(
			"Loading index…",
		);
		hold = false;
		release();
		await tick();
		type(site, "install");
		await tick();
		expect(fetched).toEqual(["/search.json"]);
		expect(site.querySelector(".docs-results a")?.getAttribute("href")).toBe(
			"/guide#install",
		);
	});

	it("goes to the first result on Enter and clears the box", async () => {
		const site = await open("/");
		const input = type(site, "install");
		await tick();
		await tick();
		input.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
		);
		await tick();
		expect(`${window.location.pathname}${window.location.hash}`).toBe(
			"/guide#install",
		);
		expect(site.querySelector(".docs-results")).toBeNull();
		expect(
			(site.querySelector(".docs-search input") as HTMLInputElement).value,
		).toBe("");
	});

	it("says when nothing is found", async () => {
		const site = await open("/");
		type(site, "zzz");
		await tick();
		await tick();
		expect(site.querySelector(".docs-results")?.textContent).toBe(
			"No results.",
		);
	});
});

describe("<diso-docs>", () => {
	it("draws the page for the address", async () => {
		const site = await open("/guide");
		expect(site.querySelector("article h1")?.textContent).toBe("Guide");
		expect(document.title).toBe("Guide · Lib");
		expect(
			site.querySelector('.docs-nav a[aria-current="page"]')?.textContent,
		).toBe("Guide");
		expect(site.querySelector(".docs-headings a")?.getAttribute("href")).toBe(
			"#install",
		);
	});

	it("draws the page for unknown addresses", async () => {
		const site = await open("/nowhere");
		expect(site.querySelector("article h1")?.textContent).toBe("Not found");
	});

	it("goes to another page of the site without loading again", async () => {
		const site = await open("/");
		const link = site.querySelector('.docs-nav a[href="/guide"]') as Element;
		expect(click(link).defaultPrevented).toBe(true);
		await tick();
		expect(window.location.pathname).toBe("/guide");
		expect(site.querySelector("article h1")?.textContent).toBe("Guide");
		expect(
			site.querySelector('.docs-nav a[aria-current="page"]')?.textContent,
		).toBe("Guide");
	});

	it("follows a link written in a page, fragment and all", async () => {
		const site = await open("/");
		click(site.querySelector("#in-page") as Element);
		await tick();
		expect(`${window.location.pathname}${window.location.hash}`).toBe(
			"/guide#install",
		);
		expect(site.querySelector("article h1")?.textContent).toBe("Guide");
	});

	it("leaves the browser its own links", async () => {
		const site = await open("/");
		expect(click(site.querySelector("#out") as Element).defaultPrevented).toBe(
			false,
		);
		expect(click(site.querySelector("#file") as Element).defaultPrevented).toBe(
			false,
		);
	});

	it("fetches a page when it is opened, once, and keeps the page before it until then", async () => {
		const site = await open("/guide");
		expect(fetches).toBe(0);
		click(site.querySelector('.docs-nav a[href="/later"]') as Element);
		await tick();
		expect(fetches).toBe(1);
		expect(site.querySelector("article h1")?.textContent).toBe("Guide");
		expect(
			site.querySelector('.docs-nav a[aria-current="page"]')?.textContent,
		).toBe("Later");
		arrive();
		await tick();
		expect(site.querySelector("article h1")?.textContent).toBe("Later");
		click(site.querySelector('.docs-nav a[href="/guide"]') as Element);
		await tick();
		click(site.querySelector('.docs-nav a[href="/later"]') as Element);
		await tick();
		expect(fetches).toBe(1);
		expect(site.querySelector("article h1")?.textContent).toBe("Later");
	});

	it("keeps the page as it is when only the fragment changes", async () => {
		const site = await open("/guide");
		const input = site.querySelector("input") as HTMLInputElement;
		window.history.pushState({}, "", "/guide#install");
		window.dispatchEvent(new PopStateEvent("popstate"));
		await tick();
		expect(site.querySelector("input")).toBe(input);
	});
});

describe("a group inside a group", () => {
	const more = (site: HTMLElement): HTMLDetailsElement =>
		site.querySelector("details") as HTMLDetailsElement;
	const summary = (site: HTMLElement): HTMLElement =>
		site.querySelector("summary") as HTMLElement;

	it("is closed until it is opened, and opening it goes to its first page", async () => {
		const site = await open("/");
		expect(more(site).open).toBe(false);
		summary(site).click();
		await tick();
		expect(window.location.pathname).toBe("/more/one");
		expect(more(site).open).toBe(true);
	});

	it("stays open when another page is read, until it is closed", async () => {
		const site = await open("/more/two");
		expect(more(site).open).toBe(true);
		click(site.querySelector('.docs-nav a[href="/guide"]') as Element);
		await tick();
		expect(window.location.pathname).toBe("/guide");
		expect(more(site).open).toBe(true);
		summary(site).click();
		await tick();
		expect(more(site).open).toBe(false);
		expect(window.location.pathname).toBe("/guide");
	});
});

describe("the pages before and after", () => {
	const turn = (site: HTMLElement, way: string): HTMLAnchorElement | null =>
		site.querySelector(`.docs-turn-${way}`);

	it("are linked under a page, in the order the navigation has them", async () => {
		const site = await open("/guide");
		expect(turn(site, "previous")?.getAttribute("href")).toBe("/");
		expect(turn(site, "next")?.getAttribute("href")).toBe("/more/one");
		expect(turn(site, "next")?.textContent).toContain("One");
	});

	it("leave out the one there is none of", async () => {
		const site = await open("/");
		expect(turn(site, "previous")).toBeNull();
		expect(turn(site, "next")?.getAttribute("href")).toBe("/guide");
	});
});

describe("a group's link", () => {
	it("is shown beside the group's title", async () => {
		const made = await open("/");
		const link = made.querySelector<HTMLAnchorElement>(".docs-group-link");
		expect(link?.textContent).toBe(LINKED.label);
		expect(link?.getAttribute("href")).toBe(LINKED.href);
	});
});

describe("the theme", () => {
	const button = (site: HTMLElement, value: string): HTMLButtonElement => {
		const index = ["system", "light", "dark"].indexOf(value);
		const found =
			site.querySelectorAll<HTMLButtonElement>(".docs-theme button")[index];
		if (!found) throw new Error("no theme choice");
		return found;
	};
	const pick = (site: HTMLElement, value: string): void =>
		button(site, value).click();
	const pressed = (site: HTMLElement, value: string): string | null =>
		button(site, value).getAttribute("aria-pressed");

	afterEach(() => {
		delete document.documentElement.dataset.theme;
		window.localStorage.clear();
	});

	it("follows the device until one is chosen", async () => {
		const site = await open("/");
		expect(pressed(site, "system")).toBe("true");
		expect(pressed(site, "dark")).toBe("false");
		expect(document.documentElement.dataset.theme).toBeUndefined();
	});

	it("shows the one chosen and keeps it", async () => {
		const site = await open("/");
		pick(site, "dark");
		await tick();
		expect(pressed(site, "dark")).toBe("true");
		expect(document.documentElement.dataset.theme).toBe("dark");
		expect(window.localStorage.getItem("docs-theme")).toBe("dark");
	});

	it("goes back to the device's when system is chosen", async () => {
		const site = await open("/");
		pick(site, "light");
		pick(site, "system");
		expect(document.documentElement.dataset.theme).toBeUndefined();
		expect(window.localStorage.getItem("docs-theme")).toBeNull();
	});

	it("starts as what was chosen on an earlier visit", async () => {
		window.localStorage.setItem("docs-theme", "light");
		const site = await open("/");
		await tick();
		expect(pressed(site, "light")).toBe("true");
		expect(pressed(site, "system")).toBe("false");
	});
});
