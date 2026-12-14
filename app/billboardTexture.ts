import * as THREE from 'three';
import { POSTERS, posterAt, watchPosterSchedule } from './billboardPosters';

const textures = new Map<string,THREE.CanvasTexture>();
const images = new Map<string,Promise<HTMLImageElement>>();

function loadArt(src: string) {
  let pending = images.get(src);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve,reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Billboard image unavailable'));
      img.src = src;
    });
    images.set(src,pending);
  }
  return pending;
}

// The finite catalogue shares one GPU texture per poster and orientation.
export function posterTexture(index: number, tall = false) {
  const id = index % POSTERS.length, key = id + (tall ? 't' : 'w');
  const cached = textures.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  const w = canvas.width = tall ? 320 : 768, h = canvas.height = tall ? 608 : 324;
  const g = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  textures.set(key,tex);
  function paintPoster() {
    const poster = posterAt(id);
    g.fillStyle = poster.paper; g.fillRect(0,0,w,h);
    g.fillStyle = poster.ink; g.textBaseline = 'middle'; g.textAlign = 'center';
    g.font = '900 44px Arial'; g.fillText(poster.brand,w/2,h*.45,w*.9);
    g.font = 'bold 21px Arial'; g.fillText(poster.title,w/2,h*.62,w*.9);
    tex.needsUpdate = true;
    void loadArt(poster.image).then(img => {
      if (poster !== posterAt(id)) return;
      const ratio = img.naturalWidth / img.naturalHeight;
      if (tall || ratio > 1.5) {
        const scale = Math.min(w/img.naturalWidth,h/img.naturalHeight);
        const iw = img.naturalWidth*scale, ih = img.naturalHeight*scale;
        g.fillStyle = poster.paper; g.fillRect(0,0,w,h);
        g.drawImage(img,(w-iw)/2,(h-ih)/2,iw,ih);
        if (tall && ratio > 1.5) {
          g.fillStyle = poster.ink; g.font = '900 38px Arial'; g.fillText(poster.brand,w/2,h*.22,w*.9);
          g.font = 'bold 23px Arial'; g.fillText(poster.title,w/2,h*.76,w*.9);
        }
      } else {
        // Recompose the portrait campaign for a roadside display, with its illustration beside the headline.
        g.fillStyle = poster.paper; g.fillRect(0,0,w,h);
        const split = Math.round(w*.49);
        g.drawImage(img,0,img.height*.31,img.width,img.height*.54,split,0,w-split,h);
        g.textAlign = 'left'; g.fillStyle = poster.ink;
        g.font = '900 59px Arial'; g.fillText(poster.brand,24,h*.28,split-48);
        g.font = 'bold 37px Arial';
        const words=poster.title.split(' '); let row='', y=h*.57;
        for (const word of words) {
          const line = row ? row+' '+word : word;
          if (row && g.measureText(line).width > split-42) { g.fillText(row,24,y); y+=44; row=word; }
          else row=line;
        }
        g.fillText(row,24,y);
      }
      tex.needsUpdate = true;
    }).catch(() => { /* The drawn title remains readable while the device is offline. */ });
  }
  paintPoster();
  if (POSTERS[id].id === 'bell') watchPosterSchedule(paintPoster);
  return tex;
}
