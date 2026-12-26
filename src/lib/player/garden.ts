// The panel, the room and the two scenes of Night Garden. Everything here can be
// made by hand in Phase, and all of it is saved with the project.
import { added, blank, dest, play, type Control, type Surface } from "../panel/panel";
import type { Project, snapshot as Snapshot } from "../projects";
import { compile } from "../patch/compile";
import type { Patch } from "../patch/graph";
import { EAR, source, space, type Space } from "../space/room";
import { show } from "./show";

const gold = "#ffb02e",
  blue = "#57a0ff",
  rose = "#ff5d8f";
/** `snapshot` is handed in, so that the examples can be read without the studio and its sound. */
export function nightGarden(p: Project, snapshot: typeof Snapshot) {
  const patch = p.patch!,
    id = (name: string) => patch.nodes.find((n) => n.name === name)!.id,
    end = { bell: id("Bell echo"), bass: id("Bass"), dust: id("Dust haze") };
  let s: Surface = blank();
  const put = (type: Control["type"], more: Partial<Control>) => (s = added(s, type, more).surface);
  put("pads", { x: 0, y: 0, w: 5, h: 4, label: "Bell", colour: gold, play: play(id("Bell"), { steps: [4], octave: 0 }) });
  put("pads", { x: 0, y: 4, w: 5, h: 5, label: "Bass", colour: blue, play: play(id("Bass"), { steps: [0] }) });
  put("pads", { x: 0, y: 9, w: 5, h: 4, label: "Dust", colour: rose, play: play(id("Dust"), { steps: [0, 2, 4] }) });
  put("xy", {
    x: 5, y: 0, w: 12, h: 13, label: "Walk", home: undefined,
    dests: [
      dest("space/walk/x", "x", { smooth: 0.25 }),
      dest("space/walk/z", "y", { smooth: 0.25 }),
      dest(`node/${id("Bell")}/m_1`, "x", { from: 0.08, till: 0.75, smooth: 0.12 }),
      dest(`node/${id("Garden")}/daylight`, "y", { from: 0.06, till: 0.55, smooth: 0.3 }),
    ],
  });
  put("monitor", { x: 17, y: 0, w: 7, h: 9, show: "picture" });
  put("fader", { x: 17, y: 9, w: 2, h: 4, label: "Room", dests: [dest("space/room/amount")] });
  put("text", { x: 19, y: 9, w: 5, h: 4, label: "Hold a light. Drag across the garden." });
  put("scenes", { x: 0, y: 13, w: 9, h: 3, scenes: ["Dusk", "Dawn"] });
  put("glide", { x: 9, y: 13, w: 15, h: 3, label: "Dusk → Dawn" });
  p.surface = { ...s, locked: true };

  /** The same garden at another hour. */
  const hour = (spread: number, light: number, tone: number, room: Space["room"], scale: number): { patch: Patch; space: Space } => {
    const next: Patch = JSON.parse(JSON.stringify(patch)),
      world = next.nodes.find((n) => n.name === "Garden")!,
      r = space();
    Object.assign(world.values, { spread, daylight: light });
    next.nodes.find((n) => n.name === "Bell")!.values.m_1 = tone;
    next.code = compile(next, p.name + " · patched in Phase").code;
    const hang = (from: string, thing: string, spread: number) => source(from, [0, EAR, 1.5], { spread, on: { world: world.id, thing, scale, last: [0, EAR, 1.5] } });
    return {
      patch: next,
      space: { ...r, on: true, near: 1.4, falloff: 0.85, listener: { ...r.listener, at: [0, EAR, 0] }, sources: [hang(end.bell, "bell", 0.1), hang(end.bass, "bass", 0.35), hang(end.dust, "dust", 0.3)], room },
    };
  };
  const at = (name: string, h: { patch: Patch; space: Space }) => {
    Object.assign(p, { patch: h.patch, code: h.patch.code, space: h.space });
    return snapshot(p, name);
  };
  const dawn = at("Dawn", hour(3.1, 1.5, 0.55, { size: 26, decay: 4.6, absorb: 0.35, amount: 0.5 }, 1.9)),
    dusk = at("Dusk", hour(1.3, 0.4, 0.22, { size: 6, decay: 0.7, absorb: 0.8, amount: 0.12 }, 1.9));
  p.scenes = [dusk, dawn];
  p.show = { ...show("Night Garden"), by: "Phase", line: "Hold a light and drag across the garden.", scene: "Dusk", volume: 70 };
}
