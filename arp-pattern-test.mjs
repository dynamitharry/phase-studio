// Run with Node 24. Query the emitted calls with Strudel's own mini parser.
import assert from "node:assert/strict";
import { n } from "@strudel/core";
import { mini } from "@strudel/mini";
import { build } from "esbuild";
const result = await build({
  entryPoints: ["src/lib/patch/arp.ts"],
  bundle: true,
  write: false,
  format: "esm",
});
const { arpCalls, arpRows, arpValues, asCustom, directions } = await import(
  "data:text/javascript;base64," + Buffer.from(result.outputFiles[0].text).toString("base64")
);

function events(values, voices, size) {
  const calls = arpCalls(values, voices, size)
    .join("")
    .replace(/"(.*?)"/g, 'mini("$1")');
  const chord =
    "[" + Array.from({ length: voices }, (_, i) => 2 * i).join(",") + "]";
  const pattern = Function(
    "chord",
    "n",
    "mini",
    "return chord" + calls,
  )(n(mini(chord)), n, mini);
  return pattern
    .queryArc(0, 1)
    .filter((h) => h.hasOnset())
    .sort((a, b) => a.whole.begin - b.whole.begin);
}
const old = { length: 4, rate: 2, order: [0, 1, 3, null, 0, 2, 1, 0] };
assert.deepEqual(
  events(old, 3, 7).map((h) => h.value.n),
  [0, 2, 0, 0, 2, 0],
);
for (const voices of [1, 2, 3, 4, 5])
  for (const size of [5, 7])
    for (const direction of directions) {
      const v = arpValues({
        length: 32,
        octaves: 4,
        rate: 1,
        direction,
        seed: 42,
      });
      const rows = arpRows(v, voices);
      const expected = rows.map(
        (r) => 2 * (r % voices) + Math.floor(r / voices) * size,
      );
      assert.deepEqual(
        events(v, voices, size).map((h) => h.value.n),
        expected,
      );
      assert.deepEqual(
        arpRows({ ...v, ...asCustom(rows, voices) }, voices),
        rows,
      );
    }
const hits = events(
  {
    direction: "Up",
    length: 6,
    rate: 1,
    octaves: 2,
    force: [1, 0.5],
    swing: 0.2,
    gate: 0.6,
  },
  3,
  7,
);
assert.deepEqual(
  hits.map((h) => h.value.n),
  [0, 2, 4, 7, 9, 11],
);
assert.equal(hits[1].value.velocity, 0.5);
assert.equal(hits[1].value.clip, 0.6);
assert.equal(+hits[1].whole.begin, 0.2);
