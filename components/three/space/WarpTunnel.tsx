"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { flight } from "@/lib/flight";
import { glowMaterial, NOISE_GLSL, space } from "./uniforms";

const RADIUS = 7.5;
const LENGTH = 240;

const vertexShader = /* glsl */ `
varying vec3 vWall;
void main(){
  vWall=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const fragmentShader = /* glsl */ `
uniform float uTravel;
uniform float uWarp;
varying vec3 vWall;
${NOISE_GLSL}
void main(){
  // The cylinder is built along y, then laid down to point ahead
  vec2 dir=normalize(vWall.xz);
  float ahead=.5-vWall.y/${LENGTH.toFixed(1)}; // 0 at the pilot, 1 far ahead
  float flow=vWall.y*.012+uTravel*.011;
  float broad=snoise(vec3(dir*2.2,flow));
  float fine=snoise(vec3(dir*9.,flow*1.9+5.));
  float thread=snoise(vec3(dir*26.,flow*1.3+11.));
  float energy=smoothstep(-.15,1.1,broad*.55+fine*.5+thread*.35);
  vec3 color=mix(vec3(.55,.012,.016),vec3(1.3,.11,.05),smoothstep(.12,.6,energy));
  color=mix(color,vec3(2.,1.35,1.05),smoothstep(.66,1.,energy));
  float ends=smoothstep(.006,.05,ahead)*(1.-smoothstep(.3,1.,ahead));
  gl_FragColor=vec4(color*energy*ends*smoothstep(.3,.9,uWarp)*.9,1.);
  #include <colorspace_fragment>
}`;

/** Walls of light around the flight path. Only drawn while warp is running. */
export function WarpTunnel() {
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () => glowMaterial({ uniforms: space, vertexShader, fragmentShader, side: THREE.BackSide }),
    []
  );
  useFrame(() => {
    if (ref.current) ref.current.visible = flight.warp > 0.3;
  });
  return (
    <mesh ref={ref} visible={false} rotation-x={Math.PI / 2} position-z={-LENGTH / 2} material={material} renderOrder={3} frustumCulled={false}>
      <cylinderGeometry args={[RADIUS, RADIUS, LENGTH, 64, 1, true]} />
    </mesh>
  );
}
