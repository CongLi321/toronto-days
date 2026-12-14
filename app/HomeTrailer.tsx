'use client';
import { useRef } from 'react';
import styles from './welcome.module.css';

export default function HomeTrailer({ playUrl }: { playUrl: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const file = '/promo/meet-me-in-toronto.mp4?v=city-tour';
  return (
    <>
      <a
        href={file}
        className={styles.trailerLink}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey ||
            !dialog.current?.showModal
          )
            return;
          event.preventDefault();
          if (video.current) {
            video.current.poster = window.matchMedia('(max-aspect-ratio: 4/5)').matches
              ? '/promo/toronto-days/meet-in-toronto-mobile.webp'
              : '/promo/meet-me-in-toronto.webp?v=city-tour';
          }
          dialog.current.showModal();
          void video.current?.play().catch(() => {});
        }}
      >
        <span aria-hidden="true">▷</span> Watch trailer
      </a>
      <dialog
        ref={dialog}
        className={styles.trailerDialog}
        aria-label="Toronto Days gameplay trailer"
        onClose={() => {
          video.current?.pause();
          if (video.current) video.current.currentTime = 0;
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div>
          <header>
            <b>Toronto Days</b>
            <a className={styles.trailerPlay} href={playUrl}>
              Play now ↗
            </a>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close trailer">
              ×
            </button>
          </header>
          <video
            ref={video}
            controls
            playsInline
            preload="none"
            width="1440"
            height="810"
            aria-label="15-second Toronto Days gameplay trailer"
            aria-describedby="trailer-description"
          >
            <source
              media="(max-aspect-ratio: 4/5)"
              src="/promo/toronto-days/meet-in-toronto-mobile.mp4"
              type="video/mp4"
            />
            <source src={file} type="video/mp4" />
            <a href={file}>Open trailer</a>
          </video>
          <p hidden id="trailer-description">
            Music plays over game footage of Rogers Centre, Chinatown, the Raptors’ court, Port Credit
            and Niagara Falls. Play together at torontodays.com.
          </p>
        </div>
      </dialog>
    </>
  );
}
