import { Rm, at, benchBack, bx, car, cy, disc, el, planter, ropeLine, speaker, wheel, type Part } from '../roomKit';
import { exhibits, rinkSeason, type Exhibit } from '../gtaOutings';

// Mississauga Celebration Square, 300 City Centre Drive. Stage, twin screens, turf, convertible pool.
// https://www.mississauga.ca/arts-and-culture/locations/celebration-square/our-story/
// Photo: https://static.where-e.com/Canada/Celebration-Square-Ice-Skating-Rink_872f8453dc44d9fa213ac3ce0fa11bac.jpg
export function celebrationSquare() {
  const r = new Rm(20,20,5.8);
  r.own=true; r.walls='none'; r.lamp=false; r.floor='#cdc7bb';
  const stage: Part[]=[bx(0,0,0,8,.66,3.2,'#5a5960'),bx(0,.66,-1.32,7.8,3.35,.24,'#2b343e'),
    bx(0,4.02,-.15,8.7,.26,3.74,'#54636c'),bx(0,.08,1.76,4,.24,.46,'#aaa59e')];
  for(const x of [-3.76,3.76]){
    stage.push(bx(x,.66,1.32,.14,3.46,.14,'#bfcdd5'),...at(speaker(),x*.81,1));
  }
  for(let i=0;i<11;i++){
    const h=.36+.97*(.5+.5*Math.cos(i*.98));
    stage.push(bx((i-5)*.43,1.53,-1.16,.32,h,.055,['#47aaa6','#e8af69','#cc7069'][i%3]));
  }
  for(let i=0;i<9;i++)stage.push(disc((i-4)*.8,3.82,1.55,.13,i%2?'#ffad60':'#63d5cd',{glow:true}));
  r.put('festival stage',stage,0,-6.6);
  for(const x of [-6.75,6.75]){
    const screen=[bx(0,0,0,.25,2.34,.20,'#545b64'),bx(0,2.33,0,3.6,1.94,.26,'#30343a'),
      bx(0,2.52,.14,3.28,1.54,.03,'#12626e')];
    for(let i=0;i<6;i++) screen.push(bx(-1.12+i*.44,2.64,.17,.25,.38+Math.sin(i*.7)*.68,.03,['#edbb65','#77d5be','#eb8373'][i%3]));
    r.put('festival screen',screen,x,-6.48);
  }
  r.flat('festival lawn',0,-1.2,11.8,5.1,'#78aa6e');
  const ice=rinkSeason();
  r.flat('reflecting basin surround',0,5,11.2,5.2,'#a8aaa9');
  r.flat('seasonal basin',0,5,10.8,4.8,ice?'#c7e6ed':'#69b3be',.037);
  if(ice) for(let i=0;i<7;i++){
    const x=(i%3-1)*2.35, z=3.43+i*.48;
    r.put('skate marks',[bx(0,.052,0,1.15,.012,.025,'#dae9e9',{ry:i*.49})],x,z,0,'flat');
  }
  if(!ice) for(const x of [-4,-2,0,2,4])r.put('fountain jet',[el(0,.45,0,.07,.43,.07,'#d9f3ef')],x,5);
  for(const x of [-7.4,7.4]){
    r.put('square bench',benchBack(2.4,'#a77d5b'),x,3.45,Math.sign(x)*-Math.PI/2);
    r.put('perennial planter',planter(),x,7);
  }
  r.put('meeting post',[cy(0,0,0,.085,1.48,'#394759'),bx(0,1.34,0,.86,.68,.12,'#245e6b'),
    disc(0,1.68,.074,.18,'#f3d895')],-7.34,-1.4);
  r.who(-4.8,-4.2,{staff:true}).who(5.2,-3.6,{staff:true}).who(-3.4,-1).who(2.8,1.4).who(4,6.2).who(-3.8,4.1);
  r.ex(-1.3,5.85,{walk:[2.3,5.85]}).ex(1.5,-2.5);
  return r;
}

// Mattamy National Cycling Centre, 2015 Pan Am Boulevard. Timber oval with blue apron and infield courts.
// https://www.doorsopenontario.on.ca/events/halton-hills-1/milton-mattamy-national-cycling-centre/Velodrome-inside-photo.JPG
export function mattamyCentre(){
  const r=new Rm(24,24,6.8);
  r.own=true; r.floor='#a4acac'; r.wall='#c2c6c9'; r.lamp=false;
  // The physical deck includes the infield. The banked timber surface is drawn by MiltonTrack.
  r.put('track infield',[bx(0,0,0,17.8,.13,10.45,'#809fa5'),bx(0,.13,0,10.1,.07,4.15,'#ccab7b'),
    bx(0,.205,0,.06,.012,3.68,'#f3ead4'), ...[-1,1].flatMap(side=>[
    bx(side*4.65,.205,0,.06,.015,3.68,'#f6ecdb'),bx(0,.205,side*1.8,9.36,.016,.05,'#f6ecdb')])],0,-2.8);
  for(let i=0;i<3;i++){
    const parts=[bx(0,0,0,5.0,.34,1.0,'#77868c')];
    for(let j=0;j<6;j++) parts.push(bx((j-2.5)*.77,.34,0,.68,.12,.56,'#5b838c'),bx((j-2.5)*.77,.46,-.25,.68,.49,.08,'#55808c'));
    r.put('grandstand row',parts,(i-1)*6.3,-10.35);
  }
  r.put('start console',[bx(0,0,0,1.58,.91,.62,'#3b5056'),bx(0,.92,0,1.4,.16,.55,'#67bab4'),
    bx(0,1.12,-.16,.98,.48,.09,'#102e3b')],0,4.42);
  r.back('timing board',0,4.3,6.9,1.5,'#254951');
  for(const x of [-7.6,0,7.6]){
    r.ceil('roof beam',[bx(x,5.92,-9.35,.13,.24,3.2,'#74818a'),bx(x,5.8,-9.25,.17,.08,2.6,'#fff3cf',{glow:true})]);
  }
  r.who(-2.25,4.95,{staff:true}).who(2,6,{staff:true}).who(5.4,5.6).who(-4.5,7).who(9.9,1.2).who(-9.65,-3.5);
  r.ex(-4.2,8,{walk:[4,8]}).ex(7.3,6.3);
  return r;
}

// Canadian Automotive Museum, 99 Simcoe Street South. Wood floor, angled cars, low ropes and freestanding labels.
// Photo: https://www.oshawa.ca/media/11ajb30r/canadian-automotive-museum.jpg
function classicCar(v:Exhibit):Part[]{
  const sporty=v.id==='bricklin', roadster=v.id==='special', metal=roadster?'#c3c7c6':'#d2aa62';
  if(sporty) return [...car(v.colour),bx(0,.54,1.71,1.78,.18,.83,v.colour,{rx:.14}),
    bx(0,.26,2.13,1.77,.19,.13,'#30343c'),bx(0,.91,-.12,1.54,.12,1.54,v.colour)];
  const p=[bx(0,.41,0,1.23,.29,3.83,'#332e31'),bx(0,.69,1.06,1.05,.64,1.7,v.colour),
    bx(0,.72,1.94,1.07,.62,.08,metal),bx(0,.75,1.995,.85,.49,.036,'#353635'),
    bx(0,.64,-.87,1.50,.51,1.57,v.colour),bx(0,1.04,-1.32,1.20,.46,.25,'#5c4439'),
    bx(0,1.31,.15,1.29,.42,.05,'#9bbdc0')];
  for(const x of [-.83,.83]){
    p.push(bx(x,.58,-.12,.27,.09,2.5,'#343438'),disc(x,1.19,1.91,.17,metal),disc(x,1.19,1.95,.12,'#f4e7c6'));
    for(const z of [-1.23,1.23]){
      p.push(wheel(x,.43,z,.43,.19,'#2d2b2a'),wheel(x*1.14,.43,z,.30,.04,metal),wheel(x*1.18,.43,z,.22,.045,'#473f39'));
      for(let i=0;i<4;i++)p.push(bx(x*1.21,.42-.21,z,.023,.42,.031,metal,{rx:i*Math.PI/4}));
    }
    if(!roadster) p.push(bx(x*.81,1.17,-1.12,.05,.86,.05,metal),bx(x*.81,1.17,.05,.05,.86,.05,metal));
  }
  if(!roadster)p.push(bx(0,2.02,-.54,1.53,.11,1.58,'#403b3c'));
  return p;
}
export function motorMuseum(){
  const r=new Rm(17,17,4.85);
  r.own=true; r.floor='#bd976c';r.wall='#b9ab96';r.lamp=false;
  exhibits.forEach((v,i)=>{
    const x=(i-1)*5.25;
    r.put(v.name,[...at(classicCar(v),0,0,-.18),...at(ropeLine(3.7,'#856d5a'),0,2.43),
      bx(1.48,0,1.74,.075,.76,.08,'#544b40'),bx(1.48,.76,1.74,.51,.35,.06,'#eadcaa')],x,-3.6);
  });
  for(const x of [-4.3,4.3])r.put('gallery bench',benchBack(2.43,'#805f48'),x,4.6,Math.PI);
  r.back('collection sign',0,3.16,7.9,1.05,'#35434a');
  for(const [i,z] of [-4.5,.1,4.25].entries())r.left('enamel tin sign',z,2.57,1.54,1.18,['#bb7046','#507487','#cda554'][i]);
  for(const x of [-5.3,0,5.3])r.ceil('exhibit spotlight rail',[bx(x,4.25,-3,.08,.10,6,'#4a4641'),
    ...[-5,-3,-1].map(z=>cy(x,4.04,z,.115,.22,'#f3db9c',{glow:true}))]);
  r.who(-6.55,1.55,{staff:true}).who(6.8,3.5,{staff:true}).who(-2.4,.85).who(2.46,1.85).who(.36,4.55).who(-1.52,5.8);
  r.ex(-1.8,3.1,{walk:[1.95,3.1]}).ex(5.6,1.21);
  return r;
}

