// The two impressions (thumbnail and turning face) share the same ink plate.
// Keep the fronds separate from the fruit so the very tips can catch a breeze.
function Palm() {
  return (
    <g className="palm-frond">
      <path fill="#194e39" d="M-5-5Q98-1 189 63 104 10-5 3Z" />
      {Array.from({length: 19}, (_, i) => {
        const t = i / 19;
        const length = 80 - 50 * t + 6 * Math.sin(i * 2.3);
        const tilt = 4 + t * 40;
        return <g key={i} transform={`translate(${i * 9} ${t * t * 49 + 11*t - 2})`}>
          <path fill={i % 3 ? "#21553e" : "#33684a"}
            d={`M0 0Q${tilt + 4} 23 ${tilt - 2} ${length}Q${tilt - 6} 30 0 0`} />
          <path fill={i % 3 ? "#43794e" : "#588052"}
            d={`M0 0Q${tilt + 10} -6 ${tilt + 36} ${tilt - 10}Q${tilt + 9} -11 0 0`} />
        </g>;
      })}
      <path d="M0 0Q96 4 183 60" fill="none" stroke="#8b9950" strokeWidth="1.6" />
    </g>
  );
}

function RedCoconut({ open = false }: { open?: boolean }) {
  return <g>
    <path fill="url(#husk)" d="M49 4Q66 3 78 21C93 40 105 69 99 89Q91 114 50 118C24 118 3 104 2 83Q-1 50 28 14Q35 4 49 4Z" />
    <path fill="#9c2e18" opacity=".45" d="M60 10C88 54 104 104 42 117Q88 118 99 89C106 69 85 21 60 10Z" />
    <path fill="none" stroke="#7e3016" strokeWidth="1.3" opacity=".46"
      d="M49 12Q-20 87 27 111M62 13Q105 91 54 116M55 13Q24 85 53 116M68 18Q122 96 64 114" />
    <path fill="none" stroke="#ffc374" strokeWidth="1.2" opacity=".68"
      d="M48 13Q-8 81 25 107M38 17Q11 47 11 75M56 17Q34 70 46 99M32 26Q26 32 21 46M61 17Q84 66 72 89" />
    <path fill="url(#husk-hatch)" d="M6 76Q21 125 78 79Q95 53 74 22Q109 70 97 95Q82 119 45 117Q8 115 6 76Z" />
    {open ? <>
      <path fill="#ffe3a7" d="M9 46 22 20 34 8 63 5 76 12 90 39 74 51 41 54 22 51Z" />
      <path fill="#dd9954" d="M63 6 76 12 90 39 74 51 63 26Z" />
      <path fill="#efbc74" d="M24 22 42 28 41 54 22 51Z" />
      <path fill="#fff4d6" d="M24 22 35 7 62 5 76 12 64 25 42 28Z" />
      <ellipse cx="50" cy="15" rx="12" ry="5" fill="#6b3820" transform="rotate(-7 50 15)" />
      <path d="M50 16 69-32 86-37" stroke="#78401e" strokeWidth="5" fill="none" />
      <path d="M49 16 68-33 86-38" stroke="#e2a447" strokeWidth="3" fill="none" />
    </> : <path fill="#624627" d="M51 0 58 4 65 1 63 9 77 19 58 15 54 26 44 14 30 17 39 8 33 1 47 5Z" />}
  </g>;
}

function Lettering() {
  const capital = "M4 16C-3 9 5 3 16 3C26 3 39 7 49 0M26 4Q20 10 15 31C9 54-8 48 2 39M6 24Q18 19 33 20";
  return <g transform="translate(144 91) rotate(-5)" fill="none" stroke="#1a503e" strokeWidth="3.3" strokeLinecap="round" strokeLinejoin="round">
    <path d={capital} />
    <path d="M27 25C13 54 32 46 41 23C33 47 41 50 54 23L47 44C53 32 63 19 67 23C72 26 53 56 77 37" />
    <path transform="translate(89)" d={capital} />
    <path transform="translate(89)" d="M41 26C36 15 21 33 24 42C28 51 40 31 43 23C33 53 45 43 51 31C56 19 66 21 61 29M51 31C41 57 69 45 79 10C65 45 63 57 86 25C87 21 91 20 90 23C83 28 102 43 86 45C79 46 82 41 86 41Q98 44 104 36M68 25L85 23" />
    <path strokeWidth="1.8" d="M19 57Q82 47 171 55Q109 52 70 58" />
  </g>;
}

export function CoconutPostcard({ developed }: { developed: boolean }) {
  return <svg className="postcard-art" viewBox="0 0 360 200" aria-hidden="true">
    <defs>
      <radialGradient id="husk" cx=".3" cy=".32" r=".74">
        <stop stopColor="#ff9944" /><stop offset=".51" stopColor="#e54421" /><stop offset="1" stopColor="#99261b" />
      </radialGradient>
      <pattern id="husk-hatch" width="4" height="4" patternTransform="rotate(28)" patternUnits="userSpaceOnUse">
        <path stroke="#872617" opacity=".65" d="M0 0V4" strokeWidth="2" />
      </pattern>
      <clipPath id="print-frame"><path d="M10 10H350V190H10Z" /></clipPath>
      <g id="island-coconuts">
        <g transform="translate(7 78) rotate(-19 50 55) scale(.84)"><RedCoconut /></g>
        <g transform="translate(48 84) rotate(10 45 60) scale(.88)"><RedCoconut open /></g>
      </g>
      <symbol id="coconut-print" viewBox="0 0 360 200">
        <rect width="360" height="200" fill="#f9efd6" />
        <path fill="none" stroke="#bc9257" strokeWidth="1.5" d="M10 10H350V190H10Z" />
        <g clipPath="url(#print-frame)">
          <circle cx="61" cy="92" r="55" fill="#efb453" opacity=".6" />
          <path fill="#92ad90" d="M0 122Q56 97 121 130L169 161 0 199Z" />
          <path fill="#4a836c" d="M0 134Q77 144 175 181L0 190Z" />
          <path fill="#205340" d="M0 159Q95 149 185 190H0Z" />
          <Palm />
          <g transform="translate(-29 6) rotate(44) scale(.82)"><Palm /></g>
          <use href="#island-coconuts" filter={developed ? undefined : "url(#palm-ink)"} />
          <path fill="#336342" d="M-8 194Q58 159 142 173Q75 173 2 200ZM-9 191Q20 153 64 130Q45 155 0 194Z" />
          <path fill="#558250" d="M-6 200Q75 155 125 149Q65 158 22 204ZM18 196Q101 172 178 186Q80 186 39 208Z" />
          <path fill="#aec077" d="M-2 202Q38 168 94 154Q32 174 0 205Z" />
        </g>
        <g transform="translate(289 21) rotate(6 23 23)">
          <path fill="#53816b" stroke="#ede8cd" strokeWidth="4" strokeDasharray="3 3" d="M0 0H46V49H0Z" />
          <path fill="none" stroke="#f6eac7" strokeWidth="1.3" d="M5 5H41V44H5Z" />
          <circle fill="#f6d285" cx="28" cy="21" r="9" />
          <path fill="#fbf0cf" d="M10 38Q15 34 18 34Q21 27 16 18Q12 21 10 28Q9 20 15 17L8 17Q10 13 15 15L11 10Q16 10 17 15Q22 8 26 11L19 16Q27 15 27 20L18 17Q23 28 21 34Q29 34 37 38Z" />
        </g>
        <g fill="none" stroke="#2c5446" strokeWidth="1.55" opacity=".84" transform="rotate(-8 271 46)">
          <circle cx="271" cy="46" r="26" /><circle cx="271" cy="46" r="22" />
          <path d="M251 39H291M251 53H291M245 39C228 30 216 44 198 35M245 46C228 37 216 51 198 42M245 53C228 44 216 58 198 49" />
          <text x="271" y="50" textAnchor="middle" stroke="none" fill="#2c5446" fontSize="10" fontFamily="Helvetica, Arial, sans-serif" fontWeight="600">HAIKOU</text>
        </g>
        <Lettering />
        <text x="237" y="170" fontSize="15" textAnchor="middle" fontFamily="Georgia, serif" letterSpacing="5" fill="#8b502d">HAINAN</text>
        <path d="M315 175 334 156M316 156H334V174" fill="none" stroke="#315e48" strokeWidth="3.25" />
      </symbol>
      <filter id="palm-ink" colorInterpolationFilters="sRGB">
        <feColorMatrix values=".22 .71 .08 0 .04  .19 .64 .07 0 .08  .16 .52 .06 0 .12  0 0 0 1 0" />
      </filter>
    </defs>
    <use href="#coconut-print" />
  </svg>;
}
