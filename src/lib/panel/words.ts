// Other names for the same thing. Phase calls a value what it sounds like, and
// somebody who comes from another instrument looks for what they know it as.
import type { Node } from "../patch/graph";

const known: Record<string, string> = {
  "filter/cutoff": "cut cutoff cut-off frequency freq hertz hz filter brightness bright dark muffle",
  "filter/bite": "resonance reso res q peak emphasis",
  "filter/snap": "envelope env amount pluck contour",
  "filter/shape": "type mode lowpass highpass bandpass lpf hpf bpf",
  "synth/wave": "waveform oscillator osc shape saw square sine triangle",
  "synth/fm": "modulation frequency modulation index bell",
  "synth/attack": "fade in soft start envelope adsr",
  "synth/release": "tail fade out ring envelope adsr decay",
  "delay/time": "echo delay tempo division",
  "delay/repeats": "echo delay feedback regeneration",
  "delay/amount": "echo delay wet dry mix send",
  "space/size": "reverb room hall decay length",
  "space/amount": "reverb room hall wet dry mix send",
  "drive/amount": "distortion overdrive saturation gain dirt fuzz",
  "drive/bits": "bitcrush bitcrusher crush lofi resolution",
  "drive/trim": "output gain volume makeup",
  "stereo/place": "pan panning balance left right",
  "stereo/width": "spread wide",
  "chorus/amount": "depth detune mix",
  "chorus/drift": "depth detune",
  "phaser/centre": "frequency center",
  "tremolo/times": "rate speed",
  "bend/from": "pitch glide portamento",
  "bend/wobble": "vibrato depth",
  "pump/push": "sidechain duck compressor depth",
  "pump/back": "sidechain duck release",
  "master/tone": "cut cutoff frequency freq lowpass lpf filter brightness",
  "sampler/ring": "sustain release decay tail",
  "drum/tune": "pitch",
  "drum/length": "decay release",
  "own/speed": "pitch rate",
  "own/start": "offset begin",
  "macro/value": "amount knob control",
  "drums/swing": "shuffle groove",
};
/** What a key is known as, whatever module it is on. */
const any: Record<string, string> = { level: "volume gain loudness amp loud", octave: "pitch range transpose", rate: "speed frequency", depth: "amount", amount: "mix wet", swing: "shuffle groove" };
const cuts: Record<string, string> = { low: "lpf lp lowpass low-pass low pass", high: "hpf hp highpass high-pass high pass", band: "bpf bp bandpass band-pass band pass" };

/** Everything somebody could call this value, beside its own name. */
export const wordsFor = (n: Node, key: string): string =>
  [known[n.type + "/" + key], any[key], n.type === "filter" && key === "cutoff" ? cuts[n.values.shape] : "", n.type === "tone" && /tone|bright|open|cut/i.test(n.values.voice?.macros?.find((m: any) => m.key === key)?.label ?? "") ? "cut cutoff frequency filter" : ""].filter(Boolean).join(" ");
export const asked = (words: string) => words.toLowerCase().split(/\s+/).filter(Boolean);
/** Whether every word is somewhere in it. */
export const meets = (words: string[], text: string) => { const t = text.toLowerCase(); return words.every((w) => t.includes(w)); };
