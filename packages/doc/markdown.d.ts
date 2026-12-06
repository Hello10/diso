/** A Markdown file imported as a page: what the `@diso.io/doc/vite` plugin makes of it. */
declare module "*.md" {
	import type { Page } from "@diso.io/doc";

	const page: Required<Pick<Page, "title" | "markdown" | "load">>;
	export default page;
}

declare module "*?reference" {
	import type { Page } from "@diso.io/doc";
	const page: Required<Pick<Page, "title" | "markdown" | "load">>;
	export default page;
}
