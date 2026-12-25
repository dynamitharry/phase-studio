// The colours that pictures are painted from. They have nothing to do with the
// colours of the editor or the tracks. A song can bring its own, and those are
// worn for as long as it steers the picture.
export type Palette = {
  name: string;
  colors: string[];
  /** What is behind the light. Black when nothing is said. */
  paper?: string;
};
export const palettes: Palette[] = [
  { name: "Theme", colors: [] },
  { name: "Neon", colors: ["#b279ff", "#33efff", "#ff368b"] },
  { name: "Dusk", colors: ["#fb9064", "#ffe0a2", "#8652ee"] },
  { name: "Ice", colors: ["#7bcfff", "#c9fff9", "#344eff"] },
  { name: "Jade", colors: ["#42ebb2", "#ceff78", "#009ba6"] },
  { name: "Lava", colors: ["#ff633a", "#ffcd72", "#e71748"] },
  { name: "Mono", colors: ["#cccccc", "#ffffff", "#838383"] },
];
/** Own pictures blend through all of them. Scenes are painted with the first three. */
export const MOST = 6;
/** Every colour in a text, so that nothing else can come in with a file. */
export const hexes = (text: unknown): string[] => (String(text ?? "").match(/#[0-9a-f]{6}\b/gi) ?? []).slice(0, MOST).map((c) => c.toLowerCase());
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
export const linear = (hex: string) => channels(hex).map((v) => v ** 2.2);

let picked = palettes[0],
  worn: Palette | undefined,
  wearing = "";
export let art: Palette = picked;
export let linearColors: number[][] = [];
/** The background as it is shown on the screen. */
export let paper = [0, 0, 0];
function mixed() {
  const colors = worn?.colors.length ? worn.colors : picked.colors,
    back = worn?.paper || picked.paper;
  art = { name: picked.name, colors, ...(back ? { paper: back } : {}) };
  linearColors = colors.map(linear);
  paper = back ? channels(back) : [0, 0, 0];
}
export function pickPalette(p: Palette) {
  picked = p;
  mixed();
}
/** The colours of the song that plays. Asked every frame, so it changes only when they do. */
export function wear(ink = "", back = "") {
  const key = ink + "/" + back;
  if (key === wearing || (key === "/" && !worn)) return;
  wearing = key;
  worn = key === "/" ? undefined : { name: "", colors: hexes(ink), paper: hexes(back)[0] };
  mixed();
}

// ------------------------------------------------------------------ making
const hex = (h: number, s: number, l: number) => {
  const f = (n: number) => {
    const k = (n + h * 12) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
      .toString(16)
      .padStart(2, "0");
  };
  return "#" + f(0) + f(8) + f(4);
};
/** Colours that belong together, made by chance: near, opposite, or evenly apart. */
export function chanced(count = 3): string[] {
  const start = Math.random(),
    step = [0.07, 0.11, 0.5, 1 / 3, 0.42][Math.floor(Math.random() * 5)];
  return Array.from({ length: count }, (_, i) => hex((start + i * step + (Math.random() - 0.5) * 0.03 + 1) % 1, 0.7 + Math.random() * 0.3, [0.58, 0.72, 0.46][i % 3] + (Math.random() - 0.5) * 0.1));
}
