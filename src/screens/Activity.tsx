import { You } from '../components/Mascots';
import { RouteMap } from '../components/ui';
import type { Run } from '../core/types';
import { fmtDist, fmtDuration, fmtPace, paceLabel, type Units } from '../core/units';
import { useData } from '../lib/db';
import { useSettings } from '../lib/settings';
import { weeklyTotals } from '../lib/stats';

export function Activity({ openRun }: { openRun: (id: string) => void }) {
  const { runs } = useData();
  const u = useSettings().units;
  const week = weeklyTotals(runs, 1)[0];
  const groups = new Map<string, Run[]>();
  for (const r of runs) {
    const k = new Date(r.startedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  return (
    <div className="page">
      <h1>Activity</h1>
      <div className="kpis">
        <div className="kpi"><div className="v num">{fmtDist(week.dist, u, 1)}<span className="dim" style={{ fontSize: 15 }}> {u}</span></div><div className="l">This week · {week.runs} run{week.runs === 1 ? '' : 's'}</div></div>
        <div className="kpi"><div className="v num">{runs.length}</div><div className="l">Runs logged</div></div>
      </div>
      {!runs.length && (
        <div className="card empty">
          <You size={64} feet className="hop" />
          <div>No runs yet! Your runs, splits and chase wins will live here.</div>
        </div>
      )}
      {[...groups].map(([month, list]) => (
        <div key={month} className="section">
          <h2>{month}</h2>
          <div className="list">{list.map((r) => <RunRow key={r.id} r={r} u={u} onClick={() => openRun(r.id)} />)}</div>
        </div>
      ))}
    </div>
  );
}

export function RunRow({ r, u, onClick }: { r: Run; u: Units; onClick: () => void }) {
  const c = r.chase;
  const solo = c?.rivals.find((x) => x.kind !== 'bot');
  const enc = c?.zombies?.encounters.filter((e) => !e.skipped) ?? [];
  const bots = c?.rivals.filter((x) => x.kind === 'bot') ?? [];
  return (
    <button className="item" onClick={onClick}>
      <div style={{ width: 52, height: 52, borderRadius: 12, background: 'var(--bg2)', flex: 'none', overflow: 'hidden' }}>
        <RouteMap route={r.route} className="" w={52} h={52} pad={7} stroke={2} />
      </div>
      <div className="grow">
        <div className="row between"><span className="t ellipsis">{r.title}</span><span className="s" style={{ flex: 'none' }}>{new Date(r.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' })}</span></div>
        <div className="s num">{fmtDist(r.distance, u)} {u} · {fmtPace(r.movingTime ? r.distance / r.movingTime : 0, u)}{paceLabel(u)} · {fmtDuration(r.movingTime)}</div>
        {(solo || enc.length > 0 || bots.length > 0) && (
          <div className="row" style={{ gap: 6, marginTop: 5, flexWrap: 'wrap' }}>
            {solo && <span className={`badge ${solo.kind === 'friend' ? 'f' : solo.kind === 'pace' ? 'b' : 'g'}`}>{solo.beat ? 'Beat' : 'Lost to'} {solo.kind === 'self' ? 'Boo' : solo.kind === 'pace' ? 'Bunny' : solo.name}</span>}
            {bots.length > 0 && <span className="badge p">Pack · {ordinal(1 + bots.filter((b) => !b.beat).length)}</span>}
            {enc.length > 0 && <span className="badge z">Zombies {enc.filter((e) => e.escaped).length}/{enc.length} escaped</span>}
          </div>
        )}
      </div>
    </button>
  );
}

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;
