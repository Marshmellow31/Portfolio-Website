/* Small surface-modelling kit: everything on the car is a grid of points swept
   through space, so panels are truly curved and shade smoothly. */
import * as THREE from 'three';

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* Monotone cubic through [key, ...values] rows; no overshoot between stations. */
export function track(rows) {
  const n = rows.length, k = rows.map((r) => r[0]), dim = rows[0].length - 1;
  const m = Array.from({ length: dim }, (_, d) => {
    const y = rows.map((r) => r[d + 1]), s = [], t = [];
    for (let i = 0; i < n - 1; i++) s.push((y[i + 1] - y[i]) / (k[i + 1] - k[i]));
    for (let i = 0; i < n; i++) t.push(i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : 2 / (1 / s[i - 1] + 1 / s[i]));
    return t;
  });
  return (x) => {
    const up = k[n - 1] > k[0];
    let i = 0;
    while (i < n - 2 && (up ? x > k[i + 1] : x < k[i + 1])) i++;
    const h = k[i + 1] - k[i], t = clamp((x - k[i]) / h, 0, 1), a = t * t, b = a * t;
    return Array.from({ length: dim }, (_, d) => (2 * b - 3 * a + 1) * rows[i][d + 1] + (b - 2 * a + t) * h * m[d][i]
      + (3 * a - 2 * b) * rows[i + 1][d + 1] + (b - a) * h * m[d][i + 1]);
  };
}

/* rows: array of arrays of [x, y, z]. */
export function grid(rows, { flip = false, loop = false, seam = false, color = null, uv = null } = {}) {
  const R = rows.length, C = rows[0].length;
  const pos = new Float32Array(R * C * 3), col = new Float32Array(R * C * 3), uvs = new Float32Array(R * C * 2), idx = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const i = r * C + c, p = rows[r][c];
    pos.set(p, i * 3);
    col.set(color ? color(p, r, c) : [1, 1, 1], i * 3);
    uvs.set(uv ? uv(p, r / (R - 1), c / (C - 1)) : [c / (C - 1), r / (R - 1)], i * 2);
    if (r < R - 1 && c < C - 1) {
      const a = i, b = i + 1, d = i + C, e = d + 1;
      if (flip) idx.push(a, b, d, b, e, d); else idx.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const n = g.attributes.normal;
  if (loop) for (let r = 0; r < R; r++) {            // weld the wrap-around edge
    const a = r * C, b = a + C - 1;
    const v = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
    n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z);
  }
  if (seam) for (let i = 0; i < n.count; i++) if (Math.abs(pos[i * 3]) < 1e-5) {   // smooth across the car's centreline
    const l = Math.hypot(n.getY(i), n.getZ(i)) || 1;
    n.setXYZ(i, 0, n.getY(i) / l, n.getZ(i) / l);
  }
  return g;
}

/* The other side of the car. `vShift` moves to the other half of the livery. */
export function mirror(g, vShift = 0) {
  const m = g.clone(), p = m.attributes.position, n = m.attributes.normal, u = m.attributes.uv;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); if (vShift) u.setY(i, u.getY(i) + vShift); }
  const ix = m.index.array;
  for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
  return m;
}

export function merge(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index.count; }
  const out = new THREE.BufferGeometry(), index = new Uint32Array(ni);
  const a = { position: new Float32Array(nv * 3), normal: new Float32Array(nv * 3), color: new Float32Array(nv * 3).fill(1), uv: new Float32Array(nv * 2) };
  let v = 0, k = 0;
  for (const g of list) {
    for (const key in a) if (g.attributes[key]) a[key].set(g.attributes[key].array, v * (key === 'uv' ? 2 : 3));
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i++) index[k++] = ix[i] + v;
    v += g.attributes.position.count;
  }
  for (const key in a) out.setAttribute(key, new THREE.BufferAttribute(a[key], key === 'uv' ? 2 : 3));
  out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}

const V = (p) => new THREE.Vector3(...p);

/* Elliptical tube along a smooth path. radii: [horizontal, vertical]. */
export function tube(points, rw, rh = rw, seg = 24, around = 10, color = null) {
  const curve = points.length > 2 ? new THREE.CatmullRomCurve3(points.map(V), false, 'centripetal') : new THREE.LineCurve3(V(points[0]), V(points[1]));
  if (points.length === 2) seg = 1;
  const rows = [], t = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), p = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, p); curve.getTangentAt(i / seg, t);
    side.crossVectors(Math.abs(t.y) > 0.95 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), t).normalize();
    up.crossVectors(t, side);
    rows.push(Array.from({ length: around + 1 }, (_, j) => {
      const a = (j / around) * Math.PI * 2, c = Math.cos(a) * rw, s = Math.sin(a) * rh;
      return [p.x + side.x * c + up.x * s, p.y + side.y * c + up.y * s, p.z + side.z * c + up.z * s];
    }));
  }
  return grid(rows, { flip: true, loop: true, color: color && (() => color) });
}

/* Surface of revolution about the x axis. profile: [x, radius]. */
export function lathe(profile, around, color = null, uv = null) {
  const rows = [];
  for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI * 2;
    rows.push(profile.map(([x, r]) => [x, Math.cos(a) * r, Math.sin(a) * r]));
  }
  return grid(rows, { color, uv: uv || ((p, r, c) => [r, c]) });
}

export function box(w, h, d, x, y, z, color = null, rot = null) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  g.translate(x, y, z);
  const c = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < c.length; i++) c[i] = color ? color[i % 3] : 1;
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
