// A voice and a mouth made of numbers, for the tests: a tune that is hummed the way people do,
// a little late, a little low and never quite still. Always the same one.
export const RATE = 48000;
const chance = (seed) => () => (((seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 8) % 1e6) / 1e6;
/** notes: [key or null, sixteenths]. */
export function hum(notes, { bpm = 100, off = 0, late = 0.012, sway = 0.25, drift = 0, glide = 0.05, tail = 0.5, noise = 0.0015, seed = 7, level = 0.3, legato = false, tones = [1, 0.5, 0.35, 0.2, 0.12, 0.06] } = {}) {
  const r = chance(seed), step = 15 / bpm, total = notes.reduce((n, [, l]) => n + l, 0),
    out = new Float32Array(Math.round((total * step * (1 + drift) + 0.4 + tail) * RATE));
  let at = 0.4, was, phase = 0, place = 0;
  for (const [key, long] of notes) {
    const slow = 1 + (drift * place) / total, from = at + (r() - 0.5) * 2 * late, dur = long * step * slow;
    if (key !== null) {
      const end = from + dur * (legato ? 1 : 0.86), a = Math.round(from * RATE), b = Math.round(end * RATE), wrong = (r() - 0.5) * 0.2;
      for (let i = a; i < b && i < out.length; i++) {
        const t = (i - a) / RATE, slide = was !== undefined ? (was - key) * Math.exp(-t / (glide / 3)) : -0.8 * Math.exp(-t / 0.02),
          k = key + off + wrong + slide + (t > 0.2 ? sway * Math.sin(2 * Math.PI * 5.4 * t) : 0), f = 440 * 2 ** ((k - 69) / 12);
        phase += f / RATE;
        const env = Math.min(1, t / 0.03) * Math.min(1, (b - i) / RATE / 0.04), v = tones.reduce((s, g, h) => s + g * Math.sin(2 * Math.PI * (h + 1) * phase), 0);
        out[i] += v * env * level * 0.5;
      }
      was = key;
    } else was = undefined;
    at += dur, place += long;
  }
  for (let i = 0; i < out.length; i++) out[i] += (r() - 0.5) * 2 * noise;
  return out;
}
/** rows: { kick: "x...x...", snare, hat }, one sign for each sixteenth. */
export function mouth(rows, { bpm = 96, bars = 4, late = 0.008, noise = 0.001, seed = 3 } = {}) {
  const r = chance(seed), step = 15 / bpm, out = new Float32Array(Math.round((bars * 16 * step + 0.9) * RATE));
  for (let n = 0; n < bars * 16; n++)
    for (const [drum, row] of Object.entries(rows)) {
      if (row[n % row.length] !== "x") continue;
      const a = Math.round((0.4 + n * step + (r() - 0.5) * 2 * late) * RATE), long = { kick: 0.13, snare: 0.12, hat: 0.05 }[drum];
      let phase = 0, last = 0, low = 0;
      for (let i = 0; i < long * RATE; i++) {
        const t = i / RATE, white = (r() - 0.5) * 2, env = Math.exp((-t / long) * 4) * Math.min(1, t / 0.002);
        low += 0.25 * (white - low);
        let v;
        if (drum === "kick") (phase += (70 + 110 * Math.exp(-t / 0.02)) / RATE), (v = Math.sin(2 * Math.PI * phase) * 0.8 + low * 0.25 * Math.exp(-t / 0.01));
        else if (drum === "hat") v = (white - last) * 0.28;
        else v = low * 1.5 + (white - last) * 0.1;
        last = white;
        out[a + i] += v * env * 0.6;
      }
    }
  for (let i = 0; i < out.length; i++) out[i] += (r() - 0.5) * 2 * noise;
  return out;
}
export const wav = (x, rate = RATE) => {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0), b.writeUInt32LE(36 + x.length * 2, 4), b.write("WAVEfmt ", 8), b.writeUInt32LE(16, 16), b.writeUInt16LE(1, 20), b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24), b.writeUInt32LE(rate * 2, 28), b.writeUInt16LE(2, 32), b.writeUInt16LE(16, 34), b.write("data", 36), b.writeUInt32LE(x.length * 2, 40);
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x[i])) * 32767), 44 + i * 2);
  return b;
};
/** Somebody stands at the microphone: what the page asks for is answered with this sound, as a stream like any other.
 *  The fake microphone of Chromium waits for the permission of the computer on a Mac, and Safari's engine has none. */
export const standIn = (page, sound) =>
  page.addInitScript(async (data) => {
    window.mic = { on: 0 };
    // On the kind and not on the one: Safari's engine makes the one afresh when nobody holds it.
    MediaDevices.prototype.getUserMedia = async (want) => {
      window.mic.want = want;
      const c = new AudioContext(), to = c.createMediaStreamDestination(), from = c.createBufferSource();
      from.buffer = await c.decodeAudioData(Uint8Array.from(atob(data), (x) => x.charCodeAt(0)).buffer);
      from.connect(to), from.start(), await c.resume();
      window.mic.on++;
      // Held here, or the one that counts is forgotten while the microphone is on.
      const [track] = (window.mic.held = to.stream.getTracks()), stop = track.stop.bind(track);
      track.stop = () => (window.mic.on--, stop(), void c.close());
      return to.stream;
    };
  }, wav(sound).toString("base64"));
