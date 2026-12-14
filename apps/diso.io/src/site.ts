import type { Link, Site } from "@diso.io/doc";

import bark from "../../../packages/bark/README.md";
import barkReference from "../../../packages/bark/src/index.ts?reference";
import doc from "../../../packages/doc/README.md";
import docReference from "../../../packages/doc/src/index.ts?reference";
import folio from "../../../packages/folio/README.md";
import folioReference from "../../../packages/folio/src/index.ts?reference";
import groutchoCore from "../../../packages/groutcho/core/README.md";
import groutchoCoreReference from "../../../packages/groutcho/core/src/index.ts?reference";
import groutcho from "../../../packages/groutcho/hype/README.md";
import groutchoReference from "../../../packages/groutcho/hype/src/index.ts?reference";
import groutchoLit from "../../../packages/groutcho/lit/README.md";
import groutchoLitReference from "../../../packages/groutcho/lit/src/index.ts?reference";
import groutchoReact from "../../../packages/groutcho/react/README.md";
import groutchoReactReference from "../../../packages/groutcho/react/src/index.ts?reference";
import routing from "../../../packages/groutcho/README.md";
import hype from "../../../packages/hype/README.md";
import hypeReference from "../../../packages/hype/src/index.ts?reference";
import folioExample from "./folio-example.md";
import home from "./home.md";
import hypeExample from "./hype-example.md";
import hello10 from "./images/hello10.png";

/** A package's name, linked to its page on npm. */
const npm = (name: string): Link => ({
	label: name,
	href: `https://www.npmjs.com/package/${name}`,
});

const site: Site = {
	title: "@diso.io",
	description:
		"Libraries for building web apps under the @diso.io scope: hype (signals, templates and custom elements), groutcho (routing), bark (logs, timing and errors), doc (docs sites) and folio (portfolio sites printed to PDF).",
	// Who makes diso, linked back to.
	logo: {
		src: hello10,
		alt: "Hello10",
		href: "https://hello10.com/code",
		invert: true,
	},
	links: [
		{ label: "npm", href: "https://www.npmjs.com/org/diso.io" },
		{ label: "GitHub", href: "https://github.com/Hello10/diso" },
	],
	// A group for each piece of diso. Every group has the same shape, at any
	// depth: its guide first, its reference last of its pages, then the groups
	// inside it, with what most readers need first.
	pages: [
		{ path: "/", ...home, title: "Introduction" },
		{
			title: "hype",
			link: npm("@diso.io/hype"),
			pages: [
				{ path: "/hype", ...hype, title: "Guide" },
				{ path: "/hype/example", ...hypeExample, title: "Example" },
				{ path: "/hype/reference", ...hypeReference, title: "Reference" },
			],
		},
		{
			title: "groutcho",
			link: npm("@diso.io/groutcho"),
			pages: [
				{ path: "/groutcho/hype", ...groutcho, title: "Guide" },
				{ path: "/groutcho", ...routing, title: "Concepts" },
				{
					path: "/groutcho/hype/reference",
					...groutchoReference,
					title: "Reference",
				},
				{
					title: "Other frameworks",
					pages: [
						{
							title: "React",
							link: npm("@diso.io/groutcho-react"),
							pages: [
								{ path: "/groutcho/react", ...groutchoReact, title: "Guide" },
								{
									path: "/groutcho/react/reference",
									...groutchoReactReference,
									title: "Reference",
								},
							],
						},
						{
							title: "Lit",
							link: npm("@diso.io/groutcho-lit"),
							pages: [
								{ path: "/groutcho/lit", ...groutchoLit, title: "Guide" },
								{
									path: "/groutcho/lit/reference",
									...groutchoLitReference,
									title: "Reference",
								},
							],
						},
					],
				},
				{
					title: "Core",
					link: npm("@diso.io/groutcho-core"),
					pages: [
						{ path: "/groutcho/core", ...groutchoCore, title: "Guide" },
						{
							path: "/groutcho/core/reference",
							...groutchoCoreReference,
							title: "Reference",
						},
					],
				},
			],
		},
		{
			title: "bark",
			link: npm("@diso.io/bark"),
			pages: [
				{ path: "/bark", ...bark, title: "Guide" },
				{ path: "/bark/reference", ...barkReference, title: "Reference" },
			],
		},
		{
			title: "doc",
			link: npm("@diso.io/doc"),
			pages: [
				{ path: "/doc", ...doc, title: "Guide" },
				{ path: "/doc/reference", ...docReference, title: "Reference" },
			],
		},
		{
			title: "folio",
			link: npm("@diso.io/folio"),
			pages: [
				{ path: "/folio", ...folio, title: "Guide" },
				{ path: "/folio/example", ...folioExample, title: "Example" },
				{ path: "/folio/reference", ...folioReference, title: "Reference" },
			],
		},
	],
};

export default site;
