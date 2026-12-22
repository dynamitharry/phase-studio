import {art} from "./artPalette";
// Fixed LCD coordinates, with a square pixel grid for the drummer.
const head = [
  "000001100000",
  "000000100000",
  "011111111110",
  "110000000011",
  "110011001011",
  "110011001011",
  "110000000011",
  "011111111110",
];
const digits = [
  "abcdef",
  "bc",
  "abged",
  "abgcd",
  "fgbc",
  "afgcd",
  "afgecd",
  "abc",
  "abcdefg",
  "abcdfg",
];
const segments = [
  [1, 0, 6, 1],
  [7, 1, 1, 6],
  [7, 8, 1, 6],
  [1, 14, 6, 1],
  [0, 8, 1, 6],
  [0, 1, 1, 6],
  [1, 7, 6, 1],
];
export function pocket(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  f: Float32Array,
) {
  const scale = Math.min(w / 248, h / 90);
  c.fillStyle = art.colors[0]||"#b9c597";
  c.fillRect(0, 0, w, h);
  c.translate((w - 248 * scale) / 2, (h - 90 * scale) / 2);
  c.scale(scale, scale);
  c.fillStyle = c.strokeStyle = "#20291d";
  c.font = "bold 7px monospace";
  c.fillText("PH–16", 9, 12);
  c.fillText("BAND MATRIX", 171, 12);
  c.fillText("LOW    HIGH", 171, 84);
  const box = (x: number, y: number, a: number, b: number, on = true) => {
    c.globalAlpha = on ? 1 : 0.1;
    c.fillRect(x, y, a, b);
  };
  let bass = 0,
    high = 0,
    level = 0;
  for (let i = 0; i < 16; i++) {
    let power = 0;
    for (let k = 0; k < 14; k++) power += f[i * 14 + k] / 14;
    if (i < 4) bass += power / 4;
    if (i >= 9) high += power / 7;
    level += power / 16;
    const x = 171 + (i % 4) * 14,
      y = 18 + Math.floor(i / 4) * 14;
    for (let j = 0; j < 4; j++)
      box(x, y + 9 - 3 * j, 12, 2.4, power > (j + 0.4) / 4);
  }
  const value = String(Math.round(level * 99)).padStart(2, "0");
  for (let n = 0; n < 2; n++)
    segments.forEach(([x, y, a, b], i) =>
      box(
        10 + n * 21 + x * 2,
        21 + y * 2,
        a * 2,
        b * 2,
        digits[+value[n]].includes("abcdefg"[i]),
      ),
    );
  for (let i = 0; i < 10; i++) box(10 + i * 4, 56, 3, 7, level * 10 > i);
  c.globalAlpha = 1;
  c.fillText("ENERGY %", 10, 74);
  const lift = Math.round(bass * 5);
  head.forEach((row, y) => {
    for (let x = 0; x < row.length; x++)
      if (row[x] === "1") box(94 + x * 3, 11 + y * 3 + lift, 3, 3);
  });
  box(99, 37 + lift, 26, 23 - lift);
  for (const side of [-1, 1]) {
    const power = side < 0 ? bass : high;
    const x = 112 + side * 32;
    box(x - 14, 57, 28, 4);
    box(x - 12, 63, 24, 10);
    box(x - 13, 75, 26, 2);
    for (let i = 0; i < 9; i++) {
      box(111 + side * (12 + i * 2), 40 + lift + i, 4, 4);
      box(
        111 + side * (28 + i * 2),
        48 + lift - Math.round(i * (2.9 - power * 3)),
        3,
        3,
      );
    }
    for (let i = 0; i < 3; i++)
      box(x + side * 18, 53 - i * 6, 4, 4, power > 0.25 + i * 0.23);
  }
  box(96, 62, 32, 12);
  box(99, 76, 26, 3);
  c.globalAlpha = 1;
}
