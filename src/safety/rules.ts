// Pure safety rules. No React Native imports, so they run under `npm test`.

export type Answers = Record<string, boolean>;

export type ScreeningResult = 'clear' | 'clearance-advised';
export type RedFlagResult = 'clear' | 'blocked';

/** Any "yes" on the PAR-Q style screen means: get clinician clearance first. */
export function screeningResult(answers: Answers): ScreeningResult {
  return Object.values(answers).some(Boolean) ? 'clearance-advised' : 'clear';
}

/** Any red flag blocks training. */
export function redFlagResult(answers: Answers): RedFlagResult {
  return Object.values(answers).some(Boolean) ? 'blocked' : 'clear';
}

/** Spec: show the red-flag list whenever pain is logged as 7 or more. */
export function needsRedFlagCheck(painScore: number): boolean {
  return painScore >= 7;
}
