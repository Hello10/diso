import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

import docs, { readMarkdown } from "@diso.io/doc/vite";
import folio from "@diso.io/folio/vite";
import { diagram } from "@hello10/diagrams";
import { defineConfig, type Plugin } from "vite-plus";

const repo = resolve(import.meta.dirname, "../..");
const packages = resolve(repo, "packages");

/**
 * Where the folio example portfolio is served. The build writes it there, and
 * while developing this server draws it at the same address.
 */
const EXAMPLE = "/folio/example/live/";

/** The examples' files, each example in a folder named for its package. */
const examples = resolve(import.meta.dirname, "examples");

/** The folio example, a site of its own that is shown in a frame. */
const folioExample = resolve(examples, "folio");

/** The hype example, which runs in its own page of the docs. */
const hypeExample = resolve(examples, "hype");

/** A block's example and the path of a file in it, from `<example> <path>`. */
function named(info: string): { folder: string; path: string } {
	const [name = "", path = ""] = info.split(/\s+/);
	return { folder: resolve(examples, name), path };
}

const escape = (text: string): string =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");

/**
 * Blocks for the pages that walk through the examples.
 *
 * A `file` block is a file of an example, read when the page is built so the
 * page cannot drift from what runs. It names the example, then the file:
 *
 *     ```file folio src/theme.ts
 *     ```
 *
 * A `run` block is a file of markup from an example, placed in the page as it
 * is, where the elements it names run. A `preview` block is the folio
 * example, a site of its own, running in a frame.
 */
const blocks = {
	file: (_content: string, info: string): string => {
		const { folder, path } = named(info);
		const code = readFileSync(resolve(folder, path), "utf8").trimEnd();
		const language = path.split(".").pop() ?? "";
		// Drawn as any fenced block of the page is, so it is coloured the same.
		const drawn = readMarkdown(
			`\`\`\`\`${language}\n${code}\n\`\`\`\``,
			path,
		).markup.join("");
		return `<figure class="example-file"><figcaption>${escape(path)}</figcaption>${drawn}</figure>`;
	},

	run: (_content: string, info: string): string => {
		const { folder, path } = named(info);
		return `<div class="example-run">${readFileSync(resolve(folder, path), "utf8")}</div>`;
	},
	preview: (_content: string, title: string): string =>
		`<iframe class="example-preview" src="${EXAMPLE}" title="${escape(title)}" loading="lazy"></iframe>`,
};

/**
 * Where a link in a README goes on the site. A page is served at its package's
 * folder under `packages/`, so a link to a package's folder or README goes to
 * that page. Anything else in the repository is read on GitHub.
 */
function link(href: string, file: string): string {
	if (/^(?:[a-z][a-z\d+.-]*:|\/|#)/i.test(href)) return href;
	const [path = "", fragment = ""] = href.split("#");
	const target = resolve(file, "..", path).replace(/\/README\.md$/, "");
	const within = relative(packages, target);
	const end = fragment ? `#${fragment}` : "";
	// The folio example is served by this site, running.
	// The example has a page of its own here.
	if (target === folioExample) return `/folio/example${end}`;
	if (target === hypeExample) return `/hype/example${end}`;
	if (within === "" || within.startsWith("..") || /\.\w+$/.test(within)) {
		return `https://github.com/Hello10/diso/blob/main/${relative(repo, resolve(file, "..", path))}${end}`;
	}
	return `/${within}${end}`;
}

/**
 * The example while developing: this server draws it, at the same address
 * the build writes it to. Its page is the example's own `index.html`, with
 * its script read from the example's folder.
 */
function exampleWhileDeveloping(): Plugin {
	const folder = folioExample;
	return {
		name: "folio-example",
		apply: "serve",
		// The example reads where it is served from this, since the server's
		// own base is the docs'.
		config: () => ({
			define: { "import.meta.env.VITE_FOLIO_BASE": JSON.stringify(EXAMPLE) },
		}),
		configureServer(server) {
			server.middlewares.use((request, response, next) => {
				const path = (request.url ?? "").split("?")[0] ?? "";
				if (path === EXAMPLE.slice(0, -1)) {
					response.statusCode = 302;
					response.setHeader("Location", EXAMPLE);
					response.end();
					return;
				}
				// Files, the PDF among them, are for the rest of the server.
				if (!path.startsWith(EXAMPLE) || /\.\w+$/.test(path)) return next();
				const page = readFileSync(
					resolve(folder, "index.html"),
					"utf8",
				).replace('src="/src/main.ts"', `src="/@fs${folder}/src/main.ts"`);
				server
					.transformIndexHtml(path, page)
					.then((html) => {
						response.setHeader("Content-Type", "text/html; charset=utf-8");
						response.end(html);
					})
					.catch(next);
			});
		},
	};
}

export default defineConfig({
	server: { port: 5173, strictPort: true },
	plugins: [
		docs({ site: "src/site.ts", blocks: { dgrm: diagram, ...blocks }, link }),
		exampleWhileDeveloping(),
		// Prints the example's PDF when its link is followed while developing.
		{
			...folio({
				portfolio: resolve(folioExample, "src/portfolio.ts"),
			}),
			apply: "serve",
		},
	],
});
