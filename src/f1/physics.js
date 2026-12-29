/* Player car: a two-axle model with load transfer, downforce, combined-slip
   tyres, an eight-speed gearbox, DRS and a hybrid battery. Runs at 240 Hz. */
import { CAR } from './track.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const WHEELBASE = 3.6, HZ = 240;
const A = 1.98, B = 1.62, H = 0.28, INERTIA = 1180, R = 0.36;           // a bit rear-heavy
const RATIOS = [0, 16.2, 12.4, 10, 8.35, 7.1, 6.15, 5.4, 4.8], IDLE = 4200, LIMIT = 12600, UP = 12250, DOWN = 8300;
const WALL = 0.95, HALF_W = 0.98;

export function createPlayer() {
  return { x: 0, z: 0, y: 0, heading: 0, vx: 0, vz: 0, u: 0, v: 0, yaw: 0, speed: 0, steer: 0, thr: 0, brk: 0, gear: 1, rpm: IDLE, cut: 0, revs: 0,
    battery: 1, ers: false, drs: false, ax: 0, ay: 0, slipF: 0, slipR: 0, spin: [0, 0], surface: 'road', kerb: false, onRoad: true, s: 0, lat: 0, i: -1, hit: 0, hitSide: 0, reverse: false, lock: 0, wheelspin: 0, tow: 0 };
}

export function placePlayer(c, T, s, lat) {
  const p = T.sample(s); Object.assign(c, createPlayer(), { x: p.x + p.nx * lat, z: p.z + p.nz * lat, y: T.height(p, lat), heading: p.ang, s: ((s % T.len) + T.len) % T.len, lat, i: p.i }); return c;
}

/* input: steer -1..1 (positive left), throttle 0..1, brake 0..1, ers bool */
export function stepPlayer(c, input, dt, T, L) {
  T.locate(c.x, c.z, c.i, L); const p = L.p; c.i = L.i; c.s = L.s; c.lat = L.lat;
  const off = Math.abs(L.lat) - p.half, fx = Math.sin(c.heading), fz = Math.cos(c.heading), lx = fz, lz = -fx;
  c.kerb = off > -1.0 && off < 1.35 && Math.abs(p.curv) > 0.003;
  c.surface = off < 1.35 ? 'road' : T.isGravel?.(L.i, L.lat) ? 'gravel' : 'grass'; c.onRoad = c.surface === 'road';
  const wet = clamp((1 - T.grip) / 0.2, 0, 1), mu = CAR.mu * T.grip * (c.onRoad ? (c.kerb ? 0.96 - wet * 0.1 : 1) : c.surface === 'gravel' ? 0.5 : 0.52 - wet * 0.14);

  let u = c.vx * fx + c.vz * fz, v = c.vx * lx + c.vz * lz; const speed = Math.hypot(u, v), v2 = u * u;
  const { mass, g, air } = CAR;
  const lift = CAR.lift * (c.drs ? 0.86 : 1) * (1 - c.tow * 0.12), drag = CAR.drag * (c.drs ? 0.8 : 1) * (1 - c.tow * 0.2);
  const down = air * lift * v2, W = mass * g + down;
  const shift = (mass * c.ax * H) / WHEELBASE;
  const NF = Math.max(500, (mass * g * B) / WHEELBASE + down * 0.42 - shift), NR = Math.max(500, (mass * g * A) / WHEELBASE + down * 0.58 + shift);

  /* Pedals and wheel have travel, even from a keyboard. */
  c.thr += clamp(input.throttle - c.thr, -dt * 9, dt * 5.5); c.brk += clamp(input.brake - c.brk, -dt * 12, dt * 8);
  /* Full key lock asks for the most the front tyres can give at this speed. */
  const need = (WHEELBASE * mu * (g + down / mass)) / Math.max(36, v2), lock = clamp(Math.atan(need) + 0.05, 0.06, 0.36);
  const want = input.steer * lock, rate = (input.analog ? 3.4 : 1.15 + 1.1 / (1 + speed / 30)) * (Math.sign(want) !== Math.sign(c.steer) || Math.abs(want) < Math.abs(c.steer) ? 1.7 : 1);
  c.steer += clamp(want - c.steer, -rate * dt * (0.25 + lock), rate * dt * (0.25 + lock));

  /* ── Gearbox ── */
  if (c.cut > 0) c.cut -= dt;
  const wheelRpm = (gear) => (Math.abs(u) / R) * RATIOS[gear] * 9.549;
  if (c.cut <= 0 && !c.reverse) {
    if (c.gear < 8 && wheelRpm(c.gear) > UP && c.thr > 0.2) { c.gear++; c.cut = 0.045; }
    else if (c.gear > 1 && wheelRpm(c.gear) < DOWN && wheelRpm(c.gear - 1) < 11600) { c.gear--; c.cut = 0.05; }
  }
  const launch = c.gear === 1 && c.thr > 0.1 ? 8200 + c.thr * 1800 : IDLE;
  const rpmGoal = clamp(Math.max(wheelRpm(c.gear), launch, IDLE), IDLE, LIMIT);
  c.rpm += (rpmGoal - c.rpm) * Math.min(1, dt * 40); c.revs = clamp((c.rpm - 6000) / (LIMIT - 6000), 0, 1);

  /* ── Drive and brakes, held at the edge of grip like a good right foot ── */
  c.reverse = c.reverse ? !(c.thr > 0.1 && u > -0.5) && (input.brake > 0.1 || u < -0.5) : input.brake > 0.5 && u < 0.6;
  c.ers = !!input.ers && c.battery > 0.01 && c.thr > 0.5 && u > 15 && !c.reverse;
  let drive = 0, stop = 0;
  if (c.reverse) { if (u > -9) drive = -mass * 3.5 * c.brk; }
  else { const power = (CAR.power + (c.ers ? 125e3 : 0)) * (0.86 + 0.14 * Math.sin(clamp((c.rpm - 5000) / 7600, 0, 1) * Math.PI)); drive = c.cut > 0 ? 0 : (c.thr * power) / Math.max(12, Math.abs(u)); stop = c.brk * mu * W * 1.1; }
  if (c.ers) c.battery = Math.max(0, c.battery - dt / 26); else c.battery = Math.min(1, c.battery + dt * (c.brk > 0.1 && u > 20 ? 1 / 11 : 1 / 130));

  const sign = Math.sign(u) || 1, ux = Math.max(3, Math.abs(u));
  const aF = Math.atan2(v + c.yaw * A, ux) * 1 - c.steer * sign, aR = Math.atan2(v - c.yaw * B, ux);
  const maxF = mu * NF, maxR = mu * NR * 1.09;
  // braking split follows the load; ABS and traction control stop just short of the limit
  let xF = -sign * Math.min((stop * NF) / (NF + NR), maxF * 0.95), xR = -sign * Math.min((stop * NR * 0.94) / (NF + NR), maxR * (0.9 - 0.45 * clamp(Math.abs(aR) / 0.09, 0, 1)));
  const latUse = clamp(Math.abs(aR) / 0.12, 0, 1), tc = maxR * (0.99 - 0.5 * latUse * latUse);
  c.wheelspin = Math.max(0, drive / maxR - 0.98); xR += clamp(drive, -tc, tc);
  if (c.thr < 0.05 && !c.reverse) xR -= sign * mass * Math.min(1.8, Math.abs(u));
  c.lock = c.brk > 0.9 && speed > 15 ? clamp(Math.abs(aF) / 0.1, 0, 1) : 0;
  const curve = (a, stiff) => Math.sin(1.42 * Math.atan(stiff * a));                 // peaks near 6-7 degrees, then falls away
  const yF = -maxF * curve(aF, 14) * Math.sqrt(Math.max(0.12, 1 - (xF / maxF) ** 2)), yR = -maxR * curve(aR, 16) * Math.sqrt(Math.max(0.16, 1 - (xR / maxR) ** 2));
  c.slipF = aF; c.slipR = aR;

  const roll = (c.onRoad ? 0.012 : c.surface === 'gravel' ? 0.42 : 0.1) * mass * g;
  const cs = Math.cos(c.steer), sn = Math.sin(c.steer);
  let FX = xF * cs - yF * sn + xR - air * drag * u * Math.abs(u) - sign * Math.min(roll, Math.abs(u) * mass * 2) - mass * g * p.grade * (fx * p.tx + fz * p.tz);
  const FY = yF * cs + xF * sn + yR;
  if (speed < 0.4 && c.thr < 0.02 && !c.reverse) { FX = -u * mass * 5; }
  const M = A * (yF * cs + xF * sn) - B * yR;
  /* Below walking pace the slip maths blows up, so blend to pure geometry. */
  const slow = clamp((ux - 3) / 5, 0, 1);
  c.yaw += ((M / INERTIA) - c.yaw * 1.1) * dt * slow; c.yaw += ((u * Math.tan(c.steer)) / WHEELBASE - c.yaw) * (1 - slow) * Math.min(1, dt * 14);
  /* Stability control: rotating faster than the steering asks for is damped,
     which leaves slides possible but catchable from a keyboard. */
  if (u > 10) {
    const most = (mu * (g + down / mass)) / u, ask = clamp((u * Math.tan(c.steer)) / WHEELBASE, -most, most), extra = c.yaw - ask;
    if (extra * c.yaw > 0) c.yaw -= extra * Math.min(1, dt * (3 + clamp(Math.abs(aR) - 0.06, 0, 0.3) * 60) * (input.assist ?? 1));
  }
  const axb = FX / mass, ayb = FY / mass;
  c.vx += (fx * axb + lx * ayb) * dt; c.vz += (fz * axb + lz * ayb) * dt;
  if (slow < 1) { const nv = c.vx * lx + c.vz * lz, k = nv * (1 - slow) * Math.min(1, dt * 12); c.vx -= lx * k; c.vz -= lz * k; }
  c.ax += (axb - c.ax) * Math.min(1, dt * 22); c.ay += (ayb - c.ay) * Math.min(1, dt * 22);
  c.heading += c.yaw * dt; c.x += c.vx * dt; c.z += c.vz * dt;
  u = c.vx * fx + c.vz * fz; c.u = u; c.v = v; c.speed = Math.hypot(c.vx, c.vz);
  c.spin[0] += (u / R) * dt * (c.lock > 0.6 ? 0.2 : 1); c.spin[1] += (u / R) * dt * (1 + c.wheelspin * 0.4) + (c.wheelspin > 0.2 && speed < 20 ? 20 * dt : 0);

  /* ── Barriers ── */
  const relSin = Math.abs(fx * p.nx + fz * p.nz), reach = HALF_W + relSin * 1.6, side = L.lat > 0 ? 1 : -1, lim = p.half + (side > 0 ? p.left : p.right) - (T.isGravel?.(L.i, side * (p.half + 6)) ? 1.1 : 0) - reach;
  c.hit = 0;
  if (Math.abs(L.lat) > lim) {
    const over = Math.abs(L.lat) - lim; c.x -= p.nx * side * over; c.z -= p.nz * side * over;
    const vn = (c.vx * p.nx + c.vz * p.nz) * side;
    if (vn > 0) { c.vx -= p.nx * side * vn * (1 + (1 - WALL) * 4); c.vz -= p.nz * side * vn * 1.2; const scrub = Math.max(0.55, 1 - vn * 0.022 - 0.8 * dt); c.vx *= scrub; c.vz *= scrub; const along = p.ang + (Math.cos(c.heading - p.ang) < 0 ? Math.PI : 0); c.yaw = c.yaw * 0.4 + T.wrap(along - c.heading) * Math.min(3, vn * 0.35); c.hit = vn; c.hitSide = side; }
  }
  return c;
}
