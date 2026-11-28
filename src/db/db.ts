import type { SQLiteDatabase } from 'expo-sqlite';
import type { RedFlagResult, ScreeningResult } from '../safety/rules';

const SCHEMA_VERSION = 1;

/** Runs once on app start (SQLiteProvider onInit). Tables for later slices are added in later migrations. */
export async function migrate(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  if ((row?.user_version ?? 0) >= SCHEMA_VERSION) return;
  await db.execAsync(`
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
    PRAGMA user_version = ${SCHEMA_VERSION};
  `);
}

export type Target = 'rounded-shoulders' | 'forward-head';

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
  const now = new Date().toISOString();
  return db.runAsync(
    'UPDATE profile SET onboarded_at = ?, start_date = COALESCE(start_date, ?) WHERE id = 1',
    now,
    now.slice(0, 10),
  );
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
    'SELECT id, logged_at AS loggedAt, score, area, note FROM pain_log ORDER BY logged_at DESC LIMIT 30',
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
