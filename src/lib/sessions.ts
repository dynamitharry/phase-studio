import { project, snapshot } from "./projects";

function session(
  title: string,
  bpm: number,
  parts: string[],
  scenes: Record<string, number[]>,
) {
  const versions = Object.entries(scenes).map(([name, indices]) => {
    const code = indices.map((i) => parts[i]).join("\n\n");
    return snapshot(project(name, code, bpm), name);
  });
  const demo = project(title, versions[1].code, bpm);
  demo.scenes = versions;
  return demo;
}

export function sessions() {
  const metro = session(
    "Last Metro",
    124,
    [
      `// Last Metro · F minor
// Open the bass filter as the train leaves.

Kick: s("sbd*4").gain(.72)

Hats: s("white*8").hpf(7300)
  .decay(.045).sustain(0)
  .gain("[.04 .19]*4")`,
      `Bass: note("<f2 db2 ab1 eb2>")
  .struct("~ x [~ x] x ~ x ~ [x x]")
  .s("sawtooth").decay(.15).sustain(.1)
  .lpf(slider(520,120,2400,10)).gain(.31)`,
      `Chords: note("<[ab3,c4,eb4] [f3,ab3,c4] [g3,c4,eb4] [g3,bb3,f4]>")
  .struct("~ x ~ [~ x]").s("triangle")
  .decay(.18).sustain(.08)
  .room(slider(.21)).gain(.23)`,
      `Neon: note("c5 ~ ab4 c5 ~ eb5 ~ <g4 bb4>")
  .every(4, x => x.rev()).s("sine")
  .delay(slider(.24)).gain(.22)
  .decay(.12).sustain(0)`,
      `Rush: s("pink*16").hpf(4100)
  .decay(.03).sustain(0).gain("[.06 .09 .12 .16]*4")`,
    ],
    {
      Platform: [0, 1],
      Transit: [0, 1, 2, 3],
      Express: [0, 1, 2, 3, 4],
      Dawn: [2, 3],
    },
  );

  const tide = session(
    "Still Water",
    72,
    [
      `// Still Water · D major
// Let each chord breathe for two cycles.

Mist: note("<[d3,fs3,a3,e4] [b2,d3,fs3,a3] [g2,b2,d3,a3] [a2,e3,g3,b3]>")
  .slow(2).s("triangle").attack(.8)
  .release(1.6).gain(.17).room(slider(.52))`,
      `Tide: note("<d2 b1 g1 a1>").slow(2)
  .s("sine").attack(.42).release(.9).gain(.36)`,
      `Glass: note("a4 ~ e5 [~ fs5] ~ d5")
  .sometimes(x => x.rev()).s("sine")
  .decay(.34).sustain(0).delay(slider(.32))
  .pan(".25 .75").gain(.2)`,
      `Ripple: note("d4 a4 e5 a4 fs4 a4")
  .every(3, x => x.fast(2)).s("triangle")
  .decay(.17).sustain(0).gain(slider(.13))`,
      `Air: s("pink").attack(1.2).release(.9)
  .hpf(1800).gain(.07)`,
    ],
    {
      Fog: [0, 4],
      Lake: [0, 1, 2, 3],
      Rain: [0, 1, 2, 3, 4],
      Reflection: [2, 4],
    },
  );

  const relay = session(
    "Relay Club",
    136,
    [
      `// Relay Club · A minor
// Count the five clicks against three kicks.

Kick: s("sbd(3,8)").gain(.73)

Rim: s("pink(5,16)").hpf(2400)
  .decay(.055).sustain(0).gain(slider(.28))`,
      `Clap: s("~ white ~ white")
  .lpf(4100).decay(.13).sustain(0).gain(.34)`,
      `Bass: note("a1 ~ [a2 a1] ~ e2 g2 ~ <c2 e2>")
  .s("triangle").lpf(slider(380,90,1600,10))
  .gain(.48).release(.07)`,
      `Wire: note("e4 ~ a4 [c5 b4] ~ g4")
  .every(3,x => x.fast(2)).s("square")
  .lpf(1500).decay(.09).sustain(0)
  .delay(slider(.18)).gain(.11)`,
      `Ticks: s("white*16").hpf(8300)
  .decay(.024).sustain(0).gain("[.1 .04]*8")`,
    ],
    { Count: [0], Relay: [0, 1, 2, 3], Sprint: [0, 1, 2, 3, 4], Cut: [1, 3] },
  );
  relay.mode = "Steps";
  return [metro, tide, relay];
}
