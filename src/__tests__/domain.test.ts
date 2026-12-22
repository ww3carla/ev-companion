import {
  backupSchema,
  calculatorSchema,
  decimal,
  decimalUnits,
  sessionSchema,
  vehicleSchema,
} from '../domain/models';
import {
  estimateCharge,
  monthKey,
  monthRange,
  rangeKm,
  recentMonths,
  summarize,
} from '../domain/calculations';
import { demoData, MemoryRepository } from '../data/repository';
import {
  localDateInput,
  parseLocalDate,
  parseSessionForm,
} from '../domain/sessionForm';

const now = new Date(2026, 8, 15, 12);
const sample = demoData(now);
describe('calculations and calendar', () => {
  test('range and charging estimate, including equal target', () => {
    expect(rangeKm(75, 60, 15)).toBe(300);
    expect(estimateCharge(75, 20, 80, 1.5)).toEqual({ kwh: 45, cost: 67.5 });
    expect(estimateCharge(75, 80, 80, 1.5)).toEqual({ kwh: 0, cost: 0 });
  });
  test('weighted average includes free energy', () => {
    const base = sample.sessions[0]!;
    const totals = summarize([
      { ...base, energyWh: 10000, costBani: 2000 },
      { ...base, id: 'two', energyWh: 30000, costBani: 0 },
    ]);
    expect(totals.average).toBe(0.5);
  });
  test('empty months and year boundaries', () => {
    expect(recentMonths(6, new Date(2026, 1, 4))).toEqual([
      '2025-09',
      '2025-10',
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
    ]);
    expect(summarize([], '2026-02')).toEqual({
      costBani: 0,
      energyWh: 0,
      count: 0,
      average: null,
    });
    expect(monthKey(new Date(2026, 8, 1, 0, 1))).toBe('2026-09');
    const { start, end } = monthRange('2026-12');
    expect(start).toBe(new Date(2026, 11, 1).getTime());
    expect(end).toBe(new Date(2027, 0, 1).getTime());
    const base = sample.sessions[0]!;
    const edge = [
      { ...base, id: 'last', date: new Date(end - 1).toISOString() },
      { ...base, id: 'next', date: new Date(end).toISOString() },
    ];
    expect(summarize(edge, '2026-12').count).toBe(1);
  });
});
describe('validation', () => {
  test('decimal separators and integer storage rounding', () => {
    expect(decimal('1,25')).toBe(1.25);
    expect(decimal(' 1.25 ')).toBe(1.25);
    expect(decimal('')).toBeNaN();
    expect(decimal('1e3')).toBeNaN();
    const s = parseSessionForm({
      id: 'test',
      date: localDateInput(now),
      locationType: 'Home',
      locationName: '',
      kwh: '12,3456',
      cost: '0',
      before: '',
      after: '80',
    });
    expect(s.energyWh).toBe(12346);
    expect(s.costBani).toBe(0);
    expect(decimalUnits('1.005', 2)).toBe(101);
    expect(decimalUnits('0,9999', 3)).toBe(1000);
  });
  test('invalid calendar, future sessions, battery ordering and positive energy', () => {
    expect(() => parseLocalDate('2026-02-30 14:00')).toThrow();
    expect(
      sessionSchema.safeParse({
        ...sample.sessions[0],
        date: new Date(Date.now() + 60000).toISOString(),
      }).success,
    ).toBe(false);
    expect(
      sessionSchema.safeParse({ ...sample.sessions[0], before: 80, after: 80 })
        .success,
    ).toBe(false);
    expect(
      sessionSchema.safeParse({ ...sample.sessions[0], energyWh: 0 }).success,
    ).toBe(false);
    expect(
      vehicleSchema.safeParse({ ...sample.vehicle, consumption: 0 }).success,
    ).toBe(false);
    expect(
      calculatorSchema.safeParse({ current: 70, target: 60, tariff: 1 })
        .success,
    ).toBe(false);
    expect(
      calculatorSchema.safeParse({ current: 70, target: 70, tariff: 0 })
        .success,
    ).toBe(true);
  });
  test('backups validate all records and reject unknown format and duplicate IDs', () => {
    const backup = { version: 2, exportedAt: now.toISOString(), data: sample };
    expect(backupSchema.safeParse(backup).success).toBe(true);
    const v1 = backupSchema.parse({
      version: 1,
      exportedAt: now.toISOString(),
      data: { ...sample, preferences: undefined },
    });
    expect(v1.data.preferences).toBeNull();
    expect(backupSchema.safeParse({ ...backup, version: 3 }).success).toBe(
      false,
    );
    expect(
      backupSchema.safeParse({
        ...backup,
        data: { ...sample, sessions: [...sample.sessions, sample.sessions[0]] },
      }).success,
    ).toBe(false);
    expect(
      backupSchema.safeParse({
        ...backup,
        data: {
          ...sample,
          sessions: [{ ...sample.sessions[0], costBani: -1 }],
        },
      }).success,
    ).toBe(false);
  });
});
test('demo is isolated and historical edits never update battery', async () => {
  const personal = new MemoryRepository(sample);
  const demo = new MemoryRepository(sample);
  const before = await personal.read();
  await demo.deleteSession(sample.sessions[0]!.id);
  await personal.saveSession({ ...sample.sessions[0]!, after: 90 });
  expect((await personal.read()).battery).toEqual(before.battery);
  expect((await personal.read()).sessions).toHaveLength(18);
  expect((await demo.read()).sessions).toHaveLength(17);
  expect(
    (await new MemoryRepository(demoData(now)).read()).sessions,
  ).toHaveLength(18);
});
test('invalid replacement leaves existing data intact', async () => {
  const repo = new MemoryRepository(sample);
  await expect(
    repo.replace({
      ...sample,
      sessions: [{ ...sample.sessions[0]!, energyWh: -1 }],
    }),
  ).rejects.toThrow();
  expect(await repo.read()).toEqual(sample);
});
