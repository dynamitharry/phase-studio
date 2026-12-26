// A first panel for a patch that has none, made from what the patch is. It is
// only a beginning: everything on it can be moved, changed and taken away.
import { find, type Patch } from "../patch/graph";
import { playable } from "../patch/hand";
import { moduleOf } from "../patch/modules";
import { added, blank, colours, dest, play, type Surface } from "./panel";
import { open } from "./reach";

/** The values people reach for first. */
const loved = ["cutoff", "tone", "bright", "room", "delay", "wet", "amount", "ring", "drive"];
export function starter(p: Patch, scenes: number): Surface {
  let s = blank();
  const put = (type: Parameters<typeof added>[1], more: Parameters<typeof added>[2]) => (s = added(s, type, more).surface);
  // Without scenes the rest reaches all the way down.
  const down = scenes ? 11 : 16,
    players = playable(p).slice(0, 3);
  const each = players.length ? Math.floor((scenes ? 15 : 16) / players.length) : 5;
  players.forEach((n, i) =>
    put("pads", { x: 0, y: i * each, w: 8, h: each, colour: colours[1 + ((i * 2) % 7)], play: n.type === "drums" ? play(n.id, { cols: 5, rows: 1 }) : play(n.id, { cols: 4, rows: 2 }) }),
  );
  const values = p.nodes
    .filter((n) => !n.off && moduleOf(n).out !== "image" && n.type !== "screen")
    .flatMap((n) => moduleOf(n).params.filter((a) => open(n.type, false, a) && a.key !== "level" && !p.cables.some((c) => c.to === n.id && c.port === a.key)).map((a) => ({ to: `node/${n.id}/${a.key}`, rank: loved.indexOf(a.key) < 0 ? 99 : loved.indexOf(a.key) })))
    .sort((a, b) => a.rank - b.rank);
  if (values.length) put("xy", { x: 8, y: 0, w: 10, h: down, dests: values.slice(0, 2).map((v, i) => dest(v.to, i ? "y" : "x")) });
  values.slice(2, 4).forEach((v, i) => put("knob", { x: 18 + i * 3, y: 0, w: 3, h: 4, dests: [dest(v.to)] }));
  put("monitor", { x: 18, y: 4, w: 6, h: down - 4, show: find(p, "mixer") ? "picture" : "scope" });
  if (scenes) put("scenes", { x: 8, y: 11, w: 16, h: 2 });
  if (scenes > 1) put("glide", { x: 8, y: 13, w: 16, h: 2 });
  return s;
}
