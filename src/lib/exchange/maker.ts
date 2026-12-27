// Whoever publishes is a key. It is made here the first time somebody publishes, stays
// in this browser, and can be saved to a file to be used in another one.
import { get, set } from "idb-keyval";

const KEY = "phase-maker";
type Kept = { secret: JsonWebKey; key: string; id: string };
const how = { name: "ECDSA", namedCurve: "P-256" } as const,
  text = (s: string) => new TextEncoder().encode(s),
  safe = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", ""),
  hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((v) => v.toString(16).padStart(2, "0")).join("");
let kept: Kept | undefined;
async function described(secret: JsonWebKey): Promise<Kept> {
  const { kty, crv, x, y } = secret,
    spki = await crypto.subtle.exportKey("spki", await crypto.subtle.importKey("jwk", { kty, crv, x, y }, how, true, ["verify"]));
  return { secret, key: safe(spki), id: hex(await crypto.subtle.digest("SHA-256", spki)).slice(0, 32) };
}
/** The key that is here, if there is one. */
export const maker = async (): Promise<Kept | undefined> => (kept ??= await get<Kept>(KEY));
async function made(): Promise<Kept> {
  const there = await maker();
  if (there) return there;
  const pair = await crypto.subtle.generateKey(how, true, ["sign", "verify"]),
    next = await described(await crypto.subtle.exportKey("jwk", pair.privateKey));
  await set(KEY, next);
  return (kept = next);
}
/** The line that says who asks, over everything that is asked and which Exchange it is for. One
 *  Exchange can then not go on to another with it. */
export async function signature(method: string, host: string, path: string, body: Uint8Array<ArrayBuffer>): Promise<string> {
  const me = await made(),
    time = String(Date.now()),
    said = [method, path, time, hex(await crypto.subtle.digest("SHA-256", body)), host].join("\n"),
    key = await crypto.subtle.importKey("jwk", me.secret, how, false, ["sign"]);
  return `Phase key=${me.key}, time=${time}, at=${host}, sign=${safe(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, text(said)))}`;
}
/** Shows an Exchange once that this key is here, so that it can be linked to a passkey there. The words
 *  cannot be taken for a request, and are of no use at another Exchange or another time. */
export async function proof(at: string, challenge: string): Promise<{ key: string; sign: string } | undefined> {
  const me = await maker();
  if (!me) return;
  const key = await crypto.subtle.importKey("jwk", me.secret, how, false, ["sign"]);
  return { key: me.key, sign: safe(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, text(["phase-exchange-link", "1", at, me.id, challenge].join("\n")))) };
}
export async function keyFile(): Promise<Blob> {
  return new Blob([JSON.stringify({ kind: "phase-maker-key", version: 1, about: "Whoever has this file can publish and take back in your name. Keep it to yourself.", secret: (await made()).secret }, null, 2)], { type: "application/json" });
}
export async function useKey(file: string): Promise<void> {
  let next: Kept;
  try {
    const raw = JSON.parse(file);
    if (raw.kind !== "phase-maker-key") throw 0;
    next = await described(raw.secret);
    await crypto.subtle.importKey("jwk", raw.secret, how, false, ["sign"]);
  } catch {
    throw Error("This is not a key from Phase.");
  }
  await set(KEY, next);
  kept = next;
}
