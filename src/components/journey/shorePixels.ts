import { CanvasTexture, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { smooth } from "./regionalProjection";
import { roll, sun } from "./sunrise";

// A small colour table for the instant the photograph turns into squares.
// The full-resolution photo stays in the <img>, never in a GPU globe texture.
export function createShorePixels(photo: HTMLImageElement) {
  const swatch = document.createElement("canvas");
  swatch.width = 360;
  swatch.height = Math.round(swatch.width * photo.naturalHeight / photo.naturalWidth);
  const ctx = swatch.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, swatch.width, swatch.height);
  const texture = new CanvasTexture(swatch);
  const cos = Math.cos(roll), sin = Math.sin(roll);
  const uniforms = {
    shore: { value: texture },
    viewport: { value: new Vector2() },
    anchor: { value: new Vector2() },
    frame: { value: new Vector2() },
    light: { value: new Vector2(sun.x, 1 - sun.y) },
    tilt: { value: new Vector2(cos, sin) },
    pitch: { value: 0 },
    dissolve: { value: 0 },
  };
  const mesh = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec2 locationUV;
      void main() {
        locationUV = uv;
        gl_Position = vec4(position.xy, 0., 1.);
      }
    `,
    fragmentShader: `
      uniform sampler2D shore;
      uniform vec2 viewport, anchor, frame, light, tilt;
      uniform float dissolve, pitch;
      varying vec2 locationUV;
      void main() {
        // The central sample is the sun, not a seam between four pixels.
        vec2 cell = (locationUV * viewport - anchor) / pitch + .5;
        float shift = .5 * mod(floor(cell.y), 2.);
        cell.x += shift;
        vec2 id = floor(cell);
        vec2 center = (id - vec2(shift, 0.)) * pitch;
        // Undo the CSS roll for sampling; leave the dot grid level.
        vec2 uv = mat2(tilt, -tilt.y, tilt.x) * center / frame + light;
        vec3 rgb = texture2D(shore, clamp(uv, 0., 1.)).rgb;
        // The outside goes first; neighbouring samples depart independently.
        float rank = fract(52.982 * fract(dot(id, vec2(.06711, .00584))));
        float dist = length(2. * center / viewport);
        float loss = smoothstep(.12, 1., dissolve + smoothstep(0., .4, dissolve) * (.41 * dist + .35 * (rank - .5)));
        // Keep the sunlight a beat longer and feather the receding edges.
        float halo = 1. - smoothstep(.012, .19, length(center) / (pitch * 108.));
        loss *= 1. - halo * smoothstep(.55, .94, rgb.r) * smoothstep(.34, .84, rgb.g);
        vec2 inset = min(uv, 1. - uv);
        float margin = smoothstep(-.002, .065, min(inset.x, inset.y));
        loss = mix(loss, 1., (1. - margin) * smoothstep(.12, .43, dissolve));
        float edge = max(abs(fract(cell.x) - .5), abs(fract(cell.y) - .5));
        float halfSize = .5 - .17 * smoothstep(0., .45, dissolve) - .33 * loss;
        float aa = min(.26, .55 / pitch);
        float fill = 1. - smoothstep(halfSize-aa, halfSize+aa, edge);
        gl_FragColor = vec4(rgb, fill * (1. - loss) * (1. - smoothstep(.78, 1., dissolve)));
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const aspect = photo.naturalWidth / photo.naturalHeight;
  const offset = new Vector2();
  let height = 0;
  function measure() {
    // Measure the overscan only on resize, before CSS rotation and zoom.
    // object-position aligns the sun to sun.x even on narrow windows.
    const width = photo.clientWidth;
    height = Math.max(photo.clientHeight, width / aspect);
    const dx = (sun.x - .5) * width, dy = (sun.y - .5) * height;
    offset.set(cos * dx - sin * dy, sin * dx + cos * dy);
  }
  function paint(t: number, w: number, h: number, x: number, y: number, scale: number) {
    mesh.visible = t < 2.22;
    if (!mesh.visible) return;
    uniforms.frame.value.set(height * aspect * scale, height * scale);
    // Base dot size on the visible window rather than the hidden portrait sky.
    uniforms.pitch.value = Math.max(h, w / 1.5) * scale / 108;
    uniforms.viewport.value.set(w, h);
    uniforms.anchor.value.set(x, h - y);
    uniforms.dissolve.value = smooth(1.14, 2.22, t);
  }
  function dispose() {
    mesh.geometry.dispose();
    mesh.material.dispose();
    texture.dispose();
  }
  return { mesh, measure, offset, paint, dispose };
}
