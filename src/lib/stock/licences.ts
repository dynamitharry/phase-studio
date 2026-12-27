// What may be done with a thing that somebody made, in words that people know.
export type Licence = { name: string; says: string; /** May be handed on by somebody else. */ share: boolean; /** May be changed and handed on. */ change: boolean; credit: boolean; /** What is made from it has to be given out on the same terms. */ same?: boolean; /** Not where money is made. */ unpaid?: boolean };
export const licences: Licence[] = [
  { name: "CC0", says: "Anybody may do anything with it", share: true, change: true, credit: false },
  { name: "CC BY 4.0", says: "Anybody may use and change it, and says who made it", share: true, change: true, credit: true },
  { name: "CC BY-SA 4.0", says: "The same, and what is made from it is given out on the same terms", share: true, change: true, credit: true, same: true },
  { name: "CC BY-NC 4.0", says: "Anybody may use and change it, says who made it, and earns no money with it", share: true, change: true, credit: true, unpaid: true },
  { name: "CC BY-ND 4.0", says: "Anybody may hand it on as it is, and says who made it", share: true, change: false, credit: true },
  { name: "Ask first", says: "For whoever got it from you, and nobody else", share: false, change: false, credit: true },
];
export const licenceOf = (name: string | undefined) => licences.find((l) => l.name === name);
/** Whether something made from things on these terms can be given out on these. Says why not. */
export function forbids(from: { name: string; licence: string; by: string }[], to: string, changed: boolean): string | undefined {
  const next = licenceOf(to);
  for (const f of from) {
    const l = licenceOf(f.licence);
    if (!l || !l.share) return `${f.name}${f.by ? " by " + f.by : ""} came without leave to hand it on. Ask whoever made it, or leave it out.`;
    if (changed && !l.change) return `${f.name}${f.by ? " by " + f.by : ""} may be handed on as it is, but not changed.`;
    if (l.same && to !== l.name) return `${f.name} asks for the same terms for what is made from it. Choose ${l.name}.`;
    if (l.unpaid && !(next?.unpaid || (next && !next.share))) return `${f.name} may not be used to earn money. Choose ${l.name}, or Ask first.`;
    if (l.credit && next && !next.credit) return `${f.name} asks for its maker to be named, and ${to} does not. Choose CC BY 4.0.`;
  }
}
