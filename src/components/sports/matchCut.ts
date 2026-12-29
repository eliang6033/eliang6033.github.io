// Keep the exposed print in view while the projection room becomes the story.
// One timing source also lets Escape run an unfinished move backwards.
export function matchCut(dialog: HTMLDialogElement, trigger: HTMLElement, back: boolean, done: () => void) {
  const room = trigger.closest<HTMLElement>(".sport-gallery")!;
  const screen = room.querySelector<HTMLElement>(".projection")!;
  const mobileDeck = room.querySelector<HTMLElement>(".pocket-console");
  const frame = screen.querySelector<HTMLImageElement>('[data-showing=true]:not([hidden]) img');
  const photo = dialog.querySelector<HTMLImageElement>(".hobby-print img");
  const same = frame && photo && frame.naturalWidth && frame.src === photo.src &&
    screen.getAttribute("aria-busy") !== "true" && room.dataset.closed !== "true";
  const effects: Animation[] = [];
  const time = same ? (mobileDeck ? (back ? 420 : 620) : (back ? 920 : 1280)) : 420;
  const ease = "cubic-bezier(.36,0,.23,1)";
  function animate(el: Element, frames: Keyframe[]) {
    const effect = el.animate(frames, {
      duration: time, direction: back ? "reverse" : "normal", fill: "both",
    });
    effects.push(effect);
    return effect;
  }

  const paper = getComputedStyle(dialog).backgroundColor;
  dialog.dataset.matching = "";
  const clock = animate(dialog, [
    { backgroundColor: "transparent" },
    { backgroundColor: "transparent", offset: same ? .25 : 0, easing: "ease-in-out" },
    { backgroundColor: paper, offset: same ? .76 : 1 },
  ]);
  for (const el of dialog.querySelectorAll(".hobby-copy, .hobby-bar, figcaption")) {
    animate(el, [
      { opacity: 0, transform: "translateY(10px)" },
      { opacity: 0, transform: "translateY(10px)", offset: same ? .56 : 0, easing: "ease-out" },
      { opacity: 1, transform: "none" },
    ]);
  }

  let mask: HTMLDivElement | undefined;
  let light: HTMLDivElement | undefined;
  if (same) {
    const start = screen.getBoundingClientRect();
    const print = frame.getBoundingClientRect();
    const box = photo.parentElement!.getBoundingClientRect();
    const ratio = frame.naturalWidth / frame.naturalHeight;
    const gate = photo.parentElement!.matches(".clip-frame");
    const aspect = gate ? box.width / box.height : photo.parentElement!.dataset.crop === "square" ? 1 : ratio;
    const width = Math.min(box.width, box.height * aspect), height = width / aspect;
    const x = box.left+(box.width-width)/2, y = box.top+(box.height-height)/2;
    const fullWidth = gate ? photo.getBoundingClientRect().width : Math.max(width, height*ratio);
    const imageY = gate ? y : y + (height-fullWidth/ratio)*.52;
    const imageX = gate ? x : x + (width-fullWidth)/2;
    const device = mobileDeck ?? room.querySelector<HTMLElement>(".booth-device")!;
    const stacked = device.getBoundingClientRect().top >= start.bottom;
    const stage = room.closest(".sport-stage")!;

    // Let the light spill from the screen, rather than fading the whole
    // room through flat grey. Keep it behind the print and the story.
    light = document.createElement("div");
    light.className = "projection-light";
    light.style.setProperty("--source", (start.left + start.width/2) + "px " + (start.top + start.height/2) + "px");
    dialog.prepend(light);
    animate(light, [
      { opacity: 0 }, { opacity: 0, offset: .12, easing: "ease-in" },
      { opacity: .72, offset: .48, easing: "ease-out" }, { opacity: 0, offset: .77 }, { opacity: 0 },
    ]);
    const mast = document.querySelector(".portfolio-root header .mast");
    if (mast) animate(mast, [{ opacity: 1 }, { opacity: 0, offset: .25 }, { opacity: 0 }]);

    // Foreground moves further than the screen. Keep the beam attached to
    // the lens and let the room fall out of focus before bringing up the page.
    animate(device, mobileDeck ? [
      { transform: "none", opacity: 1, easing: "ease-in" },
      { transform: "translateY(22px)", opacity: 0, offset: .5 },
      { opacity: 0 },
    ] : [
      { transform: "none", filter: "blur(0)", opacity: 1, easing: "cubic-bezier(.52,0,.66,1)" },
      { transform: stacked ? "translateY(14%) scale(1.08)" : "translate(-27%,4%) scale(1.23)",
        filter: "blur(5px)", opacity: 0, offset: .55 },
      { opacity: 0 },
    ]);
    for (const el of stage.querySelectorAll(".chapter--sports, .sport-invite")) {
      animate(el, [
        { opacity: 1, transform: "none", easing: "ease-in-out" },
        { opacity: 0, transform: el.matches(".sport-invite") ? "translateY(15px)" : "translateY(-22px)", offset: .32 },
        { opacity: 0 },
      ]);
    }

    mask = document.createElement("div");
    mask.ariaHidden = "true";
    mask.className = "projection-mask";
    const moving = new Image();
    moving.src = frame.src;
    moving.style.width = frame.naturalWidth + "px";
    const glass = document.createElement("span");
    glass.className = "projector-halo";
    Object.assign(glass.style, {
      left: start.left + "px", top: start.top + "px",
      width: start.width + "px", height: start.height + "px",
    });
    mask.append(moving, glass);
    dialog.append(mask);

    // Frame, glass, crop and photograph share a curve. Only the aperture
    // changes shape (4:3 on the wall, sometimes portrait on paper).
    const travel = (el: Element, from: Keyframe, to: Keyframe) =>
      animate(el, [{ ...from, easing: ease }, { ...to, offset: .88 }, to]);
    const inset = (l:number,t:number,w:number,h:number,r=0) =>
      "inset("+t+"px "+(innerWidth-l-w)+"px "+(innerHeight-t-h)+"px "+l+"px round "+r+"px)";
    const place = (l:number,t:number,w:number) =>
      "translate3d("+l+"px,"+t+"px,0) scale("+w/frame.naturalWidth+")";
    travel(mask,
      { clipPath: inset(start.left,start.top,start.width,start.height,start.width*.0124) },
      { clipPath: inset(x,y,width,height) });
    travel(moving,
      { transform: place(print.left,print.top,print.width) },
      { transform: place(imageX,imageY,fullWidth) });
    for (const layer of [screen.parentElement!, glass]) {
      travel(layer, { translate: "0px 0px", scale: "1 1" }, {
        translate: (x-start.left+(width-start.width)/2)+"px "+(y-start.top+(height-start.height)/2)+"px",
        scale: width/start.width+" "+height/start.height,
      });
      animate(layer, [
        { opacity: 1 }, { opacity: 1, offset: .16, easing: "ease-in-out" },
        { opacity: 0, offset: .58 }, { opacity: 0 },
      ]);
    }

    // Blend only at the two ends, when both photographs are aligned.
    animate(photo, [{ opacity: 0 }, { opacity: 0, offset: .82 }, { opacity: 1, offset: .89 }, { opacity: 1 }]);
    animate(mask, [
      { opacity: 0 }, { opacity: 1, offset: .12 },
      { opacity: 1, offset: .89 }, { opacity: 0 },
    ]);
    const clip = dialog.querySelector<HTMLVideoElement>('video[aria-hidden=false]');
    if (back && clip) {
      clip.pause();
      animate(clip, [{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }]);
    }
  } else if (photo) {
    // A tap during loading or a reel change must not animate the previous sport.
    animate(photo, [{ opacity: 0 }, { opacity: 1 }]);
  }

  function cancel() {
    clock.onfinish = null;
    for (const effect of effects) effect.cancel();
    light?.remove();
    mask?.remove();
    delete dialog.dataset.matching;
  }
  clock.onfinish = () => { cancel(); done(); };
  return {
    cancel,
    reverse(close: () => void) {
      clock.onfinish = () => { cancel(); close(); };
      for (const effect of effects) effect.reverse();
    },
  };
}
