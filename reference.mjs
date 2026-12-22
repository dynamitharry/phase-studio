// Extract upstream documentation, never composition syntax.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
const entries = new Map();
for (const pkg of ["core", "pattern", "tonal", "mini", "edo", "webaudio"]) {
  const root = "node_modules/@strudel/" + pkg;
  for (const file of readdirSync(root).filter((f) => f.endsWith(".mjs"))) {
    const source = readFileSync(root + "/" + file, "utf8");
    for (const match of source.matchAll(/\/\*\*([\s\S]*?)\*\//g)) {
      const body = match[1].replace(/^\s*\* ?/gm, "").trim();
      const name = body.match(/@name\s+([\w$]+)/)?.[1];
      if (!name || body.includes("@private") || body.includes("@ignore"))
        continue;
      const description = body
        .split(/(?:^|\n)@/)[0]
        .replace(/\{@link (.*?)\}/g, "$1")
        .trim();
      const examples = body
        .split(/(?:^|\n)@example\b/)
        .slice(1)
        .map((s) => s.split(/\n@/)[0].trim())
        .filter((s) => s && !/\bsamples\s*\(/.test(s));
      if (!description && !examples.length) continue;
      const tags = body.match(/@tags +(.+)/)?.[1] || pkg;
      const params = [
        ...body.matchAll(/@param +(?:\{[^}]*\} +)?([^\s]+)(.*)/g),
      ].map((m) => m[1] + m[2]);
      const aliases = body.match(/@synonyms +(.+)/)?.[1] || "";
      entries.set(name, { name, description, tags, params, aliases, examples });
    }
  }
}
console.log(entries.size);
writeFileSync(
  "src/lib/reference.json",
  JSON.stringify(
    [...entries.values()].sort((a, b) => a.name.localeCompare(b.name)),
  ),
);
