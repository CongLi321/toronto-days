import {art, cardTitle, habits, homes, items, type Room} from './model';

async function picture(src:string) {
  const img=new Image();
  img.src=src;
  await img.decode();
  return img;
}
// Render the same picks into a portable postcard, including a split illustration for different homes.
export async function renderCard(room:Room) {
  const canvas=document.createElement('canvas');
  canvas.width=1000; canvas.height=960;
  const c=canvas.getContext('2d');
  if(!c) throw new Error('Your browser could not create the postcard.');
  c.fillStyle='#fff8e9'; c.fillRect(0,0,1000,960);
  const split=!!room.guest && room.host.home!==room.guest.home;
  const choices=split?[room.host,room.guest!]:[room.host];
  const pictures=await Promise.all(choices.map(s=>picture(art(s.home))));
  pictures.forEach((img,index)=>{
    const w=1000/pictures.length,h=520,scale=Math.max(w/img.width,h/img.height);
    c.save(); c.beginPath(); c.rect(index*w,0,w,h); c.clip();
    c.drawImage(img,index*w+(w-img.width*scale)/2,(h-img.height*scale)/2,img.width*scale,img.height*scale); c.restore();
  });
  if(split){c.fillStyle='#fff8e9';c.fillRect(497,0,6,520);}
  if(room.furnishing) {
    const piece=await picture('/promo/roommates/'+room.furnishing+'.webp');
    c.drawImage(piece,625,276,335,224);
  }
  c.fillStyle='#943421';c.font='bold 24px sans-serif';c.fillText('TORONTO DAYS  /  MOVING CARD',50,580);
  c.fillStyle='#18322c';c.font='bold 57px Georgia';c.fillText(cardTitle(room),50,665,905);
  c.font='32px sans-serif';
  const rows=[room.host,...(room.guest?[room.guest]:[])];
  rows.forEach((pick,i)=>c.fillText((i?'Guest':'Host')+'  ·  '+homes[pick.home].short+'  ·  '+habits[pick.habit].name,50,738+i*52,904));
  if(room.furnishing){c.font='bold 30px sans-serif';c.fillText('First piece  ·  '+items[room.furnishing],50,851);}
  c.fillStyle='#183e35';c.fillRect(0,886,1000,74);c.fillStyle='white';c.font='bold 26px sans-serif';
  c.fillText('Pick up your keys  ·  torontodays.com/roommates',50,933);
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw new Error('Your browser could not export the postcard.');
  return new File([blob],'Toronto-Days-moving-card.png',{type:'image/png'});
}
export async function downloadCard(room:Room) {
  const file=await renderCard(room);
  const url=URL.createObjectURL(file),link=document.createElement('a');
  link.href=url;link.download='Toronto-Days-moving-card.png';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
