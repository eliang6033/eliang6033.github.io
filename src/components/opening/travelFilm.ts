import { filmCarrier } from "./filmCarrier";
import { cameraStartMs } from "./filmPosition";

export const filmShader = filmCarrier + `
const float pullStart = ${(cameraStartMs/1000).toFixed(2)};
uniform vec4 filmTrack;  // projected optical centre, normalised radius, magnification
uniform vec2 coating;

// The same developed image stays in view the whole time. The lens can
// obscure its edges, but cannot recrop or stretch one exposure on its own.
vec4 filmInGlass(vec2 uv,vec4 body) {
  vec2 delta=uv-filmTrack.xy;
  vec2 q=delta*vec2(aspect,1.)/filmTrack.z;
  float radius=length(q);
  float reveal=coating.x;
  if(radius>=1. || coating.y>=1.) return body;
  vec2 local=delta/filmTrack.w;
  vec2 filmUV=local+.5;
  float edge=max(abs(local.x),abs(local.y));
  vec3 printColor=develop(clamp(filmUV,-.06,1.06));
  // First the bevel and moving reflections, then the ring and the iris.
  // The print and its light travel with the glass across the bridge.
  float boundary=1.-smoothstep(.74,.974,radius);
  float edgeMask=1.-smoothstep(.406,.535,edge);
  float ink=mix(1.,boundary*edgeMask,reveal);
  vec3 tint=mix(vec3(1.),vec3(.78,.987,.941),reveal);
  vec3 emulsion=printColor*tint*(1.-.38*reveal*radius*radius);
  vec2 light=q-vec2(-.37,.48);
  emulsion+=vec3(1.,.91,.69)*.18*exp(-19.*dot(light,light))*reveal;
  float amount=ink*(1.-.21*reveal)*(1.-coating.y);
  return vec4(mix(body.rgb,emulsion,amount)+body.rgb*(.29*reveal*amount),1.);
}
`;
