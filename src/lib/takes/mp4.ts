// An MP4 file around picture and sound that have been encoded already. Only
// what this needs: one track of H.264, one of AAC or Opus, and the table of
// contents first, so that the film can start before all of it has arrived.
type Bytes = Uint8Array<ArrayBuffer>;
/** Some samples of one track that lie together in the file. */
export type Chunk = { data: Blob | Bytes; sizes: number[]; /** How long each lasts, in the ticks of its track. */ long: number[]; /** Which of them can be begun with. */ keys?: boolean[] };
export type Track = { rate: number; chunks: Chunk[]; /** Ticks at the beginning that are not to be shown. */ skip?: number } & (
  | { kind: "video"; width: number; height: number; avcC: Bytes }
  | { kind: "aac"; channels: number; config: Bytes; bitrate: number }
  | { kind: "opus"; channels: number; preSkip: number }
);
const u16 = (v: number) => [(v >> 8) & 255, v & 255],
  u32 = (v: number) => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255],
  zero = (n: number) => new Array<number>(n).fill(0),
  text = (s: string) => [...s].map((c) => c.charCodeAt(0));
type Part = ArrayLike<number>;
function box(name: string, ...parts: Part[]): Bytes {
  const size = 8 + parts.reduce((n, p) => n + p.length, 0),
    out = new Uint8Array(size);
  out.set([...u32(size), ...text(name)]);
  let at = 8;
  for (const p of parts) (out.set(p, at), (at += p.length));
  return out;
}
const full = (name: string, version: number, flags: number, ...parts: Part[]) => box(name, [version, ...u32(flags).slice(1)], ...parts);
const table = (list: number[]) => {
  const out = new Uint8Array(list.length * 4),
    v = new DataView(out.buffer);
  list.forEach((n, i) => v.setUint32(i * 4, n));
  return out;
};
/** A length as the older parts of the format write it. */
const tagged = (tag: number, body: number[]) => [tag, 0x80, 0x80, 0x80, body.length, ...body];
const matrix = [...u32(0x10000), ...zero(12), ...u32(0x10000), ...zero(12), ...u32(0x40000000)];
function sampleEntry(t: Track): Bytes {
  if (t.kind === "video")
    return box("avc1", zero(6), u16(1), zero(16), u16(t.width), u16(t.height), u32(0x480000), u32(0x480000), zero(4), u16(1), zero(32), u16(24), u16(0xffff), box("avcC", t.avcC));
  const head = [...zero(6), ...u16(1), ...zero(8), ...u16(t.channels), ...u16(16), ...zero(4), ...u16(Math.min(65535, t.rate)), 0, 0];
  if (t.kind === "opus") return box("Opus", head, box("dOps", [0, t.channels, ...u16(t.preSkip), ...u32(t.rate), 0, 0, 0]));
  const how = tagged(5, [...t.config]),
    es = tagged(4, [0x40, 0x15, 0, 0, 0, ...u32(t.bitrate), ...u32(t.bitrate), ...how]);
  return box("mp4a", head, full("esds", 0, 0, tagged(3, [0, 0, 0, ...es, ...tagged(6, [2])])));
}
const ticks = (t: Track) => t.chunks.reduce((n, c) => n + c.long.reduce((a, b) => a + b, 0), 0);
const MS = 1000;
function trak(t: Track, id: number, offsets: number[]): Bytes {
  const long = ticks(t),
    ms = Math.round(((long - (t.skip ?? 0)) / t.rate) * MS),
    sizes = t.chunks.flatMap((c) => c.sizes),
    video = t.kind === "video";
  const runs: number[] = [];
  let count = 0;
  for (const d of t.chunks.flatMap((c) => c.long)) {
    if (runs.at(-1) === d) runs[runs.length - 2]++;
    else (runs.push(1, d), count++);
  }
  const keys = t.chunks.flatMap((c) => c.keys ?? c.sizes.map(() => true)).flatMap((k, i) => (k ? [i + 1] : [])),
    every = t.chunks.flatMap((c, i) => (i && t.chunks[i - 1].sizes.length === c.sizes.length ? [] : [i + 1, c.sizes.length, 1]));
  return box(
    "trak",
    full("tkhd", 0, 3, zero(8), u32(id), zero(4), u32(ms), zero(8), u16(0), u16(0), u16(video ? 0 : 0x100), zero(2), matrix, u32(video ? t.width << 16 : 0), u32(video ? t.height << 16 : 0)),
    ...(t.skip ? [box("edts", full("elst", 0, 0, u32(1), u32(ms), u32(t.skip), u32(0x10000)))] : []),
    box(
      "mdia",
      full("mdhd", 0, 0, zero(8), u32(t.rate), u32(long), u16(0x55c4), zero(2)),
      full("hdlr", 0, 0, zero(4), text(video ? "vide" : "soun"), zero(12), text("Phase"), [0]),
      box(
        "minf",
        video ? full("vmhd", 0, 1, zero(8)) : full("smhd", 0, 0, zero(4)),
        box("dinf", full("dref", 0, 0, u32(1), full("url ", 0, 1))),
        box(
          "stbl",
          full("stsd", 0, 0, u32(1), sampleEntry(t)),
          full("stts", 0, 0, u32(count), table(runs)),
          ...(video ? [full("stss", 0, 0, u32(keys.length), table(keys))] : []),
          full("stsc", 0, 0, u32(every.length / 3), table(every)),
          full("stsz", 0, 0, zero(4), u32(sizes.length), table(sizes)),
          full("stco", 0, 0, u32(offsets.length), table(offsets)),
        ),
      ),
    ),
  );
}
/** The whole film. Picture and sound lie beside each other, second by second. */
export function mp4(tracks: Track[]): Blob {
  const live = tracks.filter((t) => t.chunks.length),
    begins = live.map((t) => {
      let at = 0;
      return t.chunks.map((c) => {
        const from = at / t.rate;
        at += c.long.reduce((a, b) => a + b, 0);
        return from;
      });
    }),
    order = live.flatMap((t, i) => t.chunks.map((c, k) => ({ i, k, c, at: begins[i][k] }))).sort((a, b) => a.at - b.at || a.i - b.i),
    size = (c: Chunk) => (c.data instanceof Blob ? c.data.size : c.data.length),
    many = order.reduce((n, o) => n + size(o.c), 0);
  if (many > 4e9) throw Error("The film is too large for one file.");
  const type = box("ftyp", text("isom"), u32(512), text("isomiso2avc1mp41")),
    long = Math.max(...live.map((t) => (ticks(t) - (t.skip ?? 0)) / t.rate));
  const moov = (from: number) => {
    const offsets = live.map((t) => new Array<number>(t.chunks.length));
    let at = from;
    for (const o of order) ((offsets[o.i][o.k] = at), (at += size(o.c)));
    return box("moov", full("mvhd", 0, 0, zero(8), u32(MS), u32(Math.round(long * MS)), u32(0x10000), u16(0x100), zero(10), matrix, zero(24), u32(live.length + 1)), ...live.map((t, i) => trak(t, i + 1, offsets[i])));
  };
  // It has the same size wherever things lie, so it is written twice.
  const from = type.length + moov(0).length + 8;
  return new Blob([type, moov(from), new Uint8Array([...u32(many + 8), ...text("mdat")]), ...order.map((o) => o.c.data)], { type: "video/mp4" });
}
/** Some browsers wrap what a decoder has to know in the descriptors of the file format. This takes it out of them. */
export function bare(d: Uint8Array<ArrayBuffer>): Uint8Array<ArrayBuffer> {
  if (d[0] !== 3) return d;
  /** The number after a tag, and where what it holds begins. */
  const long = (at: number): [size: number, from: number] => {
    let n = 0;
    for (let i = 0; i < 4; i++) {
      const b = d[++at] ?? 0;
      n = n * 128 + (b & 127);
      if (b < 128) break;
    }
    return [n, at + 1];
  };
  let [, at] = long(0);
  at += 3;
  while (at < d.length) {
    const [size, from] = long(at);
    if (d[at] === 5) return d.slice(from, from + size);
    // Inside the one with the kind of the decoder, and past all others.
    at = d[at] === 4 ? from + 13 : from + size;
  }
  return d;
}
