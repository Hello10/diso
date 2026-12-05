# diso

Distributed social tools for a federated web: art, music, and personal sites.

The libraries live under the `@diso.io` scope on npm. Each one stands alone, with
no dependencies beyond the others here.

| Package | What it is |
| --- | --- |
| [`@diso.io/hype`](../../../packages/hype/README.md) | Signals, `html` templates and custom elements, drawn in the page or written to a string |
| [`@diso.io/groutcho`](../../../packages/groutcho/hype/README.md) | Routing for hype: the router as signals, with outlet and link elements |
| [`@diso.io/groutcho-core`](../../../packages/groutcho/core/README.md) | The router itself, on the web-standard `URLPattern`, with no DOM |
| [`@diso.io/groutcho-lit`](../../../packages/groutcho/lit/README.md) | The router for Lit |
| [`@diso.io/groutcho-react`](../../../packages/groutcho/react/README.md) | The router for React |
| [`@diso.io/bark`](../../../packages/bark/README.md) | Logs, timing and errors as correlated records |
| [`@diso.io/doc`](../../../packages/doc/README.md) | Docs sites like this one |

This site is built with `@diso.io/doc`: every page is the package's own README.
