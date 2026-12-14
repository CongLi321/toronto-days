// 商业广告的“投放”：一条广告（广告主、文字、颜色）投在哪些广告位、从哪天到哪天、收多少钱、收到没有，
// 以及它被看了多少次、点了多少次。广告位的清单在 adslots.mjs。
//
// 钱不在这里收：商家怎么付款是线下的事（转账、合同），后台里只是把“合同多少钱、收到没有”记下来。
// 曝光数只能当参考：游客账号可以随便注册，有心人能把数字刷上去。所以卖广告按天数卖，不要按曝光量结算。
import { AD_CATS, slotOf } from './adslots.mjs';
import { tidy } from './moderation.mjs';

const HEX = /^#[0-9a-f]{6}$/i;
const URL_OK = /^https:\/\/[^\s<>"'`\\]{4,200}$/;
const MAX_CAMPS = 500, DAYS_KEPT = 120, MAX_SPAN = 400 * 86400e3;
/** 同一个玩家一天里对同一条广告，最多算这么多次曝光 / 点击（防止一个人挂着刷） */
const VIEWS_PER_USER = 30, CLICKS_PER_USER = 10;

export function createPromos({ db, save, now, rid, torontoDay, checkText, tellAll }) {
  if (!Array.isArray(db.camps)) db.camps = [];

  /** 这条投放现在是什么情况：live 正在投、soon 还没到开始时间、ended 已经到期、off 被手动暂停 */
  const stateOf = (c, t = now()) => (c.status !== 'on' ? 'off' : t < c.start ? 'soon' : t >= c.end ? 'ended' : 'live');
  /** 发给玩家的那一部分（不带价钱、联系方式、统计） */
  const pub = (c) => ({ id: c.id, adv: c.adv, title: c.title, sub: c.sub, detail: c.detail, url: c.url, bg: c.bg, fg: c.fg, slots: c.slots });
  const view = () => ({ list: db.camps.filter((c) => stateOf(c) === 'live').map(pub), contact: db.config?.adContact || '', ...(db.config?.posterLinks && { posterLinks: db.config.posterLinks }) });

  // 投放有改动、或者到了开始 / 结束的时间：把最新的一份推给所有在线的人。内容没变就不推
  let lastSig = JSON.stringify(view());
  function push(force = false) { const v = view(), sig = JSON.stringify(v); if (!force && sig === lastSig) return false; lastSig = sig; tellAll({ t: 'promos', ...v }); return true; }
  const clock = setInterval(() => push(false), 60000); clock.unref?.();

  // 谁今天看过 / 点过哪条（只放内存：重启后同一个人可能再算一次“新看到的人”）
  const seen = new Map(); let seenDay = '';
  /** 记一次曝光（kind = 'view'）或者点击（'click'）。不算数的返回 false */
  function hit(u, id, slot, kind) {
    const c = db.camps.find((x) => x.id === id); if (!c || stateOf(c) !== 'live') return false;
    if (kind === 'view' && !c.slots.includes(slot)) return false;
    const d = torontoDay(); if (d !== seenDay || seen.size > 300000) { seen.clear(); seenDay = d; }
    const key = kind + '|' + c.id + '|' + u.id, n = seen.get(key) || 0;
    if (n >= (kind === 'view' ? VIEWS_PER_USER : CLICKS_PER_USER)) return false;
    seen.set(key, n + 1);
    if (!c.stat || typeof c.stat !== 'object') c.stat = {};
    const s = (c.stat[d] ??= [0, 0, 0]); // [曝光, 看到的人数, 点击]
    if (kind === 'view') { s[0]++; if (n === 0) s[1]++; } else s[2]++;
    const days = Object.keys(c.stat); if (days.length > DAYS_KEPT) for (const old of days.sort().slice(0, days.length - DAYS_KEPT)) delete c.stat[old];
    save(); return true;
  }

  /** 后台填进来的东西：逐项检查、收拾干净。不行就返回 { fail: 原因 } */
  function clean(raw) {
    if (!raw || typeof raw !== 'object') return { fail: 'No ad content was received' };
    const adv = tidy(raw.adv, 20), title = tidy(raw.title, 14), sub = tidy(raw.sub, 24), detail = tidy(raw.detail, 300), contact = tidy(raw.contact, 60);
    if (!adv) return { fail: 'Enter the advertiser\'s name' };
    if (!title) return { fail: 'Enter the big text for the billboard (the headline)' };
    const url = typeof raw.url === 'string' ? raw.url.trim() : '';
    if (url && !URL_OK.test(url)) return { fail: 'The URL must start with https:// and contain no spaces or quotes' };
    const bg = String(raw.bg || ''), fg = String(raw.fg || '');
    if (!HEX.test(bg) || !HEX.test(fg)) return { fail: 'Write colours like #rrggbb' };
    if (bg.toLowerCase() === fg.toLowerCase()) return { fail: 'The background and text colours are the same, so the text is invisible' };
    const slots = [...new Set((Array.isArray(raw.slots) ? raw.slots : []).filter((s) => typeof s === 'string' && slotOf(s)))].slice(0, 40);
    if (!slots.length) return { fail: 'Pick at least one ad slot' };
    const start = Math.floor(Number(raw.start)), end = Math.floor(Number(raw.end));
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 1e12 || end > 1e14) return { fail: 'The start and end dates aren\'t valid' };
    if (end <= start) return { fail: 'The end time must be after the start time' };
    if (end - start > MAX_SPAN) return { fail: 'A campaign can run 400 days at most. For longer, split it in two' };
    const price = Number(raw.price); if (!Number.isFinite(price) || price < 0 || price > 1e8) return { fail: 'Invalid price' };
    // 广告上的字也过一遍基础词表（赌、毒、假证这些）。联系方式、网址是广告里正常的东西，所以不用公开场合那套更严的规则
    const chk = checkText([adv, title, sub, detail].filter(Boolean).join(' '), { max: 400 });
    if (!chk.ok) return { fail: 'Ad text failed the check: ' + chk.why };
    return { camp: { adv, contact, cat: AD_CATS.includes(raw.cat) ? raw.cat : 'Other', title, sub, detail, url, bg: bg.toLowerCase(), fg: fg.toLowerCase(), slots, start, end, price: Math.round(price * 100) / 100, paid: !!raw.paid, status: raw.status === 'off' ? 'off' : 'on' } };
  }

  const sum = (c, i) => Object.values(c.stat || {}).reduce((n, d) => n + (Array.isArray(d) ? d[i] || 0 : 0), 0);
  /** 给后台看的完整信息 */
  const admin = (c) => {
    const d = torontoDay(), today = c.stat?.[d] || [0, 0, 0];
    return { id: c.id, adv: c.adv, contact: c.contact || '', cat: c.cat, title: c.title, sub: c.sub, detail: c.detail, url: c.url, bg: c.bg, fg: c.fg, slots: c.slots, start: c.start, end: c.end, price: c.price, paid: !!c.paid,
      status: c.status, state: stateOf(c), by: c.by || '', t: c.t || 0, views: sum(c, 0), uniq: sum(c, 1), clicks: sum(c, 2), today,
      days: Object.keys(c.stat || {}).sort().slice(-14).map((k) => ({ d: k, v: c.stat[k][0] || 0, u: c.stat[k][1] || 0, c: c.stat[k][2] || 0 })) };
  };
  const ORDER = { live: 0, soon: 1, off: 2, ended: 3 };
  const list = () => db.camps.map(admin).sort((a, b) => ORDER[a.state] - ORDER[b.state] || b.t - a.t);
  /** 合同一共多少钱、收到多少、还差多少、现在有几条在投 */
  const totals = () => { let booked = 0, paid = 0, live = 0; for (const c of db.camps) { booked += c.price || 0; if (c.paid) paid += c.price || 0; if (stateOf(c) === 'live') live++; } return { booked: Math.round(booked * 100) / 100, paid: Math.round(paid * 100) / 100, unpaid: Math.round((booked - paid) * 100) / 100, live, count: db.camps.length }; };

  /** 新建（没有 id）或者修改（有 id）一条投放 */
  function put(raw, by) {
    const r = clean(raw); if (r.fail) return r;
    const id = raw && typeof raw.id === 'string' ? raw.id : '';
    let c = id ? db.camps.find((x) => x.id === id) : null;
    if (id && !c) return { fail: 'Campaign not found. It may have been deleted' };
    if (!c) { if (db.camps.length >= MAX_CAMPS) return { fail: `There are already ${MAX_CAMPS} campaigns on record. Delete some that ended long ago first` }; c = { id: rid(), by, t: now(), stat: {} }; db.camps.push(c); }
    Object.assign(c, r.camp); save(); push();
    return { camp: admin(c), created: !id };
  }
  function remove(id) { const i = db.camps.findIndex((x) => x.id === id); if (i < 0) return { fail: 'Campaign not found' }; const [c] = db.camps.splice(i, 1); save(); push(); return { camp: admin(c) }; }
  function toggle(id, on) { const c = db.camps.find((x) => x.id === id); if (!c) return { fail: 'Campaign not found' }; c.status = on ? 'on' : 'off'; save(); push(); return { camp: admin(c) }; }

  return { view, push, hit, put, remove, toggle, list, totals, stateOf };
}
