import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { build, type Plugin, type ResolvedConfig } from "vite";

import { printPdf } from "./pdf";
import { addressOf, baseOf, pdfOf, type Portfolio, sheetOf } from "./portfolio";
import type { RenderedPage } from "./render";

export { countPages, printPdf, type PdfOptions, type Printed } from "./pdf";

export interface Options {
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
 * A portfolio in a Vite project. The build writes every page as an HTML file with its content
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
		resolveId(source) {
			return source === WRITER ? `\0${WRITER}` : null;
		},
		load(id) {
			if (id !== `\0${WRITER}`) return null;
			const portfolio = JSON.stringify(resolve(config.root, options.portfolio));
			return [
				`export { renderPages } from "@diso.io/folio";`,
				`export { default as portfolio } from ${portfolio};`,
			].join("\n");
		},
		configureServer(server) {
			// While developing there is no built PDF, so it is printed when asked
			// for, from the pages the dev server is showing.
			server.middlewares.use((request, response, next) => {
				const path = (request.url ?? "").split("?")[0] ?? "";
				if (!path.endsWith(".pdf") || options.pdf === false) return next();
				server
					.ssrLoadModule(WRITER)
					.then(async (loaded) => {
						const { portfolio } = loaded as Writer;
						if (path !== addressOf(portfolio, `/${pdfOf(portfolio)}`)) {
							return next();
						}
						const address = server.httpServer?.address() as AddressInfo | null;
						if (!address) return next();
						const host =
							address.family === "IPv6"
								? `[${address.address}]`
								: address.address;
						const out = resolve(config.root, "node_modules/.diso-folio.pdf");
						mkdirSync(dirname(out), { recursive: true });
						try {
							await printPdf({
								url: `http://${host}:${address.port}`,
								base: baseOf(portfolio),
								out,
								sheet: sheetOf(portfolio),
								...(options.pdf && options.pdf.executablePath
									? { executablePath: options.pdf.executablePath }
									: {}),
							});
						} catch (error) {
							response.statusCode = 500;
							response.setHeader("Content-Type", "text/plain; charset=utf-8");
							response.end(
								error instanceof Error ? error.message : String(error),
							);
							return;
						}
						response.setHeader("Content-Type", "application/pdf");
						response.end(readFileSync(out));
					})
					.catch(next);
			});
		},
		async closeBundle() {
			if (config.command !== "build" || config.build.ssr) return;
			// The portfolio is built a second time as one module for Node, so the
			// files it names are the ones the first build made.
			const made = resolve(config.root, config.build.outDir, ".diso-folio");
			await build({
				root: config.root,
				// The base may have been given on the command line, not in the file.
				base: config.base,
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
				base: baseOf(portfolio),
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
