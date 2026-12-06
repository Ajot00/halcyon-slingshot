// Seeded RNG (mulberry32) — one deterministic stream per seed, so the same
// ?seed= builds the same Halcyon system every run.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A small RNG object with the helpers the world generator needs.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    // Uniform float in [min, max).
    range(min, max) { return min + next() * (max - min); },
    // Uniform integer in [min, max] inclusive.
    int(min, max) { return min + Math.floor(next() * (max - min + 1)); },
    // Pick one element of an array.
    pick(arr) { return arr[Math.floor(next() * arr.length)]; },
    // Angle in [0, 2 PI).
    angle() { return next() * Math.PI * 2; },
  };
}

// Parse ?seed= from the page URL; the fixed default keeps every fresh load
// on the same system, so scripted play is reproducible. Any integer works;
// it is folded into the 31-bit range mulberry32 expects.
export function seedFromLocation() {
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('seed');
    if (raw === null || raw === '') return 1337;
    const n = Number.parseInt(raw, 10);
    if (!Number.isFinite(n)) return 1337;
    return ((n % 2147483647) + 2147483647) % 2147483647;
  } catch (e) {
    return 1337;
  }
}
