import * as S from "@strudel/web";
import { discover, route } from "./tracks";
// Music, not a ringtone: it sounds on a tablet that is set to silent.
const session = (globalThis.navigator as any)?.audioSession;
if (session) session.type = "playback";
export const ctx: AudioContext = new AudioContext();
// A fixed stereo destination can report zero configurable channels in WebKit.
function ensureStereo() {
  if (ctx.destination.maxChannelCount === 0)
    Object.defineProperties(ctx.destination, {
      maxChannelCount: { value: 2 },
      channelCount: { writable: true, value: 2 },
    });
}
export function reset() {
  ensureStereo();
  output.reset();
}
export let output: any;
export let repl: any;
let voices: Promise<unknown> | undefined;
/** Some synths and effects are loaded apart. The first note waits for them. */
export const tuned = () =>
  (voices ??= Promise.race([
    // Not every browser has them, and plain http has none.
    (async () => (S as any).loadWorklets())().catch(() => {}),
    new Promise((done) => setTimeout(done, 4000)),
  ]));
export async function init(report: (s: string) => void) {
  repl = await S.initStrudel({
    audioContext: ctx,
    beforeEval: discover,
    editPattern: route,
    onSchedule: async (h: any, t: number, cps: number) => {
      try {
        await S.webaudioOutput(h, t, cps);
      } catch (e) {
        report(String(e));
      }
    },
  });
  ensureStereo();
  output = S.getSuperdoughAudioController();
  tuned();
}
