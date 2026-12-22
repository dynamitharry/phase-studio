// Fixed branch pool. Positions are in units of viewport height around the center.
const branches = Array.from({ length: 64 }, () => ({
  path: new Path2D(),
  x: 0,
  y: 0,
  a: 0,
  band: 0,
  age: 10,
  life: 0,
  child: false,
}));
let last = -1,
  next = 0;
function sprout(x: number, y: number, a: number, child = false) {
  const b = branches.find((b) => b.age > b.life + 2);
  if (!b) return;
  b.path = new Path2D();
  b.path.moveTo(x, y);
  b.x = x;
  b.y = y;
  b.a = a;
  b.child = child;
  b.age = 0;
  b.life = child ? 1.4 : 3.4;
  b.band = Math.floor(Math.random() * 180);
}
export function mycelium(
  c: CanvasRenderingContext2D,
  w: number,
  h: number,
  f: Float32Array,
  time: number,
) {
  const elapsed = time - last;
  if (last < 0 || elapsed < 0 || elapsed > 0.6) {
    for (const b of branches) b.age = 10;
    next = 0;
  }
  last = time;
  const dt = Math.max(0, Math.min(0.1, elapsed));
  let energy = 0;
  for (const sample of f) energy += sample / f.length;
  if (energy > 0.015 && time >= next) {
    const a = Math.random() * Math.PI;
    const x = (Math.sin(time * 0.7) * 0.28 * w) / h,
      y = Math.cos(time) * 0.15;
    for (let i = 0; i < 5; i++) sprout(x, y, a + (i * 2 * Math.PI) / 5);
    next = time + 1.25 - energy * 0.55;
  }
  c.translate(w / 2, h / 2);
  c.scale(h, h);
  c.lineCap = c.lineJoin = "round";
  for (const b of branches) {
    if (b.age > b.life + 2) continue;
    b.age += dt;
    const v = f[b.band];
    if (dt > 0 && b.age < b.life && energy > 0.015) {
      b.a += Math.sqrt(dt) * (Math.random() - 0.5) * 2.1;
      const step = dt * (0.055 + 0.16 * v + 0.09 * energy);
      const skew = (Math.random() - 0.5) * 0.42;
      b.path.lineTo(
        b.x + step * (0.5 * Math.cos(b.a) - skew * Math.sin(b.a)),
        b.y + step * (0.5 * Math.sin(b.a) + skew * Math.cos(b.a)),
      );
      b.x += step * Math.cos(b.a);
      b.y += step * Math.sin(b.a);
      b.path.lineTo(b.x, b.y);
      if (!b.child && Math.random() < dt * (0.6 + v * 2))
        sprout(b.x, b.y, b.a + (Math.random() < 0.5 ? -0.74 : 0.74), true);
      c.globalAlpha = 0.5 + 0.5 * v;
      c.beginPath();
      c.arc(b.x, b.y, (1.2 + v * 2) / h, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha =
      Math.min(1, (b.life + 2 - b.age) / 2) * (b.child ? 0.48 : 0.88);
    c.lineWidth = ((b.child ? 0.7 : 1.15) * (0.78 + 0.7 * v)) / h;
    c.stroke(b.path);
  }
}
