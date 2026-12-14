'use client';
import { useEffect, useRef, useState } from 'react';
import { galleryAtlas, galleryWorks } from './galleryWorks';
import './gallery.css';

export default function GalleryGuide() {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setIndex] = useState(0);
  const show = (index: number) => { setIndex(index); ref.current?.showModal(); };
  useEffect(() => {
    const pick = (e: Event) => show((e as CustomEvent<number>).detail);
    window.addEventListener('gallery-art',pick);
    return () => window.removeEventListener('gallery-art',pick);
  },[]);
  const next = (offset: number) => setIndex(k => (k+offset+galleryWorks.length)%galleryWorks.length);
  return <dialog className="gallery-guide" ref={ref} aria-label="Gallery collection" onKeyDown={e=>{
      if (e.key==='ArrowRight') next(1); if(e.key==='ArrowLeft') next(-1);
    }}>
      <div className="gallery-head"><span>McMichael Gallery</span><button aria-label="Close collection" onClick={()=>ref.current?.close()}>×</button></div>
      <div className="gallery-repro" role="img" aria-label={galleryWorks[i][0]} style={{backgroundImage:'url('+galleryAtlas+')',backgroundPosition:(i%3)*50+'% '+Math.floor(i/3)*50+'%'}} />
      <div className="gallery-caption" aria-live="polite"><div><h2>{galleryWorks[i][0]}</h2><small>Toronto Days Originals · {galleryWorks[i][1]}</small></div><span>{i+1} / {galleryWorks.length}</span></div>
      <div className="gallery-pager"><button onClick={()=>next(-1)}>← Previous</button><button onClick={()=>next(1)}>Next →</button></div>
    </dialog>;
}
