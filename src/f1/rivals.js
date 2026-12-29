/* Rival drivers. Each follows the racing line at the speed physics allows,
   scaled by skill, then deals with traffic: tow, dive inside, defend, give room. */
import { CAR } from './track.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const LENGTH = 5.6, WIDTH = 2.05;
export const LEVELS = { rookie: 0.86, pro: 0.925, ace: 0.975 };

/* Fictional teams. Two cars each. */
export const TEAMS = [
  { name: 'Volta', base: '#0b7a75', second: '#0a1f22', accent: '#d8fff5' }, { name: 'Rosso', base: '#b3141b', second: '#1a0b0c', accent: '#ffe14d' },
  { name: 'Nordic', base: '#dfe5ea', second: '#0d3b66', accent: '#23b5e8' }, { name: 'Midnight', base: '#16224d', second: '#0b1026', accent: '#ff3d6e' },
  { name: 'Verde', base: '#1f7a3a', second: '#0c2413', accent: '#e9ff5b' }, { name: 'Azzuro', base: '#1d63d8', second: '#0e1a33', accent: '#ffffff' },
];
const NAMES = ['VAR', 'KAI', 'ODE', 'RIX', 'NOV', 'ZEN', 'AMU', 'LYN', 'TAO', 'BRK', 'SOL'];
const NUMBERS = [7, 12, 18, 24, 5, 66, 42, 88, 9, 73, 27];

export function createRivals(T, count, level, playerSlot) {
  const base = LEVELS[level] || LEVELS.pro;
  return Array.from({ length: count }, (_, k) => {
    const slot = k < playerSlot ? k : k + 1, dist = -6 - slot * 8;
    // the quickest start near the front but not in strict order
    const skill = base * (1.012 - slot * 0.0045 + (((k * 7) % 5) - 2) * 0.008);
    return { id: k, name: NAMES[k], number: NUMBERS[k], team: TEAMS[Math.floor(k / 2) % TEAMS.length], slot, dist, lat: slot % 2 ? -3 : 3, v: 0, dv: 0, latV: 0, skill, brave: 0.35 + ((k * 5) % 7) / 10, react: 0.18 + ((k * 3) % 5) * 0.05,
      phase: k * 1.9, pass: null, side: 1, x: 0, y: 0, z: 0, heading: 0, spin: 0, steer: 0, gear: 1, revs: 0, brake: false, drs: false, tow: 0, finished: 0, bump: 0, laps: 0, lapStart: 0, last: 0, best: 0 };
  });
}

/* Two cars can't share a space: ease them apart, and the one behind lifts. */
export function separate(cars, T) {
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
    const a = cars[i], b = cars[j]; let d = b.dist - a.dist; d -= T.len * Math.round(d / T.len); const dl = b.lat - a.lat;
    if (Math.abs(d) > LENGTH - 0.3 || Math.abs(dl) > WIDTH - 0.05) continue;
    const push = (WIDTH - Math.abs(dl)) * 0.5 * Math.min(1, (LENGTH - Math.abs(d)) / 1.2), sg = dl >= 0 ? 1 : -1;
    a.lat -= push * sg * 0.35; b.lat += push * sg * 0.35; const back = d > 0 ? a : b, front = d > 0 ? b : a;
    if (Math.abs(dl) < WIDTH * 0.6 && back.v > front.v - 1) back.v = Math.max(0, front.v - 1);
  }
}

const tmp = {};
/* cars: every car as { dist, lat, v } with total race distance. */
export function stepRival(a, T, dt, cars, time, racing) {
  const s = T.startS + a.dist, p = T.sample(s, tmp), n = T.N, i = p.i;
  let target = p.speed * a.skill * (1 + Math.sin(time * 0.21 + a.phase) * 0.006), off = p.line;
  // edge of the road speeds are for the ideal line; being off it costs a little
  target *= 1 - Math.min(0.05, Math.abs(a.lat - p.line) * Math.abs(p.curv) * 1.4);

  let ahead = null, gap = 70, squeeze = 0; a.tow = 0;
  for (const o of cars) {
    if (o === a) continue; let d = o.dist - a.dist; d -= T.len * Math.round(d / T.len); const dl = o.lat - a.lat;
    if (d > 0 && d < gap) { gap = d; ahead = o; }
    if (d > 4 && d < 45 && Math.abs(dl) < 1.6) a.tow = Math.max(a.tow, 1 - d / 55);
    if (Math.abs(d) < LENGTH + 1.2 && Math.abs(dl) < WIDTH + 0.75) squeeze += (dl > 0 ? -1 : dl < 0 ? 1 : a.id % 2 ? 1 : -1) * (WIDTH + 0.75 - Math.abs(dl));
  }
  const edge = p.half - 1.15;
  if (ahead && gap < 12 + a.v * 0.55 && (target > ahead.v + 0.6 || a.v > ahead.v + 0.4)) {
    if (a.pass !== ahead) {
      a.pass = ahead;
      let bend = 0; for (let k = 10; k < 70; k += 6) bend += T.curv[(i + k) % n];
      a.side = Math.abs(bend) > 0.02 ? Math.sign(bend) : ahead.lat > 0 ? -1 : 1;                 // inside for the next corner
    }
    let want = ahead.lat + a.side * (WIDTH + 0.75); if (Math.abs(want) > edge) { a.side *= -1; want = ahead.lat + a.side * (WIDTH + 0.75); }
    const inCorner = clamp((Math.abs(p.curv) - 0.006) / 0.01, 0, 1), go = clamp((12 + a.v * 0.55 - gap) / (8 + a.v * 0.3), 0, 1) * (1 - inCorner * 0.75 * (gap > LENGTH ? 1 : 0));
    off += (want - off) * go;
  } else if (!ahead || gap > 40) a.pass = null;
  // too close and still in line: match their pace
  if (ahead && Math.abs(ahead.lat - a.lat) < WIDTH + 0.15) { const room = gap - LENGTH - 0.8 - a.v * 0.05; if (room < 14) target = Math.min(target, Math.max(0, ahead.v + room * 0.9)); }

  a.drs = racing && gap < a.v * 1.0 + 4 && T.drs.some((d) => { const q = s % T.len; return q > d.from && q < d.to - 120; });
  const drag = CAR.drag * (a.drs ? 0.8 : 1) * (1 - a.tow * 0.2), va = Math.max(9, a.v);
  const pull = Math.min((12.6 + 0.0022 * a.v * a.v) * T.grip, (CAR.power * 0.985) / (CAR.mass * va)) - (CAR.air * drag * a.v * a.v) / CAR.mass - CAR.g * p.grade;
  const slow = (17 + 0.0042 * a.v * a.v) * T.grip;
  if (a.tow > 0.2 && target > 85) target += 4;
  const dv = target - a.v, acc = clamp(dv * 9, -slow, pull); a.brake = acc < -6;
  a.v = Math.max(0, a.v + acc * dt); a.dv += (acc - a.dv) * Math.min(1, dt * 8);
  off = clamp(off + squeeze * 1.6, -edge, edge) + 0; a.bump *= Math.exp(-dt * 3);
  const latMax = Math.min(4.6, a.v * 0.09), lv = clamp((off - a.lat) * 1.9, -latMax, latMax); a.latV += clamp(lv - a.latV, -14 * dt, 14 * dt);
  a.lat = clamp(a.lat + (a.latV + a.bump) * dt, -p.half - 0.9, p.half + 0.9); a.dist += a.v * dt;
  T.sample(T.startS + a.dist, tmp);
  a.x = tmp.x + tmp.nx * a.lat; a.z = tmp.z + tmp.nz * a.lat; a.y = T.height(tmp, a.lat); a.heading = tmp.ang + Math.atan2(a.latV, Math.max(12, a.v)); a.spin += (a.v / 0.36) * dt; a.steer = clamp(tmp.curv * 3.6 + a.latV * 0.01, -0.3, 0.3);
  const g = [0, 24, 33, 42, 52, 62, 72, 82, 200]; let k = 1; while (a.v > g[k] && k < 8) k++; a.gear = k; a.revs = clamp((a.v - (g[k - 1] || 0) * 0.55) / ((k === 8 ? 95 : g[k]) - (g[k - 1] || 0) * 0.55), 0, 1);
  return a;
}
