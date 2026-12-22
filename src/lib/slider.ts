import { parse, type Expression } from "acorn";
import type { Controls } from "./performance";

export const params = {
  Cutoff: "lpf(slider(800, 100, 5000, 10))",
  Resonance: "lpq(slider(3, 0.1, 20, 0.1))",
  Reverb: "room(slider(0.25, 0, 1, 0.01))",
  Delay: "delay(slider(0.2, 0, 1, 0.01))",
  Pan: "pan(slider(0.5, 0, 1, 0.01))",
  Gain: "gain(slider(0.5, 0, 1, 0.01))",
};
export type Destination = { label: string; end: number };
export function destinations(code: string) {
  const targets: Destination[] = [];
  const definitions = new Map<string, Expression>();
  function visit(node: Expression, label: string) {
    if (
      !["CallExpression", "Identifier", "MemberExpression"].includes(node.type)
    )
      return;
    targets.push({ label, end: node.end });
    if (node.type === "Identifier") return;
    while (
      node.type === "CallExpression" &&
      node.callee.type === "MemberExpression" &&
      node.callee.object.type === "CallExpression"
    )
      node = node.callee.object;
    if (node.type !== "CallExpression" || node.callee.type !== "Identifier")
      return;
    const fn = node.callee.name;
    node.arguments.forEach((arg, i) => {
      if (arg.type === "SpreadElement") return;
      if (fn === "stack")
        visit(
          arg,
          label +
            " › " +
            (arg.type === "Identifier" ? arg.name : "Voice " + (i + 1)),
        );
      if (fn === "arrange" && arg.type === "ArrayExpression") {
        const [length, section] = arg.elements;
        if (section && section.type !== "SpreadElement")
          visit(
            section,
            label +
              " › " +
              (section.type === "Identifier"
                ? section.name
                : "Part " + (i + 1)) +
              (length?.type === "Literal" ? " · " + length.value + " cyc" : ""),
          );
      }
    });
  }
  try {
    const body = parse(code, {
      ecmaVersion: "latest",
      sourceType: "module",
      allowAwaitOutsideFunction: true,
    }).body;
    let anon = 0;
    for (const stmt of body) {
      if (stmt.type === "VariableDeclaration")
        for (const decl of stmt.declarations) {
          if (
            decl.id.type === "Identifier" &&
            decl.init?.type === "CallExpression"
          )
            definitions.set(decl.id.name, decl.init);
        }
      if (
        stmt.type === "LabeledStatement" &&
        stmt.body.type === "ExpressionStatement" &&
        !stmt.label.name.startsWith("_")
      )
        visit(
          stmt.body.expression,
          stmt.label.name.includes("$") ? "Track " + ++anon : stmt.label.name,
        );
      if (stmt === body.at(-1) && stmt.type === "ExpressionStatement")
        visit(stmt.expression, "Main");
    }
    for (const [name, node] of definitions)
      if (
        node.type === "CallExpression" &&
        node.callee.type === "Identifier" &&
        ["stack", "arrange"].includes(node.callee.name)
      )
        visit(node, "Definition · " + name);
  } catch {
    return [];
  }
  return targets;
}
export function shiftControls(c: Controls, end: number, size: number) {
  function shift(key: string) {
    return key.replace(/^slider_(\d+)/, (original, n) =>
      Number(n) >= end ? "slider_" + (Number(n) + size) : original,
    );
  }
  c.values = Object.fromEntries(
    Object.entries(c.values).map(([k, v]) => [shift(k), v]),
  );
  for (const cc in c.bindings) c.bindings[cc] = shift(c.bindings[cc]);
}
