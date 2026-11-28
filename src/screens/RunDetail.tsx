import { useMemo, useState, type ReactNode } from 'react';
import { Blob, Ghost, PACK_LOOKS, RivalFace, You, Zombie } from '../components/Mascots';
import { AreaChart, Confirm, Icon, RouteMap, Seg, Sheet, speedCurve } from '../components/ui';
import { encodeChallenge } from '../core/codec';
import { bestEffort, slice, STANDARD_EFFORTS } from '../core/series';
import type { Run } from '../core/types';
import { fmtDist, fmtDuration, fmtGap, fmtPace, paceLabel, type Units } from '../core/units';
import { LEVELS } from '../core/zombie';
import { setChoice } from '../lib/chase';
import { deleteRun, saveRun, useData } from '../lib/db';
import { useSettings } from '../lib/settings';
import { challengeUrl, shareLink } from '../lib/share';
import { newPRs } from '../lib/stats';

export function RunDetail({ id, fresh, onBack, onChase }: { id: string; fresh?: boolean; onBack: () => void; onChase: () => void }) {
  const { runs } = useData();
  const st = useSettings();
  const run = runs.find((r) => r.id === id);
  const [sharing, setSharing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const prs = useMemo(() => (run ? newPRs(run, runs) : []), [run, runs]);
  if (!run) return <div className="page"><button className="icon-btn" onClick={onBack}><Icon name="back" /></button><p className="muted">Run not found.</p></div>;
  const u = st.units;
  const avg = run.movingTime ? run.distance / run.movingTime : 0;
  const curve = speedCurve(run.series);
  const elev = run.route.filter((p) => p[2] != null).map((p) => [p[3], p[2]!] as [number, number]);

  return (
    <div className="page">
      <div className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label="Back"><Icon name={fresh ? 'x' : 'back'} /></button>
        <div className="grow">
          {editing ? (
            <input className="input" autoFocus defaultValue={run.title} onBlur={(e) => { setEditing(false); const t = e.target.value.trim(); if (t && t !== run.title) void saveRun({ ...run, title: t }); }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
          ) : (
            <button onClick={() => setEditing(true)} style={{ textAlign: 'left', width: '100%' }}>
              <h1 className="ellipsis">{run.title}</h1>
              <div className="muted" style={{ fontSize: 13.5 }}>{new Date(run.startedAt).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}{run.source === 'sim' ? ' · demo' : ''}</div>
            </button>
          )}
        </div>
        <button className="icon-btn" onClick={() => setSharing(true)} aria-label="Send as challenge"><Icon name="share" size={19} /></button>
      </div>

      <Celebrate run={run} u={u} prs={prs.length} />

      {prs.length > 0 && (
        <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
          {prs.map((p) => <span key={p.key} className="badge y"><Icon name="trophy" size={13} /> {p.label} best · {fmtDuration(p.sec)}</span>)}
        </div>
      )}

      <div className="card" style={{ padding: 10 }}><RouteMap route={run.route} /></div>

      <div className="card stats-grid">
        <Stat v={fmtDist(run.distance, u)} l={u === 'mi' ? 'Miles' : 'Kilometers'} />
        <Stat v={fmtDuration(run.movingTime)} l="Moving time" />
        <Stat v={fmtPace(avg, u)} l={`Avg pace ${paceLabel(u)}`} />
        <Stat v={`${u === 'mi' ? Math.round(run.elevGain * 3.281) : run.elevGain}`} l={`Climb ${u === 'mi' ? 'ft' : 'm'}`} />
        <Stat v={String(run.calories)} l="Calories" />
        <Stat v={fmtDuration(run.elapsedTime)} l="Elapsed" />
      </div>

      {run.chase && <ChaseRecap run={run} />}

      {curve.length > 3 && (
        <div className="section"><h2>Pace</h2>
          <div className="card" style={{ padding: '12px 4px 6px' }}><AreaChart values={curve} /></div>
        </div>
      )}

      {run.splits.length > 0 && <Splits run={run} u={u} />}

      {elev.length > 3 && (
        <div className="section"><h2>Elevation</h2>
          <div className="card" style={{ padding: '12px 4px 6px' }}><AreaChart values={elev} color="var(--muted)" height={80} /></div>
        </div>
      )}

      <div className="section">
        <button className="btn block" onClick={() => { setChoice({ kind: 'self', runId: run.id }); onChase(); }}><Ghost size={24} />Race this run’s ghost next time</button>
        <button className="btn block" onClick={() => setSharing(true)}><Blob size={24} color="#ffb340" />Challenge a friend</button>
        <button className="btn block ghost danger" onClick={() => setAsking(true)}><Icon name="trash" size={18} />Delete run</button>
      </div>

      {fresh && <button className="btn primary block" onClick={onBack}>Done</button>}
      {sharing && <ShareSheet run={run} onClose={() => setSharing(false)} />}
      {asking && <Confirm art={<Ghost size={60} mood="sad" />} title="Delete this run?" body="It’ll be gone for good, along with its ghost." yes="Delete run" danger onYes={() => { void deleteRun(run.id); onBack(); }} onClose={() => setAsking(false)} />}
    </div>
  );
}

const Stat = ({ v, l }: { v: string; l: string }) => <div className="stat"><div className="v num">{v}</div><div className="l">{l}</div></div>;

/** The top card: the cast reacts to how it went. */
function Celebrate({ run, u, prs }: { run: Run; u: Units; prs: number }) {
  const c = run.chase;
  const solo = c?.rivals.find((r) => r.kind !== 'bot');
  const bots = c?.rivals.filter((r) => r.kind === 'bot') ?? [];
  const enc = c?.zombies?.encounters.filter((e) => !e.skipped) ?? [];
  const esc = enc.filter((e) => e.escaped).length;
  const lines: string[] = [];
  let title = prs ? `New personal best${prs > 1 ? 's' : ''}!` : 'Run complete!';
  let win = prs > 0;
  const art: ReactNode[] = [<You key="you" size={58} feet className="hop" />];
  if (solo) {
    const who = solo.kind === 'self' ? 'Boo' : solo.kind === 'pace' ? 'Pace Bunny' : solo.name;
    const where = solo.finish ? ` over ${fmtDist(solo.finish, u, solo.finish % 1000 ? 2 : 1)} ${u}` : '';
    title = solo.beat ? `You beat ${who}!` : `${who} won this time`;
    win = win || solo.beat;
    lines.push(solo.beat ? `By ${fmtGap(solo.margin)}${where}.${solo.kind === 'self' ? ' Boo is sulking.' : ''}` : `By ${fmtGap(-solo.margin)}${where}. Rematch?`);
    art.unshift(solo.kind === 'self' ? <Ghost key="g" size={50} mood={solo.beat ? 'sad' : 'wink'} className="bob" /> : <RivalFace key="r" kind={solo.kind} name={solo.name} size={48} />);
  }
  if (bots.length) {
    const place = 1 + bots.filter((b) => !b.beat).length;
    if (!solo) { title = place === 1 ? 'You won the Pack!' : `${ordinal(place)} in the Pack`; win = win || place === 1; }
    else lines.push(place === 1 ? 'And you won the Pack!' : `${ordinal(place)} of ${bots.length + 1} in the Pack.`);
    if (!solo) art.push(<Blob key="b" size={42} {...PACK_LOOKS[0]} />);
  }
  if (enc.length) {
    lines.push(esc === enc.length ? `Escaped all ${enc.length} zombie surge${enc.length > 1 ? 's' : ''}!` : `Escaped ${esc} of ${enc.length} zombie surges · ${enc.length - esc} hug${enc.length - esc > 1 ? 's' : ''}.`);
    art.push(<Zombie key="z" size={46} mood={esc === enc.length ? 'sad' : 'love'} className={esc === enc.length ? '' : 'bob'} />);
    if (!solo && !bots.length) { title = esc === enc.length ? 'Zombie-proof!' : esc ? 'You outran most of them!' : 'So many hugs!'; win = win || esc === enc.length; }
  }
  if (!lines.length) lines.push(`${fmtDist(run.distance, u)} ${u} in ${fmtDuration(run.movingTime)}. Nice work.`);
  return (
    <div className="card celebrate">
      {win && <Confetti />}
      <div className="cast-row">{art}</div>
      <div className="big">{title}</div>
      {lines.map((l, i) => <div key={i} className="muted small">{l}</div>)}
    </div>
  );
}

function Confetti() {
  const colors = ['#ff6f61', '#8f7cff', '#ffb340', '#3fb5f0', '#ff7eb3', '#52c78a'];
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 26 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 7) * 0.07}s`, transform: `rotate(${i * 29}deg)` }} />
      ))}
    </div>
  );
}

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;

function ChaseRecap({ run }: { run: Run }) {
  const c = run.chase!;
  const bots = c.rivals.filter((r) => r.kind === 'bot');
  const z = c.zombies;
  return (
    <>
      {bots.length > 0 && (
        <div className="section"><h2>Pack standings</h2>
          <div className="list">
            {[{ name: 'You', margin: 0, me: true }, ...bots.map((b) => ({ name: b.name, margin: b.margin, me: false }))]
              .sort((a, b) => b.margin - a.margin).map((r, i) => (
                <div key={r.name} className="item" style={{ minHeight: 46, padding: '10px 16px', ...(r.me ? { background: 'color-mix(in srgb, var(--you) 10%, var(--card))' } : {}) }}>
                  <span className="num muted" style={{ width: 18 }}>{i + 1}</span>
                  {r.me ? <You size={28} /> : <RivalFace kind="bot" idx={bots.findIndex((b) => b.name === r.name)} size={28} />}
                  <span className="grow t">{r.name}</span>
                  {!r.me && <span className={`num ${r.margin > 0 ? 'good' : 'bad'}`}>{r.margin > 0 ? 'you +' : 'them +'}{fmtGap(r.margin)}</span>}
                </div>
              ))}
          </div>
        </div>
      )}
      {z && z.encounters.length > 0 && (
        <div className="section"><h2>Zombie log · {LEVELS[z.level as Exclude<typeof z.level, 'off'>]?.label}</h2>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="zlog">
              {z.encounters.map((e, i) => <span key={i} className={`zpill ${e.skipped ? 'sk' : e.escaped ? 'ok' : 'no'}`} title={`${e.dur}s at ${fmtDuration(e.at)}`}>{e.skipped ? '–' : e.escaped ? '✓' : '♥'}</span>)}
            </div>
            <div className="muted" style={{ fontSize: 14 }}>
 ✓ escaped · ♥ hugged — {z.encounters.filter((e) => !e.skipped).length} surges · {z.encounters.reduce((s, e) => s + (e.skipped ? 0 : e.dur), 0)} s of hard running
              {(() => { const close = z.encounters.filter((e) => e.escaped).map((e) => e.closest); return close.length ? ` · closest call ${Math.min(...close)} m` : ''; })()}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Splits({ run, u }: { run: Run; u: Units }) {
  const full = run.splits.filter((s) => s.len >= run.splitUnit * 0.99);
  const speeds = run.splits.map((s) => s.len / s.sec);
  const max = Math.max(...speeds), min = Math.min(...speeds);
  const bestN = full.length > 1 ? full.reduce((a, b) => (b.sec < a.sec ? b : a)).n : -1;
  const label = run.splitUnit > 1500 ? 'mi' : 'km';
  return (
    <div className="section"><h2>Splits · per {label}</h2>
      <div className="card" style={{ padding: '8px 16px' }}>
        {run.splits.map((s, i) => {
          const sp = speeds[i];
          const w = max === min ? 80 : 35 + ((sp - min) / (max - min)) * 65;
          return (
            <div key={s.n} className={`split-row ${s.n === bestN ? 'best' : ''}`}>
              <span className="muted num">{s.len < run.splitUnit * 0.99 ? (s.len / run.splitUnit).toFixed(2) : s.n}</span>
              <div className="bar"><i style={{ width: `${w}%` }} /></div>
              <span className="num" style={{ textAlign: 'right', fontWeight: 600 }}>{fmtPace(sp, u)}</span>
              <span className="num muted" style={{ textAlign: 'right', fontSize: 13 }}>{s.elev > 0 ? '+' : ''}{u === 'mi' ? Math.round(s.elev * 3.281) : s.elev}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ShareSheet({ run, onClose }: { run: Run; onClose: () => void }) {
  const st = useSettings();
  const u = st.units;
  const efforts = STANDARD_EFFORTS.map((e) => ({ e, b: bestEffort(run.series, e.m) })).filter((x) => x.b);
  const options = [{ v: 'all', label: `Whole run` }, ...efforts.slice(-3).map((x) => ({ v: x.e.key, label: x.e.label }))];
  const [what, setWhat] = useState('all');
  const [status, setStatus] = useState('');
  const pick = efforts.find((x) => x.e.key === what);
  const dist = pick ? pick.e.m : run.distance;
  const sec = pick ? pick.b!.sec : run.movingTime;
  const series = pick ? slice(run.series, pick.b!.startSec, pick.e.m) : run.series;
  const who = st.name || 'A friend';
  const [name, setName] = useState('');
  const title = name.trim() || `${who}'s ${pick ? pick.e.label : `${fmtDist(run.distance, u, 1)} ${u}`}`;

  const send = async () => {
    const code = encodeChallenge({ v: 1, name: title, by: who, dist, sec, date: run.startedAt, series });
    const url = challengeUrl(code);
    const res = await shareLink(`Chase me: ${title} in ${fmtDuration(sec)}. Think you can catch me?`, url);
    setStatus(res === 'copied' ? 'Link copied — paste it anywhere.' : res === 'shared' ? 'Sent!' : 'Couldn’t share. Try again.');
  };

  return (
    <Sheet title="Challenge a friend" onClose={onClose}>
      <p className="muted" style={{ fontSize: 14.5 }}>Send a link. Your friend races your ghost — exactly how you ran it, surges and all. No account needed.</p>
      {options.length > 1 && <div className="field"><label>What to send</label><Seg value={what} options={options} onChange={setWhat} /></div>}
      <div className="field"><label>Challenge name</label><input className="input" placeholder={title} value={name} onChange={(e) => setName(e.target.value)} maxLength={50} /></div>
      <div className="card tight row between">
        <span className="muted">Target</span>
        <span className="num" style={{ fontWeight: 650 }}>{fmtDist(dist, u)} {u} · {fmtDuration(sec)} · {fmtPace(dist / sec, u)}{paceLabel(u)}</span>
      </div>
      {!st.name && <p className="dim" style={{ fontSize: 13 }}>Tip: set your name under You → Profile so friends know who sent it.</p>}
      <button className="btn primary block" onClick={send}><Icon name="share" size={18} />Send challenge link</button>
      {status && <p className="muted" style={{ textAlign: 'center', fontSize: 14 }}>{status}</p>}
    </Sheet>
  );
}
