// What swapping, keeping and finding come down to, without a browser: patches in, patches out.
// node swap-model-test.mjs   docs/library-2.md
import assert from "node:assert/strict";
import { parts as P } from "./library-parts.mjs";
const { swap, factory, seek, settle, compile: written } = P,
  only = process.argv.slice(2).filter((a) => !a.startsWith("--")),
  example = (name) => P.examples.find((e) => e.name === name).make(),
  named = (p, name) => p.nodes.find((n) => (n.name ?? n.type) === name),
  code = (p) => (typeof written === "function" ? written(p) : written.compile(p)).code,
  all = factory.factory(),
  partOf = (f) => P.part.partOf(f.kind, factory.madeOf(f), f.name, f.id),
  of = (name) => partOf(all.find((f) => f.name === name)),
  try_ = (p, id, name, repairs = {}, around = {}, row) => swap.exchanged(p, { id, row }, of(name), repairs, around);
const parts = {
  /** Everything that Phase comes with against five modules: it fits and can be played, or it is said why not. */
  catalogue() {
    const p = example("First Light"),
      before = JSON.stringify(p);
    let fits = 0;
    for (const target of ["Sky", "filter", "chords", "Sway"])
      for (const f of all.filter((f) => f.kind !== "project")) {
        const part = partOf(f),
          s = "why" in part ? part : swap.exchanged(p, { id: named(p, target).id }, part, {}, {});
        if ("why" in s) { assert.ok(s.why.length > 10 && s.why.endsWith("."), f.name); continue; }
        fits++;
        assert.ok(code(s.patch), f.name);
        assert.equal(new Set(s.patch.nodes.map((n) => n.id)).size, s.patch.nodes.length, f.name);
        // Every cable that was there is there, or it is said.
        const id = named(p, target).id,
          gone = p.cables.filter((c) => c.from !== id && c.to !== id && !s.patch.cables.some((k) => k.from === c.from && k.to === c.to && k.port === c.port));
        assert.deepEqual(gone, [], f.name + " leaves the others alone");
        const lost = p.cables.filter((c) => c.to === id).length - s.patch.cables.filter((c) => !p.nodes.some((n) => n.id === c.to && n.id !== id) && p.nodes.some((n) => n.id === c.from && n.id !== id)).length;
        if (lost > 0) assert.ok(s.losses.length >= 1, `${f.name} in the place of ${target} lets something go without a word`);
      }
    assert.equal(JSON.stringify(p), before, "What is swapped in is never written into the patch itself");
    assert.ok(fits > 100);
    return fits + " fit, and the rest say why";
  },
  /** A knob that turned something that is not there any more. */
  mappings() {
    const p = example("First Light"),
      tone = named(p, "filter").id,
      open = named(p, "Open").id;
    const s = try_(p, tone, "Dub echo");
    assert.equal(s.open.length, 1);
    assert.match(s.open[0].says, /Open/);
    assert.ok(s.open[0].choices.length);
    const mended = try_(p, tone, "Dub echo", { [s.open[0].id]: s.open[0].choices[0].to });
    assert.equal(mended.open.length, 0);
    assert.ok(mended.patch.cables.some((c) => c.from === open && c.port === s.open[0].choices[0].to));
    const left = try_(p, tone, "Dub echo", { [s.open[0].id]: "" });
    assert.equal(left.open.length, 0);
    assert.ok(!left.patch.cables.some((c) => c.from === open));
    // A control on the panel of the project is asked about too.
    const surface = { controls: [{ id: "k", type: "knob", label: "Lid", dests: [{ to: `node/${tone}/cutoff` }] }] };
    const seen = try_(p, tone, "Dub echo", {}, { surface });
    assert.ok(seen.losses.some((l) => /panel/.test(l.says)), "The panel");
    assert.equal(try_(p, tone, "Dusk", {}, { surface }).losses.length, 0, "Another filter has all of it");
    return "asked about, mended and let go";
  },
  /** What is applied is what is read again tomorrow: one cable in a place for one. */
  reload() {
    let n = 0;
    for (const [i, e] of P.examples.entries()) {
      const p = e.make();
      for (const node of p.nodes)
        for (const f of all.filter((f, k) => f.kind !== "project" && (k + i) % 9 === 0)) {
          const part = partOf(f);
          if ("why" in part) continue;
          let mend = {}, s = swap.exchanged(p, { id: node.id }, part, mend, {});
          for (let k = 0; k < 9 && s.open?.length; k++) (mend = { ...mend, [s.open[0].id]: s.open[0].choices[0]?.to ?? "" }), (s = swap.exchanged(p, { id: node.id }, part, mend, {}));
          if ("why" in s) continue;
          n++;
          assert.equal(code(P.graph.cleaned(JSON.parse(JSON.stringify(s.patch)))), code(s.patch), `${f.name} in ${e.name}`);
        }
    }
    const p = example("Night Drive Home"),
      id = p.cables.find((c) => c.port === "cutoff" && named(p, "Tide").id === c.from).to,
      s = try_(p, id, "Acid line");
    assert.equal(s.patch.cables.filter((c) => c.to === id && c.port === "cutoff").length, 1);
    assert.ok(s.notes.some((l) => /Tide moves/.test(l)), "It is said whose movement counts");
    // A knob that is turned with MIDI and is not a knob any more.
    const q = example("First Light"),
      knob = named(q, "Open").id;
    assert.deepEqual(try_(q, knob, "Slow breath", {}, { midi: [knob] }).open.map((l) => l.id), ["midi"]);
    assert.ok(n > 500);
    return n + " swaps read the same again";
  },
  /** One drum of a kit, and nothing else that is not a sound. */
  drum() {
    const p = example("Living Cell"),
      kit = p.nodes.find((n) => n.type === "drums"),
      sound = all.find((f) => f.kind === "sound" && f.row === 1);
    const s = swap.exchanged(p, { id: kit.id, row: 1 }, partOf(sound), {}, {});
    const now = s.patch.nodes.find((n) => n.id === kit.id);
    assert.equal(now.values.sample1, sound.id);
    assert.deepEqual({ ...now.values, sample1: 0 }, { ...kit.values, sample1: 0 });
    assert.deepEqual(s.patch.cables, p.cables);
    assert.match(swap.exchanged(p, { id: kit.id, row: 1 }, of("Copper"), {}, {}).why, /sample/);
    return "one drum";
  },
  /** Sky, Filter and Space as one thing, with an open input and a source that comes along. */
  chain() {
    const p = example("First Light"),
      ids = ["Sky", "filter", "space"].map((n) => named(p, n).id),
      seen = settle.looked(p, ids);
    assert.equal(seen.inner, 2);
    assert.deepEqual(seen.feeds.map((f) => f.from).sort(), ["Chords", "Open"]);
    assert.deepEqual(seen.leads, ["Mixer"]);
    const b = settle.packedUp(p, ids, (f) => f.from === "Open", () => "Bass notes");
    assert.equal(b.nodes.length, 4);
    assert.deepEqual(b.opens.map((o) => [o.label, o.port, o.kind]), [["Bass notes", "in", "notes"]]);
    // It is read back as it was written, and what is not true in it is left out.
    const read = P.kinds.cleanedItem("preset", JSON.parse(JSON.stringify({ name: "Dirty Bass Chain", ...b })));
    assert.deepEqual(read.opens, b.opens);
    assert.equal(P.kinds.cleanedItem("preset", { name: "x", ...b, opens: [{ node: "nobody", port: "in" }, { node: b.nodes[0].id, port: "nowhere" }, 7] }).opens, undefined);
    const q = example("Night Garden"),
      one = settle.laid(q, b, { x: 0, y: 900 }, { 0: q.nodes.find((n) => n.type === "steps").id }),
      two = settle.laid(one.patch, b, { x: 0, y: 1500 });
    assert.equal(new Set(two.patch.nodes.map((n) => n.id)).size, q.nodes.length + 8);
    for (const c of q.cables) assert.ok(two.patch.cables.some((k) => k.from === c.from && k.to === c.to && k.port === c.port));
    assert.ok(one.says.some((s) => /Bass notes|goes into notes/.test(s)));
    assert.ok(code(two.patch));
    // The way they lie to each other.
    const at = (list, base) => list.map((n) => [n.x - base.x, n.y - base.y].join());
    const laid = one.ids.map((id) => one.patch.nodes.find((n) => n.id === id));
    assert.deepEqual(at(laid, laid[0]), at(b.nodes, b.nodes[0]));
    return "kept, read and set down twice";
  },
  /** A picture that is there is never pushed aside. */
  busy() {
    const p = example("Living Cell"),
      lab = p.nodes.find((n) => n.type === "vShader"),
      before = p.cables.filter((c) => p.nodes.find((n) => n.id === c.to)?.type === "screen"),
      s = settle.laid(p, { nodes: [{ ...lab, id: "other" }], cables: [] });
    assert.deepEqual(s.patch.cables.filter((c) => p.nodes.find((n) => n.id === c.to)?.type === "screen"), before);
    assert.ok(s.says.some((t) => /is the picture already/.test(t)));
    return "it waits beside it";
  },
  /** Every word has to be there, in one way of saying it or another. */
  finding() {
    const entry = (name, more = {}) => { const e = { key: name, source: "mine", kind: "preset", id: name, name, by: "", licence: "", version: "1", about: "", tags: [], folder: "", fav: false, changed: 0, facets: ["preset"], ...more }; return { ...e, text: seek.textOf(e) }; },
      list = [entry("Stone hall", { tags: ["reverb"], changed: 3 }), entry("Hall of mirrors", { by: "Mira", changed: 9 }), entry("Dirty bass", { tags: ["bass"], facets: ["preset", "chain", "effect", "instrument"], changed: 5 }), entry("Hats", { facets: ["preset", "pattern"], fav: true })],
      ask = (s) => seek.sought(list, { ...seek.everything(), ...s }).map((e) => e.name);
    assert.deepEqual(ask({}), ["Hats", "Hall of mirrors", "Dirty bass", "Stone hall"]);
    assert.ok(ask({ query: "room" }).includes("Stone hall"), "A room is a reverb");
    assert.deepEqual(ask({ query: "hall" })[0], "Hall of mirrors", "What begins with it comes first");
    assert.deepEqual(ask({ query: "mira hall" }), ["Hall of mirrors"]);
    assert.deepEqual(ask({ facet: "effect" }), ["Dirty bass"]);
    assert.deepEqual(ask({ facet: "instrument", query: "bass" }), ["Dirty bass"]);
    assert.deepEqual(ask({ query: "hihat" }), ["Hats"]);
    assert.deepEqual(seek.cleanedSearch({ query: 7, facet: "evil", order: "__proto__", tag: "a" }), { ...seek.everything(), tag: "a" });
    return "by name, maker, tag and other words";
  },
  /** What Phase comes with is made anew each time. */
  untouched() {
    for (const f of all.filter((f) => f.kind !== "project" && f.kind !== "sound")) {
      const a = factory.madeOf(f);
      a.name = "Changed";
      if (a.nodes) a.nodes.length = 0;
      assert.notEqual(factory.madeOf(f).name, "Changed", f.name);
    }
    assert.equal(new Set(all.map((f) => f.key)).size, all.length);
    for (const f of all) assert.ok(f.name && f.by && f.licence && f.about, f.key);
    return all.length + " things, each with a maker and terms";
  },
};
for (const [name, run] of Object.entries(parts)) {
  if (only.length && !only.includes(name)) continue;
  console.log("ok", name, "·", run());
}
