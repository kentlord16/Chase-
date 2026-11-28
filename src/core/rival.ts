import { distAt, timeAt } from './series';
import type { RivalResult, RivalSpec } from './types';

export interface RivalView {
  spec: RivalSpec;
  dist: number; // where the rival is now
  gapM: number; // + = you're ahead, metres
  gapS: number | null; // + = you're ahead, seconds (null when it can't be known)
  finished: boolean; // rival has crossed its finish line
  result?: RivalResult; // settled head-to-head
}

export type RivalEvent =
  | { type: 'r-pass'; name: string; ahead: boolean; kind: RivalSpec['kind'] }
  | { type: 'r-finish'; result: RivalResult };

const rivalDist = (r: RivalSpec, s: number) => (r.series ? distAt(r.series, s) : (r.speed ?? 0) * s);
const rivalTime = (r: RivalSpec, d: number) =>
  r.series ? timeAt(r.series, d) : r.speed ? d / r.speed : null;

/** Tracks one or more rivals against you and settles each when you (or they) reach the line. */
export class RivalTracker {
  private ahead = new Map<string, boolean>();
  private lastPassAt = new Map<string, number>();
  private results = new Map<string, RivalResult>();
  views: RivalView[] = [];

  constructor(readonly rivals: RivalSpec[]) {}

  dump() {
    return { rivals: this.rivals, ahead: [...this.ahead], lastPassAt: [...this.lastPassAt], results: [...this.results], views: this.views };
  }
  static restore(d: ReturnType<RivalTracker['dump']>): RivalTracker {
    const t = new RivalTracker(d.rivals);
    t.ahead = new Map(d.ahead);
    t.lastPassAt = new Map(d.lastPassAt);
    t.results = new Map(d.results);
    t.views = d.views;
    return t;
  }

  update(s: number, d: number, speed: number): RivalEvent[] {
    const ev: RivalEvent[] = [];
    this.views = this.rivals.map((r) => {
      const rd = rivalDist(r, s);
      const gapM = d - rd;
      const tAtMine = rivalTime(r, d);
      let gapS: number | null = tAtMine != null ? tAtMine - s : null;
      // Rival hasn't reached your distance yet ever (you're past their end): estimate from your speed.
      if (gapS == null && speed > 0.5) gapS = gapM / speed;

      // Passing, with hysteresis so GPS wobble doesn't spam.
      const was = this.ahead.get(r.id);
      const now = gapM > 4 ? true : gapM < -4 ? false : was;
      if (now !== undefined && was !== undefined && now !== was && s - (this.lastPassAt.get(r.id) ?? -999) > 25 && !this.results.has(r.id)) {
        this.lastPassAt.set(r.id, s);
        ev.push({ type: 'r-pass', name: r.name, ahead: now, kind: r.kind });
      }
      if (now !== undefined) this.ahead.set(r.id, now);

      const finished = r.finish != null && rd >= r.finish - 0.01;
      if (r.finish != null && !this.results.has(r.id) && d >= r.finish) {
        const rt = rivalTime(r, r.finish) ?? s;
        const myT = this.crossTime(s, d, speed, r.finish);
        const res: RivalResult = { id: r.id, name: r.name, kind: r.kind, finish: r.finish, margin: Math.round((rt - myT) * 10) / 10, beat: myT < rt };
        this.results.set(r.id, res);
        ev.push({ type: 'r-finish', result: res });
      }
      return { spec: r, dist: rd, gapM, gapS, finished, result: this.results.get(r.id) };
    });
    return ev;
  }

  // Back out the moment you crossed the line (between ticks).
  private crossTime(s: number, d: number, speed: number, line: number): number {
    return speed > 0.3 ? s - (d - line) / speed : s;
  }

  /** Final standings when the run ends; unfinished races are scored on the gap at the end. */
  final(): RivalResult[] {
    return this.views.map((v) => v.result ?? {
      id: v.spec.id, name: v.spec.name, kind: v.spec.kind, finish: v.spec.finish,
      margin: Math.round((v.gapS ?? 0) * 10) / 10, beat: v.gapM > 0,
    });
  }
}
