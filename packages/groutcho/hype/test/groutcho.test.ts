import { define, html, render, renderToString } from "@diso.io/hype";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

import {
	createMemoryHistory,
	createRouter,
	type LayoutFn,
	type MatchResult,
	type RouteConfig,
	type RouterBinding,
	useRouter,
} from "../src/index";

// Under another name so the formatter leaves the templates exactly as written.
const h = html;

const routes: Record<string, RouteConfig> = {
	Home: {
		pattern: "/",
		page: () => h`<div id="home">Home</div>`,
		title: "Home",
	},
	Show: {
		pattern: "/show/:title",
		page: (m: MatchResult) => h`<div id="show">${m.params.title}</div>`,
		title: (m) => `Show: ${String(m.params.title)}`,
	},
};

const settled = (): Promise<void> => Promise.resolve();
const click = (target: Element | null | undefined): void => {
	target?.dispatchEvent(
		new MouseEvent("click", { button: 0, bubbles: true, cancelable: true }),
	);
};
const anchor = (link: Element): HTMLAnchorElement =>
	link.shadowRoot?.querySelector("a") as HTMLAnchorElement;

beforeEach(() => document.body.replaceChildren());

describe("elements given a store", () => {
	it("outlet draws the current route's page and follows navigation", async () => {
		const store = createRouter({ routes, history: createMemoryHistory("/") });
		render(h`<diso-outlet .store=${store}></diso-outlet>`, document.body);
		expect(document.querySelector("#home")).toBeTruthy();
		store.go("/show/hi");
		await settled();
		expect(document.querySelector("#home")).toBeNull();
		expect(document.querySelector("#show")?.textContent).toBe("hi");
	});

	it("link goes through the router when clicked", async () => {
		const store = createRouter({
			routes,
			history: createMemoryHistory("/show/start"),
		});
		render(
			h`<diso-outlet .store=${store}></diso-outlet><diso-link .store=${store} to="Home">home</diso-link>`,
			document.body,
		);
		const link = document.querySelector("diso-link") as Element;
		expect(anchor(link).getAttribute("href")).toBe("/");
		expect(link.textContent).toBe("home");
		click(anchor(link));
		await settled();
		expect(store.getSnapshot().route?.name).toBe("Home");
		expect(document.querySelector("#home")).toBeTruthy();
	});

	it("link builds its href from a route name and params", () => {
		const store = createRouter({ routes, history: createMemoryHistory("/") });
		render(
			h`<diso-link .store=${store} to="Show" .params=${{ title: "abc" }}>x</diso-link>`,
			document.body,
		);
		const link = document.querySelector("diso-link") as Element;
		expect(anchor(link).getAttribute("href")).toBe("/show/abc");
		expect(anchor(link).getAttribute("part")).toBe("a");
	});

	it("link leaves modifier clicks to the browser", () => {
		const store = createRouter({
			routes,
			history: createMemoryHistory("/show/x"),
		});
		render(
			h`<diso-link .store=${store} to="Home">x</diso-link>`,
			document.body,
		);
		const event = new MouseEvent("click", {
			button: 0,
			metaKey: true,
			bubbles: true,
			cancelable: true,
		});
		anchor(document.querySelector("diso-link") as Element).dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
		expect(store.getSnapshot().route?.name).toBe("Show");
	});

	it("nav-link puts active-class on its link when the route matches by name", async () => {
		const store = createRouter({ routes, history: createMemoryHistory("/") });
		render(
			h`<diso-nav-link .store=${store} to="Home" active-class="on">x</diso-nav-link>`,
			document.body,
		);
		const link = document.querySelector("diso-nav-link") as Element;
		expect(anchor(link).className).toBe("on");
		store.go("/show/x");
		await settled();
		expect(anchor(link).hasAttribute("class")).toBe(false);
	});

	it("nav-link matches by path prefix, and active-exact opts out", () => {
		const store = createRouter({
			routes,
			history: createMemoryHistory("/show/hi"),
		});
		render(
			h`<diso-nav-link id="prefix" .store=${store} to="/show">x</diso-nav-link>
			<diso-nav-link id="exact" .store=${store} to="/show" active-exact>x</diso-nav-link>`,
			document.body,
		);
		expect(anchor(document.querySelector("#prefix") as Element).className).toBe(
			"active",
		);
		expect(
			anchor(document.querySelector("#exact") as Element).hasAttribute("class"),
		).toBe(false);
	});

	it("outlet composes layouts around the page, outermost first", () => {
		const AppShell: LayoutFn = (_m, children) =>
			h`<div id="shell">shell:${children}</div>`;
		const SectionShell: LayoutFn = (_m, children) =>
			h`<div id="section">section:${children}</div>`;
		const store = createRouter({
			routes: {
				Home: {
					pattern: "/",
					page: () => h`<span id="page">page</span>`,
					layout: [AppShell, SectionShell],
				},
			},
			history: createMemoryHistory("/"),
		});
		render(h`<diso-outlet .store=${store}></diso-outlet>`, document.body);
		expect(document.querySelector("#shell")?.textContent).toBe(
			"shell:section:page",
		);
	});

	it("outlet draws route.errorPage when the page throws", async () => {
		const store = createRouter({
			routes: {
				Home: {
					pattern: "/",
					page: () => {
						throw new Error("kaboom");
					},
					errorPage: () => h`<div id="err">boom!</div>`,
				},
			},
			history: createMemoryHistory("/"),
		});
		render(h`<diso-outlet .store=${store}></diso-outlet>`, document.body);
		await settled();
		expect(document.querySelector("#err")).toBeTruthy();
		expect(store.getSnapshot().error?.message).toBe("kaboom");
	});

	it("outlet uses renderPage when given one", () => {
		const store = createRouter({ routes, history: createMemoryHistory("/") });
		const renderPage = (m: MatchResult): unknown =>
			h`<i id="custom">${m.route?.name}</i>`;
		render(
			h`<diso-outlet .store=${store} .renderPage=${() => renderPage}></diso-outlet>`,
			document.body,
		);
		expect(document.querySelector("#custom")?.textContent).toBe("Home");
	});
});

describe("useRouter", () => {
	let binding: RouterBinding;
	define("test-app", () => {
		binding = useRouter({ routes, history: createMemoryHistory("/") });
		return h`<b id="name">${() => binding.match.value.route?.name}</b>
			<diso-link to="/show/hi">show</diso-link>
			<diso-outlet></diso-outlet>
			<test-inner></test-inner>`;
	});
	define("test-inner", () => {
		const { title } = useRouter();
		return h`<i id="inner">${() => title.value}</i>`;
	});

	it("gives the match as a signal, and elements inside find the page's router", async () => {
		document.body.innerHTML = "<test-app></test-app>";
		expect(document.querySelector("#name")?.textContent).toBe("Home");
		expect(document.querySelector("#home")).toBeTruthy();
		expect(document.querySelector("#inner")?.textContent).toBe("Home");
		click(anchor(document.querySelector("diso-link") as Element));
		await settled();
		expect(document.querySelector("#name")?.textContent).toBe("Show");
		expect(document.querySelector("#show")?.textContent).toBe("hi");
		expect(document.querySelector("#inner")?.textContent).toBe("Show: hi");
	});

	it("mirrors the title to document.title", async () => {
		document.body.innerHTML = "<test-app></test-app>";
		expect(document.title).toBe("Home");
		binding.go("/show/hi");
		await settled();
		expect(document.title).toBe("Show: hi");
	});

	it("get(name) returns the route with .href()", () => {
		document.body.innerHTML = "<test-app></test-app>";
		expect(binding.get("Show").href({ title: "abc" })).toBe("/show/abc");
	});

	it("destroys the router it made when its element leaves the page", async () => {
		document.body.innerHTML = "<test-app></test-app>";
		const destroy = vi.spyOn(binding.store, "destroy");
		document.body.replaceChildren();
		await settled();
		expect(destroy).toHaveBeenCalledTimes(1);
		expect(() => {
			define("test-orphan", () => {
				useRouter();
				return h``;
			});
			document.body.innerHTML = "<test-orphan></test-orphan>";
		}).toThrow("there is no router yet");
	});

	it("writes a page to a string at a given address", () => {
		define("test-static", () => {
			useRouter({ routes, history: createMemoryHistory("/show/static") });
			return h`<diso-link to="Home">home</diso-link><diso-outlet></diso-outlet>`;
		});
		expect(renderToString(h`<test-static></test-static>`)).toBe(
			'<test-static><diso-link to="Home"><template shadowrootmode="open"><a\n\t\tpart="a"\n\t\thref="/"\n\t\t\n\t\t\n\t\t><slot></slot\n\t></a></template>home</diso-link><diso-outlet><div id="show">static</div></diso-outlet></test-static>',
		);
	});
});
