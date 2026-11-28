import { useEffect, useState } from 'react';
import { buzz, tone } from '../lib/feedback';
import { You } from './Mascots';

export function Countdown({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const [n, setN] = useState(3);
  useEffect(() => {
    if (n === 0) { onDone(); return; }
    tone('tick');
    buzz();
    const t = setTimeout(() => setN(n - 1), 1000);
    return () => clearTimeout(t);
  }, [n, onDone]);
  return (
    <div className="count" onClick={onDone}>
      <You size={80} feet className="hop" />
      <div key={n} className="n num">{n || ''}</div>
      <div className="muted" style={{ fontWeight: 800 }}>{n === 1 ? 'Go go go!' : 'Get ready…'}</div>
      <div className="skip row" style={{ gap: 12 }}>
        <button className="btn ghost" onClick={(e) => { e.stopPropagation(); onCancel(); }}>Cancel</button>
        <button className="btn" onClick={(e) => { e.stopPropagation(); onDone(); }}>Start now</button>
      </div>
    </div>
  );
}
