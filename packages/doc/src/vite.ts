import {
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { basename, dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { build, type Plugin, type ResolvedConfig } from "vite";

import {
	CONTENT,
	compileContent,
	compileMarkdown,
	type MarkdownOptions,
} from "./markdown";

export {
	type MarkdownOptions,
	type Read,
	readMarkdown,
	slug,
} from "./markdown";
import { readReference } from "./reference";
import type { RenderedPage } from "./render";
import { type Site, THEME_KEY } from "./site";

export interface Options extends MarkdownOptions {
	/** The module whose default export is the site, from the project root. */
	site: string;
}

/** The module the build makes to write the pages: the site, and what writes it. */
const WRITER = "virtual:diso-doc";

interface Writer {
	renderIndex: (site: Site) => string;
	renderSearch: (site: Site) => Promise<unknown[]>;
	renderPages: (site: Site) => Promise<RenderedPage[]>;
	site: Site;
}

const PLACE = /<diso-docs>\s*<\/diso-docs>/;
const TITLE = /<title>[^<]*<\/title>/;

const escapeText = (text: string): string =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const escapeAttribute = (text: string): string =>
	escapeText(text).replace(/"/g, "&quot;");

/** What marks an import of a package's entry file as its reference page. */
const REFERENCE = "?reference";

/**
 * What a package's entry file is imported as: the package's name from the
 * nearest `package.json` above it, and the path under it when `exports` gives
 * a file of the same name one.
 */
function importName(file: string): string | undefined {
	const entry = basename(file).replace(/\.\w+$/, "");
	for (let folder = dirname(file); ; folder = dirname(folder)) {
		const manifest = resolve(folder, "package.json");
		if (existsSync(manifest)) {
			const { name, exports } = JSON.parse(readFileSync(manifest, "utf8")) as {
				name?: string;
				exports?: Record<string, unknown>;
			};
			const under = Object.entries(exports ?? {}).find(
				([key, target]) =>
					key !== "." &&
					new RegExp(`/${entry}\\.\\w+"`).test(JSON.stringify(target)),
			)?.[0];
			return name && under ? `${name}${under.slice(1)}` : name;
		}
		if (folder === dirname(folder)) return undefined;
	}
}

/** The file a page is served from: `/` is `index.html`, `/guide/install` is `guide/install.html`. */
function fileFor(path: string): string {
	return path === "/" ? "index.html" : `${path.replace(/^\/|\/$/g, "")}.html`;
}

/**
 * A docs site in a Vite project. A Markdown file can be imported as a page,
 * and the build writes every page of the site as an HTML file with its
 * content in it, so the site reads without script and still starts as an app.
 *
 * ```ts
 * import docs from "@diso.io/doc/vite";
 *
 * export default defineConfig({ plugins: [docs({ site: "src/site.ts" })] });
 * ```
 */
export default function docs(options: Options): Plugin {
	let config: ResolvedConfig;
	return {
		name: "diso:doc",
		configResolved(resolved) {
			config = resolved;
		},
		async resolveId(source, importer) {
			if (source === WRITER) return `\0${WRITER}`;
			// A Markdown file can be anywhere, so what its module imports is found from the project.
			const markdown =
				importer?.endsWith(".md") ||
				importer?.endsWith(`.md${CONTENT}`) ||
				importer?.endsWith(`${REFERENCE}${CONTENT}`);
			if (source !== "@diso.io/hype" || !markdown) return null;
			return this.resolve(source, resolve(config.root, "index.html"), {
				skipSelf: true,
			});
		},
		load(id, load) {
			// A package's entry file imported as its reference is read as the Markdown made from it.
			const content = id.endsWith(`${REFERENCE}${CONTENT}`);
			if (content || id.endsWith(REFERENCE)) {
				const page = content ? id.slice(0, -CONTENT.length) : id;
				const file = page.slice(0, -REFERENCE.length);
				const name = importName(file);
				const { markdown, files } = readReference(
					file,
					// The name without its scope: `@me/lib` is "lib: Reference".
					name ? { title: `${name.replace(/^@[^/]+\//, "")}: Reference` } : {},
				);
				for (const each of files) this.addWatchFile(each);
				return content
					? compileContent(markdown, page, options, {
							source: load?.ssr === true,
						})
					: compileMarkdown(markdown, page, options);
			}
			if (id !== `\0${WRITER}`) return null;
			const site = JSON.stringify(resolve(config.root, options.site));
			return [
				`export { renderIndex, renderPages, renderSearch } from "@diso.io/doc";`,
				`export { default as site } from ${site};`,
			].join("\n");
		},
		transformIndexHtml() {
			// Shows the page in the theme the reader chose before anything is drawn.
			return [
				{
					tag: "script",
					injectTo: "head-prepend",
					children: `try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t)document.documentElement.dataset.theme=t}catch(e){}`,
				},
			];
		},
		configureServer(server) {
			// While developing, a page's Markdown and the index are made when asked for.
			server.middlewares.use((request, response, next) => {
				const path = (request.url ?? "").split("?")[0] ?? "";
				const made = path === "/llms.txt" || path === "/search.json";
				if (!path.endsWith(".md") && !made) return next();
				server
					.ssrLoadModule(WRITER)
					.then(async (loaded) => {
						const { renderIndex, renderPages, renderSearch, site } =
							loaded as Writer;
						const [type, text] =
							path === "/llms.txt"
								? ["text/plain", renderIndex(site)]
								: path === "/search.json"
									? [
											"application/json",
											JSON.stringify(await renderSearch(site)),
										]
									: [
											"text/markdown",
											(await renderPages(site)).find(
												(page) => page.markdown?.path === path,
											)?.markdown?.text,
										];
						if (text === undefined) return next();
						response.setHeader("Content-Type", `${type}; charset=utf-8`);
						response.end(text);
					})
					.catch(next);
			});
		},
		transform(code, id, transform) {
			if (id.endsWith(".md")) {
				return { code: compileMarkdown(code, id, options), map: null };
			}
			if (!id.endsWith(`.md${CONTENT}`)) return null;
			const file = id.slice(0, -CONTENT.length);
			// Only the build reads a page's Markdown, so the page itself does not carry it.
			const source = transform?.ssr === true;
			return {
				code: compileContent(code, file, options, { source }),
				map: null,
			};
		},
		async closeBundle() {
			if (config.command !== "build" || config.build.ssr) return;
			// The site is built a second time as one module for Node, Markdown pages
			// included, so the files it names are the ones the first build made.
			const made = resolve(config.root, "node_modules/.diso-doc");
			await build({
				root: config.root,
				mode: config.mode,
				...(config.configFile ? { configFile: config.configFile } : {}),
				logLevel: "warn",
				ssr: { noExternal: true },
				build: {
					ssr: true,
					outDir: made,
					emptyOutDir: true,
					copyPublicDir: false,
					rollupOptions: {
						input: WRITER,
						output: { entryFileNames: "site.js" },
					},
				},
			});
			try {
				const { renderIndex, renderPages, renderSearch, site } = (await import(
					`${pathToFileURL(resolve(made, "site.js")).href}?${Date.now()}`
				)) as Writer;
				const out = resolve(config.root, config.build.outDir);
				const shell = readFileSync(resolve(out, "index.html"), "utf8");
				if (!PLACE.test(shell)) {
					throw new Error(
						"doc: index.html has no empty <diso-docs></diso-docs> to write the pages into",
					);
				}
				const write = (path: string, text: string): void => {
					const file = resolve(out, path.replace(/^\//, ""));
					mkdirSync(dirname(file), { recursive: true });
					writeFileSync(file, text);
				};
				const description = site.description
					? `<meta name="description" content="${escapeAttribute(site.description)}" />`
					: "";
				for (const page of await renderPages(site)) {
					// Tells a program where the page is as Markdown, and where the index of pages is.
					const links = [
						description,
						page.markdown
							? `<link rel="alternate" type="text/markdown" href="${escapeAttribute(page.markdown.path)}" />`
							: "",
						`<link rel="describedby" type="text/markdown" href="/llms.txt" />`,
					].join("");
					write(
						fileFor(page.path),
						shell
							.replace(TITLE, () => `<title>${escapeText(page.title)}</title>`)
							.replace("</head>", () => `${links}</head>`)
							.replace(PLACE, () => `<diso-docs>${page.html}</diso-docs>`),
					);
					if (page.markdown) write(page.markdown.path, page.markdown.text);
				}
				write("llms.txt", renderIndex(site));
				write("search.json", JSON.stringify(await renderSearch(site)));
			} finally {
				rmSync(made, { recursive: true, force: true });
			}
		},
	};
}
