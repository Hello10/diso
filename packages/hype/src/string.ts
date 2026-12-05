import {
	camel,
	type Definition,
	definitions,
	fromAttribute,
	makeProps,
} from "./define";
import { createScope, type Signal } from "./signals";
import {
	attributeValue,
	compile,
	isTemplate,
	own,
	type Part,
	type Tag,
	type Template,
	text,
} from "./template";

const ESCAPES: Record<string, string> = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	'"': "&quot;",
};
const escape = (value: unknown): string =>
	text(value).replace(/[&<>"]/g, (char) => ESCAPES[char] as string);

/** A value on a tag as it is now: a function is called for what it returns. */
const read = (value: unknown): unknown =>
	typeof value === "function" ? (value as () => unknown)() : value;

function markup(value: unknown): string {
	// Content may be a function that returns a function, as the page renderer allows.
	let now = value;
	while (typeof now === "function") now = (now as () => unknown)();
	if (now == null || now === false) return "";
	if (Array.isArray(now)) return now.map(markup).join("");
	if (!isTemplate(now)) return escape(now);
	return templateMarkup(now);
}

function partMarkup(part: Part, values: unknown[]): string {
	if (part.kind === "node") return markup(values[part.at]);
	// Listeners and properties exist only in the page.
	if (part.kind === "event" || part.kind === "prop") return "";
	if (part.kind === "bool") return read(values[part.at]) ? part.name : "";
	const value = attributeValue(part.strings, own(part, values).map(read));
	if (value == null) return "";
	return `${part.name}="${escape(value)}"`;
}

/** The props a custom element would have in the page, from what is written on its tag. */
function tagProps(
	tag: Tag,
	parts: Part[],
	values: unknown[],
	{ defaults }: Definition,
): Record<string, Signal<unknown>> {
	const props = makeProps(defaults);
	const setAttribute = (name: string, value: string | null): void => {
		const prop = props[camel(name)];
		if (prop) prop.value = fromAttribute(value, defaults[camel(name)]);
	};
	for (const [name, value] of Object.entries(tag.attrs)) {
		setAttribute(name, value);
	}
	for (const index of tag.parts) {
		const part = parts[index] as Part;
		if (part.kind === "event" || part.kind === "node") continue;
		if (part.kind === "prop") {
			const prop = props[part.name];
			if (prop) prop.value = read(values[part.at]);
		} else if (part.kind === "bool") {
			setAttribute(part.name, read(values[part.at]) ? "" : null);
		} else {
			const value = attributeValue(part.strings, own(part, values).map(read));
			setAttribute(part.name, value == null ? null : text(value));
		}
	}
	return props;
}

function templateMarkup(template: Template): string {
	const { tokens, parts } = compile(template.strings);
	let out = "";
	/** The element whose written content is being left out, because it draws its own. */
	let replacing: Tag | null = null;
	for (const token of tokens) {
		if (replacing) {
			if (
				typeof token === "object" &&
				"close" in token &&
				token.close === replacing
			) {
				replacing = null;
			}
			continue;
		}
		if (typeof token === "string") {
			out += token;
		} else if ("part" in token) {
			out += partMarkup(parts[token.part] as Part, template.values);
		} else if ("open" in token) {
			const definition = definitions.get(token.open.name);
			if (!definition) continue;
			const props = tagProps(token.open, parts, template.values, definition);
			const drawn = markup(definition.setup(props, undefined as never));
			if (definition.shadow) {
				const style = definition.styles
					? `<style>${definition.styles}</style>`
					: "";
				out += `<template shadowrootmode="open">${style}${drawn}</template>`;
			} else {
				out += drawn;
				replacing = token.open;
			}
		}
	}
	return out;
}

/**
 * A value as markup, with every defined element's own content written inside
 * it. Needs no DOM. When the page loads, each element draws over what was
 * written for it.
 */
export function renderToString(value: unknown): string {
	let out = "";
	// Effects and computed values made while rendering stop when it is done.
	createScope(
		() => {
			out = markup(value);
		},
		false,
		null,
	).stop();
	return out;
}
