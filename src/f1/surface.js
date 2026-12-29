/* Shared shading for every material: procedural variation, wet weather, long
   range sun shadows, leaf translucency and sunlit haze, patched into three's
   own PBR shaders so the lighting stays physically based. */
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 },
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uHaze: { value: new THREE.Color('#ffe2b8') }, uHazeAmount: { value: 0.5 },
  uFar: { value: null }, uFarM: { value: new THREE.Matrix4() }, uFarOn: { value: 0 }, uFarTexel: { value: 1 / 4096 },
  uMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uMirrorOn: { value: 0 },
};

const COMMON = `
varying vec3 vW;
uniform float uTime, uWet, uRain, uHazeAmount, uFarOn, uFarTexel, uMirrorOn;
uniform vec3 uSun, uHaze; uniform sampler2D uFar, uMirror; uniform mat4 uFarM, uMirrorM;
float hs(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ return ns(p)*.55+ns(p*2.13+3.1)*.28+ns(p*4.31+7.7)*.17; }
float farTap(vec2 uv,float z){ return step(z,texture2D(uFar,uv).r); }
float farSun(vec3 w,vec3 n){ if(uFarOn<.5) return 1.; vec4 q=uFarM*vec4(w+n*.45+uSun*.3,1.); vec3 c=q.xyz*.5+.5; if(any(lessThan(c.xy,vec2(0)))||any(greaterThan(c.xy,vec2(1)))) return 1.;
  vec2 g=c.xy/uFarTexel-.5, f=fract(g), b=(floor(g)+.5)*uFarTexel; float s=0.;
  float a0=farTap(b,c.z),a1=farTap(b+vec2(uFarTexel,0),c.z),a2=farTap(b+vec2(0,uFarTexel),c.z),a3=farTap(b+vec2(uFarTexel),c.z);
  return mix(mix(a0,a1,f.x),mix(a2,a3,f.x),f.y); }
vec2 ripple(vec2 p){ vec2 r=vec2(0); for(int k=0;k<2;k++){ vec2 q=p*(3.2+float(k)*1.7)+float(k)*17.3,i=floor(q); float h=hs(i),t=fract(uTime*(1.1+h*.5)+h*7.); vec2 c=fract(q)-.5-(vec2(hs(i+3.1),hs(i+9.7))-.5)*.4; float d=length(c); r+=c/(d+1e-4)*sin((d-t*.5)*42.)*smoothstep(.09,0.,abs(d-t*.5))*(1.-t); } return r; }
`;

/* kind: 'road' | 'soil' | 'leaf' | 'hard' | 'car' */
export function enhance(mat, kind = 'hard', { macro = 0, porous = 0.35 } = {}) {
  const drops = kind === 'paint'; if (drops) kind = 'car';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 w4=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w4=instanceMatrix*w4;
        #endif
        vW=(modelMatrix*w4).xyz; }`);
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}`);
    const wetTop = kind === 'car' ? '' : `float up=${kind === 'leaf' ? '0.' : 'smoothstep(.3,.85,normalize(cross(dFdx(vW),dFdy(vW))).y*sign(1.))'}; up=max(up,${kind === 'road' || kind === 'soil' ? '1.' : '0.'});`;
    if (drops) f = f.replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
      if(uWet>.3){ vec2 q=vMapUv*vec2(330.,165.),i=floor(q); float h=hs(i); vec2 c=fract(q)-.5-(vec2(h,hs(i+5.))-.5)*.5; vec2 gx=dFdx(q),gy=dFdy(q); float sq=abs(gx.x*gy.y-gx.y*gy.x)/(dot(gx,gx)+dot(gy,gy)+1e-9); float m=step(.45,h)*smoothstep(.16,.34,sq)*smoothstep(.3*h,.02,length(c))*smoothstep(9.,2.,length(vViewPosition))*uWet; clearcoatNormal=normalize(clearcoatNormal+vec3(c*m*3.2,0.)); }`);
    if (macro) f = f.replace('#include <map_fragment>', `#include <map_fragment>
      { float m=fb(vW.xz*.11)*.6+fb(vW.xz*.021+9.)*.4; diffuseColor.rgb*=1.+(m-.5)*${(macro * 2).toFixed(3)}; }`);
    if (kind !== 'car') {
      f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${wetTop}
        float pool=0.;
        ${kind === 'road' ? 'pool=smoothstep(.52,.7,fb(vW.xz*vec2(.13,.13)+4.)*.75+ns(vW.xz*.9)*.25)*uWet;' : ''}
        float wetness=uWet*up;
        diffuseColor.rgb*=mix(1.,${(1 - porous).toFixed(2)},wetness*(1.-pool*.25));
        roughnessFactor=mix(roughnessFactor,${kind === 'road' ? 'mix(.34,.05,pool)' : kind === 'soil' ? 'roughnessFactor*.72' : 'min(roughnessFactor,.28)'},wetness);`);
      if (kind === 'road') f = f.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=normalize(mix(normal,nonPerturbedNormal,clamp(pool+uWet*.45,0.,1.)));
        if(uRain>.01){ float near=smoothstep(45.,6.,length(vViewPosition)); if(near>0.){ vec2 rp=ripple(vW.xz)*uRain*near*(.06+pool*.16); normal=normalize(normal+(viewMatrix*vec4(rp.x,0.,rp.y,0.)).xyz); } }`);
    }
    // a card seen edge-on is only a dark sliver, so let it dissolve
    if (kind === 'leaf') f = f.replace('#include <alphatest_fragment>', '{ vec3 fn=normalize(cross(dFdx(vW),dFdy(vW))); diffuseColor.a*=smoothstep(.06,.34,abs(dot(fn,normalize(cameraPosition-vW)))); }\n#include <alphatest_fragment>');
    if (kind === 'leaf') f = f.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
    f = f.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      { vec3 wn=inverseTransformDirection(nonPerturbedNormal,viewMatrix); float sh=farSun(vW,wn); ${kind === 'leaf' ? 'sh=mix(.62,1.,sh);' : ''}
        reflectedLight.directDiffuse*=sh; reflectedLight.directSpecular*=sh;
        #ifdef USE_CLEARCOAT
          clearcoatSpecularDirect*=sh;
        #endif
        ${kind === 'leaf' ? `// light passing through thin leaves, strongest looking towards the sun
        vec3 vd=normalize(cameraPosition-vW); float through=pow(clamp(dot(-vd,uSun),0.,1.),3.)*.85+.16;
        #if NUM_DIR_LIGHTS > 0
          reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.15,.45)*directionalLights[0].color*through*.22*sh;
        #endif` : ''}
        ${kind === 'road' ? `if(uMirrorOn>.5&&uWet>.02){ vec4 q=uMirrorM*vec4(vW,1.); vec2 dn=(viewMatrix*vec4(wn,0.)).xy-normal.xy; vec2 muv=q.xy/q.w+dn*vec2(.22,.5);
          vec3 vd=normalize(cameraPosition-vW); float fr=.03+.97*pow(1.-clamp(dot(vd,wn),0.,1.),5.); float film=mix(.32,1.,pool)*uWet;
          float e=mix(.012,.0015,pool); vec3 m=texture2D(uMirror,muv).rgb*.4+(texture2D(uMirror,muv+vec2(0.,e)).rgb+texture2D(uMirror,muv-vec2(0.,e)).rgb+texture2D(uMirror,muv+vec2(0.,e*2.2)).rgb)*.2;
          reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,m*fr,film); }` : ''}
      }`);
    // distance haze that glows towards the sun and settles into low ground
    f = f.replace('#include <fog_fragment>', `
      #ifdef USE_FOG
        { vec3 ray=vW-cameraPosition; float d=length(ray); float low=exp(-max(0.,vW.y-6.)*.011); float a=1.-exp(-pow(d*fogDensity,1.35)*mix(.62,1.12,low));
          float g=pow(clamp(dot(ray/max(d,.01),uSun),0.,1.),6.); gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,uHaze,g*uHazeAmount),a); }
      #endif`);
    s.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `f1-${drops}-${kind}-${macro}-${porous}`;
  return mat;
}
