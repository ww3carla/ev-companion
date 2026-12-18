import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppData, BatteryReading, VehicleProfile } from '../domain/models';
import { demoData, MemoryRepository, Repository } from '../data/repository';
import { openRepository } from '../data/sqlite';

type AppState = {
  vehicle: VehicleProfile | null;
  battery: BatteryReading | null;
  demo: boolean;
  loading: boolean;
  error: string | null;
  /** Changes after every write and repository switch; queries re-run on it. */
  revision: number;
  retry(): void;
  enterDemo(sample?: AppData): Promise<void>;
  exitDemo(): Promise<void>;
  query<T>(read: (repository: Repository) => Promise<T>): Promise<T>;
  mutate(action: (repository: Repository) => Promise<void>): Promise<void>;
};
const Context = createContext<AppState | null>(null);
export function AppProvider({ children }: { children: React.ReactNode }) {
  const personal = useRef<Repository | null>(null);
  const active = useRef<Repository | null>(null);
  const [vehicle, setVehicle] = useState<VehicleProfile | null>(null);
  const [battery, setBattery] = useState<BatteryReading | null>(null);
  const [demo, setDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [attempt, setAttempt] = useState(0);
  // Only the small profile lives in state. Sessions are queried per screen.
  const activate = async (repo: Repository) => {
    const profile = await repo.readProfile();
    active.current = repo;
    setVehicle(profile.vehicle);
    setBattery(profile.battery);
    setRevision((v) => v + 1);
  };
  useEffect(() => {
    let cancelled = false;
    void openRepository()
      .then(async (repo) => {
        const profile = await repo.readProfile();
        if (!cancelled) {
          personal.current = repo;
          active.current = repo;
          setVehicle(profile.vehicle);
          setBattery(profile.battery);
          setRevision((v) => v + 1);
        }
      })
      .catch(() => {
        if (!cancelled)
          setError('Your local data could not be opened. Please retry.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);
  const value: AppState = {
    vehicle,
    battery,
    demo,
    loading,
    error,
    revision,
    retry: () => {
      setLoading(true);
      setError(null);
      setAttempt((v) => v + 1);
    },
    async enterDemo(sample = demoData()) {
      await activate(new MemoryRepository(sample));
      setDemo(true);
    },
    async exitDemo() {
      if (!personal.current) throw new Error('Personal storage unavailable');
      await activate(personal.current);
      setDemo(false);
    },
    async query(read) {
      if (!active.current) throw new Error('Storage is not ready');
      return read(active.current);
    },
    async mutate(action) {
      const repo = active.current;
      if (!repo) throw new Error('Storage is not ready');
      await action(repo);
      const profile = await repo.readProfile();
      if (repo !== active.current) return;
      setVehicle(profile.vehicle);
      setBattery(profile.battery);
      setRevision((v) => v + 1);
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error('AppProvider required');
  return value;
}
