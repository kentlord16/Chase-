import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { RoutePoint, Series } from '../core/types';

const P: Record<string, ReactNode> = {
  run: <path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12z" />,
  chase: <><path d="m6 6 6 6-6 6" /><path d="m13 6 6 6-6 6" /></>,
  activity: <path d="M3 12h4l2.5-6 5 12 2.5-6h4" />,
  you: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
  ghost: <><path d="M5 21V11a7 7 0 0 1 14 0v10l-2.3-1.6L14.3 21 12 19.4 9.7 21l-2.4-1.6z" /><circle cx="9.5" cy="11" r=".6" fill="currentColor" /><circle cx="14.5" cy="11" r=".6" fill="currentColor" /></>,
  zombie: <><path d="M12 3a7 7 0 0 0-7 7v3.5l2 2V19h10v-3.5l2-2V10a7 7 0 0 0-7-7z" /><path d="M9 19v2m3-2v2m3-2v2" /><circle cx="9" cy="11" r="1.4" fill="currentColor" /><circle cx="15" cy="11" r="1.4" fill="currentColor" /></>,
  pack: <><circle cx="7" cy="9" r="2.6" /><circle cx="17" cy="9" r="2.6" /><circle cx="12" cy="7" r="2.6" /><path d="M2.5 19c.8-2.8 2.5-4.2 4.5-4.2M21.5 19c-.8-2.8-2.5-4.2-4.5-4.2M7 20c.8-3.5 2.6-5.3 5-5.3s4.2 1.8 5 5.3" /></>,
  pace: <><circle cx="12" cy="13" r="8" /><path d="M12 13l3.5-3.5M10 2h4" /></>,
  friend: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5" /><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.8c1.5.8 2.5 2.6 3 5.2" /></>,
  none: <><circle cx="12" cy="12" r="8.5" /><path d="M8 12h8" /></>,
  play: <path d="M7 4.5v15l13-7.5z" fill="currentColor" stroke="none" />,
  pause: <><rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" /><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none" /></>,
  stop: <rect x="5.5" y="5.5" width="13" height="13" rx="2.5" fill="currentColor" stroke="none" />,
  lock: <><rect x="5" y="10.5" width="14" height="10" rx="2.5" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" /></>,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  chev: <path d="m9 5 7 7-7 7" />,
  share: <><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" /><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  flag: <><path d="M5 21V4" /><path d="M5 4h12l-2 4 2 4H5" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3m0 14v3M2 12h3m14 0h3M4.9 4.9 7 7m10 10 2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1" /></>,
  gps: <><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="8" /><path d="M12 1v3m0 16v3M1 12h3m16 0h3" /></>,
  trophy: <><path d="M8 4h8v5a4 4 0 0 1-8 0z" /><path d="M8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4m-4 4h8m-6.5 0 .5-4h4l.5 4" /></>,
  shield: <><path d="M12 3 5 6v6c0 4.2 2.9 7.4 7 9 4.1-1.6 7-4.8 7-9V6z" /><path d="m9 12 2.2 2.2L15.2 10" /></>,
  hazard: <><path d="M12 3.5 21.5 20h-19z" /><path d="M12 10v4.5M12 17.2v.1" /></>,
  skull: <><path d="M12 3a7.5 7.5 0 0 0-4.5 13.5V20h9v-3.5A7.5 7.5 0 0 0 12 3z" /><circle cx="9.2" cy="11.5" r="1.3" fill="currentColor" /><circle cx="14.8" cy="11.5" r="1.3" fill="currentColor" /><path d="M10.5 20v-2m3 2v-2" /></>,
  target: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r=".8" fill="currentColor" /></>,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2.5m0 15V22M2 12h2.5m15 0H22M4.9 4.9l1.8 1.8m10.6 10.6 1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></>,
  moon: <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" />,
  image: <><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><circle cx="9" cy="10" r="1.6" /><path d="m4.5 17 5-4.5 3.5 3 2.5-2 4 3.5" /></>,
  pencil: <path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5zM14.5 6l3 3" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  flame: <path d="M12 21c-4 0-6.5-2.7-6.5-6.2 0-3.6 3-5.4 3.5-9.3 2.5 1.6 3.8 3.6 4 5.6 1-1 1.5-2.2 1.6-3.6 2.4 2 3.9 4.6 3.9 7.3 0 3.5-2.5 6.2-6.5 6.2z" />,
};

export function Icon({ name, size = 22, color, stroke = 2 }: { name: string; size?: number; color?: string; stroke?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" style={color ? { color } : undefined} aria-hidden>
      {P[name]}
    </svg>
  );
}

export function Seg<T extends string | number>({ value, options, onChange, className = '' }: {
  value: T; options: { v: T; label: ReactNode }[]; onChange: (v: T) => void; className?: string;
}) {
  return (
    <div className={`seg ${className}`} role="radiogroup">
      {options.map((o) => (
        <button key={String(o.v)} role="radio" aria-checked={o.v === value} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button className={`toggle ${on ? 'on' : ''}`} role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} />;
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label={title || 'Dialog'} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        {title && <div className="sheet-head"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" size={18} /></button></div>}
        {children}
      </div>
    </div>
  );
}

/** Progress ring. */
export function Ring({ value, size = 64, stroke = 7, color = 'var(--ink-accent)', track = 'var(--card2)', children }: { value: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  return (
    <div style={{ position: 'relative', width: size, height: size, flex: 'none' }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset .9s linear' }} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>{children}</div>
    </div>
  );
}

function project(route: RoutePoint[], w: number, h: number, pad: number) {
  let minLat = Infinity, maxLat = -Infinity, minLon = Infinity, maxLon = -Infinity;
  for (const [la, lo] of route) { minLat = Math.min(minLat, la); maxLat = Math.max(maxLat, la); minLon = Math.min(minLon, lo); maxLon = Math.max(maxLon, lo); }
  const k = Math.cos(((minLat + maxLat) / 2) * Math.PI / 180);
  const sx = (maxLon - minLon) * k || 1e-6, sy = maxLat - minLat || 1e-6;
  const scale = Math.min((w - 2 * pad) / sx, (h - 2 * pad) / sy);
  const ox = (w - sx * scale) / 2, oy = (h - sy * scale) / 2;
  return (la: number, lo: number): [number, number] => [ox + (lo - minLon) * k * scale, h - (oy + (la - minLat) * scale)];
}

/** The route as a clean line — no map tiles, no network, no clutter. */
export function RouteMap({ route, className = 'route', w = 320, h = 200, pad = 18, stroke = 3.5 }: { route: RoutePoint[]; className?: string; w?: number; h?: number; pad?: number; stroke?: number }) {
  if (route.length < 2) return <svg className={className} viewBox={`0 0 ${w} ${h}`}><text x={w / 2} y={h / 2} textAnchor="middle" fill="var(--dim)" fontSize="13">No route recorded</text></svg>;
  const pt = project(route, w, h, pad);
  const d = route.map(([la, lo], i) => { const [x, y] = pt(la, lo); return `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`; }).join('');
  const [sx, sy] = pt(route[0][0], route[0][1]);
  const [ex, ey] = pt(route[route.length - 1][0], route[route.length - 1][1]);
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid meet">
      <path d={d} fill="none" stroke="var(--ink-accent)" strokeOpacity=".22" strokeWidth={stroke * 3} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="var(--ink-accent)" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
      {stroke > 2 && <><circle cx={sx} cy={sy} r={5} fill="var(--good)" stroke="var(--bg2)" strokeWidth={2} /><circle cx={ex} cy={ey} r={5} fill="var(--text)" stroke="var(--bg2)" strokeWidth={2} /></>}
    </svg>
  );
}

/** Area chart over moving time. `values` are [x, y] pairs. */
export function AreaChart({ values, color = 'var(--ink-accent)', invert = false, height = 120, zero = false }: { values: [number, number][]; color?: string; invert?: boolean; height?: number; zero?: boolean }) {
  const w = 320, h = height;
  if (values.length < 2) return null;
  const xs = values.map((v) => v[0]), ys = values.map((v) => v[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (zero) { const m = Math.max(Math.abs(y0), Math.abs(y1), 1); y0 = -m; y1 = m; }
  if (y1 - y0 < 1e-6) { y0 -= 1; y1 += 1; }
  const X = (x: number) => ((x - x0) / (x1 - x0 || 1)) * w;
  const Y = (y: number) => { const t = (y - y0) / (y1 - y0); return 6 + (invert ? t : 1 - t) * (h - 12); };
  const line = values.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join('');
  const base = zero ? Y(0) : h;
  const id = `g${Math.random().toString(36).slice(2, 8)}`;
  return (
    <svg className="chart" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ height }}>
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".35" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      {zero && <line x1="0" x2={w} y1={base} y2={base} stroke="var(--line)" strokeDasharray="3 4" />}
      <path d={`${line}L${w},${base}L0,${base}Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** Smoothed speed over time from a series (for pace charts). */
export function speedCurve(series: Series, window = 40): [number, number][] {
  const out: [number, number][] = [];
  let j = 0;
  const step = Math.max(1, Math.floor(series.length / 160));
  for (let i = 0; i < series.length; i += step) {
    const [t, d] = series[i];
    while (j < i && t - series[j][0] > window) j++;
    const dt = t - series[j][0];
    if (dt >= 8) out.push([t, (d - series[j][1]) / dt]);
  }
  // Light moving average on top so GPS wobble doesn't read as pace changes.
  return out.map(([t], i) => {
    const w = out.slice(Math.max(0, i - 3), i + 4);
    return [t, w.reduce((s, p) => s + p[1], 0) / w.length] as [number, number];
  });
}

/** In-app confirm (no browser dialogs). */
export function Confirm({ title, body, yes, danger, onYes, onClose, art }: { title: string; body?: ReactNode; yes: string; danger?: boolean; onYes: () => void; onClose: () => void; art?: ReactNode }) {
  return (
    <Sheet title="" onClose={onClose}>
      <div className="sheet-hero">
        {art}
        <h3>{title}</h3>
        {body && <p className="muted small">{body}</p>}
      </div>
      <button className={`btn block ${danger ? '' : 'primary'}`} style={danger ? { background: 'var(--bad)', color: '#fff', border: 0 } : undefined} onClick={() => { onYes(); onClose(); }}>{yes}</button>
      <button className="btn block ghost" onClick={onClose}>Cancel</button>
    </Sheet>
  );
}

/** Counts a number up from 0 once, for summary stats. Respects reduced motion. */
export function useCountUp(target: number, ms = 700): number {
  const [v, setV] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? target : 0));
  const done = useRef(false);
  useEffect(() => {
    if (done.current || matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(target); return; }
    done.current = true;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      setV(target * (1 - Math.pow(1 - k, 3)));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}
