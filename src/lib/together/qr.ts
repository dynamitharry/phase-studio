// A square code that a camera reads, for an address. Bytes only, with the second of the four
// strengths: 15 in a hundred may be hidden. As in ISO/IEC 18004, up to version 10 (213 letters).
const PER = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26],
  BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
/** Everything in a square of this version that is not a pattern, in bits. */
function room(v: number): number {
  let n = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const k = Math.floor(v / 7) + 2;
    n -= (25 * k - 10) * k - 55;
    if (v >= 7) n -= 36;
  }
  return n;
}
const held = (v: number) => (room(v) >> 3) - PER[v - 1] * BLOCKS[v - 1];
function times(a: number, b: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) z = (z << 1) ^ ((z >>> 7) * 0x11d) ^ (((b >>> i) & 1) * a);
  return z;
}
function divisor(n: number): number[] {
  const out = Array(n).fill(0);
  out[n - 1] = 1;
  for (let i = 0, root = 1; i < n; i++, root = times(root, 2)) for (let j = 0; j < n; j++) out[j] = times(out[j], root) ^ (out[j + 1] ?? 0);
  return out;
}
function rest(data: number[], by: number[]): number[] {
  const out = by.map(() => 0);
  for (const b of data) {
    const f = b ^ out.shift()!;
    out.push(0);
    by.forEach((d, i) => (out[i] ^= times(d, f)));
  }
  return out;
}
/** Rows of dark and light, without the quiet edge. */
export function qr(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1;
  while (v <= 10 && bytes.length * 8 + 4 + (v < 10 ? 8 : 16) > held(v) * 8) v++;
  if (v > 10) throw Error("That address is too long for a square code.");
  const bits: number[] = [],
    put = (n: number, many: number) => { for (let i = many - 1; i >= 0; i--) bits.push((n >>> i) & 1); };
  put(4, 4), put(bytes.length, v < 10 ? 8 : 16), bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, held(v) * 8 - bits.length)), put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < held(v) * 8; pad ^= 0xec ^ 0x11) put(pad, 8);
  const words = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((a, b) => a * 2 + b, 0));
  // In blocks, the shorter ones first, and then one word from each in turn.
  const many = BLOCKS[v - 1], per = PER[v - 1], whole = room(v) >> 3, short = many - (whole % many), long = Math.floor(whole / many),
    by = divisor(per), blocks: { d: number[]; e: number[] }[] = [];
  for (let i = 0, k = 0; i < many; i++) {
    const d = words.slice(k, (k += long - per + (i < short ? 0 : 1)));
    blocks.push({ d, e: rest(d, by) });
  }
  const all: number[] = [];
  for (let i = 0; i <= long - per; i++) for (const b of blocks) if (i < b.d.length) all.push(b.d[i]);
  for (let i = 0; i < per; i++) for (const b of blocks) all.push(b.e[i]);

  const size = v * 4 + 17,
    dark = Array.from({ length: size }, () => Array<boolean>(size).fill(false)),
    fixed = Array.from({ length: size }, () => Array<boolean>(size).fill(false)),
    set = (x: number, y: number, on: boolean) => { if (x >= 0 && y >= 0 && x < size && y < size) (dark[y][x] = on), (fixed[y][x] = true); };
  for (let i = 0; i < size; i++) set(6, i, i % 2 === 0), set(i, 6, i % 2 === 0);
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]])
    for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const far = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, far !== 2 && far !== 4); }
  const marks: number[] = [];
  if (v > 1) {
    const n = Math.floor(v / 7) + 2, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2;
    for (let i = 0, at = size - 7; i < n - 1; i++, at -= step) marks.unshift(at);
    marks.unshift(6);
  }
  const end = marks.length - 1;
  marks.forEach((cx, i) => marks.forEach((cy, j) => {
    if ((!i && !j) || (!i && j === end) || (i === end && !j)) return;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }));
  const format = (mask: number) => {
    // The second strength is written as 0.
    let r = mask;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const f = ((mask << 10) | r) ^ 0x5412, bit = (i: number) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)), set(8, 8, bit(7)), set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  format(0);
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const f = (v << 12) | r;
    for (let i = 0; i < 18; i++) { const on = ((f >>> i) & 1) === 1, a = size - 11 + (i % 3), b = Math.floor(i / 3); set(a, b, on), set(b, a, on); }
  }
  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let n = 0; n < size; n++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - n : n;
      if (!fixed[y][x] && k < all.length * 8) (dark[y][x] = ((all[k >>> 3] >>> (7 - (k & 7))) & 1) === 1), k++;
    }
  }
  const masks = [(x: number, y: number) => (x + y) % 2, (_: number, y: number) => y % 2, (x: number) => x % 3, (x: number, y: number) => (x + y) % 3, (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x: number, y: number) => ((x * y) % 2) + ((x * y) % 3), (x: number, y: number) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x: number, y: number) => (((x + y) % 2) + ((x * y) % 3)) % 2];
  const turn = (m: number) => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y][x] && masks[m](x, y) === 0) dark[y][x] = !dark[y][x]; };
  /** How hard it is to read: long runs, squares, what looks like a corner, and too much of one. */
  const hard = () => {
    let sum = 0, on = 0;
    for (const line of [...dark, ...dark.map((_, x) => dark.map((row) => row[x]))]) {
      const s = line.map(Number).join("");
      for (const run of s.match(/0{5,}|1{5,}/g) ?? []) sum += run.length - 2;
      for (const look of [/(?=10111010000)/g, /(?=00001011101)/g]) sum += (s.match(look)?.length ?? 0) * 40;
    }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (dark[y][x]) on++;
      if (x && y && dark[y][x] === dark[y - 1][x] && dark[y][x] === dark[y][x - 1] && dark[y][x] === dark[y - 1][x - 1]) sum += 3;
    }
    return sum + Math.floor(Math.abs((on * 20) / (size * size) - 10)) * 10;
  };
  let best = 0, least = Infinity;
  for (let m = 0; m < 8; m++) { turn(m), format(m); const h = hard(); if (h < least) (least = h), (best = m); turn(m); }
  turn(best), format(best);
  return dark;
}
/** As one path, for a picture that is as sharp as the screen. */
export const qrPath = (q: boolean[][]) => q.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join("");
