import type { Run } from '../core/types';
import { fmtDist, fmtDuration, fmtGap, type Units } from '../core/units';

/** How a run went, in words and faces. Used by the summary card and the share image. */
export interface Recap { title: string; lines: string[]; win: boolean; cast: string[] }

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;

export function recap(run: Run, u: Units, prs: number): Recap {
  const c = run.chase;
  const solo = c?.rivals.find((r) => r.kind !== 'bot');
  const bots = c?.rivals.filter((r) => r.kind === 'bot') ?? [];
  const enc = c?.zombies?.encounters.filter((e) => !e.skipped) ?? [];
  const esc = enc.filter((e) => e.escaped).length;
  const lines: string[] = [];
  let title = prs ? `New PR${prs > 1 ? 's' : ''}` : 'Run done';
  let win = prs > 0;
  const cast: string[] = ['you'];

  if (solo) {
    const who = solo.kind === 'self' ? 'Boo' : solo.kind === 'pace' ? 'Pace Bunny' : solo.name;
    const where = solo.finish ? ` over ${fmtDist(solo.finish, u, solo.finish % 1000 ? 2 : 1)} ${u}` : '';
    title = solo.beat ? `You beat ${who}` : `${who} got you`;
    win = win || solo.beat;
    lines.push(solo.beat ? `By ${fmtGap(solo.margin)}${where}.` : `By ${fmtGap(-solo.margin)}${where}. Rematch?`);
    cast.unshift(solo.kind === 'self' ? (solo.beat ? 'ghost-sad' : 'ghost') : solo.kind === 'pace' ? 'bunny' : 'friend');
  }
  if (bots.length) {
    const place = 1 + bots.filter((b) => !b.beat).length;
    if (!solo) {
      title = place === 1 ? 'You won the Pack' : `${ordinal(place)} in the Pack`;
      win = win || place === 1;
      lines.push(place === 1 ? 'All five behind you.' : `${place - 1} still ahead. Go get them.`);
      cast.push('bot0');
    } else lines.push(place === 1 ? 'And you won the Pack.' : `${ordinal(place)} of ${bots.length + 1} in the Pack.`);
  }
  if (enc.length) {
    const only = !solo && !bots.length;
    lines.push(esc === enc.length ? `Escaped ${enc.length === 1 ? 'the' : `all ${enc.length}`} zombie surge${enc.length > 1 ? 's' : ''}.` : only && esc ? `The horde got you ${enc.length - esc === 1 ? 'once' : `${enc.length - esc} times`}.` : `Escaped ${esc} of ${enc.length} zombie surges.`);
    cast.push(esc === enc.length ? 'zombie-sad' : 'zombie-love');
    if (!solo && !bots.length) {
      title = esc === enc.length ? 'Untouchable' : esc ? `Escaped ${esc} of ${enc.length}` : 'Zombie food';
      win = win || esc === enc.length;
    }
  }
  if (run.goal) {
    lines.push(run.goal.hit ? `Goal hit: ${goalLabel(run.goal, u)}.` : `Goal was ${goalLabel(run.goal, u)}. Next time.`);
    if (!solo && !bots.length && !enc.length && run.goal.hit && !prs) { title = 'Goal smashed'; win = true; }
  }
  if (!lines.length) lines.push(`${fmtDist(run.distance, u)} ${u} in ${fmtDuration(run.movingTime)}.`);
  return { title, lines, win, cast };
}

export function goalLabel(g: { kind: 'dist' | 'time'; value: number }, u: Units): string {
  if (g.kind === 'time') return `${Math.round(g.value / 60)} min`;
  const std = [[5000, '5K'], [10000, '10K'], [21097.5, 'Half'], [42195, 'Marathon']] as const;
  const hit = std.find(([m]) => Math.abs(m - g.value) < 1);
  return hit ? hit[1] : `${fmtDist(g.value, u, g.value % 1000 && u === 'km' ? 1 : 0)} ${u}`;
}
