import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";
const tree = JSON.parse(readFileSync(process.argv[2], "utf8"));
assert.equal(tree.sha, "c1ea7bcc3c7309650ab0da9d15c9cd1fbc4a4c7e");
assert.equal(tree.truncated, false);
const bank = {
  _base: "https://raw.githubusercontent.com/sgossner/VCSL/" + tree.sha + "/",
};
const sounds = {
  bd: "BDrumNew_hit_",
  sd: "Snare2_HitSN_",
  hh: "HiHat_HitC_",
  oh: "HiHat_HitO_",
  cp: "Clap_rr",
  cb: "Cowbell1_Hit_",
  shaker: "Mid_ShakerDouble_",
};
const files = tree.tree.filter((x) => /\.wav$/i.test(x.path));
assert.equal(files.length, 4231);
for (const { path } of files) {
  const parts = path.split("/");
  const url = parts.map(encodeURIComponent).join("/");
  const file = parts.pop();
  const key =
    "vcsl_" +
    parts
      .slice(2)
      .join("_")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/_$/, "");
  assert.ok(key.length > 5);
  (bank[key] ??= []).push(url);
  for (const [alias, prefix] of Object.entries(sounds))
    if (file.startsWith(prefix)) (bank[alias] ??= []).push(url);
  const pitch = file.match(/^GPiano_sus_([A-G]#?\d)_/);
  if (pitch) ((bank.piano ??= {})[pitch[1]] ??= []).push(url);
}
for (const key of Object.keys(sounds)) assert.ok(bank[key]?.length, key);
assert.ok(bank.piano.B4);
writeFileSync("src/lib/vcsl.json", JSON.stringify(bank));
