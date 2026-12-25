export const $ = (s, r = document) => r.querySelector(s);
export const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/** Turn strokes (0..1 coordinates) into the 14x14 picture the AIs look at: centred and scaled like the training digits. */
export function rasterise(strokes) {
  const pts = strokes.flat(); if (!pts.length) return null;
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const k = 18 / Math.max(x1 - x0, y1 - y0, 0.12), draw = (ox, oy) => {
    const c = Object.assign(document.createElement('canvas'), { width: 28, height: 28 }), g = c.getContext('2d', { willReadFrequently: true });
    g.lineWidth = 2.6; g.lineCap = g.lineJoin = 'round';
    for (const s of strokes) { g.beginPath(); s.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x - (x0 + x1) / 2) * k + 14 + ox, (y - (y0 + y1) / 2) * k + 14 + oy)); if (s.length === 1) g.lineTo((s[0][0] - (x0 + x1) / 2) * k + 14.01 + ox, (s[0][1] - (y0 + y1) / 2) * k + 14 + oy); g.stroke(); }
    return g.getImageData(0, 0, 28, 28).data;
  };
  let d = draw(0, 0), m = 0, mx = 0, my = 0;
  for (let j = 0; j < 28; j++) for (let i = 0; i < 28; i++) { const a = d[(j * 28 + i) * 4 + 3]; m += a; mx += a * (i + .5); my += a * (j + .5); }
  if (m) d = draw(Math.max(-4, Math.min(4, 14 - mx / m)), Math.max(-4, Math.min(4, 14 - my / m)));
  const out = new Float32Array(196);
  for (let j = 0; j < 28; j++) for (let i = 0; i < 28; i++) out[(j >> 1) * 14 + (i >> 1)] += d[(j * 28 + i) * 4 + 3] / 1020;
  return out;
}

export function paint(canvas, x, ink = [61, 15, 46]) {
  canvas.width = canvas.height = 14; const g = canvas.getContext('2d'), im = g.createImageData(14, 14);
  x.forEach((v, i) => { im.data.set([...ink, Math.min(255, v * 255)], i * 4); });
  g.putImageData(im, 0, 0);
}

export class Pad {
  constructor(canvas, onChange) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.on = onChange; this.strokes = []; this.ghost = null; canvas.width = canvas.height = 420;
    let cur = null; const at = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    canvas.addEventListener('pointerdown', e => { e.preventDefault(); canvas.setPointerCapture(e.pointerId); if (this.ghost) { this.ghost = null; this.strokes = []; } if (this.fresh) { this.strokes = []; this.fresh = false; } cur = [at(e)]; this.strokes.push(cur); this.draw(); this.on(this.x, false); });
    canvas.addEventListener('pointermove', e => { if (!cur) return; (e.getCoalescedEvents?.() ?? [e]).forEach(q => cur.push(at(q))); this.draw(); this.on(this.x, false); });
    const up = () => { if (cur) { cur = null; this.on(this.x, true); } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }
  get x() { return this.ghost || rasterise(this.strokes); }
  show(x) { this.strokes = []; this.ghost = x; this.draw(); this.on(x, true); }
  clear() { this.strokes = []; this.ghost = null; this.draw(); this.on(null, true); }
  draw() {
    const g = this.g, n = 420; g.clearRect(0, 0, n, n);
    if (this.ghost) { const t = document.createElement('canvas'); paint(t, this.ghost); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(t, 0, 0, n, n); return; }
    g.strokeStyle = '#3d0f2e'; g.lineWidth = 30; g.lineCap = g.lineJoin = 'round';
    for (const s of this.strokes) { g.beginPath(); s.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0] * n, p[1] * n)); if (s.length === 1) g.lineTo(s[0][0] * n + .1, s[0][1] * n); g.stroke(); }
  }
}

let timer;
export function toast(text) {
  document.querySelectorAll('.toast').forEach(t => t.remove()); const t = el('div', { className: 'toast', textContent: text }); t.setAttribute('role', 'status');
  ($('dialog[open]') || document.body).append(t); clearTimeout(timer); timer = setTimeout(() => t.remove(), 2600);
}
export async function copy(text, done = 'Link copied') { try { await navigator.clipboard.writeText(text); toast(done); } catch { prompt('Copy this:', text); } }

/** Draw a 1200x630 result card, then offer it to share, save or copy. */
export async function shareCard({ file, text, url, field, ink, draw, again }) {
  await Promise.all([document.fonts.load('80px Bagel'), document.fonts.load('30px Atkinson'), document.fonts.load('700 30px Atkinson')]);
  const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 630 }), g = c.getContext('2d');
  g.fillStyle = field; g.fillRect(0, 0, 1200, 630); g.fillStyle = ink; g.textBaseline = 'alphabetic';
  draw(g); g.fillStyle = ink; g.font = '34px Bagel'; g.textAlign = 'left'; g.fillText('tiny minds', 64, 580);
  g.font = '26px Atkinson'; g.textAlign = 'right'; g.fillText(location.host ? (location.host + location.pathname).replace(/\/[^/]*$/, '') : '', 1136, 578);
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), src = URL.createObjectURL(blob), f = new File([blob], file, { type: 'image/png' });
  $('dialog')?.remove();
  const d = el('dialog', {}, el('img', { src, alt: text }));
  const btn = (label, fn, quiet) => { const b = el('button', { className: 'btn' + (quiet ? ' quiet' : ''), textContent: label }); b.onclick = fn; return b; };
  const row = el('div', { className: 'row' });
  if (navigator.canShare?.({ files: [f] })) row.append(btn('Share', () => navigator.share({ files: [f], text: text + ' ' + url }).catch(() => {})));
  row.append(btn('Copy link', () => copy(text + ' ' + url)), btn('Save picture', () => { el('a', { href: src, download: file }).click(); }, true), btn(again || 'Close', () => d.close(), true));
  d.append(row); document.body.append(d); d.addEventListener('close', () => URL.revokeObjectURL(src)); d.showModal(); return d;
}
export function wrapText(g, text, x, y, w, lh) { let line = ''; for (const word of text.split(' ')) { if (line && g.measureText(line + ' ' + word).width > w) { g.fillText(line, x, y); y += lh; line = word; } else line = line ? line + ' ' + word : word; } g.fillText(line, x, y); return y + lh; }
export const here = () => location.href.split(/[?#]/)[0];
