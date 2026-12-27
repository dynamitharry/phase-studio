// This has moved to a repository of its own, phase-exchange, and is changed there. It stays here for
// the tests, until the other one has run on the net for a while. docs/exchange.md
//
// The Exchange: a public shelf of packages. One function from a request to an answer,
// so that the same program runs on Cloudflare and on a computer (local.mjs).
//
// Nobody has an account. A maker is a key that was made in their browser, and signs
// everything that changes something. What is kept about people is in schema.sql.
import { lidOff, looksLike } from "../src/lib/stock/box";
import { forbids, licenceOf } from "../src/lib/stock/licences";

type Row = Record<string, any>;
type Statement = { bind(...v: unknown[]): Statement; all(): Promise<{ results: Row[] }>; first(): Promise<Row | null>; run(): Promise<unknown> };
export type Env = {
  DB: { prepare(sql: string): Statement; batch(list: Statement[]): Promise<unknown> };
  FILES: { put(key: string, data: Uint8Array): Promise<unknown>; get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; body?: ReadableStream } | null>; delete(keys: string[]): Promise<unknown> };
  /** Something nobody knows, so that addresses cannot be read out of what is kept. */
  SALT: string;
  /** Who looks after the place: ids of makers with a comma between them. */
  MODERATORS?: string;
  /** Where Phase is, for links. */
  STUDIO?: string;
  /** Set to "closed" to stop publishing while everything can still be read. */
  PUBLISHING?: string;
};
export const RULES = { bytes: 50e6, maker: 500e6, perDay: 30, addressPerDay: 60, reportsPerDay: 20, hold: 3, versions: 10, minutes: 5 };
export const KINDS = ["project", "portable", "instrument", "preset", "sound", "shader", "world", "logic", "panel", "picture", "film", "model"];
export const REASONS = ["rights", "harmful", "private", "broken", "other"];
const DAY = 864e5;

class Refused extends Error {
  constructor(readonly status: number, text: string, readonly more: Row = {}) {
    super(text);
  }
}
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
const hash = async (data: Uint8Array | string) => hex(await crypto.subtle.digest("SHA-256", (typeof data === "string" ? new TextEncoder().encode(data) : data) as Uint8Array<ArrayBuffer>));
const bytesIn = (s: string) => Uint8Array.from(atob(s.replaceAll("-", "+").replaceAll("_", "/")), (c) => c.charCodeAt(0));
const word = (v: unknown, most: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").slice(0, most).trim() : "");
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type", "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS", "access-control-max-age": "86400", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "content-security-policy": "default-src 'none'; sandbox" };
const json = (data: unknown, status = 200, cache = "no-store") => new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json", "cache-control": cache } });

export async function answer(request: Request, env: Env, address = "", now = Date.now()): Promise<Response> {
  try {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    return await route(request, env, address, now);
  } catch (e) {
    if (e instanceof Refused) return json({ error: e.message, ...e.more }, e.status);
    console.error(e);
    return json({ error: "Something went wrong at the Exchange. Try again in a while." }, 500);
  }
}

// --- who is asking ----------------------------------------------------------------------
/** The body, no larger than it may be, whatever it says about itself. */
async function body(request: Request, most: number): Promise<Uint8Array<ArrayBuffer>> {
  const large = () => new Refused(413, `It is larger than ${Math.round(most / 1e6)} MB, which is the most that fits here. Leave a film or some recordings out.`);
  if (Number(request.headers.get("content-length")) > most) throw large();
  const parts: Uint8Array[] = [];
  let size = 0;
  const from = request.body?.getReader();
  while (from) {
    const { done, value } = await from.read();
    if (done) break;
    size += value.length;
    if (size > most) {
      await from.cancel().catch(() => {});
      throw large();
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) out.set(p, at), (at += p.length);
  return out;
}
/** `Phase key=…, time=…, sign=…`: the signature covers the method, the path, the time and the body. */
async function signed(request: Request, env: Env, data: Uint8Array, now: number): Promise<{ id: string; key: string; blocked: boolean }> {
  const m = /^Phase key=([\w-]{80,200}), time=(\d{13})(?:, at=([\w.:[\]-]{1,255}))?, sign=([\w-]{80,100})$/.exec(request.headers.get("authorization") ?? "");
  if (!m) throw new Refused(401, "This has to be signed by its maker.");
  const [, key, time, at, sign] = m;
  if (at && at !== new URL(request.url).host) throw new Refused(401, "This was signed for another Exchange.");
  if (Math.abs(now - Number(time)) > RULES.minutes * 6e4) throw new Refused(401, "The clock of this device is wrong, or it took too long. Try again.");
  const said = [request.method, new URL(request.url).pathname, time, await hash(data), ...(at ? [at] : [])].join("\n");
  let good = false;
  try {
    const known = await crypto.subtle.importKey("spki", bytesIn(key), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
    good = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, known, bytesIn(sign), new TextEncoder().encode(said));
  } catch {}
  if (!good) throw new Refused(401, "The signature does not fit.");
  const id = (await hash(bytesIn(key))).slice(0, 32),
    // The same message can be signed in two ways, so what was said is remembered and not the signature.
    once = await hash(id + said);
  await env.DB.prepare("DELETE FROM acts WHERE made < ?").bind(now - DAY).run();
  if (await env.DB.prepare("SELECT 1 AS yes FROM acts WHERE what = 'signed' AND who = ?").bind(once).first()) throw new Refused(409, "This has been done already.");
  await did(env, "signed", once, now);
  const maker = await env.DB.prepare("SELECT blocked FROM makers WHERE id = ?").bind(id).first();
  return { id, key, blocked: !!maker?.blocked };
}
const did = (env: Env, what: string, who: string, now: number) => env.DB.prepare("INSERT INTO acts (what, who, made) VALUES (?, ?, ?)").bind(what, who, now).run();
const often = async (env: Env, what: string, who: string, now: number) => Number((await env.DB.prepare("SELECT COUNT(*) AS n FROM acts WHERE what = ? AND who = ? AND made > ?").bind(what, who, now - DAY).first())!.n);
const masked = async (env: Env, address: string) => (await hash(env.SALT + "\n" + address)).slice(0, 32);

// --- what is on the shelf ------------------------------------------------------------------
const shown = (env: Env, r: Row, whole = false) => ({
  id: r.id, maker: r.maker, kind: r.kind, kinds: r.kinds.trim().split(" "), name: r.name, by: r.by, licence: r.licence, tags: r.tags.trim() ? r.tags.trim().split(" ").map(decodeURIComponent) : [],
  version: r.version, revision: r.revision, bytes: r.bytes, made: r.made, changed: r.changed, preview: !!JSON.parse(r.detail).preview,
  ...(whole ? { credit: r.credit, about: r.about, how: r.how, sha256: r.sha256, uid: r.uid, origins: JSON.parse(r.origins), origin: r.origin, state: r.state, why: r.why, detail: JSON.parse(r.detail), ...(env.STUDIO ? { link: `${env.STUDIO}#exchange=${r.id}` } : {}) } : {}),
});
const like = (s: string) => "%" + s.replace(/[\\%_]/g, "\\$&") + "%";
const files = (id: string, revision: number) => [`${id}/${revision}.phase`, `${id}/${revision}.preview`];
const moderates = (env: Env, id: string) => (env.MODERATORS ?? "").split(",").map((k) => k.trim()).includes(id);

type Read = { list: Row; kind: string; kinds: string[]; uid: string; preview?: Uint8Array; detail: Row; said: Row; origins: Row[] };
/** What the package says of itself. It is looked at here too, so that nothing else than packages lies on the shelf. */
async function inspected(data: Uint8Array): Promise<Read> {
  const { list, got } = (() => {
    try {
      return lidOff(data, (n) => n.startsWith("previews/") || n.startsWith("files/") || n.startsWith("recordings/"));
    } catch (e) {
      throw new Refused(422, "This is not a package that can be published. " + (e as Error).message);
    }
  })();
  const items: Row[] = Array.isArray(list.items) ? list.items : [],
    entries: Row[] = Array.isArray(list.files) ? list.files : [];
  if (!items.length || items.length > 500 || items.some((i) => !KINDS.includes(i?.kind) || !word(i.name, 60))) throw new Refused(422, "Something in it has no name, or is of a kind that is not known here.");
  for (const f of entries) {
    if (!["sound", "picture", "film", "model"].includes(f?.kind) || !word(f.name, 80)) throw new Refused(422, "A file in it has no name.");
    if (f.left) continue;
    const at = got[word(f.path, 40)];
    if (!at || (await hash(at)) !== f.sha256 || !looksLike(f.kind, at)) throw new Refused(422, `The file ${word(f.title || f.name, 60)} is not what the package says.`);
    // Handed on by somebody else than its maker, against what the maker said.
    if (f.licence && f.by && f.by !== list.by && !licenceOf(f.licence)?.share) throw new Refused(403, `${word(f.title || f.name, 60)} by ${word(f.by, 80)} came without leave to hand it on.`);
  }
  const preview = items.map((i) => got[word(i.shot, 40)]).find((b) => b && b.length < 4e5 && looksLike("picture", b)),
    kinds = [...new Set(items.map((i) => i.kind as string))],
    said = { name: word(list.name, 60) || word(items[0].name, 60), by: word(list.by, 80), licence: word(list.licence, 40), credit: word(list.credit, 1000), about: word(list.about, 1000), how: word(list.how, 2000), version: word(list.version, 20) || "1", tags: [...new Set((Array.isArray(list.tags) ? list.tags : []).map((t: unknown) => word(t, 24).toLowerCase()).filter(Boolean))].slice(0, 12) };
  if (!said.by) throw new Refused(422, "Say who made it. Any name will do.");
  if (!licenceOf(said.licence)) throw new Refused(422, "Say what others may do with it.");
  const one = items.length === 1;
  return {
    list, kinds, said, preview,
    kind: one ? items[0].kind : "collection",
    uid: one && typeof items[0].uid === "string" && /^[\w-]{8,64}$/.test(items[0].uid) ? items[0].uid : crypto.randomUUID(),
    origins: items.filter((i) => typeof i.origin?.id === "string").map((i) => ({ item: word(i.name, 60), id: word(i.origin.id, 64), name: word(i.origin.name, 60), by: word(i.origin.by, 80), licence: word(i.origin.licence, 40), version: word(i.origin.version, 20) })),
    detail: {
      ...(preview ? { preview: preview[0] === 0x89 ? "png" : preview[0] === 0xff ? "jpeg" : "webp" } : {}),
      items: items.slice(0, 60).map((i) => ({ kind: i.kind, name: word(i.name, 60) })), many: items.length,
      files: entries.slice(0, 60).map((f) => ({ kind: f.kind, name: word(f.title, 60) || word(f.name, 80).replace(/^own_/, ""), ...(f.left ? { left: true } : {}), ...(word(f.by, 80) ? { by: word(f.by, 80) } : {}), ...(word(f.licence, 40) ? { licence: word(f.licence, 40) } : {}) })),
      library: [...new Set(items.flatMap((i) => (Array.isArray(i.library) ? i.library : [])).map((l) => word(l, 80)))].slice(0, 60),
      recordings: Array.isArray(list.recordings) && list.recordings.length > 0,
    },
  };
}
/** Terms of what it was made from, as they stand here and not only as the package says. */
async function lineage(env: Env, maker: string, r: Read): Promise<string | null> {
  let first: string | null = null;
  for (const o of r.origins) {
    const from = await env.DB.prepare("SELECT * FROM entries WHERE uid = ? AND maker <> ? ORDER BY made LIMIT 1").bind(o.id, maker).first(),
      mine = !from && (await env.DB.prepare("SELECT 1 AS yes FROM entries WHERE uid = ? AND maker = ?").bind(o.id, maker).first());
    if (mine) continue;
    // Terms that were given once stay given for the versions that had them.
    const given = from ? (await env.DB.prepare("SELECT licence FROM versions WHERE entry = ? AND version = ? ORDER BY revision DESC LIMIT 1").bind(from.id, o.version).first()) ?? from : o,
      no = forbids([{ name: from?.name ?? o.name, by: from?.by ?? o.by, licence: given.licence }], r.said.licence, true);
    if (no) throw new Refused(403, no);
    if (from) {
      Object.assign(o, { entry: from.id, name: from.name, by: from.by, licence: given.licence });
      first ??= from.id;
    }
  }
  return first;
}

// --- the ways in ---------------------------------------------------------------------------
async function route(request: Request, env: Env, address: string, now: number): Promise<Response> {
  const url = new URL(request.url),
    way = url.pathname.replace(/\/+$/, ""),
    get = request.method === "GET",
    db = env.DB;
  if (get && way === "/v1/status") return json({ name: "Phase Exchange", version: 1, publishing: env.PUBLISHING !== "closed", rules: RULES });

  if (get && way === "/v1/items") {
    const q = url.searchParams,
      where = ["state = 'open'"],
      with_: unknown[] = [],
      words = word(q.get("q"), 80).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6),
      kind = q.get("kind"),
      tag = word(q.get("tag"), 24).toLowerCase(),
      maker = q.get("maker"),
      cursor = /^(\d{1,15})_([\w-]{8,40})$/.exec(q.get("after") ?? "");
    for (const w of words) where.push("seek LIKE ? ESCAPE '\\'"), with_.push(like(w));
    if (kind) where.push("kinds LIKE ? ESCAPE '\\'"), with_.push(like(` ${kind.slice(0, 20)} `));
    if (tag) where.push("tags LIKE ? ESCAPE '\\'"), with_.push(like(` ${encodeURIComponent(tag)} `));
    if (maker) where.push("maker = ?"), with_.push(maker.slice(0, 40));
    if (cursor) where.push("(changed < ? OR (changed = ? AND id < ?))"), with_.push(+cursor[1], +cursor[1], cursor[2]);
    const { results } = await db.prepare(`SELECT * FROM entries WHERE ${where.join(" AND ")} ORDER BY changed DESC, id DESC LIMIT 25`).bind(...with_).all(),
      page = results.slice(0, 24),
      last = page.at(-1);
    return json({ items: page.map((r) => shown(env, r)), ...(results.length > 24 ? { after: `${last!.changed}_${last!.id}` } : {}) });
  }
  if (request.method === "POST" && way === "/v1/items") return publish(request, env, address, now);
  if (way === "/v1/mine" && get) {
    const who = await signed(request, env, new Uint8Array(), now);
    const { results } = await db.prepare("SELECT * FROM entries WHERE maker = ? ORDER BY changed DESC LIMIT 500").bind(who.id).all();
    return json({ maker: who.id, moderates: moderates(env, who.id), items: results.map((r) => shown(env, r, true)) });
  }
  if (way === "/v1/reports" && get) {
    const who = await signed(request, env, new Uint8Array(), now);
    if (!moderates(env, who.id)) throw new Refused(403, "Only whoever looks after the place can see this.");
    const { results } = await db.prepare("SELECT r.id AS report, r.reason, r.words, r.made AS told, e.* FROM reports r JOIN entries e ON e.id = r.entry WHERE r.done = 0 ORDER BY r.made LIMIT 200").all();
    return json({ reports: results.map((r) => ({ id: r.report, reason: r.reason, words: r.words, made: r.told, item: shown(env, r, true) })) });
  }

  const m = /^\/v1\/items\/([\w-]{8,40})(?:\/(package|preview|report|moderate))?$/.exec(way);
  if (!m) throw new Refused(404, "There is nothing here.");
  const [, id, part] = m,
    row = await db.prepare("SELECT * FROM entries WHERE id = ?").bind(id).first();
  if (!row) throw new Refused(404, "It is not on the Exchange. The link may be wrong.");
  if (request.method === "PUT" && !part) return publish(request, env, address, now, row);
  if (request.method === "DELETE" && !part) {
    const who = await signed(request, env, new Uint8Array(), now);
    if (who.id !== row.maker) throw new Refused(403, "Only its maker can take it back.");
    if (row.state !== "removed") {
      await emptied(env, id);
      await db.prepare("UPDATE entries SET state = 'withdrawn', changed = ? WHERE id = ?").bind(now, id).run();
    }
    return json({ id, state: row.state === "removed" ? "removed" : "withdrawn" });
  }
  if (request.method === "POST" && part === "moderate") return moderate(request, env, now, row);
  if (row.state !== "open") throw new Refused(410, row.state === "withdrawn" ? "Its maker has taken it back. Copies that people have are theirs to keep." : row.state === "held" ? "Somebody is looking into this one. It may come back." : "It has been removed from the Exchange.");
  if (request.method === "POST" && part === "report") {
    const said = await body(request, 1e4);
    let raw: Row;
    try {
      raw = JSON.parse(new TextDecoder().decode(said));
    } catch {
      throw new Refused(400, "This could not be read.");
    }
    if (!REASONS.includes(raw?.reason)) throw new Refused(400, "Say what is wrong with it.");
    const who = await masked(env, address);
    if ((await often(env, "report", who, now)) >= RULES.reportsPerDay) throw new Refused(429, "That is enough for one day.");
    await did(env, "report", who, now);
    await db.prepare("INSERT OR IGNORE INTO reports (id, entry, reason, words, who, made) VALUES (?, ?, ?, ?, ?, ?)").bind(crypto.randomUUID(), id, raw.reason, word(raw.words, 1000), who, now).run();
    const n = Number((await db.prepare("SELECT COUNT(*) AS n FROM reports WHERE entry = ? AND done = 0").bind(id).first())!.n);
    if (n >= RULES.hold) await db.prepare("UPDATE entries SET state = 'held', why = 'Several people have reported it' WHERE id = ? AND state = 'open'").bind(id).run();
    return json({ thanks: true });
  }
  if (!get) throw new Refused(405, "That cannot be done here.");
  if (!part) {
    const { results } = await db.prepare("SELECT revision, version, bytes, licence, made FROM versions WHERE entry = ? ORDER BY revision DESC").bind(id).all();
    return json({ ...shown(env, row, true), versions: results });
  }
  const [zip, shot] = files(id, row.revision),
    file = await env.FILES.get(part === "package" ? zip : shot);
  if (!file) throw new Refused(404, "There is no such file.");
  const kind = part === "package" ? "application/zip" : "image/" + JSON.parse(row.detail).preview;
  return new Response(file.body ?? (await file.arrayBuffer()), { headers: { ...cors, "content-type": kind, "cache-control": "no-cache", ...(part === "package" ? { "content-disposition": 'attachment; filename="package.phase"', "content-length": String(row.bytes) } : {}) } });
}

async function publish(request: Request, env: Env, address: string, now: number, old?: Row): Promise<Response> {
  const db = env.DB;
  if (env.PUBLISHING === "closed") throw new Refused(503, "Nothing can be published just now. What is here can be opened as always.");
  const from = await masked(env, address);
  // Counted before anything large is read.
  if ((await often(env, "publish", from, now)) >= RULES.addressPerDay) throw new Refused(429, "That is a lot for one day. Come back tomorrow.");
  await did(env, "publish", from, now);
  const data = await body(request, RULES.bytes),
    who = await signed(request, env, data, now);
  if (who.blocked) throw new Refused(403, "This maker cannot publish here any more.");
  if (old && old.maker !== who.id) throw new Refused(403, "Only its maker can give it a new version.");
  if (old?.state === "removed" || old?.state === "held") throw new Refused(403, old.why || "It has been taken down.");
  if ((await often(env, "publish", who.id, now)) >= RULES.perDay) throw new Refused(429, "That is a lot for one day. Come back tomorrow.");
  const used = Number((await db.prepare("SELECT COALESCE(SUM(v.bytes), 0) AS n FROM versions v JOIN entries e ON e.id = v.entry WHERE e.maker = ? AND e.state IN ('open', 'held')").bind(who.id).first())!.n);
  if (used + data.length > RULES.maker) throw new Refused(413, `One maker has room for ${RULES.maker / 1e6} MB here. Take something back first.`);
  const r = await inspected(data);
  if (!old) {
    const there = await db.prepare("SELECT id FROM entries WHERE maker = ? AND uid = ?").bind(who.id, r.uid).first();
    if (there) throw new Refused(409, "You have published this one already. Give it a new version instead.", { id: there.id });
    const other = await db.prepare("SELECT id, by FROM entries WHERE uid = ?").bind(r.uid).first();
    if (other) throw new Refused(409, `This is the one that ${other.by} has published. Change it and keep it as your own first.`, { id: other.id });
  } else {
    if (old.kind !== r.kind || (r.kind !== "collection" && old.uid !== r.uid)) throw new Refused(409, "This is another thing. Publish it as a new one.");
    if (old.state === "open" && old.version === r.said.version) throw new Refused(409, `Version ${old.version} is there already. Give this one another number.`);
  }
  const origin = await lineage(env, who.id, r),
    id = old?.id ?? crypto.randomUUID().replaceAll("-", "").slice(0, 20),
    revision = (old?.revision ?? 0) + 1,
    sha = await hash(data),
    [zip, shot] = files(id, revision),
    s = r.said,
    tags = s.tags.length ? ` ${s.tags.map(encodeURIComponent).join(" ")} ` : "",
    seek = [s.name, s.by, s.about, ...s.tags, r.kind, ...r.kinds, ...r.detail.items.map((i: Row) => i.name)].join(" ").toLowerCase().slice(0, 4000);
  await env.FILES.put(zip, data);
  if (r.preview) await env.FILES.put(shot, r.preview);
  try {
    await db.batch([
      db.prepare("INSERT INTO makers (id, key, name, made) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name").bind(who.id, who.key, s.by, now),
      old
        ? db.prepare("UPDATE entries SET kinds=?, name=?, by=?, licence=?, credit=?, about=?, how=?, tags=?, version=?, revision=?, bytes=?, sha256=?, detail=?, origin=?, origins=?, seek=?, state='open', why='', changed=? WHERE id=?").bind(` ${r.kinds.join(" ")} `, s.name, s.by, s.licence, s.credit, s.about, s.how, tags, s.version, revision, data.length, sha, JSON.stringify(r.detail), origin, JSON.stringify(r.origins), seek, now, id)
        : db.prepare("INSERT INTO entries (id, maker, uid, kind, kinds, name, by, licence, credit, about, how, tags, version, revision, bytes, sha256, detail, origin, origins, seek, made, changed) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, who.id, r.uid, r.kind, ` ${r.kinds.join(" ")} `, s.name, s.by, s.licence, s.credit, s.about, s.how, tags, s.version, revision, data.length, sha, JSON.stringify(r.detail), origin, JSON.stringify(r.origins), seek, now, now),
      db.prepare("INSERT INTO versions (entry, revision, version, bytes, sha256, licence, made) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, revision, s.version, data.length, sha, s.licence, now),
    ]);
  } catch (e) {
    await env.FILES.delete([zip, shot]);
    throw e;
  }
  await did(env, "publish", who.id, now);
  if (revision > RULES.versions) {
    await env.FILES.delete(files(id, revision - RULES.versions));
    await db.prepare("UPDATE versions SET bytes = 0 WHERE entry = ? AND revision <= ?").bind(id, revision - RULES.versions).run();
  }
  return json(shown(env, (await db.prepare("SELECT * FROM entries WHERE id = ?").bind(id).first())!, true), old ? 200 : 201);
}
/** The files go. The line stays, so that terms and origins can still be looked up. */
async function emptied(env: Env, id: string) {
  const { results } = await env.DB.prepare("SELECT revision FROM versions WHERE entry = ?").bind(id).all();
  for (const r of results) await env.FILES.delete(files(id, r.revision));
  await env.DB.prepare("UPDATE versions SET bytes = 0 WHERE entry = ?").bind(id).run();
}
async function moderate(request: Request, env: Env, now: number, row: Row): Promise<Response> {
  const data = await body(request, 1e4),
    who = await signed(request, env, data, now);
  if (!moderates(env, who.id)) throw new Refused(403, "Only whoever looks after the place can do this.");
  let raw: Row;
  try {
    raw = JSON.parse(new TextDecoder().decode(data));
  } catch {
    throw new Refused(400, "This could not be read.");
  }
  const does = raw.does,
    why = word(raw.why, 300),
    set = (state: string) => env.DB.prepare("UPDATE entries SET state = ?, why = ? WHERE id = ?").bind(state, why, row.id).run();
  if (!["hold", "open", "remove", "block"].includes(does)) throw new Refused(400, "Say what to do with it.");
  if (does === "open" && ["withdrawn", "removed"].includes(row.state)) throw new Refused(409, "Its files are gone, so it cannot be opened again.");
  if (does !== "open" && !why) throw new Refused(400, "Say why. Its maker can read it.");
  if (does === "hold") await set("held");
  if (does === "open") await set("open");
  if (does === "remove") await emptied(env, row.id), await set("removed");
  if (does === "block") {
    const { results } = await env.DB.prepare("SELECT id FROM entries WHERE maker = ?").bind(row.maker).all();
    for (const e of results) await emptied(env, e.id);
    await env.DB.prepare("UPDATE entries SET state = 'removed', why = ? WHERE maker = ?").bind(why, row.maker).run();
    await env.DB.prepare("UPDATE makers SET blocked = 1 WHERE id = ?").bind(row.maker).run();
  }
  if (does !== "hold") await env.DB.prepare(does === "block" ? "UPDATE reports SET done = 1 WHERE entry IN (SELECT id FROM entries WHERE maker = ?)" : "UPDATE reports SET done = 1 WHERE entry = ?").bind(does === "block" ? row.maker : row.id).run();
  await env.DB.prepare("INSERT INTO log (made, who, did, entry, why) VALUES (?, ?, ?, ?, ?)").bind(now, who.id, does, row.id, why).run();
  return json({ id: row.id, did: does });
}
