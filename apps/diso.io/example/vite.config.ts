import folio from "@diso.io/folio/vite";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [folio({ portfolio: "src/portfolio.ts" })],
});
