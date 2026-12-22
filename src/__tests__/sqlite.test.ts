/** Runs the repository's real SQL on Node SQLite behind the Expo async API. */
import * as SQLite from 'expo-sqlite';
import { openRepository, SCHEMA_VERSION } from '../data/sqlite';
import {
  demoData,
  MemoryRepository,
  Repository,
  stressData,
} from '../data/repository';
import { AppData, emptyData } from '../domain/models';
import { recentMonths } from '../domain/calculations';

jest.mock('expo-sqlite', () => jest.requireActual('./support/expoSqliteNode'));
const { resetDatabases } = jest.requireMock('expo-sqlite') as {
  resetDatabases(): void;
};
beforeEach(() => resetDatabases());
const raw = () => SQLite.openDatabaseAsync('ev-companion.db');
// SQL returns sessions newest first; compare datasets independent of order.
const byId = (data: AppData) => ({
  ...data,
  sessions: [...data.sessions].sort((a, b) => (a.id < b.id ? -1 : 1)),
});

test('CRUD, reopen, invalid import and transaction rollback', async () => {
  const repo = await openRepository();
  expect(await repo.read()).toEqual(emptyData());
  const data = demoData();
  await repo.replace(data);
  const reopened = await openRepository();
  expect(byId(await reopened.read())).toEqual(byId(data));
  const edited = { ...data.sessions[0]!, costBani: 0 };
  await reopened.saveSession(edited);
  expect((await reopened.getSession(edited.id))?.costBani).toBe(0);
  expect((await reopened.readProfile()).battery).toEqual(data.battery);
  await reopened.deleteSession(edited.id);
  expect(await reopened.getSession(edited.id)).toBeNull();
  expect((await reopened.summarize()).count).toBe(17);

  await repo.replace(data);
  const before = await repo.read();
  await expect(
    repo.replace({ ...data, sessions: [{ ...edited, energyWh: -1 }] }),
  ).rejects.toThrow();
  expect(await repo.read()).toEqual(before);
  const db = await raw();
  await db.execAsync(
    "CREATE TRIGGER fail_restore BEFORE INSERT ON charging_sessions WHEN NEW.id = 'fail' BEGIN SELECT RAISE(ABORT, 'Simulated write failure'); END;",
  );
  await expect(
    repo.replace({ ...data, sessions: [{ ...edited, id: 'fail' }] }),
  ).rejects.toThrow('Simulated write failure');
  expect(await repo.read()).toEqual(before);
  await db.execAsync('DROP TRIGGER fail_restore');
  await repo.replace(emptyData());
  expect(await repo.read()).toEqual(emptyData());
});

const V1_SCHEMA =
  'CREATE TABLE profile (id INTEGER PRIMARY KEY CHECK(id = 1), json TEXT NOT NULL); CREATE TABLE battery (id INTEGER PRIMARY KEY CHECK(id = 1), json TEXT NOT NULL); CREATE TABLE sessions (id TEXT PRIMARY KEY, json TEXT NOT NULL); PRAGMA user_version = 1;';
async function seedVersion1(sessions: unknown[]) {
  const data = demoData();
  const db = await raw();
  await db.execAsync(V1_SCHEMA);
  await db.runAsync(
    'INSERT INTO profile VALUES (1, ?)',
    JSON.stringify(data.vehicle),
  );
  await db.runAsync(
    'INSERT INTO battery VALUES (1, ?)',
    JSON.stringify(data.battery),
  );
  for (const [i, s] of sessions.entries())
    await db.runAsync(
      'INSERT INTO sessions VALUES (?, ?)',
      `row-${i}`,
      JSON.stringify(s),
    );
  return { db, data };
}
const version = async () =>
  (await (
    await raw()
  ).getFirstAsync<{ user_version: number }>('PRAGMA user_version'))!
    .user_version;

test('migrates a 1.0 JSON database to columns without losing data', async () => {
  const { data } = await seedVersion1(demoData().sessions);
  const repo = await openRepository();
  expect(await version()).toBe(SCHEMA_VERSION);
  // 1.0 had no tariff settings.
  expect(byId(await repo.read())).toEqual(byId({ ...data, preferences: null }));
  const tables = await (
    await raw()
  ).getAllAsync<{ name: string }>(
    "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
  );
  expect(tables.map((t) => t.name)).toEqual([
    'battery_reading',
    'charging_preferences',
    'charging_sessions',
    'vehicle_profile',
  ]);
});

test('an invalid 1.0 row stops the migration and leaves 1.0 data untouched', async () => {
  const sessions = demoData().sessions;
  await seedVersion1([...sessions, { ...sessions[0], id: 'bad', energyWh: 0 }]);
  await expect(openRepository()).rejects.toThrow();
  expect(await version()).toBe(1);
  const rows = await (
    await raw()
  ).getAllAsync<{ json: string }>('SELECT json FROM sessions');
  expect(rows).toHaveLength(sessions.length + 1);
});

test('charging preferences persist, including a single rate', async () => {
  const repo = await openRepository();
  await repo.replace(demoData());
  const prefs = demoData().preferences!;
  expect((await repo.readProfile()).preferences).toEqual(prefs);
  await repo.savePreferences({ ...prefs, offPeak: null });
  const reopened = await openRepository();
  expect((await reopened.readProfile()).preferences).toEqual({
    ...prefs,
    offPeak: null,
  });
  await expect(
    repo.savePreferences({ ...prefs, chargerKw: 0 }),
  ).rejects.toThrow();
});

test('refuses a database from a newer app version', async () => {
  await (await raw()).execAsync('PRAGMA user_version = 99');
  await expect(openRepository()).rejects.toThrow('newer app version');
});

describe('SQL queries match the in-memory repository', () => {
  const now = new Date();
  const data = stressData(500, now, 14);
  let sql: Repository;
  const memory = new MemoryRepository(data);
  beforeEach(async () => {
    sql = await openRepository();
    await sql.replace(data);
  });

  test('monthly and all-time summaries', async () => {
    const months = recentMonths(14, now);
    expect(await sql.summarizeMonths(months)).toEqual(
      await memory.summarizeMonths(months),
    );
    expect(await sql.summarize()).toEqual(await memory.summarize());
    expect(await sql.sessionMonths()).toEqual(await memory.sessionMonths());
    expect(await sql.summarizeMonths([])).toEqual([]);
  });

  test('keyset pages cover every session exactly once, newest first', async () => {
    for (const month of [undefined, recentMonths(3, now)[0]]) {
      const seen: string[] = [];
      let page = await sql.listSessions({ month, limit: 37 });
      expect(page).toEqual(await memory.listSessions({ month, limit: 37 }));
      seen.push(...page.sessions.map((s) => s.id));
      while (page.next) {
        page = await sql.listSessions({ month, limit: 37, after: page.next });
        seen.push(...page.sessions.map((s) => s.id));
      }
      const expected = (await memory.listSessions({ month, limit: 10_000 }))
        .sessions;
      expect(seen).toEqual(expected.map((s) => s.id));
      expect(new Set(seen).size).toBe(seen.length);
    }
    expect(await sql.latestSession()).toEqual(await memory.latestSession());
  });

  test('sessions sharing a timestamp are still paged in a stable order', async () => {
    const base = data.sessions[0]!;
    const twins = ['a', 'b', 'c'].map((id) => ({ ...base, id }));
    await sql.replace({ ...data, sessions: twins });
    const first = await sql.listSessions({ limit: 2 });
    const rest = await sql.listSessions({ limit: 2, after: first.next! });
    expect([...first.sessions, ...rest.sessions].map((s) => s.id)).toEqual([
      'c',
      'b',
      'a',
    ]);
    expect(rest.next).toBeNull();
  });
});
