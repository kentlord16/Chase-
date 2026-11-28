import { useState } from 'react';
import type { Tab } from '../App';
import { fmtDist, fmtDuration, fmtPace, paceLabel, parsePace } from '../core/units';
import { ghostOptions, PACK, setChoice, typicalSpeed, useChoice, type ChaseChoice } from '../lib/chase';
import { useData } from '../lib/db';
import { useSettings } from '../lib/settings';
import { Blob, Bunny, Ghost, PACK_LOOKS } from './Mascots';
import { Icon, Seg, Sheet } from './ui';

export type Step = 'self' | 'pace' | 'friend' | 'pack';
const RACE_DISTS = [
  { v: 0, label: 'Open' }, { v: 5000, label: '5K' }, { v: 10000, label: '10K' }, { v: 21097.5, label: 'Half' },
];

export function ChasePicker({ step, onClose, goTab }: { step: Step; onClose: () => void; goTab: (t: Tab) => void }) {
  const { runs, challenges } = useData();
  const st = useSettings();
  const choice = useChoice();
  const u = st.units;
  const typical = typicalSpeed(runs);
  const [paceText, setPaceText] = useState(choice.kind === 'pace' ? fmtPace(choice.speed, u) : fmtPace(typical, u));
  const [dist, setDist] = useState<number>(choice.kind === 'pace' || choice.kind === 'pack' ? choice.dist ?? 0 : 0);
  const pick = (c: ChaseChoice) => { setChoice(c); onClose(); };
  const paceSpeed = parsePace(paceText, u);

  if (step === 'self') {
    const ghosts = ghostOptions(runs);
    return (
      <Sheet title="" onClose={onClose}>
        <div className="sheet-hero">
          <Ghost size={72} className="bob" mood="wink" />
          <h3>Race Boo, your ghost</h3>
          <p className="muted small">Boo replays you second by second, every surge and every slow bit. Can you beat yourself?</p>
        </div>
        {ghosts.length > 0 && <div className="section"><h2>Your best efforts</h2>
          <div className="list">
            {ghosts.map((g) => (
              <button key={g.key} className={`item ${choice.kind === 'self' && choice.runId === g.runId && choice.effort === g.effort ? 'on' : ''}`} onClick={() => pick({ kind: 'self', runId: g.runId, effort: g.effort })}>
                <Icon name="trophy" color="var(--friend)" />
                <div className="grow"><div className="t">{g.title}</div><div className="s num">{g.sub} · {fmtPace(g.dist / g.sec, u)}{paceLabel(u)}</div></div>
              </button>
            ))}
          </div></div>}
        <div className="section"><h2>Recent runs</h2>
          <div className="list">
            {runs.slice(0, 8).map((r) => (
              <button key={r.id} className={`item ${choice.kind === 'self' && choice.runId === r.id && !choice.effort ? 'on' : ''}`} onClick={() => pick({ kind: 'self', runId: r.id })}>
                <Ghost size={30} />
                <div className="grow"><div className="t ellipsis">{r.title}</div>
                  <div className="s num">{new Date(r.startedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {fmtDist(r.distance, u)} {u} · {fmtDuration(r.movingTime)}</div></div>
              </button>
            ))}
          </div></div>
      </Sheet>
    );
  }

  if (step === 'pace') {
    return (
      <Sheet title="" onClose={onClose}>
        <div className="sheet-hero">
          <Bunny size={72} className="hop" />
          <h3>Chase the Pace Bunny</h3>
          <p className="muted small">Bunny hops along at exactly your target pace. Stay ahead of those ears.</p>
        </div>
        <div className="field">
          <label>Target pace ({paceLabel(u)})</label>
          <input className="input num" inputMode="numeric" value={paceText} onChange={(e) => setPaceText(e.target.value)} placeholder="8:30" />
        </div>
        <div className="field"><label>Race distance</label><Seg value={dist} options={RACE_DISTS} onChange={setDist} /></div>
        {paceSpeed && dist > 0 && <p className="muted small num center">Bunny finishes in <b style={{ color: 'var(--text)' }}>{fmtDuration(dist / paceSpeed)}</b></p>}
        <button className="btn primary block" disabled={!paceSpeed} onClick={() => paceSpeed && pick({ kind: 'pace', speed: paceSpeed, dist: dist || undefined })}>Chase Bunny</button>
      </Sheet>
    );
  }

  if (step === 'pack') {
    return (
      <Sheet title="" onClose={onClose}>
        <div className="sheet-hero">
          <div className="row" style={{ alignItems: 'flex-end', gap: 0 }}>
            {PACK_LOOKS.map((l, i) => <Blob key={i} size={i === 2 ? 56 : 44} {...l} className={i % 2 ? 'bob' : ''} />)}
          </div>
          <h3>Race the Pack</h3>
          <p className="muted small">Five little rivals spread around your usual pace. A couple are faster. Pick them off one by one.</p>
        </div>
        <div className="list">
          {PACK.map((b, i) => (
            <div key={b.name} className="item" style={{ minHeight: 52, padding: '8px 16px' }}>
              <Blob size={32} {...PACK_LOOKS[i]} />
              <div className="grow"><div className="t">{b.name}</div><div className="s">{b.vibe}</div></div>
              <span className="muted num small">{fmtPace(typical * b.f, u)}{paceLabel(u)}</span>
            </div>
          ))}
        </div>
        <div className="field"><label>Race distance</label><Seg value={dist} options={RACE_DISTS.slice(0, 3)} onChange={setDist} /></div>
        <button className="btn primary block" onClick={() => pick({ kind: 'pack', dist: dist || undefined })}>Race the Pack</button>
      </Sheet>
    );
  }

  return (
    <Sheet title="" onClose={onClose}>
      <div className="sheet-hero">
        <div className="row" style={{ gap: 0, alignItems: 'flex-end' }}><Blob size={52} color="#ffb340" letter="♥" /><Blob size={40} color="#ff7eb3" className="bob" /></div>
        <h3>Chase a friend</h3>
        <p className="muted small">Friends send runs as links. You race their exact run, no accounts needed.</p>
      </div>
      {challenges.length ? (
        <div className="list">
          {challenges.map((c) => {
            const won = c.attempts.some((a) => a.beat);
            return (
              <button key={c.id} className={`item ${choice.kind === 'friend' && choice.challengeId === c.id ? 'on' : ''}`} onClick={() => pick({ kind: 'friend', challengeId: c.id })}>
                <Blob size={36} color="#ffb340" letter={(c.c.by[0] ?? '?').toUpperCase()} />
                <div className="grow"><div className="t ellipsis">{c.c.name}</div>
                  <div className="s num">{fmtDist(c.c.dist, u)} {u} in {fmtDuration(c.c.sec)}{c.attempts.length ? ` · ${won ? 'you won!' : `${c.attempts.length} tr${c.attempts.length > 1 ? 'ies' : 'y'}`}` : ''}</div></div>
              </button>
            );
          })}
        </div>
      ) : <p className="muted small center">No challenges yet. Open a Chase link from a friend, or send one from any of your runs.</p>}
      <button className="btn block" onClick={() => { onClose(); goTab('chase'); }}><Icon name="plus" size={18} />Paste a link</button>
    </Sheet>
  );
}
