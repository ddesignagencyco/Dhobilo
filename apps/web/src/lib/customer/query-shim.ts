'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

export type QueryKey = readonly unknown[];

type QueryStatus = 'pending' | 'success' | 'error';

interface QuerySnapshot<TData = unknown> {
  data: TData | undefined;
  status: QueryStatus;
  error: Error | null;
  isFetching: boolean;
  updatedAt: number;
}

interface CacheEntry {
  key: QueryKey;
  snapshot: QuerySnapshot;
  listeners: Set<() => void>;
  inflight?: Promise<unknown>;
  appendInflight?: Promise<unknown>;
}

interface ActiveQuery {
  refetch: () => Promise<unknown>;
  isEnabled: () => boolean;
}

export interface InfiniteData<TPage> {
  pages: TPage[];
  pageParams: unknown[];
}

export interface QueryOptions<TData> {
  queryKey: QueryKey;
  queryFn: (context: { pageParam?: unknown }) => Promise<TData>;
  enabled?: boolean;
  staleTime?: number;
  gcTime?: number;
  retry?: boolean | number | ((failureCount: number, error: unknown) => boolean);
  retryDelay?: (attempt: number) => number;
  refetchInterval?: number;
}

export interface InfiniteQueryOptions<TPage> extends Omit<QueryOptions<TPage>, 'queryFn'> {
  queryFn: (context: { pageParam?: unknown }) => Promise<TPage>;
  initialPageParam?: unknown;
  getNextPageParam: (lastPage: TPage, pages: TPage[]) => unknown;
}

export interface MutationOptions<TData, TVariables> {
  mutationFn: (variables: TVariables) => Promise<TData>;
  onSuccess?: (data: TData, variables: TVariables) => void;
  onError?: (error: Error, variables: TVariables) => void;
}

export interface QueryResult<TData> {
  data: TData | undefined;
  error: Error | null;
  isError: boolean;
  isFetching: boolean;
  isLoading: boolean;
  isPending: boolean;
  isSuccess: boolean;
  status: QueryStatus;
  refetch: () => Promise<TData | undefined>;
}

export interface InfiniteQueryResult<TPage> extends Omit<QueryResult<InfiniteData<TPage>>, 'refetch'> {
  fetchNextPage: () => Promise<void>;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  refetch: () => Promise<InfiniteData<TPage> | undefined>;
}

export interface MutationResult<TData, TVariables> {
  data: TData | undefined;
  error: Error | null;
  isError: boolean;
  isPending: boolean;
  isSuccess: boolean;
  status: 'idle' | 'pending' | 'success' | 'error';
  mutate: (variables: TVariables) => void;
  mutateAsync: (variables: TVariables) => Promise<TData>;
  reset: () => void;
}

const EMPTY_SNAPSHOT: QuerySnapshot = {
  data: undefined,
  status: 'pending',
  error: null,
  isFetching: false,
  updatedAt: 0,
};

const isServer = typeof window === 'undefined';
const cache = new Map<string, CacheEntry>();
const activeQueries = new Map<string, Set<ActiveQuery>>();

function serializeKey(key: QueryKey): string {
  try {
    return JSON.stringify(key);
  } catch {
    return key.map((part) => String(part)).join('|');
  }
}

function ensureEntry(id: string, key: QueryKey): CacheEntry {
  const existing = cache.get(id);
  if (existing) return existing;
  const entry: CacheEntry = { key, snapshot: EMPTY_SNAPSHOT, listeners: new Set() };
  if (!isServer) cache.set(id, entry);
  return entry;
}

function readSnapshot(id: string): QuerySnapshot {
  return cache.get(id)?.snapshot ?? EMPTY_SNAPSHOT;
}

function commit(entry: CacheEntry, patch: Partial<QuerySnapshot>): void {
  entry.snapshot = { ...entry.snapshot, ...patch };
  for (const listener of entry.listeners) listener();
}

function registerActive(id: string, query: ActiveQuery): void {
  let set = activeQueries.get(id);
  if (!set) {
    set = new Set();
    activeQueries.set(id, set);
  }
  set.add(query);
}

function unregisterActive(id: string, query: ActiveQuery): void {
  const set = activeQueries.get(id);
  if (!set) return;
  set.delete(query);
  if (set.size === 0) activeQueries.delete(id);
}

function matchesPrefix(key: QueryKey, prefix: QueryKey): boolean {
  if (prefix.length > key.length) return false;
  return prefix.every((part, index) => JSON.stringify(part) === JSON.stringify(key[index]));
}

function normalizeError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

async function fetchData<TData>(
  id: string,
  key: QueryKey,
  options: QueryOptions<TData>,
  force: boolean,
  pageParam: unknown,
  merge: ((data: TData, previous: unknown) => TData) | undefined,
  append: boolean,
): Promise<TData | undefined> {
  const entry = ensureEntry(id, key);
  if (!force && entry.snapshot.status === 'success' && Date.now() - entry.snapshot.updatedAt < (options.staleTime ?? 0)) {
    return entry.snapshot.data as TData | undefined;
  }
  const existing = append ? entry.appendInflight : entry.inflight;
  if (existing) return existing as Promise<TData | undefined>;

  const task = (async () => {
    commit(entry, { isFetching: true, error: null });
    let attempt = 0;
    for (;;) {
      try {
        const result = await options.queryFn({ pageParam });
        const data = merge ? merge(result, entry.snapshot.data) : result;
        commit(entry, { data, status: 'success', error: null, isFetching: false, updatedAt: Date.now() });
        return data;
      } catch (error) {
        const normalized = normalizeError(error);
        const retry =
          typeof options.retry === 'function'
            ? options.retry(attempt, error)
            : typeof options.retry === 'number'
              ? attempt < options.retry
              : options.retry !== false && attempt < 2;
        if (!retry) {
          commit(entry, { status: 'error', error: normalized, isFetching: false });
          throw normalized;
        }
        const delay = options.retryDelay ? options.retryDelay(attempt) : Math.min(500 * 2 ** attempt, 4_000);
        await new Promise((resolve) => setTimeout(resolve, delay));
        attempt += 1;
      }
    }
  })();

  if (append) entry.appendInflight = task;
  else entry.inflight = task;
  try {
    return await task;
  } finally {
    if (append && entry.appendInflight === task) entry.appendInflight = undefined;
    if (!append && entry.inflight === task) entry.inflight = undefined;
  }
}

function useExternalSnapshot(id: string, keyRef: React.RefObject<QueryKey>): QuerySnapshot {
  const subscribe = useCallback(
    (listener: () => void) => {
      const entry = ensureEntry(id, keyRef.current);
      entry.listeners.add(listener);
      return () => entry.listeners.delete(listener);
    },
    [id, keyRef],
  );
  const getSnapshot = useCallback(() => readSnapshot(id), [id]);
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY_SNAPSHOT);
}

export function useQuery<TData>(options: QueryOptions<TData>): QueryResult<TData> {
  const id = serializeKey(options.queryKey);
  const keyRef = useRef<QueryKey>(options.queryKey);
  // eslint-disable-next-line react-hooks/refs -- latest-key ref for callbacks/effects; never read during render
  keyRef.current = options.queryKey;
  const optionsRef = useRef(options);
  // eslint-disable-next-line react-hooks/refs -- latest-options ref for callbacks/effects; never read during render
  optionsRef.current = options;
  const snapshot = useExternalSnapshot(id, keyRef);

  const refetch = useCallback(
    () => fetchData(id, keyRef.current, optionsRef.current, true, undefined, undefined, false) as Promise<TData | undefined>,
    [id],
  );

  useEffect(() => {
    const query: ActiveQuery = { refetch: () => refetch(), isEnabled: () => optionsRef.current.enabled !== false };
    registerActive(id, query);
    if (optionsRef.current.enabled !== false) void refetch();
    return () => unregisterActive(id, query);
  }, [id, refetch]);

  useEffect(() => {
    const interval = options.refetchInterval;
    if (options.enabled === false || !interval) return;
    const timer = setInterval(() => void refetch(), interval);
    return () => clearInterval(timer);
  }, [options.enabled, options.refetchInterval, refetch]);

  const enabled = options.enabled !== false;
  const status = snapshot.status;
  return {
    data: snapshot.data as TData | undefined,
    error: snapshot.error,
    isError: status === 'error',
    isFetching: snapshot.isFetching,
    isLoading: status === 'pending' && enabled,
    isPending: status === 'pending',
    isSuccess: status === 'success',
    status,
    refetch,
  };
}

export function useInfiniteQuery<TPage>(options: InfiniteQueryOptions<TPage>): InfiniteQueryResult<TPage> {
  const id = serializeKey(options.queryKey);
  const keyRef = useRef<QueryKey>(options.queryKey);
  // eslint-disable-next-line react-hooks/refs -- latest-key ref for callbacks/effects; never read during render
  keyRef.current = options.queryKey;
  const optionsRef = useRef(options);
  // eslint-disable-next-line react-hooks/refs -- latest-options ref for callbacks/effects; never read during render
  optionsRef.current = options;
  const snapshot = useExternalSnapshot(id, keyRef);
  const [fetchingNext, setFetchingNext] = useState(false);

  const runFetch = useCallback(
    (force: boolean, pageParam: unknown, append: boolean) => {
      const current = optionsRef.current;
      const wrapped: QueryOptions<InfiniteData<TPage>> = {
        queryKey: keyRef.current,
        queryFn: async (context) => {
          const page = await current.queryFn({ pageParam: context.pageParam });
          return { pages: [page], pageParams: [context.pageParam] };
        },
        enabled: current.enabled,
        staleTime: current.staleTime,
        gcTime: current.gcTime,
        retry: current.retry,
        retryDelay: current.retryDelay,
      };
      const merge = (data: InfiniteData<TPage>, previous: unknown): InfiniteData<TPage> => {
        if (!append || !previous) return data;
        const old = previous as InfiniteData<TPage>;
        return {
          pages: [...old.pages, ...data.pages],
          pageParams: [...old.pageParams, ...data.pageParams],
        };
      };
      return fetchData(id, keyRef.current, wrapped, force, pageParam, merge, append);
    },
    [id],
  );

  const refetch = useCallback(
    () => runFetch(true, optionsRef.current.initialPageParam, false),
    [runFetch],
  );

  const fetchNextPage = useCallback(async () => {
    const current = optionsRef.current;
    const data = readSnapshot(id).data as InfiniteData<TPage> | undefined;
    const lastPage = data?.pages[data.pages.length - 1];
    if (data === undefined || lastPage === undefined) {
      await refetch();
      return;
    }
    const next = current.getNextPageParam(lastPage, data.pages);
    if (next === undefined) return;
    setFetchingNext(true);
    try {
      await runFetch(true, next, true);
    } finally {
      setFetchingNext(false);
    }
  }, [id, refetch, runFetch]);

  useEffect(() => {
    const query: ActiveQuery = { refetch: () => refetch(), isEnabled: () => optionsRef.current.enabled !== false };
    registerActive(id, query);
    if (optionsRef.current.enabled !== false) void runFetch(false, optionsRef.current.initialPageParam, false);
    return () => unregisterActive(id, query);
  }, [id, refetch, runFetch]);

  useEffect(() => {
    const interval = options.refetchInterval;
    if (options.enabled === false || !interval) return;
    const timer = setInterval(() => void refetch(), interval);
    return () => clearInterval(timer);
  }, [options.enabled, options.refetchInterval, refetch]);

  const data = snapshot.data as InfiniteData<TPage> | undefined;
  const lastPage = data?.pages[data.pages.length - 1];
  const next = data !== undefined && lastPage !== undefined ? options.getNextPageParam(lastPage, data.pages) : undefined;
  const enabled = options.enabled !== false;
  const status = snapshot.status;

  return {
    data,
    error: snapshot.error,
    fetchNextPage,
    hasNextPage: next !== undefined,
    isError: status === 'error',
    isFetching: snapshot.isFetching,
    isFetchingNextPage: fetchingNext,
    isLoading: status === 'pending' && enabled,
    isPending: status === 'pending',
    isSuccess: status === 'success',
    status,
    refetch,
  };
}

export function useMutation<TData, TVariables>(
  options: MutationOptions<TData, TVariables>,
): MutationResult<TData, TVariables> {
  const [state, setState] = useState<{
    status: MutationResult<TData, TVariables>['status'];
    data: TData | undefined;
    error: Error | null;
  }>({ status: 'idle', data: undefined, error: null });
  const optionsRef = useRef(options);
  // eslint-disable-next-line react-hooks/refs -- latest-options ref for callbacks/effects; never read during render
  optionsRef.current = options;

  const mutateAsync = useCallback(async (variables: TVariables) => {
    setState({ status: 'pending', data: undefined, error: null });
    try {
      const data = await optionsRef.current.mutationFn(variables);
      setState({ status: 'success', data, error: null });
      optionsRef.current.onSuccess?.(data, variables);
      return data;
    } catch (error) {
      const normalized = normalizeError(error);
      setState({ status: 'error', data: undefined, error: normalized });
      optionsRef.current.onError?.(normalized, variables);
      throw normalized;
    }
  }, []);

  const mutate = useCallback(
    (variables: TVariables) => {
      void mutateAsync(variables).catch(() => undefined);
    },
    [mutateAsync],
  );

  const reset = useCallback(() => setState({ status: 'idle', data: undefined, error: null }), []);

  return {
    data: state.data,
    error: state.error,
    isError: state.status === 'error',
    isPending: state.status === 'pending',
    isSuccess: state.status === 'success',
    status: state.status,
    mutate,
    mutateAsync,
    reset,
  };
}

export class QueryClient {
  getQueryData<TData>(queryKey: QueryKey): TData | undefined {
    return cache.get(serializeKey(queryKey))?.snapshot.data as TData | undefined;
  }

  setQueryData<TData>(
    queryKey: QueryKey,
    updater: TData | ((previous: TData | undefined) => TData),
  ): TData | undefined {
    const id = serializeKey(queryKey);
    const entry = ensureEntry(id, queryKey);
    const previous = entry.snapshot.data as TData | undefined;
    const data = typeof updater === 'function' ? (updater as (old: TData | undefined) => TData)(previous) : updater;
    commit(entry, { data, status: 'success', error: null, updatedAt: Date.now() });
    return data;
  }

  invalidateQueries(options: { queryKey?: QueryKey } = {}): Promise<void> {
    const prefix = options.queryKey;
    const tasks: Promise<unknown>[] = [];

    for (const [id, queries] of activeQueries) {
      const entry = cache.get(id);
      if (!entry || (prefix && !matchesPrefix(entry.key, prefix))) continue;
      commit(entry, { updatedAt: 0 });
      for (const query of queries) {
        if (query.isEnabled()) tasks.push(query.refetch().catch(() => undefined));
      }
    }

    if (prefix) {
      const entry = cache.get(serializeKey(prefix));
      if (entry) commit(entry, { updatedAt: 0 });
    }

    return Promise.all(tasks).then(() => undefined);
  }
}

const queryClient = new QueryClient();

export function useQueryClient(): QueryClient {
  return queryClient;
}
