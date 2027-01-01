// The microphone. It is only turned on by a press, its light goes out with the
// last note, and what it hears is never kept as it is and never sent anywhere.
import { ctx } from "../engine";

/** Seconds that somebody can go on. */
export const LONGEST = 90;
const processor = `
class Ear extends AudioWorkletProcessor{
 constructor(){super();this.b=new Float32Array(1024);this.n=0;this.on=true;this.port.onmessage=()=>{this.on=false}}
 process([input]){
 if(!this.on){this.port.postMessage(this.b.slice(0,this.n));this.port.postMessage(null);return false}
 const c=input&&input[0]
 for(let i=0;i<128;i++){this.b[this.n++]=c?c[i]:0
 if(this.n===1024){this.port.postMessage(this.b.slice());this.n=0}}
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
export async function listen(over: () => void) {
  if (!navigator.mediaDevices?.getUserMedia || !ctx.audioWorklet) throw Error("This browser gives no access to a microphone here. Use a recording instead.");
  // A tablet that only plays has to be told that it listens too.
  const session = (navigator as any).audioSession,
    was = session?.type;
  const back = () => { if (session) session.type = was; };
  if (session) session.type = "play-and-record";
  let stream: MediaStream;
  // Woken in the press itself. After the question Safari no longer counts it as one.
  void ctx.resume();
  try {
    // What makes a telephone call clear takes the tune out of a voice.
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }, video: false });
  } catch (e) {
    back();
    throw Error(why(e));
  }
  const shut = () => (stream.getTracks().forEach((t) => t.stop()), back());
  try {
    await ctx.resume();
    await install();
  } catch {
    shut();
    throw Error("The microphone could not be started.");
  }
  const sound = growing(),
    source = ctx.createMediaStreamSource(stream),
    node = new AudioWorkletNode(ctx, "phase-ear", { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" });
  let done: ((x: Float32Array) => void) | undefined,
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
    sound.add(data);
    if (!closed && sound.many / ctx.sampleRate >= LONGEST) over();
  };
  stream.getAudioTracks()[0].addEventListener("ended", () => !closed && over());
  source.connect(node);
  return {
    rate: ctx.sampleRate,
    get seconds() { return sound.many / ctx.sampleRate; },
    last: sound.last,
    all: sound.all,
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
