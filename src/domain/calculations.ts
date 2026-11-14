import { ChargingSession } from './models';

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
export const monthKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
export const monthLabel = (key: string) =>
  new Date(
    Number(key.slice(0, 4)),
    Number(key.slice(5)) - 1,
    1,
  ).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });
export const summarize = (sessions: ChargingSession[], month?: string) => {
  const selected = sessions.filter(
    (s) => !month || monthKey(new Date(s.date)) === month,
  );
  const costBani = selected.reduce((sum, s) => sum + s.costBani, 0);
  const energyWh = selected.reduce((sum, s) => sum + s.energyWh, 0);
  return {
    costBani,
    energyWh,
    count: selected.length,
    average: energyWh ? (costBani * 10) / energyWh : null,
  };
};
export const sixMonths = (sessions: ChargingSession[], now = new Date()) =>
  Array.from({ length: 6 }, (_, i) => {
    const month = monthKey(
      new Date(now.getFullYear(), now.getMonth() - 5 + i, 1),
    );
    return { month, ...summarize(sessions, month) };
  });
