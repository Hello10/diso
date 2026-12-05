import {
	computed,
	html,
	nothing,
	onCleanup,
	onMount,
	signal,
} from "@diso.io/hype";

import { SEARCH_INDEX, type SearchEntry } from "./site";

/** How many results are shown. */
const SHOWN = 8;
/** How much of an entry's text a result shows. */
const SNIPPET = 120;

/** One result: an entry, and the part of its text that has what was searched for. */
export interface Result extends SearchEntry {
	snippet: string;
}

function snippet(text: string, at: number): string {
	const from = Math.max(0, at - SNIPPET / 3);
	const cut = text.slice(from, from + SNIPPET);
	return `${from > 0 ? "…" : ""}${cut}${from + SNIPPET < text.length ? "…" : ""}`;
}

/**
 * The entries that have every word searched for, best first. A word in a
 * heading counts for more than one in a page's title, and that for more than
 * one in the text.
 */
export function find(entries: SearchEntry[], query: string): Result[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0) return [];
	const scored: Array<{ result: Result; score: number }> = [];
	for (const entry of entries) {
		const page = entry.page.toLowerCase();
		const heading = entry.heading.toLowerCase();
		const text = entry.text.toLowerCase();
		let score = 0;
		for (const word of words) {
			const inHeading = heading.includes(word);
			// The start of a page stands for the page, so its title counts as its heading.
			const inPage = page.includes(word);
			const inText = text.includes(word);
			if (!inHeading && !inPage && !inText) {
				score = 0;
				break;
			}
			score +=
				(inHeading ? 5 : 0) +
				(inPage ? (entry.heading ? 2 : 6) : 0) +
				(inText ? 1 : 0);
		}
		if (score === 0) continue;
		const at = Math.max(0, text.indexOf(words[0] as string));
		scored.push({
			result: { ...entry, snippet: snippet(entry.text, at) },
			score,
		});
	}
	return scored
		.sort((a, b) => b.score - a.score)
		.slice(0, SHOWN)
		.map(({ result }) => result);
}

/**
 * The search box and its results. The index is fetched the first time the box
 * is used, so a visitor who never searches never downloads it. `/` goes to the
 * box, Enter to the first result, and Escape clears it.
 */
export function search(host: HTMLElement): unknown {
	const query = signal("");
	const entries = signal<SearchEntry[] | null>(null);
	const failed = signal(false);
	let asked = false;

	const load = (): void => {
		if (asked) return;
		asked = true;
		failed.value = false;
		fetch(SEARCH_INDEX)
			.then((response) => {
				if (!response.ok) throw new Error(String(response.status));
				return response.json() as Promise<SearchEntry[]>;
			})
			.then((found) => {
				entries.value = found;
			})
			.catch(() => {
				failed.value = true;
				asked = false;
			});
	};
	const results = computed(() =>
		entries.value ? find(entries.value, query.value) : [],
	);
	const clear = (): void => {
		query.value = "";
	};

	const onInput = (event: Event): void => {
		query.value = (event.currentTarget as HTMLInputElement).value;
		load();
	};
	const onKey = (event: KeyboardEvent): void => {
		const input = event.currentTarget as HTMLInputElement;
		if (event.key === "Escape") {
			clear();
			input.blur();
		} else if (event.key === "Enter") {
			host.querySelector<HTMLElement>(".docs-results a")?.click();
		}
	};
	onMount(() => {
		const onSlash = (event: KeyboardEvent): void => {
			if (event.key !== "/" || event.metaKey || event.ctrlKey || event.altKey) {
				return;
			}
			const typing = (event.target as Element | null)?.closest(
				"input, textarea, select, [contenteditable]",
			);
			if (typing) return;
			event.preventDefault();
			host.querySelector<HTMLInputElement>(".docs-search input")?.focus();
		};
		window.addEventListener("keydown", onSlash);
		onCleanup(() => window.removeEventListener("keydown", onSlash));
	});

	const says = (message: string): unknown =>
		html`<p class="docs-results" role="status">${message}</p>`;

	return html`
		<div class="docs-search">
			<input
				type="search"
				placeholder="Search"
				aria-label="Search"
				.value=${() => query.value}
				@focus=${load}
				@input=${onInput}
				@keydown=${onKey}
			/>
			${() => {
				if (!query.value.trim()) return nothing;
				if (failed.value) return says("Search is not available.");
				if (!entries.value) return says("Loading index…");
				if (results.value.length === 0) return says("No results.");
				return html`<ul class="docs-results" @click=${clear}>
					${results.value.map(
						(result) =>
							html`<li>
								<a href=${`${result.path}${result.id ? `#${result.id}` : ""}`}>
									<strong>${result.page}</strong>
									${result.heading ? html`<span>${result.heading}</span>` : nothing}
									<small>${result.snippet}</small>
								</a>
							</li>`,
					)}
				</ul>`;
			}}
		</div>
	`;
}
