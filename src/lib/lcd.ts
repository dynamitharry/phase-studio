import {art} from "./artPalette";
const panels = {
  "Cat Mix": ["#e7b075", "#35251c", "02", "SCRATCH"],
  Dive: ["#91c7c9", "#12333d", "03", "SONAR"],
  Orbit: ["#c2b6de", "#2b2342", "04", "TOAST"],
};
const cat = [
  "10000000001",
  "11000000011",
  "11111111111",
  "11111111111",
  "10001110001",
  "10101110101",
  "11110101111",
  "01111011110",
  "00111111100",
];
const sub = [
  "0000011100000",
  "0000010000000",
  "0001111100000",
  "0011111111100",
  "1010010011110",
  "1110010011111",
  "1011111111110",
  "0001111111100",
];
const bread = [
  "011111110",
  "110000011",
  "100000001",
  "110000011",
  "010101010",
  "010000010",
  "010010010",
  "011111110",
];
const toaster = [
  "0111111111110",
  "1111111111111",
  "1100000000011",
  "1111111111111",
  "1111111110011",
  "1111111110011",
  "1111111111111",
  "0110000000110",
];
export function lcd(
  mode: keyof typeof panels,
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  f: Float32Array,
  time: number,
) {
  const [base, ink, id, label] = panels[mode];
  const paper=art.colors[0]||base;
  c.fillStyle = paper;
  c.fillRect(0, 0, w, h);
  const s = Math.min(w / 248, h / 90);
  c.translate((w - 248 * s) / 2, (h - 90 * s) / 2);
  c.scale(s, s);
  c.fillStyle = ink;
  const rect = (x: number, y: number, a: number, b: number, on = true) => {
    c.globalAlpha = on ? 1 : 0.1;
    c.fillRect(x, y, a, b);
  };
  function sprite(rows: string[], x: number, y: number, size: number) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++)
        if (row[i] === "1") rect(x + i * size, y + j * size, size, size);
    });
  }
  function band(start: number, end: number) {
    let sum = 0;
    for (let i = start; i < end; i++) sum += f[i];
    return sum / (end - start);
  }
  const low = band(0, 48),
    mid = band(48, 136),
    high = band(136, 224);
  const step = Math.floor(time * 6);
  c.font = "bold 7px monospace";
  c.fillText("PH–" + id, 10, 13);
  c.fillText(label, 184, 13);
  c.fillText("LO MD HI", 10, 77);
  c.fillText(mode.toUpperCase(), 184, 77);
  for (let i = 0; i < 12; i++) {
    rect(10, 65 - i * 4, 7, 3, low * 12 > i + 0.25);
    rect(22, 65 - i * 4, 7, 3, mid * 12 > i + 0.25);
    rect(34, 65 - i * 4, 7, 3, high * 12 > i + 0.25);
  }
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++)
      rect(
        184 + i * 5,
        22 + j * 6,
        4,
        4,
        band(i * 28, i * 28 + 28) * 8 > 7.2 - j,
      );
  if (mode === "Cat Mix") {
    const y = 19 - Math.round(low * 9);
    sprite(cat, 91, y, 4);
    rect(85, y + 12, 5, 16);
    rect(136, y + 12, 5, 16);
    rect(89, y - 3, 48, 3);
    rect(65, 57, 96, 20);
    for (const side of [-1, 1]) {
      const x = 113 + side * 29;
      c.fillStyle = paper;
      rect(x - 15, 61, 30, 11);
      c.fillStyle = ink;
      rect(x - 10, 63, 20, 7);
      c.fillStyle = paper;
      rect(
        x - 2 + Math.round(7 * Math.sin(step) * (side < 0 ? low : high)),
        65,
        4,
        3,
      );
      c.fillStyle = ink;
      const paw = Math.round((side < 0 ? low : high) * 13);
      rect(x - 6, 43 + paw, 12, 8);
      rect(x - 3, 40 + paw, 6, 3);
    }
    for (let i = 0; i < 4; i++) rect(108 + i * 3, 62, 2, 9, mid * 4 > i);
  } else if (mode === "Dive") {
    const y = 28 - Math.round(low * 13);
    sprite(sub, 77, y, 5);
    for (let i = 0; i < 4; i++) {
      const x = 94 + i * 10;
      const lift = low > 0.08 && (step + i) % 2 ? 7 : 0;
      rect(x, y + 39, 3, 11 - lift);
      rect(x, y + 49 - lift, 9, 4);
    }
    for (let i = 0; i < 3; i++) {
      const x = 145 + i * 7;
      rect(x, y + 17 - i * 3, 3, 18 + i * 6, mid * 4 > i + 0.2);
      rect(x - 3, y + 14 - i * 3, 3, 3, mid * 4 > i + 0.2);
      rect(x - 3, y + 35 + i * 3, 3, 3, mid * 4 > i + 0.2);
    }
    for (let i = 0; i < 6; i++)
      rect(
        70 - (i % 3) * 7,
        y + 24 - ((step + i * 7) % 34),
        4,
        4,
        high * 9 > i + 0.25,
      );
    for (let i = 0; i < 15; i++) rect(54 + i * 8, 9 + (i % 2) * 2, 8, 2);
  } else {
    const y = 40 - Math.round(mid * 6);
    sprite(bread, 100, y - 5 - Math.round(low * 24), 3);
    sprite(toaster, 94, y, 3);
    rect(132, y + 9, 6, 3);
    rect(136, y + 5, 3, 8);
    for (let j = 0; j < 6; j++)
      rect(102 + j, y + 25 + j * 3, 22 - j * 2, 3, low * 7 > j + 0.2);
    for (let i = 0; i < 16; i++) {
      const x = 56 + ((i * 17) % 36) + (i % 2) * 80;
      const sy = 7 + ((step * 3 + i * 19) % 72);
      rect(x, sy, 2, 5, high * 12 > (i % 6) + 0.1);
      rect(x - 2, sy + 2, 6, 1, high * 12 > (i % 6) + 0.1);
    }
  }
}
