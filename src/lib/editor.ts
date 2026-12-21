import { completion } from "./completion";
import { EditorView, basicSetup } from "codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, type DecorationSet } from "@codemirror/view";
import type { EventNote } from "./events";
import type { Track } from "./tracks";
const mark = StateEffect.define<DecorationSet>();
const field = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update: (old, tr) =>
    tr.effects.find((e) => e.is(mark))?.value ??
    (tr.docChanged ? Decoration.none : old),
  provide: (f) => EditorView.decorations.from(f),
});
export function editor(
  parent: HTMLElement,
  doc: string,
  change: (code: string) => void,
) {
  return new EditorView({
    parent,
    doc,
    extensions: [
      completion,
      basicSetup,
      oneDark,
      javascript(),
      EditorView.lineWrapping,
      field,
      EditorView.updateListener.of((u) => {
        if (u.docChanged) change(u.state.doc.toString());
      }),
    ],
  });
}
const last = new WeakMap<EditorView, string>();
export function highlight(ed: EditorView, notes: EventNote[], tracks: Track[]) {
  const ranges = new Map<string, any>();
  for (const n of notes)
    for (const { start, end } of n.locations) {
      if (start >= 0 && end > start && end <= ed.state.doc.length)
        ranges.set(
          start + "-" + end,
          Decoration.mark({
            class: "playing-token",
            attributes: {
              style:
                "color:#12111b;background:" +
                tracks.find((t) => t.id === n.id)?.color +
                ";border-radius:2px",
            },
          }).range(start, end),
        );
    }
  const key = [...ranges.keys()].join(",");
  if (last.get(ed) !== key) {
    last.set(ed, key);
    ed.dispatch({
      effects: mark.of(Decoration.set([...ranges.values()], true)),
    });
  }
}
