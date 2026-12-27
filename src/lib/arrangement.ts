import { parse, type Expression } from "acorn";

export type Part = { name: string; start: number; length: number };
export type Position = { at: number; from: number; loop: Part | null };
export const beginning: Position = { at: 0, from: 0, loop: null };

export function position(cycle: number, move: Position) {
  const elapsed = cycle - move.at;
  return move.from + (move.loop ? elapsed % move.loop.length : elapsed);
}
/** `exact` is for what has been arranged: a note that was held when a loop began is not struck again. */
export function transportPattern(base: any, move: Position, exact = false) {
  if (move.loop && exact) {
    const { start, length } = move.loop;
    // Strudel gives a held note a new beginning at the edge of a ribbon. Those that began before are left out.
    return base.filterHaps((h: any) => !h.whole || +h.whole.begin >= start - 1e-9).ribbon(start, length).late(move.at);
  }
  if (move.loop)
    return base.ribbon(move.loop.start, move.loop.length).late(move.at);
  return move.from === move.at ? base : base.early(move.from - move.at);
}

// Read only explicit section boundaries. Strudel still evaluates every pattern.
export function arrangement(code: string): Part[] {
  try {
    const program = parse(code, {
      ecmaVersion: "latest",
      sourceType: "module",
      allowAwaitOutsideFunction: true,
    });
    const defs = new Map<string, Expression>();
    const candidates: Part[][] = [];
    function read(expr: Expression) {
      if (expr.type === "Identifier") expr = defs.get(expr.name) ?? expr;
      while (
        expr.type === "CallExpression" &&
        expr.callee.type === "MemberExpression" &&
        expr.callee.property.type === "Identifier" &&
        [
          "gain",
          "room",
          "lpf",
          "lpq",
          "delay",
          "pan",
          "s",
          "sound",
          "note",
          "hpf",
          "velocity",
          "release",
          "attack",
          "decay",
          "sustain",
        ].includes(expr.callee.property.name) &&
        expr.callee.object.type !== "Super"
      )
        expr = expr.callee.object;
      if (
        expr.type !== "CallExpression" ||
        expr.callee.type !== "Identifier" ||
        expr.callee.name !== "arrange"
      )
        return;
      const parts: Part[] = [];
      let start = 0;
      for (const arg of expr.arguments) {
        if (arg.type !== "ArrayExpression") return;
        const [duration, voice] = arg.elements;
        if (
          !voice ||
          duration?.type !== "Literal" ||
          typeof duration.value !== "number" ||
          !Number.isSafeInteger(duration.value) ||
          duration.value <= 0
        )
          return;
        const hint = code
          .slice(0, arg.start)
          .match(/\/\/\s*([^\n]+)\n\s*$/)?.[1]
          ?.trim();
        const name =
          hint ??
          (voice.type === "Identifier"
            ? voice.name
            : "Part " + (parts.length + 1));
        parts.push({ name, start, length: duration.value });
        start += duration.value;
      }
      if (parts.length) candidates.push(parts);
    }
    for (const stmt of program.body) {
      if (stmt.type === "VariableDeclaration")
        for (const d of stmt.declarations)
          if (d.id.type === "Identifier" && d.init) defs.set(d.id.name, d.init);
      if (
        stmt.type === "LabeledStatement" &&
        stmt.body.type === "ExpressionStatement" &&
        !stmt.label.name.startsWith("_")
      )
        read(stmt.body.expression);
      if (stmt.type === "ExpressionStatement" && stmt === program.body.at(-1))
        read(stmt.expression);
    }
    const first = candidates[0] ?? [];
    if (
      candidates.every(
        (list) =>
          list.length === first.length &&
          list.every((p, i) => p.length === first[i].length),
      )
    )
      return first;
  } catch {}
  return [];
}
