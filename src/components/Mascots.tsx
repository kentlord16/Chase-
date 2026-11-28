/**
 * The cast. Small hand-built SVGs so they stay crisp at any size and can be animated with CSS.
 *  - Boo, your ghost (lavender)
 *  - Zed & friends, the zombies — they don't want brains, they want hugs (mint)
 *  - Pace Bunny, the pacer (pink)
 *  - Blobs: you, your friends and the Pack (each their own colour)
 */
const INK = '#2b2340';
const BLUSH = '#ff9fb8';

type Size = { size?: number; className?: string };

export type GhostMood = 'happy' | 'wink' | 'sad';
export function Ghost({ size = 48, mood = 'happy', className = '' }: Size & { mood?: GhostMood }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <path d="M13 31C13 17 21.5 8 32 8s19 9 19 23v21c0 3-2.2 4-4.6 2.4l-2.6-1.8c-1.8-1.2-3.4-1.2-5.2 0l-2.2 1.6c-2 1.5-4.8 1.5-6.8 0l-2.2-1.6c-1.8-1.2-3.4-1.2-5.2 0l-2.6 1.8C15.2 56 13 55 13 52z"
        fill="#f5f1ff" stroke="#8f7cff" strokeWidth="2.6" strokeLinejoin="round" />
      <path d="M19 20c2-5 6-8 10-8.6" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".9" />
      {mood === 'wink'
        ? <path d="M21.5 29.5q3.5-3.5 7 0" stroke={INK} strokeWidth="2.6" strokeLinecap="round" fill="none" />
        : <><ellipse cx="25" cy="29" rx="3.6" ry="4.6" fill={INK} /><circle cx="26.3" cy="27.3" r="1.3" fill="#fff" /></>}
      <ellipse cx="39" cy="29" rx="3.6" ry="4.6" fill={INK} /><circle cx="40.3" cy="27.3" r="1.3" fill="#fff" />
      <ellipse cx="20" cy="37" rx="3.4" ry="2" fill={BLUSH} opacity=".75" />
      <ellipse cx="44" cy="37" rx="3.4" ry="2" fill={BLUSH} opacity=".75" />
      {mood === 'sad'
        ? <><path d="M28.5 40q3.5-3 7 0" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" /><path d="M42 34.5q1.6 2.6 0 3.6-1.6-1 0-3.6z" fill="#7cc4ff" /></>
        : <path d="M28.5 37.5q3.5 3.6 7 0" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />}
    </svg>
  );
}

export type ZombieMood = 'chase' | 'sad' | 'love';
export function Zombie({ size = 48, mood = 'chase', className = '' }: Size & { mood?: ZombieMood }) {
  const arms = mood === 'sad'
    ? <><rect x="15" y="44" width="7" height="13" rx="3.5" fill="#6fd39c" stroke="#36a26e" strokeWidth="2.2" /><rect x="42" y="44" width="7" height="13" rx="3.5" fill="#6fd39c" stroke="#36a26e" strokeWidth="2.2" /></>
    : <><rect x="38" y="33" width="22" height="7.5" rx="3.75" fill="#6fd39c" stroke="#36a26e" strokeWidth="2.2" /><rect x="36" y="42" width="22" height="7.5" rx="3.75" fill="#6fd39c" stroke="#36a26e" strokeWidth="2.2" /></>;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      {mood !== 'sad' && arms}
      <ellipse cx="29" cy="35" rx="20" ry="19" fill="#9be8bb" stroke="#36a26e" strokeWidth="2.6" />
      <path d="M25 16.5q1-6 5.5-2.5 1.5-5 6 .5" stroke="#36a26e" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M31 21l6 2.2M33 20l-.8 2.6M36 21.2l-.8 2.6" stroke="#36a26e" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="12" y="25" width="11" height="4.6" rx="2" fill="#fff3d9" transform="rotate(-28 17 27)" />
      {mood === 'love' ? (
        <>
          <path d="M20 30.5c0-2.4 3.2-2.8 3.6-.6.4-2.2 3.6-1.8 3.6.6 0 2.4-3.6 4.4-3.6 4.4s-3.6-2-3.6-4.4z" fill="#ff5f8a" />
          <path d="M32 30c0-2.4 3.2-2.8 3.6-.6.4-2.2 3.6-1.8 3.6.6 0 2.4-3.6 4.4-3.6 4.4S32 32.4 32 30z" fill="#ff5f8a" />
        </>
      ) : (
        <>
          <circle cx="23" cy="32" r="4.4" fill="#fff" /><circle cx="24" cy="32.6" r="2.2" fill={INK} />
          <circle cx="36" cy="31" r="5" fill="#fff" /><circle cx="37" cy="32" r="2.4" fill={INK} />
          {mood === 'sad' && <path d="M31 25.5l9 1.6M18 27.4l8-1" stroke="#36a26e" strokeWidth="2" strokeLinecap="round" />}
        </>
      )}
      <ellipse cx="17" cy="40" rx="3" ry="1.8" fill={BLUSH} opacity=".7" />
      <ellipse cx="41" cy="40" rx="3" ry="1.8" fill={BLUSH} opacity=".7" />
      {mood === 'chase' && <ellipse cx="29.5" cy="43" rx="2.6" ry="3.2" fill={INK} />}
      {mood === 'sad' && <path d="M26 45q3.5-3 7 0" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />}
      {mood === 'love' && <path d="M25.5 42q4 4 8 0" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />}
      {mood === 'sad' && arms}
    </svg>
  );
}

export function Bunny({ size = 48, className = '' }: Size) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <ellipse cx="24" cy="15" rx="5.5" ry="12" fill="#fff" stroke="#ff7eb3" strokeWidth="2.4" transform="rotate(-10 24 15)" />
      <ellipse cx="24" cy="16" rx="2.2" ry="7" fill="#ffc2da" transform="rotate(-10 24 16)" />
      <ellipse cx="40" cy="15" rx="5.5" ry="12" fill="#fff" stroke="#ff7eb3" strokeWidth="2.4" transform="rotate(10 40 15)" />
      <ellipse cx="40" cy="16" rx="2.2" ry="7" fill="#ffc2da" transform="rotate(10 40 16)" />
      <circle cx="32" cy="38" r="18" fill="#fff" stroke="#ff7eb3" strokeWidth="2.6" />
      <path d="M15 31.5q17-7 34 0v5q-17-6.5-34 0z" fill="#ff7eb3" />
      <circle cx="25.5" cy="40" r="2.6" fill={INK} /><circle cx="38.5" cy="40" r="2.6" fill={INK} />
      <circle cx="26.3" cy="39.2" r=".9" fill="#fff" /><circle cx="39.3" cy="39.2" r=".9" fill="#fff" />
      <path d="M30.3 44.6h3.4L32 46.6z" fill="#ff7eb3" />
      <path d="M28.5 48q1.8 1.6 3.5 0 1.7 1.6 3.5 0" stroke={INK} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <ellipse cx="21" cy="46" rx="3" ry="1.8" fill={BLUSH} opacity=".75" />
      <ellipse cx="43" cy="46" rx="3" ry="1.8" fill={BLUSH} opacity=".75" />
    </svg>
  );
}

export type Ears = 'none' | 'cat' | 'bear' | 'sprout';
export function Blob({ size = 48, color = '#ff6f61', ears = 'none', band = true, feet = false, letter, className = '' }: Size & { color?: string; ears?: Ears; band?: boolean; feet?: boolean; letter?: string }) {
  const dk = `color-mix(in srgb, ${color} 72%, #2b2340)`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      {feet && <g className="feet"><ellipse className="f1" cx="24" cy="56" rx="6" ry="3.6" fill="#fff" stroke={dk} strokeWidth="2" /><ellipse className="f2" cx="40" cy="56" rx="6" ry="3.6" fill="#fff" stroke={dk} strokeWidth="2" /></g>}
      {ears === 'cat' && <><path d="M15 22l2-13 10 7z" fill={color} stroke={dk} strokeWidth="2.2" strokeLinejoin="round" /><path d="M49 22l-2-13-10 7z" fill={color} stroke={dk} strokeWidth="2.2" strokeLinejoin="round" /></>}
      {ears === 'bear' && <><circle cx="17" cy="16" r="6" fill={color} stroke={dk} strokeWidth="2.2" /><circle cx="47" cy="16" r="6" fill={color} stroke={dk} strokeWidth="2.2" /></>}
      {ears === 'sprout' && <path d="M32 11c0-5 3-7 7-7-0 4-3 7-7 7zm0 0c0-4-2.5-6-6-6 0 3.5 2.5 6 6 6z" fill="#52c78a" stroke="#36a26e" strokeWidth="1.6" />}
      <path d="M32 10c14 0 22 8 22 22s-8 22-22 22-22-8-22-22 8-22 22-22z" fill={color} stroke={dk} strokeWidth="2.6" />
      <path d="M19 22c2-4.5 6-7.5 11-8" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".55" />
      {band && <><path d="M10.6 26q21.4-8 42.8 0v5.4q-21.4-7.6-42.8 0z" fill="#fff" opacity=".95" /><path d="M10.8 28.6q21.2-7.8 42.4 0" stroke={dk} strokeWidth="1.4" fill="none" opacity=".35" /></>}
      {letter ? (
        <text x="32" y="44" textAnchor="middle" fontSize="17" fontWeight="900" fill="#fff" fontFamily="Nunito Variable, Nunito, sans-serif">{letter}</text>
      ) : (
        <>
          <circle cx="25" cy="37" r="2.9" fill={INK} /><circle cx="39" cy="37" r="2.9" fill={INK} />
          <circle cx="25.9" cy="36" r="1" fill="#fff" /><circle cx="39.9" cy="36" r="1" fill="#fff" />
          <path d="M28.5 42.5q3.5 3.4 7 0" stroke={INK} strokeWidth="2.3" strokeLinecap="round" fill="none" />
          <ellipse cx="20" cy="42" rx="3" ry="1.8" fill={BLUSH} opacity=".8" />
          <ellipse cx="44" cy="42" rx="3" ry="1.8" fill={BLUSH} opacity=".8" />
        </>
      )}
    </svg>
  );
}

/** You: a coral blob in a headband, little sneakers optional. */
export const You = (p: Size & { feet?: boolean }) => <Blob color="#ff6f61" feet={p.feet} {...p} />;

/** The Pack — five cute rivals, each with a look. Indexes match lib/chase PACK. */
export const PACK_LOOKS: { color: string; ears: Ears }[] = [
  { color: '#3fb5f0', ears: 'cat' },
  { color: '#ffb340', ears: 'bear' },
  { color: '#8f7cff', ears: 'sprout' },
  { color: '#ff7eb3', ears: 'cat' },
  { color: '#52c78a', ears: 'bear' },
];

/** Whoever is chasing, drawn the right way. */
export function RivalFace({ kind, idx = 0, name = '', size = 32, className = '' }: { kind: string; idx?: number; name?: string; size?: number; className?: string }) {
  if (kind === 'self') return <Ghost size={size} className={`bob ${className}`} />;
  if (kind === 'pace') return <Bunny size={size} className={`hop ${className}`} />;
  if (kind === 'friend') return <Blob size={size} color="#ffb340" letter={(name[0] ?? '?').toUpperCase()} className={className} />;
  const l = PACK_LOOKS[idx % PACK_LOOKS.length];
  return <Blob size={size} color={l.color} ears={l.ears} className={className} />;
}

/** Tiny face for toasts and badges. */
export function Face({ face, size = 28 }: { face: string; size?: number }) {
  switch (face) {
    case 'ghost': return <Ghost size={size} />;
    case 'ghost-sad': return <Ghost size={size} mood="sad" />;
    case 'zombie': return <Zombie size={size} />;
    case 'zombie-sad': return <Zombie size={size} mood="sad" />;
    case 'zombie-love': return <Zombie size={size} mood="love" />;
    case 'bunny': return <Bunny size={size} />;
    case 'friend': return <Blob size={size} color="#ffb340" />;
    default:
      if (face.startsWith('bot')) return <Blob size={size} {...PACK_LOOKS[Number(face.slice(3)) % PACK_LOOKS.length]} />;
      return <You size={size} />;
  }
}
