// A room where several people play one song. One computer makes all the sound and has the song;
// everybody else is a remote control. So nothing here knows anything about music: it lets people
// in, and carries what they press to the one who plays.
//
// The same program runs on Cloudflare (worker.ts) and on a computer (local.mjs).
// What is said on the line is in docs/together.md.

/** What is known about somebody, and lives as long as their line does, also while the room sleeps. */
export type Who = { as: "new" | "host" | "guest"; id: string; name: string };
export type Line = { who(): Who; become(w: Who): void; send(text: string): void; close(code: number, why: string): void };
export type Place = {
  lines(): Line[];
  presence?(event: "opened" | "changed" | "closed", hosted: boolean, guests: number): void;
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  /** Forget everything. */
  wipe(): Promise<void>;
  /** Call `late` then. */
  wake(at: number): Promise<void>;
};
export const RULES = {
  /** Beside the one who plays. */
  guests: 16,
  /** Letters in one message: from a guest, and from the one who has the song. */
  said: 64_000, told: 256_000,
  /** Messages a second from one guest, and how many at once. */
  often: 60, burst: 180,
  /** Without the one who plays, the room stands this long. */
  empty: 30 * 60e3,
  /** And never longer than this. */
  longest: 12 * 3600e3,
};
/** Without the letters and figures that look like each other. */
export const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const isCode = (v: string) => v.length === 6 && [...v].every((c) => LETTERS.includes(c));
/** Why a line was closed, for the page to put in words. */
export const CLOSED = { nobody: 4404, taken: 4409, full: 4429, rude: 4400, over: 4410, out: 4403 };

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
const hash = async (text: string) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
export const plain = (v: unknown, most = 24) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, "").trim().slice(0, most) : "");
const say = (l: Line, m: unknown) => { try { l.send(JSON.stringify(m)); } catch {} };

export function room(place: Place, now: () => number = Date.now) {
  const host = () => place.lines().find((l) => l.who().as === "host"),
    guests = () => place.lines().filter((l) => l.who().as === "guest"),
    /** How much each of them may still say. Forgotten when the room sleeps, and then nobody says anything. */
    left = new Map<string, { many: number; at: number }>();
  const people = () => guests().map((l) => ({ id: l.who().id, name: l.who().name }));
  const tell = () => { const h = host(); if (h) say(h, { people: people() }); };
  const report = (event: "opened" | "changed" | "closed" = "changed") =>
    place.presence?.(event, !!host(), guests().length);
  function mayTalk(id: string): boolean {
    const t = now(),
      b = left.get(id) ?? { many: RULES.burst, at: t };
    b.many = Math.min(RULES.burst, b.many + ((t - b.at) / 1000) * RULES.often);
    b.at = t;
    left.set(id, b);
    if (b.many < 1) return false;
    b.many--;
    return true;
  }
  const ends = async () => Math.min(((await place.get<number>("since")) ?? now()) + RULES.longest, host() ? Infinity : now() + RULES.empty);
  async function hello(l: Line, m: any) {
    if (typeof m.key === "string" && m.key.length >= 16 && m.key.length <= 100) {
      const mine = await hash(m.key),
        owner = await place.get<string>("owner");
      if (owner && owner !== mine) return l.close(CLOSED.taken, "That room is somebody else's");
      if (!owner) await place.put("owner", mine), await place.put("since", now());
      // The same person on a new line. The old one may hang for a while.
      for (const o of place.lines()) if (o !== l && o.who().as === "host") o.become({ as: "new", id: "", name: "" }), o.close(CLOSED.taken, "Opened somewhere else");
      l.become({ as: "host", id: "host", name: "" });
      say(l, { in: "host", people: people() });
      for (const g of guests()) say(g, { host: true });
      await place.wake(await ends());
      report(owner ? "changed" : "opened");
      return;
    }
    if (!(await place.get("owner"))) return l.close(CLOSED.nobody, "There is no such room");
    if (guests().length >= RULES.guests) return l.close(CLOSED.full, "The room is full");
    const id = crypto.randomUUID().slice(0, 8);
    l.become({ as: "guest", id, name: plain(m.name) || "Somebody" });
    say(l, { in: "guest", id, host: !!host(), stage: await place.get("stage") });
    tell();
    report();
  }
  return {
    /** Before a line is opened: more than could ever be let in. */
    crowded: () => place.lines().length >= RULES.guests + 8,
    async heard(l: Line, text: unknown) {
      const who = l.who();
      if (typeof text !== "string" || text.length > (who.as === "host" ? RULES.told : RULES.said)) return l.close(CLOSED.rude, "That is more than fits");
      // Too much at once is left out, and nobody is thrown out for eager fingers.
      if (who.as === "guest" && !mayTalk(who.id)) return;
      let m: any;
      try { m = JSON.parse(text); } catch {}
      if (!m || typeof m !== "object" || Array.isArray(m)) return l.close(CLOSED.rude, "That was not understood");
      if (who.as === "new") return hello(l, m.hello && typeof m.hello === "object" ? m.hello : {});
      if (who.as === "guest") {
        const h = host();
        // Who it is from is said here and not by themselves.
        if (h) say(h, { from: who.id, say: m.say ?? null });
        return;
      }
      if ("stage" in m) {
        await place.put("stage", m.stage);
        for (const g of guests()) say(g, { stage: m.stage });
      } else if ("tell" in m) {
        for (const g of guests()) if (!m.to || m.to === g.who().id) say(g, { tell: m.tell });
      } else if (typeof m.out === "string") {
        for (const g of guests()) if (g.who().id === m.out) g.become({ as: "new", id: "", name: "" }), g.close(CLOSED.out, "The one who plays closed the door");
        tell();
        report();
      } else if (m.over) {
        for (const o of place.lines()) if (o !== l) o.close(CLOSED.over, "They stopped playing");
        report("closed");
        await place.wipe();
        l.close(1000, "Over");
      }
    },
    /** A line is gone. */
    async gone(l: Line) {
      const who = l.who();
      l.become({ as: "new", id: "", name: "" });
      left.delete(who.id);
      if (who.as === "guest") {
        const h = host();
        if (h) say(h, { left: who.id, people: people() });
      } else if (who.as === "host") {
        for (const g of guests()) say(g, { host: false });
        if (await place.get("owner")) await place.wake(await ends());
      }
      if (who.as !== "new") report();
    },
    /** The time that was asked for with `wake` has come. */
    async late() {
      if (!(await place.get("owner"))) return;
      const since = (await place.get<number>("since")) ?? 0;
      if (host() && now() - since < RULES.longest) return place.wake(since + RULES.longest);
      for (const o of place.lines()) o.close(CLOSED.over, "The room has closed");
      report("closed");
      await place.wipe();
    },
  };
}
/** Who may open a line: pages of Phase, and pages on this very computer. Nobody else's page. */
export function welcome(origin: string | null, pages: string): boolean {
  if (!origin) return false;
  try {
    const u = new URL(origin);
    return ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname) || pages.split(",").some((p) => p.trim().replace(/\/+$/, "") === u.origin);
  } catch {
    return false;
  }
}
