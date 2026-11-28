import type { Series } from './types';

/** Metres covered at moving-second `s`. Past the end the ghost stands at its finish. */
export function distAt(series: Series, s: number): number {
  const n = series.length;
  if (!n) return 0;
  if (s <= series[0][0]) return series[0][1] * (series[0][0] > 0 ? s / series[0][0] : 1);
  if (s >= series[n - 1][0]) return series[n - 1][1];
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (series[mid][0] <= s) lo = mid; else hi = mid;
  }
  const [t0, d0] = series[lo], [t1, d1] = series[hi];
  return t1 === t0 ? d1 : d0 + ((d1 - d0) * (s - t0)) / (t1 - t0);
}

/** Moving second at which `d` metres were reached, or null if the series never got there. */
export function timeAt(series: Series, d: number): number | null {
  const n = series.length;
  if (!n || d > series[n - 1][1]) return null;
  if (d <= 0) return 0;
  let lo = 0, hi = n - 1;
  if (d <= series[0][1]) return series[0][1] > 0 ? (series[0][0] * d) / series[0][1] : 0;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (series[mid][1] < d) lo = mid; else hi = mid;
  }
  const [t0, d0] = series[lo], [t1, d1] = series[hi];
  return d1 === d0 ? t1 : t0 + ((t1 - t0) * (d - d0)) / (d1 - d0);
}

export const STANDARD_EFFORTS: { key: string; label: string; m: number }[] = [
  { key: '1k', label: '1 km', m: 1000 },
  { key: '1mi', label: '1 mile', m: 1609.344 },
  { key: '5k', label: '5K', m: 5000 },
  { key: '10k', label: '10K', m: 10000 },
  { key: 'half', label: 'Half marathon', m: 21097.5 },
  { key: 'full', label: 'Marathon', m: 42195 },
];

/**
 * Fastest stretch of `target` metres anywhere inside a run (two pointers, interpolated).
 * Returns the time and where it started, so it can be cut out as a ghost.
 */
export function bestEffort(series: Series, target: number): { sec: number; startSec: number } | null {
  const n = series.length;
  if (n < 2 || series[n - 1][1] < target) return null;
  let best: { sec: number; startSec: number } | null = null;
  let j = 0;
  for (let i = 0; i < n; i++) {
    const startD = series[i][1];
    const endD = startD + target;
    if (endD > series[n - 1][1]) break;
    while (j < n - 1 && series[j][1] < endD) j++;
    const end = timeAt(series, endD);
    if (end == null) break;
    const sec = end - series[i][0];
    if (!best || sec < best.sec) best = { sec, startSec: series[i][0] };
  }
  return best;
}

/** Cut a stretch out of a series and rebase it to start at 0 s / 0 m. */
export function slice(series: Series, startSec: number, meters: number): Series {
  const d0 = distAt(series, startSec);
  const out: Series = [[0, 0]];
  for (const [t, d] of series) {
    if (t <= startSec) continue;
    if (d - d0 >= meters) break;
    out.push([t - startSec, d - d0]);
  }
  const end = timeAt(series, d0 + meters);
  if (end != null) out.push([end - startSec, meters]);
  return out;
}

/** A steady runner, optionally with a gentle wobble so bots don't look robotic. */
export function paceSeries(speed: number, seconds: number, wobble = 0, phase = 0, step = 5): Series {
  const out: Series = [[0, 0]];
  let d = 0;
  for (let t = step; t <= seconds; t += step) {
    const v = speed * (1 + wobble * Math.sin(t / 97 + phase) + wobble * 0.5 * Math.sin(t / 31 + phase * 2));
    d += v * step;
    out.push([t, Math.round(d * 10) / 10]);
  }
  return out;
}
