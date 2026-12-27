// Where a panel and a room meet the patch. The patch fills this in while it is
// open, and it says what they want to know of it.
import type { Pose } from "../world/engine";
export const link = {
  /** Where a value stands this moment, 0 to 1, whoever moves it. */
  actual: (_node: string, _key: string): number | undefined => undefined,
  /** What an instrument plays around this time, in cycles since the start: the notes that are really heard. */
  events: (_node: string, _cycle: number): { s: number; e: number; v: any }[] => [],
  /** How strong each pitch is in the channel of an instrument, from low to high. */
  bands: (_node: string): Float32Array | undefined => undefined,
  /** Where a thing in a World is. */
  pose: (_world: string, _thing: string): Pose | undefined => undefined,
  /** The picture modules that somebody looks at, though the patch is out of sight. */
  faces: [] as string[],
  /** The things in Worlds that somebody follows. */
  things: [] as { world: string; thing: string }[],
  /** The module that the patch should show when it is seen next. */
  look: undefined as string | undefined,
  /** Somebody waits to be shown a value. The next one that is turned is the one. */
  shown: undefined as ((to: string) => void) | undefined,
};
