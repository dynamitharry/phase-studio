type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  radius: number;
};
let previousFrame: Float32Array | undefined;
const sparks: Particle[] = [];
let last = -1,
  phase = 0,
  mode = "",
  bass = 0,
  mid = 0,
  air = 0;
const surface = document.createElement("canvas");
const pen = surface.getContext("2d")!;
let field = new Float32Array(0);
let image: ImageData;
export function resetMotion() {
  previousFrame = undefined;
  last = -1;
  phase = bass = mid = air = 0;
  sparks.length = 0;
}

function energy(frame: Float32Array, a: number, b: number) {
  let e = 0;
  for (let i = a; i < b; i++) e += frame[i] * frame[i];
  return Math.sqrt(e / (b - a));
}

// Blend moving lobes into one surface and light it from its local gradient.
function blob(c: CanvasRenderingContext2D, w: number, h: number, ink: string) {
  const side = Math.min(w, h);
  const n = Math.min(384, Math.max(112, Math.round(side)));
  if (surface.width !== n || !image) {
    surface.width = surface.height = n;
    field = new Float32Array(n * n);
    image = pen.createImageData(n, n);
  }
  const t = phase;
  const b = 0.166 + 0.072 * bass;
  const swing = 0.128 + 0.115 * mid + 0.035 * air;
  field.fill(0);
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4 + t * (k % 2 ? 1 : -0.7) + 0.62 * Math.sin(t * 0.84 + k);
    const reach = k === 0 ? 0 : swing * (1 + 0.38 * Math.cos(1.7 * t + k * 2));
    const cx = n * (0.5 + Math.cos(a) * reach),
      cy = n * (0.5 + Math.sin(a) * reach);
    const r = n * b * (k === 0 ? 0.8 : 0.36 + 0.12 * Math.sin(k + t * 1.35));
    const rr = r * r;
    for (let y = 0, i = 0; y < n; y++) {
      const dy = (y - cy) ** 2 + rr * 0.14;
      for (let x = 0; x < n; x++, i++) field[i] += rr / ((x - cx) ** 2 + dy);
    }
  }
  const rgb = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16));
  const data = image.data;
  data.fill(0);
  for (let i = n + 1; i < field.length - n - 1; i++) {
    const f = field[i];
    if (f < 0.95) continue;
    const scale = (n * 0.074) / (f * f);
    const x = (field[i - 1] - field[i + 1]) * scale,
      y = (field[i - n] - field[i + n]) * scale;
    const z = Math.sqrt(Math.max(0, 1 - 1 / f));
    const norm = 1 / Math.sqrt(x * x + y * y + z * z + 0.001);
    const light = Math.max(0, (-0.58 * x - 0.72 * y + 0.38 * z) * norm);
    const glint = Math.max(0, (-0.36 * x - 0.49 * y + 0.792 * z) * norm) ** 42;
    const rim = (1 - z * norm) ** 3;
    const bounce = Math.max(0, (0.72 * x + 0.69 * y) * norm) ** 4;
    const shade = 0.09 + 0.72 * light + 0.95 * rim + 0.53 * bounce;
    for (let j = 0; j < 3; j++) data[4 * i + j] = rgb[j] * shade + 225 * glint;
    data[4 * i + 3] = 255 * Math.min(1, Math.max(0, (f - 0.98) * 30));
  }
  pen.putImageData(image, 0, 0);
  c.imageSmoothingEnabled = true;
  c.drawImage(surface, (w - side) / 2, (h - side) / 2, side, side);
}

function particles(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number,
  dt: number,
  flux: number,
) {
  const attack = Math.min(1, flux * 7);
  const amount = Math.min(
    110,
    Math.floor(attack * 90 + dt * 110 * (bass + air)),
  );
  for (let i = 0; i < amount && sparks.length < 850; i++) {
    const a = Math.random() * Math.PI * 2;
    const speed = (0.12 + Math.random() * 0.54) * (0.45 + attack + bass);
    sparks.push({
      x: 0.06 * Math.cos(a),
      y: 0.06 * Math.sin(a),
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      born: time,
      life: 0.38 + Math.random() * 1.04,
      radius: 0.4 + Math.random() * 1.6,
    });
  }
  c.translate(w / 2, h / 2);
  c.globalCompositeOperation = "lighter";
  const unit = Math.min(w, h);
  const spread = Math.min(2.4, w / h);
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i],
      age = (time - s.born) / s.life;
    if (age >= 1) {
      sparks.splice(i, 1);
      continue;
    }
    const drag = Math.exp(-dt * 1.8);
    const spin = dt * (0.6 + mid * 2);
    const vx = s.vx;
    s.vx = drag * (vx - spin * s.vy);
    s.vy = drag * (s.vy + spin * vx);
    s.x += dt * s.vx;
    s.y += dt * s.vy;
    const x = s.x * unit * spread,
      y = s.y * unit;
    c.globalAlpha = (1 - age) ** 1.5;
    c.lineWidth = s.radius * Math.max(0.65, unit / 410);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - s.vx * unit * 0.029 * spread, y - s.vy * unit * 0.029);
    c.stroke();
    c.beginPath();
    c.arc(x, y, c.lineWidth * 0.76, 0, Math.PI * 2);
    c.fill();
  }
}
export function motion(
  name: string,
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  frames: Float32Array[],
  time: number,
  ink: string,
) {
  if (mode !== name || time - last > 1 || time < last) {
    resetMotion();
    mode = name;
  }
  const dt = last < 0 ? 0.04 : Math.min(0.1, time - last);
  last = time;
  const f = frames[0];
  const smooth = (v: number, target: number) =>
    v + (target - v) * (1 - Math.exp(-dt * (target > v ? 13 : 5)));
  bass = smooth(bass, energy(f, 0, 56));
  mid = smooth(mid, energy(f, 56, 152));
  air = smooth(air, energy(f, 152, 224));
  phase += dt * (bass + mid * 1.8 + air * 1.4);
  if (name === "Blob") blob(c, w, h, ink);
  else {
    let flux = 0;
    if (dt > 0 && previousFrame !== f)
      for (let i = 0; i < f.length; i++)
        flux += Math.max(0, f[i] - (frames[1]?.[i] ?? 0));
    previousFrame = f;
    particles(c, w, h, time, dt, flux / f.length);
  }
}
