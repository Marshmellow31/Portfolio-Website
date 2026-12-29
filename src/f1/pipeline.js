/* HDR frame: 4x multisampled scene, contact shading from depth, restrained
   bloom, then exposure, ACES film curve and dithering in one last pass. */
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
const LEVELS = 5;

export function createPipeline(renderer, { samples = 4, ao = true } = {}) {
  const type = THREE.HalfFloatType, opts = { type, depthBuffer: false };
  const main = new THREE.WebGLRenderTarget(4, 4, { type, samples });
  main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
  const aoT = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), mips = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, opts));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
  const v = (x) => ({ value: x }), px = v(new THREE.Vector2());

  const aoMat = pass(`varying vec2 vUv; uniform sampler2D depth; uniform mat4 inv; uniform vec2 px; uniform float proj;
    vec3 at(vec2 u){ u=(floor(u/px+.25)+.5)*px; vec4 p=inv*vec4(vec3(u,texture2D(depth,u).r)*2.-1.,1.); return p.xyz/p.w; }
    void main(){ float z=texture2D(depth,vUv).r; if(z>=.99999){ gl_FragColor=vec4(1.); return; }
      vec3 p=at(vUv); float far=-p.z; if(far>46.){ gl_FragColor=vec4(1.); return; }
      vec3 r=at(vUv+vec2(px.x,0.))-p,l=p-at(vUv-vec2(px.x,0.)),t=at(vUv+vec2(0.,px.y))-p,b=p-at(vUv-vec2(0.,px.y));
      vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
      float rad=.55+far*.012, rs=min(.12,rad*proj/far), a=6.2831*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), o=0.;
      for(int i=0;i<12;i++){ float k=(float(i)+.6)/12.; float an=a+float(i)*2.39996; vec2 u=vUv+vec2(cos(an)*px.x/px.y,sin(an))*rs*k; vec3 d=at(u)-p; float dd=dot(d,d); o+=max(0.,dot(d,n)-.008-far*.0016)/(dd+.02)*smoothstep(rad*rad,0.,dd); }
      o=1.-clamp(o*rad*.42/2.4,0.,1.); gl_FragColor=vec4(mix(1.,o*o,smoothstep(46.,20.,far)),0.,0.,1.); }`,
  { depth: v(main.depthTexture), inv: v(new THREE.Matrix4()), px, proj: v(1) });

  const down = pass(`varying vec2 vUv; uniform sampler2D map; uniform vec2 px; uniform float first;
    vec3 s(vec2 o){ vec3 c=min(texture2D(map,vUv+o*px).rgb,vec3(60.)); if(first>.5){ float b=max(c.r,max(c.g,c.b)); c*=max(0.,b-1.15)/max(b,1e-3); c/=1.+max(c.r,max(c.g,c.b))*.06; } return c; }
    void main(){ vec3 c=s(vec2(0))*.25+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625; gl_FragColor=vec4(c,1.); }`,
  { map: v(null), px, first: v(0) });
  const upMat = pass(`varying vec2 vUv; uniform sampler2D map; uniform vec2 px;
    void main(){ vec3 c=texture2D(map,vUv).rgb*4.; c+=(texture2D(map,vUv+px*vec2(1,0)).rgb+texture2D(map,vUv-px*vec2(1,0)).rgb+texture2D(map,vUv+px*vec2(0,1)).rgb+texture2D(map,vUv-px*vec2(0,1)).rgb)*2.;
      c+=texture2D(map,vUv+px).rgb+texture2D(map,vUv-px).rgb+texture2D(map,vUv+px*vec2(1,-1)).rgb+texture2D(map,vUv-px*vec2(1,-1)).rgb; gl_FragColor=vec4(c/16.,1.); }`,
  { map: v(null), px }, { blending: THREE.AdditiveBlending, transparent: true });
  const last = pass(`varying vec2 vUv; uniform sampler2D map,bloom,ao,depth; uniform vec2 px,aopx; uniform float useAo,strength,sharp,aspect;
    float lin(float z){ return 1./max(1e-6,1.0001-z); }
    void main(){ vec3 c=texture2D(map,vUv).rgb;
      if(sharp>0.){ vec3 a=texture2D(map,vUv+vec2(px.x,0.)).rgb,b=texture2D(map,vUv-vec2(px.x,0.)).rgb,d=texture2D(map,vUv+vec2(0.,px.y)).rgb,e=texture2D(map,vUv-vec2(0.,px.y)).rgb; vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e))); c=clamp(c+(c*4.-a-b-d-e)*sharp,lo,hi); }
      if(useAo>.5){ float z=lin(texture2D(depth,vUv).r),s=0.,w=0.; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 u=vUv+(vec2(x,y)-.5)*aopx; float k=1./(1e-3+abs(lin(texture2D(depth,u).r)-z)/z*40.+.02); s+=texture2D(ao,u).r*k; w+=k; } float o=s/w; float lum=dot(c,vec3(.2126,.7152,.0722)); c*=mix(o,1.,smoothstep(.7,2.2,lum)); }
      c+=texture2D(bloom,vUv).rgb*strength;
      vec2 q=(vUv-.5)*vec2(aspect,1.); c*=1.-.16*smoothstep(.35,1.15,length(q));
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.; }`,
  { map: v(main.texture), bloom: v(mips[0].texture), ao: v(aoT.texture), depth: v(main.depthTexture), px, aopx: v(new THREE.Vector2()), useAo: v(1), strength: v(0.1), sharp: v(0.06), aspect: v(1) }, { toneMapped: true });

  const run = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(quad, cam); };
  const state = { ao };
  return {
    main, state,
    setSize(w, h) { w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); main.setSize(w, h); aoT.setSize(w >> 1, h >> 1); mips.forEach((m, i) => m.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); },
    setSamples(n) { if (main.samples !== n) { main.samples = n; main.dispose(); } },
    render(scene, camera) {
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      const auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      if (state.ao) { const u = aoMat.uniforms; u.inv.value.copy(camera.projectionMatrixInverse); u.proj.value = camera.projectionMatrix.elements[5] * 0.5; px.value.set(1 / main.width, 1 / main.height); run(aoMat, aoT); }
      let src = main;
      for (let i = 0; i < LEVELS; i++) { down.uniforms.map.value = src.texture; down.uniforms.first.value = i === 0 ? 1 : 0; px.value.set(1 / src.width, 1 / src.height); run(down, mips[i]); src = mips[i]; }
      renderer.autoClear = false;
      for (let i = LEVELS - 1; i > 0; i--) { upMat.uniforms.map.value = mips[i].texture; px.value.set(1 / mips[i].width, 1 / mips[i].height); run(upMat, mips[i - 1]); }
      renderer.autoClear = auto;
      px.value.set(1 / main.width, 1 / main.height); last.uniforms.aopx.value.set(1 / aoT.width, 1 / aoT.height); last.uniforms.useAo.value = state.ao ? 1 : 0; last.uniforms.aspect.value = main.width / main.height;
      run(last, null); renderer.shadowMap.autoUpdate = sh;
    },
    dispose() { main.depthTexture.dispose(); [main, aoT, ...mips].forEach((t) => t.dispose()); [aoMat, down, upMat, last].forEach((m) => m.dispose()); quad.geometry.dispose(); },
  };
}

/* Wet-road mirror: the scene seen from below the local road plane. */
export function createMirror(renderer, U) {
  const target = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType, samples: 2 }), cam = new THREE.PerspectiveCamera();
  const P = new THREE.Plane(), pt = new THREE.Vector3(), view = new THREE.Vector3(), n = new THREE.Vector3(), look = new THREE.Vector3(), t = new THREE.Vector3(), clip = new THREE.Vector4(), q = new THREE.Vector4(), rot = new THREE.Matrix4();
  U.uMirror.value = target.texture;
  return {
    target,
    setSize(w, h) { target.setSize(Math.max(2, w >> 1), Math.max(2, h >> 1)); },
    render(scene, camera, point, normal, hidden) {
      pt.copy(point); n.copy(normal); const eye = t.setFromMatrixPosition(camera.matrixWorld).clone();
      if (eye.clone().sub(pt).dot(n) < 0.05) { U.uMirrorOn.value = 0; return; }
      const flip = (a) => a.sub(pt).reflect(n).add(pt);
      rot.extractRotation(camera.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(eye);
      view.copy(eye); flip(view); const to = flip(look.clone());
      cam.position.copy(view); cam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n); cam.lookAt(to); cam.near = camera.near; cam.far = 900; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
      U.uMirrorM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      // tilt the near plane onto the road, so nothing under it is drawn
      P.setFromNormalAndCoplanarPoint(n, pt.clone().addScaledVector(n, -0.02)).applyMatrix4(cam.matrixWorldInverse); clip.set(P.normal.x, P.normal.y, P.normal.z, P.constant); const e = cam.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      const was = hidden.map((o) => o.visible), sh = renderer.shadowMap.autoUpdate; hidden.forEach((o) => { o.visible = false; }); renderer.shadowMap.autoUpdate = false; U.uMirrorOn.value = 0;
      renderer.setRenderTarget(target); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.shadowMap.autoUpdate = sh; hidden.forEach((o, i) => { o.visible = was[i]; }); U.uMirrorOn.value = 1;
    },
    dispose() { target.dispose(); },
  };
}

/* Sun shadows for the whole circuit, drawn once whenever the sun moves. */
export function bakeSun(renderer, scene, U, dir, hidden, size = 4096) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3200), C = new THREE.Vector3(-35, 10, 350);
  cam.position.copy(C).addScaledVector(dir, 1600); cam.lookAt(C); cam.updateMatrixWorld(); const b = new THREE.Box3(), p = new THREE.Vector3();
  for (const x of [-830, 760]) for (const z of [-110, 800]) for (const y of [-5, 45]) b.expandByPoint(p.set(x, y, z).applyMatrix4(cam.matrixWorldInverse));
  Object.assign(cam, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: Math.max(1, -b.max.z - 400), far: -b.min.z + 200 }); cam.updateProjectionMatrix();
  U.uFar.value?.dispose?.(); U.uFar.owner?.dispose?.();
  const rt = new THREE.WebGLRenderTarget(size, size); rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  const was = hidden.map((o) => o.visible), au = renderer.shadowMap.autoUpdate; hidden.forEach((o) => { o.visible = false; }); U.uFarOn.value = 0; U.uFar.value = null;
  const bg = scene.fog; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); scene.fog = bg; renderer.shadowMap.autoUpdate = au; hidden.forEach((o, i) => { o.visible = was[i]; });
  U.uFar.value = rt.depthTexture; U.uFar.owner = rt; U.uFarM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uFarOn.value = 1; U.uFarTexel.value = 1 / size;
}
