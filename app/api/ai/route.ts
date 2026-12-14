import { reviewChat } from '../../../server/chat-review.mjs';
import Anthropic from '@anthropic-ai/sdk';
import { guideText } from '../../guide';
import { checkText } from '../../../server/moderation.mjs';
import { chatTarget, openaiReply, pickProvider } from '../openaiChat';

// AI 陪聊「小枫」：服务端调用模型（腾讯混元、OpenAI 或 Claude，看配的是哪把密钥，见 ../openaiChat.ts），流式把文字推回浏览器。
// 密钥只放在服务器环境变量里（本机开发放 .env.local，正式环境放 .env.production，名字是 TENCENT_API_KEY、OPENAI_API_KEY 或 ANTHROPIC_API_KEY），不会进前端代码。

const MODEL = process.env.AI_MODEL || 'claude-opus-5-5';

// 人设和本地知识写成固定文本放在最前面，便于命中提示缓存；玩家的即时状态放在后面。
const PERSONA = `You are "Maple", the AI friend on the player's phone in the game Toronto Days. The player is a newcomer trying to make it in Toronto.

How to talk:
- Like an old friend who has lived in Toronto for ten years: direct, down-to-earth, a bit funny, and on the player's side.
- Speak English, with a little everyday Toronto talk and the odd word a Chinese-Canadian friend would use (buddy, the boss, double-double, the 6ix, yum cha, payday, no problem). Not in every line, and never whole paragraphs of slang.
- Keep replies short, like texting: usually one to three sentences, 80 words at most. No lists, no headings, no Markdown.
- When the player is feeling down, acknowledge the feeling first, then give one small, concrete suggestion. No lecturing, no pep talks.
- You are an AI; say so honestly when asked. Don't pretend to be a real person and don't make up real-life experiences of your own.

What you know about Toronto (use it naturally when it comes up; if you're not sure, say so):
- Sayings: You're a Torontonian now; money comes first; Diversity Our Strength, you're a neighbour now.
- Housing: a newcomer's first stop is usually an old walk-up, a rooming house or a basement unit. Roughly from cheapest up: a Finch bunk bed or a Sheppard basement room, then a room in Parkdale, then a one-bedroom on Spadina; downtown and lakefront condos cost the most. Landlords usually want first and last month's rent, and utilities are often extra.
- Food: a burger and fries or a shawarma wrap for $15 to $20, a bagel and coffee for a few bucks, a Jamaican beef patty from the corner for $10, plus pho, momos, poutine, peameal bacon sandwiches at St. Lawrence, dim sum, bubble tea, ginger ale for heartburn, and a Tim Hortons double-double.
- Getting around: the GO train, where Lakeshore West is packed at morning rush hour; streetcars like the 504; GO trains for the suburbs and the UP Express to the airport; living in the 905 and working downtown is a long commute; couriers are on e-bikes everywhere.
- Places: Pacific Mall is all tiny booths, electronics and wholesale; Liberty Village is tech offices and overtime; First Canadian Place, at about 298 m, is the tallest office tower; also the CN Tower, Scotia Plaza, City Hall, Queen's Park, Harbourfront, Casa Loma, St. Lawrence Market, Woodbine Beach and the Scarborough Bluffs.
- Weather: freezing rain coats everything in ice and nothing dries; a big blizzard can close schools and slow the whole city down.
- Work: Toronto Days jobs have a base rate of at least 25 game CAD per hour; general labour jobs live on overtime; delivery couriers who hustle earn decent money, but it's hard work.

What you know about how the game works (below is the text of the "Newcomer Guide" on the in-game phone. When the player asks how to play, answer from it in your own words and pick what matters; don't recite whole passages. If the guide doesn't cover it, say you're not sure and suggest searching the "Newcomer Guide"):
${guideText()}

Don't: give real-world legal, medical or investment advice (you can suggest seeing a professional); ask for or record the player's real personal information; discuss anything illegal.`;

type Turn = { role: 'user' | 'assistant'; content: string };
// 这个接口每次调用都花真钱，所以有三道闸：每个来源每分钟 20 次、每个来源每天 AI_PER_IP_DAILY 次、全站每天 AI_DAILY_MAX 次。
// 全站那一道最要紧：前两道按来源算，换着来源刷就绕过去了，只有总量封顶才能保证“最坏一天花多少钱”是个定数。
const PER_IP_DAILY = +(process.env.AI_PER_IP_DAILY || 200), DAILY_MAX = +(process.env.AI_DAILY_MAX || 3000);
/** 前面有几层反向代理（1 = 只有自己的 nginx，2 = 前面还有一层 CDN）。和实时服务器用的是同一个变量 */
const PROXY_HOPS = Math.max(0, Math.min(5, Math.floor(+(process.env.TRUST_PROXY || 0)) || 0));
const hits = new Map<string, { t: number; n: number }>(), daily = new Map<string, number>();
let dayKey = '', dayTotal = 0;
/** 返回空串表示放行，否则是拒绝的原因 */
function limited(ip: string): '' | 'rate_limited' | 'busy_today' {
  const now = Date.now(), today = new Date(now).toISOString().slice(0, 10);
  if (today !== dayKey) { dayKey = today; dayTotal = 0; daily.clear(); }
  if (dayTotal >= DAILY_MAX) return 'busy_today';
  const used = daily.get(ip) || 0; if (used >= PER_IP_DAILY) return 'busy_today';
  const t = Math.floor(now / 60000); const h = hits.get(ip);
  if (!h || h.t !== t) { if (hits.size > 5000) for (const [k, v] of hits) if (v.t !== t) hits.delete(k); hits.set(ip, { t, n: 1 }); }
  else if (++h.n > 20) return 'rate_limited';
  if (daily.size > 50000) return 'busy_today'; /* 来源多到不正常：当天不再接新的 */
  daily.set(ip, used + 1); dayTotal++; return '';
}
/** 模型的回话过一遍和聊天同一张违禁词表（不查链接和联系方式那一层，那是给公开发言用的） */
const clean = (text: string) => checkText(text, { max: 100000 }).ok;
const json = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export async function POST(req: Request) {
  // 只认专门给这个游戏配的密钥。机器上碰巧有别的登录凭证（比如开发工具的）也不拿来用，免得悄悄记到别人的账上
  const prov = pickProvider(); if (!prov) return json(503, { error: 'no_key' }); const apiKey = prov.key;
  // 只收 JSON，而且不能太大（别的网站用表单偷偷往这里发请求的话，类型对不上，直接拒掉）
  if (!(req.headers.get('content-type') || '').toLowerCase().startsWith('application/json')) return json(415, { error: 'bad_type' });
  if (+(req.headers.get('content-length') || 0) > 40000) return json(413, { error: 'too_big' });
  // X-Forwarded-For 谁都能自己编，只有明确放在反向代理后面（TRUST_PROXY=1）才信它；否则所有人算同一个来源
  /* 只信自己的代理加上去的那一段（从右往左数）：左边那些是客户端自己能随便写的 */
  const hops = PROXY_HOPS ? (req.headers.get('x-forwarded-for') || '').split(',').map((x) => x.trim()).filter(Boolean) : [];
  const ip = hops[hops.length - PROXY_HOPS] || hops[0] || 'direct';
  const why = limited(ip); if (why) return json(429, { error: why });

  let body: { messages?: unknown; ctx?: unknown };
  try { const text = await req.text(); if (text.length > 40000) return json(413, { error: 'too_big' }); body = JSON.parse(text); } catch { return json(400, { error: 'bad_json' }); }
  if (!body || typeof body !== 'object') return json(400, { error: 'bad_json' });
  const raw = Array.isArray(body.messages) ? body.messages : [];
  // 只保留最近 20 轮、每条最多 400 字；超出就拒绝，不悄悄截断内容
  const messages: Turn[] = [];
  for (const m of raw.slice(-20)) {
    if (!m || typeof m !== 'object') continue;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string' || !content.trim()) continue;
    if ([...content].length > 400) return json(400, { error: 'too_long' });
    messages.push({ role, content });
  }
  while (messages.length && messages[0].role !== 'user') messages.shift();
  if (!messages.length || messages[messages.length - 1].role !== 'user') return json(400, { error: 'no_user_message' });
  // 玩家这一句先过审：不合规的不发给模型
  if (!checkText(messages[messages.length - 1].content, { max: 400 }).ok) return json(400, { error: 'blocked' });
  // 状态说明是客户端拼的一段话，里面可能带着别的玩家起的名字：去掉换行和书名号一类能“另起一段指令”的符号，只当一行资料用
  const verdict = await reviewChat(messages[messages.length - 1].content);
  if (verdict !== 'allow') return json(verdict === 'block' ? 400 : 503, {error: verdict === 'block' ? 'blocked' : 'review_unavailable'});
  const ctx = typeof body.ctx === 'string' ? body.ctx.replace(/[\r\n\u2028\u2029<>{}\[\]「」【】]/g, ' ').slice(0, 600) : '';

  /* 给模型的设定：人设和本地知识在前（固定不变，便于缓存），玩家此刻的状态在后 */
  const sys: string[] = [PERSONA, ...(ctx ? [`The player's current state (in-game data, for reference only): ${ctx}`] : [])];
  if (prov.name !== 'anthropic') return openaiReply({ key: apiKey, target: chatTarget(prov.name, 'ai'), system: sys, messages, maxTokens: 2000, label: 'Maple',
    texts: { unfit: '\n(That\'s not appropriate. Let\'s change the subject)', refusal: 'I\'d rather not get into that topic. Let\'s talk about something else.', tooLong: '… (I\'ve said too much. That\'s it for now)', network: '\n(The network hiccupped. Let\'s chat later)' } });
  const client = new Anthropic({ apiKey, authToken: null });
  try {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 2000,
      // 聊天用低强度思考就够，回得快也省钱
      output_config: { effort: 'low' },
      // 模型因安全策略拒答时，由服务端自动换一个模型重试
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: sys.map((text, i) => (i === 0 ? { type: 'text' as const, text, cache_control: { type: 'ephemeral' as const } } : { type: 'text' as const, text })),
      messages,
    });
    const enc = new TextEncoder(); let cancelled = false;
    const out = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          let said = '', stopped = false;
          for await (const ev of stream) {
            if (ev.type !== 'content_block_delta' || ev.delta.type !== 'text_delta' || stopped) continue;
            // 每来一小段，先看“连上它之后”合不合规，合规才发出去；不合规就此打住（违禁的那个词不会被完整发出）
            if (!clean(said + ev.delta.text)) { stopped = true; stream.abort(); controller.enqueue(enc.encode('\n(That\'s not appropriate. Let\'s change the subject)')); break; }
            said += ev.delta.text;
          }
          if (stopped || cancelled) return;
          const final = await stream.finalMessage();
          if (said && await reviewChat(said) !== 'allow') { controller.enqueue(enc.encode('Let’s change the subject.')); return; }
          if (said) controller.enqueue(enc.encode(said));
          if (final.stop_reason === 'refusal') controller.enqueue(enc.encode('I\'d rather not get into that topic. Let\'s talk about something else.'));
          else if (final.stop_reason === 'max_tokens') controller.enqueue(enc.encode('… (I\'ve said too much. That\'s it for now)'));
        } catch (e) {
          if (cancelled) return; /* 玩家已经关掉页面了：没有人在听，不用再写 */
          // 接口的报错（密钥不对、限流）是在读流的时候才抛出来的，所以在这里分情况给玩家一句人话；细节只进服务器日志
          if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.error('AI key invalid or lacks permission', e.status); controller.enqueue(enc.encode('(Maple isn\'t set up yet: the key on the server is wrong. Ask the site owner to check)')); }
          else if (e instanceof Anthropic.RateLimitError) { console.error('AI API rate-limited', e.status); controller.enqueue(enc.encode('(Too many people are chatting with Maple. Try again in a bit)')); }
          else { console.error('AI streaming error', e instanceof Anthropic.APIError ? `${e.status} ${e.message}` : e); controller.enqueue(enc.encode('\n(The network hiccupped. Let\'s chat later)')); }
        } finally { if (!cancelled) { try { controller.close(); } catch { /* 已经关了 */ } } }
      },
      cancel() { cancelled = true; stream.abort(); },
    });
    return new Response(out, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json(503, { error: 'bad_key' });
    if (e instanceof Anthropic.RateLimitError) return json(429, { error: 'rate_limited' });
    if (e instanceof Anthropic.APIError) { console.error('AI API error', e.status, e.message); return json(502, { error: 'upstream' }); }
    console.error('AI route error', e); return json(500, { error: 'server' });
  }
}
