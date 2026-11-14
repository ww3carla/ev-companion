import {
  AppData,
  BatteryReading,
  ChargingSession,
  VehicleProfile,
  dataSchema,
  emptyData,
} from '../domain/models';

export interface Repository {
  read(): Promise<AppData>;
  saveVehicle(vehicle: VehicleProfile): Promise<void>;
  saveBattery(battery: BatteryReading): Promise<void>;
  saveSession(session: ChargingSession): Promise<void>;
  deleteSession(id: string): Promise<void>;
  replace(data: AppData): Promise<void>;
}
export class MemoryRepository implements Repository {
  private data: AppData;
  constructor(initial = emptyData()) {
    this.data = dataSchema.parse(initial);
  }
  async read() {
    return dataSchema.parse(this.data);
  }
  async replace(data: AppData) {
    this.data = dataSchema.parse(data);
  }
  async saveVehicle(vehicle: VehicleProfile) {
    await this.replace({ ...this.data, vehicle });
  }
  async saveBattery(battery: BatteryReading) {
    await this.replace({ ...this.data, battery });
  }
  async saveSession(session: ChargingSession) {
    await this.replace({
      ...this.data,
      sessions: [
        ...this.data.sessions.filter((s) => s.id !== session.id),
        session,
      ],
    });
  }
  async deleteSession(id: string) {
    await this.replace({
      ...this.data,
      sessions: this.data.sessions.filter((s) => s.id !== id),
    });
  }
}
export function demoData(now = new Date()): AppData {
  return {
    vehicle: {
      make: 'Hyundai',
      model: 'IONIQ 5',
      name: 'The daily escape',
      capacityKwh: 77.4,
      consumption: 16.8,
    },
    battery: { percentage: 72, updatedAt: now.toISOString() },
    sessions: Array.from({ length: 18 }, (_, i) => ({
      id: `demo-${i}`,
      date: new Date(
        now.getFullYear(),
        now.getMonth() - Math.floor(i / 3),
        Math.max(1, Math.min(now.getDate() - 1, 5 + (i % 3) * 8)),
      ),
      locationType: (['Home', 'Public', 'Work'] as const)[i % 3]!,
      locationName: ['Home garage', 'City charging', 'Office parking'][i % 3],
      energyWh: 18000 + i * 700,
      costBani: i % 3 === 2 ? 0 : 2100 + i * 170,
      before: 25,
      after: 65,
    })).map((s) => ({ ...s, date: s.date.toISOString() })),
  };
}
