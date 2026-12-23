// Decides which reminders to send. Pure: at most 3 a day in total, none in quiet hours.
import { BOSS_DAYS } from '../game/rules.ts';

export type Reminder = { at: Date; title: string; body: string };
type Prefs = { reminders: number; quietStart: number; quietEnd: number; calm: boolean; deskSince: number | null };

export const isQuiet = (hour: number, from: number, to: number) =>
  from === to ? false : from < to ? hour >= from && hour < to : hour >= from || hour < to;

const HOURS = [9, 14, 19];
const AHEAD = 14; // stop after 2 weeks without opening the app
export const DESK_MINUTES = 90;

export function planReminders(day: number, questDone: boolean, p: Prefs, now: Date): Reminder[] {
  if (p.reminders === 0) return [];
  const today = [now.getFullYear(), now.getMonth(), now.getDate()] as const;
  const out: Reminder[] = [];
  const say = (system: string, calm: string) => (p.calm ? calm : system);
  const title = say('[SYSTEM]', 'ALIGN');
  const hours = HOURS.filter((h) => !isQuiet(h, p.quietStart, p.quietEnd));

  for (let i = 0; i < AHEAD; i++) {
    const d = day + i;
    const list: Reminder[] = [];
    const add = (hour: number, body: string) => {
      const at = new Date(today[0], today[1], today[2] + i, hour, 0, 0);
      if (at > now && list.length < Math.min(p.reminders, 3)) list.push({ at, title, body });
    };
    // From day 43 the habit carries more of the load: one reminder a day is enough.
    const times = d >= 43 ? hours.slice(0, 1) : hours;
    if (BOSS_DAYS.includes(d + 2) && hours[0] !== undefined)
      add(hours[0], say('Boss Battle in 2 days. Prepare your body, Player.', 'Your re-test is in 2 days.'));
    if (!(i === 0 && questDone))
      for (const h of times) {
        if (list.some((r) => r.at.getHours() === h)) continue;
        add(h, h === times[0]
          ? say('The Daily Quest has arrived. Time limit: 23:59.', 'Your exercises for today are ready.')
          : say('Daily Quest still open. A few minutes are enough.', 'You still have time for a short session today.'));
      }
    if (i === 0 && p.deskSince !== null) {
      const at = new Date(p.deskSince + DESK_MINUTES * 60000);
      if (at > now && !isQuiet(at.getHours(), p.quietStart, p.quietEnd)) {
        if (list.length >= 3) list.pop();
        list.push({ at, title: say('[WARNING]', 'ALIGN'), body: say('Desk time exceeds 90 minutes. Hidden Quest unlocked.', 'You have been sitting for 90 minutes. Time for a 1-minute reset.') });
      }
    }
    out.push(...list);
  }
  return out;
}
