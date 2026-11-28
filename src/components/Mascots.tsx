/**
 * The cast, drawn as flat stickers: bold black outline, white sticker edge, flat fills.
 *  - Boo, your ghost (purple)
 *  - The zombies (green)
 *  - Pace Bunny, in shades (white/pink)
 *  - Blobs: you (yellow), friends and the Pack
 */
const INK = '#0a0a0a';
const OUT = 3.4; // outline weight (in a 64 box)
const EDGE = 9; // white sticker edge, drawn under the outline

type Size = { size?: number; className?: string };

/** Draws `d` twice: a fat white sticker edge, then the inked shape on top. */
const Sticker = ({ d, fill }: { d: string; fill: string }) => (
  <>
    <path d={d} fill="#fff" stroke="#fff" strokeWidth={EDGE} strokeLinejoin="round" />
    <path d={d} fill={fill} stroke={INK} strokeWidth={OUT} strokeLinejoin="round" />
  </>
);

const GHOST = 'M14 31C14 18 22 9 32 9s18 9 18 22v21.5c0 2.2-1.9 3-3.6 1.8l-3-2.2c-1.4-1-2.8-1-4.2 0l-2.8 2c-1.5 1.1-3.3 1.1-4.8 0l-2.8-2c-1.4-1-2.8-1-4.2 0l-3 2.2c-1.7 1.2-3.6.4-3.6-1.8z';
export type GhostMood = 'happy' | 'wink' | 'sad';
export function Ghost({ size = 48, mood = 'happy', className = '' }: Size & { mood?: GhostMood }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <Sticker d={GHOST} fill="#a78bfa" />
      {mood === 'sad' ? (
        <><path d="M21 28h8M35 28h8" stroke={INK} strokeWidth="3.4" strokeLinecap="round" /><path d="M27 39h10" stroke={INK} strokeWidth="3.2" strokeLinecap="round" /></>
      ) : (
        <>
          {mood === 'wink' ? <path d="M21 28.5h8" stroke={INK} strokeWidth="3.4" strokeLinecap="round" /> : <rect x="22" y="23" width="6" height="9" rx="3" fill={INK} />}
          <rect x="36" y="23" width="6" height="9" rx="3" fill={INK} />
          <path d="M26 37.5q6 4.5 12-1.5" stroke={INK} strokeWidth="3.2" strokeLinecap="round" fill="none" />
        </>
      )}
    </svg>
  );
}

const HEAD = 'M29 15c11.6 0 20 8.4 20 19.5S40.6 54 29 54 9 45.6 9 34.5 17.4 15 29 15z';
export type ZombieMood = 'chase' | 'sad' | 'love';
/** `love` is the "gotcha" face (you got caught). */
export function Zombie({ size = 48, mood = 'chase', className = '' }: Size & { mood?: ZombieMood }) {
  const armsOut = mood !== 'sad';
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      {armsOut && <><Sticker d="M38 31h19a4 4 0 0 1 0 8H38z" fill="#5fcf5f" /><Sticker d="M36 41h19a4 4 0 0 1 0 8H36z" fill="#5fcf5f" /></>}
      <Sticker d={HEAD} fill="#7ee07e" />
      <path d="M24 15.5l3-6 3 5 3-5.5 2 7" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {/* stitched X eye + one round eye */}
      <path d="M17.5 28l7 7M24.5 28l-7 7" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="36" cy="31" r={mood === 'sad' ? 3 : 4} fill={INK} />
      {mood === 'chase' && <path d="M21 43l4-2 4 2 4-2 4 2" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />}
      {mood === 'sad' && <path d="M22 44.5h13" stroke={INK} strokeWidth="3.2" strokeLinecap="round" />}
      {mood === 'love' && <><path d="M20 41q8.5 8 17 0z" fill={INK} stroke={INK} strokeWidth="2.6" strokeLinejoin="round" /><path d="M26 45.2q2.5 3.6 5 0" fill="#ff5a7a" /></>}
      {!armsOut && <><Sticker d="M14 46h7v9a3.5 3.5 0 0 1-7 0z" fill="#5fcf5f" /><Sticker d="M37 46h7v9a3.5 3.5 0 0 1-7 0z" fill="#5fcf5f" /></>}
    </svg>
  );
}

export function Bunny({ size = 48, className = '' }: Size) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      <Sticker d="M20 24c-3-6-3.5-15 0-18 3.6-3 7.5 5 8 14z" fill="#fff" />
      <Sticker d="M44 24c3-6 3.5-15 0-18-3.6-3-7.5 5-8 14z" fill="#fff" />
      <path d="M21.5 19c-1.3-3.5-1.4-7.5 0-9.2 1.5 1.5 3 4.5 3.3 8.2zM42.5 19c1.3-3.5 1.4-7.5 0-9.2-1.5 1.5-3 4.5-3.3 8.2z" fill="#ff7eb6" />
      <Sticker d="M32 20c11 0 18 7.5 18 17s-7 17-18 17-18-7.5-18-17 7-17 18-17z" fill="#fff" />
      {/* shades */}
      <path d="M17 33h30" stroke={INK} strokeWidth="3" strokeLinecap="round" />
      <path d="M18.5 32.5h11.5v3a5 5 0 0 1-5 5h-1.5a5 5 0 0 1-5-5zM34 32.5h11.5v3a5 5 0 0 1-5 5H39a5 5 0 0 1-5-5z" fill={INK} />
      <path d="M21 34.5l3-1.6M36.5 34.5l3-1.6" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".7" />
      <path d="M29.5 44.5q2.5 2 5 0" stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export type Ears = 'none' | 'cat' | 'bear' | 'sprout';
const BLOB = 'M32 11c13.5 0 21 8 21 21s-7.5 21-21 21-21-8-21-21 7.5-21 21-21z';
export function Blob({ size = 48, color = '#ffe100', ears = 'none', band = true, feet = false, letter, className = '' }: Size & { color?: string; ears?: Ears; band?: boolean; feet?: boolean; letter?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={className} aria-hidden>
      {feet && <g className="feet"><g className="f1"><Sticker d="M17 53h13a3.5 3.5 0 0 1 0 7H17a3.5 3.5 0 0 1 0-7z" fill="#fff" /></g><g className="f2"><Sticker d="M34 53h13a3.5 3.5 0 0 1 0 7H34a3.5 3.5 0 0 1 0-7z" fill="#fff" /></g></g>}
      {ears === 'cat' && <><Sticker d="M14 24l1.5-13 10 7z" fill={color} /><Sticker d="M50 24l-1.5-13-10 7z" fill={color} /></>}
      {ears === 'bear' && <><Sticker d="M17 10a6 6 0 1 1 0 12 6 6 0 0 1 0-12z" fill={color} /><Sticker d="M47 10a6 6 0 1 1 0 12 6 6 0 0 1 0-12z" fill={color} /></>}
      {ears === 'sprout' && <Sticker d="M32 12c0-5 3-8 8-8 0 5-3 8-8 8zm0 0c0-4-3-6.5-7-6.5 0 4 3 6.5 7 6.5z" fill="#5fcf5f" />}
      <Sticker d={BLOB} fill={color} />
      {band && <path d="M11.6 27.5Q32 20 52.4 27.5v5.5Q32 25.6 11.6 33z" fill={INK} />}
      {letter ? (
        <text x="32" y="46" textAnchor="middle" fontSize="18" fontWeight="900" fill={INK} fontFamily="Figtree Variable, Figtree, sans-serif">{letter}</text>
      ) : (
        <>
          <rect x="23" y="36" width="5" height="7.5" rx="2.5" fill={INK} />
          <rect x="36" y="36" width="5" height="7.5" rx="2.5" fill={INK} />
          <path d="M28 47q4 3 8-.5" stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none" />
        </>
      )}
    </svg>
  );
}

/** You: a yellow blob in a black headband. */
export const You = (p: Size & { feet?: boolean }) => <Blob color="#ffe100" feet={p.feet} {...p} />;

/** The Pack. Indexes match lib/chase PACK. */
export const PACK_LOOKS: { color: string; ears: Ears }[] = [
  { color: '#ff4f6d', ears: 'cat' },
  { color: '#2fb8ff', ears: 'bear' },
  { color: '#ff9f1c', ears: 'sprout' },
  { color: '#c77dff', ears: 'cat' },
  { color: '#2ed3a5', ears: 'bear' },
];

const FRIEND = '#2fb8ff';

/** Whoever is chasing, drawn the right way. */
export function RivalFace({ kind, idx = 0, name = '', size = 32, className = '' }: { kind: string; idx?: number; name?: string; size?: number; className?: string }) {
  if (kind === 'self') return <Ghost size={size} className={className} />;
  if (kind === 'pace') return <Bunny size={size} className={className} />;
  if (kind === 'friend') return <Blob size={size} color={FRIEND} letter={(name[0] ?? '?').toUpperCase()} className={className} />;
  const l = PACK_LOOKS[idx % PACK_LOOKS.length];
  return <Blob size={size} color={l.color} ears={l.ears} className={className} />;
}

export const FriendBlob = ({ letter, size = 40, className = '' }: { letter?: string; size?: number; className?: string }) =>
  <Blob size={size} color={FRIEND} letter={letter} className={className} />;

/** Tiny face for toasts and badges. */
export function Face({ face, size = 28 }: { face: string; size?: number }) {
  switch (face) {
    case 'ghost': return <Ghost size={size} />;
    case 'ghost-sad': return <Ghost size={size} mood="sad" />;
    case 'zombie': return <Zombie size={size} />;
    case 'zombie-sad': return <Zombie size={size} mood="sad" />;
    case 'zombie-love': return <Zombie size={size} mood="love" />;
    case 'bunny': return <Bunny size={size} />;
    case 'friend': return <Blob size={size} color={FRIEND} />;
    default:
      if (face.startsWith('bot')) return <Blob size={size} {...PACK_LOOKS[Number(face.slice(3)) % PACK_LOOKS.length]} />;
      return <You size={size} />;
  }
}
