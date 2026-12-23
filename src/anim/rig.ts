// One reusable 3D rig. Every exercise is a set of key poses in animations.json; the limbs are solved with
// two-bone IK so they never stretch. Pure functions: no React Native imports, so they run under `npm test`.
// World axes: x = the way the figure faces, y = up, z = the figure's right. Units are roughly centimetres.

export type V3 = [number, number, number];

export type Pose = {
  p: V3; // pelvis position
  r: number; // spine direction in degrees: 90 upright, 0 prone, 180 supine
  roll: number; // roll around the spine (side-lying)
  yaw: number; // turn around the vertical axis
  l: number; // low-back bend, + = extension
  b: number; // upper-back bend, + = extension
  w: number; // upper-back twist, + = to the left
  n: number; // neck bend, + = back
  q: number; // neck side tilt, + = to the left
  ht: number; // head turn, + = to the left
  hd: number; // head nod, + = look up
  sh: number; // shoulders forward (+) or back (-)
  se: number; // shoulders up (+)
  hl: V3; // left hand target
  hr: V3;
  el: V3; // elbow pole [forward, up, out]
  er: V3;
  al: V3; // left ankle target, world
  ar: V3;
  kl: V3; // knee pole [forward, up, out]
  kr: V3;
  fl: number; // foot direction in degrees: 0 flat and pointing forward, -90 pointing down
  fr: number;
};

export type Key = { label: string; sec: number; breath: 'in' | 'out' | 'easy'; work?: boolean; pose: Partial<Pose> };

export type Prop =
  | { t: 'wall'; x: number }
  | { t: 'door'; x: number }
  | { t: 'chair'; x: number; y: number }
  | { t: 'roller'; at: V3 }
  | { t: 'band'; from: 'handL' | 'handR'; to: 'handL' | 'handR' | V3 }
  | { t: 'weight'; at: 'hands' | 'handR' };

export type Animation = {
  view2: 'front' | 'top';
  start?: 'front' | 'top'; // view to open with when the side view hides the movement
  hands: 'body' | 'world'; // body: [forward, up, out] from the shoulder. world: [x, y, z]
  mirror?: boolean; // done one side at a time
  glow: string[];
  props?: Prop[];
  base: Partial<Pose>;
  keys: Key[];
  wrong: Partial<Pose>; // the common mistake, laid over every key pose
};

export const LEN = { lumbar: 22, thorax: 26, neck: 17, upperArm: 28, foreArm: 27, thigh: 42, shin: 42, foot: 17 };
const SHOULDER = 17;
const HIP = 9;

const STAND: Pose = {
  p: [0, 89, 0], r: 90, roll: 0, yaw: 0, l: 0, b: 0, w: 0, n: -8, q: 0, ht: 0, hd: 8, sh: 0, se: 0,
  hl: [3, -52, 5], hr: [3, -52, 5], el: [-1, -0.2, 0.3], er: [-1, -0.2, 0.3],
  al: [0, 6, -10], ar: [0, 6, 10], kl: [1, 0, 0.1], kr: [1, 0, 0.1], fl: 0, fr: 0,
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const dist = (a: V3, b: V3) => Math.hypot(...sub(a, b));
const norm = (a: V3): V3 => mul(a, 1 / (Math.hypot(...a) || 1));
const rad = (d: number) => (d * Math.PI) / 180;

type Frame = { f: V3; u: V3; s: V3 }; // forward, up along the spine, the figure's left
const mix = (a: V3, ka: number, b: V3, kb: number) => add(mul(a, ka), mul(b, kb));
const bend = ({ f, u, s }: Frame, d: number): Frame => {
  const c = Math.cos(rad(d)), k = Math.sin(rad(d));
  return { u: mix(u, c, f, -k), f: mix(f, c, u, k), s };
};
const twist = ({ f, u, s }: Frame, d: number): Frame => {
  const c = Math.cos(rad(d)), k = Math.sin(rad(d));
  return { u, f: mix(f, c, s, k), s: mix(s, c, f, -k) };
};
const tilt = ({ f, u, s }: Frame, d: number): Frame => {
  const c = Math.cos(rad(d)), k = Math.sin(rad(d));
  return { f, u: mix(u, c, s, k), s: mix(s, c, u, -k) };
};
const spinY = (v: V3, d: number): V3 => {
  const c = Math.cos(rad(d)), k = Math.sin(rad(d));
  return [v[0] * c + v[2] * k, v[1], -v[0] * k + v[2] * c];
};
const local = (fr: Frame, v: V3, side: 1 | -1): V3 => add(add(mul(fr.f, v[0]), mul(fr.u, v[1])), mul(fr.s, v[2] * side));

/** Two-bone IK: returns the middle joint and the end, which is pulled in when the target is out of reach. */
export function solveLimb(from: V3, target: V3, a: number, b: number, pole: V3): { mid: V3; end: V3 } {
  const raw = Math.max(dist(from, target), 0.001);
  const d = Math.min(Math.max(raw, Math.abs(a - b) + 0.01), a + b - 0.01);
  const dir = norm(sub(target, from));
  const along = (a * a - b * b + d * d) / (2 * d);
  const out = Math.sqrt(Math.max(a * a - along * along, 0));
  const side = norm(sub(pole, mul(dir, dot(pole, dir))));
  return { mid: add(add(from, mul(dir, along)), mul(side, out)), end: add(from, mul(dir, d)) };
}

export type Skeleton = {
  pelvis: V3; waist: V3; c7: V3; head: V3;
  hipL: V3; hipR: V3; shL: V3; shR: V3;
  elbowL: V3; elbowR: V3; handL: V3; handR: V3;
  kneeL: V3; kneeR: V3; ankleL: V3; ankleR: V3; toeL: V3; toeR: V3;
  chest: Frame; hips: Frame; face: Frame;
};

export function solve(pose: Pose, hands: Animation['hands']): Skeleton {
  let base: Frame = {
    u: [Math.cos(rad(pose.r)), Math.sin(rad(pose.r)), 0],
    f: [Math.sin(rad(pose.r)), -Math.cos(rad(pose.r)), 0],
    s: [0, 0, -1],
  };
  base = twist(base, pose.roll);
  base = { f: spinY(base.f, pose.yaw), u: spinY(base.u, pose.yaw), s: spinY(base.s, pose.yaw) };
  const low = bend(base, pose.l);
  const chest = twist(bend(low, pose.b), pose.w);
  const neck = tilt(bend(chest, pose.n), pose.q);
  const face = twist(bend(neck, pose.hd), pose.ht);

  const pelvis = pose.p;
  const waist = add(pelvis, mul(low.u, LEN.lumbar));
  const c7 = add(waist, mul(chest.u, LEN.thorax));
  const head = add(c7, mul(neck.u, LEN.neck));
  const hipL = add(pelvis, mul(base.s, HIP));
  const hipR = add(pelvis, mul(base.s, -HIP));
  const girdle = add(c7, add(mul(chest.f, pose.sh), mul(chest.u, pose.se - 4)));
  const shL = add(girdle, mul(chest.s, SHOULDER));
  const shR = add(girdle, mul(chest.s, -SHOULDER));

  const arm = (sh: V3, h: V3, e: V3, side: 1 | -1) =>
    solveLimb(sh, hands === 'world' ? h : add(sh, local(chest, h, side)), LEN.upperArm, LEN.foreArm, local(chest, e, side));
  const L = arm(shL, pose.hl, pose.el, 1);
  const R = arm(shR, pose.hr, pose.er, -1);
  const lL = solveLimb(hipL, pose.al, LEN.thigh, LEN.shin, local(base, pose.kl, 1));
  const lR = solveLimb(hipR, pose.ar, LEN.thigh, LEN.shin, local(base, pose.kr, -1));
  // Side-lying feet point the way the body faces; otherwise fl/fr give the direction.
  const toe = (ankle: V3, d: number) => add(ankle, pose.roll ? mul(base.f, LEN.foot) : spinY([Math.cos(rad(d)) * LEN.foot, Math.sin(rad(d)) * LEN.foot - 3, 0], pose.yaw));

  return {
    pelvis, waist, c7, head, hipL, hipR, shL, shR,
    elbowL: L.mid, handL: L.end, elbowR: R.mid, handR: R.end,
    kneeL: lL.mid, ankleL: lL.end, kneeR: lR.mid, ankleR: lR.end,
    toeL: toe(lL.end, pose.fl), toeR: toe(lR.end, pose.fr),
    chest, hips: base, face,
  };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

export const fullPose = (a: Animation, key: Key, wrong = false): Pose => ({
  ...STAND, ...a.base, ...key.pose, ...(wrong ? a.wrong : {}),
});

function between(a: Pose, b: Pose, t: number): Pose {
  const out = {} as Record<string, unknown>;
  for (const k of Object.keys(a) as (keyof Pose)[]) {
    const x = a[k], y = b[k];
    out[k] = Array.isArray(x) ? x.map((v, i) => lerp(v, (y as V3)[i], t)) : lerp(x, y as number, t);
  }
  return out as Pose;
}

export const duration = (a: Animation) => a.keys.reduce((s, k) => s + k.sec, 0);

/** Which key is playing at a time, how far through it we are, and the count to show ("hold 2"). */
export function keyAt(a: Animation, time: number) {
  let t = time % duration(a);
  let i = 0;
  while (i < a.keys.length - 1 && t >= a.keys[i].sec) t -= a.keys[i++].sec;
  return { index: i, t: t / a.keys[i].sec, count: Math.floor(t) + 1 };
}

/** The figure at a time. Key i moves from the pose of key i-1 to its own pose, so the loop has no seam. */
export function poseAt(a: Animation, time: number, wrong = false): Pose {
  const { index, t } = keyAt(a, time);
  const prev = a.keys[(index + a.keys.length - 1) % a.keys.length];
  return between(fullPose(a, prev, wrong), fullPose(a, a.keys[index], wrong), ease(t));
}

/** "up 2 • hold 2 • down 3" */
export const tempoText = (a: Animation) => a.keys.map((k) => `${k.label.toLowerCase()} ${k.sec}`).join(' • ');

const flipZ = (v: V3): V3 => [v[0], v[1], -v[2]];

/** The same exercise on the other side: swap left and right, flip everything sideways. */
export function mirrored(a: Animation): Animation {
  const flip = (p: Partial<Pose>): Partial<Pose> => {
    const q = { ...STAND, ...p };
    const out: Pose = {
      ...q, p: flipZ(q.p), roll: -q.roll, yaw: -q.yaw, w: -q.w, q: -q.q, ht: -q.ht,
      hl: a.hands === 'world' ? flipZ(q.hr) : q.hr, hr: a.hands === 'world' ? flipZ(q.hl) : q.hl,
      el: q.er, er: q.el, al: flipZ(q.ar), ar: flipZ(q.al), kl: q.kr, kr: q.kl, fl: q.fr, fr: q.fl,
    };
    return out;
  };
  const swap = { handL: 'handR', handR: 'handL' } as const;
  return {
    ...a,
    base: {},
    keys: a.keys.map((k) => ({ ...k, pose: flip({ ...a.base, ...k.pose }) })),
    wrong: Object.fromEntries(
      Object.entries(flip(a.wrong)).filter(([k]) => {
        const other: Record<string, string> = { hl: 'hr', hr: 'hl', el: 'er', er: 'el', al: 'ar', ar: 'al', kl: 'kr', kr: 'kl', fl: 'fr', fr: 'fl' };
        return (other[k] ?? k) in a.wrong;
      }),
    ),
    props: a.props?.map((p) =>
      p.t === 'band' ? { ...p, from: swap[p.from], to: typeof p.to === 'string' ? swap[p.to] : flipZ(p.to) } : p,
    ),
  };
}

const MUSCLES: Record<string, (s: Skeleton) => [V3, number][]> = {
  chest: (s) => [[add(local(s.chest, [8, -9, 8], 1), s.c7), 9], [add(local(s.chest, [8, -9, 8], -1), s.c7), 9]],
  serratus: (s) => [[add(local(s.chest, [3, -16, 11], 1), s.c7), 8], [add(local(s.chest, [3, -16, 11], -1), s.c7), 8]],
  upperBack: (s) => [[add(local(s.chest, [-7, -9, 7], 1), s.c7), 9], [add(local(s.chest, [-7, -9, 7], -1), s.c7), 9]],
  lowerTraps: (s) => [[add(local(s.chest, [-8, -17, 0], 1), s.c7), 10]],
  rearShoulders: (s) => [[add(local(s.chest, [-4, 0, 1], 1), s.shL), 8], [add(local(s.chest, [-4, 0, 1], -1), s.shR), 8]],
  upperTraps: (s) => [[mul(add(s.c7, s.shL), 0.5), 8], [mul(add(s.c7, s.shR), 0.5), 8]],
  neckFront: (s) => [[add(mul(add(s.c7, s.head), 0.5), mul(s.chest.f, 4)), 8]],
  neckSide: (s) => [[add(mul(add(s.c7, s.head), 0.5), mul(s.chest.s, -4)), 8]],
  spine: (s) => [[add(s.waist, mul(s.chest.f, -7)), 9], [add(mul(add(s.waist, s.c7), 0.5), mul(s.chest.f, -8)), 9]],
  lowBack: (s) => [[add(mul(add(s.waist, s.pelvis), 0.5), mul(s.hips.f, -7)), 10]],
  abs: (s) => [[add(mul(add(s.waist, s.pelvis), 0.5), mul(s.hips.f, 7)), 10], [add(s.waist, mul(s.hips.f, 7)), 8]],
  obliques: (s) => [[add(s.waist, mul(s.hips.s, 8)), 9], [add(s.waist, mul(s.hips.s, -8)), 9]],
  glutes: (s) => [[add(s.hipL, mul(s.hips.f, -7)), 10], [add(s.hipR, mul(s.hips.f, -7)), 10]],
  hipFlexor: (s) => [[add(mix(s.hipR, 0.85, s.kneeR, 0.15), mul(s.hips.f, 5)), 10]],
  quads: (s) => [[add(mix(s.hipL, 0.5, s.kneeL, 0.5), mul(s.hips.f, 4)), 10], [add(mix(s.hipR, 0.5, s.kneeR, 0.5), mul(s.hips.f, 4)), 10]],
  hamstrings: (s) => [[add(mix(s.hipL, 0.5, s.kneeL, 0.5), mul(s.hips.f, -4)), 10], [add(mix(s.hipR, 0.5, s.kneeR, 0.5), mul(s.hips.f, -4)), 10]],
  calves: (s) => [[mix(s.kneeL, 0.6, s.ankleL, 0.4), 8], [mix(s.kneeR, 0.6, s.ankleR, 0.4), 8]],
  hips: (s) => [[s.hipL, 10], [s.hipR, 10]],
};
export const MUSCLE_NAMES = Object.keys(MUSCLES);
export const glowSpots = (names: string[], s: Skeleton) => names.flatMap((n) => MUSCLES[n](s));

export type View = 'side' | 'front' | 'top';
const CAMERA: Record<View, { yaw: number; pitch: number }> = {
  side: { yaw: 18, pitch: 8 },
  front: { yaw: -76, pitch: 6 },
  top: { yaw: 0, pitch: 78 },
};

/** World to screen: x right, y down, depth larger = closer to the viewer. */
export function project(v: V3, view: View): { x: number; y: number; d: number } {
  const { yaw, pitch } = CAMERA[view];
  const [x, y, z] = spinY(v, yaw);
  const c = Math.cos(rad(pitch)), k = Math.sin(rad(pitch));
  return { x, y: -(y * c - z * k), d: y * k + z * c };
}
