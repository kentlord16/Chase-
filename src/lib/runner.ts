import { useSyncExternalStore } from 'react';
import { RunSession, type SessionDump, type SessionEvent, type Snapshot } from '../core/session';
import type { RivalSpec, Run, ZombieLevel } from '../core/types';
import { fmtDuration, fmtGap, fmtPace, MILE, unitLen } from '../core/units';
import { buzz, hush, keepAwake, say, tone } from './feedback';
import { GpsSource, isNative, NativeGpsSource, SimSource, simScale, type LocationSource } from './location';
import { PACK } from './chase';
import { getSettings } from './settings';

/**
 * Owns the live run: the location source, the session, the 1 Hz tick and the
 * cues. React reads it through `useLive()`.
 */
/** Which little character pops up next to a toast. */
export type Face = 'you' | 'ghost' | 'ghost-sad' | 'zombie' | 'zombie-sad' | 'zombie-love' | 'bunny' | 'friend' | `bot${number}`;
const faceFor = (kind: string, name = ''): Face => (kind === 'self' ? 'ghost' : kind === 'pace' ? 'bunny' : kind === 'friend' ? 'friend' : `bot${Math.max(0, PACK.findIndex((p) => p.name === name))}`);

export interface LiveState {
  active: boolean;
  snap: Snapshot | null;
  error: string | null;
  sim: boolean;
  recovered: boolean;
  rivals: RivalSpec[];
  zombies: ZombieLevel;
  /** Last thing worth flashing on screen (split, pass, escape…). */
  toast: { text: string; tone: 'good' | 'bad' | 'info'; at: number; face?: Face } | null;
}

let session: RunSession | null = null;
let source: LocationSource | null = null;
let timer: number | null = null;
let state: LiveState = { active: false, snap: null, error: null, sim: false, recovered: false, rivals: [], zombies: 'off', toast: null };
const subs = new Set<() => void>();
const set = (p: Partial<LiveState>) => { state = { ...state, ...p }; subs.forEach((f) => f()); };
export const useLive = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);

let lastWarnLeft = -1;
let lastLoop = 0;
let lastSave = 0;

/* ---------- checkpointing: a killed app never loses a run ---------- */
const SAVE_KEY = 'chase.live.v1';
interface Saved { dump: SessionDump; rivals: RivalSpec[]; zombies: ZombieLevel; sim: boolean; savedAt: number }

function checkpoint() {
  if (!session) return;
  try {
    const s: Saved = { dump: session.dump(), rivals: state.rivals, zombies: state.zombies, sim: state.sim, savedAt: Date.now() };
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    lastSave = Date.now();
  } catch { /* storage full: keep running */ }
}
const clearCheckpoint = () => { try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ } };

/** A run that was in progress when the app was closed or killed, if any. */
export function recoverable(): { distance: number; moving: number; savedAt: number } | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Saved | null;
    if (!s?.dump || Date.now() - s.savedAt > 12 * 3600_000) return null;
    return { distance: s.dump.distance, moving: s.dump.movingMs / 1000, savedAt: s.savedAt };
  } catch { return null; }
}
export function discardRecovered() { clearCheckpoint(); }

/** Pick the run back up (paused — tap Resume when you're moving again). */
export function resumeRecovered(): boolean {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Saved | null;
    if (!s) return false;
    source = s.sim ? new SimSource(simScale()) : isNative() ? new NativeGpsSource() : new GpsSource();
    session = RunSession.restore(s.dump, source.now());
    begin(s.rivals, s.zombies);
    set({ recovered: true });
    return true;
  } catch { clearCheckpoint(); return false; }
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (!session) return;
    if (document.visibilityState === 'hidden') checkpoint();
    else loop(); // catch the screen up straight away
  });
}

export function startRun(rivals: RivalSpec[], zombies: ZombieLevel) {
  const st = getSettings();
  source = st.simulate ? new SimSource(simScale()) : isNative() ? new NativeGpsSource() : new GpsSource();
  session = new RunSession({
    splitUnit: unitLen(st.units), autoPause: st.autoPause && !st.simulate, rivals, zombies,
    warmup: st.warmup, weightKg: st.weightKg, source: source.kind,
  }, source.now());
  begin(rivals, zombies);
  tone('start');
  buzz(true);
}

function begin(rivals: RivalSpec[], zombies: ZombieLevel) {
  if (!session || !source) return;
  const st = getSettings();
  const now = source.now();
  set({ active: true, error: null, recovered: false, sim: source.kind === 'sim', rivals, zombies, toast: null, snap: session.snapshot(now) });
  source.start(
    (f) => {
      session?.addFix(f);
      if (state.error) set({ error: null });
      // With the screen off, JS timers get frozen but GPS callbacks keep coming —
      // so fixes drive the clock too. That's what keeps zombies and splits alive in a pocket.
      if (Date.now() - lastLoop > 900) loop();
    },
    (msg) => set({ error: msg }),
  );
  if (st.keepAwake) void keepAwake(true);
  timer = window.setInterval(loop, source.kind === 'sim' ? 1000 / simScale() : 1000);
  checkpoint();
}

function loop() {
  if (!session || !source) return;
  lastLoop = Date.now();
  if (lastLoop - lastSave > 10_000) checkpoint();
  const now = source.now();
  const events = session.tick(now);
  const snap = session.snapshot(now);
  const z = snap.zombie;
  // 3-2-1 beeps in the last seconds of the heads-up.
  if (z?.phase === 'warning') {
    const left = Math.ceil(z.left);
    if (left !== lastWarnLeft && left <= 3 && left > 0) tone('tick');
    lastWarnLeft = left;
  } else lastWarnLeft = -1;
  for (const e of events) cue(e, snap);
  set({ snap });
}

const toast = (text: string, t: 'good' | 'bad' | 'info' = 'info', face?: Face) => set({ toast: { text, tone: t, at: Date.now(), face } });

function cue(e: SessionEvent, snap: Snapshot) {
  const st = getSettings();
  const u = st.units;
  const unitWord = u === 'mi' ? 'Mile' : 'Kilometer';
  const sim = source instanceof SimSource ? source : null;
  switch (e.type) {
    case 'split': {
      const pace = fmtPace(e.split.len / e.split.sec, u);
      toast(`${u === 'mi' ? 'Mile' : 'Km'} ${e.split.n} · ${pace}`, 'info', 'you');
      if (!st.splitCues) break;
      tone('split');
      let line = `${unitWord} ${e.split.n}. ${spokenPace(e.split.len / e.split.sec, u)}.`;
      const bots = snap.rivals.filter((r) => r.spec.kind === 'bot');
      if (bots.length) line += ` You're ${ordinal(1 + bots.filter((b) => b.gapM < 0).length)} in the pack.`;
      else if (snap.rivals[0]?.spec.kind === 'self' && snap.rivals[0].gapS != null && !snap.rivals[0].result) {
        const g = snap.rivals[0].gapS;
        line += ` ${Math.abs(g) < 2 ? 'Neck and neck with Boo' : g > 0 ? `${spokenGap(g)} ahead of Boo` : `Boo is ${spokenGap(g)} ahead`}.`;
      }
      else if (snap.rivals[0] && snap.rivals[0].gapS != null && !snap.rivals[0].result) {
        const g = snap.rivals[0].gapS;
        line += ` ${Math.abs(g) < 2 ? 'Dead even' : `${spokenGap(g)} ${g > 0 ? 'ahead' : 'behind'}`}.`;
      }
      say(line);
      break;
    }
    case 'autopause': tone('tick'); toast('Auto-paused', 'info', 'you'); say('Paused'); break;
    case 'autoresume': tone('tick'); toast('Back at it', 'info', 'you'); say('Resumed'); break;
    case 'r-pass': {
      tone('pass');
      if (e.kind === 'bot') { toast(e.ahead ? `Bye, ${e.name}!` : `${e.name} zoomed past`, e.ahead ? 'good' : 'bad', faceFor('bot', e.name)); break; }
      buzz();
      const who = e.kind === 'self' ? 'Boo' : e.name;
      if (e.kind === 'self') {
        toast(e.ahead ? 'You passed Boo!' : 'Boo floated past you', e.ahead ? 'good' : 'bad', e.ahead ? 'ghost-sad' : 'ghost');
        say(e.ahead ? 'You passed your ghost!' : 'Your ghost just floated past. Catch it!');
      } else {
        toast(e.ahead ? `You passed ${who}!` : `${who} passed you`, e.ahead ? 'good' : 'bad', faceFor(e.kind));
        say(e.ahead ? `You passed ${who}!` : `${who} passed you. Go get them.`);
      }
      break;
    }
    case 'r-finish': {
      const r = e.result;
      if (r.kind === 'bot') break; // the pack is settled on the summary
      const who = r.kind === 'self' ? 'your ghost' : r.name;
      tone(r.beat ? 'win' : 'lose');
      buzz(true);
      toast(r.beat ? `You beat ${r.kind === 'self' ? 'Boo' : r.name} by ${fmtGap(r.margin)}!` : `${r.kind === 'self' ? 'Boo' : r.name} wins by ${fmtGap(-r.margin)}`, r.beat ? 'good' : 'bad', r.kind === 'self' && r.beat ? 'ghost-sad' : faceFor(r.kind));
      say(r.beat ? `Finish! You beat ${who} by ${spokenGap(r.margin)}.` : `${cap(who)} got you by ${spokenGap(-r.margin)}. Keep going.`);
      break;
    }
    case 'z-warning': tone('warn'); buzz(true); say(`Uh oh. Zombies are waking up. ${e.dur} seconds. Get ready.`); break;
    case 'z-start':
      tone('growl'); buzz(true);
      setTimeout(() => say('Go go go!'), 600);
      if (sim) sim.boost = Math.random() < 0.75 ? 0.32 : 0.04; // demo runner usually responds
      break;
    case 'z-close': buzz(true); say('Hug incoming! Faster!'); break;
    case 'z-escaped': if (sim) sim.boost = 0; tone('win'); buzz(); toast('Escaped! They’re sulking', 'good', 'zombie-sad'); say('Escaped! The zombies are sulking.'); break;
    case 'z-caught': if (sim) sim.boost = 0; tone('lose'); buzz(true); toast('Zombie hug! Next one’s yours', 'bad', 'zombie-love'); say('Aww, zombie hug. You’ll get the next one.'); break;
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;
function spokenGap(sec: number) {
  const a = Math.round(Math.abs(sec));
  if (a < 60) return `${a} second${a === 1 ? '' : 's'}`;
  const m = Math.floor(a / 60), s = a % 60;
  return `${m} minute${m === 1 ? '' : 's'}${s ? ` ${s}` : ''}`;
}
function spokenPace(speed: number, u: 'km' | 'mi') {
  const sec = Math.round((u === 'mi' ? MILE : 1000) / speed);
  return `${Math.floor(sec / 60)} ${String(sec % 60).padStart(2, '0')}`;
}

export function pauseRun() { if (session && source) { session.pause(source.now()); set({ snap: session.snapshot(source.now()) }); tone('tick'); checkpoint(); } }
export function resumeRun() { if (session && source) { if (state.recovered) set({ recovered: false }); session.resume(source.now()); set({ snap: session.snapshot(source.now()) }); tone('tick'); } }
export function skipZombie() {
  if (!session) return;
  session.skipZombie();
  if (source instanceof SimSource) source.boost = 0;
  hush();
  toast('No worries — they’ll nap a bit', 'info', 'zombie-sad');
}
/** Nudge the simulated runner (sim mode only). */
export function simNudge(delta: number) { if (source instanceof SimSource) source.boost = Math.max(-0.5, Math.min(1, source.boost + delta)); }
export const simBoost = () => (source instanceof SimSource ? source.boost : 0);

function stopAll() {
  clearCheckpoint();
  if (timer != null) clearInterval(timer);
  timer = null;
  source?.stop();
  void keepAwake(false);
}

export function finishRun(): Run | null {
  if (!session || !source) return null;
  const now = source.now();
  const run = session.finish(now, autoTitle(session.startedAt));
  stopAll();
  session = null; source = null;
  set({ active: false, snap: null, toast: null });
  tone('win');
  say(`Run complete. ${spokenDist(run.distance)} in ${fmtDuration(run.movingTime).replace(':', ' ')}.`);
  return run;
}

export function discardRun() {
  stopAll();
  session = null; source = null;
  set({ active: false, snap: null, toast: null });
}

function spokenDist(m: number) {
  const u = getSettings().units;
  return `${(m / unitLen(u)).toFixed(2)} ${u === 'mi' ? 'miles' : 'kilometers'}`;
}

export function autoTitle(ts: number): string {
  const h = new Date(ts).getHours();
  const part = h < 5 ? 'Night' : h < 11 ? 'Morning' : h < 14 ? 'Lunch' : h < 18 ? 'Afternoon' : h < 22 ? 'Evening' : 'Night';
  return `${part} run`;
}
