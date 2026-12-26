// The glass has no visible outer frame. All rectangles are expressed in
// coordinates of the same negative, so no two shots slide relative to one another.

type Rect = [x:number,y:number,w:number,h:number];
type Shot = [id:number,weight:number];
type Print = {id:number;frame:Rect;distance:number};

function divide(box:Rect,weights:number[],vertical=false):Rect[]{
  const sum=weights.reduce((a,b)=>a+b,0);
  const [x,y,w,h]=box;
  let pos=0;
  return weights.map(weight=>{
    const p=pos/sum, f=weight/sum;
    pos+=weight;
    return vertical?[x,y+p*h,w,f*h]:[x+p*w,y,f*w,h];
  });
}

export function layout(ratio:number,phone=false) {
  const tall=ratio<.73, square=ratio>=.73 && ratio<1.29;
  const result:Print[]=[];
  const put=(id:number,frame:Rect,distance=0)=>result.push({id,frame,distance});
  const scatter=(frame:Rect,list:Shot[],vertical=false,d=0)=>{
    const cells=divide(frame,list.map(i=>i[1]),vertical);
    list.forEach(([id],i)=>put(id,cells[i],d));
  };
  // Deliberate colour rhythm, never a different selection on Replay.
  const roll=[1,5,42,9,16,6,8,11,23,24,30,34,28,25,40,20,38,32,12,39,19,18,26,17,33,7,41,15,3,4,35,13,37,21,2,29,36,0,14,27,22,10,31];
  let next=0;
  const spill=(box:Rect,n:number,vertical:boolean,d:number,offset=0)=>{
    const rhythm=[1.18,.89,1.12,.95,.82,1.26,.94,1.08];
    const boxes=divide(box,Array.from({length:n},(_,i)=>rhythm[(i+offset)%rhythm.length]),vertical);
    for(const b of boxes)put(14+roll[next++],b,d);
  };
  const ring=(outer:Rect,inner:Rect,cols:number,rows:number,d:number)=>{
    const [x,y,w,h]=outer, [l,t,a,b]=inner;
    spill([x,y,w,t-y],cols,false,d,2);
    spill([x,t,l-x,b],rows,true,d,4);
    spill([l+a,t,x+w-l-a,b],rows,true,d,1);
    spill([x,t+b,w,y+h-t-b],cols,false,d,6);
  };
  const all:Rect=[0,0,1,1];
  const portraitCut = phone && ratio < 1;
  const core:Rect=portraitCut?[.064,.106,.872,.746]:tall?[.113,.135,.774,.674]:[.112,.136,.776,.682];
  if(tall||square){
    // Give the centre negatives room to breathe without losing the perimeter.
    const [north,upper,lower,south,base]=divide(core,portraitCut?[14,34,25,14,13]:[18,28,21,17,16],true);
    scatter(north,[[3,26],[2,44],[8,30]]);
    const [left,right]=divide(upper,[48,52]);
    put(0,left);
    const [salon,stone]=divide(right,[44,56],true);
    const [gallery,flank]=divide(salon,[72,28]);
    put(5,gallery);spill(flank,2,true,.23);
    put(7,stone);
    const [canyon,river]=divide(lower,[39,61]);
    scatter(canyon,[[1,51],[6,49]],true);
    put(11,river);
    scatter(south,[[10,32],[9,38],[4,30]]);
    const [mill,napa,small]=divide(base,[35,34,31]);
    put(12,mill);put(13,napa);
    spill(small,2,true,.29);
  }else{
    const [west,spire,bend,east]=divide(core,[24,20,24,32]);
    const [a,b,c]=divide(west,[45,26,29],true);
    put(7,a);
    scatter(b,[[6,48],[8,52]]);
    const [hall,strip]=divide(c,[73,27]);
    put(5,hall);spill(strip,2,true,.18);
    const [d,e,f]=divide(spire,[16,60,24],true);
    spill(d,3,false,.25);put(0,e);put(3,f);
    const [g,h,i]=divide(bend,[23,43,34],true);
    scatter(g,[[13,48],[12,52]]);
    put(11,h);
    const [mem,snow]=divide(i,[30,70],true);
    spill(mem,4,false,.2);put(9,snow);
    const [j,k,l]=divide(east,[35,39,26],true);
    const [city,small]=divide(j,[76,24]);
    put(2,city);spill(small,2,true,.19);
    const [extra,geyser]=divide(k,[27,73]);
    spill(extra,2,true,.25);put(4,geyser);
    scatter(l,[[10,57],[1,43]]);
  }
  ring(all,core,tall?5:square?7:10,tall?8:square?6:5,.57);
  return result;
}
