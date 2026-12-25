// Guesses your next left/right press from your own history. No dependencies.
// The idea is Scott Aaronson's; the voting between pattern lengths is ours.
export class Oracle {
  constructor(maxLen = 6) { this.maxLen = maxLen; this.reset(); }
  reset() { this.past = ''; this.seen = new Map(); this.trust = Array(this.maxLen + 1).fill(1); this.hits = 0; this.log = []; this.seal(); }
  /** Decide the next guess now, before any press exists to look at. */
  seal() {
    let lean = 0;
    this.votes = this.trust.map((t, k) => {
      if (this.past.length < k) return 0;
      const c = this.seen.get(k + ':' + this.past.slice(this.past.length - k));
      if (!c) return 0;
      const v = (c.R - c.L) / (c.L + c.R + 1);
      lean += v * t * (1 + 0.25 * k);
      return v;
    });
    // No evidence yet: people rarely repeat themselves when acting random, so bet on a switch.
    this.guess = lean > 0 ? 'R' : lean < 0 ? 'L' : this.past.at(-1) === 'L' ? 'R' : 'L';
  }
  /** key is 'L' or 'R'. Returns whether the sealed guess was right, then seals the next one. */
  press(key) {
    if (key !== 'L' && key !== 'R') throw new Error('press takes "L" or "R"');
    const guess = this.guess, hit = guess === key;
    this.votes.forEach((v, k) => { if (v) this.trust[k] = Math.min(4, Math.max(0.1, this.trust[k] * ((v > 0) === (key === 'R') ? 1.12 : 0.88))); });
    for (let k = 0; k <= this.maxLen && k <= this.past.length; k++) {
      const id = k + ':' + this.past.slice(this.past.length - k), c = this.seen.get(id) || { L: 0, R: 0 };
      c.L *= 0.94; c.R *= 0.94; c[key]++; this.seen.set(id, c); // old habits fade
    }
    this.past += key; this.hits += hit; this.log.push({ guess, key, hit });
    this.seal();
    return { hit, guess };
  }
  get score() { return this.log.length ? this.hits / this.log.length : 0; }
}
