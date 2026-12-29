import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FiArrowLeft, FiArrowRight, FiVideo, FiVolume2, FiVolumeX, FiPause, FiMaximize, FiMinimize, FiChevronDown } from 'react-icons/fi';
import useSEO from '../utils/useSEO';
import { raceDescription } from '../data/seo';
import useFullscreen from '../utils/useFullscreen';
import { createCarState, stepCar, stepDriftCar, gearFor, revsFor, MAX_SPEED } from '../lib/drift-physics';
import { createRaceAudio } from '../lib/drift-audio';
import { createPadReader } from '../lib/gamepad';
import { StartLights, Dash, Standings, ControlList } from '../components/race/RaceHud';
import {
  CIRCUITS, THEMES, buildCircuit, circuitById, surfaceY, wrapAngle, CURB, RUNOFF,
} from '../lib/circuits';
import { createField, gridSlot, GRID_SLOT, stepRival, standings, raceReference } from '../lib/race-ai';
import { detectQuality } from '../lib/quality';
import { createRoadHeightSampler } from '../lib/track-materials';
import World, { LightRig } from '../components/race/World';
import {
  PlayerF1, PlayerCoupe, RivalField, F1_WHEELS, COUPE_WHEELS,
} from '../components/race/Cars';
import { TyreSmoke, SkidMarks, Sparks, DirtKick } from '../components/race/Effects';

/* ════════════════════════════════════════════════════════════════
   RACE — four circuits, a field of AI rivals that actually race,
   and a drift complex scored on angle, speed and clipping points.
   ════════════════════════════════════════════════════════════════ */

const ACCENT = '#FF7C00';
const DRIFT_PAINT = '#08D9D6';
const IDLE_INPUT = { left: false, right: false, throttle: false, brake: false, handbrake: false };

const CAMERAS = ['chase', 'onboard', 'nose'];
const CAMERA_NAMES = { chase: 'Chase', onboard: 'Onboard', nose: 'Nose' };
const LIGHT_STEP = 0.6;           // seconds between start lights
const TOW_MIN = 4, TOW_MAX = 28;  // slipstream range behind a rival

const stored = (key, fallback) => { try { return localStorage.getItem(key) ?? fallback; } catch { return fallback; } };
const store = (key, value) => { try { localStorage.setItem(key, String(value)); } catch { /* private mode */ } };

const bestKey = (id) => `hp-race-best-${id}`;
const driftKey = (id) => `hp-drift-best-${id}`;

function placeCar(circuit, { s, lat }) {
  const f = circuit.frameAt(s);
  const car = createCarState(f.x + f.nx * lat, f.z + f.nz * lat, f.ang);
  car.visY = surfaceY(f, lat);
  return car;
}

/* ── Game state ─────────────────────────────────────────────────── */
function createGame(circuit) {
  const isDrift = circuit.kind === 'drift';
  const slot = gridSlot(circuit, isDrift ? 0 : GRID_SLOT);
  const car = placeCar(circuit, slot);

  raceReference(circuit);

  return {
    circuit,
    roadHeight: createRoadHeightSampler(circuit),
    isDrift,
    car,
    field: isDrift ? [] : createField(circuit, circuit.def.grid || 6, MAX_SPEED),
    input: { left: false, right: false, throttle: false, brake: false, handbrake: false },

    drive: { left: false, right: false, axis: 0, throttle: false, brake: false, handbrake: false },
    lookBack: false,
    paused: false,
    lights: 0,
    lightsFrom: 0,
    tow: 0,
    kerb: false,
    cue: { id: 0, kind: '' },

    phase: 'ready',          // ready → countdown → racing → finished
    countdown: 0,
    raceTime: 0,

    progress: Math.floor(slot.s / circuit.step) % circuit.N,
    s: slot.s,
    lap: -1,              // 0 == "on lap 1"; see the lap-crossing block
    lapTime: 0,
    lastLap: 0,
    bestLap: Number(stored(bestKey(circuit.id), 0)) || 0,
    position: isDrift ? 1 : GRID_SLOT + 1,
    finishOrder: null,

    // drift scoring
    score: 0,
    chain: 0,
    mult: 1,
    chainCool: 0,
    best: Number(stored(driftKey(circuit.id), 0)) || 0,
    clipped: new Set(),
    clipFlash: 0,

    shake: 0,
    impactId: 0,
    impactStr: 0,
    popup: null,
    popupId: 0,
    topSpeed: 0,
  };
}

function resetGame(g) {
  const c = g.circuit;
  const slot = gridSlot(c, g.isDrift ? 0 : GRID_SLOT);
  g.car = placeCar(c, slot);
  g.field = g.isDrift ? [] : createField(c, c.def.grid || 6, MAX_SPEED);
  g.progress = Math.floor(slot.s / c.step) % c.N;
  g.s = slot.s;
  g.rows = null;
  g.lap = -1; g.lapTime = 0; g.lastLap = 0; g.raceTime = 0;
  g.score = 0; g.chain = 0; g.mult = 1; g.chainCool = 0;
  g.clipped = new Set();
  g.finishOrder = null;
  g.phase = 'countdown';
  // Five lights, then a short random hold so the start can't be timed.
  g.countdown = g.lightsFrom = LIGHT_STEP * 5 + 0.6 + Math.random() * 0.8;
  g.lights = 0;
  g.paused = false;
  g.tow = 0;
  g.position = g._shownPosition = g.isDrift ? 1 : GRID_SLOT + 1;
  g._positionFor = 0;
  g.topSpeed = 0;
}

const cue = (g, kind) => { g.cue = { id: g.cue.id + 1, kind }; };

/* ═══════════════════════════════════════════════════════════════
   GameLoop — physics, race control, scoring, particle emission
   ═══════════════════════════════════════════════════════════════ */
function GameLoop({ game, isMobile, quality, smokeApi, skidApi, sparkApi, dirtApi, onTap }) {
  const pad = useMemo(() => createPadReader(), []);
  const contactEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'YZX'), []);
  const contactOffset = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }, rawDt) => {
    if (document.hidden) return;
    const g = game.current;
    const stick = pad.read(onTap);
    g.padActive = stick.active;
    if (g.paused) return;
    const dt = Math.min(rawDt, 0.04);
    const c = g.circuit;
    const { N, step, lapLength } = c;
    const car = g.car;
    const t = clock.elapsedTime;

    /* ── Race control ── */
    if (g.phase === 'countdown') {
      g.countdown -= dt;
      g.lights = Math.min(5, Math.floor((g.lightsFrom - g.countdown) / LIGHT_STEP));
      if (g.countdown <= 0) { g.phase = 'racing'; g.countdown = 0; }
    }
    const live = g.phase === 'racing';
    if (live) g.raceTime += dt;

    /* Keyboard, touch and gamepad all feed one input. Before lights out the
       throttle only revs the engine. */
    const keys = g.input, drive = g.drive;
    drive.left = keys.left; drive.right = keys.right;
    drive.axis = keys.left || keys.right ? 0 : stick.axis;
    drive.brake = keys.brake || stick.brake;
    drive.throttle = keys.throttle || stick.throttle || (isMobile && !drive.brake && !stick.active);
    drive.handbrake = keys.handbrake || stick.handbrake;
    g.lookBack = keys.lookBack || stick.lookBack;
    const input = live ? drive : IDLE_INPUT;

    /* ── Rivals ── */
    if (live && g.field.length) {
      g._traffic = g._traffic || [];
      g._traffic.length = 0;
      for (const a of g.field) g._traffic.push(a);
      g._playerTraffic ||= { s: 0, lat: 0, v: 0 };
      g._playerTraffic.s = g.s; g._playerTraffic.lat = g.lat || 0; g._playerTraffic.v = car.speed;
      g._traffic.push(g._playerTraffic);
      for (const a of g.field) {
        if (a.finished) continue;
        stepRival(a, c, dt, g._traffic, t);
        if (!g.isDrift && a.lap >= c.laps) { a.finished = true; a.finishTime = g.raceTime; }
      }
    }

    /* ── Locate the player on the circuit ── */
    const prev = g.progress;
    let bestI = prev, bestD = Infinity;
    for (let k = prev - 5; k < prev + 18; k++) {
      const p = c.get(k);
      const d = (p.x - car.x) ** 2 + (p.z - car.z) ** 2;
      if (d < bestD) { bestD = d; bestI = ((k % N) + N) % N; }
    }
    if (bestD > 2200) {
      for (let k = 0; k < N; k += 2) {
        const p = c.get(k);
        const d = (p.x - car.x) ** 2 + (p.z - car.z) ** 2;
        if (d < bestD) { bestD = d; bestI = k; }
      }
    }

    /* Interpolated track frame under the car. */
    let pA = c.get(bestI), pB = c.get(bestI + 1);
    let sx = pB.x - pA.x, sz = pB.z - pA.z;
    let seg = ((car.x - pA.x) * sx + (car.z - pA.z) * sz) / (sx * sx + sz * sz || 1);
    if (seg < 0) {
      pB = pA; pA = c.get(bestI - 1);
      sx = pB.x - pA.x; sz = pB.z - pA.z;
      seg = ((car.x - pA.x) * sx + (car.z - pA.z) * sz) / (sx * sx + sz * sz || 1);
      bestI = ((bestI - 1) % N + N) % N;
    }
    seg = Math.max(0, Math.min(1, seg));
    const lp = (a, b) => a + (b - a) * seg;
    let nx = lp(pA.nx, pB.nx), nz = lp(pA.nz, pB.nz);
    const nl = Math.hypot(nx, nz) || 1;
    const p = {
      x: lp(pA.x, pB.x), y: lp(pA.y, pB.y), z: lp(pA.z, pB.z),
      nx: nx / nl, nz: nz / nl,
      ang: pA.ang + wrapAngle(pB.ang - pA.ang) * seg,
      tilt: lp(pA.tilt, pB.tilt), grade: lp(pA.grade, pB.grade),
      half: lp(pA.half, pB.half), curv: lp(pA.curv, pB.curv),
      curb: lp(pA.curb, pB.curb),
    };

    const dLat = (car.x - p.x) * p.nx + (car.z - p.z) * p.nz;
    // Advance the next frame's local search with the car. Leaving this at
    // the grid selected a stale segment until the global fallback kicked in.
    g.progress = bestI;
    g.lat = dLat;
    const onRoad = Math.abs(dLat) < p.half + CURB * 0.6;
    // a wheel is on the kerb before the middle of the car is
    g.kerb = Math.abs(dLat) > p.half - 0.85 && Math.abs(dLat) < p.half + CURB && car.speed > 6;

    /* ── Lap crossing / finish ── */
    const prevS = g.s;
    g.s = bestI * step + seg * step;
    const startS = c.startIndex * step;
    const fwd = (g.s - prevS + lapLength) % lapLength;
    if (fwd > 0 && fwd < lapLength / 2) {
      const toLine = (startS - prevS + lapLength) % lapLength;
      if (toLine > 0 && toLine <= fwd && g.phase === 'racing') {
        g.lap++;
        // the grid-to-line crossing advances the counter but isn't a lap time
        if (g.lapTime > 5) {
          g.lastLap = g.lapTime;
          const isBest = !g.bestLap || g.lastLap < g.bestLap;
          if (isBest) {
            g.bestLap = g.lastLap;
            store(bestKey(c.id), String(g.bestLap));
          }
          g.popupId++;
          g.popup = { id: g.popupId, kind: 'lap', t: g.lastLap, best: isBest };
          if (g.isDrift || g.lap < c.laps) cue(g, isBest ? 'best' : 'lap');
        }
        if (!g.isDrift && g.lap >= c.laps) {
          g.phase = 'finished';
          cue(g, 'finish');
          g.finishOrder = standings(c, { lap: g.lap, s: g.s }, g.field);
        }
        g.lapTime = 0;
      }
    }
    if (g.phase === 'racing') g.lapTime += dt;

    /* ── Slipstream: tuck in behind a rival for more speed ── */
    let tow = 0;
    if (live && car.speed > 30) {
      for (const a of g.field) {
        let gap = a.s - g.s;
        if (gap < -lapLength / 2) gap += lapLength;
        if (gap > TOW_MIN && gap < TOW_MAX && Math.abs(a.lat - dLat) < 1.9) tow = Math.max(tow, 1 - (gap - TOW_MIN) / (TOW_MAX - TOW_MIN) * 0.6);
      }
    }
    g.tow += (tow - g.tow) * Math.min(1, dt * 3);
    g._tune ||= { top: 1, accel: 1 };
    g._tune.top = 1 + g.tow * 0.05;
    g._tune.accel = 1 + g.tow * 0.3;

    /* ── Physics ── */
    car.grade = p.grade;
    if (g.isDrift) stepDriftCar(car, input, dt, onRoad);
    else stepCar(car, input, dt, onRoad, g._tune);
    if (car.speed > g.topSpeed) g.topSpeed = car.speed;

    /* ── Barriers on both sides ── */
    const wallLat = p.half + CURB + RUNOFF - 0.9;
    if (Math.abs(dLat) > wallLat) {
      const sign = Math.sign(dLat);
      const over = Math.abs(dLat) - wallLat;
      car.x -= p.nx * sign * over;
      car.z -= p.nz * sign * over;
      const vn = (car.vx * p.nx + car.vz * p.nz) * sign;
      if (vn > 0) {
        car.vx -= p.nx * sign * vn * 1.55;
        car.vz -= p.nz * sign * vn * 1.55;
        car.vx *= 0.92; car.vz *= 0.92;
        if (car.yawRate !== undefined) car.yawRate *= 0.5;
        g.shake = Math.max(g.shake, Math.min(1.2, vn * 0.06));
        g.impactId++; g.impactStr = Math.min(1, vn * 0.05);
        if (vn > 2) pad.rumble(vn * 0.05, vn * 0.03, 160);
        sparkApi.current?.emit(car.x + p.nx * sign * 0.9, car.visY + 0.5, car.z + p.nz * sign * 0.9, car.vx, car.vz, 7);
        // a hit ends a drift chain
        if (g.isDrift && vn > 4) { g.chain = 0; g.mult = 1; }
      }
    }

    /* ── Rival collisions ── */
    const fx = Math.sin(car.heading), fz = Math.cos(car.heading);
    const cOff = 1.15, cR = 1.2, minD = cR * 2;
    for (const a of g.field) {
      const ddx = a.x - car.x, ddz = a.z - car.z;
      if (ddx * ddx + ddz * ddz > 64) continue;
      const afx = Math.sin(a.ang), afz = Math.cos(a.ang);
      const avx = afx * a.v, avz = afz * a.v;
      for (const oa of [-cOff, cOff]) {
        const pcx = car.x + fx * oa, pcz = car.z + fz * oa;
        for (const ob of [-cOff, cOff]) {
          let hx = pcx - (a.x + afx * ob), hz = pcz - (a.z + afz * ob);
          const d = Math.hypot(hx, hz);
          if (d >= minD || d < 1e-4) continue;
          hx /= d; hz /= d;
          const push = minD - d;
          car.x += hx * push * 0.7; car.z += hz * push * 0.7;
          const vn = (car.vx - avx) * hx + (car.vz - avz) * hz;
          if (vn < 0) {
            car.vx -= hx * vn * 1.4;
            car.vz -= hz * vn * 1.4;
            car.vx *= 0.95; car.vz *= 0.95;
            a.v = Math.max(4, a.v + vn * 0.25);    // they lose time too
            g.shake = Math.max(g.shake, Math.min(1.1, -vn * 0.05));
            if (-vn > 4) {
              g.impactId++; g.impactStr = Math.min(1, -vn * 0.04);
              pad.rumble(-vn * 0.05, -vn * 0.03, 140);
              sparkApi.current?.emit((pcx + a.x) / 2, a.y + 0.45, (pcz + a.z) / 2, car.vx, car.vz, 5);
            }
          }
        }
      }
    }

    /* ── Surface following: height, roll, pitch ── */
    const lx = Math.cos(car.heading), lz = -Math.sin(car.heading);
    // surface gradient = tilt across the track + grade along it
    const gx = p.tilt * p.nx + p.grade * Math.sin(p.ang);
    const gz = p.tilt * p.nz + p.grade * Math.cos(p.ang);
    const targetRoll = Math.atan(gx * lx + gz * lz);
    const targetPitch = -Math.atan(gx * fx + gz * fz);
    const kv = Math.min(1, dt * 14);
    car.visRoll += (targetRoll - car.visRoll) * kv;
    car.visPitch += (targetPitch - car.visPitch) * kv;

    /* Match the road at the four real tyre contact patches. The model uses a
       YZX Euler order, so rotate each local contact point with that exact same
       transform instead of approximating its height from pitch/roll. */
    const finalLat = (car.x - p.x) * p.nx + (car.z - p.z) * p.nz;
    let targetY = g.roadHeight(car.x, car.z, g.s) ?? surfaceY(p, finalLat);
    const wheels = g.isDrift ? COUPE_WHEELS : F1_WHEELS;
    contactEuler.set(car.visPitch, car.heading, car.visRoll, 'YZX');
    for (const wheel of wheels) {
      // Rotate the hub, then subtract the tyre radius in world space.
      // Include the F1 suspension offset used by PlayerF1.
      const suspension = g.isDrift ? 0
        : (wheel.front ? 1 : -1) * car.longG * 0.012
          + THREE.MathUtils.clamp(car.lateralG * 0.03, -0.07, 0.07) * (wheel.x > 0 ? -1 : 1);
      contactOffset.set(wheel.x, wheel.r + suspension, wheel.z).applyEuler(contactEuler);
      const worldX = car.x + contactOffset.x;
      const worldZ = car.z + contactOffset.z;
      let roadY = g.roadHeight(worldX, worldZ);
      if (roadY === null) {
        const along = contactOffset.x * Math.sin(p.ang) + contactOffset.z * Math.cos(p.ang);
        const wf = c.frameAt(g.s + along);
        const wheelLat = (worldX - wf.x) * wf.nx + (worldZ - wf.z) * wf.nz;
        roadY = surfaceY(wf, wheelLat);
      }
      targetY = Math.max(targetY, roadY - contactOffset.y + wheel.r + 0.012);
    }
    // Height must follow both rises and drops immediately. Smoothing only the
    // downward movement was the source of the visible hovering after crests.
    car.visY = targetY;

    /* ── Standings ── */
    if (!g.isDrift) {
      g._standTimer = (g._standTimer || 0) + dt;
      if (g._standTimer >= 0.1 || !g.rows) {
        g._standTimer = 0;
        const rows = standings(c, { lap: g.lap, s: g.s }, g.field);
        const mine = rows.find((r) => r.player).d;
        const pace = Math.max(12, car.speed);
        for (const r of rows) r.gap = (mine - r.d) / pace;
        g.position = rows.findIndex((r) => r.player) + 1;
        g.rows = rows;
        // announce a place once it has held for half a second
        if (g.position !== g._shownPosition && live && g.raceTime > 3) {
          g._positionFor += 0.1;
          if (g._positionFor >= 0.5) {
            const gained = g.position < g._shownPosition;
            g._shownPosition = g.position; g._positionFor = 0;
            cue(g, gained ? 'up' : 'down');
            g.popupId++;
            g.popup = { id: g.popupId, kind: 'place', t: g.position, best: gained };
          }
        } else { g._positionFor = 0; if (g.raceTime <= 3) g._shownPosition = g.position; }
      }
    }

    /* ── Drift scoring ── */
    if (g.isDrift) {
      if (live && car.drifting && !car.reverse && car.speed > 7 && onRoad) {
        g.chainCool = 1.1;
        g.chain += car.speed * car.slip * dt * 3.2;
        g.mult = Math.min(6, 1 + g.chain / 900);

        // clipping points: brush an apex on the inside while sideways
        for (const ap of c.apexes) {
          if (g.clipped.has(ap.i)) continue;
          const as = ap.i * step;
          let ds = Math.abs(g.s - as);
          if (ds > lapLength / 2) ds = lapLength - ds;
          if (ds > 7) continue;
          const inside = ap.side > 0 ? dLat > p.half * 0.35 : dLat < -p.half * 0.35;
          if (!inside) continue;
          g.clipped.add(ap.i);
          g.chain += 260 * (0.6 + ap.tight);
          g.mult = Math.min(6, g.mult + 0.4);
          g.clipFlash = 1;
          cue(g, 'clip');
          g.popupId++;
          g.popup = { id: g.popupId, kind: 'clip', t: Math.round(260 * (0.6 + ap.tight)) };
        }
      } else if (g.chainCool > 0) {
        g.chainCool -= dt;
        if (g.chainCool <= 0) {
          // chain banked
          g.score += g.chain * g.mult;
          if (g.score > g.best) {
            g.best = g.score;
            store(driftKey(c.id), String(Math.floor(g.best)));
          }
          if (g.chain > 200) {
            g.popupId++;
            cue(g, 'bank');
            g.popup = { id: g.popupId, kind: 'bank', t: Math.round(g.chain * g.mult) };
          }
          g.chain = 0; g.mult = 1;
          g.clipped = new Set();
        }
      }
      g.clipFlash *= (1 - dt * 3);
    }

    /* ── Camera shake + particles ── */
    if (car.driftJustEntered) g.shake = Math.max(g.shake, 0.3);
    if (!onRoad && car.speed > 6) g.shake = Math.max(g.shake, 0.22);
    if (g.kerb) g.shake = Math.max(g.shake, 0.1);
    g._buzz = (g._buzz || 0) - dt;
    if (stick.active && live && g._buzz <= 0 && (g.kerb || !onRoad || car.slip > 0.3)) {
      g._buzz = 0.11;
      pad.rumble(onRoad ? 0.08 : 0.35, g.kerb ? 0.5 : 0.22, 110);
    }
    g.shake *= (1 - dt * 6);

    const surfAt = (ox, oz) => surfaceY(p, dLat + p.nx * ox + p.nz * oz);
    const rx = -fz, rz = fx;
    g._trailTimer = (g._trailTimer || 0) + dt;
    const trailStep = 1 / (30 * quality.particles);
    const emitTrail = g._trailTimer >= trailStep;
    // long enough to meet the previous mark, so skids read as lines
    const markLength = car.speed * g._trailTimer * 1.15 + 0.15;
    if (emitTrail) g._trailTimer %= trailStep;
    if (emitTrail && car.drifting && onRoad) {
      const amt = Math.max(car.slip, input.brake ? 0.25 : 0);
      for (const side of [-0.85, 0.85]) {
        const ox = -fx * 1.4 + rx * side, oz = -fz * 1.4 + rz * side;
        const gy = surfAt(ox, oz);
        smokeApi.current?.emit(car.x + ox, gy + 0.2, car.z + oz, amt);
        skidApi.current?.emit(car.x + ox, gy + 0.035, car.z + oz, Math.atan2(car.vx, car.vz), car.visRoll, amt, markLength);
      }
    }
    if (!g.isDrift && car.speed > MAX_SPEED * 0.78 && Math.random() > 0.72) {
      sparkApi.current?.emit(car.x - fx * 1.9, surfAt(-fx * 1.9, -fz * 1.9) + 0.08, car.z - fz * 1.9, car.vx, car.vz, 2);
    }
    if (emitTrail && !onRoad && car.speed > 5) {
      dirtApi.current?.emit(car.x - fx * 0.6, surfAt(-fx * 0.6, -fz * 0.6), car.z - fz * 0.6);
    }
  }, -3);
  return null;
}

/* ═══════════════════════════════════════════════════════════════
   RaceCam — orbit on the start card, then chase, onboard or nose.
   Holding look-back flips whichever view is active.
   ═══════════════════════════════════════════════════════════════ */
/* Mounting points in the car's own space: [height, distance forward]. */
const MOUNTS = {
  f1: { onboard: [1.34, -0.35], nose: [0.86, 1.5] },
  coupe: { onboard: [1.2, 0.75], nose: [0.72, 2.2] },
};
const SWOOP = 1.4;   // seconds from the orbit to the grid view

function RaceCam({ game, view }) {
  const st = useRef({ heading: null, y: 0, spd: 0, swing: 0, look: 0, swoop: 0 });
  const v = useMemo(() => ({
    pos: new THREE.Vector3(), at: new THREE.Vector3(), up: new THREE.Vector3(),
    from: new THREE.Vector3(), fromAt: new THREE.Vector3(),
    euler: new THREE.Euler(0, 0, 0, 'YZX'), quat: new THREE.Quaternion(),
  }), []);
  const { camera } = useThree();

  useFrame(({ clock }, rawDt) => {
    const g = game.current;
    if (g.paused) return;
    const car = g.car;
    const s = st.current;
    const dt = Math.min(rawDt, 0.05);
    if (s.heading === null) { s.heading = car.heading; s.y = car.visY; }

    /* Start card: a slow orbit around the car on the grid. */
    if (g.phase === 'ready') {
      const t = clock.elapsedTime * 0.35;
      camera.up.set(0, 1, 0);
      camera.position.set(car.x + Math.sin(t) * 9, car.visY + 2.7 + Math.sin(t * 0.7) * 0.7, car.z + Math.cos(t) * 9);
      camera.lookAt(car.x, car.visY + 0.6, car.z);
      // leave the car clear of the card: right of it, or above it on a phone
      if (camera.aspect > 1.1) camera.rotateY(0.3); else camera.rotateX(-0.24);
      camera.fov = 44;
      camera.updateProjectionMatrix();
      v.from.copy(camera.position); camera.getWorldDirection(v.fromAt).multiplyScalar(9).add(v.from);
      s.heading = car.heading; s.y = car.visY; s.swoop = SWOOP;
      return;
    }

    s.spd += (car.speed / MAX_SPEED - s.spd) * (1 - Math.exp(-6 * dt));
    const spd = s.spd;
    const kh = 1 - Math.exp(-(6 + 10 * spd) * dt);
    s.heading += wrapAngle(car.heading - s.heading) * kh;
    s.y += (car.visY - s.y) * (1 - Math.exp(-12 * dt));
    s.look += (-(car.steer || 0) * 3.2 - s.look) * (1 - Math.exp(-4 * dt));
    const side = g.lookBack ? -1 : 1;
    const mount = view !== 'chase' && MOUNTS[g.isDrift ? 'coupe' : 'f1'][view];
    let fov;

    if (mount) {
      v.quat.setFromEuler(v.euler.set(car.visPitch, car.heading, car.visRoll));
      v.pos.set(0, mount[0], mount[1]).applyQuaternion(v.quat);
      v.pos.x += car.x; v.pos.y += car.visY; v.pos.z += car.z;
      v.at.set(-s.look * 0.5, -0.5, 12 * side).applyQuaternion(v.quat).add(v.pos);
      v.up.set(0, 1, 0).applyQuaternion(v.quat);
      fov = 68 + spd * 16;
    } else {
      const back = (6.9 + spd * 3) * side, up = 2.45 + spd * 0.9;
      const swingT = (car.drifting && car.slip > 0.12) ? Math.min(car.slip * 3, 3.6) * -car.slipSign : 0;
      s.swing += (swingT - s.swing) * (1 - Math.exp(-5 * dt));
      v.pos.set(
        car.x - Math.sin(s.heading) * back - Math.cos(s.heading) * s.swing,
        s.y + up,
        car.z - Math.cos(s.heading) * back + Math.sin(s.heading) * s.swing,
      );
      // stay on the track side of the barrier when the car slides against it
      const c = g.circuit, a = c.frameAt(g.s);
      const along = (v.pos.x - car.x) * Math.sin(a.ang) + (v.pos.z - car.z) * Math.cos(a.ang);
      const w = c.frameAt(g.s + along);
      const camLat = (v.pos.x - w.x) * w.nx + (v.pos.z - w.z) * w.nz;
      const over = Math.abs(camLat) - (w.half + CURB + RUNOFF - 1.4);
      if (over > 0) { v.pos.x -= w.nx * Math.sign(camLat) * over; v.pos.z -= w.nz * Math.sign(camLat) * over; }
      // look slightly into the corner rather than straight at the gearbox
      v.at.set(car.x - Math.cos(car.heading) * s.look, s.y + 1, car.z + Math.sin(car.heading) * s.look);
      v.up.set(0, 1, 0);
      fov = 56 + spd * 22;
    }

    const shake = g.shake * (mount ? 0.05 : 0.32) + (mount ? spd * spd * 0.006 : 0);
    if (shake > 0.002) {
      v.pos.x += (Math.random() - 0.5) * shake;
      v.pos.y += (Math.random() - 0.5) * shake * 0.6;
      v.pos.z += (Math.random() - 0.5) * shake;
    }

    /* Glide from the orbit into the driving view while the lights come on. */
    if (s.swoop > 0) {
      s.swoop = Math.max(0, s.swoop - dt);
      const k = 1 - s.swoop / SWOOP, e = k * k * (3 - 2 * k);
      v.pos.lerpVectors(v.from, v.pos, e);
      v.at.lerpVectors(v.fromAt, v.at, e);
      camera.fov = 44 + (fov - 44) * e;
    } else camera.fov += (fov - camera.fov) * kh;
    camera.position.copy(v.pos);
    camera.up.copy(v.up);
    camera.lookAt(v.at);
    camera.updateProjectionMatrix();
  }, -1);
  return null;
}

/* ═══════════════════════════════════════════════════════════════
   AdaptiveQuality — keeps the frame rate up on whatever hardware is
   running it. Drops render resolution when needed.
   ═══════════════════════════════════════════════════════════════ */
function AdaptiveQuality({ quality }) {
  const { gl, setDpr } = useThree();
  const st = useRef({ t: 0, n: 0, dpr: Math.min(window.devicePixelRatio, quality.maxDpr), good: 0, bad: 0 });
  useFrame((_, dt) => {
    const s = st.current;
    if (document.hidden || dt > 0.2) { s.t = 0; s.n = 0; return; }
    s.t += dt; s.n++;
    if (s.t < 1.5) return;
    const fps = s.n / s.t;
    s.t = 0; s.n = 0;
    if (import.meta.env.DEV) window.__hpFps = Math.round(fps);
    s.bad = fps < 50 ? s.bad + 1 : 0;
    s.good = fps > 58 ? s.good + 1 : 0;
    // Lower resolution quickly, restore only after sustained headroom.
    // Use R3F's setter so viewport state and drawing-buffer size stay in sync.
    const ceiling = Math.min(window.devicePixelRatio, quality.maxDpr);
    const next = s.bad >= 1 ? Math.max(quality.minDpr, s.dpr - 0.15)
      : s.good >= 4 ? Math.min(ceiling, s.dpr + 0.05) : s.dpr;
    if (Math.abs(next - s.dpr) > 0.001) {
      s.dpr = next; s.good = 0; s.bad = 0;
      setDpr(next);
    }
    if (import.meta.env.DEV) window.__hpRenderStats = {
      fps: Math.round(fps), dpr: s.dpr, calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    };
  });
  return null;
}

/* Renderer-level settings that R3F doesn't expose declaratively. */
function Rig({ theme }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    if (import.meta.env.DEV) Object.assign(window, { __hpScene: scene, __hpGL: gl, __hpCam: camera });
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = theme.exposure;
    const far = camera.far;
    scene.fog = new THREE.Fog(
      theme.fog,
      Math.min(theme.fogNear, far * 0.25),
      Math.min(theme.fogFar, far * 0.82),
    );
  }, [gl, scene, camera, theme]);
  return null;
}

/* ═══════════════════════════════════════════════════════════════
   HUD widgets
   ═══════════════════════════════════════════════════════════════ */
function Minimap({ circuit, carX, carZ, rivals }) {
  const { path, map, start } = useMemo(() => {
    const b = circuit.bounds;
    const W = 150, H = 100, pad = 9;
    const spanX = Math.max(1, b.maxX - b.minX), spanZ = Math.max(1, b.maxZ - b.minZ);
    const k = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanZ);
    const map = (x, z) => [
      W / 2 + (x - b.cx) * k,
      H / 2 + (z - b.cz) * k,
    ];
    const pts = circuit.pts.filter((_, i) => i % 4 === 0);
    const path = pts.map((p, i) => {
      const [sx, sy] = map(p.x, p.z);
      return `${i === 0 ? 'M' : 'L'}${sx.toFixed(1)},${sy.toFixed(1)}`;
    }).join(' ') + ' Z';
    const sp = circuit.get(circuit.startIndex);
    return { path, map, start: map(sp.x, sp.z) };
  }, [circuit]);

  const [cx, cy] = map(carX, carZ);
  return (
    <svg viewBox="0 0 150 100" className="w-[112px] md:w-[150px]" aria-hidden="true">
      <path d={path} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="5.5" strokeLinejoin="round" />
      <path d={path} fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1" strokeDasharray="2 3" />
      <circle cx={start[0]} cy={start[1]} r="2.4" fill="rgba(255,255,255,0.8)" />
      {rivals.map((r, i) => {
        const [rx, ry] = map(r.x, r.z);
        return <circle key={i} cx={rx} cy={ry} r="2.1" fill={r.color} opacity="0.9" />;
      })}
      <circle cx={cx} cy={cy} r="3.4" fill="#FF7C00" stroke="#000" strokeWidth="0.8" />
    </svg>
  );
}

const fmtLap = (t) => {
  if (!t) return '--:--.--';
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`;
};
const ord = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 - n % 10 !== 10 && n % 10 < 4) ? n % 10 : 0]}`;

/* ═══════════════════════════════════════════════════════════════
   Page
   ═══════════════════════════════════════════════════════════════ */
export default function Drift() {
  useSEO({
    title: 'Race',
    description: raceDescription,
    path: '/drift',
  });

  /* The page opens directly on the race preview. The game remains in its
     ready phase until the visitor explicitly accepts the play prompt. */
  const [circuitId, setCircuitId] = useState('ridge');
  const circuit = useMemo(
    () => (circuitId ? buildCircuit(circuitById(circuitId)) : null),
    [circuitId],
  );
  const theme = circuit ? THEMES[circuit.theme] : THEMES.noon;
  /* The game object has to exist before the scene children render — they
     read the rival field on mount — so it is swapped during render rather
     than in an effect. Idempotent: only rebuilt when the circuit changes. */
  const game = useRef(null);
  if (circuit && (!game.current || game.current.circuit !== circuit)) {
    game.current = createGame(circuit);
  }

  useEffect(() => {
    if (circuit) store('hp-race-circuit', circuit.id);
  }, [circuit]);

  const [view, setView] = useState(() => { const v = stored('hp-race-camera', 'chase'); return CAMERAS.includes(v) ? v : 'chase'; });
  const [viewNote, setViewNote] = useState('');
  const [paused, setPausedState] = useState(false);
  const [volume, setVolume] = useState(() => { const v = Number(stored('hp-race-volume', 0.8)); return v >= 0 && v <= 1 ? v : 0.8; });

  const smokeApi = useRef(null);
  const skidApi = useRef(null);
  const sparkApi = useRef(null);
  const dirtApi = useRef(null);
  const rootRef = useRef(null);
  const { isFullscreen, supported: fsSupported, toggle: toggleFullscreen, enter: enterFullscreen, lockLandscape } = useFullscreen(rootRef);

  const fsArmed = useRef(false);
  const goFullscreenOnce = () => {
    if (fsArmed.current || !fsSupported) return;
    fsArmed.current = true;
    enterFullscreen().then(lockLandscape);
  };

  const [touch] = useState(() => typeof window !== 'undefined' && matchMedia('(pointer: coarse)').matches);
  const quality = useMemo(() => detectQuality(), []);
  const [picker, setPicker] = useState(false);
  const pickerRef = useRef(false);
  pickerRef.current = picker;
  const [pageVisible, setPageVisible] = useState(() => !document.hidden);
  useEffect(() => {
    const visibility = () => setPageVisible(!document.hidden);
    document.addEventListener('visibilitychange', visibility);
    return () => document.removeEventListener('visibilitychange', visibility);
  }, []);
  const [hud, setHud] = useState({
    speed: 0, gear: 1, rpm: 0, phase: 'ready', countdown: 0,
    lap: 0, lapTime: 0, lastLap: 0, bestLap: 0, position: 1,
    score: 0, chain: 0, mult: 1, best: 0,
    carX: 0, carZ: 0, speedPct: 0, rivals: [], rows: [], finishOrder: null,
    slipDeg: 0, drifting: false, lights: 0, raceTime: 0, topSpeed: 0, tow: 0, pad: false,
  });
  const [popup, setPopup] = useState(null);
  const popupRef = useRef(0);
  const [soundOn, setSoundOn] = useState(true);
  const audioRef = useRef(null);
  const soundOnRef = useRef(soundOn);
  soundOnRef.current = soundOn;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  const ensureAudio = useCallback(() => {
    if (!audioRef.current) {
      audioRef.current = createRaceAudio();
      audioRef.current.setMuted(!soundOnRef.current);
      audioRef.current.setVolume(volumeRef.current);
    }
    audioRef.current.start();
  }, []);
  const toggleSound = useCallback(() => {
    const next = !soundOnRef.current;
    soundOnRef.current = next;
    setSoundOn(next);
    ensureAudio();
    audioRef.current.setMuted(!next);
  }, [ensureAudio]);

  const setPaused = useCallback((next) => {
    const g = game.current;
    if (!g || (next && g.phase !== 'racing' && g.phase !== 'countdown')) return;
    g.paused = next;
    setPausedState(next);
    audioRef.current?.setPaused(next || document.hidden);
  }, []);

  const restart = useCallback(() => {
    const g = game.current;
    if (!g) return;
    resetGame(g);
    skidApi.current?.clear();
    setPaused(false);
    ensureAudio();
  }, [ensureAudio, setPaused]);

  const startRace = useCallback(() => {
    const g = game.current;
    if (!g) return;
    if (g.phase === 'ready' || g.phase === 'finished') restart();
    else ensureAudio();
    goFullscreenOnce();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ensureAudio, restart]);

  const nextView = useCallback(() => {
    setView((v) => {
      const next = CAMERAS[(CAMERAS.indexOf(v) + 1) % CAMERAS.length];
      store('hp-race-camera', next);
      setViewNote(CAMERA_NAMES[next]);
      return next;
    });
  }, []);
  useEffect(() => {
    if (!viewNote) return undefined;
    const id = setTimeout(() => setViewNote(''), 1100);
    return () => clearTimeout(id);
  }, [viewNote, view]);

  const changeVolume = (e) => {
    const next = Number(e.target.value);
    setVolume(next);
    store('hp-race-volume', next);
    audioRef.current?.setVolume(next);
  };

  /* Gamepad buttons that act once per press. */
  const onTap = useCallback((action) => {
    const g = game.current;
    if (!g) return;
    if (action === 'camera') nextView();
    if (action === 'pause') setPaused(!g.paused);
    if (action === 'confirm') {
      if (g.paused) setPaused(false);
      else if (g.phase === 'ready' || g.phase === 'finished') startRace();
    }
  }, [nextView, setPaused, startRace]);

  const chooseCircuit = (id) => {
    setPicker(false);
    setPausedState(false);
    if (id !== circuitId) audioRef.current?.setPaused(document.hidden);
    setCircuitId(id);
  };

  /* ── Audio: smooth controls at 30 Hz, independent of rendering ── */
  useEffect(() => {
    let lastImpact = 0, lastGame = null;
    const slots = [null, null];
    const loop = () => {
      const a = audioRef.current, g = game.current;
      if (!a || !g || document.hidden) return;
      if (lastGame !== g) { lastGame = g; lastImpact = g.impactId; }
      const c = g.car;
      /* The two nearest rivals get a voice each. A car keeps its voice until
         another is clearly closer, so passes don't swap sounds midway. */
      const near = g.field
        .map((r) => ({ r, d: Math.hypot(r.x - c.x, r.z - c.z) }))
        .filter((n) => n.d < 60).sort((p, q) => p.d - q.d);
      for (let i = 0; i < slots.length; i++) {
        const mine = near.find((n) => n.r === slots[i]);
        const other = near.find((n) => !slots.includes(n.r));
        if (!mine || (other && other.d < mine.d * 0.7)) slots[i] = other?.r || null;
      }
      const sinH = Math.sin(c.heading), cosH = Math.cos(c.heading);
      const rivals = slots.map((r) => {
        if (!r) return null;
        const dx = r.x - c.x, dz = r.z - c.z, d = Math.hypot(dx, dz) || 1;
        const vx = c.vx - Math.sin(r.ang) * r.v, vz = c.vz - Math.cos(r.ang) * r.v;
        return {
          distance: d,
          pan: -((dx * cosH - dz * sinH) / d) * (g.lookBack ? -1 : 1),
          closing: (vx * dx + vz * dz) / d,
          rpm: revsFor(r.v),
        };
      });
      const waiting = g.phase === 'countdown';
      a.update({
        mode: g.isDrift ? 'drift' : 'race',
        rpm: waiting && g.drive.throttle ? 0.95 : c.rpm,
        speed: c.speed, gear: c.reverse ? -1 : gearFor(c.speed),
        throttle: (g.phase === 'racing' || waiting) && g.drive.throttle && !g.drive.brake,
        braking: c.braking, drifting: c.drifting, slip: c.slip, onRoad: c.onRoad,
        kerb: g.kerb, tow: g.tow > 0.3, rivals, cue: g.cue,
        phase: g.phase, lights: g.lights,
      });
      if (g.impactId > lastImpact) { lastImpact = g.impactId; a.impact(g.impactStr); }
    };
    const visibility = () => {
      if (document.hidden) setPaused(true);
      audioRef.current?.setPaused(document.hidden || !!game.current?.paused);
    };
    const id = setInterval(loop, 1000 / 30);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', visibility);
      audioRef.current?.dispose();
      audioRef.current = null;
    };
  }, [setPaused]);

  /* ── Keyboard ── */
  useEffect(() => {
    const map = {
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'throttle', KeyW: 'throttle',
      ArrowDown: 'brake', KeyS: 'brake',
      Space: 'handbrake', ShiftLeft: 'handbrake', KeyQ: 'lookBack',
    };
    const down = (e) => {
      const g = game.current;
      if (!g) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const control = e.target instanceof Element && e.target.closest('button, a, input');
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (e.repeat) return;
        if (pickerRef.current) setPicker(false);
        else setPaused(!g.paused);
        return;
      }
      if (e.code === 'KeyR') { if (!e.repeat) restart(); return; }
      if (e.code === 'KeyC') { if (!e.repeat) nextView(); return; }
      if (e.code === 'KeyM') { toggleSound(); return; }
      if (control && (e.code === 'Space' || e.code === 'Enter' || control.matches('input'))) return;
      if (e.code === 'Enter' && g.phase !== 'racing') { startRace(); return; }
      if (!map[e.code]) return;
      e.preventDefault();
      if (g.paused) return;
      if (map[e.code] === 'throttle' && !e.repeat && g.phase === 'ready') startRace();
      g.input[map[e.code]] = true;
      ensureAudio();
    };
    const up = (e) => { if (map[e.code] && game.current) game.current.input[map[e.code]] = false; };
    const blur = () => {
      if (!game.current) return;
      const i = game.current.input;
      for (const key in i) i[key] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [ensureAudio, startRace, restart, nextView, setPaused, toggleSound]);

  /* ── HUD poll ── */
  useEffect(() => {
    const id = setInterval(() => {
      if (document.hidden) return;
      const g = game.current;
      if (!g) return;
      if (import.meta.env.DEV) window.__hpRace = g;
      const c = g.car;
      setHud({
        speed: Math.round(c.speed * 3.6),
        gear: c.reverse ? 'R' : gearFor(c.speed),
        rpm: c.rpm,
        phase: g.phase,
        countdown: g.countdown,
        lights: g.lights, raceTime: g.raceTime, topSpeed: g.topSpeed, tow: g.tow, pad: !!g.padActive,
        lap: g.lap,
        lapTime: g.lapTime,
        lastLap: g.lastLap,
        bestLap: g.bestLap,
        position: g.position,
        score: Math.floor(g.score),
        chain: Math.floor(g.chain),
        mult: g.mult,
        best: Math.floor(g.best),
        carX: c.x, carZ: c.z,
        speedPct: c.speed / MAX_SPEED,
        slipDeg: c.slipDeg,
        drifting: c.drifting,
        rivals: g.field.map((a) => ({ x: a.x, z: a.z, color: a.color })),
        rows: g.rows || [],
        finishOrder: g.finishOrder,
      });
      const dp = g.popup;
      if (dp && dp.id > popupRef.current) {
        popupRef.current = dp.id;
        setPopup(dp);
        setTimeout(() => setPopup((q) => (q && q.id === dp.id ? null : q)), 2000);
      }
    }, 66);
    return () => clearInterval(id);
  }, []);

  const press = (key, v) => (e) => {
    e.preventDefault();
    const g = game.current;
    if (!g) return;
    g.input[key] = v;
    if (v) ensureAudio();
  };

  const carRef = useCallback(() => game.current?.car, []);
  const fieldRef = useRef([]);
  if (game.current) fieldRef.current = game.current.field;
  const focus = useCallback(() => {
    const c = game.current?.car;
    return c ? { x: c.x, y: c.visY, z: c.z } : null;
  }, []);

  const isDrift = circuit?.kind === 'drift';
  const accent = isDrift ? DRIFT_PAINT : ACCENT;
  const touchBtn = 'pointer-events-auto select-none flex items-center justify-center w-[72px] h-[72px] rounded-full bg-black/35 backdrop-blur-xl border border-white/25 text-white text-[26px] active:bg-white/30 touch-none';
  const chip = 'pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full border border-white/15 bg-black/45 px-4 text-[13px] font-medium text-white/85 no-underline shadow-lg backdrop-blur-xl transition-colors hover:bg-black/70 hover:text-white cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
  const iconChip = `${chip} w-10 justify-center !px-0 text-[17px]`;
  const primary = 'pointer-events-auto inline-flex h-12 items-center justify-center rounded-full border-none px-8 text-[15px] font-semibold text-black cursor-pointer transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
  const card = 'pointer-events-auto rounded-3xl border border-white/12 bg-[#0b0c0e]/85 text-white shadow-2xl backdrop-blur-xl';
  const driving = hud.phase === 'racing' || hud.phase === 'countdown';

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 bg-black overflow-hidden font-sans select-none"
      style={{ WebkitUserSelect: 'none', WebkitTouchCallout: 'none', touchAction: 'manipulation' }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {circuit && (
      <Canvas
        key={circuit.id}
        frameloop={pageVisible ? 'always' : 'never'}
        shadows={false}
        camera={{ position: [0, 6, 40], fov: 55, near: 0.4, far: quality.far }}
        dpr={[quality.minDpr, quality.maxDpr]}
        gl={{ antialias: quality.antialias, powerPreference: 'high-performance', stencil: false }}
      >
        <Rig theme={theme} />
        <AdaptiveQuality quality={quality} />
        <LightRig theme={theme} focus={focus} />
        <World circuit={circuit} theme={theme} />
        <RivalField fieldRef={fieldRef} />
        <SkidMarks api={skidApi} />
        {isDrift
          ? <PlayerCoupe carRef={carRef} paint={DRIFT_PAINT} night={theme.night} />
          : <PlayerF1 carRef={carRef} accent={ACCENT} />}
        <TyreSmoke api={smokeApi} color={theme.night ? '#cdd3e2' : '#f1f2f5'} />
        <Sparks api={sparkApi} />
        <DirtKick api={dirtApi} color={theme.ground} />
        <GameLoop
          game={game} isMobile={touch} quality={quality}
          smokeApi={smokeApi} skidApi={skidApi} sparkApi={sparkApi} dirtApi={dirtApi}
          onTap={onTap}
        />
        <RaceCam game={game} view={view} />
      </Canvas>
      )}

      {/* ── HUD ── */}
      {circuit && (
      <div className="absolute inset-0 pointer-events-none p-[clamp(12px,3vw,28px)] flex flex-col justify-between z-10">

        {/* Top bar */}
        <div className="flex justify-between items-start w-full gap-3">
          <div className="flex flex-col gap-2 items-start">
            <div className="flex gap-2 flex-wrap">
              <Link to="/" className={chip}><FiArrowLeft aria-hidden="true" />Site</Link>
              <button onClick={() => { setPaused(true); setPicker((v) => !v); }} className={chip}>
                <span className="h-2 w-2 rounded-full" style={{ background: accent }} />
                {circuit.name}<FiChevronDown aria-hidden="true" />
              </button>
              <button onClick={nextView} className={iconChip} title="Change camera (C)" aria-label={`Change camera. Now: ${CAMERA_NAMES[view]}`}><FiVideo aria-hidden="true" /></button>
              <button onClick={toggleSound} className={iconChip} title={soundOn ? 'Mute (M)' : 'Unmute (M)'} aria-label={soundOn ? 'Mute sound' : 'Turn sound on'}>
                {soundOn ? <FiVolume2 aria-hidden="true" /> : <FiVolumeX aria-hidden="true" />}
              </button>
              {fsSupported && (
                <button
                  onClick={() => { fsArmed.current = true; toggleFullscreen().then(() => !isFullscreen && lockLandscape()); }}
                  className={iconChip}
                  title={isFullscreen ? 'Leave full screen' : 'Full screen'}
                  aria-label={isFullscreen ? 'Leave full screen' : 'Full screen'}
                >
                  {isFullscreen ? <FiMinimize aria-hidden="true" /> : <FiMaximize aria-hidden="true" />}
                </button>
              )}
              {driving && (
                <button onClick={() => setPaused(true)} className={iconChip} title="Pause (Esc)" aria-label="Pause"><FiPause aria-hidden="true" /></button>
              )}
            </div>
            {driving && (
              <div className="bg-black/35 backdrop-blur-xl border border-white/10 rounded-xl px-2 py-1 shadow-lg">
                <Minimap circuit={circuit} carX={hud.carX} carZ={hud.carZ} rivals={hud.rivals} />
              </div>
            )}
          </div>

          {/* Timing / scoring panel */}
          {!driving ? null : isDrift ? (
            <div className="min-w-[168px] rounded-2xl border border-white/10 bg-black/45 px-5 py-3 text-right text-white shadow-lg backdrop-blur-xl">
              <div className="mb-1 text-[12px] text-white/60">Drift score</div>
              <div className="text-[32px] font-bold leading-none tabular-nums tracking-[-.03em]" style={{ color: DRIFT_PAINT }}>
                {hud.score.toLocaleString()}
              </div>
              {hud.chain > 0 && (
                <div className="mt-2 text-[15px] font-semibold tabular-nums">
                  +{hud.chain.toLocaleString()}<span style={{ color: ACCENT }}> ×{hud.mult.toFixed(1)}</span>
                </div>
              )}
              <div className="mt-2 text-[12px] tabular-nums text-white/60">Best {hud.best.toLocaleString()}</div>
              {hud.drifting && <div className="mt-1 text-[12px] tabular-nums" style={{ color: ACCENT }}>{hud.slipDeg}° angle</div>}
            </div>
          ) : (
            <div className="flex flex-col items-end gap-2">
              <div className="min-w-[168px] rounded-2xl border border-white/10 bg-black/45 px-5 py-3 text-right text-white shadow-lg backdrop-blur-xl">
                <div className="mb-1 flex items-baseline justify-between gap-4">
                  <span className="text-[24px] font-bold tracking-[-.03em]" style={{ color: ACCENT }}>P{hud.position}</span>
                  <span className="text-[12px] text-white/65">Lap {Math.max(1, Math.min(hud.lap + 1, circuit.laps))} of {circuit.laps}</span>
                </div>
                <div className="text-[28px] font-bold leading-none tabular-nums tracking-[-.03em]">{fmtLap(hud.lapTime)}</div>
                <div className="mt-2 text-[12px] tabular-nums text-white/60">Last {fmtLap(hud.lastLap)}</div>
                <div className="text-[12px] tabular-nums text-white/60">Best {fmtLap(hud.bestLap)}</div>
                {touch && <div className="mt-1 text-[15px] font-semibold tabular-nums">{hud.speed} km/h</div>}
              </div>
              {hud.rows.length > 0 && hud.phase === 'racing' && <Standings rows={hud.rows} />}
            </div>
          )}
        </div>

        {/* Bottom row */}
        {!driving ? <span /> : touch ? (
          <div className="flex justify-between items-end w-full pb-2">
            <div className="flex gap-3">
              <button aria-label="Steer left" className={touchBtn} onPointerDown={press('left', true)} onPointerUp={press('left', false)} onPointerCancel={press('left', false)} onPointerLeave={press('left', false)}><FiArrowLeft /></button>
              <button aria-label="Steer right" className={touchBtn} onPointerDown={press('right', true)} onPointerUp={press('right', false)} onPointerCancel={press('right', false)} onPointerLeave={press('right', false)}><FiArrowRight /></button>
            </div>
            <div className="flex gap-3 items-end">
              <button className={`${touchBtn} !text-[14px] font-semibold !bg-red-500/30 !border-red-400/50`} onPointerDown={press('brake', true)} onPointerUp={press('brake', false)} onPointerCancel={press('brake', false)} onPointerLeave={press('brake', false)}>Brake</button>
              <button className={`${touchBtn} !w-[88px] !text-[14px] font-semibold !text-black`} style={{ background: accent }} onPointerDown={press('handbrake', true)} onPointerUp={press('handbrake', false)} onPointerCancel={press('handbrake', false)} onPointerLeave={press('handbrake', false)}>Slide</button>
            </div>
          </div>
        ) : (
          <div className="flex items-end justify-between">
            <Dash speed={hud.speed} gear={hud.gear} rpm={hud.phase === 'countdown' ? 0 : hud.rpm} accent={accent} />
          </div>
        )}
      </div>
      )}

      {/* ── Slipstream ── */}
      {hud.phase === 'racing' && (
        <div className={`absolute inset-x-0 bottom-8 z-10 flex justify-center pointer-events-none transition-opacity duration-300 ${hud.tow > 0.3 ? 'opacity-100' : 'opacity-0'}`}>
          <div className="rounded-full border border-white/15 bg-black/50 px-4 py-2 text-[13px] font-semibold text-white backdrop-blur-xl">Slipstream</div>
        </div>
      )}

      {/* ── Start lights ── */}
      {circuit && (hud.phase === 'countdown' || (hud.phase === 'racing' && hud.raceTime < 1)) && (
        <StartLights lit={hud.lights} out={hud.phase === 'racing'} />
      )}

      {viewNote && driving && (
        <div className="absolute inset-x-0 bottom-20 z-20 flex justify-center pointer-events-none" role="status">
          <div className="rounded-full bg-black/60 px-4 py-2 text-[14px] font-medium text-white backdrop-blur-xl">{viewNote} camera</div>
        </div>
      )}

      {/* ── Start card ── */}
      {circuit && hud.phase === 'ready' && !picker && (
        <div className="absolute inset-0 z-20 flex items-end justify-center px-4 pb-[max(20px,5vh)] pointer-events-none md:justify-start md:px-7">
          <div className={`${card} w-full max-w-[460px] p-6 md:p-8 max-h-[calc(100dvh-96px)] overflow-y-auto`}>
            <h1 className="m-0 text-[clamp(28px,4vw,42px)] font-bold leading-none text-white">{circuit.name}</h1>
            <p className="m-0 mt-3 text-[15px] leading-relaxed text-white/75">
              {isDrift
                ? 'Hold the slide, link corners and brush the clipping points. Your score multiplies while the chain lasts.'
                : `${circuit.laps} laps of ${(circuit.lapLength / 1000).toFixed(1)} km. You start fifth of ${circuit.def.grid + 1}. Tuck in behind a car for a slipstream, then pull out and pass.`}
            </p>
            <div className="my-6 border-y border-white/10 py-5"><ControlList touch={touch} pad={hud.pad} /></div>
            <div className="flex flex-wrap items-center gap-3">
              <button onClick={startRace} className={primary} style={{ background: accent }}>{isDrift ? 'Start drifting' : 'Start race'}</button>
              <button onClick={() => setPicker(true)} className={`${chip} !h-12`}>Change circuit</button>
            </div>
            <a href="/audio/race/CREDITS.txt" target="_blank" rel="noopener noreferrer" className="mt-5 inline-block text-[12px] text-white/55 hover:text-white">
              Engine recording credits
            </a>
          </div>
        </div>
      )}

      {/* ── Pause ── */}
      {circuit && paused && !picker && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 px-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Paused">
          <div className={`${card} w-full max-w-[440px] p-6 md:p-8 max-h-[92vh] overflow-y-auto`}>
            <h2 className="m-0 text-[34px] font-bold leading-none text-white">Paused</h2>
            <label className="mt-6 flex items-center gap-4 text-[14px] text-white/80">
              Volume
              <input type="range" min="0" max="1" step="0.05" value={volume} onChange={changeVolume} className="h-8 flex-1 cursor-pointer" style={{ accentColor: accent }} />
            </label>
            <div className="mt-5 border-y border-white/10 py-5"><ControlList touch={touch} pad={hud.pad} /></div>
            <div className="mt-6 grid gap-3">
              <button autoFocus onClick={() => setPaused(false)} className={primary} style={{ background: accent }}>Resume</button>
              <div className="grid grid-cols-2 gap-3">
                <button onClick={restart} className={`${chip} justify-center`}>Restart</button>
                <button onClick={() => setPicker(true)} className={`${chip} justify-center`}>Circuits</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Results ── */}
      {circuit && hud.phase === 'finished' && hud.finishOrder && (
        <div className="absolute inset-0 flex items-center justify-center z-20 px-4">
          <div className={`${card} w-full max-w-[380px] p-7`}>
            <h2 className="m-0 text-[clamp(38px,6vw,56px)] font-bold leading-none" style={{ color: ACCENT }}>
              {ord(hud.finishOrder.findIndex((r) => r.player) + 1)}
            </h2>
            <p className="m-0 mt-2 mb-5 text-[14px] leading-relaxed tabular-nums text-white/70">
              Race {fmtLap(hud.raceTime)}. Best lap {fmtLap(hud.bestLap)}.<br />Top speed {Math.round(hud.topSpeed * 3.6)} km/h.
            </p>
            {hud.finishOrder.map((r, i) => (
              <div key={r.id} className="flex items-center gap-3 text-[14px] leading-[1.9]">
                <span className="text-white/40 w-4 text-right">{i + 1}</span>
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: r.color }} />
                <span className={r.player ? 'text-white font-bold' : 'text-white/65'}>{r.name}</span>
              </div>
            ))}
            <div className="flex gap-2 mt-6 justify-center">
              <button
                onClick={startRace}
                className={`${primary} flex-1`}
                style={{ background: ACCENT, color: 'black' }}
              >
                Race again
              </button>
              <button onClick={() => setPicker(true)} className={`${chip} !h-12`}>Circuits</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Circuit picker ── */}
      {(picker || !circuit) && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 backdrop-blur-md px-4 pointer-events-auto"
          onClick={() => circuit && setPicker(false)}>
          <div className="w-full max-w-[720px]" onClick={(e) => e.stopPropagation()}>
            {!circuit && (
              <div className="flex justify-center gap-2 mb-5">
                <Link to="/" className={chip}>Site</Link>
              </div>
            )}
            <h2 className="m-0 mb-5 text-center text-[28px] font-bold text-white">Choose a circuit</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {CIRCUITS.map((c) => {
                const active = c.id === circuit?.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => chooseCircuit(c.id)}
                    className="text-left cursor-pointer rounded-2xl px-5 py-4 border transition-colors"
                    style={{
                      background: active ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.05)',
                      borderColor: active ? (c.kind === 'drift' ? DRIFT_PAINT : ACCENT) : 'rgba(255,255,255,0.12)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-white font-bold text-[15px]">{c.name}</span>
                      <span className="text-[12px] font-semibold px-2.5 py-0.5 rounded-full"
                        style={{ background: c.kind === 'drift' ? DRIFT_PAINT : ACCENT, color: 'black' }}>
                        {c.kind === 'drift' ? 'Drift' : 'Race'}
                      </span>
                    </div>
                    <div className="text-[13px] text-white/70 leading-relaxed">{c.blurb}</div>
                  </button>
                );
              })}
            </div>
            {circuit && (
              <div className="text-center mt-5">
                <button onClick={() => setPicker(false)} className={chip}>Close</button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Popups ── */}
      {popup && hud.phase !== 'finished' && (
        <div key={popup.id} className="absolute left-1/2 top-[30%] -translate-x-1/2 pointer-events-none z-20"
          style={{ animation: 'lapPop 2s ease-out forwards' }}>
          <div className="font-bold text-[34px] md:text-[52px] tracking-[-.03em] tabular-nums whitespace-nowrap text-center drop-shadow-[0_3px_18px_rgba(0,0,0,.6)]"
            style={{ color: popup.best || popup.kind === 'clip' ? ACCENT : 'white' }}>
            {popup.kind === 'lap' && `${popup.best ? 'Best lap ' : 'Lap '}${fmtLap(popup.t)}`}
            {popup.kind === 'place' && `${popup.best ? 'Up' : 'Down'} to P${popup.t}`}
            {popup.kind === 'clip' && `Clip +${popup.t}`}
            {popup.kind === 'bank' && `+${popup.t.toLocaleString()}`}
          </div>
        </div>
      )}

      {/* ── Speed vignette ── */}
      {circuit && hud.speedPct > 0.45 && (
        <div className="absolute inset-0 pointer-events-none z-10"
          style={{ background: `radial-gradient(ellipse at center, transparent 42%, rgba(0,0,0,${(hud.speedPct - 0.45) * 0.55}) 100%)` }} />
      )}

      <style>{`
        @keyframes lapPop {
          0%   { opacity: 0; transform: translateX(-50%) translateY(10px) scale(0.7); }
          12%  { opacity: 1; transform: translateX(-50%) translateY(0) scale(1.12); }
          28%  { opacity: 1; transform: translateX(-50%) translateY(0) scale(1); }
          100% { opacity: 0; transform: translateX(-50%) translateY(-28px) scale(0.92); }
        }
      `}</style>
    </div>
  );
}
