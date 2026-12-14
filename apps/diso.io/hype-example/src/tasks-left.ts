import { define, html } from "@diso.io/hype";

import { left } from "./tasks";

// No styles, so it draws directly inside itself and looks like the text
// around it.
define("tasks-left", () => html`<strong>${() => left.value}</strong>`);
