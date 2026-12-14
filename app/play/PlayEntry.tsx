'use client';
import { useEffect, useState, type ComponentType } from 'react';
import { deviceKeys, gameOrigin, messagePrefix, previousSiteOrigin, previousGameOrigin } from './deviceStorage';

import CityLoading from '../CityLoading';

export default function PlayEntry() {
  const [Game, setGame] = useState<ComponentType | null>(null);
  const [checkingSave, setCheckingSave] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    const start = () => import('../GameLoader').then(m => { if (active) setGame(() => m.default); }).catch(() => { if (active) setError(true); });
    const migrated = 'hoodhi:app-ready';
    const url = new URL(location.href);
    if (url.searchParams.get('party') === 'first') {
      try { sessionStorage.setItem('td:party', String(Date.now())); } catch { /* URL remains usable */ }
    }
    const returning = url.searchParams.get('restore') === 'previous-domain';
    if (returning) {
      url.searchParams.delete('restore');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    try {
      if (!returning || location.origin !== gameOrigin || localStorage.getItem(migrated) || localStorage.getItem('szlife3d_id') || localStorage.getItem('szlife3d_v1')) {
        void start();
        return () => { active = false; };
      }
    } catch { void start(); return () => { active = false; }; }

    setCheckingSave(true);
    const sources = [previousGameOrigin, previousSiteOrigin];
    let cleanup = () => {};
    const loadFrom = (index: number) => {
      if (!active) return;
      const origin = sources[index];
      if (!origin) {
        setCheckingSave(false);
        void start(); // The signed-in account can also restore its server save.
        return;
      }
      const frame = document.createElement('iframe');
      frame.hidden = true;
      frame.title = 'Restore your Toronto Days character';
      frame.src = origin + '/legacy-save?to=' + encodeURIComponent(gameOrigin);
      const next = () => { cleanup(); loadFrom(index + 1); };
      const receive = (ev: MessageEvent) => {
        if (ev.origin !== origin || ev.source !== frame.contentWindow) return;
        if (ev.data === 'hoodhi:bridge-ready') { frame.contentWindow?.postMessage('hoodhi:read-device', origin); return; }
        if (ev.data?.type !== 'hoodhi:device') return;
        const entries: unknown = ev.data.entries;
        if (!Array.isArray(entries) || !entries.some(entry => Array.isArray(entry) && ['szlife3d_id', 'szlife3d_v1'].includes(entry[0]) && typeof entry[1] === 'string')) { next(); return; }
        cleanup();
        const added: string[] = [];
        try {
          for (const entry of entries) {
            if (!Array.isArray(entry)) continue;
            const [key, value] = entry;
            if (typeof key !== 'string' || typeof value !== 'string' || !(deviceKeys.includes(key) || key.startsWith(messagePrefix))) continue;
            if (localStorage.getItem(key) !== null) continue;
            localStorage.setItem(key, value);
            added.push(key);
          }
          localStorage.setItem(migrated, '1');
          setCheckingSave(false);
          void start();
        } catch {
          for (const key of added) localStorage.removeItem(key);
          setError(true);
        }
      };
      const timer = window.setTimeout(next, 2500);
      cleanup = () => {
        clearTimeout(timer);
        window.removeEventListener('message', receive);
        frame.onerror = null;
        frame.remove();
      };
      frame.onerror = next;
      window.addEventListener('message', receive);
      document.body.appendChild(frame);
    };
    loadFrom(0);
    return () => { active = false; cleanup(); };
  }, []);
  if (Game) return <Game />;
  if (error) return <div className="loading"><section><h1>Couldn’t open your game</h1><p><button onClick={() => location.reload()}>Try again</button>.</p></section></div>;
  return <CityLoading stage={checkingSave ? "save" : "opening"} />;
}
