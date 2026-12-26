import { z } from 'zod';
import {
  ChargingPreferences,
  decimal,
  decimalUnits,
  preferencesSchema,
} from './models';

/** Share of grid energy that reaches the battery. Typical for AC charging. */
export const CHARGING_EFFICIENCY = 0.9;
const MINUTE = 60_000;

export type ChargePlan = {
  /** Energy billed at the charger, including losses. */
  gridEnergyWh: number;
  durationMs: number;
  start: Date;
  end: Date;
  costBani: number;
  /** Cost if charging started right now. */
  nowCostBani: number;
  /** False when the charge cannot finish before departure. */
  fits: boolean;
};

export const formatTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
export function parseTime(value: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  const hours = Number(match?.[1]);
  const minutes = Number(match?.[2]);
  if (!match || hours > 23 || minutes > 59)
    throw new Error('Use a 24-hour time such as 07:30');
  return hours * 60 + minutes;
}
/** The next moment after `now` when the local clock shows `minutes`. */
export function nextOccurrence(minutes: number, now: Date) {
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    0,
    minutes,
  );
  return today > now
    ? today
    : new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        minutes,
      );
}

/**
 * Price intervals (epoch ms) covering [from, to). Built from local midnight
 * of each day, so the off-peak window follows the wall clock across
 * daylight saving changes.
 */
function priceIntervals(prefs: ChargingPreferences, from: number, to: number) {
  const intervals: {
    start: number;
    end: number;
    baniPerMwh: number;
    offPeak: boolean;
  }[] = [];
  const first = new Date(from);
  for (let day = -1; ; day++) {
    const at = (minute: number, offset = 0) =>
      new Date(
        first.getFullYear(),
        first.getMonth(),
        first.getDate() + day + offset,
        0,
        minute,
      ).getTime();
    const dayStart = at(0);
    if (dayStart >= to) return intervals;
    intervals.push({
      start: dayStart,
      end: at(0, 1),
      baniPerMwh: prefs.standardBaniPerMwh,
      offPeak: false,
    });
    const peak = prefs.offPeak;
    if (peak)
      intervals.push({
        start: at(peak.start),
        // A window like 22:00–07:00 ends on the next day.
        end: at(peak.end, peak.end > peak.start ? 0 : 1),
        baniPerMwh: peak.baniPerMwh,
        offPeak: true,
      });
  }
}
// Off-peak wins wherever it overlaps the standard rate.
function priceAt(intervals: ReturnType<typeof priceIntervals>, time: number) {
  const covering = intervals.filter((i) => time >= i.start && time < i.end);
  return (covering.find((i) => i.offPeak) ?? covering[0])?.baniPerMwh ?? 0;
}

/** Exact cost in bani of drawing `gridEnergyWh` evenly over [start, end). */
function costOf(
  prefs: ChargingPreferences,
  start: number,
  end: number,
  gridEnergyWh: number,
) {
  const intervals = priceIntervals(prefs, start, end);
  const cuts = intervals
    .flatMap((i) => [i.start, i.end])
    .filter((t) => t > start && t < end)
    .concat([start, end])
    .sort((a, b) => a - b);
  let baniTimesMs = 0;
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, b] = [cuts[i]!, cuts[i + 1]!];
    if (b > a) baniTimesMs += (b - a) * priceAt(intervals, a);
  }
  // Wh × (bani/MWh) / 1e6 = bani, spread evenly over the duration.
  return Math.round((baniTimesMs * gridEnergyWh) / (end - start) / 1e6);
}

/**
 * Finds the cheapest single, uninterrupted charge that ends by `departure`.
 * With constant power the cost changes linearly between price boundaries,
 * so the cheapest start is now, the latest start, or a start or end that
 * lines up with a boundary. Only those candidates are checked. Ties go to
 * the earliest start, which leaves a buffer if charging runs slow.
 */
export function planCharge({
  now,
  departure,
  batteryEnergyWh,
  prefs,
}: {
  now: Date;
  departure: Date;
  batteryEnergyWh: number;
  prefs: ChargingPreferences;
}): ChargePlan {
  const gridEnergyWh = Math.round(batteryEnergyWh / CHARGING_EFFICIENCY);
  const durationMs =
    Math.ceil((gridEnergyWh / (prefs.chargerKw * 1000)) * 60) * MINUTE;
  const earliest = Math.ceil(now.getTime() / MINUTE) * MINUTE;
  const latest =
    Math.floor((departure.getTime() - durationMs) / MINUTE) * MINUTE;
  const nowCostBani = durationMs
    ? costOf(prefs, earliest, earliest + durationMs, gridEnergyWh)
    : 0;
  const result = (start: number, costBani: number, fits: boolean) => ({
    gridEnergyWh,
    durationMs,
    start: new Date(start),
    end: new Date(start + durationMs),
    costBani,
    nowCostBani,
    fits,
  });
  if (!durationMs) return result(earliest, 0, true);
  if (latest < earliest) return result(earliest, nowCostBani, false);

  const boundaries = priceIntervals(prefs, earliest, departure.getTime())
    .flatMap((i) => [i.start, i.end])
    .flatMap((t) => [t, t - durationMs]);
  const candidates = [earliest, latest, ...boundaries]
    .filter((t) => t >= earliest && t <= latest)
    .sort((a, b) => a - b);
  let best = { start: earliest, cost: nowCostBani };
  for (const start of candidates) {
    const cost = costOf(prefs, start, start + durationMs, gridEnergyWh);
    if (cost < best.cost) best = { start, cost };
  }
  return result(best.start, best.cost, true);
}

const percentage = z.number().finite().min(0).max(100);
export const plannerInputSchema = z
  .object({ current: percentage, target: percentage, departure: z.number() })
  .refine((v) => v.target > v.current, {
    message: 'Target must be higher than the current battery',
    path: ['target'],
  });

export function parsePreferencesForm(form: {
  chargerKw: string;
  standardPrice: string;
  offPeakStart: string;
  offPeakEnd: string;
  offPeakPrice: string;
}) {
  const offPeak = form.offPeakPrice.trim()
    ? {
        start: parseTime(form.offPeakStart),
        end: parseTime(form.offPeakEnd),
        baniPerMwh: decimalUnits(form.offPeakPrice, 5),
      }
    : null;
  return preferencesSchema.parse({
    chargerKw: decimal(form.chargerKw),
    // RON/kWh × 100 000 = bani/MWh
    standardBaniPerMwh: decimalUnits(form.standardPrice, 5),
    offPeak,
  });
}
/** At least two decimals, like a bill, without losing any stored digit. */
export const priceText = (baniPerMwh: number) => {
  const text = String(baniPerMwh / 100_000);
  const decimals = text.split('.')[1]?.length ?? 0;
  return decimals < 2 ? (baniPerMwh / 100_000).toFixed(2) : text;
};
