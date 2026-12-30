// The illustration is landscape and the reading side is taller. Turn them
// edge-on at the same height and centre so neither side has to stretch.
function flight(button: HTMLButtonElement, dialog: HTMLDialogElement) {
  const front = dialog.querySelector<HTMLElement>(".turn-print")!;
  const paper = dialog.querySelector<HTMLElement>(".hainan-paper")!;
  const from = button.getBoundingClientRect();
  const to = dialog.getBoundingClientRect();
  const dx = from.left + from.width / 2 - to.left - to.width / 2;
  const dy = from.top + from.height / 2 - to.top - to.height / 2;
  const angle = new DOMMatrixReadOnly(getComputedStyle(button).transform);
  const tilt = Math.atan2(angle.b, angle.a) * 180 / Math.PI;
  const scale = button.offsetWidth * Math.hypot(angle.a, angle.b) / to.width;
  const edge = Math.min(front.offsetHeight, to.height * .59);
  const frame = (t: number, lean: number, yaw: number, size: number) =>
    `translate3d(${dx * (1-t)}px,${dy * (1-t)}px,0) rotate(${lean}deg) perspective(1250px) rotateY(${yaw}deg) scale(${size})`;
  const timing = { duration: 900, easing: "cubic-bezier(.38,.04,.34,1)", fill: "both" } as const;
  const turn = (face: HTMLElement, start: number, mid: number, end: number, yaw: number) =>
    face.animate([
      { transform: frame(0, tilt, yaw, start) },
      { transform: frame(.42, -2.6, yaw - 90, mid), offset: .42 },
      { transform: frame(1, 0, yaw - 180, end) },
    ], timing);
  return [
    turn(front, scale, edge / front.offsetHeight, 1, 0),
    turn(paper, scale, edge / to.height, 1, 180),
  ];
}

export function turnPostcard(button: HTMLButtonElement, dialog: HTMLDialogElement) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  dialog.showModal();
  dialog.querySelector<HTMLElement>(".facts-content")!.scrollTop = 0;
  if (reduced.matches || !dialog.animate) return () => dialog.close();

  let tracks = flight(button, dialog);
  function clear() {
    tracks.forEach(track => track.cancel());
    tracks = [];
  }
  // Release the large compositor layers while reading. Remeasure on return
  // in case the viewport changed; an interrupted turn just runs backwards.
  tracks[1].onfinish = clear;
  return () => {
    if (dialog.hasAttribute("data-returning")) return;
    dialog.setAttribute("data-returning", "");
    if (!tracks.length) {
      tracks = flight(button, dialog);
      tracks.forEach(track => track.finish());
    }
    tracks[1].onfinish = () => {
      clear();
      dialog.close();
      dialog.removeAttribute("data-returning");
    };
    tracks.forEach(track => {
      track.playbackRate = -1.24;
      track.play();
    });
  };
}
