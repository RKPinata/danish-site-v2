"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { glowMaterial, seededRandom, space } from "./uniforms";

const COUNT = 4600;
const RADIUS = 260;
/** Share of stars gathered into a tilted galactic band. */
const BAND_SHARE = 0.45;

const vertexShader = /* glsl */ `
uniform float uTime;
uniform float uWarp;
uniform float uStarDim;
uniform float uPixelRatio;
attribute vec3 aColor;
attribute vec2 aStar; // size in px, twinkle phase
varying vec3 vColor;
varying float vSize;
void main(){
  float twinkle=1.-.28*(.5+.5*sin(uTime*(.6+fract(aStar.y)*1.7)+aStar.y*6.283));
  vSize=aStar.x;
  vColor=aColor*twinkle*uStarDim*(1.-smoothstep(.15,.75,uWarp));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  // Big stars need room for their glow and spikes
  gl_PointSize=(aStar.x>2.6?aStar.x*5.:max(aStar.x*1.9,1.6))*uPixelRatio;
}`;

const fragmentShader = /* glsl */ `
varying vec3 vColor;
varying float vSize;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float d=length(p);
  float light;
  if(vSize>2.6){
    float core=exp(-d*d*90.)*2.2;
    float glow=exp(-d*7.5)*.3;
    float spikes=(exp(-abs(p.x)*34.)*exp(-abs(p.y)*4.5)+exp(-abs(p.y)*34.)*exp(-abs(p.x)*4.5))*.38;
    light=(core+glow+spikes)*(1.-smoothstep(.55,1.,d));
  }else{
    light=exp(-d*d*3.2)*(1.-smoothstep(.6,1.,d));
  }
  gl_FragColor=vec4(vColor*light,1.);
  #include <colorspace_fragment>
}`;

function buildStars() {
  const random = seededRandom(7);
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const stars = new Float32Array(COUNT * 2);
  const direction = new THREE.Vector3();
  const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0, -0.42));

  for (let i = 0; i < COUNT; i++) {
    // Only the half of the sky the pilot can see
    const yaw = (random() - 0.5) * 2.7;
    if (random() < BAND_SHARE) {
      const spread = (random() + random() + random() - 1.5) * 0.36;
      direction.set(Math.sin(yaw), spread, -Math.cos(yaw)).normalize().applyQuaternion(tilt);
    } else {
      direction.set(Math.sin(yaw), (random() - 0.5) * 2.4, -Math.cos(yaw)).normalize();
    }
    direction.multiplyScalar(RADIUS).toArray(positions, i * 3);

    // Many faint, few bright
    const rank = random();
    const size = rank > 0.994 ? 3.2 + random() * 2.2 : 0.55 + rank ** 9 * 1.7;
    const light = rank > 0.994 ? 1 : 0.1 + rank ** 5 * 0.85;
    const hue = random();
    const tint = hue > 0.93 ? [1, 0.3, 0.22] : hue > 0.72 ? [1, 0.76, 0.6] : [1, 0.94, 0.92];
    tint.forEach((c, j) => {
      colors[i * 3 + j] = c * light;
    });
    stars[i * 2] = size;
    stars[i * 2 + 1] = random() * 10;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aStar", new THREE.BufferAttribute(stars, 2));
  return geometry;
}

/** The far sky: fixed stars with a faint galactic band. They fade as warp takes over. */
export function Stars() {
  const geometry = useMemo(() => buildStars(), []);
  const material = useMemo(() => glowMaterial({ uniforms: space, vertexShader, fragmentShader }), []);
  return <points geometry={geometry} material={material} renderOrder={1} frustumCulled={false} />;
}
