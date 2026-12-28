import { CanvasTexture, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from "three";
import { smooth } from "./regionalProjection";

// A small colour table for the instant the photograph turns into squares.
// The full-resolution WebP stays in the <img>, never in a GPU globe texture.
export function createShorePixels(photo: HTMLImageElement) {
  const swatch = document.createElement("canvas");
  swatch.width = 480;
  swatch.height = Math.round(swatch.width * photo.naturalHeight / photo.naturalWidth);
  const ctx = swatch.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, swatch.width, swatch.height);
  const texture = new CanvasTexture(swatch);
  const uniforms = {
    shore: { value: texture },
    viewport: { value: new Vector2() },
    anchor: { value: new Vector2() },
    frame: { value: new Vector2() },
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
      uniform vec2 viewport, anchor, frame;
      uniform float dissolve;
      varying vec2 locationUV;
      void main() {
        // Pin the wave line to Haikou. Stagger alternate rows like the atlas.
        vec2 p = (locationUV * viewport - anchor) / frame.y;
        float pitch = 1. / 108.;
        vec2 cell = p / pitch;
        float shift = .5 * mod(floor(cell.y), 2.);
        cell.x += shift;
        vec2 id = floor(cell);
        vec2 center = (id + vec2(.5 - shift, .5)) * pitch * frame.y;
        vec2 uv = center / frame + .5;
        vec3 rgb = texture2D(shore, clamp(uv, 0., 1.)).rgb;
        // The outside goes first; neighbouring samples depart independently.
        float rank = fract(52.982 * fract(dot(id, vec2(.06711, .00584))));
        float dist = length(2. * center / viewport);
        float loss = smoothstep(.12, 1., dissolve + smoothstep(0., .4, dissolve) * (.41 * dist + .35 * (rank - .5)));
        // Preserve a few flecks of whitewater a beat longer. As the photo
        // contracts they gather at the same coastal point as the first flight.
        float foam = smoothstep(.69, .88, min(rgb.g, rgb.b)) * smoothstep(.2, .55, rank);
        float gather = smoothstep(.18, .76, dissolve);
        float crest = foam * (1. - smoothstep(.015, .33 - .27 * gather, length(p)));
        loss *= 1. - crest * (1. - smoothstep(.72, 1., dissolve));
        float edge = max(abs(fract(cell.x) - .5), abs(fract(cell.y) - .5));
        float halfSize = .5 - .17 * smoothstep(0., .45, dissolve) - .33 * loss;
        float aa = min(.26, .55 / (pitch * frame.y));
        float fill = 1. - smoothstep(halfSize-aa, halfSize+aa, edge);
        gl_FragColor = vec4(rgb, fill * (1. - loss) * (1. - smoothstep(.78, 1., dissolve)));
      }
    `,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  function paint(t: number, w: number, h: number, x: number, y: number, scale: number) {
    mesh.visible = t < 2.22;
    if (!mesh.visible) return;
    const aspect = swatch.width / swatch.height;
    const height = Math.max(h, w / aspect) * scale;
    uniforms.frame.value.set(height * aspect, height);
    uniforms.viewport.value.set(w, h);
    uniforms.anchor.value.set(x, h - y);
    uniforms.dissolve.value = smooth(1.14, 2.22, t);
  }
  function dispose() {
    mesh.geometry.dispose();
    mesh.material.dispose();
    texture.dispose();
  }
  return { mesh, paint, dispose };
}
