import { escapeStreak } from '../core/session';
import type { Run } from '../core/types';
import { weekStart, weekStreak } from './stats';

/**
 * Stickers: small feats you collect. They are derived from run history every time,
 * so there is nothing extra to store and nothing to get out of sync.
 */
export type StickerArt =
  | { face: string } // a character (see Mascots.Face)
  | { text: string } // big type, e.g. "5K"
  | { icon: string }; // an Icon name

export interface StickerDef {
  id: string;
  name: string;
  how: string;
  color: string;
  art: StickerArt;
  /** How many are needed (1 for one-off feats). */
  need: number;
  have: (f: Feats) => number;
}

export interface Feats {
  runs: number;
  maxDist: number;
  totalDist: number;
  booBeat: number;
  bunnyBeat: number;
  friendBeat: number;
  packWins: number;
  escapes: number;
  bestStreak: number;
  untouchable: number;
  hordeEscapes: number;
  closeCalls: number;
  weekStreak: number;
  goalWeeks: number;
  early: number;
  late: number;
}

export function feats(runs: Run[], weeklyGoal: number): Feats {
  const chrono = [...runs].sort((a, b) => a.startedAt - b.startedAt);
  const f: Feats = { runs: chrono.length, maxDist: 0, totalDist: 0, booBeat: 0, bunnyBeat: 0, friendBeat: 0, packWins: 0, escapes: 0, bestStreak: 0, untouchable: 0, hordeEscapes: 0, closeCalls: 0, weekStreak: 0, goalWeeks: 0, early: 0, late: 0 };
  const allEnc: { escaped: boolean; skipped?: boolean }[] = [];
  const weeks = new Map<number, number>();
  for (const r of chrono) {
    f.maxDist = Math.max(f.maxDist, r.distance);
    f.totalDist += r.distance;
    weeks.set(weekStart(r.startedAt), (weeks.get(weekStart(r.startedAt)) ?? 0) + r.distance);
    const h = new Date(r.startedAt).getHours();
    if (h < 6) f.early++;
    if (h >= 21) f.late++;
    const c = r.chase;
    if (!c) continue;
    for (const x of c.rivals) {
      if (!x.beat) continue;
      if (x.kind === 'self') f.booBeat++;
      else if (x.kind === 'pace') f.bunnyBeat++;
      else if (x.kind === 'friend') f.friendBeat++;
    }
    const bots = c.rivals.filter((x) => x.kind === 'bot');
    if (bots.length && bots.every((b) => b.beat)) f.packWins++;
    const enc = (c.zombies?.encounters ?? []).filter((e) => !e.skipped);
    for (const e of enc) {
      allEnc.push(e);
      if (!e.escaped) continue;
      f.escapes++;
      if (c.zombies?.level === 'horde') f.hordeEscapes++;
      if (e.closest <= 3) f.closeCalls++;
      f.bestStreak = Math.max(f.bestStreak, escapeStreak(allEnc));
    }
    if (enc.length >= 3 && enc.every((e) => e.escaped)) f.untouchable++;
  }
  f.goalWeeks = [...weeks.values()].filter((d) => d >= weeklyGoal).length;
  if (chrono.length) f.weekStreak = weekStreak(chrono, chrono[chrono.length - 1].startedAt);
  return f;
}

const YELLOW = '#ffe100', PURPLE = '#a78bfa', GREEN = '#7ee07e', PINK = '#ff7eb6', BLUE = '#2fb8ff', RED = '#ff4f6d', ORANGE = '#ff9f1c', WHITE = '#ffffff', TEAL = '#2ed3a5';

export const STICKERS: StickerDef[] = [
  { id: 'first', name: 'First Steps', how: 'Finish your first run', color: YELLOW, art: { face: 'you' }, need: 1, have: (f) => f.runs },
  { id: '5k', name: '5K Club', how: 'Run 5 km in one go', color: BLUE, art: { text: '5K' }, need: 1, have: (f) => (f.maxDist >= 5000 ? 1 : 0) },
  { id: '10k', name: '10K Club', how: 'Run 10 km in one go', color: ORANGE, art: { text: '10K' }, need: 1, have: (f) => (f.maxDist >= 10000 ? 1 : 0) },
  { id: 'half', name: 'Half Hero', how: 'Run a half marathon', color: RED, art: { text: '21K' }, need: 1, have: (f) => (f.maxDist >= 21097 ? 1 : 0) },
  { id: 'century', name: 'Century', how: 'Run 100 km in total', color: TEAL, art: { text: '100' }, need: 100, have: (f) => Math.floor(f.totalDist / 1000) },
  { id: 'boo1', name: 'Ghostbuster', how: 'Beat Boo, your ghost', color: PURPLE, art: { face: 'ghost-sad' }, need: 1, have: (f) => f.booBeat },
  { id: 'boo5', name: 'Ghost Hunter', how: 'Beat Boo 5 times', color: WHITE, art: { face: 'ghost' }, need: 5, have: (f) => f.booBeat },
  { id: 'esc1', name: 'Survivor', how: 'Escape a zombie surge', color: GREEN, art: { face: 'zombie-sad' }, need: 1, have: (f) => f.escapes },
  { id: 'esc25', name: 'Zombie Slayer', how: 'Escape 25 surges', color: YELLOW, art: { face: 'zombie' }, need: 25, have: (f) => f.escapes },
  { id: 'streak5', name: 'Hot Streak', how: 'Escape 5 surges in a row', color: ORANGE, art: { icon: 'flame' }, need: 5, have: (f) => f.bestStreak },
  { id: 'untouch', name: 'Untouchable', how: 'Escape every surge in a run (3 or more)', color: WHITE, art: { icon: 'shield' }, need: 1, have: (f) => f.untouchable },
  { id: 'close', name: 'Close Call', how: 'Escape with the horde within 3 m', color: RED, art: { icon: 'hazard' }, need: 1, have: (f) => f.closeCalls },
  { id: 'horde', name: 'Horde Proof', how: 'Escape 10 surges on Horde', color: GREEN, art: { icon: 'skull' }, need: 10, have: (f) => f.hordeEscapes },
  { id: 'pack', name: 'Pack Leader', how: 'Finish first in the Pack', color: RED, art: { face: 'bot0' }, need: 1, have: (f) => f.packWins },
  { id: 'bunny', name: 'Bunny Beater', how: 'Beat the Pace Bunny', color: PINK, art: { face: 'bunny' }, need: 1, have: (f) => f.bunnyBeat },
  { id: 'friend', name: 'Rival', how: 'Win a friend’s challenge', color: BLUE, art: { face: 'friend' }, need: 1, have: (f) => f.friendBeat },
  { id: 'goal', name: 'Goal Getter', how: 'Hit your weekly goal', color: YELLOW, art: { icon: 'target' }, need: 1, have: (f) => f.goalWeeks },
  { id: 'fire', name: 'On Fire', how: 'Run 4 weeks in a row', color: ORANGE, art: { text: '4W' }, need: 4, have: (f) => f.weekStreak },
  { id: 'early', name: 'Early Bird', how: 'Start a run before 6 am', color: BLUE, art: { icon: 'sun' }, need: 1, have: (f) => f.early },
  { id: 'late', name: 'Night Owl', how: 'Start a run after 9 pm', color: PURPLE, art: { icon: 'moon' }, need: 1, have: (f) => f.late },
];

export interface StickerState { def: StickerDef; have: number; earned: boolean }

export function stickerStates(runs: Run[], weeklyGoal: number): StickerState[] {
  const f = feats(runs, weeklyGoal);
  return STICKERS.map((def) => { const have = Math.min(def.need, def.have(f)); return { def, have, earned: have >= def.need }; });
}

/** Stickers this run unlocked (earned with it, not without it). */
export function newStickers(run: Run, all: Run[], weeklyGoal: number): StickerDef[] {
  const upTo = all.filter((r) => r.startedAt <= run.startedAt);
  const before = new Set(stickerStates(upTo.filter((r) => r.id !== run.id), weeklyGoal).filter((s) => s.earned).map((s) => s.def.id));
  return stickerStates(upTo, weeklyGoal).filter((s) => s.earned && !before.has(s.def.id)).map((s) => s.def);
}
