import { reviewChat } from '../../../server/chat-review.mjs';
import { checkText } from '../../../server/moderation.mjs';

const hits = new Map<string,number>();
let minute = 0;
const proxyHops = Math.min(5, Math.max(0, Math.floor(Number(process.env.TRUST_PROXY) || 0)));
const result = (status: number) => new Response(null, {status, headers:{'cache-control':'no-store'}});

export async function POST(req: Request) {
  if (!req.headers.get('content-type')?.toLowerCase().startsWith('application/json')) return result(415);
  if (Number(req.headers.get('content-length') || 0) > 4096) return result(413);
  let text: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 4096) return result(413);
    text = JSON.parse(raw)?.text;
  } catch { return result(400); }
  if (typeof text !== 'string' || !text.trim() || [...text].length > 400) return result(400);
  if (!checkText(text, {max:400}).ok) return result(403);
  const now = Math.floor(Date.now()/60000);
  if (minute !== now) { hits.clear(); minute = now; }
  const chain = (req.headers.get('x-forwarded-for') || '').split(',');
  const ip = proxyHops ? chain.at(-proxyHops)?.trim() || 'local' : 'local';
  const count = (hits.get(ip) || 0) + 1;
  if (count > (ip === 'local' ? 180 : 30) || hits.size > 5000) return result(429);
  hits.set(ip,count);
  const verdict = await reviewChat(text);
  return result(verdict === 'allow' ? 204 : verdict === 'block' ? 403 : 503);
}
