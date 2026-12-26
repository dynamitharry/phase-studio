// A room with sounds in it, and somebody who listens. Plain data and the sums
// that say how loud each sound is and where it comes from. Metres, seconds and
// degrees. x is to the right on the plan, z is away from you and y is up.
export type Spot = [x: number, y: number, z: number];
/** How a sound moves by itself: round its place, or along a line that was drawn. */
export type Path = { kind: "circle" | "drawn"; points: [x: number, z: number][]; far: number; bars: number; back?: boolean };
/** It goes where something in a World goes. The last place is kept, in case the thing is gone. */
export type Hung = { world: string; thing: string; scale: number; last?: Spot };
export type Source = {
  /** The module that feeds the mixer, or the name of a track in written code. */
  id: string;
  at: Spot;
  /** 0 is a point, 1 is all around. */
  spread: number;
  /** Which way it faces, and how much that matters. */
  aim: number;
  beam: number;
  path?: Path;
  on?: Hung;
};
export type Wall = { id: string; a: [number, number]; b: [number, number]; /** 0 is stone, 1 is cloth. */ soft: number };
export type Room = { size: number; decay: number; absorb: number; amount: number };
export type Listener = { at: Spot; turn: number; home: [number, number]; still: boolean; /** A World whose camera it follows. */ follow: string; scale: number };
export type Mode = "headphones" | "speakers" | "bypass";
export type Space = {
  on: boolean;
  mode: Mode;
  /** How fast it gets softer with distance. 1 is as outdoors. */
  falloff: number;
  /** Nearer than this it gets no louder. */
  near: number;
  /** How much passing sounds bend in pitch. 0 keeps everything in tune. */
  doppler: number;
  listener: Listener;
  sources: Source[];
  walls: Wall[];
  room: Room;
};
/** The plan reaches this far from its middle. */
export const REACH = 10,
  HIGH = 5,
  MOST_WALLS = 8,
  /** Sounds that are placed at a time. The rest stay in the middle. */
  MOST_PLACED = 16,
  EAR = 1.6;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  mix = (a: number, b: number, t: number) => a + (b - a) * t,
  rad = Math.PI / 180;
/** The short way round from one direction to another. */
const turnBetween = (a: number, b: number, t: number) => a + ((((b - a + 180) % 360) + 360) % 360 - 180) * t;

export const space = (): Space => ({
  on: false,
  mode: "headphones",
  falloff: 1,
  near: 1,
  doppler: 0,
  listener: { at: [0, EAR, 0], turn: 0, home: [0, 0], still: false, follow: "", scale: 2 },
  sources: [],
  walls: [],
  room: { size: 8, decay: 1.4, absorb: 0.4, amount: 0.25 },
});
export const source = (id: string, at: Spot, more: Partial<Source> = {}): Source => ({ id, at, spread: 0.15, aim: 180, beam: 0, ...more });
/** Rooms to begin from. */
export const rooms: { name: string; says: string; room: Room }[] = [
  { name: "Outdoors", says: "No walls at all", room: { size: 20, decay: 0.3, absorb: 0.9, amount: 0 } },
  { name: "Curtained room", says: "Small and soft", room: { size: 5, decay: 0.5, absorb: 0.9, amount: 0.22 } },
  { name: "Tiled hall", says: "Hard, bright and long", room: { size: 12, decay: 2.8, absorb: 0.08, amount: 0.42 } },
  { name: "Stone church", says: "Large and dark", room: { size: 24, decay: 5, absorb: 0.55, amount: 0.5 } },
];

// --- where things are ---------------------------------------------------------
/** Where a sound is at this moment of the song, in cycles. Something it hangs on goes first. */
export function placeOf(s: Source, cycle: number, carried?: (on: Hung) => Spot | undefined): Spot {
  if (s.on) return carried?.(s.on) ?? s.on.last ?? s.at;
  const p = s.path;
  if (!p) return s.at;
  const t = (((cycle / Math.max(0.25, p.bars)) % 1) + 1) % 1;
  if (p.kind === "circle") {
    const a = (p.back ? -1 : 1) * t * Math.PI * 2;
    return [s.at[0] + Math.sin(a) * p.far, s.at[1], s.at[2] + Math.cos(a) * p.far];
  }
  if (p.points.length < 2) return s.at;
  // To the end and home again along the same line, or round and round.
  const line = p.back ? p.points : [...p.points, p.points[0]],
    u = p.back ? 1 - Math.abs(1 - 2 * t) : t,
    long = line.slice(1).map((q, i) => Math.hypot(q[0] - line[i][0], q[1] - line[i][1])),
    total = long.reduce((a, b) => a + b, 0);
  let left = u * total;
  for (let i = 0; i < long.length; i++) {
    if (left <= long[i] || i === long.length - 1) {
      const k = long[i] ? clamp(left / long[i]) : 0;
      return [mix(line[i][0], line[i + 1][0], k), s.at[1], mix(line[i][1], line[i + 1][1], k)];
    }
    left -= long[i];
  }
  return s.at;
}
export const listening = (l: Listener): { at: Spot; turn: number } => (l.still ? { at: [l.home[0], l.at[1], l.home[1]], turn: l.turn } : { at: l.at, turn: l.turn });

// --- what is heard ------------------------------------------------------------
export type Heard = {
  dist: number;
  /** How loud, where 1 is as it was made. */
  gain: number;
  /** Straight ahead is 0, to the right is 90 and behind is 180. */
  angle: number;
  /** To the listener: right, up and ahead, one metre long. */
  way: Spot;
  /** How much of it comes from one direction. Right on top of it there is none. */
  point: number;
  /** How much of a wall is in the way, and how soft the walls are. */
  hidden: number;
  /** Everything above this is lost, in hertz. */
  dull: number;
  walls: string[];
};
const crosses = (a: [number, number], b: [number, number], c: [number, number], d: [number, number]) => {
  const side = (p: [number, number], q: [number, number], r: [number, number]) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
};
/** How much of the way is shut, 0 to 1. Around an edge it goes over little by little. */
function shut(w: Wall, from: Spot, to: Spot): number {
  const dx = to[0] - from[0],
    dz = to[2] - from[2],
    long = Math.hypot(dx, dz) || 1,
    nx = -dz / long,
    nz = dx / long;
  let n = 0;
  for (let i = -4; i <= 4; i++) {
    const o = i * 0.14;
    if (crosses([from[0] + nx * o, from[2] + nz * o], [to[0] + nx * o, to[2] + nz * o], w.a, w.b)) n++;
  }
  return n / 9;
}
export function hear(s: Source, at: Spot, l: { at: Spot; turn: number }, room: Pick<Space, "falloff" | "near" | "walls">): Heard {
  const d = [at[0] - l.at[0], at[1] - l.at[1], at[2] - l.at[2]],
    dist = Math.hypot(d[0], d[1], d[2]),
    near = Math.max(0.2, room.near),
    c = Math.cos(l.turn * rad),
    n = Math.sin(l.turn * rad),
    right = d[0] * c - d[2] * n,
    ahead = d[0] * n + d[2] * c;
  let gain = (near / Math.max(near, dist)) ** room.falloff;
  if (s.beam && dist > 1e-6) {
    // How far from its front we stand. Very near there is no front.
    const toUs = Math.atan2(-d[0], -d[2]) / rad,
      off = Math.abs(turnBetween(s.aim, toUs, 1) - s.aim);
    gain *= 1 - s.beam * clamp(dist / near) * 0.9 * (0.5 - 0.5 * Math.cos(off * rad));
  }
  let hidden = 0,
    open = 1,
    dull = 20000;
  const walls: string[] = [];
  for (const w of room.walls) {
    const k = shut(w, at, l.at);
    if (!k) continue;
    walls.push(w.id);
    hidden = Math.max(hidden, k);
    // Cloth takes the treble and lets the rest through. Stone takes nearly all.
    open *= 1 - k * mix(0.78, 0.3, w.soft);
    dull = Math.min(dull, 20000 * (mix(420, 1900, w.soft) / 20000) ** k);
  }
  gain *= open;
  const on = clamp(dist / near),
    point = (1 - s.spread) * on * on * (3 - 2 * on);
  return { dist, gain, angle: Math.atan2(right, ahead) / rad, way: dist > 1e-6 ? [right / dist, d[1] / dist, ahead / dist] : [0, 0, 1], point, hidden, dull, walls };
}
/** For two speakers: from left to right, and a little duller behind. */
export function panned(h: Heard): { pan: number; dull: number } {
  const behind = clamp(-h.way[2]) * h.point;
  return { pan: clamp(h.way[0] * h.point, -1, 1), dull: Math.min(h.dull, mix(20000, 5200, behind)) };
}
export const db = (gain: number) => (gain > 1e-4 ? 20 * Math.log10(gain) : -80);
/** How long the sound is on its way. */
export const delayOf = (dist: number, amount: number) => clamp((dist / 343) * amount, 0, 0.2);
/** One step of a delay towards where it should be. Never faster than one semitone of bend. */
export const BEND = 2 ** (1 / 12) - 1;
export function bent(now: number, goal: number, dt: number, amount: number): number {
  const most = Math.max(0.004, BEND * Math.min(1, amount || 0.1)) * dt;
  return now + clamp(goal - now, -most, most);
}

// --- between two scenes -------------------------------------------------------
/** The room of a scene on its way to the next one. What only one of them has stays with it. */
export function blend<T extends Space | undefined>(a: T, b: T, t: number): T {
  if (!a || !b) return (t < 0.5 ? (a ?? b) : (b ?? a)) as T;
  if (t <= 0) return a;
  if (t >= 1) return b;
  const near = t < 0.5 ? a : b,
    spot = (x: Spot, y: Spot): Spot => [0, 1, 2].map((i) => mix(x[i], y[i], t)) as Spot;
  return {
    ...near,
    falloff: mix(a.falloff, b.falloff, t),
    near: mix(a.near, b.near, t),
    doppler: mix(a.doppler, b.doppler, t),
    listener: { ...near.listener, at: spot(a.listener.at, b.listener.at), turn: turnBetween(a.listener.turn, b.listener.turn, t), scale: mix(a.listener.scale, b.listener.scale, t) },
    room: { size: mix(a.room.size, b.room.size, t), decay: mix(a.room.decay, b.room.decay, t), absorb: mix(a.room.absorb, b.room.absorb, t), amount: mix(a.room.amount, b.room.amount, t) },
    sources: [...new Set([...a.sources, ...b.sources].map((s) => s.id))].map((id) => {
      const x = a.sources.find((s) => s.id === id),
        y = b.sources.find((s) => s.id === id);
      if (!x || !y) return (x ?? y)!;
      const s = t < 0.5 ? x : y;
      return {
        ...s,
        at: spot(x.at, y.at),
        spread: mix(x.spread, y.spread, t),
        aim: turnBetween(x.aim, y.aim, t),
        beam: mix(x.beam, y.beam, t),
        ...(s.path && x.path?.kind === y.path?.kind ? { path: { ...s.path, far: mix(x.path!.far, y.path!.far, t) } } : {}),
        ...(s.on && x.on?.thing === y.on?.thing ? { on: { ...s.on, scale: mix(x.on!.scale, y.on!.scale, t) } } : {}),
      };
    }),
  } as T;
}

// --- from a file --------------------------------------------------------------
const num = (v: any, a: number, b: number, or: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, a, b) : or),
  word = (v: any, most = 60) => (typeof v === "string" ? v.slice(0, most) : ""),
  spotOf = (v: any, or: Spot): Spot => (Array.isArray(v) ? [num(v[0], -REACH, REACH, or[0]), num(v[1], 0, HIGH, or[1]), num(v[2], -REACH, REACH, or[2])] : or),
  dot = (v: any): [number, number] | undefined => (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) ? [clamp(v[0], -REACH, REACH), clamp(v[1], -REACH, REACH)] : undefined);
export function cleanedSpace(raw: any): Space | undefined {
  if (!raw || typeof raw !== "object") return;
  const base = space(),
    l = raw.listener ?? {},
    r = raw.room ?? {},
    seen = new Set<string>();
  return {
    on: !!raw.on,
    mode: ["headphones", "speakers", "bypass"].includes(raw.mode) ? raw.mode : base.mode,
    falloff: num(raw.falloff, 0, 2, base.falloff),
    near: num(raw.near, 0.2, 5, base.near),
    doppler: num(raw.doppler, 0, 1, base.doppler),
    listener: { at: spotOf(l.at, base.listener.at), turn: num(l.turn, -3600, 3600, 0) % 360, home: dot(l.home) ?? [0, 0], still: !!l.still, follow: word(l.follow), scale: num(l.scale, 0.1, 10, 2) },
    sources: (Array.isArray(raw.sources) ? raw.sources : [])
      .filter((s: any) => word(s?.id) && !seen.has(s.id) && seen.add(s.id))
      .slice(0, 64)
      .map((s: any): Source => {
        const points = (Array.isArray(s.path?.points) ? s.path.points : []).map(dot).filter(Boolean).slice(0, 64);
        return {
          id: word(s.id),
          at: spotOf(s.at, [0, EAR, 3]),
          spread: num(s.spread, 0, 1, 0.15),
          aim: num(s.aim, -3600, 3600, 180) % 360,
          beam: num(s.beam, 0, 1, 0),
          ...(["circle", "drawn"].includes(s.path?.kind) ? { path: { kind: s.path.kind, points, far: num(s.path.far, 0, REACH, 2), bars: num(s.path.bars, 0.25, 64, 4), ...(s.path.back ? { back: true } : {}) } } : {}),
          ...(word(s.on?.world) && word(s.on?.thing) ? { on: { world: word(s.on.world), thing: word(s.on.thing), scale: num(s.on.scale, 0.1, 10, 2), ...(Array.isArray(s.on.last) ? { last: spotOf(s.on.last, [0, EAR, 3]) } : {}) } } : {}),
        };
      }),
    walls: (Array.isArray(raw.walls) ? raw.walls : [])
      .slice(0, MOST_WALLS)
      .map((w: any, i: number) => ({ id: word(w?.id) || "w" + i, a: dot(w?.a), b: dot(w?.b), soft: num(w?.soft, 0, 1, 0.5) }))
      .filter((w: any) => w.a && w.b),
    room: { size: num(r.size, 2, 40, base.room.size), decay: num(r.decay, 0.1, 8, base.room.decay), absorb: num(r.absorb, 0, 1, base.room.absorb), amount: num(r.amount, 0, 1, base.room.amount) },
  };
}
