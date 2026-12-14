// 服务器发来的商业广告，先在这里逐项检查过再用。单独放一个文件：不碰浏览器的东西，测试里能直接跑。

/** 一条正在投放的商业广告（只有展示要用的东西：没有价钱、没有商家的联系方式） */
export interface Promo { id: string; adv: string; title: string; sub: string; detail: string; url: string; bg: string; fg: string; slots: string[] }

const HEX6 = /^#[0-9a-f]{6}$/i;
const HTTPS = /^https:\/\/[^\s<>"'`\\]{4,200}$/;
const str = (v: unknown, max: number) => (typeof v === 'string' ? [...v].slice(0, max).join('') : '');

/** 把一份广告列表收拾成能放心用的样子：类型不对的整条丢掉；颜色只认 #rrggbb，网址只认 https，各样文字截到规定的长度 */
export function cleanPromos(raw: unknown): Promo[] {
  const out: Promo[] = [];
  for (const x of Array.isArray(raw) ? raw.slice(0, 200) : []) {
    if (!x || typeof x !== 'object') continue; const p = x as Record<string, unknown>;
    if (typeof p.id !== 'string' || !p.id || p.id.length > 40 || typeof p.title !== 'string' || !p.title.trim()) continue;
    const url = typeof p.url === 'string' ? p.url : '';
    out.push({
      id: p.id, adv: str(p.adv, 20), title: str(p.title, 14), sub: str(p.sub, 24), detail: str(p.detail, 300), url: url.length <= 200 && HTTPS.test(url) ? url : '',
      bg: typeof p.bg === 'string' && HEX6.test(p.bg) ? p.bg : '#1f2a44', fg: typeof p.fg === 'string' && HEX6.test(p.fg) ? p.fg : '#ffffff',
      slots: (Array.isArray(p.slots) ? p.slots : []).filter((s): s is string => typeof s === 'string' && s.length > 0 && s.length <= 40).slice(0, 40),
    });
  }
  return out;
}
/** 空广告牌上的那行联系方式：只要字符串，最多 40 个字 */
export const cleanContact = (v: unknown): string => str(v, 40);
