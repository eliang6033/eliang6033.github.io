// The rising limb, plane and pixel handoff all follow the same pausable clock.
export function flyby(seconds:number, radius:number, width:number) {
  if (seconds < 9 || seconds >= 10.97 || radius < 2) return;
  const phase = (seconds - 9) / 1.97;
  const smooth = (n:number) => {
    const t = Math.max(0,Math.min(1,n));
    return t*t*(3-2*t);
  };
  const x = -0.70 + 1.74*phase;
  const y = 0.625 - 0.90*phase - 0.18*Math.sin(phase*Math.PI);
  const approach = Math.sin(phase*Math.PI);
  const opacity = smooth(phase/.17) * smooth((1-phase)/.16);
  const span = Math.min(100,Math.max(33, radius*.374),width*.151);
  return {
    x:radius*x, y:radius*y, opacity, phase,
    heading: Math.atan2( .90+.18*Math.PI*Math.cos(phase*Math.PI),1.74),
    bank: 1.26-.50*Math.sin(phase*2.85),
    yaw: -.44 + 1.18*smooth((phase-.12)/.86),
    length: span*(.49+.57*approach) * (1-.51*smooth((phase-.63)/.37)),
  };
}
