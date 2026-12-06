import { html, onMount, signal, svg } from "@diso.io/hype";

import { THEME_KEY } from "./site";

/** Each theme: its name, what a reader is told it is, and its icon's shapes. */
const THEMES = [
	[
		"system",
		"Follow this device",
		svg`<rect x="2.5" y="3.5" width="15" height="10" rx="1.5" />
			<path d="M7 17h6M10 13.5V17" />`,
	],
	[
		"light",
		"Light",
		svg`<circle cx="10" cy="10" r="3.25" />
			<path
				d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"
			/>`,
	],
	[
		"dark",
		"Dark",
		svg`<path d="M16.5 11.5A7 7 0 0 1 8.5 3.5a7 7 0 1 0 8 8Z" />`,
	],
] as const;

type Theme = (typeof THEMES)[number][0];

const isTheme = (value: unknown): value is Theme =>
	THEMES.some(([theme]) => theme === value);

/** What the reader chose before, or `system` when they chose nothing. */
function chosen(): Theme {
	try {
		const saved = window.localStorage.getItem(THEME_KEY);
		return isTheme(saved) ? saved : "system";
	} catch {
		// Storage can be turned off. The choice then lasts for the visit.
		return "system";
	}
}

/** Show the site in a theme, and keep the choice for the next visit. `system` follows the reader's device. */
function choose(theme: Theme): void {
	const root = document.documentElement;
	if (theme === "system") delete root.dataset.theme;
	else root.dataset.theme = theme;
	try {
		if (theme === "system") window.localStorage.removeItem(THEME_KEY);
		else window.localStorage.setItem(THEME_KEY, theme);
	} catch {
		// As above.
	}
}

/**
 * The header's choice of theme: the reader's device setting, light, or dark.
 * It starts as the device's setting. Call it inside the site's element.
 */
export function theme(): unknown {
	const now = signal<Theme>("system");
	onMount(() => {
		now.value = chosen();
	});
	return html`<div class="docs-theme" role="group" aria-label="Theme">
		${THEMES.map(
			([value, label, icon]) =>
				html`<button
					type="button"
					title=${label}
					aria-label=${label}
					aria-pressed=${() => String(now.value === value)}
					@click=${() => {
						now.value = value;
						choose(value);
					}}
				>
					<svg viewBox="0 0 20 20" aria-hidden="true">${icon}</svg>
				</button>`,
		)}
	</div>`;
}
