import {
  CHARGING_EFFICIENCY,
  nextOccurrence,
  parsePreferencesForm,
  parseTime,
  planCharge,
  priceText,
} from '../domain/planner';
import { ChargingPreferences } from '../domain/models';

const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 2, day, hour, minute);
// 7 kW, 1.30 RON/kWh by day, 0.70 RON/kWh 22:00–07:00.
const twoRate: ChargingPreferences = {
  chargerKw: 7,
  standardBaniPerMwh: 130_000,
  offPeak: { start: 22 * 60, end: 7 * 60, baniPerMwh: 70_000 },
};
// Battery energy that needs exactly `hours` at 7 kW after losses.
const hoursOfCharge = (hours: number) => hours * 7000 * CHARGING_EFFICIENCY;

describe('planCharge', () => {
  test('single rate starts as soon as possible', () => {
    const plan = planCharge({
      now: at(10, 18),
      departure: at(11, 7, 30),
      batteryEnergyWh: hoursOfCharge(2),
      prefs: { ...twoRate, offPeak: null },
    });
    expect(plan.start).toEqual(at(10, 18));
    expect(plan.end).toEqual(at(10, 20));
    expect(plan.gridEnergyWh).toBe(14_000);
    expect(plan.costBani).toBe(1820); // 14 kWh × 1.30
    expect(plan.costBani).toBe(plan.nowCostBani);
  });

  test('waits for the off-peak window across midnight', () => {
    const plan = planCharge({
      now: at(10, 18),
      departure: at(11, 7, 30),
      batteryEnergyWh: hoursOfCharge(4),
      prefs: twoRate,
    });
    expect(plan.start).toEqual(at(10, 22));
    expect(plan.end).toEqual(at(11, 2));
    expect(plan.costBani).toBe(1960); // 28 kWh × 0.70
    expect(plan.nowCostBani).toBe(3640); // 28 kWh × 1.30
    expect(plan.fits).toBe(true);
  });

  test('a charge longer than off-peak covers the whole window', () => {
    const plan = planCharge({
      now: at(10, 18),
      departure: at(11, 8),
      batteryEnergyWh: hoursOfCharge(10),
      prefs: twoRate,
    });
    // 9 h off-peak + 1 h standard; starting at 21:00 or 22:00 costs the same,
    // and ties go to the earlier start.
    expect(plan.start).toEqual(at(10, 21));
    expect(plan.costBani).toBe(9 * 7 * 70 + 7 * 130);
  });

  test('departure inside off-peak keeps the charge as late as allowed', () => {
    const plan = planCharge({
      now: at(10, 12),
      departure: at(10, 23),
      batteryEnergyWh: hoursOfCharge(2),
      prefs: twoRate,
    });
    expect(plan.end).toEqual(at(10, 23));
    expect(plan.costBani).toBe(7 * 130 + 7 * 70);
  });

  test('reports when there is not enough time', () => {
    const plan = planCharge({
      now: at(10, 6),
      departure: at(10, 7),
      batteryEnergyWh: hoursOfCharge(3),
      prefs: twoRate,
    });
    expect(plan.fits).toBe(false);
    expect(plan.start).toEqual(at(10, 6));
    expect(plan.durationMs).toBe(3 * 3_600_000);
  });

  test('a full battery needs no charge', () => {
    const plan = planCharge({
      now: at(10, 6),
      departure: at(10, 7),
      batteryEnergyWh: 0,
      prefs: twoRate,
    });
    expect(plan).toMatchObject({ costBani: 0, durationMs: 0, fits: true });
  });
});

describe('planner inputs', () => {
  test('times and next departure', () => {
    expect(parseTime('7:05')).toBe(425);
    expect(() => parseTime('24:00')).toThrow();
    expect(() => parseTime('7.30')).toThrow();
    expect(nextOccurrence(450, at(10, 6))).toEqual(at(10, 7, 30));
    expect(nextOccurrence(450, at(10, 8))).toEqual(at(11, 7, 30));
  });

  test('tariff form converts prices exactly to bani per MWh', () => {
    const prefs = parsePreferencesForm({
      chargerKw: '11',
      standardPrice: '1,2995',
      offPeakStart: '23:00',
      offPeakEnd: '06:30',
      offPeakPrice: '0.7543',
    });
    expect(prefs).toEqual({
      chargerKw: 11,
      standardBaniPerMwh: 129_950,
      offPeak: { start: 1380, end: 390, baniPerMwh: 75_430 },
    });
    expect(
      parsePreferencesForm({
        chargerKw: '7,4',
        standardPrice: '1.3',
        offPeakStart: '',
        offPeakEnd: '',
        offPeakPrice: ' ',
      }).offPeak,
    ).toBeNull();
    expect(() =>
      parsePreferencesForm({
        chargerKw: '0',
        standardPrice: '1.3',
        offPeakStart: '',
        offPeakEnd: '',
        offPeakPrice: '',
      }),
    ).toThrow();
  });
});

test.each([
  [130_000, '1.30'],
  [100_000, '1.00'],
  [75_000, '0.75'],
  [123_456, '1.23456'],
])('price %i is shown as %s', (stored, text) => {
  expect(priceText(stored)).toBe(text);
});
