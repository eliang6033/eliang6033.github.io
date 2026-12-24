import { smooth } from "./pixelGrid";

export const sunriseAxis = { x: -.76604444, y: .64278761 };
const dawnStart = 6.99, dawnEnd = 8.26;
const firstZ = -.89, lastZ = .65;

// At z = 0 the terminator crosses the centre of the visible disc. Drive
// the dissolve with that same light, even when the film clock is retimed.
export function earthPixelProgress(seconds: number) {
  const dawn = smooth((seconds - dawnStart) / (dawnEnd - dawnStart));
  const z = firstZ + (lastZ - firstZ) * dawn;
  return Math.max(0, z / lastZ);
}

// Both render passes use the film clock, including during pause / replay.
// The projector and the planet share one colour temperature and direction.
export const firstLight = `
uniform float runningTime;
const vec3 lampGold=vec3(1.,.594,.245);
const vec3 lampCore=vec3(1.,.912,.698);
const vec2 sunriseAxis=vec2(${sunriseAxis.x},${sunriseAxis.y});
float acrossBridge(){
  return smoothstep(5.43,7.08,runningTime);
}
float sunElevation(){
  return smoothstep(${dawnStart},${dawnEnd},runningTime);
}
vec3 sunVector(float dawn){
  return normalize(mix(vec3(sunriseAxis,${firstZ}),vec3(-.69,.48,${lastZ}),dawn));
}
float lightPass(){
  return smoothstep(2.34,4.83,runningTime)*(1.-smoothstep(7.60,8.22,runningTime));
}
float falloff(float v){return exp(-v*v);}
`;
