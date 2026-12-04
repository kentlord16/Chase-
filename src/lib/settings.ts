import { useSyncExternalStore } from 'react';
import { Capacitor } from '@capacitor/core';
import type { RunGoal, ZombieLevel } from '../core/types';
import type { Units } from '../core/units';

export interface Settings {
  name: string;
  units: Units;
  weightKg: number;
  weeklyGoal: number; // metres
  voice: boolean; // spoken cues (otherwise tones only)
  splitCues: boolean;
  sound: boolean;
  haptics: boolean;
  autoPause: boolean;
  keepAwake: boolean;
  countdown: boolean;
  zombieLevel: ZombieLevel;
  goal: RunGoal | null; // target for the next run
  warmup: number; // s
  simulate: boolean; // demo / treadmill-free testing without GPS
  simPace: number; // m/s
  onboarded: boolean;
  theme: 'auto' | 'light' | 'dark';
}

const KEY = 'chase.settings.v1';
const DEFAULTS: Settings = {
  name: '', units: 'mi', weightKg: 70, weeklyGoal: 16093, voice: true, splitCues: true, sound: true,
  haptics: true, autoPause: true, keepAwake: !Capacitor.isNativePlatform(), countdown: true, zombieLevel: 'off', goal: null, warmup: 0,
  simulate: false, simPace: 2.9, onboarded: false, theme: 'auto',
};

let state: Settings = (() => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    // v2: zombies can strike from the very start, so drop the old 5-minute default warm-up.
    if (saved.v !== 2) { if (saved.warmup === 300) saved.warmup = 0; saved.v = 2; }
    return { ...DEFAULTS, ...saved };
  } catch { return DEFAULTS; }
})();
const subs = new Set<() => void>();

export const getSettings = () => state;
export function setSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private mode */ }
  subs.forEach((f) => f());
  if ('theme' in patch) applyTheme();
}

/** Light by default (readable in sunshine), dark when the phone is in dark mode or the runner asks. */
export function applyTheme() {
  const dark = state.theme === 'dark' || (state.theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#000000' : '#ffffff');
}
if (typeof window !== 'undefined') matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
export function useSettings(): Settings {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getSettings);
}
