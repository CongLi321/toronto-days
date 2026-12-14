// Looking north from Queen Street. Photo references, inspected before modelling:
// https://www.google.com/search?tbm=isch&q=Nathan+Phillips+Square+Toronto+sign+city+hall
// Google Local Guides, pool view: https://www.localguidesconnect.com/t/nathan-phillips-square-toronto/277863
// Letter depth, end symbols and wraps: https://www.toronto.ca/explore-enjoy/visitor-toronto/toronto-sign/
// The pool continues to the east so a group can line up directly in front of the letters.
import { Rm, at, benchBack, bx, cy, disc, el, planter, type Part } from '../roomKit';

const stone='#d9d4ca', trim='#f3eee2', metal='#3e4850', glass='#455f71';
const tau=2*Math.PI;

// A solid extruded stroke in the vertical plane. The O and the R have real openings.
function stroke(x:number,y:number,u:number,v:number,t:number,c:string,z=0,d=.35):Part {
  const h=Math.hypot(u-x,v-y);
  return bx((x+u)/2,(y+v-h)/2,z,t,h+.018,d,c,{rz:-Math.atan2(u-x,v-y),glow:true});
}
export function torontoLetters():Part[] {
  const out:Part[]=[bx(0,0,0,17.7,.18,.92,metal),bx(0,.18,0,17.62,.035,.87,'#82909a')];
  const colours=['#ed3671','#35c8ff','#ff9752','#ffe256','#52d99b','#709cfe','#bd6cee'];
  [...'TORONTO'].forEach((letter,i)=>{
    const x=(i-3)*1.97,c=colours[i];
    const line=(a:number,b:number,u:number,v:number,t=.36)=>out.push(stroke(x+a,b+.43,x+u,v+.43,t,c));
    const arc=(cx:number,cy:number,rx:number,ry:number,segments:number,start:number,sweep:number)=>{
      for(let j=0;j<segments;j++) {
        const a=start+sweep*j/segments,b=a+sweep/segments;
        line(cx+rx*Math.cos(a),cy+ry*Math.sin(a),cx+rx*Math.cos(b),cy+ry*Math.sin(b),.4);
      }
    };
    if(letter==='T'){line(0,-.21,0,1.88);line(-.82,1.89,.82,1.89);}
    if(letter==='O')arc(0,.94,.69,.94,24,0,tau);
    if(letter==='N'){line(-.61,-.21,-.61,2.08);line(.61,-.21,.61,2.08);line(-.59,1.97,.59,-.1);}
    if(letter==='R'){line(-.58,-.21,-.58,2.08);line(-.59,1.88,.08,1.88);arc(.08,1.36,.52,.52,12,Math.PI/2,-Math.PI);line(-.59,.84,.09,.84);line(-.08,.87,.71,-.12);}
  });
  // Four-colour wheel on the west end, maple leaf on the east end.
  const wx=-7.75,wy=1.22;
  out.push(cy(wx,.21,0,.08,.36,metal),{...disc(wx,wy,0,.88,trim),s:[.88,.31,.88]});
  for(let i=0;i<32;i++){
    const a=(i+.5)*tau/32;
    out.push(stroke(wx,wy,wx+.74*Math.cos(a),wy+.74*Math.sin(a),.15,['#ffe453','#fffdfa','#263445','#f43b46'][i>>3],.166,.036));
  }
  const red='#ff364d',x=7.72;
  out.push(stroke(x,.21,x,1.9,.14,red),stroke(x,.75,x,2.19,.51,red),bx(x,1.93,0,.52,.52,.35,red,{rz:Math.PI/4,glow:true}));
  for(const s of [-1,1]) {
    out.push(stroke(x,.91,x+s*.87,1.38,.47,red),stroke(x,1.07,x+s*.39,1.99,.27,red),
      stroke(x+s*.46,1.07,x+s*.68,1.68,.21,red),stroke(x,.81,x+s*.53,.81,.17,red));
  }
  return out;
}

// The same crescent plan and low council saucer as the Financial District model,
// with the east tower taller and the concave glass fronts facing the chamber.
function hall():Part[] {
  const p:Part[]=[bx(0,0,-24,46,3.4,13,stone),bx(0,3.4,-24,46.6,.35,13.6,trim),
    bx(0,.33,-17.45,43,2.62,.18,glass),cy(0,3.75,-21,4.7,1.05,metal),
    el(0,4.96,-21,7.4,1.68,7.4,trim),cy(0,4.65,-21,7.39,.16,stone)];
  for(let x=-21;x<=21;x+=2.1)p.push(bx(x,0,-17.28,.33,3.4,.52,trim));
  for(let k=0;k<4;k++)p.push(bx(0,0,-15.65-k*.4,13+k*.22,.09*(k+1),.43,stone));
  for(const side of [-1,1]){
    const h=side<0?13.4:17.8;
    for(let i=-5;i<=5;i++){
      const a=i*.168-.52,ry=side*(Math.PI/2-a);
      const band=(radius:number,y:number,w:number,height:number,d:number,c:string)=>{
        p.push(bx(side*(1.2+radius*Math.cos(a)),y,-25+radius*Math.sin(a),w,height,d,c,{ry}));
      };
      band(12.4,3.75,2.42,h,2.5,stone);
      band(13.67,3.75,.12,h,.15,trim);
      band(10.99,4,1.87,h-.58,.4,glass);
      for(let j=1;j<h-1;j++)band(10.76,4+j,1.83,.095,.14,'#9ba9ad');
      band(10.73,4,.065,h-.54,.19,'#70808a');
      band(12.4,3.75+h,2.44,.21,2.55,trim);
    }
  }
  // Flags along the podium, clear of the open sightline through the towers.
  for(const x of [-16,-13,13,16]){
    const c=Math.abs(x)===16?'#1961a5':'#ce3043';
    p.push(cy(x,3.75,-18,.047,3.12,metal),bx(x+.74,5.86,-18,1.48,.91,.045,c),
      bx(x+.74,5.86,-17.965,.68,.91,.032,trim),bx(x+.74,6.16,-17.94,.27,.27,.035,c,{rz:Math.PI/4}));
  }
  return p;
}

function pool():Part[] {
  const p=[bx(0,0,0,8,.17,9.6,stone),bx(0,.17,0,7.55,.01,9.14,'#54adc8')];
  for(let i=0;i<45;i++)p.push(bx(-3.32+(i*3.711)%6.5,.182,-4.26+(i*1.341)%8.5,.17+(i%5)*.09,.004,.027,i%3?'#a2dfed':'#e1fafc'));
  for(const x of [-2.85,0,2.85]){
    for(let j=0;j<22;j++){
      const a=Math.PI*j/22,b=Math.PI*(j+1)/22;
      const z=4.67*Math.cos(a),zz=4.67*Math.cos(b),y=.12+4.92*Math.sin(a),yy=.12+4.92*Math.sin(b);
      const h=Math.hypot(yy-y,zz-z);
      p.push(bx(x,(y+yy-h)/2,(z+zz)/2,.26,h+.025,.2,trim,{rx:Math.atan2(zz-z,yy-y)}));
    }
    for(const z of [-1.9,1.9]){
      p.push(cy(x,.19,z,.33,.035,'#afe4ed'),el(x,.65,z,.055,.46,.055,'#dcf6ff'));
      for(const dx of [-.12,.12])p.push(el(x+dx,.48,z,.065,.28,.06,'#bde8f1'));
    }
  }
  return p;
}

function surroundings():Part[] {
  const p:Part[]=[bx(0,-.36,0,150,.32,116,'#bfbab1'),...hall()];
  for(const side of [-1,1]){
    // Raised perimeter walkways, plane trees and the street façades behind them.
    p.push(bx(side*19,3.48,0,3.9,.46,34,stone),bx(side*17.13,3.94,0,.14,.67,34,metal));
    for(let i=0;i<6;i++){
      const z=-13+i*5.4;
      p.push(bx(side*19,-.05,z,.65,3.55,.9,stone),cy(side*15,-.04,z,.17,2.95,'#685846'),
        el(side*15,3.31,z,1.52,1.69,1.51,i%2?'#47815b':'#668f4f'));
    }
    for(let i=0;i<8;i++){
      const h=10+(i*7)%24,x=side*(34+i%2*4),z=-43+i*12;
      p.push(bx(x,0,z,11,h,11,i%2?'#ac9283':'#aec1c8'));
      for(let y=2;y<h-1;y+=1.7)p.push(bx(x-side*5.53,y,z,.08,.83,10,glass));
    }
  }
  return p;
}

export function nathanPhillipsSquare():Rm {
  const r=new Rm(26,26,6);
  r.walls='none'; r.lamp=false; r.own=true; r.floor='#cfcac0';
  r.light={amb:1.26,point:0,tint:'#fff5e2'};
  r.put('TORONTO sign',torontoLetters(),-3.35,-5.6);
  r.put('reflecting pool',pool().map(p=>({...p,p:[p.p[0]*.83,p.p[1],p.p[2]],s:[p.s[0]*.83,p.s[1],p.s[2]]})),9.2,-2.9);
  for(const z of [1.5,7.6]){
    r.put('plaza bench',benchBack(2.75,'#a97850'),-11.75,z,Math.PI/2);
    r.put('square planter',planter(),-11.75,z+1.98);
  }
  r.put('plaza bench',benchBack(3.1,'#a97850'),11.3,6.2,-Math.PI/2);
  for(const x of [-11.8,11.8])r.put('plaza light',[cy(0,0,0,.08,4.9,metal),cy(0,4.9,0,.33,.19,trim,{glow:true}),cy(0,5.09,0,.39,.08,metal)],x,-10.5);
  r.who(-9,-3.8,{staff:true}).who(9,4,{staff:true}).who(-7.5,1.2,{hold:'phone',ry:Math.PI})
    .who(3.05,-3.2).who(5.2,6.1).who(-7,7.5);
  r.ex(-8,4.7,{walk:[-4.7,4.7]}).ex(6.3,3.4,{hold:'phone'});
  r.far(surroundings()); r.fog=[48,115];
  return r;
}
