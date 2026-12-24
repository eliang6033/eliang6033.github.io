// Slot, new negative, elapsed seconds at which its gate opens.
// Keep a few frames stable through each beat. No random timers on replay.
type Exposure={cell:number;name:string;country:string;aspect:number;x:number;y:number;at:number}
export const changes:Record<number,Exposure>={
  0:{cell:0,name:"Guangzhou",country:"China",aspect:.75,x:.506,y:.32,at:3.24},
  11:{cell:5,name:"",country:"",aspect:.74915,x:.50,y:.47,at:4.60},
  6:{cell:2,name:"Louvre",country:"France",aspect:.75,x:.50,y:.40,at:3.52},
  3:{cell:3,name:"Königssee",country:"Germany",aspect:4/3,x:.5,y:.55,at:2.92},
  10:{cell:4,name:"",country:"",aspect:.75,x:.5,y:.41,at:3.95},
  9:{cell:1,name:"",country:"",aspect:.74915,x:.5,y:.50,at:4.31},
  12:{cell:6,name:"",country:"",aspect:4/3,x:.50,y:.61,at:5.06},
};
export const pullDuration=.98;

// Reels entering from an earlier negative, or still running as the camera
// leaves. A silent cut clears the previous label before another scene enters.
type Roll={cell:number;at:number;length:number;first?:boolean}
export const rolls:Record<number,Roll>={
  4: {cell:0,at:1.03,length:1.10,first:true},
  8: {cell:1,at:1.69,length:.83,first:true},
  15:{cell:2,at:2.14,length:.79},
  19:{cell:3,at:2.91,length:.83},
  23:{cell:4,at:4.88,length:.81},
  30:{cell:5,at:2.54,length:.76},
  36:{cell:15,at:4.08,length:.8},
  1: {cell:7,at:5.29,length:1},
  22:{cell:8,at:5.62,length:.91},
  2: {cell:9,at:5.64,length:1.02},
  25:{cell:10,at:1.29,length:.76},
};

export const slotCount = 14 + 43;
export const atlasColumns = 10;

// One recognizable view of each landmark on the reading-size print.
// Replace the secondary harbour, pool, prairie and river views in the border.
export const borderOverrides: Partial<Record<number, number>> = {
  18: 8, 26: 17, 29: 84, 33: 47, 34: 20, 46: 29, 53: 39, 54: 92,
};

// Only the pullback uses dissolves. Stagger the large prints, allowing the
// labelled exposures already in progress to finish before they dissolve.
export const dissolveAt = 5.89;
export const settleDuration = .32;
const cutInterval = .81;
const offsets = [.15,.49,.83,.35,.64,.23,.74,.43,.055,.53,.27,.015,.58,.87];

// Each row is a one-way pass through the 14 central frames. The next 43
// cells replace the perimeter once. Never loop a bank back into view.
const centreCuts = [
  [0, 13, 9, 3, 19, 5, 8, 45, 36, 6, 11, 7, 12, 15],
  [14, 27, 67, 16, 18, 42, 17, 26, 31, 21, 24, 25, 29, 33],
  [30, 23, 83, 1, 32, 39, 34, 35, 43, 37, 41, 38, 40, 28],
];
const perimeterCuts = [
  56, 55, 50, 47, 57, 98, 77, 71, 79, 52, 95, 10, 96, 92,
  75, 4, 44, 2, 84, 51, 76, 78, 82, 74, 85, 87, 88, 90,
  91, 94, 97, 72, 70, 69, 68, 66, 65, 64, 63, 59, 58, 61, 73,
];

export function burstFrame(id: number, album: number) {
  const main = id < 14;
  const prior = rolls[id];
  const start = Math.max(
    dissolveAt + (main ? offsets[id] : ((id * 17) % 43) * .022),
    prior ? prior.at + prior.length + .02 : 0,
  );
  const time = album - start;
  if (time < 0) return null;
  const step = main ? Math.min(centreCuts.length - 1, Math.floor(time / cutInterval)) : 0;
  const duration = !main ? .43 : step === 0 ? .34 : .29;
  const phase = Math.min(1, (time - step * cutInterval) / duration);
  const from = step ? centreCuts[step - 1][id] : -1;
  const to = main ? centreCuts[step][id] : perimeterCuts[(id - 14) * 17 % 43];
  return { from, to, mix: phase * phase * (3 - 2 * phase) };
}
