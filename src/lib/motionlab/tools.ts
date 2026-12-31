// What can be taken in the hand, in the order it is needed: first what looks and plays, then
// what is drawn, what moves, what steers it, what grows, and what counts.
import { BrickWall, CircleDot, Clock, Grid3x3, Hand, Magnet, MousePointer2, MoveUpRight, Radio, Scan, Sigma, Spline, Split, Sprout, StickyNote, Waves, Wind } from "lucide-svelte";
import type { Kind } from "./machine";

export type Tool = "pick" | "bend" | "path" | "wall" | "body" | "emitter" | "zone" | "field" | "pendulum" | "spring" | "cells" | "plant" | "switch" | "note" | "hand" | "clock" | "memory" | "signal";
export type About = { id: Tool; label: string; says: string; key: string; icon: typeof Hand; /** What it makes, and so its colour. */ kind?: Kind };
export const toolbox: { name: string; tools: About[] }[] = [
  { name: "Look and play", tools: [
    { id: "pick", label: "Choose", key: "v", says: "Tap something to choose it. Drag it to move it. Drag beside it to move the surface.", icon: MousePointer2 },
    { id: "hand", label: "Play it", key: "h", says: "Play the machine by hand: throw a dot, prune a plant, write a cell. Nothing you do here changes the design.", icon: Hand },
  ] },
  { name: "Draw", tools: [
    { id: "path", label: "Path", key: "p", says: "Draw a line or a loop. Or tap from place to place, and tap the last place again.", icon: Spline, kind: "path" },
    { id: "wall", label: "Wall", key: "w", says: "Draw something that dots bounce off.", icon: BrickWall, kind: "path" },
    { id: "zone", label: "Zone", key: "z", says: "Tap, or drag out a place that knows who is in it.", icon: Scan, kind: "zone" },
    { id: "note", label: "Words", key: "t", says: "Tap where the words are to stand.", icon: StickyNote, kind: "note" },
  ] },
  { name: "Set moving", tools: [
    { id: "body", label: "Dot", key: "d", says: "Tap a path to put a dot on it, or an empty place to let one go. Drag to throw it.", icon: CircleDot, kind: "body" },
    { id: "emitter", label: "Emitter", key: "e", says: "Tap, or drag the way it sends dots.", icon: MoveUpRight, kind: "emitter" },
    { id: "pendulum", label: "Pendulum", key: "u", says: "Tap where it hangs, or drag from there to the weight.", icon: Waves, kind: "joint" },
    { id: "spring", label: "Spring", key: "s", says: "Tap a dot, then another dot or an empty place.", icon: Wind, kind: "joint" },
  ] },
  { name: "Steer", tools: [
    { id: "field", label: "Field", key: "f", says: "Tap for a force everywhere, or drag out how far it is felt.", icon: Magnet, kind: "field" },
    { id: "switch", label: "Switch", key: "x", says: "Tap a path where it leads over to another one.", icon: Split, kind: "switch" },
  ] },
  { name: "Grow", tools: [
    { id: "cells", label: "Cells", key: "c", says: "Tap, or drag out a field of cells.", icon: Grid3x3, kind: "cells" },
    { id: "plant", label: "Plant", key: "g", says: "Tap where the seed is.", icon: Sprout, kind: "plant" },
  ] },
  { name: "Count and tell", tools: [
    { id: "clock", label: "Clock", key: "k", says: "Something that ticks in a time of its own.", icon: Clock, kind: "clock" },
    { id: "memory", label: "Memory", key: "m", says: "A number that rules write and read.", icon: Sigma, kind: "memory" },
    { id: "signal", label: "Signal", key: "i", says: "A name that rules send and listen for, or a way in from the patch.", icon: Radio, kind: "signal" },
  ] },
];
export const tools = toolbox.flatMap((g) => g.tools);
/** The sign that a thing has in lists, the same as on the tool that made it. */
export const signOf = (kind: Kind) => tools.find((t) => t.kind === kind)!.icon;
