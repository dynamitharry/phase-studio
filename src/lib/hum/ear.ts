// The microphone. It is only turned on by a press, its light goes out with the
// last note, and what it hears is never kept as it is and never sent anywhere.
import { ctx } from "../engine";

/** Seconds that somebody can go on. */
export const LONGEST = 90;
const processor = `
class Ear extends AudioWorkletProcessor{
 constructor(){super();this.s=0;this.b=new Float32Array(1024);this.r=new Float32Array(1024);this.n=0;this.on=true;this.port.onmessage=()=>{this.on=false}}
 process([input]){
 if(!this.s){this.s=1;this.port.postMessage({at:currentTime})}
 if(!this.on){this.port.postMessage({right:this.r.slice(0,this.n)});this.port.postMessage(this.b.slice(0,this.n));this.port.postMessage(null);return false}
 const c=input&&input[0],d=input&&input[1]||c
 for(let i=0;i<128;i++){this.r[this.n]=d?d[i]:0;this.b[this.n++]=c?c[i]:0
 if(this.n===1024){this.port.postMessage({right:this.r.slice()});this.port.postMessage(this.b.slice());this.n=0}}
 return true}
}
registerProcessor('phase-ear',Ear)`;
let installed: Promise<void> | undefined;
const install = () =>
  (installed ??= (async () => {
    const url = URL.createObjectURL(new Blob([processor], { type: "text/javascript" }));
    try {
      await ctx.audioWorklet.addModule(url);
    } catch (e) {
      installed = undefined;
      throw e;
    } finally {
      URL.revokeObjectURL(url);
    }
  })());
/** Everything there is, one piece after the other. */
function growing() {
  let data = new Float32Array(1 << 17),
    many = 0;
  return {
    add(piece: Float32Array) {
      if (many + piece.length > data.length) {
        const more = new Float32Array(data.length * 2);
        more.set(data), (data = more);
      }
      data.set(piece, many);
      many += piece.length;
    },
    get many() { return many; },
    /** The newest of it. */
    last: (n: number) => data.subarray(Math.max(0, many - n), many),
    all: () => data.slice(0, many),
  };
}
export type Ear = Awaited<ReturnType<typeof listen>>;
/** What a browser can say when there is no microphone, in words. */
const why = (e: unknown) => {
  const name = (e as Error)?.name;
  return name === "NotAllowedError" || name === "SecurityError" ? "The browser was not allowed to use the microphone. Allow it beside the address of this page, and press again."
    : name === "NotFoundError" || name === "OverconstrainedError" ? "No microphone was found."
    : name === "NotReadableError" ? "The microphone is used by another program."
    : "The microphone could not be started.";
};
/** `over` is called when it stops by itself. */
export async function listen(over: () => void, { longest = LONGEST, echo = false, screen = false }: { longest?: number; /** The song comes out of a loudspeaker, and is taken out of what is heard. */ echo?: boolean; /** What another tab or the computer plays, in two channels, in the place of the microphone. */ screen?: boolean } = {}) {
  if (!navigator.mediaDevices?.[screen ? "getDisplayMedia" : "getUserMedia"] || !ctx.audioWorklet) throw Error(screen ? "This browser cannot record what other tabs play. Chrome and Edge on a computer can." : "This browser gives no access to a microphone here. Use a recording instead.");
  // A tablet that only plays has to be told that it listens too.
  const session = (navigator as any).audioSession,
    was = session?.type;
  const back = () => { if (session) session.type = was; };
  if (session && !screen) session.type = "play-and-record";
  let stream: MediaStream;
  // Woken in the press itself. After the question Safari no longer counts it as one.
  void ctx.resume();
  try {
    // What makes a telephone call clear takes the tune out of a voice.
    if (screen) {
      // The picture has to be asked for, and is never looked at.
      const plain = { echoCancellation: false, noiseSuppression: false, autoGainControl: false };
      stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: { ...plain, restrictOwnAudio: true }, systemAudio: "include", selfBrowserSurface: "exclude" } as any);
    } else stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: echo, noiseSuppression: false, autoGainControl: false, channelCount: 1 }, video: false });
  } catch (e) {
    back();
    throw Error(!screen ? why(e) : (e as Error)?.name === "NotAllowedError" ? "Nothing was shared. Press again, and choose a tab." : "What the computer plays could not be recorded.");
  }
  const shut = () => (stream.getTracks().forEach((t) => t.stop()), back());
  if (!stream.getAudioTracks().length) {
    shut();
    throw Error("No sound came along. Choose a tab, and leave the switch for its sound on.");
  }
  try {
    await ctx.resume();
    await install();
  } catch {
    shut();
    throw Error("The microphone could not be started.");
  }
  const sound = growing(),
    right = screen ? growing() : undefined,
    source = ctx.createMediaStreamSource(stream),
    node = new AudioWorkletNode(ctx, "phase-ear", { numberOfInputs: 1, numberOfOutputs: 0, channelCount: screen ? 2 : 1, channelCountMode: "explicit" });
  let start = ctx.currentTime;
  let done: ((x: Float32Array) => void) | undefined,
    monitor = false,
    closed = false;
  const whole = new Promise<Float32Array>((r) => (done = r));
  const finish = () => {
    if (!done) return;
    source.disconnect();
    node.port.close();
    shut();
    done(sound.all());
    done = undefined;
  };
  node.port.onmessage = ({ data }) => {
    if (data === null) return finish();
    if (!(data instanceof Float32Array)) return void (data.right ? right?.add(data.right) : (start = data.at));
    sound.add(data);
    if (!closed && sound.many / ctx.sampleRate >= longest) over();
  };
  stream.getAudioTracks()[0].addEventListener("ended", () => !closed && over());
  source.connect(node);
  return {
    rate: ctx.sampleRate,
    /** When the first of it was heard, by the clock of the sound. */
    get start() { return start; },
    /** How late the microphone says that it is. */
    late: Number((stream.getAudioTracks()[0].getSettings() as any).latency) || 0.01,
    /** Let whoever sings hear it. */
    hear(on: boolean) { on ? source.connect(ctx.destination) : monitor && source.disconnect(ctx.destination); monitor = on; },
    get seconds() { return sound.many / ctx.sampleRate; },
    last: sound.last,
    all: sound.all,
    /** The other channel, if there are two. */
    right: () => right?.all(),
    /** Turn it off, and get all that was heard. */
    stop(): Promise<Float32Array> {
      if (!closed) {
        closed = true;
        node.port.postMessage(0);
        // A browser that has fallen asleep does not answer.
        setTimeout(finish, 400);
      }
      return whole;
    },
  };
}
/** A recording from a file, in one channel and no longer than there is use for. */
export async function fromFile(file: File): Promise<{ sound: Float32Array; rate: number }> {
  if (file.size > 60e6) throw Error(`${file.name} is larger than 60 MB. Cut out the part with the tune first.`);
  let b: AudioBuffer;
  try {
    b = await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw Error(`${file.name} is not a sound this browser can read.`);
  }
  const many = Math.min(b.length, LONGEST * b.sampleRate),
    sound = new Float32Array(many);
  for (let c = 0; c < b.numberOfChannels; c++) {
    const x = b.getChannelData(c);
    for (let i = 0; i < many; i++) sound[i] += x[i] / b.numberOfChannels;
  }
  return { sound, rate: b.sampleRate };
}
