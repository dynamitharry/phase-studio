// Sound as numbers: what a take is kept in, and the files that are made of it.
// Nothing here knows of a browser that plays, so all of it can be tested by itself.

/** One stretch of sound as it comes from the recorder. Without data it is silence. */
export type Piece = { frames: number; /** What the largest number stands for. */ peak: number; mono: boolean; data?: ArrayBuffer };
type Kept = { from: number; frames: number; peak: number; mono: boolean; data?: ArrayBuffer; blob?: Blob; at?: number; bytes: number };
export type Stereo = [left: Float32Array, right: Float32Array];
/** How many points of the picture of a wave there are in a second, about. */
export const FINE = 1024;
const HEAP = 2e6;

/** One track of a take. Long ones are handed to the browser as files, so that they do not fill the memory of the page. */
export function tape() {
  const pieces: Kept[] = [],
    /** The loudest of every FINE frames, for the picture. */
    tops: number[] = [];
  let frames = 0,
    bytes = 0,
    loose = 0,
    peak = 0;
  /** What still lies in the memory of the page becomes a file. */
  function settle() {
    const mine = pieces.filter((p) => p.data);
    if (!mine.length) return;
    const blob = new Blob(mine.map((p) => p.data!));
    let at = 0;
    for (const p of mine) ((p.blob = blob), (p.at = at), (at += p.bytes), delete p.data);
    loose = 0;
  }
  function add(p: Piece) {
    if (!p.frames) return;
    const size = p.data?.byteLength ?? 0;
    pieces.push({ ...p, from: frames, bytes: size });
    if (p.data) {
      const v = new Int16Array(p.data),
        per = p.mono ? 1 : 2;
      for (let i = 0; i < p.frames; i++) {
        const k = Math.floor((frames + i) / FINE);
        let top = Math.abs(v[i * per]);
        if (per === 2) top = Math.max(top, Math.abs(v[i * 2 + 1]));
        top = (top / 32767) * p.peak;
        if (!(tops[k] >= top)) tops[k] = top;
      }
    }
    peak = Math.max(peak, p.data ? p.peak : 0);
    frames += p.frames;
    bytes += size;
    loose += size;
    if (loose > HEAP) settle();
  }
  /** Any stretch of it. Before the beginning and after the end it is silent. */
  async function read(from: number, many: number): Promise<Stereo> {
    const l = new Float32Array(many),
      r = new Float32Array(many);
    let a = 0,
      b = pieces.length;
    while (a < b) {
      const m = (a + b) >> 1;
      if (pieces[m].from + pieces[m].frames <= from) a = m + 1;
      else b = m;
    }
    for (; a < pieces.length && pieces[a].from < from + many; a++) {
      const p = pieces[a];
      if (!p.bytes) continue;
      const data = p.data ?? (await p.blob!.slice(p.at!, p.at! + p.bytes).arrayBuffer()),
        v = new Int16Array(data),
        k = p.peak / 32767,
        per = p.mono ? 1 : 2;
      for (let i = Math.max(0, from - p.from), to = p.from + i - from; i < p.frames && to < many; i++, to++) {
        l[to] = v[i * per] * k;
        r[to] = v[i * per + per - 1] * k;
      }
    }
    return [l, r];
  }
  return {
    add, read, settle, tops,
    get frames() { return frames; },
    get bytes() { return bytes; },
    get peak() { return peak; },
  };
}
export type Tape = ReturnType<typeof tape>;
/** Which part of which tape. A track that has moved to another channel is made of several. */
export type Part = { tape: Tape; from: number; to: number; gain?: number };
/** Several parts heard together, each where it was. */
export async function together(parts: Part[], from: number, many: number): Promise<Stereo> {
  const out: Stereo = [new Float32Array(many), new Float32Array(many)];
  for (const p of parts) {
    const a = Math.max(from, p.from),
      b = Math.min(from + many, p.to);
    if (a >= b || !p.tape.peak) continue;
    const got = await p.tape.read(a, b - a),
      g = p.gain ?? 1;
    for (const c of [0, 1] as const) for (let i = 0, o = a - from; i < b - a; i++, o++) out[c][o] += got[c][i] * g;
  }
  return out;
}

// --- the files ------------------------------------------------------------------
export type Bits = 16 | 24 | 32;
/** The head of a WAV file. 32 bits means floating point, which cannot be too loud. */
export function head(rate: number, frames: number, bits: Bits, channels = 2): ArrayBuffer {
  const float = bits === 32,
    size = (frames * channels * bits) / 8,
    out = new ArrayBuffer(float ? 58 : 44),
    v = new DataView(out),
    text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  v.setUint32(4, out.byteLength - 8 + size, true);
  text(8, "WAVEfmt ");
  v.setUint32(16, float ? 18 : 16, true);
  v.setUint16(20, float ? 3 : 1, true);
  v.setUint16(22, channels, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, (rate * channels * bits) / 8, true);
  v.setUint16(32, (channels * bits) / 8, true);
  v.setUint16(34, bits, true);
  let at = 36;
  if (float) {
    text(38, "fact");
    v.setUint32(42, 4, true);
    v.setUint32(46, frames, true);
    at = 50;
  }
  text(at, "data");
  v.setUint32(at + 4, size, true);
  return out;
}
/** Sound as the numbers of a file, left and right in turn. */
export function body([l, r]: Stereo, bits: Bits): ArrayBuffer {
  const n = l.length,
    clip = (v: number) => Math.max(-1, Math.min(1, v));
  if (bits === 32) {
    const out = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) ((out[i * 2] = l[i]), (out[i * 2 + 1] = r[i]));
    return out.buffer;
  }
  if (bits === 16) {
    const out = new Int16Array(n * 2);
    for (let i = 0; i < n; i++) ((out[i * 2] = Math.round(clip(l[i]) * 32767)), (out[i * 2 + 1] = Math.round(clip(r[i]) * 32767)));
    return out.buffer;
  }
  const out = new Uint8Array(n * 6);
  for (let i = 0, o = 0; i < n; i++)
    for (const c of [l, r]) {
      const v = Math.round(clip(c[i]) * 8388607);
      ((out[o++] = v), (out[o++] = v >> 8), (out[o++] = v >> 16));
    }
  return out.buffer;
}
export class Stopped extends Error {}
/** Some steps of a long job, with a breath in between so that the music is not disturbed. */
export async function wav(parts: Part[], rate: number, from: number, to: number, bits: Bits, step?: (u: number) => void, off?: () => boolean): Promise<Blob> {
  const out: BlobPart[] = [head(rate, to - from, bits)],
    many = rate * 4;
  let chunk: ArrayBuffer[] = [];
  for (let at = from; at < to; at += many) {
    if (off?.()) throw new Stopped();
    chunk.push(body(await together(parts, at, Math.min(many, to - at)), bits));
    if (chunk.length > 7) (out.push(new Blob(chunk)), (chunk = []));
    step?.(Math.min(1, (at + many - from) / (to - from || 1)));
    await new Promise((r) => setTimeout(r));
  }
  return new Blob([...out, ...chunk], { type: "audio/wav" });
}
export type Sound = { rate: number; bits: number; channels: Float32Array[] };
/** Read a WAV file back, as it is written here and by most other programs. */
export function readWav(data: ArrayBuffer): Sound {
  const v = new DataView(data),
    name = (at: number) => String.fromCharCode(...new Uint8Array(data, at, 4));
  if (data.byteLength < 44 || name(0) !== "RIFF" || name(8) !== "WAVE") throw Error("This is not a WAV file.");
  let rate = 0,
    bits = 0,
    many = 0,
    float = false;
  for (let at = 12; at + 8 <= data.byteLength; ) {
    const size = v.getUint32(at + 4, true),
      from = at + 8;
    if (name(at) === "fmt ") {
      const kind = v.getUint16(from, true);
      float = kind === 3 || (kind === 0xfffe && size >= 26 && v.getUint16(from + 24, true) === 3);
      many = v.getUint16(from + 2, true);
      rate = v.getUint32(from + 4, true);
      bits = v.getUint16(from + 14, true);
    } else if (name(at) === "data") {
      const wide = bits / 8,
        n = many && wide ? Math.floor(Math.min(size, data.byteLength - from) / wide / many) : 0,
        read = float ? (o: number) => v.getFloat32(o, true) : bits === 16 ? (o: number) => v.getInt16(o, true) / 32767 : bits === 24 ? (o: number) => ((v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getInt8(o + 2) << 16)) / 8388607) : undefined;
      if (!read || !rate) throw Error("This kind of WAV file cannot be read here.");
      return { rate, bits, channels: Array.from({ length: many }, (_, c) => Float32Array.from({ length: n }, (_, i) => read(from + (i * many + c) * wide))) };
    }
    at = from + size + (size % 2);
  }
  throw Error("There is no sound in this WAV file.");
}

// --- a piece of it as an instrument ------------------------------------------------
/** Short slopes at both ends, so that nothing clicks. */
export function sloped([l, r]: Stereo, rate: number, a = 0.002, b = 0.006): Stereo {
  const n = l.length,
    x = Math.min(n >> 1, Math.round(rate * a)),
    y = Math.min(n >> 1, Math.round(rate * b));
  for (const c of [l, r]) {
    for (let i = 0; i < x; i++) c[i] *= i / x;
    for (let i = 0; i < y; i++) c[n - 1 - i] *= i / y;
  }
  return [l, r];
}
/** The end of the loop melts into what lies before its beginning, so that the seam is not heard. */
export function seamless([l, r]: Stereo, from: number, to: number, rate: number, long = 0.03): Stereo {
  const n = Math.min(Math.round(rate * long), from, (to - from) >> 1);
  for (const c of [l, r])
    for (let i = 0; i < n; i++) {
      const u = (i + 1) / n,
        now = c[to - n + i],
        next = c[from - n + i];
      // The two are usually alike, so that the sum of the parts is one.
      c[to - n + i] = now * (1 - u) + next * u;
    }
  return [l, r];
}
export const topOf = ([l, r]: Stereo) => {
  let top = 0;
  for (const c of [l, r]) for (let i = 0; i < c.length; i++) top = Math.max(top, Math.abs(c[i]));
  return top;
};
/** What note it sounds like, when it sounds like one. Found where a wave repeats itself. */
export function pitchOf([l, r]: Stereo, rate: number): number | undefined {
  const step = Math.max(1, Math.round(rate / 12000)),
    many = 2048;
  if (l.length < many * step * 1.2) return;
  // Listen a little after the loudest place, where the strike has gone.
  let at = 0,
    top = 0;
  for (let i = 0; i + many * step < l.length; i += many * step * 0.25) {
    const k = Math.floor(i);
    let sum = 0;
    for (let j = 0; j < many * step; j += step * 8) sum += (l[k + j] + r[k + j]) ** 2;
    if (sum > top * 1.05) ((top = sum), (at = k));
  }
  if (top < 1e-6) return;
  const x = new Float32Array(many);
  for (let i = 0; i < many; i++) for (let j = 0; j < step; j++) x[i] += (l[at + i * step + j] ?? 0) + (r[at + i * step + j] ?? 0);
  const slow = rate / step,
    half = many / 2,
    alike = (lag: number) => {
      let ab = 0,
        aa = 0,
        bb = 0;
      for (let i = 0; i < half; i++) ((ab += x[i] * x[i + lag]), (aa += x[i] ** 2), (bb += x[i + lag] ** 2));
      return ab / Math.sqrt(aa * bb || 1);
    };
  const list: number[] = [];
  for (let lag = 0; lag < half; lag++) list[lag] = alike(lag);
  const least = Math.max(2, Math.floor(slow / 1400));
  let best = 0;
  for (let i = least; i < half - 1; i++) if (list[i] > list[i - 1] && list[i] >= list[i + 1]) best = Math.max(best, list[i]);
  if (best < 0.86) return;
  for (let i = least; i < half - 1; i++)
    if (list[i] > list[i - 1] && list[i] >= list[i + 1] && list[i] > best * 0.94) {
      const [a, b, c] = [list[i - 1], list[i], list[i + 1]],
        lag = i + (a - c) / (2 * (a - 2 * b + c) || 1);
      return 69 + 12 * Math.log2(slow / lag / 440);
    }
}
