// Local calendar dates as 'YYYY-MM-DD'. A day changes at the player's own midnight, not at UTC midnight.

export function localDate(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const noon = (date: string) => new Date(`${date}T12:00:00`);

export function addDays(date: string, n: number): string {
  const d = noon(date);
  d.setDate(d.getDate() + n);
  return localDate(d);
}

/** Whole days from a to b. */
export const daysBetween = (a: string, b: string) => Math.round((noon(b).getTime() - noon(a).getTime()) / 86400000);

/** Day 1 is the start date. */
export const dayNumber = (start: string, today: string) => Math.max(1, daysBetween(start, today) + 1);

/** The Monday of the week a date is in. */
export const weekOf = (date: string) => addDays(date, -((noon(date).getDay() + 6) % 7));

export const niceDate = (date: string) => noon(date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
