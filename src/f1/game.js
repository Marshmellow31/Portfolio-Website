/* Race control, cameras and rendering. The page around it only reads
   `snapshot()` and calls the methods returned here. */
import * as THREE from 'three';
import { buildTrack } from './track.js';
import { createWorld } from './world.js';
import { createWeather, createSky } from './weather.js';
import { createPipeline, createMirror, bakeSun } from './pipeline.js';
import { U } from './surface.js';
import { createCar, WHEELS } from './car.js';
import { placePlayer, createPlayer, stepPlayer, HZ } from './physics.js';
import { createRivals, stepRival, separate, LENGTH, WIDTH } from './rivals.js';
import { createEffects } from './effects.js';
import { canvas, tex } from './textures.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const CAMERAS = ['chase', 'tcam', 'cockpit', 'nose', 'tv'];
export const CAMERA_NAMES = { chase: 'Chase', tcam: 'T-cam', cockpit: 'Cockpit', nose: 'Nose', tv: 'TV' };
const MOUNT = { tcam: [0, 1.13, -0.5, 0, 0.72, 6, 66], cockpit: [0, 0.8, -0.06, 0, 0.66, 5, 74], nose: [0, 0.66, 1.65, 0, 0.55, 9, 74] };
const RIVALS = 11, PLAYER_SLOT = 7;
const PLAYER_LIVERY = { base: '#ff5f0a', second: '#101114', accent: '#ffffff', number: 31 };

export function createGame(host, { quality = 'high', touch = false } = {}) {
  const high = quality === 'high', low = quality === 'low';
  const hdr = !low && !touch;                                   // phones draw straight to the screen
  const renderer = new THREE.WebGLRenderer({ antialias: !low && !hdr, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio || 1, high ? 1.75 : low ? 1 : 1.35); const maxRatio = ratio; let limit = ratio;
  renderer.setPixelRatio(ratio); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFShadowMap;
  host.append(renderer.domElement); Object.assign(renderer.domElement.style, { width: '100%', height: '100%', display: 'block' });

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.08, 3600);
  const T = buildTrack(), world = createWorld(T, { quality }); scene.add(world.group);
  const sky = createSky(); scene.add(sky);
  const sun = new THREE.DirectionalLight('#ffffff', 3), reach = high ? 40 : 32; sun.castShadow = !low; sun.shadow.mapSize.setScalar(high ? 4096 : 1024);
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 420 }); sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0002; sun.shadow.radius = high ? 2.6 : 1.5; scene.add(sun, sun.target);
  const pipe = hdr ? createPipeline(renderer, { samples: 4, ao: high }) : null, mirror = hdr ? createMirror(renderer, U) : null, fx = createEffects(low ? 110 : 460); scene.add(fx.group);
  const cars = [], far = () => { if (low) return; const hide = [sky, fx.group, ...cars.map((c) => c.root), ...scene.children.filter((o) => o.type === 'LineSegments'), ...world.group.children.filter((o) => o.name === 'sky-thing' || o.name === 'hills' || o.name === 'verge')]; bakeSun(renderer, scene, U, weather.current.sun, hide, high ? 4096 : 2048); };
  const weather = createWeather({ scene, sun, sky, renderer, T, drops: low ? 500 : 2600, onSun: () => { U.uSun.value.copy(weather.current.sun); far(); } });
  const dull = [world.floor, fx.group, ...world.group.children.filter((o) => ['verge', 'hills', 'sky-thing'].includes(o.name)), ...scene.children.filter((o) => o.type === 'LineSegments')];   // not worth drawing in puddles
  let fancy = true;

  /* ── Cars ── */
  const blobTex = (() => { const [c, g] = canvas(128, 128), q = g.createRadialGradient(64, 64, 6, 64, 64, 63); q.addColorStop(0, 'rgba(0,0,0,.8)'); q.addColorStop(0.55, 'rgba(0,0,0,.6)'); q.addColorStop(0.8, 'rgba(0,0,0,.18)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return tex(c, { repeat: false }); })();
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), blobGeo = new THREE.PlaneGeometry(2.9, 7).rotateX(-Math.PI / 2).translate(0, 0.02, 0);
  const dress = (car) => { car.root.add(new THREE.Mesh(blobGeo, blobMat)); car.root.rotation.order = 'YXZ'; scene.add(car.root); cars.push(car); return car; };
  const me = dress(createCar(PLAYER_LIVERY, low ? 'low' : 'high'));
  const [dashCanvas, dash] = canvas(512, 320), dashTex = tex(dashCanvas, { repeat: false });
  if (me.wheel) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.108, 0.0675).rotateY(Math.PI), new THREE.MeshBasicMaterial({ map: dashTex, toneMapped: false })); m.position.set(0, 0.026, -0.0165); me.wheel.add(m); const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.114, 0.074, 0.006), new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.4 })); bezel.position.set(0, 0.026, -0.013); me.wheel.add(bezel); }
  /* Mirrors: one rear view, half of it on each side, only while you can see them. */
  const rear = low ? null : { cam: new THREE.PerspectiveCamera(30, 4, 0.3, 700), target: new THREE.WebGLRenderTarget(512, 128, { type: THREE.HalfFloatType }), glass: [], odd: false };
  if (rear) for (const sd of [1, -1]) { const g = new THREE.PlaneGeometry(0.112, 0.044).rotateY(Math.PI), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, sd > 0 ? 1 - u.getX(i) * 0.55 : 0.55 - u.getX(i) * 0.55); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: rear.target.texture })); m.position.set(sd * 0.568, 0.749, 0.504); m.visible = false; me.body.add(m); rear.glass.push(m); }
  const drawMirrors = () => {
    const on = !!rear && st.phase !== 'menu' && ['cockpit', 'tcam'].includes(st.cam); rear?.glass.forEach((m) => { m.visible = on; }); if (!on || (rear.odd = !rear.odd)) return;
    me.root.updateMatrixWorld(); rear.cam.position.set(0, 1.15, -2.9).applyMatrix4(me.root.matrixWorld); rear.cam.lookAt(v1.set(0, 0.8, -20).applyMatrix4(me.root.matrixWorld));
    const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rear.target); renderer.render(scene, rear.cam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = auto;
  };
  let rivals = [], bodies = [];
  const buildRivals = (level) => {
    const next = createRivals(T, RIVALS, level, PLAYER_SLOT);
    if (!bodies.length) bodies = next.map((r) => { const c = dress(createCar({ ...r.team, number: r.number, sponsor: r.team.name }, 'low')); if (high) { c.addLod('high'); c.show('low'); } return c; });
    rivals = next; for (const r of rivals) r.was = {};
  };
  let ghost = null;

  /* Racing-line guide: chevrons ahead, red where you need to brake. */
  const guide = (() => { const s = new THREE.Shape([[-0.42, -0.5], [0, 0], [0.42, -0.5], [0.42, 0.1], [0, 0.6], [-0.42, 0.1]].map((p) => new THREE.Vector2(...p))); const g = new THREE.ShapeGeometry(s).rotateX(Math.PI / 2); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), 44); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); m.setColorAt(0, new THREE.Color()); return m; })();

  /* ── State ── */
  const P = createPlayer(), L = {}, prev = { x: 0, z: 0, heading: 0 }, keys = { left: 0, right: 0, up: 0, down: 0, ers: 0, look: 0 }, pad = { steer: 0, gas: 0, stop: 0, ers: false, look: false, active: false };
  const st = { phase: 'menu', mode: 'race', laps: 3, level: 'pro', assist: false, line: false, weather: 'sunny', cam: 'chase', paused: false, lights: 0, lightT: 0, hold: 1, time: 0, dist: 0, lap: 0, lapStart: 0, lapTime: 0, last: 0, best: 0, delta: null, valid: true, pos: PLAYER_SLOT + 1, results: null, drsReady: false, drsZone: -1, inZone: false, cue: { id: 0, kind: '' }, note: { id: 0, text: '', tone: '' }, impact: { id: 0, strength: 0 }, wrong: 0, stuck: 0, shake: 0, topSpeed: 0, finishTime: 0, fps: 60 };
  const cue = (kind) => { st.cue = { id: st.cue.id + 1, kind }; }, note = (text, tone = '') => { st.note = { id: st.note.id + 1, text, tone }; };
  const bestKey = 'hp-f1-best'; const read = () => { try { return Number(localStorage.getItem(bestKey)) || 0; } catch { return 0; } }; st.record = read();
  let trace = [], bestTrace = null, ghostT = 0, me2 = { dist: 0, lat: 0, v: 0 }, field = [], order = [];

  function reset() {
    const race = st.mode === 'race', d = race ? -6 - PLAYER_SLOT * 8 : -260;
    placePlayer(P, T, T.startS + d, race ? (PLAYER_SLOT % 2 ? -3 : 3) : T.sample(T.startS + d).line);
    if (!race) { const p = T.sample(T.startS + d); P.vx = Math.sin(p.ang) * 62; P.vz = Math.cos(p.ang) * 62; P.u = P.speed = 62; P.gear = 5; }
    Object.assign(st, { phase: race ? 'grid' : 'racing', lights: 0, lightT: 0, hold: 0.5 + Math.random() * 1.2, time: 0, dist: d, lap: race ? 0 : 0, lapStart: 0, lapTime: 0, last: 0, best: 0, delta: null, valid: true, pos: race ? PLAYER_SLOT + 1 : 1, results: null, drsReady: false, drsZone: -1, wrong: 0, stuck: 0, topSpeed: 0, finishTime: 0, paused: false, shake: 0 });
    weather.set(st.weather); buildRivals(st.level); dry = null; bodies.forEach((b) => { b.root.visible = race; }); trace = []; bestTrace = null; if (ghost) ghost.root.visible = false;
    fx.clear(); world.setLights(0); Object.assign(prev, { x: P.x, z: P.z, heading: P.heading }); cam.snap = true; order = race ? standings() : [];
  }
  const standings = () => [{ id: 'you', name: 'YOU', color: PLAYER_LIVERY.base, player: true, dist: st.dist, v: P.speed, finished: st.finishTime }, ...rivals.map((r) => ({ id: r.id, name: r.name, color: r.team.base, dist: r.dist, v: r.v, finished: r.finished, best: r.best }))]
    .sort((a, b) => (a.finished && b.finished ? a.finished - b.finished : a.finished ? -1 : b.finished ? 1 : b.dist - a.dist)).map((r, i) => ({ ...r, pos: i + 1 }));

  /* ── Rules ── */
  function crossLine(t) {
    const n = Math.floor(st.dist / T.len); if (n <= st.lap && !(st.lap === 0 && n === 0 && st.lapStart === 0)) return;
    if (n > st.lap || st.lapStart === 0) {
      if (n > st.lap && st.lapStart > 0) {
        st.last = t - st.lapStart; const isBest = st.valid && (!st.best || st.last < st.best);
        if (isBest) { st.best = st.last; bestTrace = trace; if (!st.record || st.last < st.record) { st.record = st.last; try { localStorage.setItem(bestKey, st.last.toFixed(3)); } catch { /* private mode */ } note(`Track record ${fmt(st.last)}`, 'purple'); } else note(`Best lap ${fmt(st.last)}`, 'good'); cue('best'); } else { note(st.valid ? `Lap ${fmt(st.last)}` : 'Lap time deleted: track limits', st.valid ? '' : 'bad'); cue('lap'); }
      }
      if (n >= 0) { st.lapStart = t || 1e-6; trace = []; ghostT = 0; st.valid = true; }
      st.lap = Math.max(0, n);
      if (st.mode === 'race' && n >= st.laps && !st.finishTime) { st.finishTime = t; st.phase = 'finish'; cue('finish'); st.results = finalOrder(); }
      else if (st.mode === 'race' && n === st.laps - 1 && n > 0) setTimeout(() => note('Final lap', 'good'), 1800);
    }
  }
  /* Cars still running are placed where they'd finish at their current pace. */
  function finalOrder() {
    const total = st.laps * T.len, rows = standings().map((r) => ({ ...r, time: r.finished || st.time + Math.max(0, total - r.dist) / (T.len / (T.lap / rivals[0].skill)) }));
    rows.sort((a, b) => a.time - b.time); return rows.map((r, i) => ({ ...r, pos: i + 1, gap: r.time - rows[0].time }));
  }
  const inDrs = (s) => T.drs.findIndex((d) => s > d.from && s < d.to - 70);

  function rules(dt) {
    const s = P.s, z = inDrs(s);
    if (z !== st.drsZone) { st.drsZone = z; if (z >= 0) { const near = rivals.some((r) => { const g = r.dist - st.dist; return g > 0 && g < P.speed * 1.05; }); st.drsReady = st.mode === 'trial' || (near && st.dist > T.len * 0.35); if (st.drsReady) cue('clip'); } else st.drsReady = false; }
    if (P.drs && (!st.drsReady || P.brk > 0.15 || z < 0)) P.drs = false;
    if (touch && st.drsReady && z >= 0 && P.thr > 0.8 && !P.drs) P.drs = true;
    const face = Math.cos(P.heading - T.sample(s).ang); st.wrong = face < -0.3 && P.speed > 4 ? st.wrong + dt : 0;
    st.stuck = st.phase === 'racing' && st.time > 6 && (P.speed < 4 || st.wrong > 1) ? st.stuck + dt : 0;
    const out = Math.abs(P.lat) - T.sample(s).half; if (out > 2.1 && st.valid && P.speed > 15) { st.valid = false; if (st.mode === 'trial') note('Track limits: this lap won’t count', 'bad'); }
  }
  function brakeAssist() {
    const v = P.speed; let over = 0; for (let d = 4; d < 30 + v * 2.4; d += 6) { const q = T.sample(P.s + d).speed * 0.9, a = (19 + 0.0035 * v * v) * T.grip; over = Math.max(over, v - Math.sqrt(q * q + 2 * a * d)); } return over;
  }

  function contacts() {
    P.tow = 0; const p = T.sample(P.s);
    for (const r of rivals) {
      let d = r.dist - st.dist; d -= T.len * Math.round(d / T.len); const dl = r.lat - P.lat;
      if (d > 4 && d < 42 && Math.abs(dl) < 1.7) P.tow = Math.max(P.tow, 1 - d / 50);
      const ox = LENGTH - 0.25 - Math.abs(d), oy = WIDTH - 0.12 - Math.abs(dl); if (ox <= 0 || oy <= 0) continue;
      const vlat = P.vx * p.nx + P.vz * p.nz, vlon = P.vx * p.tx + P.vz * p.tz; let hit = 0;
      if (oy < ox * 0.55) { const sg = dl > 0 ? 1 : -1; P.x -= p.nx * sg * oy * 0.6; P.z -= p.nz * sg * oy * 0.6; r.lat += sg * oy * 0.45; const rel = (vlat - r.latV) * sg; if (rel > 0) { P.vx -= p.nx * sg * rel * 1.1; P.vz -= p.nz * sg * rel * 1.1; r.bump += sg * Math.min(3, rel * 0.7); hit = rel; } }
      else { const sg = d > 0 ? 1 : -1, rel = (vlon - r.v) * sg; P.x -= p.tx * sg * ox * 0.5; P.z -= p.tz * sg * ox * 0.5; r.dist += sg * ox * 0.4; if (rel > 0) { P.vx -= p.tx * sg * rel * 0.75; P.vz -= p.tz * sg * rel * 0.75; r.v = Math.max(0, r.v + sg * rel * 0.45); hit = rel; } }
      if (hit > 1.2) { st.impact = { id: st.impact.id + 1, strength: clamp(hit / 14, 0.1, 1) }; st.shake = Math.max(st.shake, Math.min(1, hit * 0.09)); fx.spark((P.x + r.x) / 2, P.y + 0.3, (P.z + r.z) / 2, P.vx, P.vz, 8); }
    }
  }

  /* ── One simulation tick (fixed 240 Hz for the player, 60 Hz for rivals) ── */
  let acc = 0, slow = 0; const input = { steer: 0, throttle: 0, brake: 0, ers: false, analog: false };
  function gather() {
    const k = (keys.left ? 1 : 0) - (keys.right ? 1 : 0); input.analog = !k && Math.abs(pad.steer) > 0.01; input.steer = k || pad.steer;
    input.brake = Math.max(keys.down ? 1 : 0, pad.stop); input.throttle = Math.max(keys.up ? 1 : 0, pad.gas, touch && !keys.down && !pad.active ? 1 : 0); input.ers = !!keys.ers || pad.ers;
    if (st.assist && st.phase === 'racing') { const o = brakeAssist(); if (o > 0) { input.throttle = 0; input.brake = Math.max(input.brake, clamp(o / 3, 0.15, 1)); } }
    if (st.phase === 'finish') { input.steer = clamp(T.wrap(T.sample(P.s + 8 + P.speed * 0.5).ang - P.heading) * 5 - (P.lat - T.sample(P.s).line) * 0.06, -1, 1); input.analog = true; const over = brakeAssist(); input.throttle = P.speed < 48 && over <= 0 ? 0.6 : 0; input.brake = over > 0 ? clamp(over / 3, 0, 1) : P.speed > 60 ? 0.2 : 0; input.ers = false; }
  }
  function tick(dt) {
    if (st.phase === 'grid') {
      st.lightT += dt; const n = Math.min(5, Math.floor(st.lightT / 0.9)); if (n !== st.lights) { st.lights = n; world.setLights(n); }
      P.revs = damp(P.revs, input.throttle ? 0.9 + Math.random() * 0.08 : 0.05, 7, dt); P.rpm = 5000 + P.revs * 7000;
      if (st.lightT > 4.5 + st.hold) { st.phase = 'racing'; st.lights = 0; world.setLights(0); }
      return;
    }
    if (st.phase !== 'racing' && st.phase !== 'finish') return;
    const before = P.s; Object.assign(prev, { x: P.x, z: P.z, heading: P.heading }); stepPlayer(P, input, dt, T, L);
    let ds = P.s - before; ds -= T.len * Math.round(ds / T.len); st.dist += ds; st.time += dt; if (P.speed > st.topSpeed) st.topSpeed = P.speed;
    if (P.hit > 1.5) { st.impact = { id: st.impact.id + 1, strength: clamp(P.hit / 18, 0.1, 1) }; st.shake = Math.max(st.shake, Math.min(1.2, P.hit * 0.08)); const p = T.sample(P.s); fx.spark(P.x + p.nx * P.hitSide, P.y + 0.4, P.z + p.nz * P.hitSide, P.vx, P.vz, 10); }
    if (st.dist >= 0 || st.lapStart) crossLine(st.time);
    st.lapTime = st.lapStart ? st.time - st.lapStart : 0;
    const h = 1 / 60; slow += dt; if (slow < h) return; slow -= h;
    for (const r of rivals) Object.assign(r.was, { x: r.x, y: r.y, z: r.z, heading: r.heading, spin: r.spin, steer: r.steer });
    if (st.mode === 'race') {
      Object.assign(me2, { dist: st.dist, lat: P.lat, v: P.speed }); field = [...rivals, me2];
      for (const r of rivals) if (st.time > r.react) { stepRival(r, T, h, field, st.time, st.dist > T.len * 0.35); const n = Math.floor(r.dist / T.len); if (n > r.laps) { r.last = st.time - r.lapStart; r.lapStart = st.time; r.laps = n; if (!r.best || r.last < r.best) r.best = r.last; if (n >= st.laps && !r.finished) { r.finished = st.time; if (st.results) st.results = finalOrder(); } } }
      separate(rivals, T); contacts();
      const o = standings(), pos = o.findIndex((r) => r.player) + 1; if (pos !== st.pos && !st.finishTime) { st.posHold = (st.posHold || 0) + h; if (st.posHold > 0.5) { if (st.time > 4) { note(`P${pos}`, pos < st.pos ? 'good' : ''); cue(pos < st.pos ? 'up' : 'down'); } st.pos = pos; st.posHold = 0; } } else st.posHold = 0; order = o;
    }
    rules(h);
    /* Delta against the best lap, every 20 m. */
    if (st.lapStart) { const c = Math.floor((((st.dist % T.len) + T.len) % T.len) / 20); if (trace[c] === undefined) trace[c] = [st.lapTime, P.x, P.y, P.z, P.heading]; if (bestTrace?.[c]) st.delta = st.lapTime - bestTrace[c][0]; }
  }

  const towers = Array.from({ length: Math.floor(T.len / 170) }, (_, k) => { const p = T.sample(k * 170 + 60); let bend = 0; for (let i = -20; i <= 20; i += 5) bend += T.curv[T.at(p.i + i)]; const sd = bend > 0 ? -1 : 1, w = p.half + (sd > 0 ? p.left : p.right) - 1.4; return new THREE.Vector3(p.x + p.nx * sd * w, T.height(p, 0) + 3.2 + (k % 3) * 1.4, p.z + p.nz * sd * w); });

  /* ── Drawing ── */
  const pose = (car, x, y, z, heading, pitch, roll, spinF, spinR, steer) => { car.root.position.set(x, y, z); car.root.rotation.set(pitch, heading, roll); car.hubs.forEach((h, i) => { h.spin.rotation.x = i < 2 ? spinF : spinR; if (h.front) h.hub.rotation.y = steer; }); };
  const cam = { snap: true, heading: 0, x: 0, y: 0, z: 0, fov: 60, look: 0, tv: -1, back: 5.6 }, q = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), up = new THREE.Vector3(), basis = new THREE.Matrix4(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3(), ZERO = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), O = new THREE.Object3D(), col = new THREE.Color();
  const helmet = me.body.getObjectByName('helmet');
  const visual = { pitch: 0, roll: 0, y: 0, flap: 0, bodyPitch: 0, bodyRoll: 0 };
  let dry = null, clock = 0, markT = 0, dashT = 0;

  function draw(dt, alpha) {
    const p = T.sample(P.s), rel = P.heading - p.ang, x = prev.x + (P.x - prev.x) * alpha, z = prev.z + (P.z - prev.z) * alpha, heading = prev.heading + T.wrap(P.heading - prev.heading) * alpha;
    const pitch = -Math.atan(p.grade) * Math.cos(rel) + p.bank * Math.sin(rel), roll = p.bank * Math.cos(rel) * (Math.abs(P.lat) < p.half ? 1 : 0.3), y = T.height(p, P.lat);
    const rough = (P.onRoad ? (P.kerb ? 0.012 : 0) : 0.03) * Math.min(1, P.speed / 25);
    visual.pitch = damp(visual.pitch, pitch, 16, dt); visual.roll = damp(visual.roll, roll, 12, dt); visual.y = Math.abs(visual.y - y) > 1 ? y : damp(visual.y, y, 40, dt); P.y = visual.y;
    pose(me, x, visual.y + (P.kerb ? 0.03 : 0) + (Math.sin(P.s * 2.1) * 0.5 + 0.5) * rough, z, heading, visual.pitch, visual.roll, P.spin[0], P.spin[1], P.steer * 1.05);
    visual.bodyPitch = damp(visual.bodyPitch, clamp(-P.ax * 0.00028, -0.012, 0.017), 10, dt); visual.bodyRoll = damp(visual.bodyRoll, clamp(-P.ay * 0.0004, -0.02, 0.02), 10, dt);
    me.body.rotation.x = visual.bodyPitch; me.body.rotation.z = visual.bodyRoll; me.body.position.y = -Math.min(0.022, P.speed * P.speed * 0.0000032);
    visual.flap = damp(visual.flap, P.drs ? 0.62 : 0, 14, dt); me.flaps.forEach((f) => { f.rotation.x = -visual.flap; });
    me.turn(-P.steer * 5.4); me.heat(P.brk > 0.3 && P.speed > 15 ? 1 : 0, dt);
    for (let i = 0; i < 4; i++) { const w = WHEELS[i], over = Math.abs(P.lat + w.x) - p.half; const lift = P.speed > 2 && over > -0.1 && over < 1.3 && P.kerb ? 0.016 * (0.5 + 0.5 * Math.sin(P.s * 3.9 + i * 1.7)) : 0; me.travel(i, lift, me.body.position.y - w.z * visual.bodyPitch + w.x * visual.bodyRoll); }
    const blink = Math.sin(clock * 26) > 0; me.light.emissiveIntensity = P.brk > 0.1 ? 5 : P.battery < 0.05 || P.ers ? (blink ? 5 : 0.3) : 0.5;

    const slick = weather.current.wet < 0.45; if (slick !== dry) { dry = slick; [me, ...bodies].forEach((c) => c.setTyres(slick ? 'medium' : 'inter')); }
    let near = [];
    // rivals think 60 times a second but are drawn between those steps, so they stay sharp on fast screens
    const mixR = clamp((slow + acc) * 60, 0, 1);
    if (st.mode === 'race') rivals.forEach((r, i) => {
      if (st.phase === 'grid' || st.time <= r.react || !r.x) { const g = T.sample(T.startS + r.dist); r.x = g.x + g.nx * r.lat; r.z = g.z + g.nz * r.lat; r.y = T.height(g, r.lat); r.heading = g.ang; r.was.x = undefined; }
      const g = T.sample(T.startS + r.dist), b = bodies[i], w = r.was, on = w.x !== undefined, m = (k) => (on ? w[k] + (r[k] - w[k]) * mixR : r[k]);
      r.draw = { x: m('x'), y: m('y'), z: m('z'), heading: on ? w.heading + T.wrap(r.heading - w.heading) * mixR : r.heading };
      pose(b, r.draw.x, r.draw.y, r.draw.z, r.draw.heading, -Math.atan(g.grade), g.bank, m('spin'), m('spin'), m('steer')); b.light.emissiveIntensity = r.brake ? 6 : weather.current.wet > 0.3 ? (Math.sin(clock * 26) > 0 ? 6 : 0.4) : 0.5; b.flaps.forEach((f) => { f.rotation.x = r.drs ? -0.62 : 0; }); b.heat(r.brake ? 1 : 0, dt);
      near.push([(r.x - camera.position.x) ** 2 + (r.z - camera.position.z) ** 2, b, r]);
    });
    if (high) { near.sort((a, b) => a[0] - b[0]); near.forEach(([d, b], i) => b.show(i < 2 && d < 420 ? 'high' : 'low')); }
    drawGhost(dt);

    /* Tyre smoke, marks, dust, sparks. */
    markT += dt; const running = !st.paused && (st.phase === 'racing' || st.phase === 'finish');
    if (running && markT > 1 / 40) {
      const slide = Math.max(0, Math.abs(P.slipR) - 0.1) * 6, skidR = P.speed > 6 && P.onRoad ? Math.min(1, slide + (P.wheelspin > 0.25 && P.speed < 26 ? P.wheelspin * 0.5 : 0)) : 0, skidF = P.speed > 14 && P.onRoad ? P.lock * 0.8 : 0, sn = Math.sin(heading), cs = Math.cos(heading), len = Math.min(3, P.speed * markT * 1.15 + 0.1), dir = Math.atan2(P.vx, P.vz);
      WHEELS.forEach((w, i) => { const k = i < 2 ? skidF : skidR, wx = x + cs * w.x + sn * w.z, wz = z - sn * w.x + cs * w.z; if (k > 0.12) { if (weather.current.wet < 0.4) fx.mark(wx, visual.y, wz, dir, visual.pitch, w.w * 0.85, len); if (k > 0.3) fx.puff(wx, visual.y + 0.1, wz, { vx: P.vx * 0.25, vz: P.vz * 0.25, alpha: 0.16 + k * 0.34, size: 0.5, grow: 2.6 }); } if (!P.onRoad && P.speed > 7) fx.puff(wx, visual.y + 0.05, wz, { vx: P.vx * 0.2, vz: P.vz * 0.2, vy: 1.3, alpha: 0.42, size: 0.5, grow: 2.8, life: 1.5, color: P.surface === 'gravel' ? [0.62, 0.54, 0.42] : [0.36, 0.34, 0.2] }); });
      if (weather.current.wet < 0.3 && P.speed > 74 && P.onRoad && Math.random() < (P.kerb ? 0.3 : 0.035)) fx.spark(x - sn * 0.6, visual.y + 0.05, z - cs * 0.6, P.vx, P.vz, 7);
      for (const r of rivals) if (st.mode === 'race' && weather.current.wet < 0.3 && r.v > 74 && Math.random() < 0.02) fx.spark(r.x, r.y + 0.05, r.z, Math.sin(r.heading) * r.v, Math.cos(r.heading) * r.v, 5);
      const wetNow = weather.current.wet;
      if (wetNow > 0.35) { const mist = (px, py, pz, h, v, w) => { if (v < 14) return; const q = Math.min(1, v / 75), a = Math.sin(h), b = Math.cos(h); for (const sd of [0.8, -0.8]) { const back = 2.1 + Math.random() * v * 0.05; fx.puff(px + b * sd - a * back, py + 0.3, pz - a * sd - b * back, { vx: a * v * 0.42, vz: b * v * 0.42, vy: 1.1 + q * 1.6, size: 0.8 + q * 0.9, grow: 2.6 + q * 3.4, alpha: (0.05 + q * 0.13) * w * wetNow, life: 0.8 + q * 0.7, color: [0.8, 0.85, 0.9], jitter: 0.7 }); } };
        if (P.onRoad) mist(x, visual.y, z, heading, P.speed, st.cam === 'chase' ? 0.6 : 1); for (const [d, , r] of near) if (d < 26000) mist(r.x, r.y, r.z, r.heading, r.v, 1); }
      markT = 0;
    }
    if (running && P.kerb) st.shake = Math.max(st.shake, 0.12 * Math.min(1, P.speed / 40)); if (running && !P.onRoad && P.speed > 8) st.shake = Math.max(st.shake, 0.3); st.shake *= Math.exp(-dt * 6);
    drawGuide(); drawCamera(dt, x, z, heading); drawDash(dt);
    if (st.free) { const f = st.free; camera.position.fromArray(f.at); camera.up.set(0, 1, 0); camera.lookAt(v2.fromArray(f.to)); camera.fov = f.fov || 50; camera.updateProjectionMatrix(); if (helmet) helmet.visible = true; }
    // the shadow window moves in whole texels along the light's own axes, so edges never crawl
    { const D = weather.current.sun, focus = v1.set(x + Math.sin(heading) * 18, visual.y, z + Math.cos(heading) * 18); if (st.free || st.cam === 'tv') focus.lerp(v2.set(x, visual.y, z), 0.8); basis.lookAt(D, ZERO, UP); basis.extractBasis(ax, ay, az); const t = (reach * 2) / sun.shadow.mapSize.x, a = Math.round(focus.dot(ax) / t) * t, b = Math.round(focus.dot(ay) / t) * t, c = focus.dot(az); sun.target.position.set(0, 0, 0).addScaledVector(ax, a).addScaledVector(ay, b).addScaledVector(az, c); sun.position.copy(sun.target.position).addScaledVector(D, 200); }
    sky.position.copy(camera.position); sky.material.uniforms.time.value = clock; fx.light = 0.25 + weather.current.env * 0.45 + Math.min(0.3, weather.current.power * 0.07); fx.update(st.paused ? 0 : dt, renderer, camera);
    weather.update(st.paused ? 0 : dt, camera, running); world.update(st.paused ? 0 : dt, me.root.position, weather.current.dark);
  }

  function drawGhost(dt) {
    if (st.mode !== 'trial' || !bestTrace || !st.lapStart) { if (ghost) ghost.root.visible = false; return; }
    if (!ghost) { ghost = createCar({ base: '#9fd8ff', second: '#9fd8ff', accent: '#ffffff', number: '', sponsor: '' }, 'low'); scene.add(ghost.root); const m = new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.22, depthWrite: false }); ghost.root.traverse((o) => { if (o.isMesh) { o.material = m; o.castShadow = false; } }); }
    if (!st.paused) ghostT += dt; const k = bestTrace.findIndex((t) => t && t[0] > st.lapTime), b = bestTrace[k], a = bestTrace[k - 1]; ghost.root.visible = !!(a && b); if (!a || !b) return;
    const f = clamp((st.lapTime - a[0]) / (b[0] - a[0] || 1), 0, 1); pose(ghost, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f, a[4] + T.wrap(b[4] - a[4]) * f, 0, 0, 0, 0, 0);
  }

  function drawGuide() {
    guide.visible = st.line && st.phase !== 'finish' && st.cam !== 'tv'; if (!guide.visible) return;
    const v = P.speed, first = Math.ceil((P.s + 7) / 5) * 5;
    for (let i = 0; i < guide.count; i++) { const s = first + i * 5, p = T.sample(s), d = Math.max(1, s - P.s), can = Math.sqrt(Math.max(0, v * v - 2 * (18 + 0.0035 * v * v) * d)), over = can - p.speed * 0.96; O.position.set(p.x + p.nx * p.line, T.height(p, p.line) + 0.03, p.z + p.nz * p.line); O.rotation.set(-Math.atan(p.grade), p.ang, 0, 'YXZ'); O.scale.setScalar(1); O.updateMatrix(); guide.setMatrixAt(i, O.matrix); guide.setColorAt(i, col.set(over > 0 ? '#ff2a1c' : v > p.speed * 0.97 ? '#ffb01f' : '#22d36b')); }
    guide.instanceMatrix.needsUpdate = true; guide.instanceColor.needsUpdate = true;
  }

  function drawCamera(dt, x, z, heading) {
    const mode = st.phase === 'menu' ? 'menu' : st.phase === 'finish' && st.time - st.finishTime > 1.2 ? 'tv' : st.cam, back = keys.look || pad.look, n = P.speed / 92; up.set(0, 1, 0);
    let fov = 60; if (helmet) helmet.visible = mode !== 'cockpit';
    if (mode === 'menu') { const t = clock * 0.13 + 2.45, wide = camera.aspect > 1.15, r = wide ? 7.8 : 8.8; camera.position.set(x + Math.sin(t) * r, visual.y + 1.35 + Math.sin(clock * 0.21) * 0.45, z + Math.cos(t) * r); v1.set(x, visual.y + 0.45, z); camera.up.copy(up); camera.lookAt(v1); if (wide) camera.rotateY(0.27); else camera.rotateX(-0.2); camera.fov = 42; camera.updateProjectionMatrix(); cam.snap = true; return; }
    if (mode === 'chase') {
      const lag = P.speed > 3 ? T.wrap(Math.atan2(P.vx, P.vz) - heading) * 0.55 : 0, goal = heading + (P.reverse ? 0 : clamp(lag, -0.5, 0.5)); if (cam.snap) { cam.heading = goal; cam.y = visual.y; cam.back = 5.6; }
      cam.heading += T.wrap(goal - cam.heading) * (1 - Math.exp(-(5 + n * 7) * dt)); cam.y = damp(cam.y, visual.y, 14, dt); cam.back = damp(cam.back, 5.5 + n * 0.9 + clamp(P.ax * 0.02, -0.5, 0.35), 4, dt); const h = back ? cam.heading + Math.PI : cam.heading;
      const far = cam.back + (camera.aspect < 1 ? 2.2 : 0); v1.set(x - Math.sin(h) * far, cam.y + 1.72, z - Math.cos(h) * far); v2.set(x + Math.sin(h) * 5, cam.y + 0.78, z + Math.cos(h) * 5); fov = 60 + n * 17;
    } else if (mode === 'tv') {
      // the nearest trackside tower films, with some reluctance to cut
      let k = cam.tv; const dist = (t) => Math.hypot(t.x - x - Math.sin(heading) * 30, t.z - z - Math.cos(heading) * 30); let bestD = k >= 0 ? dist(towers[k]) - 22 : Infinity; towers.forEach((t, i) => { const d = dist(t); if (d < bestD) { bestD = d; k = i; } });
      v1.copy(towers[k]); if (cam.tv !== k || cam.snap) { cam.tv = k; cam.x = x; cam.z = z; cam.snap = true; } cam.x = damp(cam.x, x, 14, dt); cam.z = damp(cam.z, z, 14, dt); v2.set(cam.x, visual.y + 0.5, cam.z); fov = clamp(950 / v1.distanceTo(v2), 11, 62);
    } else {
      const m = MOUNT[mode]; q.copy(me.root.quaternion); me.root.updateMatrixWorld(); v1.set(m[0], m[1], m[2]).applyMatrix4(me.root.matrixWorld); cam.look = damp(cam.look, clamp(P.steer * 5, -1, 1) * (mode === 'cockpit' ? 0.85 : 0.4), 6, dt); v2.set(m[3] + cam.look, m[4], back ? -m[5] : m[5]).applyMatrix4(me.root.matrixWorld); if (back) v1.set(0, 1.15, -0.9).applyMatrix4(me.root.matrixWorld); up.applyQuaternion(q); fov = m[6] + n * 9; if (camera.aspect < 1) fov += 14;
    }
    // kerbs and knocks move the camera as a smooth sway, never as frame-to-frame noise
    const sway = mode === 'tv' || st.paused ? 0 : Math.min(0.045, st.shake * (mode === 'chase' ? 0.045 : 0.012)); v1.y += Math.sin(clock * 47) * sway; v2.y += Math.sin(clock * 39 + 1) * sway * 0.6; v1.x += Math.sin(clock * 31 + 2) * sway * 0.5;
    camera.position.copy(v1); camera.up.copy(up); camera.lookAt(v2); cam.fov = cam.snap ? fov : damp(cam.fov, fov, 5, dt); camera.fov = cam.fov; camera.updateProjectionMatrix(); cam.snap = false;
  }

  function drawDash(dt) {
    dashT += dt; if (!me.wheel || dashT < 0.07 || (st.cam !== 'cockpit' && st.phase !== 'menu')) return; dashT = 0; const g = dash; g.setTransform(2, 0, 0, 2, 0, 0);
    g.fillStyle = '#05070a'; g.fillRect(0, 0, 256, 160); for (let i = 0; i < 12; i++) { g.fillStyle = i < P.revs * 12.4 ? (i < 4 ? '#1fd35c' : i < 8 ? '#ff2a1c' : '#3f7bff') : '#1a1e24'; g.fillRect(8 + i * 20.2, 6, 16, 13); }
    g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 92px Geist, Arial'; g.fillText(P.reverse ? 'R' : P.gear, 128, 118); g.font = '700 30px Geist, Arial'; g.fillText(Math.round(P.speed * 3.6), 46, 66); g.fillText(st.mode === 'race' ? `P${st.pos}` : 'TT', 212, 66); g.font = '700 22px Geist, Arial'; g.fillStyle = P.drs ? '#22d36b' : st.drsReady ? '#ffd21f' : '#4a525c'; g.fillText('DRS', 46, 104); g.fillStyle = '#fff'; g.fillText(st.lapTime.toFixed(1), 212, 104);
    g.fillStyle = '#1a1e24'; g.fillRect(8, 136, 240, 14); g.fillStyle = P.ers ? '#ffd21f' : '#22b8ff'; g.fillRect(8, 136, 240 * P.battery, 14); dashTex.needsUpdate = true;
  }

  /* ── Main loop ── */
  let raf = 0, last = 0, dead = false, fpsT = 0, fpsN = 0, good = 0;
  const resize = () => { const w = host.clientWidth || 1, h = host.clientHeight || 1; renderer.setSize(w, h, false); pipe?.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); mirror?.setSize(w * renderer.getPixelRatio(), h * renderer.getPixelRatio()); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  function frame(now) {
    if (dead) return; raf = requestAnimationFrame(frame); const real = (now - last) / 1000 || 0; last = now; const dt = Math.min(real, 0.05); clock += dt;
    if (!st.paused) { gather(); acc += dt; const h = 1 / HZ; while (acc >= h) { tick(h); acc -= h; } }
    renderer.info.autoReset = false; renderer.info.reset(); draw(dt, acc * HZ); drawMirrors(); if (pipe) { if (fancy && U.uWet.value > 0.05) { const g = T.sample(P.s); mirror.render(scene, camera, v1.set(P.x, T.height(g, P.lat), P.z), v2.set(-g.tx * g.grade, 1, -g.tz * g.grade).normalize(), dull); } else U.uMirrorOn.value = 0; pipe.render(scene, camera); } else renderer.render(scene, camera);
    if (real < 0.2) { fpsT += real; fpsN++; } if (fpsT > 1.5) { st.fps = fpsN / fpsT; fpsT = fpsN = 0; good = st.fps > 57 ? good + 1 : 0; const least = hdr ? Math.min(limit, 0.9) : 0.75; if (st.fps < 50 && ratio <= least + 0.02 && fancy && hdr) { fancy = false; pipe.state.ao = false; pipe.setSamples(2); } const nr = st.fps < 50 ? Math.max(least, ratio * 0.88) : good > 4 ? Math.min(limit, ratio * 1.08) : ratio; if (Math.abs(nr - ratio) > 0.02) { ratio = nr; good = 0; renderer.setPixelRatio(ratio); resize(); } }
  }

  st.mode = 'race'; reset(); st.phase = 'menu'; renderer.compile(scene, camera); raf = requestAnimationFrame(frame);

  return {
    T, st, P, prev, keys, pad, renderer, scene, weather, pipe,
    get rivals() { return rivals; },
    start(o = {}) { Object.assign(st, o); st.assist = o.assist ?? st.assist; reset(); }, restart: reset,
    menu() { st.mode = 'race'; reset(); st.phase = 'menu'; },
    /* Show menu choices on the car and circuit straight away. */
    preview({ mode = 'race', weather: sky = st.weather, line = st.line }) { if (st.phase !== 'menu') return; st.line = line; if (sky !== st.weather) { st.weather = sky; weather.set(sky); } bodies.forEach((b) => { b.root.visible = mode === 'race'; }); },
    /* 'best' or 'fast': fast drops contact shading and road reflections. */
    detail(kind) { fancy = kind !== 'fast' && hdr; limit = kind === 'fast' ? Math.min(maxRatio, 1) : maxRatio; ratio = limit; good = 0; if (pipe) { pipe.state.ao = fancy && high; pipe.setSamples(fancy ? 4 : 2); } renderer.setPixelRatio(ratio); resize(); },
    /* Motor strengths for a controller: [heavy, light]. */
    feel() { if (st.paused || st.phase !== 'racing') return [0, 0]; const v = Math.min(1, P.speed / 60), slip = Math.max(Math.abs(P.slipR), Math.abs(P.slipF)) - 0.1; return [Math.min(1, Math.max(0, st.shake - 0.32) * 0.9 + (P.onRoad ? 0 : 0.3 * v) + (P.kerb ? 0.16 * v : 0)), Math.min(1, (P.kerb ? 0.5 * v : 0) + (P.onRoad ? 0 : 0.35 * v) + Math.max(0, slip) * 1.6 * v + (P.revs > 0.985 ? 0.12 : 0))]; },
    pause(v) { if (st.phase === 'menu') return; st.paused = v; for (const k in keys) keys[k] = 0; },
    camera(name) { st.cam = name || CAMERAS[(CAMERAS.indexOf(st.cam) + 1) % CAMERAS.length]; cam.snap = true; return st.cam; },
    drs() { if (st.drsReady && st.drsZone >= 0 && P.brk < 0.1) P.drs = !P.drs; },
    recover() { if (st.phase !== 'racing' || st.paused) return; const p = T.sample(P.s); const b = P.battery; placePlayer(P, T, P.s, clamp(p.line, -p.half + 2, p.half - 2)); P.battery = b; Object.assign(prev, { x: P.x, z: P.z, heading: P.heading }); cam.snap = true; st.valid = false; },
    snapshot() {
      return { phase: st.phase, mode: st.mode, paused: st.paused, lights: st.lights, time: st.time, lap: st.lap, laps: st.laps, lapTime: st.lapTime, last: st.last, best: st.best, record: st.record, delta: st.delta, valid: st.valid, pos: st.pos, speed: Math.round(P.speed * 3.6), gear: P.reverse ? 'R' : P.gear, revs: P.revs, battery: P.battery, ers: P.ers, drs: P.drs, drsReady: st.drsReady && st.drsZone >= 0, tow: P.tow, throttle: P.thr, brake: P.brk, wrong: st.wrong > 0.8, stuck: st.stuck > 1.6, note: st.note, results: st.results, topSpeed: st.topSpeed, fps: st.fps, x: P.x, z: P.z, cam: st.cam, weather: weather.name, wet: weather.current.wet, coming: weather.next && weather.next.wet > weather.current.wet + 0.05,
        rows: order.map((r) => ({ id: r.id, name: r.name, color: r.color, player: r.player, pos: r.pos, gap: (st.dist - r.dist) / Math.max(15, P.speed) })), dots: st.mode === 'race' ? rivals.map((r) => [r.x, r.z, r.team.base]) : [] };
    },
    /* What the sound engine needs, once per audio tick. */
    sound(slots) {
      const sn = Math.sin(P.heading), cs = Math.cos(P.heading), near = st.mode === 'race' ? rivals.map((r) => ({ r, d: Math.hypot(r.x - P.x, r.z - P.z) })).filter((n) => n.d < 60).sort((a, b) => a.d - b.d) : [];
      for (let i = 0; i < slots.length; i++) { const mine = near.find((n) => n.r === slots[i]), other = near.find((n) => !slots.includes(n.r)); if (!mine || (other && other.d < mine.d * 0.7)) slots[i] = other?.r || null; }
      return { mode: 'race', rpm: P.revs, speed: P.speed, gear: P.reverse ? -1 : P.gear, throttle: input.throttle > 0.1 && st.phase !== 'menu', braking: P.brk > 0.2 && P.speed > 8, drifting: Math.abs(P.slipR) > 0.12, slip: Math.max(Math.abs(P.slipR), Math.abs(P.slipF) * 0.8), onRoad: P.onRoad, kerb: P.kerb, tow: P.tow > 0.4, rain: weather.current.rain, phase: st.phase === 'grid' ? 'countdown' : st.phase === 'racing' ? 'racing' : 'idle', lights: st.lights, cue: st.cue,
        rivals: slots.map((r) => { if (!r) return null; const dx = r.x - P.x, dz = r.z - P.z, d = Math.hypot(dx, dz) || 1; return { distance: d, pan: -((dx * cs - dz * sn) / d) * (keys.look ? -1 : 1), closing: ((P.vx - Math.sin(r.heading) * r.v) * dx + (P.vz - Math.cos(r.heading) * r.v) * dz) / d, rpm: r.revs }; }) };
    },
    dispose() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); scene.traverse((o) => { o.geometry?.dispose?.(); for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k]?.isTexture) m[k].dispose(); m.dispose?.(); } }); scene.environment?.dispose(); rear?.target.dispose(); pipe?.dispose(); mirror?.dispose(); weather.dispose(); U.uFar.owner?.dispose(); U.uFar.owner?.depthTexture?.dispose(); U.uFar.owner = null; U.uFar.value = U.uMirror.value = null; U.uFarOn.value = U.uMirrorOn.value = 0; renderer.dispose(); renderer.domElement.remove(); },
  };
}

export const fmt = (t) => { if (!t) return '–:––.–––'; const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(3).padStart(6, '0')}`; };
