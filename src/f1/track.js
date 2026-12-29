/* The circuit as data: centreline, banking, run-off, racing line, and the
   speed each metre allows. No rendering here, so it can be tested in Node. */
export const CAR = { mass: 850, power: 735e3, drag: 1.42, lift: 4.1, mu: 1.72, air: 0.6, g: 9.81 };
export const STEP = 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const POINTS = [
  [-480, 0], [-200, 0], [100, 0], [330, 0], [416, 3], [440, 34], [418, 72], [345, 122], [272, 190], [238, 280], [272, 366], [360, 408],
  [475, 418], [590, 446], [655, 526], [632, 626], [535, 684], [380, 700], [180, 690], [-20, 700], [-215, 706], [-300, 704], [-332, 676], [-352, 636], [-392, 620], [-490, 600],
  [-592, 556], [-645, 474], [-612, 384], [-515, 350], [-395, 350], [-296, 346], [-262, 316], [-272, 280], [-330, 262], [-450, 232], [-575, 206],
  [-684, 160], [-724, 88], [-684, 18], [-590, 0],
];

function spline() {
  const n = POINTS.length, out = [];
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((k) => POINTS[(i + k + n) % n]);
    // centripetal, so uneven spacing never loops or kinks
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) ** 0.5;
    const t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
    for (let j = 0; j < 80; j++) {
      const t = t1 + (t2 - t1) * (j / 80);
      out.push([0, 1].map((c) => {
        const mix = (a, b, x, y) => (a * (y - t) + b * (t - x)) / (y - x);
        const A = mix(p0[c], p1[c], 0, t1), B = mix(p1[c], p2[c], t1, t2), C = mix(p2[c], p3[c], t2, t3);
        return mix(mix(A, B, 0, t2), mix(B, C, t1, t3), t1, t2);
      }));
    }
  }
  return out;
}

const blur = (a, r, passes = 2) => {
  const n = a.length; let s = a;
  for (let p = 0; p < passes; p++) {
    const o = new Float64Array(n); let sum = 0;
    for (let k = -r; k <= r; k++) sum += s[(k + n) % n];
    for (let i = 0; i < n; i++) { o[i] = sum / (2 * r + 1); sum += s[(i + r + 1) % n] - s[(i - r + n) % n]; }
    s = o;
  }
  return s;
};

export function buildTrack() {
  /* Resample to an even step and settle the curvature. */
  let raw = spline();
  for (let pass = 0; pass < 2; pass++) {
    const cum = [0], m = raw.length;
    for (let i = 0; i < m; i++) { const a = raw[i], b = raw[(i + 1) % m]; cum.push(cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = cum[m], N = Math.round(L / STEP), out = []; let k = 0;
    for (let i = 0; i < N; i++) { const s = (i / N) * L; while (cum[k + 1] < s) k++; const t = (s - cum[k]) / (cum[k + 1] - cum[k]), a = raw[k], b = raw[(k + 1) % m]; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    if (pass === 0) { const x = blur(out.map((p) => p[0]), 7, 3), z = blur(out.map((p) => p[1]), 7, 3); raw = out.map((_, i) => [x[i], z[i]]); } else raw = out;
  }
  const N = raw.length, at = (i) => ((i % N) + N) % N;
  const x = raw.map((p) => p[0]), z = raw.map((p) => p[1]);
  let len = 0; for (let i = 0; i < N; i++) len += Math.hypot(x[at(i + 1)] - x[i], z[at(i + 1)] - z[i]);
  const step = len / N, ang = new Float64Array(N), tx = new Float64Array(N), tz = new Float64Array(N);
  for (let i = 0; i < N; i++) { const dx = x[at(i + 1)] - x[at(i - 1)], dz = z[at(i + 1)] - z[at(i - 1)], l = Math.hypot(dx, dz); tx[i] = dx / l; tz[i] = dz / l; ang[i] = Math.atan2(dx, dz); }
  const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
  let curv = new Float64Array(N);
  for (let i = 0; i < N; i++) curv[i] = wrap(ang[at(i + 1)] - ang[at(i - 1)]) / (2 * step);   // positive turns left
  curv = blur(curv, 3, 2);
  const nx = tz.map((v) => v), nz = tx.map((v) => -v);                                      // left-hand normal
  const y = new Float64Array(N);
  for (let i = 0; i < N; i++) { const p = (i / N) * Math.PI * 2; y[i] = 7.5 * Math.sin(p - 0.5) + 4.2 * Math.sin(2 * p + 1.1) + 1.6 * Math.sin(5 * p) + 12; }
  const strong = blur(curv.map(Math.abs), 14, 2), signed = blur(curv, 14, 2);
  const half = strong.map((c) => 6.6 + clamp(c * 60, 0, 1) * 0.9);
  const bank = signed.map((c) => clamp(-c * 3, -0.045, 0.045));

  /* Run-off each side: wide outside corners, never into another part of the lap. */
  const edge = [1, -1].map((side) => {
    const want = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      // look back as well: cars leave the road after the corner, not at it
      let need = 0; for (let k = -25; k <= 12; k += 3) need = Math.max(need, -signed[at(i + k)] * side);
      let w = 11 + clamp(need * 1300, 0, 24);
      if (side === -1) { const s = i * step; if (s > 190 && s < 800) w = Math.min(w, 4.5); }     // pit wall
      want[i] = w;
    }
    const w = blur(want, 10, 2);
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j += 4) {
      let ds = Math.abs(i - j); ds = Math.min(ds, N - ds); if (ds * step < 130) continue;
      const dx = x[j] - x[i], dz = z[j] - z[i], lat = (dx * nx[i] + dz * nz[i]) * side, lon = Math.abs(dx * tx[i] + dz * tz[i]);
      if (lon < 12 && lat > 0) w[i] = Math.min(w[i], Math.max(4, lat / 2 - 7 - 5));
    }
    return blur(w, 6, 1);
  });

  /* Racing line: bend the path as little as possible, at ever finer scales. */
  const lat = new Float64Array(N);
  const px = (i) => x[i] + nx[i] * lat[i], pz = (i) => z[i] + nz[i] * lat[i];
  for (const [stride, passes] of [[30, 400], [18, 300], [10, 250], [5, 150]]) for (let p = 0; p < passes; p++) for (let i = 0; i < N; i++) {
    const a = at(i - stride), b = at(i + stride), c = at(i - 2 * stride), d = at(i + 2 * stride);
    const gx = (4 * (px(a) + px(b)) - px(c) - px(d)) / 6, gz = (4 * (pz(a) + pz(b)) - pz(c) - pz(d)) / 6;
    const lim = half[i] - 1.25;
    lat[i] = clamp(lat[i] + ((gx - x[i]) * nx[i] + (gz - z[i]) * nz[i] - lat[i]) * 0.6, -lim, lim);
  }
  const line = blur(lat, 4, 2), lx = new Float64Array(N), lz = new Float64Array(N);
  for (let i = 0; i < N; i++) { lx[i] = x[i] + nx[i] * line[i]; lz[i] = z[i] + nz[i] * line[i]; }
  let lineCurv = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = at(i - 3), b = at(i + 3), h1 = Math.atan2(lx[i] - lx[a], lz[i] - lz[a]), h2 = Math.atan2(lx[b] - lx[i], lz[b] - lz[i]); lineCurv[i] = wrap(h2 - h1) / (Math.hypot(lx[b] - lx[a], lz[b] - lz[a]) / 2); }
  lineCurv = blur(lineCurv, 3, 2);

  /* What the car can do there: tyres plus downforce, then braking and power. */
  const { mass, power, drag, lift, air, g } = CAR, speed = new Float64Array(N); let lap = 0;
  const profile = (mu) => {
  for (let i = 0; i < N; i++) { const k = Math.abs(lineCurv[i]) - (mu * air * lift) / mass; speed[i] = k > 1e-4 ? Math.min(94, Math.sqrt((mu * g) / k)) : 94; }
  const grip = (v, i) => { const a = mu * (g + (air * lift * v * v) / mass), c = v * v * Math.abs(lineCurv[i]); return Math.sqrt(Math.max(0, a * a - c * c)); };
  for (let pass = 0; pass < 2; pass++) {
    for (let i = N - 1; i >= 0; i--) { const v = speed[at(i + 1)], a = grip(v, i) * 0.92 + (air * drag * v * v) / mass; speed[i] = Math.min(speed[i], Math.sqrt(v * v + 2 * a * step)); }
    for (let i = 0; i < N; i++) { const v = Math.max(8, speed[at(i - 1)]), a = Math.min(grip(v, i) * 0.6, power / (mass * v)) - (air * drag * v * v) / mass; speed[i] = Math.min(speed[i], Math.sqrt(v * v + 2 * a * step)); }
  }
  lap = 0; for (let i = 0; i < N; i++) lap += step / speed[i];
  };
  profile(CAR.mu);

  const startS = 640;                                  // start line, along the main straight
  const T = { N, step, len, x, y, z, tx, tz, nx, nz, ang, curv, half, bank, left: edge[0], right: edge[1], line, lineCurv, speed, lap, startS, at };
  /* DRS zones: where the car is flat out for a long time. */
  T.drs = [];
  for (let i = 0, run = 0; i < N * 2; i++) { if (Math.abs(lineCurv[at(i)]) < 0.0016) run++; else { if (run * step > 330 && i - run < N) T.drs.push({ from: at(i - run) * step + 60, to: ((i) % N) * step }); run = 0; } }
  T.drs = T.drs.filter((d, i, a) => a.findIndex((e) => Math.abs(e.to - d.to) < 5) === i);
  T.corners = [];
  for (let i = 0; i < N; i++) { const c = Math.abs(curv[i]); if (c > 0.0075 && c >= Math.abs(curv[at(i - 1)]) && c > Math.abs(curv[at(i + 1)])) { const last = T.corners[T.corners.length - 1]; if (last && (i - last.i) * step < 45 && last.dir === Math.sign(curv[i])) { if (c > last.c) Object.assign(last, { i, c }); } else T.corners.push({ i, c, dir: Math.sign(curv[i]) }); } }
  T.sample = (s, out = {}) => {
    const f = (((s % len) + len) % len) / step, i = Math.floor(f) % N, j = at(i + 1), t = f - Math.floor(f), m = (a) => a[i] + (a[j] - a[i]) * t;
    out.i = i; out.x = m(x); out.y = m(y); out.z = m(z); out.nx = m(nx); out.nz = m(nz); out.tx = m(tx); out.tz = m(tz); out.ang = ang[i] + wrap(ang[j] - ang[i]) * t;
    out.half = m(half); out.bank = m(bank); out.left = m(edge[0]); out.right = m(edge[1]); out.line = m(line); out.curv = m(curv); out.speed = m(speed); out.lineCurv = m(lineCurv); out.grade = (y[j] - y[i]) / step;
    return out;
  };
  T.height = (p, l) => p.y + p.bank * clamp(l, -p.half, p.half) - Math.max(0, Math.abs(l) - p.half) * 0.012;
  /* Track position of a world point, starting from a nearby index. */
  T.locate = (px, pz, hint, out = {}) => {
    let best = -1, bd = Infinity;
    const scan = (a, b, k) => { for (let q = a; q <= b; q += k) { const i = at(q), d = (px - x[i]) ** 2 + (pz - z[i]) ** 2; if (d < bd) { bd = d; best = i; } } };
    if (hint >= 0) scan(hint - 8, hint + 12, 1);
    if (bd > 3600) { bd = Infinity; scan(0, N - 1, 2); }
    out.s = (((best * step + (px - x[best]) * tx[best] + (pz - z[best]) * tz[best]) % len) + len) % len;
    out.i = best; const p = T.sample(out.s); out.lat = (px - p.x) * p.nx + (pz - p.z) * p.nz; out.p = p;
    return out;
  };
  T.wrap = wrap; T.grip = 1;
  /* Rain: less grip, so new braking points and corner speeds for everyone. */
  T.setGrip = (k) => { if (Math.abs(k - T.grip) < 0.004) return; T.grip = k; profile(CAR.mu * k); T.lap = lap; };
  return T;
}
