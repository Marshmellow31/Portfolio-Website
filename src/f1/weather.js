/* Sky, sunlight, haze, rain and grip for each kind of day. */
import * as THREE from 'three';
import { U } from './surface.js';

const S = (x, y, z) => new THREE.Vector3(x, y, z).normalize(), C = (c) => new THREE.Color(c);
const DAY = S(-0.62, 0.56, 0.5), LOW = S(-0.86, 0.2, 0.42);
export const WEATHER = {
  sunny: { label: 'Sunny', sun: DAY, zenith: C('#174a94'), horizon: C('#a9c6df'), glow: C('#ffe3bd'), light: C('#fff0dc'), power: 4.3, env: 0.95, cover: 0.44, dark: 0, fog: C('#b3c6d6'), density: 0.0003, haze: 0.5, wet: 0, rain: 0, grip: 1, exposure: 1.06 },
  sunset: { label: 'Sunset', sun: LOW, zenith: C('#27477e'), horizon: C('#e8b183'), glow: C('#ff9a4a'), light: C('#ffb06a'), power: 4.2, env: 1.0, cover: 0.5, dark: 0.12, fog: C('#c9ab98'), density: 0.0004, haze: 0.42, wet: 0, rain: 0, grip: 1, exposure: 1.08 },
  cloudy: { label: 'Cloudy', sun: DAY, zenith: C('#6f8295'), horizon: C('#b7c2ca'), glow: C('#e9ecec'), light: C('#eef2f5'), power: 1.3, env: 1.25, cover: 1.05, dark: 0.35, fog: C('#b2bdc5'), density: 0.00078, haze: 0.15, wet: 0.1, rain: 0, grip: 0.985, exposure: 0.98 },
  rain: { label: 'Rain', sun: DAY, zenith: C('#4b5863'), horizon: C('#8f9ba3'), glow: C('#b9c2c6'), light: C('#dbe4ea'), power: 0.42, env: 1.35, cover: 1.3, dark: 0.75, fog: C('#8b979f'), density: 0.0021, haze: 0.05, wet: 1, rain: 1, grip: 0.82, exposure: 1.3 },
};
export const WEATHER_OPTIONS = [['sunny', 'Sunny'], ['sunset', 'Sunset'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['mixed', 'Mixed']];

export function createSky() {
  const u = { sun: { value: DAY.clone() }, time: { value: 0 }, zenith: { value: C('#174a94') }, horizon: { value: C('#a9c6df') }, glow: { value: C('#ffe3bd') }, cover: { value: 0.44 }, dark: { value: 0 }, power: { value: 1 }, disc: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u,
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun,zenith,horizon,glow; uniform float time,cover,dark,power,disc;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float f(vec2 p){ float a=.5,s=0.; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<6;i++){ s+=a*n(p); p=m*p+3.7; a*=.5; } return s; }
      float cloud(vec2 q){ float k=f(q+vec2(f(q*1.3+4.),f(q*1.3+9.))*.55); return smoothstep(.74-cover*.42,1.02-cover*.34,k); }
      void main(){ vec3 v=normalize(d); float y=max(v.y,0.),m=max(dot(v,sun),0.);
        vec3 c=mix(horizon,zenith,1.-exp(-y*3.4)); c=mix(c,glow,exp(-y*7.)*(.18+.6*pow(m,4.))*(1.-dark)); c+=glow*pow(m,7.)*.22*power;
        vec2 q=v.xz/(y+.16)*1.25+time*vec2(.0035,.0012); float k=cloud(q)*smoothstep(.0,.13,y);
        if(k>.001){ vec2 to=sun.xz/(sun.y+.4)*.16; float thick=cloud(q+to)*.55+cloud(q+to*2.2)*.45; float lit=exp(-thick*2.2); vec3 shade=mix(horizon*.82,zenith*.7+.1,.35)*(1.-dark*.5); vec3 bright=mix(vec3(1.),glow,.45)*(1.05+power*.35)*(1.-dark*.55); vec3 cl=mix(shade,bright,lit); cl+=glow*pow(m,10.)*(1.-k)*1.1*power; c=mix(c,cl,k*.93); }
        c+=glow*disc*(1.-k)*(1.-dark)*(pow(m,2600.)*60.+pow(m,90.)*.45*power);
        c=mix(c,horizon*vec3(.42,.42,.37),smoothstep(0.,-.1,v.y)); gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; m.scale.setScalar(900); return m;
}

/* Falling streaks that wrap around the camera; positions live on the GPU. */
function createRain(count) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(count * 6), e = new Float32Array(count * 2); for (let i = 0; i < count; i++) { const a = [Math.random(), Math.random(), Math.random()]; p.set(a, i * 6); p.set(a, i * 6 + 3); e[i * 2 + 1] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('end', new THREE.BufferAttribute(e, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { eye: { value: new THREE.Vector3() }, fall: { value: new THREE.Vector3() }, rel: { value: new THREE.Vector3() }, amount: { value: 0 }, tint: { value: C('#c8d3da') } },
    vertexShader: 'attribute float end; uniform vec3 eye,fall,rel; uniform float amount; varying float a; void main(){ vec3 b=vec3(26.,15.,26.); vec3 w=mod(position*b+fall-eye,b)-b*.5; float l=length(w); a=(1.-end)*.34*smoothstep(1.2,3.,l)*smoothstep(13.,7.,l)*step(fract(position.x*91.7),amount); w-=rel*end*.017; gl_Position=projectionMatrix*viewMatrix*vec4(w+eye,1.); }',
    fragmentShader: 'uniform vec3 tint; varying float a; void main(){ gl_FragColor=vec4(tint,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
  const o = new THREE.LineSegments(g, m); o.frustumCulled = false; o.renderOrder = 6; return o;
}

export function createWeather({ scene, sun, sky, renderer, T, onSun, drops = 2600 }) {
  const cur = { ...WEATHER.sunny }; for (const k in cur) if (cur[k]?.clone) cur[k] = cur[k].clone();
  const rain = createRain(drops); scene.add(rain); scene.fog = new THREE.FogExp2('#b3c6d6', 0.0004);
  const envScene = new THREE.Scene(), envSky = createSky(), pm = new THREE.PMREMGenerator(renderer); envScene.add(envSky); let env = null, envAt = -9, moving = false, lastSun = null;
  let from = null, to = null, k = 1, over = 1, plan = [], clock = 0, name = 'sunny'; const vel = new THREE.Vector3(), prev = new THREE.Vector3(), fall = new THREE.Vector3(1.6, -11.5, 0.7);
  const apply = () => {
    for (const s of [sky, envSky]) { const u = s.material.uniforms; u.sun.value.copy(cur.sun); u.zenith.value.copy(cur.zenith); u.horizon.value.copy(cur.horizon); u.glow.value.copy(cur.glow); u.cover.value = cur.cover; u.dark.value = cur.dark; u.power.value = Math.min(1, cur.power / 4); } envSky.material.uniforms.disc.value = 0.12;
    sun.color.copy(cur.light); sun.intensity = cur.power; scene.environmentIntensity = cur.env; scene.fog.color.copy(cur.fog); scene.fog.density = cur.density; renderer.toneMappingExposure = cur.exposure;
    U.uSun.value.copy(cur.sun); U.uHaze.value.copy(cur.glow); U.uHazeAmount.value = cur.haze; U.uWet.value = cur.wet; U.uRain.value = cur.rain; rain.visible = cur.rain > 0.02; rain.material.uniforms.amount.value = cur.rain; T.setGrip(cur.grip);
  };
  const bakeEnv = () => { const n = pm.fromScene(envScene, 0, 0.1, 2000); scene.environment = n.texture; env?.dispose(); env = n; envAt = clock; };
  const snap = (w) => { for (const q in cur) if (cur[q]?.copy) cur[q].copy(w[q]); else cur[q] = w[q]; };
  const mix = (a, b, t) => { for (const q in cur) { if (q === 'label') continue; if (cur[q]?.isColor) cur[q].copy(a[q]).lerp(b[q], t); else if (cur[q]?.isVector3) cur[q].copy(a[q]).lerp(b[q], t).normalize(); else cur[q] = a[q] + (b[q] - a[q]) * t; } };
  return {
    current: cur, get name() { return name; }, get next() { return to; },
    /* mixed: dry start under cloud, a shower mid-race, then it clears. */
    set(kind) { plan = kind === 'mixed' ? [[38, 'rain', 26], [165, 'cloudy', 30], [215, 'sunny', 35]] : []; name = kind === 'mixed' ? 'cloudy' : WEATHER[kind] ? kind : 'sunny'; clock = 0; from = to = null; k = 1; snap(WEATHER[name]); apply(); bakeEnv(); if (lastSun !== cur.sun.x) { lastSun = cur.sun.x; onSun?.(cur.sun); } },
    update(dt, camera, running) {
      if (running) clock += dt;
      if (plan.length && clock > plan[0][0]) { const [, n, d] = plan.shift(); from = { ...cur }; for (const q in from) if (from[q]?.clone) from[q] = from[q].clone(); to = WEATHER[n]; name = n; k = 0; over = d; moving = true; }
      if (k < 1 && running) { k = Math.min(1, k + dt / over); mix(from, to, k); apply(); if (clock - envAt > 2.5 || k === 1) bakeEnv(); if (k === 1) moving = false; }
      vel.copy(camera.position).sub(prev).divideScalar(Math.max(dt, 0.004)); if (vel.lengthSq() > 14000) vel.set(0, 0, 0); prev.copy(camera.position);
      const u = rain.material.uniforms; u.eye.value.copy(camera.position); u.fall.value.addScaledVector(fall, dt); u.rel.value.copy(fall).sub(vel); U.uTime.value += dt;
      return moving;
    },
    dispose() { env?.dispose(); pm.dispose(); envSky.geometry.dispose(); envSky.material.dispose(); },
  };
}
