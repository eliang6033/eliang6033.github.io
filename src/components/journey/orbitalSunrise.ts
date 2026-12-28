import { Mesh, RingGeometry, ShaderMaterial, type Vector4 } from "three";
import type { GlobeMethods } from "react-globe.gl";

function sky(radius: number, sun: Vector4) {
  // Screen-facing annulus, sized from the same planet and projected through
  // the same camera. The thin atmosphere overlaps the outermost land samples.
  const air = new Mesh(new RingGeometry(.78, 1.155, 224), new ShaderMaterial({
    uniforms: { sun: { value: sun }, radius: { value: radius } },
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform float radius;
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * (modelViewMatrix[3] + vec4(p * radius, 0., 0.));
      }
    `,
    fragmentShader: `
      varying vec2 p;
      uniform vec4 sun;
      void main() {
        float r = length(p);
        vec2 heading = p / r;
        float height = r - 1.;
        float outside = max(height, 0.);
        float inside = max(-height, 0.);
        float face = smoothstep(-.18,.96,dot(heading,vec2(-.707,.707)));

        // A cool, stationary limb. A much shorter, warmer crescent rises
        // through it. The inner lip is sharper than the scattered light above.
        float air = face * exp(-inside * 65.) *
          (.30 * exp(-outside * 132.) + .11 * exp(-outside * 29.));
        vec2 offset = heading - sun.xy;
        float arc = dot(offset,offset);
        float grazing = outside + inside * 1.8;
        float haze = .28 * exp(-5.4*arc - 20.*outside - 13.*inside);
        float gold = .64 * exp(-25.*arc - 39.*grazing);
        float pearl = 1.18 * exp(-86.*arc - 91.*grazing);
        float edge = .53 * exp(-13.*arc - 396.*abs(height));

        float beam = (gold + pearl + edge + haze) * sun.z;
        float total = air + beam;
        vec3 light = mix(vec3(1.,.65,.31), vec3(1.,.98,.88),
                         smoothstep(.15,1.36,beam));
        vec3 color = mix(vec3(.48,.83,.79),light,beam/max(total,.0001));
        float falloff = smoothstep(.78,.86,r) * (1.-smoothstep(1.10,1.154,r));
        gl_FragColor = vec4(color, (1.-exp(-total)) * sun.w * falloff);
      }
    `,
  }));
  air.frustumCulled = false;
  air.renderOrder = 2;
  air.raycast = () => {};
  return air;
}

function smooth(value: number) {
  const t = Math.min(1,Math.max(0,value));
  return t*t*(3-2*t);
}

// Share one lighting vector across ocean, pixels and atmosphere. xy is the
// horizon bearing, z is the passing light and w blends with the Hainan shot.
// Only advance on frames that the globe was already going to render.
export function orbitalSunrise(globe: GlobeMethods, surface: ShaderMaterial, sun: Vector4) {
  const scene = globe.scene(), controls = globe.controls();
  const air = sky(globe.getGlobeRadius(), sun);
  scene.add(air);
  const previousDraw = surface.onBeforeRender;
  let active = false, dragging = false;
  const grab = () => { dragging = true; };
  const release = () => { dragging = false; };
  controls.addEventListener("start", grab);
  controls.addEventListener("end", release);
  let previous = 0, seconds = 0, fade = 0;

  surface.onBeforeRender = () => {
    const now = performance.now();
    const dt = Math.min(.06, (now - previous) / 1000);
    previous = now;
    if (active && !dragging) seconds = (seconds + dt) % 13;
    fade = Math.min(1,Math.max(0,fade + dt * (active ? .72 : -1.7)));
    if (!fade) {
      sun.w = 0;
      return;
    }

    // One uninterrupted eastward pass, never a pendulum. The bearing
    // resets only after the glancing light has dissolved into the sky.
    const phase = seconds / 13;
    const angle = 3.02 - 1.73 * phase;
    const dawn = smooth(seconds / 2.15) * smooth((13 - seconds) / 3.55);
    sun.set(Math.cos(angle), Math.sin(angle), dawn, smooth(fade));
  };

  return {
    setActive(value: boolean) { active = value; },
    dispose() {
      controls.removeEventListener("start", grab);
      controls.removeEventListener("end", release);
      surface.onBeforeRender = previousDraw;
      sun.w = 0;
      scene.remove(air);
      air.geometry.dispose();
      air.material.dispose();
    },
  };
}
