// Typed access to the editable JSON content.
import type { Animation } from '../anim/rig';
import { duration } from '../anim/rig';
import type { Metric } from '../measure/measure';
import type { ClassId, Content, Exercise, Program, Skill } from '../training/plan';
import type { FormRule } from '../pose/pose';
import animationsJson from './animations.json';
import exercisesJson from './exercises.json';
import formJson from './form.json';
import gameJson from './game.json';
import metricsJson from './metrics.json';
import phasesJson from './phases.json';
import programsJson from './programs.json';
import skillsJson from './skills.json';
import sourcesJson from './sources.json';

export const animations = animationsJson as unknown as Record<string, Animation>;
export const content: Content = {
  exercises: exercisesJson as Exercise[],
  programs: programsJson as Program[],
  skills: skillsJson as Skill[],
};
export const metrics = metricsJson as unknown as Metric[];
export const sources = sourcesJson as Record<string, { title: string; url: string }>;
export const formRules = formJson as unknown as Record<string, FormRule>;
export const phases = phasesJson;
export const classes = gameJson.classes as { id: ClassId; name: string; text: string }[];
export const titles = gameJson.titles;
export const loot = gameJson.loot as { id: string; kind: 'theme' | 'aura' | 'skin'; name: string; color: string }[];

export const exercise = (id: string) => content.exercises.find((e) => e.id === id)!;
export const metric = (id: string) => metrics.find((m) => m.id === id)!;
export const repSec = (id: string) => duration(animations[id]);
export const phaseFor = (day: number) => phases.find((p) => day >= p.from && (p.to === null || day <= p.to))!;

/** The re-test list for the chosen programs. Automatic metrics (pain, walking) are not measured by hand. */
export const testMetrics = (targets: string[]) => {
  const ids = content.programs.filter((p) => targets.includes(p.id)).flatMap((p) => p.metrics);
  return metrics.filter((m) => ids.includes(m.id) && m.input !== 'auto');
};
