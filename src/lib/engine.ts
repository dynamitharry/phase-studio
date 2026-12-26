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
const faders = new WeakMap<object, GainNode>(),
  exits = new WeakMap<GainNode, GainNode>();
/** The volume of one orbit. It has a node of its own, since Strudel moves the
 *  orbit's own gain when something ducks it. */
export function fader(orbit: number): GainNode {
  const o = output.getOrbit(orbit, [0, 1]);
  let node = faders.get(o);
  if (!node) {
    node = new GainNode(ctx, { channelCount: 2, channelCountMode: "explicit" });
    o.output.disconnect();
    o.output.connect(node);
    const out = new GainNode(ctx, { channelCount: 2, channelCountMode: "explicit" });
    node.connect(out);
    output.output.connectToDestination(out, [0, 1]);
    exits.set(node, out);
    faders.set(o, node);
  }
  return node;
}
/** Where one orbit leaves for the whole mix. A room can take the sound another way. */
export const exit = (orbit: number): GainNode => exits.get(fader(orbit))!;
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
