import { stadiumDistrict } from './stadiumDistrict';
import { P, Rm, benchBack, bx, cy, sp, type Part } from '../roomKit';

const RED = '#af1737', BLACK = '#22232b', IVORY = '#fff4de', MAPLE = '#e0ad75';

// Hoop rims and court markings sit horizontally on the maple floor.
function arc(x: number, y: number, z: number, radius: number, start: number, end: number, width: number, colour: string): Part[] {
  const steps = Math.ceil((end - start) * 5);
  return Array.from({length:steps}, (_, i) => {
    const theta = start + (i + .5) * (end - start) / steps;
    const length = 2 * radius * Math.sin((end - start) / (2 * steps));
    return bx(x + radius * Math.cos(theta), y, z + radius * Math.sin(theta), length + width/3, y > 1 ? width/2 : .008, width, colour, {ry:P/2-theta});
  });
}

function basket(): Part[] {
  return [bx(-.15,0,0,1.0,.52,1.05,BLACK), bx(0,.5,0,.32,2.55,.44,RED),
    bx(.72,2.96,0,1.6,.16,.18,BLACK), bx(1.45,2.74,0,.09,1.12,1.85,'#b6d4d9'),
    bx(1.5,2.73,0,.06,.08,1.88,IVORY), ...arc(1.82,2.86,0,.29,0,2*P,.065,'#ff7038'),
    ...Array.from({length:8},(_,i) => cy(1.82 + Math.cos(i*P/4)*.22,2.48,Math.sin(i*P/4)*.22,.017,.38,IVORY)),
    bx(1.45,3.9,0,.19,.55,.82,BLACK), bx(1.56,4.03,0,.015,.17,.47,'#ffaf41',{glow:true})];
}

export function raptorsArena(): Rm {
  const r = new Rm(36, 28, 9);
  r.own = true; r.walls = 'none'; r.floor = '#33313b'; r.wall = '#28252e'; r.lamp = false;
  r.light = {amb:1.3,point:12,tint:'#fff2df'};
  r.fog = [85,300];
  r.flat('maple hardwood',0,0,27.5,14.5,MAPLE);
  for (let i=0;i<13;i++) r.flat('maple floorboard',-12+i*2,0,.96,14.4,'#e7b982',.027);
  r.flat('half court',0,0,.09,14,IVORY,.045);
  for (const z of [-7,7]) r.flat('sideline',0,z,27,.1,IVORY,.046);
  r.put('centre circle',arc(0,.055,0,1.58,0,P*2,.09,BLACK),0,0,0,'flat');
  for (const x of [-.56,0,.56]) r.put('claw stripe',[bx(x,.059,0,.25,.008,1.9,RED,{ry:-.34})],0,0,0,'flat');
  for (const side of [-1,1]) {
    r.flat('baseline',13.46*side,0,.1,14,IVORY,.048);
    r.flat('painted key',10.9*side,0,5.0,3.7,RED,.050);
    const start = side===-1 ? -P/2 : P/2;
    r.put('three point line',arc(12.1*side,.058,0,6.1,start,start+P,.09,IVORY),0,0,0,'flat');
    r.put('free throw circle',arc(8.4*side,.060,0,1.85,0,P*2,.085,IVORY),0,0,0,'flat');
    r.put('arena basket',basket(),side*14.05,0,side===-1?0:P);
  }

  // Split the raked bank into three sections with two aisles for spectators.
  for (const x of [-10,0,10]) {
    const seats: Part[] = [];
    for (let row=0;row<4;row++) {
      const h=.35+row*.58, z=-row*.94;
      seats.push(bx(0,0,z,8.7,h,.94,'#555360'));
      for (let i=0;i<9;i++) {
        const sx=(i-4)*.89;
        seats.push(bx(sx,h,z,.68,.12,.57,RED),bx(sx,h+.1,z-.28,.68,.44,.10,RED));
      }
    }
    r.put('lower bowl seats',seats,x,-9);
    for (const [row,offset] of [[1,-2],[2,0],[3,2]]) {
      r.extras.push({x:x+offset*.89,z:-9-row*.94,y:.35+row*.58+.12-.4,ry:0,a:'Sitting',on:true});
    }
  }

  r.ceil('centre hung video board',[bx(0,5.85,0,6.3,2.85,4.4,BLACK),
    bx(0,5.65,0,6.45,.2,4.55,RED), bx(0,8.7,0,6.45,.22,4.55,BLACK)]);
  r.far(stadiumDistrict('raptors'));
  r.put('team bench',benchBack(4.6,RED),-7.6,8.8,P);
  r.put('team bench',benchBack(4.6,BLACK),7.6,8.8,P);
  r.put('scorer table',[bx(0,0,0,3.9,.91,.72,BLACK),bx(0,.17,-.37,3.65,.5,.04,RED)],0,9);
  const balls=[-0.54,0,.54].map(x=>sp(x,.82,0,.23,'#d87937'));
  r.put('practice ball rack',[bx(0,.54,0,1.75,.09,.53,BLACK),bx(-.8,0,0,.08,.76,.46,BLACK),bx(.8,0,0,.08,.76,.46,BLACK),...balls],-11.7,8.8);
  for (const x of [-8,0,8]) r.ceil('arena light strip',[bx(x,8.5,-6,4,.08,.25,'#fff5dc',{glow:true})]);
  r.who(-11.6,7.65,{staff:true}).who(.1,7.7,{staff:true});
  r.who(-8.4,.5,{a:'Jump',wear:4}).who(4.2,-2.1,{wear:0}).who(7.1,3,{wear:4}).who(-4.1,-4.2,{wear:0});
  r.ex(-3.4,3,{a:'Run',walk:[1.4,3],wear:4}).ex(3.7,-3.7,{wear:0});
  r.move([sp(0,0,0,.17,'#d87937')],[4.1,.31,-2.1],[4.1,1.2,-2.1],.9,{mode:'swing'});
  return r;
}
