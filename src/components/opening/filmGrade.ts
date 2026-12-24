import { filmFrames } from "../../config/introContent";
import { filmMargin, filmStrips } from "./filmPosition";

// Trim each negative independently of its position on the responsive strips.
const trims: Record<typeof filmFrames[number]["name"], string> = {
  Paris: "roll=.029; sat+=.06;",
  Zaandam: `
    float greens=smoothstep(-.015,.052,base.g-max(base.b,base.r));
    roll=.058+.029*greens;
    sat+=.035+.33*greens;
    dye=mix(vec3(.992,1.,1.022),vec3(.911,1.111,.983),greens);`,
  Copenhagen: "sat+=.32; roll=.023; dye=vec3(1.016,1.,1.035);",
  Singapore: "sat+=.02; roll=.022;",
  Xinjiang: "roll=.012; sat+=.125; dye=vec3(.967,1.021,1.048);",
  Versailles: "sat-=.055; roll=.022;",
  Berlin: "roll=.083; dye=vec3(1.065,1.024,.997);",
  Arizona: "relight=1.; roll=.002; sat=-.004;",
  Alberta: "sat+=.06; roll=.012; dye=vec3(.98,1.015,1.055);",
  Heilongjiang: "roll=.022; dye=vec3(.962,1.01,1.057);",
  "Bryce Canyon": "roll=.019; sat-=.04;",
  Yellowstone: `
    float poolBlue=smoothstep(.018,.155,base.b-base.r);
    roll=.007;
    sat+=.045+.19*poolBlue;
    dye=mix(vec3(1.,.997,.995),vec3(.82,1.012,1.057),poolBlue);`,
  "Zaanse Schans": "roll=.034; dye=vec3(.987,1.045,1.022);",
  "Napa Valley": "roll=.012; sat+=.01;",
};

// Compile the same cuts used by printSheet once, without another GPU texture.
function stripLookup(rows: typeof filmStrips.landscape) {
  return rows.map((strip, row) => {
    let right = filmMargin;
    const cuts = strip.map(([index, weight], column) => {
      right += (1 - 2 * filmMargin) * weight / 100;
      return column === strip.length - 1 ? index : `x < ${right.toFixed(6)} ? ${index} : `;
    });
    const side = row - Math.floor((rows.length - 1) / 2);
    return `if (side == ${side}.) return ${cuts.join("")};`;
  }).join("\n");
}

export const filmGrade = `
int negativeIndex(float x, float side) {
  if (filmCount() == 3.) { ${stripLookup(filmStrips.landscape)} }
  else if (filmCount() == 4.) { ${stripLookup(filmStrips.square)} }
  else { ${stripLookup(filmStrips.portrait)} }
  return -1;
}

vec3 gradePrint(vec3 lit, vec3 base, float x, float side, float r2) {
  const vec3 luma=vec3(.2126,.7152,.0722);
  float v=dot(base,luma);
  float toe=smoothstep(.025,.23,v);
  float high=smoothstep(.45,.98,v);
  float chroma=max(max(base.r,base.g),base.b)-min(min(base.r,base.g),base.b);
  float strength=1.-smoothstep(.20,.56,chroma);
  float relight=mix(1.,1.14,step(.5,abs(side)))+.27*r2;
  float sat=.09+.10*strength;
  float roll=.015;
  vec3 dye=vec3(1.);
  int shot=negativeIndex(x,side);
  ${filmFrames.map(({name}, i) => `if (shot == ${i}) { ${trims[name]} }`).join(" else ")}

  float mid=toe*(1.-high);
  vec3 color=mix(vec3(dot(lit,luma)),lit,1.+sat*(.57+.43*strength));
  color*=mix(vec3(1.),dye,toe*(1.-.86*high))*relight;
  color+=(roll+.115*(v-.45)*strength)*mid;
  vec3 bias=mix(vec3(-.013,.007,.011),vec3(.026,.007,-.011),smoothstep(.28,.77,v));
  color=max(vec3(.004),color+bias*toe*strength);
  vec3 excess=max(vec3(0.),color-.84);
  return min(vec3(.84),color)+.159*(1.-exp(-excess/.159));
}
`;
