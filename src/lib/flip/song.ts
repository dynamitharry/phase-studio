// The patch round a loop that has been cut up.
import { build } from "../patch/examples";
import type { Patch } from "../patch/graph";
import type { Order } from "./flips";
const none = Array(16).fill(0),
  row = (s: string) => [...s].map((c) => (c === "." ? 0 : c === "x" ? 1 : +c / 10));
/** Kick, snare, clap, hat and open hat, in sixteenths. */
export const beats = [
  { name: "No drums", rows: undefined, swing: 0 },
  { name: "Dusty", rows: [row("x......7..x....."), row("....x..2.3..x..."), none, row("8.5.8.5.8.5.8.54"), none], swing: 0.16 },
  { name: "House", rows: [row("x...x...x...x..."), none, row("....x.......x..."), row("3.3.3.3.3.3.3.34"), row("..7...7...7...7.")], swing: 0 },
  { name: "Broken", rows: [row("x..x......x....."), row("....x..3.3..x..3"), none, row("8.48.48.8.48.484"), row("..............6.")], swing: 0.06 },
  { name: "Half time", rows: [row("x.....5...x....."), row("........x......."), row("........6......."), row("7575757575757575"), none], swing: 0 },
] as const;
export type Ask = Order & { sound: string; bars: number; tune: number; drums: string; /** 0 is shut and 1 is open. */ tone: number };
export function song(a: Ask): Patch {
  const beat = beats.find((b) => b.name === a.drums) ?? beats[0],
    nodes: Parameters<typeof build>[1] = {
      chops: ["chop", { sound: a.sound, bars: a.bars, length: 32, tune: a.tune, level: 1, order: [...a.order], turn: [...a.turn] }, "Chops"],
      tone: ["filter", { shape: "low", cutoff: Math.round(220 * (12000 / 220) ** a.tone), bite: 2 }, "Tone"],
      picture: ["screen", {}],
    },
    cables = ["chops > tone > mixer", "chops > picture.flash"];
  if (beat.rows) {
    nodes.drums = ["drums", { rows: beat.rows.map((r) => [...r]), swing: beat.swing, level: 0.8 }, "Drums"];
    cables[0] = "chops > tone > press > mixer";
    nodes.press = ["pump", { push: 0.3, back: 0.14 }, "Room for the kick"];
    cables.push("drums > mixer", "drums > press.key");
  }
  return build(["C", "major"], nodes, cables, beat.rows ? [{ name: "Alone", length: 4 }, { name: "Everybody", length: 8 }] : [{ name: "Chops", length: 8 }], {
    [beat.rows ? "press" : "tone"]: { level: 1 },
    ...(beat.rows ? { drums: { level: 0.9, rests: [0] } } : {}),
  });
}
