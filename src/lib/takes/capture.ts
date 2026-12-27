// Records the whole mix and every track by itself, at the same time.
//
// One recorder hears everything, so all of it begins with the same sample and is
// equally long. Nothing has to be moved into place afterwards.
import { ctx, dry, exit, fader, output, ways } from "../engine";
import { tape, type Tape } from "./wav";

/** So many tracks can have a file of their own. What is over is in the last file. */
export const LANES = 24;
const MASTER = 0,
  ROOM = 1,
  WET = 2,
  DRY = WET + LANES,
  /** Frames in one stretch of sound. */
  LONG = 8192;
export const TAKE_LIMIT = 600;
/** How much sound may lie in the browser. */
const most = () => (navigator.maxTouchPoints > 1 || (navigator.hardwareConcurrency || 8) <= 4 ? 5e8 : 1.5e9);

// The volume of the whole mix comes after the tracks, so it is turned here too.
// Sound is kept as whole numbers with the loudest place of each stretch beside
// them, so a track can be far too loud and nothing of it is lost.
export const processor = `
class Take extends AudioWorkletProcessor{
 static get parameterDescriptors(){return [{name:'loud',defaultValue:1,minValue:0,maxValue:4,automationRate:'a-rate'}]}
 constructor(o){super();const n=(o&&o.processorOptions&&o.processorOptions.many)||1;this.on=false;this.done=false;this.from=Infinity
 this.lanes=Array.from({length:n},(_,i)=>({l:new Float32Array(${LONG}),r:new Float32Array(${LONG}),n:0,peak:0,mono:true,full:${LONG}-(i%60)*128}))
 this.port.onmessage=e=>{if(e.data==='stop'){this.done=true;this.lanes.forEach((_,i)=>this.flush(i));this.port.postMessage(null)}else this.from=e.data}}
 flush(i){const a=this.lanes[i],n=a.n;if(!n)return
 const m={lane:i,frames:n,peak:a.peak,mono:a.mono};let give=[]
 if(a.peak>1e-6){const k=32767/a.peak,d=new Int16Array(a.mono?n:n*2)
 if(a.mono)for(let j=0;j<n;j++)d[j]=Math.round(a.l[j]*k)
 else for(let j=0;j<n;j++){d[j*2]=Math.round(a.l[j]*k);d[j*2+1]=Math.round(a.r[j]*k)}
 m.data=d.buffer;give=[m.data]}else m.peak=0
 this.port.postMessage(m,give);a.n=0;a.peak=0;a.mono=true;a.full=${LONG}}
 process(inputs,_,params){
 if(this.done)return false
 if(!this.on){if(currentFrame<this.from)return true;this.on=true;this.port.postMessage({began:currentFrame})}
 const loud=params.loud
 for(let i=0;i<this.lanes.length;i++){
 const a=this.lanes[i],[l,r=l]=inputs[i],at=a.n
 if(l){let peak=a.peak
 for(let j=0;j<128;j++){const g=i&&i<${DRY}?(loud.length>1?loud[j]:loud[0]):1,x=l[j]*g,y=r[j]*g
 a.l[at+j]=x;a.r[at+j]=y
 const u=x<0?-x:x,v=y<0?-y:y
 if(u>peak)peak=u
 if(v>peak)peak=v
 if(x!==y)a.mono=false}
 a.peak=peak}
 else{a.l.fill(0,at,at+128);a.r.fill(0,at,at+128)}
 a.n+=128
 if(a.n>=a.full)this.flush(i)}
 return true}
}
registerProcessor('phase-take',Take)`;
let installed = false;

/** What was recorded. The tapes stay in the browser until the page is closed. */
export type Recorded = {
  rate: number;
  frames: number;
  master: Tape;
  /** What came back from the room that all tracks share. */
  room?: Tape;
  tracks: { name: string; wet: Tape; dry: Tape }[];
  /** Tracks that there was no place for. */
  over: string[];
};
type Named = { name: string; orbit: number };
export type Capture = Awaited<ReturnType<typeof capture>>;
/** `ended` is called when there is no room for more. */
export async function capture(sounding: () => Named[], apart: boolean, ended: (why: string) => void, seen: (tracks: Named[]) => void) {
  await ctx.resume();
  if (!ctx.audioWorklet) throw Error("Recording requires AudioWorklet on HTTPS.");
  if (!installed) {
    const url = URL.createObjectURL(new Blob([processor], { type: "text/javascript" }));
    try {
      await ctx.audioWorklet.addModule(url);
      installed = true;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  const many = apart ? DRY + LANES : 1,
    whole: GainNode = output.output.destinationGain,
    node = new AudioWorkletNode(ctx, "phase-take", { numberOfInputs: many, channelCount: 2, channelCountMode: "explicit", parameterData: { loud: whole.gain.value }, processorOptions: { many } }),
    loud = node.parameters.get("loud")!,
    tapes = Array.from({ length: many }, tape),
    names: string[] = [],
    over = new Set<string>(),
    /** Everything that leads here, and to which input. */
    wired = new Map<AudioNode, number>();
  let began: number | undefined,
    over_ = false,
    finish!: (r: Recorded) => void,
    start!: (frame: number) => void;
  const file = new Promise<Recorded>((r) => (finish = r)),
    ready = new Promise<number>((r) => (start = r)),
    limit = most();
  const full = (why: string) => {
    if (over_) return;
    over_ = true;
    ended(why);
  };
  node.port.onmessage = ({ data }) => {
    if (data === null) {
      node.disconnect();
      node.port.close();
      for (const t of tapes) t.settle();
      finish({
        rate: ctx.sampleRate,
        frames: tapes[MASTER].frames,
        master: tapes[MASTER],
        ...(apart && tapes[ROOM].peak ? { room: tapes[ROOM] } : {}),
        tracks: names.map((name, i) => ({ name, wet: tapes[WET + i], dry: tapes[DRY + i] })),
        over: [...over],
      });
      return;
    }
    if (data.began !== undefined) return start((began = data.began));
    try {
      tapes[data.lane].add(data);
    } catch {
      return full("There is no memory left for more. What was recorded is kept.");
    }
    if (data.lane) return;
    if (tapes[MASTER].frames / ctx.sampleRate >= TAKE_LIMIT) full("Ten minutes is as long as a take can be. It is kept.");
    else if (tapes.reduce((n, t) => n + t.bytes, 0) > limit) full("This much sound is as much as fits here. The take is kept.");
  };
  function wire(from: AudioNode, to: number) {
    const was = wired.get(from);
    if (was === to) return;
    if (was !== undefined)
      try {
        from.disconnect(node, 0, was);
      } catch {}
    from.connect(node, 0, to);
    wired.set(from, to);
  }
  /** Whatever sounds now, or is about to, has its own tape. The same name is the same track, whichever scene it is in. */
  function look(tracks: Named[] = sounding()) {
    seen(tracks);
    if (!apart) return;
    for (const t of tracks) {
      let i = names.indexOf(t.name);
      if (i < 0) {
        if (names.length >= LANES) {
          over.add(t.name);
          continue;
        }
        i = names.push(t.name) - 1;
      }
      const from = fader(t.orbit),
        room = ways.strips.get(from);
      wire(dry(t.orbit), DRY + i);
      wire(exit(t.orbit), WET + i);
      if (room) wire(room, WET + i);
    }
    if (ways.room) wire(ways.room, ROOM);
  }
  look();
  whole.connect(node, 0, MASTER);
  node.connect(ctx.destination);
  ways.look = look;
  ways.loud = loud;
  // Everything is connected some time before the first sample is taken.
  node.port.postMessage(Math.ceil((ctx.currentTime + 0.012) * ctx.sampleRate));
  let stopped = false;
  return {
    /** When the first sample was, in the time of the audio. */
    began: ready.then((f) => f / ctx.sampleRate),
    get start() { return began === undefined ? undefined : began / ctx.sampleRate; },
    get seconds() { return tapes[MASTER].frames / ctx.sampleRate; },
    master: tapes[MASTER],
    get bytes() { return tapes.reduce((n, t) => n + t.bytes, 0); },
    stop(): Promise<Recorded> {
      if (!stopped) {
        stopped = over_ = true;
        ways.look = ways.loud = undefined;
        node.port.postMessage("stop");
        file.then(() => {
          for (const [from, to] of wired)
            try {
              from.disconnect(node, 0, to);
            } catch {}
          try {
            whole.disconnect(node);
          } catch {}
        });
      }
      return file;
    },
  };
}
