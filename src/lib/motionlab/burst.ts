// An arrow key that is held, or tapped again and again, is one change. It can then be undone
// in one step, and not in as many as there were taps.
let last: { of: string; end: () => void; timer: ReturnType<typeof setTimeout> } | undefined;
/** What was going on with the keys is done. Anything else that is changed asks for this first. */
export function letGo() {
  const was = last;
  if (!was) return;
  last = undefined;
  clearTimeout(was.timer);
  was.end();
}
/** One tap of a key on this. The first one begins the step, and a short rest ends it. */
export function burst(of: string, begin: () => void, tap: () => void, end: () => void) {
  if (last?.of !== of) (letGo(), begin());
  else clearTimeout(last.timer);
  last = { of, end, timer: setTimeout(letGo, 700) };
  tap();
}
