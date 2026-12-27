// D7. Three studios: machines of the collection on one desk, cabled into each other, with
// pedals that are made for that desk only, places to look from, scenes and a panel to play.
import { across, at, machine, parts, piece, plays, steps, surface, dest } from "../kit.mjs";
import portables from "./portables.mjs";
import grooveboxes from "./grooveboxes.mjs";

const { portable, ports, graph, compile, desk: desks } = parts;
const shelf = new Map([...portables, ...grooveboxes].map((w) => [w.uid.slice(9), w]));
const work = (id, name, { make, ...more }) => ({ uid: "official-" + id, kind: "project", group: "D7", name, version: "1.0", ...more, shot: { view: "Desk", after: 6 }, make });

/** Everything on one desk. `on` is [who, a machine or the name of one of ours, x, y, size, level], and `cords` are
    written "who: way out > who: way in", with the words that stand at the holes on the back of the machine. */
function studio(name, { key, bpm, on, cords, views, panel, scenes }) {
  let p = { ...graph.blank(), key: { root: key[0], mode: key[1] } };
  const who = {}, spots = {};
  for (const [as, what, x, y, s = 1, level = 0.7] of on) {
    const it = typeof what === "string" ? shelf.get(what).make() : what, out = portable.unpacked(p, { ...it, levels: it.levels && Object.fromEntries(Object.entries(it.levels).map(([k, v]) => [k, +(v * (level / 0.8)).toFixed(3)])), level }, { x: 0, y: Object.keys(who).length * 900 });
    p = out.patch, who[as] = out.id, spots[out.id] = { x, y, s };
  }
  const machineOf = (as) => p.groups.find((g) => g.id === who[as]) ?? (() => { throw Error(name + " has no " + as); })();
  /** "kiln: Filter tone" is the first of that name, "kiln: Filter tone 2" the second. */
  const port = (text, io) => {
    const [, as, label, nth] = /^(\w+): (.+?)(?: (\d))?$/.exec(text.trim()), all = ports.portsOf(p, machineOf(as)).filter((q) => q.io === io && q.label === label), found = all[(nth ?? 1) - 1];
    if (!found) throw Error(`${name}: ${as} has no "${label}". It has ${ports.portsOf(p, machineOf(as)).filter((q) => q.io === io).map((q) => q.label).join(", ")}`);
    return found;
  };
  for (const cord of cords) {
    const [a, b] = cord.split(" > "), next = ports.plugged(p, port(a, "out"), port(b, "in"));
    if (!next) throw Error(`${name}: "${cord}" does not fit`);
    p = next;
  }
  const to = (text, more = {}) => { const q = port(text, "in"); return dest(`node/${q.node}/${q.key}`, "y", { smooth: 0.12, ...more }); };
  const set = (from, values = {}, quiet = []) => {
    let next = { ...from, nodes: from.nodes.map((n) => ({ ...n, values: { ...n.values } })) };
    for (const [text, v] of Object.entries(values)) { const q = port(text, "in"), n = next.nodes.find((n) => n.id === q.node); if (typeof n.values[q.key] !== "number") throw Error(text + " is not a number"); n.values[q.key] = v; }
    for (const as of quiet) next = desks.mute(next, next.groups.find((g) => g.id === who[as]), true);
    return next;
  };
  const all = desks.around(Object.entries(spots).map(([id, s]) => desks.boxOf(p.groups.find((g) => g.id === id), s))), see = (b, wide = 1000, high = 570) => ({ x: Math.round(b.x + b.w / 2), y: Math.round(b.y + b.h / 2) - 20, z: +Math.min(1.2, wide / (b.w + 100), high / (b.h + 80)).toFixed(3) });
  p.desk = { at: spots, look: see(all), views: [{ name: "Everything", ...see(all) }, ...views.map(([label, ...list]) => ({ name: label, ...see(desks.around(list.map((as) => desks.boxOf(machineOf(as), spots[who[as]])))) }))] };
  // It opens with the scene in the middle, where nothing is quiet.
  const first = set(p, scenes[1][1]);
  return piece(name, bpm, first, (x, keep) => {
    const made = scenes.map(([label, values, quiet]) => { const q = set(p, values, quiet), written = { ...q, code: compile(q, label).code }; Object.assign(x, { patch: written, code: written.code }); return keep(x, label); });
    Object.assign(x, { patch: made[1].patch, code: made[1].code, scenes: made, surface: surface(panel({ to, id: (as) => who[as] })) });
  });
}
const pedal = (id, name, nodes, cables, dress, critter) => machine({ id, name, nodes, cables, dress, critter });

export default [
  work("blastfurnace", "Blast Furnace", {
    purpose: "Four machines that make one warehouse.",
    about: "Brick Kiln leads. Its kick strikes Ferro, its bass line is played by Peat as well, and both of them leave through the same chimney, a pedal made for this desk.",
    how: "Press Play and look at the desk: the cables show who tells whom what to do. Change the pattern on the kiln, and Peat follows. The panel has the kiln itself, a pad for the chimney and three scenes: Coal, Glow and Slag. Glide slides from the scene you are in to another.",
    controls: ["Brick Kiln on the panel", "Chimney pad", "Three scenes", "Glide", "Alloy", "Chew", "Draught"], tags: ["studio", "techno", "desk", "cables"], uses: ["official-kiln", "official-ferro", "official-peat"],
    make: () => studio("Blast Furnace", {
      key: ["F", "minor"], bpm: 128,
      on: [
        ["kiln", "kiln", 0, 0, 1, 0.62], ["ferro", "ferro", 1360, 0, 1, 0.5], ["peat", "peat", 0, 920, 1, 0.42],
        ["flue", pedal("chimney", "Chimney", { soot: ["drive", { amount: 0.5, bits: 16, trim: 0.8 }], draught: ["filter", { shape: "low", cutoff: 5200, bite: 5 }], bend: ["delay", { time: 0.1875, repeats: 0.5, amount: 0.3 }], stack: ["space", { size: 5, amount: 0.28 }] }, ["soot > draught > bend > stack > mixer"], (to) => ({
          w: 560, h: 660, shape: "bite", round: 40, material: "metal", screws: "slot", shell: "#5c2a1c", print: "#ffd9a8", light: "#ff7a2f", key: "#1d1411", glass: "#140b08", ink: "#ff9a4a", face: "wide", seed: 41, wear: 0.7,
          parts: [at("label", 60, 40, 440, 60, { label: "chimney", size: 52 }), at("display", 60, 118, 440, 150, { style: "flush", screen: { shows: "scope" } }), across("knob", 62, 300, 200, 190, 236, [{ label: "draught", dests: [to("draught.cutoff")] }, { label: "soot", dests: [to("soot.amount")] }], { style: "cap", size: 18 }), across("knob", 80, 510, 110, 110, 145, [{ label: "echo", dests: [to("bend.amount")] }, { label: "again", dests: [to("bend.repeats", 0, 0.9)] }, { label: "height", dests: [to("stack.amount")] }], { style: "cap", size: 15 })],
        }), "crab"), 1360, 780, 1, 0.75],
      ],
      cords: ["kiln: Kick trigger strikes > ferro: Ferro strikes", "kiln: Morph notes > peat: notes in", "ferro: sound out > flue: sound in", "peat: sound out > flue: sound in"],
      views: [["Kiln", "kiln"], ["Metal", "ferro", "flue"], ["Peat", "peat"]],
      scenes: [["Coal", { "flue: Filter tone": 1800, "ferro: Ferro alloy": 0.25, "peat: Peat chew": 0.2 }], ["Glow", { "flue: Filter tone": 6500, "ferro: Ferro alloy": 0.6, "peat: Peat chew": 0.6, "kiln: Morph blend": 1 }], ["Slag", { "flue: Filter tone": 900, "flue: Echo amount": 0.7, "ferro: Ferro alloy": 0.85, "peat: Peat chew": 0.75 }, ["kiln"]]],
      panel: ({ to, id }) => [
        ["portable", 0, 0, 14, 11, { label: "Brick Kiln", of: id("kiln") }],
        ["xy", 14, 0, 10, 8, { label: "Chimney", colour: "#ff6f47", dests: [{ ...to("flue: Filter tone"), axis: "x" }, to("flue: Drive drive", { till: 0.8 }), to("flue: Echo amount", { till: 0.7 })] }],
        ["knob", 14, 8, 3, 4, { label: "Alloy", colour: "#a88cff", dests: [to("ferro: Ferro alloy")] }], ["knob", 17, 8, 3, 4, { label: "Chew", colour: "#c9f26b", dests: [to("peat: Peat chew")] }], ["knob", 20, 8, 4, 4, { label: "Draught", colour: "#ffb02e", dests: [to("flue: Space amount")] }],
        ["scenes", 0, 11, 14, 5, { scenes: ["Coal", "Glow", "Slag"] }], ["glide", 14, 12, 10, 4, { label: "Glide" }],
      ],
    }),
  }),
  work("slackwater", "Slack Water", {
    purpose: "The quarter of an hour when the tide does not know which way to go.",
    about: "Night Bus writes the melody. Two Moths repeats it in canon and Slow Tape plays the canon on old wood. Moon Dial only hums to itself and moves the others, over sixteen and thirty two bars.",
    how: "Leave it running. Pull a cable out of Night Bus and the moths fall back on what they had. On the panel you play Lantern Fish over it, and the pad is the room under the pier.",
    controls: ["Lantern Fish on the panel", "Pier pad", "Three scenes", "Glide", "Rain", "Wings"], tags: ["studio", "ambient", "desk", "cables"], uses: ["official-nightbus", "official-twomoths", "official-slowtape", "official-lantern"],
    make: () => studio("Slack Water", {
      key: ["D#", "dorian"], bpm: 74,
      on: [
        ["bus", "nightbus", 0, 0, 1, 0.75], ["moths", "twomoths", 0, 610, 1, 0.6], ["tape", "slowtape", 760, 610, 1, 0.8], ["fish", "lantern", 1600, 560, 1, 0.6],
        ["moon", machine({ id: "moondial", name: "Moon Dial", nodes: { ebb: ["lfo", { shape: "sine", bars: 16, low: 0.1, high: 0.8 }, "Ebb"], flow: ["lfo", { shape: "tri", bars: 32, low: 0.15, high: 0.6 }, "Flow"], line: steps("0 . . . . . . . 3 . . . . . . .", { bars: 8, holds: Array.from({ length: 16 }, (_, i) => +(i % 8 > 0)) }), hum: ["synth", { wave: "sine", octave: 1, fm: 0.6, attack: 2, decay: 1, sustain: 0.8, release: 3, level: 0.4 }, "Hum"], halo: ["space", { size: 10, amount: 0.4 }] }, cables: ["line > hum > halo > mixer", "ebb > hum.fm"], critter: "ghost", dress: (to) => ({
          w: 460, h: 460, shape: "arch", round: 230, material: "plastic", screws: "none", shell: "#e8e4d6", print: "#2b2f45", light: "#7f8cff", key: "#2b2f45", glass: "#1c2036", ink: "#e8e4d6", face: "capitals", seed: 12, wear: 0.15,
          parts: [at("label", 110, 56, 240, 38, { label: "moon dial", size: 32 }), at("knob", 130, 104, 200, 220, { label: "hum", style: "cap", size: 18, dests: [to("hum.level")] }), at("fader", 120, 350, 220, 40, { label: "halo", style: "slim", dests: [to("halo.amount")] })],
        }) }), 1500, 0, 1, 0.8],
        ["pier", pedal("underpier", "Under the Pier", { wet: ["chorus", { amount: 0.5 }], posts: ["delay", { time: 0.375, repeats: 0.45, amount: 0.3 }], dark: ["filter", { shape: "low", cutoff: 4200, bite: 1 }], hollow: ["space", { size: 9, amount: 0.45 }] }, ["wet > posts > dark > hollow > mixer"], (to) => ({
          w: 1420, h: 250, shape: "box", round: 6, material: "wood", screws: "cross", shell: "#6b7a78", print: "#f2efe2", light: "#ffd27a", key: "#26302f", glass: "#0d1717", ink: "#bfe6dc", face: "narrow", seed: 77, wear: 0.8,
          parts: [at("label", 40, 34, 330, 40, { label: "under the pier", size: 30 }), at("display", 40, 92, 330, 120, { style: "flush", screen: { shows: "scope" } }), across("knob", 420, 40, 170, 175, 240, [{ label: "posts", dests: [to("posts.amount")] }, { label: "again", dests: [to("posts.repeats", 0, 0.9)] }, { label: "dark", dests: [to("dark.cutoff")] }, { label: "hollow", dests: [to("hollow.amount")] }], { style: "cap", size: 18 })],
        }), "ghost"), 420, 1520, 1, 0.85],
      ],
      cords: ["bus: Steps notes > moths: notes in", "moths: Canon notes > tape: notes in", "moon: Ebb > fish: Lantern tide", "moon: Flow > moths: Moth wings", "moths: sound out > pier: sound in", "tape: sound out > pier: sound in", "fish: sound out > pier: sound in"],
      views: [["The bus", "bus", "moon"], ["Moths and tape", "moths", "tape"], ["The fish", "fish"], ["Pier", "pier"]],
      scenes: [["Low water", { "pier: Filter tone": 1600, "bus: Night Bus rain": 0.2 }, ["fish"]], ["Slack", { "pier: Filter tone": 4200, "bus: Night Bus rain": 0.45 }], ["High water", { "pier: Filter tone": 9000, "pier: Space amount": 0.7, "bus: Night Bus rain": 0.8 }, ["tape"]]],
      panel: ({ to, id }) => [
        ["portable", 0, 0, 12, 12, { label: "Lantern Fish", of: id("fish") }], ["xy", 12, 0, 12, 8, { label: "Under the pier", colour: "#57a0ff", dests: [{ ...to("pier: Filter tone"), axis: "x" }, to("pier: Space amount"), to("pier: Echo amount", { till: 0.7 })] }],
        ["knob", 12, 8, 4, 4, { label: "Rain", colour: "#2fe0b5", dests: [to("bus: Night Bus rain")] }], ["knob", 16, 8, 4, 4, { label: "Heater", colour: "#ffb02e", dests: [to("bus: Night Bus heater")] }], ["knob", 20, 8, 4, 4, { label: "Lamp", colour: "#ffb02e", dests: [to("moths: Moth lamp")] }],
        ["scenes", 0, 12, 12, 4, { scenes: ["Low water", "Slack", "High water"] }], ["glide", 12, 12, 12, 4, { label: "Glide" }],
      ],
    }),
  }),
  work("backkitchen", "Back Kitchen", {
    purpose: "Dub made of pots, teeth and rubber, all washed in one sink.",
    about: "Fever Dub cooks. Milk Tooth bites along with its bass, and the scrap metal of Gutter Orchestra decides when the Rubber Choir may open its mouth. What they leave goes down the same drain.",
    how: "Turn the hits on Gutter Orchestra and hear the choir follow, for it is struck by the same hand. The large pad on the panel is the sink: to the right is the drain, upwards the echo that does not stop. Service, Rush and Washing Up are three scenes.",
    controls: ["Fever Dub on the panel", "Sink pad", "Three scenes", "Glide", "Jaw", "Mouth"], tags: ["studio", "dub", "desk", "cables"], uses: ["official-feverdub", "official-gutter", "official-tooth", "official-rubberchoir"],
    make: () => studio("Back Kitchen", {
      key: ["C", "minor"], bpm: 71,
      on: [
        ["dub", "feverdub", 0, 0, 1, 0.75], ["scrap", "gutter", 0, 900, 1, 0.5], ["tooth", "tooth", 1290, 0, 1, 0.4], ["choir", "rubberchoir", 1250, 960, 1, 0.42],
        ["sink", pedal("sink", "The Sink", { drain: ["filter", { shape: "high", cutoff: 120, bite: 3 }], grease: ["drive", { amount: 0.3, bits: 12, trim: 0.85 }], plug: ["delay", { time: 0.375, repeats: 0.6, amount: 0.4 }], tiles: ["space", { size: 3, amount: 0.3 }] }, ["drain > grease > plug > tiles > mixer"], (to) => ({
          w: 480, h: 860, shape: "box", round: 90, material: "plastic", screws: "none", shell: "#f3f5ef", print: "#1e4b8f", light: "#e8452c", key: "#1e4b8f", glass: "#dfe9e6", ink: "#1e4b8f", face: "slant", seed: 23, wear: 0.4,
          parts: [at("label", 60, 40, 360, 60, { label: "the sink", size: 48 }), at("knob", 90, 120, 300, 310, { label: "drain", style: "cap", size: 22, dests: [to("drain.cutoff", 0, 0.75)] }), at("display", 60, 450, 360, 100, { style: "flush", screen: { shows: "scope" } }), across("knob", 52, 590, 120, 125, 128, [{ label: "echo", dests: [to("plug.amount")] }, { label: "again", dests: [to("plug.repeats", 0, 0.95)] }, { label: "tiles", dests: [to("tiles.amount")] }], { style: "cap", size: 16 }), at("fader", 80, 750, 320, 50, { label: "grease", style: "slim", dests: [to("grease.amount", 0, 0.8)] })],
        }), "crab"), 2230, 380, 1, 0.8],
      ],
      cords: ["dub: Steps notes > tooth: notes in", "scrap: Euclid strikes 2 > choir: Throat strikes", "tooth: sound out > sink: sound in", "choir: Space sound out > sink: sound in", "choir: Space sound out 2 > sink: sound in"],
      views: [["The stove", "dub"], ["Scrap", "scrap"], ["Teeth and rubber", "tooth", "choir"], ["Sink", "sink"]],
      scenes: [["Service", { "tooth: Milk Tooth jaw": 0.25, "sink: Echo amount": 0.25 }, ["choir"]], ["Rush", { "tooth: Milk Tooth jaw": 0.6, "choir: Throat mouth": 0.7, "sink: Echo amount": 0.4 }], ["Washing Up", { "sink: Filter tone": 420, "sink: Echo amount": 0.7, "sink: Echo repeats": 0.75, "choir: Throat mouth": 0.35 }, ["dub"]]],
      panel: ({ to, id }) => [
        ["portable", 0, 0, 14, 11, { label: "Fever Dub", of: id("dub") }], ["xy", 14, 0, 10, 8, { label: "The sink", colour: "#57a0ff", dests: [{ ...to("sink: Filter tone", { till: 0.75 }), axis: "x" }, to("sink: Echo amount"), to("sink: Echo repeats", { till: 0.9 })] }],
        ["knob", 14, 8, 3, 4, { label: "Jaw", colour: "#ff5d8f", dests: [to("tooth: Milk Tooth jaw")] }], ["knob", 17, 8, 3, 4, { label: "Mouth", colour: "#ff6f47", dests: [to("choir: Throat mouth"), to("choir: Palate mouth")] }], ["knob", 20, 8, 4, 4, { label: "Tiles", colour: "#2fe0b5", dests: [to("sink: Space amount")] }],
        ["scenes", 0, 11, 14, 5, { scenes: ["Service", "Rush", "Washing Up"] }], ["glide", 14, 12, 10, 4, { label: "Glide" }],
      ],
    }),
  }),
];
