import type { FrameScene } from "./frameScene";

type Ctx = CanvasRenderingContext2D;
const tau = 2 * Math.PI;
const distanceStep = .155;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function ease(a: number, b: number, t: number) {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
}

function disc(c: Ctx, r: number) {
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
}

function stops(g: CanvasGradient, colors: string) {
  const list = colors.split(" ");
  list.forEach((color, i) => g.addColorStop(i / (list.length - 1), "#" + color));
  return g;
}

function engrave(c: Ctx, label: string, angle: number, radius = 363, bottom = false) {
  c.save();
  c.textAlign = "center";
  c.textBaseline = "middle";
  const dir = bottom ? -1 : 1;
  const small = radius > 400;
  c.font = small ? "bold 15px Arial, sans-serif" : "bold 24px Arial, sans-serif";
  const letters = Array.from(label, letter => ({
    letter, arc: (c.measureText(letter).width + (small ? 2 : 5)) / radius,
  }));
  c.rotate(angle - dir * letters.reduce((sum, { arc }) => sum + arc, 0) / 2);
  for (const { letter, arc } of letters) {
    c.rotate(dir * arc / 2);
    c.save();
    c.translate(0, -radius);
    if (bottom) c.rotate(Math.PI);
    c.fillStyle = "#030403";
    c.fillText(letter, 0, -1.5);
    c.fillStyle = small ? "#c9b38b" : "#f2ead6";
    c.fillText(letter, 0, 0);
    c.restore();
    c.rotate(dir * arc / 2);
  }
  c.restore();
}

// The light stays put as the engraved distance scale turns beneath it.
function barrel(c: Ctx) {
  const metal = stops(c.createConicGradient(-2.5, 0, 0),
    "e5daca 787672 262826 101211 2d302e 868783 363934 101210 3a3630 a09076 534b40 181815 0d0e0c 464843 e5daca");
  const brass = stops(c.createConicGradient(-2.5, 0, 0),
    "ffe6b3 a47b4c 483421 c3985a 43352a 6f5433 f5ca87 865d36 382a1d ffe6b3");
  const enamel = stops(c.createLinearGradient(-235, -380, 230, 410),
    "454643 252725 161716 141514 21211e 121311");
  function turn(r: number, fill: string | CanvasGradient) {
    disc(c, r);
    c.fillStyle = fill;
    c.fill();
  }
  turn(499, metal);
  turn(496, "#080908");
  turn(493, metal);
  turn(488, enamel);
  const sheen = c.createRadialGradient(-300, -345, 12, -300, -345, 236);
  sheen.addColorStop(0, "#f1e0c861");
  sheen.addColorStop(1, "#e4ddc900");
  turn(488, sheen);
  turn(457, "#050605");
  turn(454, metal);
  turn(451, enamel);
  turn(414, "#030403");
  turn(410, brass);
  turn(407, "#0b0c0b");
  turn(403, metal);
  turn(400, enamel);
  turn(393, "#060706");
  turn(388, metal);
  turn(386, enamel);
  turn(340, "#060705");
  turn(337, metal);
  turn(335, "#141513");
  for (let r = 333; r > 315; r -= 3) {
    c.globalAlpha = .24;
    turn(r, metal);
    c.globalAlpha = 1;
    turn(r - 1, "#060705");
  }
  // Fine concentric tool marks and scattered wear in the black finish.
  let seed = 173;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let r = 342; r < 491; r += 1.7) {
    disc(c, r);
    c.lineWidth = .7;
    c.strokeStyle = random() < .5 ? "#fff6de10" : "#03020148";
    c.stroke();
  }
  c.fillStyle = "#ffefcf25";
  for (let i = 0; i < 13000; i++) {
    const a = random() * tau, r = 321 + random() * 175;
    c.fillRect(Math.cos(a) * r, Math.sin(a) * r, 1.2, .8);
  }
  engrave(c, "QIFENG LIANG", 0);
  engrave(c, "THE WORLD I SEE", Math.PI, 363, true);
  for (const sign of [-1, 1]) {
    c.save();
    c.translate(363 * sign, 0);
    turn(10, "#080907");
    turn(8, metal);
    c.rotate(.9 * sign);
    c.fillStyle = "#050604";
    c.fillRect(-7, -1.5, 14, 3);
    c.restore();
  }
  c.fillStyle = "#da9b54";
  c.fillRect(-2, -407, 4, 14);
  c.globalCompositeOperation = "destination-out";
  turn(314, "#000");
}

function focusRing(c: Ctx) {
  for (let i = 0; i < 280; i++) {
    c.fillStyle = "#000000da";
    c.fillRect(-3, -493, 6, 34);
    c.fillStyle = "#fff3d744";
    c.fillRect(-3, -492, 1.4, 31);
    c.rotate(tau / 280);
  }
  const distances = ["m", "0.5", "0.6", "0.7", "0.8", "1", "1.2", "1.5", "2", "3", "5", "10", "∞"];
  // The lens serial doubles as Travel's chapter number.
  engrave(c, "50 mm   1:1.4     Nº 003", .76, 434);
  // At rest, infinity sits exactly under the brass witness mark.
  c.rotate(-distanceStep * (distances.length - 1));
  c.textAlign = "center";
  c.font = "bold 16px Arial, sans-serif";
  for (const d of distances) {
    c.fillStyle = "#dcc394";
    c.fillText(d, 0, -432);
    c.fillRect(-1, -427, 2, 9);
    c.rotate(distanceStep);
  }
}

function coating(c: Ctx) {
  disc(c, 315);
  c.clip();
  const edge = c.createRadialGradient(-12, -18, 75, 0, 0, 315);
  edge.addColorStop(0, "#11172804");
  edge.addColorStop(.45, "#05372f29");
  edge.addColorStop(.77, "#00191480");
  edge.addColorStop(.89, "#020f10be");
  edge.addColorStop(.95, "#20524775");
  edge.addColorStop(1, "#050907fe");
  c.fillStyle = edge;
  c.fill();
  // Broad, stationary reflections with no hard-edged light on the iris.
  c.rotate(-.52);
  c.scale(1, .56);
  c.fillStyle = stops(c.createRadialGradient(-28, -487, 0, -28, -487, 268),
    "d5f8e952 b9e2da2e 98c4bf10 63989900");
  c.fillRect(-315, -570, 630, 570);
  c.fillStyle = stops(c.createRadialGradient(52, 504, 0, 52, 504, 196),
    "f7ddad23 f1d3a10e c5a58200");
  c.fillRect(-315, 0, 630, 570);
  c.scale(1, 1 / .56);
  c.strokeStyle = stops(c.createLinearGradient(-192, 0, 106, 0), "cefff100 e6fff652 cefff100");
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, 296, 3.96, 5.12);
  c.stroke();
}

// The blade pivots stay fixed to the barrel. Only the opening moves.
function shutter(c: Ctx, closed: number) {
  if (closed <= 0) return;
  const count = 8, step = tau / count;
  const radius = 344 * (1 - closed);
  const tip = radius * Math.cos(step / 2), half = radius * Math.sin(step / 2);
  const pivot = .28 - step / 2;
  const bx = 357 * Math.cos(pivot), by = 357 * Math.sin(pivot);
  const mx = (tip + bx) / 2, my = (by - half) / 2 + 32 * closed;
  c.save();
  c.rotate(-Math.PI / 2);
  const surface = stops(c.createLinearGradient(26, -98, 305, 134),
    "121615 222824 393d38 2c302d 1a1c1a");
  for (let i = 0; i < count; i++) {
    c.beginPath();
    c.moveTo(tip, -half);
    c.quadraticCurveTo(mx, my, bx, by);
    c.arc(0, 0, 357, pivot, pivot + step);
    c.rotate(step);
    c.quadraticCurveTo(mx, my, tip, -half);
    c.rotate(-step);
    c.quadraticCurveTo(radius * 1.03, 0, tip, -half);
    c.closePath();
    c.fillStyle = surface;
    c.fill();
    c.strokeStyle = "#0c100f";
    c.lineWidth = 2.6;
    c.stroke();
    c.strokeStyle = "#dddac243";
    c.lineWidth = .8;
    c.stroke();
    c.rotate(step);
  }
  c.restore();
}

function takePicture({ ctx, earth, paper, wall }: FrameScene, diameter: number) {
  // Frame several prints at once. Open straight onto the visitor's actual
  // scroll position, without implying the globe selected a particular photo.
  const fit = Math.min(1, 1.06 * diameter / Math.min(paper.width, paper.height));
  return (t: number, scale: number) => {
    if (t < .51) {
      ctx.drawImage(earth, -314, -314, 628, 628);
    } else if (t > .521) {
      const mag = mix(fit, 1, ease(.608, .89, t)) / scale;
      const w = paper.width * mag, h = paper.height * mag;
      ctx.drawImage(wall, -w / 2, -h / 2, w, h);
    }
    shutter(ctx, ease(.442, .51, t) - ease(.521, .627, t));
  };
}

export function shutterLens(scene: FrameScene) {
  const { ctx, width, height, earth, cx, cy, radius, wall, paper } = scene;
  const midX = paper.x + paper.width / 2, midY = paper.y + paper.height / 2;
  const size = Math.min(width, height) * .465;
  const expose = takePicture(scene, size * 1.256);
  const res = Math.min(1.65, Math.max(.9, size * ctx.getTransform().a / 430));
  function plate(r: number, paint: (c: Ctx) => void) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.ceil(r * res) * 2;
    const c = canvas.getContext("2d")!;
    c.translate(canvas.width / 2, canvas.height / 2);
    c.scale(canvas.width / (r * 2), canvas.height / (r * 2));
    paint(c);
    return canvas;
  }
  const body = plate(500, barrel), dial = plate(500, focusRing), glass = plate(316, coating);
  return (t: number) => {
    if (t <= .075) {
      ctx.drawImage(earth, cx - radius, cy - radius, radius * 2, radius * 2);
      return;
    }
    if (t >= .9) {
      ctx.drawImage(wall, paper.x, paper.y, paper.width, paper.height);
      return;
    }
    const pull = ease(.085, .345, t), push = ease(.574, .89, t);
    const appear = ease(.075, .257, t);
    const reach = Math.hypot(width, height) / 1.14;
    const scale = mix(mix(radius / .628, size, pull), reach, push) / 500;
    const x = mix(cx, midX, pull), y = mix(cy, midY, pull);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    if (push < .8) {
      const shadow = ctx.createRadialGradient(18, 36, 451, 18, 36, 594);
      shadow.addColorStop(0, "#010302d9");
      shadow.addColorStop(1, "#01030200");
      ctx.fillStyle = shadow;
      ctx.globalAlpha = appear * (1 - ease(.4, .8, push));
      ctx.fillRect(-576, -558, 1188, 1188);
      ctx.globalAlpha = 1;
    }
    ctx.save();
    disc(ctx, 317);
    ctx.clip();
    expose(t, scale);
    ctx.globalAlpha = appear * (1 - ease(.665, .853, t));
    ctx.drawImage(glass, -316, -316, 632, 632);
    ctx.restore();
    ctx.globalAlpha = appear * (1 - ease(.83, .89, t));
    ctx.drawImage(body, -500, -500, 1000, 1000);
    ctx.rotate(2 * distanceStep * (1 - ease(.135, .433, t)));
    ctx.drawImage(dial, -500, -500, 1000, 1000);
    ctx.restore();
  };
}
