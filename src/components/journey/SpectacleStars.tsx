import type { CSSProperties } from "react";

// The opening robot's right rim (opening/spectacles.ts), translated 155
// drawing units from the bridge and flipped into the sky's SVG axes.
const rim = "M34 -65 C49 -92 91 -112 150 -113 S246 -104 290 -91 " +
  "C295 -89 296 -86 296 -80 C296 -76 296 -72 294 -70 C283 -66 280 -57 277 -38 " +
  "C272 2 263 69 238 95 C222 111 195 114 153 114 C112 114 84 111 71 93 " +
  "C52 69 44 6 36 -46 C35 -52 31 -60 34 -65Z";
const brow = "M55 -22 C56 -75 92 -94 149 -96 C216 -99 257 -82 257 -23";

// Landmarks along one continuous exposure. The light reaches each star
// at its distance around the frame, rather than flashing them all at once.
const points = [
  [34,-65,0], [80,-102,.076], [150,-113,.164], [223,-107,.255], [290,-91,.34],
  [277,-38,.417], [266,23,.495], [238,95,.592], [153,114,.702],
  [71,93,.811], [48,34,.891], [36,-46,.977],
];

export function SpectacleStars() {
  return (
    <>
      <svg className="sky-spectacles" viewBox="-325 -150 650 300" aria-hidden="true">
        <defs>
          <radialGradient id="spectacle-glint">
            <stop stopColor="currentColor" stopOpacity=".72" />
            <stop offset=".26" stopColor="currentColor" stopOpacity=".2" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="spectacle-emerald" x2=".18" y2="1">
            <stop stopColor="#90e9d8" stopOpacity=".17" />
            <stop offset=".72" stopColor="#6cd2bb" stopOpacity=".02" />
            <stop offset="1" stopColor="#c7f8ea" stopOpacity=".1" />
          </linearGradient>
          <g id="spectacle-spark">
            <circle r="21" fill="url(#spectacle-glint)" />
            <path d="M0 -13 Q.9 -.9 11 0 Q.9 .9 0 13 Q-.9 .9 -11 0 Q-.9 -.9 0 -13" fill="currentColor" />
            <circle r="2.25" fill="#fffdf0" />
          </g>
        </defs>
        {[-1, 1].map(side => (
          <g key={side} transform={`scale(${side} 1)`}>
            <path className="spectacle-glass" d={rim} fill="url(#spectacle-emerald)" />
            <g className="spectacle-wire" fill="none" strokeLinecap="round">
              <path className="spectacle-bridge" pathLength="1" d="M0 -82 C30 -82 31 -81 34 -65" />
              <path className="spectacle-rim" pathLength="1" d={rim} />
              <path className="spectacle-brow" pathLength="1" d={brow} />
              <path className="spectacle-tracer" pathLength="1" d={rim} />
            </g>
            {points.map(([x, y, distance], i) => {
              const large = i % 3 === (side === 1 ? 1 : 0);
              const style = {
                "--arrival": `${.84 + distance * 1.65}s`,
                "--drift": `translate(${Math.sin(i * 37 + side) * 92}px,${Math.cos(i * 13 - side) * 74}px)`,
              } as CSSProperties;
              return <g key={i} transform={`translate(${x} ${y})`} style={style}>
                <g className="spectacle-dust">
                  <circle r={large ? 2.1 : 1.6} fill="#effffe" />
                  <g transform={large ? undefined : "scale(.58)"}>
                    <use className="spectacle-light" href="#spectacle-spark" />
                  </g>
                </g>
              </g>;
            })}
            <g className="spectacle-studs">
              <use href="#spectacle-spark" transform="translate(264 -80) scale(.77)" />
              <use href="#spectacle-spark" transform="translate(280 -78) scale(.68)" />
            </g>
          </g>
        ))}
      </svg>
      <p className="sky-caption">Seen these <em>before?</em></p>
    </>
  );
}
