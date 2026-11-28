import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Tab } from '../App';
import { ChasePicker, type Step } from '../components/ChasePicker';
import { Countdown } from '../components/Countdown';
import { Blob, Bunny, Ghost, PACK_LOOKS, You, Zombie } from '../components/Mascots';
import { Ring, Seg } from '../components/ui';
import type { ZombieLevel } from '../core/types';
import { fmtDist, fmtDuration } from '../core/units';
import { LEVELS } from '../core/zombie';
import { describeChoice, rivalsFor, setChoice, useChoice, type ChaseChoice } from '../lib/chase';
import { useData } from '../lib/db';
import { unlockAudio } from '../lib/feedback';
import { isNative, watchGpsStatus, type GpsStatus } from '../lib/location';
import { discardRecovered, recoverable, resumeRecovered, startRun } from '../lib/runner';
import { setSettings, useSettings } from '../lib/settings';
import { weekStreak, weeklyTotals } from '../lib/stats';

const ZLEVELS: { v: ZombieLevel; label: string }[] = [
  { v: 'off', label: 'Off' }, { v: 'chill', label: 'Chill' }, { v: 'normal', label: 'Normal' }, { v: 'horde', label: 'Horde' },
];

/** A little pack of three, for the Pack card. */
const PackArt = () => (
  <div style={{ display: 'flex', alignItems: 'flex-end' }}>
    <Blob size={26} {...PACK_LOOKS[0]} /><Blob size={32} {...PACK_LOOKS[2]} /><Blob size={26} {...PACK_LOOKS[1]} />
  </div>
);

export function Home({ goTab }: { goTab: (t: Tab) => void }) {
  const st = useSettings();
  const { runs, challenges } = useData();
  const choice = useChoice();
  const [picker, setPicker] = useState<Step | null>(null);
  const [counting, setCounting] = useState(false);
  const [gps, setGps] = useState<GpsStatus>({ state: 'off' });
  const [saved, setSaved] = useState(recoverable);
  const castRef = useRef<HTMLDivElement>(null);

  // Keep the chosen rival in view (e.g. the Pack is off to the right).
  useEffect(() => {
    const el = castRef.current?.querySelector<HTMLElement>('.who.on');
    const box = castRef.current;
    if (el && box) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' });
  }, [choice.kind]);

  useEffect(() => (st.simulate ? undefined : watchGpsStatus(setGps)), [st.simulate]);

  const week = weeklyTotals(runs, 1)[0];
  const streak = weekStreak(runs);
  const lvl = st.zombieLevel;
  const u = st.units;

  const go = () => { unlockAudio(); if (st.countdown) setCounting(true); else begin(); };
  const begin = () => { setCounting(false); startRun(rivalsFor(choice, runs, challenges, st.name), st.zombieLevel); };

  const cast: { k: ChaseChoice['kind']; n: string; d: string; art: ReactNode; tint: string; on: () => void }[] = [
    { k: 'none', n: 'Solo', d: 'Solo run. Just you and the road.', art: <You size={50} />, tint: '#fff3a3', on: () => setChoice({ kind: 'none' }) },
    { k: 'self', n: 'Boo', d: 'Race your ghost', art: <Ghost size={52} />, tint: '#e6dcff', on: () => runs.length && setPicker('self') },
    { k: 'friend', n: 'Friends', d: 'Race a friend’s run', art: <Blob size={48} color="#2fb8ff" letter={challenges[0]?.c.by[0]?.toUpperCase() ?? '+'} />, tint: '#d6f1ff', on: () => setPicker('friend') },
    { k: 'pack', n: 'Pack', d: 'Five rivals, your pace', art: <PackArt />, tint: '#ffdbe2', on: () => setPicker('pack') },
    { k: 'pace', n: 'Bunny', d: 'Hold a target pace', art: <Bunny size={52} />, tint: '#ffe0ef', on: () => setPicker('pace') },
  ];

  const summary = [choice.kind === 'none' ? 'Solo' : `vs ${choice.kind === 'self' ? 'Boo' : choice.kind === 'pace' ? 'Pace Bunny' : choice.kind === 'pack' ? 'the Pack' : describeChoice(choice, runs, challenges)}`, lvl !== 'off' ? `zombies: ${LEVELS[lvl].label.toLowerCase()}` : ''].filter(Boolean).join(' · ');

  const gpsLine = st.simulate
    ? { color: 'var(--friend)', text: 'Demo mode · pretend GPS' }
    : gps.state === 'good' ? { color: 'var(--good)', text: `GPS ready · ±${gps.acc} m` }
    : gps.state === 'poor' ? { color: 'var(--friend)', text: `GPS warming up · ±${gps.acc} m` }
    : gps.state === 'denied' ? { color: 'var(--bad)', text: gps.msg ?? 'Location is off' }
    : { color: 'var(--dim)', text: 'Finding GPS…' };

  return (
    <div className="page home">
      <div className="topline">
        <button className="avatar" onClick={() => goTab('you')} aria-label="Profile"><You size={40} /></button>
        <div className="grow">
          <h1 style={{ fontSize: 26 }}>{st.name ? `Hey ${st.name}` : 'Ready?'}</h1>
          <div className="muted small">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</div>
        </div>
        <span className="chip" title="Week streak">🔥 {streak}</span>
      </div>

      {saved && (
        <div className="card resume-card">
          <You size={44} feet />
          <div className="grow">
            <div style={{ fontWeight: 900 }}>Run still going</div>
            <div className="muted small num">{fmtDist(saved.distance, u)} {u} · {fmtDuration(saved.moving)}</div>
          </div>
          <div className="stack" style={{ gap: 4, alignItems: 'center' }}>
            <button className="btn sm primary" onClick={() => { unlockAudio(); if (!resumeRecovered()) setSaved(null); }}>Resume</button>
            <button className="tiny" style={{ fontWeight: 800, opacity: 0.7 }} onClick={() => { discardRecovered(); setSaved(null); }}>Discard</button>
          </div>
        </div>
      )}

      <div className="section">
        <h2>Who’s chasing you?</h2>
        <div className="cast" role="radiogroup" ref={castRef}>
          {cast.map((c) => (
            <button key={c.k} role="radio" aria-checked={choice.kind === c.k} className={`who ${choice.kind === c.k ? 'on' : ''} ${c.k === 'self' && !runs.length ? 'off' : ''}`} onClick={c.on}>
              <span className="ring"><span className="art" style={{ background: c.tint }}>{c.art}</span></span>
              <span className="n">{c.n}</span>
            </button>
          ))}
        </div>
        <div className="picked">
          <span className="grow ellipsis">{choice.kind === 'none' ? cast[0].d : <b>{describeChoice(choice, runs, challenges)}</b>}</span>
          {choice.kind !== 'none' && <button className="link" onClick={() => setPicker(choice.kind as Step)}>Change</button>}
        </div>
      </div>

      <div className="card zcard-home">
        <div className="row" style={{ gap: 12 }}>
          <Zombie size={54} mood={lvl === 'off' ? 'sad' : 'chase'} className={lvl === 'off' ? '' : 'waddle'} />
          <div className="grow">
            <div className="t">Zombie mode</div>
            <div className="muted small">{lvl === 'off' ? 'Random sprints mid-run. Outrun the horde.' : LEVELS[lvl].blurb}</div>
          </div>
        </div>
        <Seg className="z" value={lvl} options={ZLEVELS} onChange={(v) => setSettings({ zombieLevel: v })} />
      </div>

      <button className="card week" onClick={() => goTab('you')}>
        <Ring value={week.dist / st.weeklyGoal} size={58} stroke={7} color="var(--ink-accent)">
          <span className="num" style={{ fontSize: 13, fontWeight: 900 }}>{Math.min(999, Math.round((week.dist / st.weeklyGoal) * 100))}%</span>
        </Ring>
        <div className="grow">
          <div><span className="big num">{fmtDist(week.dist, u, 1)}</span> <span className="muted">/ {fmtDist(st.weeklyGoal, u, 0)} {u} this week</span></div>
          <div className="muted small">{week.runs} run{week.runs === 1 ? '' : 's'} · {streak ? `${streak}-week streak` : 'start your streak'}</div>
        </div>
      </button>

      <p className="hint" style={{ alignSelf: 'center' }}>
        {isNative() ? 'Pocket it. Tracking and voice keep going with the screen off.' : lvl !== 'off' ? 'Siren + hazard alert 15 seconds before every surge.' : 'Pick a rival. Every run becomes a race.'}
      </p>

      <div className="start-dock">
        <div className="dock-sub"><span className="dot" style={{ background: gpsLine.color, width: 8, height: 8 }} />{summary} · {gpsLine.text}</div>
        <button className="shutter" onClick={go} aria-label="Start run">GO</button>
      </div>

      {picker && <ChasePicker step={picker} onClose={() => setPicker(null)} goTab={goTab} />}
      {counting && <Countdown onDone={begin} onCancel={() => setCounting(false)} />}
    </div>
  );
}
