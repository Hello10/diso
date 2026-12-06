import { defineConfig } from "vite-plus";

export default defineConfig({
	pack: {
		entry: ["src/index.ts", "src/vite.ts", "src/reference.ts"],
		format: ["esm"],
		dts: { generator: "tsgo" },
		sourcemap: true,
		target: "es2022",
		// Keep dist/*.js and dist/*.d.ts, which package.json exports.
		fixedExtension: false,
		external: ["@diso.io/hype", "@diso.io/groutcho", "markdown-it", "vite"],
	},
});
