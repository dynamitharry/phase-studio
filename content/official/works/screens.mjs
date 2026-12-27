// What moves on the screens of the machines. Each is an ordinary shader that can be taken apart.
import { drawing, knob } from "../kit.mjs";

/** An animal with a lamp. It rises with the pitch and lights up when a key goes down. */
export const fish = () => drawing("Lantern Fish", [knob("depth", "depth", 0.5), knob("awake", "awake", 0.3), knob("flick", "flick", 0)], (q) => {
  const water = q.noise({ kind: "Simplex", scale: 1.5, speed: 0.3 }), here = q.displace({ p: q.move({ by: q.xy(0.02, q.mixed(-0.45, 0.42, q.depth)) }), by: water.drift, amount: 0.13 }),
    whole = q.join({ a: q.circle({ p: here, radius: 0.3 }), b: q.star({ p: q.move({ p: here, by: [-0.46, 0.02] }), radius: 0.27, points: 3, inner: 0.35 }), soft: 0.2 }),
    lamp = q.circle({ p: here, centre: [0.44, 0.3], radius: 0.035 }), rod = q.line({ p: here, a: [0.14, 0.24], b: [0.43, 0.32], width: 0.006 }),
    eye = q.soft(q.circle({ p: here, centre: [0.14, 0.06], radius: 0.05 }), 0.012, -0.012), jaw = q.soft(q.line({ p: here, a: [0.12, -0.1], b: [0.27, -0.03], width: 0.008 }), 0.012, 0),
    scale = q.soft(q.voronoi({ p: here, scale: 13, speed: 0.2 }).border, 0.13, 0.02), inside = q.soft(whole, 0.02, -0.14), snow = q.soft(q.voronoi({ scale: 6, speed: 0.5 }), 0.07, 0.01);
  return q.trails({ keep: 0.55, zoom: 0, in: q.sum(
    q.light("#1b8fb5", q.by(inside, q.plus(0.25, scale))), q.light("#57d5ff", q.glow({ d: q.abs(whole), width: 0.02, strength: 0.8 })), q.light("#ffd27a", q.glow({ d: lamp, width: q.mixed(0.03, 0.09, q.awake), strength: q.mixed(0.8, 1.6, q.awake) })), q.light("#ffd27a", q.soft(rod, 0.01, 0)),
    q.light("#ffffff", q.by(q.most(eye, jaw), q.plus(0.6, q.flick))), q.light("#2c7f9c", snow)) });
});
/** A ribcage that breathes: one bow for every partial that sounds. */
export const ribs = () => drawing("Ribs", [knob("breath", "breath", 0.2), knob("lean", "lean", 0.5), knob("bone", "bone", 0)], (q) => {
  const xy = q.split({ p: q.coords() }), row = q.by(q.plus(xy.y, 1), 4), n = q.whole(row), f = q.less(q.part(row), 0.5),
    heard = q.fft({ at: q.by(n, 0.11) }), bow = q.by(q.by(xy, xy), q.mixed(0.6, 2.2, q.plus(q.breath, heard))),
    line = q.abs(q.plus(f, q.less(bow, 0.25))), side = q.soft(q.abs(xy), 1.05, 0.7), bent = q.soft(q.abs(q.less(xy, q.by(q.less(q.lean, 0.5), 0.5))), 0.05, 0.02);
  return q.strip(q.most(q.by(q.soft(line, q.mixed(0.06, 0.3, heard), 0.02), side), bent), [0, "#1a0d08"], [0.4, "#8a3b1c"], [1, "#ffe6bd"]);
});
/** Two moths around a lamp that is the last note. They meet when the voices do. */
export const moths = () => drawing("Two Moths", [knob("one", "one", 0.3), knob("two", "two", 0.6), knob("wing", "wing", 0)], (q) => {
  const moth = (turn, far, colour) => {
    const p = q.rotate({ p: q.move({ p: q.rotate({ angle: turn }), by: q.xy(0, far) }), angle: 0.03 }), m = q.mirror({ p, way: "sideways" }),
      open = q.mixed(0.35, 1.25, q.wing), w = q.combine({ x: q.over(q.split({ p: m }), open), y: q.split({ p: m }).y }),
      wings = q.join({ a: q.circle({ p: w, centre: [0.16, 0.05], radius: 0.13 }), b: q.circle({ p: w, centre: [0.12, -0.11], radius: 0.08 }), soft: 0.05 }), body = q.box({ p, width: 0.02, height: 0.14, round: 0.02 });
    return q.sum(q.light(colour, q.by(q.soft(wings, 0.01, -0.01), q.plus(0.35, q.soft(q.abs(q.plus(wings, 0.06)), 0.02, 0.005)))), q.light("#fff3d6", q.soft(body, 0.01, -0.01)));
  };
  return q.trails({ keep: 0.6, zoom: 0.05, in: q.sum(moth(q.one, 0.52, "#ff7f50"), moth(q.two, 0.4, "#7aa2ff"), q.light("#ffe9a8", q.glow({ d: q.circle({ radius: 0.03 }), width: q.mixed(0.04, 0.16, q.wing), strength: 1.2 }))) });
});
/** Iron in oil: thorns that stand up where the sound is, one direction for every pitch. */
export const thorns = () => drawing("Thorns", [knob("pull", "pull", 0.2), knob("where", "where", 0.5), knob("oil", "oil", 0.5)], (q) => {
  const o = q.polar(), heard = q.fft({ at: q.abs(q.less(q.by(o.a, 2), 1)) }), many = q.abs(q.sin(q.by(o.a, 6.2832 * 0.5), 18)),
    edge = q.plus(q.mixed(0.3, 0.42, q.pull), q.by(q.by(many, many), q.plus(0.05, q.by(heard, 0.45)))), d = q.less(o.r, edge),
    sheen = q.noise({ p: q.scale({ p: q.move({ by: q.xy(q.where, 0.2) }), by: 1 }), kind: "Simplex", scale: q.mixed(1.5, 5, q.oil), speed: 0.4 });
  return q.sum(q.light(q.strip(sheen, [0, "#050608"], [0.42, "#20242c"], [0.55, "#e8f0ff"], [0.62, "#3a4252"], [0.8, "#0b0d12"], [1, "#9db4d8"]), q.soft(d, 0.01, -0.01)), q.light("#bcd0ff", q.glow({ d: q.abs(d), width: 0.012, strength: 0.7 })));
});
/** Windows of a bus that goes by. The street outside runs with the bar. */
export const windows = () => drawing("Night Bus", [knob("road", "road", 0), knob("inside", "inside", 0.3), knob("who", "who", 0.5)], (q) => {
  const xy = q.split({ p: q.coords() }), lamps = q.repeat({ p: q.move({ by: q.xy(q.by(q.road, -3.6), 0.35) }), every: 0.9 }), lamp = q.circle({ p: q.xy(q.split({ p: lamps }), q.less(xy.y, 0.45)), radius: 0.05 }),
    houses = q.less(q.plus(xy.y, 0.35), q.by(q.repeat({ p: q.move({ by: q.xy(q.by(q.road, -1.5), 0) }), every: 0.5 }).id, 0.3)), pane = q.repeat({ every: 1.5 }), frame = q.box({ p: pane, width: 0.66, height: 0.66, round: 0.12 }),
    head = q.join({ a: q.circle({ p: pane, centre: q.xy(q.mixed(-0.4, 0.4, q.who), -0.32), radius: 0.17 }), b: q.box({ p: pane, centre: q.xy(q.mixed(-0.4, 0.4, q.who), -0.75), width: 0.3, height: 0.2, round: 0.15 }), soft: 0.08 });
  const street = q.sum(q.light("#24408f", q.soft(houses, 0.01, -0.01)), q.light("#ffb347", q.glow({ d: lamp, width: 0.09, strength: 1.4 })), q.light("#0d1433", 1));
  return q.sum(q.light(street, q.by(q.soft(frame, 0.01, -0.01), q.soft(head, -0.01, 0.01))), q.light("#ffd84a", q.by(q.soft(frame, -0.01, 0.02), q.mixed(0.35, 0.9, q.inside))));
});
/** Honeycomb. The cell of the step that sounds is full of light. */
export const comb = () => drawing("Comb", [knob("place", "place", 0), knob("sting", "sting", 0), knob("buzz", "buzz", 0.2)], (q) => {
  const shaken = q.displace({ by: q.noise({ kind: "Perlin", scale: 5, speed: 3 }).drift, amount: q.by(q.buzz, 0.12) }), six = q.kaleido({ p: q.rotate({ p: shaken, angle: q.by(q.place, 0.9) }), slices: 6 }),
    cells = q.voronoi({ p: six, scale: 3.4, speed: 0 }), wall = q.soft(cells.border, 0.09, 0.03), lit = q.soft(q.abs(q.less(cells.id, q.place)), 0.22, 0.02);
  return q.sum(q.light("#ffc400", wall), q.light("#ff7b00", q.by(lit, q.plus(0.5, q.by(q.sting, 1.6)))), q.light("#3a2400", q.flip(wall)));
});
/** One thin line of horizon. It lies still when nothing sounds. */
export const horizon = () => drawing("Horizon", [knob("wind", "wind", 0.3), knob("salt", "salt", 0.3), knob("sun", "sun", 0.5)], (q) => {
  const xy = q.split({ p: q.coords() }), swell = q.by(q.less(q.noise({ kind: "Simplex", scale: 1.6, speed: 0.5 }), 0.5), q.mixed(0.05, 0.9, q.wind)), y = q.plus(q.plus(xy.y, q.by(swell, 0.4)), q.by(q.wave({ at: q.plus(q.by(xy, 0.09), 0.5) }), 0.22)),
    bands = q.part(q.by(q.power(q.most(q.by(y, -1), 0), 0.6), q.mixed(4, 11, q.salt))), sea = q.by(q.soft(y, 0, -0.01), q.soft(bands, 0.35, 0.2)), disc = q.circle({ centre: q.xy(0.4, q.mixed(-0.2, 0.7, q.sun)), radius: 0.2 });
  return q.strip(q.most(sea, q.by(q.soft(disc, 0.005, -0.005), q.soft(y, 0, 0.01))), [0, "#e9ece6"], [1, "#16211f"]);
});
/** A kiln seen through its door. Heat rises with the kick and the bricks keep what they got. */
export const kiln = () => drawing("Kiln Door", [knob("heat", "heat", 0.2), knob("draught", "draught", 0.4), knob("row", "row", 0)], (q) => {
  const xy = q.split({ p: q.coords() }), rows = q.by(xy.y, 4), n = q.whole(rows), x = q.plus(q.by(xy, 2.2), q.by(q.rest(n, 2), 0.5)), mortar = q.least(q.abs(q.less(q.part(rows), 0.5)), 0.5),
    brick = q.by(q.soft(mortar, 0.47, 0.42), q.soft(q.abs(q.less(q.part(x), 0.5)), 0.49, 0.45)), fire = q.noise({ p: q.move({ by: q.xy(0, q.by(q.draught, 0.5)) }), kind: "fractal", scale: 1.6, speed: 0.8 }),
    hot = q.plus(q.by(fire, q.mixed(0.3, 1.3, q.heat)), q.by(q.less(0, xy.y), 0.28)), here = q.soft(q.abs(q.less(q.plus(q.by(xy, 0.28), 0.5), q.row)), 0.09, 0);
  return q.strip(q.plus(q.by(hot, q.mixed(0.45, 1, brick)), q.by(q.by(here, brick), 0.25)), [0, "#0b0404"], [0.25, "#3a0f08"], [0.5, "#b8300c"], [0.75, "#ff8a1f"], [1, "#fff0b8"]);
});
/** Teeth of light that open and shut, one for every pitch between bass and treble. */
export const grin = () => drawing("Grin", [knob("smile", "smile", 0.4), knob("place", "place", 0), knob("shine", "shine", 0)], (q) => {
  const xy = q.split({ p: q.coords() }), n = q.whole(q.by(q.plus(xy, 1.6), 4)), f = q.less(q.part(q.by(q.plus(xy, 1.6), 4)), 0.5), curve = q.by(q.by(xy, xy), q.mixed(0, 0.35, q.smile)), y = q.less(xy.y, q.less(curve, 0.1)),
    tall = q.plus(0.1, q.by(q.fft({ at: q.by(n, 0.07) }), 0.5)), tooth = q.box({ p: q.xy(q.by(f, 0.25), q.abs(y)), centre: q.xy(0, q.plus(tall, 0.02)), width: 0.105, height: tall, round: 0.05 }),
    lit = q.soft(q.abs(q.less(q.by(n, 0.08), q.place)), 0.1, 0.02), body = q.soft(tooth, 0.01, -0.01);
  return q.sum(q.light(q.strip(q.by(n, 0.08), [0, "#ff6fb5"], [0.35, "#ffd1e8"], [0.65, "#9ff3e6"], [1, "#2ec4b6"]), q.by(body, q.plus(0.55, q.by(lit, 0.8)))), q.light("#ffffff", q.by(q.shine, q.glow({ d: q.star({ p: q.move({ by: [0.62, 0.42] }), radius: 0.22, points: 4, inner: 0.12 }), width: 0.02, strength: 1 }))));
});
/** Echoes as rings on water: where the note fell, and the same ring again further out and later. */
export const throws = () => drawing("Throws", [knob("strike", "strike", 0), knob("where", "where", 0.5), knob("wet", "wet", 0.4)], (q) => {
  const at = q.xy(q.mixed(-0.8, 0.8, q.where), q.mixed(-0.35, 0.35, q.part(q.by(q.where, 3)))), d = q.circle({ centre: at, radius: 0 }), swell = q.noise({ kind: "Simplex", scale: 1.1, speed: 0.3 }),
    rings = q.soft(q.sin(q.plus(q.by(d, q.mixed(16, 34, q.wet)), q.by(q.time({ speed: 1 }), -3))), 0.35, 0.95), near = q.soft(d, q.mixed(0.35, 1.7, q.wet), 0), stone = q.soft(d, q.mixed(0.05, 0.22, q.strike), 0);
  return q.trails({ keep: q.mixed(0.6, 0.93, q.wet), zoom: -0.2, turn: 0.03, in: q.sum(q.light(q.strip(swell, [0, "#0a5f45"], [0.5, "#1fd1a0"], [1, "#ffde59"]), q.by(q.by(rings, near), q.plus(0.3, q.strike))), q.light("#ff3b2f", q.by(stone, q.plus(0.25, q.strike)))) });
});
/** The earth from far away, with the lights of a town where a step is. */
export const orbiting = () => drawing("Low Orbit", [knob("lap", "lap", 0), knob("night", "night", 0.5), knob("kick", "kick", 0)], (q) => {
  const planet = q.circle({ centre: [0, -1.25], radius: 1.35 }), air = q.glow({ d: q.abs(planet), width: q.mixed(0.03, 0.12, q.kick), strength: 1 }), p = q.rotate({ p: q.move({ by: [0, -1.25] }), angle: q.by(q.lap, 0.16) }),
    land = q.noise({ p, kind: "fractal", scale: 2.6, speed: 0 }), towns = q.soft(q.voronoi({ p, scale: 13, speed: 0 }), 0.16, 0.03), body = q.soft(planet, 0.004, -0.004), stars = q.soft(q.voronoi({ p: q.rotate({ angle: q.by(q.lap, 0.05) }), scale: 9, speed: 0 }), 0.05, 0.01);
  return q.sum(q.light(q.strip(land, [0, "#04102b"], [0.48, "#0b2f5e"], [0.54, "#23473a"], [1, "#6b6a4a"]), q.by(body, q.mixed(0.5, 1.2, q.night))), q.light("#ffbf5e", q.by(q.by(body, towns), q.by(q.soft(land, 0.45, 0.55), 1.4))), q.light("#66b7ff", air), q.light("#ffffff", q.by(stars, q.flip(body))));
});
