import * as SQLite from 'expo-sqlite';
import {
  AppData,
  BatteryReading,
  ChargingSession,
  VehicleProfile,
  batterySchema,
  dataSchema,
  sessionSchema,
  vehicleSchema,
} from '../domain/models';
import { Repository } from './repository';

export async function openRepository(): Promise<Repository> {
  const db = await SQLite.openDatabaseAsync('ev-companion.db');
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const version = await db.getFirstAsync<{ user_version: number }>(
    'PRAGMA user_version',
  );
  if ((version?.user_version ?? 0) > 1)
    throw new Error('This database requires a newer app version.');
  if (!version?.user_version)
    await db.withExclusiveTransactionAsync(async (tx) => {
      await tx.execAsync(
        'CREATE TABLE profile (id INTEGER PRIMARY KEY CHECK(id = 1), json TEXT NOT NULL); CREATE TABLE battery (id INTEGER PRIMARY KEY CHECK(id = 1), json TEXT NOT NULL); CREATE TABLE sessions (id TEXT PRIMARY KEY, json TEXT NOT NULL); PRAGMA user_version = 1;',
      );
    });
  return {
    async read() {
      const vehicle = await db.getFirstAsync<{ json: string }>(
        'SELECT json FROM profile WHERE id=1',
      );
      const battery = await db.getFirstAsync<{ json: string }>(
        'SELECT json FROM battery WHERE id=1',
      );
      const sessions = await db.getAllAsync<{ json: string }>(
        'SELECT json FROM sessions',
      );
      return dataSchema.parse({
        vehicle: vehicle ? JSON.parse(vehicle.json) : null,
        battery: battery ? JSON.parse(battery.json) : null,
        sessions: sessions.map((s) => JSON.parse(s.json)),
      });
    },
    async saveVehicle(vehicle: VehicleProfile) {
      await db.runAsync(
        'INSERT OR REPLACE INTO profile VALUES (1, ?)',
        JSON.stringify(vehicleSchema.parse(vehicle)),
      );
    },
    async saveBattery(battery: BatteryReading) {
      await db.runAsync(
        'INSERT OR REPLACE INTO battery VALUES (1, ?)',
        JSON.stringify(batterySchema.parse(battery)),
      );
    },
    async saveSession(session: ChargingSession) {
      const valid = sessionSchema.parse(session);
      await db.runAsync(
        'INSERT OR REPLACE INTO sessions VALUES (?, ?)',
        valid.id,
        JSON.stringify(valid),
      );
    },
    async deleteSession(id: string) {
      await db.runAsync('DELETE FROM sessions WHERE id = ?', id);
    },
    async replace(data: AppData) {
      const valid = dataSchema.parse(data);
      await db.withExclusiveTransactionAsync(async (tx) => {
        await tx.execAsync(
          'DELETE FROM sessions; DELETE FROM battery; DELETE FROM profile;',
        );
        if (valid.vehicle)
          await tx.runAsync(
            'INSERT INTO profile VALUES (1, ?)',
            JSON.stringify(valid.vehicle),
          );
        if (valid.battery)
          await tx.runAsync(
            'INSERT INTO battery VALUES (1, ?)',
            JSON.stringify(valid.battery),
          );
        for (const session of valid.sessions)
          await tx.runAsync(
            'INSERT INTO sessions VALUES (?, ?)',
            session.id,
            JSON.stringify(session),
          );
      });
    },
  };
}
