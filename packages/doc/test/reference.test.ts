import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { describe, expect, it } from "vite-plus/test";

import { reference } from "../src/reference";

/** A package written to a folder; returns its entry file. */
function files(all: Record<string, string>): string {
	const folder = mkdtempSync(join(tmpdir(), "doc-reference-"));
	for (const [name, text] of Object.entries(all)) {
		mkdirSync(dirname(join(folder, name)), { recursive: true });
		writeFileSync(join(folder, name), text);
	}
	return join(folder, "index.ts");
}

describe("reference", () => {
	it("lists what each file exports under the file's name, in the order written", () => {
		const file = files({
			"index.ts": [
				'export { make, type Thing } from "./things";',
				'export { LIMIT } from "./limits";',
			].join("\n"),
			"things.ts": [
				"/** What is made. */",
				"export interface Thing {",
				"\t/** How many. */",
				"\tcount: number;",
				"\tname?: string;",
				"}",
				"/**",
				" * Make a thing.",
				" *",
				" * ```ts",
				" * make(1);",
				" * ```",
				" */",
				"export function make(count: number): Thing {",
				"\treturn { count };",
				"}",
				"function hidden(): void {}",
			].join("\n"),
			"limits.ts": "/** The most there can be. */\nexport const LIMIT = 10;",
		});
		expect(reference(file)).toBe(
			[
				"# Reference",
				"## things",
				"| | |\n| --- | --- |\n| [`Thing`](#thing) | What is made. |\n| [`make`](#make) | Make a thing. |",
				"### `Thing`",
				"```ts\ninterface Thing\n```",
				"What is made.",
				"| | |\n| --- | --- |\n| `count: number` | How many. |\n| `name?: string` |  |",
				"### `make`",
				"```ts\nfunction make(count: number): Thing\n```",
				"Make a thing.\n\n```ts\nmake(1);\n```",
				"## limits",
				"### `LIMIT`",
				"```ts\nconst LIMIT = 10\n```",
				"The most there can be.\n",
			].join("\n\n"),
		);
	});

	it("leaves out what a file declares and the package does not export", () => {
		const file = files({
			"index.ts": 'export { shown } from "./a";',
			"a.ts":
				"export function shown(): void {}\nexport function unlisted(): void {}",
		});
		const made = reference(file);
		expect(made).toContain("### `shown`");
		expect(made).not.toContain("unlisted");
	});

	it("shows each way a function is declared, and not the one that is written out", () => {
		const file = files({
			"index.ts": [
				"/** Does it. */",
				"export function f(a: string): void;",
				"export function f(a: number, b: number): void;",
				"export function f(a: unknown, b?: unknown): void {}",
			].join("\n"),
		});
		expect(reference(file)).toContain(
			"### `f`\n\n```ts\nfunction f(a: string): void\nfunction f(a: number, b: number): void\n```\n\nDoes it.",
		);
	});

	it("lists a class's members to where each body starts, without the private ones", () => {
		const file = files({
			"index.ts": [
				"export class Counter extends Base {",
				"\t#count = 0;",
				"\tprivate secret = 1;",
				"\t/** Where it starts. */",
				"\treadonly start: number = 0;",
				"\t/** Add one. */",
				"\tadd(by = 1): number {",
				"\t\treturn by;",
				"\t}",
				"}",
			].join("\n"),
		});
		expect(reference(file)).toContain(
			[
				"```ts\nclass Counter extends Base\n```",
				"| | |\n| --- | --- |\n| `readonly start: number` | Where it starts. |\n| `add(by = 1): number` | Add one. |\n",
			].join("\n\n"),
		);
		expect(reference(file)).not.toContain("secret");
	});

	it("shows a value by its type, a function by its signature, and a long value by its name", () => {
		const file = files({
			"index.ts": [
				"export const typed: Map<string, number> = new Map();",
				"export const slug = (text: string): string => text.trim();",
				"export const TABLE = {\n\ta: 1,\n\tb: 2,\n};",
			].join("\n"),
		});
		const made = reference(file);
		expect(made).toContain("```ts\nconst typed: Map<string, number>\n```");
		expect(made).toContain("```ts\nconst slug = (text: string): string\n```");
		expect(made).toContain("```ts\nconst TABLE\n```");
	});

	it("lists a folder's files under the folder's name, and its folders inside it", () => {
		const file = files({
			"index.ts": [
				'export { Chart } from "./charts/bar/index.ts";',
				'export type { ChartAST } from "./charts/bar/types.ts";',
				'export { Pie } from "./charts/pie/deep/pie.ts";',
				'export { draw } from "./charts/draw.ts";',
			].join("\n"),
			"charts/bar/index.ts": "export class Chart {}",
			"charts/bar/types.ts": "export type ChartAST = { kind: string };",
			"charts/pie/deep/pie.ts": "export class Pie {}",
			"charts/draw.ts": "export function draw(): void {}",
		});
		expect(reference(file).match(/^##+ .*/gm)).toEqual([
			"## charts",
			"### `draw`",
			"### bar",
			"#### `Chart`",
			"#### `ChartAST`",
			"### `Pie`",
		]);
	});

	it("gives a file that is one thing, named for it, that thing's heading alone", () => {
		const file = files({
			"index.ts":
				'export { Router } from "./Router";\nexport { a } from "./b";',
			"Router.ts": "export class Router {}",
			"b.ts": "export const a = 1;",
		});
		expect(reference(file).match(/^##+ .*/gm)).toEqual([
			"## `Router`",
			"## b",
			"### `a`",
		]);
	});

	it("opens the page and each part with what its file says about itself", () => {
		const file = files({
			"index.ts":
				'/** A library of shapes. */\nexport { square } from "./squares";',
			"squares/index.ts": [
				"/** Shapes with four equal sides. */",
				"",
				"/** Makes one. */",
				"export function square(): void {}",
			].join("\n"),
		});
		expect(reference(file)).toBe(
			[
				"# Reference",
				"A library of shapes.",
				"## squares",
				"Shapes with four equal sides.",
				"### `square`",
				"```ts\nfunction square(): void\n```",
				"Makes one.\n",
			].join("\n\n"),
		);
	});

	it("takes a comment right above the first declaration as that declaration's", () => {
		const file = files({
			"index.ts": "/** Makes one. */\nexport function square(): void {}",
		});
		expect(reference(file)).toBe(
			"# Reference\n\n## index\n\n### `square`\n\n```ts\nfunction square(): void\n```\n\nMakes one.\n",
		);
	});

	it("names the default export by what it is declared as, once", () => {
		const file = files({
			"index.ts": 'export { Bark, Bark as default } from "./bark";',
			"bark.ts": "/** Logs. */\nexport class Bark {}",
		});
		expect(reference(file, { title: "bark" })).toBe(
			"# bark\n\n## `Bark`\n\n```ts\nclass Bark\n```\n\nThe default export.\n\nLogs.\n",
		);
	});

	it("names what is exported from another package, without describing it", () => {
		const file = files({
			"index.ts":
				'export { b, a } from "other";\nexport { mine } from "./mine";',
			"mine.ts": "export const mine = 1;",
		});
		expect(reference(file)).toContain(
			"## From other\n\nExported as they are in `other`: `a`, `b`.\n",
		);
	});
});
