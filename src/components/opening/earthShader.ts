// The objective shares Journey's day map. All weather is in planet space so
// it rotates with the coasts and the same scrub position always looks alike.
export const earthShader = `
   float weatherNoise(vec2 uv) {
     vec2 i = floor(uv), f = fract(uv);
     f = f*f*(3.-2.*f);
     return mix(mix(grain(i), grain(i+vec2(1.,0.)), f.x),
                mix(grain(i+vec2(0.,1.)), grain(i+1.), f.x), f.y);
   }

   float weather(vec2 w) {
     // Broader curl of the cloud belts and smaller, irregular edges.
     // Fade high frequencies that the small reflected sphere cannot resolve.
     vec2 wind = vec2(weatherNoise(w*4.8),
                      weatherNoise(w.yx*3.9+37.2));
     vec2 q = w*vec2(6.3,12.4) + wind*2.35;
     mat2 eddy = mat2(1.84,1.45,-1.45,1.84);
     float front = .51*weatherNoise(q);
     q = eddy*q + w.yx*2.;
     front += .33*weatherNoise(q);
     q = w*vec2(42.,65.) + wind*4.;
     float footprint = length(fwidth(q)) + softness;
     front += .28*weatherNoise(q)*(1.-smoothstep(.65,1.75,footprint));
     front += .19*weatherNoise(eddy*q)*(1.-smoothstep(.26,.87,footprint));
     return smoothstep(.01,.355,front);
   }

   vec3 globe(vec2 xy) {
     vec3 normal = vec3(xy, sqrt(max(0.,1.-dot(xy,xy))));
     // Look down from 23 degrees north and orbit from west to east.
     vec3 w = normal;
     w.yz = mat2(.921,-.391,.391,.921)*w.yz;
     vec2 angles = vec2(atan(w.x,w.z)+longitude, asin(clamp(w.y,-1.,1.)));
     vec3 map = texture2D(earth,.5+angles/vec2(6.283185,3.141593),softness*4.).rgb;

     // Keep the map's terrain, snow and shallow water variation. Only the
     // ocean receives the broad, reflected streak of sunlight.
     // The terminator rolls in from the same direction as the catchlight.
     // At the sensor handoff the planet is back at its original exposure.
     float dawn=sunElevation();
     vec3 sunDirection = normalize(mix(vec3(sunriseAxis,-.89),vec3(-.69,.48,.65),dawn));
     float incidence = dot(normal,sunDirection);
     float sea = 1.-smoothstep(.06,.145,map.g);
     vec3 land = vec3(.09,.22,.16) + map*vec3(.86,.73,.63);
     land += vec3(.04,.03,.18)*smoothstep(.53,.96,map.b);
     vec3 water = vec3(.012,.166,.161) + vec3(.28,.86,.67)*map.g;
     float spec = max(0., dot(normal,normalize(sunDirection+vec3(0.,0.,1.))));
     water += vec3(1.,.88,.62)*(.48*pow(spec,85.)+.07*pow(spec,12.));
     vec3 surface = mix(land,water,sea);

     // Fade before the cartographic singularity at the top of the view.
     float cover = weather(angles)*(1.-softness)*(1.-smoothstep(.77,.92,normal.y));
     float day = sqrt(max(0.,incidence));
     float twilight = smoothstep(-.14,.16,incidence);
     vec3 lit = surface*(vec3(.066,.099,.14)+twilight*(.31+.67*day));
     // High cirrus stays in the light for a little longer at the terminator.
     vec3 clouds = mix(vec3(.06,.11,.13),vec3(1.,.99,.92)*(.42+.6*day),
                       smoothstep(-.19,.14,incidence));
     lit = mix(lit,clouds,cover*.86);

     float amber=(1.-dawn)*smoothstep(-.065,.185,incidence);
     lit*=mix(vec3(1.),vec3(1.22,.882,.62),amber);
     lit+=lampGold*.21*falloff((incidence-.102)*5.9)*(1.-dawn)*(.58+.42*cover);
     float grazing = 1.-normal.z;
     float path = grazing*grazing;
     float scatter = .075+.925*smoothstep(-.38,.53,incidence);
     vec3 air=mix(vec3(.53,.8,.75),vec3(1.,.68,.34),amber);
     lit = mix(lit,air*scatter,.044+.49*path);
     return lit + vec3(.59,.94,.89)*scatter*.49*path*path*path;
   }
`;
