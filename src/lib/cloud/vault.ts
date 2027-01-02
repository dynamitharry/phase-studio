// The way to what is kept sealed. The keys, the sealing and who is signed in are in a page of the
// Exchange that lies in a frame here and is never seen. Studio sends it pieces of a song and is given
// pieces of a song, and hears nothing else. It reaches the songs that somebody has chosen on the
// Exchange's own page, in this browser, and no others.
import { openPage } from "../opening";

/** out: sign in again. none: no library yet. locked: it has to be opened here. denied: not for this identity.
 *  unlinked: this browser has not been let in to that song. offline: try later. */
export type Code = "out" | "denied" | "none" | "locked" | "unlinked" | "offline" | "full" | "projects" | "day" | "differs" | "missing" | "deleted" | "gone" | "sealed" | "newer" | "other" | "again" | "refused";
export class Shut extends Error {
  constructor(readonly code: Code, text: string) {
    super(text);
  }
}
export type Head = { head: number; state: "open" | "deleted"; /** Less than this browser has seen before. */ older: boolean; changed: number; name?: string; device?: string; bytes?: number };
export type Kept = { n: number; made: number; until: number; name: string; device: string; bytes: number };

type Line = { ask: (does: string, what?: object, hand?: Transferable[]) => Promise<any>; end: () => void };
let line: Promise<Line> | undefined,
  to = "";
function opened(at: string): Promise<Line> {
  return new Promise((done, no) => {
    const origin = new URL(at).origin,
      frame = document.createElement("iframe"),
      waiting = new Map<number, { ok: (v: any) => void; no: (e: Error) => void; timer: ReturnType<typeof setTimeout> }>();
    let port: MessagePort | undefined,
      turn = 0;
    const end = (why = new Shut("offline", "The cloud does not answer. Everything is on this device, and is sent when it does.")) => {
      clearTimeout(late), removeEventListener("message", hear), port?.close(), frame.remove();
      for (const w of waiting.values()) clearTimeout(w.timer), w.no(why);
      waiting.clear();
      line = undefined;
      no(why);
    };
    const late = setTimeout(end, 20000);
    const ask: Line["ask"] = (does, what = {}, hand = []) =>
      new Promise((ok, not) => {
        const id = ++turn;
        // A large piece on a slow line takes its time. After that the frame is made anew.
        waiting.set(id, { ok, no: not, timer: setTimeout(() => end(), 180000) });
        port!.postMessage({ id, does, with: what }, hand);
      });
    function hear(e: MessageEvent) {
      if (e.source !== frame.contentWindow || e.origin !== origin || e.data?.phaseVault !== 1 || e.data.ready !== true || port) return;
      const c = new MessageChannel();
      port = c.port1;
      port.onmessage = ({ data: m }) => {
        if (m?.broken) return end();
        if (m?.hello) return clearTimeout(late), done({ ask, end });
        const w = waiting.get(m?.id);
        if (!w) return;
        waiting.delete(m.id), clearTimeout(w.timer);
        m.wrong ? w.no(new Shut(m.wrong.code, String(m.wrong.text))) : w.ok(m.got);
      };
      frame.contentWindow!.postMessage({ phaseVault: 1 }, origin, [c.port2]);
    }
    addEventListener("message", hear);
    frame.hidden = true;
    frame.title = "Phase vault";
    frame.setAttribute("aria-hidden", "true");
    frame.tabIndex = -1;
    frame.src = at + "/vault";
    document.body.append(frame);
  });
}
/** Ask it for something. The frame is made the first time, and again if it has gone. */
export async function vault<T = any>(at: string, does: string, what?: object, hand?: Transferable[]): Promise<T> {
  if (to !== at) void line?.then((l) => l.end(), () => {}), (line = undefined), (to = at);
  return (await (line ??= opened(at))).ask(does, what, hand);
}
export const shut = () => (void line?.then((l) => l.end(), () => {}), (line = undefined));

export type Offer = { op: "open" } | { op: "sync"; song: { id: string; name: string; bytes: number; files: number; missing: string[]; outside: string[] } };
/** The page where somebody signs in, opens their library and chooses. Call it right as a button is
 *  pressed, or the browser does not open anything. Says false when it did not. */
export function openCloud(at: string, offer: Offer, heard: (type: "linked" | "fetch" | "changed", m: { project: string; n: number }) => void, closed: () => void): boolean {
  const origin = new URL(at).origin,
    request = [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, "0")).join(""),
    win = openPage(`${at}/cloud#r=${request}`, "_blank");
  if (!win) return false;
  // The page looks for the frame here, since in some browsers what it remembers has to be lent to it.
  const warm = () => void vault(at, "state").catch(() => {});
  warm();
  function hear(e: MessageEvent) {
    const m = e.data;
    if (e.source !== win || e.origin !== origin || m?.phaseHandoff !== 1 || m.request !== request) return;
    if (m.type === "ready") win!.postMessage({ phaseHandoff: 1, request, type: "offer", ...offer }, origin);
    else if (m.type === "changed") {
      heard("changed", { project: "", n: 0 });
      warm();
    }
    else if ((m.type === "linked" || m.type === "fetch") && /^[\w-]{16,64}$/.test(m.project)) heard(m.type, { project: m.project, n: Number.isInteger(m.n) ? m.n : 0 });
  }
  const over = setInterval(() => {
    if (!win.closed) return;
    clearInterval(over);
    removeEventListener("message", hear);
    closed();
  }, 400);
  addEventListener("message", hear);
  return true;
}
