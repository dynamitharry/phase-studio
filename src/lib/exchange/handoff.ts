// Publishing, and looking after what one has published, at an Exchange with passkeys. That is done
// on a page of the Exchange, in a window of its own, so that nobody is ever signed in to Studio.
//
// The two talk with messages. Studio only listens to the window it opened itself, at the address
// of that Exchange, and only when the word it gave to that window comes back. It hears whether
// something was published, and never who is signed in.
import { askSure } from "../question.svelte";
import { exchange, publish } from "./client.svelte";
import { maker, proof } from "./maker";
import { openPage } from "../opening";

export type Offer = {
  /** What is to be published. It is put together while the page loads. */
  pack?: () => Promise<Uint8Array<ArrayBuffer>>;
  /** The entry that this is a new version of. */
  entry?: string;
  published?: (id: string) => void;
  /** The window is gone. `reached` says whether it ever answered. */
  closed?: (reached: boolean) => void;
};
/** Must be called right as somebody presses a button, or the browser does not open anything.
 *  Says false when it did not. */
export function handOff(way: "/publish" | "/you", o: Offer = {}): boolean {
  const at = exchange.at,
    origin = new URL(at).origin,
    request = [...crypto.getRandomValues(new Uint8Array(16))].map((v) => v.toString(16).padStart(2, "0")).join(""),
    // After #, where it is not sent to anybody.
    win = openPage(`${at}${way}#r=${request}`, "_blank");
  if (!win) return false;
  let reached = false,
    bytes: Uint8Array<ArrayBuffer> | undefined,
    busy = false;
  const tell = (type: string, more: object = {}, hand: Transferable[] = []) => win.postMessage({ phaseHandoff: 1, request, type, ...more }, origin, hand),
    // Begun at once. What goes wrong is told when the page asks for it.
    packed = o.pack?.();
  packed?.catch(() => {});
  async function heard(e: MessageEvent) {
    const m = e.data;
    if (e.source !== win || e.origin !== origin || m?.phaseHandoff !== 1 || m.request !== request) return;
    if (m.type === "ready") {
      reached = true;
      const me = await maker();
      tell("offer", { op: o.entry ? "version" : "new", entry: o.entry, key: me?.id });
      if (!packed) return;
      try {
        bytes = await packed;
        const copy = bytes.slice().buffer;
        tell("package", { bytes: copy }, [copy]);
      } catch (x) {
        tell("failed", { text: (x as Error).message });
      }
    } else if (m.type === "bykey" && bytes && !busy) {
      // With the key that is here, as it was before there were passkeys.
      busy = true;
      try {
        tell("done", { id: (await publish(bytes, o.entry)).id });
      } catch (x) {
        tell("wrong", { text: (x as Error).message });
      }
      busy = false;
    } else if (m.type === "prove" && way === "/you" && typeof m.challenge === "string" && /^[\w-]{20,100}$/.test(m.challenge) && !busy) {
      busy = true;
      window.focus();
      const yes = await askSure("Let your passkey use this key?", `The page at ${origin.replace("https://", "")} asks to link the key in this Studio to a passkey. Whoever has that passkey can then change what the key has published. The key itself stays here. Say no if you did not ask for this just now.`, "Link them", false);
      tell("proof", yes ? await proof(origin, m.challenge) : {});
      busy = false;
    } else if (m.type === "published" && typeof m.id === "string" && /^[\w-]{8,40}$/.test(m.id)) o.published?.(m.id);
  }
  const over = setInterval(() => {
    if (!win.closed) return;
    clearInterval(over);
    removeEventListener("message", heard);
    o.closed?.(reached);
  }, 400);
  addEventListener("message", heard);
  return true;
}
