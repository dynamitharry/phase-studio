// Play together, on Cloudflare: one Durable Object for each room, which sleeps when nobody
// presses anything. docs/together.md has every step.
import { DurableObject } from "cloudflare:workers";
import { admin, type Monitoring } from "./monitor";
export { Monitor } from "./monitor";
import { isCode, RULES, room, welcome, type Line, type Who } from "./room";
type Env = Monitoring & {
  ROOMS: DurableObjectNamespace<Room>;
  /** The pages that may use it, with commas between. */ PAGES: string;
};
const NEW: Who = { as: "new", id: "", name: "" };
const line = (ws: WebSocket): Line => ({
  who: () => (ws.deserializeAttachment() as Who | null) ?? NEW,
  become: (w) => ws.serializeAttachment(w),
  send: (text) => ws.send(text),
  close: (code, why) => {
    try {
      ws.close(code, why);
    } catch {}
  },
});
export class Room extends DurableObject<Env> {
  // Serialize only presence changes. No remote call on the instrument message path.
  #pending = Promise.resolve();
  #room = room({
    presence: (event, hosted, guests) => {
      if (!this.env.MONITOR) return;
      const store = this.ctx.storage;
      const at = Date.now();
      if (event === "opened") void store.put("statsToken", crypto.randomUUID());
      const token = store.get<string>("statsToken"),
        since = store.get<number>("since");
      this.#pending = this.#pending
        .then(async () => {
          const [id, start] = await Promise.all([token, since]);
          if (!id || !start) return;
          const expires =
            event === "closed"
              ? 0
              : Math.min(
                  start + RULES.longest,
                  hosted ? Infinity : at + RULES.empty,
                );
          await this.env.MONITOR.getByName("summary").update({
            token: id,
            hosted,
            guests,
            expires,
            opened: event === "opened",
          });
        })
        .catch(() => console.warn("Room count update failed"));
      this.ctx.waitUntil(this.#pending);
    },
    lines: () =>
      this.ctx
        .getWebSockets()
        .filter((w) => w.readyState === WebSocket.OPEN)
        .map(line),
    get: (key) => this.ctx.storage.get(key),
    put: (key, value) => this.ctx.storage.put(key, value),
    wipe: async () => {
      await this.ctx.storage.deleteAlarm();
      await this.ctx.storage.deleteAll();
    },
    wake: (at) => this.ctx.storage.setAlarm(at),
  });
  async fetch(): Promise<Response> {
    if (this.#room.crowded())
      return new Response("The room is full", { status: 429 });
    const { 0: theirs, 1: ours } = new WebSocketPair();
    this.ctx.acceptWebSocket(ours);
    return new Response(null, { status: 101, webSocket: theirs });
  }
  webSocketMessage(ws: WebSocket, text: string | ArrayBuffer) {
    return this.#room.heard(line(ws), text);
  }
  async webSocketClose(ws: WebSocket) {
    await this.#room.gone(line(ws));
    try {
      ws.close();
    } catch {}
  }
  webSocketError(ws: WebSocket) {
    return this.#room.gone(line(ws));
  }
  alarm() {
    return this.#room.late();
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url),
      code = url.pathname.match(/^\/room\/([^/]+)$/)?.[1] ?? "";
    if (url.pathname === "/admin" || url.pathname === "/admin/")
      return admin(request, env);
    if (url.pathname === "/")
      return Response.json(
        { phase: "together", version: 1 },
        {
          headers: {
            "access-control-allow-origin": "*",
            "cache-control": "no-store",
          },
        },
      );
    if (!isCode(code))
      return new Response("There is nothing here", { status: 404 });
    if (request.headers.get("upgrade")?.toLowerCase() !== "websocket")
      return new Response("This is a line to play on, and not a page", {
        status: 426,
      });
    if (!welcome(request.headers.get("origin"), env.PAGES ?? ""))
      return new Response("Not from that page", { status: 403 });
    return env.ROOMS.getByName(code).fetch(request);
  },
} satisfies ExportedHandler<Env>;
