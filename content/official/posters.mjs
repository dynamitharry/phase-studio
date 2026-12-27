// The pictures of the instruments. Each is drawn from what the instrument really sounded like when it was
// recorded playing: `waves` are pieces of the wave as it went by, `bands` its spectrum over time, both from 0 to 1 or -1 to 1.
// These run in the page, so each is a function of its own with nothing around it.
export const W = 960, H = 600;
export const schemes = {
  halo: (c, { waves, bands }, [paper, warm, ink], W, H) => {
    c.fillStyle = ink; c.fillRect(0, 0, W, H);
    for (let r = 0; r < 30; r++) { c.beginPath(); for (let i = 0; i <= 400; i++) { const a = (i / 400) * Math.PI * 2, w = waves[r][Math.floor(Math.abs((i / 200) % 2 - 1) * 60)], d = 46 + r * r * 0.55 + w * (6 + r * 0.9); c.lineTo(W * 0.62 + Math.cos(a) * d, H * 0.5 + Math.sin(a) * d); } c.closePath(); c.strokeStyle = r % 5 ? paper : warm; c.globalAlpha = 1 - r * 0.018; c.lineWidth = r % 5 ? 2.5 : 8; c.stroke(); }
  },
  strata: (c, { waves }, [ink, mid, light], W, H) => {
    c.fillStyle = light; c.fillRect(0, 0, W, H);
    const n = 9; for (let r = 0; r < n; r++) { const w = waves[(r * 4) % waves.length]; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W; x += 4) c.lineTo(x, 90 + r * 58 + w[Math.floor((x / W) * 200)] * (70 - r * 3)); c.lineTo(W, H); c.closePath(); c.fillStyle = r % 2 ? mid : ink; c.globalAlpha = 0.25 + r / n * 0.75; c.fill(); }
  },
  shards: (c, { bands }, [paper, rust, ink], W, H) => {
    c.fillStyle = paper; c.fillRect(0, 0, W, H);
    bands.forEach((b, t) => b.forEach((v, k) => { if (v < 0.3 || (t + k) % 3) return; const a = (t / bands.length) * Math.PI * 2 + k * 0.05, d = 60 + k * 15; c.save(); c.translate(W * 0.6 + Math.cos(a) * d, H * 0.52 + Math.sin(a) * d); c.rotate(a + v * 2); c.fillStyle = k % 3 ? ink : rust; c.beginPath(); c.moveTo(0, -8 - v * 80); c.lineTo(8 + v * 20, 8); c.lineTo(-7, 12); c.fill(); c.restore(); }));
  },
  reeds: (c, { waves, bands }, [paper, ink, warm], W, H) => {
    c.fillStyle = ink; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 46; i++) { const b = bands[i % bands.length], tall = 110 + 470 * Math.max(...b.slice(12 + (i % 9) * 3, 17 + (i % 9) * 3)), x = 20 + i * 20.5, w = waves[i % waves.length]; c.beginPath(); c.moveTo(x, H); for (let s = 0; s <= 20; s++) c.lineTo(x + w[s * 6] * s * 1.6, H - (tall * s) / 20); c.strokeStyle = i % 6 ? paper : warm; c.lineWidth = i % 6 ? 3 : 9; c.lineCap = "round"; c.stroke(); }
  },
  pollen: (c, { bands }, [paper, ink, red], W, H) => {
    c.fillStyle = paper; c.fillRect(0, 0, W, H);
    // Every moment is a flower on a stalk, and what is loud in it is its petals.
    for (let f = 0; f < 17; f++) { const b = bands[Math.floor((f * bands.length) / 17)], x = 50 + f * 54, y = 110 + ((f * 5) % 7) * 44, big = b.reduce((s, v) => s + v, 0) / b.length; c.strokeStyle = ink; c.lineWidth = 3; c.beginPath(); c.moveTo(x, H); c.quadraticCurveTo(x + ((f * 7) % 5) * 9 - 18, (y + H) / 2, x, y); c.stroke(); b.forEach((v, k) => { const a = k * 2.4, d = 3.2 * Math.sqrt(k) * (1 + big * 2.2); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, 1 + v * 6.5, 0, 7); c.fillStyle = v > 0.6 ? red : ink; c.fill(); }); }
  },
  hinges: (c, { bands }, [yellow, orange, ink], W, H) => {
    c.fillStyle = ink; c.fillRect(0, 0, W, H);
    const n = 24; for (let i = 0; i < n; i++) { const b = bands[Math.floor((i * bands.length) / n)], open = b.slice(8, 40).reduce((s, v) => s + v, 0) / 32; c.save(); c.translate(30 + i * (W - 60) / n, H * 0.5); c.fillStyle = i % 2 ? orange : yellow; const w = (W / n) * 0.86, h = H * 0.42, lean = open * 210; c.beginPath(); c.moveTo(0, -h); c.lineTo(w, -h + lean); c.lineTo(w, h - lean); c.lineTo(0, h); c.fill(); c.restore(); }
  },
  confetti: (c, { bands }, [pink, violet, yellow], W, H) => {
    c.fillStyle = "#fffdf7"; c.fillRect(0, 0, W, H); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    bands.forEach((b, t) => b.forEach((v, k) => { if (r() > v * 0.5) return; const d = 40 + r() * 760 * (0.3 + v), a = -0.95 + r() * 0.9; c.save(); c.translate(40 + Math.cos(a) * d, H - 30 + Math.sin(a) * d); c.rotate(r() * 6); c.fillStyle = [pink, violet, yellow, "#3a86ff"][(k + t) % 4]; c.fillRect(0, 0, 10 + v * 34, 6 + r() * 14); c.restore(); }));
  },
  steps: (c, { bands }, [light, ink, warm], W, H) => {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, ink); g.addColorStop(1, "#1b263b"); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const n = 14; for (let i = 0; i < n; i++) { const b = bands[Math.floor((i * bands.length) / n)], v = b.slice(0, 30).reduce((s, x) => s + x, 0) / 30, y = H - 50 - i * 34; c.fillStyle = light; c.globalAlpha = 0.12 + v * 1.1; c.fillRect(60 + i * 58, y, 90, H - y); c.fillStyle = warm; c.globalAlpha = Math.min(1, v * 2.4); c.fillRect(60 + i * 58, y - 8, 90, 8); }
    c.globalAlpha = 1; c.beginPath(); c.arc(W - 130, 110, 46, 0, 7); c.fillStyle = light; c.fill();
  },
  strings: (c, { waves }, [paper, grey, red], W, H) => {
    c.fillStyle = paper; c.fillRect(0, 0, W, H);
    for (let r = 0; r < 34; r++) { const w = waves[r % waves.length], x0 = 40 + r * 27; c.beginPath(); for (let i = 0; i <= 200; i++) c.lineTo(x0 + w[i] * 34 * Math.sin((i / 200) * Math.PI) + (i * r) / 400, 30 + (i / 200) * (H - 60)); c.strokeStyle = r % 7 === 3 ? red : r % 2 ? "#2b2d42" : grey; c.lineWidth = r % 7 === 3 ? 5 : 1.6; c.stroke(); c.beginPath(); c.arc(x0, 30, 4, 0, 7); c.fillStyle = "#2b2d42"; c.fill(); }
  },
  wires: (c, { bands }, [paper, ink, clay], W, H) => {
    c.fillStyle = clay; c.fillRect(0, 0, W, H); c.fillStyle = ink; c.beginPath(); c.moveTo(0, H * 0.24); c.lineTo(W, H * 0.02); c.lineTo(W, H); c.lineTo(0, H); c.fill();
    for (let r = 0; r < 26; r++) { const y0 = H * 0.3 + r * 16, y1 = H * 0.1 + r * 21; c.beginPath(); for (let i = 0; i <= 120; i++) { const v = bands[Math.floor((i / 121) * bands.length)][r] ?? 0; c.lineTo((i / 120) * W, y0 + (y1 - y0) * (i / 120) + (i % 2 ? 1 : -1) * v * v * 22); } c.strokeStyle = r % 5 ? paper : clay; c.lineWidth = r % 5 ? 1.5 : 4; c.stroke(); }
  },
};
/** Painted in a page, and handed back as a picture. */
export const poster = (page, scheme, colours, heard, quality = 0.8) =>
  page.evaluate(({ draw, colours, heard, W, H, quality }) => {
    const top = Math.max(0.05, ...heard.bands.flat()), e = document.createElement("canvas"); heard = { ...heard, bands: heard.bands.map((b) => b.map((v) => (v / top) ** 0.9)) }; e.width = W, e.height = H;
    new Function("return " + draw)()(e.getContext("2d"), heard, colours, W, H);
    return e.toDataURL("image/jpeg", quality);
  }, { draw: schemes[scheme].toString(), colours, heard, W, H, quality });
