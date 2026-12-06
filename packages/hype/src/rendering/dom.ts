import { createScope, effect } from "../signals";
import {
	attributeValue,
	compile,
	isTemplate,
	own,
	type Part,
	type Template,
	text,
} from "../templates";

/** The attribute that marks an element with a part on it, until the part is bound. */
const MARK = "hype:";

function element(template: Template): HTMLTemplateElement {
	const compiled = compile(template.strings);
	if (compiled.element) return compiled.element;
	const markup = compiled.tokens
		.map((token) => {
			if (typeof token === "string") return token;
			if (!("part" in token)) return "";
			return compiled.parts[token.part]?.kind === "node"
				? `<!--${MARK}${token.part}-->`
				: `${MARK}${token.part} `;
		})
		.join("");
	const made = document.createElement("template");
	if (template.kind === "svg") {
		// Parsed inside an <svg> so the elements are SVG elements, then lifted out of it.
		made.innerHTML = `<svg>${markup}</svg>`;
		const wrapper = made.content.firstChild as Element;
		wrapper.replaceWith(...wrapper.childNodes);
	} else {
		made.innerHTML = markup;
	}
	compiled.element = made;
	return made;
}

/** A fresh copy of a template's elements with its values bound to them. */
function instantiate(template: Template): DocumentFragment {
	const { parts } = compile(template.strings);
	// importNode, not cloneNode: custom elements are upgraded before their properties are set.
	const fragment = document.importNode(element(template).content, true);
	const targets: Node[] = [];
	const walker = document.createTreeWalker(
		fragment,
		NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT,
	);
	for (let node = walker.nextNode(); node; node = walker.nextNode()) {
		if (node.nodeType === Node.COMMENT_NODE) {
			const { data } = node as Comment;
			if (data.startsWith(MARK))
				targets[Number(data.slice(MARK.length))] = node;
			continue;
		}
		const marked = node as Element;
		for (const name of marked.getAttributeNames()) {
			if (!name.startsWith(MARK)) continue;
			targets[Number(name.slice(MARK.length))] = node;
			marked.removeAttribute(name);
		}
	}
	parts.forEach((part, index) =>
		bind(targets[index] as Node, part, template.values),
	);
	return fragment;
}

const isFunction = (value: unknown): value is (...args: never[]) => unknown =>
	typeof value === "function";

/** Apply a value now or, when it is a function, now and after any signal it reads changes. */
function follow(value: unknown, apply: (value: unknown) => void): void {
	if (isFunction(value)) effect(() => apply(value()));
	else apply(value);
}

function bind(target: Node, part: Part, values: unknown[]): void {
	if (part.kind === "node") {
		content(target as Comment, values[part.at]);
		return;
	}
	const host = target as Element;
	const value = values[part.at];
	if (part.kind === "event") {
		if (value) host.addEventListener(part.name, value as EventListener);
	} else if (part.kind === "prop") {
		follow(value, (next) => {
			(host as unknown as Record<string, unknown>)[part.name] = next;
		});
	} else if (part.kind === "bool") {
		follow(value, (next) => host.toggleAttribute(part.name, Boolean(next)));
	} else {
		const mine = own(part, values);
		const apply = (now: unknown[]): void => {
			const next = attributeValue(part.strings, now);
			if (next == null) host.removeAttribute(part.name);
			else host.setAttribute(part.name, text(next));
		};
		if (mine.some(isFunction)) {
			effect(() => apply(mine.map((v) => (isFunction(v) ? v() : v))));
		} else {
			apply(mine);
		}
	}
}

const isText = (value: unknown): value is string | number | bigint =>
	typeof value === "string" ||
	typeof value === "number" ||
	typeof value === "bigint";

/**
 * Put a value before `end`. A function's output is replaced after any signal it
 * reads changes; when it is text both times, the text node is kept and updated.
 */
function content(end: Comment, value: unknown): void {
	if (!isFunction(value)) {
		end.before(...nodes(value));
		return;
	}
	const start = document.createComment("");
	end.before(start);
	effect(() => {
		const next = value();
		const only = start.nextSibling as Node;
		if (
			isText(next) &&
			only.nodeType === Node.TEXT_NODE &&
			only.nextSibling === end
		) {
			(only as Text).data = text(next);
			return;
		}
		while (start.nextSibling !== end) (start.nextSibling as ChildNode).remove();
		end.before(...nodes(next));
	});
}

/** The nodes a value draws as. */
export function nodes(value: unknown): Node[] {
	if (value == null || value === false) return [];
	if (value instanceof Node) return [value];
	if (Array.isArray(value)) return value.flatMap(nodes);
	if (isTemplate(value)) return [...instantiate(value).childNodes];
	if (!isFunction(value)) return [document.createTextNode(text(value))];
	const fragment = document.createDocumentFragment();
	content(fragment.appendChild(document.createComment("")), value);
	return [...fragment.childNodes];
}

/**
 * Draw a value inside `container`, replacing what was there. Returns a function
 * that stops its effects.
 */
export function render(value: unknown, container: ParentNode): () => void {
	return createScope(
		() => container.replaceChildren(...nodes(value)),
		false,
		null,
	).stop;
}
