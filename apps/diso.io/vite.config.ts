import { relative, resolve } from "node:path";

import docs from "@diso.io/doc/vite";
import { diagram } from "@hello10/diagrams";
import { defineConfig } from "vite-plus";

const repo = resolve(import.meta.dirname, "../..");
const packages = resolve(repo, "packages");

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
	if (within === "" || within.startsWith("..") || /\.\w+$/.test(within)) {
		return `https://github.com/Hello10/diso/blob/main/${relative(repo, resolve(file, "..", path))}${end}`;
	}
	return `/${within}${end}`;
}

export default defineConfig({
	server: { port: 5173, strictPort: true },
	plugins: [docs({ site: "src/site.ts", blocks: { dgrm: diagram }, link })],
});
