import { describe, expect, it } from 'vitest';
import { decodeChallenge, encodeChallenge, extractCode } from './codec';
import { haversine, offset } from './geo';
import { RivalTracker } from './rival';
import { bestEffort, distAt, paceSeries, slice, timeAt } from './series';
import { escapeStreak, RunSession } from './session';
import type { Series } from './types';
import { fmtDuration, fmtPace, parsePace } from './units';
import { ALERT_SEC, LEVELS, ZombieDirector } from './zombie';

describe('geo', () => {
  it('measures and offsets consistently', () => {
    const [lat, lon] = offset(40, -75, 300, 400);
    expect(haversine(40, -75, lat, lon)).toBeCloseTo(500, 0);
  });
});

describe('series', () => {
  const s: Series = [[0, 0], [100, 300], [200, 500], [300, 900]];
  it('interpolates both ways', () => {
    expect(distAt(s, 50)).toBe(150);
    expect(distAt(s, 999)).toBe(900);
    expect(timeAt(s, 400)).toBe(150);
    expect(timeAt(s, 1000)).toBeNull();
  });
  it('finds the fastest stretch', () => {
    const b = bestEffort(s, 400)!;
    expect(b.sec).toBeCloseTo(100, 5); // 500→900 in 100 s
    expect(b.startSec).toBe(200);
    const cut = slice(s, b.startSec, 400);
    expect(cut[0]).toEqual([0, 0]);
    expect(cut[cut.length - 1][1]).toBe(400);
  });
});

describe('units', () => {
  it('formats', () => {
    expect(fmtDuration(3725)).toBe('1:02:05');
    expect(fmtPace(1000 / 300, 'km')).toBe('5:00');
    expect(parsePace('8:30', 'mi')).toBeCloseTo(1609.344 / 510, 6);
  });
});

/** Drive a director second by second at a speed chosen by `speedAt(s, phase)`. */
function runDirector(z: ZombieDirector, secs: number, speedAt: (s: number, surging: boolean) => number) {
  let d = 0;
  const events: string[] = [];
  for (let s = 0; s <= secs; s++) {
    const surging = z.view().phase === 'surge';
    d += speedAt(s, surging);
    for (const e of z.update(s, d, 3, true)) events.push(e.type);
  }
  return events;
}

describe('zombies', () => {
  it('stays quiet during warm-up', () => {
    const z = new ZombieDirector('horde', 300, 1);
    expect(runDirector(z, 300, () => 3)).toEqual([]);
  });

  it('catches you if you just keep cruising', () => {
    const z = new ZombieDirector('normal', 0, 7);
    const ev = runDirector(z, 900, () => 3);
    expect(ev).toContain('z-warning');
    expect(ev).toContain('z-caught');
    expect(ev).not.toContain('z-escaped');
  });

  it('lets you escape with a real pick-up', () => {
    const z = new ZombieDirector('normal', 0, 7);
    const ev = runDirector(z, 900, (_s, surging) => (surging ? 3 * 1.22 : 3));
    expect(ev).toContain('z-escaped');
    expect(ev).not.toContain('z-caught');
  });

  it('waits while you are stopped and gives a heads-up first', () => {
    const z = new ZombieDirector('horde', 0, 3);
    let d = 0;
    for (let s = 0; s < 400; s++) expect(z.update(s, d, 3, false)).toEqual([]);
    const ev: string[] = [];
    for (let s = 400; s < 431 + ALERT_SEC; s++) { d += 3; ev.push(...z.update(s, d, 3, true).map((e) => e.type)); }
    expect(ev[0]).toBe('z-nearby');
    expect(ev).toContain('z-warning');
    expect(ev).toContain('z-start');
  });

  it('skip has no penalty', () => {
    const z = new ZombieDirector('horde', 0, 3);
    let s = 0;
    while (z.view().phase !== 'nearby') z.update(++s, s * 3, 3, true);
    expect(z.skip(s)!.skipped).toBe(true);
    expect(z.view().phase).toBe('idle');
  });
});

/** Moving-second times at which surges actually started, over `secs` of steady running. */
function surgeStarts(level: 'chill' | 'normal' | 'horde', seed: number, secs: number, warmup = 0) {
  const z = new ZombieDirector(level, warmup, seed);
  const out: number[] = [];
  let d = 0;
  for (let s = 0; s <= secs; s++) {
    d += z.view().phase === 'surge' ? 3.6 : 3;
    for (const e of z.update(s, d, 3, true)) if (e.type === 'z-start') out.push(s);
  }
  return out;
}

describe('zombie timing', () => {
  it('lands exactly one surge in each window, at random points', () => {
    for (const level of ['chill', 'normal', 'horde'] as const) {
      const w = LEVELS[level].window;
      for (let seed = 1; seed <= 20; seed++) {
        const starts = surgeStarts(level, seed, w * 6 - 1);
        expect(starts.length).toBe(6);
        // Each window k holds surge k (allowing the rest rule to nudge one slightly over).
        starts.forEach((t, k) => expect(t).toBeGreaterThanOrEqual(k * w));
      }
    }
  });

  it('can hit right at the start, and can come nearly back to back', () => {
    const w = LEVELS.normal.window;
    let early = false, backToBack = false;
    for (let seed = 1; seed <= 60; seed++) {
      const starts = surgeStarts('normal', seed, w * 6);
      if (starts[0] < 60) early = true;
      for (let i = 1; i < starts.length; i++) if (starts[i] - starts[i - 1] < w * 0.35) backToBack = true;
    }
    expect(early).toBe(true);
    expect(backToBack).toBe(true);
  });

  it('always leaves breathing room between surges', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const starts = surgeStarts('horde', seed, 1800);
      // surge (≤60 s) + result (6 s) + rest (12 s) + alert (15 s)
      for (let i = 1; i < starts.length; i++) expect(starts[i] - starts[i - 1]).toBeGreaterThanOrEqual(LEVELS.horde.dur[0] + 6 + 12 + ALERT_SEC - 1);
    }
  });

  it('respects warm-up', () => {
    for (let seed = 1; seed <= 20; seed++) expect(surgeStarts('horde', seed, 900, 300)[0]).toBeGreaterThanOrEqual(300 + ALERT_SEC);
  });
});

describe('rivals', () => {
  it('reports passes and settles the finish', () => {
    const t = new RivalTracker([{ id: 'p', kind: 'pace', name: 'Pacer', speed: 3, finish: 600 }]);
    const ev: string[] = [];
    // Start slower, then overtake.
    let d = 0;
    for (let s = 1; s <= 240; s++) {
      d += s < 60 ? 2.8 : 3.4;
      ev.push(...t.update(s, d, s < 60 ? 2.8 : 3.4).map((e) => e.type + (e.type === 'r-pass' ? (e.ahead ? '+' : '-') : '')));
    }
    expect(ev).toContain('r-pass+');
    expect(ev).toContain('r-finish');
    const r = t.final()[0];
    expect(r.beat).toBe(true);
    expect(r.margin).toBeGreaterThan(0);
  });
});

describe('session', () => {
  it('tracks distance, splits, auto-pause and filters GPS jumps', () => {
    const t0 = 1_700_000_000_000;
    const s = new RunSession({ splitUnit: 1000, autoPause: true, rivals: [], zombies: 'off', warmup: 0, weightKg: 70, source: 'sim' }, t0);
    let lat = 40, lon = -75;
    const fixAt = (sec: number, acc = 5) => s.addFix({ t: t0 + sec * 1000, lat, lon, alt: 100, acc });
    let sec = 0;
    for (; sec < 400; sec++) { [lat, lon] = offset(lat, lon, 3, 0); fixAt(sec); s.tick(t0 + sec * 1000); }
    // A wild jump should be ignored.
    fixAt(sec, 5); const [jl, jo] = offset(lat, lon, 900, 0); s.addFix({ t: t0 + (sec + 1) * 1000, lat: jl, lon: jo, alt: 100, acc: 5 });
    const snap = s.snapshot(t0 + sec * 1000);
    expect(snap.distance).toBeGreaterThan(1150);
    expect(snap.distance).toBeLessThan(1210);
    expect(snap.splits.length).toBe(1);
    expect(snap.splits[0].sec).toBeGreaterThan(320);
    expect(snap.splits[0].sec).toBeLessThan(345);
    // Stand still → auto-pause.
    const events: string[] = [];
    for (let k = 0; k < 20; k++) { sec++; fixAt(sec); events.push(...s.tick(t0 + sec * 1000).map((e) => e.type)); }
    expect(events).toContain('autopause');
    const run = s.finish(t0 + sec * 1000, 'Test');
    expect(run.movingTime).toBeLessThan(run.elapsedTime);
    expect(run.series[run.series.length - 1][1]).toBeCloseTo(run.distance, 0);
  });
});

describe('codec', () => {
  it('round-trips a challenge in a link-sized code', () => {
    const series = paceSeries(3.2, 1600, 0.03, 1);
    const code = encodeChallenge({ v: 1, name: "Sam's 5K", by: 'Sam', dist: 5000, sec: 1562, date: Date.UTC(2026, 10, 1), series });
    expect(code.length).toBeLessThan(1500);
    const back = decodeChallenge(code)!;
    expect(back.name).toBe("Sam's 5K");
    expect(back.dist).toBe(5000);
    expect(distAt(back.series, 800)).toBeCloseTo(distAt(series, 800), -1);
    expect(extractCode(`https://x.dev/chase/#/c/${code}`)).toBe(code);
    expect(decodeChallenge('garbage')).toBeNull();
  });
});

describe('recovery', () => {
  it('restores a run mid-surge, paused, with nothing lost', () => {
    const t0 = 1_700_000_000_000;
    const opts = { splitUnit: 1000, autoPause: false, rivals: [{ id: 'p', kind: 'pace' as const, name: 'Bunny', speed: 2.8, finish: 3000 }], zombies: 'horde' as const, warmup: 0, weightKg: 70, source: 'sim' as const, seed: 5 };
    const s = new RunSession(opts, t0);
    let lat = 40, lon = -75, sec = 0;
    for (; sec < 900; sec++) { [lat, lon] = offset(lat, lon, 3, 0); s.addFix({ t: t0 + sec * 1000, lat, lon, alt: 50, acc: 5 }); s.tick(t0 + sec * 1000); }
    const before = s.snapshot(t0 + sec * 1000);
    const json = JSON.parse(JSON.stringify(s.dump()));
    const r = RunSession.restore(json, t0 + (sec + 120) * 1000);
    const after = r.snapshot(t0 + (sec + 120) * 1000);
    expect(after.status).toBe('paused');
    expect(after.distance).toBeCloseTo(before.distance, 5);
    expect(after.moving).toBeCloseTo(before.moving, 5);
    expect(after.elapsed).toBeGreaterThan(before.elapsed + 100);
    expect(after.splits.length).toBe(before.splits.length);
    expect(after.zombieTally).toEqual(before.zombieTally);
    // Resume and keep going: a far-away first fix must not add a jump.
    r.resume(t0 + (sec + 121) * 1000);
    const [jl, jo] = offset(lat, lon, 400, 0);
    r.addFix({ t: t0 + (sec + 121) * 1000, lat: jl, lon: jo, alt: 50, acc: 5 });
    r.tick(t0 + (sec + 122) * 1000);
    expect(r.snapshot(t0 + (sec + 122) * 1000).distance).toBeLessThan(before.distance + 5);
    const run = r.finish(t0 + (sec + 130) * 1000, 'Recovered');
    expect(run.chase?.zombies?.encounters.length).toBeGreaterThan(0);
    expect(run.chase?.rivals[0].name).toBe('Bunny');
  });
});

describe('surge coaching + demo', () => {
  it('gives one mid-surge status call and a scripted demo surge', () => {
    const z = new ZombieDirector('horde', 0, 9, { firstAt: 4, dur: 20 });
    const ev: string[] = [];
    let d = 0, startAt = -1;
    for (let s = 0; s <= 60; s++) {
      d += z.view().phase === 'surge' ? 3.9 : 3;
      for (const e of z.update(s, d, 3, true)) {
        ev.push(e.type + (e.type === 'z-half' ? (e.safe ? '+' : '-') : ''));
        if (e.type === 'z-start') startAt = s;
      }
    }
    expect(ev.slice(0, 3)).toEqual(['z-nearby', 'z-warning', 'z-start']);
    expect(startAt).toBe(4 + ALERT_SEC);
    expect(ev.filter((e) => e.startsWith('z-half'))).toEqual(['z-half+']);
    expect(ev).toContain('z-escaped');
  });
  it('counts escape streaks, ignoring skips', () => {
    expect(escapeStreak([{ escaped: false }, { escaped: true }, { escaped: false, skipped: true }, { escaped: true }])).toBe(2);
    expect(escapeStreak([{ escaped: true }, { escaped: false }])).toBe(0);
  });
});
