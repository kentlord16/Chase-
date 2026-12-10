import { useMemo, useState } from 'react';
import { You as YouBlob } from '../components/Mascots';
import { Sticker } from '../components/Sticker';
import { Icon, Seg, Sheet, Toggle } from '../components/ui';
import { isNative } from '../lib/location';
import { fmtDist, fmtDuration, fmtPace, MILE, paceLabel, unitLen } from '../core/units';
import { getData, useData } from '../lib/db';
import { setSettings, useSettings, type Settings } from '../lib/settings';
import { chaseRecord, personalRecords, weekStreak, weeklyTotals } from '../lib/stats';
import { stickerStates, type StickerState } from '../lib/stickers';

export function You({ openRun }: { openRun: (id: string) => void }) {
  const st = useSettings();
  const { runs } = useData();
  const u = st.units;
  const [settings, setSettingsOpen] = useState(false);
  const [peek, setPeek] = useState<StickerState | null>(null);
  const total = runs.reduce((s, r) => s + r.distance, 0);
  const weeks = weeklyTotals(runs, 12);
  const maxW = Math.max(st.weeklyGoal, ...weeks.map((w) => w.dist));
  const prs = personalRecords(runs);
  const rec = chaseRecord(runs);
  const stickers = useMemo(() => stickerStates(runs, st.weeklyGoal), [runs, st.weeklyGoal]);
  const got = stickers.filter((x) => x.earned).length;
  const streak = weekStreak(runs);

  return (
    <div className="page">
      <div className="row" style={{ gap: 14 }}>
        <span className="avatar lg"><YouBlob size={58} /></span>
        <div className="grow">
          <h1>{st.name || 'You'}</h1>
          <div className="muted small">{runs.length} run{runs.length === 1 ? '' : 's'}{streak ? ` · ${streak}-week streak` : ''}{st.simulate ? ' · demo mode' : ''}</div>
        </div>
        <button className="icon-btn" onClick={() => setSettingsOpen(true)} aria-label="Settings"><Icon name="settings" size={20} /></button>
      </div>

      <div className="kpis four">
        <div className="kpi"><div><div className="v num">{fmtDist(total, u, total >= 160934 ? 0 : 1)}</div><div className="l">{u === 'mi' ? 'Miles' : 'Km'} all-time</div></div></div>
        <div className="kpi"><div><div className="v num">{rec.ghostsBeat + rec.packWins}</div><div className="l">Races won</div></div></div>
        <div className="kpi"><div><div className="v num">{rec.escaped}<span className="dim" style={{ fontSize: 15 }}>/{rec.escaped + rec.caught}</span></div><div className="l">Zombies escaped</div></div></div>
      </div>

      <div className="section">
        <div className="row between"><h2>Stickers</h2><span className="muted small num" style={{ fontWeight: 800 }}>{got} of {stickers.length}</span></div>
        <div className="card sticker-grid">
          {[...stickers].sort((a, b) => Number(b.earned) - Number(a.earned)).map((x) => (
            <button key={x.def.id} className="sticker-cell" onClick={() => setPeek(x)} aria-label={`${x.def.name}${x.earned ? '' : ' (locked)'}`}>
              <Sticker def={x.def} earned={x.earned} size={62} />
              <span className={`n ${x.earned ? '' : 'dim'}`}>{x.def.name}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="section">
        <h2>Last 12 weeks</h2>
        <div className="card">
          <div className="bars">
            {weeks.map((w, i) => (
              <div key={w.start} className={i === weeks.length - 1 ? 'now' : w.dist >= st.weeklyGoal ? 'hit' : ''} title={`${fmtDist(w.dist, u, 1)} ${u}`}>
                <i style={{ height: `${(w.dist / maxW) * 100}%` }} />
                <span>{new Date(w.start).getDate()}</span>
              </div>
            ))}
          </div>
          <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>Goal {fmtDist(st.weeklyGoal, u, 0)} {u}/week · hit {weeks.filter((w) => w.dist >= st.weeklyGoal).length} of 12</div>
        </div>
      </div>

      <div className="section">
        <h2>Personal bests</h2>
        {prs.length ? (
          <div className="card" style={{ padding: '4px 16px' }}>
            {prs.map((p) => (
              <button key={p.key} className="pr" style={{ width: '100%' }} onClick={() => openRun(p.runId)}>
                <span className="row" style={{ gap: 10 }}><Icon name="trophy" size={18} color="var(--friend)" />{p.label}</span>
                <span className="num" style={{ fontWeight: 650 }}>{fmtDuration(p.sec)} <span className="muted" style={{ fontWeight: 500, fontSize: 13 }}>{fmtPace(p.m / p.sec, u)}{paceLabel(u)}</span></span>
              </button>
            ))}
          </div>
        ) : <div className="card muted" style={{ fontSize: 14.5 }}>Run 1 km to set your first best effort. Bests are found anywhere inside a run, not just from the start.</div>}
      </div>

      {settings && <SettingsSheet onClose={() => setSettingsOpen(false)} total={total} />}
      {peek && (
        <Sheet title="" onClose={() => setPeek(null)}>
          <div className="sheet-hero">
            <Sticker def={peek.def} earned={peek.earned} size={120} className={peek.earned ? 'pop-in' : ''} />
            <h3>{peek.def.name}</h3>
            <p className="muted small">{peek.def.how}</p>
            {peek.earned ? <span className="badge ok"><Icon name="check" size={13} stroke={3} /> Collected</span>
              : peek.def.need > 1 ? (
                <div className="progress"><div className="bar"><i style={{ width: `${(peek.have / peek.def.need) * 100}%` }} /></div><span className="num">{peek.have} / {peek.def.need}</span></div>
              ) : <span className="badge">Not yet</span>}
          </div>
          <button className="btn block" onClick={() => setPeek(null)}>Close</button>
        </Sheet>
      )}
    </div>
  );
}

function SettingsSheet({ onClose, total }: { onClose: () => void; total: number }) {
  const st = useSettings();
  const { runs } = useData();
  const u = st.units;
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => setSettings({ [k]: v } as Partial<Settings>);
  const exportData = () => {
    const blob = new Blob([JSON.stringify({ runs: getData().runs, challenges: getData().challenges }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `chase-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };
  return (
    <Sheet title="Settings" onClose={onClose}>
      <div className="section">
        <h2>Profile</h2>
        <div className="list">
          <div className="setting"><div className="grow">Name<div className="s">Shown on challenges you send</div></div>
            <input className="input sm" style={{ maxWidth: 150 }} value={st.name} placeholder="Your name" onChange={(e) => setSettings({ name: e.target.value.slice(0, 30) })} /></div>
          <div className="setting"><div className="grow">Look</div><div style={{ width: 200 }}><Seg value={st.theme} options={[{ v: 'auto', label: 'Auto' }, { v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }]} onChange={set('theme')} /></div></div>
          <div className="setting"><div className="grow">Units</div><div style={{ width: 150 }}><Seg value={st.units} options={[{ v: 'mi', label: 'Miles' }, { v: 'km', label: 'Km' }]} onChange={set('units')} /></div></div>
          <div className="setting"><div className="grow">Weekly goal</div>
            <select value={Math.round(st.weeklyGoal / unitLen(u))} onChange={(e) => setSettings({ weeklyGoal: Number(e.target.value) * unitLen(u) })}>
              {[5, 10, 15, 20, 25, 30, 40, 50, 60, 80].map((n) => <option key={n} value={n}>{n} {u}</option>)}
            </select></div>
          <div className="setting"><div className="grow">Weight<div className="s">For calorie estimates</div></div>
            <select value={st.weightKg} onChange={(e) => setSettings({ weightKg: Number(e.target.value) })}>
              {Array.from({ length: 31 }, (_, i) => 40 + i * 3).map((kg) => <option key={kg} value={kg}>{u === 'mi' ? `${Math.round(kg * 2.2046)} lb` : `${kg} kg`}</option>)}
            </select></div>
        </div>
      </div>

      <div className="section">
        <h2>During a run</h2>
        <div className="list">
          <Row t="Voice cues" s="Splits, passes and zombie calls — plays over your music" on={st.voice} set={set('voice')} />
          <Row t="Announce splits" s={`Every ${u === 'mi' ? 'mile' : 'kilometer'}`} on={st.splitCues} set={set('splitCues')} />
          <Row t="Sounds" on={st.sound} set={set('sound')} />
          <Row t="Vibration" on={st.haptics} set={set('haptics')} />
          <Row t="Auto-pause" s="Pause when you stop moving" on={st.autoPause} set={set('autoPause')} />
          <Row t="Keep screen on" s={isNative() ? 'Not needed — tracking works with the screen off' : 'Needed for GPS in the browser'} on={st.keepAwake} set={set('keepAwake')} />
          <Row t="3-2-1 countdown" on={st.countdown} set={set('countdown')} />
          <div className="setting"><div className="grow">Zombie warm-up<div className="s">Optional quiet start. None = they can strike right away</div></div>
            <select value={st.warmup} onChange={(e) => setSettings({ warmup: Number(e.target.value) })}>
              {[0, 120, 300, 600, 900].map((s) => <option key={s} value={s}>{s ? `${s / 60} min` : 'None'}</option>)}
            </select></div>
        </div>
      </div>

      <div className="section">
        <h2>Demo &amp; data</h2>
        <div className="list">
          <Row t="Demo mode" s="A simulated runner, for trying every mode indoors. Its runs stay separate from your real ones." on={st.simulate} set={set('simulate')} />
          {st.simulate && <div className="setting"><div className="grow">Demo runner pace</div>
            <select value={st.simPace} onChange={(e) => setSettings({ simPace: Number(e.target.value) })}>
              {[2.2, 2.5, 2.7, 2.9, 3.1, 3.4, 3.8, 4.3].map((v) => <option key={v} value={v}>{fmtPace(v, u)}{paceLabel(u)}</option>)}
            </select></div>}
          <button className="setting" style={{ width: '100%', textAlign: 'left' }} onClick={exportData}><div className="grow">Export my data<div className="s">All runs as JSON</div></div><Icon name="share" size={18} color="var(--dim)" /></button>
        </div>
        <p className="dim" style={{ fontSize: 12.5, textAlign: 'center' }}>Everything stays on this device. {runs.length} runs · {fmtDuration(runs.reduce((s, r) => s + r.movingTime, 0), true)} total · {(total / MILE).toFixed(0)} mi</p>
      </div>
    </Sheet>
  );
}

function Row({ t, s, on, set }: { t: string; s?: string; on: boolean; set: (v: boolean) => void }) {
  return <div className="setting"><div className="grow">{t}{s && <div className="s">{s}</div>}</div><Toggle on={on} onChange={set} label={t} /></div>;
}
