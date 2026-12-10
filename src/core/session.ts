import { haversine } from './geo';
import { RivalTracker, type RivalEvent, type RivalView } from './rival';
import type { ChaseSummary, Fix, RivalSpec, RoutePoint, Run, Series, Split, ZombieLevel } from './types';
import { ZombieDirector, type ZombieEvent, type ZombieView } from './zombie';

export type Status = 'running' | 'paused' | 'autopaused' | 'finished';
export type GpsQuality = 'none' | 'poor' | 'good';

export interface SessionOpts {
  splitUnit: number;
  autoPause: boolean;
  rivals: RivalSpec[];
  zombies: ZombieLevel;
  warmup: number; // seconds before zombies can show up
  /** Playable demo: script the first surge (alert at `firstAt` s, `dur` s long). */
  demo?: { firstAt: number; dur: number };
  weightKg: number;
  source: 'gps' | 'sim';
  seed?: number;
}

export type SessionEvent =
  | ZombieEvent
  | RivalEvent
  | { type: 'split'; split: Split; avgSpeed: number }
  | { type: 'autopause' }
  | { type: 'autoresume' };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SessionDump = Record<string, any>;

export interface Snapshot {
  status: Status;
  elapsed: number; // s
  moving: number; // s
  distance: number; // m
  speed: number; // current, m/s (≈ last 12 s)
  avgSpeed: number;
  elevGain: number;
  calories: number;
  gps: GpsQuality;
  gpsAcc: number | null;
  splits: Split[];
  route: RoutePoint[];
  rivals: RivalView[];
  zombie: ZombieView | null;
  /** `streak` = escapes in a row right now (skips don't break it). */
  zombieTally: { escaped: number; caught: number; streak: number };
}

const MAX_ACC = 40; // ignore fixes worse than this (m)
const MAX_SPEED = 12; // anything faster is a GPS jump, not a runner (m/s)

export class RunSession {
  status: Status = 'running';
  readonly startedAt: number;
  private lastT: number;
  private elapsedMs = 0;
  private movingMs = 0;
  distance = 0;
  private elevGain = 0;
  private altRef: number | null = null;
  private altSmooth: number | null = null;
  private lastFix: Fix | null = null;
  private lastFixAt = 0;
  private gpsAcc: number | null = null;
  private raw: { t: number; lat: number; lon: number }[] = [];
  private lowSince: number | null = null;
  private recent: { s: number; d: number }[] = [];
  private series: Series = [[0, 0]];
  private route: RoutePoint[] = [];
  private splits: Split[] = [];
  private splitS = 0;
  private splitAlt: number | null = null;
  private rivals: RivalTracker | null;
  private zombies: ZombieDirector | null;
  private pending: SessionEvent[] = [];

  constructor(readonly opts: SessionOpts, now: number) {
    this.startedAt = now;
    this.lastT = now;
    this.rivals = opts.rivals.length ? new RivalTracker(opts.rivals) : null;
    this.zombies = opts.zombies !== 'off' ? new ZombieDirector(opts.zombies, opts.warmup, opts.seed, opts.demo) : null;
  }

  get movingSec() { return this.movingMs / 1000; }

  private advance(now: number) {
    const dt = now - this.lastT;
    if (dt <= 0) return;
    this.lastT = now;
    if (this.status === 'finished') return;
    this.elapsedMs += dt;
    if (this.status === 'running') {
      this.movingMs += dt;
      const s = this.movingSec;
      const last = this.recent[this.recent.length - 1];
      if (!last || s - last.s >= 1) {
        this.recent.push({ s, d: this.distance });
        while (this.recent.length && s - this.recent[0].s > 120) this.recent.shift();
      }
      if (s - this.series[this.series.length - 1][0] >= 2) {
        this.series.push([Math.round(s * 10) / 10, Math.round(this.distance * 10) / 10]);
      }
    }
  }

  /** Average speed over the last `window` moving seconds. */
  speedOver(window: number): number {
    const r = this.recent;
    if (r.length < 2) return 0;
    const end = { s: this.movingSec, d: this.distance };
    let i = r.length - 1;
    while (i > 0 && end.s - r[i - 1].s <= window) i--;
    const start = r[i];
    const dt = end.s - start.s;
    return dt >= 3 ? (end.d - start.d) / dt : 0;
  }

  addFix(fix: Fix) {
    this.advance(fix.t);
    this.lastFixAt = fix.t;
    this.gpsAcc = fix.acc;
    if (fix.acc > MAX_ACC || this.status === 'finished') return;

    this.raw.push({ t: fix.t, lat: fix.lat, lon: fix.lon });
    while (this.raw.length && fix.t - this.raw[0].t > 8000) this.raw.shift();

    if (fix.alt != null) this.altSmooth = this.altSmooth == null ? fix.alt : this.altSmooth * 0.8 + fix.alt * 0.2;

    const prev = this.lastFix;
    if (!prev) {
      this.lastFix = fix;
      this.pushRoute(fix, true);
      return;
    }
    const d = haversine(prev.lat, prev.lon, fix.lat, fix.lon);
    const dt = (fix.t - prev.t) / 1000;
    if (dt <= 0) return;
    if (d / dt > MAX_SPEED && dt < 30) return; // jump: drop it, keep the old anchor

    if (this.status !== 'running') { this.lastFix = fix; return; }
    // Jitter gate: wait until we've clearly moved before counting distance.
    if (d < Math.max(1.5, fix.acc * 0.25)) return;

    const d0 = this.distance, s0 = this.recent.length ? this.recent[this.recent.length - 1].s : 0;
    this.distance += d;
    this.lastFix = fix;
    this.trackElevation();
    this.checkSplits(d0, s0);
    this.pushRoute(fix);
  }

  private trackElevation() {
    const a = this.altSmooth;
    if (a == null) return;
    if (this.altRef == null) { this.altRef = a; return; }
    if (a - this.altRef > 3) { this.elevGain += a - this.altRef; this.altRef = a; }
    else if (this.altRef - a > 3) this.altRef = a;
  }

  private checkSplits(d0: number, s0: number) {
    const u = this.opts.splitUnit;
    const s1 = this.movingSec, d1 = this.distance;
    while (d1 >= (this.splits.length + 1) * u) {
      const target = (this.splits.length + 1) * u;
      const sCross = d1 > d0 ? s0 + ((s1 - s0) * (target - d0)) / (d1 - d0) : s1;
      const alt = this.altSmooth;
      const split: Split = {
        n: this.splits.length + 1, sec: Math.round((sCross - this.splitS) * 10) / 10, len: u,
        elev: alt != null && this.splitAlt != null ? Math.round(alt - this.splitAlt) : 0,
      };
      this.splits.push(split);
      this.splitS = sCross;
      this.splitAlt = alt;
      this.pending.push({ type: 'split', split, avgSpeed: sCross > 0 ? target / sCross : 0 });
    }
  }

  private pushRoute(fix: Fix, force = false) {
    const last = this.route[this.route.length - 1];
    const s = Math.round(this.movingSec);
    if (!force && last && this.distance - last[4] < 4 && s - last[3] < 5) return;
    if (this.splitAlt == null) this.splitAlt = this.altSmooth;
    this.route.push([
      Math.round(fix.lat * 1e6) / 1e6, Math.round(fix.lon * 1e6) / 1e6,
      this.altSmooth == null ? null : Math.round(this.altSmooth * 10) / 10, s, Math.round(this.distance),
    ]);
  }

  private rawSpeed(): number | null {
    const r = this.raw;
    if (r.length < 2) return null;
    const a = r[0], b = r[r.length - 1];
    const dt = (b.t - a.t) / 1000;
    return dt >= 3 ? haversine(a.lat, a.lon, b.lat, b.lon) / dt : null;
  }

  /** Call about once a second. Returns things worth telling the runner about. */
  tick(now: number): SessionEvent[] {
    this.advance(now);
    if (this.status === 'finished') return this.flush();

    if (this.opts.autoPause && now - this.lastFixAt < 10000) {
      const v = this.rawSpeed();
      if (this.status === 'running' && this.movingSec > 10 && v != null && v < 0.6) {
        this.lowSince ??= now;
        if (now - this.lowSince > 6000) {
          this.status = 'autopaused';
          this.lowSince = null;
          this.pending.push({ type: 'autopause' });
        }
      } else this.lowSince = null;
      if (this.status === 'autopaused' && v != null && v > 1.1) {
        this.status = 'running';
        this.pending.push({ type: 'autoresume' });
      }
    }

    const s = this.movingSec, d = this.distance;
    const speed = this.speedOver(12);
    if (this.rivals) this.pending.push(...this.rivals.update(s, d, speed));
    if (this.zombies) {
      const base = this.speedOver(90) || (s > 0 ? d / s : 0);
      const moving = this.status === 'running' && now - this.lastFixAt < 15000;
      this.pending.push(...this.zombies.update(s, d, base, moving));
    }
    return this.flush();
  }

  private flush() {
    const out = this.pending;
    this.pending = [];
    return out;
  }

  pause(now: number) { this.advance(now); if (this.status !== 'finished') this.status = 'paused'; }
  resume(now: number) {
    this.advance(now);
    if (this.status === 'paused' || this.status === 'autopaused') {
      this.status = 'running';
      this.lowSince = null;
      this.raw = [];
    }
  }
  skipZombie() { return this.zombies?.skip(this.movingSec) ?? null; }

  /** Everything needed to rebuild this run after the app is killed mid-run. */
  dump(): SessionDump {
    return { ...this, rivals: this.rivals?.dump() ?? null, zombies: this.zombies?.dump() ?? null, pending: [] };
  }
  /**
   * Rebuild a run. It comes back paused: whatever happened while the app was dead
   * isn't counted, and resuming re-anchors on the next GPS fix (no straight-line jump).
   */
  static restore(d: SessionDump, now: number): RunSession {
    const s = new RunSession({ ...d.opts, rivals: [], zombies: 'off' }, d.startedAt);
    Object.assign(s, {
      ...d,
      rivals: d.rivals ? RivalTracker.restore(d.rivals) : null,
      zombies: d.zombies ? ZombieDirector.restore(d.zombies) : null,
    });
    if (s.status !== 'finished') s.status = 'paused';
    s.elapsedMs += Math.max(0, now - d.lastT);
    s.lastT = now;
    s.raw = [];
    s.lastFix = null; // re-anchor on the first fix after coming back
    return s;
  }

  snapshot(now: number): Snapshot {
    const age = now - this.lastFixAt;
    const gps: GpsQuality = !this.lastFixAt || age > 10000 ? 'none' : (this.gpsAcc ?? 99) > 25 ? 'poor' : 'good';
    const enc = this.zombies?.encounters ?? [];
    return {
      status: this.status,
      elapsed: this.elapsedMs / 1000,
      moving: this.movingSec,
      distance: this.distance,
      speed: this.status === 'running' ? this.speedOver(12) : 0,
      avgSpeed: this.movingSec > 0 ? this.distance / this.movingSec : 0,
      elevGain: Math.round(this.elevGain),
      calories: Math.round((this.opts.weightKg * this.distance * 1.036) / 1000),
      gps, gpsAcc: this.gpsAcc,
      splits: this.splits, route: this.route,
      rivals: this.rivals?.views ?? [],
      zombie: this.zombies?.view() ?? null,
      zombieTally: { escaped: enc.filter((e) => e.escaped).length, caught: enc.filter((e) => !e.escaped && !e.skipped).length, streak: escapeStreak(enc) },
    };
  }

  finish(now: number, title: string): Run {
    this.advance(now);
    this.status = 'finished';
    const s = Math.round(this.movingSec * 10) / 10;
    const series = this.series.slice();
    const lastS = series[series.length - 1];
    if (lastS[0] < s || lastS[1] < this.distance) series.push([s, Math.round(this.distance * 10) / 10]);

    const splits = this.splits.slice();
    const rest = this.distance - splits.length * this.opts.splitUnit;
    if (rest > 30) splits.push({
      n: splits.length + 1, sec: Math.round((this.movingSec - this.splitS) * 10) / 10, len: Math.round(rest),
      elev: this.altSmooth != null && this.splitAlt != null ? Math.round(this.altSmooth - this.splitAlt) : 0,
    });

    let chase: ChaseSummary | undefined;
    if (this.rivals || this.zombies) {
      chase = { rivals: this.rivals?.final() ?? [] };
      if (this.zombies) chase.zombies = { level: this.opts.zombies, encounters: this.zombies.encounters };
    }
    return {
      id: `r${this.startedAt.toString(36)}`,
      title,
      startedAt: this.startedAt,
      distance: Math.round(this.distance * 10) / 10,
      movingTime: Math.round(this.movingSec),
      elapsedTime: Math.round(this.elapsedMs / 1000),
      elevGain: Math.round(this.elevGain),
      calories: Math.round((this.opts.weightKg * this.distance * 1.036) / 1000),
      splits, splitUnit: this.opts.splitUnit, series, route: this.route.slice(), chase,
      source: this.opts.source,
    };
  }
}

/** Escapes in a row at the end of a list of encounters (skipped ones are ignored). */
export function escapeStreak(enc: { escaped: boolean; skipped?: boolean }[]): number {
  let n = 0;
  for (let i = enc.length - 1; i >= 0; i--) {
    if (enc[i].skipped) continue;
    if (!enc[i].escaped) break;
    n++;
  }
  return n;
}
