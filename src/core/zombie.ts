import { between, Rng } from './rng';
import type { ZombieEncounter, ZombieLevel } from './types';

/**
 * The zombie director. Every few minutes a horde appears a short way behind you
 * and runs a bit faster than your recent pace. Stay ahead until the timer ends.
 *
 * Fairness rules, so it is fun and not annoying:
 *  - nothing during warm-up, nothing while paused or stopped
 *  - a 5 s heads-up before every surge (with a skip option)
 *  - the horde is tuned off *your* last 90 s, so it's always a relative push
 *  - holding your normal pace gets you caught ~60% of the way in; a real pick-up escapes
 */
export interface LevelCfg {
  label: string;
  blurb: string;
  every: [number, number]; // seconds between surges (moving time)
  dur: [number, number]; // surge length
  boost: number; // horde speed over your baseline
}

export const LEVELS: Record<Exclude<ZombieLevel, 'off'>, LevelCfg> = {
  chill: { label: 'Chill', blurb: 'Short pushes every 6–9 min', every: [360, 540], dur: [15, 25], boost: 0.12 },
  normal: { label: 'Normal', blurb: '20–40 s surges every 4–6 min', every: [240, 360], dur: [20, 40], boost: 0.18 },
  horde: { label: 'Horde', blurb: '30–60 s sprints every 2–4 min', every: [120, 240], dur: [30, 60], boost: 0.25 },
};

export const WARNING_SEC = 5;
const GAP_FACTOR = 0.4; // fraction of the speed difference the head start covers
const MIN_GAP = 10;
const MIN_BASELINE = 1.6; // m/s — even a brisk walk gets a fair horde

export type ZombiePhase = 'idle' | 'warning' | 'surge' | 'result';

export interface ZombieView {
  phase: ZombiePhase;
  /** Seconds until the surge starts (warning) or ends (surge). */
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
  | { type: 'z-warning'; dur: number }
  | { type: 'z-start'; dur: number; gap: number }
  | { type: 'z-close'; gap: number }
  | { type: 'z-escaped'; enc: ZombieEncounter }
  | { type: 'z-caught'; enc: ZombieEncounter };

export class ZombieDirector {
  readonly cfg: LevelCfg;
  private r: Rng;
  private nextAt: number;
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
  private lastEscaped?: boolean;
  readonly encounters: ZombieEncounter[] = [];

  constructor(readonly level: Exclude<ZombieLevel, 'off'>, warmup: number, seed = Date.now()) {
    this.cfg = LEVELS[level];
    this.r = new Rng(seed);
    // First surge lands after warm-up, plus a little randomness so it isn't on the dot.
    this.nextAt = warmup + between(this.r, 30, Math.min(120, this.cfg.every[0]));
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
        if (s >= this.nextAt) {
          if (!moving) { this.nextAt = s + 30; break; }
          this.phase = 'warning';
          this.phaseAt = s;
          this.dur = Math.round(between(this.r, this.cfg.dur[0], this.cfg.dur[1]) / 5) * 5;
          ev.push({ type: 'z-warning', dur: this.dur });
        }
        break;
      case 'warning':
        if (!moving) { this.phase = 'idle'; this.nextAt = s + 45; break; }
        if (s - this.phaseAt >= WARNING_SEC) {
          this.baseline = Math.max(MIN_BASELINE, baseline);
          this.zSpeed = this.baseline * (1 + this.cfg.boost);
          this.startGap = Math.max(MIN_GAP, this.baseline * this.cfg.boost * this.dur * GAP_FACTOR + 4);
          this.gap = this.closest = this.startGap;
          this.phase = 'surge';
          this.phaseAt = s;
          this.warnedClose = false;
          ev.push({ type: 'z-start', dur: this.dur, gap: Math.round(this.gap) });
        }
        break;
      case 'surge': {
        // Paused mid-surge: the horde waits too (no unfair catches at traffic lights).
        if (dt > 0 && dt < 10) this.gap += dd - this.zSpeed * dt;
        this.closest = Math.min(this.closest, this.gap);
        const left = this.dur - (s - this.phaseAt);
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
    if (this.phase !== 'warning' && this.phase !== 'surge') return null;
    const enc = this.finish(false, true);
    this.nextAt = s + Math.max(150, this.cfg.every[0]);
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
    this.nextAt = this.lastS + between(this.r, this.cfg.every[0], this.cfg.every[1]);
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
    const left = this.phase === 'warning' ? WARNING_SEC - (s - this.phaseAt)
      : this.phase === 'surge' ? this.dur - (s - this.phaseAt) : 0;
    const needSpeed = this.phase === 'surge' && left > 0 ? Math.max(0, this.zSpeed - this.gap / left) : 0;
    return {
      phase: this.phase, left: Math.max(0, left), dur: this.dur, gap: this.gap, startGap: this.startGap,
      zombieSpeed: this.zSpeed, needSpeed, lastEscaped: this.lastEscaped, nextIn: Math.max(0, this.nextAt - s),
    };
  }
}
