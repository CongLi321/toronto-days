// References: https://www.niagarafallstourism.com/events/solar-eclipse-table-rock-centre/
// Canadian brink, stone promenade and Table Rock's dark gabled roofs:
// https://www.ihg.com/spnd/hotels/us/en/niagara-falls/xlvfv/hoteldetail/local-area-guide
import { Rm, at, benchBack, bx, cy, el, type Part } from '../roomKit';

// A horseshoe opens towards the viewer and the lower river. Both levels of detail use this crest.
export function fallsLip(t:number):[number,number] {
  const a=(t-.5)*Math.PI;
  return [27*Math.sin(a),-17-19.5*Math.cos(a)+.55*Math.sin(a*4)];
}

export function fallsMapModel():Part[]{
  const parts:Part[]=[bx(0,0,-14,46,8,18,'#7b7e62'),bx(0,8,-14,46,.35,18,'#398f8d'),
    bx(0,.02,4,47,.18,24,'#65b3ba'),bx(-19,.22,11,11,.7,5,'#d5c3a6')];
  for(let i=0;i<26;i++){
    const [x,z]=fallsLip((i+.5)/26),[lx,lz]=fallsLip(i/26),[rx,rz]=fallsLip((i+1)/26);
    const px=x*.68,pz=(z+24)*.78,angle=-Math.atan2((rz-lz)*.78,(rx-lx)*.68);
    const width=Math.hypot((rx-lx)*.68,(rz-lz)*.78);
    const depth=pz+13;
    parts.push(bx(px,0,pz-depth/2,Math.max(.75,(rx-lx)*.68+.07),8.3,depth,'#539c92'),
      bx(px,.3,pz,width+.12,7.9,.7,i%4===0?'#a7dad7':'#daf1e8',{ry:angle}),
      bx(px,8.15,pz,width+.14,.38,.82,'#bcf0e4',{ry:angle}));
    if(i%3===0)parts.push(el(px,1,pz+.8,2.2,1.3,1.5,'#d2ebe5'));
  }
  for(const x of [-24,24])parts.push(bx(x,0,-6,5,8,26,'#81866b'),bx(x,8,-6,5,.33,26,'#749b66'));
  return parts;
}

const stone='#af9f88',metal='#3b4847';
function rail(length:number):Part[]{
  const parts=[bx(0,0,0,length,.27,.38,stone),bx(0,.98,0,length,.075,.12,metal),bx(0,.54,0,length,.055,.075,metal)];
  const spans=Math.ceil(length/2);
  for(let i=0;i<=spans;i++){
    const x=(i/spans-.5)*length;
    parts.push(bx(x,.24,0,.12,.77,.12,metal));
  }
  for(let x=-length/2;x<=length/2;x+=8)parts.push(bx(x,0,0,.48,.98,.55,'#b3a38a'),bx(x,.98,0,.59,.12,.66,'#c5b69c'));
  return parts;
}
function tableRock():Part[]{
  const parts:Part[]=[bx(0,0,0,13,4.5,5.4,'#a28e73'),bx(0,0,1.7,4.2,5,3.3,'#b6a489')];
  function roof(x:number,y:number,z:number,w:number,d:number){
    for(const side of [-1,1])parts.push(bx(x,y,z+side*d/4,w,.19,d*.6,'#45494b',{rx:side*.49}));
  }
  roof(0,4.95,0,13.6,6.2);roof(0,5.35,2.4,4.8,3.8);
  for(const x of [-4.9,-3.15,0,3.15,4.9]){
    const z=x===0?3.42:2.73;
    parts.push(bx(x,.68,z,1.23,2.9,.07,'#527377'),bx(x,2.1,z+.05,1.22,.08,.06,'#e0c9a7'),bx(x,.68,z+.05,.08,2.91,.065,'#e0c9a7'));
  }
  return parts;
}

export function niagaraPromenade():Rm{
  const r=new Rm(28,12,6);r.own=true;r.walls='none';r.lamp=false;r.floor='#c4b8a5';r.light={amb:1.12,point:0,tint:'#f6faf2'};r.fog=[75,200];
  const ground:Part[]=[bx(0,-.51,39,156,.48,90,'#8aa16f'),bx(0,-.35,1,143,.33,14,'#c5b8a6'),
    ...at(rail(76),0,-5.95),...at(tableRock(),-22,8,-.48)];
  for(const x of [-30,-15,15,30]){
    ground.push(cy(x,0,-4.8,.095,3.55,metal),cy(x,3.48,-4.8,.31,.12,metal),el(x,3.8,-4.8,.23,.29,.23,'#f2e6c9'),cy(x,4.05,-4.8,.25,.08,metal));
  }
  for(let i=0;i<6;i++)ground.push(bx(0,.002,-5+i*2,28,.012,.025,'#a99f91'));
  for(let i=0;i<24;i++){
    const x=(i%12-5.5)*4.9,z=16+Math.floor(i/12)*7+2*Math.sin(i*3);
    ground.push(cy(x,0,z,.23,2,'#7a7160'),el(x,2.8,z,1.9,1.75,1.6,i%3===0?'#7e9f64':'#628b66'));
  }
  // A moored sightseeing boat below the lookout gives the height of the curtain a human scale.
  const boat:Part[]=[el(0,.18,0,.85,.4,2.2,'#ece8d7'),bx(0,.43,0,1.34,.38,2.9,'#eee6d4'),
    bx(0,.83,-.33,1.12,.42,1.6,'#49747b'),bx(0,1.25,-.33,1.28,.10,1.9,'#eae6d8')];
  for(let i=0;i<8;i++)boat.push(el((i%2-.5)*.67,.95,.78+Math.floor(i/2)*.21,.085,.13,.085,'#bc4a43'));
  ground.push(...at(boat,8,-17,-.66).map(p=>({...p,p:[p.p[0],p.p[1]-13.06,p.p[2]] as [number,number,number]})));
  r.far(ground);
  r.put('brink viewer',[cy(0,0,0,.33,.13,metal),cy(0,.1,0,.10,1.14,metal),
    bx(0,1.27,0,.36,.25,.61,'#8d9b99',{rx:-.15}),cy(-.10,1.36,.31,.066,.11,metal,{rx:Math.PI/2}),cy(.10,1.36,.31,.066,.11,metal,{rx:Math.PI/2})],1,-4.7);
  r.put('gorge interpretation panel',[bx(0,0,0,.12,.75,.15,metal),bx(0,.74,0,1.25,.095,.64,'#4d7569',{rx:.28})],-8.1,-4.2);
  for(const x of [-9,8])r.put('viewing bench',benchBack(2.2,'#897258'),x,3,Math.PI);
  for(const x of [-12,12]){
    const bed:Part[]=[bx(0,0,0,2.2,.27,.76,'#ad9e87'),bx(0,.27,0,2.02,.04,.64,'#625c47')];
    for(let i=0;i<9;i++)bed.push(el((i-4)*.21,.39,Math.sin(i*2)*.16,.17,.12,.15,i%3?'#799451':'#bb695c'));
    r.put('promenade flower bed',bed,x,4.95);
  }
  r.put('recycling bin',[cy(0,0,0,.26,.84,'#53685b'),cy(0,.84,0,.28,.06,metal)],11.9,2.65);
  r.put('brink plaque',[bx(0,0,0,.58,.64,.42,stone),bx(0,.64,0,.54,.055,.38,'#856f4d',{rx:.12})],-12,-4.55);
  r.who(-7,-2.8,{staff:true}).who(3,2.2,{staff:true}).who(-3,-3.3).who(7.5,-3.4).who(10.6,.9).who(-5.2,1.8);
  r.ex(-2,2,{walk:[4,2]}).ex(5,-2.7);return r;
}
