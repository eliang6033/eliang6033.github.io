import { BufferAttribute, BufferGeometry, Color, Points, ShaderMaterial, Vector2, type Vector4 } from "three";
import { palettes, seaColors, type loadTravelPoints } from "../travelDots";

// The canvas preview paints in sRGB. Output the very same inks directly,
// independent of scene lights or the hemisphere facing the camera.
const ink = (hex: string) => new Color(hex).convertLinearToSRGB();

// Only the settled globe has a sun. The Hainan match cut keeps the original
// flat inks, including when the visitor scrolls back through the transition.
export function createSea(sun?: Vector4) {
  return new ShaderMaterial({
    defines: sun ? { ORBIT_LIGHT: 1 } : {},
    uniforms: { wash: { value: seaColors.map(ink) }, zoom: { value: 0 }, sun: { value: sun } },
    vertexShader: `
      varying vec3 globe;
      varying vec3 facing;
      void main() {
        globe = normalize(position);
        facing = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 wash[4];
      uniform float zoom;
      uniform vec4 sun;
      varying vec3 globe;
      varying vec3 facing;
      void main() {
        vec3 n = normalize(facing);
        // Same off-centre radial wash as the little globe, in camera space.
        vec2 p = n.xy - vec2(-.37, .47);
        vec2 drift = vec2(.45, -.55);
        float a = 1.07 * 1.07 - dot(drift, drift);
        float b = dot(p, drift) + .03 * 1.07;
        float t = (sqrt(max(0., b*b + a * (dot(p,p) - .0009))) - b) / a;
        vec3 sea = mix(wash[0], wash[1], clamp(t / .6, 0., 1.));
        sea = mix(sea, wash[2], clamp((t - .6) / .28, 0., 1.));
        sea = mix(sea, wash[3], clamp((t - .88) / .12, 0., 1.));

        // Fifteen-degree graticule, with a soft roll-off at the poles.
        vec3 q = normalize(globe);
        float level = floor(zoom);
        vec2 lines = vec2(atan(q.x,q.z), asin(clamp(q.y,-1.,1.))) * (12. / 3.14159265) * exp2(level);
        vec2 df = max(fwidth(lines), vec2(.0001));
        vec2 d = abs(fract(lines + .5) - .5) / df;
        float grid = 1. - smoothstep(0., 1., min(d.x, d.y));
        vec2 extra = abs(fract(lines * 2. + .5) - .5) / (2. * df);
        grid = max(grid, (1. - smoothstep(0., 1., min(extra.x, extra.y))) * smoothstep(0., 1., fract(zoom)));
        sea = mix(sea, vec3(213,229,203) / 255., grid * .19 * smoothstep(.04,.36,n.z));
        sea = mix(sea, vec3(205,210,182) / 255., .58 * (1. - smoothstep(.01,.085,n.z)));
        #ifdef ORBIT_LIGHT
          vec3 key = vec3(-.66,.66,.37);
          float elevation = dot(n,key);
          float day = smoothstep(-.25,.56,elevation);
          float dusk = 1. - smoothstep(-.38,.25,elevation);
          float rim = pow(clamp(1.-n.z,0.,1.), 3.);
          float glint = max(0.,dot(n,normalize(key + vec3(0.,0.,1.))));
          vec3 lit = sea * (.76 + .32*day - .14*dusk);
          lit += vec3(.025,.064,.08) * pow(glint,12.);
          lit += vec3(.20,.38,.39) * rim * day;
          float glancing = max(0., dot(n, vec3(sun.xy*.94,.34)));
          lit += vec3(.21,.135,.069) * pow(glancing,17.) * sun.z;
          sea = mix(sea,lit,sun.w);
        #endif
        gl_FragColor = vec4(sea, 1.);
      }
    `,
  });
}

// A single draw call for every sample. The transparent country meshes above
// this layer remain the interaction surface, including spaces between dots.
export type DotLayer = Pick<Awaited<ReturnType<typeof loadTravelPoints>>, "coords" | "inks">;

export function createLand(data: DotLayer, radius: number, level = 0, sun?: Vector4) {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(data.coords, 3));
  geometry.setAttribute("tier", new BufferAttribute(data.inks, 1));
  const screen = new Vector2();
  const material = new ShaderMaterial({
    defines: sun ? { ORBIT_LIGHT: 1 } : {},
    transparent: true,
    depthWrite: false,
    uniforms: {
      palette: { value: palettes.flat().map(ink) },
      pixelRadius: { value: 0 },
      pitch: { value: .0098 / 2 ** level },
      visibility: { value: 1 },
      sun: { value: sun },
    },
    vertexShader: `
      uniform vec3 palette[18];
      uniform vec4 sun;
      uniform float pixelRadius, pitch;
      attribute float tier;
      varying vec3 tint;
      varying vec2 footprint;
      void main() {
        vec3 n = normalize(normalMatrix * position);
        int shade = int(clamp(floor(1. + 4.2*n.z - .9*n.x + 1.7*n.y), 0., 5.));
        tint = palette[int(tier) * 6 + shade];
        #ifdef ORBIT_LIGHT
          // Continuous exposure rather than moving between discrete swatches.
          // Leave a little fill on the gold and ivory destinations at night.
          float incidence = dot(n,vec3(-.66,.66,.37));
          float day = smoothstep(-.28,.72,incidence);
          float fill = tier > 0. ? .84 : .65;
          float sheen = pow(max(0.,dot(n,vec3(sun.xy*.92,.392))),18.) * sun.z;
          tint *= mix(1.,mix(fill,1.04,day),sun.w);
          tint += vec3(.48,.349,.19) * sheen * sun.w * (tier > 0. ? .32 : 1.);
        #endif
        vec4 v = modelViewMatrix * vec4(position, 1.);
        vec4 clip = projectionMatrix * v;
        float side = pitch * (.4 + .64 * sqrt(max(n.z, 0.))) * (tier > 0. ? 1.13 : 1.);
        float size = side * pixelRadius * projectionMatrix[1][1] / clip.w;
        gl_PointSize = ceil(size + 1.);
        footprint = vec2(gl_PointSize, size);
        gl_Position = n.z > .025 ? clip : vec4(2., 2., 2., 1.);
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 footprint;
      uniform float visibility;
      void main() {
        // Subpixel coverage keeps the square pixels from sparkling on drags.
        vec2 d = abs(gl_PointCoord - .5) * footprint.x;
        vec2 alpha = clamp(.5 * footprint.y + .5 - d, 0., 1.);
        gl_FragColor = vec4(tint, visibility * alpha.x * alpha.y);
      }
    `,
  });
  const dots = new Points(geometry, material);
  dots.renderOrder = -1;
  dots.scale.setScalar(radius * 1.001);
  dots.raycast = () => {};
  dots.onBeforeRender = renderer => {
    material.uniforms.pixelRadius.value = renderer.getDrawingBufferSize(screen).height * radius * .5;
  };
  return dots;
}
