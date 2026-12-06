import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, relative, resolve, sep } from "node:path";

import { parseSync } from "vite";

import { slug } from "./markdown";

export interface ReferenceOptions {
	/** The page's title: its top heading. */
	title?: string;
}

/** A parsed piece of code. Only what is read here is named. */
interface Node {
	type: string;
	start: number;
	end: number;
	[key: string]: unknown;
}

interface Comment {
	type: string;
	value: string;
	start: number;
	end: number;
}

/** One line of an interface, a class or an object type. */
interface Member {
	code: string;
	comment: string;
}

/** Something a file declares: what is written about it and how it is declared. */
interface Declared {
	name: string;
	/** Where it starts in its file, to keep a file's declarations in their order. */
	at: number;
	comment: string;
	/** Each way it is declared: a function declared several ways has several. */
	code: string[];
	members: Member[];
}

/** Where a name a file exports comes from. */
type Source =
	| { local: string }
	| { file: string; name: string }
	| { all: string }
	| { package: string; name: string };

/** What a file says: what it declares, and what it exports in the order written. */
interface Module {
	file: string;
	/** What the file says about itself: a comment at its top that is about no one declaration. */
	intro: string;
	declared: Map<string, Declared>;
	exported: Array<{ name: string; source: Source }>;
}

/** An exported thing, with the file it is declared in. */
interface Found {
	name: string;
	isDefault: boolean;
	file: string;
	declared: Declared;
}

const node = (value: unknown): Node | undefined =>
	value && typeof value === "object" ? (value as Node) : undefined;
const nodes = (value: unknown): Node[] =>
	Array.isArray(value) ? (value as Node[]) : [];
const named = (value: unknown): string | undefined => {
	const name = node(value)?.name;
	return typeof name === "string" ? name : undefined;
};

/** The text of a `/** … *\/` comment, without its markers. */
const prose = (comment: string): string =>
	comment
		.replace(/^\*/, "")
		.split("\n")
		.map((line) => line.replace(/^\s*\* ?/, ""))
		.join("\n")
		.trim();

/** Code on one line, without what ends a statement. */
const line = (code: string): string =>
	code
		.replace(/\s+/g, " ")
		.replace(/([(<[]) /g, "$1")
		.replace(/,? ([)>\]])/g, "$1")
		.trim()
		.replace(/\s*(?:=>|=|;|,|\{)$/, "")
		.trim();

/** The file an import names, from the file that imports it. A package's name is no file. */
function fileOf(from: string, importer: string): string | undefined {
	if (!from.startsWith(".")) return undefined;
	const path = resolve(dirname(importer), from);
	const bare = path.replace(/\.(?:js|jsx)$/, "");
	return [
		path,
		`${bare}.ts`,
		`${bare}.tsx`,
		resolve(bare, "index.ts"),
		resolve(bare, "index.tsx"),
	].find((each) => /\.tsx?$/.test(each) && existsSync(each));
}

function read(file: string, seen: Map<string, Module>): Module {
	const known = seen.get(file);
	if (known) return known;
	const made: Module = { file, intro: "", declared: new Map(), exported: [] };
	seen.set(file, made);

	const source = readFileSync(file, "utf8");
	const text = (from: number, to: number): string => source.slice(from, to);
	const { program, comments } = parseSync(file, source) as unknown as {
		program: { body: Node[] };
		comments: Comment[];
	};
	/** What is written about the code that starts at `start`: the comment that ends there. */
	const about = (start: number): string => {
		const comment = comments.find(
			(each) =>
				each.type === "Block" &&
				each.value.startsWith("*") &&
				each.end <= start &&
				text(each.end, start).trim() === "",
		);
		return comment && prose(comment.value) !== made.intro
			? prose(comment.value)
			: "";
	};
	// A comment at the top is the file's own when a blank line follows it, or
	// when what follows declares nothing.
	const top = comments[0];
	const first = program.body[0];
	if (
		top?.type === "Block" &&
		top.value.startsWith("*") &&
		text(0, top.start).trim() === "" &&
		(/^\s*\n\s*\n/.test(text(top.end, source.length)) ||
			!first ||
			first.type === "ImportDeclaration" ||
			first.type === "ExportAllDeclaration" ||
			(first.type === "ExportNamedDeclaration" && !first.declaration))
	) {
		made.intro = prose(top.value);
	}
	const from = (name: string, spec: string): Source => {
		const other = fileOf(spec, file);
		return other ? { file: other, name } : { package: spec, name };
	};
	/** What each name the file imports is called where it comes from. */
	const imported = new Map<string, Source>();

	const members = (body: unknown): Member[] =>
		nodes(body)
			.filter(
				(member) =>
					node(member.key)?.type !== "PrivateIdentifier" &&
					member.accessibility !== "private",
			)
			.map((member) => {
				const value = node(member.value);
				// A method is shown to where its body starts; a property with a type, to where its value does.
				const end =
					node(value?.body)?.start ??
					(member.typeAnnotation ? value?.start : undefined) ??
					member.end;
				return {
					code: line(text(member.start, end)),
					comment: about(member.start),
				};
			});

	const declare = (declaration: Node, start: number): string | undefined => {
		const first = nodes(declaration.declarations)[0];
		const name = named(declaration.id) ?? named(first?.id);
		if (!name) return undefined;
		const body = node(declaration.body);
		const type = node(declaration.typeAnnotation);
		let code = text(declaration.start, declaration.end);
		let inside: Member[] = [];
		if (
			declaration.type === "ClassDeclaration" ||
			declaration.type === "TSInterfaceDeclaration"
		) {
			code = text(declaration.start, body?.start ?? declaration.end);
			inside = members(body?.body);
		} else if (type?.type === "TSTypeLiteral") {
			code = text(declaration.start, type.start);
			inside = members(type.members);
		} else if (body) {
			// A function: shown to where its body starts.
			code = text(declaration.start, body.start);
		} else if (first) {
			const value = node(first.init);
			const annotation = node(node(first.id)?.typeAnnotation);
			const valueBody = node(value?.body);
			if (valueBody) code = text(declaration.start, valueBody.start);
			else if (annotation) code = text(declaration.start, annotation.end);
			else if (code.includes("\n") || code.length > 80) {
				code = text(declaration.start, node(first.id)?.end ?? declaration.end);
			}
		}
		// A type or an enum written over several lines is shown as it is written.
		const written =
			inside.length === 0 &&
			(declaration.type === "TSTypeAliasDeclaration" ||
				declaration.type === "TSEnumDeclaration");
		const shown = written ? code.trim() : line(code);
		const before = made.declared.get(name);
		// A function declared several ways and then written once: the ways are what is shown.
		const overloads =
			before && declaration.type === "FunctionDeclaration" && body;
		if (before && !overloads) before.code.push(shown);
		if (!before) {
			made.declared.set(name, {
				name,
				at: start,
				comment: about(start),
				code: [shown],
				members: inside,
			});
		}
		return name;
	};

	for (const statement of program.body) {
		const spec = node(statement.source)?.value as string | undefined;
		if (statement.type === "ImportDeclaration" && spec) {
			for (const each of nodes(statement.specifiers)) {
				const local = named(each.local);
				if (local) {
					imported.set(local, from(named(each.imported) ?? "default", spec));
				}
			}
		} else if (statement.type === "ExportAllDeclaration" && spec) {
			const other = fileOf(spec, file);
			if (other) made.exported.push({ name: "*", source: { all: other } });
		} else if (
			statement.type === "ExportNamedDeclaration" &&
			!statement.declaration
		) {
			for (const each of nodes(statement.specifiers)) {
				const local = named(each.local) ?? "";
				made.exported.push({
					name: named(each.exported) ?? local,
					source: spec ? from(local, spec) : (imported.get(local) ?? { local }),
				});
			}
		} else if (
			statement.type === "ExportNamedDeclaration" ||
			statement.type === "ExportDefaultDeclaration"
		) {
			const local = declare(statement.declaration as Node, statement.start);
			if (local) {
				made.exported.push({
					name:
						statement.type === "ExportDefaultDeclaration" ? "default" : local,
					source: { local },
				});
			}
		} else {
			declare(statement, statement.start);
		}
	}
	return made;
}

/** Everything a file exports, each with the file it is declared in. Names that come from a package are added to `outside`. */
function exportsOf(
	file: string,
	seen: Map<string, Module>,
	outside: Map<string, string[]>,
): Found[] {
	const module = read(file, seen);
	const found: Found[] = [];
	for (const { name, source } of module.exported) {
		if ("all" in source) {
			found.push(...exportsOf(source.all, seen, outside));
		} else if ("package" in source) {
			outside.set(source.package, [
				...(outside.get(source.package) ?? []),
				name,
			]);
		} else if ("file" in source) {
			const theirs = exportsOf(source.file, seen, new Map()).find(
				(each) =>
					(each.isDefault ? "default" : each.name) === source.name ||
					each.name === source.name,
			);
			if (theirs) {
				found.push({ ...theirs, name, isDefault: name === "default" });
			}
		} else {
			const declared = module.declared.get(source.local);
			if (declared) {
				found.push({
					name: name === "default" ? declared.name : name,
					isDefault: name === "default",
					file,
					declared,
				});
			}
		}
	}
	return found;
}

/**
 * Where a file's declarations are listed, outermost first: under its own name
 * when it is beside the entry file, and under its folders when it is inside
 * some. Folders deeper than the second are listed with the second. Each place
 * has the file that speaks for it: the file itself, or the folder's index.
 */
function placeOf(
	file: string,
	root: string,
): Array<{ name: string; home: string }> {
	const folders = relative(root, dirname(file)).split(sep).filter(Boolean);
	if (folders.length === 0) {
		return [{ name: basename(file).replace(/\.\w+$/, ""), home: file }];
	}
	return folders.slice(0, 2).map((name, index) => ({
		name,
		home: resolve(root, ...folders.slice(0, index + 1), "index.ts"),
	}));
}

/** A part of the reference: what is listed in it, and the parts inside it. */
interface Part {
	/** What the part says about itself. */
	intro: string;
	listed: Map<Declared, Found>;
	parts: Map<string, Part>;
}

const newPart = (intro: string): Part => ({
	intro,
	listed: new Map(),
	parts: new Map(),
});

const indent = (text: string): string =>
	text
		.split("\n")
		.map((each) => (each ? `  ${each}` : each))
		.join("\n");

/** Gives each heading the id the page will give it, in the order headings are written. */
type Ids = (heading: string) => string;

function newIds(): Ids {
	const used = new Map<string, number>();
	return (heading) => {
		const base = slug(heading);
		const count = used.get(base) ?? 0;
		used.set(base, count + 1);
		return count ? `${base}-${count}` : base;
	};
}

/** The first sentence of a comment, on one line. */
function summary(comment: string): string {
	const opening = (comment.split("\n\n")[0] ?? "").replace(/\s+/g, " ").trim();
	return /^.*?[.!?](?=\s|$)/.exec(opening)?.[0] ?? opening;
}

/** Text as one cell of a table. */
const cell = (text: string): string =>
	text.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();

/** Members as a table, or as a list when what is said about one runs past a paragraph. */
function membersMarkdown(members: Member[]): string[] {
	if (members.length === 0) return [];
	const long = members.some(({ comment }) => /\n\n|```/.test(comment));
	if (long) {
		return members.map(({ code, comment }) =>
			[`- \`${code}\``, ...(comment ? [indent(comment)] : [])].join("\n\n"),
		);
	}
	return [
		[
			"| | |",
			"| --- | --- |",
			...members.map(
				({ code, comment }) => `| \`${cell(code)}\` | ${cell(comment)} |`,
			),
		].join("\n"),
	];
}

/** One exported thing: its name, how it is declared, what is said about it, then its members. */
function section({ name, isDefault, declared }: Found, level: number): string {
	const { members } = declared;
	// Members nothing is said about are shown where they are declared.
	const inline = members.length > 0 && members.every(({ comment }) => !comment);
	const code = inline
		? [
				`${declared.code.join("\n")} {`,
				...members.map((member) => `  ${member.code}`),
				"}",
			]
		: declared.code;
	return [
		`${"#".repeat(level)} \`${name}\``,
		["```ts", ...code, "```"].join("\n"),
		...(isDefault ? ["The default export."] : []),
		...(declared.comment ? [declared.comment] : []),
		...(inline ? [] : membersMarkdown(members)),
	].join("\n\n");
}

/**
 * A part as Markdown: its heading, a table of what is listed in it, each of
 * those, then the parts inside it.
 */
function partMarkdown(
	name: string,
	part: Part,
	level: number,
	ids: Ids,
): string[] {
	const listed = [...part.listed.values()].sort(
		(a, b) => a.file.localeCompare(b.file) || a.declared.at - b.declared.at,
	);
	const only = listed.length === 1 && part.parts.size === 0 ? listed[0] : null;
	// A file that is one thing, named for it, is that thing's own heading.
	if (only && only.name.toLowerCase() === name.toLowerCase()) {
		ids(only.name);
		return [section(only, level)];
	}
	ids(name);
	const contents =
		listed.length > 1
			? [
					[
						"| | |",
						"| --- | --- |",
						...listed.map(
							(found) =>
								`| [\`${found.name}\`](#${ids(found.name)}) | ${cell(summary(found.declared.comment))} |`,
						),
					].join("\n"),
				]
			: listed.map((found) => ids(found.name)).slice(0, 0);
	return [
		`${"#".repeat(level)} ${name}`,
		...(part.intro ? [part.intro] : []),
		...contents,
		...listed.map((found) => section(found, level + 1)),
		...[...part.parts].flatMap(([inner, innerPart]) =>
			partMarkdown(inner, innerPart, level + 1, ids),
		),
	];
}

/** A package's reference as Markdown, and the files it was read from. */
export function readReference(
	entry: string,
	{ title = "Reference" }: ReferenceOptions = {},
): { markdown: string; files: string[] } {
	const file = resolve(entry);
	const seen = new Map<string, Module>();
	const outside = new Map<string, string[]>();
	const top = newPart(read(file, seen).intro);
	for (const found of exportsOf(file, seen, outside)) {
		let part = top;
		for (const { name, home } of placeOf(found.file, dirname(file))) {
			const inner =
				part.parts.get(name) ??
				newPart(existsSync(home) ? read(home, seen).intro : "");
			part.parts.set(name, inner);
			part = inner;
		}
		const before = part.listed.get(found.declared);
		// A thing exported under its name and as the default is listed once.
		part.listed.set(found.declared, {
			...(before && !before.isDefault ? before : found),
			isDefault: found.isDefault || before?.isDefault === true,
		});
	}
	const ids = newIds();
	const sections = [...top.parts].flatMap(([name, part]) =>
		partMarkdown(name, part, 2, ids),
	);
	const others = [...outside].map(([name, names]) =>
		[
			`## From ${name}`,
			`Exported as they are in \`${name}\`: ${[...new Set(names)]
				.sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }))
				.map((each) => `\`${each}\``)
				.join(", ")}.`,
		].join("\n\n"),
	);
	return {
		markdown: `${[`# ${title}`, ...(top.intro ? [top.intro] : []), ...sections, ...others].join("\n\n")}\n`,
		files: [...seen.keys()],
	};
}

/**
 * A package's reference as Markdown, made from its source: a part for each
 * file or folder the package is written in, and in it a heading for each
 * thing the package exports, what its comment says, and how it is declared.
 * Write it to a file in the site's pages and it is a page like any other.
 *
 * ```ts
 * writeFileSync("docs/reference.md", reference("src/index.ts"));
 * ```
 */
export function reference(
	entry: string,
	options: ReferenceOptions = {},
): string {
	return readReference(entry, options).markdown;
}
