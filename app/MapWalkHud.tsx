'use client';
// The buttons of a walk across the city map (3D part: MapWalk.tsx): a pill at the top saying where to and how far is left,
// with Skip (arrive right away, the same as skipping a ride) and Cancel (stay where you are, nothing charged);
// The distance is read from the route without re-rendering the scene.
import { useEffect, useRef } from 'react';
import { arriveMapWalk, cancelMapWalk, dropMapWalk, useMapWalk, walkLive, walkMetres } from './walkMap';
import { useGame } from './store';
import './mapwalk.css';

export default function MapWalkHud() {
  const walk = useMapWalk(), mode = useGame((s) => s.mode), dist = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!walk) return; document.body.classList.add('is-mapwalk');
    const show = () => { if (dist.current) dist.current.textContent = walkMetres(walkLive.dist).toLocaleString('en-CA'); };
    show(); const id = setInterval(show, 200);
    return () => { clearInterval(id); document.body.classList.remove('is-mapwalk'); };
  }, [walk]);
  /* the map went away under the walk (an invitation accepted, a forced move): the walk is off, nothing else changes */
  useEffect(() => { if (walk && mode !== 'map') dropMapWalk(); }, [walk, mode]);
  if (!walk || mode !== 'map') return null;
  return (
    <div className="mw">
      <div className="mw-pill">
        <b>🚶 Walking to {walk.toName} · <span ref={dist}>…</span> m</b>
        <button data-skip onClick={arriveMapWalk} title="Arrive right away">⏭ Skip</button>
        <button data-cancel onClick={cancelMapWalk} title="Stay where you are; nothing is charged">✕ Cancel</button>
      </div>
    </div>
  );
}
