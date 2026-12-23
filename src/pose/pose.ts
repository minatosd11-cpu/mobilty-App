// Turns the 33 body points into photo marks, rep counts and form warnings. Pure functions.
import type { Marks } from '../db/db';

export type P = { x: number; y: number; visibility: number };
const IDS = {
  L: { ear: 7, shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  R: { ear: 8, shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
};
type Joint = keyof typeof IDS.L;

/** The side that faces the camera: its points are the easiest to see. */
export function nearSide(points: P[], joints: Joint[]): 'L' | 'R' {
  const seen = (s: 'L' | 'R') => joints.reduce((n, j) => n + points[IDS[s][j]].visibility, 0);
  return seen('L') >= seen('R') ? 'L' : 'R';
}

/** First guess for the photo marks. C7 and the hip bones are not body points of the model, so they are estimated. */
export function marksFrom(points: P[], ratio: number): Marks {
  const side = IDS[nearSide(points, ['ear', 'shoulder', 'hip'])];
  const at = (i: number) => ({ x: points[i].x, y: points[i].y * ratio });
  const [ear, shoulder, hip, nose] = [at(side.ear), at(side.shoulder), at(side.hip), at(0)];
  const facing = nose.x >= ear.x ? 1 : -1;
  const neck = Math.hypot(ear.x - shoulder.x, ear.y - shoulder.y);
  const trunk = Math.hypot(hip.x - shoulder.x, hip.y - shoulder.y);
  const back = (p: { x: number; y: number }) => ({ x: p.x, y: p.y / ratio });
  return {
    ear: back(ear),
    shoulder: back(shoulder),
    c7: back({ x: shoulder.x - facing * neck * 0.35, y: shoulder.y - neck * 0.3 }),
    asis: back({ x: hip.x + facing * trunk * 0.14, y: hip.y - trunk * 0.12 }),
    psis: back({ x: hip.x - facing * trunk * 0.16, y: hip.y - trunk * 0.16 }),
  };
}

/** Angle at b in degrees, 0-180. */
export function angleAt(a: P, b: P, c: P, ratio: number): number {
  const u = Math.atan2((a.y - b.y) * ratio, a.x - b.x), v = Math.atan2((c.y - b.y) * ratio, c.x - b.x);
  const d = Math.abs(((u - v) * 180) / Math.PI) % 360;
  return d > 180 ? 360 - d : d;
}

export type FormRule = {
  camera: string; // how to place the phone
  joint: [Joint, Joint, Joint]; // the angle that counts reps
  rest: number;
  work: number; // may be above or below rest
  hold?: boolean; // count seconds in the work position instead of reps
  checks: { joint?: [Joint, Joint, Joint]; trunkMax?: number; min?: number; max?: number; text: string }[];
};
export type FormState = { angle: number | null; inWork: boolean; reps: number; heldSec: number; warning: string | null; visible: boolean };
export const FORM_START: FormState = { angle: null, inWork: false, reps: 0, heldSec: 0, warning: null, visible: false };

/** One camera frame. A rep counts when the joint reaches the work angle and comes back. */
export function formStep(s: FormState, rule: FormRule, points: P[] | null, ratio: number, dt: number): FormState {
  if (!points) return { ...s, visible: false, warning: null };
  const need = [...new Set([...rule.joint, ...rule.checks.flatMap((c) => c.joint ?? (['shoulder', 'hip'] as Joint[]))])];
  const side = IDS[nearSide(points, need)];
  if (need.some((j) => points[side[j]].visibility < 0.5)) return { ...s, visible: false, warning: null };
  const angleOf = (j: [Joint, Joint, Joint]) => angleAt(points[side[j[0]]], points[side[j[1]]], points[side[j[2]]], ratio);
  const raw = angleOf(rule.joint);
  const angle = s.angle === null ? raw : s.angle * 0.5 + raw * 0.5;
  const down = rule.work < rule.rest;
  const atWork = down ? angle <= rule.work : angle >= rule.work;
  const atRest = down ? angle >= rule.rest : angle <= rule.rest;
  const [sh, hip] = [points[side.shoulder], points[side.hip]];
  const trunk = (Math.atan2(Math.abs(sh.x - hip.x), Math.abs(hip.y - sh.y) * ratio) * 180) / Math.PI;
  const broken = rule.checks.find((c) => {
    if (c.trunkMax !== undefined) return trunk > c.trunkMax;
    const a = angleOf(c.joint!);
    return (c.min !== undefined && a < c.min) || (c.max !== undefined && a > c.max);
  });
  return {
    angle,
    visible: true,
    inWork: atWork || (s.inWork && !atRest),
    reps: !rule.hold && s.inWork && atRest ? s.reps + 1 : s.reps,
    heldSec: rule.hold && atWork && !broken ? s.heldSec + dt : s.heldSec,
    warning: broken?.text ?? null,
  };
}
