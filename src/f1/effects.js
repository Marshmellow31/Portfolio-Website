import * as THREE from 'three';
/* Smoke, dust and spray in one draw call; skid marks in another; sparks in a third. */
export function createEffects(count = 260) {
  const group = new THREE.Group();
  const P = Array.from({ length: count }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 1, grow: 1, a: 0, c: [1, 1, 1], spin: 0 }));
  const geo = new THREE.BufferGeometry(); for (const [n, k] of [['position', 3], ['tint', 3], ['look', 3]]) geo.setAttribute(n, new THREE.BufferAttribute(new Float32Array(count * k), k).setUsage(THREE.DynamicDrawUsage));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { scale: { value: 900 }, lum: { value: 1 } },
    vertexShader: 'attribute vec3 tint; attribute vec3 look; uniform float scale; varying vec3 c; varying float a; varying float r; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); c=tint; a=look.y*smoothstep(.6,3.5,-m.z); r=look.z; gl_PointSize=min(480.,look.x*scale/max(.1,-m.z)); gl_Position=projectionMatrix*m; }',
    fragmentShader: 'uniform float lum; varying vec3 c; varying float a; varying float r; void main(){ vec2 p=gl_PointCoord*2.-1.; float t=atan(p.y,p.x)+r; float d=length(p)*(1.+.12*sin(t*3.)+.07*sin(t*5.+1.7)); float s=smoothstep(1.,0.,d); float k=s*s*a; if(k<.004) discard; gl_FragColor=vec4(c*lum*(.86-.14*p.y),k);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; points.renderOrder = 5; group.add(points);
  let next = 0, alive = false;

  const SK = 900, skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#08080a', transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), SK);
  skid.frustumCulled = false; skid.count = 0; group.add(skid); let sk = 0; const O = new THREE.Object3D(); O.rotation.order = 'YXZ';

  const SN = 90, S = Array.from({ length: SN }, () => ({ life: 0 })), sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SN * 6), 3)); let sn = 0;
  const sparks = new THREE.LineSegments(sgeo, new THREE.LineBasicMaterial({ color: '#ffc46b', toneMapped: false })); sparks.frustumCulled = false; group.add(sparks);

  return {
    group,
    puff(x, y, z, { vx = 0, vy = 0.6, vz = 0, size = 0.6, grow = 2.4, alpha = 0.5, life = 1.3, color = [0.86, 0.87, 0.9], jitter = 0.5 } = {}) {
      const p = P[next]; next = (next + 1) % count; alive = true; const j = () => (Math.random() - 0.5) * jitter;
      Object.assign(p, { life, max: life, x: x + j(), y: y + Math.abs(j()) * 0.3, z: z + j(), vx: vx + j() * 2, vy: vy * (0.6 + Math.random() * 0.8), vz: vz + j() * 2, size, grow, a: alpha, c: color, spin: Math.random() * 6 });
    },
    mark(x, y, z, heading, pitch, width, length) { O.position.set(x, y + 0.012, z); O.rotation.set(pitch, heading, 0); O.scale.set(width, 1, length); O.updateMatrix(); skid.setMatrixAt(sk, O.matrix); sk = (sk + 1) % SK; skid.count = Math.max(skid.count, sk || SK); skid.instanceMatrix.needsUpdate = true; },
    spark(x, y, z, vx, vz, n) { for (let i = 0; i < n; i++) { Object.assign(S[sn], { life: 0.2 + Math.random() * 0.45, x: x + (Math.random() - 0.5) * 0.5, y, z: z + (Math.random() - 0.5) * 0.5, floor: y - 0.04, vx: vx * 0.55 + (Math.random() - 0.5) * 9, vy: 1 + Math.random() * 4.5, vz: vz * 0.55 + (Math.random() - 0.5) * 9 }); sn = (sn + 1) % SN; } },
    clear() { skid.count = 0; sk = 0; P.forEach((p) => { p.life = 0; }); alive = true; },
    update(dt, renderer, camera) {
      mat.uniforms.lum.value = this.light ?? 1; mat.uniforms.scale.value = renderer.domElement.height * 0.5 * camera.projectionMatrix.elements[5];
      if (alive) { alive = false; const { position: a, tint: b, look: c } = geo.attributes; P.forEach((p, i) => { if (p.life > 0) { alive = true; p.life -= dt; const f = 1 - dt * 1.4; p.vx *= f; p.vz *= f; p.vy *= 1 - dt * 0.6; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.size += p.grow * dt; } const k = Math.max(0, p.life / p.max); a.setXYZ(i, p.x, p.y + p.size * 0.2, p.z); b.setXYZ(i, ...p.c); c.setXYZ(i, k > 0 ? p.size : 0, k * Math.min(1, (1 - k) * 10) * p.a, p.spin); }); a.needsUpdate = b.needsUpdate = c.needsUpdate = true; }
      const q = sgeo.attributes.position; S.forEach((p, i) => { if (p.life > 0) { p.life -= dt; p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor) { p.y = p.floor; p.vy *= -0.4; } q.setXYZ(i * 2, p.x, p.y, p.z); q.setXYZ(i * 2 + 1, p.x - p.vx * 0.018, p.y - p.vy * 0.018, p.z - p.vz * 0.018); } else { q.setXYZ(i * 2, 0, -99, 0); q.setXYZ(i * 2 + 1, 0, -99, 0); } }); q.needsUpdate = true;
    },
  };
}
