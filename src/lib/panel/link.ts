// Where a panel and a room meet the patch. The patch fills this in while it is
// open, and it says what they want to know of it.
import type { Pose } from "../world/engine";
import type { Patch } from "../patch/graph";
import type { Piece } from "../motionlab/machine";
import type { Voice } from "../patch/sound/voice";
import type { Landing } from "../world/chimes";
/** A module that passed on what landed, or the chime of the thing itself. */
export type Rung = { node: string; step: number; force: number; pan: number } | { chime: Omit<Landing, "who" | "beat"> & { tone: number } };
export const link = {
  /** Where a value stands this moment, 0 to 1, whoever moves it. */
  actual: (_node: string, _key: string): number | undefined => undefined,
  /** What an instrument plays around this time, in cycles since the start: the notes that are really heard. */
  events: (_node: string, _cycle: number): { s: number; e: number; v: any }[] => [],
  /** How strong each pitch is in the channel of an instrument, from low to high. */
  bands: (_node: string): Float32Array | undefined => undefined,
  /** Where a thing in a World is. */
  pose: (_world: string, _thing: string): Pose | undefined => undefined,
  /** Turn a value that has no slider while it plays, 0 to 1. The patch writes itself anew. */
  turn: (_node: string, _key: string, _u: number): boolean => false,
  /** A new instrument beside the others, and into the mixer. It answers with the module. */
  put: undefined as ((voice: Voice, name: string) => string | undefined) | undefined,
  /** Something landed in a World and was heard. A recording listens to this. */
  fell: undefined as ((fall: Rung, after: number) => void) | undefined,
  /** Let something land that landed before. */
  ring: (_fall: Rung) => false,
  /** What lands now is seen and not heard, since a recording says what lands. */
  led: false,
  /** The picture modules that somebody looks at, though the patch is out of sight. */
  faces: [] as string[],
  /** The things in Worlds that somebody follows. */
  things: [] as { world: string; thing: string }[],
  /** The module that the patch should show when it is seen next. */
  look: undefined as string | undefined,
  /** The page is about to go. What has been done in the patch and is not in the project yet is put there. */
  leaving: undefined as (() => void) | undefined,
  /** Something from the library is held over the patch. Says whether it can be let go there. */
  over: undefined as ((e: PointerEvent | undefined) => boolean) | undefined,
  /** Set it down in the patch, where it was let go or where there is room. */
  take: undefined as ((kind: string, data: any, name: string, e?: PointerEvent) => void) | undefined,
  /** Keep something from the patch or the panel in the library. Answers with the name it got. */
  keep: undefined as ((kind: string, data: any, name: string, shot?: string) => Promise<string | undefined>) | undefined,
  /** The mechanisms that lie in the library, for Motion Lab. */
  pieces: undefined as (() => { id: string; name: string; piece: Piece }[]) | undefined,
  /** Things from the library on their way out: to a package, or to Exchange. */
  send: undefined as ((keys: string[]) => void) | undefined,
  /** Several modules of a patch, to be kept as one thing. A sheet says what goes along first. */
  pack: undefined as ((patch: Patch, ids: string[], name: string) => Promise<string | undefined>) | undefined,
  /** What is chosen in the patch, to be kept. */
  chosen: undefined as (() => { name: string; keep: () => void } | undefined) | undefined,
  /** Show the stage of a world that several play, or put it away. */
  stage: undefined as ((on?: boolean) => void) | undefined,
  /** The same, also when the patch has not been opened. */
  world: undefined as (() => void) | undefined,
  /** Begin one of the examples, as a project of its own. */
  begin: undefined as ((name: string) => unknown) | undefined,
  /** The room that others come to, while it is open, and how it is opened. */
  room: undefined as (() => { link: string; code: string } | undefined) | undefined,
  /** Play, or stand still. */
  play: undefined as (() => void) | undefined,
  ask: undefined as (() => void) | undefined,
  /** Somebody waits to be shown a value. The next one that is turned is the one. */
  shown: undefined as ((to: string) => void) | undefined,
};
