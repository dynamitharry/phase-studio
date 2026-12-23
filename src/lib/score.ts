import type { EventNote } from "./events";
// What the displays may know about the music itself: the audible tracks and
// the notes around the playhead, including those that are still to come.
export type Voice = { id: string; name: string };
type Score = {
  voices: Voice[];
  notes: EventNote[];
  start: number;
  length: number;
  cps: number;
  playing: boolean;
  code: string; // what is sounding, which note locations refer to
  cycle: () => number;
};
export let score: Score = {
  voices: [],
  notes: [],
  start: 0,
  length: 1,
  cps: 0.5,
  playing: false,
  code: "",
  cycle: () => 0,
};
export function setScore(value: Score) {
  score = value;
}
