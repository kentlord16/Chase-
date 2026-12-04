import { useSyncExternalStore } from 'react';

/** App-wide toast (outside a run). One at a time; the newest replaces the last. */
export interface Flash { text: string; face?: string; at: number }
let current: Flash | null = null;
let timer: number | undefined;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function flash(text: string, face?: string) {
  current = { text, face, at: Date.now() };
  clearTimeout(timer);
  timer = window.setTimeout(() => { current = null; emit(); }, 2800);
  emit();
}
export const useFlash = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => current);
