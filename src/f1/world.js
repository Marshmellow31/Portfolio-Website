/* Everything around the car: road, kerbs, run-off, terrain, trackside, sky. */
import * as THREE from 'three';
import { merge } from './mesh.js';
import * as X from './textures.js';

const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; }
const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.28 + noise(x * 4.3, y * 4.3) * 0.17;

export const SUN = new THREE.Vector3(-0.6, 0.52, 0.5).normalize();

export function createSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: SUN }, time: { value: 0 } },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float time;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float f(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.), m=max(dot(v,sun),0.);
        vec3 c=mix(vec3(.62,.74,.86),vec3(.13,.30,.62),pow(y,.52));
        c=mix(c,vec3(.93,.84,.70),exp(-y*9.)*(.35+.5*pow(m,3.)));
        vec2 q=v.xz/(y+.12)*1.15+time*.004; float k=f(q+f(q*1.7)*.5); float cl=smoothstep(.5,.78,k)*smoothstep(.02,.22,y);
        float lit=smoothstep(.9,.45,f(q*1.9+sun.xz*.18)); c=mix(c,mix(vec3(.60,.66,.74),vec3(1.0,.96,.90),lit)*1.05,cl*.85);
        c+=vec3(1.,.82,.55)*(pow(m,900.)*18.+pow(m,40.)*.28+pow(m,6.)*.10);
        c=mix(c,vec3(.42,.47,.40),smoothstep(0.,-.12,v.y)); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; m.scale.setScalar(900);
  return m;
}

/* A strip that follows the track. cols: [lateral, height offset] functions of the sample. */
function strip(T, from, to, stride, cols, { uv, color, up = true } = {}) {
  const rows = Math.floor((to - from) / stride) + 1, n = cols.length, pos = new Float32Array(rows * n * 3), uvs = new Float32Array(rows * n * 2), col = new Float32Array(rows * n * 3).fill(1), idx = [], p = {};
  for (let r = 0; r < rows; r++) {
    const s = (from + r * stride) * T.step; T.sample(s, p);
    for (let c = 0; c < n; c++) {
      const [lat, dy, skirt] = cols[c](p, s), k = r * n + c;
      pos[k * 3] = p.x + p.nx * lat; pos[k * 3 + 1] = T.height(p, lat) + dy + (skirt || 0); pos[k * 3 + 2] = p.z + p.nz * lat;
      const q = uv ? uv(p, s, lat, c) : [lat / 6, s / 6]; uvs[k * 2] = q[0]; uvs[k * 2 + 1] = q[1];
      if (color) col.set(color(p, s, lat, c), k * 3);
      if (r < rows - 1 && c < n - 1) { const a = k, b = k + 1, d = k + n, e = d + 1; idx.push(a, d, b, b, d, e); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (up) { const nn = g.attributes.normal; let sum = 0; for (let i = 0; i < nn.count; i++) sum += nn.getY(i); if (sum < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); for (let i = 0; i < nn.array.length; i++) nn.array[i] *= -1; } }
  return g;
}

export function createWorld(T, { quality = 'high' } = {}) {
  const group = new THREE.Group(), N = T.N, high = quality !== 'low';
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.95, ...o });
  const mat = {
    road: std({ map: X.asphalt(), vertexColors: true, roughness: 0.82 }), grass: std({ map: X.grass(), vertexColors: true, roughness: 1 }), gravel: std({ map: X.gravel(), roughness: 1 }),
    kerb: std({ map: X.kerb(), roughness: 0.6 }), paint: std({ color: '#f0f0ec', roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    wall: std({ map: X.wall(), side: THREE.DoubleSide }), boards: std({ map: X.boards(), roughness: 0.6, side: THREE.DoubleSide }), tyres: std({ map: X.tyres(), side: THREE.DoubleSide }),
    fence: new THREE.MeshStandardMaterial({ map: X.fence(), transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: 0.7 }),
  };
  const add = (g, m, cast = false, receive = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = receive; o.matrixAutoUpdate = false; group.add(o); return o; };
  const chunks = 16, size = N / chunks;
  const each = (fn) => { for (let k = 0; k < chunks; k++) { const a = Math.round(k * size), b = Math.round((k + 1) * size); fn(a, b); } };

  /* ── Road surface, darker where the cars run ── */
  const cols = high ? 18 : 10;
  each((a, b) => {
    add(strip(T, a, b, 1, Array.from({ length: cols + 1 }, (_, c) => (p) => [(c / cols * 2 - 1) * (p.half + 0.05), 0]), {
      uv: (p, s, l) => [l / 5, s / 5],
      color: (p, s, l) => {
        const d = Math.abs(l - p.line), rubber = Math.exp(-((d / 1.7) ** 2)) * (0.14 + Math.min(0.2, Math.abs(p.curv) * 14)), wear = (fbm(s * 0.02, l * 0.35) - 0.5) * 0.14, v = 0.47 + wear - rubber * 0.8;
        return [v, v, v * 1.02];
      },
    }), mat.road);
    // edge lines
    for (const sd of [1, -1]) add(strip(T, a, b, 1, [(p) => [sd * (p.half - 0.26), 0.004], (p) => [sd * (p.half - 0.08), 0.004]]), mat.paint);
    // grass (or tarmac beside the pit wall) up to the barrier, then a skirt under the terrain
    for (const sd of [1, -1]) {
      const W = (p) => (sd > 0 ? p.left : p.right);
      const g = strip(T, a, b, 2, [0, 0.12, 0.35, 0.65, 1].map((k) => (p) => [sd * (p.half + k * (W(p) + 0.6)), -0.012]).concat([(p) => [sd * (p.half + W(p) + 9), -0.012, -1.7]]), {
        uv: (p, s, l) => [l / 4, s / 4],
        color: (p, s, l) => { const m = 0.86 + 0.3 * fbm(s * 0.03, l * 0.09), stripe = Math.floor(s / 9) % 2 ? 1.05 : 0.95; return [0.56 * m * stripe, 0.72 * m * stripe, 0.36 * m * stripe]; },
      });
      add(g, mat.grass);
    }
  });

  /* ── Kerbs: apex inside, exit outside ── */
  const runs = (test, min = 8) => { const out = []; let st = -1; for (let i = 0; i <= N; i++) { const on = i < N && test(i); if (on && st < 0) st = i; if (!on && st >= 0) { if (i - st >= min) out.push([st, i]); st = -1; } } return out; };
  const soft = (i, a, b, n = 6) => Math.min(1, (i - a) / n, (b - i) / n);
  const kerbs = [];
  for (const sd of [1, -1]) for (const [a, b] of runs((i) => { let m = 0; for (let k = -16; k <= 4; k += 4) m = Math.max(m, -T.curv[T.at(i + k)] * sd); return T.curv[i] * sd > 0.0045 || m > 0.0062; })) {
    const w = (s) => Math.max(0.02, soft(s / T.step, a, b)) * 1.25;
    kerbs.push(strip(T, a, b, 1, [(p) => [sd * p.half, 0.004], (p, s) => [sd * (p.half + w(s) * 0.45), 0.05 * Math.min(1, w(s))], (p, s) => [sd * (p.half + w(s) * 0.95), 0.07 * Math.min(1, w(s))], (p, s) => [sd * (p.half + w(s)), -0.02]], { uv: (p, s, l, c) => [c / 3, s / 3.2] }));
  }
  add(merge(kerbs), mat.kerb);

  /* ── Gravel traps and tyre walls outside the quick braking zones ── */
  const gravel = [], tyre = [], traps = { 1: new Uint8Array(N), '-1': new Uint8Array(N) };
  for (const sd of [1, -1]) {
    const W = sd > 0 ? T.left : T.right;
    for (const [a, b] of runs((i) => W[i] > 20, 14)) {
      for (let i = a; i < b; i++) traps[sd][i] = 1;
      const f = (s) => smooth(0, 1, soft(s / T.step, a, b, 24));
      gravel.push(strip(T, a, b, 2, [(p) => [sd * (p.half + 4.5), 0.012], (p, s) => [sd * (p.half + 4.5 + (W[p.i] - 6.5) * 0.5 * f(s)), 0.02], (p, s) => [sd * (p.half + 4.5 + (W[p.i] - 6.5) * f(s)), 0.012]], { uv: (p, s, l) => [l / 3, s / 3] }));
      tyre.push(strip(T, a, b, 1, [(p) => [sd * (p.half + W[p.i] - 1.1), 0], (p) => [sd * (p.half + W[p.i] - 1.1), 1.05], (p) => [sd * (p.half + W[p.i] - 0.1), 1.05]], { uv: (p, s, l, c) => [s / 2.6, c / 2], up: false }));
    }
  }
  if (gravel.length) add(merge(gravel), mat.gravel); if (tyre.length) add(merge(tyre), mat.tyres, true);
  T.isGravel = (i, lat) => { const sd = lat > 0 ? 1 : -1, W = sd > 0 ? T.left[i] : T.right[i], o = Math.abs(lat) - T.half[i]; return traps[sd][i] && o > 4.5 && o < W - 1; };

  /* ── Barriers with boards, and catch fencing ── */
  each((a, b) => {
    for (const sd of [1, -1]) {
      const W = (p) => sd * (p.half + (sd > 0 ? p.left : p.right));
      add(strip(T, a, b, 2, [(p) => [W(p), 0], (p) => [W(p), 0.3]], { uv: (p, s, l, c) => [s / 8, c * 0.35], up: false }), mat.wall, false);
      add(strip(T, a, b, 2, [(p) => [W(p), 0.3], (p) => [W(p), 1.08]], { uv: (p, s, l, c) => [(sd > 0 ? 1 : -1) * s / 42, c], up: false }), mat.boards, true);
      add(strip(T, a, b, 2, [(p) => [W(p), 1.08], (p) => [W(p) + sd * 0.35, 1.08], (p) => [W(p) + sd * 0.35, -0.6]], { uv: (p, s, l, c) => [s / 8, c / 3], up: false }), mat.wall);
      if (sd > 0 || a * T.step > 820) add(strip(T, a, b, 2, [(p) => [W(p) + sd * 0.4, 1.0], (p) => [W(p) + sd * 0.4, 3.6], (p) => [W(p) - sd * 0.5, 4.3]], { uv: (p, s, l, c) => [s / 4, c * 0.8], up: false }), mat.fence, false, false);
    }
  });

  /* ── Terrain ── */
  const pts = []; for (let i = 0; i < N; i += 6) pts.push([T.x[i], T.z[i], T.y[i], i]);
  const cx = -40, cz = 350;
  const ground = (x, z) => {
    let w = 0, y = 0, bd = Infinity, bi = 0;
    for (const p of pts) { const d = (x - p[0]) ** 2 + (z - p[1]) ** 2, k = 1 / (d + 60) ** 2; w += k; y += p[2] * k; if (d < bd) { bd = d; bi = p[3]; } }
    bd = Math.sqrt(bd); const lat = (x - T.x[bi]) * T.nx[bi] + (z - T.z[bi]) * T.nz[bi], reach = T.half[bi] + (lat > 0 ? T.left[bi] : T.right[bi]);
    const far = smooth(60, 700, Math.hypot(x - cx, (z - cz) * 1.25) - 560), hill = fbm(x * 0.0024 + 9, z * 0.0024 + 3);
    y = y / w - 1.6 * (1 - smooth(reach + 2, reach + 9, bd)) - 0.5;
    y += (fbm(x * 0.011, z * 0.011) - 0.45) * 5 * smooth(reach + 14, reach + 90, bd) + far * (hill * 150 - 22);
    return { y, d: bd - reach, s: bi * T.step, sd: lat > 0 ? 1 : -1, l: bd };
  };
  { const nx = high ? 260 : 150, nz = high ? 230 : 130, sx = 3600, sz = 3200, g = new THREE.PlaneGeometry(sx, sz, nx, nz).rotateX(-Math.PI / 2), p = g.attributes.position, u = g.attributes.uv, c = new Float32Array(p.count * 3);
    // finer cells near the circuit, coarser on the horizon
    const warp = (v, h) => { const t = v / h; return h * (0.42 * t + 0.58 * t * t * t); };
    for (let i = 0; i < p.count; i++) { const x = cx + warp(p.getX(i), sx / 2), z = cz + warp(p.getZ(i), sz / 2), q = ground(x, z); p.setXYZ(i, x, q.y, z); u.setXY(i, x / 5, z / 5); const m = 0.7 + 0.5 * fbm(x * 0.013, z * 0.013), dry = smooth(0.5, 0.75, fbm(x * 0.006 + 40, z * 0.006)); c.set([(0.5 + dry * 0.22) * m, 0.66 * m, (0.33 - dry * 0.03) * m], i * 3); }
    // hold every cell the circuit touches below it, whatever the hills do nearby
    const row = nx + 1, xs = Float32Array.from({ length: row }, (_, i) => p.getX(i)), zs = Float32Array.from({ length: nz + 1 }, (_, i) => p.getZ(i * row)), cell = (a, v) => { let lo = 0, hi = a.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (a[m] <= v) lo = m; else hi = m - 1; } return lo; };
    for (let i = 0; i < N; i += 2) { const L = T.half[i] + T.left[i] + 5, R = T.half[i] + T.right[i] + 5, q = T.sample(i * T.step); for (let l = -R; l <= L; l += 3) { const cap = T.height(q, l) - 0.7, a = cell(xs, q.x + q.nx * l), b = cell(zs, q.z + q.nz * l); for (const k of [b * row + a, b * row + a + 1, (b + 1) * row + a, (b + 1) * row + a + 1]) if (p.getY(k) > cap) p.setY(k, cap); } }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.computeVertexNormals(); add(g, mat.grass); }

  /* ── Trackside placement helper ── */
  const frame = (s, lat, dy = 0) => { const p = T.sample(s), m = new THREE.Matrix4(), t = new THREE.Vector3(p.tx, 0, p.tz).normalize(), l = new THREE.Vector3(p.nx, 0, p.nz).normalize(); m.makeBasis(l, new THREE.Vector3(0, 1, 0), t); m.setPosition(p.x + p.nx * lat, T.height(p, 0) + dy, p.z + p.nz * lat); return m; };
  const B = (w, h, d, x, y, z, m) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z); if (m) g.applyMatrix4(m); return g; };
  const steel = [], white = [], dark = [], occupied = [];

  /* Grandstands: raked seating with a cantilever roof. */
  const crowdGeo = [], crowdMat = std({ map: X.crowd(), side: THREE.DoubleSide });
  const stand = (s, sd, length, rows, gap = 7) => {
    const p = T.sample(s), base = p.half + (sd > 0 ? p.left : p.right) + gap, depth = rows * 0.95, rise = rows * 0.62, m = frame(s, sd * base, -0.4); occupied.push([s, sd, base + depth, length]);
    const seat = new THREE.BufferGeometry(), v = [], uv = [], ix = [], L = length / 2;
    [[0, 2.2], [depth, 2.2 + rise]].forEach(([x, y], r) => [-L, L].forEach((z, c) => { v.push(sd * x, y, z); uv.push((c * length) / 26, r * (rows / 8)); }));
    ix.push(0, 1, 2, 2, 1, 3); seat.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); seat.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); seat.setIndex(ix); seat.computeVertexNormals(); seat.applyMatrix4(m); crowdGeo.push(seat);
    white.push(B(0.3, 2.6, length, 0, 0.9, 0, m)); dark.push(B(depth, 0.5, length, sd * depth / 2, 0.3, 0, m), B(0.4, rise + 9, length, sd * (depth + 0.4), (rise + 7) / 2, 0, m));
    const roof = new THREE.BoxGeometry(depth * 1.05, 0.35, length + 2).rotateZ(-sd * 0.09).translate(sd * depth * 0.52, rise + 8.1, 0); roof.applyMatrix4(m); white.push(roof);
    for (let z = -L; z <= L; z += 12) { steel.push(B(0.35, rise + 8.5, 0.35, sd * (depth - 0.4), (rise + 8) / 2, z, m)); }
  };
  stand(560, 1, 190, 26); stand(330, 1, 150, 20); stand(1010, 1, 110, 20, 6); stand(2960, -1, 90, 18, 5); stand(3700, -1, 120, 20, 6); stand(1880, 1, 120, 18, 6); stand(4330, 1, 100, 18, 6);

  /* Pit lane and garages on the inside of the main straight. */
  { const a = Math.round(210 / T.step), b = Math.round(790 / T.step);
    add(strip(T, a, b, 2, [(p) => [-(p.half + p.right + 0.4), 0.0], (p) => [-(p.half + p.right + 15), 0.05]], { uv: (p, s, l) => [l / 5, s / 5], color: () => [0.42, 0.42, 0.43] }), mat.road);
    const line = strip(T, a, b, 2, [(p) => [-(p.half + p.right + 5.4), 0.06], (p) => [-(p.half + p.right + 5.55), 0.06]]); add(line, mat.paint);
    const gm = [], L = 34; for (let s = 250; s < 740; s += L) { const p = T.sample(s), m = frame(s, -(p.half + p.right + 15.5), -0.1), g = new THREE.PlaneGeometry(L + 0.4, 9).rotateY(Math.PI / 2).translate(0, 4.5, 0); g.applyMatrix4(m); gm.push(g); white.push(B(16, 0.5, L + 0.5, -6.2, 9.3, 0, m)); dark.push(B(13, 8.8, L, -7, 4.4, 0, m)); steel.push(B(0.12, 1.1, L, -0.6, 10.1, 0, m)); }
    add(merge(gm), std({ map: X.garages(), roughness: 0.5, side: THREE.DoubleSide }));
    const mt = frame(505, -(T.sample(505).half + 32), 0); white.push(B(12, 24, 14, -4, 12, 0, mt)); dark.push(B(13, 3, 15, -4, 20.5, 0, mt)); occupied.push([500, -1, 46, 620]); }

  /* Start gantry with five pairs of lights. */
  const lamps = [];
  const gantry = (s, name, bg, fg) => { const p = T.sample(s), w = p.half * 2 + 7, m = frame(s, 0); for (const k of [1, -1]) steel.push(B(0.5, 8.2, 0.5, k * w / 2, 4.1, 0, m)); dark.push(B(w + 0.5, 1.7, 0.8, 0, 7.7, 0, m));
    for (const k of [1, -1]) { const g = new THREE.PlaneGeometry(w, 1.4); if (k < 0) g.rotateY(Math.PI); g.translate(0, 7.7, k * 0.42); g.applyMatrix4(m); add(g, std({ map: X.label(name, bg, fg, 2048, 192, 130), roughness: 0.5 })); } return m; };
  { const m = gantry(T.startS + 11, 'paymatrix GRAND PRIX', '#101114', '#ffffff');
    for (let i = 0; i < 5; i++) { dark.push(B(0.62, 1.35, 0.3, (2 - i) * 0.95, 6.05, -0.3, m)); const mt = new THREE.MeshBasicMaterial({ color: '#220503' }); lamps.push(mt); for (const y of [6.36, 5.76]) { const g = new THREE.CircleGeometry(0.23, 20).rotateY(Math.PI).translate((2 - i) * 0.95, y, -0.47); g.applyMatrix4(m); add(g, mt, false, false); } } }
  gantry(2450, 'PlayHub', '#0a5a41', '#ffc933'); gantry(1560, 'FlowLite', '#eef0f4', '#1c4ed8');

  /* Grid boxes and the chequered line. */
  { const paint = []; const flat = (w, d, x, z, s) => { const g = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0.012, z); g.applyMatrix4(frame(s, 0)); paint.push(g); };
    for (let i = 0; i < 12; i++) { const s = T.startS - 6 - i * 8, x = i % 2 ? -3 : 3; flat(2.7, 0.18, x, 3.1, s); flat(0.14, 1.2, x - 1.3, 2.5, s); flat(0.14, 1.2, x + 1.3, 2.5, s); }
    for (let r = 0; r < 3; r++) for (let c = 0; c < 26; c++) if ((r + c) % 2) flat(0.5, 0.45, (c - 12.5) * 0.5, (r - 1) * 0.45, T.startS); add(merge(paint), mat.paint); }

  /* Braking boards before the big stops, DRS boards at each zone. */
  { const boards = {}; const put = (t, bg, fg, s, sd) => { const p = T.sample(s), m = frame(s, sd * (p.half + 2.6)), g = new THREE.PlaneGeometry(1.25, 0.95).rotateY(Math.PI).translate(0, 1.15, 0); g.applyMatrix4(m); (boards[t] ||= { bg, fg, g: [] }).g.push(g); steel.push(B(0.07, 1.2, 0.07, 0, 0.5, 0.05, m)); dark.push(B(1.25, 0.95, 0.03, 0, 1.15, 0.025, m)); };
    for (const c of T.corners) { let top = 0; for (let k = 10; k < 130; k++) top = Math.max(top, T.speed[T.at(c.i - k)]); if (top - T.speed[c.i] > 30) for (const d of [50, 100, 150]) put(String(d), '#f6f6f2', '#111', c.i * T.step - 24 - d, -c.dir); }
    for (const d of T.drs) put('DRS', '#1a7f3c', '#fff', d.from, 1);
    for (const t in boards) add(merge(boards[t].g), std({ map: X.label(t, boards[t].bg, boards[t].fg, 256, 192, 92) })); }

  add(merge(crowdGeo), crowdMat, false); add(merge(steel), std({ color: '#8f969c', metalness: 0.6, roughness: 0.45 }), true); add(merge(white), std({ color: '#e9ebec', roughness: 0.6 }), true); add(merge(dark), std({ color: '#2a2e33', roughness: 0.7 }), true);

  /* ── Trees: crossed cards in clumps, kept clear of stands and track ── */
  { const per = high ? 620 : 240, map = X.trees(), tm = new THREE.MeshStandardMaterial({ map, color: '#b4cc96', alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, envMapIntensity: 1.25 }), O = new THREE.Object3D();
    // both faces of a card share one normal, or half the tree goes black
    tm.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);'); };
    const list = [[], [], []]; let tries = 0;
    while (list[0].length + list[1].length + list[2].length < per * 3 && tries++ < 60000) {
      const i = Math.floor(X.rnd() * N), sd = X.rnd() > 0.5 ? 1 : -1, reach = T.half[i] + (sd > 0 ? T.left[i] : T.right[i]), l = reach + 14 + X.rnd() ** 1.7 * 260, x = T.x[i] + T.nx[i] * l * sd, z = T.z[i] + T.nz[i] * l * sd;
      if (fbm(x * 0.012 + 3, z * 0.012) < 0.47) continue;
      const q = ground(x, z); if (q.d < 12 || occupied.some(([a, b, w, len]) => b === q.sd && Math.abs(q.s - a) < len / 2 + 16 && q.l < w + 16)) continue; const k = X.rnd() < 0.5 ? 0 : X.rnd() < 0.6 ? 2 : 1; list[k].push([x, q.y - 0.3, z, 8 + X.rnd() * 7]);
    }
    list.forEach((L, k) => { const g = merge([0, Math.PI / 2, Math.PI / 4].map((a) => { const p = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateY(a); const n = p.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, p.attributes.position.getX(i) * 0.9, 1.5, p.attributes.position.getZ(i) * 0.9); const u = p.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, (u.getX(i) * 0.98 + 0.01 + k) / 3); return p; }));
      const m = new THREE.InstancedMesh(g, tm, L.length); L.forEach(([x, y, z, h], i) => { O.position.set(x, y, z); O.rotation.y = X.rnd() * 6; O.scale.set(h * (k === 1 ? 0.8 : 1), h * (k === 1 ? 1.35 : 1), h * (k === 1 ? 0.8 : 1)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.castShadow = high; m.receiveShadow = false; m.computeBoundingSphere(); group.add(m); }); }

  group.traverse((o) => { if (o.isMesh) o.updateMatrix(); });
  return { group, ground, setLights(n) { lamps.forEach((m, i) => m.color.set(i < n ? '#ff2414' : '#220503')); } };
}
