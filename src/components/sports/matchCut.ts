// A single print moves between the projector and the reading layout.
// Animate the window and the image separately, never stretch the photograph.
export function matchCut(dialog: HTMLDialogElement, trigger: HTMLElement, back: boolean, done: () => void) {
  const room = trigger.closest(".sport-gallery")!;
  const screen = room.querySelector<HTMLElement>(".projection")!;
  const frame = screen.querySelector<HTMLImageElement>('[data-showing=true] img');
  const photo = dialog.querySelector<HTMLImageElement>(".hobby-print img");
  const same = frame && photo && frame.naturalWidth && frame.src === photo.src;
  const effects: Animation[] = [];
  const time = back ? 660 : 940;
  const ease = "cubic-bezier(.37,0,.18,1)";
  function animate(el: Element, frames: Keyframe[], easing = "linear") {
    effects.push(el.animate(frames, {
      duration: time, direction: back ? "reverse" : "normal", fill: "both", easing,
    }));
  }
  dialog.dataset.matching = "";
  animate(dialog, [
    { backgroundColor:"transparent" }, { backgroundColor:"transparent", offset:.11 },
    { backgroundColor:"#fafaf7", offset:.75 }, { backgroundColor:"#fafaf7" },
  ]);
  animate(screen, [{opacity:1},{opacity:0, offset:same ? .045 : .45},{opacity:0}]);
  for (const el of dialog.querySelectorAll(".hobby-copy, .hobby-bar, figcaption")) {
    animate(el, [
      { opacity:0, transform:"translateY(12px)" },
      { opacity:0, transform:"translateY(12px)", offset:.43, easing:"ease-out" },
      { opacity:1, transform:"translateY(0)" },
    ]);
  }

  let mask: HTMLDivElement | undefined;
  if (same) {
    const start = screen.getBoundingClientRect();
    const print = frame.getBoundingClientRect();
    const box = photo.parentElement!.getBoundingClientRect();
    const ratio = frame.naturalWidth / frame.naturalHeight;
    const crop = photo.parentElement!.dataset.crop;
    const aspect = crop === "square" ? 1 : crop === "wide" ? 4/3 : ratio;
    const width = Math.min(box.width, box.height * aspect), height = width / aspect;
    const x = box.left+(box.width-width)/2, y = box.top+(box.height-height)/2;
    const fullWidth = Math.max(width,height*ratio), fullHeight = fullWidth/ratio;
    const imageY = y + (height-fullHeight)*(crop === "wide" ? .16 : .52);
    const imageX = x + (width-fullWidth)/2;
    mask = document.createElement("div");
    mask.ariaHidden = "true";
    mask.className = "projection-mask";
    const moving = new Image();
    moving.src = frame.src;
    moving.style.width = frame.naturalWidth + "px";
    mask.append(moving);
    dialog.append(mask);
    const inset = (l:number,t:number,w:number,h:number) =>
      "inset("+t+"px "+(innerWidth-l-w)+"px "+(innerHeight-t-h)+"px "+l+"px)";
    const place = (l:number,t:number,w:number) =>
      "translate3d("+l+"px,"+t+"px,0) scale("+w/frame.naturalWidth+")";
    animate(mask, [
      {clipPath:inset(start.left,start.top,start.width,start.height)},
      {clipPath:inset(x,y,width,height)},
    ],ease);
    animate(moving, [
      {transform:place(print.left,print.top,print.width)},
      {transform:place(imageX,imageY,fullWidth)},
    ],ease);
    animate(photo,[{opacity:0},{opacity:0,offset:.92},{opacity:1}]);
    animate(mask,[{opacity:1},{opacity:1,offset:.94},{opacity:0}]);
  } else if (photo) {
    // Direct taps need not wait for a projector frame to load.
    animate(photo, [
      {opacity:0,transform:"scale(1.055)"}, {opacity:0,offset:.2},
      {opacity:1,transform:"scale(1)"},
    ],ease);
  }
  function clear() {
    for (const effect of effects) effect.cancel();
    mask?.remove();
    delete dialog.dataset.matching;
  }
  effects[0].onfinish = () => { clear(); done(); };
  return clear;
}
