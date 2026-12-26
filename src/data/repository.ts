import {
  AppData,
  BatteryReading,
  ChargingPreferences,
  ChargingSession,
  VehicleProfile,
  dataSchema,
  emptyData,
} from '../domain/models';
import {
  MonthSummary,
  Summary,
  monthKey,
  monthRange,
  summarize,
} from '../domain/calculations';

export type Profile = Pick<AppData, 'vehicle' | 'battery' | 'preferences'>;
/** Position of the last session on a page. Sessions are ordered newest first. */
export type SessionCursor = { dateMs: number; id: string };
export type SessionQuery = {
  /** Local month key (YYYY-MM). Omit for all time. */
  month?: string;
  limit: number;
  after?: SessionCursor;
};
export type SessionPage = {
  sessions: ChargingSession[];
  next: SessionCursor | null;
};

export interface Repository {
  /** Every record, validated. Meant for backups; screens use the queries below. */
  read(): Promise<AppData>;
  readProfile(): Promise<Profile>;
  getSession(id: string): Promise<ChargingSession | null>;
  latestSession(): Promise<ChargingSession | null>;
  listSessions(query: SessionQuery): Promise<SessionPage>;
  summarize(month?: string): Promise<Summary>;
  summarizeMonths(months: string[]): Promise<MonthSummary[]>;
  /** Local months that contain at least one session, newest first. */
  sessionMonths(): Promise<string[]>;
  saveVehicle(vehicle: VehicleProfile): Promise<void>;
  saveBattery(battery: BatteryReading): Promise<void>;
  savePreferences(preferences: ChargingPreferences): Promise<void>;
  saveSession(session: ChargingSession): Promise<void>;
  deleteSession(id: string): Promise<void>;
  replace(data: AppData): Promise<void>;
}

export const cursorOf = (session: ChargingSession): SessionCursor => ({
  dateMs: Date.parse(session.date),
  id: session.id,
});
// Same ordering as SQL `ORDER BY date_ms DESC, id DESC` for ASCII ids.
const compareNewestFirst = (a: SessionCursor, b: SessionCursor) =>
  b.dateMs - a.dateMs || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0);

export class MemoryRepository implements Repository {
  private data: AppData = emptyData();
  private ordered: { key: SessionCursor; session: ChargingSession }[] = [];
  constructor(initial = emptyData()) {
    this.store(initial);
  }
  private store(data: AppData) {
    const valid = dataSchema.parse(data);
    this.data = valid;
    this.ordered = valid.sessions
      .map((session) => ({ key: cursorOf(session), session }))
      .sort((a, b) => compareNewestFirst(a.key, b.key));
  }
  async read() {
    return dataSchema.parse(this.data);
  }
  async readProfile() {
    const { vehicle, battery, preferences } = this.data;
    return { vehicle, battery, preferences };
  }
  async getSession(id: string) {
    const found = this.data.sessions.find((s) => s.id === id);
    return found ? { ...found } : null;
  }
  async latestSession() {
    return (await this.listSessions({ limit: 1 })).sessions[0] ?? null;
  }
  async listSessions({ month, limit, after }: SessionQuery) {
    const range = month ? monthRange(month) : null;
    const matches = this.ordered.filter(
      ({ key }) =>
        (!range || (key.dateMs >= range.start && key.dateMs < range.end)) &&
        (!after || compareNewestFirst(after, key) > 0),
    );
    const page = matches.slice(0, limit).map(({ session }) => ({ ...session }));
    const last = page[page.length - 1];
    return {
      sessions: page,
      next: matches.length > limit && last ? cursorOf(last) : null,
    };
  }
  async summarize(month?: string) {
    return summarize(this.data.sessions, month);
  }
  async summarizeMonths(months: string[]) {
    return months.map((month) => ({
      month,
      ...summarize(this.data.sessions, month),
    }));
  }
  async sessionMonths() {
    return [
      ...new Set(this.ordered.map(({ key }) => monthKey(new Date(key.dateMs)))),
    ];
  }
  async replace(data: AppData) {
    this.store(data);
  }
  async saveVehicle(vehicle: VehicleProfile) {
    this.store({ ...this.data, vehicle });
  }
  async saveBattery(battery: BatteryReading) {
    this.store({ ...this.data, battery });
  }
  async savePreferences(preferences: ChargingPreferences) {
    this.store({ ...this.data, preferences });
  }
  async saveSession(session: ChargingSession) {
    this.store({
      ...this.data,
      sessions: [
        ...this.data.sessions.filter((s) => s.id !== session.id),
        session,
      ],
    });
  }
  async deleteSession(id: string) {
    this.store({
      ...this.data,
      sessions: this.data.sessions.filter((s) => s.id !== id),
    });
  }
}

const demoVehicle: VehicleProfile = {
  make: 'Hyundai',
  model: 'IONIQ 5',
  name: 'The daily escape',
  capacityKwh: 77.4,
  consumption: 16.8,
};
// Sample two-rate tariff, not a real supplier's prices.
const demoPreferences: ChargingPreferences = {
  chargerKw: 7.4,
  standardBaniPerMwh: 130_000,
  offPeak: { start: 22 * 60, end: 7 * 60, baniPerMwh: 75_000 },
};
const locations = [
  ['Home', 'Home garage'],
  ['Public', 'City charging'],
  ['Work', 'Office parking'],
] as const;

export function demoData(now = new Date()): AppData {
  return {
    vehicle: demoVehicle,
    battery: { percentage: 72, updatedAt: now.toISOString() },
    preferences: demoPreferences,
    sessions: Array.from({ length: 18 }, (_, i) => ({
      id: `demo-${i}`,
      // Never in the future, even early on the first day of a month.
      date: new Date(
        Math.min(
          now.getTime(),
          new Date(
            now.getFullYear(),
            now.getMonth() - Math.floor(i / 3),
            Math.max(1, Math.min(now.getDate() - 1, 5 + (i % 3) * 8)),
            [22, 18, 9][i % 3],
            [15, 40, 5][i % 3],
          ).getTime(),
        ),
      ).toISOString(),
      locationType: locations[i % 3]![0],
      locationName: locations[i % 3]![1],
      energyWh: 18000 + i * 700,
      costBani: i % 3 === 2 ? 0 : 2100 + i * 170,
      before: 25,
      after: 65,
    })),
  };
}

/**
 * A large, deterministic history for performance checks: `count` sessions
 * spread evenly over the `months` before `now`.
 */
export function stressData(
  count: number,
  now = new Date(),
  months = 36,
): AppData {
  const end = now.getTime() - 60_000;
  const span = new Date(now).setMonth(now.getMonth() - months) - end;
  return {
    vehicle: demoVehicle,
    battery: { percentage: 72, updatedAt: now.toISOString() },
    preferences: demoPreferences,
    sessions: Array.from({ length: count }, (_, i) => ({
      id: `stress-${String(i).padStart(6, '0')}`,
      date: new Date(end + Math.round((span * i) / count)).toISOString(),
      locationType: locations[i % 3]![0],
      locationName: locations[i % 3]![1],
      energyWh: 8000 + ((i * 7919) % 50000),
      costBani: i % 3 === 0 ? 0 : 900 + ((i * 104729) % 9000),
      before: 20 + (i % 30),
      after: 70 + (i % 30),
    })),
  };
}
