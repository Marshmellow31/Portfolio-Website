/* Close-range parts: wheels, brakes, suspension corners, cockpit interior and
   steering wheel, with the textures that belong to them. */
import * as THREE from 'three';
import { grid, merge, tube, lathe, box, lerp, mirror } from './mesh.js';
import { canvas, tex, normalMap, heightOf, rnd } from './textures.js';

export const TYRE_R = 0.36, RIM = 0.232;
const TAU = Math.PI * 2, STEEL = [0.42, 0.43, 0.45], DARK = [0.03, 0.031, 0.034], GOLD = [0.62, 0.4, 0.12];
const V = (p) => new THREE.Vector3(...p);
const tint = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const pin = (p, r, h, c, axis = 'x', seg = 12) => { const g = new THREE.CylinderGeometry(r, r, h, seg); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return tint(g.translate(...p), c); };
const ball = (p, r, c, s = [1, 1, 1], seg = 14) => tint(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.7)).scale(...s).translate(...p), c);

/* ── Tyre and rim, outer face towards +x ── */
export function wheelParts(w, detail) {
  const h = w / 2, R = TYRE_R, n = detail ? 9 : 3, half = [[h - 0.034, RIM - 0.004, 0], [h - 0.012, RIM + 0.008, 0.04], [h - 0.003, RIM + 0.026, 0.14], [h + 0.005, RIM + 0.06, 0.4], [h + 0.003, R - 0.044, 0.72]];
  if (!detail) half.splice(1, 2);
  for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI * 0.5; half.push([h - 0.034 + 0.036 * Math.cos(a), R - 0.044 + 0.041 * Math.sin(a), lerp(0.72, 1, i / n)]); }
  const crown = detail ? [0.72, 0.4] : [0.5], tread = crown.map((k) => [(h - 0.034) * k, R - 0.003 + 0.003 * (1 - k * k), 1]);
  const left = [...half, ...tread], prof = [...left, [0, R, 1], ...left.map(([x, r, v]) => [-x, r, v]).reverse()], m = prof.length, side = half.length;
  const around = detail ? 84 : 22, tyre = lathe(prof.map(([x, r]) => [x, r]), around, null, (p, r, c) => {
    const i = Math.round(c * (m - 1)); if (i < side) return [1 - r, prof[i][2] * 0.5]; if (i >= m - side) return [r, prof[i][2] * 0.5]; return [r * 4, 0.5 + 0.5 * (p[0] + h) / w];
  });
  const f = h - 0.03, parts = [lathe([[f + 0.016, RIM - 0.001], [f + 0.018, RIM - 0.012], [f + 0.01, RIM - 0.02], [f - 0.012, RIM - 0.027], [f - 0.06, RIM - 0.032], [-f + 0.02, RIM - 0.03], [-f, RIM]], detail ? 72 : 20, (p) => (Math.hypot(p[1], p[2]) > RIM - 0.016 && p[0] > 0 ? STEEL : [0.075, 0.077, 0.082]))];
  const blade = (a0, a1, r0, r1, wide, thick) => { const rows = []; for (let i = 0; i <= 8; i++) { const t = i / 8, a = lerp(a0, a1, t), r = lerp(r0, r1, t), cx = f - 0.008 - 0.03 * Math.sin(t * Math.PI) - 0.004 * t, c = Math.cos(a), s = Math.sin(a), k = 1 + 0.7 * (2 * t - 1) ** 4; rows.push(Array.from({ length: 11 }, (_, j) => { const q = (j / 10) * TAU, u = Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** 0.6 * wide * k, v = Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** 0.7 * thick; return [cx + v, c * r - s * u, s * r + c * u]; })); } return grid(rows, { loop: true, color: () => [0.13, 0.133, 0.14] }); };
  if (detail) {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; parts.push(blade(a, a - 0.13, 0.05, RIM - 0.026, 0.0085, 0.011), blade(a, a + 0.13, 0.05, RIM - 0.026, 0.0085, 0.011)); }
    parts.push(lathe([[f - 0.05, 0.066], [f - 0.004, 0.064], [f + 0.004, 0.054], [f + 0.004, 0.04]], 40, () => [0.16, 0.163, 0.17]), tint(new THREE.CylinderGeometry(0.041, 0.043, 0.03, 6).rotateZ(Math.PI / 2).translate(f + 0.012, 0, 0), [0.75, 0.05, 0.02]), pin([f + 0.026, 0, 0], 0.024, 0.02, STEEL, 'x', 20), pin([f + 0.037, 0, 0], 0.013, 0.006, DARK, 'x', 16));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.26; parts.push(pin([f + 0.003, Math.cos(a) * 0.053, Math.sin(a) * 0.053], 0.0045, 0.01, GOLD, 'x', 8)); }
    parts.push(tube([[f + 0.01, 0.2, 0.012], [f + 0.018, 0.182, 0.012]], 0.004, 0.004, 1, 8, GOLD));
  } else parts.push(lathe([[f - 0.02, RIM - 0.03], [f - 0.035, 0.12], [f - 0.01, 0.05], [f, 0]], 16, (p) => (Math.hypot(p[1], p[2]) < 0.06 ? [0.6, 0.04, 0.02] : [0.07, 0.072, 0.078])));
  const d = f - 0.092, disc = detail ? lathe([[d - 0.016, 0.07], [d - 0.016, 0.166], [d - 0.012, 0.17], [d + 0.012, 0.17], [d + 0.016, 0.166], [d + 0.016, 0.07]], 64, null, (p) => [p[1] / 0.36 + 0.5, p[2] / 0.36 + 0.5]) : null;
  return { tyre, rim: merge(parts), disc };
}

/* Parts that steer but don't spin: upright, brake drum and scoop, caliper. */
export function upright(front, w) {
  const h = w / 2, f = h - 0.03, x = -(h + 0.012), g = [];
  g.push(lathe([[x - 0.055, 0.03], [x - 0.058, 0.15], [x - 0.04, 0.186], [x + 0.03, 0.206], [x + 0.06, 0.206], [x + 0.06, 0.19]], 44, () => DARK));
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU; g.push(pin([x - 0.057, Math.cos(a) * 0.142, Math.sin(a) * 0.142], 0.0036, 0.008, STEEL, 'x', 6)); }
  // forward scoop, with a real mouth
  const mouth = (z, k) => Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU, s = Math.sin(a), q = Math.cos(a); return [x - 0.075 + Math.sign(q) * Math.abs(q) ** 0.5 * 0.034 * k, 0.03 + Math.sign(s) * Math.abs(s) ** 0.5 * 0.082 * k, z]; });
  g.push(grid([mouth(0.12, 0.72), mouth(0.2, 0.86), mouth(0.222, 0.93), mouth(0.218, 1), mouth(0.12, 1.05), mouth(0.0, 0.95), mouth(-0.1, 0.55)], { loop: true, color: (p, r) => (r < 2 ? [0.004, 0.004, 0.005] : DARK) }));
  for (const [y, l] of [[0.215, 0.2], [0.17, 0.16], [-0.17, 0.15]]) g.push(grid(Array.from({ length: 7 }, (_, i) => { const t = i / 6, z = lerp(l / 2, -l / 2, t), u = y + 0.018 * Math.sin(t * 2.4); return [[x + 0.03, u, z], [x - 0.05, u + 0.004, z], [x - 0.115, u + 0.012 + 0.012 * t, z]]; }), { color: () => DARK }));
  // clevises where the arms meet the upright
  for (const [y, z] of front ? [[0.14, 0], [-0.13, 0.02], [0.02, 0.12]] : [[0.14, 0], [-0.15, 0], [0.0, 0.02]]) g.push(box(0.05, 0.034, 0.05, x - 0.075, y, z, STEEL), pin([x - 0.085, y, z], 0.0085, 0.05, GOLD, 'y', 10));
  // caliper, six pistons, seen through the spokes
  const c = f - 0.092, cal = [0.55, 0.06, 0.02]; for (let i = 0; i < 5; i++) { const a = -0.5 + i * 0.2; g.push(box(0.074, 0.05, 0.034, c, Math.sin(a) * 0.155, -Math.cos(a) * 0.155, cal, [-a, 0, 0])); } for (let i = 0; i < 3; i++) { const a = -0.35 + i * 0.28; g.push(pin([c + 0.039, Math.sin(a) * 0.152, -Math.cos(a) * 0.152], 0.013, 0.01, STEEL, 'x', 14)); }
  g.push(tube([[x - 0.05, 0.05, -0.12], [x - 0.02, 0.09, -0.17], [c, 0.07, -0.165]], 0.0045, 0.0045, 10, 6, [0.6, 0.05, 0.02]));
  return merge(g);
}

/* One corner's arms, modelled around the inner pivot so the whole set swings
   as the wheel rises and falls. Aerofoil sections, fork ends, visible joints. */
const PIVOT = { front: [0.16, 0.36, 1.8], rear: [0.12, 0.33, -1.8] };
export const pivotOf = (front) => (front ? PIVOT.front : PIVOT.rear);
export function corner(front, detail) {
  const f = front ? 1.8 : -1.8, g = [], P = pivotOf(front);
  const arm = (a, b, chord = 0.03, thick = 0.0085, c = [0.05, 0.051, 0.056]) => { const A = V(a), B = V(b), t = B.clone().sub(A).normalize(), fwd = new THREE.Vector3(0, 0, 1).addScaledVector(t, -t.z).normalize(), up = new THREE.Vector3().crossVectors(fwd, t), n = detail ? 14 : 2, m = detail ? 16 : 7; g.push(grid(Array.from({ length: n + 1 }, (_, i) => { const k = i / n, o = A.clone().lerp(B, k), e = Math.min(k, 1 - k) * 9, sc = detail ? 1 - 0.38 * Math.exp(-e * 1.6) : 1, th = detail ? 1 + 0.5 * Math.exp(-e) : 1; return Array.from({ length: m + 1 }, (_, j) => { const q = (j / m) * TAU, z = Math.cos(q), y = Math.sin(q) * (z > 0 ? Math.sqrt(1 - z * z * 0.2) : (1 + z) ** 0.55 * 0.9 + 0.1); return o.clone().addScaledVector(fwd, z * chord * sc).addScaledVector(up, y * thick * th).toArray(); }); }), { loop: true, flip: true, color: () => c }));
    if (detail) for (const [k, r] of [[0.02, 0.012], [0.985, 0.0125]]) { const o = A.clone().lerp(B, k); g.push(ball(o.toArray(), r, STEEL, [1, 1, 1], 12), pin(o.toArray(), 0.0055, 0.04, GOLD, 'y', 8)); } };
  if (front) {
    arm([0.16, 0.43, f + 0.2], [0.7, 0.5, f + 0.01]); arm([0.17, 0.47, f - 0.25], [0.7, 0.5, f - 0.01]); arm([0.15, 0.24, f + 0.24], [0.7, 0.23, f + 0.03]); arm([0.18, 0.24, f - 0.29], [0.7, 0.23, f + 0.01]);
    arm([0.16, 0.45, f - 0.03], [0.68, 0.26, f - 0.01], 0.017, 0.012); arm([0.16, 0.36, f + 0.22], [0.69, 0.38, f + 0.13], 0.018, 0.0085);
  } else {
    arm([0.13, 0.4, f + 0.34], [0.62, 0.5, f + 0.01]); arm([0.1, 0.38, f - 0.2], [0.62, 0.5, f - 0.01]); arm([0.14, 0.2, f + 0.38], [0.62, 0.21, f + 0.01]); arm([0.1, 0.22, f - 0.22], [0.62, 0.21, f - 0.01]);
    arm([0.13, 0.43, f + 0.13], [0.6, 0.25, f + 0.03], 0.015, 0.012); arm([0.1, 0.3, f - 0.24], [0.61, 0.34, f - 0.13], 0.016, 0.0085);
    // driveshaft in its shroud, with ribbed boots
    g.push(tube([[0.06, 0.32, f], [0.6, 0.36, f]], 0.017, 0.017, 1, 14, [0.2, 0.2, 0.21]));
    if (detail) for (const x0 of [0.1, 0.52]) { const b = lathe(Array.from({ length: 13 }, (_, i) => [i * 0.0058, 0.038 + (i % 2 ? 0.006 : -0.004) - Math.abs(i - 6) * 0.0014]), 22, () => [0.018, 0.018, 0.02]); b.rotateZ(0.074).translate(x0, 0.322 + (x0 - 0.06) * 0.074, f); g.push(b); }
  }
  if (detail) { const o = front ? 0.17 : 0.12; g.push(tube([[o, 0.41, f - 0.13], [0.34, 0.452, f - 0.1], [0.52, 0.478, f - 0.06], [0.68, 0.44, f - 0.09]], 0.0048, 0.0048, 18, 7, [0.35, 0.04, 0.02]), tube([[o, 0.4, f - 0.15], [0.36, 0.446, f - 0.12], [0.54, 0.47, f - 0.075], [0.67, 0.4, f - 0.1]], 0.004, 0.004, 18, 7, [0.02, 0.06, 0.2])); }
  const m = merge(g); m.translate(-P[0], -P[1], -P[2]); return { left: m, right: mirror(m) };
}

/* ── Cockpit ── */
export function interior(openingAt, rimY) {
  const g = [], suit = [0.045, 0.048, 0.06], pad = [0.028, 0.029, 0.033], strap = [0.62, 0.13, 0.012], both = (fn) => { fn(1); fn(-1); };
  const pts = []; for (let i = 0; i <= 28; i++) { const z = 0.24 + 0.462 * Math.cos((i / 28) * Math.PI); pts.push([openingAt(z) + 0.008, rimY(z) + 0.003, z]); }
  g.push(tube([...pts, ...pts.slice(1, -1).reverse().map(([x, y, z]) => [-x, y, z]), pts[0]], 0.0075, 0.0065, 110, 8, [0.012, 0.012, 0.013]));
  // torso, collar, legs down into the tub
  g.push(tube([[0, 0.26, 0.09], [0, 0.44, 0.03], [0, 0.56, -0.01], [0, 0.625, -0.03]], 0.175, 0.112, 14, 26, suit), ball([0, 0.6, -0.015], 0.17, suit, [1.06, 0.42, 0.62], 22), tube([[0.05, 0.655, 0.05], [0.066, 0.655, 0], [0.04, 0.655, -0.05], [-0.04, 0.655, -0.05], [-0.066, 0.655, 0], [-0.05, 0.655, 0.05]], 0.016, 0.018, 20, 8, [0.5, 0.1, 0.01]));
  both((s) => {
    g.push(tube([[s * 0.085, 0.3, 0.12], [s * 0.1, 0.4, 0.42], [s * 0.095, 0.36, 0.62], [s * 0.07, 0.27, 1.02]], 0.07, 0.068, 18, 14, suit));
    g.push(tube([[s * 0.15, 0.595, -0.01], [s * 0.185, 0.54, 0.07], [s * 0.2, 0.47, 0.17], [s * 0.198, 0.455, 0.22]], 0.05, 0.048, 14, 14, suit), ball([s * 0.198, 0.455, 0.225], 0.047, suit));
    // seat bolster, headrest, knee padding
    g.push(tube([[s * 0.17, 0.33, 0.16], [s * 0.2, 0.47, 0.03], [s * 0.198, 0.6, -0.075], [s * 0.17, 0.66, -0.12]], 0.028, 0.034, 16, 10, pad));
    g.push(tube([[s * 0.205, 0.64, 0.2], [s * 0.21, 0.662, 0.08], [s * 0.196, 0.7, -0.07], [s * 0.12, 0.735, -0.18], [0, 0.745, -0.21]], 0.026, 0.042, 26, 12, pad));
    g.push(tube([[s * 0.196, 0.565, 0.34], [s * 0.186, 0.565, 0.48], [s * 0.152, 0.57, 0.6]], 0.011, 0.045, 12, 10, pad));
    // six-point harness and HANS yoke
    g.push(tube([[s * 0.062, 0.7, -0.13], [s * 0.07, 0.668, -0.02], [s * 0.068, 0.61, 0.082], [s * 0.052, 0.51, 0.13], [s * 0.022, 0.42, 0.158]], 0.026, 0.0035, 26, 8, strap), tube([[s * 0.17, 0.36, 0.1], [s * 0.1, 0.385, 0.165], [s * 0.025, 0.405, 0.17]], 0.004, 0.022, 14, 8, strap), box(0.03, 0.022, 0.006, s * 0.056, 0.53, 0.13, STEEL, [-0.35, 0, 0]));
    g.push(tube([[s * 0.064, 0.655, 0.09], [s * 0.088, 0.672, 0.01], [s * 0.076, 0.7, -0.07], [0, 0.712, -0.115]], 0.022, 0.007, 20, 8, [0.02, 0.02, 0.022]));
    g.push(tube([[s * 0.118, 0.735, 0.005], [s * 0.1, 0.7, -0.05], [s * 0.076, 0.694, -0.08]], 0.005, 0.002, 8, 6, [0.5, 0.42, 0.05]));
  });
  g.push(pin([0, 0.405, 0.176], 0.027, 0.016, STEEL, 'z', 22), pin([0, 0.405, 0.187], 0.017, 0.006, [0.6, 0.04, 0.02], 'z', 18));
  // drink hose, radio lead, side switches
  g.push(tube([[0.045, 0.675, 0.1], [0.1, 0.63, 0.1], [0.165, 0.56, 0.05], [0.16, 0.48, -0.05]], 0.003, 0.003, 18, 7, [0.16, 0.165, 0.175]), tube([[-0.09, 0.71, 0.05], [-0.14, 0.66, 0.03], [-0.17, 0.58, 0.0]], 0.003, 0.003, 14, 6, [0.01, 0.01, 0.01]));
  g.push(box(0.008, 0.045, 0.11, -0.196, 0.6, 0.3, [0.03, 0.03, 0.034])); [[0.6, 0.04, 0.02], [0.05, 0.4, 0.1], [0.7, 0.45, 0.03]].forEach((c, i) => g.push(pin([-0.19, 0.607, 0.335 - i * 0.034], 0.0085, 0.01, c, 'x', 12)));
  // dash cowl and column behind the wheel
  g.push(tube([[-0.12, 0.602, 0.625], [-0.06, 0.628, 0.63], [0, 0.635, 0.632], [0.06, 0.628, 0.63], [0.12, 0.602, 0.625]], 0.045, 0.012, 16, 10, [0.02, 0.02, 0.022]), tube([[0, 0.565, 0.5], [0, 0.535, 0.75]], 0.022, 0.022, 1, 14, [0.12, 0.12, 0.13]));
  return merge(g);
}
export function forearm() { const g = lathe([[0, 0.043], [0.25, 0.049], [0.7, 0.041], [1, 0.033]], 18, () => [0.045, 0.048, 0.06]); g.rotateY(-Math.PI / 2); return g; }   // unit length along +z

/* Wheel with rotaries, buttons, paddles and gloved hands that turn with it. */
export function steering() {
  const c = [0.022, 0.0225, 0.025], g = [], shape = new THREE.Shape(); const o = [[-0.098, 0.036], [-0.09, 0.062], [-0.06, 0.07], [0.06, 0.07], [0.09, 0.062], [0.098, 0.036], [0.092, -0.03], [0.07, -0.062], [-0.07, -0.062], [-0.092, -0.03]]; o.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y))); shape.closePath();
  const ex = new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 4 }); ex.translate(0, 0, -0.009); ex.setIndex(Array.from({ length: ex.attributes.position.count }, (_, i) => i)); g.push(tint(ex, c), pin([0, 0, 0.034], 0.03, 0.045, STEEL, 'z', 24), pin([0, 0, 0.052], 0.036, 0.008, GOLD, 'z', 24));
  for (const s of [1, -1]) {
    g.push(tube([[s * 0.092, 0.062, 0], [s * 0.128, 0.058, -0.003], [s * 0.144, 0.034, -0.007], [s * 0.146, 0, -0.009], [s * 0.139, -0.036, -0.007], [s * 0.118, -0.058, -0.003], [s * 0.08, -0.058, 0]], 0.0125, 0.0165, 30, 14, [0.032, 0.033, 0.037]));
    g.push(box(0.062, 0.05, 0.003, s * 0.083, 0.022, 0.034, [0.05, 0.05, 0.055], [0, s * 0.12, 0]), box(0.055, 0.03, 0.003, s * 0.078, -0.032, 0.036, [0.05, 0.05, 0.055], [0, s * 0.12, 0]));
    // glove: back of the hand, four fingers round the grip, thumb on top
    const glove = [0.55, 0.115, 0.012], palm = [0.05, 0.052, 0.06]; g.push(ball([s * 0.17, -0.004, -0.012], 0.034, glove, [0.72, 1.25, 0.95], 18), tube([[s * 0.176, -0.03, -0.018], [s * 0.18, -0.052, -0.036], [s * 0.182, -0.072, -0.058]], 0.03, 0.029, 10, 14, palm));
    for (let i = 0; i < 4; i++) { const y = 0.03 - i * 0.0195; g.push(tube([[s * 0.176, y, -0.002], [s * 0.172, y, 0.018], [s * 0.152, y + 0.001, 0.026], [s * 0.13, y + 0.002, 0.018], [s * 0.124, y + 0.002, 0.004]], 0.0092, 0.0092, 14, 10, glove), ball([s * 0.124, y + 0.002, 0.003], 0.0092, palm)); }
    g.push(tube([[s * 0.166, 0.016, -0.026], [s * 0.148, 0.034, -0.029], [s * 0.126, 0.044, -0.024], [s * 0.112, 0.047, -0.019]], 0.0105, 0.0105, 14, 10, glove), ball([s * 0.111, 0.047, -0.0185], 0.0105, palm));
  }
  const button = (x, y, c0, r = 0.0062) => g.push(tint(new THREE.CylinderGeometry(r + 0.002, r + 0.0026, 0.006, 18).rotateX(Math.PI / 2).translate(x, y, -0.0135), [0.02, 0.02, 0.022]), tint(new THREE.CylinderGeometry(r, r, 0.007, 18).rotateX(Math.PI / 2).translate(x, y, -0.0165), c0));
  BUTTONS.forEach(([x, y, , k]) => button(x, y, k)); ROTARY.forEach(([x, y, , k]) => { const n = 26, r = 0.0125; g.push(tint(new THREE.CylinderGeometry(r, r * 1.08, 0.013, n).rotateX(Math.PI / 2).translate(x, y, -0.0185), [0.03, 0.03, 0.033]), box(0.0022, r * 0.9, 0.0145, x, y + r * 0.5, -0.0188, k)); for (let i = 0; i < n; i += 2) { const a = (i / n) * TAU; g.push(box(0.002, 0.002, 0.012, x + Math.cos(a) * r * 1.05, y + Math.sin(a) * r * 1.05, -0.0185, [0.06, 0.06, 0.065])); } });
  return merge(g);
}
const BUTTONS = [[0.067, 0.047, 'PIT', [0.8, 0.03, 0.02]], [0.088, 0.04, 'DRS', [0.05, 0.6, 0.12]], [0.067, 0.021, 'N', [0.05, 0.25, 0.8]], [0.088, 0.013, 'RAD', [0.75, 0.75, 0.75]], [-0.067, 0.047, 'BOX', [0.9, 0.5, 0.02]], [-0.088, 0.04, 'OT', [0.85, 0.03, 0.35]], [-0.067, 0.021, '+1', [0.05, 0.55, 0.6]], [-0.088, 0.013, '−1', [0.7, 0.65, 0.05]]];
const ROTARY = [[0.045, -0.04, 'DIFF', [0.9, 0.45, 0.02]], [0, -0.044, 'STRAT', [0.9, 0.9, 0.9]], [-0.045, -0.04, 'BBAL', [0.05, 0.4, 0.9]], [0.078, -0.02, 'TYRE', [0.8, 0.7, 0.03]], [-0.078, -0.02, 'ERS', [0.05, 0.6, 0.15]]];
/* Printed face behind the controls. Viewed from the seat, +x is on the left. */
export function faceTexture() {
  const W = 1024, H = 700, [c, g] = canvas(W, H), X = (x) => (0.5 - x / 0.2) * W, Y = (y) => (0.5 - (y - 0.004) / 0.137) * H;
  for (let y = 0; y < H; y += 8) for (let x = 0; x < W; x += 8) { const on = ((x + y) / 8) & 2; g.fillStyle = on ? '#1b1c1f' : '#121315'; g.fillRect(x, y, 8, 8); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeStyle = '#d8dade'; g.fillStyle = '#e8eaed';
  BUTTONS.forEach(([x, y, t, k]) => { g.strokeStyle = `rgb(${k.map((v) => Math.round(90 + v * 165)).join()})`; g.lineWidth = 5; g.beginPath(); g.arc(X(x), Y(y), 52, 0, 7); g.stroke(); g.font = '700 27px Geist, Arial'; g.fillText(t, X(x), Y(y) + 69); });
  ROTARY.forEach(([x, y, t]) => { g.strokeStyle = '#cfd2d6'; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + (i - 5.5) * 0.42; g.beginPath(); g.moveTo(X(x) + Math.cos(a) * 76, Y(y) + Math.sin(a) * 76); g.lineTo(X(x) + Math.cos(a) * 88, Y(y) + Math.sin(a) * 88); g.stroke(); } g.font = '700 26px Geist, Arial'; g.fillText(t, X(x), Y(y) - 102); });
  return tex(c, { repeat: false });
}

/* ── Textures ── */
export function tyreMaps(kind = 'medium') {
  const W = 2048, H = 1024, [c, g] = canvas(W, H), [hc, hg] = canvas(W, H), inter = kind === 'inter', ink = inter ? '#2fc35c' : '#ffd21f', name = inter ? 'INTERMEDIATE' : 'MEDIUM';
  g.fillStyle = '#1b1b1d'; g.fillRect(0, 0, W, H); hg.fillStyle = '#808080'; hg.fillRect(0, 0, W, H);
  // tread, upper half: worn rubber, or grooves for the wet
  for (let i = 0; i < 26000; i++) { const v = 16 + rnd() * 34, x = rnd() * W, y = rnd() * 512, l = 4 + rnd() * 16; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.fillRect(x, y, l, 1.6); const k = 105 + rnd() * 60; hg.fillStyle = `rgba(${k},${k},${k},.5)`; hg.fillRect(x, y, l, 2); }
  for (const y of [60, 452]) { const q = g.createLinearGradient(0, y - 60, 0, y + 60); q.addColorStop(0, 'rgba(70,68,66,0)'); q.addColorStop(0.5, 'rgba(78,75,72,.5)'); q.addColorStop(1, 'rgba(70,68,66,0)'); g.fillStyle = q; g.fillRect(0, y - 60, W, 120); }
  if (inter) for (const k of [g, hg]) { k.strokeStyle = k === g ? '#070708' : '#101010'; k.lineCap = 'round'; k.lineWidth = 15; for (const y of [196, 316]) { k.beginPath(); k.moveTo(0, y); k.lineTo(W, y); k.stroke(); } for (let i = -1; i < 17; i++) { const x = i * 128; k.lineWidth = 17; k.beginPath(); k.moveTo(x, 40); k.quadraticCurveTo(x + 50, 130, x + 120, 180); k.stroke(); k.beginPath(); k.moveTo(x + 64, 472); k.quadraticCurveTo(x + 114, 382, x + 184, 332); k.stroke(); k.lineWidth = 10; k.beginPath(); k.moveTo(x + 20, 215); k.lineTo(x + 80, 297); k.stroke(); } }
  // sidewall, lower half: bead at the bottom, shoulder at the top
  g.fillStyle = '#141416'; g.fillRect(0, 512, W, 512); for (let i = 0; i < 6000; i++) { const v = 14 + rnd() * 22; g.fillStyle = `rgba(${v},${v},${v + 1},.5)`; g.fillRect(rnd() * W, 512 + rnd() * 512, 20 + rnd() * 60, 1.4); }
  const line = (y, h, k) => { hg.fillStyle = k; hg.fillRect(0, y, W, h); }; line(512, 512, '#808080'); for (const y of [600, 612, 624, 906, 918, 930, 942]) line(y, 5, '#b8b8b8'); line(968, 12, '#d0d0d0'); line(655, 4, '#505050');
  const put = (k, t, x, y, f, color) => { k.fillStyle = color; k.font = f; k.textAlign = 'center'; k.textBaseline = 'middle'; for (const o of [0, W]) k.fillText(t, x + o, y); };
  for (const x of [256, 1280]) for (const k of [g, hg]) { const col = k === g ? ink : '#e6e6e6'; put(k, name, x, 742, `italic 900 ${inter ? 92 : 116}px Geist, Arial`, col); k.fillStyle = col; const s = inter ? 380 : 285; k.fillRect(x + s, 690, 1024 - s * 2, 13); put(k, inter ? '305/725-18' : '305/720-18', x + 512, 760, '700 46px Geist, Arial', k === g ? '#5b5d62' : '#d8d8d8'); put(k, 'RACING ONLY', x + 512, 846, '600 32px Geist, Arial', k === g ? '#45474b' : '#cccccc'); }
  const h = heightOf(hc); return { map: tex(c, { aniso: 16 }), normalMap: normalMap(h, W, H, inter ? 2.2 : 1.5) };
}
export function discTexture() { const [c, g] = canvas(512, 512); g.fillStyle = '#3a3a3d'; g.fillRect(0, 0, 512, 512); for (let r = 100; r < 240; r += 1.5) { g.strokeStyle = `rgba(${rnd() > 0.5 ? '150,150,155' : '20,20,22'},.16)`; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); } g.fillStyle = '#060607'; for (let i = 0; i < 44; i++) for (let k = 0; k < 4; k++) { const a = (i / 44) * TAU + k * 0.05, r = 138 + k * 26; g.beginPath(); g.arc(256 + Math.cos(a) * r, 256 + Math.sin(a) * r, 5, 0, 7); g.fill(); } return tex(c, { repeat: false }); }
/* Shut lines, fasteners and cooling louvres pressed into the bodywork. */
export function panelNormal(size = 2048) {
  const W = size, H = size / 2, [, g] = canvas(W, W), X = (z) => ((z + 2.9) / 5.8) * W, Y = (y) => H - y * H; g.fillStyle = '#a0a0a0'; g.fillRect(0, 0, W, W);
  for (const o of [0, H]) { g.save(); g.translate(0, o); g.strokeStyle = '#303030'; g.lineWidth = size / 900; const path = (p, dots) => { g.beginPath(); p.forEach(([z, y], i) => (i ? g.lineTo(X(z), Y(y)) : g.moveTo(X(z), Y(y)))); g.stroke(); if (dots) for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], l = Math.hypot(a[0] - b[0], a[1] - b[1]), n = Math.max(1, Math.round(l / 0.13)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; g.beginPath(); g.arc(X(a[0] + (b[0] - a[0]) * t), Y(a[1] + (b[1] - a[1]) * t - 0.02), size / 620, 0, 7); g.stroke(); } } };
    path([[1.58, 0], [1.55, 1]], true); path([[0.62, 0.3], [0.62, 1]], true); path([[-0.3, 0.68], [-1.2, 0.56], [-2.3, 0.4]], true); path([[-1.35, 0.42], [-1.42, 1]], true); path([[0.3, 0.17], [-0.6, 0.2], [-1.6, 0.17]], true); path([[-2.1, 0.44], [-2.1, 0.95]], false); path([[-0.55, 0.63], [-0.5, 0.18]], true);
    g.restore(); }
  const d = g.getImageData(0, 0, W, W).data, h = new Float32Array(W * W); for (let i = 0; i < h.length; i++) h[i] = d[i * 4] / 255; const t = normalMap(h, W, W, 1.6); t.anisotropy = 8; return t;
}
export function helmetTexture({ base = '#e8590c', number = 31 } = {}) {
  const W = 1024, H = 512, [c, g] = canvas(W, H); g.fillStyle = base; g.fillRect(0, 0, W, H);   // x runs round from the front, y from crown to chin
  for (const o of [0, W]) { g.fillStyle = '#f2f2ee'; g.fillRect(o - 62, 0, 124, 172); g.fillStyle = '#101114'; g.fillRect(o - 40, 0, 80, 172); }
  g.fillStyle = '#101114'; g.beginPath(); g.moveTo(250, 290); g.lineTo(512, 130); g.lineTo(774, 290); g.lineTo(774, 420); g.lineTo(250, 420); g.fill(); g.fillStyle = '#f2f2ee'; g.beginPath(); g.moveTo(250, 278); g.lineTo(512, 112); g.lineTo(774, 278); g.lineTo(774, 296); g.lineTo(512, 134); g.lineTo(250, 296); g.fill();
  g.fillStyle = '#17181b'; g.fillRect(0, 338, W, 174); g.fillStyle = base; g.fillRect(0, 352, W, 9);
  for (const o of [0, W]) { g.fillStyle = '#08090b'; g.beginPath(); g.roundRect(o - 236, 176, 472, 128, 34); g.fill(); g.strokeStyle = '#2c2e33'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#d6d7d9'; g.fillRect(o - 205, 180, 410, 24); g.fillStyle = '#101114'; g.font = '800 21px Geist, Arial'; g.textAlign = 'center'; g.fillText('paymatrix', o, 199); for (const s of [-1, 1]) { g.fillStyle = '#54575c'; g.beginPath(); g.arc(o + s * 226, 244, 13, 0, 7); g.fill(); } }
  g.fillStyle = '#fff'; g.font = 'italic 900 74px Geist, Arial'; g.textAlign = 'center'; g.fillText(number, 512, 330); return tex(c, { repeat: true });
}
export function lightTexture() { const [c, g] = canvas(64, 128); g.fillStyle = '#120000'; g.fillRect(0, 0, 64, 128); for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const q = g.createRadialGradient(8 + x * 16, 8 + y * 16, 1, 8 + x * 16, 8 + y * 16, 8); q.addColorStop(0, '#fff'); q.addColorStop(0.5, '#ff5a4a'); q.addColorStop(1, '#300'); g.fillStyle = q; g.fillRect(x * 16, y * 16, 16, 16); } return tex(c, { repeat: false }); }
