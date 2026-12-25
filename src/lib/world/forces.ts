// What pushes and pulls in a world. The same sums are written twice, for the
// graphics card that moves the dust and for the bodies and cloth that move here.
import type { Vec } from "./maths";

export type Force = { kind: 0 | 1 | 2 | 3 | 4; at: Vec; way: Vec; strength: number; reach: number; detail: number; phase: number };
/** A push that travels outwards from where something struck. Force is the speed it leaves behind. */
export type Wave = { at: Vec; r: number; force: number; speed: number; reach: number; wide: number };
export const MOST = 8;

/** A flow without beginning or end, so that nothing gathers in it. */
function flow(x: number, y: number, z: number, t: number): Vec {
  return [
    Math.sin(y + t) + Math.cos(z * 1.3 - t * 0.7) + 0.5 * Math.sin(y * 2.3 - z * 1.9 + t * 1.3),
    Math.sin(z + t * 0.9) + Math.cos(x * 1.3 + t * 0.8) + 0.5 * Math.sin(z * 2.3 - x * 1.9 - t * 1.1),
    Math.sin(x - t * 0.8) + Math.cos(y * 1.3 + t) + 0.5 * Math.sin(x * 2.3 - y * 1.9 + t * 0.9),
  ];
}
export function pushAt(forces: Force[], waves: Wave[], p: Vec): Vec {
  const a: Vec = [0, 0, 0];
  for (const f of forces) {
    if (f.kind === 2) {
      for (let i = 0; i < 3; i++) a[i] += f.way[i] * f.strength;
      continue;
    }
    const d: Vec = [f.at[0] - p[0], f.at[1] - p[1], f.at[2] - p[2]];
    if (f.kind === 3) {
      const q = flow(p[0] * f.detail, p[1] * f.detail, p[2] * f.detail, f.phase);
      for (let i = 0; i < 3; i++) a[i] += q[i] * f.strength;
      continue;
    }
    if (f.kind === 1) {
      const [n, along] = [f.way, d[0] * f.way[0] + d[1] * f.way[1] + d[2] * f.way[2]];
      const e = [d[0] - n[0] * along, d[1] - n[1] * along, d[2] - n[2] * along],
        r = Math.hypot(e[0], e[1], e[2]) + 1e-4,
        k = (f.strength * Math.min(1, r / 0.25)) / (r * (1 + (r / f.reach) ** 2 + (along / f.reach) ** 2));
      a[0] += (e[1] * n[2] - e[2] * n[1]) * k;
      a[1] += (e[2] * n[0] - e[0] * n[2]) * k;
      a[2] += (e[0] * n[1] - e[1] * n[0]) * k;
      continue;
    }
    const r = Math.hypot(d[0], d[1], d[2]) + 1e-4,
      k = (f.strength * Math.min(1, r / 0.3)) / (r * (1 + (r / f.reach) ** 2));
    for (let i = 0; i < 3; i++) a[i] += d[i] * k;
  }
  for (const w of waves) {
    const d = [p[0] - w.at[0], p[1] - w.at[1], p[2] - w.at[2]],
      r = Math.hypot(d[0], d[1], d[2]) + 1e-4,
      x = (r - w.r) / w.wide;
    if (x > 3 || x < -3) continue;
    const k = (Math.exp(-x * x) * w.force * w.speed) / (w.wide * 1.7725 * (1 + (r / w.reach) ** 2) * r);
    for (let i = 0; i < 3; i++) a[i] += d[i] * k;
  }
  return a;
}
export const forceGl = `
uniform int forces, waves; uniform vec4 fa[${MOST}], fb[${MOST}], fc[${MOST}], wa[${MOST}], wb[${MOST}];
vec3 flow(vec3 p, float t){ return vec3(
  sin(p.y+t)+cos(p.z*1.3-t*.7)+.5*sin(p.y*2.3-p.z*1.9+t*1.3),
  sin(p.z+t*.9)+cos(p.x*1.3+t*.8)+.5*sin(p.z*2.3-p.x*1.9-t*1.1),
  sin(p.x-t*.8)+cos(p.y*1.3+t)+.5*sin(p.x*2.3-p.y*1.9+t*.9)); }
vec3 pushAt(vec3 p, out float struck){
  vec3 a=vec3(0); struck=0.;
  for(int i=0;i<forces;i++){
    int kind=int(fa[i].w+.5); float s=fb[i].w, reach=fc[i].x; vec3 d=fa[i].xyz-p;
    if(kind==2) a+=fb[i].xyz*s;
    else if(kind==3) a+=flow(p*fc[i].y,fc[i].z)*s;
    else if(kind==1){ vec3 n=fb[i].xyz; float along=dot(d,n); vec3 e=d-n*along; float r=length(e)+1e-4;
      a+=cross(e,n)*s*min(1.,r/.25)/(r*(1.+(r*r+along*along)/(reach*reach))); }
    else { float r=length(d)+1e-4; a+=d*s*min(1.,r/.3)/(r*(1.+r*r/(reach*reach))); }
  }
  for(int i=0;i<waves;i++){
    vec3 d=p-wa[i].xyz; float r=length(d)+1e-4, x=(r-wa[i].w)/wb[i].z, k=exp(-x*x)*wb[i].x*wb[i].y/(wb[i].z*1.7725*(1.+r*r/(wb[i].w*wb[i].w)));
    a+=d/r*k; struck+=abs(k);
  }
  return a;
}`;
