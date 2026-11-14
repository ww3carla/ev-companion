/** Tests real SQL and rollback with Node SQLite behind the Expo async interface. */
import { openRepository } from '../data/sqlite';
import { demoData } from '../data/repository';
import { emptyData } from '../domain/models';
import * as SQLite from 'expo-sqlite';

jest.mock('expo-sqlite', () => {
  const { DatabaseSync } = jest.requireActual('node:sqlite');
  let database: InstanceType<typeof DatabaseSync>;
  const adapter = {
    async execAsync(sql: string) {
      database.exec(sql);
    },
    async runAsync(sql: string, ...params: (string | number)[]) {
      return database.prepare(sql).run(...params);
    },
    async getFirstAsync(sql: string) {
      return database.prepare(sql).get();
    },
    async getAllAsync(sql: string) {
      return database.prepare(sql).all();
    },
    async withExclusiveTransactionAsync(
      action: (tx: unknown) => Promise<void>,
    ) {
      database.exec('BEGIN');
      try {
        await action(adapter);
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return {
    openDatabaseAsync: jest.fn(async () => {
      database ??= new DatabaseSync(':memory:');
      return adapter;
    }),
  };
});

test('migration, CRUD, reopen, invalid import and transaction rollback', async () => {
  const repo = await openRepository();
  expect(await repo.read()).toEqual(emptyData());
  const data = demoData();
  await repo.replace(data);
  const reopened = await openRepository();
  expect(await reopened.read()).toEqual(data);
  const edited = { ...data.sessions[0]!, costBani: 0 };
  await reopened.saveSession(edited);
  expect(
    (await reopened.read()).sessions.find((s) => s.id === edited.id)?.costBani,
  ).toBe(0);
  expect((await reopened.read()).battery).toEqual(data.battery);
  await reopened.deleteSession(edited.id);
  expect((await reopened.read()).sessions).toHaveLength(17);
  await repo.replace(data);
  await expect(
    repo.replace({ ...data, sessions: [{ ...edited, energyWh: -1 }] }),
  ).rejects.toThrow();
  expect(await repo.read()).toEqual(data);
  const db = await SQLite.openDatabaseAsync('ev-companion.db');
  await db.execAsync(
    "CREATE TRIGGER fail_restore BEFORE INSERT ON sessions WHEN NEW.id = 'fail' BEGIN SELECT RAISE(ABORT, 'Simulated write failure'); END;",
  );
  await expect(
    repo.replace({ ...data, sessions: [{ ...edited, id: 'fail' }] }),
  ).rejects.toThrow('Simulated write failure');
  expect(await repo.read()).toEqual(data);
  await db.execAsync('DROP TRIGGER fail_restore');
  await repo.replace(emptyData());
  expect(await repo.read()).toEqual(emptyData());
});
