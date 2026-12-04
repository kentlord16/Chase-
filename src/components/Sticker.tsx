import type { StickerDef } from '../lib/stickers';
import { Face } from './Mascots';
import { Icon } from './ui';

/** A scalloped "seal" outline: n bumps around a circle. */
function seal(n = 12, r = 27, bump = 3.2): string {
  const pts: string[] = [];
  const steps = n * 12;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rr = r + bump * Math.cos(a * n);
    pts.push(`${(32 + rr * Math.cos(a)).toFixed(2)},${(32 + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join('L')}Z`;
}
const SEAL = seal();

/** One collectible sticker. Locked ones are grey with the art hidden. */
export function Sticker({ def, earned = true, size = 72, className = '' }: { def: StickerDef; earned?: boolean; size?: number; className?: string }) {
  const art = def.art;
  const inner = size * 0.5;
  return (
    <span className={`sticker ${earned ? '' : 'locked'} ${className}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
        <path d={SEAL} fill="#fff" stroke="#fff" strokeWidth="7" strokeLinejoin="round" />
        <path d={SEAL} fill={earned ? def.color : 'var(--card2)'} stroke={earned ? '#0a0a0a' : 'var(--dim)'} strokeWidth={earned ? 3 : 2} strokeLinejoin="round" />
      </svg>
      <span className="art">
        {!earned ? <Icon name="lock" size={inner * 0.62} color="var(--dim)" stroke={2.4} />
          : 'face' in art ? <Face face={art.face} size={inner * 1.12} />
          : 'text' in art ? <span className="txt" style={{ fontSize: inner * (art.text.length > 2 ? 0.56 : 0.72) }}>{art.text}</span>
          : <Icon name={art.icon} size={inner * 0.86} color="#0a0a0a" stroke={2.6} />}
      </span>
    </span>
  );
}
