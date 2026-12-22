import { z } from 'zod';

export const decimal = (text: string) => {
  const normalized = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(normalized) ? Number(normalized) : NaN;
};
// Convert decimal text directly to integer units, avoiding binary rounding at .005.
export const decimalUnits = (text: string, places: number) => {
  if (!Number.isFinite(decimal(text))) return NaN;
  const [whole = '0', fraction = ''] = text.trim().replace(',', '.').split('.');
  return (
    Number(whole) * 10 ** places +
    Number(fraction.padEnd(places, '0').slice(0, places)) +
    (Number(fraction[places] ?? '0') >= 5 ? 1 : 0)
  );
};
const positive = z.number().finite().positive();
const percentage = z.number().finite().min(0).max(100);
const timestamp = z.string().datetime({ offset: true });
export const vehicleSchema = z.object({
  make: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(80),
  name: z.string().trim().max(80).optional(),
  capacityKwh: positive.max(1000),
  consumption: positive.max(1000),
});
export const batterySchema = z.object({ percentage, updatedAt: timestamp });
export const sessionSchema = z
  .object({
    id: z.string().min(1).max(100),
    date: timestamp.refine(
      (v) => new Date(v).getTime() <= Date.now(),
      'Date cannot be in the future',
    ),
    locationType: z.enum(['Home', 'Public', 'Work']),
    locationName: z.string().trim().max(120).optional(),
    energyWh: z.number().int().positive().safe(),
    costBani: z.number().int().nonnegative().safe(),
    before: percentage.optional(),
    after: percentage.optional(),
  })
  .refine(
    (s) =>
      s.before === undefined || s.after === undefined || s.after > s.before,
    {
      message: 'Final battery must be higher than starting battery',
      path: ['after'],
    },
  );
const minuteOfDay = z.number().int().min(0).max(1439);
// Electricity prices are integer bani per MWh: 4 decimals of RON/kWh, exact.
const baniPerMwh = z.number().int().nonnegative().max(100_000_000);
export const preferencesSchema = z.object({
  chargerKw: positive.max(400),
  standardBaniPerMwh: baniPerMwh,
  offPeak: z
    .object({ start: minuteOfDay, end: minuteOfDay, baniPerMwh })
    .refine((p) => p.start !== p.end, {
      message: 'Off-peak start and end must differ',
      path: ['end'],
    })
    .nullable(),
});
export const dataSchema = z
  .object({
    vehicle: vehicleSchema.nullable(),
    battery: batterySchema.nullable(),
    // Backups from 1.0 have no preferences.
    preferences: preferencesSchema.nullable().default(null),
    sessions: z.array(sessionSchema).max(50000),
  })
  .refine(
    (data) =>
      new Set(data.sessions.map((s) => s.id)).size === data.sessions.length,
    'Duplicate session IDs',
  )
  .refine(
    (data) =>
      data.vehicle !== null ||
      (data.battery === null && data.sessions.length === 0),
    'Vehicle is required for saved data',
  );
export const BACKUP_VERSION = 2;
export const backupSchema = z.object({
  // 2 adds charging preferences; 1.0 backups (version 1) still import.
  version: z.union([z.literal(1), z.literal(BACKUP_VERSION)]),
  exportedAt: timestamp,
  data: dataSchema,
});
export const calculatorSchema = z
  .object({
    current: percentage,
    target: percentage,
    tariff: z.number().finite().nonnegative(),
  })
  .refine((v) => v.target >= v.current, {
    message: 'Target must be at least the current battery',
    path: ['target'],
  });
export type VehicleProfile = z.infer<typeof vehicleSchema>;
export type BatteryReading = z.infer<typeof batterySchema>;
export type ChargingSession = z.infer<typeof sessionSchema>;
export type ChargingPreferences = z.infer<typeof preferencesSchema>;
export type AppData = z.infer<typeof dataSchema>;
export type Backup = z.infer<typeof backupSchema>;
export const emptyData = (): AppData => ({
  vehicle: null,
  battery: null,
  preferences: null,
  sessions: [],
});
