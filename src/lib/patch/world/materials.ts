// Materials to begin from in Material Lab. Each is only a set of values, so everything in them can be turned afterwards.
/** What every material begins as, so that nothing is left of the one before. */
const bare = { skin: "none", glow: 0, clear: 0, oil: 0, holo: 0, brush: 0, wax: 0, fuzz: 0, rim: 0, relief: "smooth", depth: 0.3, fine: 1, flow: 0 };
export const materials: { name: string; blurb: string; values: Record<string, any> }[] = [
  { name: "Oil film", blurb: "Dark metal with the colours of oil on water", values: { ...bare, material: "metal", colour: "#4a4d5c", rough: 0.08, oil: 0.95, relief: "waves", depth: 0.3, fine: 0.8, flow: 0.25 } },
  { name: "Skin", blurb: "Soft wax that light goes into, and comes out of on the other side", values: { ...bare, material: "matte", colour: "#b8573f", rough: 0.4, wax: 0.7, relief: "stone", depth: 0.16, fine: 1.4 } },
  { name: "Hologram", blurb: "Foil that changes colour with the angle", values: { ...bare, material: "metal", colour: "#c4cbe0", rough: 0.22, holo: 1, relief: "ridges", depth: 0.1, fine: 2.4 } },
  { name: "Frosted glass", blurb: "You see through it, but not clearly", values: { ...bare, material: "glass", colour: "#dcecff", rough: 0.75, relief: "stone", depth: 0.08, fine: 3 } },
  { name: "Brushed steel", blurb: "Fine lines that draw the light out", values: { ...bare, material: "metal", colour: "#c3c6cf", rough: 0.28, brush: 0.9 } },
  { name: "Velvet", blurb: "Woven cloth with a soft light along its edges", values: { ...bare, material: "matte", colour: "#7a1638", rough: 0.9, fuzz: 1, relief: "woven", depth: 0.12, fine: 2.4 } },
  { name: "Hammered copper", blurb: "Every dent catches a light of its own", values: { ...bare, material: "metal", colour: "#e08a5c", rough: 0.2, relief: "hammered", depth: 0.26, fine: 1.2 } },
  { name: "Creature", blurb: "Scales that breathe, with light along the rim", values: { ...bare, material: "matte", colour: "#1b3a36", rough: 0.24, oil: 0.35, rim: 0.9, rimc: "#5dffc8", relief: "scales", depth: 0.45, fine: 0.9, flow: 0.12 } },
];
