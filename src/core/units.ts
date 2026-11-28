export type Units = 'km' | 'mi';
export const MILE = 1609.344;
export const unitLen = (u: Units) => (u === 'mi' ? MILE : 1000);

export function fmtDist(m: number, u: Units, digits = 2): string {
  return (m / unitLen(u)).toFixed(digits);
}

export function fmtDuration(sec: number, alwaysHours = false): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h || alwaysHours ? String(m).padStart(2, '0') : String(m);
  return (h || alwaysHours ? `${h}:` : '') + `${mm}:${String(r).padStart(2, '0')}`;
}

/** Pace from speed (m/s) → "5:12". Returns "–:––" when standing still. */
export function fmtPace(speed: number, u: Units): string {
  if (!isFinite(speed) || speed < 0.3) return '–:––';
  const secPer = unitLen(u) / speed;
  if (secPer > 59 * 60) return '–:––';
  const m = Math.floor(secPer / 60);
  const s = Math.round(secPer % 60);
  return s === 60 ? `${m + 1}:00` : `${m}:${String(s).padStart(2, '0')}`;
}

export const paceLabel = (u: Units) => (u === 'mi' ? '/mi' : '/km');

/** "5:12" (per unit) → m/s. */
export function parsePace(text: string, u: Units): number | null {
  const m = text.trim().match(/^(\d{1,2})(?::(\d{1,2}))?$/);
  if (!m) return null;
  const sec = Number(m[1]) * 60 + Number(m[2] ?? 0);
  return sec > 0 ? unitLen(u) / sec : null;
}

export function fmtGap(sec: number): string {
  const a = Math.abs(Math.round(sec));
  return a < 60 ? `${a}s` : fmtDuration(a);
}
