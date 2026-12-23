import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { useSQLiteContext } from 'expo-sqlite';
import { content, loot, metrics } from '../content';
import * as store from '../db/db';
import { localDate } from '../game/dates';
import { chestDrops, exerciseXp, XP, type SessionKind } from '../game/rules';
import { syncReminders } from '../system/reminders';
import { stepDown } from '../training/plan';
import { derive, type Player } from './derive';

export type Rewards = { xp: number; quest: boolean; chest: { name: string; kind: string; color: string } | null };

type Ctx = store.Snapshot & {
  player: Player;
  quest: store.Quest;
  refresh: () => Promise<void>;
  save: (patch: Partial<store.Settings>) => Promise<void>;
  finishSession: (kind: SessionKind, pain: number | null, minutes: number, done: store.ExerciseDone[]) => Promise<Rewards>;
  tickTask: (id: store.Task['id']) => Promise<Rewards>;
};
const Context = createContext<Ctx | null>(null);
export const usePlayer = () => useContext(Context)!;

function questFor(s: store.Snapshot, p: Player): store.Quest {
  const programs = content.programs.filter((x) => s.profile.targets.includes(x.id as store.Target));
  const cues = programs.flatMap((x) => x.habitCues);
  const cue = (n: number) => cues[(p.day * 2 + n) % cues.length];
  return {
    date: p.today,
    kind: p.main,
    cleared: false,
    tasks: [
      { id: 'session', text: p.main === 'full' ? 'Finish your full session' : 'Finish the 5-minute micro-quest', done: false },
      { id: 'habit', text: cue(0), done: false },
      { id: 'habit2', text: cue(1), done: false },
      ...(programs.some((x) => x.dailyWalk) ? [{ id: 'walk' as const, text: 'Walk for 10 minutes or more', done: false }] : []),
    ],
  };
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const db = useSQLiteContext();
  const [snap, setSnap] = useState<store.Snapshot | null>(null);
  const [today, setToday] = useState(localDate());

  const load = useCallback(async () => {
    const s = await store.readAll(db);
    const now = localDate();
    if (s.profile.onboardedAt && !s.quests.some((q) => q.date === now)) {
      const q = questFor(s, derive(s, now, metrics));
      await store.saveQuest(db, q);
      s.quests.push(q);
    }
    setToday(now);
    setSnap(s);
    return s;
  }, [db]);

  useEffect(() => {
    load();
    // Coming back after midnight must show the new day.
    const sub = AppState.addEventListener('change', (state) => state === 'active' && load());
    return () => sub.remove();
  }, [load]);

  const value = useMemo<Ctx | null>(() => {
    if (!snap) return null;
    const player = derive(snap, today, metrics);
    const quest = snap.quests.find((q) => q.date === today) ?? questFor(snap, player);
    const refresh = async () => {
      await load();
    };

    /** Marks tasks done; when all are done the quest pays out once and may drop a chest. */
    async function progress(q: store.Quest, ids: store.Task['id'][]): Promise<Rewards> {
      const tasks = q.tasks.map((t) => (ids.includes(t.id) ? { ...t, done: true } : t));
      const cleared = tasks.every((t) => t.done);
      const first = cleared && !q.cleared;
      await store.saveQuest(db, { ...q, tasks, cleared });
      if (!first) return { xp: 0, quest: false, chest: null };
      const xp = q.kind === 'full' ? XP.dailyQuest : XP.microQuest;
      await store.addXp(db, xp, 'quest');
      const { dryQuests } = await store.getSettings(db);
      const left = loot.filter((l) => !snap!.loot.includes(l.id));
      const chest = left.length && chestDrops(dryQuests, Math.random()) ? left[Math.floor(Math.random() * left.length)] : null;
      if (chest) await store.addLoot(db, chest.id);
      await store.saveSettings(db, { dryQuests: chest ? 0 : dryQuests + 1 });
      return { xp, quest: true, chest };
    }

    return {
      ...snap,
      player,
      quest,
      refresh,
      save: async (patch) => {
        await store.saveSettings(db, patch);
        await load();
      },
      finishSession: async (kind, pain, minutes, done) => {
        // Each kind of session pays once a day, so repeating it for XP makes no sense.
        const paid = player.doneToday.includes(kind);
        const xp = paid ? 0 : done.reduce((n, d) => n + exerciseXp(d.feel), 0);
        await store.addSession(db, kind, pain, minutes, done);
        if (xp) await store.addXp(db, xp, kind);
        for (const d of done.filter((x) => x.feel === 'painful')) {
          const skill = content.skills.find((k) => k.levels.includes(d.exerciseId));
          if (skill) await store.setSkillStep(db, skill.id, stepDown(player.steps[skill.id] ?? 0));
        }
        const finished = done.some((d) => d.feel !== 'painful');
        let reward: Rewards = { xp: 0, quest: false, chest: null };
        if (kind === 'walk') reward = await progress(quest, ['walk']);
        else if (finished && (kind === 'full' || kind === 'gentle' || kind === 'dungeon')) reward = await progress(quest, ['session']);
        else if (finished && kind === 'micro') reward = await progress({ ...quest, kind: 'micro' }, ['session']);
        if (kind === 'hidden') await store.saveSettings(db, { deskSince: null });
        await load();
        return { ...reward, xp: reward.xp + xp };
      },
      tickTask: async (id) => {
        const reward = await progress(quest, [id]);
        await load();
        return reward;
      },
    };
  }, [snap, today, db, load]);

  useEffect(() => {
    if (value?.profile.onboardedAt) syncReminders(value.player, value.settings);
  }, [value]);

  if (!value) return null;
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
