// What the timeline and the patch know of each other. The patch owns the music and its
// undo steps. The timeline only asks it for changes, wherever it is shown.
import type { Patch } from "../patch/graph";
import type { Thread } from "../weave";
import type { Part, Position } from "../arrangement";

export type Hold = {
  graph: Patch;
  /** The code has been edited by hand, so there is no patch to arrange. */
  detached: boolean;
  begin: () => void;
  end: () => void;
  /** One step that can be undone. */
  edit: (next: Patch) => void;
  /** The same without a step of its own, between `begin` and `end`. */
  show: (next: Patch) => void;
  /** Something that somebody else has done. It is no step of one's own: undo goes past it, and what
   *  was before keeps it. With `at` it is heard from that time of the clock on, and the patch before it until then. */
  outside: (change: (p: Patch) => Patch, at?: number) => void;
  /** One step that can be undone, to this patch, though nothing is changed now. */
  settle: (before: Patch) => void;
  /** Something strikes a picture. */
  strike: (node: string, port: string, force?: number) => void;
  undo: () => void;
  redo: () => void;
  undoable: boolean;
  redoable: boolean;
  /** The module or group in the patch is brought into sight. */
  reveal: (id: string) => void;
  /** What a value is now, 0 to 1. */
  actual: (node: string, key: string) => number | undefined;
  /** Every value that a hand turns goes here while a curve is recorded. */
  hear: (fn: ((to: string, v: number) => void) | undefined) => void;
  /** Where the open patch is in its own time, and which time in the song it is, or nothing when it does not play. */
  where: () => { at: number; song: number; clip?: string } | undefined;
  /** The name of each channel in the studio's mixer. */
  tracks: { source?: string; channel: string; label: string }[];
  /** Why the pictures of a source are not ready, if they are not. */
  lacks: (p: Patch) => string[];
  name: string;
  bpm: number;
  /** The studio's own mixer, by track. */
  mix: Record<string, { mute: boolean; solo: boolean; volume: number }>;
};
/** The transport, as the studio has it. */
export type Trip = {
  go: (from: number, loop: Part | null, says: string) => boolean;
  release: () => void;
  /** The next Play has one bar before this place. */
  lead: (from: number) => boolean;
  play: () => void;
  /** How many bars there are, if it is arranged. */
  long: () => number;
  readonly move: Position;
  readonly queued: string;
  readonly busy: boolean;
  /** Everything as it plays in the song, before any jump. */
  source: () => any;
  /** The projects in the library that hold a patch. */
  library: () => { id: string; name: string; bpm: number; patch: Patch }[];
};
/** The pictures of a patch in a song, painted together with those of the others. */
export type Layer = { threads: Thread[]; out: string; k: number; order: number; playing: boolean; lively: boolean; look: string; screen?: Record<string, any>; ink?: string; paper?: string; led?: boolean; strike: number };
export const layers = new Map<string, Layer>();
/** What the timeline looks like, the same in the drawer and in full. */
export type Seat = { left: number; zoom: number; top: number; picked: string[] };
export const desk = $state({
  project: "",
  open: false,
  tall: 300,
  /** "song", "patch", or the id of a clip in the song. */
  scope: "patch",
  seats: {} as Record<string, Seat>,
  snap: 1,
  follow: true,
  many: false,
  /** Rows that are unfolded, and curves that are shown. */
  folded: {} as Record<string, boolean>,
  focus: "",
  /** The curves that hands write to now. */
  writing: "",
  /** Heard alone: what was solo before. */
  alone: undefined as undefined | { id: string; solo: Record<string, boolean>; loop: Part | null },
  /** The place where Play from here begins, in the time of the song. */
  cursor: 0,
  /** What was copied: clips by lane, counted from the first. */
  copied: undefined as undefined | { of: string; clip: any }[],
});
/** Another project is opened: the view begins from its beginning. Whoever comes first does it, the view or a button that leads there. */
export function seated(project: string, inSong: boolean) {
  if (desk.project === project) return;
  Object.assign(desk, { project, scope: inSong ? "song" : "patch", seats: {}, folded: {}, focus: "", writing: "", alone: undefined, cursor: 0 });
}
