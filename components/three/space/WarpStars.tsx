"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { glowMaterial, seededRandom, space } from "./uniforms";

const COUNT = 1500;
const DEPTH = 170;
/** Kept clear around the flight path so no star flies through the cabin. */
const INNER_RADIUS = 3.6;
const OUTER_RADIUS = 62;

/**
 * Each star is a soft capsule from its head to its tail, drawn in screen space.
 * At rest head and tail meet and it is a round dot. Under warp the tail trails behind.
 */
const vertexShader = /* glsl */ `
uniform float uTravel;
uniform float uStretch;
uniform float uWarp;
uniform float uThrust;
uniform float uStarDim;
uniform vec2 uResolution;
uniform float uPixelRatio;
attribute vec3 aStar; // x, y, start depth 0..1
attribute vec3 aCalm;
attribute vec3 aHot;
attribute vec2 aVary;
varying vec2 vSegment;
varying float vLength;
varying vec3 vColor;
void main(){
  float z=mod(aStar.z*${DEPTH.toFixed(1)}+uTravel*(.75+.5*aVary.y),${DEPTH.toFixed(1)})-${DEPTH.toFixed(1)};
  vec4 head=modelViewMatrix*vec4(aStar.xy,z,1.);
  vec4 tail=modelViewMatrix*vec4(aStar.xy,z-uStretch*(.5+aVary.x),1.);
  const float NEAR=-.4;
  if(tail.z>NEAR){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(head.z>NEAR) head=mix(tail,head,(NEAR-tail.z)/(head.z-tail.z));

  vec4 clipHead=projectionMatrix*head;
  vec4 clipTail=projectionMatrix*tail;
  vec2 halfSize=uResolution*.5;
  vec2 a=clipHead.xy/clipHead.w*halfSize;
  vec2 b=clipTail.xy/clipTail.w*halfSize;
  vec2 along=b-a;
  float len=length(along);
  along=len>.01?along/len:vec2(1.,0.);
  vec2 across=vec2(-along.y,along.x);

  // True size in pixels. Below one pixel it dims instead of shrinking, so it never flickers.
  float focal=projectionMatrix[1][1]*halfSize.y;
  float size=(.022+.05*aVary.x*aVary.x)*(1.+uWarp*.7)*focal/-head.z;
  float width=clamp(size,.7*uPixelRatio,mix(1.5,3.2,smoothstep(0.,.3,uWarp))*uPixelRatio);
  float light=min(1.,size/width*1.5);

  float t=position.y;
  float reach=width*2.4;
  vec2 pixel=mix(a,b,t)+along*(t*2.-1.)*reach+across*position.x*reach;
  float depth=mix(clipHead.z/clipHead.w,clipTail.z/clipTail.w,t);
  gl_Position=vec4(pixel/halfSize,depth,1.);
  vSegment=vec2(t*len+(t*2.-1.)*reach,position.x*reach)/width;
  vLength=len/width;

  float fade=smoothstep(-${DEPTH.toFixed(1)},-${(DEPTH * 0.72).toFixed(1)},z)*(1.-smoothstep(-5.,-.5,z));
  vColor=mix(aCalm,aHot*1.9,smoothstep(.1,.7,uWarp))*light*fade*uStarDim*(1.+uThrust*.5);
}`;

const fragmentShader = /* glsl */ `
varying vec2 vSegment;
varying float vLength;
varying vec3 vColor;
void main(){
  float s=clamp(vSegment.x,0.,vLength);
  float d=length(vSegment-vec2(s,0.));
  float trail=mix(1.,pow(max(1.-s/max(vLength,.001),0.),1.4),clamp(vLength*.15,0.,1.));
  gl_FragColor=vec4(vColor*exp(-d*d*1.5)*trail,1.);
  #include <colorspace_fragment>
}`;

function buildWarpStars() {
  const random = seededRandom(23);
  const star = new Float32Array(COUNT * 3);
  const calm = new Float32Array(COUNT * 3);
  const hot = new Float32Array(COUNT * 3);
  const vary = new Float32Array(COUNT * 2);

  for (let i = 0; i < COUNT; i++) {
    const angle = random() * Math.PI * 2;
    const radius = INNER_RADIUS + (OUTER_RADIUS - INNER_RADIUS) * random() ** 0.8;
    star.set([Math.cos(angle) * radius, Math.sin(angle) * radius, random()], i * 3);

    const light = 0.5 + random() * 0.5;
    calm.set([light, light * 0.9, light * 0.86], i * 3);
    const hue = random();
    const warpColor = hue > 0.62 ? [1, 0.92, 0.86] : hue > 0.3 ? [1, 0.13, 0.08] : [1, 0.42, 0.14];
    hot.set(warpColor.map((c) => c * (0.5 + light * 0.6)), i * 3);
    vary.set([random(), random()], i * 2);
  }

  const geometry = new THREE.InstancedBufferGeometry();
  geometry.instanceCount = COUNT;
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute("aStar", new THREE.InstancedBufferAttribute(star, 3));
  geometry.setAttribute("aCalm", new THREE.InstancedBufferAttribute(calm, 3));
  geometry.setAttribute("aHot", new THREE.InstancedBufferAttribute(hot, 3));
  geometry.setAttribute("aVary", new THREE.InstancedBufferAttribute(vary, 2));
  return geometry;
}

export function WarpStars() {
  const geometry = useMemo(() => buildWarpStars(), []);
  const material = useMemo(
    () => glowMaterial({ uniforms: space, vertexShader, fragmentShader, side: THREE.DoubleSide }),
    []
  );
  return <mesh geometry={geometry} material={material} renderOrder={4} frustumCulled={false} />;
}
