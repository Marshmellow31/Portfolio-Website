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
export function asphalt() {
  const [c, g] = canvas(512, 512); g.fillStyle = '#8a8a8c'; g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 42000, 92, 186, [1, 1, 1.01], 1.8);
  for (let i = 0; i < 24; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},.035)`; g.beginPath(); g.arc(rnd() * 512, rnd() * 512, 30 + rnd() * 60, 0, 7); g.fill(); }
  return tex(c, { aniso: 16 });
}
export function grass() {
  const [c, g] = canvas(512, 512); g.fillStyle = '#8f9a72'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) { const v = 0.6 + rnd() * 0.75; g.strokeStyle = `rgba(${140 * v},${158 * v},${104 * v},.75)`; const x = rnd() * 512, y = rnd() * 512, a = rnd() * 6.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 5, y + Math.sin(a) * 5); g.stroke(); }
  return tex(c, { aniso: 16 });
}
export function gravel() {
  const [c, g] = canvas(512, 512); g.fillStyle = '#b3a48a'; g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 24000, 110, 235, [1, 0.93, 0.8], 4); return tex(c, { aniso: 16 });
}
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
export function crowd() {
  const [c, g] = canvas(1024, 512); g.fillStyle = '#4b5058'; g.fillRect(0, 0, 1024, 512);
  const tops = ['#e8590c', '#e8590c', '#101114', '#f3f4f6', '#1c4ed8', '#c81e1e', '#ffc933', '#0f766e', '#64748b', '#f3f4f6'], skin = ['#e8b893', '#c98f66', '#9b6643', '#6d452c', '#f0c9a8'];
  for (let r = 0; r < 8; r++) {
    const y = r * 64; g.fillStyle = '#7a8089'; g.fillRect(0, y + 52, 1024, 12);
    for (let x = 6; x < 1016; x += 21) { if (rnd() < 0.1) continue; const px = x + rnd() * 5, h = 24 + rnd() * 7; g.fillStyle = pick(tops); g.beginPath(); g.roundRect(px, y + 56 - h, 16, h, 5); g.fill(); g.fillStyle = pick(skin); g.beginPath(); g.arc(px + 8, y + 50 - h, 6, 0, 7); g.fill(); if (rnd() < 0.5) { g.fillStyle = pick(tops); g.beginPath(); g.arc(px + 8, y + 48 - h, 6.2, Math.PI, 0); g.fill(); } }
  }
  return tex(c);
}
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
