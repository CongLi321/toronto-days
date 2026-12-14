import * as THREE from 'three';
import type { Stadium } from './rooms/stadiumDistrict';

function painted(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function random(seed: number) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
}

export function crowdArt(venue: Stadium) {
  const hoops = venue === 'raptors', rand = random(42);
  const palette = hoops ? ['#c33446','#e34958','#f2ebe2','#a4a2a1','#34323b','#562a39'] : ['#497eb8','#cedced','#e1e6e7','#294b84','#4870a6','#d64d50'];
  const texture = painted(768,256,g => {
    g.fillStyle = hoops ? '#382d35' : '#243e59'; g.fillRect(0,0,768,256);
    for (let row=0;row<8;row++) {
      const y=row*32;
      g.fillStyle = hoops ? '#79505b' : '#567996'; g.fillRect(0,y+29,768,3);
      for (let col=0;col<37;col++) {
        const x=31+col*19+(row%2)*3;
        g.fillStyle=hoops?'#9a2c40':'#386495';g.fillRect(x,y+14,15,14);
        if(rand()<.088) continue;
        const dx=x+Math.floor(rand()*4)-1, h=3*rand();
        g.fillStyle=palette[Math.floor(rand()*palette.length)];g.beginPath();
        g.roundRect(dx,y+13-h,14,15+h,[6,6,1,1]);g.fill();
        g.fillStyle=['#ad795c','#e3b693','#815a46','#c5916c'][Math.floor(rand()*4)];
        g.fillRect(dx+4,y+5-h,7,9);
        g.fillStyle=['#332f30','#5a453a','#b09368','#353742'][Math.floor(rand()*4)];
        g.fillRect(dx+3,y+3-h,9,4);
        if(rand()<.23){g.fillStyle='#e7dfd2';g.fillRect(dx+6,y+18,3,5);}
      }
      g.fillStyle='#a0a09b';g.fillRect(5,y+27,18,3);
    }
  });
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function stadiumScreen(venue: Stadium) {
  const hoops = venue === 'raptors';
  return painted(1024,420,g=>{
    const grad=g.createLinearGradient(0,0,1024,420);
    grad.addColorStop(0,hoops?'#240c1d':'#07274d');grad.addColorStop(1,hoops?'#ab1538':'#1668a3');
    g.fillStyle=grad;g.fillRect(0,0,1024,420);
    g.save();g.globalAlpha=.13;g.strokeStyle='#ffffff';g.lineWidth=12;
    for(let x=-300;x<1200;x+=74){g.beginPath();g.moveTo(x,420);g.lineTo(x+320,0);g.stroke();}g.restore();
    g.textAlign='center';g.fillStyle='#f6f3ed';g.font='bold 35px Arial';g.fillText('T O R O N T O',512,72);
    g.font='900 135px Arial';g.fillText(hoops?'RAPTORS':'BLUE JAYS',512,212,950);
    g.fillStyle=hoops?'#da284f':'#167cc0';g.fillRect(0,250,1024,11);
    g.fillStyle='#0c1620';g.fillRect(0,261,1024,159);
    g.font='bold 53px Arial';g.fillStyle='#f9f0d7';g.fillText(hoops?'TOR   0      12:00      0   AWAY':'TOR    0       •       0    VIS',512,333);
    g.font='bold 27px Arial';g.fillStyle='#c4d0da';g.fillText(hoops?'SCOTIABANK ARENA   /   Q1':'ROGERS CENTRE   /   FIRST INNING',512,392);
  });
}

export function mapleCourt() {
  return painted(1536,816,g=>{
    g.scale(1536/28,816/15);g.translate(14,7.5);
    g.fillStyle='#ba8a55';g.fillRect(-14,-7.5,28,15);
    const rand=random(12);
    for(let row=0;row<50;row++){
      const y=-7.5+row*.3;
      for(let x=-17+rand()*3;x<14;x+=2.8) {
        g.fillStyle=['#dbb27d','#ddb780','#e1b983','#e2be88','#d7ae77'][Math.floor(rand()*5)];
        g.fillRect(x,y,2.795,.298);
      }
    }
    g.fillStyle='#a91835';
    for(const side of [-1,1]){
      g.fillRect(side<0?-14:13.36,-7.5,.64,15);
      g.fillRect(side<0?-13.36:8.22,-1.8,5.14,3.6);
    }
    g.strokeStyle='#fff5e0';g.lineWidth=.065;
    const circle=(x:number,y:number,r:number,a=0,b=2*Math.PI)=>{g.beginPath();g.arc(x,y,r,a,b);g.stroke();};
    g.strokeRect(-13.34,-6.94,26.68,13.88);g.beginPath();g.moveTo(0,-6.94);g.lineTo(0,6.94);g.stroke();
    for(const side of [-1,1]){
      const x=12.14*side, angle=side<0?-Math.PI/2:Math.PI/2;
      circle(x,0,6.08,angle,angle+Math.PI);
      g.beginPath();for(const z of [-6.08,6.08]){g.moveTo(13.34*side,z);g.lineTo(x,z);}g.stroke();
      circle(8.22*side,0,1.8);g.strokeRect(side<0?-13.34:8.22,-1.8,5.12,3.6);
      g.save();g.translate(side*13.65,0);g.rotate(side*Math.PI/2);g.textAlign='center';g.fillStyle='#fff5e0';g.font='bold .38px Arial';g.fillText('TORONTO RAPTORS',0,.14);g.restore();
    }
    g.fillStyle='#ae1638';g.beginPath();g.arc(0,0,1.85,0,2*Math.PI);g.fill();
    g.save();g.clip();g.rotate(.25);g.fillStyle='#fff4df';
    for(const x of [-.72,0,.72]){g.beginPath();g.moveTo(x-.46,1.95);g.quadraticCurveTo(x+.4,.02,x+.34,-2.1);g.quadraticCurveTo(x-.38,-.85,x-.46,1.95);g.fill();}g.restore();
  });
}


export function baseballField() {
  return painted(1200,1068,g => {
    g.scale(1200/36,1068/32);g.translate(18,16);
    g.fillStyle='#629655';g.fillRect(-18,-16,36,32);
    for(let i=-28;i<28;i+=3.2){g.save();g.rotate(-.18);g.fillStyle='#72a35d';g.fillRect(i,-22,1.6,48);g.restore();}
    const home=11.5, cx=0, cz=5.5;
    const path=(points:number[][],fill:string)=>{g.fillStyle=fill;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
    // A single dirt apron runs between the bases and curves towards the shortstop and second baseman.
    g.fillStyle='#bf865c';g.beginPath();g.moveTo(0,home+.68);g.lineTo(-7.4,4.8);
    g.bezierCurveTo(-8.4,-3,8.4,-3,7.4,4.8);g.closePath();g.fill();
    path([[0,home-.68],[-5.15,cz],[cx,-.1],[5.15,cz]],'#74a563');
    function disc(x:number,y:number,r:number,c:string){g.beginPath();g.fillStyle=c;g.arc(x,y,r,0,Math.PI*2);g.fill();}
    disc(0,cz,.78,'#bf865c');disc(0,home,.88,'#c58c60');
    g.strokeStyle='#f6efda';g.lineWidth=.064;g.beginPath();g.moveTo(-18,home-18);g.lineTo(0,home);g.lineTo(18,home-18);g.stroke();
    g.fillStyle='#fbf6e8';g.fillRect(-.22,cz-.055,.44,.11);
    path([[-.15,home-.17],[.15,home-.17],[.15,home+.03],[0,home+.18],[-.15,home+.03]],'#fff6e4');
    for(const [x,z] of [[-6,cz],[6,cz],[0,cz-6]]){
      g.save();g.translate(x,z);g.rotate(Math.PI/4);g.fillRect(-.17,-.17,.34,.34);g.restore();
    }
    g.strokeRect(-.56,home-.4,.32,.72);g.strokeRect(.24,home-.4,.32,.72);
    g.fillStyle='#bf895d';g.fillRect(-18,-16,36,.8);
  });
}
