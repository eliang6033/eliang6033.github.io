// Both render passes use the film clock, including during pause / replay.
// The projector and the planet share one colour temperature and direction.
export const firstLight = `
uniform float runningTime;
const vec3 lampGold=vec3(1.,.594,.245);
const vec3 lampCore=vec3(1.,.912,.698);
const vec2 sunriseAxis=vec2(-.76604444,.64278761);
float acrossBridge(){
  return smoothstep(5.43,7.08,runningTime);
}
float sunElevation(){
  return smoothstep(6.99,8.26,runningTime);
}
float lightPass(){
  return smoothstep(2.34,4.83,runningTime)*(1.-smoothstep(7.60,8.22,runningTime));
}
float falloff(float v){return exp(-v*v);}
`;
