import { useState } from 'react';
import type { Tab } from '../App';
import { Blob, Bunny, Ghost, PACK_LOOKS, Zombie } from '../components/Mascots';
import { Confirm, Icon, Seg, Sheet } from '../components/ui';
import { decodeChallenge, extractCode } from '../core/codec';
import type { ZombieLevel } from '../core/types';
import { fmtDist, fmtDuration, fmtGap, fmtPace, paceLabel } from '../core/units';
import { LEVELS } from '../core/zombie';
import { ghostOptions, setChoice, typicalSpeed, type ChaseChoice } from '../lib/chase';
import { deleteChallenge, saveChallenge, useData, type ChallengeRec } from '../lib/db';
import { setSettings, useSettings } from '../lib/settings';
import { chaseRecord } from '../lib/stats';

export function ChaseTab({ goTab, openRun }: { goTab: (t: Tab) => void; openRun: (id: string) => void }) {
  const { runs, challenges } = useData();
  const st = useSettings();
  const u = st.units;
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<ChallengeRec | null>(null);
  const ghosts = ghostOptions(runs);
  const rec = chaseRecord(runs);
  const typical = typicalSpeed(runs);
  const chase = (c: ChaseChoice) => { setChoice(c); goTab('run'); };

  return (
    <div className="page">
      <div>
        <h1>Chase</h1>
        <p className="muted" style={{ marginTop: 4 }}>Pick your rival. Everyone here is very cute and very competitive.</p>
      </div>

      <div className="kpis">
        <div className="kpi"><Ghost size={38} className="bob" /><div><div className="v num">{rec.ghostsBeat}<span className="dim" style={{ fontSize: 15 }}>/{rec.ghostRaces}</span></div><div className="l">Rivals beaten</div></div></div>
        <div className="kpi"><Zombie size={38} mood="sad" /><div><div className="v num">{rec.escaped}<span className="dim" style={{ fontSize: 15 }}>/{rec.escaped + rec.caught}</span></div><div className="l">Zombie escapes</div></div></div>
      </div>

      <div className="section">
        <h2>Boo · your ghost</h2>
        {ghosts.length ? (
          <div className="list">
            {ghosts.map((g) => (
              <button key={g.key} className="item" onClick={() => chase({ kind: 'self', runId: g.runId, effort: g.effort })}>
                <Ghost size={34} />
                <div className="grow"><div className="t">{g.title}</div><div className="s num">{g.sub} · {fmtPace(g.dist / g.sec, u)}{paceLabel(u)}</div></div>
                <span className="link">Race</span>
              </button>
            ))}
          </div>
        ) : <div className="card empty"><Ghost size={56} className="bob" mood="wink" /><div>Boo appears after your first run. Every best effort becomes a ghost you can race.</div></div>}
      </div>

      <div className="section">
        <div className="row between"><h2>Friends</h2><button className="link" onClick={() => setAdding(true)}>+ Paste link</button></div>
        {challenges.length ? (
          <div className="list">
            {challenges.map((c) => {
              const best = c.attempts.reduce<number | null>((m, a) => (m == null || a.margin > m ? a.margin : m), null);
              return (
                <div key={c.id} className="item">
                  <Blob size={36} color="#ffb340" letter={(c.c.by[0] ?? '?').toUpperCase()} />
                  <button className="grow" style={{ textAlign: 'left' }} onClick={() => chase({ kind: 'friend', challengeId: c.id })}>
                    <div className="t ellipsis">{c.c.name}</div>
                    <div className="s num">{fmtDist(c.c.dist, u)} {u} · {fmtDuration(c.c.sec)}
                      {best != null && <> · <span className={best > 0 ? 'good' : 'bad'}>{best > 0 ? `won by ${fmtGap(best)}` : `${fmtGap(-best)} short`}</span></>}
                    </div>
                  </button>
                  {c.attempts.length > 0 && <button className="badge" onClick={() => openRun(c.attempts[c.attempts.length - 1].runId)}>Last try</button>}
                  <button aria-label="Remove" onClick={() => setRemoving(c)} style={{ color: 'var(--dim)', padding: 6 }}><Icon name="x" size={16} /></button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card empty">
            <div className="row" style={{ gap: 0, alignItems: 'flex-end' }}><Blob size={48} color="#ffb340" letter="♥" /><Blob size={38} color="#ff7eb3" className="bob" /></div>
            <div>Send any run as a link from its page. When a friend sends you one, open it and they’ll show up here.</div>
            <button className="btn sm" onClick={() => setAdding(true)}>Paste a link</button>
          </div>
        )}
      </div>

      <div className="section">
        <h2>More rivals</h2>
        <div className="list">
          <button className="item" onClick={() => chase({ kind: 'pack' })}>
            <div className="row" style={{ gap: 0, alignItems: 'flex-end' }}><Blob size={26} {...PACK_LOOKS[0]} /><Blob size={32} {...PACK_LOOKS[2]} /><Blob size={26} {...PACK_LOOKS[1]} /></div>
            <div className="grow"><div className="t">The Pack</div><div className="s">Zippy, Mochi, Sprout, Peaches & Biscuit · {fmtPace(typical * 1.07, u)}–{fmtPace(typical * 0.94, u)}{paceLabel(u)}</div></div>
            <Icon name="chev" color="var(--dim)" size={18} />
          </button>
          <button className="item" onClick={() => goTab('run')}>
            <Bunny size={40} />
            <div className="grow"><div className="t">Pace Bunny</div><div className="s">Hops at your target pace. Set it from the Run tab.</div></div>
            <Icon name="chev" color="var(--dim)" size={18} />
          </button>
        </div>
      </div>

      <div className="section">
        <h2>Zombie surprise</h2>
        <div className="card zcard-home">
          <div className="row" style={{ gap: 12, alignItems: 'flex-start' }}>
            <Zombie size={52} className="waddle" />
            <p className="muted small">Every few minutes a little horde wakes up a few metres behind you, a bit quicker than your recent pace. They only want a hug — pick it up and stay ahead until the timer ends. Works with any rival.</p>
          </div>
          <Seg className="z" value={st.zombieLevel} onChange={(v: ZombieLevel) => setSettings({ zombieLevel: v })}
            options={[{ v: 'off', label: 'Off' }, { v: 'chill', label: 'Chill' }, { v: 'normal', label: 'Normal' }, { v: 'horde', label: 'Horde' }]} />
          {st.zombieLevel !== 'off' && <p className="dim tiny">{LEVELS[st.zombieLevel].blurb}. Never {st.warmup ? `in your first ${Math.round(st.warmup / 60)} min or ` : ''}while you’re stopped. Skip any surge, no penalty.</p>}
        </div>
      </div>

      {adding && <AddLink onClose={() => setAdding(false)} />}
      {removing && <Confirm art={<Blob size={56} color="#ffb340" letter={(removing.c.by[0] ?? '?').toUpperCase()} />} title={`Remove “${removing.c.name}”?`} yes="Remove" danger onYes={() => deleteChallenge(removing.id)} onClose={() => setRemoving(null)} />}
    </div>
  );
}

function AddLink({ onClose }: { onClose: () => void }) {
  const [text, setText] = useState('');
  const code = extractCode(text);
  const c = code ? decodeChallenge(code) : null;
  const u = useSettings().units;
  return (
    <Sheet title="Add a challenge" onClose={onClose}>
      <textarea className="input" autoFocus placeholder="Paste a Chase link here" value={text} onChange={(e) => setText(e.target.value)} />
      {text && !c && <p className="bad small">Hmm, that doesn’t look like a Chase link.</p>}
      {c && (
        <div className="card tight row" style={{ gap: 12 }}>
          <Blob size={40} color="#ffb340" letter={(c.by[0] ?? '?').toUpperCase()} />
          <div className="grow"><div style={{ fontWeight: 900 }}>{c.name}</div><div className="muted num small">by {c.by} · {fmtDist(c.dist, u)} {u} in {fmtDuration(c.sec)}</div></div>
        </div>
      )}
      <button className="btn primary block" disabled={!c} onClick={() => { if (c && code) { void saveChallenge({ id: code.slice(-24), code, c, addedAt: Date.now(), attempts: [] }); onClose(); } }}>Add challenge</button>
    </Sheet>
  );
}
