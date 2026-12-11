import { defineConfig } from "vite-plus";

export default defineConfig({
	pack: {
		entry: ["src/index.ts", "src/vite.ts", "src/pdf.ts"],
		format: ["esm"],
		dts: { generator: "tsgo" },
		sourcemap: true,
		target: "es2022",
		// Keep dist/*.js and dist/*.d.ts, which package.json exports.
		fixedExtension: false,
		external: [
			"@diso.io/doc",
			"@diso.io/doc/vite",
			"@diso.io/hype",
			"@diso.io/groutcho",
			"markdown-it",
			"playwright-core",
			"vite",
		],
	},
});
