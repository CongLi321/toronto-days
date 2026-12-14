// 文字检查：长度、链接/联系方式（公开场合不许发）、明显违规的买卖内容。
// 这只是最基础的一层。正式对外上线前必须接入专业的内容安全服务（文本审核 API），
// 中国大陆运营用户发言的产品有内容审核义务，靠这张小词表是不够的。

const LINK = /(https?:\/\/|www\.|[a-z0-9-]+\.(com|cn|net|top|xyz|vip|cc|shop|app)\b)/i;
// 联系方式：一长串数字；“加（我/个/下）微信 / V / Q”；“微信：xxx”；各种写法的微信、QQ、电报
const CONTACT = /(\d[\s-]?){8,}|(add|\+)\s*(me|my|you|us)?\s*(on)?\s*(wechat|we chat|vx|wx|whatsapp|qq|telegram|discord|insta)|wechat\s*(:|id|is)?\s*[a-z0-9_-]{5,}|vx|\bwx\b|wechat|weixin|wechat id|qq id|qq group|whatsapp|telegram/i;
// 违规交易/引流类（赌、毒、枪、色情服务、假证、刷单、代充）
const BANNED = [
  'gambling', 'sportsbetting', 'marksix', 'baccarat', 'onlinecasino', 'placeyourbets', 'bookie',
  'crystalmeth', 'cocaine', 'heroin', 'mdma', 'ketamine', 'gunsforsale', 'replicagun', 'ammunition',
  // “包夜”“办证”单独出现是正常话（网吧包夜、去市政厅办证），只拦明确的违规说法
  'casualsex', 'escortservice', 'outcallservice', 'nudechat', 'overnightservice', 'overnightescort',
  'fakeid', 'fakediploma', 'fakeworkpermit', 'fakeinvoice', 'fakereviews', 'easycashjoinourgroup', 'cheaptopups', 'freecoins', 'gamehacks',
];
// Normalize for detection only. Keep the user's original wording for accepted messages.
export function explicitChat(raw) {
  if (typeof raw !== 'string') return false;
  const normalized = raw.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\p{M}]/gu, '');
  const compact = normalized.replace(/[\s\p{P}\p{S}]/gu, '');
  return /f+u+c+k+|f+[\W_]*[u*]+[\W_]*c*[\W_]*k+\b|\bfck\b/i.test(compact) ||
    /\bf[\s*._-]*(?:u|\*)?[\s*._-]*c?[\s*._-]*k\b/i.test(normalized) ||
    /send(?:me|us)?(?:your)?nudes|sextwithme|havesexwith(?:me|you)|suck(?:my|your)(?:dick|cock)|操我|操你|肏|(?<![饼餅才])[干幹]我(?:吧|啊|呀|嘛|一下|$)|跟我做[爱愛]|裸聊|发裸照|發裸照|约炮|約炮/.test(compact);
}
/** Fast checks for directly addressed insults. Ambiguous speech goes to contextual review. */
export function abusiveChat(raw) {
  if (typeof raw !== 'string') return false;
  const text = raw.normalize('NFKC').toLowerCase().replace(/[\p{Cf}\p{M}]/gu, '').replace(/[’‘]/g, "'");
  if (/^(?:idiot|asshole|moron|傻[逼屄]|蠢[货貨]|废物|廢物)[.!！。?？ ]*$/i.test(text.trim())) return true;
  return /\byou(?:'re| are| r)?\s+(?:(?:a|an|such|total|complete|stupid|absolute)\s+)*(?:idiot|moron|asshole|dumbass|piece of shit|worthless loser)\b/i.test(text) ||
    /(?:你这[个個種种]?|你這[个個種种]?|你(?:就是|是[个個]?|真是[个個]?)?)\s*(?:傻[逼屄]|蠢[货貨猪豬]|废物|廢物|白[痴癡])|去死吧|滚你妈的|滾你媽的/.test(text);
}
export const blockedChat = raw => explicitChat(raw) || abusiveChat(raw);

const socialProfile = /(?<![a-z0-9.@_/-])(?:https?:\/\/)?(?:www\.)?(?:(?:instagram\.com|x\.com|twitter\.com|facebook\.com|threads\.net|t\.me|wa\.me)\/[\w.@+-]+|tiktok\.com\/@[\w.-]+|linkedin\.com\/in\/[\w-]+|snapchat\.com\/add\/[\w.-]+|discord\.com\/users\/\d+)(?:\/)?(?:\?(?:igsh|igshid|utm_source)=[\w%=-]+)?(?=$|[\s,!?，。！？])/gi;
/** 运营自己写的字（公告、广告词、备注）：去掉看不见的字符、压缩空白、截到最长 */
export const tidy = (v, max) => (typeof v === 'string' ? [...v.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('') : '');
/** 管理后台里加的敏感词（存在数据库里，服务器启动时和每次修改后设进来） */
let EXTRA = [];
export function setExtraWords(list) { EXTRA = (Array.isArray(list) ? list : []).filter((w) => typeof w === 'string' && w).map((w) => w.toLowerCase().replace(/[\s.。·_\-*]/g, '')).filter(Boolean).slice(0, 500); }
// 控制字符（Cc）、格式字符（Cf，含零宽字符）、行/段分隔符
const INVISIBLE = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

/**
 * @param {unknown} raw
 * @param {{max?: number, strict?: boolean, chat?: boolean}} opt strict = 公开场合（喊话、聊天室、动态、昵称）
 * @returns {{ok: true, text: string} | {ok: false, why: string}}
 */
export function checkText(raw, opt = {}) {
  const max = opt.max ?? 200;
  if (typeof raw !== 'string') return { ok: false, why: 'Text is empty' };
  const text = raw.replace(INVISIBLE, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return { ok: false, why: 'Text is empty' };
  if ([...text].length > max) return { ok: false, why: `Too long: ${max} characters max` };
  if (blockedChat(raw)) return { ok: false, why: 'Please keep this chat appropriate.' };
  const flat = text.toLowerCase().replace(/[\s.。·_\-*]/g, ''); /* the word lists are lowercase, so match case-insensitively */
  for (const w of BANNED) if (flat.includes(w)) return { ok: false, why: 'This contains content that isn\'t allowed' };
  for (const w of EXTRA) if (flat.includes(w)) return { ok: false, why: 'This contains content that isn\'t allowed' };
  if (opt.strict) {
    const linkText = opt.chat ? text.replace(socialProfile, ' ').replace(/(?:^|\s)@[\w.-]+(?=$|[\s,!?])/g, ' ') : text;
    if (LINK.test(linkText)) return { ok: false, why: 'Links aren\'t allowed in public' };
    // 游戏里自己的“枫信号”（8 位数字）是用来互相加好友的，公开说没问题；别的长数字照样拦
    const noGameId = text.replace(/MapleChat(?: ID)?\s*(?::|#|is)?\s*\d{8}(?!\d)/gi, 'MapleChat ID');
    if (!opt.chat && CONTACT.test(noGameId)) return { ok: false, why: 'Contact info isn\'t allowed in public' };
  }
  return { ok: true, text };
}
