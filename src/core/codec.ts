import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import type { Series } from './types';

/**
 * Share codes: a challenge (who, what distance, how they ran it) packed into a short
 * URL-safe string. No server needed — the link *is* the ghost.
 */
export interface Challenge {
  v: 1;
  name: string; // e.g. "Sam's 5K"
  by: string;
  dist: number; // metres (the finish line)
  sec: number; // their time
  date: number;
  series: Series;
  /** Present when this is a reply to someone else's challenge. */
  re?: string;
}

const b64url = (u8: Uint8Array) => {
  let s = '';
  for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return u8;
};

/** Thin a series to roughly one point per `step` seconds and delta-encode it. */
function packSeries(series: Series, step = 5): number[] {
  const out: number[] = [];
  let lt = 0, ld = 0, lastKept = -Infinity;
  series.forEach(([t, d], i) => {
    if (t - lastKept < step && i !== series.length - 1) return;
    lastKept = t;
    const ti = Math.round(t), di = Math.round(d);
    out.push(ti - lt, di - ld);
    lt = ti; ld = di;
  });
  return out;
}
function unpackSeries(p: number[]): Series {
  const out: Series = [];
  let t = 0, d = 0;
  for (let i = 0; i + 1 < p.length; i += 2) { t += p[i]; d += p[i + 1]; out.push([t, d]); }
  return out;
}

export function encodeChallenge(c: Challenge): string {
  const body = JSON.stringify([c.v, c.name, c.by, Math.round(c.dist), Math.round(c.sec), Math.round(c.date / 1000), packSeries(c.series), c.re ?? '']);
  return b64url(deflateSync(strToU8(body), { level: 9 }));
}

export function decodeChallenge(code: string): Challenge | null {
  try {
    const a = JSON.parse(strFromU8(inflateSync(unb64url(code.trim()))));
    if (!Array.isArray(a) || a[0] !== 1) return null;
    const series = unpackSeries(a[6]);
    if (series.length < 2) return null;
    return { v: 1, name: String(a[1]).slice(0, 60), by: String(a[2]).slice(0, 40), dist: Number(a[3]), sec: Number(a[4]), date: Number(a[5]) * 1000, series, ...(a[7] ? { re: String(a[7]).slice(0, 60) } : {}) };
  } catch {
    return null;
  }
}

/** Pull a challenge code out of whatever was pasted: a full link, "#/c/…", or the bare code. */
export function extractCode(text: string): string | null {
  const m = text.match(/#\/c\/([A-Za-z0-9_-]+)/) ?? text.trim().match(/^([A-Za-z0-9_-]{20,})$/);
  return m ? m[1] : null;
}
