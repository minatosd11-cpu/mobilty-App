import type { SQLiteDatabase } from 'expo-sqlite';
import { localDate } from '../game/dates';
import type { ExerciseResult, Feel, SessionKind, StatId } from '../game/rules';
import type { Measurement, Point } from '../measure/measure';
import type { RedFlagResult, ScreeningResult } from '../safety/rules';
import type { ClassId } from '../training/plan';

/** Runs once on app start (SQLiteProvider onInit). Each entry moves the database up one version. */
const MIGRATIONS = [
  `
    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      screening TEXT,
      red_flags TEXT,
      targets TEXT NOT NULL DEFAULT '[]',
      start_date TEXT,
      onboarded_at TEXT
    );
    INSERT OR IGNORE INTO profile (id) VALUES (1);
    CREATE TABLE IF NOT EXISTS pain_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      logged_at TEXT NOT NULL,
      score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 10),
      area TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      red_flag_shown INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS photo (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taken_at TEXT NOT NULL,
      view TEXT NOT NULL CHECK (view IN ('side', 'back')),
      local_uri TEXT NOT NULL
    );
  `,
  `
    CREATE TABLE session_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      kind TEXT NOT NULL,
      pain_before INTEGER,
      minutes INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE exercise_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      date TEXT NOT NULL,
      exercise_id TEXT NOT NULL,
      type TEXT NOT NULL,
      sets_done INTEGER NOT NULL,
      hold_sec INTEGER NOT NULL DEFAULT 0,
      feel TEXT NOT NULL CHECK (feel IN ('easy', 'right', 'hard', 'painful'))
    );
    CREATE TABLE xp_log (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, amount INTEGER NOT NULL, reason TEXT NOT NULL);
    CREATE TABLE quest (date TEXT PRIMARY KEY, kind TEXT NOT NULL, tasks TEXT NOT NULL, cleared INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE measurement (id INTEGER PRIMARY KEY AUTOINCREMENT, date TEXT NOT NULL, metric TEXT NOT NULL, value REAL NOT NULL);
    CREATE TABLE skill_step (skill_id TEXT PRIMARY KEY, step INTEGER NOT NULL, since TEXT NOT NULL);
    CREATE TABLE loot (id TEXT PRIMARY KEY, date TEXT NOT NULL);
    CREATE TABLE settings (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL);
    ALTER TABLE photo ADD COLUMN marks TEXT;
  `,
];

export async function migrate(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  for (let v = row?.user_version ?? 0; v < MIGRATIONS.length; v++)
    await db.withTransactionAsync(async () => {
      await db.execAsync(MIGRATIONS[v]);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
}

export type Target = 'rounded-shoulders' | 'forward-head' | 'upper-back' | 'pelvic-tilt' | 'low-back' | 'general-mobility';

export type Profile = {
  screening: ScreeningResult | null;
  redFlags: RedFlagResult | null;
  targets: Target[];
  startDate: string | null;
  onboardedAt: string | null;
};

export async function getProfile(db: SQLiteDatabase): Promise<Profile> {
  const r = await db.getFirstAsync<{
    screening: ScreeningResult | null;
    red_flags: RedFlagResult | null;
    targets: string;
    start_date: string | null;
    onboarded_at: string | null;
  }>('SELECT * FROM profile WHERE id = 1');
  return {
    screening: r?.screening ?? null,
    redFlags: r?.red_flags ?? null,
    targets: JSON.parse(r?.targets ?? '[]'),
    startDate: r?.start_date ?? null,
    onboardedAt: r?.onboarded_at ?? null,
  };
}

export function setScreening(db: SQLiteDatabase, result: ScreeningResult) {
  return db.runAsync('UPDATE profile SET screening = ? WHERE id = 1', result);
}

export function setRedFlags(db: SQLiteDatabase, result: RedFlagResult) {
  return db.runAsync('UPDATE profile SET red_flags = ? WHERE id = 1', result);
}

export function setTargets(db: SQLiteDatabase, targets: Target[]) {
  return db.runAsync('UPDATE profile SET targets = ? WHERE id = 1', JSON.stringify(targets));
}

export function finishOnboarding(db: SQLiteDatabase) {
  return db.runAsync(
    'UPDATE profile SET onboarded_at = ?, start_date = COALESCE(start_date, ?) WHERE id = 1',
    new Date().toISOString(),
    localDate(),
  );
}

export function setStartDate(db: SQLiteDatabase, date: string) {
  return db.runAsync('UPDATE profile SET start_date = ? WHERE id = 1', date);
}

export type PainEntry = {
  id: number;
  loggedAt: string;
  score: number;
  area: string;
  note: string;
};

export function addPainLog(db: SQLiteDatabase, score: number, area: string, note: string, redFlagShown: boolean) {
  return db.runAsync(
    'INSERT INTO pain_log (logged_at, score, area, note, red_flag_shown) VALUES (?, ?, ?, ?, ?)',
    new Date().toISOString(),
    score,
    area,
    note,
    redFlagShown ? 1 : 0,
  );
}

export function listPainLogs(db: SQLiteDatabase) {
  return db.getAllAsync<PainEntry>(
    'SELECT id, logged_at AS loggedAt, score, area, note FROM pain_log ORDER BY logged_at DESC',
  );
}

export function addPhoto(db: SQLiteDatabase, view: 'side' | 'back', localUri: string) {
  return db.runAsync(
    'INSERT INTO photo (taken_at, view, local_uri) VALUES (?, ?, ?)',
    new Date().toISOString(),
    view,
    localUri,
  );
}

export type Marks = { ear: Point; c7: Point; shoulder: Point; asis: Point; psis: Point };
export type Photo = { id: number; date: string; view: 'side' | 'back'; uri: string; marks: Marks | null };

export async function listPhotos(db: SQLiteDatabase): Promise<Photo[]> {
  const rows = await db.getAllAsync<{ id: number; taken_at: string; view: 'side' | 'back'; local_uri: string; marks: string | null }>(
    'SELECT * FROM photo ORDER BY taken_at',
  );
  return rows.map((r) => ({
    id: r.id,
    date: localDate(new Date(r.taken_at)),
    view: r.view,
    uri: r.local_uri,
    marks: r.marks ? JSON.parse(r.marks) : null,
  }));
}

export function setPhotoMarks(db: SQLiteDatabase, id: number, marks: Marks) {
  return db.runAsync('UPDATE photo SET marks = ? WHERE id = ?', JSON.stringify(marks), id);
}

export function deletePhoto(db: SQLiteDatabase, id: number) {
  return db.runAsync('DELETE FROM photo WHERE id = ?', id);
}

export type SessionRow = { id: number; date: string; kind: SessionKind; painBefore: number | null; minutes: number };
export type ExerciseRow = ExerciseResult & { date: string; exerciseId: string };
export type Task = { id: 'session' | 'habit' | 'habit2' | 'walk'; text: string; done: boolean };
export type Quest = { date: string; kind: 'full' | 'micro'; tasks: Task[]; cleared: boolean };
export type Settings = {
  calm: boolean;
  voice: boolean;
  haptics: boolean;
  sound: boolean;
  reminders: number; // per day, 0-3
  quietStart: number; // hour
  quietEnd: number;
  theme: string | null;
  aura: string | null;
  skin: string | null;
  classId: ClassId | null;
  spent: Record<StatId, number>;
  cycle: number;
  dryQuests: number;
  deskSince: number | null; // ms, when the desk timer was started
};

export const DEFAULT_SETTINGS: Settings = {
  calm: false, voice: true, haptics: true, sound: true, reminders: 1, quietStart: 22, quietEnd: 8,
  theme: null, aura: null, skin: null, classId: null, spent: { STR: 0, MOB: 0, END: 0, DSC: 0 }, cycle: 1, dryQuests: 0, deskSince: null,
};

export async function getSettings(db: SQLiteDatabase): Promise<Settings> {
  const r = await db.getFirstAsync<{ json: string }>('SELECT json FROM settings WHERE id = 1');
  return { ...DEFAULT_SETTINGS, ...(r ? JSON.parse(r.json) : {}) };
}

export async function saveSettings(db: SQLiteDatabase, patch: Partial<Settings>) {
  const json = JSON.stringify({ ...(await getSettings(db)), ...patch });
  await db.runAsync('INSERT INTO settings (id, json) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET json = excluded.json', json);
}

export function addXp(db: SQLiteDatabase, amount: number, reason: string) {
  return db.runAsync('INSERT INTO xp_log (date, amount, reason) VALUES (?, ?, ?)', localDate(), amount, reason);
}

export type ExerciseDone = { exerciseId: string; type: ExerciseResult['type']; sets: number; holdSec: number; feel: Feel };

export async function addSession(db: SQLiteDatabase, kind: SessionKind, painBefore: number | null, minutes: number, done: ExerciseDone[]) {
  const date = localDate();
  const { lastInsertRowId } = await db.runAsync(
    'INSERT INTO session_log (date, kind, pain_before, minutes) VALUES (?, ?, ?, ?)', date, kind, painBefore, minutes,
  );
  for (const d of done)
    await db.runAsync(
      'INSERT INTO exercise_log (session_id, date, exercise_id, type, sets_done, hold_sec, feel) VALUES (?, ?, ?, ?, ?, ?, ?)',
      lastInsertRowId, date, d.exerciseId, d.type, d.sets, d.holdSec, d.feel,
    );
}

export function setSkillStep(db: SQLiteDatabase, skillId: string, step: number) {
  return db.runAsync(
    'INSERT INTO skill_step (skill_id, step, since) VALUES (?, ?, ?) ON CONFLICT (skill_id) DO UPDATE SET step = excluded.step, since = excluded.since',
    skillId, step, localDate(),
  );
}

export function saveQuest(db: SQLiteDatabase, q: Quest) {
  return db.runAsync(
    'INSERT INTO quest (date, kind, tasks, cleared) VALUES (?, ?, ?, ?) ON CONFLICT (date) DO UPDATE SET kind = excluded.kind, tasks = excluded.tasks, cleared = excluded.cleared',
    q.date, q.kind, JSON.stringify(q.tasks), q.cleared ? 1 : 0,
  );
}

/** One value per metric per day: measuring again the same day replaces the first try. */
export async function saveMeasurement(db: SQLiteDatabase, metric: string, value: number) {
  await db.runAsync('DELETE FROM measurement WHERE date = ? AND metric = ?', localDate(), metric);
  await db.runAsync('INSERT INTO measurement (date, metric, value) VALUES (?, ?, ?)', localDate(), metric, value);
}

export function addLoot(db: SQLiteDatabase, id: string) {
  return db.runAsync('INSERT OR IGNORE INTO loot (id, date) VALUES (?, ?)', id, localDate());
}

/** Everything the screens need, read in one go. One person's data stays small enough for this. */
export async function readAll(db: SQLiteDatabase) {
  const quests = await db.getAllAsync<{ date: string; kind: 'full' | 'micro'; tasks: string; cleared: number }>('SELECT * FROM quest ORDER BY date');
  return {
    profile: await getProfile(db),
    settings: await getSettings(db),
    pain: await listPainLogs(db),
    photos: await listPhotos(db),
    sessions: await db.getAllAsync<SessionRow>(
      'SELECT id, date, kind, pain_before AS painBefore, minutes FROM session_log ORDER BY id',
    ),
    exercises: await db.getAllAsync<ExerciseRow>(
      'SELECT date, exercise_id AS exerciseId, type, hold_sec AS holdSec, feel FROM exercise_log ORDER BY id',
    ),
    xp: (await db.getFirstAsync<{ xp: number }>('SELECT COALESCE(SUM(amount), 0) AS xp FROM xp_log'))!.xp,
    quests: quests.map((q): Quest => ({ ...q, tasks: JSON.parse(q.tasks), cleared: !!q.cleared })),
    measurements: await db.getAllAsync<Measurement>('SELECT date, metric, value FROM measurement ORDER BY date'),
    skills: await db.getAllAsync<{ skillId: string; step: number; since: string }>('SELECT skill_id AS skillId, step, since FROM skill_step'),
    loot: (await db.getAllAsync<{ id: string }>('SELECT id FROM loot')).map((l) => l.id),
  };
}
export type Snapshot = Awaited<ReturnType<typeof readAll>>;
