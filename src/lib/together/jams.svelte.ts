// What is on trial in each song, and the song without it: for the autosave, for files, for
// versions and for everything else that leaves this page.
import type { Project } from "../projects";
import { compile } from "../patch/compile";
import { sameCurve } from "../curves";
import { clean, curveIn, isEmpty, nothing, withCurve, type Jam } from "./jam";

let jams = $state.raw<Record<string, Jam>>({});
const KEY = "phase-together-jam",
  /** What was left from the last time, when somebody has begun to write before it was decided about. */
  OLD = "phase-together-jam-before";
const stored = (key: string): Record<string, Jam> => { try { return JSON.parse(localStorage.getItem(key) ?? "{}") ?? {}; } catch { return {}; } },
  fine = (j: any): Jam | undefined => (j && typeof j.marks === "object" && Array.isArray(j.extra) && Array.isArray(j.turned) && !isEmpty(j) ? j : undefined);
function setOld(id: string, j?: Jam) {
  const { [id]: _, ...rest } = stored(OLD), all = j ? { ...rest, [id]: j } : rest;
  try { Object.keys(all).length ? localStorage.setItem(OLD, JSON.stringify(all)) : localStorage.removeItem(OLD); } catch {}
}
export const jamOf = (id: string): Jam => jams[id] ?? nothing();
/** Songs where what was left from the last time has been put back, forgotten or written over. */
const settled = new Set<string>();
export function setJam(id: string, j: Jam) {
  // They are somewhere else from now on, and can still be put back.
  if (!settled.has(id)) { const j = fine(stored(KEY)[id]); if (j) setOld(id, j); }
  const { [id]: _, ...rest } = jams;
  jams = isEmpty(j) ? rest : { ...rest, [id]: j };
  settled.add(id);
  rescue();
}
export const anyJam = () => Object.keys(jams).length > 0;
/** A copy on this computer, and nowhere else, for when the page is loaded anew. It is not a part of any song. */
let timer: ReturnType<typeof setTimeout> | undefined;
function rescue() {
  clearTimeout(timer);
  timer = setTimeout(now, 300);
}
function now() {
  try {
    // What waits in other songs is still there for them.
    const old = Object.entries(JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}).filter(([id]) => !settled.has(id)),
      all = { ...Object.fromEntries(old), ...jams };
    Object.keys(all).length ? localStorage.setItem(KEY, JSON.stringify(all)) : localStorage.removeItem(KEY);
  } catch {}
}
export function forgetLeft(id: string) {
  setOld(id);
  settled.add(id);
  now();
  jams = { ...jams };
}
if (typeof window !== "undefined") window.addEventListener("pagehide", () => { if (timer) now(); });
/** What was on trial when the page went away. */
export const left = (id: string): Jam | undefined => (settled.has(id) ? undefined : fine(stored(KEY)[id])) ?? fine(stored(OLD)[id]);
const known = new WeakMap<object, { jam: Jam; out: Project }>();
/** A plain project as it is without anybody's trials. The same one, when there are none. */
export function accepted(p: Project): Project {
  const jam = jams[p.id];
  if (!jam) return p;
  const old = known.get(p);
  if (old?.jam === jam) return old.out;
  let out: Project = p;
  const own = p.patch && p.patch.code === p.code;
  if (p.patch && (jam.extra.length || Object.keys(jam.marks).length)) {
    const patch = clean(p.patch, jam),
      code = patch === p.patch ? p.patch.code : compile(patch, p.name + " · patched in Phase").code,
      // The patch has every slider already. By another place in the code they would be somebody else's.
      values = Object.fromEntries(Object.entries(p.controls.values).filter(([k]) => { const [is, id, key] = k.split("/"); return is === "node" ? !jam.marks[id]?.some((m) => m.key === key) : !own || code === p.code; }));
    out = { ...p, patch: { ...patch, code }, ...(own ? { code } : {}), controls: { ...p.controls, values } };
  }
  for (const t of jam.turned) {
    const cut = t.to.lastIndexOf("/"),
      [id, key] = t.to.startsWith("fx/") ? [t.to.slice(3, cut), t.to.slice(cut + 1)] : [t.to.slice(4), ""];
    if (key) {
      const { [key]: now, ...rest } = (out.controls.fx[id] ?? {}) as Record<string, number>;
      if (now === undefined || Math.abs(now - t.now) > 0.006) continue;
      out = { ...out, controls: { ...out.controls, fx: { ...out.controls.fx, [id]: t.base === undefined ? rest : { ...rest, [key]: t.base } } } };
    } else if (out.mix[id] && Math.abs(out.mix[id].volume / 100 - t.now) < 0.006 && t.base !== undefined) out = { ...out, mix: { ...out.mix, [id]: { ...out.mix[id], volume: Math.round(t.base * 100) } } };
  }
  for (const t of jam.drawn ?? []) if (sameCurve(curveIn(out.controls, t.to), t.now)) out = { ...out, controls: withCurve(out.controls, t.to, t.base) };
  known.set(p, { jam, out });
  return out;
}
