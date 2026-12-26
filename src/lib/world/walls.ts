// Solid things that dust and cloth cannot pass through, as distances. The sums
// are written twice: here, and for the graphics card.
import type { Mat, Vec } from "./maths";

export const WALLS = 16;
/** Kind 0 is a ball, 1 a box and 2 a ring. The three axes are of length one. */
export type Wall = {
  kind: number;
  at: Vec;
  axes: [Vec, Vec, Vec];
  half: Vec;
  /** How much of the smallest side is a round corner, on a box. */
  round: number;
  /** For a body that moves: how fast, how heavy, and what it has felt from a surface that carries it. */
  body?: { id: string; index: number; vel: Vec; mass: number; felt: Vec; met: number };
};
export function wallOf(type: string, m: Mat, block?: Vec, round = 0): Wall | undefined {
  const axis = (i: number): Vec => [m[i * 4], m[i * 4 + 1], m[i * 4 + 2]],
    half = [0, 1, 2].map((i) => Math.max(1e-3, Math.hypot(...axis(i)))) as Vec,
    axes = [0, 1, 2].map((i) => axis(i).map((v) => v / half[i])) as [Vec, Vec, Vec];
  if (type === "plane") half[2] = 0.03;
  if (block) block.forEach((v, i) => (half[i] *= v));
  return { kind: block || type === "box" || type === "plane" ? 1 : type === "torus" ? 2 : 0, at: [m[12], m[13], m[14]], axes, half, round: type === "box" ? round : 0 };
}
/** How far outside, and which way is out. */
export function outside(w: Wall, p: Vec): { d: number; n: Vec } {
  const e = [p[0] - w.at[0], p[1] - w.at[1], p[2] - w.at[2]],
    q = w.axes.map((a) => a[0] * e[0] + a[1] * e[1] + a[2] * e[2]) as Vec,
    h = w.half;
  let d: number, n: Vec;
  if (w.kind === 1) {
    const r = w.round * Math.min(...h),
      o = q.map((v, i) => Math.abs(v) - h[i] + r),
      far = Math.hypot(Math.max(o[0], 0), Math.max(o[1], 0), Math.max(o[2], 0)),
      most = Math.max(o[0], o[1], o[2]);
    if (far > 0) (d = far - r), (n = o.map((v, i) => (Math.max(v, 0) / far) * Math.sign(q[i])) as Vec);
    else (d = most - r), (n = o.map((v, i) => (v === most ? Math.sign(q[i]) || 1 : 0)) as Vec);
  } else if (w.kind === 2) {
    const k = Math.min(...h),
      u = [q[0] / h[0], q[1] / h[1], q[2] / h[2]],
      r = Math.hypot(u[0], u[1]) || 1e-5,
      c = [u[0] - (u[0] / r) * 0.74, u[1] - (u[1] / r) * 0.74, u[2]],
      s = Math.hypot(c[0], c[1], c[2]) || 1e-5;
    (d = (s - 0.26) * k), (n = c.map((v) => v / s) as Vec);
  } else {
    const s = Math.hypot(q[0] / h[0], q[1] / h[1], q[2] / h[2]) || 1e-5,
      g = [q[0] / h[0] ** 2, q[1] / h[1] ** 2, q[2] / h[2] ** 2],
      l = Math.hypot(g[0], g[1], g[2]) || 1;
    (d = (s - 1) * Math.min(...h)), (n = g.map((v) => v / l) as Vec);
  }
  return { d, n: [0, 1, 2].map((i) => w.axes[0][i] * n[0] + w.axes[1][i] * n[1] + w.axes[2][i] * n[2]) as Vec };
}
export const wallGl = `
uniform int walls; uniform vec4 wat[${WALLS}], whalf[${WALLS}]; uniform vec3 wx[${WALLS}], wy[${WALLS}], wz[${WALLS}]; uniform float ground;
float outside(int i, vec3 p, out vec3 n){
  vec3 e=p-wat[i].xyz, h=whalf[i].xyz, q=vec3(dot(e,wx[i]),dot(e,wy[i]),dot(e,wz[i])); float d; int kind=int(wat[i].w+.5);
  if(kind==1){ float r=whalf[i].w*min(h.x,min(h.y,h.z)); vec3 o=abs(q)-h+r; float far=length(max(o,0.)), most=max(o.x,max(o.y,o.z)); if(far>0.){ d=far-r; n=max(o,0.)/far*sign(q);} else { d=most-r; n=step(vec3(most),o)*sign(q); } }
  else if(kind==2){ vec3 u=q/h; float r=max(length(u.xy),1e-5); vec3 c=vec3(u.xy-u.xy/r*.74,u.z); float s=max(length(c),1e-5); d=(s-.26)*min(h.x,min(h.y,h.z)); n=c/s; }
  else { float s=max(length(q/h),1e-5); d=(s-1.)*min(h.x,min(h.y,h.z)); n=normalize(q/(h*h)+1e-9); }
  n=wx[i]*n.x+wy[i]*n.y+wz[i]*n.z; return d;
}`;
