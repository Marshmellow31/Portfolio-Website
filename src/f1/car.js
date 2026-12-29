/* An original ground-effect era single-seater, modelled to real proportions:
   5.5 m long, 2.0 m wide, 3.6 m wheelbase, 720 mm tyres on 18-inch rims.
   Metres, +z forward, +x left, origin on the ground between the axles. */
import * as THREE from 'three';
import { track, grid, mirror, merge, tube, lathe, box, lerp, clamp, smooth } from './mesh.js';
import { TYRE_R, wheelParts, upright, corner, pivotOf, interior, forearm, steering, faceTexture, tyreMaps, discTexture, panelNormal, helmetTexture, lightTexture } from './detail.js';
import { grain } from './textures.js';
import { enhance } from './surface.js';

export { TYRE_R };
export const AXLE = 1.8, TRACK_F = 0.84, TRACK_R = 0.79;
export const WHEELS = [
  { x: TRACK_F, z: AXLE, w: 0.305, front: true }, { x: -TRACK_F, z: AXLE, w: 0.305, front: true },
  { x: TRACK_R, z: -AXLE, w: 0.4 }, { x: -TRACK_R, z: -AXLE, w: 0.4 },
];
const DARK = [0.012, 0.012, 0.014], CARBON = [0.035, 0.036, 0.04];

/* Livery is projected from the side; each side has its own half of the sheet. */
const paintUV = (p) => [(p[2] + 2.9) / 5.8, 0.5 + clamp(p[1], 0, 1) * 0.5];

/* Half cross-section from the keel, round the side, to the spine. */
function halfSection(n, w, top, bot, eTop, eBot, z) {
  const mid = lerp(bot, top, 0.45), out = [];
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI, c = Math.abs(Math.cos(a)), s = Math.sin(a);
    const e = s > 0 ? eTop : eBot;
    out.push([i === 0 || i === n ? 0 : w * c ** (2 / e), mid + (s > 0 ? top - mid : mid - bot) * Math.sign(s) * Math.abs(s) ** (2 / e), z]);
  }
  return out;
}

const HULL = track([
  // z, half width, top, bottom, top squareness, bottom squareness
  [2.8, 0.05, 0.215, 0.165, 2, 2], [2.76, 0.095, 0.25, 0.145, 2.2, 2.4], [2.6, 0.13, 0.3, 0.14, 2.5, 3], [2.2, 0.15, 0.41, 0.17, 2.8, 3.2],
  [1.8, 0.168, 0.5, 0.2, 3, 3.6], [1.3, 0.21, 0.595, 0.19, 3.2, 4], [0.9, 0.262, 0.645, 0.14, 3.4, 4], [0.55, 0.315, 0.66, 0.1, 3.6, 4],
  [0, 0.345, 0.665, 0.085, 3.8, 4], [-0.35, 0.345, 0.675, 0.085, 3.4, 4], [-0.8, 0.31, 0.63, 0.09, 2.8, 4], [-1.3, 0.235, 0.53, 0.1, 2.4, 3.6],
  [-1.9, 0.14, 0.43, 0.15, 2.2, 3], [-2.35, 0.085, 0.37, 0.24, 2.4, 2.6], [-2.44, 0.06, 0.355, 0.255, 2.4, 2.4],
]);
const hullTop = (z) => HULL(z)[1];

/* Half width of the cockpit opening at z; 0 outside it. */
function openingAt(z) {
  const zc = 0.24, hz = 0.47, k = Math.abs(z - zc) / hz;
  if (k >= 1) return 0;
  return 0.222 * (z > zc ? 1 - 0.3 * k * k : 1) * (1 - k ** 3.2) ** (1 / 3.2);
}

/* Monocoque and nose. Points are placed exactly on the cockpit rim, so the
   opening has a clean rolled edge instead of a jagged cut. */
function hull(q) {
  const rows = [], zs = [], nb = Math.round(q.around * 0.45), nt = Math.round(q.around * 0.6);
  for (let i = 0; i <= q.hull; i++) zs.push(lerp(2.8, -2.44, i / q.hull));
  if (q.detail) for (let i = 0; i <= 60; i++) zs.push(0.24 + 0.4699 * Math.cos((i / 60) * Math.PI));
  zs.sort((a, b) => b - a);
  for (const z of zs) {
    const [w, top, bot, et, eb] = HULL(z), mid = lerp(bot, top, 0.45), row = [];
    const wr = openingAt(z), deep = smooth(0, 0.05, wr);
    const at = (a) => { const c = Math.abs(Math.cos(a)), n = Math.sin(a), e = n > 0 ? et : eb; return [w * c ** (2 / e), mid + (n > 0 ? top - mid : mid - bot) * Math.sign(n) * Math.abs(n) ** (2 / e), z]; };
    for (let i = 0; i <= nb; i++) row.push(at(-Math.PI / 2 + (i / nb) * Math.PI / 2));
    row[0][0] = 0;
    const edge = Math.min(0.97, (wr + 0.022 * deep) / w), end = Math.acos(edge ** (et / 2));
    for (let i = 1; i <= nt; i++) row.push(at((i / nt) * end));
    const y = row[row.length - 1][1];
    for (const [dx, dy] of [[0.012, 0.003], [0.004, 0], [0, -0.008], [-0.002, -0.03], [-0.006, -0.4], [-1, -0.42]]) row.push([Math.max(0, dx === -1 ? 0 : wr + dx * deep), y + dy * deep, z]);
    rows.push(row);
  }
  const n = rows[0].length;
  return grid(rows, {
    seam: true, uv: paintUV, flip: true,
    color: (p, i, c) => (c >= n - 4 && openingAt(p[2]) > 0.01 ? DARK : p[1] < 0.135 && p[2] < 1.2 ? CARBON : [1, 1, 1]),
  });
}

/* Airbox and engine cover, with a real intake mouth. */
function cover(q) {
  const S = track([[-0.2, 0.118, 0.965, 0.7, 2.6], [-0.3, 0.15, 0.975, 0.62, 2.6], [-0.6, 0.17, 0.955, 0.5, 2.4], [-1.05, 0.165, 0.865, 0.42, 2.1],
    [-1.6, 0.125, 0.69, 0.34, 2], [-2.1, 0.075, 0.53, 0.3, 2], [-2.4, 0.05, 0.44, 0.3, 2]]);
  const rows = [];
  const [w, t, b, e] = S(-0.2);
  for (const [z, k] of [[-0.42, 0.6], [-0.25, 0.8], [-0.19, 0.88], [-0.185, 0.95]]) {
    const m = (t + b) / 2 + 0.03;
    rows.push(halfSection(q.around, w * k, m + (t - m) * k, m - (m - b) * k * 0.8, e, 2.4, z));
  }
  for (let i = 0; i <= q.cover; i++) { const z = lerp(-0.2, -2.4, i / q.cover); const [a, c, d, f] = S(z); rows.push(halfSection(q.around, a, c, d, f, 2.4, z)); }
  return grid(rows, { seam: true, flip: true, uv: paintUV, color: (p, r) => (r < 3 ? DARK : [1, 1, 1]) });
}

/* Downwash sidepod: wide mouth, deep undercut, sloping away to the rear. */
function sidepod(q) {
  const S = track([[0.5, 0.3, 0.77, 0.6, 0.37, 0.1], [0.4, 0.27, 0.815, 0.628, 0.31, 0.3], [0.1, 0.22, 0.835, 0.635, 0.2, 0.42], [-0.35, 0.18, 0.81, 0.6, 0.13, 0.34],
    [-0.8, 0.14, 0.7, 0.5, 0.105, 0.2], [-1.25, 0.1, 0.52, 0.37, 0.09, 0.08], [-1.7, 0.06, 0.34, 0.26, 0.085, 0], [-2.05, 0.03, 0.2, 0.18, 0.08, 0]]);
  const n = q.around * 2, rows = [];
  const ring = (z, k = 1, zAt = z) => {
    const [xi, xo, top, bot, under] = S(zAt), cx = (xi + xo) / 2, cy = (top + bot) / 2, out = [];
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / 3.6;
      let x = cx + Math.sign(c) * Math.abs(c) ** e * (xo - xi) / 2 * k;
      const y = cy + Math.sign(s) * Math.abs(s) ** e * (top - bot) / 2 * k;
      const yn = clamp((y - bot) / (top - bot), 0, 1);
      if (x > cx) x -= under * (1 - yn) ** 1.6 * (xo - xi) * ((x - cx) / (xo - cx));
      out.push([x, y, z]);
    }
    return out;
  };
  for (const [z, k] of [[0.1, 0.7], [0.4, 0.84], [0.49, 0.89], [0.508, 0.95]]) rows.push(ring(z, k, 0.5));
  for (let i = 0; i <= q.pod; i++) rows.push(ring(lerp(0.5, -2.05, (i / q.pod) ** 1.1)));
  return grid(rows, { loop: true, uv: paintUV, color: (p, r) => (r < 3 ? DARK : p[1] < 0.15 ? CARBON : [1, 1, 1]) });
}

/* Closed aerofoil swept along the span. */
function wing(stations, span, prof, opt = {}) {
  const S = track(stations.map(([x, y, z, c, a, t = 0.09]) => [x, y, z, c, a, t])), x0 = stations[0][0], x1 = stations[stations.length - 1][0];
  const rows = [];
  for (let i = 0; i <= span; i++) {
    const x = lerp(x0, x1, i / span), [y, z, chord, ang, th] = S(x), ca = Math.cos(ang), sa = Math.sin(ang), row = [];
    for (let j = 0; j <= prof * 2; j++) {
      const u = j <= prof ? 1 - j / prof : (j - prof) / prof, upper = j <= prof ? 1 : -1;
      const s = u * u, half = th * 2.6 * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1015 * s ** 4);
      const camber = -0.32 * s * (1 - s), h = (camber + upper * half) * chord, d = s * chord;
      row.push([x, y + d * sa + h * ca, z - d * ca + h * sa]);
    }
    rows.push(row);
  }
  return grid(rows, { loop: true, uv: opt.uv, color: opt.color && (() => opt.color) });
}

/* Thin panel from a side outline: [z, yTop, yBottom] and an x(z, yn) shape. */
function panel(outline, xAt, th, nz, ny, uv = paintUV, color = null) {
  const S = track(outline), z0 = outline[0][0], z1 = outline[outline.length - 1][0];
  const face = (off) => Array.from({ length: nz + 1 }, (_, i) => {
    const z = lerp(z0, z1, i / nz), [t, b] = S(z);
    return Array.from({ length: ny + 1 }, (_, j) => { const k = j / ny; return [xAt(z, k) + off, lerp(b, t, k), z]; });
  });
  // the inner face reads from the other side, so it uses the other half of the livery
  const o = { uv, color: color && (() => color) }, back = uv === paintUV ? { ...o, uv: (p) => { const u = uv(p); return [u[0], u[1] - 0.5]; } } : o, A = face(th / 2), B = face(-th / 2);
  const rim = [...A.map((r) => r[0]), ...A[nz], ...A.map((r) => r[ny]).reverse(), ...[...A[0]].reverse()];
  const rim2 = [...B.map((r) => r[0]), ...B[nz], ...B.map((r) => r[ny]).reverse(), ...[...B[0]].reverse()];
  return merge([grid(A, { ...o, flip: true }), grid(B, back), grid([rim, rim2], { ...o, flip: true })]);
}

function floor(q) {
  const W = track([[1.0, 0.22], [0.94, 0.5], [0.8, 0.66], [0.45, 0.745], [-0.2, 0.775], [-0.9, 0.77], [-1.2, 0.7], [-1.36, 0.53], [-1.7, 0.5], [-2.0, 0.49]]);
  const top = [], bot = [];
  for (let i = 0; i <= q.pod; i++) {
    const z = lerp(1.0, -2.0, i / q.pod), [w] = W(z), a = [], b = [];
    for (let j = 0; j <= 10; j++) {
      const k = j / 10, x = w * k, curl = smooth(0.86, 1, k) * 0.035 * smooth(-1.4, -0.9, z);
      const lift = smooth(0.7, 1.0, z) * 0.05;
      a.push([x, 0.082 + curl + lift, z]); b.push([x, 0.055 + curl + lift + k * 0.01, z]);
    }
    top.push(a); bot.push(b);
  }
  const parts = [grid(top, { flip: true }), grid(bot), grid([top.map((r) => r[10]), bot.map((r) => r[10])], { flip: true })];
  // diffuser ramp with strakes
  const ramp = [], ramp2 = [];
  for (let i = 0; i <= 12; i++) { const t = i / 12, z = lerp(-1.55, -2.42, t), y = 0.06 + t ** 1.4 * 0.27; ramp.push([[0, y, z], [0.24, y, z], [0.47, y, z]]); ramp2.push([[0, y + 0.014, z], [0.24, y + 0.014, z], [0.47, y + 0.014, z]]); }
  parts.push(grid(ramp), grid(ramp2, { flip: true }));
  for (const x of [0.13, 0.27, 0.47]) parts.push(panel([[-1.55, 0.075, 0.05], [-1.9, 0.14, 0.075], [-2.42, 0.34, x > 0.4 ? 0.13 : 0.21]], () => x, 0.008, 8, 2));
  // floor fences
  for (const x of [0.36, 0.45, 0.54]) parts.push(panel([[1.02, 0.17, 0.06], [0.8, 0.12, 0.05], [0.4, 0.075, 0.05]], (z) => x + smooth(0.4, 1.0, 1.4 - z) * 0.12, 0.007, 8, 2));
  return parts;
}

function frontWing(q) {
  const paint = [], black = [];
  const n = q.wing, p = q.prof;
  black.push(wing([[0, 0.115, 2.84, 0.24, 0.03], [0.3, 0.1, 2.86, 0.25, 0.05], [0.65, 0.085, 2.82, 0.24, 0.08], [0.94, 0.1, 2.73, 0.2, 0.1]], n, p));
  paint.push(wing([[0, 0.16, 2.66, 0.17, 0.16], [0.3, 0.135, 2.67, 0.18, 0.24], [0.65, 0.125, 2.64, 0.17, 0.27], [0.94, 0.15, 2.58, 0.13, 0.24]], n, p, { uv: () => [0.72, 0.95] }));
  paint.push(wing([[0.12, 0.215, 2.53, 0.14, 0.3], [0.4, 0.195, 2.53, 0.15, 0.4], [0.7, 0.185, 2.51, 0.14, 0.4], [0.94, 0.2, 2.47, 0.1, 0.32]], n, p, { uv: () => [0.72, 0.95] }));
  black.push(wing([[0.14, 0.27, 2.41, 0.11, 0.48], [0.4, 0.262, 2.41, 0.12, 0.56], [0.7, 0.25, 2.4, 0.11, 0.54], [0.94, 0.245, 2.38, 0.075, 0.4]], n, p));
  paint.push(panel([[2.78, 0.13, 0.055], [2.7, 0.235, 0.05], [2.55, 0.315, 0.05], [2.32, 0.335, 0.055]], (z, k) => 0.945 + 0.04 * Math.sin(k * 2.2) - (2.78 - z) * 0.02, 0.014, 12, 6));
  black.push(panel([[2.66, 0.07, 0.045], [2.45, 0.075, 0.045], [2.3, 0.08, 0.05]], () => 0.955, 0.09, 6, 1));
  for (const x of [0.33, 0.62]) black.push(panel([[2.7, 0.16, 0.12], [2.5, 0.25, 0.16], [2.33, 0.31, 0.24]], () => x, 0.006, 6, 2));
  return { paint, black };
}

function rearWing(q) {
  const n = q.wing, p = q.prof, black = [], paint = [];
  // the main plane rolls down into the endplate
  black.push(wing([[0, 0.795, -2.14, 0.27, 0.1], [0.2, 0.805, -2.14, 0.27, 0.12], [0.38, 0.815, -2.15, 0.26, 0.13], [0.475, 0.8, -2.17, 0.24, 0.12]], n, p));
  paint.push(panel([[-2.12, 0.79, 0.46], [-2.2, 0.875, 0.4], [-2.36, 0.93, 0.37], [-2.6, 0.945, 0.42], [-2.64, 0.9, 0.5]],
    (z, k) => 0.482 - 0.05 * smooth(0.45, 0, k) + 0.006 * Math.sin(k * 3), 0.014, 12, 10));
  black.push(wing([[0, 0.4, -2.2, 0.16, 0.28], [0.25, 0.4, -2.2, 0.16, 0.28], [0.44, 0.41, -2.2, 0.15, 0.24]], 8, p));
  black.push(wing([[0, 0.46, -2.33, 0.13, 0.5], [0.25, 0.46, -2.33, 0.13, 0.5], [0.44, 0.46, -2.33, 0.12, 0.45]], 8, p));
  return { black, paint };
}
/* Hinged at its leading edge, so DRS can open it. */
const drsFlap = (q) => { const f = wing([[0, 0, 0, 0.19, 0.5], [0.3, 0, 0, 0.19, 0.5], [0.468, -0.01, -0.005, 0.17, 0.48]], q.wing, q.prof, { uv: (p) => [(p[2] - 2.45 + 2.9) / 5.8, 0.5 + 0.45] }); return merge([f, mirror(f, -0.5)]); };
export const FLAP_PIVOT = [0, 0.868, -2.385];

/* Height of the bodywork right at the edge of the cockpit opening. */
const rimY = (z) => { const [w, top, bot, et] = HULL(z), mid = lerp(bot, top, 0.45), c = Math.min(0.97, (openingAt(z) + 0.022) / w) ** (et / 2); return mid + (top - mid) * Math.sqrt(1 - c * c) ** (2 / et); };

function halo(q) {
  const s = q.detail ? 44 : 18, a = q.detail ? 14 : 6;
  const ring = tube([[0.255, 0.72, -0.3], [0.275, 0.845, -0.12], [0.285, 0.915, 0.12], [0.25, 0.94, 0.38], [0.14, 0.935, 0.57], [0, 0.93, 0.625],
    [-0.14, 0.935, 0.57], [-0.25, 0.94, 0.38], [-0.285, 0.915, 0.12], [-0.275, 0.845, -0.12], [-0.255, 0.72, -0.3]], 0.034, 0.024, s, a);
  return [ring, tube([[0, 0.925, 0.61], [0, 0.86, 0.71], [0, 0.72, 0.83], [0, 0.62, 0.9]], 0.02, 0.034, 14, a)];
}

function cockpit(q) {
  if (q.detail) return [interior(openingAt, rimY)];
  const suit = [0.05, 0.053, 0.065];
  return [tube([[0.165, 0.68, 0.24], [0.18, 0.735, -0.1], [0, 0.75, -0.215], [-0.18, 0.735, -0.1], [-0.165, 0.68, 0.24]], 0.04, 0.05, 10, 5, [0.03, 0.03, 0.034]), tube([[0, 0.3, 0.06], [0, 0.5, 0.0], [0, 0.6, -0.03]], 0.19, 0.12, 6, 6, suit), box(0.22, 0.1, 0.04, 0, 0.57, 0.47, [0.03, 0.03, 0.034])];
}

function helmet(q) {
  const n = q.detail ? 40 : 12, rows = [];
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * Math.PI;
    rows.push(Array.from({ length: n + 1 }, (_, j) => {
      const a = (j / n) * Math.PI * 2, s = Math.sin(t), y = Math.cos(t);
      const chin = y < 0 ? 1 + 0.12 * Math.max(0, Math.cos(a)) * -y : 1;
      return [Math.sin(a) * s * 0.122, y * 0.135, Math.cos(a) * s * 0.145 * chin];
    }));
  }
  const g = grid(rows, { loop: true, flip: false, uv: (p, r, c) => [c, 1 - r] });
  g.translate(0, 0.745, 0.0);
  return g;
}

/* Cooling slats sunk into the top of each sidepod. */
function louvres(q) {
  if (!q.detail) return [];
  const top = track([[0.1, 0.635], [-0.35, 0.6], [-0.8, 0.5], [-1.25, 0.37]]), out = [];
  for (let i = 0; i < 9; i++) { const z = -0.2 - i * 0.062, y = top(z)[0]; out.push(tube([[0.38, y + 0.004, z - 0.012], [0.5, y + 0.007, z], [0.62, y - 0.002, z + 0.004]], 0.017, 0.0045, 10, 7)); }
  return out;
}
/* Onboard camera on the airbox, nose pods, aerials and towing eye. */
function cameras(q) {
  const a = q.detail ? 14 : 6, out = [tube([[-0.075, 1.0, -0.36], [-0.03, 1.006, -0.36], [0.03, 1.006, -0.36], [0.075, 1.0, -0.36]], 0.055, 0.02, 10, a), box(0.02, 0.05, 0.07, 0, 0.98, -0.37)];
  if (q.detail) { for (const s of [1, -1]) { out.push(tube([[s * 0.13, 0.36, 2.28], [s * 0.2, 0.37, 2.28]], 0.034, 0.014, 1, 12)); out.push(tube([[s * 0.08, 0.93, -0.72], [s * 0.08, 1.0, -0.73]], 0.003, 0.003, 1, 6)); } out.push(tube([[0, 0.35, -2.44], [0, 0.4, -2.5], [0, 0.44, -2.46]], 0.008, 0.008, 10, 8), tube([[0.05, 0.61, 1.12], [0.05, 0.68, 1.1]], 0.003, 0.003, 1, 6), tube([[-0.05, 0.61, 1.12], [-0.05, 0.66, 1.1]], 0.003, 0.003, 1, 6)); }
  return out;
}

const QUALITY = {
  high: { hull: 110, around: 30, cover: 40, pod: 44, wing: 18, prof: 9, round: 56, detail: true },
  low: { hull: 26, around: 9, cover: 9, pod: 12, wing: 5, prof: 3, round: 20, detail: false },
};

const cache = {};
/* Merged geometry by material, shared between every car at that quality. */
export function carGeometry(level = 'high') {
  if (cache[level]) return cache[level];
  const q = QUALITY[level], both = (g) => [g, mirror(g, -0.5)];
  const fw = frontWing(q), rw = rearWing(q);
  const finLine = track([[-0.75, 0.93, 0.8], [-1.1, 0.93, 0.78], [-1.7, 0.9, 0.6], [-2.05, 0.84, 0.5]]);
  const fin = grid(Array.from({ length: 13 }, (_, i) => { const z = lerp(-0.75, -2.05, i / 12), [t, b] = finLine(z); return Array.from({ length: 5 }, (_, j) => [0.004 * (1 - j / 4) + 0.001, lerp(b, t, j / 4), z]); }), { uv: paintUV, flip: true });
  const mirrorPod = tube([[0.5, 0.745, 0.55], [0.56, 0.75, 0.55], [0.64, 0.75, 0.545]], 0.045, 0.034, 8, q.detail ? 14 : 6); mirrorPod.attributes.uv.array.forEach((_, i, a) => { a[i] = i % 2 ? 0.96 : 0.6; });
  const paint = [...both(hull(q)), ...both(cover(q)), ...both(sidepod(q)), ...both(mirrorPod), ...fw.paint.flatMap(both), ...rw.paint.flatMap(both), ...both(fin)];
  const half = [...floor(q), ...fw.black, ...rw.black, ...louvres(q),
    tube([[0.31, 0.63, 0.46], [0.42, 0.7, 0.5], [0.52, 0.74, 0.55]], 0.012, 0.006, 6, 6)];
  const black = [...half.flatMap((g) => [g, mirror(g)]), ...halo(q),
    tube([[0, 0.36, -2.1], [0, 0.6, -2.19], [0, 0.79, -2.2]], 0.012, 0.055, 8, 8),
    ...cameras(q), tube([[0, hullTop(1.35), 1.35], [0, hullTop(1.35) + 0.16, 1.32]], 0.004, 0.01, 1, 5)];
  const trim = cockpit(q);
  const exhaust = lathe([[0.03, 0.0], [0.03, 0.05], [-0.06, 0.055], [-0.06, 0.047], [0.02, 0.043]], 18, () => [0.3, 0.26, 0.22]); exhaust.rotateY(-Math.PI / 2).translate(0, 0.52, -2.36);
  trim.push(exhaust);
  cache[level] = {
    paint: merge(paint), black: merge(black), trim: merge(trim), helmet: helmet(q), flap: drsFlap(q),
    front: wheelParts(0.305, q.detail), rear: wheelParts(0.4, q.detail), light: box(0.07, 0.13, 0.03, 0, 0.31, -2.46, null), steering: q.detail ? steering() : null, forearm: q.detail ? forearm() : null,
    hubF: q.detail ? upright(true, 0.305) : null, hubR: q.detail ? upright(false, 0.4) : null, armsF: corner(true, q.detail), armsR: corner(false, q.detail),
  };
  return cache[level];
}

/* ── Textures ── */
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const texture = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function liveryTexture({ base, second, accent, number, sponsor = 'paymatrix', size = 2048 }) {
  const [c, g] = canvas(size, size), W = size, H = size / 2, X = (z) => ((z + 2.9) / 5.8) * W;
  for (const side of [0, 1]) {               // upper half: left side; lower half: right side
    g.save(); g.translate(0, side * H);
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    const Y = (y) => H - y * H;
    g.fillStyle = base; g.fillRect(0, 0, W, H);
    const poly = (color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([z, y], i) => (i ? g.lineTo(X(z), Y(y)) : g.moveTo(X(z), Y(y)))); g.fill(); };
    poly(second, [[-2.9, 0], [-2.9, 0.62], [-1.7, 0.5], [-0.7, 0.3], [0.5, 0.2], [1.4, 0.3], [2.9, 0.18], [2.9, 0]]);
    poly(accent, [[-2.9, 0.62], [-1.7, 0.5], [-0.7, 0.3], [0.5, 0.2], [1.4, 0.3], [2.9, 0.18], [2.9, 0.2], [1.4, 0.325], [0.5, 0.225], [-0.7, 0.325], [-1.7, 0.525], [-2.9, 0.655]]);
    poly(second, [[-0.1, 1], [-0.62, 1], [-1.05, 0.68], [-0.75, 0.68]]);
    poly(accent, [[-0.66, 1], [-0.7, 1], [-1.13, 0.68], [-1.09, 0.68]]);
    poly(second, [[2.62, 1], [2.9, 1], [2.9, 0], [2.72, 0]]);
    // On the left side +z runs to the viewer's left, so lettering is flipped there.
    const text = (str, z, y, h, color, wide = 1, style = '800') => {
      g.save(); g.translate(X(z), Y(y)); g.scale((side === 0 ? -1 : 1) * wide * (W / 5.8) / H, 1);
      g.font = `${style} ${h * H}px Geist, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(str, 0, 0); g.restore();
    };
    text(sponsor, -0.52, 0.46, 0.13, '#fff');
    text(String(number), -1.5, 0.79, 0.15, '#fff', 1, 'italic 900');
    text(sponsor, -2.38, 0.68, 0.075, '#fff');
    text(String(number), 1.95, 0.36, 0.1, '#fff', 1, 'italic 900');
    text('HARSHIL PATEL', 1.0, 0.5, 0.055, '#fff');
    text('FlowLite', 1.02, 0.37, 0.05, 'rgba(255,255,255,.9)');
    g.restore();
  }
  const t = texture(c); t.flipY = true; return t;
}

function carbonTexture() {
  const [c, g] = canvas(64, 64);
  g.fillStyle = '#8c8c8c'; g.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const on = ((x + y) & 3) < 2; const gr = g.createLinearGradient(x * 8, y * 8, x * 8 + (on ? 8 : 0), y * 8 + (on ? 0 : 8)); gr.addColorStop(0, '#777'); gr.addColorStop(0.5, on ? '#fff' : '#bbb'); gr.addColorStop(1, '#777'); g.fillStyle = gr; g.fillRect(x * 8, y * 8, 8, 8); }
  const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14); return t;
}

let shared = null;
function materials() {
  if (shared) return shared;
  const fine = grain(256, 0.9); fine.repeat.set(6, 6); const k = (v) => new THREE.Vector2(v, v), car = (m) => enhance(m, 'car');
  const tyre = (kind) => { const t = tyreMaps(kind); return car(new THREE.MeshStandardMaterial({ ...t, normalScale: k(0.9), color: '#d2d2d4', roughness: kind === 'inter' ? 0.62 : 0.83, side: THREE.DoubleSide })); };
  shared = {
    black: car(new THREE.MeshPhysicalMaterial({ color: '#2b2c30', map: carbonTexture(), roughness: 0.45, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.18, side: THREE.DoubleSide })),
    trim: car(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, normalMap: fine, normalScale: k(0.45), side: THREE.DoubleSide })),
    arms: car(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide })),
    medium: tyre('medium'), inter: tyre('inter'), panel: panelNormal(2048),
    rim: car(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide })),
    face: car(new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: 0.5 })), disc: discTexture(), led: lightTexture(),
  };
  return shared;
}

/* A drivable car: body, four sprung corners, steerable hubs, spinning wheels,
   moving flap, and hands on a wheel that turns. */
export function createCar(livery, level = 'high') {
  const root = new THREE.Group(), body = new THREE.Group(), M = materials(), lods = {};
  const map = liveryTexture({ ...livery, size: level === 'high' ? 4096 : 1024 });
  const paint = enhance(new THREE.MeshPhysicalMaterial({ map, normalMap: M.panel, normalScale: new THREE.Vector2(0.5, 0.5), vertexColors: true, roughness: 0.55, metalness: 0, specularIntensity: 0.35, clearcoat: 0.9, clearcoatRoughness: 0.035, side: THREE.DoubleSide }), 'paint');
  const light = new THREE.MeshStandardMaterial({ color: '#200', map: M.led, emissive: '#ff1408', emissiveMap: M.led, emissiveIntensity: 0.4 });
  const visor = enhance(new THREE.MeshPhysicalMaterial({ map: helmetTexture({ base: livery.base, number: livery.number }), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.02 }), 'car');
  const hot = new THREE.MeshStandardMaterial({ map: M.disc, roughness: 0.55, metalness: 0.3, emissive: '#ff3a08', emissiveMap: M.disc, emissiveIntensity: 0, side: THREE.DoubleSide });
  root.add(body);
  const hubs = WHEELS.map((w) => { const hub = new THREE.Group(), lean = new THREE.Group(), spin = new THREE.Group(), arms = new THREE.Group(), side = Math.sign(w.x), P = pivotOf(w.front); hub.position.set(w.x, TYRE_R, w.z); lean.rotation.z = side * (w.front ? 0.05 : 0.026); hub.add(lean); lean.add(spin); root.add(hub); arms.position.set(side * P[0], P[1], P[2]); body.add(arms); return { hub, lean, spin, arms, side, ...w }; });
  const flaps = [], tyres = []; let compound = 'medium', heat = 0;
  const build = (lv) => {
    const G = carGeometry(lv), set = [], fine = lv === 'high';
    const add = (parent, geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = fine; parent.add(m); set.push(m); return m; };
    add(body, G.paint, paint); add(body, G.black, M.black); add(body, G.trim, M.trim); add(body, G.helmet, visor).name = 'helmet';
    add(body, G.light, light, false);
    const flap = add(body, G.flap, paint); flap.position.set(...FLAP_PIVOT); flaps.push(flap);
    hubs.forEach((h) => { const g = h.front ? G.front : G.rear, turn = h.side < 0 ? Math.PI : 0, a = h.front ? G.armsF : G.armsR; const t = add(h.spin, g.tyre, M[compound]); tyres.push(t); t.rotation.y = turn; add(h.spin, g.rim, M.rim).rotation.y = turn; add(h.arms, h.side > 0 ? a.left : a.right, M.arms, fine);
      if (fine) { add(h.spin, g.disc, hot, false).rotation.y = turn; const u = add(h.lean, h.front ? G.hubF : G.hubR, M.arms); if (h.side < 0) u.scale.x = -1; } });
    lods[lv] = set;
  };
  build(level);
  let wheelGroup = null; const fore = [];
  if (level === 'high') {
    const G = carGeometry('high'); wheelGroup = new THREE.Group(); wheelGroup.position.set(0, 0.585, 0.485); wheelGroup.rotation.order = 'XYZ'; wheelGroup.rotation.x = -0.32;
    wheelGroup.add(new THREE.Mesh(G.steering, M.trim)); const face = new THREE.Mesh(new THREE.PlaneGeometry(0.182, 0.12).rotateY(Math.PI).translate(0, 0.004, -0.0125), M.face); wheelGroup.add(face); body.add(wheelGroup);
    for (const s of [1, -1]) { const m = new THREE.Mesh(G.forearm, M.trim); m.castShadow = true; m.position.set(s * 0.198, 0.455, 0.225); body.add(m); fore.push([m, s]); }
  }
  const wrist = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  return {
    root, body, hubs, wheel: wheelGroup, light, paint, map, flaps, lods,
    addLod(lv) { if (!lods[lv]) build(lv); },
    show(lv) { for (const k in lods) for (const m of lods[k]) m.visible = k === lv; },
    setTyres(kind) { if (kind === compound) return; compound = kind; tyres.forEach((t) => { t.material = M[kind]; }); },
    /* Brake discs glow after hard stops and cool on the straights. */
    heat(brake, dt) { heat += ((brake > 0.2 ? 1 : 0) - heat) * Math.min(1, dt * (brake > 0.2 ? 1.6 : 0.7)); hot.emissiveIntensity = heat * heat * 5; },
    /* Hands follow the wheel; elbows stay put. */
    turn(a) { if (!wheelGroup) return; a = Math.max(-1.75, Math.min(1.75, a)); wheelGroup.rotation.z = a; for (const [m, s] of fore) { wrist.set(s * 0.182, -0.07, -0.056).applyEuler(wheelGroup.rotation).add(wheelGroup.position).sub(m.position); m.scale.set(1, 1, wrist.length()); m.quaternion.setFromUnitVectors(Z, wrist.normalize()); } },
    /* lift: how far each wheel moves against the road; drop: how far the body sits over it. */
    travel(i, lift, drop) { const h = hubs[i]; h.hub.position.y = TYRE_R + lift; h.arms.rotation.z = h.side * Math.atan((lift - drop) / 0.55); },
  };
}
