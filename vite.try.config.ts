// The page that plays a package on somebody else's page. It is built into static/try/.
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  root: here("./src/try"),
  base: "./",
  publicDir: false,
  plugins: [tailwindcss(), svelte({ configFile: false })],
  // The player lies beside this page, and what would be kept is kept nowhere.
  resolve: { alias: { $lib: here("./src/lib"), "$app/paths": here("./src/try/paths.ts"), "idb-keyval": here("./src/try/nothing.ts") } },
  worker: { format: "es" },
  build: { target: "es2022", outDir: here("./static/try"), emptyOutDir: true, chunkSizeWarningLimit: 9000 },
});
