import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { build, type Plugin, type ResolvedConfig } from "vite";

import {
	CONTENT,
	compileProject,
	compileSheets,
	type MarkdownOptions,
} from "./markdown";
import { printPdf } from "./pdf";
import { pdfOf, type Portfolio, sheetOf } from "./portfolio";
import type { RenderedPage } from "./render";

export { sheets } from "./markdown";
export { countPages, printPdf, type PdfOptions, type Printed } from "./pdf";

export interface Options extends MarkdownOptions {
	/** The module whose default export is the portfolio, from the project root. */
	portfolio: string;
	/**
	 * How the build prints the PDF, or `false` to leave it out. The build fails
	 * when the PDF has more pages or bytes than allowed here.
	 */
	pdf?:
		| false
		| {
				maxPages?: number;
				maxBytes?: number;
				/** The browser to print with; see `printPdf`. */
				executablePath?: string;
		  };
}

/** The module the build makes to write the pages: the portfolio, and what writes it. */
const WRITER = "virtual:diso-folio";

interface Writer {
	renderPages: (portfolio: Portfolio) => Promise<RenderedPage[]>;
	portfolio: Portfolio;
}

const PLACE = /<diso-folio>\s*<\/diso-folio>/;
const TITLE = /<title>[^<]*<\/title>/;

const escapeText = (text: string): string =>
	text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** The file a page is served from: `/` is `index.html`, `/work` is `work.html`. */
const fileFor = (path: string): string =>
	path === "/" ? "index.html" : `${path.replace(/^\/|\/$/g, "")}.html`;

/**
 * A portfolio in a Vite project. A Markdown file can be imported as a
 * project, and the build writes every page as an HTML file with its content
 * in it, then prints the whole portfolio as a PDF from the same markup.
 *
 * ```ts
 * import folio from "@diso.io/folio/vite";
 *
 * export default defineConfig({ plugins: [folio({ portfolio: "src/portfolio.ts" })] });
 * ```
 */
export default function folio(options: Options): Plugin {
	let config: ResolvedConfig;
	return {
		name: "diso:folio",
		configResolved(resolved) {
			config = resolved;
		},
		async resolveId(source, importer) {
			if (source === WRITER) return `\0${WRITER}`;
			// A Markdown file can be anywhere, so what its module imports is found from the project.
			const markdown =
				importer?.endsWith(".md") || importer?.endsWith(`.md${CONTENT}`);
			if (source !== "@diso.io/hype" || !markdown) return null;
			return this.resolve(source, resolve(config.root, "index.html"), {
				skipSelf: true,
			});
		},
		load(id) {
			if (id !== `\0${WRITER}`) return null;
			const portfolio = JSON.stringify(resolve(config.root, options.portfolio));
			return [
				`export { renderPages } from "@diso.io/folio";`,
				`export { default as portfolio } from ${portfolio};`,
			].join("\n");
		},
		transform(code, id) {
			if (id.endsWith(".md")) {
				return { code: compileProject(code, id, options), map: null };
			}
			if (!id.endsWith(`.md${CONTENT}`)) return null;
			return {
				code: compileSheets(code, id.slice(0, -CONTENT.length), options),
				map: null,
			};
		},
		async closeBundle() {
			if (config.command !== "build" || config.build.ssr) return;
			// The portfolio is built a second time as one module for Node, so the
			// files it names are the ones the first build made.
			const made = resolve(config.root, "node_modules/.diso-folio");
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
						output: { entryFileNames: "portfolio.js" },
					},
				},
			});
			const out = resolve(config.root, config.build.outDir);
			let portfolio: Portfolio;
			try {
				const writer = (await import(
					`${pathToFileURL(resolve(made, "portfolio.js")).href}?${Date.now()}`
				)) as Writer;
				portfolio = writer.portfolio;
				const shell = readFileSync(resolve(out, "index.html"), "utf8");
				if (!PLACE.test(shell)) {
					throw new Error(
						"folio: index.html has no empty <diso-folio></diso-folio> to write the pages into",
					);
				}
				for (const page of await writer.renderPages(portfolio)) {
					const file = resolve(out, fileFor(page.path));
					mkdirSync(dirname(file), { recursive: true });
					writeFileSync(
						file,
						shell
							.replace(TITLE, () => `<title>${escapeText(page.title)}</title>`)
							.replace(PLACE, () => `<diso-folio>${page.html}</diso-folio>`),
					);
				}
			} finally {
				rmSync(made, { recursive: true, force: true });
			}
			if (options.pdf === false) return;
			const printed = await printPdf({
				dir: out,
				out: resolve(out, pdfOf(portfolio)),
				sheet: sheetOf(portfolio),
				...options.pdf,
			});
			config.logger.info(
				`folio: printed ${pdfOf(portfolio)}, ${printed.pages} pages, ${(printed.bytes / 1e6).toFixed(1)}MB`,
			);
		},
	};
}
