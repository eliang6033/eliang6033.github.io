// Paint once per size, not per frame. A fixed seed keeps the same clouds
// and stars in place when the album closes or the viewport changes.
function sequence(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const grain = Float32Array.from({ length: 128 * 128 }, sequence(103));
const sample = (x: number, y: number) => grain[(x & 127) + ((y & 127) << 7)];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y);
  const fx = smooth(x - i), fy = smooth(y - j);
  return lerp(
    lerp(sample(i, j), sample(i + 1, j), fx),
    lerp(sample(i, j + 1), sample(i + 1, j + 1), fx), fy);
}

// An oblique band broken up by an uneven lane of dark dust. This small
// exposure map also controls the density of the much finer points of light.
function milkyWay(w: number, h: number) {
  const mist = document.createElement("canvas");
  mist.width = w;
  mist.height = h;
  const ctx = mist.getContext("2d");
  if (!ctx) return;
  const pixels = ctx.createImageData(w, h);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const x = i / w, y = j / h;
      const distance = y - .76 + .53 * x;
      const d = distance + .12 * (noise(x * 6, y * 8) - .5) + .04 * (noise(x * 21, y * 24) - .5);
      const bank = Math.exp(-58 * d * d) * (1 - .83 * Math.exp(-1200 * d * d));
      let cloud = 0;
      for (let f = 1; f <= 32; f *= 2) {
        cloud += (noise(x * 11 * f, y * 9 * f) - .5) / Math.sqrt(f);
      }
      // Let the band trail off before the directory, and compensate for
      // the vignette at the opposite edge of the frame.
      const feather = smooth(Math.min(1, (1 - x) * 7));
      const light = bank * Math.max(0, .64 + cloud) ** 2 * feather * (1 + .65 * (1 - x) ** 3);
      const p = 4 * (i + j * w);
      pixels.data[p] = 156 + 40 * light;
      pixels.data[p + 1] = 202 + 10 * light;
      pixels.data[p + 2] = 214 - 22 * light;
      pixels.data[p + 3] = Math.min(39, 30 * light);
    }
  }
  ctx.putImageData(pixels, 0, 0);
  return { mist, density: (x: number, y: number) =>
    pixels.data[4 * (Math.floor(y * h) * w + Math.floor(x * w)) + 3] / 43 };
}

// Use the same exposure for every screen size, including resize drags.
const exposure = milkyWay(384, 256);

export function printSky(far: HTMLCanvasElement, middle: HTMLCanvasElement, w: number, h: number) {
  const distance = far.getContext("2d"), cluster = middle.getContext("2d");
  if (!distance || !cluster || !exposure) return;
  const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(2000000 / (w * h)));
  for (const ctx of [distance, cluster]) {
    ctx.canvas.width = Math.round(w * ratio);
    ctx.canvas.height = Math.round(h * ratio);
    ctx.scale(ratio, ratio);
  }
  const { mist, density } = exposure;
  distance.drawImage(mist, 0, 0, w, h);
  const random = sequence(1987);
  const colors = ["#d6ebef", "#e3f1ed", "#fbedd1", "#aac9ef"];
  const count = Math.min(23000, w * h / 48);
  for (let i = 0; i < count; i++) {
    const x = random(), y = random(), size = random(), intensity = random();
    const color = colors[Math.floor(random() * colors.length)];
    const light = density(x, y);
    const edge = Math.min(1, (1 - x) * 8, y * 5, (1 - y) * 4);
    if (random() > (.061 + light * 1.85) * edge) continue;
    const bright = size > .90;
    const ctx = bright ? cluster : distance;
    const diameter = bright ? 1 + .9 * intensity ** 4 : .46 + size * .64;
    ctx.fillStyle = color;
    ctx.globalAlpha = (bright ? .27 + .6 * intensity : .15 + .5 * intensity) * edge;
    ctx.fillRect(x * w, y * h, diameter, diameter);
  }
}
