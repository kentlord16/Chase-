import { Blob, Ghost } from '../components/Mascots';
import { AreaChart, speedCurve } from '../components/ui';
import { decodeChallenge } from '../core/codec';
import { fmtDist, fmtDuration, fmtPace, paceLabel } from '../core/units';
import { COLORS, setChoice } from '../lib/chase';
import { saveChallenge, useData } from '../lib/db';
import { setSettings, useSettings } from '../lib/settings';

/** Landing screen for a challenge link: who sent it, what it is, chase it. */
export function ChallengeOpen({ code, onDone }: { code: string; onDone: (goRun: boolean) => void }) {
  const st = useSettings();
  const { challenges } = useData();
  const c = decodeChallenge(code);
  const u = st.units;
  const id = code.slice(-24);
  const existing = challenges.find((x) => x.id === id);

  if (!c) {
    return (
      <div className="page">
        <div className="empty" style={{ paddingTop: 80 }}>
          <Ghost size={64} mood="sad" />
          <div>This challenge link is broken or incomplete. Ask your friend to send it again.</div>
          <button className="btn" onClick={() => onDone(false)}>Open Chase</button>
        </div>
      </div>
    );
  }

  const accept = (go: boolean) => {
    if (!existing) void saveChallenge({ id, code, c, addedAt: Date.now(), attempts: [] });
    if (go) setChoice({ kind: 'friend', challengeId: id });
    if (!st.onboarded) setSettings({ onboarded: true });
    onDone(go);
  };

  return (
    <div className="page" style={{ paddingTop: 'calc(env(safe-area-inset-top) + 40px)' }}>
      <div style={{ textAlign: 'center' }} className="stack">
        <div style={{ margin: '0 auto 6px' }}><Blob size={84} color="#2fb8ff" letter={(c.by[0] ?? '?').toUpperCase()} className="bob" /></div>
        <h2>{c.re ? 'Challenge accepted — and returned' : 'You’ve been challenged'}</h2>
        <h1 style={{ marginTop: 6 }}>{c.name}</h1>
        <p className="muted">from {c.by} · {new Date(c.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
      </div>

      <div className="card stats-grid">
        <div className="stat"><div className="v num">{fmtDist(c.dist, u)}</div><div className="l">{u === 'mi' ? 'Miles' : 'Km'}</div></div>
        <div className="stat"><div className="v num">{fmtDuration(c.sec)}</div><div className="l">Their time</div></div>
        <div className="stat"><div className="v num">{fmtPace(c.dist / c.sec, u)}</div><div className="l">Pace {paceLabel(u)}</div></div>
      </div>

      <div className="section"><h2>How they ran it</h2>
        <div className="card" style={{ padding: '12px 4px 6px' }}><AreaChart values={speedCurve(c.series)} color={COLORS.friend} /></div>
        <p className="dim tiny">Their ghost runs exactly this — every surge and every fade. Catch it before {fmtDist(c.dist, u)} {u}.</p>
      </div>

      {existing && existing.attempts.length > 0 && <p className="muted" style={{ textAlign: 'center' }}>You’ve tried this {existing.attempts.length}×{existing.attempts.some((a) => a.beat) ? ' and won' : ''}.</p>}

      <button className="btn primary block" onClick={() => accept(true)}>Accept & chase {c.by}</button>
      <button className="btn block ghost" onClick={() => accept(false)}>Save for later</button>
    </div>
  );
}
