import {
  DependencyList,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { ChargingSession } from '../domain/models';
import { Repository, SessionCursor } from '../data/repository';
import { useApp } from './AppContext';

const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Your data could not be loaded.';

/**
 * Runs a read against the active repository and re-runs it after every write
 * or demo switch. The previous result stays visible while a refresh loads.
 */
export function useRepositoryQuery<T>(
  read: (repository: Repository) => Promise<T>,
  deps: DependencyList,
) {
  const { query, revision } = useApp();
  const [state, setState] = useState<{
    data: T | undefined;
    error: string | null;
  }>({ data: undefined, error: null });
  useEffect(() => {
    let cancelled = false;
    query(read).then(
      (data) => !cancelled && setState({ data, error: null }),
      (e) => !cancelled && setState((s) => ({ ...s, error: message(e) })),
    );
    return () => {
      cancelled = true;
    };
    // `read` is recreated on every render; callers list what it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision, ...deps]);
  return state;
}

/**
 * Keyset pagination over the charging history, newest first. A month change
 * starts again from one page; a data change reloads as many rows as were
 * already visible, so the list keeps its length after an edit.
 */
export function useSessionPages(month: string | undefined, pageSize = 30) {
  const { query, revision } = useApp();
  const [sessions, setSessions] = useState<ChargingSession[]>([]);
  const [next, setNext] = useState<SessionCursor | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const generation = useRef(0);
  const busy = useRef(false);
  const shown = useRef(0);
  const lastMonth = useRef(month);

  const load = useCallback(
    async (gen: number, limit: number, after?: SessionCursor) => {
      busy.current = true;
      setLoading(true);
      try {
        const page = await query((r) =>
          r.listSessions({ month, limit, after }),
        );
        if (gen !== generation.current) return;
        setSessions((current) => {
          const merged = after ? [...current, ...page.sessions] : page.sessions;
          shown.current = merged.length;
          return merged;
        });
        setNext(page.next);
        setError(null);
      } catch (e) {
        if (gen === generation.current) setError(message(e));
      } finally {
        if (gen === generation.current) {
          busy.current = false;
          setLoading(false);
        }
      }
    },
    [month, query],
  );

  useEffect(() => {
    const gen = ++generation.current;
    const monthChanged = lastMonth.current !== month;
    lastMonth.current = month;
    if (monthChanged) {
      setSessions([]);
      shown.current = 0;
    }
    void load(gen, Math.max(pageSize, monthChanged ? 0 : shown.current));
    // `load` changes with `query`, which is recreated on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, revision, pageSize]);

  const loadMore = () => {
    if (busy.current || !next) return;
    void load(generation.current, pageSize, next);
  };
  return { sessions, loading, error, hasMore: next !== null, loadMore };
}
