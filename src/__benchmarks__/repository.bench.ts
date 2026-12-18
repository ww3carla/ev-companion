/**
 * Compares how screens got their data before (read everything, compute in
 * JavaScript) with the SQL queries they use now. Run with `npm run bench`.
 * Uses Node's SQLite in memory on this computer: the numbers show the
 * difference in work, not what an iPhone will measure.
 */
import { openRepository } from '../data/sqlite';
import { stressData } from '../data/repository';
import { monthKey, recentMonths, summarize } from '../domain/calculations';

jest.mock('expo-sqlite', () =>
  jest.requireActual('../__tests__/support/expoSqliteNode'),
);
jest.setTimeout(600_000);

async function median(runs: number, work: () => Promise<unknown>) {
  const times: number[] = [];
  for (let i = 0; i < runs; i++) {
    // hrtime: jest-expo replaces performance.now with a millisecond clock.
    const start = process.hrtime.bigint();
    await work();
    times.push(Number(process.hrtime.bigint() - start) / 1e6);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(runs / 2)]!;
}
const ms = (value: number) => `${value.toFixed(1)} ms`;

test('repository timings', async () => {
  const rows = [
    '| Sessions | Bulk import | Before: read all + JS | After: SQL queries | Faster |',
    '| ---: | ---: | ---: | ---: | ---: |',
  ];
  for (const count of [1_000, 10_000, 50_000]) {
    const now = new Date();
    const repo = await openRepository(`bench-${count}.db`);
    const data = stressData(count, now);
    const month = monthKey(now);
    const months = recentMonths(6, now);
    const bulk = await median(1, () => repo.replace(data));
    // What Home, Charging and Insights needed together before this change.
    const before = await median(9, async () => {
      const all = await repo.read();
      const sorted = [...all.sessions].sort(
        (a, b) => Date.parse(b.date) - Date.parse(a.date),
      );
      summarize(all.sessions, month);
      months.forEach((m) => summarize(all.sessions, m));
      return sorted.slice(0, 30);
    });
    // The same screens now.
    const after = await median(9, async () => {
      await repo.summarize(month);
      await repo.summarizeMonths(months);
      await repo.listSessions({ month, limit: 30 });
      await repo.latestSession();
      await repo.sessionMonths();
    });
    rows.push(
      `| ${count.toLocaleString('en-GB')} | ${ms(bulk)} | ${ms(before)} | ${ms(after)} | ${(before / after).toFixed(0)}× |`,
    );
  }
  process.stdout.write(`\n${rows.join('\n')}\n\n`);
});
