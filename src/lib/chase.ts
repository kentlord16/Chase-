import { useSyncExternalStore } from 'react';
import { bestEffort, paceSeries, slice, STANDARD_EFFORTS } from '../core/series';
import type { RivalSpec, Run } from '../core/types';
import { fmtDuration } from '../core/units';
import type { ChallengeRec } from './db';

/** What the next run is chasing. Zombies are separate and stack on top of any of these. */
export type ChaseChoice =
  | { kind: 'none' }
  | { kind: 'self'; runId: string; effort?: string } // whole run, or its best stretch of an effort
  | { kind: 'pace'; speed: number; dist?: number }
  | { kind: 'friend'; challengeId: string }
  | { kind: 'pack'; dist?: number };

const KEY = 'chase.choice.v1';
let choice: ChaseChoice = (() => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '') as ChaseChoice; } catch { return { kind: 'none' } as ChaseChoice; }
})();
const subs = new Set<() => void>();
export const getChoice = () => choice;
export function setChoice(c: ChaseChoice) {
  choice = c;
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* ignore */ }
  subs.forEach((f) => f());
}
export const useChoice = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, getChoice);

export const COLORS = { you: '#ffe100', ghost: '#8b5cf6', friend: '#0ea5e9', bot: '#ff4f6d', pace: '#ff5fa2', zombie: '#22c55e' };

/** Ghost options built from your own history: best efforts first, then recent runs. */
export interface GhostOption { key: string; runId: string; effort?: string; title: string; sub: string; sec: number; dist: number }

export function ghostOptions(runs: Run[]): GhostOption[] {
  const out: GhostOption[] = [];
  for (const e of STANDARD_EFFORTS) {
    let best: { run: Run; sec: number } | null = null;
    for (const r of runs) {
      const b = bestEffort(r.series, e.m);
      if (b && (!best || b.sec < best.sec)) best = { run: r, sec: b.sec };
    }
    if (best) out.push({ key: `best-${e.key}`, runId: best.run.id, effort: e.key, title: `Best ${e.label}`, sub: fmtDuration(best.sec), sec: best.sec, dist: e.m });
  }
  return out;
}

export function rivalsFor(c: ChaseChoice, runs: Run[], challenges: ChallengeRec[], myName: string): RivalSpec[] {
  switch (c.kind) {
    case 'self': {
      const run = runs.find((r) => r.id === c.runId);
      if (!run) return [];
      const e = STANDARD_EFFORTS.find((x) => x.key === c.effort);
      if (e) {
        const b = bestEffort(run.series, e.m);
        if (b) return [{ id: 'ghost', kind: 'self', name: `Boo · best ${e.label}`, series: slice(run.series, b.startSec, e.m), finish: e.m, color: COLORS.ghost }];
      }
      return [{ id: 'ghost', kind: 'self', name: 'Boo', series: run.series, finish: run.distance, color: COLORS.ghost }];
    }
    case 'pace':
      return [{ id: 'pacer', kind: 'pace', name: 'Pace Bunny', speed: c.speed, finish: c.dist, color: COLORS.pace }];
    case 'friend': {
      const ch = challenges.find((x) => x.id === c.challengeId);
      if (!ch) return [];
      return [{ id: 'friend', kind: 'friend', name: ch.c.by || 'Friend', series: ch.c.series, finish: ch.c.dist, color: COLORS.friend }];
    }
    case 'pack': return packFor(runs, c.dist, myName);
    default: return [];
  }
}

/** Your usual cruising speed, from recent runs (or a sensible default). */
export function typicalSpeed(runs: Run[]): number {
  const recent = runs.filter((r) => r.distance > 1000 && r.movingTime > 0).slice(0, 6).map((r) => r.distance / r.movingTime).sort((a, b) => a - b);
  return recent.length ? recent[Math.floor(recent.length / 2)] : 2.8;
}

/** The Pack: five little rivals around your pace. Looks live in components/Mascots PACK_LOOKS. */
export const PACK = [
  { name: 'Blaze', f: 1.07, vibe: 'Fastest. Knows it.' },
  { name: 'Nova', f: 1.035, vibe: 'Negative splits' },
  { name: 'Echo', f: 1.0, vibe: 'Runs exactly your pace' },
  { name: 'Rio', f: 0.97, vibe: 'Starts strong' },
  { name: 'Juno', f: 0.94, vibe: 'Never quits' },
];

function packFor(runs: Run[], dist: number | undefined, _me: string): RivalSpec[] {
  const v = typicalSpeed(runs);
  return PACK.map((b, i) => ({
    id: `bot${i}`, kind: 'bot' as const, name: b.name, series: paceSeries(v * b.f, 4 * 3600, 0.035, i * 1.7), finish: dist, color: COLORS.bot,
  }));
}

export function describeChoice(c: ChaseChoice, runs: Run[], challenges: ChallengeRec[]): string {
  switch (c.kind) {
    case 'none': return 'Solo run';
    case 'self': {
      const o = ghostOptions(runs).find((g) => g.runId === c.runId && g.effort === c.effort);
      if (o) return `Boo, your ${o.title.replace('Best ', 'best ')} · ${o.sub}`;
      const r = runs.find((x) => x.id === c.runId);
      return r ? `Boo, replaying “${r.title}”` : 'Boo, your ghost';
    }
    case 'pace': return 'Pace Bunny';
    case 'friend': return challenges.find((x) => x.id === c.challengeId)?.c.name ?? 'Friend';
    case 'pack': return 'The Pack · 5 rivals';
  }
}
