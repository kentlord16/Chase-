import { useMemo, useRef, useState } from 'react';
import { Blob, Face, Ghost, RivalFace, You } from '../components/Mascots';
import { Sticker } from '../components/Sticker';
import { AreaChart, Confirm, Icon, RouteMap, Seg, Sheet, speedCurve, useCountUp } from '../components/ui';
import { encodeChallenge } from '../core/codec';
import { bestEffort, slice, STANDARD_EFFORTS } from '../core/series';
import type { Run } from '../core/types';
import { fmtDist, fmtDuration, fmtGap, fmtPace, paceLabel, type Units } from '../core/units';
import { LEVELS } from '../core/zombie';
import { setChoice } from '../lib/chase';
import { deleteRun, saveRun, useData } from '../lib/db';
import { useSettings } from '../lib/settings';
import { challengeUrl, shareLink } from '../lib/share';
import { recap } from '../lib/recap';
import { drawCard, shareImage } from '../lib/sharecard';
import { newPRs } from '../lib/stats';
import { newStickers } from '../lib/stickers';
import { flash } from '../lib/toast';

export function RunDetail({ id, fresh, onBack, onChase }: { id: string; fresh?: boolean; onBack: () => void; onChase: () => void }) {
  const { runs } = useData();
  const st = useSettings();
  const run = runs.find((r) => r.id === id);
  const [sharing, setSharing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const artRef = useRef<HTMLDivElement>(null);
  const prs = useMemo(() => (run ? newPRs(run, runs) : []), [run, runs]);
  const earned = useMemo(() => (run ? newStickers(run, runs, st.weeklyGoal) : []), [run, runs, st.weeklyGoal]);
  if (!run) return <div className="page"><button className="icon-btn" onClick={onBack} aria-label="Back"><Icon name="back" /></button><p className="muted">Run not found.</p></div>;
  const u = st.units;
  const avg = run.movingTime ? run.distance / run.movingTime : 0;
  const curve = speedCurve(run.series);
  const elev = run.route.filter((p) => p[2] != null).map((p) => [p[3], p[2]!] as [number, number]);
  const rc = recap(run, u, prs.length);

  const shareCard = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const art = [...(artRef.current?.querySelectorAll('svg') ?? [])] as SVGElement[];
      const blob = await drawCard(run, rc, u, art);
      const res = await shareImage(blob, `${rc.title}. ${fmtDist(run.distance, u)} ${u} on Chase.`);
      if (res === 'saved') flash('Image saved', 'you');
      else if (res === 'failed') flash('Couldn’t make the image', 'ghost-sad');
    } catch { flash('Couldn’t make the image', 'ghost-sad'); }
    setBusy(false);
  };

  return (
    <div className="page">
      <div className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label={fresh ? 'Close' : 'Back'}><Icon name={fresh ? 'x' : 'back'} /></button>
        <div className="grow">
          {editing ? (
            <input className="input" autoFocus defaultValue={run.title} maxLength={60} onBlur={(e) => { setEditing(false); const t = e.target.value.trim(); if (t && t !== run.title) void saveRun({ ...run, title: t }); }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
          ) : (
            <button onClick={() => setEditing(true)} style={{ textAlign: 'left', width: '100%' }} aria-label="Rename run">
              <h1 className="ellipsis">{run.title} <Icon name="pencil" size={15} color="var(--dim)" /></h1>
              <div className="muted" style={{ fontSize: 13.5 }}>{new Date(run.startedAt).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}{run.source === 'sim' ? ' · simulated' : ''}</div>
            </button>
          )}
        </div>
        <button className="icon-btn" onClick={shareCard} aria-label="Share result image" disabled={busy}><Icon name="share" size={19} /></button>
      </div>

      <div className={`card celebrate ${rc.win ? 'win' : ''}`}>
        {rc.win && fresh && <Confetti />}
        <div className="cast-row" ref={artRef}>{rc.cast.map((f, i) => <Face key={i} face={f} size={f === 'you' ? 58 : 48} />)}</div>
        <div className="big">{rc.title}</div>
        {rc.lines.map((l, i) => <div key={i} className="muted small">{l}</div>)}
      </div>

      {(prs.length > 0 || earned.length > 0) && (
        <div className="unlocks">
          {earned.map((d) => (
            <div key={d.id} className="unlock"><Sticker def={d} size={56} className={fresh ? 'pop-in' : ''} /><div><div className="k">New sticker</div><div className="n">{d.name}</div></div></div>
          ))}
          {prs.map((p) => (
            <div key={p.key} className="unlock"><span className="pr-ico"><Icon name="trophy" size={26} /></span><div><div className="k">Personal best</div><div className="n num">{p.label} · {fmtDuration(p.sec)}</div></div></div>
          ))}
        </div>
      )}

      <div className="card stats-grid">
        <Stat v={fmtDist(run.distance, u)} n={run.distance} fmt={(x) => fmtDist(x, u)} l={u === 'mi' ? 'Miles' : 'Kilometers'} anim={fresh} />
        <Stat v={fmtDuration(run.movingTime)} n={run.movingTime} fmt={(x) => fmtDuration(x)} l="Moving time" anim={fresh} />
        <Stat v={fmtPace(avg, u)} l={`Avg pace ${paceLabel(u)}`} />
        <Stat v={`${u === 'mi' ? Math.round(run.elevGain * 3.281) : run.elevGain}`} l={`Climb ${u === 'mi' ? 'ft' : 'm'}`} />
        <Stat v={String(run.calories)} n={run.calories} fmt={(x) => String(Math.round(x))} l="Calories" anim={fresh} />
        <Stat v={fmtDuration(run.elapsedTime)} l="Elapsed" />
      </div>

      <div className="actions">
        <button className="act" onClick={shareCard} disabled={busy}><span className="ico"><Icon name="image" /></span>{busy ? 'Making…' : 'Share result'}</button>
        <button className="act" onClick={() => setSharing(true)}><span className="ico"><Blob size={30} color="#2fb8ff" /></span>Challenge a friend</button>
        <button className="act" onClick={() => { setChoice({ kind: 'self', runId: run.id }); flash('Boo will replay this run next time', 'ghost'); onChase(); }}><span className="ico"><Ghost size={30} /></span>Race its ghost</button>
      </div>

      <div className="card" style={{ padding: 10 }}><RouteMap route={run.route} /></div>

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

      <button className="btn block ghost danger" onClick={() => setAsking(true)}><Icon name="trash" size={18} />Delete run</button>

      {fresh && <div className="done-dock"><button className="btn primary block" onClick={onBack}>Done</button></div>}
      {sharing && <ShareSheet run={run} onClose={() => setSharing(false)} />}
      {asking && <Confirm art={<Ghost size={60} mood="sad" />} title="Delete this run?" body="It’ll be gone for good, along with its ghost." yes="Delete run" danger onYes={() => { void deleteRun(run.id); onBack(); }} onClose={() => setAsking(false)} />}
    </div>
  );
}

function Stat({ v, l, n, fmt, anim }: { v: string; l: string; n?: number; fmt?: (x: number) => string; anim?: boolean }) {
  return <div className="stat"><div className="v num">{anim && n != null && fmt ? <CountUp n={n} fmt={fmt} /> : v}</div><div className="l">{l}</div></div>;
}
function CountUp({ n, fmt }: { n: number; fmt: (x: number) => string }) {
  return <>{fmt(useCountUp(n))}</>;
}

function Confetti() {
  const colors = ['#0a0a0a', '#ff4f6d', '#2fb8ff', '#8b5cf6', '#fff'];
  return (
    <div className="confetti" aria-hidden>
      {Array.from({ length: 26 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length], animationDelay: `${(i % 7) * 0.07}s`, transform: `rotate(${i * 29}deg)` }} />
      ))}
    </div>
  );
}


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
              {z.encounters.map((e, i) => <span key={i} className={`zpill ${e.skipped ? 'sk' : e.escaped ? 'ok' : 'no'}`} title={`${e.dur}s at ${fmtDuration(e.at)}`}>{e.skipped ? '–' : <Icon name={e.escaped ? 'shield' : 'skull'} size={16} stroke={2.5} />}</span>)}
            </div>
            <div className="muted" style={{ fontSize: 14 }}>
{z.encounters.filter((e) => !e.skipped).length} surges · {z.encounters.reduce((s, e) => s + (e.skipped ? 0 : e.dur), 0)} s of hard running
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
        <span className="num" style={{ fontWeight: 800 }}>{fmtDist(dist, u)} {u} · {fmtDuration(sec)} · {fmtPace(dist / sec, u)}{paceLabel(u)}</span>
      </div>
      {!st.name && <p className="dim" style={{ fontSize: 13 }}>Tip: set your name under You → Profile so friends know who sent it.</p>}
      <button className="btn primary block" onClick={send}><Icon name="share" size={18} />Send challenge link</button>
      {status && <p className="muted" style={{ textAlign: 'center', fontSize: 14 }}>{status}</p>}
    </Sheet>
  );
}
