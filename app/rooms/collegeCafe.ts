// Snakes & Lattes College, 489 College Street. Long communal tables, black chairs,
// exposed timber, suspended lights, a long bar and a freestanding game library.
// https://www.snakesandlattes.com/college
// https://d1d69n4zq33hc3.cloudfront.net/restaurant_gallery/2531019-e57c390c-c3c9-4228-ba26-14c631b9c186.webp
import { Rm, P, at, bx, chair, counter, cy, sp, table, type Part } from '../roomKit';

const boxes = ['#498b91','#f0b84b','#9a4d5e','#728443','#584944','#dc7044'];
function library(): Part[] {
  const parts=[bx(0,0,0,3.7,2.55,.30,'#4c4840')];
  for(let row=0;row<4;row++) {
    const y=.1+row*.59;
    parts.push(bx(0,y,.12,3.74,.06,.55,'#322f2b'));
    for(let col=0;col<6;col++){
      const x=(col-2.5)*.57, h=.32+((col+row)%3)*.07;
      parts.push(bx(x,y+.07,.18,.49,h,.35,boxes[(col+row*3)%boxes.length]),
        bx(x,y+.18,.362,.29,.04,.014,'#fff0ca'));
    }
  }
  return parts;
}
function gameTable(index:number): Part[] {
  const pieces=table(2.25,1.08,.76,'#d8aa72','#383c3e');
  for (const x of [-.58,.58]) for (const z of [-.86,.86]) pieces.push(...at(chair('#956f48','#393b39'),x,z,z<0?0:P));
  pieces.push(bx(0,.76,0,.87,.023,.63,'#eee0b6'));
  for(let i=0;i<5;i++) pieces.push(cy((i%3-1)*.24,.785,(i%2-.5)*.27,.052,.095,boxes[(i+index)%boxes.length]));
  return pieces;
}
export function collegeCafe(): Rm {
  const r=new Rm(14,10,4.7);r.own=true;r.lamp=false;
  r.wall='#d2ab88';r.floor='#b5aaa0';r.light={amb:1.2,point:7,tint:'#fff1d5'};
  for(const x of [-4.55,-.7]) r.put('Board game library',library(),x,-4.60);
  const bar=[...counter(4.35,.84,1.03,'#937652','#ddc399'),bx(0,1.08,-.1,1.35,.49,.46,'#484b4a')];
  for(const x of [.95,1.2,1.45])bar.push(cy(x,1.08,.16,.065,.12,'#faf3df'));
  r.put('Coffee bar',bar,4.25,-3.55);
  for(const [i,[x,z]] of [[-3.7,-1.1],[.2,-1.1],[3.9,.7],[-2.4,2.0]].entries())r.put('Community game table',gameTable(i),x,z);
  for(const x of [-4.4,-.5,3.5]){
    r.ceil('Exposed timber truss',[bx(x,4.37,0,.22,.25,9.75,'#a67446')]);
    for(const z of [-2.1,1.6])r.ceil('Globe pendant',[cy(x,3.59,z,.015,.78,'#3e3c39'),sp(x,3.47,z,.13,'#ffedb7',{glow:true})]);
  }
  r.back('Charcoal menu wall',4.0,2.65,4.85,1.1,'#454742');
  r.who(4.85,-4.45,{staff:true}).who(-4.0,-3.0,{staff:true});
  for(const [x,z] of [[-4.28,-1.96],[-3.12,-.24],[-.38,-1.96],[.78,-.24],[3.32,-.16],[-2.98,1.14]])r.sit(x,z,z===-.24?P:0);
  r.ex(-.2,3.3,{ry:P}).ex(2.5,-2.8,{ry:P}).exs(4.48,1.56,P);
  for (const [x,z,angle] of [[-3.12,-1.96,0],[-4.28,-.24,P],[.78,-1.96,0],[-.38,-.24,P],[4.48,-.16,0],[3.32,1.56,P],[-1.82,2.86,P]]) r.exs(x,z,angle);
  return r;
}
