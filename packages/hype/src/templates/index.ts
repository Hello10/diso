/**
 * HTML written as a tagged template, with values in it. A value that is a
 * function is live: only its place in the page is updated when a signal it
 * reads changes.
 */

/** What `html` and `svg` return: the literal text of a template and the values between it. */
export interface Template {
	strings: TemplateStringsArray;
	values: unknown[];
	kind: "html" | "svg";
}

/** A template of HTML. A value that is a function is called again whenever a signal it reads changes. */
export function html(
	strings: TemplateStringsArray,
	...values: unknown[]
): Template {
	return { strings, values, kind: "html" };
}

/** A template of SVG elements to place inside an `<svg>`. */
export function svg(
	strings: TemplateStringsArray,
	...values: unknown[]
): Template {
	return { strings, values, kind: "svg" };
}

/**
 * A string of HTML as a template: markup made elsewhere, such as a drawing or
 * a page written in Markdown. The string is placed as it is, so it must come
 * from a source that is trusted.
 */
export function raw(markup: string): Template {
	const strings = Object.assign([markup], { raw: [markup] });
	return {
		strings: strings as unknown as TemplateStringsArray,
		values: [],
		kind: "html",
	};
}

/** A value that draws nothing. */
export const nothing = null;

export function isTemplate(value: unknown): value is Template {
	return (
		typeof value === "object" &&
		value !== null &&
		"strings" in value &&
		"values" in value
	);
}

/** One place in a template that takes values. `at` is the index of its first value. */
export type Part =
	| { kind: "node"; at: number }
	/** An attribute. `strings` are the literal pieces of its value; a value goes between each pair. */
	| { kind: "attr"; name: string; at: number; strings: string[] }
	/** `?name`: an attribute that is present or absent. */
	| { kind: "bool"; name: string; at: number }
	/** `.name`: a property of the element. */
	| { kind: "prop"; name: string; at: number }
	/** `@name`: an event listener. */
	| { kind: "event"; name: string; at: number };

/** A custom element's opening tag, as written in a template. */
export interface Tag {
	name: string;
	/** Attributes written literally, with no values in them. */
	attrs: Record<string, string>;
	/** Indexes of the parts on this tag. */
	parts: number[];
}

/**
 * A template in order: literal text, the parts, and where each custom
 * element's content begins (`open`) and ends (`close`).
 */
export type Token = string | { part: number } | { open: Tag } | { close: Tag };

export interface Compiled {
	tokens: Token[];
	parts: Part[];
	/** The template as an element, made by the page renderer the first time it is drawn. */
	element?: HTMLTemplateElement;
}

const compiled = new WeakMap<TemplateStringsArray, Compiled>();

/** Elements whose content is text, where a value cannot be placed. */
const TEXT_ELEMENTS = new Set(["script", "style", "textarea", "title"]);

const SPACE = /\s/;
const NAME_START = /[a-zA-Z]/;

const ENTITIES: Record<string, string> = {
	amp: "&",
	lt: "<",
	gt: ">",
	quot: '"',
	apos: "'",
};
/** Text as written in markup, as the text it stands for: the five named references and the numbered ones. */
const decode = (text: string): string =>
	text.replace(
		/&(?:#(\d+)|#x([\da-f]+)|(amp|lt|gt|quot|apos));/gi,
		(_, decimal?: string, hex?: string, name?: string) => {
			if (decimal) return String.fromCodePoint(Number(decimal));
			if (hex) return String.fromCodePoint(Number.parseInt(hex, 16));
			return ENTITIES[(name as string).toLowerCase()] as string;
		},
	);

type State =
	| "text"
	| "comment"
	| "tag-name"
	| "in-tag"
	| "attr-name"
	| "after-name"
	| "before-value"
	| "value";

/**
 * Read a template's literal text once and work out what each value is: content,
 * or all or part of an attribute, a `?boolean`, a `.property` or an `@event`.
 * Both renderers draw from the result.
 */
export function compile(strings: TemplateStringsArray): Compiled {
	const cached = compiled.get(strings);
	if (cached) return cached;

	const tokens: Token[] = [];
	const parts: Part[] = [];
	const open: Tag[] = [];
	let out = "";
	let state: State = "text";
	/** The text element we are inside, if any. */
	let textElement = "";

	// The tag being read.
	let tagName = "";
	let closing = false;
	let attrs: Record<string, string> = {};
	let tagParts: number[] = [];
	/** Where in `tokens` the end of a custom element's content would go. */
	let closeAt = 0;

	// The attribute being read.
	let name = "";
	let nameAt = 0;
	let quote = "";
	let valueText = "";
	/** The literal pieces of the value so far, once it has a value in it. */
	let pieces: string[] | null = null;
	let valueAt = 0;

	const fail = (message: string, index: number): never => {
		const before = strings.slice(0, index + 1).join("${…}");
		throw new Error(`hype: ${message}, after: ${before.slice(-60)}`);
	};

	const flush = (): void => {
		if (out) tokens.push(out);
		out = "";
	};

	const endAttr = (index: number): void => {
		if (!pieces) {
			attrs[name] = decode(valueText);
			return;
		}
		pieces.push(valueText);
		// Leave the attribute out of the literal text: the renderers write it.
		out = out.slice(0, nameAt);
		flush();
		const prefix = name[0];
		if (prefix === "@" || prefix === "." || prefix === "?") {
			if (pieces.length !== 2 || pieces[0] !== "" || pieces[1] !== "") {
				fail(`${name} takes one value and nothing else`, index);
			}
			const kind = prefix === "@" ? "event" : prefix === "." ? "prop" : "bool";
			parts.push({ kind, name: name.slice(1), at: valueAt });
		} else {
			parts.push({ kind: "attr", name, at: valueAt, strings: pieces });
		}
		tagParts.push(parts.length - 1);
		tokens.push({ part: parts.length - 1 });
		pieces = null;
	};

	const endTag = (index: number): void => {
		out += ">";
		state = "text";
		const lower = tagName.toLowerCase();
		if (closing) {
			if (!lower.includes("-")) return;
			const tag = open.pop();
			if (tag?.name !== lower) {
				fail(
					tag ? `<${tag.name}> is never closed` : `</${lower}> closes nothing`,
					index,
				);
			}
			// Nothing has been added since the "<" of this tag, so this is where the content ends.
			tokens.splice(closeAt, 0, { close: tag as Tag });
			return;
		}
		if (TEXT_ELEMENTS.has(lower)) textElement = lower;
		if (lower.includes("-")) {
			const tag: Tag = { name: lower, attrs, parts: tagParts };
			flush();
			tokens.push({ open: tag });
			open.push(tag);
		}
	};

	strings.forEach((string, index) => {
		for (let i = 0; i < string.length; i++) {
			const char = string[i] as string;
			switch (state) {
				case "text": {
					if (char !== "<") {
						out += char;
						break;
					}
					if (textElement) {
						const end = `</${textElement}`;
						if (string.slice(i, i + end.length).toLowerCase() !== end) {
							out += char;
							break;
						}
						textElement = "";
					}
					const next = string[i + 1];
					if (string.startsWith("!--", i + 1)) {
						state = "comment";
						out += char;
					} else if (next === "/" || (next && NAME_START.test(next))) {
						closing = next === "/";
						if (closing) {
							flush();
							closeAt = tokens.length;
						}
						state = "tag-name";
						tagName = "";
						attrs = {};
						tagParts = [];
						out += char;
					} else if (next === undefined && index < strings.length - 1) {
						fail("a value cannot be a tag name", index);
					} else {
						out += char;
					}
					break;
				}
				case "comment":
					out += char;
					if (char === ">" && out.endsWith("-->")) state = "text";
					break;
				case "tag-name":
					if (char === ">") endTag(index);
					else if (SPACE.test(char)) {
						state = "in-tag";
						out += char;
					} else {
						if (char !== "/") tagName += char;
						out += char;
					}
					break;
				case "in-tag":
				case "after-name":
					if (char === ">") endTag(index);
					else if (char === "=" && state === "after-name") {
						delete attrs[name];
						state = "before-value";
						out += char;
					} else if (SPACE.test(char) || char === "/") {
						out += char;
					} else {
						state = "attr-name";
						name = char;
						nameAt = out.length;
						out += char;
					}
					break;
				case "attr-name":
					if (char === "=") {
						state = "before-value";
						out += char;
					} else if (char === ">") {
						attrs[name] = "";
						endTag(index);
					} else if (SPACE.test(char) || char === "/") {
						attrs[name] = "";
						state = "after-name";
						out += char;
					} else {
						name += char;
						out += char;
					}
					break;
				case "before-value":
					if (char === ">") {
						attrs[name] = "";
						endTag(index);
					} else if (SPACE.test(char)) {
						out += char;
					} else {
						state = "value";
						quote = char === '"' || char === "'" ? char : "";
						valueText = quote ? "" : char;
						out += char;
					}
					break;
				case "value":
					if (quote ? char === quote : SPACE.test(char) || char === ">") {
						const hadValues = pieces !== null;
						endAttr(index);
						state = "in-tag";
						if (char === ">") endTag(index);
						else if (!(hadValues && quote)) out += char;
					} else {
						valueText += char;
						out += char;
					}
					break;
			}
		}
		if (index === strings.length - 1) return;

		// A value goes here.
		switch (state) {
			case "text":
				if (textElement) {
					fail(
						`a value cannot go inside <${textElement}>; set a property such as .value or .textContent on it`,
						index,
					);
				}
				flush();
				parts.push({ kind: "node", at: index });
				tokens.push({ part: parts.length - 1 });
				break;
			case "before-value":
				state = "value";
				quote = "";
				valueText = "";
				pieces = [""];
				valueAt = index;
				break;
			case "value":
				if (!pieces) valueAt = index;
				pieces = [...(pieces ?? []), valueText];
				valueText = "";
				break;
			case "comment":
				fail("a value cannot go inside a comment", index);
				break;
			case "tag-name":
				fail("a value cannot be a tag name", index);
				break;
			default:
				fail(
					"a value in a tag must be the value of an attribute, as in name=${value}",
					index,
				);
		}
	});

	if (state !== "text")
		fail("the template ends inside a tag", strings.length - 1);
	if (open.length > 0) {
		fail(`<${open[0]?.name}> is never closed`, strings.length - 1);
	}
	flush();

	// Literal text that was cut where a closing tag began reads as one piece again.
	const joined: Token[] = [];
	for (const token of tokens) {
		const last = joined.at(-1);
		if (typeof token === "string" && typeof last === "string") {
			joined[joined.length - 1] = last + token;
		} else {
			joined.push(token);
		}
	}

	const result: Compiled = { tokens: joined, parts };
	compiled.set(strings, result);
	return result;
}

/** Text for the page from any value. */
export const text = (value: unknown): string =>
	typeof value === "string" ? value : String(value as number);

/** The values that belong to one part. */
export const own = (part: Part, values: unknown[]): unknown[] =>
	values.slice(
		part.at,
		part.at + (part.kind === "attr" ? part.strings.length - 1 : 1),
	);

/**
 * An attribute's value from its literal pieces and its own values. A lone value
 * is kept as it is, so `null` can mean "no attribute"; otherwise they are joined.
 */
export function attributeValue(strings: string[], values: unknown[]): unknown {
	if (strings.length === 2 && strings[0] === "" && strings[1] === "") {
		return values[0];
	}
	return strings.reduce(
		(joined, piece, i) => joined + text(values[i - 1] ?? "") + piece,
	);
}
