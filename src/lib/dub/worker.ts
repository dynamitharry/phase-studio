// A voice of several minutes takes a while, and the music must not wait for it.
import { raised, stretched } from "../sampler/cut";
import { sung } from "./sing";
import type { Key } from "../patch/graph";
export type Job = { kind: "sing"; sides: Float32Array[]; rate: number; key: Key; manner: string } | { kind: "stretch"; sides: Float32Array[]; rate: number; by: number };
onmessage = ({ data }: MessageEvent<Job>) => {
  try {
    const sides = data.kind === "sing" ? sung(data.sides[0], data.rate, data.key, data.manner) : raised(stretched(data.sides, data.rate, data.by));
    postMessage({ sides });
  } catch (e) {
    postMessage({ error: String(e) });
  }
};
