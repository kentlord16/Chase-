import { between, Rng } from './rng';
import type { ZombieEncounter, ZombieLevel } from './types';

/**
 * The zombie director. A horde appears a short way behind you and runs a bit faster
 * than your recent pace. Stay ahead until the timer ends.
 *
 * Timing: each difficulty has a window (e.g. Normal = 5 min). Exactly one surge lands
 * at a random moment inside each window, so a surge can hit right at the start, or two
 * can come nearly back to back (late in one window, early in the next). The count is
 * fair; the timing is a surprise.
 *
 * Alerts escalate: "zombies nearby" (10 s) → "imminent" with a 5-4-3-2-1 (5 s) → surge.
 *
 * Fairness:
 *  - optional warm-up, nothing while paused or stopped (moving time only)
 *  - at least REST_SEC of breathing room after a surge before the next alert
 *  - skip any alert or surge with no penalty
 *  - the horde is tuned off *your* last 90 s; holding your normal pace gets you caught
 *    ~60% of the way in, a real pick-up escapes
 */
export interface LevelCfg {
  label: string;
  blurb: string;
  window: number; // one surge somewhere in every window of this many moving seconds
  dur: [number, number]; // surge length
  boost: number; // horde speed over your baseline
}

export const LEVELS: Record<Exclude<ZombieLevel, 'off'>, LevelCfg> = {
  chill: { label: 'Chill', blurb: '1 surge every 8 min · 15–25 s · random timing', window: 480, dur: [15, 25], boost: 0.12 },
  normal: { label: 'Normal', blurb: '1 surge every 5 min · 20–40 s · random timing', window: 300, dur: [20, 40], boost: 0.18 },
  horde: { label: 'Horde', blurb: '1 surge every 3 min · 30–60 s · random timing', window: 180, dur: [30, 60], boost: 0.25 },
};

export const NEARBY_SEC = 10;
export const WARNING_SEC = 5;
export const ALERT_SEC = NEARBY_SEC + WARNING_SEC;
const REST_SEC = 12; // minimum breather after a surge's result before the next alert
const GAP_FACTOR = 0.4; // fraction of the speed difference the head start covers
const MIN_GAP = 10;
const MIN_BASELINE = 1.6; // m/s — even a brisk walk gets a fair horde

export type ZombiePhase = 'idle' | 'nearby' | 'warning' | 'surge' | 'result';

export interface ZombieView {
  phase: ZombiePhase;
  /** Seconds until the surge starts (nearby / warning) or ends (surge). */
  left: number;
  dur: number;
  gap: number; // metres between you and the horde
  startGap: number;
  zombieSpeed: number;
  /** Speed you need to average from here to escape. */
  needSpeed: number;
  lastEscaped?: boolean;
  nextIn: number;
}

export type ZombieEvent =
  | { type: 'z-nearby'; dur: number }
  | { type: 'z-warning'; dur: number }
  | { type: 'z-start'; dur: number; gap: number }
  | { type: 'z-half'; left: number; safe: boolean }
  | { type: 'z-close'; gap: number }
  | { type: 'z-escaped'; enc: ZombieEncounter }
  | { type: 'z-caught'; enc: ZombieEncounter };

export class ZombieDirector {
  readonly cfg: LevelCfg;
  private r: Rng;
  private nextAt: number;
  private win = 0; // index of the window the next surge belongs to
  private phase: ZombiePhase = 'idle';
  private phaseAt = 0;
  private dur = 0;
  private gap = 0;
  private startGap = 0;
  private closest = 0;
  private zSpeed = 0;
  private baseline = 0;
  private lastS = 0;
  private lastD = 0;
  private warnedClose = false;
  private saidHalf = false;
  private lastEscaped?: boolean;
  readonly encounters: ZombieEncounter[] = [];

  /**
   * @param demo  scripted first surge for the playable demo: alert at `firstAt` s, lasting `dur` s
   */
  constructor(readonly level: Exclude<ZombieLevel, 'off'>, readonly warmup: number, seed = Date.now(), private demo?: { firstAt: number; dur: number }) {
    this.cfg = LEVELS[level];
    this.r = new Rng(seed);
    this.nextAt = demo ? demo.firstAt : this.slot(0);
  }

  /** A random alert time inside window `k` (so the surge itself also lands inside it). */
  private slot(k: number): number {
    const w = this.cfg.window;
    return this.warmup + k * w + between(this.r, 0, Math.max(0, w - ALERT_SEC));
  }

  /** Book the next window's surge, never sooner than `earliest`. */
  private scheduleNext(earliest: number) {
    this.win++;
    this.nextAt = Math.max(this.slot(this.win), earliest);
  }

  /**
   * Advance the director.
   * @param s        moving seconds so far
   * @param d        metres so far
   * @param baseline your average speed over the last ~90 s (m/s)
   * @param moving   false while paused / auto-paused
   */
  update(s: number, d: number, baseline: number, moving: boolean): ZombieEvent[] {
    const ev: ZombieEvent[] = [];
    const dt = s - this.lastS;
    const dd = d - this.lastD;
    this.lastS = s;
    this.lastD = d;

    switch (this.phase) {
      case 'idle':
      case 'result':
        if (this.phase === 'result' && s - this.phaseAt > 6) this.phase = 'idle';
        if (this.phase === 'idle' && s >= this.nextAt) {
          if (!moving) { this.nextAt = s + 20; break; }
          this.phase = 'nearby';
          this.phaseAt = s;
          this.dur = this.demo && !this.encounters.length ? this.demo.dur : Math.round(between(this.r, this.cfg.dur[0], this.cfg.dur[1]) / 5) * 5;
          ev.push({ type: 'z-nearby', dur: this.dur });
        }
        break;
      case 'nearby':
        if (!moving) { this.phase = 'idle'; this.nextAt = s + 30; break; }
        if (s - this.phaseAt >= NEARBY_SEC) {
          this.phase = 'warning';
          this.phaseAt = s;
          ev.push({ type: 'z-warning', dur: this.dur });
        }
        break;
      case 'warning':
        if (!moving) { this.phase = 'idle'; this.nextAt = s + 30; break; }
        if (s - this.phaseAt >= WARNING_SEC) {
          this.baseline = Math.max(MIN_BASELINE, baseline);
          this.zSpeed = this.baseline * (1 + this.cfg.boost);
          this.startGap = Math.max(MIN_GAP, this.baseline * this.cfg.boost * this.dur * GAP_FACTOR + 4);
          this.gap = this.closest = this.startGap;
          this.phase = 'surge';
          this.phaseAt = s;
          this.warnedClose = false;
          this.saidHalf = false;
          ev.push({ type: 'z-start', dur: this.dur, gap: Math.round(this.gap) });
        }
        break;
      case 'surge': {
        // Paused mid-surge: the horde waits too (no unfair catches at traffic lights).
        if (dt > 0 && dt < 10) this.gap += dd - this.zSpeed * dt;
        this.closest = Math.min(this.closest, this.gap);
        const left = this.dur - (s - this.phaseAt);
        // One mid-surge status call, so a runner with the phone in a pocket knows how it's going.
        if (!this.saidHalf && this.dur >= 20 && left <= this.dur / 2 && left > 5 && this.gap > 0) {
          this.saidHalf = true;
          const safe = this.gap >= this.startGap * 0.7;
          if (!safe) this.warnedClose = true; // "they're gaining" already covers it
          ev.push({ type: 'z-half', left: Math.round(left), safe });
        }
        if (!this.warnedClose && this.gap > 0 && this.gap < Math.min(8, this.startGap * 0.35) && left > 4) {
          this.warnedClose = true;
          ev.push({ type: 'z-close', gap: Math.round(this.gap) });
        }
        if (this.gap <= 0) ev.push({ type: 'z-caught', enc: this.finish(false) });
        else if (left <= 0) ev.push({ type: 'z-escaped', enc: this.finish(true) });
        break;
      }
    }
    return ev;
  }

  /** "Not now" — no penalty, the next one comes a bit later. */
  skip(s: number): ZombieEncounter | null {
    if (this.phase !== 'nearby' && this.phase !== 'warning' && this.phase !== 'surge') return null;
    const enc = this.finish(false, true);
    // Honour "not now": the next window's surge, but not for at least 90 s.
    this.win--; this.scheduleNext(s + 90);
    return enc;
  }

  private finish(escaped: boolean, skipped = false): ZombieEncounter {
    const enc: ZombieEncounter = {
      at: Math.round(this.phaseAt), dur: this.dur, escaped, closest: Math.max(0, Math.round(this.closest)),
      needPace: Math.round(this.baseline * 100) / 100, boost: this.cfg.boost,
      ...(skipped ? { skipped: true } : {}),
    };
    this.encounters.push(enc);
    this.lastEscaped = skipped ? undefined : escaped;
    this.phase = skipped ? 'idle' : 'result';
    this.phaseAt = this.lastS;
    this.scheduleNext(this.lastS + 6 + REST_SEC);
    return enc;
  }

  /** Plain-data snapshot for crash / kill recovery. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  dump(): Record<string, any> { return { ...this, r: this.r.s, cfg: undefined }; }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static restore(d: Record<string, any>): ZombieDirector {
    const z = new ZombieDirector(d.level, 0);
    Object.assign(z, { ...d, cfg: LEVELS[d.level as keyof typeof LEVELS], r: new Rng(d.r) });
    return z;
  }

  view(): ZombieView {
    const s = this.lastS;
    const left = this.phase === 'nearby' ? ALERT_SEC - (s - this.phaseAt)
      : this.phase === 'warning' ? WARNING_SEC - (s - this.phaseAt)
      : this.phase === 'surge' ? this.dur - (s - this.phaseAt) : 0;
    const needSpeed = this.phase === 'surge' && left > 0 ? Math.max(0, this.zSpeed - this.gap / left) : 0;
    return {
      phase: this.phase, left: Math.max(0, left), dur: this.dur, gap: this.gap, startGap: this.startGap,
      zombieSpeed: this.zSpeed, needSpeed, lastEscaped: this.lastEscaped, nextIn: Math.max(0, this.nextAt - s),
    };
  }
}
