// Bodies with weight that fall, collide and stack. The engine for them, Rapier,
// is only fetched when a world has such a body.
import type R from "@dimforge/rapier3d-deterministic-compat";
import type { Mat, Vec } from "./maths";
import { pushAt, type Force, type Wave } from "./forces";
import { skinOf, type Mesh } from "./meshes";

/** So many can move at once. More would not hold the pace on every computer. */
export const MOST_BODIES = 240;
let engine: typeof R | undefined,
  asked: Promise<void> | undefined;
export let failed = "";
/** Whether the engine is here. The first time it is asked for, it is fetched. */
export function bodiesReady(): boolean {
  if (!engine && !asked)
    asked = import("@dimforge/rapier3d-deterministic-compat").then(
      async (m) => {
        const r = (m as any).default ?? m;
        await r.init();
        engine = r;
      },
      () => {
        failed = "The physics could not be fetched. Check the connection, and open the world again.";
        setTimeout(() => ((asked = undefined), (failed = "")), 15000);
      },
    );
  return !!engine;
}
export type Shape = { id: string; type: string; size: Vec; round?: number; places: { at: Vec; turn: Quat }[]; mode: string; weight: number; bounce: number; grip: number; chain: boolean; /** Stacked, so it may rest until something hits it. */ still: boolean; mesh?: Mesh; /** Someone listens for when it lands. */ heard?: boolean; /** So far it may fall before it starts over from where it began. */ fall?: number };
export type Quat = [number, number, number, number];
export function quatOf(m: Mat): Quat {
  const c = [0, 1, 2].map((i) => {
      const l = Math.hypot(m[i * 4], m[i * 4 + 1], m[i * 4 + 2]) || 1;
      return [m[i * 4] / l, m[i * 4 + 1] / l, m[i * 4 + 2] / l];
    }),
    [m00, m10, m20, m01, m11, m21, m02, m12, m22] = c.flat(),
    t = m00 + m11 + m22;
  let q: Quat;
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    q = [(m21 - m12) / s, (m02 - m20) / s, (m10 - m01) / s, s / 4];
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    q = [s / 4, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s];
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    q = [(m01 + m10) / s, s / 4, (m12 + m21) / s, (m02 - m20) / s];
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    q = [(m02 + m20) / s, (m12 + m21) / s, s / 4, (m10 - m01) / s];
  }
  const l = Math.hypot(...q) || 1;
  return q.map((v) => v / l) as Quat;
}
export function matOf(at: Vec, [x, y, z, w]: Quat, s: Vec, out: Float32Array, o = 0): Float32Array {
  out[o] = (1 - 2 * (y * y + z * z)) * s[0]; out[o + 1] = 2 * (x * y + z * w) * s[0]; out[o + 2] = 2 * (x * z - y * w) * s[0]; out[o + 3] = 0;
  out[o + 4] = 2 * (x * y - z * w) * s[1]; out[o + 5] = (1 - 2 * (x * x + z * z)) * s[1]; out[o + 6] = 2 * (y * z + x * w) * s[1]; out[o + 7] = 0;
  out[o + 8] = 2 * (x * z + y * w) * s[2]; out[o + 9] = 2 * (y * z - x * w) * s[2]; out[o + 10] = (1 - 2 * (x * x + y * y)) * s[2]; out[o + 11] = 0;
  out[o + 12] = at[0]; out[o + 13] = at[1]; out[o + 14] = at[2]; out[o + 15] = 1;
  return out;
}
type Body = { b: R.RigidBody; /** Stands as if it were built into the ground, until something hits it. */ stands?: boolean; home: { at: Vec; turn: Quat }; shape: Shape; moves: boolean; from?: { at: Vec; turn: Quat }; index: number; quiet: number };
/** Something hit something. Force is how much its speed changed. */
export type Hit = { id: string; index: number; force: number; at: Vec; /** What it hit, when that is a shape and not the floor. */ on?: { id: string; index: number } };
export type Bodies = ReturnType<typeof bodies>;
export function bodies(shapes: Shape[], ground: number | undefined) {
  const r = engine!,
    world = new r.World({ x: 0, y: 0, z: 0 }),
    all: Body[] = [],
    of = new Map<string, Body[]>(),
    byHandle = new Map<number, Body>();
  let lifting = -1,
    takes = 1;
  // Tall towers need a few more rounds than usual to stand by themselves.
  world.numSolverIterations = 10;
  if (ground !== undefined) world.createCollider(r.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, ground - 1, 0).setFriction(0.8));
  for (const s of shapes) {
    const [a, b, c] = s.size,
      list: Body[] = [],
      hull = (s.type === "mesh" || s.type === "letter") && s.mesh ? new Float32Array(skinOf(s.mesh, 160, 3).flatMap(({ at }) => at.map((v, i) => v * s.size[i]))) : undefined;
    s.places.forEach((home, i) => {
      const stands = s.still && s.mode === "falls";
      const moves = s.mode !== "stands still" && !(s.chain && i === 0),
        desc = moves && !stands ? r.RigidBodyDesc.dynamic() : r.RigidBodyDesc.kinematicPositionBased(),
        body = world.createRigidBody(desc.setTranslation(...home.at).setRotation({ x: home.turn[0], y: home.turn[1], z: home.turn[2], w: home.turn[3] }).setLinearDamping(s.mode === "floats" ? 0.6 : 0.05).setAngularDamping(s.mode === "floats" ? 0.6 : 0.15));
      const parts: R.ColliderDesc[] =
        s.type === "torus" ? Array.from({ length: 12 }, (_, k) => r.ColliderDesc.ball(0.26 * Math.min(a, b, c)).setTranslation(Math.cos((k * Math.PI) / 6) * 0.74 * a, Math.sin((k * Math.PI) / 6) * 0.74 * b, 0))
        : s.type === "box" ? [s.round ? r.ColliderDesc.roundCuboid(...([a * 0.995, b * 0.998, c * 0.995].map((x) => Math.max(1e-3, x - s.round! * 0.99 * Math.min(a, b, c))) as Vec), s.round * 0.99 * Math.min(a, b, c)) : r.ColliderDesc.cuboid(a * 0.995, b * 0.998, c * 0.995)]
        : s.type === "plane" ? [r.ColliderDesc.cuboid(a, b, 0.03)]
        : [(hull && r.ColliderDesc.convexHull(hull)) || r.ColliderDesc.ball(Math.min(a, b, c))];
      for (const p of parts) world.createCollider(p.setDensity(s.weight / Math.max(1e-4, 8 * a * b * c) / parts.length).setRestitution(s.bounce).setFriction(s.grip), body);
      const one: Body = { b: body, home, shape: s, moves, stands, index: i, quiet: 0 };
      if (s.chain && i) {
        const before = list[i - 1],
          half = (before.home.at[1] - home.at[1]) / 2;
        world.createImpulseJoint(r.JointData.spherical({ x: 0, y: -half, z: 0 }, { x: 0, y: half, z: 0 }), before.b, body, true);
      }
      list.push(one);
      all.push(one);
      byHandle.set(body.handle, one);
    });
    of.set(s.id, list);
  }
  const at = (b: R.RigidBody): Vec => {
      const t = b.translation();
      return [t.x, t.y, t.z];
    },
    turn = (b: R.RigidBody): Quat => {
      const q = b.rotation();
      return [q.x, q.y, q.z, q.w];
    };
  const near = (a: Body, b: Body) => {
    const [p, q] = [at(a.b), at(b.b)];
    return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < Math.max(...a.shape.size) + Math.max(...b.shape.size);
  };
  /** The shape that a body leans on or has just struck. */
  const against = (b: Body): Hit["on"] => {
    let found: Body | undefined;
    for (let i = 0; i < b.b.numColliders() && !found; i++)
      world.contactPairsWith(b.b.collider(i), (o) => {
        const other = byHandle.get(o.parent()?.handle ?? -1);
        // Between two that touch it, what stands still is what it landed on.
        if (other && other !== b && (!found || (found.moves && !other.moves))) found = other;
      });
    return found && { id: found.shape.id, index: found.index };
  };
  return {
    count: all.filter((b) => b.moves).length,
    awake: () => all.filter((b) => b.moves && !b.stands && !b.b.isSleeping()).length,
    /** Lift everything back to where it began. */
    lift(time: number) {
      // What still stands needs no building, and is ready for the very next strike.
      if (!all.some((b) => b.moves && !b.stands)) return;
      lifting = 0;
      takes = time;
      for (const b of all) if (b.moves && !b.stands) (b.from = { at: at(b.b), turn: turn(b.b) }), b.b.setBodyType(r.RigidBodyType.KinematicPositionBased, true);
    },
    lead(id: string, places: { at: Vec; turn: Quat }[]) {
      of.get(id)?.forEach((b, i) => {
        if (b.moves || !places[i]) return;
        const { at: p, turn: q } = places[i];
        b.b.setNextKinematicTranslation({ x: p[0], y: p[1], z: p[2] });
        b.b.setNextKinematicRotation({ x: q[0], y: q[1], z: q[2], w: q[3] });
      });
    },
    /** Where one of them is, which way it is turned, and how fast it goes. */
    pose(id: string) {
      const b = of.get(id)?.find((o) => o.moves);
      if (!b) return;
      const v = b.b.linvel();
      return { at: at(b.b), turn: turn(b.b), speed: Math.hypot(v.x, v.y, v.z) };
    },
    /** With `everyone` all that moves is listened to, and not only what has a sound of its own. */
    /** All the bodies of a thing, also of a word, which has one for every letter. */
    keys: (id: string) => all.flatMap((b, i) => (b.shape.id === id || b.shape.id.startsWith(id + "/") ? [i] : [])),
    home: (key: number) => all[key].home.at,
    /** How a body moves right now. What stands still, or is being carried, has no mass that can be pulled. */
    end(key: number) {
      const b = all[key],
        v = b.b.linvel();
      return { at: at(b.b), vel: [v.x, v.y, v.z] as Vec, mass: b.moves && !b.stands && !b.from ? b.b.mass() : 0 };
    },
    find: (id: string, index: number) => all.findIndex((b) => b.shape.id === id && b.index === index),
    /** A push from something that is not a body. What sleeps only wakes for one that can be felt. */
    push(key: number, by: Vec) {
      const b = all[key];
      if (!b.moves || b.stands || b.from) return;
      const hard = Math.hypot(...by) / b.b.mass();
      if (b.b.isSleeping() && hard < 0.12) return;
      b.b.applyImpulse({ x: by[0], y: by[1], z: by[2] }, true);
    },
    /** How it lies in the world, for water that is to lift it. What is held in place has no mass. */
    stance(key: number) {
      const b = all[key],
        v = b.b.linvel();
      return { id: b.shape.id, index: b.index, at: at(b.b), turn: turn(b.b), vel: [v.x, v.y, v.z] as Vec, mass: b.moves && !b.stands && !b.from ? b.b.mass() : 0, shape: b.shape };
    },
    /** Pushes from water, each at a place of its own. The water also slows how it turns. */
    float(key: number, pulls: { by: Vec; at: Vec }[], calm: number) {
      const { b } = all[key],
        w = b.angvel();
      for (const { by: [x, y, z], at: [i, j, k] } of pulls) b.applyImpulseAtPoint({ x, y, z }, { x: i, y: j, z: k }, true);
      b.setAngvel({ x: w.x * calm, y: w.y * calm, z: w.z * calm }, true);
    },
    size: all.length,
    /** `also` pulls and pushes after everything else, and before anything moves. */
    step(dt: number, forces: Force[], waves: Wave[], falls: number, everyone = false, also?: () => void) {
      world.timestep = dt;
      if (lifting >= 0) {
        lifting += dt;
        const k = Math.min(1, lifting / takes);
        all.forEach((b, i) => {
          if (!b.from) return;
          // From the bottom and up, so that nothing passes through what stands already.
          const own = Math.max(0, Math.min(1, k * 1.6 - (0.6 * i) / all.length)),
            e = own * own * (3 - 2 * own),
            f = b.from,
            h = b.home,
            sign = f.turn.reduce((n, v, j) => n + v * h.turn[j], 0) < 0 ? -1 : 1,
            q = f.turn.map((v, j) => v + (h.turn[j] * sign - v) * e),
            l = Math.hypot(...q) || 1,
            p = f.at.map((v, j) => v + (h.at[j] - v) * e + (j === 1 ? Math.sin(e * Math.PI) * 0.25 : 0));
          b.b.setNextKinematicTranslation({ x: p[0], y: p[1], z: p[2] });
          b.b.setNextKinematicRotation({ x: q[0] / l, y: q[1] / l, z: q[2] / l, w: q[3] / l });
        });
        if (k >= 1) {
          lifting = -1;
          for (const b of all)
            if (b.from) {
              b.from = undefined;
              if (b.shape.still && b.shape.mode === "falls") {
                b.stands = true;
                continue;
              }
              b.b.setBodyType(r.RigidBodyType.Dynamic, false);
              b.b.setTranslation({ x: b.home.at[0], y: b.home.at[1], z: b.home.at[2] }, false);
              b.b.setRotation({ x: b.home.turn[0], y: b.home.turn[1], z: b.home.turn[2], w: b.home.turn[3] }, false);
              b.b.setLinvel({ x: 0, y: 0, z: 0 }, false);
              b.b.setAngvel({ x: 0, y: 0, z: 0 }, false);
              b.b.wakeUp();
            }
        }
      }
      if (lifting < 0)
        for (const b of all) {
          // One push is enough for all of it to come loose.
          if (!b.stands) continue;
          const a = pushAt([], waves, at(b.b));
          if (Math.hypot(a[0], a[1], a[2]) < 0.6 && !all.some((o) => o.moves && !o.stands && !o.b.isSleeping() && near(b, o))) continue;
          for (const o of all) if (o.shape === b.shape && o.stands) (o.stands = false), o.b.setBodyType(r.RigidBodyType.Dynamic, true);
        }
      if (lifting < 0)
        all.forEach((b, i) => {
          if (!b.moves || b.stands) return;
          const p = at(b.b),
            still = b.b.isSleeping(),
            a = pushAt(forces, waves, p),
            hard = Math.hypot(a[0], a[1], a[2]);
          // What sleeps goes on sleeping, until something really pushes it.
          if (still && hard < 0.6) return;
          const m = b.b.mass() * dt,
            s = b.shape.size[0] * 0.35,
            u = [Math.sin(i * 12.9) * s, Math.sin(i * 78.2) * s, Math.sin(i * 37.7) * s];
          if (hard > 1e-4) b.b.applyImpulseAtPoint({ x: a[0] * m, y: a[1] * m, z: a[2] * m }, { x: p[0] + u[0], y: p[1] + u[1], z: p[2] + u[2] }, true);
          if (b.shape.mode === "falls") b.b.applyImpulse({ x: 0, y: -falls * m, z: 0 }, false);
          const over = !!b.shape.fall && b.home.at[1] - p[1] > b.shape.fall;
          if (over) (b.b.setRotation({ x: b.home.turn[0], y: b.home.turn[1], z: b.home.turn[2], w: b.home.turn[3] }, true), b.b.setAngvel({ x: 0, y: 0, z: 0 }, true));
          if (over || Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[2]) > 120) {
            b.b.setTranslation({ x: b.home.at[0], y: b.home.at[1], z: b.home.at[2] }, true);
            b.b.setLinvel({ x: 0, y: 0, z: 0 }, true);
          }
        });
      if (lifting < 0) also?.();
      const listen = lifting < 0 ? all.filter((b) => (everyone || b.shape.heard) && b.moves && !b.stands && !b.b.isSleeping()) : [],
        before = listen.map((b) => b.b.linvel()),
        hits: Hit[] = [];
      world.step();
      // Only a collision changes the speed inside a step, since every push was given before it.
      listen.forEach((b, i) => {
        b.quiet = Math.max(0, b.quiet - dt);
        const v = b.b.linvel(),
          force = Math.hypot(v.x - before[i].x, v.y - before[i].y, v.z - before[i].z);
        if (force < 0.45 || b.quiet) return;
        b.quiet = 0.12;
        hits.push({ id: b.shape.id, index: b.index, force, at: at(b.b), on: against(b) });
      });
      return hits;
    },
    write(id: string, out: Float32Array) {
      const list = of.get(id);
      list?.forEach((b, i) => matOf(at(b.b), turn(b.b), b.shape.size, out, i * 16));
      return list?.length ?? 0;
    },
    free: () => world.free(),
  };
}
