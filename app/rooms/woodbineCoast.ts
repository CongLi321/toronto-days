import { bx, cy, sp, type Part } from '../roomKit';

export const beachUmbrellas = [
  {x:-10.2,z:.7,color:'#c45d56'}, {x:.2,z:.6,color:'#4386ad'}, {x:-3.4,z:3,color:'#e7bd66'}
];
export function coastUmbrella(i:number){
  const side=i%2?1:-1;
  const x=side*(16+Math.floor(i/2)*3.9)+1.8*Math.sin(i*3.4), z=1+3.6*Math.sin(i*1.74);
  return {x:x+.7,z:z+.5,color:['#c05a58','#688db6','#e9bd69','#64a798'][i%4]};
}
export function woodbineCoast(): Part[] {
  const coast: Part[] = [];
  const sand = '#d6c69f';
  // Glints flatten towards the horizon. The swimming area and the dunes have no city pavement.
  for (let i=0;i<330;i++) {
    const x=150*Math.sin(i*73.83), z=-4-112*((i*79)%331)/331;
    coast.push(bx(x,.035,z,.3+(i%9)*.33,.009,.035+(i%4)*.018,i%3?'#add9df':'#cde8e9'));
  }
  for (let x=-70;x<=70;x+=.25) {
    coast.push(bx(x,.02,6.7,.244,.085,1.7,['#af9474','#b89f7e','#b19a7b'][Math.round((x+70)*4)%3]));
    if (x%5===0) coast.push(cy(x,.1,7.65,.075,.8,'#827565'));
  }
  for (let i=0;i<80;i++) {
    const x=(i%40-20)*3.7+Math.sin(i)*.95;
    const z=39+Math.floor(i/40)*5+Math.cos(i*3.3)*2;
    coast.push(cy(x,0,z,.23,2.1,'#866c4b'),sp(x,3.1,z,1.6+.6*Math.abs(Math.sin(i)),['#668556','#789664','#527d58'][i%3]));
  }
  for (let i=0;i<22;i++) {
    const u=coastUmbrella(i), x=u.x-.7, z=u.z-.5;
    coast.push(bx(x,.01,z,1,.04,1.8,u.color,{ry:.23*i}),cy(u.x,.03,u.z,.035,1.82,'#976e50'));
    coast.push(sp(x,.28,z-.44,.16,'#b77d58'),bx(x,.05,z,.43,.2,.68,'#e1a17f'));
  }
  // The wooded headland wraps around the eastern end of the bay.
  for (let i=0;i<32;i++) {
    const z=-3-i*1.32, x=28+.022*i*i+1.2*Math.sin(i*.19);
    coast.push({g:'sph',p:[x+4,-.22,z],s:[5.6,.55,2.1],c:sand});
    for(let j=0;j<3;j++){
      const size=.7+.6*Math.abs(Math.sin(i*6.7+j)),tx=x+j*2.3+.8*Math.sin(i*3+j),tz=z+.55*Math.cos(i+j*2);
      if ((i+j)%6===1) continue;
      coast.push(cy(tx,.08,tz,.13,1.25,'#807559'),{g:'sph',p:[tx,1.35+size*.3,tz],s:[size,size*(.85+.25*j),size],c:['#698165','#748f69','#8b9c73','#587b68'][(i+2*j)%4]});
    }
  }
  for(const [x,z] of [[-18,-43],[-39,-59],[11,-71]]){
    coast.push(bx(x,.06,z,1.65,.3,.58,'#e5e7e3'),cy(x,.21,z,.035,2.6,'#a9b4b9'));
    for(let i=0;i<9;i++)coast.push(bx(x+.05+(8-i)*.058,.46+i*.23,z,.12+(8-i)*.115,.24,.04,'#f5f3e8'));
  }
  // Striped blankets break up the larger stretch between the lifeguard hut and the boardwalk.
  for (const [x,z,c] of [[-10,3,'#548fac'],[10,3.8,'#d36f60'],[11.2,.5,'#759d86'],[-9.5,-.3,'#ca9d56']] as const) {
    coast.push(bx(x,.006,z,.84,.012,1.6,c),bx(x,.019,z-.52,.82,.006,.1,'#f6edda'),bx(x,.019,z+.48,.82,.006,.1,'#f6edda'));
  }
  return coast;
}
