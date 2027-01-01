// The line to a room. It opens itself again when the net goes away for a while, and says so.
// What is said on it is in docs/together.md.
export const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
/** Six letters, as somebody writes them: in small ones, and with a space in the middle. */
export const codeIn = (v: string) => [...v.toUpperCase()].filter((c) => LETTERS.includes(c)).slice(0, 6).join("");
const drawn = (many: number, from: string) => {
  let out = "";
  // What does not go evenly into the letters is thrown away, so that none comes more often.
  const even = 256 - (256 % from.length);
  while (out.length < many) for (const b of crypto.getRandomValues(new Uint8Array(many * 2))) if (b < even && out.length < many) out += from[b % from.length];
  return out;
};
export const newCode = () => drawn(6, LETTERS);
export const newKey = () => drawn(40, "abcdefghijklmnopqrstuvwxyz0123456789");
const near = (h: string) => ["localhost", "127.0.0.1"].includes(h) || h.endsWith(".local") || /^(10|192\.168|172\.(1[6-9]|2\d|3[01]))(\.\d+)+$/.test(h);
/** An address of a server for rooms: https, or something in this house. */
export function serverIn(text: string): string | undefined {
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(text.trim()) ? text.trim() : "https://" + text.trim());
    if ((u.protocol === "https:" && /[^.]\.[^.]|^localhost$/.test(u.hostname)) || (u.protocol === "http:" && near(u.hostname))) return u.origin;
  } catch {}
}
export const BUILT = serverIn((import.meta.env?.VITE_TOGETHER as string | undefined) || "") ?? "";
const KEY = "phase-together";
export function server(): string {
  try { return serverIn(localStorage.getItem(KEY) || "") ?? BUILT; } catch { return BUILT; }
}
export function settle(at: string) {
  try { at && at !== BUILT ? localStorage.setItem(KEY, at) : localStorage.removeItem(KEY); } catch {}
}
/** What it means that the room closed the line, and that there is no use in trying again. */
export const ended: Record<number, string> = {
  4400: "Something went wrong on the line.",
  4403: "The one who plays has closed the door.",
  4404: "There is no such room. Look at the six letters once more.",
  4409: "The room was opened somewhere else.",
  4410: "They have stopped playing. Thank you for the music!",
  4429: "The room is full.",
};
export type Talk = ReturnType<typeof talk>;
export function talk(at: string, code: string, hello: () => object, on: { said: (m: any) => void; state: (s: "opening" | "open" | "lost") => void; over: (code: number) => void }) {
  let ws: WebSocket | undefined,
    tries = 0,
    shut = false,
    timer: ReturnType<typeof setTimeout> | undefined;
  function open() {
    clearTimeout(timer);
    if (shut) return;
    const w = (ws = new WebSocket(at.replace(/^http/, "ws") + "/room/" + code));
    w.onopen = () => w.send(JSON.stringify({ hello: hello() }));
    w.onmessage = ({ data }) => {
      if (w !== ws) return;
      let m: any;
      try { m = JSON.parse(data); } catch { return; }
      if (m?.in) (tries = 0), on.state("open");
      on.said(m);
    };
    w.onclose = (e) => {
      if (w !== ws || shut) return;
      if (ended[e.code]) return (shut = true), on.over(e.code);
      on.state("lost");
      timer = setTimeout(open, Math.min(8000, 400 * 2 ** tries++) * (0.7 + Math.random() * 0.6));
    };
  }
  // A telephone that wakes has usually lost its line without having heard of it.
  const woke = () => { if (!document.hidden && !shut && ws && ws.readyState > 1) open(); };
  document.addEventListener("visibilitychange", woke);
  window.addEventListener("online", woke);
  on.state("opening");
  open();
  return {
    send: (m: unknown) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); },
    /** How much is still on its way out. */
    get waiting() { return ws?.bufferedAmount ?? 0; },
    close() {
      shut = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", woke);
      window.removeEventListener("online", woke);
      ws?.close();
    },
  };
}
