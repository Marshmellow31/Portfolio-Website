/* ────────────────────────────────────────────────────────────────
   Pooled particle systems — tyre smoke, skid marks, sparks, dirt.
   Each exposes an imperative `emit` through a ref so the physics
   loop can fire them without causing React renders.
   ──────────────────────────────────────────────────────────────── */

import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/* ── Tyre smoke ──
   Soft camera-facing puffs in one draw call. Each has its own size and fade,
   so a cloud thins out at the edges instead of blinking off. */
const PUFF = 140;
const SMOKE_VERT = `
  attribute float aSize; attribute float aAlpha; attribute float aSpin;
  uniform float uScale; varying float vAlpha; varying float vSpin;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    // fade right next to the lens, so onboard views are not whited out
    vAlpha = aAlpha * smoothstep(0.8, 4.0, -mv.z); vSpin = aSpin;
    gl_PointSize = min(420.0, aSize * uScale / max(0.1, -mv.z));
    gl_Position = projectionMatrix * mv;
  }`;
const SMOKE_FRAG = `
  uniform vec3 uColor; varying float vAlpha; varying float vSpin;
  void main() {
    vec2 p = gl_PointCoord * 2.0 - 1.0;
    float a = atan(p.y, p.x) + vSpin;
    // a slightly lumpy edge, so puffs never read as discs
    float r = length(p) * (1.0 + 0.10 * sin(a * 3.0) + 0.06 * sin(a * 5.0 + 1.7));
    float soft = smoothstep(1.0, 0.0, r);
    float alpha = soft * soft * vAlpha;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(uColor, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

function TyreSmoke({ api, color = '#eceef2' }) {
  const pool = useMemo(() => Array.from({ length: PUFF }, () => ({
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, s: 0, rot: 0, spin: 0, heat: 0,
  })), []);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['aSize', 1], ['aAlpha', 1], ['aSpin', 1]]) {
      g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(PUFF * size), size).setUsage(THREE.DynamicDrawUsage));
    }
    return g;
  }, []);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG, transparent: true, depthWrite: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uScale: { value: 1000 } },
  }), [color]);
  useEffect(() => () => geo.dispose(), [geo]);
  useEffect(() => () => mat.dispose(), [mat]);
  const cursor = useRef(0);
  const active = useRef(false);

  api.current = {
    emit(x, y, z, amt) {
      active.current = true;
      const p = pool[cursor.current];
      cursor.current = (cursor.current + 1) % PUFF;
      p.x = x + (Math.random() - 0.5) * 0.5;
      p.y = y + 0.1;
      p.z = z + (Math.random() - 0.5) * 0.5;
      p.vx = (Math.random() - 0.5) * 1.6;
      p.vy = 0.5 + Math.random() * 0.7;
      p.vz = (Math.random() - 0.5) * 1.6;
      p.max = p.life = 1.2 + amt * 1.3;
      p.s = 0.9 + amt * 1.1;
      p.heat = Math.min(1, 0.35 + amt);
      p.rot = Math.random() * 6.28;
      p.spin = (Math.random() - 0.5) * 1.2;
    },
  };

  useFrame(({ gl, camera }, dt) => {
    if (!active.current) return;
    dt = Math.min(dt, 0.05);
    const { position, aSize, aAlpha, aSpin } = geo.attributes;
    mat.uniforms.uScale.value = gl.domElement.height * 0.5 * camera.projectionMatrix.elements[5];
    let alive = 0;
    for (let i = 0; i < PUFF; i++) {
      const p = pool[i];
      if (p.life > 0) {
        alive++;
        p.life -= dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        p.s += dt * 2.6;
        p.rot += p.spin * dt;
        p.vy *= (1 - dt * 0.55);
        p.vx *= (1 - dt * 0.5); p.vz *= (1 - dt * 0.5);
      }
      const k = Math.max(0, p.life / p.max);
      position.setXYZ(i, p.x, p.y + p.s * 0.2, p.z);
      aSize.setX(i, k > 0 ? p.s : 0);
      aAlpha.setX(i, k * Math.min(1, (1 - k) * 9) * 0.85 * p.heat);
      aSpin.setX(i, p.rot);
    }
    position.needsUpdate = aSize.needsUpdate = aAlpha.needsUpdate = aSpin.needsUpdate = true;
    active.current = alive > 0;
  });

  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

/* ── Skid marks ── */
const SKID = 300;
function SkidMarks({ api }) {
  const ref = useRef();
  const dummy = useMemo(() => {
    const d = new THREE.Object3D();
    d.rotation.order = 'YZX';
    return d;
  }, []);
  const pool = useMemo(() => Array.from({ length: SKID }, () => ({
    x: 0, y: -999, z: 0, heading: 0, roll: 0, life: 0, w: 0.15,
  })), []);
  const cursor = useRef(0);
  const tick = useRef(0.1);
  const active = useRef(true);

  api.current = {
    emit(x, y, z, heading, roll, heat = 1, length = 0.62) {
      active.current = true;
      const p = pool[cursor.current];
      cursor.current = (cursor.current + 1) % SKID;
      p.x = x; p.y = y; p.z = z;
      p.heading = heading; p.roll = roll;
      p.w = 0.12 + heat * 0.1;
      p.len = length;
      p.life = 9;
    },
    clear() { pool.forEach((p) => { p.life = 0; }); active.current = true; tick.current = 0.1; },
  };

  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05);
    if (!ref.current || !active.current) return;
    tick.current += dt;
    if (tick.current < 0.1) return;
    dt = tick.current;
    tick.current = 0;
    let alive = 0;
    for (let i = 0; i < SKID; i++) {
      const p = pool[i];
      if (p.life > 0) p.life -= dt;
      const vis = p.life > 0 ? 1 : 0;
      alive += vis;
      dummy.position.set(p.x, vis ? p.y : -999, p.z);
      dummy.rotation.set(0, p.heading, p.roll);
      dummy.scale.set(p.w * vis, 1, (p.len || 0.62) * vis);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    active.current = alive > 0;
  });

  return (
    <instancedMesh ref={ref} args={[null, null, SKID]} frustumCulled={false}>
      <boxGeometry args={[1, 0.012, 1]} />
      <meshBasicMaterial color="#0e0e10" transparent opacity={0.6} />
    </instancedMesh>
  );
}

/* ── Sparks ── */
const SPARK = 60;
function Sparks({ api }) {
  const ref = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pool = useMemo(() => Array.from({ length: SPARK }, () => ({
    x: 0, y: -999, z: 0, gy: 0, vx: 0, vy: 0, vz: 0, life: 0,
  })), []);
  const cursor = useRef(0);
  const active = useRef(true);

  api.current = {
    emit(x, y, z, cvx, cvz, n = 3) {
      active.current = true;
      for (let k = 0; k < n; k++) {
        const p = pool[cursor.current];
        cursor.current = (cursor.current + 1) % SPARK;
        p.x = x + (Math.random() - 0.5) * 0.6;
        p.y = y;
        p.gy = y - 0.3;
        p.z = z + (Math.random() - 0.5) * 0.6;
        p.vx = cvx * 0.35 + (Math.random() - 0.5) * 11;
        p.vy = 1.6 + Math.random() * 4.5;
        p.vz = cvz * 0.35 + (Math.random() - 0.5) * 11;
        p.life = 0.25 + Math.random() * 0.4;
      }
    },
  };

  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05);
    if (!ref.current || !active.current) return;
    let alive = 0;
    for (let i = 0; i < SPARK; i++) {
      const p = pool[i];
      if (p.life > 0) {
        alive++;
        p.life -= dt;
        p.vy -= 15 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.gy + 0.04) { p.y = p.gy + 0.04; p.vy *= -0.4; p.vx *= 0.7; p.vz *= 0.7; }
      }
      const vis = p.life > 0;
      dummy.position.set(p.x, vis ? p.y : -999, p.z);
      // streak along the direction of travel
      dummy.scale.set(vis ? 0.05 : 0, vis ? 0.05 : 0, vis ? 0.05 + Math.min(0.35, p.life * 0.6) : 0);
      dummy.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    active.current = alive > 0;
  });

  return (
    <instancedMesh ref={ref} args={[null, null, SPARK]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial color="#ffc266" toneMapped={false} />
    </instancedMesh>
  );
}

/* ── Dirt / gravel kick ── */
const DIRT = 48;
function DirtKick({ api, color = '#5a7d3a' }) {
  const ref = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const pool = useMemo(() => Array.from({ length: DIRT }, () => ({
    x: 0, y: -999, z: 0, gy: 0, vx: 0, vy: 0, vz: 0, life: 0, s: 0,
  })), []);
  const cursor = useRef(0);
  const active = useRef(true);

  api.current = {
    emit(x, y, z) {
      active.current = true;
      for (let k = 0; k < 2; k++) {
        const p = pool[cursor.current];
        cursor.current = (cursor.current + 1) % DIRT;
        p.x = x + (Math.random() - 0.5) * 1.6;
        p.y = y + 0.2; p.gy = y;
        p.z = z + (Math.random() - 0.5) * 1.6;
        p.vx = (Math.random() - 0.5) * 4;
        p.vy = 2.4 + Math.random() * 3.5;
        p.vz = (Math.random() - 0.5) * 4;
        p.life = 0.45 + Math.random() * 0.35;
        p.s = 0.025 + Math.random() * 0.055;
      }
    },
  };

  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05);
    if (!ref.current || !active.current) return;
    let alive = 0;
    for (let i = 0; i < DIRT; i++) {
      const p = pool[i];
      if (p.life > 0) {
        alive++;
        p.life -= dt;
        p.vy -= 9.8 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.gy) { p.y = p.gy; p.vy *= -0.3; }
      }
      const vis = p.life > 0;
      dummy.position.set(p.x, vis ? p.y : -999, p.z);
      dummy.scale.setScalar(vis ? p.s : 0);
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    active.current = alive > 0;
  });

  return (
    <instancedMesh ref={ref} args={[null, null, DIRT]} frustumCulled={false}>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={color} roughness={1} />
    </instancedMesh>
  );
}

export { MemoTyreSmoke as TyreSmoke, MemoSkidMarks as SkidMarks, MemoSparks as Sparks, MemoDirtKick as DirtKick };
const MemoTyreSmoke = memo(TyreSmoke);
const MemoSkidMarks = memo(SkidMarks);
const MemoSparks = memo(Sparks);
const MemoDirtKick = memo(DirtKick);
