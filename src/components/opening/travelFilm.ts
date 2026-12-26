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
  // The glass itself supplies the silhouette, even off axis, at the bevel
  // and through focus. Keep the moving print rectilinear beneath it.
  float radius=1.-texture2D(focusMap,uv).g;
  float reveal=coating.x;
  if(radius>=1. || coating.y>=1.) return body;
  vec2 local=delta/filmTrack.w;
  vec2 filmUV=local+.5;
  float edge=max(abs(local.x),abs(local.y));
  vec3 printColor=develop(clamp(filmUV,-.06,1.06),q,reveal);
  // Fall off gently inside the acetate lip, never on a circular mask.
  // The print and its light travel with the glass across the bridge.
  float boundary=1.-smoothstep(.51,.987,radius);
  float edgeMask=1.-smoothstep(.332,.499,edge);
  float ink=mix(1.-smoothstep(.94,1.,radius),boundary*edgeMask,reveal);
  vec3 tint=mix(vec3(1.),vec3(.68,.985,.922),reveal);
  vec3 emulsion=printColor*tint*(1.-.49*reveal*radius*radius);
  float amount=ink*(1.-.28*reveal)*(1.-coating.y);
  return vec4(mix(body.rgb,emulsion,amount)+body.rgb*(.29*reveal*amount),1.);
}
`;
