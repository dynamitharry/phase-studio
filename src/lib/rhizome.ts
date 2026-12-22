type Pen = CanvasRenderingContext2D;
type Tip = {
  x: number;
  y: number;
  angle: number;
  turn: number;
  life: number;
  depth: number;
};
const root: Tip = { x: 0, y: 0, angle: 0, turn: 0, life: 0, depth: 0 };
const tips = [root];
let last = -1,
  distance = 0,
  cameraX = 0,
  cameraY = 0,
  fork = 0;
const history: { wood: Path2D; fibres: Path2D; dots: Path2D }[] = [];
let steps = 0;
let pulse = 0,
  baseline = 0,
  speed = 8,
  radius = 0.005;

function advance(bass: number, high: number) {
  // Chunk paths by distance, keeping only the local neighbourhood.
  if (steps++ % 20 === 0) {
    history.push({
      wood: new Path2D(),
      fibres: new Path2D(),
      dots: new Path2D(),
    });
    if (history.length > 22) history.shift();
  }
  const { wood, fibres, dots } = history[history.length - 1];
  for (let i = tips.length - 1; i >= 0; i--) {
    const p = tips[i];
    if (i && --p.life <= 0) {
      tips.splice(i, 1);
      continue;
    }
    const branch = i === 0 ? --fork <= 0 : p.depth === 1 && p.life % 13 === 0;
    if (branch && tips.length < 18) {
      const sign = Math.random() < 0.5 + (bass - high) * 0.28 ? 1 : -1;
      const split = 0.45 + Math.random() * 0.42;
      tips.push({
        ...p,
        angle: p.angle - sign * split,
        turn: 0,
        depth: p.depth + 1,
        life: i ? 12 : 30 + Math.floor(Math.random() * 29),
      });
      p.angle += sign * split * (i ? 0.19 : 0.76);
      if (!i) fork = Math.floor(17 + Math.random() * 17 - 6 * bass);
    }
    p.turn = p.turn * 0.76 + (Math.random() - 0.5) * 0.09;
    p.angle += p.turn + (Math.random() - 0.5) * (0.12 + high * 0.19);
    const len = (i ? 0.011 : 0.017) * (0.8 + Math.random() * 0.4);
    const dx = Math.cos(p.angle) * len,
      dy = Math.sin(p.angle) * len;
    // Bake the width into the trail so old sections retain their dynamics.
    if (!i) {
      const target =
        0.0022 + 0.004 * bass + 0.006 * pulse + 0.0016 * Math.sin(steps * 0.49);
      const next = radius + 0.48 * (target - radius);
      const nx = -dy / len,
        ny = dx / len;
      wood.moveTo(p.x - nx * radius, p.y - ny * radius);
      wood.lineTo(p.x + dx - nx * next, p.y + dy - ny * next);
      wood.lineTo(p.x + dx + nx * next, p.y + dy + ny * next);
      wood.lineTo(p.x + nx * radius, p.y + ny * radius);
      wood.closePath();
      wood.moveTo(p.x + dx + next, p.y + dy);
      wood.arc(p.x + dx, p.y + dy, next, 0, Math.PI * 2);
      radius = next;
    }
    const path = fibres;
    path.moveTo(p.x, p.y);
    const offset = (Math.random() - 0.5) * 0.65;
    path.lineTo(p.x + dx * 0.5 - dy * offset, p.y + dy * 0.5 + dx * offset);
    p.x += dx;
    p.y += dy;
    path.lineTo(p.x, p.y);
    if (Math.random() < 0.44) {
      const side = (Math.random() - 0.5) * 5;
      fibres.moveTo(p.x, p.y);
      fibres.lineTo(p.x - dy * side - dx, p.y + dx * side - dy);
    }
    for (let n = 0; n < (i ? 1 : 6); n++) {
      const size = 0.002 + Math.random() * 0.005;
      dots.rect(
        p.x + (Math.random() - 0.5) * 0.09,
        p.y + (Math.random() - 0.5) * 0.09,
        size,
        size,
      );
    }
  }
}
export function rhizome(
  c: Pen,
  w: number,
  h: number,
  f: Float32Array,
  time: number,
) {
  const dt = Math.max(0, Math.min(0.1, time - last));
  last = time;
  let bass = 0,
    high = 0,
    level = 0;
  for (let i = 0; i < f.length; i++) {
    level += f[i] / f.length;
    if (i < 48) bass += f[i] / 48;
    if (i >= 128) high += f[i] / 96;
  }
  if (dt > 0) {
    const signal = 0.55 * bass + 0.45 * level;
    const onset = Math.min(1, Math.max(0, signal - baseline) * 4.5);
    pulse = Math.max(onset, pulse * Math.exp(-dt / 0.16));
    baseline += (signal - baseline) * (1 - Math.exp(-dt / 0.22));
    const pace = 4 + level * 8 + bass * 2 + 10 * pulse;
    speed += (Math.min(22, pace) - speed) * (1 - Math.exp(-dt / 0.1));
  }
  if (level > 0.01) {
    if (!history.length) {
      for (let i = 0; i < 80; i++) advance(bass, high);
      cameraX = root.x;
      cameraY = root.y;
    }
    distance += dt * speed;
    while (distance >= 1) {
      advance(bass, high);
      distance--;
    }
  }
  const s = Math.min(h, w * 0.74);
  // Follow in world coordinates. Let the tip turn before the frame pans.
  const follow = 1 - Math.exp(-dt / 0.42);
  cameraX += (root.x - cameraX) * follow;
  cameraY += (root.y - cameraY) * follow;
  c.translate(w * 0.5, h * 0.5);
  c.scale(s, s);
  c.translate(-cameraX, -cameraY);
  c.lineCap = c.lineJoin = "round";
  for (let i = 0; i < history.length; i++) {
    const { wood, fibres, dots } = history[i];
    const fade = Math.min(1, (i + 1) / 4);
    c.globalAlpha = 0.35 * fade;
    c.fill(dots);
    c.globalAlpha = 0.55 * fade;
    c.lineWidth = 0.004;
    c.stroke(fibres);
    c.globalAlpha = 0.17 * fade;
    c.lineWidth = 0.014;
    c.stroke(wood);
    c.globalAlpha = 0.95 * fade;
    c.fill(wood);
  }
  const tip = 0.013 + 0.008 * high + 0.019 * pulse;
  for (const size of [2.1, 1.45, 1, 0.43]) {
    c.globalAlpha = size > 1 ? 0.045 + 0.11 * pulse : 1;
    if (size < 1) c.fillStyle = "#fff";
    c.beginPath();
    c.arc(root.x, root.y, tip * size, 0, Math.PI * 2);
    c.fill();
  }
}

// A static grain tile avoids regenerating noise or reading canvas pixels each frame.
let grain: CanvasPattern | null = null;
export function patina(c: Pen, w: number, h: number, trackRoot = false) {
  if (!grain) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 192;
    const g = tile.getContext("2d")!;
    const data = g.createImageData(192, 192);
    for (let i = 0; i < data.data.length; i += 4) {
      const light = Math.random() < 0.34;
      data.data[i] = data.data[i + 1] = data.data[i + 2] = light ? 230 : 0;
      data.data[i + 3] = Math.random() ** 3 * (light ? 24 : 105);
    }
    g.putImageData(data, 0, 0);
    grain = c.createPattern(tile, "repeat");
  }
  if (grain) {
    c.save();
    c.fillStyle = grain;
    // Match the root's world-to-screen translation, preserving grain size.
    const scale = Math.min(h, w * 0.74);
    const x = trackRoot ? (w * 0.5 - cameraX * scale) % 192 : 0;
    const y = trackRoot ? (h * 0.5 - cameraY * scale) % 192 : 0;
    if (trackRoot) c.globalAlpha = 0.68;
    c.translate(x, y);
    c.fillRect(-x, -y, w, h);
    c.restore();
  }
}
