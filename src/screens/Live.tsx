import { useEffect, useRef, useState } from 'react';
import { HazardSign, Tape } from '../components/Hazard';
import { Face, RivalFace, You, Zombie } from '../components/Mascots';
import { Confirm, Icon, Ring } from '../components/ui';
import type { RivalView } from '../core/rival';
import type { Snapshot } from '../core/session';
import type { Run } from '../core/types';
import { fmtDist, fmtDuration, fmtGap, fmtPace, paceLabel, type Units } from '../core/units';
import type { ZombieView } from '../core/zombie';
import { discardRun, finishRun, pauseRun, resumeRun, simBoost, simNudge, skipZombie, useLive } from '../lib/runner';
import { useSettings } from '../lib/settings';

export function Live({ onFinished }: { onFinished: (r: Run) => void }) {
  const live = useLive();
  const st = useSettings();
  const [locked, setLocked] = useState(false);
  const [toastKey, setToastKey] = useState(0);
  const [ask, setAsk] = useState<null | 'short' | 'discard'>(null);
  const snap = live.snap;

  useEffect(() => {
    if (!live.toast) return;
    setToastKey(live.toast.at);
    const t = setTimeout(() => setToastKey(0), 3200);
    return () => clearTimeout(t);
  }, [live.toast]);

  if (!snap) return null;
  const u = st.units;
  const paused = snap.status === 'paused' || snap.status === 'autopaused';

  const finish = () => {
    if (snap.distance < 50) { setAsk('short'); return; }
    const run = finishRun();
    if (run) onFinished(run);
  };

  return (
    <div className="live">
      <div className="live-top">
        <GpsPill snap={snap} sim={live.sim} />
        <div className="num muted" style={{ fontSize: 14.5, fontWeight: 850 }}>
          {live.zombies !== 'off' ? <ZTally snap={snap} /> : fmtDuration(snap.elapsed)}
        </div>
        <button className="icon-btn" onClick={() => setLocked(true)} aria-label="Lock screen"><Icon name="lock" size={19} /></button>
      </div>

      {live.error && <div className="card tight small" style={{ color: 'var(--friend)' }}>{live.error}</div>}
      {paused && <div className="paused-banner">{snap.status === 'autopaused' ? 'Auto-paused · move to resume' : live.recovered ? 'Welcome back · tap Resume when you’re moving' : 'Paused'}</div>}

      <div className="hero" style={paused ? { opacity: 0.5 } : undefined}>
        <div className="v num">{fmtDist(snap.distance, u)}</div>
        <div className="u">{u === 'mi' ? 'Miles' : 'Kilometers'}</div>
      </div>

      <div className="metrics">
        <div className="metric"><div className="v num">{fmtDuration(snap.moving)}</div><div className="l">Time</div></div>
        <div className="metric"><div className="v num">{fmtPace(snap.avgSpeed, u)}</div><div className="l">Avg {paceLabel(u)}</div></div>
        <div className="metric"><div className="v num">{fmtPace(snap.speed, u)}</div><div className="l">Now {paceLabel(u)}</div></div>
      </div>

      {snap.zombie && snap.zombie.phase !== 'idle' && <ZombieCard z={snap.zombie} speed={snap.speed} u={u} />}
      {snap.rivals.length === 1 && <RivalCard r={snap.rivals[0]} u={u} />}
      {snap.rivals.length > 1 && <PackCard rivals={snap.rivals} snap={snap} />}

      <div className="controls">
        {paused ? (
          <>
            <div><HoldButton onDone={finish} /><div className="ctl-l">Hold to finish</div></div>
            <div><button className="ctl main go" onClick={resumeRun} aria-label="Resume"><Icon name="play" size={34} /></button><div className="ctl-l">Resume</div></div>
          </>
        ) : (
          <div><button className="ctl main" onClick={pauseRun} aria-label="Pause"><Icon name="pause" size={34} /></button><div className="ctl-l">Pause</div></div>
        )}
      </div>

      {live.sim && <SimBar />}
      {paused && snap.distance < 50 && <button className="link tiny" style={{ alignSelf: 'center', color: 'var(--muted)' }} onClick={() => setAsk('discard')}>Discard run</button>}

      {toastKey > 0 && live.toast && (
        <div key={toastKey} className={`toast ${live.toast.tone}`}>
          {live.toast.face && <Face face={live.toast.face} size={26} />}{live.toast.text}
        </div>
      )}
      {locked && (
        <div className="lock">
          <div className="lock-panel">
            <span className="row muted small" style={{ gap: 8 }}><Icon name="lock" size={16} />Screen locked — taps are ignored</span>
            <HoldPill label="Hold to unlock" onDone={() => setLocked(false)} />
          </div>
        </div>
      )}
      {ask && (
        <Confirm
          art={<You size={64} />}
          title={ask === 'short' ? 'That one’s a bit short' : 'Discard this run?'}
          body={ask === 'short' ? 'Runs under 50 m aren’t saved. End it anyway?' : 'Nothing will be saved.'}
          yes={ask === 'short' ? 'End without saving' : 'Discard'} danger
          onYes={discardRun} onClose={() => setAsk(null)} />
      )}
    </div>
  );
}

function GpsPill({ snap, sim }: { snap: Snapshot; sim: boolean }) {
  const c = sim ? 'var(--friend)' : snap.gps === 'good' ? 'var(--good)' : snap.gps === 'poor' ? 'var(--friend)' : 'var(--bad)';
  const t = sim ? 'Demo' : snap.gps === 'none' ? 'No GPS' : 'GPS';
  return <span className="gps" style={{ minWidth: 60 }}><span className="dot" style={{ background: c }} />{t}</span>;
}

function ZTally({ snap }: { snap: Snapshot }) {
  const { escaped, caught } = snap.zombieTally;
  return (
    <span className="row" style={{ gap: 6 }} aria-label={`${escaped} escaped, ${caught} caught`}>
      <Zombie size={22} />
      <span className="good">{escaped}</span><span className="dim">·</span><span style={{ color: caught ? 'var(--pace)' : 'var(--dim)' }}>{caught}</span>
    </span>
  );
}

/** Three zombies shuffling after you. Their distance on screen is your real lead. */
function Horde({ mood = 'chase', left, sleepy }: { mood?: 'chase' | 'sad' | 'love'; left: number; sleepy?: boolean }) {
  return (
    <div className="horde" style={{ left: `${left}%` }}>
      {[0, 1, 2].map((i) => <Zombie key={i} size={i === 1 ? 40 : 34} mood={mood} className={sleepy ? 'wiggle' : mood === 'chase' ? 'waddle' : ''} />)}
    </div>
  );
}

function ZombieCard({ z, speed, u }: { z: ZombieView; speed: number; u: Units }) {
  if (z.phase === 'nearby') {
    return (
      <div className="hazard-banner" role="alert">
        <Tape />
        <div className="in">
          <HazardSign size={58} />
          <div className="grow">
            <div className="t">ZOMBIES NEARBY</div>
            <div className="s num">Surge in {Math.ceil(z.left)}s · {z.dur}s long</div>
          </div>
          <button className="skip" onClick={skipZombie}>Not now</button>
        </div>
        <Tape />
      </div>
    );
  }
  if (z.phase === 'warning') return <Imminent z={z} />;
  if (z.phase === 'result') {
    const won = z.lastEscaped;
    return (
      <div className={`card zcard ${won ? 'won' : 'danger'}`}>
        <div className="row" style={{ gap: 12 }}>
          {won ? <><Zombie size={44} mood="sad" /><You size={40} feet className="hop" /></> : <><Zombie size={44} mood="love" className="bob" /><You size={40} /></>}
          <div className="grow">
            <div className="ztitle">{won ? 'Escaped 😮‍💨' : 'Caught 💀'}</div>
            <div className="muted small">{won ? 'Ease back to your pace.' : 'Shake it off. Next one’s yours.'}</div>
          </div>
        </div>
      </div>
    );
  }
  const frac = Math.max(0, Math.min(1, z.gap / (z.startGap * 1.5)));
  const danger = z.gap < z.startGap * 0.4;
  const onPace = speed >= z.needSpeed;
  return (
    <div className={`card zcard ${danger ? 'danger' : ''}`}>
      <div className="row" style={{ gap: 14 }}>
        <Ring value={z.left / z.dur} size={62} stroke={6} color={danger ? '#fff' : '#0a0a0a'} track="rgba(0,0,0,.15)">
          <span className="num" style={{ fontWeight: 900, fontSize: 18 }}>{Math.ceil(z.left)}</span>
        </Ring>
        <div className="grow">
          <span className="ztitle">{danger ? 'They’re on you' : 'RUN'}</span>
          <div className="row" style={{ gap: 8, alignItems: 'baseline' }}>
            <span className="zbig num">{Math.max(0, Math.round(z.gap))} m</span>
            <span className="muted small">ahead</span>
          </div>
        </div>
      </div>
      <div className="zlane"><div className="ground" /><Horde left={Math.max(0, 54 - frac * 54)} /><div className="runner" style={{ left: '80%' }}><You size={38} feet /></div></div>
      <div className="row between small" style={{ marginTop: 6 }}>
        <span className="muted">Hold <b className="num" style={{ color: 'var(--text)' }}>{fmtPace(z.needSpeed, u)}</b>{paceLabel(u)} to escape</span>
        <span className={`num ${onPace ? 'good' : 'bad'}`} style={{ fontWeight: 900 }}>{onPace ? 'On pace' : 'Faster'}</span>
      </div>
      <button className="link tiny" style={{ marginTop: 6, color: 'var(--dim)' }} onClick={skipZombie}>Skip this one</button>
    </div>
  );
}

/** Full-screen "imminent" alert for the last 5 seconds before a surge. */
function Imminent({ z }: { z: ZombieView }) {
  return (
    <div className="imminent" role="alertdialog" aria-label="Zombies imminent">
      <Tape className="top" />
      <div className="body">
        <HazardSign size={150} spin="fast" className="sign" />
        <div className="head">Zombies<br />imminent</div>
        <div className="imm-count num">{Math.max(1, Math.ceil(z.left))}</div>
        <div className="sub">{z.dur}s surge · speed up on GO</div>
        <div className="horde-row">{[0, 1, 2, 3].map((i) => <Zombie key={i} size={i % 2 ? 46 : 40} className="waddle" />)}</div>
      </div>
      <button className="skip" onClick={skipZombie}>Not now</button>
      <Tape />
    </div>
  );
}

function RivalCard({ r, u }: { r: RivalView; u: Units }) {
  const res = r.result;
  const ahead = r.gapM >= 0;
  const range = Math.max(60, Math.abs(r.gapM) * 1.35);
  // You run at the middle; the rival sits behind (left) or ahead (right).
  const pos = 50 - (r.gapM / range) * 42;
  const fin = r.spec.finish;
  const name = r.spec.kind === 'self' ? 'Boo' : r.spec.name;
  return (
    <div className="card chase">
      <div className="chase-head">
        <div className="row" style={{ gap: 8, minWidth: 0 }}>
          <RivalFace kind={r.spec.kind} name={r.spec.name} size={30} />
          <div className="stack" style={{ gap: 0, minWidth: 0 }}>
            <span className="ellipsis" style={{ fontWeight: 900 }}>{r.spec.name}</span>
            <span className="muted tiny">{res ? 'Race settled' : ahead ? `${name} is chasing you` : `You’re chasing ${name}`}</span>
          </div>
        </div>
        {res ? (
          <span className={`badge ${res.beat ? 'ok' : 'no'}`}>{res.beat ? `Won by ${fmtGap(res.margin)}` : `Lost by ${fmtGap(-res.margin)}`}</span>
        ) : (
          <div className="stack" style={{ alignItems: 'flex-end', gap: 0 }}>
            <span className={`chase-gap num ${ahead ? 'good' : 'bad'}`}>{r.gapS == null ? `${Math.abs(Math.round(r.gapM))} m` : fmtGap(r.gapS)}</span>
            <span className="muted tiny">{ahead ? 'ahead' : 'behind'}</span>
          </div>
        )}
      </div>
      <div className="lane" aria-hidden>
        <div className="track" />
        <div className="mark" style={{ left: `${Math.max(4, Math.min(96, pos))}%` }}><RivalFace kind={r.spec.kind} name={r.spec.name} size={34} /></div>
        <div className="mark me" style={{ left: '50%' }}><You size={34} feet /></div>
      </div>
      <div className="row between muted num tiny">
        <span>{Math.abs(Math.round(r.gapM))} m {ahead ? 'lead' : 'to catch up'}</span>
        {fin ? <span>{r.finished ? `${name} finished` : `Race to ${fmtDist(fin, u, fin % 1000 ? 2 : 1)} ${u}`}</span> : <span>Open race</span>}
      </div>
    </div>
  );
}

function PackCard({ rivals, snap }: { rivals: RivalView[]; snap: Snapshot }) {
  const rows = [
    { name: 'You', me: true, d: snap.distance, gapS: 0, idx: -1 },
    ...rivals.map((r, i) => ({ name: r.spec.name, me: false, d: r.dist, gapS: -(r.gapS ?? 0), idx: i })),
  ].sort((a, b) => b.d - a.d);
  const mi = rows.findIndex((r) => r.me);
  const from = Math.max(0, Math.min(rows.length - 3, mi - 1));
  const shown = rows.slice(from, from + 3);
  return (
    <div className="card chase">
      <div className="chase-head">
        <span style={{ fontWeight: 900 }}>The Pack</span>
        <span className="chase-gap num" style={{ fontSize: 24 }}>{ordinal(mi + 1)} <span className="muted" style={{ fontSize: 14, fontWeight: 800 }}>of {rows.length}</span></span>
      </div>
      <div className="pack-rows">
        {shown.map((r) => (
          <div key={r.name} className={`pack-row ${r.me ? 'me' : ''}`}>
            <span className="pos num">{rows.indexOf(r) + 1}</span>
            {r.me ? <You size={30} feet /> : <RivalFace kind="bot" idx={r.idx} size={30} />}
            <span className="grow">{r.name}</span>
            {!r.me && <span className={`num ${r.gapS > 0 ? 'bad' : 'good'}`}>{r.gapS > 0 ? 'ahead ' : 'behind '}{fmtGap(r.gapS)}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`;

/** Press-and-hold so a pocket tap never ends a run. */
function useHold(onDone: () => void, ms = 900) {
  const [holding, setHolding] = useState(false);
  const t = useRef<number | null>(null);
  const start = () => { setHolding(true); t.current = window.setTimeout(() => { setHolding(false); onDone(); }, ms); };
  const stop = () => { setHolding(false); if (t.current) clearTimeout(t.current); };
  return { holding, bind: { onPointerDown: start, onPointerUp: stop, onPointerLeave: stop, onPointerCancel: stop, onContextMenu: (e: React.MouseEvent) => e.preventDefault() } };
}

function HoldButton({ onDone }: { onDone: () => void }) {
  const { holding, bind } = useHold(onDone);
  return <button className={`ctl hold ${holding ? 'holding' : ''}`} aria-label="Hold to finish" {...bind}><span className="fill" /><Icon name="stop" size={28} /></button>;
}

function HoldPill({ label, onDone }: { label: string; onDone: () => void }) {
  const { holding, bind } = useHold(onDone);
  return <button className={`btn hold ${holding ? 'holding' : ''}`} {...bind}><span className="fill" style={{ background: 'var(--you)' }} /><span>{label}</span></button>;
}

function SimBar() {
  const [, force] = useState(0);
  const b = simBoost();
  const n = (d: number) => { simNudge(d); force((x) => x + 1); };
  return (
    <div className="sim">
      <span>Demo runner</span>
      <button className="btn sm" onClick={() => n(-0.1)}>Slower</button>
      <span className="num" style={{ minWidth: 44, textAlign: 'center' }}>{b >= 0 ? '+' : ''}{Math.round(b * 100)}%</span>
      <button className="btn sm" onClick={() => n(0.1)}>Faster</button>
    </div>
  );
}
