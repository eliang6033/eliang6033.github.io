// Slot, new negative, elapsed seconds at which its gate opens.
// Keep a few frames stable through each beat. No random timers on replay.
type Exposure={cell:number;name:string;country:string;aspect:number;x:number;y:number;at:number}
export const changes:Record<number,Exposure>={
  0:{cell:0,name:"Guangzhou",country:"China",aspect:.75,x:.506,y:.32,at:3.24},
  11:{cell:1,name:"",country:"",aspect:.74915,x:.50,y:.47,at:4.60},
  6:{cell:2,name:"Louvre",country:"France",aspect:.75,x:.50,y:.40,at:3.52},
  3:{cell:3,name:"Königssee",country:"Germany",aspect:4/3,x:.5,y:.55,at:2.92},
  10:{cell:4,name:"",country:"",aspect:.75,x:.5,y:.41,at:3.95},
  9:{cell:5,name:"",country:"",aspect:.74915,x:.5,y:.50,at:4.31},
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
  36:{cell:6,at:4.08,length:.8},
  1: {cell:7,at:5.29,length:1},
  22:{cell:8,at:5.62,length:.91},
  2: {cell:9,at:5.84,length:1.02},
  25:{cell:10,at:1.29,length:.76},
  11:{cell:11,at:6.92,length:1.18},
  0: {cell:12,at:6.14,length:1.18},
  7: {cell:13,at:7.42,length:1.15},
  9: {cell:14,at:7.83,length:1.2},
  37:{cell:15,at:6.61,length:.87},
};
export const slot=(id:number)=>id<14?id:rolls[id]?14+rolls[id].cell:-1;
export const slotCount=30;
