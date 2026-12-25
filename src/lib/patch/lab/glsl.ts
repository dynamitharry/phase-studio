// GLSL in the code editor: colours, completion and marks on the lines that are wrong.
import { autocompletion, type CompletionContext } from "@codemirror/autocomplete";
import { HighlightStyle, StreamLanguage, syntaxHighlighting } from "@codemirror/language";
import { lintGutter, setDiagnostics } from "@codemirror/lint";
import { EditorState } from "@codemirror/state";
import { EditorView, basicSetup } from "codemirror";
import { tags } from "@lezer/highlight";
import { offered, type Fault } from "./host";
import type { LabParam } from "./shader";

const types = "void bool int uint float vec2 vec3 vec4 ivec2 ivec3 ivec4 uvec2 uvec3 uvec4 bvec2 bvec3 bvec4 mat2 mat3 mat4 sampler2D".split(" "),
  words = "const uniform in out inout return if else for while do break continue discard struct switch case default precision highp mediump lowp true false".split(" "),
  built = "sin cos tan asin acos atan pow exp log exp2 log2 sqrt inversesqrt abs sign floor trunc round ceil fract mod min max clamp mix step smoothstep length distance dot cross normalize reflect refract texture dFdx dFdy fwidth radians degrees isnan isinf any all not".split(" ");
const hosted = new Set([...offered.map((o) => o.name), "photo2", "photo3", "photo4", "bright", "grey", "PI", "TAU"]);
const kind = new Map([...types.map((w) => [w, "typeName"] as const), ...words.map((w) => [w, "keyword"] as const), ...built.map((w) => [w, "builtin"] as const)]);

const language = (own: () => LabParam[]) =>
  StreamLanguage.define<{ comment: boolean }>({
    startState: () => ({ comment: false }),
    token(s, state) {
      if (state.comment || s.match("/*")) {
        state.comment = !s.match(/^.*?\*\//);
        if (state.comment) s.skipToEnd();
        return "comment";
      }
      if (s.eatSpace()) return null;
      if (s.match(/^\/\/.*/)) return "comment";
      if (s.sol() && s.match(/^#.*/)) return "meta";
      if (s.match(/^(0x[\da-f]+|(\d+\.?\d*|\.\d+)(e[+-]?\d+)?)[uf]?/i)) return "number";
      const w = s.match(/^[a-zA-Z_]\w*/) as RegExpMatchArray | null;
      if (w) return own().some((a) => a.key === w[0]) ? "atom" : hosted.has(w[0]) ? "propertyName" : (kind.get(w[0]) ?? (s.match(/^\s*\(/, false) ? "variableName.function" : "variableName"));
      s.next();
      return null;
    },
    languageData: { commentTokens: { line: "//", block: { open: "/*", close: "*/" } } },
  });
const colours = syntaxHighlighting(
  HighlightStyle.define([
    { tag: tags.comment, color: "var(--faint)" },
    { tag: tags.typeName, color: "#57a0ff" },
    { tag: tags.keyword, color: "#c792ff" },
    { tag: tags.number, color: "#ffb02e" },
    { tag: tags.standard(tags.variableName), color: "#8ee0ff" },
    { tag: tags.propertyName, color: "#2fe0b5" },
    { tag: tags.atom, color: "#ff5d8f", fontWeight: "600" },
    { tag: tags.meta, color: "var(--sub)" },
  ]),
);
const look = EditorView.theme(
  {
    "&": { height: "100%", backgroundColor: "transparent", color: "var(--ink)", fontSize: "13px" },
    "&.cm-focused": { outline: "none" },
    ".cm-scroller": { fontFamily: "var(--mono)", lineHeight: "1.6" },
    ".cm-content": { caretColor: "var(--ink)", padding: "12px 0 60px" },
    ".cm-cursor": { borderLeftColor: "var(--ink)", borderLeftWidth: "2px" },
    ".cm-gutters": { backgroundColor: "transparent", color: "var(--faint)", border: "none" },
    ".cm-activeLine, .cm-activeLineGutter": { backgroundColor: "#ffffff0a" },
    "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "#ffffff26" },
    ".cm-tooltip": { backgroundColor: "var(--panel)", border: "1px solid var(--edge)", color: "var(--ink)" },
    ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "var(--ink)", color: "var(--bg)" },
    ".cm-panels": { backgroundColor: "var(--panel)", color: "var(--ink)" },
  },
  { dark: true },
);
export type Written = { view: EditorView; put: (text: string) => void; mark: (faults: Fault[]) => void };
export function editor(parent: HTMLElement, doc: string, params: () => LabParam[], change?: (text: string) => void): Written {
  let quiet = false;
  const complete = (c: CompletionContext) => {
    const word = c.matchBefore(/[a-zA-Z_]\w*/);
    if (!word && !c.explicit) return null;
    return {
      from: word?.from ?? c.pos,
      options: [
        ...params().map((a) => ({ label: a.key, type: "constant", detail: `your ${a.label}`, boost: 3 })),
        ...offered.map((o) => ({ label: o.name, apply: o.call ? o.name + "(" : o.name, type: o.call ? "function" : "variable", detail: o.says, boost: 2 })),
        ...built.map((label) => ({ label, type: "function" })),
        ...[...types, ...words].map((label) => ({ label, type: "keyword" })),
      ],
      validFor: /^\w*$/,
    };
  };
  const view = new EditorView({
    parent,
    doc,
    extensions: [
      autocompletion({ override: [complete] }),
      basicSetup,
      language(params),
      colours,
      look,
      lintGutter(),
      EditorState.readOnly.of(!change),
      EditorView.contentAttributes.of({ "aria-label": change ? "Your GLSL" : "GLSL from the graph" }),
      EditorView.updateListener.of((u) => {
        if (u.docChanged && !quiet) change?.(u.state.doc.toString());
      }),
    ],
  });
  return {
    view,
    put(text) {
      const old = view.state.doc.toString();
      if (old === text) return;
      // Only what differs is changed, so the cursor and the scroll stay.
      let a = 0,
        b = 0;
      while (a < old.length && a < text.length && old[a] === text[a]) a++;
      while (b < old.length - a && b < text.length - a && old.at(-1 - b) === text.at(-1 - b)) b++;
      quiet = true;
      view.dispatch({ changes: { from: a, to: old.length - b, insert: text.slice(a, text.length - b) } });
      quiet = false;
    },
    mark(faults) {
      const { doc } = view.state;
      view.dispatch(
        setDiagnostics(view.state, faults.filter((k) => k.line > 0 && k.line <= doc.lines).map((k) => {
          const l = doc.line(k.line),
            word = /^'(\w+)'/.exec(k.text)?.[1],
            at = word ? l.text.search(new RegExp(`\\b${word}\\b`)) : -1;
          return { from: at < 0 ? l.from + l.text.search(/\S|$/) : l.from + at, to: at < 0 ? l.to : l.from + at + word!.length, severity: "error" as const, message: k.text };
        })),
      );
    },
  };
}
