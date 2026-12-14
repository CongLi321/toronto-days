// 屏幕上的几样不互相压着（2026-11-27，PL3；全是样式表，今晚没人在浏览器里看过）：
// ① 屋里做完一件事那句话（.toast）挪到左上角那一条（绿条、新手任务、跑腿、进账）的右边；② 新成就卡的横幅落在顶栏下面；
// ③ 屋里「梦想达成了」那颗胶囊（.smart）挪到屋子的右上角，家里矮横屏让到操作面板左边。
// 这里把 venue.css、ach.css 和它们让着的 globals.css、phone-fit.css、onpost.css、Interior.tsx 的原文读出来，按几块屏幕把位置真算一遍：
// 谁改了那边的尺寸（条变宽、顶栏挪了、屋里的镜头上面留得不一样），这里就红，提醒这边跟着改。
// 运行：npx tsx --test app/screenFit.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (name: string) => readFileSync(join(import.meta.dirname, name), 'utf8').replace(/\r/g, '');

type Rule = { media: string; sels: string[]; decl: Record<string, string> };
type View = { w: number; h: number };
/** 按最外层的逗号切开（:has(…)、min(…) 里面的逗号不算） */
function splitTop(s: string, sep: string): string[] {
  const out: string[] = []; let depth = 0, cur = '';
  for (const c of s) { if (c === '(') depth++; else if (c === ')') depth--; if (c === sep && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += c; }
  out.push(cur.trim()); return out;
}
/** 够用的小解析：去掉注释，认最外层的规则、@media 里的规则（套在一起的条件用 and 连起来）；@supports 当透明的；动画跳过。先后照文件里的顺序 */
function parse(text: string): Rule[] {
  const out: Rule[] = [];
  const walk = (body: string, media: string) => {
    let i = 0;
    while (i < body.length) {
      const open = body.indexOf('{', i); if (open < 0) break;
      let depth = 1, j = open + 1;
      while (j < body.length && depth > 0) { if (body[j] === '{') depth++; else if (body[j] === '}') depth--; j++; }
      const head = body.slice(i, open).trim(), inner = body.slice(open + 1, j - 1);
      if (head.startsWith('@media')) walk(inner, [media, head.slice(6).trim()].filter(Boolean).join(' and '));
      else if (head.startsWith('@supports')) walk(inner, media);
      else if (!head.startsWith('@')) {
        const decl: Record<string, string> = {};
        for (const d of inner.split(';')) { const k = d.indexOf(':'); if (k > 0) decl[d.slice(0, k).trim()] = d.slice(k + 1).trim(); }
        out.push({ media, sels: splitTop(head, ','), decl });
      }
      i = j;
    }
  };
  walk(text.replace(/\/\*[\s\S]*?\*\//g, ''), '');
  return out;
}
/** 这条 @media 在这块屏幕上生不生效（只认用到的几种条件；不认得的——比如不想看动画——当不生效） */
function applies(media: string, v: View): boolean {
  if (!media) return true;
  return splitTop(media, ',').some((q) => q.split(/\band\b/).every((part) => {
    const m = /\(\s*([a-z-]+)\s*:\s*([^)]+?)\s*\)/.exec(part); if (!m) return false;
    const k = m[1], val = m[2], n = parseFloat(val);
    if (k === 'max-width') return v.w <= n;
    if (k === 'min-width') return v.w >= n;
    if (k === 'max-height') return v.h <= n;
    if (k === 'min-height') return v.h >= n;
    if (k === 'orientation') return (v.w > v.h ? 'landscape' : 'portrait') === val;
    return false;
  }));
}
/** 把 12px、40vw、min(400px,40vw)、calc(296px + env(…)) 换成像素。安全区（env）按 0 算：电脑和无头工具上都是 0，刘海屏上两边一起加，差不变 */
function len(s: string, v: View): number {
  const t = s.trim(), fn = /^(calc|min|max|env)\((.*)\)$/.exec(t);
  if (fn) {
    if (fn[1] === 'env') return 0;
    if (fn[1] === 'calc') {
      const body = fn[2]; let total = 0, sign = 1, depth = 0, cur = '';
      for (let i = 0; i < body.length; i++) {
        const c = body[i]; if (c === '(') depth++; else if (c === ')') depth--;
        if (depth === 0 && (c === '+' || c === '-') && body[i - 1] === ' ' && body[i + 1] === ' ') { total += sign * len(cur, v); sign = c === '+' ? 1 : -1; cur = ''; continue; }
        cur += c;
      }
      return total + sign * len(cur, v);
    }
    const parts = splitTop(fn[2], ',').map((p) => len(p, v)); return fn[1] === 'min' ? Math.min(...parts) : Math.max(...parts);
  }
  const n = parseFloat(t);
  if (/^-?[\d.]+vw$/.test(t)) return (n * v.w) / 100;
  if (/^-?[\d.]+vh$/.test(t)) return (n * v.h) / 100;
  if (/^-?[\d.]+px$/.test(t) || t === '0') return n;
  throw new Error('认不得的长度：' + s);
}
/** 这块屏幕上，这几个选择器（同一级的写法，谁后写谁算）给这个属性的值；没有就是 undefined */
function eff(rules: Rule[], sels: string[], prop: string, v: View): string | undefined {
  let got: string | undefined;
  for (const r of rules) if (r.sels.some((s) => sels.includes(s)) && prop in r.decl && applies(r.media, v)) got = r.decl[prop];
  return got;
}
const need = (x: string | undefined, what: string): string => { assert.ok(x !== undefined, what + '：样式表里找不到'); return x; };
const hasRule = (rules: Rule[], sel: string, prop: string, val: string, media = '') => rules.some((r) => r.media === media && r.sels.includes(sel) && r.decl[prop] === val);

const VENUE = read('venue.css'), ACH = read('ach.css'), GLOBALS = read('globals.css'), FIT = read('phone-fit.css'), ONPOST = read('onpost.css');
const venue = parse(VENUE), ach = parse(ACH), globals = parse(GLOBALS), fit = parse(FIT), onpost = parse(ONPOST);
const HAS = 'main:has(> .guide.ready, > .guide.errand, > .guide.flash) > .toast';
const T_IN = 'body.is-inside ' + HAS, T_VENUE = 'body.is-venue ' + HAS, T_POST = 'body.is-onpost ' + HAS;
const WIDE = '(min-width:760px)', SHORT = '(orientation:landscape) and (max-height:540px)';
/** 40vw 这种算出来带小数，两边相等时差在最后一位 */
const EPS = 1e-6;
/** 横着的屏幕：电脑三种、横着拿的手机三种、刚好 760 宽的一种 */
const SCREENS: View[] = [{ w: 1280, h: 720 }, { w: 1366, h: 768 }, { w: 1024, h: 768 }, { w: 844, h: 390 }, { w: 900, h: 500 }, { w: 760, h: 600 }, { w: 667, h: 375 }, { w: 568, h: 320 }, { w: 390, h: 844 }];
/** 场所的卡（靠右）的左边沿：venue.css 里遮罩右边留的空、卡的宽 */
function cardLeft(v: View): number {
  const pad = need(eff(venue, ['body.is-venue .scrim:not(.intro)'], 'padding', v), '场所卡的遮罩留的边').split(/\s+/);
  return v.w - len(pad[1], v) - len(need(eff(venue, ['body.is-venue .scrim:not(.intro) .card'], 'width', v), '场所卡的宽'), v);
}

test('那句话（.toast）和左上角的条：宽屏上挪到条的右边、让出条让的安全区；卡开着时宽度到卡的左边；窄于 760 照旧', () => {
  assert.ok(hasRule(venue, T_IN, 'left', 'calc(296px + env(safe-area-inset-left,0px))', WIDE), '宽屏：left 296 加左边的安全区');
  assert.ok(hasRule(venue, T_IN, 'left', 'calc(256px + env(safe-area-inset-left,0px))', `${WIDE} and ${SHORT}`), '矮横屏：left 256 加左边的安全区');
  assert.ok(hasRule(venue, T_IN, 'transform', 'none', WIDE), '不再居中');
  /* 条在 phone-fit.css 里让出了左边的安全区，那句话的 left 也带着同一个 env，横着拿的刘海屏上两样一起往右挪 */
  assert.ok(FIT.includes('body .stick,body .guide,body .rh-steer.l,body .rh-pedal.stop,body .rx-root{margin-left:env(safe-area-inset-left,0px)}'), 'phone-fit.css：条让左边的安全区');
  assert.ok(hasRule(fit, 'body .guide', 'margin-left', 'env(safe-area-inset-left,0px)'), 'phone-fit.css：条让左边的安全区（不在 @media 里，哪块屏幕都让）');
  /* 条和那句话在 globals.css 里的原样：条 left 14、最宽 270（矮横屏 230）；都在屋里的 150 那一行（venue.css、loop.css） */
  assert.ok(GLOBALS.includes('.guide{position:fixed;left:14px;top:66px;z-index:6;max-width:270px;'), 'globals.css 的 .guide');
  assert.ok(GLOBALS.includes('.guide{top:92px;max-width:230px;'), 'globals.css 矮横屏的 .guide');
  assert.ok(VENUE.includes('body.is-inside .guide.ready,body.is-inside .guide.errand{top:150px!important}') && VENUE.includes('body.is-inside .toast{top:150px;'), '屋里条和那句话都在 150');
  assert.ok(read('loop.css').includes('body.is-inside .guide.ladder.flash:not(.errand){display:flex;top:150px}'), '进账那一下在屋里也在 150');
  let moved = 0;
  for (const v of SCREENS) {
    const tag = `${v.w}×${v.h}`, left = eff(venue, [T_IN], 'left', v);
    if (v.w < 760) { assert.equal(left, undefined, `${tag}：窄于 760 两样并排放不下，那句话照旧`); continue; }
    moved++;
    const L = len(need(left, tag + ' 那句话的 left'), v), gl = len(need(eff(globals, ['.guide'], 'left', v), '.guide 的 left'), v), gw = len(need(eff(globals, ['.guide'], 'max-width', v), '.guide 的 max-width'), v);
    assert.ok(L >= gl + gw + 12, `${tag}：那句话从 ${L} 起，条最宽到 ${gl + gw}，中间不到 12`);
    const free = len(need(eff(venue, [T_IN], 'max-width', v), tag + ' 没卡时那句话的宽'), v);
    assert.ok(L + free <= v.w - 12 + EPS, `${tag}：没卡时那句话伸出屏幕右边`);
    /* 卡开着：同一级的两条，后写的 is-venue 那条给宽度 */
    const docked = len(need(eff(venue, [T_IN, T_VENUE], 'max-width', v), tag + ' 卡开着时那句话的宽'), v);
    assert.ok(L + docked <= cardLeft(v) - 12 + EPS, `${tag}：卡开着时那句话伸到卡底下（到 ${L + docked}，卡从 ${cardLeft(v)} 起）`);
    assert.ok(docked > 100, `${tag}：卡开着时那句话只剩 ${docked} 宽`);
    if ((v.w === 1280 && v.h === 720) || (v.w === 844 && v.h === 390)) assert.ok(docked > 180, `${tag}：卡开着时那句话只剩 ${docked} 宽`);
  }
  assert.ok(moved >= 5);
  /* 在自己公司上班的卡（onpost.css 照抄 is-venue 的那一套）一样让：同一条规则里两个都写着，卡的大小两边一样 */
  for (const r of venue) if (r.sels.includes(T_VENUE)) assert.ok(r.sels.includes(T_POST), '上班的卡开着时那句话也到卡的左边为止');
  for (const v of SCREENS) {
    const same = (sel: string, prop: string) => assert.equal(eff(onpost, ['body.is-onpost' + sel], prop, v), eff(venue, ['body.is-venue' + sel], prop, v), `${v.w}×${v.h}：onpost.css 的卡（${prop}）和场所的卡不一样了，这边按场所的卡算的位置对不上`);
    same(' .scrim:not(.intro)', 'padding'); same(' .scrim:not(.intro) .card', 'width');
  }
});

test('「梦想达成了」那颗胶囊（.smart）：屋里在右上角、不跳；卡开着贴卡的左边；矮屏躲开顶上那一条；家里矮横屏让到操作面板左边', () => {
  assert.ok(VENUE.includes('body.is-inside .smart{top:150px;left:auto;right:12px;transform:none;animation:none}'), '屋里的胶囊');
  assert.ok(VENUE.includes('body.is-venue .smart,body.is-onpost .smart{right:calc(min(400px,40vw) + 24px)}'), '卡开着的胶囊');
  assert.ok(!/body\.is-inside \.smart\{top:1[0-3]\dpx\}/.test(VENUE), '矮屏的胶囊不另挪到 142 以上（会被顶上那一条盖住左上角）');
  assert.ok(VENUE.includes('main:has(> .palette) > .smart{right:calc(236px + env(safe-area-inset-right,0px))}'), '家里矮横屏的胶囊');
  /* 屋里的镜头（Interior.tsx）上面留 150、矮屏 124：胶囊落在屋子那一块的上沿，而且在顶上那一条的下沿以下（那一条 92 起、两行字约 50 高，844×390 量过到 142；矮屏的屋子 124 起，这一截被它压着） */
  const BAR_BOTTOM = 92 + 50;
  /* 2026-11-28 起屋里的镜头在 RoomCam.tsx（Interior.tsx 只是把它摆进去） */
  const m = /t: H < (\d+) \? (\d+) : (\d+)/.exec(read('RoomCam.tsx')); assert.ok(m, 'RoomCam.tsx 里认不出镜头上面留多少');
  const [cut, lowT, highT] = m.slice(1).map(Number); assert.deepEqual([cut, lowT, highT], [480, 124, 150]);
  for (const h of [cut - 1, cut, 390, 720]) {
    const v = { w: 1000, h }, top = len(need(eff(venue, ['body.is-inside .smart'], 'top', v), 'top'), v), roomTop = h < cut ? lowT : highT;
    const from = Math.max(roomTop, BAR_BOTTOM); assert.ok(top >= from && top <= from + 10, `高 ${h}：胶囊在 ${top}，屋子那一块从 ${roomTop} 起，顶上那一条到 ${BAR_BOTTOM}`);
  }
  /* 屋里不跳：跳的那段动画自己带着 translateX(-50%)，会把它拽回正中 */
  assert.ok(/@keyframes smartpop\{from\{transform:translateX\(-50%\)/.test(GLOBALS), 'globals.css 的 smartpop 带着 translateX(-50%)');
  for (const v of SCREENS) {
    assert.equal(eff(venue, ['body.is-inside .smart'], 'animation', v), 'none'); assert.equal(eff(venue, ['body.is-inside .smart'], 'transform', v), 'none');
    /* 卡开着：胶囊的右沿离卡的左沿正好空 12 */
    const right = len(need(eff(venue, ['body.is-inside .smart', 'body.is-venue .smart'], 'right', v), 'right'), v);
    assert.ok(v.w - right <= cardLeft(v) - 12 + EPS, `${v.w}×${v.h}：卡开着时胶囊压在卡上`);
  }
  /* 家里矮横屏：操作面板 right 10、宽 216（globals.css 矮横屏），胶囊的右沿在面板左边再空 10；两样让的是同一边的安全区 */
  assert.ok(GLOBALS.includes('.palette{left:auto;right:10px;top:98px;bottom:70px;transform:none;width:216px;'), 'globals.css 矮横屏的操作面板');
  assert.ok(FIT.includes('body .create,body .palette{margin-right:env(safe-area-inset-right,0px)}'), 'phone-fit.css 矮横屏让面板让开右边的安全区');
  assert.ok(hasRule(fit, 'body .palette', 'margin-right', 'env(safe-area-inset-right,0px)', SHORT));
  for (const v of [{ w: 844, h: 390 }, { w: 667, h: 375 }, { w: 568, h: 320 }]) {
    const pr = len(need(eff(globals, ['.palette'], 'right', v), '.palette 的 right'), v), pw = len(need(eff(globals, ['.palette'], 'width', v), '.palette 的 width'), v);
    const sr = len(need(eff(venue, ['main:has(> .palette) > .smart'], 'right', v), '家里胶囊的 right'), v);
    assert.ok(sr >= pr + pw + 10, `${v.w}×${v.h}：胶囊 right ${sr}，面板占到 ${pr + pw}`);
  }
  assert.equal(eff(venue, ['main:has(> .palette) > .smart'], 'right', { w: 1280, h: 720 }), undefined, '电脑上面板在底下，胶囊不用让');
});

test('achievement reveals stay centered with scroll access on short screens', () => {
  const scrim = ach.find(r => r.sels.includes('.ach-scrim'));
  const card = ach.find(r => r.sels.includes('.ach-one'));
  assert.equal(scrim?.decl.position, 'fixed'); assert.equal(scrim?.decl.inset, '0');
  assert.equal(scrim?.decl.overflow, 'auto'); assert.equal(card?.decl.margin, 'auto');
  assert.ok(ACH.includes('prefers-reduced-motion:reduce'));
});

test('这几样确实都是 <main> 的直接孩子（venue.css 的 :has 和 Room.tsx 量操作面板都靠这一点）', () => {
  const game = read('Game.tsx'), main = game.slice(game.indexOf('<main>'), game.indexOf('</main>'));
  assert.ok(main.length > 0, 'Game.tsx 里有 <main>');
  assert.match(main, /\n {6}\{created \? <><Hud \/>[^\n]*<SheetBits \/><\/> :/, 'Game.tsx：<Hud /> 和 <SheetBits /> 在 <main> 下面的片段里，没有别的元素包着');
  const hud = read('Hud.tsx'), body = hud.slice(hud.indexOf('export default function Hud()'));
  assert.match(body, /return \(\n {4}<>\n/, 'Hud 返回一个片段');
  for (const t of ['<Smart /><NoSaveBar />', '<Guide />', '<ErrandChip />', '<Toast />']) assert.ok(body.includes('\n      ' + t), `Hud 的片段里直接挂着 ${t}`);
  assert.ok(hud.includes('return show && t ? <div className="toast">{t}</div> : null;'), 'Toast 直接是 .toast');
  assert.ok(hud.includes('return <button className="smart" onClick={reopenEnding}>🎯 Dream achieved · Pick your next goal</button>;') && hud.includes('return <button className="smart" onClick={fix[low].run}>'), 'Smart 直接是 .smart');
  assert.ok(/return \(\n {4}<div className=\{'guide' \+ \(st\.ready \? ' ready' : ''\)\}>/.test(hud), 'Guide 直接是 .guide / .guide.ready');
  assert.ok(/return \(\n {4}<div className="guide errand"/.test(hud), 'ErrandChip 直接是 .guide.errand');
  assert.match(body, /\{mode === 'room' && visit && \(\n {8}<>\n {10}<div className="palette">/, '串门时的操作面板在片段里');
  assert.match(body, /\{mode === 'room' && !visit && \(\n {8}<>\n {10}<div className="palette(?: [^"]+)?">/, '自己家的操作面板在片段里');
  /* 绿条和进账那一下在别的文件里：SheetBits → LoopBits → LadderStrip，一路都是片段 */
  assert.match(read('SheetBits.tsx'), /return <>[^\n]*<LoopBits \/>[^\n]*<\/>;/, 'SheetBits 的片段里挂着 LoopBits');
  assert.match(read('LoopBits.tsx'), /return <>[^\n]*<LadderStrip \/>[^\n]*<\/>;/, 'LoopBits 的片段里挂着 LadderStrip');
  const ladder = read('LadderStrip.tsx');
  assert.ok(ladder.includes('className="guide ladder flash"') && ladder.includes("className={'guide ladder' + (r.ready ? ' ready' : '')}"), 'LadderStrip 的条还是 .guide.ladder（.ready、.flash）');
  assert.ok(read('Room.tsx').includes("document.querySelector('main > .palette')"), 'Room.tsx 量的就是 <main> 下面的操作面板');
});
