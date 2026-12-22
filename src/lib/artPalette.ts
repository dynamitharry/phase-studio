// Display colours are independent of editor and track colours.
export const palettes = [
  { name: "Theme", colors: [] },
  { name: "Neon", colors: ["#b279ff", "#33efff", "#ff368b"] },
  { name: "Dusk", colors: ["#fb9064", "#ffe0a2", "#8652ee"] },
  { name: "Ice", colors: ["#7bcfff", "#c9fff9", "#344eff"] },
  { name: "Jade", colors: ["#42ebb2", "#ceff78", "#009ba6"] },
  { name: "Lava", colors: ["#ff633a", "#ffcd72", "#e71748"] },
  { name: "Mono", colors: ["#cccccc", "#ffffff", "#838383"] },
];
export let art = palettes[0];
export let linearColors: number[][] = [];
export function pickPalette(name: string) {
  art = palettes.find((p) => p.name === name) ?? palettes[0];
  linearColors = art.colors.map((hex) =>
    [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2),
  );
  return art;
}
