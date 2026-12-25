// Records the picture together with the sound, to a film that can be shared.
import { ctx, output } from "./engine";

const kinds = [
  "video/mp4;codecs=avc1.640028,mp4a.40.2",
  "video/mp4;codecs=avc1.42E01F,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
];
const kind = () => kinds.find((k) => MediaRecorder.isTypeSupported(k));
export const canFilm = () =>
  typeof MediaRecorder !== "undefined" && "captureStream" in HTMLCanvasElement.prototype && !!kind();
/** Five minutes, so that a take fits in memory. */
export const FILM_LIMIT = 300;

/** Pixels the picture on the screen needs while it is filmed. */
export const lens = { on: false };

export async function film(first: HTMLCanvasElement, limit: () => void) {
  await ctx.resume();
  const type = kind();
  if (!type) throw Error("This browser cannot record a film.");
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
  const tap: GainNode = output.output.destinationGain,
    sound = ctx.createMediaStreamDestination(),
    picture = sheet.captureStream(60),
    parts: Blob[] = [];
  const close = () => {
    lens.on = false;
    try {
      tap.disconnect(sound);
    } catch {}
    for (const t of [...picture.getTracks(), ...sound.stream.getTracks()]) t.stop();
  };
  tap.connect(sound);
  try {
    const recorder = new MediaRecorder(new MediaStream([...picture.getVideoTracks(), ...sound.stream.getAudioTracks()]), {
      mimeType: type,
      videoBitsPerSecond: long > 1300 ? 14e6 : 8e6,
      audioBitsPerSecond: 256e3,
    });
    let failed: Error | undefined;
    recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
    const file = new Promise<Blob>((done, fail) => {
      recorder.onerror = (e) => (failed = (e as ErrorEvent).error ?? Error("The film could not be recorded."));
      recorder.onstop = () => {
        close();
        if (failed || !parts.length) fail(failed ?? Error("The film came out empty."));
        else done(new Blob(parts, { type: type.split(";")[0] }));
      };
    });
    // It is handled when somebody stops the film. Until then it is not news.
    file.catch(() => {});
    recorder.start(1000);
    lens.on = true;
    const began = performance.now();
    let over = false;
    return {
      ending: type.includes("mp4") ? "mp4" : "webm",
      get seconds() {
        return (performance.now() - began) / 1000;
      },
      /** One more picture: what is shown, and what is still fading over it. */
      shoot(shown: HTMLCanvasElement | undefined, fading?: HTMLCanvasElement, seen = 0) {
        if (recorder.state === "inactive") {
          if (!over) limit();
          over = true;
          return;
        }
        if (!shown) return;
        c.fillStyle = "#000";
        c.fillRect(0, 0, sheet.width, sheet.height);
        put(shown);
        if (fading) put(fading, seen);
        if (this.seconds >= FILM_LIMIT && !over) {
          over = true;
          limit();
        }
      },
      stop() {
        over = true;
        if (recorder.state !== "inactive") recorder.stop();
        return file;
      },
    };
  } catch (e) {
    close();
    throw e;
  }
}
