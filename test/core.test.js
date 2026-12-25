import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import model from '../assets/model.js';
import { loadNet, memory, forgot, others, readout, hidden } from '../core/net.js';
import { Learner, rng, wobble } from '../core/learner.js';
import { Oracle } from '../core/oracle.js';
import { Herd, distance, toCode, fromCode, randomGenes, GENES } from '../core/walkers.js';

const net = loadNet(model);
const combos = (n, k, from = 0) => k === 0 ? [[]] : Array.from({ length: n - from }, (_, i) => from + i).flatMap(i => combos(n, k - 1, i + 1).map(c => [i, ...c]));

test('the intact AI reads at least 94% of the test digits', () => {
  const r = memory(net, new Set()).recall;
  assert.equal(net.digits.length, 500);
  assert.ok(r.reduce((a, b) => a + b) / 10 >= 0.94);
});
test('probabilities sum to one, even with every cell removed', () => {
  for (const cut of [new Set(), new Set([...Array(24).keys()])]) {
    const s = readout(net, hidden(net, net.digits[0].x), cut).reduce((a, b) => a + b);
    assert.ok(Math.abs(s - 1) < 1e-9);
  }
});
test('"best possible" is truly the fewest cuts for every digit', () => {
  const need = Object.fromEntries([...Array(10).keys()].map(d => [d, null]));
  for (let k = 1; k <= 3; k++) for (const c of combos(24, k)) {
    const { recall } = memory(net, new Set(c));
    for (let d = 0; d < 10; d++) if (need[d] === null && forgot(recall, d)) need[d] = k;
  }
  for (let d = 0; d < 10; d++) assert.equal(need[d], net.par[d], `digit ${d}`);
});
test('README claim: one cut erases 9', () => {
  const { recall } = memory(net, new Set([2]));
  console.log('cut 2 ->', recall.join(' '), 'others', others(recall, 9).toFixed(3));
  assert.ok(forgot(recall, 9));
});
test('the student learns three shapes from three drawings each', () => {
  let sum = 0, trials = 0, worst = 1;
  for (const set of [[0, 1, 7], [2, 4, 6], [3, 8, 5], [1, 6, 9], [0, 4, 3], [5, 7, 2]]) {
    const ex = set.flatMap((d, y) => [0, 1, 2].map(i => ({ x: net.digits[d * 50 + i].x, y }))), s = new Learner(3, 5);
    for (let i = 0; i < 160; i++) s.step(ex);
    let ok = 0;
    set.forEach((d, y) => { for (let i = 3; i < 50; i++) { const p = s.predict(net.digits[d * 50 + i].x); ok += p.indexOf(Math.max(...p)) === y; } });
    const acc = ok / 141; sum += acc; trials++; worst = Math.min(worst, acc);
  }
  console.log('student mean', (sum / trials).toFixed(3), 'worst', worst.toFixed(3));
  assert.ok(sum / trials > 0.7);
});
test('wobble keeps the drawing on the page', () => {
  const r = rng(3), x = net.digits[100].x, before = x.reduce((a, b) => a + b);
  for (let i = 0; i < 50; i++) { const s = wobble(x, r).reduce((a, b) => a + b); assert.ok(s > before * 0.5 && s < before * 1.7); }
});
const play = (next, n = 100, games = 400) => { let s = 0; for (let g = 0; g < games; g++) { const o = new Oracle(), r = rng(g + 1); for (let i = 0; i < n; i++) o.press(next(r, o.past, i)); s += o.score; } return s / games; };
test('the oracle cannot beat a real coin', () => {
  const s = play(r => r() < 0.5 ? 'L' : 'R'); console.log('coin', s.toFixed(3));
  assert.ok(Math.abs(s - 0.5) < 0.01);
});
test('the oracle does beat habits', () => {
  const alt = play((r, p) => r() < 0.7 ? (p.at(-1) === 'L' ? 'R' : 'L') : (p.at(-1) || 'L'));
  const loop = play((r, p, i) => 'LLRLR'[i % 5]);
  console.log('70% switcher', alt.toFixed(3), 'fixed loop', loop.toFixed(3));
  assert.ok(alt > 0.6 && loop > 0.85);
});
test('the guess is sealed before the press', () => {
  const a = new Oracle(), b = new Oracle(); for (const k of 'LRRLRLLR') { a.press(k); b.press(k); }
  const sealed = a.guess; assert.equal(a.press('L').guess, sealed); assert.equal(b.press('R').guess, sealed);
});
test('the oracle refuses anything but L and R', () => assert.throws(() => new Oracle().press('X')));
test('creatures improve and never explode', () => {
  const gains = [];
  for (let s = 1; s <= 12; s++) { const h = new Herd(s), a = h.history[0].score; let last = -Infinity;
    for (let i = 0; i < 25; i++) { h.breed(); assert.ok(h.champion.score >= last); last = h.champion.score; }
    assert.ok(last < 80, 'too fast: ' + last); gains.push([a.toFixed(1), last.toFixed(1)]); assert.ok(last > a + 2); }
  console.log('gen0 -> gen25 metres', JSON.stringify(gains));
});
test('a creature survives the trip through a link', () => {
  const r = rng(9);
  for (let i = 0; i < 200; i++) { const g = randomGenes(r), back = fromCode(toCode(g)); assert.deepEqual(back, g); if (i < 5) assert.equal(distance(back), distance(g)); }
  assert.equal(GENES, 37);
});
test('broken or hostile links are ignored', () => { for (const s of ['', null, undefined, '<img src=x>', 'AAAA', 'A'.repeat(500), 'A'.repeat(60)]) assert.equal(fromCode(s), null); });
test('no page loads anything from another site', () => {
  for (const f of ['index.html', 'teach.html', 'breed.html', 'predict.html', 'assets/style.css', 'assets/ui.js']) {
    const t = readFileSync(new URL('../' + f, import.meta.url), 'utf8');
    assert.ok(!/(src=|@import|url\(|fetch\(|import .*from )\s*["']?https?:/.test(t), f);
  }
});
test('README findings match the network', () => {
  const pct = c => memory(net, new Set(c)).recall.map(v => Math.round(v * 100)), avg = r => r.reduce((a, b) => a + b) / r.length, full = pct([]), nine = pct([2]);
  assert.equal(avg(full).toFixed(1), '94.4');
  assert.deepEqual([full[9], nine[9], full[8], nine[8]], [92, 10, 88, 32]);
  assert.equal(avg(nine.slice(0, 8)).toFixed(1), '94.5');
  assert.equal(Math.max(...Object.values(net.par)), 3); assert.equal(Object.values(net.par).filter(v => v === 3).length, 1); assert.equal(net.par[5], 3);
  assert.ok(Math.abs(avg(pct([20])) - avg(full)) < 1); // shown as cell 21
  assert.equal(4978, net.w1.length + net.b1.length + net.w2.length + net.b2.length);
});
