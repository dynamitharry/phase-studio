// The page for those who play along on a telephone. It is built into static/join/, without the
// studio around it, so that it is small.
import { svelte } from "@sveltejs/vite-plugin-svelte";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  root: here("./src/join"),
  base: "./",
  publicDir: false,
  // What is known when it is built is written beside the studio, and not in here.
  envDir: here("."),
  plugins: [svelte({ configFile: false })],
  resolve: { alias: { $lib: here("./src/lib") } },
  build: { target: "es2022", outDir: here("./static/join"), emptyOutDir: true },
});
