// Whole looks to begin from. Everything in them can be changed afterwards.
import type { Case } from "./case";
type Dress = Pick<Case, "material" | "shell" | "print" | "light" | "key" | "glass" | "ink" | "sides" | "screws" | "face">;
export const settings: { title: string; more: Dress }[] = [
  { title: "Rehearsal room", more: { material: "plastic", shell: "#d9d3c4", print: "#26241f", light: "#ff5b2e", key: "#f7f3e8", glass: "#16190f", ink: "#c9f26b", sides: "none", screws: "cross", face: "wide" } },
  { title: "Workshop", more: { material: "metal", shell: "#a9adb6", print: "#15161a", light: "#ffb02e", key: "#2b2d33", glass: "#1b0f04", ink: "#ffb02e", sides: "wood", screws: "hex", face: "narrow" } },
  { title: "Cabin", more: { material: "wood", shell: "#b27a45", print: "#24140a", light: "#ffe08a", key: "#f1e2c6", glass: "#0d1a17", ink: "#8ff0c9", sides: "none", screws: "slot", face: "slant" } },
  { title: "Aquarium", more: { material: "glass", shell: "#3a6df0", print: "#e6f1ff", light: "#5dffd2", key: "#d6ecff", glass: "#04081c", ink: "#5dffd2", sides: "none", screws: "rivet", face: "wide" } },
  { title: "Night bus", more: { material: "plastic", shell: "#23242c", print: "#f2efe6", light: "#ff3d6e", key: "#4a4c59", glass: "#14040a", ink: "#ff6f93", sides: "rubber", screws: "hex", face: "capitals" } },
  { title: "Kiosk", more: { material: "plastic", shell: "#f0b429", print: "#201505", light: "#e8361f", key: "#fff6df", glass: "#201505", ink: "#ffd76a", sides: "none", screws: "slot", face: "narrow" } },
  { title: "Laboratory", more: { material: "metal", shell: "#3f5a54", print: "#e9f2e4", light: "#d8ff4a", key: "#dfe7d8", glass: "#0a120c", ink: "#d8ff4a", sides: "metal", screws: "rivet", face: "mono" } },
  { title: "Sorbet", more: { material: "glass", shell: "#ff7aa8", print: "#fff4f0", light: "#ffe14d", key: "#fff4f0", glass: "#2a0618", ink: "#ffe14d", sides: "none", screws: "cross", face: "slant" } },
];
