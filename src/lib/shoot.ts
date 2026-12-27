// Records the picture together with the sound, to a film that can be shared.
// There are several ways to do it, and the best that this browser has is taken.
import { Zip, ZipPassThrough } from "fflate";
import { ctx, output } from "./engine";
import { bare, mp4, type Chunk } from "./takes/mp4";
import { Stopped, body, head, type Tape } from "./takes/wav";

/** Pixels the picture on the screen needs while it is filmed. */
export const lens = { on: false };

export type Way = "mp4" | "codecs" | "webm" | "frames";
export const ways: Record<Way, { name: string; ending: string; says: string }> = {
  mp4: { name: "MP4", ending: "mp4", says: "H.264 and AAC. Plays nearly everywhere." },
  codecs: { name: "MP4, put together here", ending: "mp4", says: "H.264 and AAC or Opus. The sound is added when you stop, sample by sample." },
  webm: { name: "WebM", ending: "webm", says: "VP9 or VP8 and Opus. Plays in browsers, and not in every other program." },
  frames: { name: "Pictures and WAV", ending: "zip", says: "24 pictures a second and the sound beside them. Any film program can put them together." },
};
const mp4s = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4"],
  webms = ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
const recorded = (list: string[]) => (typeof MediaRecorder === "undefined" || !("captureStream" in HTMLCanvasElement.prototype) ? undefined : list.find((k) => MediaRecorder.isTypeSupported(k)));
type Sound = { codec: string; kind: "aac" | "opus"; bitrate: number };
async function encoders(width: number, height: number): Promise<{ video: VideoEncoderConfig; sound: Sound } | undefined> {
  if (typeof VideoEncoder === "undefined" || typeof AudioEncoder === "undefined" || typeof VideoFrame === "undefined") return;
  const can = async (f: () => Promise<{ supported?: boolean }>) => !!(await f().catch(() => undefined))?.supported;
  let video: VideoEncoderConfig | undefined, sound: Sound | undefined;
  for (const codec of ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.42001f"]) {
    const config: VideoEncoderConfig = { codec, width, height, bitrate: Math.max(width, height) > 1300 ? 14e6 : 8e6, framerate: 30, latencyMode: "realtime", avc: { format: "avc" } };
    if (await can(() => VideoEncoder.isConfigSupported(config))) {
      video = config;
      break;
    }
  }
  for (const s of [{ codec: "mp4a.40.2", kind: "aac", bitrate: 256e3 }, { codec: "opus", kind: "opus", bitrate: 192e3 }] as Sound[])
    if (!sound && (await can(() => AudioEncoder.isConfigSupported({ codec: s.codec, sampleRate: ctx.sampleRate, numberOfChannels: 2, bitrate: s.bitrate })))) sound = s;
  return video && sound ? { video, sound } : undefined;
}
/** Ways that have failed here. They are not tried again before the page is opened anew. */
const broken = new Set<Way>();
/** Every way that this browser has, the best one first. The last one is always there. */
export async function filmWays(): Promise<Way[]> {
  const out: Way[] = [];
  if (recorded(mp4s)) out.push("mp4");
  if (await encoders(1280, 720)) out.push("codecs");
  if (recorded(webms)) out.push("webm");
  out.push("frames");
  return [...out.filter((w) => !broken.has(w)), ...out.filter((w) => broken.has(w))];
}
/** The sound of the take that the film belongs to. */
export type Heard = { tape: Tape; rate: number; /** When its first sample was, in the time of the audio. */ start: number };
export type Reel = { blob: Blob; ending: string; seconds: number; /** Why it is shorter than somebody wanted. */ cut?: string };
type Work = { bytes: number; shoot: (t: number) => void; /** The sound stands still, or goes on. */ still?: (on: boolean) => void; /** Nothing more comes. */ stop: (seconds: number, step: (u: number) => void, off: () => boolean) => Promise<Blob>; drop: () => void };
const most = () => (navigator.maxTouchPoints > 1 || (navigator.hardwareConcurrency || 8) <= 4 ? 4e8 : 2e9);
export const FILM_LIMIT = 600;

export async function film(first: HTMLCanvasElement, heard: Heard, wish: Way | undefined, ended: (why: string) => void) {
  await ctx.resume();
  // The size stays as it began, also when the window or the view changes.
  const sheet = document.createElement("canvas"),
    c = sheet.getContext("2d", { alpha: false })!,
    long = Math.max(first.width, first.height) >= 1900 ? 1920 : 1280,
    short = (long * 9) / 16,
    upright = first.height > first.width;
  sheet.width = upright ? short : long;
  sheet.height = upright ? long : short;
  /** Fill the frame with a canvas, and cut what falls outside. */
  const put = (from: HTMLCanvasElement, seen = 1) => {
    if (!from.width || !from.height || seen <= 0) return;
    const k = Math.max(sheet.width / from.width, sheet.height / from.height),
      w = from.width * k,
      h = from.height * k;
    c.globalAlpha = seen;
    c.drawImage(from, (sheet.width - w) / 2, (sheet.height - h) / 2, w, h);
    c.globalAlpha = 1;
  };
  put(first);
  const able = await filmWays(),
    order = wish && able.includes(wish) ? [wish, ...able.filter((w) => w !== wish)] : able;
  let way!: Way,
    work: Work | undefined,
    cut: string | undefined,
    over = false,
    trouble: unknown;
  let began = ctx.currentTime;
  const end = (why: string, failed?: Way) => {
    if (failed) broken.add(failed);
    if (over) return;
    over = true;
    cut = why;
    ended(why);
  };
  for (way of order)
    try {
      const mine = way,
        fail = (e: unknown) => end(`The film ended early, since the browser could not go on (${e instanceof Error ? e.message : String(e)}). What was filmed is kept. The next one is made another way.`, mine);
      work = await { mp4: () => byRecorder(sheet, recorded(mp4s)!, fail), webm: () => byRecorder(sheet, recorded(webms)!, fail), codecs: () => byCodecs(sheet, heard, () => began, fail), frames: () => byFrames(sheet, heard, () => began, fail) }[way]();
      // An encoder may need a while before it is ready, and the film begins after that.
      began = ctx.currentTime;
      break;
    } catch (e) {
      broken.add(way);
      trouble = e;
    }
  if (!work) throw trouble instanceof Error ? trouble : Error("This browser cannot record a film.");
  lens.on = true;
  const mine = work;
  let seconds = 0,
    file: Promise<Reel> | undefined,
    off = false;
  const length = () => ctx.currentTime - began,
    pausing = () => mine.still?.(ctx.state !== "running");
  ctx.addEventListener("statechange", pausing);
  return {
    way,
    get seconds() { return over || file ? seconds : length(); },
    get bytes() { return mine.bytes; },
    /** One more picture: what is shown, and what is still fading over it. */
    shoot(shown: HTMLCanvasElement | undefined, fading?: HTMLCanvasElement, seen = 0) {
      if (over || file || !shown) return;
      seconds = length();
      c.fillStyle = "#000";
      c.fillRect(0, 0, sheet.width, sheet.height);
      put(shown);
      if (fading) put(fading, seen);
      mine.shoot(seconds);
      if (seconds >= FILM_LIMIT) end("Ten minutes is as long as a film can be. It is kept.");
      else if (mine.bytes > most()) end("This much film is as much as fits here. It is kept.");
    },
    stop(step: (u: number) => void = () => {}): Promise<Reel> {
      if (!file) {
        if (!over) seconds = length();
        lens.on = false;
        ctx.removeEventListener("statechange", pausing);
        file = mine.stop(seconds, step, () => off).then((blob) => ({ blob, ending: ways[way].ending, seconds, ...(cut ? { cut } : {}) }));
      }
      return file;
    },
    /** Nobody wants it. */
    drop() {
      off = over = true;
      lens.on = false;
      ctx.removeEventListener("statechange", pausing);
      if (!file) mine.drop();
      file?.catch(() => {});
    },
  };
}
export type Film = Awaited<ReturnType<typeof film>>;

/** The browser does all of it. */
async function byRecorder(sheet: HTMLCanvasElement, type: string, fail: (e: unknown) => void): Promise<Work> {
  const tap: GainNode = output.output.destinationGain,
    sound = ctx.createMediaStreamDestination(),
    picture = sheet.captureStream(60),
    parts: Blob[] = [];
  let bytes = 0;
  const close = () => {
    try {
      tap.disconnect(sound);
    } catch {}
    for (const t of [...picture.getTracks(), ...sound.stream.getTracks()]) t.stop();
  };
  tap.connect(sound);
  try {
    const recorder = new MediaRecorder(new MediaStream([...picture.getVideoTracks(), ...sound.stream.getAudioTracks()]), {
      mimeType: type,
      videoBitsPerSecond: Math.max(sheet.width, sheet.height) > 1300 ? 14e6 : 8e6,
      audioBitsPerSecond: 256e3,
    });
    let stopping = false,
      failed: unknown;
    recorder.ondataavailable = (e) => {
      if (e.data.size) (parts.push(e.data), (bytes += e.data.size));
    };
    const over = new Promise<void>((done) => {
      recorder.onstop = () => {
        close();
        done();
        if (!stopping) fail(failed ?? Error("it stopped by itself"));
      };
    });
    recorder.onerror = (e) => {
      failed = (e as ErrorEvent).error ?? Error("unknown");
      // Most browsers stop by themselves after this, and those that do not are helped.
      if (recorder.state !== "inactive") recorder.stop();
    };
    recorder.start(1000);
    return {
      get bytes() { return bytes; },
      shoot() {},
      still(on) {
        if (on && recorder.state === "recording") recorder.pause();
        if (!on && recorder.state === "paused") recorder.resume();
      },
      async stop() {
        stopping = true;
        if (recorder.state !== "inactive") recorder.stop();
        await over;
        if (!parts.length) throw Error("The film came out empty.");
        return new Blob(parts, { type: type.split(";")[0] });
      },
      drop() {
        stopping = true;
        if (recorder.state !== "inactive") recorder.stop();
        parts.length = 0;
      },
    };
  } catch (e) {
    close();
    throw e;
  }
}
/** The sound of the film, a piece at a time, once all of it is there. */
async function soundOf(h: Heard, began: number, seconds: number, each: (from: number, l: Float32Array, r: Float32Array) => void | Promise<void>, off: () => boolean) {
  const from = Math.round((began - h.start) * h.rate),
    many = Math.max(1, Math.round(seconds * h.rate));
  // The last of it is still on its way from the recorder.
  for (let i = 0; i < 40 && h.tape.frames < from + many; i++) await new Promise((r) => setTimeout(r, 25));
  for (let at = 0; at < many; at += h.rate) {
    if (off()) throw new Stopped();
    const n = Math.min(h.rate, many - at),
      [l, r] = await h.tape.read(from + at, n);
    await each(at, l, r);
  }
  return many;
}
/** The browser encodes, and the file is put together here. Every picture has its time from the clock of the sound. */
async function byCodecs(sheet: HTMLCanvasElement, heard: Heard, began: () => number, fail: (e: unknown) => void): Promise<Work> {
  const how = await encoders(sheet.width, sheet.height);
  if (!how) throw Error("There is no encoder for this.");
  const RATE = 90000,
    chunks: { at: number; data: Uint8Array<ArrayBuffer>[] | Blob; sizes: number[]; keys: boolean[]; times: number[] }[] = [];
  let bytes = 0,
    avcC: Uint8Array<ArrayBuffer> | undefined,
    last = -1,
    key = -9,
    end = 0,
    dead = false,
    warm = false;
  const copyOf = (d: AllowSharedBufferSource) => new Uint8Array(ArrayBuffer.isView(d) ? d.buffer.slice(d.byteOffset, d.byteOffset + d.byteLength) as ArrayBuffer : (d as ArrayBuffer).slice(0));
  const video = new VideoEncoder({
    output(chunk, meta) {
      const d = meta?.decoderConfig?.description;
      if (d && !avcC) avcC = copyOf(d);
      if (!warm) return;
      const data = new Uint8Array(chunk.byteLength),
        time = chunk.timestamp / 1e6 - 1,
        at = Math.floor(time);
      chunk.copyTo(data);
      let now = chunks.at(-1);
      if (!now || now.at !== at) {
        // A second that is over does not have to lie in the memory of the page.
        if (now && Array.isArray(now.data)) now.data = new Blob(now.data);
        chunks.push((now = { at, data: [], sizes: [], keys: [], times: [] }));
      }
      (now.data as Uint8Array<ArrayBuffer>[]).push(data);
      now.sizes.push(data.length);
      now.keys.push(chunk.type === "key");
      now.times.push(time);
      bytes += data.length;
    },
    error(e) {
      dead = true;
      fail(e);
    },
  });
  video.configure(how.video);
  // The first picture can take seconds, so one that nobody sees goes before.
  const one = new VideoFrame(sheet, { timestamp: 0 });
  video.encode(one, { keyFrame: true });
  one.close();
  await video.flush();
  warm = true;
  return {
    get bytes() { return bytes; },
    shoot(t) {
      // Rather a picture less than a queue that grows.
      if (dead || t - last < 1 / 40 || video.encodeQueueSize > 12) return;
      const frame = new VideoFrame(sheet, { timestamp: Math.round(t * 1e6) + 1e6 });
      try {
        video.encode(frame, { keyFrame: t - key >= 2 });
        if (t - key >= 2) key = t;
        last = t;
        end = t;
      } catch (e) {
        dead = true;
        fail(e);
      } finally {
        frame.close();
      }
    },
    async stop(long, step, off) {
      const seconds = dead ? end + 1 / 30 : Math.max(end + 1 / 30, long);
      if (!dead) await video.flush().catch(() => {});
      if (video.state !== "closed") video.close();
      if (!chunks.length || !avcC) throw Error("The film came out empty.");
      const times = chunks.flatMap((k) => k.times).map((t) => Math.round(t * RATE)),
        // The first picture is there from the beginning.
        until = times.map((_, i) => (i + 1 < times.length ? times[i + 1] : Math.max(times[i] + RATE / 30, Math.round(seconds * RATE))) - (i ? times[i] : 0));
      let k = 0;
      const pictures: Chunk[] = chunks.map((ch) => ({ data: ch.data instanceof Blob ? ch.data : new Blob(ch.data), sizes: ch.sizes, keys: ch.keys, long: ch.sizes.map(() => until[k++]) }));
      const { sound } = how,
        tones: Chunk[] = [];
      let config: Uint8Array<ArrayBuffer> | undefined,
        wrong: unknown;
      const FRAME = sound.kind === "aac" ? 1024 : 960;
      let group: { data: Uint8Array<ArrayBuffer>[]; sizes: number[] } = { data: [], sizes: [] };
      const close = () => {
        if (group.sizes.length) tones.push({ data: new Blob(group.data), sizes: group.sizes, long: group.sizes.map(() => FRAME) });
        group = { data: [], sizes: [] };
      };
      const rate = sound.kind === "opus" ? 48000 : heard.rate;
      const coder = new AudioEncoder({
        output(chunk, meta) {
          const d = meta?.decoderConfig?.description;
          if (d && !config) config = sound.kind === "aac" ? bare(copyOf(d)) : copyOf(d);
          const data = new Uint8Array(chunk.byteLength);
          chunk.copyTo(data);
          group.data.push(data);
          group.sizes.push(data.length);
          if (group.sizes.length >= 47) close();
        },
        error: (e) => (wrong = e),
      });
      coder.configure({ codec: sound.codec, sampleRate: heard.rate, numberOfChannels: 2, bitrate: sound.bitrate });
      const many = Math.round(seconds * heard.rate);
      try {
        await soundOf(heard, began(), seconds, async (from, l, r) => {
          if (wrong) throw wrong;
          const both = new Float32Array(l.length * 2);
          both.set(l);
          both.set(r, l.length);
          const data = new AudioData({ format: "f32-planar", sampleRate: heard.rate, numberOfFrames: l.length, numberOfChannels: 2, timestamp: Math.round((from / heard.rate) * 1e6), data: both });
          coder.encode(data);
          data.close();
          while (coder.encodeQueueSize > 4 && !wrong) await new Promise((r) => setTimeout(r, 2));
          step(Math.min(1, (from + l.length) / many));
        }, off);
        await coder.flush();
        close();
      } catch (e) {
        if (e instanceof Stopped) throw e;
        wrong = e;
      } finally {
        if (coder.state !== "closed") coder.close();
      }
      const picture = { kind: "video" as const, rate: RATE, width: sheet.width, height: sheet.height, avcC, chunks: pictures };
      if (wrong || !tones.length || (sound.kind === "aac" && !config)) throw Error("The sound of the film could not be encoded.");
      return mp4([
        picture,
        sound.kind === "aac"
          ? { kind: "aac", rate, channels: 2, config: config!, bitrate: sound.bitrate, chunks: tones, skip: lead(tones.reduce((n, t) => n + t.sizes.length, 0) * FRAME - many) }
          : { kind: "opus", rate, channels: 2, preSkip: config && config.length > 11 ? config[10] | (config[11] << 8) : 312, chunks: tones },
      ]);
    },
    drop() {
      dead = true;
      if (video.state !== "closed") video.close();
      chunks.length = 0;
    },
  };
}
/** What an encoder puts before the sound to get going. What is over at the end tells which one it is. */
const lead = (over: number) => (over >= 2112 ? 2112 : over >= 1024 ? 1024 : 0);
/** The last way out: pictures one by one, and the sound beside them. */
async function byFrames(sheet: HTMLCanvasElement, heard: Heard, began: () => number, fail: (e: unknown) => void): Promise<Work> {
  const RATE = 24,
    /** Which picture is shown from here on. A slow computer leaves some out, and the last one stays. */
    list: { k: number; blob: Blob }[] = [];
  let bytes = 0,
    busy = 0,
    last = -1;
  return {
    get bytes() { return bytes; },
    shoot(t) {
      const k = Math.floor(t * RATE);
      if (k <= last || busy > 3) return;
      last = k;
      busy++;
      try {
        sheet.toBlob(
          (blob) => {
            busy--;
            if (!blob) return fail(Error("a picture could not be saved"));
            list.push({ k, blob });
            bytes += blob.size;
          },
          "image/jpeg",
          0.85,
        );
      } catch (e) {
        fail(e);
      }
    },
    async stop(seconds, step, off) {
      const many = Math.max(1, Math.ceil(seconds * RATE));
      for (let i = 0; i < 80 && busy; i++) await new Promise((r) => setTimeout(r, 25));
      if (!list.length) throw Error("The film came out empty.");
      list.sort((a, b) => a.k - b.k);
      const out: Blob[] = [];
      let failed: Error | undefined,
        loose: Uint8Array<ArrayBuffer>[] = [],
        size = 0;
      const zip = new Zip((e, data, end) => {
        if (e) return void (failed = e);
        loose.push(data as Uint8Array<ArrayBuffer>);
        size += data.length;
        if (size > 8e6 || end) (out.push(new Blob(loose)), (loose = []), (size = 0));
      });
      const add = (name: string) => {
        const f = new ZipPassThrough(name);
        zip.add(f);
        return f;
      };
      add("Read me.txt").push(
        new TextEncoder().encode(`The pictures are numbered, ${RATE} of them for every second. Sound.wav begins with the first.
Open the first picture as an image sequence in a film program, at ${RATE} pictures a second, and put the sound at zero.
With ffmpeg:
ffmpeg -framerate ${RATE} -i "Pictures/%05d.jpg" -i Sound.wav -c:v libx264 -pix_fmt yuv420p -c:a aac -b:a 256k film.mp4
`), true);
      const frames = Math.round(seconds * heard.rate),
        wav = add("Sound.wav");
      wav.push(new Uint8Array(head(heard.rate, frames, 16)), false);
      await soundOf(heard, began(), seconds, (from, l, r) => {
        wav.push(new Uint8Array(body([l, r], 16)), from + l.length >= frames);
        step((0.4 * from) / frames);
      }, off);
      for (let k = 0, i = 0; k < many; k++) {
        while (list[i + 1] && list[i + 1].k <= k) i++;
        add(`Pictures/${String(k + 1).padStart(5, "0")}.jpg`).push(new Uint8Array(await list[i].blob.arrayBuffer()), true);
        if (off()) throw new Stopped();
        if (failed) throw failed;
        if (k % 24 === 0) (step(0.4 + (0.6 * k) / many), await new Promise((r) => setTimeout(r)));
      }
      zip.end();
      return new Blob(out, { type: "application/zip" });
    },
    drop() {
      list.length = 0;
    },
  };
}
