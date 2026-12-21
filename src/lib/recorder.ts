import { ctx, output } from "./engine";
// Stereo PCM, 16-bit little endian. Keep only the current take in memory.
export function wav(parts: ArrayBuffer[], rate: number) {
  const length = parts.reduce((s, p) => s + p.byteLength, 0);
  const header = new ArrayBuffer(44),
    view = new DataView(header);
  const str = (i: number, s: string) =>
    new Uint8Array(header, i, s.length).set(new TextEncoder().encode(s));
  str(0, "RIFF");
  view.setUint32(4, length + 36, true);
  str(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  str(36, "data");
  view.setUint32(40, length, true);
  return new Blob([header, ...parts], { type: "audio/wav" });
}
export const processor = `
class Capture extends AudioWorkletProcessor{
 constructor(){super();this.buf=new Int16Array(8192);this.n=0;this.done=false
 this.port.onmessage=()=>{this.done=true;this.flush();this.port.postMessage(null)}}
 flush(){if(!this.n)return;const data=this.buf.slice(0,this.n).buffer;this.port.postMessage(data,[data]);this.n=0}
 process(inputs){
 if(this.done)return false
 const [l,r=l]=inputs[0]
 if(l)for(let i=0;i<l.length;i++){
 this.buf[this.n++]=Math.max(-1,Math.min(1,l[i]))*32767
 this.buf[this.n++]=Math.max(-1,Math.min(1,r[i]))*32767
 if(this.n===this.buf.length)this.flush()
 }
 return true
 }
}
registerProcessor('phase-capture',Capture)`;
let installed = false;
export async function record(limit: () => void) {
  await ctx.resume();
  if (!ctx.audioWorklet)
    throw Error("Recording requires AudioWorklet on HTTPS.");
  if (!installed) {
    const url = URL.createObjectURL(
      new Blob([processor], { type: "text/javascript" }),
    );
    try {
      await ctx.audioWorklet.addModule(url);
      installed = true;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const input: GainNode = output.output.destinationGain;
  const tap = new AudioWorkletNode(ctx, "phase-capture", {
    channelCount: 2,
    channelCountMode: "explicit",
  });
  const parts: ArrayBuffer[] = [];
  let finish: (value: Blob) => void,
    seconds = 0,
    ended = false;
  const file = new Promise<Blob>((r) => (finish = r));
  tap.port.onmessage = (e) => {
    if (e.data === null) {
      tap.disconnect();
      tap.port.close();
      finish(wav(parts, ctx.sampleRate));
      return;
    }
    parts.push(e.data);
    seconds += e.data.byteLength / 4 / ctx.sampleRate;
    if (seconds >= 600 && !ended) limit();
  };
  input.connect(tap);
  tap.connect(ctx.destination);
  return {
    get seconds() {
      return seconds;
    },
    stop() {
      if (!ended) {
        ended = true;
        input.disconnect(tap);
        tap.port.postMessage("stop");
      }
      return file;
    },
  };
}
