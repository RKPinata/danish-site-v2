"use client";

import { useMemo } from "react";
import { glowMaterial, NOISE_GLSL, space } from "./uniforms";

const DISTANCE = 120;
/** Half the billboard, in sun radii: how far the glare can reach. */
const REACH = 11;
const RADIUS = 9.6;

const vertexShader = /* glsl */ `
uniform float uWarp;
uniform float uThrust;
varying vec2 vPos;
void main(){
  vPos=position.xy;
  // Flying into it: the sun swells until its light fills the window
  float grow=1.+uThrust*.18+uWarp*uWarp*uWarp*uWarp*1.5;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position.xy*grow,position.z,1.);
}`;

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform float uWarp;
uniform float uThrust;
uniform float uSun;
varying vec2 vPos;
${NOISE_GLSL}
void main(){
  float r=length(vPos);
  float edge=1.-smoothstep(${(REACH * 0.35).toFixed(2)},${REACH.toFixed(1)},r);
  if(edge<=0.||uSun<=.001) discard;
  vec2 dir=vPos/max(r,.0001);
  float beyond=max(r-1.,0.);
  vec3 color=vec3(0.);

  // Surface: slow convection cells on a turning sphere, cooler towards the rim
  if(r<1.02){
    float z=sqrt(max(0.,1.-r*r));
    vec3 n=vec3(vPos,z);
    float turn=uTime*.025;
    n.xz=mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*n.xz;
    float flow=fbm(n*2.4+uTime*.03);
    float cells=fbm(n*4.6+flow*1.6-uTime*.05);
    float grain=snoise(n*24.+flow*3.+uTime*.12);
    float heat=.5+cells*.62+grain*.07+flow*.3;
    vec3 surface=mix(vec3(.92,.4,.14),vec3(1.,.74,.48),smoothstep(.1,.44,heat));
    surface=mix(surface,vec3(1.3,1.17,1.),smoothstep(.36,.76,heat));
    surface*=mix(vec3(.95,.5,.3),vec3(1.),smoothstep(0.,.62,z));
    color+=surface*(1.-smoothstep(.985,1.015,r));
  }

  // Corona: filaments streaming outwards
  float stream=fbm(vec3(dir*2.1,r*.55-uTime*.07));
  float hair=snoise(vec3(dir*8.,r*.9-uTime*.1));
  float corona=exp(-beyond*2.3)*(.72+.75*stream+.22*hair)*smoothstep(.9,1.02,r);
  color+=max(corona,0.)*mix(vec3(1.2,.86,.6),vec3(1.05,.16,.08),smoothstep(0.,.9,beyond));

  // Rays: soft spokes that drift and breathe
  float spokes=pow(max(.5+.5*snoise(vec3(dir*3.2,uTime*.045)),0.),3.)+.45*pow(max(.5+.5*snoise(vec3(dir*9.,uTime*.06+4.)),0.),4.);
  color+=spokes*exp(-beyond*.72)*smoothstep(.95,1.5,r)*vec3(.5,.085,.05)*(.5+uThrust*.5);

  // Glare: wide soft halo, warm inside and deep red at its edge
  float outside=smoothstep(.8,1.05,r);
  // Hue follows brightness, so the glow falls from white to red without turning brown
  float halo=exp(-beyond*1.5)*.58+exp(-beyond*.4)*.1;
  color+=halo*mix(vec3(1.,.075,.055),vec3(1.,.72,.52),smoothstep(.1,.66,halo))*outside;

  // Lens streak across the canopy glass
  float streak=exp(-abs(vPos.y)*(11.-5.*uThrust))*exp(-abs(vPos.x)*.34)*smoothstep(.7,1.6,r);
  color+=streak*vec3(.95,.2,.12)*(.5+uThrust*.7);

  color*=edge*uSun*(1.+uThrust*.25+uWarp*.9);
  gl_FragColor=vec4(color,1.);
  #include <colorspace_fragment>
}`;

export function Sun() {
  const material = useMemo(() => glowMaterial({ uniforms: space, vertexShader, fragmentShader }), []);
  return (
    <mesh position-z={-DISTANCE} scale={RADIUS} material={material} renderOrder={2} frustumCulled={false}>
      <planeGeometry args={[REACH * 2, REACH * 2]} />
    </mesh>
  );
}
