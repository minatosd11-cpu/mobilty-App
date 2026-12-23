import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Line, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { duration, fullPose, glowSpots, keyAt, poseAt, project, solve, type Animation, type Skeleton, type V3, type View } from './rig';

/** Seconds since start, about 30 updates a second while running. The workout counts reps from the same clock. */
export function useClock(running: boolean, speed = 1) {
  const [time, setTime] = useState(0);
  const speedRef = useRef(speed);
  speedRef.current = speed;
  useEffect(() => {
    if (!running) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const step = ((now - last) / 1000) * speedRef.current;
      last = now;
      setTime((t) => t + step);
    }, 33);
    return () => clearInterval(id);
  }, [running]);
  return [time, setTime] as const;
}

const SKIN = '#c8d3e6';
const HAIR = '#0a0f1c';

/** Outline of two circles joined together: one body part. */
function capsule(a: { x: number; y: number }, ra: number, b: { x: number; y: number }, rb: number) {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const ring = (c: { x: number; y: number }, r: number) => `M${c.x - r},${c.y}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0Z`;
  if (d < 0.5) return ring(ra > rb ? a : b, Math.max(ra, rb));
  const nx = -(b.y - a.y) / d, ny = (b.x - a.x) / d;
  return (
    ring(a, ra) + ring(b, rb) +
    `M${a.x + nx * ra},${a.y + ny * ra}L${b.x + nx * rb},${b.y + ny * rb}L${b.x - nx * rb},${b.y - ny * rb}L${a.x - nx * ra},${a.y - ny * ra}Z`
  );
}

type Part = { d: number; node: ReactNode };

function body(s: Skeleton, view: View, colors: { suit: string; far: string; edge: string; ghost?: boolean }, key: string): Part[] {
  const P = (v: V3) => project(v, view);
  const limb = (id: string, chain: [V3, number][], far: boolean): Part => {
    const pts = chain.map(([v, r]) => ({ ...P(v), r }));
    const path = pts.slice(1).map((p, i) => capsule(pts[i], pts[i].r, p, p.r)).join('');
    const fill = far ? colors.far : colors.suit;
    return {
      d: pts.reduce((n, p) => n + p.d, 0) / pts.length,
      node: (
        <G key={key + id}>
          {!colors.ghost && <Path d={path} fill={colors.edge} stroke={colors.edge} strokeWidth={1.8} />}
          <Path d={path} fill={fill} />
        </G>
      ),
    };
  };
  const nearIsRight = P(s.shR).d >= P(s.shL).d;
  const arm = (id: 'L' | 'R') =>
    limb(`arm${id}`, [[s[`sh${id}`], 5.6], [s[`elbow${id}`], 4.3], [s[`hand${id}`], 3.4]], (id === 'R') !== nearIsRight);
  const leg = (id: 'L' | 'R') =>
    limb(`leg${id}`, [[s[`hip${id}`], 8.6], [s[`knee${id}`], 5.8], [s[`ankle${id}`], 4], [s[`toe${id}`], 3]], (id === 'R') !== nearIsRight);

  const v = (a: V3, b: V3, k: number): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const mid = v(s.waist, s.chest.u, 15);
  const torso = limb('torso', [
    [s.hipL, 8.5], [s.hipR, 8.5], [s.pelvis, 9.5], [s.waist, 8.6], [mid, 10.5], [v(s.c7, s.chest.u, -6), 8.5], [v(s.shL, s.chest.s, -4), 6], [v(s.shR, s.chest.s, 4), 6], [mid, 10.5],
  ], false);
  const neck = limb('neck', [[s.c7, 5], [v(s.head, s.face.u, -4), 4.4]], false);

  const hair = P(v(v(s.head, s.face.f, -1.8), s.face.u, 1.6));
  const face = P(v(v(s.head, s.face.f, 2.6), s.face.u, -1));
  const eye = (side: number) => P(v(v(v(s.head, s.face.f, 9.6), s.face.s, side), s.face.u, -0.5));
  const looksAway = P(v(s.head, s.face.f, 10)).d < P(s.head).d - 6;
  const [e1, e2] = [eye(4.2), eye(-4.2)];
  const head: Part = {
    d: P(s.head).d + 1,
    node: colors.ghost ? (
      <Circle key={`${key}head`} cx={hair.x} cy={hair.y} r={10} fill={colors.suit} />
    ) : (
      <G key={`${key}head`}>
        <Circle cx={hair.x} cy={hair.y} r={10.6} fill={colors.edge} />
        {looksAway ? null : <Circle cx={hair.x} cy={hair.y} r={9.8} fill={HAIR} />}
        <Circle cx={face.x} cy={face.y} r={8} fill={SKIN} />
        {looksAway ? (
          <Circle cx={hair.x} cy={hair.y} r={9.8} fill={HAIR} />
        ) : (
          <Line x1={e1.x} y1={e1.y} x2={e2.x} y2={e2.y} stroke={colors.edge} strokeWidth={2.6} strokeLinecap="round" />
        )}
      </G>
    ),
  };
  torso.d -= 1;
  return [torso, neck, head, arm('L'), arm('R'), leg('L'), leg('R')];
}

function scenery(a: Animation, view: View): ReactNode[] {
  const P = (v: V3) => project(v, view);
  const quad = (pts: V3[]) => `M${pts.map((v) => `${P(v).x},${P(v).y}`).join('L')}Z`;
  const line = (k: string, x: V3, y: V3, w = 2) => (
    <Line key={k} x1={P(x).x} y1={P(x).y} x2={P(y).x} y2={P(y).y} stroke="#4a6184" strokeWidth={w} strokeLinecap="round" />
  );
  return (a.props ?? []).flatMap((p, i): ReactNode[] => {
    if (p.t === 'wall')
      return [<Path key={i} d={quad([[p.x, 0, -48], [p.x, 185, -48], [p.x, 185, 48], [p.x, 0, 48]])} fill="#1a2740" stroke="#4a6184" strokeWidth={1} opacity={0.75} />];
    if (p.t === 'door') return [line(`${i}a`, [p.x, 0, -50], [p.x, 185, -50], 5), line(`${i}b`, [p.x, 0, 50], [p.x, 185, 50], 5), line(`${i}c`, [p.x, 185, -50], [p.x, 185, 50], 5)];
    if (p.t === 'chair')
      return [
        <Path key={i} d={quad([[p.x - 20, p.y, -20], [p.x + 20, p.y, -20], [p.x + 20, p.y, 20], [p.x - 20, p.y, 20]])} fill="#22314f" stroke="#4a6184" strokeWidth={2} />,
        ...[[-18, -18], [18, -18], [-18, 18], [18, 18]].map(([x, z], n) => line(`${i}-${n}`, [p.x + x, p.y, z], [p.x + x, 0, z])),
      ];
    if (p.t === 'roller') {
      const [x, y, z] = p.at;
      return [<Path key={i} d={capsule(P([x, y, z - 24]), 7, P([x, y, z + 24]), 7)} fill="#33486e" stroke="#6d8ab8" strokeWidth={1} />];
    }
    return [];
  });
}

function gear(a: Animation, s: Skeleton, view: View): Part[] {
  const P = (v: V3) => project(v, view);
  return (a.props ?? []).flatMap((p, i): Part[] => {
    if (p.t === 'band') {
      const from = P(s[p.from]), to = P(typeof p.to === 'string' ? s[p.to] : p.to);
      return [{ d: Math.max(from.d, to.d) + 2, node: <Line key={`g${i}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#ffc857" strokeWidth={2.4} strokeLinecap="round" /> }];
    }
    if (p.t === 'weight') {
      const at = p.at === 'handR' ? P(s.handR) : P([(s.handL[0] + s.handR[0]) / 2, s.handL[1], (s.handL[2] + s.handR[2]) / 2]);
      const low = p.at === 'handR' ? 11 : 0;
      return [{ d: at.d + 3, node: <Rect key={`g${i}`} x={at.x - 7} y={at.y - 6 + low} width={14} height={14} rx={3} fill="#54627c" stroke="#ffc857" strokeWidth={1.2} /> }];
    }
    return [];
  });
}

/** Everything the movement touches, so the camera stays still while the figure moves. */
function frame(a: Animation, view: View) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const k of a.keys) {
    const s = solve(fullPose(a, k), a.hands);
    const top: V3 = [s.head[0] + s.face.u[0] * 11, s.head[1] + s.face.u[1] * 11, s.head[2] + s.face.u[2] * 11];
    for (const v of [s.pelvis, s.c7, top, s.head, s.handL, s.handR, s.elbowL, s.elbowR, s.kneeL, s.kneeR, s.toeL, s.toeR, s.ankleL, s.ankleR]) {
      const p = project(v, view);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
  }
  const w = Math.max(x1 - x0 + 40, 150), h = Math.max(y1 - y0 + 34, 110);
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h, floor: { x: (x0 + x1) / 2, w: w * 0.46 } };
}

export function Figure({
  animation, time, view, wrong = false, height = 260, accent, suit = '#1c2c4e', aura,
}: {
  animation: Animation;
  time: number;
  view: View;
  wrong?: boolean;
  height?: number;
  accent: string;
  suit?: string;
  aura?: string | null;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const f = useMemo(() => frame(animation, view), [animation, view]);
  const s = solve(poseAt(animation, time), animation.hands);
  const working = animation.keys[keyAt(animation, time).index].work;
  const phase = (time % duration(animation)) * 3;
  const parts = [
    ...body(s, view, { suit, far: '#0f182d', edge: accent }, 'b'),
    ...gear(animation, s, view),
  ].sort((a, b) => a.d - b.d);
  const spots = glowSpots(animation.glow, s).map(([v, r]) => ({ ...project(v, view), r }));
  const ground = project([0, 0, 0], view);
  const middle = project(s.waist, view);

  return (
    <Svg width="100%" height={height} viewBox={`${f.x} ${f.y} ${f.w} ${f.h}`} accessibilityLabel="Animated exercise demonstration">
      <Defs>
        <RadialGradient id={`m${id}`}>
          <Stop offset="0" stopColor={accent} stopOpacity={0.95} />
          <Stop offset="0.55" stopColor={accent} stopOpacity={0.55} />
          <Stop offset="1" stopColor={accent} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`a${id}`}>
          <Stop offset="0" stopColor={aura ?? accent} stopOpacity={0.38} />
          <Stop offset="1" stopColor={aura ?? accent} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      {view !== 'top' && <Ellipse cx={f.floor.x} cy={ground.y + 2} rx={f.floor.w} ry={7} fill={accent} opacity={0.12} />}
      {aura && <Ellipse cx={middle.x} cy={middle.y} rx={70} ry={70} fill={`url(#a${id})`} />}
      {scenery(animation, view)}
      {parts.map((p) => p.node)}
      {spots.map((p, i) => (
        <Circle key={i} cx={p.x} cy={p.y} r={p.r * 1.15} fill={`url(#m${id})`} opacity={working ? 0.8 + 0.2 * Math.sin(phase) : 0.22} />
      ))}
      {wrong && (
        <G opacity={0.55}>
          {body(solve(poseAt(animation, time, true), animation.hands), view, { suit: '#ff5a6a', far: '#ff5a6a', edge: '#ff5a6a', ghost: true }, 'w').map((p) => p.node)}
        </G>
      )}
    </Svg>
  );
}
