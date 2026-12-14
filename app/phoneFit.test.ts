// phone-fit.css 是一张「盖在别的样式表上面」的表，画面今晚没人在真手机上看过，所以把它答应的事尽量算出来：
// 写法上的规矩（body 开头、不用重要标记、没有回车符）、矮横屏的捏人面板照 globals.css 一起算下来在不在屏幕里、
// 十二个小按钮撑完有多大、撑出去的那一圈有没有伸进隔壁按钮、刘海那几族名单全不全、电脑上是不是一条都不生效。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SHEET_SHARE } from './createAim';

const APP = import.meta.dirname;
const read = (name: string) => readFileSync(join(APP, name), 'utf8');
const raw = read('phone-fit.css');

type Rule = { media: string; sels: string[]; decl: Record<string, string> };
/** 够用的小解析：去掉注释，认最外层的规则和 @media 里的规则；别的 @ 开头的块（动画）跳过 */
function parse(text: string): Rule[] {
  const out: Rule[] = [];
  const walk = (body: string, media: string) => {
    let i = 0;
    while (i < body.length) {
      const open = body.indexOf('{', i); if (open < 0) break;
      let depth = 1, j = open + 1;
      while (j < body.length && depth > 0) { if (body[j] === '{') depth++; else if (body[j] === '}') depth--; j++; }
      const head = body.slice(i, open).trim(), inner = body.slice(open + 1, j - 1);
      if (head.startsWith('@media')) walk(inner, head.slice(6).trim());
      else if (!head.startsWith('@')) {
        const decl: Record<string, string> = {};
        for (const d of inner.split(';')) { const k = d.indexOf(':'); if (k > 0) decl[d.slice(0, k).trim()] = d.slice(k + 1).trim(); }
        out.push({ media, sels: head.split(',').map((s) => s.trim()), decl });
      }
      i = j;
    }
  };
  walk(text.replace(/\/\*[\s\S]*?\*\//g, ''), '');
  return out;
}

type View = { w: number; h: number; coarse: boolean };
/** 这条 @media 在这块屏幕上生不生效（只认今晚用到的几种条件；不认得的当不生效） */
function applies(media: string, v: View): boolean {
  if (!media) return true;
  return media.split(',').some((q) => q.split(/\band\b/).every((part) => {
    const m = /\(\s*([a-z-]+)\s*:\s*([^)]+?)\s*\)/.exec(part); if (!m) return false;
    const k = m[1], val = m[2], n = parseFloat(val);
    if (k === 'max-width') return v.w <= n;
    if (k === 'min-width') return v.w >= n;
    if (k === 'max-height') return v.h <= n;
    if (k === 'min-height') return v.h >= n;
    if (k === 'orientation') return (v.w > v.h ? 'landscape' : 'portrait') === val;
    if (k === 'pointer') return (v.coarse ? 'coarse' : 'fine') === val;
    return false;
  }));
}
/** 把 12px、48vw、min(380px,48vw) 这样的长度换成像素 */
function px(s: string, v: View): number {
  const t = s.trim(), f = /^(min|max)\((.+)\)$/.exec(t);
  if (f) { const parts = f[2].split(',').map((p) => px(p, v)); return f[1] === 'min' ? Math.min(...parts) : Math.max(...parts); }
  const n = parseFloat(t);
  if (/^-?[\d.]+vw$/.test(t)) return (n * v.w) / 100;
  if (/^-?[\d.]+vh$/.test(t)) return (n * v.h) / 100;
  if (/^-?[\d.]+px$/.test(t) || t === '0') return n;
  throw new Error('认不得的长度：' + s);
}

const mine = parse(raw), globals = parse(read('globals.css'));
const SHORT = '(orientation:landscape) and (max-height:540px)', TOUCH = '(pointer:coarse)';
/** 我这张表里给某个选择器设某个属性的规则：只许有一条（表里不靠自己盖自己，不然这里就得再算一遍先后） */
function one(sel: string, prop: string): Rule {
  const hit = mine.filter((r) => r.sels.includes(sel) && prop in r.decl);
  assert.equal(hit.length, 1, `"${sel}」的 ${prop} 应该正好有一条规则，现在有 ${hit.length} 条`);
  return hit[0];
}
const SAFE = { bottom: 'env(safe-area-inset-bottom,0px)', left: 'env(safe-area-inset-left,0px)', right: 'env(safe-area-inset-right,0px)' };

const PHONES: Record<string, View> = {
  小横屏: { w: 667, h: 375, coarse: true }, 更小的横屏: { w: 640, h: 360, coarse: true }, 大横屏: { w: 844, h: 390, coarse: true },
  竖屏: { w: 390, h: 844, coarse: true }, 小竖屏: { w: 360, h: 640, coarse: true },
};
const DESKTOP: View = { w: 1280, h: 720, coarse: false };

test('写法：没有回车符，不用重要标记，每条选择器以 body 开头，只有 @media 这一种块', () => {
  assert.ok(!raw.includes('\r'), '这个文件是 LF 行尾');
  assert.ok(!/!\s*important/i.test(raw), '靠多一级 body 压住别的表，不用重要标记');
  assert.ok(mine.length >= 20, `解析出 ${mine.length} 条规则（太少说明解析坏了）`);
  for (const r of mine) for (const s of r.sels) assert.ok(s.startsWith('body '), `选择器「${s}」没有以 body 开头`);
  const blocks = raw.replace(/\/\*[\s\S]*?\*\//g, '').match(/@[a-z-]+/g) || [];
  assert.deepEqual([...new Set(blocks)], ['@media']);
  assert.deepEqual([...new Set(mine.map((r) => r.media))].sort(), ['', SHORT, TOUCH, '(orientation:portrait) and (max-width:720px)'].sort());
});

/** 把 globals.css 和这张表里管 .create 的规则，按这块屏幕上生效的先后叠起来 */
function createStyle(v: View): Record<string, string> {
  const s: Record<string, string> = {};
  for (const r of globals) if (r.sels.includes('.create') && applies(r.media, v)) Object.assign(s, r.decl);
  for (const r of mine) if (r.sels.includes('body .create') && applies(r.media, v)) Object.assign(s, r.decl); /* 多一级 body，所以排在后面 */
  return s;
}

test('矮横屏的捏人面板：那条规则里有 translateY(-50%) 和 bottom:auto', () => {
  const r = one('body .create', 'transform');
  assert.equal(r.media, SHORT);
  assert.equal(r.decl.transform, 'translateY(-50%)');
  assert.equal(r.decl.bottom, 'auto');
  assert.equal(r.decl['border-radius'], '24px');
});

test('矮横屏的捏人面板：和 globals.css 叠起来算，整张卡在屏幕里，靠右，不再只剩半屏高', () => {
  for (const name of ['小横屏', '更小的横屏', '大横屏']) {
    const v = PHONES[name], s = createStyle(v);
    assert.equal(s.top, '50%', name); assert.equal(s.transform, 'translateY(-50%)', `${name}：竖向居中，横向不再多挪半个身位`);
    assert.equal(s.bottom, 'auto', `${name}：不再被 bottom:0 压成下半屏`);
    const width = px(s.width, v), right = px(s.right, v), left = v.w - right - width;
    assert.ok(left >= 0 && right >= 0, `${name}：面板横向 ${left.toFixed(0)}–${(v.w - right).toFixed(0)}，屏幕宽 ${v.w}`);
    assert.ok(left >= v.w / 2, `${name}：面板从 ${left.toFixed(0)} 开始，左半边留给小人（createAim.test.ts 里小人最右到一半以内）`);
    assert.ok(px(s['max-height'], v) <= v.h, `${name}：最高 ${px(s['max-height'], v).toFixed(0)}，屏幕高 ${v.h}`);
    assert.equal(s['border-radius'], '24px', name);
  }
  // 审计量到的坏样子是 [495,188,815,375]（屏幕 667 宽）；现在算出来应该是 335–655
  const v = PHONES.小横屏, s = createStyle(v);
  assert.equal(Math.round(v.w - px(s.right, v) - px(s.width, v)), 335);
  assert.equal(Math.round(v.w - px(s.right, v)), 655);
});

test('竖屏的捏人面板还是贴底的抽屉，最多占下面 62%（镜头就是照这个数摆的）', () => {
  for (const name of ['竖屏', '小竖屏']) {
    const v = PHONES[name], s = createStyle(v);
    assert.equal(s.transform, 'translateX(50%)', `${name}：矮横屏那条规则在竖屏不生效`);
    assert.equal(s.bottom, '0', name);
    assert.equal(s['max-height'], `${Math.round(SHEET_SHARE * 100)}vh`,`${name}：globals.css 改了面板的高度，createAim.ts 的 SHEET_SHARE 和竖屏镜头要跟着改`);
    assert.equal(s['border-bottom'], `${SAFE.bottom} solid #fff`, `${name}：底部横条那一截垫白边，「下一步」不落进去`);
  }
});

test('用鼠标的电脑：生效的只有安全区那几条，而安全区在没有刘海的屏幕上是 0', () => {
  for (const v of [DESKTOP, { w: 1920, h: 1080, coarse: false }, { w: 800, h: 600, coarse: false }]) {
    for (const r of mine) {
      if (!applies(r.media, v)) continue;
      for (const [k, val] of Object.entries(r.decl)) assert.ok(val.includes('env(safe-area-inset-'), `${v.w}×${v.h} 的电脑上「${r.sels[0]}…」的 ${k}:${val} 会生效`);
    }
  }
  // 没关在条件里的规则更要查：它们在所有设备上都生效
  for (const r of mine.filter((x) => !x.media)) for (const [k, val] of Object.entries(r.decl)) assert.ok(/^env\(safe-area-inset-(bottom|left|right),0px\)( solid transparent)?$/.test(val), `"${r.sels[0]}…」的 ${k}:${val}`);
});

test('触屏上不出现讲键盘的话；鼠标照旧', () => {
  for (const sel of ['body .enter small', 'body .hint.walk']) {
    const r = one(sel, 'display');
    assert.equal(r.media, TOUCH, sel); assert.equal(r.decl.display, 'none', sel);
    assert.ok(applies(r.media, PHONES.小横屏) && !applies(r.media, DESKTOP));
  }
  // 这两条认的是 Hud.tsx 里的写法：那边改了，这边会悄悄失效
  const hud = read('Hud.tsx');
  assert.ok(/className="enter"[^\n]*<small> ?or press E<\/small>/.test(hud), 'Hud.tsx 里「或按 E」不再是 .enter 里的 <small>，phone-fit.css 第 2 块要跟着改');
  assert.ok(hud.includes('className="hint walk"'), 'Hud.tsx 里走路提示不再叫 .hint.walk，phone-fit.css 第 2 块要跟着改');
});

/** inset 的一到四个数，换成 [上, 右, 下, 左] */
function inset(v: string): [number, number, number, number] {
  const p = v.split(/\s+/).map((x) => { assert.match(x, /^(0|-?\d+px)$/, `inset 里的「${x}"`); return parseFloat(x); });
  const [t, r = t, b = t, l = r] = p;
  return [t, r, b, l];
}
// 审计 5.2 在 667×375 上量到的十二样（宽 × 高，像素），和它们横向离隔壁按钮多远（gap；没写就是旁边没有挨着的按钮）
const SMALL: { name: string; base: string; after?: string; w: number; h: number; gap?: number; fixed?: boolean }[] = [
  { name: '顶栏的钟', base: 'body .top .clock', w: 189, h: 16, gap: 0 },
  { name: '钱旁边的 +', base: 'body .top .cash .plus', w: 24, h: 24 },
  { name: '顶栏的 ⚙', base: 'body .top .gear', after: 'body .top .gear.music+.gear::after', w: 28, h: 28 },
  { name: '新手任务的收起', base: 'body .guide button.x', w: 25, h: 25, fixed: true },
  { name: '卡片的 ✕', base: 'body .card-h .x', w: 28, h: 28, gap: 10 },
  { name: '名字开关 / 切视角', base: 'body .camsw', w: 88, h: 28, fixed: true },
  { name: '喊话 / 开麦', base: 'body .talk button', w: 42, h: 30, gap: 4 },
  { name: '表情', base: 'body .emotes button', w: 34, h: 34, gap: 5 },
  { name: '← Go out', base: 'body .inside-bar .inside-out', w: 67, h: 33 },
  { name: '路上的喇叭 / 跳过', base: 'body .rh-btns button', w: 59, h: 28, gap: 8 },
  { name: '底栏的去处', base: 'body .bnav-tabs button', w: 46, h: 38, gap: 2 },
  { name: '捏人的颜色圆点', base: 'body .create .sw button', w: 30, h: 30, gap: 7 },
];

test('十二个小按钮：点得到的范围两个方向都超过 40 像素，而且不伸进隔壁按钮', () => {
  assert.equal(SMALL.length, 12);
  for (const b of SMALL) {
    const shell = one(b.base + '::after', 'content');
    assert.equal(shell.media, TOUCH, `${b.name}：只在触屏上撑`);
    assert.equal(shell.decl.content, '""'); assert.equal(shell.decl.position, 'absolute');
    const r = one(b.after || b.base + '::after', 'inset');
    assert.equal(r.media, TOUCH, b.name);
    const [t, rt, bt, l] = inset(r.decl.inset), w = b.w - l - rt, h = b.h - t - bt;
    assert.ok(w > 40 && h > 40, `${b.name}：撑完是 ${w}×${h}`);
    assert.ok(t <= 0 && rt <= 0 && bt <= 0 && l <= 0, `${b.name}：只许往外撑`);
    if (b.gap !== undefined) assert.ok(-l <= b.gap && -rt <= b.gap, `${b.name}：横向撑了 ${-l} / ${-rt}，离隔壁只有 ${b.gap}`);
  }
});

test('顶栏紧挨着的 🎵 和 ⚙：互相不伸进对方；🎵 横向只到 32（如实记着，不改样子做不到 40）', () => {
  const [mt, mr, mb, ml] = inset(one('body .top .gear.music::after', 'inset').decl.inset);
  const [st, sr, sb, sl] = inset(one('body .top .gear.music+.gear::after', 'inset').decl.inset);
  assert.equal(mr, 0, '🎵 不往右撑'); assert.equal(sl, 0, '⚙ 不往左撑');
  assert.ok(-ml <= 4, '🎵 左边离「+」最近时只隔 4 像素');
  assert.equal(28 - ml - mr, 32); assert.ok(28 - mt - mb > 40);
  assert.ok(28 - sl - sr > 40 && 28 - st - sb > 40);
  // Hud.tsx 里这两个按钮得还是紧挨着的兄弟，上面那个「+」选择器才认得到 ⚙
  /* 2026-11-28: the gear left the bar (it is "More" on the second row now, .top2); the sound button is followed by the money chip.
     The .gear.music+.gear rule above stays in phone-fit.css in case a gear ever comes back beside it; what matters now is that the two are where the layout expects */
  assert.match(read('Hud.tsx'), /<MusicButton className="gear music" \/>\s*<CashChip \/>/, 'the sound button is the last thing before the money');
  assert.match(read('Hud.tsx'), /<div className="top2">[\s\S]{0,900}<CityMore \/>/, 'the menu the gear used to open is "More" on the second row');
});

test('定位：本来就有定位的两样不许再设 position，别的都先给 relative；会横着滑的那一排不加', () => {
  for (const b of SMALL) {
    const setters = mine.filter((r) => r.sels.includes(b.base) && 'position' in r.decl);
    if (b.fixed) assert.equal(setters.length, 0, `${b.name} 本来是 absolute / fixed，改了它就跑位了`);
    else { assert.equal(setters.length, 1, b.name); assert.equal(setters[0].decl.position, 'relative'); assert.equal(setters[0].media, TOUCH); }
  }
  assert.ok(!mine.some((r) => r.sels.some((s) => s.includes('.me-tabs'))), '.me-tabs 是横着滑的，伸出去的那一圈会让它多出竖向滚动');
});

test('这十二样在别的样式表里都没用过 ::after（用过的话两边会抢同一块）', () => {
  const others = readdirSync(APP).filter((f) => f.endsWith('.css') && f !== 'phone-fit.css');
  assert.ok(others.includes('globals.css') && others.includes('nav.css') && others.includes('ride.css'));
  for (const f of others) {
    const text = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const b of SMALL) { const s = b.base.slice(5); assert.ok(!text.includes(s + '::after') && !text.includes(s + ':after'), `${f} 里已经有「${s}::after"`); }
  }
});

test('刘海和底部横条：贴底的一族一起让，左右两族各让各的', () => {
  // 规格点名的十三样，加上搜「贴底」搜出来的 .trial-desk
  for (const n of ['.bnav', '.stick', '.run', '.enter', '.talk', '.emotes', '.hint', '.palette', '.rh-steer', '.rh-pedal', '.rh-tip', '.rh-led', '.trial-desk']) {
    const r = one('body ' + n, 'margin-bottom'); assert.equal(r.media, '', n); assert.equal(r.decl['margin-bottom'], SAFE.bottom, n);
  }
  for (const n of ['.stick', '.guide', '.rh-steer.l', '.rh-pedal.stop']) { const r = one('body ' + n, 'margin-left'); assert.equal(r.media, '', n); assert.equal(r.decl['margin-left'], SAFE.left, n); }
  for (const n of ['.run', '.emotes', '.camsw', '.done', '.rh-steer.r', '.rh-pedal.go', '.rh-meter', '.trial-desk']) { const r = one('body ' + n, 'margin-right'); assert.equal(r.media, '', n); assert.equal(r.decl['margin-right'], SAFE.right, n); }
  // 平时居中、只有矮横屏才靠边的三样：只在矮横屏里让，免得平时被推偏
  for (const n of ['.create', '.palette']) { const r = one('body ' + n, 'margin-right'); assert.equal(r.media, SHORT, n); assert.equal(r.decl['margin-right'], SAFE.right, n); }
  const furn = one('body .furn-act', 'margin-left'); assert.equal(furn.media, SHORT); assert.equal(furn.decl['margin-left'], SAFE.left); assert.equal(furn.decl['margin-bottom'], SAFE.bottom);
  // 楼盘卡：遮罩底下多一条透明的边，把卡顶到底栏上面
  assert.equal(one('body .hc-scrim', 'border-bottom').decl['border-bottom'], `${SAFE.bottom} solid transparent`);
});

test('名单里的每一样，在原来的样式表里确实贴着那条边（那边改了靠哪边，这里要跟着改）', () => {
  const src = [...globals, ...parse(read('nav.css')), ...parse(read('ride.css')), ...parse(read('house.css')), ...parse(read('roomx.css'))]; /* 屋里左下角那一块（.rx-root，钓鱼面板也在里面）是总装二加进名单的 */
  const anchored = (sel: string, side: string) => src.some((r) => r.sels.includes(sel) && side in r.decl && r.decl[side] !== 'auto');
  for (const r of mine) for (const side of ['bottom', 'left', 'right']) {
    if (!(('margin-' + side) in r.decl)) continue;
    for (const s of r.sels) assert.ok(anchored(s.slice(5), side), `"${s.slice(5)}」在原来的样式表里没有 ${side}，却在这里让了 ${side} 边`);
  }
  assert.ok(src.some((r) => r.sels.includes('.hc-scrim') && /84px$/.test(r.decl.padding || '')), '楼盘卡的遮罩不再靠底下留 84 像素让开底栏了');
});

test('layout.tsx：这张表紧跟在 globals.css 后面引进来', () => {
  assert.ok(read('layout.tsx').replace(/\r/g, '').includes('import "./globals.css";\nimport "./phone-fit.css";\n'));
});
