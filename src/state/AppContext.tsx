import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppData, emptyData } from '../domain/models';
import { demoData, MemoryRepository, Repository } from '../data/repository';
import { openRepository } from '../data/sqlite';

type AppState = {
  data: AppData;
  demo: boolean;
  loading: boolean;
  error: string | null;
  retry(): void;
  enterDemo(): Promise<void>;
  exitDemo(): Promise<void>;
  mutate(action: (repository: Repository) => Promise<void>): Promise<void>;
};
const Context = createContext<AppState | null>(null);
export function AppProvider({ children }: { children: React.ReactNode }) {
  const personal = useRef<Repository | null>(null);
  const active = useRef<Repository | null>(null);
  const [data, setData] = useState<AppData>(emptyData);
  const [demo, setDemo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let cancelled = false;
    void openRepository()
      .then(async (repo) => {
        const saved = await repo.read();
        if (!cancelled) {
          personal.current = repo;
          active.current = repo;
          setData(saved);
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
    data,
    demo,
    loading,
    error,
    retry: () => {
      setLoading(true);
      setError(null);
      setAttempt((v) => v + 1);
    },
    async enterDemo() {
      const repo = new MemoryRepository(demoData());
      active.current = repo;
      setData(await repo.read());
      setDemo(true);
    },
    async exitDemo() {
      if (!personal.current) throw new Error('Personal storage unavailable');
      const saved = await personal.current.read();
      active.current = personal.current;
      setData(saved);
      setDemo(false);
    },
    async mutate(action) {
      const repo = active.current;
      if (!repo) throw new Error('Storage is not ready');
      await action(repo);
      const saved = await repo.read();
      if (repo === active.current) setData(saved);
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useApp() {
  const value = useContext(Context);
  if (!value) throw new Error('AppProvider required');
  return value;
}
