'use client';
import { useSyncExternalStore } from 'react';
import { isBgm, isMuted, setBgm, setMuted, subscribeSound } from './sfx';

export default function MusicButton({ className }: { className: string }) {
  const muted = useSyncExternalStore(subscribeSound, isMuted, () => false);
  const music = useSyncExternalStore(subscribeSound, isBgm, () => true);
  const playing = music && !muted;
  const label = muted ? 'Unmute sound and play background music' : playing ? 'Turn off background music' : 'Turn on background music';
  function toggle() {
    setBgm(!playing);
    if (muted) setMuted(false);
  }
  return <button type="button" className={className + (playing ? ' on' : '')} title={label} aria-label={label} aria-pressed={playing} onClick={toggle}>{playing ? '🔊' : '🔈'}</button>;
}
