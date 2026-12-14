'use client';
// The view switch on the right edge while you are inside a place (2026-11-28): Above (the whole place from outside, drag to turn it) and Inside (close behind your own character).
// It only asks RoomCam.tsx for a view; the camera itself decides and reports back which one it is in (zooming all the way out also lands in Above).
import { setCamMode, useCamMode, type CamMode } from './RoomCam';

const MODES: { id: CamMode; icon: string; name: string; hint: string }[] = [
  { id: 'above', icon: '🏠', name: 'Above', hint: 'See the whole place from above. Drag to look around it' },
  { id: 'inside', icon: '🧍', name: 'Inside', hint: 'Walk around inside, close behind yourself' },
  { id: 'eyes', icon: '👁️', name: 'Eyes', hint: 'See through your own eyes. Drag to look around' },
];
export default function CamModes() {
  const now = useCamMode();
  return (
    <div role="group" aria-label="Camera view" style={{ position: 'fixed', right: 'calc(12px + env(safe-area-inset-right, 0px))', top: '38%', zIndex: 30, display: 'flex', flexDirection: 'column', gap: 4, padding: 5, borderRadius: 22, background: 'rgba(255,255,255,.94)', boxShadow: '0 6px 22px rgba(20,24,40,.22)' }}>
      {MODES.map((m) => (
        <button key={m.id} title={m.hint} aria-pressed={now === m.id} onClick={() => setCamMode(m.id)}
          style={{ width: 60, padding: '8px 0 6px', border: 0, borderRadius: 17, cursor: 'pointer', font: 'inherit', fontSize: 12, fontWeight: 700, lineHeight: 1.25, color: '#1b2033', background: now === m.id ? '#dcc8ff' : 'transparent' }}>
          <span style={{ display: 'block', fontSize: 20 }} aria-hidden="true">{m.icon}</span>{m.name}
        </button>
      ))}
    </div>
  );
}
