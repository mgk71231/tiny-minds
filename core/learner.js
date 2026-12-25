// Learns new symbols from a handful of 14x14 drawings, live in the browser. No dependencies.
export function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/** Rotate, scale, slant and shift one drawing a little, the way a hand would. */
export function wobble(x, rand, n = 14) {
  const u = a => (rand() * 2 - 1) * a, a = u(0.26), sx = 1 + u(0.18), sy = 1 + u(0.18), k = u(0.18), dx = u(1.3), dy = u(1.3);
  const c = (n - 1) / 2, cos = Math.cos(a), sin = Math.sin(a), out = new Float32Array(n * n);
  const at = (i, j) => i < 0 || j < 0 || i >= n || j >= n ? 0 : x[j * n + i];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const X = i - c - dx, Y = j - c - dy, px = (cos * X + sin * Y) * sx + k * Y + c, py = (-sin * X + cos * Y) * sy + c;
    const i0 = Math.floor(px), j0 = Math.floor(py), fx = px - i0, fy = py - j0;
    out[j * n + i] = (at(i0, j0) * (1 - fx) + at(i0 + 1, j0) * fx) * (1 - fy) + (at(i0, j0 + 1) * (1 - fx) + at(i0 + 1, j0 + 1) * fx) * fy;
  }
  return out;
}

export class Learner {
  constructor(classes, seed = 1, inputs = 196, h = 32) {
    this.rand = rng(seed); this.k = classes; this.n = inputs; this.h = h; this.t = 0;
    const g = s => () => (this.rand() + this.rand() + this.rand() - 1.5) * 2 * s;
    this.p = [Float32Array.from({ length: inputs * h }, g(0.1)), new Float32Array(h), Float32Array.from({ length: h * classes }, g(0.2)), new Float32Array(classes)];
    this.m = this.p.map(a => new Float32Array(a.length)); this.v = this.p.map(a => new Float32Array(a.length));
  }
  forward(x) {
    const [w1, b1, w2, b2] = this.p, a = new Float32Array(this.h), o = new Float64Array(this.k);
    for (let j = 0; j < this.h; j++) { let s = b1[j]; for (let i = 0; i < this.n; i++) if (x[i]) s += x[i] * w1[i * this.h + j]; a[j] = s > 0 ? s : 0; }
    for (let c = 0; c < this.k; c++) { o[c] = b2[c]; for (let j = 0; j < this.h; j++) o[c] += a[j] * w2[j * this.k + c]; }
    const top = Math.max(...o); let sum = 0;
    for (let c = 0; c < this.k; c++) sum += o[c] = Math.exp(o[c] - top);
    return { a, p: Array.from(o, v => v / sum) };
  }
  predict(x) { return this.forward(x).p; }
  /** One Adam step on a fresh batch of wobbled drawings. examples: [{x, y}]. Returns the loss. */
  step(examples, batch = 24, lr = 0.004) {
    const g = this.p.map(a => new Float32Array(a.length)), [, , w2] = this.p; let loss = 0;
    for (let b = 0; b < batch; b++) {
      const want = b % this.k, pool = examples.filter(e => e.y === want);
      const e = pool.length ? pool[Math.floor(this.rand() * pool.length)] : examples[Math.floor(this.rand() * examples.length)];
      const x = wobble(e.x, this.rand), { a, p } = this.forward(x);
      loss -= Math.log(p[e.y] + 1e-9) / batch;
      const d = p.map((v, c) => (v - (c === e.y ? 1 : 0)) / batch);
      for (let j = 0; j < this.h; j++) if (a[j]) {
        let s = 0;
        for (let c = 0; c < this.k; c++) { g[2][j * this.k + c] += a[j] * d[c]; s += d[c] * w2[j * this.k + c]; }
        g[1][j] += s;
        for (let i = 0; i < this.n; i++) if (x[i]) g[0][i * this.h + j] += s * x[i];
      }
      for (let c = 0; c < this.k; c++) g[3][c] += d[c];
    }
    this.t++;
    const c1 = 1 - 0.9 ** this.t, c2 = 1 - 0.999 ** this.t;
    this.p.forEach((w, q) => { const m = this.m[q], v = this.v[q], G = g[q];
      for (let i = 0; i < w.length; i++) { m[i] = 0.9 * m[i] + 0.1 * G[i]; v[i] = 0.999 * v[i] + 0.001 * G[i] * G[i]; w[i] -= lr * (m[i] / c1) / (Math.sqrt(v[i] / c2) + 1e-8); } });
    return loss;
  }
}
