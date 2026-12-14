'use client';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { getNet, onMsg, send } from './net';
import { composerUrl, mediaTarget, socialTargets, type SocialTarget } from './socialLinks';

export type ShareImage = { url: string; file: File | null };
const pending = new Map<string,(id: string | null) => void>();
onMsg.set('share.preview.result', m => pending.get(String(m.request))?.(typeof m.id === 'string' && /^[\w-]{12}$/.test(m.id) ? m.id : null));

async function makePreview(src: string, caption: string, link: string): Promise<string | null> {
  if (getNet().status !== 'on') return null;
  const photo = new Image();
  photo.src = src;
  await photo.decode();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let size = Math.min(1100, Math.max(photo.width,photo.height));
  let jpeg = '';
  while (size >= 240) {
    const scale = size / Math.max(photo.width, photo.height);
    canvas.width = Math.max(1,Math.round(photo.width*scale));
    canvas.height = Math.max(1,Math.round(photo.height*scale));
    ctx.fillStyle = '#fff'; ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(photo,0,0,canvas.width,canvas.height);
    jpeg = canvas.toDataURL('image/jpeg', .82);
    if (jpeg.length < 122880) break;
    size *= .78;
  }
  if (!jpeg || jpeg.length >= 122880) return null;
  const request = crypto.randomUUID();
  return new Promise(resolve => {
    const finish = (id: string | null) => {
      pending.delete(request); clearTimeout(timer);
      resolve(id ? (process.env.NODE_ENV === 'production' ? 'https://torontodays.com' : location.origin) + '/s/' + id : null);
    };
    const timer = setTimeout(() => finish(null), 5000);
    pending.set(request, finish);
    const dest = new URL(link);
    if (process.env.NODE_ENV !== 'production' && dest.origin === location.origin) {
      dest.protocol = 'https:'; dest.host = 'app.torontodays.com'; dest.port = '';
    }
    if (!send({t:'share.preview', request, caption, link:dest.href, img:jpeg})) finish(null);
  });
}

export function downloadMedia(url: string, name: string) {
  const a=document.createElement('a');
  a.href=url; a.download=name; document.body.append(a); a.click(); a.remove();
}

type Props = { target: SocialTarget; caption: string; link: string; image?: ShareImage | null; filename: string; className?: string; feedback: (message:string)=>void; clip?: {url:string; ext:string} | null };
export default function ComposerLink({target,caption,link,image,filename,className,feedback,clip}: Props) {
  const name = socialTargets.find(t=>t.id===target)!.name;
  const preview = useRef<string | null>(null);
  const [busy,setBusy] = useState(false);
  useEffect(()=>{preview.current=null;},[image?.url,caption,link]);
  const click = (event: MouseEvent<HTMLAnchorElement>) => {
    if (busy) {event.preventDefault();return;}
    if (mediaTarget(target)) {
      if (image && (target==='instagram' || clip)) {
        downloadMedia(clip?.url || image.url, clip ? filename.replace(/\.[^.]+$/,'')+'.'+clip.ext : filename);
      }
      const message = caption+'\n'+link;
      void navigator.clipboard?.writeText(message).then(()=>feedback('Caption and link copied.'),()=>feedback('Use Copy caption & link to paste your text.'));
      return;
    }
    if (!image || preview.current || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const tab = window.open('about:blank','_blank');
    if (!tab) {feedback('Attach the downloaded image to include it in your post.');return;}
    event.preventDefault();
    tab.opener = null;
    tab.document.title = 'Opening '+name; tab.document.body.textContent = 'Preparing your Toronto Days card for '+name+'…';
    setBusy(true);
    void makePreview(image.url,caption,link).catch(()=>null).then(url=>{
      if (url) preview.current=url;
      else feedback('Opened with your game link. You can attach the downloaded image.');
      if (!tab.closed) tab.location.replace(composerUrl(target,caption,url || link));
    }).finally(()=>setBusy(false));
  };
  return <a className={className} href={composerUrl(target,caption,preview.current || link)} target="_blank" rel="noopener noreferrer" aria-busy={busy} onClick={click}>{busy ? 'Preparing…' : 'Share on '+name}</a>;
}
