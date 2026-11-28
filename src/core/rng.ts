/** Small seeded PRNG (mulberry32). Its state is one number, so it survives save/restore. */
export class Rng {
  constructor(public s: number) { this.s >>>= 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
}

export const between = (r: Rng, lo: number, hi: number) => lo + (hi - lo) * r.next();
