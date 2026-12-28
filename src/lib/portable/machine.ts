// What a machine asks of the place it stands in. The same in Patch, on a panel,
// in Player and on a desk.
import type { Hands } from "../panel/hands";
import type { Group, Patch, Values } from "../patch/graph";
import type { Case } from "./case";
import { BLEED } from "./material";
import type { Dial } from "./portable";
import type { Port } from "./ports";

export type MachineProps = {
  p: Patch;
  g: Group;
  hands: Hands;
  /** The knobs of a case that comes with Phase. One that is designed finds its own. */
  dials?: Dial[];
  /** Turn one knob in the patch to a place from 0 to 1. */
  turn: (d: Dial, u: number) => void;
  /** Where a knob really is, whoever moves it. */
  at?: (d: Dial) => number;
  says: (d: Dial, u: number) => string;
  /** Whether it can be turned here. On a panel some cannot while a note sounds. */
  can?: (d: Dial) => boolean;
  begin?: () => void;
  end?: () => void;
  /** Cycles since the song began, or less than zero while nothing plays. */
  time: () => number;
  /** How strong it is now, 0 to 1. */
  loud: () => number;
  /** Change the steps of a module. Without it they are only shown. */
  write?: (values: Values, node?: string) => void;
  addSteps?: () => void;
  /** Somebody pressed a socket. */
  socket?: (port: Port) => void;
  quiet?: boolean;
  /** The keys of the computer play it. */
  typing?: boolean;
  still?: boolean;
};

/** What the pin holds. A ready-made case leaves it to the panel that takes its place, so that nothing stops sounding. */
export type Kept = { own: string; shift: number; runs: number; down: Map<string, { note: number; row: number }>; taken?: boolean };

/** A machine whose case somebody has designed. */
export type BuiltProps = MachineProps & {
  look: Case;
  kept?: () => Kept | undefined;
  /** The page that is seen. */
  page?: string;
  /** Someone wants another page. Without it the machine turns the page itself. */
  paged?: (id: string) => void;
};
/** How large a case is drawn in a place, with room for its shadow. */
export const fitted = (c: Pick<Case, "w" | "h">, wide: number, tall: number, most = 1.6) => Math.max(0.05, Math.min(wide / (c.w + 2 * BLEED), tall / (c.h + 2 * BLEED), most));

/** What goes on in a machine right now, for its screens. */
export type Now = {
  /** Milliseconds, and where the song is in bars. Below zero nothing plays. */
  now: number;
  song: number;
  /** How strong it has been lately, the newest last. */
  loud: number[];
  trail: { at: number; note: number; force: number }[];
  held: { note: number; row: number; drums: boolean }[];
  /** A note of the song is sounding. */
  rings: boolean;
  bands?: Float32Array;
  /** The knob that is being turned. */
  told?: { label: string; text: string; u: number };
  /** Where the controls stand, by the id of the part. */
  at: (id: string) => number;
  writing: boolean;
  cursor: number;
};
/** A note as a number, however Strudel has written it. */
export function noteOf(v: any): number | undefined {
  const n = v?.note ?? (typeof v === "string" || typeof v === "number" ? v : undefined);
  if (typeof n === "number") return n;
  const m = /^([a-g])([#bs]*)(-?\d+)?$/i.exec(String(n ?? ""));
  if (!m) return;
  const up = [...m[2]].reduce((k, c) => k + (c === "b" ? -1 : 1), 0);
  return { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1].toLowerCase()]! + up + 12 * (Number(m[3] ?? 3) + 1);
}
