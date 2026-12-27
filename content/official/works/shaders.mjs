// D4. Ten shaders. Each listens to something else, or to your hand, and none of them only gets larger with the kick.
// Eight are graphs that open at once. Two are written by hand in GLSL, and Phase asks before it runs those.
import { drawing, knob, shader } from "../kit.mjs";
import { parts } from "../kit.mjs";

const work = (id, name, { make, ...more }) => ({ uid: "official-" + id, kind: "shader", group: "D4", name, version: "1.0", ...more, make });
/** A shader in words, for what a graph would only make harder to read. */
const written = (name, params, code) => shader({ ...parts.lab.sketch(name, params, { ink: ["palette"] }, ["ink > output.in"]), mode: "code", code });

export default [
  work("inkweather", "Ink Weather", {
    purpose: "Marbled paper that is never finished.",
    about: "Rings of ink on water, as it is done with a brush and a bath of size. The bass drops new rings, the treble combs them apart, and a finger drags them along.",
    how: "Move the pointer over the picture to pull the ink after you. Rings is how many colours lie on the water, Comb how far they are drawn out. Connect the bass to Drop and something bright to Comb.",
    maps: "Bass widens the rings from where they fell. Treble combs. The pointer drags the bath.",
    controls: ["Rings", "Comb", "Drop", "Pull"], tags: ["marble", "ink", "pointer", "slow"], shot: { after: 6 },
    make: () => drawing("Ink Weather", [knob("rings", "Rings", 0.45), knob("comb", "Comb", 0.4), knob("drop", "Drop", 0.2), knob("pull", "Pull", 0.6)], (q) => {
      const hand = q.pointer(), near = q.soft(q.circle({ centre: hand, radius: 0 }), 0.9, 0), slow = q.noise({ kind: "Simplex", scale: 0.8, speed: 0.12 }), dragged = q.displace({ p: q.displace({ by: slow.drift, amount: 0.5 }), by: hand, amount: q.by(near, q.by(q.pull, -0.7)) }), xy = q.split({ p: dragged }),
        teeth = q.by(q.sin(q.by(xy.y, 5), 3), q.plus(q.by(q.comb, 0.35), q.by(q.sound({ what: "treble" }), 0.12))), p = q.xy(q.plus(xy, teeth), q.plus(xy.y, q.by(q.sin(q.by(xy, 3), 2), q.by(q.comb, 0.2)))),
        a = q.circle({ p, centre: [-0.7, 0.25], radius: 0 }), c = q.circle({ p, centre: [0.75, -0.3], radius: 0 }), d = q.join({ a, b: c, soft: 0.5 }),
        t = q.plus(q.by(d, q.mixed(1.2, 5, q.rings)), q.plus(q.by(q.drop, 0.8), q.by(q.sound({ what: "bass" }), 0.35))), band = q.part(t), vein = q.soft(q.abs(q.less(band, 0.5)), 0.46, 0.5), n = q.part(q.by(q.whole(t), 0.37));
      return q.over2(q.strip(q.plus(q.by(n, 0.92), q.by(band, 0.08)), [0, "#f3ead7"], [0.2, "#d8432b"], [0.4, "#12355b"], [0.6, "#efb93f"], [0.8, "#1d7a74"], [1, "#101014"]), q.light("#f8f1e2", vein), q.by(vein, 0.9));
    }),
  }),
  work("loom", "Loom", {
    purpose: "Cloth woven from what you hear.",
    about: "Every thread that runs down is one pitch, from bass at the left to treble at the right. When it sounds it is lifted over the others, and the cloth shows its colour.",
    how: "Threads is how fine the cloth is, and Lift how loud something must be before it shows. Pattern changes from plain weave to twill. It looks best with something that moves up and down in pitch.",
    maps: "Forty pitches lift forty threads, each on its own. Nothing moves in time with the beat.",
    controls: ["Threads", "Lift", "Pattern", "Light"], tags: ["textile", "spectrum", "pattern", "calm"],
    make: () => drawing("Loom", [knob("threads", "Threads", 0.4), knob("lift", "Lift", 0.55), knob("twill", "Pattern", 0.5), knob("lamp", "Light", 0.6)], (q) => {
      const many = q.whole(q.mixed(8, 26, q.threads)), xy = q.split({ p: q.coords() }), u = q.by(xy, many), v = q.by(xy.y, many), i = q.whole(u), j = q.whole(v), fu = q.less(q.part(u), 0.5), fv = q.less(q.part(v), 0.5),
        heard = q.fft({ at: q.over(q.plus(i, q.by(many, 1.6)), q.by(many, 3.2)) }), step = q.rest(q.plus(i, q.by(j, q.whole(q.mixed(1, 3.9, q.twill)))), 4), over = q.soft(q.plus(q.by(heard, q.mixed(0.4, 3, q.lift)), q.by(step, 0.22)), 0.42, 0.62),
        warp = q.flip(q.by(q.by(fu, fu), 3.2)), weft = q.flip(q.by(q.by(fv, fv), 3.2)), roundu = q.mixed(0.55, 1, q.cos(q.by(fv, 3))), roundv = q.mixed(0.55, 1, q.cos(q.by(fu, 3))), lit = q.mixed(0.5, 1.5, q.lamp),
        a = q.light(q.strip(q.over(q.plus(i, q.by(many, 1.6)), q.by(many, 3.2)), [0, "#e4572e"], [0.25, "#f3a712"], [0.5, "#a8c686"], [0.75, "#669bbc"], [1, "#e0a3c8"]), q.by(q.by(warp, roundu), q.by(lit, q.plus(0.6, heard)))), c = q.light("#1c2541", q.by(q.by(weft, roundv), q.by(lit, 1.3)));
      return q.layer({ way: "mix", a: c, b: a, amount: over });
    }),
  }),
  work("eyelid", "Eyelid", {
    purpose: "Somebody is looking at you.",
    about: "One large eye. It follows the pointer, its iris is the sound wave itself, and it blinks when something strikes. Leave it alone and it gets bored and looks around.",
    how: "Move the pointer and look back. Awake opens the lid, Dilate the pupil. Connect a clap to Blink so that it only shuts for that one.",
    maps: "The waveform is drawn as the fibres of the iris. A strike shuts the lid. The pointer is where it looks.",
    controls: ["Awake", "Dilate", "Blink", "Hue"], tags: ["eye", "pointer", "waveform", "strange"],
    make: () => drawing("Eyelid", [knob("awake", "Awake", 0.7), knob("dilate", "Dilate", 0.35), knob("blink", "Blink", 0), knob("hue", "Hue", 0.3)], (q) => {
      const xy = q.split({ p: q.coords() }), bored = q.noise({ p: q.xy(0.2, 0.4), kind: "Simplex", scale: 1, speed: 0.4 }), hand = q.pointer(), look = q.displace({ p: q.displace({ p: q.xy(0, 0), by: hand, amount: 0.32 }), by: bored.drift, amount: 0.12 }),
        lidded = q.by(q.mixed(0.12, 0.78, q.awake), q.flip(q.least(0.93, q.most(q.blink, q.by(q.sound({ what: "strikes" }), 0.9))))), arc = q.by(q.flip(q.by(q.by(xy, xy), 0.62)), lidded), open = q.less(q.abs(q.plus(xy.y, q.by(arc, 0.06))), arc),
        p = q.move({ by: look }), o = q.polar({ p }), iris = q.less(o.r, 0.42), fibre = q.wave({ at: q.abs(q.less(q.by(o.a, 2), 1)) }), rays = q.noise({ p: q.xy(q.by(q.abs(q.less(o.a, 0.5)), 26), q.by(o.r, 1.6)), kind: "Perlin", scale: 1.2, speed: 0.1 }),
        pupil = q.less(o.r, q.plus(q.mixed(0.09, 0.26, q.dilate), q.by(q.sound({ what: "bass" }), 0.05))), ring = q.soft(q.abs(q.less(o.r, q.plus(0.31, q.by(fibre, 0.16)))), 0.03, 0.004),
        flesh = q.adjust({ in: q.strip(q.plus(q.by(o.r, 1.7), q.by(q.less(rays, 0.5), 0.8)), [0, "#ffdf6b"], [0.3, "#35b28f"], [0.62, "#0e5a72"], [1, "#071a26"]), hue: q.hue }),
        vessels = q.soft(q.abs(q.less(q.noise({ p: q.xy(q.by(xy, 1.2), q.by(xy.y, 3)), kind: "fractal", scale: 2.2, speed: 0 }), 0.5)), 0.022, 0.002), white = q.strip(q.plus(q.by(q.abs(xy), 0.75), q.by(vessels, 0.35)), [0, "#fbf4ea"], [0.7, "#eab9a8"], [1, "#b3392f"]),
        eye = q.layer({ way: "mix", a: white, b: q.layer({ way: "add", a: flesh, b: q.light("#fff3c9", ring) }), amount: q.soft(iris, 0.012, -0.012) }), dark = q.layer({ way: "mix", a: eye, b: "#050308", amount: q.soft(pupil, 0.012, -0.01) }), glint = q.layer({ way: "add", a: dark, b: q.light("#ffffff", q.soft(q.circle({ p, centre: [-0.12, 0.15], radius: 0.045 }), 0.012, -0.012)) }),
        lashes = q.soft(q.abs(q.sin(q.plus(q.by(xy, 20), q.by(q.by(xy, xy.y), 14)))), 0.25, 0.05), skin = q.layer({ way: "mix", a: q.strip(q.abs(q.plus(open, 0.3)), [0, "#e86a58"], [0.4, "#f59b7a"], [1, "#ffc39e"]), b: "#23070f", amount: q.most(q.soft(q.abs(open), 0.045, 0.02), q.by(q.by(lashes, q.soft(open, 0.17, 0.02)), q.soft(xy.y, 0, 0.06))) });
      return q.layer({ way: "mix", a: skin, b: glint, amount: q.soft(open, 0.012, 0) });
    }),
  }),
  work("misprint", "Misprint", {
    purpose: "A poster that the press could not hold still.",
    about: "Three inks, three plates and a machine with loose screws. The plates slide apart when the treble does, and the dots swell with the middle of the sound.",
    how: "Slip is how loose the plates are. Dots goes from fine to very coarse. Shape turns the star under it all, and Turn sets how fast. Hold still music in front of it and it prints almost clean.",
    maps: "Treble moves the plates, the middle swells the dots, the bass bends the star. The paper never moves.",
    controls: ["Slip", "Dots", "Shape", "Turn"], tags: ["print", "halftone", "poster", "graphic"],
    make: () => drawing("Misprint", [knob("slip", "Slip", 0.4), knob("dots", "Dots", 0.35), knob("form", "Shape", 0.4), knob("pace", "Turn", 0.3, -1, 1)], (q) => {
      const loose = q.plus(q.by(q.slip, 0.14), q.by(q.sound({ what: "treble" }), 0.2)), bent = q.mixed(0.35, 0.9, q.plus(q.form, q.by(q.sound({ what: "bass" }), 0.3))), size = q.mixed(0.045, 0.16, q.dots);
      const plate = (x, y, angle, draw) => { const p = q.move({ by: q.xy(q.by(loose, x), q.by(loose, y)) }), dotted = q.scale({ p: q.rotate({ p, angle }), by: size }), dot = q.split({ p: q.repeat({ p: dotted, every: 1 }) }), far = q.power(q.plus(q.by(dot, dot), q.by(dot.y, dot.y)), 0.5); return q.soft(far, q.plus(q.by(draw(p), q.plus(0.62, q.by(q.sound({ what: "mid" }), 0.2))), 0.04), q.by(draw(p), 0.6)); };
      const star = (p) => q.soft(q.star({ p: q.rotate({ p, angle: 0, speed: q.pace }), radius: 0.95, points: 9, inner: bent }), 0.05, -0.5), ball = (p) => q.soft(q.circle({ p, centre: [0.55, 0.3], radius: 0.55 }), 0.1, -0.5), slope = (p) => q.soft(q.plus(q.split({ p }).y, q.by(q.split({ p }), 0.35)), 0.3, -1.1);
      const paper = q.strip(q.noise({ kind: "Perlin", scale: 18, speed: 0 }), [0, "#efe6d2"], [1, "#fbf5e6"]), lay = (below, ink, by) => q.layer({ way: "multiply", a: below, b: ink, amount: by });
      return lay(lay(lay(paper, "#ff4d3d", plate(1, 0.3, 0.04, star)), "#ffd000", plate(-0.7, 0.8, 0.12, ball)), "#1f58ff", plate(0.2, -1, 0.21, slope));
    }),
  }),
  work("bruise", "Bruise", {
    purpose: "A photograph that takes as long as the song.",
    about: "Film that is never changed. Each pitch leaves a little light where it belongs, and after a minute you can see what the song was made of.",
    how: "Leave it on from the first bar. Exposure is how fast it burns in, Forget how fast it heals. Hold Wipe for a new sheet. Turn makes the sheet drift, so that long songs become spirals.",
    maps: "The spectrum is added up over time. A minute of music makes a picture that only that minute can make.",
    controls: ["Exposure", "Forget", "Turn", "Wipe"], tags: ["slow", "memory", "film", "spectrum"], shot: { after: 14 },
    make: () => drawing("Bruise", [knob("exposure", "Exposure", 0.45), knob("forget", "Forget", 0.12), knob("drift", "Turn", 0.5), knob("wipe", "Wipe", 0)], (q) => {
      const p = q.rotate({ angle: 0, speed: q.by(q.drift, 0.9) }), o = q.polar({ p: q.displace({ p, by: q.noise({ p, kind: "Simplex", scale: 1.7, speed: 0.1 }).drift, amount: 0.16 }) }), heard = q.fft({ at: q.over(o.r, 1.5) }), arm = q.soft(q.abs(q.less(q.part(q.plus(q.by(o.a, 3), q.by(o.r, 0.8))), 0.5)), 0.2, 0.02), thin = q.soft(q.abs(q.sin(q.by(o.r, 40))), 0.9, 0.2),
        light = q.light(q.strip(q.over(o.r, 1.4), [0, "#ff3d6e"], [0.3, "#b0246f"], [0.55, "#4a2c9b"], [0.8, "#2c7a7b"], [1, "#d6c34a"]), q.by(q.by(q.by(heard, heard), arm), q.plus(0.4, thin)));
      return q.accumulate({ in: light, amount: q.by(q.exposure, 0.16), fade: q.by(q.forget, 0.06), clear: q.wipe });
    }),
  }),
  work("needles", "Needles", {
    purpose: "Nine hundred compasses that cannot agree.",
    about: "A field of small needles. They point where the wind goes, until you come near with the pointer. Then they all turn to you.",
    how: "Draw slowly over the field and see the needles follow. Press to push them away instead. Gale is how much of the wind they obey, Gather how far your hand reaches.",
    maps: "The pointer is the magnet. Each column answers one pitch by growing longer, so chords stand up as stripes.",
    controls: ["Gale", "Gather", "Fine", "Heat"], tags: ["pointer", "field", "minimal", "gesture"],
    make: () => drawing("Needles", [knob("gale", "Gale", 0.5), knob("gather", "Gather", 0.45), knob("fine", "Fine", 0.45), knob("heat", "Heat", 0.4)], (q) => {
      const every = q.mixed(0.22, 0.08, q.fine), tile = q.repeat({ every }), middle = q.displace({ p: q.coords(), by: tile, amount: -1 }), c = q.split({ p: middle }), hand = q.pointer(), away = q.move({ p: middle, by: hand }), near = q.soft(q.polar({ p: away }).r, q.mixed(0.3, 1.8, q.gather), 0.1),
        wind = q.displace({ p: q.xy(0.1, 0.04), by: q.noise({ p: middle, kind: "Simplex", scale: 1.1, speed: 0.25 }).drift, amount: q.mixed(0.05, 1.4, q.gale) }), angle = q.plus(q.polar({ p: q.displace({ p: wind, by: away, amount: q.by(near, -2) }) }).a, q.by(hand.down, 0.25)), local = q.split({ p: q.rotate({ p: tile, angle }) }),
        heard = q.fft({ at: q.soft(c, -1.7, 1.7) }), long = q.by(every, q.plus(0.16, q.by(heard, 0.5))), body = q.box({ p: q.xy(local, local.y), width: long, height: q.by(every, 0.05), round: 0.01 }), tip = q.soft(local, 0, 0.01), lit = q.soft(body, 0.006, -0.002);
      return q.sum(q.light(q.strip(q.plus(q.by(heard, q.heat), q.by(near, 0.35)), [0, "#5f6f8c"], [0.35, "#e7e2d3"], [0.7, "#ffb000"], [1, "#ff3b1f"]), q.by(lit, q.mixed(0.35, 1.2, tip))), q.light("#0a0d14", 1));
    }),
  }),
  work("marrow", "Marrow", {
    purpose: "Something that was alive, under a lamp.",
    about: "A bone in three dimensions, eaten from the inside. Quiet music leaves it whole. The louder it gets the more of it is missing, until only the thinnest walls stand.",
    how: "Decay opens the holes, Turn and Tilt move it under the lamp. Connect the loudness of a whole song to Decay and it takes the song to get to the inside.",
    maps: "Loudness opens the holes from within. The middle of the sound walks through them. Turning is yours.",
    controls: ["Decay", "Turn", "Tilt", "Grain"], tags: ["3d", "bone", "sculpture", "gyroid"],
    make: () => drawing("Marrow", [knob("decay", "Decay", 0.35), knob("across", "Turn", 0.1, -1, 1), knob("tilt", "Tilt", 0.15, -0.5, 0.5), knob("grain", "Grain", 0.4)], (q) => {
      const holes = q.gyroid({ scale: q.mixed(4, 9, q.grain), thick: q.mixed(0.62, 0.1, q.plus(q.decay, q.by(q.sound({ what: "loudness" }), 0.35))), speed: q.plus(0.1, q.by(q.sound({ what: "mid" }), 0.5)) }), knuckle = q.fuse({ a: q.ball({ centre: [-0.4, 0.3], radius: 0.42 }), b: q.ball({ centre: [0.4, -0.3], radius: 0.46 }), soft: 0.9 }), end = q.fuse({ a: knuckle, b: q.ball({ centre: [-0.62, 0.02], deep: 0.15, radius: 0.28 }), soft: 0.22 }),
        bone = q.fuse({ a: end, b: holes, soft: 0.05, way: "shared" }), seen = q.render({ in: bone, colour: "#e8dcc4", shine: 0.35, across: q.across, up: q.tilt, speed: 0.15, zoom: 1.25 });
      return q.sum(q.over2(q.strip(q.plus(0.5, q.by(q.split({ p: q.coords() }).y, 0.4)), [0, "#2a0f12"], [0.55, "#7c1f24"], [1, "#c8492f"]), seen, seen.mask), q.light("#ffb38a", q.by(seen.rim, 0.35)));
    }),
  }),
  work("switchboard", "Switchboard", {
    purpose: "Pipes that are laid while you listen.",
    about: "Square tiles with two bows on each. When a tile turns, the way through the whole picture changes. Which tiles turn is decided by the pitches that sound.",
    how: "Tiles is their size, Nerve how easily they turn, and Pipe how thick the line is. Slide goes sideways through the board. Give it a melody with large steps.",
    maps: "Each tile waits for a pitch of its own and turns while that pitch sounds. Colour follows the way, not the sound.",
    controls: ["Tiles", "Nerve", "Pipe", "Slide"], tags: ["tiles", "maze", "graphic", "spectrum"],
    make: () => drawing("Switchboard", [knob("tiles", "Tiles", 0.4), knob("nerve", "Nerve", 0.5), knob("pipe", "Pipe", 0.4), knob("slide", "Slide", 0.2, -1, 1)], (q) => {
      const every = q.mixed(0.62, 0.2, q.tiles), way = q.time({ speed: q.by(q.slide, 0.3) }), tile = q.repeat({ p: q.move({ by: q.xy(way, 0) }), every }), heard = q.fft({ at: q.by(tile.id, 0.8) }), turned = q.by(q.soft(heard, q.mixed(0.8, 0.1, q.nerve), q.mixed(0.95, 0.3, q.nerve)), 0.25), first = q.by(q.whole(q.by(q.part(q.by(tile.id, 7.3)), 2)), 0.25),
        p = q.scale({ p: q.rotate({ p: tile, angle: q.plus(turned, first) }), by: every }), a = q.abs(q.circle({ p, centre: [-0.5, -0.5], radius: 0.5 })), b = q.abs(q.circle({ p, centre: [0.5, 0.5], radius: 0.5 })), d = q.least(a, b), wide = q.mixed(0.06, 0.24, q.pipe),
        body = q.soft(d, wide, q.less(wide, 0.03)), high = q.soft(d, q.by(wide, 0.45), 0), edge = q.soft(q.abs(q.less(d, q.plus(wide, 0.05))), 0.02, 0.005), hue = q.part(q.plus(q.by(tile.id, 0.4), q.by(q.split({ p: q.coords() }), 0.25)));
      return q.sum(q.over2("#16131c", q.light(q.strip(hue, [0, "#e63946"], [0.3, "#ff9f1c"], [0.5, "#2a9d8f"], [0.75, "#5a7dff"], [1, "#e63946"]), q.plus(0.75, q.by(high, 0.35))), body), q.light("#ffffff", q.by(q.by(high, turned), 1.2)), q.light("#3a3346", edge));
    }),
  }),
  work("tidetable", "Tide Table", {
    purpose: "Lines of a coast that somebody measures all night.",
    about: "Thirty lines on top of each other. The lowest ones are bent by what sounds right now, and the higher they lie the more they go their own slow way. Written by hand in GLSL.",
    how: "Its code came in a file, so the picture is dark until you let it run: open Shader Lab, read it, and press Run it. Height is how tall a sound is drawn, Lines how close they lie. Press on the picture and the lines bend round your finger.",
    maps: "The spectrum bends the lowest lines most, bass in the middle and treble at the sides. A press parts the lines round your finger.",
    controls: ["Height", "Lines", "Slow", "Night"], tags: ["glsl", "lines", "landscape", "spectrum"], written: true, shot: { after: 9 },
    make: () => written("Tide Table", [knob("height", "Height", 0.5), knob("lines", "Lines", 0.45), knob("slowly", "Slow", 0.4), knob("night", "Night", 0.8)], `// Rows of hills. The lowest follow the sound, the others mostly follow themselves.
float reach() { return resolution.x / min(resolution.x, resolution.y); }
vec4 image(vec2 p) {
  float x = p.x / reach(), up = p.y * 0.5 + 0.5;
  // A press pulls the lines towards the finger.
  vec2 way = p - pointer.xy;
  up -= pointer.z * 0.16 * exp(-dot(way, way) * 9.0) * sign(way.y);
  float many = mix(18.0, 54.0, lines), row = floor(up * many), light = 0.0, body = 0.0, tone = 0.0;
  // The nearest hills are drawn last, so each may hide the ones behind it.
  for (int i = 6; i >= 0; i--) {
    float r = row - float(i);
    if (r < 0.0) continue;
    float age = r / many, side = abs(x) * 0.9, when = time * mix(1.6, 0.35, slowly);
    // What is heard now matters less for every line further up, which has a slow shape of its own.
    float now = spectrum(clamp(side + 0.03 * sin(r * 1.7), 0.0, 1.0)) * exp(-age * 2.2);
    float old = 0.5 + 0.5 * sin(x * (5.0 + mod(r * 3.1, 7.0)) + r * 2.4 - when) * sin(x * 3.0 - r * 0.7 + when * 0.6);
    float hill = (now * 2.6 + old * old * (0.35 + bass)) * exp(-x * x * 4.0) * height * 3.2;
    float d = up * many - r - hill;
    float line = smoothstep(0.24, 0.06, abs(d));
    float under = step(d, 0.0);
    body = mix(body, 0.0, under);
    light = max(light * (1.0 - under), line);
    tone = mix(tone, age, max(under, line));
  }
  vec3 paper = mix(vec3(0.93, 0.90, 0.82), vec3(0.03, 0.05, 0.10), smoothstep(0.35, 0.65, night)),
       ink = mix(vec3(0.05, 0.12, 0.22), vec3(0.96, 0.86, 0.62), smoothstep(0.35, 0.65, night)),
       warm = vec3(0.90, 0.25, 0.14);
  ink = mix(ink, warm, exp(-tone * 5.0));
  // Written as they are seen, and answered as light.
  return vec4(pow(mix(paper, ink, light), vec3(2.2)), 1);
}`),
  }),
  work("gossip", "Gossip", {
    purpose: "A rumour that spreads from wherever you point.",
    about: "A crowd of small squares. Each looks at its neighbours and believes what most of them say, a moment later. Written by hand in GLSL.",
    how: "Its code came in a file, so the picture is dark until you let it run: open Shader Lab, read it, and press Run it. Press and draw to start a rumour of your own. Trust is how fast it spreads, Doubt how often somebody changes their mind. A strike drops a rumour in a random place.",
    maps: "Strikes plant, the pointer plants, the treble makes the crowd doubt. What you see is what they told each other.",
    controls: ["Trust", "Doubt", "Crowd", "Colour"], tags: ["glsl", "cellular", "pointer", "game"], written: true, shot: { after: 9 },
    make: () => written("Gossip", [knob("trust", "Trust", 0.6), knob("doubt", "Doubt", 0.25), knob("crowd", "Crowd", 0.45), knob("colour", "Colour", 0.1)], `// Red holds what somebody believes, from 0 to 1. Green is how sure they are, and fades.
float chance(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 ink(float t) {
  t = fract(t + colour);
  vec3 a = vec3(0.17, 0.13, 0.26), b = vec3(0.93, 0.29, 0.22), c = vec3(0.16, 0.36, 0.72), d = vec3(0.98, 0.74, 0.20);
  return pow(t < 0.3 ? a : t < 0.55 ? b : t < 0.8 ? c : d, vec3(2.2));
}
/* What is seen is found again from the colour, since the picture is the only memory there is. */
float belief(vec2 q) {
  vec3 c = previous(q).rgb;
  float best = 9.0, is = 0.1;
  for (int i = 0; i < 4; i++) { float t = i == 0 ? 0.1 : i == 1 ? 0.4 : i == 2 ? 0.7 : 0.9; vec3 e = c - ink(t - colour); float d = dot(e, e); if (d < best) { best = d; is = t; } }
  return dot(c, c) < 0.0001 ? -1.0 : is;
}
vec4 image(vec2 p) {
  float size = mix(0.11, 0.03, crowd), beatOf = floor(time * 9.0);
  vec2 cell = floor(p / size), at = (cell + 0.5) * size, inside = abs(p - at) / size;
  float mine = belief(at), luck = chance(cell + beatOf * 0.17);
  if (mine < 0.0) mine = chance(floor(cell / 5.0)) < 0.5 ? 0.1 : 0.7;
  // One neighbour at a time, and not everybody listens.
  float side = floor(luck * 4.0) * 1.5708;
  vec2 to = floor(vec2(cos(side), sin(side)) + 0.5);
  float said = belief(at + to * size);
  if (said >= 0.0 && chance(cell * 1.7 + beatOf) < trust * 0.45) mine = said;
  if (chance(cell * 3.1 - beatOf) < doubt * doubt * (0.01 + treble * 0.05)) mine = luck < 0.3 ? 0.1 : luck < 0.55 ? 0.4 : luck < 0.8 ? 0.7 : 0.9;
  // Where a strike lands, and where the finger is.
  float reach = resolution.x / min(resolution.x, resolution.y), when = floor(time * 2.0);
  vec2 drop = (vec2(chance(vec2(when, 1.0)), chance(vec2(when, 2.0))) * 2.0 - 1.0) * vec2(reach, 1.0);
  float told = chance(vec2(when, 3.0));
  if (length(at - drop) < 0.24 * hit) mine = told < 0.33 ? 0.4 : told < 0.66 ? 0.9 : 0.1;
  if (pointer.z > 0.5 && length(at - pointer.xy) < 0.16) mine = 0.9;
  float square = step(max(inside.x, inside.y), 0.47);
  return vec4(mix(ink(mine - colour), ink(mine - colour) * 0.86, 1.0 - square), 1);
}`),
  }),
];
