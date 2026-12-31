// Fingers, a pencil and a mouse on the surface. One of them does what the tool does. Two
// move the surface, and from then on nothing is drawn until every finger is gone, so that
// letting go of them one at a time never leaves a point or makes the picture jump.
import type { View } from "./paint";
import { toWorld } from "./paint";

export type Spot = { x: number; y: number; /** On the surface. */ at: [number, number]; coarse: boolean; pen: boolean; shift: boolean; pressure: number };
export type Hands = {
  view: () => View;
  look: (v: View) => void;
  /** One finger is down. What comes back gets the rest, or nothing when the finger moves the surface. */
  down: (s: Spot) => { move?: (s: Spot, moved: boolean) => void; up?: (s: Spot, moved: boolean) => void; cancel?: () => void } | undefined;
  over?: (s: Spot | undefined) => void;
};
/** Further than this and it is not a tap. */
const SLIP = { mouse: 3, pen: 5, touch: 9 } as Record<string, number>;
export function hands(node: HTMLElement, h: Hands) {
  const fingers = new Map<number, { x: number; y: number }>();
  let mine: { id: number; from: Spot; moved: boolean; act: ReturnType<Hands["down"]> } | undefined,
    /** Two fingers have been down, or the middle button: this gesture is about the view. */
    looking = false,
    pinch: { x: number; y: number; far: number; v: View } | undefined;
  const spot = (e: PointerEvent): Spot => {
    const b = node.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top;
    return { x, y, at: toWorld(h.view(), x, y), coarse: e.pointerType === "touch", pen: e.pointerType === "pen", shift: e.shiftKey, pressure: e.pressure };
  };
  const middle = () => {
    const all = [...fingers.values()].slice(0, 2), b = node.getBoundingClientRect(),
      x = all.reduce((a, k) => a + k.x, 0) / all.length - b.left, y = all.reduce((a, k) => a + k.y, 0) / all.length - b.top;
    return { x, y, far: all.length > 1 ? Math.hypot(all[0].x - all[1].x, all[0].y - all[1].y) : 0 };
  };
  const grip = () => (pinch = fingers.size ? { ...middle(), v: h.view() } : undefined);
  function drop() {
    mine?.act?.cancel?.();
    mine = undefined;
  }
  function down(e: PointerEvent) {
    if ((e.target as Element) !== node || (e.pointerType === "mouse" && e.button === 2)) return;
    node.setPointerCapture?.(e.pointerId);
    e.preventDefault();
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (fingers.size > 1 || (e.pointerType === "mouse" && e.button === 1)) {
      // What the first finger had begun was the beginning of a pinch. It is as if it had not been.
      drop();
      looking = true;
      grip();
      return;
    }
    if (looking) return void grip();
    const s = spot(e), act = h.down(s);
    if (act) mine = { id: e.pointerId, from: s, moved: false, act };
    else ((looking = true), grip());
  }
  function move(e: PointerEvent) {
    const f = fingers.get(e.pointerId);
    if (!f) return void (e.pointerType !== "touch" && h.over?.(spot(e)));
    ((f.x = e.clientX), (f.y = e.clientY));
    if (looking && pinch) {
      const now = middle(), v = pinch.v, z = Math.max(4, Math.min(400, pinch.far && now.far ? (v.z * now.far) / pinch.far : v.z)), at = toWorld(v, pinch.x, pinch.y);
      // What was under the fingers stays under them.
      return h.look({ ...v, z, x: at[0] - (now.x - v.w / 2) / z, y: at[1] + (now.y - v.h / 2) / z });
    }
    if (mine?.id !== e.pointerId) return;
    // A pencil tells of more places than there are pictures.
    for (const k of e.pointerType === "mouse" ? [e] : (e.getCoalescedEvents?.() ?? [e])) {
      const s = spot(k);
      mine.moved ||= Math.hypot(s.x - mine.from.x, s.y - mine.from.y) > (SLIP[e.pointerType] ?? 4);
      mine.act?.move?.(s, mine.moved);
    }
  }
  function up(e: PointerEvent) {
    if (!fingers.delete(e.pointerId)) return;
    if (looking) {
      if (!fingers.size) ((looking = false), (pinch = undefined));
      else grip();
      return;
    }
    if (mine?.id !== e.pointerId) return;
    const m = mine;
    mine = undefined;
    m.act?.up?.(spot(e), m.moved);
  }
  function cancel(e: PointerEvent) {
    fingers.delete(e.pointerId);
    if (mine?.id === e.pointerId) drop();
    if (!fingers.size) ((looking = false), (pinch = undefined));
    else if (looking) grip();
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    const v = h.view(), b = node.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, unit = e.deltaMode ? 16 : 1;
    if (e.ctrlKey || e.metaKey) {
      const z = Math.max(4, Math.min(400, v.z * Math.exp(-e.deltaY * unit * 0.008))), at = toWorld(v, x, y);
      return h.look({ ...v, z, x: at[0] - (x - v.w / 2) / z, y: at[1] + (y - v.h / 2) / z });
    }
    h.look({ ...v, x: v.x + (e.deltaX * unit) / v.z, y: v.y - (e.deltaY * unit) / v.z });
  }
  const left = () => h.over?.(undefined);
  /** The whole touch belongs to the surface. Otherwise the browser takes a quick stroke for a
   *  swipe of its own, and the next tap, on what is offered beside the stroke, only stops that swipe. */
  const owned = (e: TouchEvent) => { if (e.target === node && e.cancelable) e.preventDefault(); };
  node.addEventListener("touchstart", owned, { passive: false });
  node.addEventListener("pointerdown", down);
  node.addEventListener("pointermove", move);
  node.addEventListener("pointerup", up);
  node.addEventListener("pointercancel", cancel);
  node.addEventListener("pointerleave", left);
  node.addEventListener("wheel", wheel, { passive: false });
  return {
    destroy() {
      drop();
      node.removeEventListener("touchstart", owned);
      node.removeEventListener("pointerdown", down);
      node.removeEventListener("pointermove", move);
      node.removeEventListener("pointerup", up);
      node.removeEventListener("pointercancel", cancel);
      node.removeEventListener("pointerleave", left);
      node.removeEventListener("wheel", wheel);
    },
  };
}
