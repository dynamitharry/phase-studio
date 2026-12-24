import { rhizome, patina } from "./rhizome";
import { receipt, watch, sonar } from "./oddities";
import { garden } from "./garden";
import { lcd } from "./lcd";
import { pocket } from "./pocket";
import { mycelium } from "./mycelium";
import { vector, lights } from "./light";
import { aurora } from "./aurora";
import { motion, resetMotion } from "./motion";
import { drawInk } from "./ink";
import { outline } from "./specimen";
import { outline as whale } from "./leviathan";
import { outline as slabs } from "./monolith";
import { outline as dancer } from "./dancer";
import { outline as regent } from "./regina";
import { outline as dragon } from "./wyrm";
import { outline as stag } from "./hart";
import { outline as nave } from "./cathedral";
export const visualGroups = [
  {label:"Worlds",items:["Monolith","Cathedral","Night Drive","Neon District"]},
  { label: "Cosmos", items: ["Galaxy", "Singularity"] },
  {
    label: "Organic",
    items: [
      "Wyrm",
      "Regina",
      "Hart",
      "Leviathan",
      "Specimen",
      "Ecdysis",
      "Mycelium",
      "Rhizome",
      "Hyphae",
      "Nautilus",
      "Flock",
      "Fern",
      "Bloom",
      "Spores",
      "Coral",
      "Medusa",
    ],
  },
  { label: "Oddities", items: ["Receipt", "Watchers", "Sonar"] },
  {
    label: "Motion",
    items: ["Silk", "Arc", "Atomic", "Aurora", "Blob", "Fluid", "Ink", "Particles"],
  },
  { label: "LCD", items: ["Pocket", "Cat Mix", "Dive", "Orbit"] },
  { label: "Geometry", items: ["ASCII", "Prism", "Loom", "Radial", "Terrain"] },
  {
    label: "Analysis",
    items: [
      "Waterfall",
      "Peak",
      "Spectrogram",
      "Waveform",
      "XY Scope",
      "Vector",
    ],
  },
];
export const modes = visualGroups.flatMap((group) => group.items);
type Pen = CanvasRenderingContext2D;
type Frame = Float32Array;
let left: AnalyserNode, right: AnalyserNode;
const l = new Float32Array(2048),
  r = new Float32Array(2048);
const trails: Float32Array[] = [];
const raster = document.createElement("canvas");
raster.width = 512;
raster.height = 224;
const pixels = raster.getContext("2d")!;
let color = "",
  stamp = -1,
  scopeTime = -1;
export function stereo(node: GainNode) {
  resetMotion();
  const split = node.context.createChannelSplitter(2);
  node.connect(split);
  left = node.context.createAnalyser();
  right = node.context.createAnalyser();
  split.connect(left, 0);
  split.connect(right, 1);
  trails.length = 0;
  stamp = scopeTime = -1;
  pixels.clearRect(0, 0, 512, 224);
}
function xy(c: Pen, w: number, h: number, time: number) {
  if (time !== scopeTime) {
    left.getFloatTimeDomainData(l);
    right.getFloatTimeDomainData(r);
    const points = trails.length === 6 ? trails.pop()! : new Float32Array(2048);
    for (let i = 0; i < 1024; i++) {
      points[2 * i] = (l[1024 + i] - r[1024 + i]) * 0.5;
      points[2 * i + 1] = (l[1024 + i] + r[1024 + i]) * 0.5;
    }
    trails.unshift(points);
    scopeTime = time;
  }
  // Preserve channel ratios with a single linear display gain.
  let peak = 0.04;
  for (const trace of trails)
    for (const sample of trace) peak = Math.max(peak, Math.abs(sample));
  const scale = Math.min(w, h) * 0.45;
  const gain = scale / peak;
  c.translate(w / 2, h / 2);
  c.globalAlpha = 0.18;
  c.beginPath();
  for (const sign of [-1, 1]) {
    c.moveTo(-scale, -sign * scale);
    c.lineTo(scale, sign * scale);
    c.moveTo(0, sign * scale);
    c.lineTo(0, 0);
    c.lineTo(sign * scale, 0);
  }
  c.stroke();
  for (let j = trails.length - 1; j >= 0; j--) {
    const points = trails[j];
    c.globalAlpha = 0.8 * 0.56 ** j;
    c.lineWidth = j ? 0.8 : 1.35;
    c.beginPath();
    for (let i = 0; i < points.length; i += 2)
      c.lineTo(gain * points[i], -gain * points[i + 1]);
    c.stroke();
  }
}
function spectrum(
  c: Pen,
  w: number,
  h: number,
  frame: Frame,
  time: number,
  ink: string,
) {
  if (color !== ink) {
    pixels.clearRect(0, 0, 512, 224);
    color = ink;
    stamp = -1;
  }
  if (stamp !== time) {
    pixels.globalCompositeOperation = "copy";
    pixels.drawImage(raster, -4, 0);
    pixels.globalCompositeOperation = "source-over";
    pixels.clearRect(508, 0, 4, 224);
    pixels.fillStyle = ink;
    frame.forEach((v, i) => {
      pixels.globalAlpha = v ** 1.45;
      pixels.fillRect(508, 223 - i, 4, 1);
    });
    pixels.globalAlpha = 1;
    stamp = time;
  }
  c.drawImage(raster, 0, 0, w, h);
}
function radial(c: Pen, w: number, h: number, f: Frame) {
  const size = Math.min(w, h);
  const bass = f.slice(0, 42).reduce((a, b) => a + b, 0) / 42;
  const inner = size * (0.12 + 0.09 * bass);
  c.translate(w / 2, h / 2);
  c.lineWidth = Math.max(0.85, size * 0.0035);
  for (let i = 0; i < f.length; i++) {
    const a = (i * Math.PI * 2) / f.length - Math.PI / 2;
    const x = Math.cos(a),
      y = Math.sin(a),
      v = f[i];
    c.globalAlpha = 0.24 + 0.76 * v;
    c.beginPath();
    c.moveTo(x * inner, y * inner);
    const outer = inner + 1 + size * 0.26 * v;
    c.lineTo(x * outer, y * outer);
    c.stroke();
  }
}
function terrain(c: Pen, w: number, h: number, frames: Frame[]) {
  const point = (i: number, j: number) => {
    const z = j / 35;
    return [
      w * (0.5 + (i / 223 - 0.5) * (1.12 - 0.69 * z)),
      h * (0.97 - 0.59 * z - frames[j][i] * (0.46 - 0.18 * z)),
    ];
  };
  c.lineWidth = 0.72;
  for (let j = frames.length - 1; j >= 0; j--) {
    c.globalAlpha = 0.91 - (0.7 * j) / 35;
    c.beginPath();
    for (let i = 0; i < 224; i++) {
      const [x, y] = point(i, j);
      c.lineTo(x, y);
    }
    c.stroke();
  }
  c.globalAlpha = 0.25;
  for (let i = 0; i < 224; i += 6) {
    c.beginPath();
    for (let j = 0; j < frames.length; j++) {
      const [x, y] = point(i, j);
      c.lineTo(x, y);
    }
    c.stroke();
  }
}
function ascii(c: Pen, w: number, h: number, f: Frame) {
  const glyphs = " .:-=+*#%@";
  const size = Math.max(11, Math.floor(w / 116)),
    cols = Math.floor(w / (size * 0.73)),
    rows = Math.floor(h / size);
  c.font = size + "px monospace";
  c.textAlign = "center";
  for (let x = 0; x < cols; x++) {
    const v = f[Math.floor((x * f.length) / cols)];
    for (let y = 0; y < rows * v; y++) {
      const k = Math.min(9, Math.ceil((v - y / rows) * 11));
      c.globalAlpha = 0.38 + 0.06 * k;
      c.fillText(glyphs[k], ((x + 0.5) * w) / cols, h - 3 - size * y);
    }
  }
}
export function render(
  mode: string,
  c: Pen,
  w: number,
  h: number,
  frames: Frame[],
  time: number,
  audioTime: number,
  ink: string,
) {
  c.save();
  c.fillStyle = c.strokeStyle = ink;
  c.lineWidth = 1;
  switch (mode) {
    // Line versions for browsers without WebGL 2.
    case "Night Drive":
    case "Neon District": {
      const city=mode==="Neon District";
      c.translate(w*.5,h*.5);
      for(let i=0;i<42;i++){
        const d=1/((i+1-audioTime*(city?1.2:3)%1)*.86+1);
        for(const side of [-1,1]){
          c.globalAlpha=.35+frames[0][i*4]*.6;
          const x=side*d*w*.62,y=d*h*.55;
          if(city)c.strokeRect(x,-d*h*(1+Math.sin(i*12)*.6),side*d*w*.16,d*h*1.54);
          c.fillRect(x,-y,d*6+1,d*4+1);
          c.fillRect(x*.55,y,d*3+1,d*9);
        }
      }
      break;
    }
    case "Atomic": {
      c.translate(w / 2, h / 2);
      const r = Math.min(w, h) * 0.43;
      for (let j = 0; j < 3; j++) {
        c.save();
        c.rotate((j * Math.PI) / 3 + audioTime * 0.14);
        const b = r * (0.32 + 0.17 * frames[0][j * 55]);
        c.beginPath();
        c.ellipse(0, 0, r, b, 0, 0, Math.PI * 2);
        c.stroke();
        const a = audioTime * (1 + j * 0.2) + 2 * j;
        c.beginPath();
        c.arc(r * Math.cos(a), b * Math.sin(a), r * 0.04, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      c.beginPath();
      c.arc(0, 0, r * (0.09 + 0.08 * frames[0][3]), 0, Math.PI * 2);
      c.fill();
      break;
    }
    case "Arc": {
      const bass = frames[0][4],
        t = audioTime * 4;
      for (const side of [-1, 1]) {
        const x = w * (0.5 + side * 0.34);
        for (let i = 0; i < 3; i++) {
          c.beginPath();
          c.ellipse(
            x,
            h / 2,
            h * 0.031,
            h * (0.09 + i * 0.031),
            0.24 * Math.sin(t * 0.2 + i),
            0,
            Math.PI * 2,
          );
          c.stroke();
        }
      }
      for (let j = 0; j < 5; j++) {
        c.globalAlpha = j ? 0.32 : 0.9;
        c.beginPath();
        for (let i = 0; i <= 120; i++) {
          const u = i / 120;
          const y =
            h *
            (0.5 +
              Math.sin(Math.PI * u) *
                (0.09 * Math.sin(t + u * 7 + j) +
                  0.034 * Math.cos(t * 2 + i * 1.7) +
                  0.018 * Math.sin(i * 12 + j + t)));
          const x = w * (0.16 + 0.68 * u);
          if (Math.abs(u - 0.5) > 0.32 - 0.35 * bass) c.lineTo(x, y);
          else c.moveTo(x, y);
        }
        c.stroke();
      }
      break;
    }
    case "Ecdysis": {
      const t = audioTime * 0.66;
      for (let j = 0; j < 52; j++) {
        const a = (j * Math.PI) / 26;
        c.globalAlpha = 0.17 + 0.46 * frames[0][j * 4];
        c.beginPath();
        for (let k = 0; k <= 90; k++) {
          const u = k / 90,
            wave = Math.sin(8 * u - 1.42 * t);
          const phase = (1 + t * 0.127 - 0.39 * u) % 1;
          const peel = j % 2 ? Math.sin(phase * Math.PI) ** 2 : 0;
          const r =
            Math.sin(Math.PI * u) *
              (0.21 +
                0.08 * Math.cos(4.7 * u) +
                0.08 *
                  frames[Math.min(frames.length - 1, Math.floor(u * 32))][18]) +
            0.22 * peel;
          c.lineTo(
            w * (0.1 + 0.8 * u - 0.08 * peel),
            h *
              (0.5 -
                0.14 * wave +
                0.68 * r * Math.cos(a + 2.7 * u + 0.52 * wave)),
          );
        }
        c.stroke();
      }
      break;
    }
    case "Silk":
      dancer(c, w, h, audioTime, frames[0]);
      break;
    case "Monolith":
      slabs(c, w, h, audioTime);
      break;
    case "Cathedral":
      nave(c, w, h, audioTime, frames[0]);
      break;
    case "Wyrm":
      dragon(c, w, h, audioTime, frames[0]);
      break;
    case "Regina":
      regent(c, w, h, audioTime, frames[0]);
      break;
    case "Hart":
      stag(c, w, h, audioTime, frames[0]);
      break;
    case "Leviathan":
      whale(c, w, h, audioTime, frames[0]);
      break;
    case "Specimen":
      outline(c, w, h, audioTime, frames[0]);
      break;
    case "Galaxy":
      garden("Nautilus", c, w, h, frames[0], audioTime);
      break;
    case "Singularity":
      radial(c, w, h, frames[0]);
      break;
    case "Receipt":
      receipt(c, w, h, frames);
      break;
    case "Watchers":
      watch(c, w, h, frames[0], ink);
      break;
    case "Sonar":
      sonar(c, w, h, frames, audioTime);
      break;
    case "Cat Mix":
    case "Dive":
    case "Orbit":
      lcd(mode, c, w, h, frames[0], audioTime);
      break;
    case "Pocket":
      pocket(c, w, h, frames[0]);
      break;
    case "Hyphae":
    case "Nautilus":
    case "Flock":
    case "Fern":
    case "Bloom":
    case "Spores":
    case "Coral":
    case "Medusa":
      garden(mode, c, w, h, frames[0], audioTime);
      break;
    case "Rhizome":
      rhizome(c, w, h, frames[0], audioTime);
      break;
    case "Mycelium":
      mycelium(c, w, h, frames[0], audioTime);
      break;
    case "Vector":
      left.getFloatTimeDomainData(l);
      right.getFloatTimeDomainData(r);
      vector(c, w, h, l, r, left.context.sampleRate, audioTime);
      break;
    case "Prism":
    case "Loom":
    case "Peak":
      lights(mode, c, w, h, frames);
      break;
    case "Aurora":
      aurora(c, w, h, frames, audioTime, ink);
      break;
    case "Blob":
    case "Particles":
      motion(mode, c, w, h, frames, audioTime, ink);
      break;
    case "Ink":
      drawInk(c, w, h, frames, audioTime, ink);
      break;
    case "XY Scope":
      xy(c, w, h, audioTime);
      break;
    case "Radial":
      radial(c, w, h, frames[0]);
      break;
    case "Terrain":
      terrain(c, w, h, frames);
      break;
    case "ASCII":
      ascii(c, w, h, frames[0]);
      break;
    case "Spectrogram":
      spectrum(c, w, h, frames[0], time, ink);
      break;
  }
  c.restore();
  if (visualGroups.find(g=>g.label==="Organic")?.items.includes(mode)) patina(c, w, h, mode === "Rhizome");
}
