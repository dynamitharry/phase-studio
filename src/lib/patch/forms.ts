// Forms in three dimensions that the music builds. Some of them grow, a piece
// for every note, and the others take a form and make something more of it.
// Each is a picture too, so a chain can be seen at every step and ends in
// Picture like any other. How they grow and are painted is in lib/form.
import type { Kind, Module, Param } from "./modules";
import type { Values } from "./graph";
import type { Look } from "./pictures";
import { additions } from "./expansion";

const percent = (v: number) => Math.round(v * 100) + "%";
const times = (v: number) => "×" + +v.toFixed(2);
const degrees = (v: number) => Math.round(v * 360) + "°";
const move = (key: string, label: string, min: number, max: number, step = 0.01, more: Partial<Param> = {}): Param => ({ key, label, min, max, step, mod: true, show: percent, ...more });
const whole = (key: string, label: string, min: number, max: number, step = 1): Param => ({ key, label, min, max, step, mod: true });
const choose = (key: string, label: string, options: string[]): Param => ({ key, label, options });
const colour = move("tone", "colour", 0, 1, 0.01, { round: true });
const reach = move("reach", "colours", 0, 1);
const pulse = move("pulse", "pulse", 0, 2);
/** When it begins again from the ground. */
export const AGAIN = ["never", "4 bars", "8 bars", "16 bars", "32 bars", "every section"];
const again = { ...choose("again", "again", AGAIN), full: "begins again" };
const PIECES = ["blocks", "pillars", "beads"];

/** Everything that gives a form, and so can be patched into what changes one. */
export const FORMS = ["gPlant", "gCrystal", "gTowers", "gRibbon", "gField", "gCopies", "gBend", "gOnTop", "gJoin", "gStudio"];
/** Those that grow by themselves, from the notes they hear. */
export const GROWS = FORMS.slice(0, 5);
const form = (port = "in", label = "form") => ({ port, label, kinds: ["image"] as Kind[], only: FORMS });
const notes = { port: "hit", label: "grows with", kinds: ["rhythm", "sound", "notes"] as Kind[], many: true };
const strikes = { ...notes, label: "strikes" };

const near = (a: Param, v: number, by: number) => {
  const n = v + (Math.random() * 2 - 1) * by * 0.5 * (a.max! - a.min!);
  return +(Math.round(Math.max(a.min!, Math.min(a.max!, n)) / a.step!) * a.step!).toFixed(3);
};
type Given = Omit<Module, "w" | "h" | "out" | "mutate" | "group"> & { drag: [string, string] };
function formed({ drag, ...m }: Given): Module & { look: Look } {
  const grows = GROWS.includes(m.type),
    defaults: Values = { ...m.defaults, ...(grows ? { again: "never", ink: "" } : {}) },
    params = grows ? [...m.params, again] : m.params;
  if (grows) additions[m.type] = { ink: "" };
  return {
    ...m,
    defaults,
    params,
    group: "3D forms",
    w: Math.max(256, params.length * 46),
    h: 168,
    out: "image",
    look: { paint: "", drag, form: true },
    mutate: (v, amount) => {
      const next = { ...v };
      for (const a of params)
        if (a === again || a === pulse) continue;
        else if (a.options) {
          if (Math.random() < amount * 0.35) next[a.key] = a.options[Math.floor(Math.random() * a.options.length)];
        } else if (Math.random() < 0.3 + amount * 0.4) next[a.key] = near(a, v[a.key], amount * 0.7);
      return next;
    },
  };
}

export const forms = [
  formed({
    type: "gPlant",
    title: "Plant",
    blurb: "A tree, a bush, a coral or a vine that grows a branch for every note",
    hint: "High notes grow high up and low notes low down. Drag sideways to spread it, up for flowers.",
    inputs: [notes],
    params: [choose("form", "form", ["tree", "bush", "coral", "vine"]), move("spread", "spread", 0.1, 1.6), move("curl", "curl", 0, 1), move("thick", "thick", 0.3, 2.5), move("bloom", "flowers", 0, 1), move("size", "size", 0.4, 2), move("sway", "sway", 0, 2), colour],
    defaults: { form: "tree", spread: 0.8, curl: 0.25, thick: 1, bloom: 0.6, size: 1, sway: 0.5, tone: 0.05 },
    drag: ["spread", "bloom"],
  }),
  formed({
    type: "gCrystal",
    title: "Crystal",
    blurb: "A star, a cluster or a flake of snow with a new spike for every note",
    hint: "High and hard notes make long spikes. Drag sideways for thickness, up for size.",
    inputs: [notes],
    params: [choose("form", "form", ["star", "cluster", "snow"]), move("size", "size", 0.4, 1.8), move("thick", "thick", 0.3, 2.5), move("small", "small", 0, 1, 0.01, { full: "small ones" }), colour, reach],
    defaults: { form: "cluster", size: 1, thick: 1, small: 0.5, tone: 0.1, reach: 0.4 },
    drag: ["thick", "size"],
  }),
  formed({
    type: "gTowers",
    title: "Towers",
    blurb: "A city where every note is a house, and a high note a high one",
    hint: "Where there is a house already, it becomes taller. Drag sideways for how many there is room for, up for height.",
    inputs: [notes],
    params: [choose("form", "form", ["spiral", "rows", "ring"]), choose("piece", "made of", PIECES), whole("count", "room for", 16, 196), move("height", "height", 0.2, 2.5), move("width", "width", 0.3, 1.6), move("gap", "apart", 0, 1.5), colour, reach],
    defaults: { form: "spiral", piece: "blocks", count: 90, height: 1, width: 1, gap: 0.5, tone: 0.1, reach: 0.5 },
    drag: ["count", "height"],
  }),
  formed({
    type: "gRibbon",
    title: "Ribbon",
    blurb: "The melody as a ribbon through space, with a bead for every note",
    hint: "It climbs when the melody does. Drag sideways for how far it turns with each note, up for thickness.",
    inputs: [notes],
    params: [choose("form", "form", ["spiral", "knot", "shell", "tunnel"]), whole("count", "notes", 12, 240), move("turn", "turn", 0.05, 1.2), move("size", "size", 0.4, 1.8), move("thick", "thick", 0, 3), move("beads", "beads", 0, 2), colour, reach],
    defaults: { form: "spiral", count: 96, turn: 0.35, size: 1, thick: 1, beads: 0.8, tone: 0.05, reach: 0.6 },
    drag: ["turn", "thick"],
  }),
  formed({
    type: "gField",
    title: "Field",
    blurb: "Hundreds of pieces that every note goes through like a wave",
    hint: "It is all there from the beginning. Drag sideways for how many, up for how far they are lifted.",
    inputs: [notes],
    params: [choose("form", "form", ["sheet", "ball", "block", "ring"]), choose("piece", "made of", ["beads", "blocks", "pillars"]), whole("count", "count", 5, 32), move("size", "size", 0.3, 1.8), move("lift", "lift", 0, 2), colour, reach],
    defaults: { form: "ball", piece: "blocks", count: 18, size: 1, lift: 0.8, tone: 0.05, reach: 0.5 },
    drag: ["count", "lift"],
  }),
  formed({
    type: "gCopies",
    title: "Copies",
    blurb: "Many of the same form: in a ring, as a tower, in rows or all over a ball",
    hint: "Drag sideways for how many, up for how far apart.",
    inputs: [form(), strikes],
    params: [choose("way", "way", ["ring", "tower", "rows", "ball"]), whole("count", "count", 1, 32), move("apart", "apart", 0, 4, 0.01, { show: times }), move("turn", "turn", -0.5, 0.5, 0.005, { show: degrees }), move("less", "smaller", 0.6, 1), move("hue", "colours", 0, 0.5), pulse],
    defaults: { way: "ring", count: 6, apart: 1.2, turn: 0.08, less: 1, hue: 0.05, pulse: 1 },
    drag: ["count", "apart"],
  }),
  formed({
    type: "gBend",
    title: "Bend",
    blurb: "Wrings a form, bends it, makes waves in it, crumples it or blows it apart",
    hint: "Drag sideways for how much, up for how fine. Every strike does it a little more.",
    inputs: [form(), strikes],
    params: [choose("form", "way", ["wring", "bend", "waves", "crumple", "blow apart"]), move("amount", "amount", -1, 1), move("fine", "fine", 0.2, 3, 0.01, { show: times }), move("speed", "speed", -2, 2, 0.05, { show: times }), pulse],
    defaults: { form: "wring", amount: 0.35, fine: 1, speed: 0.3, pulse: 1 },
    drag: ["amount", "fine"],
  }),
  formed({
    type: "gOnTop",
    title: "On top",
    blurb: "Sets one form on the ends of another: crystals on a tree, trees on a city",
    hint: "The form to set there goes into on the ends. Drag sideways for how many places, up for size.",
    inputs: [form(), form("b", "on the ends"), strikes],
    params: [move("share", "places", 0.01, 1), move("size", "size", 0.1, 3), move("stand", "stands", 0, 1), move("turn", "turn", 0, 1, 0.01, { round: true, show: degrees }), move("hue", "colours", 0, 0.5), pulse],
    defaults: { share: 0.3, size: 0.8, stand: 0.8, turn: 0, hue: 0, pulse: 1 },
    drag: ["share", "size"],
  }),
  formed({
    type: "gJoin",
    title: "Join",
    blurb: "Two forms side by side, or one that becomes the other piece by piece",
    hint: "Drag sideways from the first to the second, up for how far apart.",
    inputs: [form("in", "A"), form("b", "B")],
    params: [choose("way", "way", ["both", "becomes"]), move("blend", "blend", 0, 1, 0.01, { show: (v) => (v <= 0 ? "A" : v >= 1 ? "B" : percent(v)) }), move("apart", "apart", 0, 4, 0.01, { show: times })],
    defaults: { way: "becomes", blend: 0.5, apart: 1 },
    drag: ["blend", "apart"],
  }),
  formed({
    type: "gStudio",
    title: "Studio",
    blurb: "Light, material, floor and camera for a form",
    hint: "Last in a chain of forms. Drag sideways to go nearer, up to look from above. A picture patched into mirrors is seen in metal and glass.",
    inputs: [form(), { port: "b", label: "mirrors", kinds: ["image"] }, strikes],
    params: [choose("look", "material", ["clay", "metal", "glass", "light", "pearl"]), choose("light", "lamps", ["from the side", "from above", "from behind", "in colour"]), choose("floor", "floor", ["none", "shadow", "mirror"]), move("high", "angle", 2, 88, 1, { full: "from above", show: (v) => Math.round(v) + "°" }), move("near", "near", 0.4, 4, 0.01, { show: times }), move("speed", "spin", -2, 2, 0.05, { show: times }), move("mist", "mist", 0, 1)],
    defaults: { look: "pearl", light: "from the side", floor: "mirror", high: 14, near: 1.1, speed: 0.3, mist: 0.25 },
    drag: ["near", "high"],
  }),
];
