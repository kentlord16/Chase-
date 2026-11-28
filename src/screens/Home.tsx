import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Tab } from '../App';
import { ChasePicker, type Step } from '../components/ChasePicker';
import { Countdown } from '../components/Countdown';
import { Blob, Bunny, Ghost, PACK_LOOKS, You, Zombie } from '../components/Mascots';
import { Icon, Ring, Seg } from '../components/ui';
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

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Night owl run?' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

/** A little pack of three, for the Pack card. */
const PackArt = () => (
  <div style={{ display: 'flex', alignItems: 'flex-end' }}>
    <Blob size={30} {...PACK_LOOKS[0]} /><Blob size={38} {...PACK_LOOKS[2]} className="bob" /><Blob size={30} {...PACK_LOOKS[1]} />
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
    { k: 'none', n: 'Solo', d: 'Just you & the road', art: <You size={52} feet />, tint: 'var(--you)', on: () => setChoice({ kind: 'none' }) },
    { k: 'self', n: 'Boo', d: runs.length ? 'Race your ghost' : 'Run once to unlock', art: <Ghost size={54} className="bob" />, tint: 'var(--ghost)', on: () => runs.length && setPicker('self') },
    { k: 'friend', n: 'Friends', d: challenges.length ? `${challenges.length} waiting` : 'Race a friend’s run', art: <Blob size={50} color="#ffb340" letter={challenges[0]?.c.by[0]?.toUpperCase() ?? '♥'} />, tint: 'var(--friend)', on: () => setPicker('friend') },
    { k: 'pack', n: 'The Pack', d: 'Five cuties, your pace', art: <PackArt />, tint: 'var(--bot)', on: () => setPicker('pack') },
    { k: 'pace', n: 'Pace Bunny', d: 'Hold a target pace', art: <Bunny size={54} className="hop" />, tint: 'var(--pace)', on: () => setPicker('pace') },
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
      <div className="hello">
        <h1>{greeting()}{st.name ? `, ${st.name}` : ''}</h1>
        <div className="sub">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</div>
      </div>

      {saved && (
        <div className="card resume-card">
          <You size={46} feet />
          <div className="grow">
            <div style={{ fontWeight: 900 }}>You have a run in progress</div>
            <div className="muted small num">{fmtDist(saved.distance, u)} {u} · {fmtDuration(saved.moving)} — pick it up?</div>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <button className="btn sm primary" onClick={() => { unlockAudio(); if (!resumeRecovered()) setSaved(null); }}>Resume</button>
            <button className="link tiny" style={{ color: 'var(--muted)' }} onClick={() => { discardRecovered(); setSaved(null); }}>Discard</button>
          </div>
        </div>
      )}

      <button className="card week" onClick={() => goTab('you')}>
        <Ring value={week.dist / st.weeklyGoal} size={60} stroke={7}>
          <span className="num" style={{ fontSize: 13, fontWeight: 900 }}>{Math.min(999, Math.round((week.dist / st.weeklyGoal) * 100))}%</span>
        </Ring>
        <div className="grow">
          <div><span className="big num">{fmtDist(week.dist, u, 1)}</span> <span className="muted">/ {fmtDist(st.weeklyGoal, u, 0)} {u} this week</span></div>
          <div className="row muted small" style={{ gap: 6 }}>
            <Icon name="flame" size={15} color={streak ? 'var(--you)' : 'var(--dim)'} />
            {streak ? `${streak}-week streak` : 'Start a streak this week'} · {week.runs} run{week.runs === 1 ? '' : 's'}
          </div>
        </div>
      </button>

      <div className="section">
        <h2>Who’s chasing you?</h2>
        <div className="cast" role="radiogroup" ref={castRef}>
          {cast.map((c) => (
            <button key={c.k} role="radio" aria-checked={choice.kind === c.k} className={`who ${choice.kind === c.k ? 'on' : ''}`} onClick={c.on} style={{ opacity: c.k === 'self' && !runs.length ? 0.55 : 1 }}>
              <div className="art" style={{ background: `color-mix(in srgb, ${c.tint} 12%, transparent)` }}>{c.art}</div>
              <span className="n">{c.n}</span>
              <span className="d">{c.d}</span>
            </button>
          ))}
        </div>
        {choice.kind !== 'none' && (
          <div className="picked">
            <span className="grow ellipsis"><b>{describeChoice(choice, runs, challenges)}</b></span>
            <button className="link" onClick={() => setPicker(choice.kind as Step)}>Change</button>
          </div>
        )}
      </div>

      <div className="card zcard-home">
        <div className="row" style={{ gap: 12 }}>
          <Zombie size={50} mood={lvl === 'off' ? 'sad' : 'chase'} className={lvl === 'off' ? '' : 'waddle'} />
          <div className="grow">
            <div className="t">Zombie surprise</div>
            <div className="muted small">{lvl === 'off' ? 'Little sprint bursts that pop up mid-run. They just want a hug.' : `${LEVELS[lvl].blurb}. Outrun the hugs!`}</div>
          </div>
        </div>
        <Seg className="z" value={lvl} options={ZLEVELS} onChange={(v) => setSettings({ zombieLevel: v })} />
      </div>

      <p className="hint" style={{ alignSelf: 'center' }}>
        {isNative() ? 'Pocket it — tracking and cues keep going with the screen off.' : lvl !== 'off' ? 'You’ll get a 5-second heads-up before every zombie surge.' : choice.kind === 'none' ? 'Tip: pick someone to chase. Every run becomes a little race.' : 'Your rival starts the moment you do.'}
      </p>

      <div className="start-dock">
        <button className="start-pill" onClick={go} aria-label="Start run">
          <span className="go-ico"><Icon name="play" size={22} /></span>
          <span className="grow stack" style={{ gap: 0, textAlign: 'left' }}>
            <span className="lbl">Start run</span>
            <span className="sub ellipsis">{summary}</span>
          </span>
          <span className="gps-dot" style={{ background: gpsLine.color }} title={gpsLine.text} />
        </button>
        <div className="gps center">{gpsLine.text}</div>
      </div>

      {picker && <ChasePicker step={picker} onClose={() => setPicker(null)} goTab={goTab} />}
      {counting && <Countdown onDone={begin} onCancel={() => setCounting(false)} />}
    </div>
  );
}
