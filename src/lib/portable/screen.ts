// The small screen of a portable, drawn dot by dot.
import type { Lamp } from "./portable";
export const DOTS = { w: 120, h: 50 };
// Three dots wide and five high, one number for each row.
const rows = (s: string) => Object.fromEntries(s.trim().split(/\s+/).map((k) => [k[0], [...k.slice(1)].map(Number)]));
const letters: Record<string, number[]> = {
  ...rows("A25755 B65656 C34443 D65556 E74647 F74644 G34553 H55755 I72227 J11152 K55655 L44447 M57755 N65555 O25552 P65644 Q25563 R65655 S34216 T72222 U55557 V55552 W55775 X55255 Y55222 Z71247"),
  ...rows("075557 126227 271747 371717 455711 574717 674757 771222 875757 975717"),
  ...rows(".00002 -00700 +02720 /11244 %51245 #57575 :02020 >42124 ,00024"),
};
const wide = (text: string) => text.length * 4 - 1;
export type Shown = {
  name: string;
  critter: readonly [string[], string[]];
  lamps: Lamp[];
  /** The step that sounds, and the one that is written next. */
  at: number;
  cursor: number;
  writing: boolean;
  /** How strong it has been lately, the newest last. */
  loud: number[];
  notes: string[];
  /** A knob that is being turned. */
  knob?: { label: string; text: string; u: number };
  /** In quarter notes. Below zero nothing plays. */
  beat: number;
  still: boolean;
  hint: string;
};
export function paintScreen(c: CanvasRenderingContext2D, w: number, h: number, s: Shown, glass: string, ink: string) {
  const k = Math.min(w / DOTS.w, h / DOTS.h);
  c.fillStyle = glass;
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate((w - DOTS.w * k) / 2, (h - DOTS.h * k) / 2);
  c.fillStyle = ink;
  const gap = k > 1.6 ? 0.12 * k : 0,
    dot = (x: number, y: number, a = 1, b = 1) => {
      // A whole field of dots shows the seams between them, as a real one does.
      for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) c.fillRect((x + i) * k, (y + j) * k, k - gap, k - gap);
    },
    write = (text: string, x: number, y: number, size = 1) => {
      for (const ch of text.toUpperCase()) {
        (letters[ch] ?? (ch === " " ? [] : letters["-"])).forEach((r, j) => {
          for (let i = 0; i < 3; i++) if (r & (4 >> i)) dot(x + i * size, y + j * size, size, size);
        });
        x += 4 * size;
      }
    };
  // Dots that are off can still be made out.
  c.globalAlpha = 0.05;
  c.fillRect(0, 0, DOTS.w * k, DOTS.h * k);
  c.globalAlpha = 1;
  write(s.name.slice(0, 16), 3, 3);
  const right = s.writing ? "WRITE" : s.notes.length ? s.notes.slice(0, 4).join(" ") : s.beat >= 0 ? "PLAY" : "";
  if (right && (!s.writing || s.still || Math.floor(performance.now() / 350) % 3)) write(right, DOTS.w - 3 - wide(right), 3);
  dot(3, 10, DOTS.w - 6, 1);
  // Whoever lives here moves with the beat, and with every key.
  const awake = s.beat >= 0 || s.notes.length > 0,
    turn = s.still ? 0 : s.beat >= 0 ? Math.floor(s.beat * 2) % 2 : s.notes.length ? 1 : Math.floor(performance.now() / 900) % 2,
    hop = s.still || !awake ? 0 : Math.round(3 * Math.abs(Math.sin((s.beat >= 0 ? s.beat : performance.now() / 400) * Math.PI)) * Math.min(1, 0.3 + (s.loud.at(-1) ?? 0) * 2));
  s.critter[turn].forEach((row, j) => [...row].forEach((ch, i) => ch === "#" && dot(5 + i * 2, 16 + j * 2 - hop, 2, 2)));
  if (s.knob) {
    write(s.knob.label.slice(0, 18), 41, 14);
    const size = wide(s.knob.text) * 2 + 1 <= DOTS.w - 44 ? 2 : 1;
    write(s.knob.text.replace(/→/g, ">").slice(0, 18), 41, 21, size);
    dot(41, 34, DOTS.w - 44, 1);
    dot(41, 33, Math.round((DOTS.w - 44) * s.knob.u), 3);
  } else if (s.hint) {
    s.hint.split("\n").forEach((line, i) => write(line, 41, 17 + i * 8));
  } else {
    const many = Math.floor((DOTS.w - 44) / 3);
    for (let i = 0; i < many; i++) {
      const v = s.loud[s.loud.length - many + i] ?? 0,
        tall = Math.max(1, Math.round(Math.min(1, v) * 11));
      dot(41 + i * 3, 26 - tall, 2, tall * 2 - 1);
    }
  }
  s.lamps.forEach((l, i) => {
    const x = 3 + Math.floor((i * (DOTS.w - 6)) / s.lamps.length),
      wideOne = Math.max(2, Math.floor((DOTS.w - 6) / s.lamps.length) - 2);
    if (l.on) dot(x, 42 + Math.round((1 - l.force) * 2), wideOne, 5 - Math.round((1 - l.force) * 2));
    else dot(x, 46, wideOne, 1);
    if (i === s.at || (s.writing && i === s.cursor && s.at < 0)) dot(x, 48, wideOne, 1);
  });
  c.restore();
}
