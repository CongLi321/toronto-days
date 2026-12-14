import { reviewChat } from '../../server/chat-review.mjs';
// 聊天用哪一家的模型，以及“OpenAI 写法”的接口这一路怎么调。AI 小枫（./ai/route.ts）和居民聊天（./resident/route.ts）共用。
//
// 密钥只从服务器的环境变量里读，配了哪一把就用哪一家：
//   TENCENT_API_KEY    腾讯云 TokenHub（混元），接口是 OpenAI 的写法，地址在国内
//   OPENAI_API_KEY     OpenAI（ChatGPT 的接口）
//   ANTHROPIC_API_KEY  Claude（走 Anthropic 自己的库，不在这个文件里）
// 配了不止一把的话，用 LLM_PROVIDER=tencent / openai / anthropic 指定；不指定就按 Claude、OpenAI、腾讯的顺序用第一把有的。
//
// 腾讯和 OpenAI 这两路都直接用 fetch 调 Chat Completions（POST {地址}/chat/completions，stream: true），不多装库。
// 写法照 2026-11-26 查到的两家官方文档：
//   OpenAI：输出上限用 max_completion_tokens；给模型的设定用 developer 角色；思考强度是 reasoning_effort（默认模型 gpt-6-luna 认 none）。
//   腾讯 TokenHub：地址是主人给的调用示例里的 https://tokenhub.tencentmaas.com/v1（腾讯中文文档的示例用的就是它；证书是签给腾讯科技（多伦多）有限公司的）；
//     设定用 system 角色；hy4-flash 默认开着深度思考，街上搭两句话用不着，用 thinking: {type: 'disabled'} 关掉；
//     没开通模型服务、没额度报 402，密钥不对报 401，限流报 429（错误代码可能是数字）。
//   两家的流都一样：每一块是 chat.completion.chunk，文字在 choices[0].delta.content，最后一行是 data: [DONE]；流里出错是一行 data: {"error": …}。
// 这些我都没有拿真的密钥调过：接口测试（openaiApi.test.ts）用的是本地的假接口，只能证明我们这一侧发出去、读回来的格式和上面写的一致。
import { checkText } from '../../server/moderation.mjs';

export type Turn = { role: 'user' | 'assistant'; content: string };
export type ProviderName = 'anthropic' | 'openai' | 'tencent';
type Env = Record<string, string | undefined>;
const KEY_OF: Record<ProviderName, string> = { anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', tencent: 'TENCENT_API_KEY' };
/** 用哪一家、用哪把密钥。一把都没配（或者指定的那家没配）就是 null */
export function pickProvider(env: Env = process.env): { name: ProviderName; key: string } | null {
  const key = (n: ProviderName) => (env[KEY_OF[n]] || '').trim(), want = (env.LLM_PROVIDER || '').trim().toLowerCase();
  if (want === 'anthropic' || want === 'openai' || want === 'tencent') return key(want) ? { name: want, key: key(want) } : null;
  for (const n of ['anthropic', 'openai', 'tencent'] as const) if (key(n)) return { name: n, key: key(n) };
  return null;
}
/** OpenAI 这一路用哪个模型。who = 'resident' 的话先看 OPENAI_RESIDENT_MODEL（居民可以单独配一个更省的） */
export const openaiModel = (who: 'ai' | 'resident', env: Env = process.env): string =>
  (who === 'resident' && env.OPENAI_RESIDENT_MODEL) || env.OPENAI_MODEL || 'gpt-6-luna';

/** 往哪发、怎么写：地址、模型、设定用哪个角色、输出上限叫什么名字、另外带哪些参数（思考强度、关思考） */
export interface ChatTarget { base: string; model: string; role: 'system' | 'developer'; cap: 'max_tokens' | 'max_completion_tokens'; extra: Record<string, unknown> }
const trimUrl = (u: string) => u.trim().replace(/\/+$/, '');
/** “OpenAI 写法”的两家各自怎么调 */
export function chatTarget(name: 'openai' | 'tencent', who: 'ai' | 'resident', env: Env = process.env): ChatTarget {
  if (name === 'tencent') {
    const thinking = (env.TENCENT_THINKING ?? 'disabled').trim();
    return { base: trimUrl(env.TENCENT_BASE_URL || '') || 'https://tokenhub.tencentmaas.com/v1', model: (who === 'resident' && env.TENCENT_RESIDENT_MODEL) || env.TENCENT_MODEL || 'hy4-flash',
      role: 'system', cap: 'max_completion_tokens', extra: thinking ? { thinking: { type: thinking } } : {} };
  }
  /* OPENAI_COMPAT=1：用的是别家照着 OpenAI 的写法做的接口（配合 OPENAI_BASE_URL 换地址）。那些接口多半只认老写法（system 角色、max_tokens），也不认思考强度 */
  const compat = /^(1|true|yes)$/i.test((env.OPENAI_COMPAT || '').trim()), effort = (env.OPENAI_REASONING ?? (compat ? '' : 'none')).trim();
  return { base: trimUrl(env.OPENAI_BASE_URL || '') || 'https://api.openai.com/v1', model: openaiModel(who, env), role: compat ? 'system' : 'developer', cap: compat ? 'max_tokens' : 'max_completion_tokens', extra: effort ? { reasoning_effort: effort } : {} };
}

/** 接口那边出了状况时，回给玩家的几句话（两个聊天各有各的口气） */
export interface ReplyTexts { /** 模型说了不合规的话，打住 */ unfit: string; /** 模型拒答 */ refusal: string; /** 说到上限被截断 */ tooLong: string; /** 读流的时候断了 */ network: string }
const json = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
/** 模型的回话过一遍和聊天同一张违禁词表 */
const clean = (text: string) => checkText(text, { max: 100000 }).ok;
/** 接口报“账户没钱了、额度用完了”的那几种代码 */
const NO_CREDIT = /credit_balance_exhausted|insufficient_quota|billing|spend_limit_exceeded|usage_limit_exceeded/;

/**
 * 调“OpenAI 写法”的接口，把模型说的话一段一段转给浏览器（纯文字流，和 Claude 那一路给浏览器的格式一样）。
 * 出错时返回的代码也和 Claude 那一路一样：bad_key（密钥不对）、rate_limited（太快了）、upstream（接口那边的问题），另外多一个 no_credit（没开通、没余额）。
 */
export async function openaiReply(o: { key: string; target: ChatTarget; system: string[]; messages: Turn[]; maxTokens: number; texts: ReplyTexts; label: string }): Promise<Response> {
  const { base, model, role, cap, extra } = o.target, ctrl = new AbortController(), extras = Object.keys(extra);
  const post = (withExtra: boolean) => fetch(base + '/chat/completions', {
    method: 'POST', signal: ctrl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + o.key },
    body: JSON.stringify({ model, stream: true, [cap]: o.maxTokens, ...(withExtra ? extra : {}), messages: [...o.system.map((content) => ({ role, content })), ...o.messages] }),
  });
  let res: Response;
  try {
    res = await post(true);
    if (res.status === 400 && extras.length) {
      /* 有的模型不认某个附带的参数（比如 OpenAI 旗舰那几个不认思考强度 none）：不带它们再试一次，模型用它自己默认的 */
      const why = await res.text().catch(() => '');
      if (/reasoning|thinking/i.test(why)) { console.error(o.label + ': this model doesn\'t accept ' + extras.join('、') + ', retrying without it'); res = await post(false); }
      else return fail(o.label, 400, why);
    }
  } catch (e) { console.error(o.label + ': can\'t reach the model API ' + base, e instanceof Error ? e.message : e); return json(502, { error: 'upstream' }); }
  if (!res.ok || !res.body) return fail(o.label, res.status, await res.text().catch(() => ''));

  const enc = new TextEncoder(), reader = res.body.getReader(); let cancelled = false;
  const out = new ReadableStream<Uint8Array>({
    async start(controller) {
      const say = (t: string) => controller.enqueue(enc.encode(t));
      try {
        const dec = new TextDecoder(); let buf = '', said = '', finish = '', refused = false, stopped = false;
        read: for (;;) {
          const { done, value } = await reader.read(); if (done) break;
          buf += dec.decode(value, { stream: true });
          for (let nl = buf.indexOf('\n'); nl >= 0; nl = buf.indexOf('\n')) {
            const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
            if (!line.startsWith('data:')) continue; const data = line.slice(5).trim(); if (data === '[DONE]') break read;
            let j: { error?: { message?: string }; choices?: { delta?: { content?: unknown; refusal?: unknown }; finish_reason?: unknown }[] };
            try { j = JSON.parse(data); } catch { continue; }
            if (j.error) throw new Error(String(j.error.message || 'The API reported an error in the stream'));
            const c = j.choices?.[0]; if (!c) continue;
            if (typeof c.delta?.refusal === 'string' && c.delta.refusal) refused = true;
            const t = c.delta?.content; /* 只要说出口的话；思考的过程（delta.reasoning_content）不转给玩家 */
            if (typeof t === 'string' && t) {
              // 每来一小段，先看“连上它之后”合不合规，合规才发出去；不合规就此打住
              if (!clean(said + t)) { stopped = true; ctrl.abort(); say(o.texts.unfit); break read; }
              said += t;
            }
            if (typeof c.finish_reason === 'string') finish = c.finish_reason;
          }
        }
        if (stopped || cancelled) return;
        if (said && await reviewChat(said) !== 'allow') { say(o.texts.unfit); return; }
        if (said) say(said);
        if (refused || finish === 'content_filter') say(o.texts.refusal);
        else if (finish === 'length') say(o.texts.tooLong);
        else if (!said) say(o.texts.network); /* 一个字都没说出来：当成没连上，让玩家再说一遍 */
      } catch (e) {
        if (cancelled) return;
        console.error(o.label + ': error reading the model\'s reply', e instanceof Error ? e.message : e); say(o.texts.network);
      } finally { if (!cancelled) { try { controller.close(); } catch { /* 已经关了 */ } } }
    },
    cancel() { cancelled = true; ctrl.abort(); },
  });
  return new Response(out, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

/** 接口没给流、给了个错：换成我们自己的代码回给浏览器，细节只进服务器日志 */
function fail(label: string, status: number, text: string): Response {
  let code = '', type = '', message = text.slice(0, 300);
  try { const e = (JSON.parse(text) as { error?: { code?: unknown; type?: unknown; message?: unknown } }).error; if (e) { code = String(e.code ?? ''); type = String(e.type ?? ''); message = String(e.message ?? '').slice(0, 300); } } catch { /* 不是 JSON：就用原文的开头 */ }
  if (status === 401 || status === 403) { console.error(label + ': key invalid or lacks permission', status, code); return json(503, { error: 'bad_key' }); }
  /* 402：腾讯那边是“这个模型的服务还没开通，或者没有额度、欠费了” */
  if (status === 402) { console.error(label + ': model service not enabled, or the account has no balance', code || type, message); return json(503, { error: 'no_credit' }); }
  if (status === 429) {
    if (NO_CREDIT.test(code + ' ' + type)) { console.error(label + ': account out of balance or at its spending limit', code || type); return json(503, { error: 'no_credit' }); }
    console.error(label + ': API rate-limited', code || type); return json(429, { error: 'rate_limited' });
  }
  console.error(label + ': model API error', status, code || type, message); return json(502, { error: 'upstream' });
}
