// Shaders that people keep for other projects, in this browser.
import { byHand, cleanedLab, type Lab } from "./shader";

const KEY = "phase-shaders",
  MOST = 120;
export type Kept = { name: string; lab: Lab; shot: string };
export function shelf(): Kept[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(list)
      ? list.slice(0, MOST).map((k: any) => ({ name: String(k?.name ?? "Shader").slice(0, 40), lab: cleanedLab(k?.lab), shot: /^data:image\/(jpeg|png|webp);base64,/.test(k?.shot) ? k.shot : "" }))
      : [];
  } catch {
    return [];
  }
}
/** Keep one, in place of the one with the same name. Says what went wrong, if anything did. */
export function keep(lab: Lab, shot: string): string | undefined {
  const list = shelf().filter((k) => k.name !== lab.name);
  if (list.length >= MOST) return `There is room for ${MOST} shaders. Remove one first.`;
  return put([{ name: lab.name, lab, shot }, ...list]);
}
export const drop = (name: string) => put(shelf().filter((k) => k.name !== name));
function put(list: Kept[]): string | undefined {
  try {
    localStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    return "This browser has no room left for it.";
  }
}
/** Whether it came with a file and still waits to be run. */
export const waits = (lab: Lab) => !!lab.guest && byHand(lab);
