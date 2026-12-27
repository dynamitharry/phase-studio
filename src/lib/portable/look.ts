// How a portable looks: the case it is in, and who lives on its screen.
import { cleanedCase, type Case } from "./case";
export type Look = { body: string; critter: string; /** A case that somebody has designed, in place of the ready-made one. */ case?: Case };
export type Body = { title: string; /** The case, from light to shade. */ shell: [string, string]; /** Print and lines on it. */ print: string; keys: string; dark: string; /** Knobs and lamps. */ marks: [string, string, string, string]; /** The screen, and what is drawn on it. */ glass: string; ink: string; /** A step that is on, and a key that is held. */ lit: string };
export const bodies: Record<string, Body> = {
  bone: { title: "Bone", shell: ["#efe9dc", "#d3cbb9"], print: "#2a2824", keys: "#fbf8f0", dark: "#35322d", marks: ["#ff5b2e", "#2f6df0", "#f2b705", "#3a3833"], glass: "#c9d3b2", ink: "#1d2616", lit: "#ff5b2e" },
  lime: { title: "Lime", shell: ["#d8f24e", "#aecb1d"], print: "#1c2203", keys: "#f4fbd0", dark: "#23290a", marks: ["#1c2203", "#ff4f8b", "#ffffff", "#2d63ff"], glass: "#16190c", ink: "#d8f24e", lit: "#ff4f8b" },
  coral: { title: "Coral", shell: ["#ff7f63", "#e2503a"], print: "#38100a", keys: "#ffe9df", dark: "#45150d", marks: ["#fff1e8", "#38100a", "#ffd166", "#5ae0d0"], glass: "#ffe2c9", ink: "#5a1a0f", lit: "#ffe14a" },
  sand: { title: "Sand", shell: ["#e8b765", "#c98f36"], print: "#33210a", keys: "#fbeccd", dark: "#3b2810", marks: ["#33210a", "#e4502c", "#fff4dc", "#26786c"], glass: "#2a1b0a", ink: "#ffbe4d", lit: "#ff5a34" },
  clear: { title: "Clear", shell: ["#a99bff", "#6e5ce0"], print: "#f5f2ff", keys: "#ded7ff", dark: "#2a1f6b", marks: ["#f5f2ff", "#64f5c8", "#ff7ac0", "#ffd84d"], glass: "#0d0a26", ink: "#8dfbd6", lit: "#64f5c8" },
  night: { title: "Night", shell: ["#33343b", "#1b1c21"], print: "#e9e7e0", keys: "#d9d7d0", dark: "#08080a", marks: ["#ff5b2e", "#e9e7e0", "#8b8d98", "#c9f26b"], glass: "#240806", ink: "#ff5a3c", lit: "#ff5b2e" },
};
/** Two pictures each, of the same size. They take turns while it plays. */
export const critters: Record<string, { title: string; frames: [string[], string[]] }> = {
  moth: {
    title: "Moth",
    frames: [
      ["....#....#....", ".....#..#.....", "###...##...###", "#..##.##.##..#", "#.#.######.#.#", ".#..#.##.#..#.", "..###.##.###..", "..#.#.##.#.#..", "..##..##..##..", "......##......"],
      ["....#....#....", ".....#..#.....", "......##......", "...##.##.##...", "..#.######.#..", "..#.#.##.#.#..", "..###.##.###..", "...##.##.##...", "....#.##.#....", "......##......"],
    ],
  },
  snail: {
    title: "Snail",
    frames: [
      ["....#####.....", "...#.....#..#.", "..#..###..#..#", "..#.#...#.#.##", "..#.#.#.#.####", "..#.#.###.#.##", "..#..#....####", "...#.....#.##.", ".############.", "############.."],
      ["....#####.....", "...#.....#.#.#", "..#..###..##.#", "..#.#...#.#.##", "..#.#.#.#.####", "..#.#.###.#.##", "..#..#....####", "...#.....#.##.", "..###########.", "###########..."],
    ],
  },
  crab: {
    title: "Crab",
    frames: [
      ["##..........##", "#.#........#.#", "##..#....#..##", ".#..#....#..#.", ".############.", "..##.####.##..", "..##########..", "..###....###..", ".#.########.#.", "#..#..##..#..#"],
      ["..............", "##..#....#..##", "#.#.#....#.#.#", "##.######.###.", ".############.", "..##.####.##..", "..##########..", "..####..####..", "..#.######.#..", ".#.#..##..#.#."],
    ],
  },
  jelly: {
    title: "Jelly",
    frames: [
      ["....######....", "..##......##..", ".#..##..##..#.", ".#..##..##..#.", ".#..........#.", ".############.", "..#..#..#..#..", ".#..#..#..#...", "..#..#..#..#..", "...#..#..#..#."],
      ["..............", "...########...", ".##..#..#..##.", "#...##..##...#", "#............#", "##############", ".#..#..#..#...", "..#..#..#..#..", ".#..#..#..#...", ".............."],
    ],
  },
  ghost: {
    title: "Ghost",
    frames: [
      ["....######....", "...########...", "..###..#..##..", "..###..#..##..", "..##########..", "..####..####..", "..####..####..", "..##########..", "..##.####.##..", "..#...##...#.."],
      ["....######....", "...########...", "..##..#..###..", "..##..#..###..", "..##########..", "..##########..", "..####..####..", "..##########..", "..###.##.###..", "...#..##..#..."],
    ],
  },
};
const shade = (hex: string, by: number) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * by).toString(16).padStart(2, "0")).join("");
/** The colours to know it by. Those of a case of its own come first. */
export const bodyOf = (l?: Look): Body => {
  const b = bodies[l?.body ?? ""] ?? bodies.bone,
    c = l?.case;
  return c ? { ...b, title: "Its own", shell: [c.shell, shade(c.shell, 0.78)], print: c.print, keys: c.key, marks: [c.light, c.key, c.print, c.light], glass: c.glass, ink: c.ink, lit: c.light } : b;
};
export const critterOf = (l?: Look) => critters[l?.critter ?? ""] ?? critters.moth;
export const cleanedLook = (raw: any): Look | undefined => {
  if (!raw || typeof raw !== "object") return;
  const own = cleanedCase(raw.case);
  return { body: Object.hasOwn(bodies, raw.body) ? raw.body : "bone", critter: Object.hasOwn(critters, raw.critter) ? raw.critter : "moth", ...(own ? { case: own } : {}) };
};
