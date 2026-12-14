import { deviceKeys, gameOrigin, messagePrefix, previousGameOrigin, previousSiteOrigin } from '../play/deviceStorage';

// The original game's device storage belongs to the apex origin. Only answer the game's parent window.
export function GET() {
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Toronto Days device transfer</title><script>
    const target = new URLSearchParams(location.search).get('to') || ${JSON.stringify(previousGameOrigin)};
    const allowedTargets = ${JSON.stringify([gameOrigin, previousGameOrigin])};
    if (${JSON.stringify([previousSiteOrigin, previousGameOrigin])}.includes(location.origin) && allowedTargets.includes(target) && target !== location.origin && window !== parent) {
      addEventListener('message', e => {
        if (e.source !== parent || e.origin !== target || e.data !== 'hoodhi:read-device') return;
        try {
          const allowed = ${JSON.stringify(deviceKeys)};
          const entries = Object.keys(localStorage).filter(k => allowed.includes(k) || k.startsWith(${JSON.stringify(messagePrefix)})).map(k => [k, localStorage.getItem(k)]);
          parent.postMessage({type:'hoodhi:device', entries},target);
        } catch { parent.postMessage({type:'hoodhi:device', entries:null},target); }
      });
      parent.postMessage('hoodhi:bridge-ready',target);
    }
    </script></html>`;
  return new Response(html, {headers:{
    'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store', 'X-Robots-Tag':'noindex, nofollow',
    'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; frame-ancestors " + gameOrigin + ' ' + previousGameOrigin,
    'Referrer-Policy':'no-referrer',
  }});
}
