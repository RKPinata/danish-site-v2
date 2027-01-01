import * as THREE from "three";
import { flight } from "@/lib/flight";

/** Forward speed in metres per second. */
const DRIFT_SPEED = 2.2;
const WARP_SPEED = 300;
/** Length of a fully stretched star, in metres. */
const WARP_STRETCH = 62;
/** Sky brightness once the ship is gone: behind the title, then behind the sections' text. */
const TITLE_DIM = 0.6;
const READING_DIM = 0.2;
/** Stars go further down than the clouds while reading: at text size they look like stray dots and strokes. */
const READING_STAR_DIM = 0.045;
/** Longest step, so a stalled tab does not jump. */
const MAX_STEP = 0.1;

/** One set of uniforms shared by every space material: update once, all follow. */
export const space = {
  uTime: { value: 0 },
  uTravel: { value: 0 },
  uWarp: { value: 0 },
  uThrust: { value: 0 },
  uStretch: { value: 0 },
  uDim: { value: 1 },
  uStarDim: { value: 1 },
  /** Sun presence: it is behind us once we have flown through its light. */
  uSun: { value: 1 },
  uResolution: { value: new THREE.Vector2(1, 1) },
  uPixelRatio: { value: 1 },
};

export function updateSpace(delta: number, gl: THREE.WebGLRenderer) {
  const dt = Math.min(MAX_STEP, delta);
  const { warp, thrust, ship, reading } = flight;
  space.uTime.value += dt;
  space.uTravel.value += dt * (DRIFT_SPEED + thrust * 6 + WARP_SPEED * warp * warp);
  space.uWarp.value = warp;
  space.uThrust.value = thrust;
  space.uStretch.value = 0.02 + thrust * 0.8 + WARP_STRETCH * warp ** 1.5;
  const { lerp } = THREE.MathUtils;
  const lit = Math.max(ship, Math.min(1, warp * 2) * (1 - reading));
  space.uDim.value = lerp(lerp(TITLE_DIM, READING_DIM, reading), 1, lit);
  space.uStarDim.value = lerp(lerp(TITLE_DIM, READING_STAR_DIM, reading), 1, lit);
  space.uSun.value = ship;
  gl.getDrawingBufferSize(space.uResolution.value);
  space.uPixelRatio.value = gl.getPixelRatio();
}

/** Repeatable random numbers, so the sky is the same on every visit. */
export function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Additive glow that ignores tone mapping and never hides what is behind it. */
export function glowMaterial(parameters: THREE.ShaderMaterialParameters) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    toneMapped: false,
    blending: THREE.AdditiveBlending,
    ...parameters,
  });
}

/** 3D simplex noise (Ashima Arts / Stefan Gustavson, MIT) and a layered version of it. */
export const NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-.5;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  vec3 ns=vec3(.285714285714,-.928571428571,.142857142857);
  vec4 j=p-49.*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;
  vec4 s1=floor(b1)*2.+1.;
  vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=1.79284291400159-.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);
  m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p){
  float sum=0.,amp=.5;
  for(int i=0;i<4;i++){sum+=amp*snoise(p);p=p*2.03+17.;amp*=.5;}
  return sum;
}
`;
