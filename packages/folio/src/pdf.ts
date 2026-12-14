import {
	createReadStream,
	existsSync,
	readFileSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join, normalize, resolve } from "node:path";

import { LETTER_LANDSCAPE, PRINT, type Sheet } from "./portfolio";

export interface PdfOptions {
	/** The built site: the folder holding `print.html`. Give this or `url`. */
	dir?: string;
	/** A running site to print from instead, such as the dev server: its origin. */
	url?: string;
	/** Where on the site the portfolio is served, such as `/work`. The root unless given. */
	base?: string;
	/** Where to write the PDF. */
	out: string;
	/** The printed sheet. Landscape US Letter unless given. */
	sheet?: Sheet;
	/** Fail when the PDF has more pages than this. */
	maxPages?: number;
	/** Fail when the PDF is larger than this many bytes. */
	maxBytes?: number;
	/**
	 * The browser to print with. Unless given, the `FOLIO_CHROME` environment
	 * variable's path, then Playwright's own Chromium, then Google Chrome.
	 */
	executablePath?: string;
}

/** What was printed. */
export interface Printed {
	file: string;
	pages: number;
	bytes: number;
}

const TYPES: Record<string, string> = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript",
	".css": "text/css",
	".json": "application/json",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".webp": "image/webp",
	".avif": "image/avif",
	".gif": "image/gif",
	".mp4": "video/mp4",
	".webm": "video/webm",
	".woff2": "font/woff2",
	".woff": "font/woff",
};

/** Serves a built site the way its host does: `/guide` from `guide.html`. */
function serve(dir: string, base = ""): Promise<Server> {
	const server = createServer((request, response) => {
		const asked = decodeURIComponent((request.url ?? "/").split("?")[0] ?? "/");
		// The folder holds the portfolio, which the site serves under its base.
		const path = asked.startsWith(base)
			? asked.slice(base.length) || "/"
			: asked;
		const tries =
			path === "/"
				? ["index.html"]
				: [path, `${path}.html`, join(path, "index.html")];
		for (const each of tries) {
			const file = resolve(dir, normalize(each).replace(/^\/+/, ""));
			if (!file.startsWith(resolve(dir))) break;
			if (existsSync(file) && statSync(file).isFile()) {
				response.setHeader(
					"Content-Type",
					TYPES[extname(file)] ?? "application/octet-stream",
				);
				createReadStream(file).pipe(response);
				return;
			}
		}
		response.statusCode = 404;
		response.end("Not found");
	});
	return new Promise((done) =>
		server.listen(0, "127.0.0.1", () => done(server)),
	);
}

/** The number of pages in a PDF, counted from its page objects. */
export const countPages = (pdf: Buffer): number =>
	pdf.toString("latin1").match(/\/Type\s*\/Page(?![a-z])/g)?.length ?? 0;

/**
 * Prints a built portfolio's `/print` page to a PDF, one sheet a page, with
 * what the browser draws: the same markup and styles as the site. Needs
 * `playwright-core`, and a Chromium or Google Chrome to print with.
 */
export async function printPdf(options: PdfOptions): Promise<Printed> {
	const { chromium } = await import("playwright-core");
	const sheet = options.sheet ?? LETTER_LANDSCAPE;
	const paths = [options.executablePath, process.env.FOLIO_CHROME].filter(
		(path): path is string => Boolean(path),
	);
	const attempts = [
		...paths.map((executablePath) => () => chromium.launch({ executablePath })),
		() => chromium.launch(),
		() => chromium.launch({ channel: "chrome" }),
	];
	let browser;
	let failure: unknown;
	for (const attempt of attempts) {
		try {
			browser = await attempt();
			break;
		} catch (error) {
			failure = error;
		}
	}
	if (!browser) {
		throw new Error(
			`folio: found no browser to print the PDF with. Install Google Chrome, run \`npx playwright install chromium\`, or set FOLIO_CHROME to a Chromium's path. (${String(failure)})`,
		);
	}
	if (!options.dir && !options.url) {
		await browser.close();
		throw new Error(
			"folio: printPdf needs the built site's `dir` or a running site's `url`",
		);
	}
	const base = (options.base ?? "").replace(/\/+$/, "");
	const server = options.dir ? await serve(options.dir, base) : undefined;
	try {
		const origin = server
			? `http://127.0.0.1:${(server.address() as AddressInfo).port}`
			: (options.url as string).replace(/\/$/, "");
		const page = await browser.newPage();
		await page.emulateMedia({ media: "print" });
		await page.goto(`${origin}${base}${PRINT}`, { waitUntil: "networkidle" });
		// A site not yet built draws its sheets in the page: wait for them.
		await page.waitForSelector(".folio-sheet");
		await page.evaluate(async () => {
			await document.fonts.ready;
			await Promise.all(
				[...document.images].map((image) =>
					image.complete
						? Promise.resolve()
						: new Promise((done) =>
								image.addEventListener("load", done, { once: true }),
							),
				),
			);
		});
		const pdf = await page.pdf({
			width: sheet.width,
			height: sheet.height,
			printBackground: true,
			preferCSSPageSize: true,
			margin: { top: "0", right: "0", bottom: "0", left: "0" },
		});
		writeFileSync(options.out, pdf);
	} finally {
		await browser.close();
		server?.close();
	}
	const written = readFileSync(options.out);
	const printed = {
		file: options.out,
		pages: countPages(written),
		bytes: written.length,
	};
	const over: string[] = [];
	if (options.maxPages !== undefined && printed.pages > options.maxPages) {
		over.push(`${printed.pages} pages, over the ${options.maxPages} allowed`);
	}
	if (options.maxBytes !== undefined && printed.bytes > options.maxBytes) {
		over.push(
			`${(printed.bytes / 1e6).toFixed(1)}MB, over the ${(options.maxBytes / 1e6).toFixed(1)}MB allowed`,
		);
	}
	if (over.length > 0)
		throw new Error(`folio: the PDF is ${over.join(" and ")}`);
	return printed;
}
