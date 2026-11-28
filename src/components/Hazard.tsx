/** Hazard graphics for zombie alerts: radiation trefoil, warning triangle, striped tape. */

/** Annular sector from angle a0 to a1 (degrees, 0 = up, clockwise). */
function blade(cx: number, cy: number, r0: number, r1: number, a0: number, a1: number) {
  const p = (r: number, a: number) => {
    const t = ((a - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(t)).toFixed(2)},${(cy + r * Math.sin(t)).toFixed(2)}`;
  };
  return `M${p(r0, a0)}L${p(r1, a0)}A${r1},${r1} 0 0 1 ${p(r1, a1)}L${p(r0, a1)}A${r0},${r0} 0 0 0 ${p(r0, a0)}Z`;
}

export function Trefoil({ size = 48, color = '#0a0a0a', className = '' }: { size?: number; color?: string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="5.5" fill={color} />
      {[0, 120, 240].map((a) => <path key={a} d={blade(32, 32, 9, 27, a - 30, a + 30)} fill={color} />)}
    </svg>
  );
}

/** Yellow warning triangle with a spinning trefoil inside. */
export function HazardSign({ size = 64, spin = 'slow', className = '' }: { size?: number; spin?: 'slow' | 'fast' | 'none'; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 92" className={className} aria-hidden>
      <path d="M50 6 96 86H4z" fill="#fff" stroke="#fff" strokeWidth="14" strokeLinejoin="round" />
      <path d="M50 6 96 86H4z" fill="#ffe100" stroke="#0a0a0a" strokeWidth="7" strokeLinejoin="round" />
      <g className={spin === 'none' ? '' : `spin-${spin}`} style={{ transformOrigin: '50px 60px', transformBox: 'view-box' }}>
        <svg x="28" y="38" width="44" height="44" viewBox="0 0 64 64">
          <circle cx="32" cy="32" r="5.5" fill="#0a0a0a" />
          {[0, 120, 240].map((a) => <path key={a} d={blade(32, 32, 9, 27, a - 30, a + 30)} fill="#0a0a0a" />)}
        </svg>
      </g>
    </svg>
  );
}

/** A strip of yellow/black caution tape (animated with CSS). */
export const Tape = ({ className = '' }: { className?: string }) => <div className={`tape ${className}`} aria-hidden />;
