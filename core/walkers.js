// Springy creatures that evolve a way to move. Every gene is a byte, so a whole animal fits in a link.
import { rng } from './learner.js';
export { rng };
export const MAX = 5, PAIRS = [];
for (let a = 0; a < MAX; a++) for (let b = a + 1; b < MAX; b++) PAIRS.push([a, b]);
// genes: [joints, tempo, then x,y,grip per joint, then swing,phase per muscle]
export const GENES = 2 + MAX * 3 + PAIRS.length * 2;
export const SECONDS = 10, DT = 1 / 120;

// Math.sin may differ between browsers in the last digit; this one cannot.
const wave = t => { t -= Math.floor(t); const s = t < 0.5 ? 1 : -1, u = (t % 0.5) * 2; return s * 4 * u * (1 - u); };

export const randomGenes = r => Uint8Array.from({ length: GENES }, () => Math.floor(r() * 256));

export function body(g) {
  const n = 3 + g[0] % (MAX - 2), tempo = 0.5 + g[1] / 255 * 1.7, joints = [];
  for (let i = 0; i < n; i++) { const o = 2 + i * 3; joints.push({ x: g[o] / 255 * 1.5, y: g[o + 1] / 255 * 1.5 + 0.1, vx: 0, vy: 0, grip: g[o + 2] / 255 }); }
  const low = Math.min(...joints.map(j => j.y)), left = joints.reduce((s, j) => s + j.x, 0) / n;
  joints.forEach(j => { j.y -= low; j.x -= left; });
  const muscles = [];
  PAIRS.forEach(([a, b], i) => { if (b < n) { const o = 2 + MAX * 3 + i * 2, A = joints[a], B = joints[b];
    muscles.push({ a, b, rest: Math.max(0.3, Math.sqrt((A.x - B.x) ** 2 + (A.y - B.y) ** 2)), swing: g[o] / 255 * 0.42, phase: g[o + 1] / 255 }); } });
  return { joints, muscles, tempo, t: 0 };
}

export function tick(c) {
  const J = c.joints;
  for (const m of c.muscles) {
    const A = J[m.a], B = J[m.b], dx = B.x - A.x, dy = B.y - A.y, d = Math.sqrt(dx * dx + dy * dy) || 1e-6;
    const want = m.rest * (1 + m.swing * wave(c.t * c.tempo + m.phase));
    let f = (d - want) * 160 + ((B.vx - A.vx) * dx + (B.vy - A.vy) * dy) / d * 5;
    f = Math.max(-60, Math.min(60, f)) * DT / d;
    A.vx += f * dx; A.vy += f * dy; B.vx -= f * dx; B.vy -= f * dy;
  }
  for (const j of J) {
    j.vy -= 9.8 * DT; j.vx *= 0.9985; j.vy *= 0.9985;
    j.x += j.vx * DT; j.y += j.vy * DT;
    if (j.y <= 0) { j.y = 0; if (j.vy < 0) j.vy *= -0.1; j.vx *= 1 - 0.02 - j.grip * 0.45; }
  }
  c.t += DT;
}

export const where = c => c.joints.reduce((s, j) => s + j.x, 0) / c.joints.length;

/** Metres travelled to the right in ten seconds. */
export function distance(g) {
  const c = body(g);
  for (let i = 0; i < SECONDS / DT; i++) tick(c);
  const x = where(c);
  return Number.isFinite(x) ? x : -99;
}

export class Herd {
  constructor(seed = 1, size = 60) {
    this.r = rng(seed); this.size = size; this.gen = 0;
    this.all = Array.from({ length: size }, () => this.weigh(randomGenes(this.r))); this.sort();
    // The first ancestor is an ordinary animal from the first litter, not its best or worst.
    this.history = [{ gen: 0, ...this.all[size >> 1] }];
  }
  weigh(genes) { return { genes, score: distance(genes) }; }
  sort() { this.all.sort((a, b) => b.score - a.score); }
  get champion() { return this.all[0]; }
  breed() {
    const parents = this.all.slice(0, this.size * 0.3 | 0), pick = () => parents[Math.floor(this.r() ** 1.6 * parents.length)].genes;
    const next = this.all.slice(0, 3);
    while (next.length < this.size - 4) {
      const a = pick(), b = pick(), kid = a.map((v, i) => this.r() < 0.75 ? v : b[i]);
      for (let i = 0; i < GENES; i++) if (this.r() < 0.09) kid[i] = this.r() < 0.2 ? this.r() * 256 : Math.max(0, Math.min(255, kid[i] + (this.r() - 0.5) * 70));
      next.push(this.weigh(kid));
    }
    while (next.length < this.size) next.push(this.weigh(randomGenes(this.r)));
    this.all = next; this.sort(); this.gen++;
    this.history.push({ gen: this.gen, ...this.champion });
  }
}

const A = ['Wob', 'Flum', 'Bor', 'Snor', 'Twid', 'Gub', 'Plo', 'Squi', 'Dood', 'Mog', 'Fli', 'Bam'], B = ['ble', 'bo', 'kin', 'zle', 'nut', 'dle', 'pus', 'mo', 'gus', 'ster', 'wick', 'doo'];
export function nameOf(g) { let h = 7; for (const v of g) h = Math.imul(h ^ v, 16777619) >>> 0; return A[h % 12] + B[(h >>> 8) % 12]; }

export const toCode = g => btoa(String.fromCharCode(...g)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function fromCode(s) {
  if (typeof s !== 'string' || !/^[\w-]{10,120}$/.test(s)) return null;
  try { const g = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)); return g.length === GENES ? g : null; } catch { return null; }
}
