// 名字的规则。服务器（建号、改名）和建角色那一页用的是同一个函数，所以这里不引任何 node: 模块。
// 可以重名：唯一的是 8 位枫信号，加好友、举报、拉黑都认枫信号。这里按顺序查四件事——
//   1. 原来的文字检查照旧（去掉看不见的字符、1 到 12 个字、违规词、链接、联系方式），没通过时的话也沿用那边的；
//   2. 只能用汉字、字母、数字、空格、间隔号「·」、下划线；
//   3. 不能全是数字；
//   4. 不能冒充官方或机构。游戏里的短信就是以「系统」「多村银行」「枫信」这些名字发的，玩家叫这个名字可以在私聊里冒充。
// 和 moderation.mjs 一样，这只是最基础的一层：正式对外上线前要接专业的内容审核。
import { checkText } from './moderation.mjs';

/** 名字最多几个字 */
export const NAME_MAX = 12;
/** 第 2、3、4 条没通过时对玩家说的话（第 1 条的话在 moderation.mjs 里） */
export const NAME_WHY = { chars: 'Names can only use letters, numbers and Chinese characters', digits: 'A name can\'t be all numbers', official: 'This name could be mistaken for staff or an organization. Pick another one' };

/* 名字里带着这些词就不收：机构和岗位的叫法，放在名字的哪儿都像官方的人 */
const PART = ['support', 'moderator', 'owner', 'opsteam', 'systemmsg', 'systemnotice', 'torontolife', 'torontodays', 'baystreet', 'rcmp', 'police', 'government', 'courthouse', 'prosecutor', 'tvnews', 'reporter']; /* lowercase, no separators: compared against the flattened name; "official" is handled by WHOLE and TOKEN so "unofficial" stays usable */
/* 整个名字就是这些词才不收：它们太短，夹在普通名字里很常见（「小枫圳人」「生态系统」得能用） */
const WHOLE = ['system', 'staff', 'notice', 'mod', 'news', 'maplechat', 'maple', 'aimaple', 'gm', 'admin', 'official'];
/* 这三个英文词被别的字隔开了也不收（「admin_01」「GM 小陈」）；夹在字母中间的是普通单词，不算（「program」「GMT8」） */
const TOKEN = /(^|[^a-z])(gm|admin|official)([^a-z]|$)/;
/* 能用的字：汉字、半角字母和数字、空格、间隔号（U+00B7）、下划线。别的文字的字母不收，免得拿长得像的字母拼出 admin */
const OK_CHARS = /^[\p{Script=Han}A-Za-z0-9 ·_]+$/u;
/* 比词表之前要去掉的分隔符，和 moderation.mjs 压平违规词用的是同一组 */
const SEPS = /[\s.。·_\-*]/g;
/* 词表里那些字的繁体写法：比之前先换成简体，免得换个写法就绕过去 */
const TRAD = new Map(['аa', 'еe', 'оo', 'сc', 'рp', 'хx', 'уy', 'іi', 'јj', 'ѕs', 'ԁd', 'һh', 'ӏl', 'ոn', 'ԛq', 'ԝw'].map((p) => [p[0], p[1]]));
const simp = (s) => [...s].map((c) => TRAD.get(c) || c).join('');

/**
 * 这个名字能不能用。通过时 text 是整理好的名字：全角的字母数字换成了半角，首尾空白去掉，中间的空白压成一个空格。
 * @param {unknown} raw 玩家想用的名字
 * @returns {{ok: true, text: string} | {ok: false, why: string}}
 */
export function checkName(raw) {
  /* 先把全角的字母、数字换成半角：不然全角写的手机号、「ＧＭ」这种写法，后面几条都认不出来 */
  const c = checkText(typeof raw === 'string' ? raw.normalize('NFKC') : raw, { max: NAME_MAX, strict: true });
  if (!c.ok) return c;
  const text = c.text, low = text.toLowerCase(), flat = simp(low.replace(SEPS, ''));
  /* 只有分隔符的名字（「_」「·」）看上去是空的，也按这一条不收 */
  if (!flat || !OK_CHARS.test(text)) return { ok: false, why: NAME_WHY.chars };
  if (/^[0-9]+$/.test(flat)) return { ok: false, why: NAME_WHY.digits };
  if (PART.some((w) => flat.includes(w)) || WHOLE.includes(flat) || TOKEN.test(low) || TOKEN.test(flat)) return { ok: false, why: NAME_WHY.official };
  return { ok: true, text };
}
