import { gameDestination } from '../../../server/sharedCards.mjs';

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]!));

export async function GET(request: Request, context: RouteContext<'/s/[id]'>) {
  const { id } = await context.params;
  if (!/^[\w-]{12}$/.test(id)) return new Response('Card not found', {status:404});
  const media = (process.env.NEXT_PUBLIC_WS_URL || 'ws://127.0.0.1:3001').replace(/^ws/, 'http').replace(/\/$/, '');
  const image = media + '/img/' + id + '.jpg';
  const missing = () => new Response('This share card is no longer available.', {status:404});
  let card: {caption: string; game: string};
  try {
    const result = await fetch(image + '?card=1', {cache:'no-store', signal:AbortSignal.timeout(5000)});
    if (result.status === 404) return missing();
    if (!result.ok) throw new Error();
    card = await result.json();
    if (!card?.caption || !card.game) return missing();
  } catch { return new Response('Please try opening this card again.', {status:503}); }
  const caption = escape(card.caption), src = escape(image), game = escape(gameDestination(card.game) || "https://app.torontodays.com/");
  const url = (process.env.NODE_ENV === 'production' ? 'https://torontodays.com' : new URL(request.url).origin) + '/s/' + id;
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${caption} · Toronto Days</title><meta name="robots" content="noindex">
<meta property="og:type" content="website"><meta property="og:site_name" content="Toronto Days"><meta property="og:url" content="${escape(url)}">
<meta property="og:title" content="${caption}"><meta property="og:description" content="Play Toronto Days in Toronto."><meta property="og:image" content="${src}"><meta property="og:image:alt" content="${caption}">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${caption}"><meta name="twitter:image" content="${src}"><meta name="twitter:image:alt" content="${caption}">
<style>*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f5f2ec;color:#29243a;font:16px/1.45 system-ui}main{margin:16px;padding:18px;width:min(520px,calc(100% - 32px));background:white;border-radius:22px}img{display:block;width:100%;max-height:64vh;object-fit:contain;border-radius:12px}h1{font-size:1.25rem}a{display:block;text-align:center;padding:12px;border-radius:14px;background:#302940;color:white;text-decoration:none;font-weight:700}</style></head>
<body><main><img src="${src}" alt="${caption}"><h1>${caption}</h1><a href="${game}">Play Toronto Days</a></main></body></html>`, {headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
}
