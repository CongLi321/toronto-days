import { bx, cy, sp, type Part } from '../roomKit';

export type Stadium = 'raptors' | 'ballpark';

// Beyond the back of the stands: complete city blocks, not freestanding screens in the sky.
export function stadiumDistrict(venue: Stadium): Part[] {
  const hoops = venue === 'raptors';
  const out: Part[] = [bx(0,-.7,0,290,.4,290,'#a5aaac')];
  for (const side of [-1,1]) {
    out.push(bx(side*47,-.31,0,7,.10,230,'#4a5057'),bx(0,-.31,side*45,88,.10,6,'#4a5057'));
    for (let i=-9;i<=9;i++) {
      out.push(bx(side*47,-.19,i*8,.12,.035,3,'#e9d498'));
      if (Math.abs(i)<5) out.push(bx(i*8,-.19,side*45,3,.035,.12,'#e9d498'));
    }
  }
  for (let col=-4;col<=4;col++) for (let row=-4;row<=4;row++) {
    if (Math.abs(col)<3 && Math.abs(row)<3) continue;
    const n=Math.abs(col*13+row*7), x=col*21+Math.sin(n)*2, z=row*21, w=8+n%6, d=8+n%4;
    if (!hoops && z<0 && Math.abs(x)<30) continue;
    const h=6+n%23, facade=['#6e8997','#8a989e','#8195a0','#a4988a'][n%4];
    out.push(bx(x,-.2,z,w,h,d,facade),bx(x,h-.2,z,w+.18,.35,d+.18,'#536976'));
    for(let y=2;y<h-1;y+=2.7) out.push(bx(x,y,z+.01,w+.04,.65,d+.04,'#a7bac1'));
  }
  if (hoops) {
    // Maple Leaf Square plaza and the twin glass towers on its far side.
    out.push(bx(-5,-.16,-36,38,.18,11,'#c1b9ae'));
    for (const x of [-12,8]) {
      out.push(bx(x,0,-52,7.4,25,8,'#7e9caa'), bx(x,25,-52,6.8,1.3,7.3,'#6b8190'));
      for(let y=2;y<25;y+=2) out.push(bx(x,y,-52,7.6,.2,8.2,'#c8ccca'));
    }
    for (let k=0;k<7;k++) out.push(bx(-20+k*4.6,.1,-36,.95,.85,.95,'#5c625e'),sp(-20+k*4.6,1.86,-36,1,'#678864'));
  } else {
    const x=21,z=-69;
    out.push(cy(x,-.2,z,1.4,23,'#c5c6bd'),cy(x,22.8,z,2.6,.9,'#989b96'),
      cy(x,23.7,z,2.85,1.5,'#8295a1'), cy(x,25.2,z,2.5,.55,'#d65c61'),
      cy(x,25.75,z,.97,7.2,'#c4c5c0'),cy(x,32.95,z,.6,1,'#959eaa'),
      cy(x,33.95,z,.20,6.9,'#d3d5d2'),cy(x,40.85,z,.11,1.8,'#c56a6d'));
  }
  if (!hoops) for (const part of out) if (part.p[0] === 21 && part.p[2] === -69) {
    part.p[1] *= .64; part.s[1] *= .64;
  }
  return out;
}
