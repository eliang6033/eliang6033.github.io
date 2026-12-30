// The same drawing is printed twice. A wipe takes the single-ink impression
// off the top when the reader answers, leaving the colour plate underneath.
function ChickenRice() {
  return <>
    <ellipse cx="78" cy="78" rx="59" ry="9" fill="#346958" />
    <ellipse cx="77" cy="67" rx="58" ry="20" fill="#436978" />
    <ellipse cx="77" cy="64" rx="59" ry="19" fill="#ffedc8" />
    <ellipse cx="77" cy="64" rx="53" ry="16" fill="none" stroke="#295566" strokeWidth="1.6" />
    <path fill="#ce9d56" d="M47 57Q50 32 70 34T92 57Q78 65 47 57Z" />
    <path fill="#ffefd3" d="M47 55Q48 27 70 30Q86 31 90 56Q70 63 47 55" />
    <path d="M58 41l2-2m6 3 3-1m9-3 1 2m-4 7 2 1m-23 0 1-1m7 5h3m2-17 2 1" stroke="#d2ac6f" strokeWidth="1.8" strokeLinecap="round" />
    {[0, 1, 2, 3].map(i => <g key={i} transform={`translate(${83 + i*9} ${55 - i*1.4}) rotate(23)`}>
      <path d="M0 0Q4-6 10 2L13 13Q9 20 1 16Z" fill="#d4954c" stroke="#af6736" />
      <path d="M1 1Q6-2 9 4L10 14Q6 16 1 14Z" fill="#fff0c9" />
      <path d="M0 2Q4-4 10 4L9-2Q2-8 0-2Z" fill="#ecac42" />
    </g>)}
    {[0,1,2].map(i => <ellipse key={i} cx={45+i*10} cy={64+i*2} rx="8" ry="5" fill="#c5ce80" stroke="#527349" strokeWidth="2"/>)}
    <path d="M81 51l24-8m-19 7 5-6 15 3M24 82l105 6M29 86l102 6" stroke="#773e25" strokeWidth="2" fill="none" strokeLinecap="round" />
    <ellipse cx="118" cy="44" rx="12" ry="6" fill="#f9e7bd" /><ellipse cx="118" cy="44" rx="9" ry="3.6" fill="#b5371e" />
  </>;
}

function Tea() {
  return <>
    <ellipse cx="81" cy="80" rx="60" ry="8" fill="#376854" />
    <path d="M83 50Q109 39 98 58Q94 64 84 64M32 48Q31 73 52 76H67Q84 73 87 48" stroke="#f5e4bc" strokeWidth="5" fill="#f5e4bc" />
    <path d="M87 47Q105 43 99 56T83 62" stroke="#f5e4bc" strokeWidth="4.5" fill="none" />
    <ellipse cx="60" cy="48" rx="29.5" ry="8" fill="#ffedcc" />
    <ellipse cx="60" cy="48" rx="25" ry="5.6" fill="#8a4016" />
    <ellipse cx="60" cy="49" rx="21" ry="4" fill="#d58e30" />
    <path d="M32 54Q59 64 87 54M39 68Q59 77 80 68" stroke="#0a5c54" strokeWidth="2.6" fill="none" />
    <path d="M55 65Q60 59 65 65Q60 71 55 65M49 65Q41 61 41 59Q49 59 49 65M71 65Q79 61 79 59Q71 59 71 65" fill="#0a5c54" />
    <path d="M55 39Q60 34 54 28T55 16M65 40Q70 35 65 31T65 22" stroke="#f9ead1" strokeWidth="2" fill="none" strokeLinecap="round" />
    <ellipse cx="108" cy="78" rx="27" ry="7" fill="#feeccc" />
    {[0,1].map(i => <g key={i} transform={`translate(${94+18*i} ${61+5*i})`}>
      <path d="M-6 10Q-7-5 6-5T20 9V12Q9 18-6 12Z" fill="#c87522" />
      <path d="M-6 8Q-7-6 6-6T20 7Q4 12-6 8Z" fill="#efaf47" />
      <path d="M-2 1Q5-6 9-3M6 4Q11-1 13 0" stroke="#ffdf8d" strokeWidth="2" fill="none"/>
    </g>)}
  </>;
}

export function HainanStamp({ index }: { index: number }) {
  const id = `hainan-plate-${index}`;
  return <svg className="island-stamp" viewBox="0 0 160 116" aria-hidden="true">
    <defs>
      <mask id="postage-perforations">
        <rect width="160" height="116" fill="white" stroke="black" strokeDasharray="0 8" strokeWidth="4" strokeLinecap="round" />
      </mask>
      <g id={id}>
        <rect width="160" height="116" fill="#fff9e9" />
        <rect x="8" y="8" width="144" height="100" fill={["#efc870","#e5a970","#7baca0"][index]} />
        <circle cx="85" cy="51" r="37" fill="#fff0c0" opacity=".68" />
        <path d="M8 69Q42 56 82 67T152 60V102H8Z" fill="#77966b" />
        <path d="M8 73Q45 67 74 72T152 70V99H8Z" fill="#427f74" />
        {index === 0 && <>
          <path d="M15 77h34m-25 4h32m51-4h23m-28 5h40m-28 4h10" stroke="#eee8bf" />
          <use href="#island-coconuts" transform="translate(35 -8) scale(.56)" />
          <path d="M18 92Q32 79 61 70L45 79Q63 74 95 76Q69 77 36 91M83 93Q109 76 137 68Q125 76 106 84L145 80Q123 89 83 93" fill="#234f38" />
        </>}
        {index === 1 && <ChickenRice />}
        {index === 2 && <Tea />}
        <path d="M8 90H152V108H8Z" fill="#1b5546" />
        <text x="82" y="103" textAnchor="middle" letterSpacing="4.4" fill="#fff2d3" fontFamily="Georgia, serif" fontSize="12">HAINAN</text>
        <path d="M9 9H151V107H9Z" fill="none" stroke="#24584b" strokeWidth="2" />
      </g>
    </defs>
    <g mask="url(#postage-perforations)">
      <use href={`#${id}`} />
      <use className="uninked" href={`#${id}`} filter="url(#palm-ink)" />
    </g>
  </svg>;
}
