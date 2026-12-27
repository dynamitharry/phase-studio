// The Exchange on a computer, with a file for its database and a folder for its packages.
// Runs the same service as on the net. node exchange/local.mjs [port] [folder]
import { createServer } from "node:http";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import { build } from "esbuild";
const here = dirname(fileURLToPath(import.meta.url));
const made = await build({ entryPoints: [here + "/service.ts"], bundle: true, write: false, format: "esm", platform: "neutral", mainFields: ["module", "main"], conditions: ["import"] });
export const service = await import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64"));

/** What D1 and R2 do, as far as the service asks. Without a folder nothing is left behind. */
export function place(folder, more = {}) {
  if (folder) mkdirSync(folder, { recursive: true });
  const db = new DatabaseSync(folder ? join(folder, "exchange.db") : ":memory:"),
    kept = new Map();
  db.exec(readFileSync(here + "/schema.sql", "utf8"));
  const statement = (sql, values = []) => ({
    bind: (...v) => statement(sql, v),
    all: async () => ({ results: db.prepare(sql).all(...values) }),
    first: async () => db.prepare(sql).get(...values) ?? null,
    run: async () => db.prepare(sql).run(...values),
  });
  const at = (key) => join(folder, "files", key.replaceAll("/", "_"));
  if (folder) mkdirSync(join(folder, "files"), { recursive: true });
  return {
    SALT: "only on this computer", ...more,
    DB: {
      prepare: (sql) => statement(sql),
      async batch(list) {
        db.exec("BEGIN");
        try {
          for (const s of list) await s.run();
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      },
    },
    FILES: {
      put: async (key, data) => (folder ? writeFileSync(at(key), data) : kept.set(key, data.slice())),
      get: async (key) => {
        try {
          const data = folder ? readFileSync(at(key)) : kept.get(key);
          return data ? { arrayBuffer: async () => new Uint8Array(data).buffer } : null;
        } catch {
          return null;
        }
      },
      delete: async (keys) => { for (const k of keys) folder ? rmSync(at(k), { force: true }) : kept.delete(k); },
    },
  };
}
export function serve(port, env) {
  const server = createServer(async (req, res) => {
    const request = new Request(`http://localhost:${server.address().port}${req.url}`, { method: req.method, headers: Object.entries(req.headers).filter(([, v]) => typeof v === "string"), ...(["GET", "HEAD"].includes(req.method) ? {} : { body: req, duplex: "half" }) }),
      a = await service.answer(request, env, req.headers["x-test-address"] ?? req.socket.remoteAddress ?? "");
    res.writeHead(a.status, Object.fromEntries(a.headers));
    res.end(Buffer.from(await a.arrayBuffer()));
  });
  return new Promise((done) => server.listen(port, "127.0.0.1", () => done(server)));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const port = Number(process.argv[2] ?? 8787),
    folder = process.argv[3] ?? join(here, ".local");
  await serve(port, place(folder, { STUDIO: process.env.STUDIO, MODERATORS: process.env.MODERATORS }));
  console.log(`The Exchange is at http://localhost:${port} and keeps its things in ${folder}`);
}
