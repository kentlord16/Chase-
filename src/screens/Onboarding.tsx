import { useState } from 'react';
import { Blob, Bunny, Ghost, PACK_LOOKS, You, Zombie } from '../components/Mascots';
import { Seg } from '../components/ui';
import type { Units } from '../core/units';
import { setSettings, useSettings } from '../lib/settings';

export function Onboarding() {
  const st = useSettings();
  const [name, setName] = useState(st.name);
  const [units, setUnits] = useState<Units>(st.units);
  const feats = [
    { art: <Ghost size={44} className="bob" />, t: 'Race your ghost', s: 'Every PR becomes a ghost you can chase.' },
    { art: <Blob size={42} color="#2fb8ff" letter="♥" />, t: 'Chase your friends', s: 'Send a run as a link. They race your exact run.' },
    { art: <Zombie size={44} className="waddle" />, t: 'Outrun zombies', s: 'Random 15–60 s sprints. Speed up or get caught.' },
  ];
  return (
    <div className="onboard">
      <div className="parade" aria-hidden>
        <Zombie size={56} className="waddle" /><Ghost size={58} className="bob" /><You size={78} feet className="hop" /><Bunny size={56} className="hop" /><Blob size={50} {...PACK_LOOKS[0]} className="bob" />
      </div>
      <div>
        <div className="logo">chase<span>.</span></div>
        <p style={{ fontSize: 19, marginTop: 10, fontWeight: 800 }}>Run like someone’s chasing you.<br />Because they are.</p>
      </div>
      <div className="stack" style={{ gap: 14 }}>
        {feats.map((f) => (
          <div key={f.t} className="feat">
            <div style={{ width: 48, display: 'grid', placeItems: 'center' }}>{f.art}</div>
            <div><div style={{ fontWeight: 900 }}>{f.t}</div><div className="muted small">{f.s}</div></div>
          </div>
        ))}
      </div>
      <div className="stack" style={{ gap: 12 }}>
        <input className="input" placeholder="Your first name (optional)" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} />
        <Seg value={units} options={[{ v: 'mi', label: 'Miles' }, { v: 'km', label: 'Kilometers' }]} onChange={setUnits} />
        <button className="btn primary block" onClick={() => setSettings({ name: name.trim(), units, weeklyGoal: units === 'mi' ? 16093.44 : 20000, onboarded: true })}>Let’s go!</button>
      </div>
    </div>
  );
}
