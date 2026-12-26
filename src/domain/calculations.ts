import { ChargingSession } from './models';

export type Summary = {
  costBani: number;
  energyWh: number;
  count: number;
  /** RON per kWh, weighted by energy. Null when no energy was charged. */
  average: number | null;
};
export type MonthSummary = Summary & { month: string };

export const money = (bani: number) => `${(bani / 100).toFixed(2)} RON`;
export const energy = (wh: number) => `${(wh / 1000).toFixed(2)} kWh`;
export const rangeKm = (
  capacity: number,
  percent: number,
  consumption: number,
) => (capacity * percent) / consumption;
export const estimateCharge = (
  capacity: number,
  current: number,
  target: number,
  tariff: number,
) => {
  const kwh = (capacity * (target - current)) / 100;
  return { kwh, cost: kwh * tariff };
};
/** Local date and time without seconds. The separator depends on the system. */
export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
export const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
export const monthLabel = (key: string) =>
  new Date(
    Number(key.slice(0, 4)),
    Number(key.slice(5)) - 1,
    1,
  ).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
/**
 * Epoch-millisecond bounds [start, end) of a local calendar month.
 * Both repositories filter with these bounds, so SQL and memory agree on
 * what "a month" means, including daylight saving changes.
 */
export const monthRange = (key: string) => {
  const year = Number(key.slice(0, 4));
  const month = Number(key.slice(5, 7)) - 1;
  return {
    start: new Date(year, month, 1).getTime(),
    end: new Date(year, month + 1, 1).getTime(),
  };
};
/** Month keys ending with the current month, oldest first. */
export const recentMonths = (count = 6, now = new Date()) =>
  Array.from({ length: count }, (_, i) =>
    monthKey(new Date(now.getFullYear(), now.getMonth() - count + 1 + i, 1)),
  );
// Bani / 100 = RON and Wh / 1000 = kWh, so RON/kWh = bani * 10 / Wh.
export const toSummary = (
  count: number,
  costBani: number,
  energyWh: number,
): Summary => ({
  costBani,
  energyWh,
  count,
  average: energyWh ? (costBani * 10) / energyWh : null,
});
export const summarize = (sessions: ChargingSession[], month?: string) => {
  const range = month ? monthRange(month) : null;
  const selected = sessions.filter((s) => {
    if (!range) return true;
    const time = Date.parse(s.date);
    return time >= range.start && time < range.end;
  });
  return toSummary(
    selected.length,
    selected.reduce((sum, s) => sum + s.costBani, 0),
    selected.reduce((sum, s) => sum + s.energyWh, 0),
  );
};
