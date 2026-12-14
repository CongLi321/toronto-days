import { activities } from '../../../server/meetupActivities.mjs';

const esc = (value: string) => value.replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]!));
export async function GET(request: Request, context: {params: Promise<{code: string}>}) {
  const {code} = await context.params;
  const headers = {'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Robots-Tag':'noindex','Referrer-Policy':'no-referrer'};
  const missing = () => new Response('This Toronto Days invitation has ended. Ask your friend to make a new plan.', {status:404,headers});
  if(!/^[\w-]{16}$/.test(code)) return missing();
  const api=(process.env.NEXT_PUBLIC_WS_URL || 'ws://127.0.0.1:3001').replace(/^ws/,'http').replace(/\/$/,'');
  const origin=process.env.NODE_ENV==='production'?'https://torontodays.com':new URL(request.url).origin;
  const app=process.env.NODE_ENV==='production'?'https://app.torontodays.com/':origin+'/play';
  try {
    const res=await fetch(api+'?meetup='+code,{cache:'no-store',signal:AbortSignal.timeout(5000)});
    if(!res.headers.get('content-type')?.includes('application/json'))throw Error('Unexpected gateway response');
    if(res.status===404) return missing();
    if(!res.ok) throw Error();
    const data=await res.json();
    if(!Object.hasOwn(activities,data.kind)) return missing();
    const activity=activities[data.kind as keyof typeof activities];
    const ref=new URL(request.url).searchParams.get('ref');
    const referral=ref&&/^[a-zA-Z0-9_-]{4,40}$/.test(ref)?'&amp;ref='+ref:'';
    const title=esc(data.host)+' invited you to '+(data.kind==='home'?'their place':esc(activity.place));
    const image=origin+(data.kind==='home'?'/promo/hello-toronto.webp':'/promo/visit-'+activity.image+'.webp');
    return new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} · Toronto Days</title><meta property="og:title" content="${title}"><meta property="og:description" content="${esc(activity.invite)}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><style>*{box-sizing:border-box}body{margin:0;background:#f1edff;color:#29233d;font:17px/1.5 system-ui;min-height:100svh;display:grid;place-items:center;padding:18px}main{width:min(100%,490px);background:white;border-radius:22px;overflow:hidden;border:2px solid #29233d;box-shadow:5px 5px #29233d}img{width:100%;aspect-ratio:2/1;object-fit:cover;display:block}section{padding:24px}h1{line-height:1.12;margin:8px 0}a{display:inline-block;background:#29233d;color:white;border-radius:24px;padding:10px 19px;text-decoration:none;margin:4px}a+a{background:#f1edff;color:#29233d}</style><main><img src="${image}" alt=""><section><b>Toronto Days · Toronto</b><h1>${title}</h1><p>${esc(activity.invite)}</p><a href="${app}?meet=${code}${referral}">Accept invitation</a><a href="${app}?meet=${code}&amp;later=1${referral}">Save for later</a><p><small>Sign in to keep this plan in Messages. Open invitations last seven days.</small></p></section></main></html>`,{headers});
  }catch{return new Response('The invitation is temporarily unavailable. Try again shortly.',{status:503,headers});}
}

