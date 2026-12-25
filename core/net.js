// A 196 -> 24 -> 10 network with a removable hidden layer. No dependencies.
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const floats = s => new Float32Array(bytes(s).buffer);

export function loadNet(m) {
  const packed = bytes(m.digits), px = new Float32Array(packed.length * 2);
  packed.forEach((b, i) => { px[2 * i] = (b >> 4) / 15; px[2 * i + 1] = (b & 15) / 15; });
  const digits = [];
  for (let i = 0; i < px.length / 196; i++) digits.push({ x: px.subarray(i * 196, i * 196 + 196), y: Math.floor(i / 50) });
  const net = { h: m.h, w1: floats(m.w1), b1: floats(m.b1), w2: floats(m.w2), b2: floats(m.b2), digits, par: m.par };
  // Cutting a cell never changes what the other cells do, so hidden activity is computed once.
  net.cache = digits.map(d => hidden(net, d.x));
  return net;
}

export function hidden(net, x) {
  const out = new Float32Array(net.h);
  for (let j = 0; j < net.h; j++) {
    let s = net.b1[j];
    for (let i = 0; i < 196; i++) s += x[i] * net.w1[i * net.h + j];
    out[j] = s > 0 ? s : 0;
  }
  return out;
}

/** `cut` is a Set of removed cell indexes. Returns ten probabilities. */
export function readout(net, act, cut) {
  const o = new Float64Array(10);
  for (let k = 0; k < 10; k++) {
    o[k] = net.b2[k];
    for (let j = 0; j < net.h; j++) if (!cut.has(j)) o[k] += act[j] * net.w2[j * 10 + k];
  }
  const top = Math.max(...o);
  let sum = 0;
  for (let k = 0; k < 10; k++) sum += o[k] = Math.exp(o[k] - top);
  return Array.from(o, v => v / sum);
}

export const best = p => p.indexOf(Math.max(...p));

/** Share of the 50 test digits of each kind still read correctly, plus the most common answer. */
export function memory(net, cut) {
  const right = Array(10).fill(0), said = Array(10).fill(0);
  net.digits.forEach((d, i) => { const g = best(readout(net, net.cache[i], cut)); said[g]++; if (g === d.y) right[d.y]++; });
  return { recall: right.map(r => r / 50), favourite: best(said), favouriteShare: Math.max(...said) / net.digits.length };
}

export const others = (recall, target) => recall.reduce((s, r, i) => i === target ? s : s + r, 0) / 9;
export const forgot = (recall, target) => recall[target] <= 0.2 && others(recall, target) >= 0.75;
