// Deterministic seeded RNG (mulberry32) so Assessment scenarios are reproducible.
export function makeRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range(min, max) { return min + (max - min) * next(); },
    int(min, max) { return Math.floor(this.range(min, max + 1)); },
    // Box-Muller normal
    normal(mean = 0, sd = 1) {
      const u = Math.max(next(), 1e-12);
      const v = next();
      return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    },
    // multiplicative noise around 1, sd expressed as fraction
    noise(sd) { return Math.max(0.05, 1 + this.normal(0, sd)); },
    chance(p) { return next() < p; },
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
  };
}

export function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
// Saturating response: returns effective units given raw input and a pool cap.
export const saturate = (raw, pool) => (pool <= 0 ? 0 : pool * (1 - Math.exp(-raw / pool)));
