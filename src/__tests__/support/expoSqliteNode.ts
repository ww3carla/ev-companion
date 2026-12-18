/**
 * Runs the Expo SQLite async API on Node's built-in SQLite, so tests and
 * benchmarks execute the app's real SQL. Use it from a test with:
 *   jest.mock('expo-sqlite', () => jest.requireActual('./support/expoSqliteNode'));
 * It does not replace checking native SQLite on a phone.
 */
type Param = string | number | null;
type Statement = {
  run(...params: Param[]): unknown;
  get(...params: Param[]): unknown;
  all(...params: Param[]): unknown[];
};
type NodeDatabase = {
  exec(sql: string): void;
  prepare(sql: string): Statement;
};
const { DatabaseSync } = jest.requireActual('node:sqlite') as {
  DatabaseSync: new (path: string) => NodeDatabase;
};

const databases = new Map<string, NodeDatabase>();
// Expo accepts either one array of values or the values as separate arguments.
const flat = (params: unknown[]) =>
  (params.length === 1 && Array.isArray(params[0])
    ? params[0]
    : params) as Param[];

function adapter(database: NodeDatabase) {
  const db = {
    async execAsync(sql: string) {
      database.exec(sql);
    },
    async runAsync(sql: string, ...params: unknown[]) {
      return database.prepare(sql).run(...flat(params));
    },
    async getFirstAsync(sql: string, ...params: unknown[]) {
      return database.prepare(sql).get(...flat(params)) ?? null;
    },
    async getAllAsync(sql: string, ...params: unknown[]) {
      return database.prepare(sql).all(...flat(params));
    },
    async prepareAsync(sql: string) {
      const statement = database.prepare(sql);
      return {
        async executeAsync(...params: unknown[]) {
          statement.run(...flat(params));
        },
        async finalizeAsync() {},
      };
    },
    async withExclusiveTransactionAsync(
      action: (tx: unknown) => Promise<void>,
    ) {
      database.exec('BEGIN EXCLUSIVE');
      try {
        await action(db);
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return db;
}

/** Same name, same in-memory database: reopening keeps the data. */
export async function openDatabaseAsync(name: string) {
  let database = databases.get(name);
  if (!database) {
    database = new DatabaseSync(':memory:');
    databases.set(name, database);
  }
  return adapter(database);
}
export function resetDatabases() {
  databases.clear();
}
