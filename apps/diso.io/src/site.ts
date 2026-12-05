import type { Site } from "@diso.io/doc";

import bark from "../../../packages/bark/README.md";
import doc from "../../../packages/doc/README.md";
import groutchoCore from "../../../packages/groutcho/core/README.md";
import groutcho from "../../../packages/groutcho/hype/README.md";
import groutchoLit from "../../../packages/groutcho/lit/README.md";
import groutchoReact from "../../../packages/groutcho/react/README.md";
import routing from "../../../packages/groutcho/README.md";
import hype from "../../../packages/hype/README.md";
import home from "./home.md";

const site: Site = {
	title: "diso",
	description:
		"Libraries for building web apps under the @diso.io scope: hype (signals, templates and custom elements), groutcho (routing), bark (logs, timing and errors) and doc (docs sites).",
	links: [{ label: "GitHub", href: "https://github.com/Hello10/diso" }],
	pages: [
		{ path: "/", ...home },
		{ path: "/hype", group: "Packages", ...hype },
		{ path: "/groutcho/hype", group: "Packages", ...groutcho },
		{ path: "/groutcho/core", group: "Packages", ...groutchoCore },
		{ path: "/groutcho/lit", group: "Packages", ...groutchoLit },
		{ path: "/groutcho/react", group: "Packages", ...groutchoReact },
		{ path: "/bark", group: "Packages", ...bark },
		{ path: "/doc", group: "Packages", ...doc },
		{ path: "/groutcho", group: "Guides", ...routing, title: "Routing" },
	],
};

export default site;
