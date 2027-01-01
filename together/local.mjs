// Play together on a computer, without Cloudflare: the same rooms, in memory.
// node together/local.mjs [port] [address to listen on]. With 0.0.0.0 the telephones at home reach it.
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";
const here = dirname(fileURLToPath(import.meta.url)),
  made = await build({ entryPoints: [here + "/room.ts"], bundle: true, write: false, format: "esm", platform: "neutral" });
export const rooms = await import("data:text/javascript;base64," + Buffer.from(made.outputFiles[0].text).toString("base64"));
const NEW = { as: "new", id: "", name: "" };

/** As much of a WebSocket as is needed here: text, pings and a goodbye. */
function socket(s, { text, gone }) {
  let rest = Buffer.alloc(0), parts = [], open = true, told = false;
  const frame = (op, data) => {
    const n = data.length, head = n < 126 ? Buffer.from([0x80 | op, n]) : n < 65536 ? Buffer.from([0x80 | op, 126, n >> 8, n & 255]) : Buffer.concat([Buffer.from([0x80 | op, 127]), (() => { const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(n)); return b; })()]);
    if (!s.destroyed) s.write(Buffer.concat([head, data]));
  };
  const end = () => { open = false; if (!told) (told = true), gone(); };
  s.on("data", (more) => {
    rest = Buffer.concat([rest, more]);
    while (rest.length >= 2) {
      let n = rest[1] & 127, at = 2;
      if (n === 126) { if (rest.length < 4) return; (n = rest.readUInt16BE(2)), (at = 4); }
      else if (n === 127) { if (rest.length < 10) return; (n = Number(rest.readBigUInt64BE(2))), (at = 10); }
      if (n > 1e6 || !(rest[1] & 128)) return s.destroy();
      if (rest.length < at + 4 + n) return;
      const mask = rest.subarray(at, at + 4), data = Buffer.from(rest.subarray(at + 4, at + 4 + n)), op = rest[0] & 15, last = rest[0] & 128;
      for (let i = 0; i < n; i++) data[i] ^= mask[i & 3];
      rest = rest.subarray(at + 4 + n);
      if (op === 8) { if (open) frame(8, data.subarray(0, 2)); s.end(); return end(); }
      if (op === 9) { frame(10, data); continue; }
      if (op === 10) continue;
      parts.push(data);
      if (last) { const whole = Buffer.concat(parts).toString("utf8"); parts = []; if (open) text(whole); }
    }
  });
  s.on("close", end), s.on("error", () => s.destroy());
  return { send: (t) => frame(1, Buffer.from(t)), close: (code, why) => { if (!open) return; const b = Buffer.alloc(2); b.writeUInt16BE(code); frame(8, Buffer.concat([b, Buffer.from(why)])); open = false; setTimeout(() => s.destroy(), 300).unref(); }, get open() { return open; } };
}
export function serve(port = 0, { pages = "", address = "127.0.0.1" } = {}) {
  const all = new Map();
  const find = (code) => {
    let r = all.get(code);
    if (r) return r;
    const lines = new Set(), kept = new Map();
    let alarm;
    const drop = () => { if (!lines.size && !kept.size) all.delete(code); };
    r = { lines, drop, it: rooms.room({
      lines: () => [...lines].filter((l) => l.open()),
      get: async (k) => kept.get(k), put: async (k, v) => void kept.set(k, v),
      wipe: async () => { clearTimeout(alarm), kept.clear(), drop(); },
      wake: async (at) => { clearTimeout(alarm), (alarm = setTimeout(() => r.it.late(), Math.max(0, at - Date.now()))), alarm.unref(); },
    }) };
    all.set(code, r);
    return r;
  };
  const server = createServer((_, res) => res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" }).end('{"phase":"together","version":1}'));
  server.on("upgrade", (req, s) => {
    const code = req.url.match(/^\/room\/([^/?]+)$/)?.[1] ?? "",
      no = (status) => s.end(`HTTP/1.1 ${status}\r\nconnection: close\r\n\r\n`);
    if (!rooms.isCode(code)) return no("404 Not Found");
    if (!rooms.welcome(req.headers.origin ?? null, pages)) return no("403 Forbidden");
    const r = find(code);
    if (r.it.crowded()) return no("429 Too Many Requests");
    s.write(`HTTP/1.1 101 Switching Protocols\r\nupgrade: websocket\r\nconnection: Upgrade\r\nsec-websocket-accept: ${createHash("sha1").update(req.headers["sec-websocket-key"] + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").digest("base64")}\r\n\r\n`);
    s.setNoDelay(true);
    let who = NEW, turn = Promise.resolve();
    // One thing after the other, as in a Durable Object.
    const next = (f) => (turn = turn.then(f).catch((e) => console.error(e)));
    const w = socket(s, { text: (t) => next(() => r.it.heard(l, t)), gone: () => next(async () => { lines.delete(l); await r.it.gone(l); r.drop(); }) }),
      lines = r.lines,
      l = { who: () => who, become: (v) => (who = v), send: (t) => w.send(t), close: (code, why) => w.close(code, why), open: () => w.open };
    lines.add(l);
  });
  return new Promise((done) => server.listen(port, address, () => done({ port: server.address().port, rooms: all, stop: () => { for (const r of all.values()) for (const l of r.lines) l.close(1001, "Bye"); server.closeAllConnections(); return new Promise((ok) => server.close(ok)); } })));
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const address = process.argv[3] ?? "127.0.0.1", { port } = await serve(Number(process.argv[2] ?? 8788), { address, pages: process.env.PAGES ?? "" });
  console.log(`Rooms to play together in are at http://${address === "0.0.0.0" ? "localhost" : address}:${port}`);
}
