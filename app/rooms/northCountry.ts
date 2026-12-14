import { at, benchBack, bx, cy, sp, Rm, type Part } from '../roomKit';

const cream='#eee7d4', charcoal='#373738', cedar='#94765a';
const oval=(x:number,y:number,z:number,a:number,b:number,d:number,c:string):Part=>({g:'sph',p:[x,y,z],s:[a,b,d],c});

export function dairyCow(calf=false):Part[]{
  const parts:Part[]=[oval(0,1.16,0,.55,.54,.96,cream),oval(0,1.48,.68,.40,.38,.50,cream),
    oval(0,1.6,1.00,.30,.31,.38,cream),oval(0,1.48,1.26,.26,.17,.19,'#ce9a91'),
    oval(0,.81,.36,.26,.20,.32,'#d8ada2'),bx(-.14,.52,.43,.05,.16,.06,'#c89188'),
    bx(.10,.53,.35,.05,.16,.06,'#c89188'),bx(0,.83,-.93,.06,.65,.07,cream,{rx:-.22}),oval(0,.75,-1.0,.075,.16,.075,charcoal)];
  for(const side of [-1,1]){
    parts.push(oval(side*.31,1.8,.90,.19,.09,.13,side<0?charcoal:cream),
      oval(side*.24,1.67,1.14,.042,.045,.04,'#222224'),
      oval(side*.11,1.5,1.425,.04,.025,.013,'#785d58'),
      oval(side*.46,1.25,-.39,.135,.37,.35,charcoal),oval(side*.49,1.28,.24,.09,.22,.23,charcoal),
      oval(side*.26,1.64,.92,.11,.17,.19,charcoal));
    for(const z of [-.62,.62]) parts.push(bx(side*.33,.12,z,.145,.73,.17,cream),
      bx(side*.33,.025,z+.015,.16,.13,.20,charcoal));
  }
  parts.push(oval(-.17,1.57,-.51,.33,.16,.34,charcoal),oval(.1,1.64,.18,.28,.11,.2,charcoal));
  return calf?parts.map(p=>({...p,p:p.p.map(v=>v*.66) as Part['p'],s:p.s.map(v=>v*.66) as Part['s']})):parts;
}
export function pastureHorse(bay=false):Part[]{
  const coat=bay?'#79503b':'#ad6849', mane=bay?'#342e2c':'#644131';
  const parts:Part[]=[oval(0,1.37,0,.44,.47,.91,coat),oval(0,1.4,-.56,.46,.48,.52,coat),
    oval(0,1.86,.56,.32,.63,.34,coat),oval(0,2.22,.83,.24,.25,.43,coat),
    oval(0,2.04,1.12,.19,.18,.27,'#806354'),oval(0,1.82,.30,.13,.52,.19,mane),
    oval(0,2.4,.72,.14,.13,.26,mane),oval(0,1.10,-.98,.15,.55,.14,mane)];
  for(const s of [-1,1]){
    parts.push(oval(s*.142,2.52,.72,.074,.19,.08,coat),sp(s*.207,2.28,.98,.041,'#201e1e'));
    for(const z of [-.6,.60]) parts.push(bx(s*.27,.15,z,.13,1.05,.16,coat),bx(s*.27,.10,z,.12,.3,.15,mane),bx(s*.27,.022,z+.02,.16,.12,.20,'#423d3b'));
  }
  parts.push(oval(0,2.29,1.08,.06,.135,.14,'#ebdfc9'));return parts;
}

export function dairyBarn():Part[]{
  const red='#9f4141',trim='#eee4cd',roof='#58646a';
  const out:Part[]=[bx(0,0,0,10,.38,7,'#a29b8f'),bx(0,.35,0,10,4.15,7,red)];
  const slopes = [[5.35,4.38,3,6.48],[3,6.48,0,7.18]];
  for(let y=4.49;y<7.12;y+=.14){
    const top=y+.14;
    const half=top<6.48 ? 5.35-(top-4.38)*2.35/2.10 : 3*(7.18-top)/.70;
    if(half>.08)out.push(bx(0,y,0,Math.min(10,half*2-.10),.14,6.98,'#c5b8a0'));
  }
  for(const s of [-1,1]){
    for(const [eave,low,peak,high] of slopes){
      const x=s*(eave+peak)/2,y=(low+high)/2,span=Math.hypot(eave-peak,high-low);
      const rz=-s*Math.atan2(high-low,eave-peak);
      out.push(bx(x,y-.09,0,span+.07,.18,7.65,roof,{rz}),
        bx(x,y-.08,3.84,span+.07,.15,.09,trim,{rz}));
      for(const z of [-3,-1.5,0,1.5,3])out.push(bx(x,y+.08,z,span,.04,.045,'#778286',{rz}));
    }
    for(let i=0;i<4;i++){const z=-2.6+i*1.7;
      out.push(bx(s*5.02,2,z,.07,1.12,1.13,trim),bx(s*5.07,2.10,z,.04,.90,.90,'#6b8991'));}
    for(const x of [2.6,4.08])out.push(bx(s*x,2.12,3.55,.94,1.1,.09,trim),bx(s*x,2.23,3.61,.75,.87,.04,'#647c83'),
      bx(s*x,2.25,3.64,.045,.82,.025,trim));
    out.push(bx(s*.77,.4,3.56,1.48,2.42,.11,'#874143'),bx(s*.77,1.56,3.65,2.61,.09,.045,trim,{rz:s*.96}),
      bx(s*.77,1.56,3.68,2.61,.09,.045,trim,{rz:-s*.96}),bx(s*1.55,.37,3.62,.12,2.52,.11,trim),bx(s*4.92,.36,3.52,.16,4.12,.16,trim));
  }
  out.push(bx(0,2.88,3.59,3.25,.13,.13,trim),bx(0,4.7,3.57,1.28,1.05,.09,trim),bx(0,4.79,3.64,1.06,.84,.04,'#59666a'),
    bx(0,7.13,-.6,1.28,.9,1.05,'#d7cab4'),bx(0,8.02,-.6,1.55,.14,1.32,roof));
  return out;
}
function silo():Part[]{
  const out:Part[]=[cy(0,0,0,1.5,7.8,'#a1adb1'),oval(0,7.76,0,1.51,.74,1.51,'#778e99')];
  for(let i=0;i<10;i++)out.push(cy(0,.4+i*.77,0,1.515,.042,'#74868c'));
  for(const x of [-.2,.2])out.push(bx(x,.35,1.51,.042,7.3,.05,'#58656b'));
  for(let y=.45;y<7.7;y+=.36)out.push(bx(0,y,1.53,.42,.036,.04,'#657279'));
  return out;
}
function fence(length:number):Part[]{
  const p:Part[]=[bx(0,.45,0,length,.14,.12,cedar),bx(0,.92,0,length,.14,.12,cedar)];
  const n=Math.ceil(length/2.5);for(let i=0;i<=n;i++)p.push(bx(length*(i/n-.5),0,0,.18,1.2,.18,'#786451'));return p;
}
function barley(out:Part[],x:number,z:number,rows:number,plants:number){
  const gold=['#d9b250','#cf9e42','#eaca79'];
  for(let r=0;r<rows;r++)for(let i=0;i<plants;i++){
    const n=i*7+r*11, px=x+r*.38+.085*Math.sin(n),pz=z+i*.39+.08*Math.cos(n);
    const h=.54+.14*Math.sin(n*1.8),c=gold[n%3];
    out.push(bx(px,0,pz,.041,h,.04,'#a3994c'),oval(px+.035,h+.1,pz,.073,.17,.048,c));
    for(const s of [-1,1])out.push(bx(px+.04+s*.052,h+.17,pz,.017,.21,.018,c,{rz:-s*.36}));
  }
}
export function cedarFarm():Rm{
  const r=new Rm(30,17,7);r.own=true;r.walls='none';r.lamp=false;r.floor='#abc384';r.light={amb:1.18,point:2,tint:'#fff5e2'};r.fog=[70,210];
  const field:Part[]=[bx(0,-.33,0,280,.27,250,'#a7bc7f'),...at(dairyBarn(),-3,-13),...at(silo(),4.3,-14.2),
    ...at(fence(8),-11,-9),...at(fence(3.5),2.7,-9),...at(fence(15),15.4,0,Math.PI/2),...at(fence(10),10.7,-7.9)];
  field.push(bx(-13,.012,-9,7,.032,17,'#b99955'));
  barley(field,-15.9,-16.5,17,39);
  const leaves=['#64835d','#7f975d','#597957','#83985e'];
  for(let i=0;i<36;i++){
    const x=-62+i*3.8+2*Math.sin(i*2.4),z=-32-9*Math.sin(i*.66)-5*Math.cos(i*1.7);
    const h=2.7+.75*Math.cos(i*.94);
    field.push(cy(x,0,z,.32,h,'#706554'),oval(x,h+.6,z,2.4,h*.86,2.1,leaves[i%4]),
      oval(x+1.3,h,z+.45,1.7,h*.68,1.65,leaves[(i+1)%4]),oval(x-1.3,h+.22,z-.5,1.8,h*.78,1.45,leaves[i%4]));
  }
  for(const [x,z,size] of [[-44,-65,24],[-14,-70,27],[30,-66,32],[62,-63,21]])
    field.push(oval(x,-2,z,size,5,size*.55,'#9aac7d'));
  for(const [x,z] of [[3.3,-10.3],[4.8,-10.4],[4.2,-11.3]])
    field.push(cy(x,.04,z,.54,1.1,'#d6b868',{rz:Math.PI/2}),bx(x,.05,z,.07,.95,.91,'#b9a169'));
  for(let i=0;i<10;i++)field.push(bx(18+i*1.6,-.025,-12,1.04,.05,28,i%2?'#c8ab66':'#d2b777'));
  r.far(field);r.flat('gravel farm lane',0,0,3.2,16.6,'#c2b498');
  r.put('dairy cow',dairyCow(),-5.8,1.2,.68).put('dairy cow',dairyCow(),-3.1,-1.8,-.83).put('calf',dairyCow(true),-6.7,4.1,.92);
  r.put('chestnut horse',pastureHorse(),7,-2.1,-.82).put('bay horse',pastureHorse(true),11,1.2,-1.22);
  r.put('feed trough',[bx(0,.27,0,1.65,.42,.62,'#87705a'),bx(0,.67,0,1.45,.05,.46,'#b59c5f')],-4.3,5.7);
  r.put('grooming rail',fence(2.5),8,4.8);r.put('barley sheaf',[cy(0,.01,0,.18,.63,'#d5ac51'),cy(0,.27,0,.19,.06,'#947252')],-9.15,-.55);
  r.who(-2,5.5,{staff:true}).who(6.3,4.4,{staff:true}).who(-7.8,-.5).who(3.3,-3.4).who(-5.5,-5).who(9.6,6.2);
  r.ex(1.7,5.7,{walk:[1.7,.7]}).ex(-8,2.8);return r;
}

export function pineLake():Rm{
  const r=new Rm(28,12,6);r.own=true;r.walls='none';r.lamp=false;r.floor='#9d9a86';r.light={amb:1.16,point:2,tint:'#f4f7ec'};r.fog=[70,220];
  const shore:Part[]=[bx(0,-.55,56,260,.45,124,'#91937e')];
  for(let i=0;i<88;i++){
    const x=(i%44-22)*2.7,z=12+Math.floor(i/44)*8+2.2*Math.sin(i*3.65);
    if(Math.abs(x)<17 && z<24)continue;
    shore.push(oval(x,-.18,z,2.2,1.05+(i%3)*.23,2,'#a6a396'));
  }
  r.far(shore);
  const rod=(k:number):Part[]=>[bx(0,0,0,.72,.39,.64,'#8b8980'),bx(0,.37,0,.64,.045,.52,'#c0b9aa'),
    bx(.48,.12,-.18,.053,1.38,.055,'#596664',{rx:-.38}),sp(.48,.57,-.10,.083,k%2?'#b97747':'#879c8c')];
  for(const [i,x] of [-7.7,-1.4,5.4].entries())r.put('fishing spot',rod(i),x,-4.65);
  r.put('fishing report board',[bx(0,0,0,.13,1.4,.13,cedar),bx(0,.82,0,1.1,.67,.09,'#5d7462'),bx(0,.96,.073,.81,.068,.024,cream)],-10.8,.6);
  r.put('bait stand',[bx(0,0,0,1.38,.73,.62,'#796957'),bx(0,.72,0,1.55,.09,.71,'#b69b73'),cy(.42,.81,0,.16,.21,'#8c9799')],-11,3);
  r.put('viewing bench',benchBack(2.2,cedar),8.8,2.85,Math.PI);
  r.put('granite outcrop',[oval(0,.65,0,1.46,.65,.94,'#85867e'),oval(.92,.43,-.28,.70,.43,.56,'#9c9c8d')],10.6,-3.4);
  r.put('tackle box',[bx(0,0,0,.62,.27,.35,'#496c61'),bx(0,.27,0,.65,.08,.38,'#98aba0')],2.6,-3.6);
  r.who(-9.9,2.85,{staff:true}).who(7.5,3.4,{staff:true}).who(-4.7,-2.6).who(3.9,1).who(6.9,-1.6).who(-4.9,3.4);
  r.ex(-1,3.6,{walk:[4.4,3.6]}).ex(-7.2,-1.7);return r;
}

