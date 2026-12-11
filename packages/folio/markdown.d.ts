/** A Markdown file imported as a project: what the `@diso.io/folio/vite` plugin makes of it. */
declare module "*.md" {
	import type { Project } from "@diso.io/folio";

	const project: Required<Pick<Project, "title" | "load">>;
	export default project;
}
