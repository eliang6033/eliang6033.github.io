// A small airliner seen from above. Shape the two wings separately: the
// outside wing catches light as the plane banks, the other foreshortens.
function airframe() {
  return {
    wing: new Path2D("M5 1 L-6 17 Q-6.6 18 -9 18 L-3.8 3.8 L-6 1 Z"),
    flap: new Path2D("M-6.6 17.4 L-9 18 L-3.8 3.8 L-2 3 Z"),
    engine: new Path2D("M4.3 5.8 Q5 7.1 4.3 8.4 L.2 8 L-.7 7.1 L.2 6.2 Z"),
    tail: new Path2D("M-13 1 L-18.3 6.6 L-20.5 6.6 L-18 0 Z"),
    body: new Path2D("M21 0 C21 -1.4 17.6 -2.4 14 -2.4 H-8 Q-13 -2.4 -20 0 Q-13 2.4 -8 2.4 H14 C17.6 2.4 21 1.4 21 0"),
    windows: new Path2D("M16.4 -1.35 Q19.2 0 16.4 1.35 L17.7 1.35 Q20 0 17.7 -1.35 Z"),
    fin: new Path2D("M-11 0 L-20.5 -.9 L-21 .5 Z"),
  };
}
let plane: ReturnType<typeof airframe> | undefined;

export function paintPlane(ctx: CanvasRenderingContext2D, bank: number) {
  const jet = plane ??= airframe();
  // Keep a very soft pocket of shade below the wings over bright terrain.
  const shade = ctx.createRadialGradient(0, 2, 0, 0, 2, 22);
  shade.addColorStop(0, "rgba(6, 34, 34, .55)");
  shade.addColorStop(1, "rgba(6, 34, 34, 0)");
  ctx.fillStyle = shade;
  ctx.fillRect(-22, -20, 44, 44);
  for (const side of [-1, 1]) {
    ctx.save();
    const tilt = side * bank;
    ctx.scale(1, side * (1 - .16 * Math.abs(bank) + .06 * tilt));
    ctx.fillStyle = "#cbdbd7";
    ctx.fill(jet.engine);
    ctx.fillStyle = "#fcfcf2";
    ctx.fillRect(3.2, 5.9, 1, 2.4);
    const wing = ctx.createLinearGradient(-4, 1, 2, 5);
    wing.addColorStop(0, "#91aaa6");
    wing.addColorStop(.7, tilt > 0 ? "#fffae7" : "#e4eee9");
    wing.addColorStop(1, "#fffef4");
    ctx.fillStyle = wing;
    ctx.fill(jet.wing);
    ctx.fillStyle = "#a7c0bb";
    ctx.fill(jet.flap);
    ctx.fillStyle = tilt > 0 ? "#fffbed" : "#dce9e4";
    ctx.fill(jet.tail);
    ctx.restore();
  }
  const shell = ctx.createLinearGradient(0, -2.4, 0, 2.4);
  shell.addColorStop(0, "#c2d6cf");
  shell.addColorStop(.4 + bank * .16, "#fffef4");
  shell.addColorStop(.62 + bank * .16, "#fffbed");
  shell.addColorStop(1, "#8fa9a6");
  ctx.fillStyle = shell;
  ctx.fill(jet.body);
  ctx.fillStyle = "#3c585a";
  ctx.fill(jet.windows);
  ctx.fillStyle = "#f7f6e8";
  ctx.fill(jet.fin);
}
