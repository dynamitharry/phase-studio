// Player is a site of its own, without the studio around it. It is built into
// static/, from where the studio takes it when a piece is sent out.
import { svelte } from "@sveltejs/vite-plugin-svelte";
import tailwindcss from "@tailwindcss/vite";
import { readdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url)),
  out = here("./static/player-kit");
/** The studio cannot look in a folder on a server, so the names are written down. */
const listed = (): Plugin => ({
  name: "player-files",
  closeBundle() {
    const files: string[] = [];
    const collect = (dir: string) => {
      for (const f of readdirSync(out + dir)) statSync(out + dir + "/" + f).isDirectory() ? collect(dir + "/" + f) : files.push((dir + "/" + f).slice(1));
    };
    collect("");
    writeFileSync(out + "/files.json", JSON.stringify(files.filter((f) => f !== "files.json").sort()));
  },
});
export default defineConfig({
  root: here("./src/player"),
  base: "./",
  publicDir: here("./src/player/public"),
  plugins: [tailwindcss(), svelte({ configFile: false }), listed()],
  resolve: { alias: { $lib: here("./src/lib"), "$app/paths": here("./src/player/paths.ts") } },
  worker: { format: "es" },
  build: { target: "es2022", outDir: out, emptyOutDir: true, chunkSizeWarningLimit: 9000 },
});
