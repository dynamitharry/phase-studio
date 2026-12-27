// What the studio asks the Exchange for. Without one, or without a net, everything else
// in Phase goes on as before.
import { signature } from "./maker";
export type Entry = {
  id: string; maker: string; kind: string; kinds: string[]; name: string; by: string; licence: string; tags: string[]; version: string; revision: number; bytes: number; made: number; changed: number; preview: boolean;
};
export type Whole = Entry & {
  credit: string; about: string; how: string; uid: string; sha256: string; state: "open" | "held" | "withdrawn" | "removed"; why: string; link?: string;
  origins: { item: string; id: string; name: string; by: string; licence: string; version: string; entry?: string }[];
  detail: { items: { kind: string; name: string }[]; many: number; files: { kind: string; name: string; by?: string; licence?: string; left?: boolean }[]; library: string[]; recordings: boolean };
  versions?: { revision: number; version: string; bytes: number; made: number }[];
};
const AT = "phase-exchange",
  built = (import.meta.env.VITE_EXCHANGE as string | undefined) ?? "";
/** An address that can be used: https, or this very computer. */
export function addressIn(text: string): string | undefined {
  try {
    const u = new URL(text.trim());
    if (u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname))) return u.origin + u.pathname.replace(/\/+$/, "");
  } catch {}
}
const first = () => {
  try {
    return addressIn(localStorage.getItem(AT) ?? "") ?? addressIn(built) ?? "";
  } catch {
    return addressIn(built) ?? "";
  }
};
export const exchange = $state({ at: first() });
export function settle(address: string) {
  const at = addressIn(address);
  if (address && !at) throw Error("An address begins with https://.");
  at ? localStorage.setItem(AT, at) : localStorage.removeItem(AT);
  exchange.at = at ?? addressIn(built) ?? "";
}
export class Told extends Error {
  constructor(text: string, readonly status: number, readonly id?: string) {
    super(text);
  }
}
async function ask(method: string, path: string, more: { body?: Uint8Array<ArrayBuffer>; signed?: boolean; signal?: AbortSignal } = {}): Promise<Response> {
  if (!exchange.at) throw new Told("This Phase has no Exchange.", 0);
  const url = new URL(exchange.at + path);
  let res: Response;
  try {
    res = await fetch(url, { method, body: more.body, signal: more.signal, credentials: "omit", referrerPolicy: "no-referrer", headers: more.signed ? { authorization: await signature(method, url.pathname, more.body ?? new Uint8Array()) } : {} });
  } catch (e) {
    if (more.signal?.aborted) throw e;
    throw new Told("The Exchange does not answer. Everything of yours is here as always.", 0);
  }
  if (res.ok) return res;
  const said = await res.json().catch(() => ({}));
  throw new Told(typeof said.error === "string" ? said.error : "The Exchange could not do that. Try again in a while.", res.status, said.id);
}
const json = async <T>(r: Promise<Response>): Promise<T> => (await r).json();
export const browse = (q: { q?: string; kind?: string; tag?: string; maker?: string; after?: string }, signal?: AbortSignal) =>
  json<{ items: Entry[]; after?: string }>(ask("GET", "/v1/items?" + new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]), { signal }));
export const entry = (id: string) => json<Whole>(ask("GET", `/v1/items/${encodeURIComponent(id)}`));
export const previewOf = (e: Entry) => (e.preview ? `${exchange.at}/v1/items/${e.id}/preview?${e.revision}` : "");
export async function packageOf(e: Whole): Promise<Uint8Array<ArrayBuffer>> {
  const data = new Uint8Array(await (await ask("GET", `/v1/items/${e.id}/package`)).arrayBuffer()),
    sum = [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map((v) => v.toString(16).padStart(2, "0")).join("");
  if (sum !== e.sha256) throw Error("It has changed since it was shown. Look at it again.");
  return data;
}
export const mine = () => json<{ maker: string; moderates: boolean; items: Whole[] }>(ask("GET", "/v1/mine", { signed: true }));
/** Give it out, or give out a new version of it. */
export const publish = (body: Uint8Array<ArrayBuffer>, id?: string) => json<Whole>(ask(id ? "PUT" : "POST", "/v1/items" + (id ? "/" + id : ""), { body, signed: true }));
export const withdraw = (id: string) => json(ask("DELETE", `/v1/items/${id}`, { signed: true }));
const said = (v: unknown) => new TextEncoder().encode(JSON.stringify(v));
export const report = (id: string, reason: string, words: string) => json(ask("POST", `/v1/items/${id}/report`, { body: said({ reason, words }) }));
export const reports = () => json<{ reports: { id: string; reason: string; words: string; made: number; item: Whole }[] }>(ask("GET", "/v1/reports", { signed: true }));
export const moderate = (id: string, does: string, why: string) => json(ask("POST", `/v1/items/${id}/moderate`, { body: said({ does, why }), signed: true }));
/** The link that opens it in this Phase. */
export const linkTo = (id: string) => `${location.origin}${location.pathname}#exchange=${id}`;
export const linked = (hash: string) => /^#exchange=([\w-]{8,40})$/.exec(hash)?.[1];
/** The entry that a kept thing came from, when it lies on this Exchange. */
export const cameFrom = (url: string | undefined) => (url ? linked(new URL(url).hash) : undefined);
/** The next number: 1 to 2, 1.4 to 1.5. */
export const following = (v: string) => (/\d+$/.test(v) ? v.replace(/\d+$/, (n) => String(+n + 1)) : v + " 2");
