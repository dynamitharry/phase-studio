// Where a panel and a room meet the patch. The patch fills this in while it is
// open, and it says what they want to know of it.
import type { Pose } from "../world/engine";
import type { Voice } from "../patch/sound/voice";
import type { Landing } from "../world/chimes";
/** A module that passed on what landed, or the chime of the thing itself. */
export type Rung = { node: string; step: number; force: number; pan: number } | { chime: Omit<Landing, "who" | "beat"> & { tone: number } };
export const link = {
  /** Where a value stands this moment, 0 to 1, whoever moves it. */
  actual: (_node: string, _key: string): number | undefined => undefined,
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
  /** Somebody waits to be shown a value. The next one that is turned is the one. */
  shown: undefined as ((to: string) => void) | undefined,
};
