import { bestEffort, STANDARD_EFFORTS } from '../core/series';
import type { Run } from '../core/types';

export function weekStart(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // Monday
  return d.getTime();
}

export function weeklyTotals(runs: Run[], weeks: number, now = Date.now()): { start: number; dist: number; runs: number }[] {
  const ws = weekStart(now);
  const out = Array.from({ length: weeks }, (_, i) => {
    const d = new Date(ws);
    d.setDate(d.getDate() - 7 * (weeks - 1 - i));
    return { start: d.getTime(), dist: 0, runs: 0 };
  });
  for (const r of runs) {
    const w = weekStart(r.startedAt);
    const slot = out.find((o) => o.start === w);
    if (slot) { slot.dist += r.distance; slot.runs++; }
  }
  return out;
}

/** Consecutive weeks (ending this week or last) with at least one run. */
export function weekStreak(runs: Run[], now = Date.now()): number {
  const weeks = new Set(runs.map((r) => weekStart(r.startedAt)));
  let w = weekStart(now);
  if (!weeks.has(w)) { const d = new Date(w); d.setDate(d.getDate() - 7); w = d.getTime(); }
  let n = 0;
  while (weeks.has(w)) { n++; const d = new Date(w); d.setDate(d.getDate() - 7); w = d.getTime(); }
  return n;
}

export interface PR { key: string; label: string; m: number; sec: number; runId: string; date: number }
export function personalRecords(runs: Run[]): PR[] {
  const out: PR[] = [];
  for (const e of STANDARD_EFFORTS) {
    let best: PR | null = null;
    for (const r of runs) {
      const b = bestEffort(r.series, e.m);
      if (b && (!best || b.sec < best.sec)) best = { key: e.key, label: e.label, m: e.m, sec: b.sec, runId: r.id, date: r.startedAt };
    }
    if (best) out.push(best);
  }
  return out;
}

/** PRs this run set (compared against everything before it). */
export function newPRs(run: Run, all: Run[]): PR[] {
  const before = all.filter((r) => r.startedAt < run.startedAt);
  const prev = new Map(personalRecords(before).map((p) => [p.key, p.sec]));
  const out: PR[] = [];
  for (const e of STANDARD_EFFORTS) {
    const b = bestEffort(run.series, e.m);
    if (!b) continue;
    const p = prev.get(e.key);
    if (p == null || b.sec < p - 0.5) out.push({ key: e.key, label: e.label, m: e.m, sec: b.sec, runId: run.id, date: run.startedAt });
  }
  return out;
}

export function chaseRecord(runs: Run[]) {
  let ghostsBeat = 0, ghostRaces = 0, escaped = 0, caught = 0, packWins = 0;
  for (const r of runs) {
    const c = r.chase;
    if (!c) continue;
    const solo = c.rivals.filter((x) => x.kind !== 'bot');
    for (const x of solo) { ghostRaces++; if (x.beat) ghostsBeat++; }
    const bots = c.rivals.filter((x) => x.kind === 'bot');
    if (bots.length && bots.every((b) => b.beat)) packWins++;
    for (const e of c.zombies?.encounters ?? []) { if (e.escaped) escaped++; else if (!e.skipped) caught++; }
  }
  return { ghostsBeat, ghostRaces, escaped, caught, packWins };
}
