import { useMemo, useSyncExternalStore } from 'react';
import type { Challenge } from '../core/codec';
import type { Run } from '../core/types';
import { useSettings } from './settings';

/** Tiny IndexedDB wrapper + in-memory cache that React can subscribe to. */
export interface ChallengeAttempt { runId: string; sec: number; beat: boolean; margin: number; at: number }
export interface ChallengeRec { id: string; code: string; c: Challenge; addedAt: number; attempts: ChallengeAttempt[] }

const DB = 'chase';
let dbp: Promise<IDBDatabase> | null = null;
function open(): Promise<IDBDatabase> {
  dbp ??= new Promise((res, rej) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('runs', { keyPath: 'id' });
      req.result.createObjectStore('challenges', { keyPath: 'id' });
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  });
  return dbp;
}
async function all<T>(store: string): Promise<T[]> {
  const db = await open();
  return new Promise((res, rej) => {
    const r = db.transaction(store).objectStore(store).getAll();
    r.onsuccess = () => res(r.result as T[]);
    r.onerror = () => rej(r.error);
  });
}
async function put(store: string, v: unknown) {
  const db = await open();
  return new Promise<void>((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).put(v);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}
async function del(store: string, id: string) {
  const db = await open();
  return new Promise<void>((res, rej) => {
    const tx = db.transaction(store, 'readwrite');
    tx.objectStore(store).delete(id);
    tx.oncomplete = () => res();
    tx.onerror = () => rej(tx.error);
  });
}

interface Data { runs: Run[]; challenges: ChallengeRec[]; ready: boolean }
let data: Data = { runs: [], challenges: [], ready: false };
const subs = new Set<() => void>();
const emit = (next: Partial<Data>) => { data = { ...data, ...next }; subs.forEach((f) => f()); };
const byDate = (a: Run, b: Run) => b.startedAt - a.startedAt;

export async function loadData() {
  try {
    const [runs, challenges] = await Promise.all([all<Run>('runs'), all<ChallengeRec>('challenges')]);
    emit({ runs: runs.sort(byDate), challenges: challenges.sort((a, b) => b.addedAt - a.addedAt), ready: true });
  } catch {
    emit({ ready: true });
  }
}
export const getData = () => data;
/**
 * Runs made by the simulated runner only show while Demo mode is on, so they never
 * pollute real totals, bests, streaks or stickers.
 */
export function useData(): Data {
  const d = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getData);
  const demo = useSettings().simulate;
  return useMemo(() => (demo ? d : { ...d, runs: d.runs.filter((r) => r.source !== 'sim') }), [d, demo]);
}

export async function saveRun(run: Run) {
  emit({ runs: [run, ...data.runs.filter((r) => r.id !== run.id)].sort(byDate) });
  await put('runs', run).catch(() => {});
}
export async function deleteRun(id: string) {
  emit({ runs: data.runs.filter((r) => r.id !== id) });
  await del('runs', id).catch(() => {});
}
export async function saveChallenge(c: ChallengeRec) {
  emit({ challenges: [c, ...data.challenges.filter((x) => x.id !== c.id)] });
  await put('challenges', c).catch(() => {});
}
export async function deleteChallenge(id: string) {
  emit({ challenges: data.challenges.filter((c) => c.id !== id) });
  await del('challenges', id).catch(() => {});
}
