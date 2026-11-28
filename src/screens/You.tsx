import { Blob as Critter, Ghost, PACK_LOOKS, You as YouBlob, Zombie } from '../components/Mascots';
import { Icon, Seg, Toggle } from '../components/ui';
import { isNative } from '../lib/location';
import { fmtDist, fmtDuration, fmtPace, MILE, paceLabel, unitLen } from '../core/units';
import { getData, useData } from '../lib/db';
import { setSettings, useSettings, type Settings } from '../lib/settings';
import { chaseRecord, personalRecords, weekStreak, weeklyTotals } from '../lib/stats';

export function You({ openRun }: { openRun: (id: string) => void }) {
  const st = useSettings();
  const { runs } = useData();
  const u = st.units;
  const total = runs.reduce((s, r) => s + r.distance, 0);
  const longest = runs.reduce((m, r) => Math.max(m, r.distance), 0);
  const weeks = weeklyTotals(runs, 12);
  const maxW = Math.max(st.weeklyGoal, ...weeks.map((w) => w.dist));
  const prs = personalRecords(runs);
  const rec = chaseRecord(runs);

  const exportData = () => {
    const blob = new Blob([JSON.stringify({ runs: getData().runs, challenges: getData().challenges }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `chase-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => setSettings({ [k]: v } as Partial<Settings>);

  return (
    <div className="page">
      <div className="row" style={{ gap: 14 }}>
        <YouBlob size={64} feet className="bob" />
        <div><h1>{st.name || 'You'}</h1><div className="muted small">{runs.length} run{runs.length === 1 ? '' : 's'} · {weekStreak(runs)}-week streak</div></div>
      </div>

      <div className="kpis">
        <div className="kpi"><div><div className="v num">{fmtDist(total, u, 0)}<span className="dim" style={{ fontSize: 15 }}> {u}</span></div><div className="l">All-time distance</div></div></div>
        <div className="kpi"><div><div className="v num">{fmtDist(longest, u, 1)}<span className="dim" style={{ fontSize: 15 }}> {u}</span></div><div className="l">Longest run</div></div></div>
        <div className="kpi"><Ghost size={34} /><div><div className="v num">{rec.ghostsBeat}</div><div className="l">Rivals beaten</div></div></div>
        <div className="kpi"><Critter size={34} {...PACK_LOOKS[2]} /><div><div className="v num">{rec.packWins}</div><div className="l">Pack wins</div></div></div>
      </div>
      {rec.escaped > 0 && <div className="card tight row small" style={{ gap: 10 }}><Zombie size={30} mood="sad" /><span><b>{rec.escaped}</b> zombie surges escaped, <b>{rec.caught}</b> hug{rec.caught === 1 ? '' : 's'} received.</span></div>}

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
          <div className="setting"><div className="grow">Zombie warm-up<div className="s">No surges before this</div></div>
            <select value={st.warmup} onChange={(e) => setSettings({ warmup: Number(e.target.value) })}>
              {[0, 120, 300, 600, 900].map((s) => <option key={s} value={s}>{s ? `${s / 60} min` : 'None'}</option>)}
            </select></div>
        </div>
      </div>

      <div className="section">
        <h2>Demo & data</h2>
        <div className="list">
          <Row t="Demo mode" s="Simulated GPS runner — try Chase from the couch" on={st.simulate} set={set('simulate')} />
          {st.simulate && <div className="setting"><div className="grow">Demo runner pace</div>
            <select value={st.simPace} onChange={(e) => setSettings({ simPace: Number(e.target.value) })}>
              {[2.2, 2.5, 2.7, 2.9, 3.1, 3.4, 3.8, 4.3].map((v) => <option key={v} value={v}>{fmtPace(v, u)}{paceLabel(u)}</option>)}
            </select></div>}
          <button className="setting" style={{ width: '100%', textAlign: 'left' }} onClick={exportData}><div className="grow">Export my data<div className="s">All runs as JSON</div></div><Icon name="share" size={18} color="var(--dim)" /></button>
        </div>
        <p className="dim" style={{ fontSize: 12.5, textAlign: 'center' }}>Everything stays on this device. {runs.length} runs · {fmtDuration(runs.reduce((s, r) => s + r.movingTime, 0), true)} total · {(total / MILE).toFixed(0)} mi</p>
      </div>
    </div>
  );
}

function Row({ t, s, on, set }: { t: string; s?: string; on: boolean; set: (v: boolean) => void }) {
  return <div className="setting"><div className="grow">{t}{s && <div className="s">{s}</div>}</div><Toggle on={on} onChange={set} label={t} /></div>;
}
