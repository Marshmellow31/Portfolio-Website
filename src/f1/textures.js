import * as THREE from 'three';
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function tex(c, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
}
let seed = 7; export const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export const pick = (a) => a[Math.floor(rnd() * a.length)];
const FONT = 'Geist, Arial, sans-serif';

function speckle(g, w, h, n, lo, hi, tint = [1, 1, 1], max = 2) {
  for (let i = 0; i < n; i++) { const v = lo + rnd() * (hi - lo); g.fillStyle = `rgb(${v * tint[0]},${v * tint[1]},${v * tint[2]})`; const s = 0.6 + rnd() * max; g.fillRect(rnd() * w, rnd() * h, s, s); }
}
/* ── Height fields: colour, normal and roughness all come from the same relief ── */
const data = (size, fn) => { const [c, g] = canvas(size, size), im = g.createImageData(size, size), d = im.data; for (let i = 0; i < size * size; i++) { const v = fn(i, i % size, (i / size) | 0); d[i * 4] = v[0]; d[i * 4 + 1] = v[1]; d[i * 4 + 2] = v[2]; d[i * 4 + 3] = 255; } g.putImageData(im, 0, 0); return c; };
export function normalMap(h, w, hgt, k) {
  const [c, g] = canvas(w, hgt), im = g.createImageData(w, hgt), d = im.data;
  for (let y = 0; y < hgt; y++) for (let x = 0; x < w; x++) { const i = y * w + x, dx = (h[y * w + ((x + 1) % w)] - h[y * w + ((x + w - 1) % w)]) * k, dy = (h[((y + 1) % hgt) * w + x] - h[((y + hgt - 1) % hgt) * w + x]) * k, l = 1 / Math.sqrt(dx * dx + dy * dy + 1); d[i * 4] = (-dx * l * 0.5 + 0.5) * 255; d[i * 4 + 1] = (dy * l * 0.5 + 0.5) * 255; d[i * 4 + 2] = (l * 0.5 + 0.5) * 255; d[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); return tex(c, { srgb: false, aniso: 16 });
}
export const heightOf = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, h = new Float32Array(c.width * c.height); for (let i = 0; i < h.length; i++) h[i] = d[i * 4] / 255; return h; };
/* Stones pressed into a binder; wraps at the edges. */
function stones(n, count, r0, r1) {
  const h = new Float32Array(n * n).fill(0.12), t = new Float32Array(n * n);
  for (let k = 0; k < count; k++) { const cx = rnd() * n, cy = rnd() * n, r = r0 + rnd() ** 2 * (r1 - r0), top = 0.45 + rnd() * 0.55, tone = rnd(), e = 0.7 + rnd() * 0.6, R = Math.ceil(r * 1.3);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const d = Math.sqrt((x * e) ** 2 + (y / e) ** 2) / r; if (d >= 1) continue; const i = ((Math.floor(cy + y) + n) % n) * n + ((Math.floor(cx + x) + n) % n), v = top * Math.min(1, (1 - d) * 2.6); if (v > h[i]) { h[i] = v; t[i] = tone; } } }
  return { h, t };
}
export function asphalt(n = 1024) {
  const { h, t } = stones(n, n * 95, 1.2, 3.1);
  return { map: tex(data(n, (i) => { const v = 110 + h[i] * 17 + (t[i] - 0.5) * 24; return [v * 1.01, v, v * 0.985]; }), { aniso: 16 }), normalMap: normalMap(h, n, n, 0.8), roughnessMap: tex(data(n, (i) => { const v = 250 - h[i] * 46 - t[i] * 26; return [0, v, 0]; }), { srgb: false, aniso: 8 }) };
}
export function gravel(n = 1024) {
  const { h, t } = stones(n, n * 26, 2.5, 7.5);
  return { map: tex(data(n, (i) => { const v = 104 + h[i] * 66 + (t[i] - 0.5) * 50; return [v * 1.12, v * 1.01, v * 0.84]; }), { aniso: 16 }), normalMap: normalMap(h, n, n, 2.6) };
}
export function grass(n = 1024) {
  const [c, g] = canvas(n, n), [hc, hg] = canvas(n, n); g.fillStyle = '#5d6b3e'; g.fillRect(0, 0, n, n); hg.fillStyle = '#222'; hg.fillRect(0, 0, n, n); g.lineCap = hg.lineCap = 'round';
  for (let i = 0; i < n * 46; i++) { const v = 0.55 + rnd() * 0.75, dry = rnd() < 0.13 ? 1 : 0, x = rnd() * n, y = rnd() * n, a = rnd() * 6.3, l = 7 + rnd() * 9, x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.strokeStyle = `rgb(${(118 + dry * 60) * v},${(142 + dry * 14) * v},${(74 + dry * 24) * v})`; g.lineWidth = hg.lineWidth = 1 + rnd() * 1.3; const q = Math.floor(70 + rnd() * 185); hg.strokeStyle = `rgb(${q},${q},${q})`; for (const k of [g, hg]) { k.beginPath(); k.moveTo(x, y); k.lineTo(x2, y2); k.stroke(); } }
  return { map: tex(c, { aniso: 16 }), normalMap: normalMap(heightOf(hc), n, n, 1.5) };
}
export function tufts() {
  const [c, g] = canvas(512, 256); g.lineCap = 'round';
  for (let k = 0; k < 2; k++) for (let i = 0; i < 95; i++) { const x = k * 256 + 24 + rnd() * 208, h = 60 + rnd() * 175, b = (rnd() - 0.5) * 80, v = 0.6 + rnd() * 0.7, dry = rnd() < 0.2 ? 1 : 0; const q = g.createLinearGradient(0, 256, 0, 256 - h); const col = (m) => `rgb(${(96 + dry * 70) * v * m},${(122 + dry * 30) * v * m},${(56 + dry * 26) * v * m})`; q.addColorStop(0, col(0.5)); q.addColorStop(1, col(1.2)); g.strokeStyle = q; g.lineWidth = 2.5 + rnd() * 3; g.beginPath(); g.moveTo(x, 258); g.quadraticCurveTo(x, 256 - h * 0.6, x + b, 256 - h); g.stroke(); }
  return tex(c, { repeat: false });
}
/* Fine leather/rubber/concrete relief for close surfaces. */
export function grain(n = 256, k = 1.2) { const h = new Float32Array(n * n); for (let q = 0; q < 3; q++) { const o = new Float32Array(n * n).map(() => rnd()), r = q + 1; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (let j = -r; j <= r; j++) s += o[((y + j + n) % n) * n + x] + o[y * n + ((x + j + n) % n)]; h[y * n + x] += s / (4 * r + 2); } } return normalMap(h, n, n, k); }
export function kerb() {
  const [c, g] = canvas(64, 128); g.fillStyle = '#c3201b'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#eceae4'; g.fillRect(0, 64, 64, 64);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(20,20,20,${rnd() * 0.16})`; g.fillRect(rnd() * 64, rnd() * 128, 3, 7); }
  return tex(c);
}
export const SPONSORS = [['paymatrix', '#101114', '#ffffff'], ['PlayHub', '#0a5a41', '#ffc933'], ['FlowLite', '#eef0f4', '#1c4ed8'], ['PickleRage', '#c6f135', '#14210a'], ['HARSHIL PATEL', '#e8590c', '#ffffff'], ['SMART RAG', '#1b2440', '#f0a35e']];
export function boards() {
  const [c, g] = canvas(4096, 128); const w = 4096 / 6;
  SPONSORS.forEach(([name, bg, fg], i) => { g.fillStyle = bg; g.fillRect(i * w, 0, w, 128); g.fillStyle = fg; g.font = `800 78px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, (i + 0.5) * w, 66, w - 60); });
  return tex(c, { aniso: 16 });
}
export function wall() {
  const [c, g] = canvas(512, 64); g.fillStyle = '#c9cac8'; g.fillRect(0, 0, 512, 64); speckle(g, 512, 64, 3000, 170, 220);
  g.fillStyle = 'rgba(0,0,0,.35)'; for (let x = 0; x < 512; x += 128) g.fillRect(x, 0, 2, 64); g.fillStyle = 'rgba(40,40,40,.3)'; g.fillRect(0, 52, 512, 12); return tex(c);
}
export function fence() {
  const [c, g] = canvas(256, 256); g.clearRect(0, 0, 256, 256); g.strokeStyle = 'rgba(200,206,212,.55)'; g.lineWidth = 1.5;
  for (let i = 0; i <= 256; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
  g.fillStyle = 'rgba(120,126,132,1)'; g.fillRect(0, 0, 9, 256); g.fillRect(0, 0, 256, 5); return tex(c, { aniso: 4 });
}
export function tyres() {
  const [c, g] = canvas(256, 128); g.fillStyle = '#0c0c0d'; g.fillRect(0, 0, 256, 128);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const x = i * 64, y = r * 32; const q = g.createLinearGradient(x, 0, x + 64, 0); q.addColorStop(0, '#070708'); q.addColorStop(0.5, r === 1 ? ((i & 1) ? '#d8261c' : '#f2f2ef') : '#3a3a3d'); q.addColorStop(1, '#070708'); g.fillStyle = q; g.fillRect(x + 1, y + 2, 62, 28); }
  return tex(c);
}
const TOPS = ['#d9540f', '#24272c', '#4d6a8f', '#e6e7e8', '#9a9fa5', '#c7bfae', '#2456b8', '#a81d1d', '#e0b42c', '#176a63', '#5b6673', '#e6e7e8', '#3c4654', '#7d2748'], SKIN = ['#dcae8b', '#bd865f', '#8f603d', '#63402a', '#e3bd9e'], HAIR = ['#1b1512', '#3a2618', '#6b4a2c', '#94713f', '#2b2b2e'];
function person(g, x, y, s, standing) {
  const top = pick(TOPS), skin = pick(SKIN), h = (standing ? 30 : 34) * s; g.save(); g.translate(x, y);
  if (standing) { g.fillStyle = pick(['#20242c', '#33415a', '#54483a', '#2a2a2c']); g.fillRect(-6 * s, -34 * s, 5 * s, 34 * s); g.fillRect(1 * s, -34 * s, 5 * s, 34 * s); g.translate(0, -32 * s); }
  const q = g.createLinearGradient(-10 * s, 0, 10 * s, 0); q.addColorStop(0, top); q.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = top; g.beginPath(); g.roundRect(-9 * s, -h, 18 * s, h + 2, 6 * s); g.fill(); g.fillStyle = q; g.globalAlpha = 0.5; g.fill(); g.globalAlpha = 1;
  const up = rnd() < 0.16; g.strokeStyle = top; g.lineWidth = 5 * s; g.lineCap = 'round'; for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * 8 * s, -h + 5 * s); if (up) g.lineTo(d * 13 * s, -h - 17 * s); else { g.lineTo(d * 11 * s, -h + 17 * s); g.lineTo(d * 4 * s, -h + 22 * s); } g.stroke(); }
  g.fillStyle = skin; g.fillRect(-2.6 * s, -h - 4 * s, 5.2 * s, 7 * s); g.beginPath(); g.ellipse(0, -h - 9 * s, 5.6 * s, 6.8 * s, 0, 0, 7); g.fill();
  g.fillStyle = rnd() < 0.45 ? pick(TOPS) : pick(HAIR); g.beginPath(); g.ellipse(0, -h - 11.5 * s, 6.1 * s, 5.4 * s, 0, Math.PI, 0); g.fill(); if (rnd() < 0.3) { g.fillStyle = '#111'; g.fillRect(-5 * s, -h - 10.5 * s, 10 * s, 2.4 * s); } g.restore();
}
export function crowd() {
  const [c, g] = canvas(2048, 512);
  for (let r = 0; r < 4; r++) for (let x = 14; x < 2040; x += 27) if (rnd() > 0.07) person(g, x + (rnd() - 0.5) * 5, r * 128 + 128, 1.55 + rnd() * 0.2, false);
  return tex(c, { aniso: 8 });
}
export function people() { const [c, g] = canvas(1024, 256); for (let i = 0; i < 12; i++) person(g, 43 + i * 85.3, 254, 2.5 + rnd() * 0.3, true); return tex(c, { repeat: false }); }
export function garages() {
  const [c, g] = canvas(1024, 512); g.fillStyle = '#e4e6e8'; g.fillRect(0, 0, 1024, 512);
  // upper floor: hospitality glazing
  g.fillStyle = '#25323f'; g.fillRect(0, 60, 1024, 130); for (let x = 0; x < 1024; x += 64) { const q = g.createLinearGradient(x, 60, x + 64, 190); q.addColorStop(0, '#6f8aa0'); q.addColorStop(0.5, '#2c3b49'); q.addColorStop(1, '#43586a'); g.fillStyle = q; g.fillRect(x + 3, 64, 58, 122); }
  for (let i = 0; i < 4; i++) {
    const [n, bg, fg] = SPONSORS[i], x = i * 256;
    g.fillStyle = bg; g.fillRect(x + 8, 212, 240, 52); g.fillStyle = fg; g.font = `800 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, x + 128, 240, 220);
    const q = g.createLinearGradient(0, 270, 0, 512); q.addColorStop(0, '#f8fbff'); q.addColorStop(0.18, '#5c636b'); q.addColorStop(1, '#22262b'); g.fillStyle = q; g.fillRect(x + 22, 274, 212, 238);
    g.fillStyle = 'rgba(255,255,255,.85)'; for (let k = 0; k < 3; k++) g.fillRect(x + 40 + k * 64, 286, 48, 5);
    g.fillStyle = bg; g.fillRect(x + 34, 380, 44, 132); g.fillRect(x + 178, 380, 44, 132); g.fillStyle = '#0c0d0f'; g.fillRect(x + 90, 452, 76, 40);
  }
  return tex(c);
}
export function trees() {
  const [c, g] = canvas(3072, 1024);
  // leaves are small dabs, painted back to front so lit tufts sit on shaded ones
  const dab = (x, y, r, h, sat, l) => { g.fillStyle = `hsl(${h + rnd() * 16},${sat + rnd() * 12}%,${l + rnd() * 6}%)`; g.beginPath(); g.ellipse(x, y, r, r * (0.45 + rnd() * 0.3), rnd() * 3.1, 0, 7); g.fill(); };
  for (let k = 0; k < 3; k++) {
    const X = k * 1024 + 512; g.save(); g.beginPath(); g.rect(k * 1024 + 6, 0, 1012, 1024); g.clip();
    g.strokeStyle = '#3d3329'; g.lineCap = 'round'; const limb = (x, y, a, len, w) => { const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); if (w > 4) for (const t of [-0.45, 0.4]) limb(x2, y2, a + t + (rnd() - 0.5) * 0.3, len * 0.74, w * 0.62); };
    if (k === 1) {
      limb(X, 1024, -1.571, 60, 3); g.fillStyle = '#3d3329'; g.fillRect(X - 9, 900, 18, 124);
      for (let y = 40; y < 960; y += 13) { const w = 14 + (y - 40) * 0.34 * (0.82 + 0.18 * Math.sin(y * 0.16)); for (let i = 0; i < 16 + w * 0.36; i++) { const o = rnd() * 2 - 1; dab(X + o * w, y + Math.abs(o) * w * 0.28 + rnd() * 22, 5 + rnd() * 7, 108, 34, 15 + (o < 0 ? 5 : 0) + (1 - Math.abs(o)) * 3 + (rnd() < 0.2 ? 6 : 0)); } }
    } else {
      limb(X, 1024, -1.571, k ? 250 : 270, k ? 24 : 34);
      const tufts = Array.from({ length: k ? 62 : 74 }, () => { const a = rnd() * 6.283, r = Math.sqrt(rnd()); return { x: X + Math.cos(a) * r * (k ? 235 : 385), y: (k ? 440 : 400) + Math.sin(a) * r * (k ? 375 : 310), r: 55 + rnd() * 55 }; }).sort((p, q) => q.y - p.y);
      for (const t of tufts) for (let i = 0; i < 230; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * t.r, dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.8; dab(t.x + dx, t.y + dy, 4 + rnd() * 6.5, k ? 84 : 94, 36, 17 + (1 - (t.y / 900)) * 6 - (dy / t.r) * 8 - (dx / t.r) * 4 + (rnd() < 0.12 ? 6 : 0)); }
    }
    g.restore();
  }
  return tex(c, { repeat: false });
}
export function label(text, bg, fg, w = 256, h = 256, size = 120) {
  const [c, g] = canvas(w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = `800 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + size * 0.05, w - 16); return tex(c, { repeat: false });
}
