import { RepeatWrapping, ShaderMaterial, Texture } from "three";
import clouds from "../../assets/journey/clouds.webp";
import { loadEarthSurface } from "../../data/earthSurface";

export type Plate = HTMLImageElement | ImageBitmap;

// Decode and orient off the render path. Passing a plain <img> for every layer
// forces several synchronous conversions during the first WebGL frame.
async function bitmap(img: HTMLImageElement): Promise<Plate> {
  if (typeof createImageBitmap !== "function") return img;
  const limit = innerWidth <= 760 ? 1536 : 2304;
  return createImageBitmap(img, {
    imageOrientation: "flipY", premultiplyAlpha: "none",
    ...(img.naturalWidth > limit && {
      resizeWidth: limit, resizeHeight: Math.round(limit * img.naturalHeight / img.naturalWidth),
    }),
  }).catch(() => img);
}

export function photograph(url: string) {
  let pending: Promise<Plate> | undefined;
  return () => {
    if (!pending) {
      const img = new Image();
      img.decoding = "async";
      img.fetchPriority = "low";
      img.src = url;
      pending = img.decode().then(() => bitmap(img)).catch(error => {
        pending = undefined;
        throw error;
      });
    }
    return pending;
  };
}

const cloudField = photograph(clouds);
let world: Promise<Plate> | undefined;
export async function loadAtlas() {
  world ??= loadEarthSurface().then(bitmap).catch(error => {
    world = undefined;
    throw error;
  });
  const [surface, weather] = await Promise.all([world, cloudField()]);
  return { surface, weather };
}
export type Atlas = Awaited<ReturnType<typeof loadAtlas>>;

export function texture(image: Plate, wrap = false) {
  const map = new Texture(image);
  map.flipY = image instanceof HTMLImageElement;
  if (wrap) map.wrapS = RepeatWrapping;
  map.needsUpdate = true;
  return map;
}

// One daylight model for the last frames of flight and the draggable sphere.
// Texture and output are in display space; geography is east-positive.
export const daylight = `
  uniform sampler2D surface, weather;
  vec3 earthLight(vec2 ll, vec3 n) {
    vec2 uv = ll / vec2(360.,180.) + .5;
    vec2 dx=dFdx(uv), dy=dFdy(uv);
    dx.x-=round(dx.x); dy.x-=round(dy.x);
    vec3 ground=textureGrad(surface,uv,dx,dy).rgb;
    float ocean=smoothstep(.005,.071,ground.b-ground.r)*smoothstep(.0,.045,ground.b-ground.g);
    vec3 sun=normalize(vec3(-.59,.52,.72));
    float diffuse=dot(n,sun);
    float noon=smoothstep(-.33,.8,diffuse);
    float edge=1.-max(.0,n.z);
    vec3 land=ground*vec3(.942,.99,.96)+vec3(.014,.025,.024);
    vec3 sea=vec3(.026,.103,.134)+ground.b*vec3(.09,.37,.37);
    float spec=max(0., dot(n,normalize(sun+vec3(0.,0.,1.))));
    sea+=vec3(.66,.69,.64)*(.52*pow(spec,64.)+.15*pow(spec,9.));
    vec3 color=mix(land,sea,ocean)*(.30+.82*noon);
    vec2 cloudUV=uv+vec2(.0,-.003);
    float w=textureGrad(weather,cloudUV,dx,dy).r;
    float shade=textureGrad(weather,cloudUV+vec2(.001,-.0014),dx,dy).r;
    color*=1.-.28*shade;
    color=mix(color,vec3(1.,.992,.973)*(.24+.79*noon),w*.84);
    color+=vec3(.08,.20,.27)*(.14+.84*pow(edge,2.3))*(.5+.5*noon);
    color=mix(color,vec3(.57,.82,.91),pow(edge,5.)*(.22+.76*noon));
    return color;
  }
`;

export function orbitalMaterial(atlas: Atlas) {
  const surface = texture(atlas.surface, true);
  const weather = texture(atlas.weather, true);
  const material = new ShaderMaterial({
    uniforms: { surface: {value:surface}, weather: {value:weather} },
    vertexShader: `
      varying vec3 globe, facing;
      void main() {
        // globe.gl rotates its texture mesh -90° around Y. Sample in the same
        // world space as the geographic hit surfaces, not raw mesh space.
        globe = mat3(modelMatrix) * position;
        facing = normalMatrix * normal;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: daylight + `
      varying vec3 globe, facing;
      void main(){
        vec3 q=normalize(globe);
        vec2 ll=degrees(vec2(atan(q.x,q.z),asin(clamp(q.y,-1.,1.))));
        gl_FragColor=vec4(earthLight(ll,normalize(facing)),1.);
      }
    `,
  });
  material.addEventListener("dispose", () => { surface.dispose(); weather.dispose(); });
  return material;
}
