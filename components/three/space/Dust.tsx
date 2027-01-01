"use client";

import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { glowMaterial, NOISE_GLSL, space } from "./uniforms";

const DISTANCE = 280;
/** Half extents of the backdrop, as slopes from the pilot's eye. */
const SPAN = new THREE.Vector2(2.7, 1.7);

const coverVertex = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`;

const bakeFragment = /* glsl */ `
uniform vec2 uSpan;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec3 dir=normalize(vec3((vUv*2.-1.)*uSpan,-1.));
  // Same tilt as the star band, so dust and stars belong together
  float band=dir.y*.91+dir.x*.41-.05;
  vec3 p=dir*2.3+3.7;
  vec3 bend=vec3(fbm(p),fbm(p+9.1),fbm(p+21.3));
  float cloud=.5+.62*fbm(p*1.25+bend*1.5);
  float lanes=smoothstep(.02,.5,.42+.7*fbm(p*2.1+bend*2.2+40.));
  float body=exp(-band*band*7.)*.95+.12;
  float density=pow(clamp(cloud*body,0.,1.),2.5)*mix(.2,1.,lanes);
  vec3 color=density*mix(vec3(.085,.003,.008),vec3(.15,.014,.012),smoothstep(.1,.6,density));
  gl_FragColor=vec4(color,1.);
}`;

const drawVertex = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;

const drawFragment = /* glsl */ `
uniform sampler2D uDust;
uniform float uWarp;
uniform float uDim;
varying vec2 vUv;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  vec3 color=texture2D(uDust,vUv).rgb*uDim*(1.-uWarp*.85);
  // A little noise hides the steps between near-black reds
  color+=(hash(gl_FragCoord.xy)-.5)*.0012;
  gl_FragColor=vec4(max(color,0.),1.);
  #include <colorspace_fragment>
}`;

/** Layered noise is expensive per pixel, so the clouds are painted once into a texture. */
function bakeDust(gl: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(1536, 960, { type: THREE.HalfFloatType, depthBuffer: false });
  const material = new THREE.ShaderMaterial({
    uniforms: { uSpan: { value: SPAN } },
    vertexShader: coverVertex,
    fragmentShader: bakeFragment,
    depthTest: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const previous = gl.getRenderTarget();
  gl.setRenderTarget(target);
  gl.render(quad, new THREE.Camera());
  gl.setRenderTarget(previous);
  quad.geometry.dispose();
  material.dispose();
  return target;
}

export function Dust() {
  const gl = useThree((state) => state.gl);
  const target = useMemo(() => bakeDust(gl), [gl]);
  const material = useMemo(
    () =>
      glowMaterial({
        uniforms: { ...space, uDust: { value: target.texture } },
        vertexShader: drawVertex,
        fragmentShader: drawFragment,
      }),
    [target]
  );
  useEffect(() => () => target.dispose(), [target]);

  return (
    <mesh position-z={-DISTANCE} material={material} renderOrder={0} frustumCulled={false}>
      <planeGeometry args={[SPAN.x * 2 * DISTANCE, SPAN.y * 2 * DISTANCE]} />
    </mesh>
  );
}
