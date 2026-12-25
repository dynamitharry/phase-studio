// Programs that people write or patch together themselves. They are made in the
// background, tried on a small picture first, and only take over when they
// work. What worked before stays on the screen until then.
import { faults, type Fault, type Texts } from "./patch/lab/host";
import type { Knob } from "./patch/lab/shader";

export type Verdict = { state: "making" | "fine" | "wrong" | "heavy" | "waiting"; faults: Fault[] };
/** What a thread says about the shader it wants to show. */
export type Wanted = {
  texts: Texts;
  /** The last text that worked, for when this one does not. */
  back?: Texts;
  knobs: Knob[];
  params: Record<string, number>;
  loops: boolean;
  /** From a file, and nobody has said yes to it. */
  held?: boolean;
};
type GL = WebGL2RenderingContext;
export type Program = { id: WebGLProgram; at: Map<string, WebGLUniformLocation | null> };
type Entry = Program & {
  source: string;
  parts: WebGLShader[];
  state: "linking" | "trial" | "fine" | "wrong" | "heavy";
  faults: Fault[];
  used: number;
  born: number;
  tries: number;
  strikes: number;
  doubt?: boolean;
  late?: number;
  mark?: Mark;
};
type Mark = { sync: WebGLSync; before?: WebGLSync; query?: WebGLQuery; at: number; seen: number; polls: number };

const verdicts = new Map<string, Verdict>();
/** How it went with a text, for the editor to show. */
export const verdictOf = (source: string): Verdict => (banned.has(source) ? heavy : (verdicts.get(source) ?? waiting));
const waiting: Verdict = { state: "waiting", faults: [] },
  heavy: Verdict = { state: "heavy", faults: [] };
/** Programs that stalled the graphics card. They are not run again before someone asks. */
const STOPPED = "phase-shaders-stopped",
  TRYING = "phase-shader-trying";
/** Remembered in the browser, so that a page that is opened again does not stall again.
 *  A program that was being tried when the page went away counts as well. */
const banned = new (class {
  #marks = new Set<string>();
  constructor() {
    try {
      const old = JSON.parse(localStorage.getItem(STOPPED) ?? "[]"),
        left = localStorage.getItem(TRYING);
      this.#marks = new Set([...(Array.isArray(old) ? old : []), ...(left ? [left] : [])]);
      if (left) this.#keep();
    } catch {}
  }
  #mark(source: string) {
    let h = 5381;
    for (let i = 0; i < source.length; i++) h = (h * 33) ^ source.charCodeAt(i);
    return source.length + "-" + (h >>> 0);
  }
  #keep() {
    try {
      localStorage.setItem(STOPPED, JSON.stringify([...this.#marks].slice(-40)));
      localStorage.removeItem(TRYING);
    } catch {}
  }
  has = (source: string) => this.#marks.size > 0 && this.#marks.has(this.#mark(source));
  add = (source: string) => (this.#marks.add(this.#mark(source)), this.#keep());
  delete = (source: string) => (this.#marks.delete(this.#mark(source)), this.#keep());
  trying(source?: string) {
    try {
      if (source) localStorage.setItem(TRYING, this.#mark(source));
      else localStorage.removeItem(TRYING);
    } catch {}
  }
})();
/** Whether the graphics card has given up, and has not come back yet. */
export const card = { lost: false };
export function retry(source: string) {
  banned.delete(source);
  verdicts.delete(source);
  wanted.add(source);
}
const wanted = new Set<string>();
let made = 0;
/** How many programs have been compiled. Turning a knob must not add to it. */
export const compiled = () => made;
/** A new program begins on a stamp and grows, so that a heavy one is found while it is
 *  still harmless. The last one is a quarter of a whole picture. */
export const trials: [w: number, h: number, ms: number][] = [[8, 5, 20], [32, 18, 20], [80, 45, 25], [160, 90, 30], [320, 180, 60]];
const STALL_MS = 700;

export function press(gl: GL, vertex: string, tools: { use: (p: Program) => void }) {
  const timer = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const all = new Map<string, Entry>();
  let corner: WebGLShader | undefined;
  const tell = (e: Entry) => verdicts.set(e.source, { state: e.state === "linking" || e.state === "trial" ? "making" : e.state, faults: e.faults });
  function drop(e: Entry) {
    if (e.state === "trial") banned.trying();
    if (e.mark) (gl.deleteSync(e.mark.sync), gl.deleteSync(e.mark.before ?? null), gl.deleteQuery(e.mark.query ?? null));
    for (const s of e.parts) gl.deleteShader(s);
    gl.deleteProgram(e.id);
    all.delete(e.source);
  }
  /** Has the graphics card got this far, and how long did it take? Counted from
   *  when it began, since other pictures may stand in line before it. */
  function reached(e: { mark?: Mark; late?: number }): number | undefined {
    const m = e.mark;
    if (!m || gl.isContextLost()) return;
    const now = performance.now(),
      last = m.seen;
    m.polls++;
    m.seen = now;
    if (m.before && gl.clientWaitSync(m.before, 0, 0) !== gl.TIMEOUT_EXPIRED) {
      gl.deleteSync(m.before);
      m.before = undefined;
      m.at = m.polls > 1 ? last : m.at;
    }
    if (m.before || gl.clientWaitSync(m.sync, 0, 0) === gl.TIMEOUT_EXPIRED) return;
    let own: number | undefined;
    if (m.query) {
      if (!gl.getQueryParameter(m.query, gl.QUERY_RESULT_AVAILABLE) && m.polls < 200) return;
      own = gl.getParameter(timer.GPU_DISJOINT_EXT) ? undefined : gl.getQueryParameter(m.query, gl.QUERY_RESULT) / 1e6;
      gl.deleteQuery(m.query);
    }
    gl.deleteSync(m.sync);
    e.mark = undefined;
    if (own !== undefined) return own;
    // Nobody asked for a while: the tab was out of sight, or everything stood still for
    // this very program. The first happens once, the second happens again.
    const took = now - m.at;
    if (m.polls > 1 || took < 60) return (e.late = 0), took;
    e.late = (e.late ?? 0) + 1;
    return e.late > 1 ? took : NaN;
  }
  function flag(e: { mark?: Mark }, draw?: () => void) {
    const query = draw && timer ? gl.createQuery()! : undefined,
      before = draw && !query ? (gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) ?? undefined) : undefined;
    if (query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    draw?.();
    if (query) gl.endQuery(timer.TIME_ELAPSED_EXT);
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    if (sync) e.mark = { sync, before, query, at: performance.now(), seen: performance.now(), polls: 0 };
  }
  /** The program for a text, on its way or done. `trusted` goes without a trial. */
  function ask(source: string, trusted = false): Entry {
    const now = performance.now();
    if (wanted.delete(source)) {
      const old = all.get(source);
      if (old) drop(old);
    }
    let e = all.get(source);
    if (!e) {
      const id = gl.createProgram()!;
      e = { id, at: new Map(), source, parts: [], state: "linking", faults: [], used: now, born: now, tries: 0, strikes: 0 };
      all.set(source, e);
      if (banned.has(source)) e.state = "heavy";
      else {
        made++;
        if (!corner) {
          corner = gl.createShader(gl.VERTEX_SHADER)!;
          gl.shaderSource(corner, vertex);
          gl.compileShader(corner);
        }
        const part = gl.createShader(gl.FRAGMENT_SHADER)!;
        gl.shaderSource(part, source);
        gl.compileShader(part);
        gl.attachShader(id, corner);
        gl.attachShader(id, part);
        gl.linkProgram(id);
        e.parts.push(part);
      }
      tell(e);
      return e;
    }
    e.used = now;
    if (e.state === "linking" && (!parallel || gl.getProgramParameter(e.id, parallel.COMPLETION_STATUS_KHR))) {
      if (gl.getProgramParameter(e.id, gl.LINK_STATUS)) e.state = trusted ? "fine" : "trial";
      else if (!gl.isContextLost()) {
        e.state = "wrong";
        e.faults = faults(gl.getShaderInfoLog(e.parts[0]) || gl.getProgramInfoLog(e.id) || "It could not be made ready");
      }
      for (const s of e.parts) gl.deleteShader(s);
      e.parts = [];
      tell(e);
    }
    return e;
  }
  /** Paint it small, and then a little larger. The first time warms it up, and is not counted. */
  function trial(e: Entry, draw: (w: number, h: number) => void) {
    if (e.state !== "trial") return;
    if (e.mark) {
      const took = reached(e);
      if (took === undefined || Number.isNaN(took)) return;
      const step = Math.max(0, e.tries++ - 1),
        // Without a clock on the graphics card it is counted in frames, two at the least.
        slow = took > (e.tries === 1 ? (timer ? 150 : 400) : timer ? trials[step][2] : Math.max(50, trials[step][2]));
      // One slow answer can be something else, unless it is very slow. Two cannot.
      if (slow && !e.doubt && took < 150) return (e.tries--, (e.doubt = true), undefined);
      if (!slow) e.doubt = false;
      if (!slow && e.tries <= trials.length) return;
      e.state = slow ? "heavy" : "fine";
      if (slow) banned.add(e.source);
      else banned.trying();
      e.born = performance.now();
      return tell(e);
    }
    if (!e.tries) banned.trying(e.source);
    const [w, h] = trials[Math.max(0, e.tries - 1)];
    flag(e, () => draw(w, h));
  }
  /** Watch over a program that plays. Answers with how long the last picture took. */
  function watch(e: Entry): number | undefined {
    if (!e.mark) return void flag(e);
    const took = reached(e);
    if (took === undefined || Number.isNaN(took)) return;
    e.strikes = took > STALL_MS ? e.strikes + 1 : 0;
    if (e.strikes > 1) {
      e.state = "heavy";
      banned.add(e.source);
      tell(e);
    }
    return took;
  }
  /** Programs that nobody has asked for in a while are let go, except those that are still shown. */
  function sweep(keep: Set<Entry>) {
    const now = performance.now();
    for (const e of all.values()) if (!keep.has(e) && now - e.used > (e.state === "linking" ? 1500 : 6000)) drop(e);
    if (verdicts.size > 300) for (const k of [...verdicts.keys()].slice(0, 200)) if (!all.has(k)) verdicts.delete(k);
  }
  /** The context is gone. Whatever had just started is the likely cause. */
  function lost() {
    const now = performance.now();
    for (const e of all.values()) if (e.state === "trial" || (e.state === "fine" && now - e.born < 6000)) banned.add(e.source);
    verdicts.clear();
  }
  const uniform = (p: Program, name: string) => {
    let at = p.at.get(name);
    if (at === undefined) p.at.set(name, (at = gl.getUniformLocation(p.id, name)));
    return at;
  };
  function set(p: Program, knob: Knob, value: number[]) {
    const at = uniform(p, knob.name);
    if (!at) return;
    if (knob.size === 1) gl.uniform1f(at, value[0]);
    else if (knob.size === 2) gl.uniform2fv(at, value);
    else if (knob.size === 3) gl.uniform3fv(at, value);
    else gl.uniform4fv(at, value);
  }
  return { ask, trial, watch, sweep, lost, set, use: tools.use, count: () => all.size };
}
export type Press = ReturnType<typeof press>;
export type { Entry };
