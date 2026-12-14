# diso

Distributed social tools for a federated web: art, music, and personal sites.

diso is five pieces. Each one does a single job and is used on its own, and
each has its own guide and reference here.

| Piece | What it does |
| --- | --- |
| [hype](../../../packages/hype/README.md) | Draws the page: signals, `html` templates and custom elements, in the browser or written to a string |
| [groutcho](../../../packages/groutcho/README.md) | Routing: which page an address shows, and moving between pages |
| [bark](../../../packages/bark/README.md) | Logs, timing and errors as records that can be traced to one request |
| [doc](../../../packages/doc/README.md) | Docs sites like this one |
| [folio](../../../packages/folio/README.md) | Portfolio sites: projects drawn as sheets, shown as an app and printed as a PDF from the same source |

## How they work together

An arrow reads "is built on".

```dgrm
flowchart
  doc["doc<br>docs sites"]@{ at: 0,0, width: 2 }
  hype["hype<br>draws the page"]@{ at: 0,1 }
  groutcho["groutcho<br>routing"]@{ at: 1,1 }
  bark["bark<br>logs, called from anywhere"]@{ at: 2,1 }
  folio["folio<br>portfolio sites"]@{ at: 0,2, width: 2 }
  doc --> hype
  doc --> groutcho
  folio --> hype
  folio --> groutcho
  style bark stroke-dasharray:6 4
```

- **hype** depends on nothing. It is where an app's pages and elements are
  written.
- **groutcho** is a router with no DOM in it,
  [groutcho-core](../../../packages/groutcho/core/README.md), and a thin layer
  that fits it to what draws the page. [For hype](../../../packages/groutcho/hype/README.md)
  the route is a signal and the outlet and links are hype elements. There are
  layers [for Lit](../../../packages/groutcho/lit/README.md) and
  [for React](../../../packages/groutcho/react/README.md) too, so groutcho
  routes an app that uses no other part of diso.
- **bark** depends on nothing and is called from anywhere: in the browser, in
  a Worker, in Node. It does not know about the others.
- **doc** is built from the others: a docs site is a hype app, routed by
  groutcho. This site is one.
- **folio** is built the same way: a portfolio is a hype app, routed by
  groutcho, whose pages are also printed as a PDF when the site is built.

They are published under the `@diso.io` scope on npm.
