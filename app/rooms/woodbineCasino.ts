// Great Canadian Casino Resort Toronto, 1133 Queens Plate Drive, Rexdale.
// Gaming floor photograph supplied by Great Canadian Entertainment:
// https://mma.prnewswire.com/media/2106190/Great_Canadian_Entertainment_GREAT_CANADIAN_CASINO_RESORT_TORONT.jpg
// https://www.google.com/maps/search/?api=1&query=Great+Canadian+Casino+Resort+Toronto+1133+Queens+Plate+Drive
import { Rm, at, bx, chair, cy, el, sofa, type Part } from '../roomKit';

const charcoal = '#302a37', brass = '#bc9460';
const neon = ['#34d9d2','#e15c9f','#ffba58','#787cfa'];

function cabinet(tone: string, index: number): Part[] {
  const parts = [
    bx(0,0,0,.84,.75,.60,charcoal), bx(0,.74,-.03,.86,1.27,.40,'#423849'),
    bx(0,1.02,.18,.65,.85,.055,tone,{glow:true}), bx(0,1.13,.22,.56,.48,.03,'#35264e'),
    bx(0,.81,.17,.87,.12,.53,brass), bx(0,2,-.02,.91,.19,.41,tone,{glow:true}),
  ];
  for (let i=0;i<3;i++) {
    const x=(i-1)*.17;
    parts.push(bx(x,1.17,.247,.14,.34,.018,'#f3e6c3'),
      el(x,1.35,.269,.048,.066,.012,neon[(index+i)%neon.length]));
  }
  return parts;
}

function feltTable(roulette: boolean): Part[] {
  const parts=[bx(0,0,0,1.8,.78,.73,charcoal),el(0,.81,0,1.7,.14,.86,'#503643'),
    el(0,.90,0,1.58,.105,.78,brass),el(0,.958,0,1.47,.072,.69,roulette?'#a7494e':'#387570')];
  if (roulette) {
    parts.push(cy(-.78,1.015,0,.49,.095,'#b78649'),cy(-.78,1.11,0,.406,.045,'#302d37'),cy(-.78,1.153,0,.22,.055,brass));
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9;
      parts.push(bx(-.78+.326*Math.sin(a),1.155,.326*Math.cos(a),.10,.018,.081,i%2?'#ae3749':'#e6c392',{ry:a}));
    }
    for(let i=0;i<7;i++) parts.push(bx(-.05+i*.174,1.033,.01,.017,.012,.59,'#f1d79a'));
    for(let i=0;i<4;i++) parts.push(bx(.47,1.033,-.28+i*.19,1.06,.012,.017,'#f1d79a'));
  } else {
    for(let i=-2;i<=2;i++){
      const z=.40-Math.abs(i)*.07;
      parts.push(bx(i*.43,1.035,z,.15,.018,.22,'#f3e7d8',{ry:-i*.15}),el(i*.43,1.056,z,.023,.008,.03,i%2?'#c75256':'#384152'));
    }
    parts.push(bx(0,1.022,-.34,.61,.056,.19,charcoal));
    for(let i=0;i<6;i++)parts.push(cy((i-2.5)*.085,1.08,-.34,.038,.04,neon[i%4]));
  }
  for(const x of [-1,0,1])parts.push(...at(chair('#948274'),x,1.12,Math.PI));
  return parts;
}

export function woodbineCasino(): Rm {
  const r=new Rm(17,17,4.9);
  r.own=true; r.lamp=false; r.floor='#e9e2d4'; r.wall='#584957';
  r.light={amb:1.13,point:6,tint:'#ffe6cf'};
  for(const [row,x] of [-5,0,5].entries()){
    const bank:Part[]=[];
    for(let i=0;i<4;i++){
      const dx=(i-1.5)*.97;
      bank.push(...at(cabinet(neon[(row+i)%4],row+i),dx,0),...at(chair('#746474'),dx,.92,Math.PI));
    }
    r.put('reel cabinet bank',bank,x,-6.67);
  }
  for(const x of [-3.8,3.8]) {
    r.put(x<0?'blackjack table':'roulette table',feltTable(x>0),x,-2.1);
    r.put('card table',feltTable(false),x,2.16);
  }
  r.put('theatre marquee',[bx(0,0,0,3.25,2.6,.40,'#433c51'),
    ...[-.72,.72].map(x=>bx(x,.08,.22,1.27,1.93,.10,'#68364b')),
    bx(0,2.12,.25,3.2,.28,.13,brass,{glow:true})],-7.72,3.2,Math.PI/2);
  r.back('resort sign face',0,3.53,6,.85,'#3b3640');
  r.left('theatre sign face',3.2,3.15,3.38,.57,'#3b3640');
  for(const x of [-7.35,7.35]){
    const mast=[bx(0,0,0,.51,4.65,.51,'#8b756e'),bx(0,2.72,0,.73,.57,.73,'#593962'),
      bx(0,3.32,0,.56,1.35,.56,'#44798c'),bx(0,3.02,.375,.57,.13,.035,'#da76b1',{glow:true})];
    r.put('screen column',mast,x,-2.5);
  }
  for(const x of [-4.7,4.7]) r.put('lounge sofa',sofa(2.9,'#755269'),x,6.68,Math.PI);
  // Short illuminated coffers over the machine banks keep the open camera side clear.
  for(const x of [-5.1,0,5.1]) r.ceil('coffer light',[
    bx(x,4.53,-6.44,4.6,.12,.12,'#fbdcc4',{glow:true}),bx(x,4.53,-4.90,4.6,.12,.12,'#fbdcc4',{glow:true}),
    ...[-2.25,2.25].map(dx=>bx(x+dx,4.53,-5.67,.12,.12,1.62,'#fbdcc4',{glow:true}))]);
  r.who(-3.8,-3.65,{staff:true}).who(-6.6,4.8,{staff:true}).who(2.0,-4.36).who(5.9,2.6).who(-1.37,4.6).who(1.45,-2.8);
  r.ex(-.7,.3,{walk:[.7,5.1]}).ex(6.46,-.55);
  return r;
}
