import * as SQLite from 'expo-sqlite';
import {
  AppData,
  BatteryReading,
  ChargingPreferences,
  ChargingSession,
  VehicleProfile,
  batterySchema,
  dataSchema,
  preferencesSchema,
  sessionSchema,
  vehicleSchema,
} from '../domain/models';
import { monthKey, monthRange, toSummary } from '../domain/calculations';
import { Repository, SessionQuery, cursorOf } from './repository';

type Database = SQLite.SQLiteDatabase;
type Migration = { version: number; up(tx: Database): Promise<void> };

/**
 * Applied in order, each in its own exclusive transaction together with
 * `PRAGMA user_version`. Never edit a released migration: add a new one.
 */
const migrations: Migration[] = [
  {
    // 1.0: one JSON document per row.
    version: 1,
    up: (tx) =>
      tx.execAsync(
        'CREATE TABLE profile (id INTEGER PRIMARY KEY CHECK(id = 1), json TEXT NOT NULL); CREATE TABLE battery (id INTEGER PRIMARY KEY CHECK(id = 1), json TEXT NOT NULL); CREATE TABLE sessions (id TEXT PRIMARY KEY, json TEXT NOT NULL);',
      ),
  },
  {
    // 1.1: real columns and a date index, so screens can filter, page and
    // aggregate in SQL instead of loading every session into JavaScript.
    version: 2,
    async up(tx) {
      const vehicle = await tx.getFirstAsync<{ json: string }>(
        'SELECT json FROM profile WHERE id = 1',
      );
      const battery = await tx.getFirstAsync<{ json: string }>(
        'SELECT json FROM battery WHERE id = 1',
      );
      const sessions = await tx.getAllAsync<{ json: string }>(
        'SELECT json FROM sessions',
      );
      // Validate everything before changing anything. A throw rolls back.
      const data = dataSchema.parse({
        vehicle: vehicle ? JSON.parse(vehicle.json) : null,
        battery: battery ? JSON.parse(battery.json) : null,
        sessions: sessions.map((s) => JSON.parse(s.json)),
      });
      await tx.execAsync(`
        CREATE TABLE vehicle_profile (
          id INTEGER PRIMARY KEY CHECK(id = 1),
          make TEXT NOT NULL,
          model TEXT NOT NULL,
          name TEXT,
          capacity_kwh REAL NOT NULL CHECK(capacity_kwh > 0),
          consumption REAL NOT NULL CHECK(consumption > 0)
        );
        CREATE TABLE battery_reading (
          id INTEGER PRIMARY KEY CHECK(id = 1),
          percentage REAL NOT NULL CHECK(percentage BETWEEN 0 AND 100),
          updated_at TEXT NOT NULL
        );
        CREATE TABLE charging_sessions (
          id TEXT PRIMARY KEY,
          date TEXT NOT NULL,
          date_ms INTEGER NOT NULL,
          location_type TEXT NOT NULL CHECK(location_type IN ('Home', 'Public', 'Work')),
          location_name TEXT,
          energy_wh INTEGER NOT NULL CHECK(energy_wh > 0),
          cost_bani INTEGER NOT NULL CHECK(cost_bani >= 0),
          battery_before REAL,
          battery_after REAL
        );
        CREATE INDEX charging_sessions_by_date ON charging_sessions(date_ms, id);
        DROP TABLE profile;
        DROP TABLE battery;
        DROP TABLE sessions;
      `);
      // Tables are new and empty, so rows are only inserted.
      await insertCoreRows(tx, data);
    },
  },
  {
    // 1.2: tariff and charger settings for the charging planner.
    version: 3,
    up: (tx) =>
      tx.execAsync(`
        CREATE TABLE charging_preferences (
          id INTEGER PRIMARY KEY CHECK(id = 1),
          charger_kw REAL NOT NULL CHECK(charger_kw > 0),
          standard_bani_per_mwh INTEGER NOT NULL CHECK(standard_bani_per_mwh >= 0),
          off_peak_start INTEGER,
          off_peak_end INTEGER,
          off_peak_bani_per_mwh INTEGER
        );
      `),
  },
];
export const SCHEMA_VERSION = migrations.length;

type SessionRow = {
  id: string;
  date: string;
  location_type: ChargingSession['locationType'];
  location_name: string | null;
  energy_wh: number;
  cost_bani: number;
  battery_before: number | null;
  battery_after: number | null;
};
const SESSION_COLUMNS =
  'id, date, location_type, location_name, energy_wh, cost_bani, battery_before, battery_after';
const INSERT_SESSION = `INSERT OR REPLACE INTO charging_sessions (${SESSION_COLUMNS}, date_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

const sessionParams = (s: ChargingSession) => [
  s.id,
  s.date,
  s.locationType,
  s.locationName ?? null,
  s.energyWh,
  s.costBani,
  s.before ?? null,
  s.after ?? null,
  Date.parse(s.date),
];
const toSession = (row: SessionRow): ChargingSession => ({
  id: row.id,
  date: row.date,
  locationType: row.location_type,
  locationName: row.location_name ?? undefined,
  energyWh: row.energy_wh,
  costBani: row.cost_bani,
  before: row.battery_before ?? undefined,
  after: row.battery_after ?? undefined,
});

async function saveVehicleRow(db: Database, v: VehicleProfile) {
  await db.runAsync(
    'INSERT OR REPLACE INTO vehicle_profile (id, make, model, name, capacity_kwh, consumption) VALUES (1, ?, ?, ?, ?, ?)',
    v.make,
    v.model,
    v.name ?? null,
    v.capacityKwh,
    v.consumption,
  );
}
async function saveBatteryRow(db: Database, b: BatteryReading) {
  await db.runAsync(
    'INSERT OR REPLACE INTO battery_reading (id, percentage, updated_at) VALUES (1, ?, ?)',
    b.percentage,
    b.updatedAt,
  );
}
async function savePreferencesRow(db: Database, p: ChargingPreferences) {
  await db.runAsync(
    'INSERT OR REPLACE INTO charging_preferences (id, charger_kw, standard_bani_per_mwh, off_peak_start, off_peak_end, off_peak_bani_per_mwh) VALUES (1, ?, ?, ?, ?, ?)',
    p.chargerKw,
    p.standardBaniPerMwh,
    p.offPeak?.start ?? null,
    p.offPeak?.end ?? null,
    p.offPeak?.baniPerMwh ?? null,
  );
}
/** Vehicle, battery and sessions: the tables that exist since migration 2. */
async function insertCoreRows(tx: Database, data: AppData) {
  if (data.vehicle) await saveVehicleRow(tx, data.vehicle);
  if (data.battery) await saveBatteryRow(tx, data.battery);
  // One prepared statement for all rows: SQL is parsed once, not per session.
  const insert = await tx.prepareAsync(INSERT_SESSION);
  try {
    for (const session of data.sessions)
      await insert.executeAsync(sessionParams(session));
  } finally {
    await insert.finalizeAsync();
  }
}
/** Replaces every row. Callers run it inside an exclusive transaction. */
async function writeAll(tx: Database, data: AppData) {
  await tx.execAsync(
    'DELETE FROM charging_sessions; DELETE FROM battery_reading; DELETE FROM vehicle_profile; DELETE FROM charging_preferences;',
  );
  await insertCoreRows(tx, data);
  if (data.preferences) await savePreferencesRow(tx, data.preferences);
}

export async function openRepository(
  name = 'ev-companion.db',
): Promise<Repository> {
  const db = await SQLite.openDatabaseAsync(name);
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const current =
    (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))
      ?.user_version ?? 0;
  if (current > SCHEMA_VERSION)
    throw new Error('This database requires a newer app version.');
  for (const migration of migrations)
    if (migration.version > current)
      await db.withExclusiveTransactionAsync(async (tx) => {
        await migration.up(tx);
        await tx.execAsync(`PRAGMA user_version = ${migration.version}`);
      });

  const monthFilter = (month?: string) => {
    if (!month) return { sql: '', params: [] as number[] };
    const { start, end } = monthRange(month);
    return { sql: 'date_ms >= ? AND date_ms < ?', params: [start, end] };
  };
  const readProfile = async () => {
    const vehicle = await db.getFirstAsync<{
      make: string;
      model: string;
      name: string | null;
      capacity_kwh: number;
      consumption: number;
    }>(
      'SELECT make, model, name, capacity_kwh, consumption FROM vehicle_profile WHERE id = 1',
    );
    const battery = await db.getFirstAsync<{
      percentage: number;
      updated_at: string;
    }>('SELECT percentage, updated_at FROM battery_reading WHERE id = 1');
    const prefs = await db.getFirstAsync<{
      charger_kw: number;
      standard_bani_per_mwh: number;
      off_peak_start: number | null;
      off_peak_end: number | null;
      off_peak_bani_per_mwh: number | null;
    }>('SELECT * FROM charging_preferences WHERE id = 1');
    return {
      vehicle: vehicle && {
        make: vehicle.make,
        model: vehicle.model,
        name: vehicle.name ?? undefined,
        capacityKwh: vehicle.capacity_kwh,
        consumption: vehicle.consumption,
      },
      battery: battery && {
        percentage: battery.percentage,
        updatedAt: battery.updated_at,
      },
      preferences: prefs && {
        chargerKw: prefs.charger_kw,
        standardBaniPerMwh: prefs.standard_bani_per_mwh,
        offPeak:
          prefs.off_peak_start === null ||
          prefs.off_peak_end === null ||
          prefs.off_peak_bani_per_mwh === null
            ? null
            : {
                start: prefs.off_peak_start,
                end: prefs.off_peak_end,
                baniPerMwh: prefs.off_peak_bani_per_mwh,
              },
      },
    };
  };
  const listSessions = async ({ month, limit, after }: SessionQuery) => {
    const filter = monthFilter(month);
    const where = [filter.sql, after ? '(date_ms, id) < (?, ?)' : '']
      .filter(Boolean)
      .join(' AND ');
    // Ask for one extra row to know whether another page exists.
    const rows = await db.getAllAsync<SessionRow>(
      `SELECT ${SESSION_COLUMNS} FROM charging_sessions ${where ? `WHERE ${where}` : ''} ORDER BY date_ms DESC, id DESC LIMIT ?`,
      [...filter.params, ...(after ? [after.dateMs, after.id] : []), limit + 1],
    );
    const sessions = rows.slice(0, limit).map(toSession);
    const last = sessions[sessions.length - 1];
    return {
      sessions,
      next: rows.length > limit && last ? cursorOf(last) : null,
    };
  };
  const totals = `COUNT(*) AS count, COALESCE(SUM(cost_bani), 0) AS cost, COALESCE(SUM(energy_wh), 0) AS energy`;
  type TotalsRow = { count: number; cost: number; energy: number };

  return {
    async read() {
      const rows = await db.getAllAsync<SessionRow>(
        `SELECT ${SESSION_COLUMNS} FROM charging_sessions ORDER BY date_ms DESC, id DESC`,
      );
      return dataSchema.parse({
        ...(await readProfile()),
        sessions: rows.map(toSession),
      });
    },
    readProfile,
    async getSession(id) {
      const row = await db.getFirstAsync<SessionRow>(
        `SELECT ${SESSION_COLUMNS} FROM charging_sessions WHERE id = ?`,
        id,
      );
      return row ? toSession(row) : null;
    },
    async latestSession() {
      return (await listSessions({ limit: 1 })).sessions[0] ?? null;
    },
    listSessions,
    async summarize(month) {
      const filter = monthFilter(month);
      const row = await db.getFirstAsync<TotalsRow>(
        `SELECT ${totals} FROM charging_sessions ${filter.sql ? `WHERE ${filter.sql}` : ''}`,
        filter.params,
      );
      return toSummary(row?.count ?? 0, row?.cost ?? 0, row?.energy ?? 0);
    },
    async summarizeMonths(months) {
      if (!months.length) return [];
      // One statement, one index range scan per month.
      const rows = await db.getAllAsync<TotalsRow & { month: string }>(
        months
          .map(
            () =>
              `SELECT ? AS month, ${totals} FROM charging_sessions WHERE date_ms >= ? AND date_ms < ?`,
          )
          .join(' UNION ALL '),
        months.flatMap((m) => {
          const { start, end } = monthRange(m);
          return [m, start, end];
        }),
      );
      const byMonth = new Map(rows.map((r) => [r.month, r]));
      return months.map((month) => {
        const r = byMonth.get(month);
        return {
          month,
          ...toSummary(r?.count ?? 0, r?.cost ?? 0, r?.energy ?? 0),
        };
      });
    },
    async sessionMonths() {
      // Jump from month to month through the date index instead of reading
      // every row: one O(log n) lookup per month that has sessions.
      const months: string[] = [];
      let before = Number.MAX_SAFE_INTEGER;
      for (;;) {
        const row = await db.getFirstAsync<{ date_ms: number }>(
          'SELECT date_ms FROM charging_sessions WHERE date_ms < ? ORDER BY date_ms DESC LIMIT 1',
          before,
        );
        if (!row) return months;
        const key = monthKey(new Date(row.date_ms));
        months.push(key);
        before = monthRange(key).start;
      }
    },
    async saveVehicle(vehicle) {
      await saveVehicleRow(db, vehicleSchema.parse(vehicle));
    },
    async saveBattery(battery) {
      await saveBatteryRow(db, batterySchema.parse(battery));
    },
    async savePreferences(preferences) {
      await savePreferencesRow(db, preferencesSchema.parse(preferences));
    },
    async saveSession(session) {
      await db.runAsync(
        INSERT_SESSION,
        sessionParams(sessionSchema.parse(session)),
      );
    },
    async deleteSession(id) {
      await db.runAsync('DELETE FROM charging_sessions WHERE id = ?', id);
    },
    async replace(data) {
      const valid = dataSchema.parse(data);
      await db.withExclusiveTransactionAsync((tx) => writeAll(tx, valid));
    },
  };
}
