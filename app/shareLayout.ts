// 分享图的排版（纯算术：不碰画布，运行时也不引别的模块，所以在 node 里就能测）。
// 图是竖版 1080 × 1440：顶上一幅街景，下面一张白卡，卡上依次是头像、名字、标签、大字、一句话、一行一行的字，卡底是小格子，最底下两行页脚。
// 这里先把“画什么、画在哪”算成一张清单（planPoster），shareDraw.ts 的画布只管照着画：
// 字会不会出框、会不会压到格子，测试里用假的量字函数就查得出来，不用开浏览器。
// 底色、街景、白卡、头像不在清单里（它们要图片、渐变和阴影，归 shareDraw 画）；位置记在 POSTER_CARD / POSTER_FACE，清单上的字都绕着它们排。
import type { ShareCard } from './shareCard';

/** 整张图的大小；photoH 是顶上那幅街景的高（1080 × 608 正好 16:9） */
export const POSTER = { w: 1080, h: 1440, photoH: 608 } as const;
/** 白卡：x 48–1032，y 548–1292，圆角 44 */
export const POSTER_CARD = { x: 48, y: 548, w: 984, h: 744, r: 44 } as const;
/** 头像：圆心压在白卡的上沿，直径 240，外面一圈 8 px 的白边 */
export const POSTER_FACE = { cx: 192, cy: 548, d: 240, ring: 8 } as const;
/** 页脚第一行：游戏的名字和那句话 */
export const POSTER_BRAND = 'Toronto Days · torontodays.com';
/** 页脚第二行：和 shareCard.ts 的 SHARE_FOOT 是同一句（shareLayout.test.ts 钉着两边一字不差）。不直接引那个文件，是为了排版这一半不把整个存档模块带进来 */
export const POSTER_FOOT = 'Life in a game: game money, numbers from my own save.';

/** 清单上的一条。字的 y 是这一行的中线（画的时候 textBaseline 用 'middle'），x 是左对齐的左边 / 右对齐的右边；框的 x、y 是左上角，r 是圆角 */
export type Op = { t: 'text'; text: string; x: number; y: number; size: number; weight: string; color: string; align: 'left' | 'right' } | { t: 'box'; x: number; y: number; w: number; h: number; r: number; fill: string };
/** 量一行字有多宽：字、字号、粗细。画布上用 measureText，测试里用假的 */
export type Measure = (text: string, size: number, weight: string) => number;

/** 把原图居中裁成 dw:dh 那个比例，返回裁原图上的哪一块（可以带小数，drawImage 认）。哪个尺寸不是正数，就返回一块空的，画的人当作没有图 */
export function cover(sw: number, sh: number, dw: number, dh: number): { sx: number; sy: number; sw: number; sh: number } {
  if (![sw, sh, dw, dh].every((v) => Number.isFinite(v) && v > 0)) return { sx: 0, sy: 0, sw: 0, sh: 0 };
  /* 先乘后除：比例一样的时候（1080 × 608 放进 1080 × 608）算出来正好是整张，不会因为小数的误差裁出原图外面半个像素 */
  if (sw * dh > sh * dw) { const w = Math.min(sw, (sh * dw) / dh); return { sx: (sw - w) / 2, sy: 0, sw: w, sh }; } /* 原图更扁：裁掉左右两边 */
  const h = Math.min(sh, (sw * dh) / dw); return { sx: 0, sy: (sh - h) / 2, sw, sh: h }; /* 原图更高：裁掉上下两头 */
}

// ── 折行 ──
const DOTS = '…', ZWJ = String.fromCodePoint(0x200d);
const cp = (s: string): number => s.codePointAt(0) ?? 0;
/** 贴在前一个字上、自己不占地方的码位：零宽连接符、变体选择符、肤色、组合符号、键帽、旗子用的标签 */
const sticky = (c: number): boolean => c === 0x200d || (c >= 0xfe00 && c <= 0xfe0f) || (c >= 0x1f3fb && c <= 0x1f3ff) || (c >= 0x300 && c <= 0x36f) || c === 0x20e3 || (c >= 0xe0020 && c <= 0xe007f);
/** 旗子是两个这样的码位拼成的 */
const flagHalf = (c: number): boolean => c >= 0x1f1e6 && c <= 0x1f1ff;
/** 把一段字拆成一个一个“看起来是一个字”的小块。卡上到处是表情（🏘️ 后面跟着一个看不见的变体选择符，有的表情是几个码位拼的）：
    折行和截断都按小块来，才不会把一个表情从中间劈开、剩半个画成方框 */
function glyphs(text: string): string[] {
  const out: string[] = [];
  for (const ch of text) {
    const c = cp(ch), i = out.length - 1, prev = i >= 0 ? out[i] : '';
    if (prev && (sticky(c) || prev.endsWith(ZWJ) || (flagHalf(c) && prev.length === 2 && flagHalf(cp(prev))))) out[i] = prev + ch; else out.push(ch);
  }
  return out;
}
/** 不能落在一行开头的标点：轮到它开头的时候，它前面那个字陪它一起到下一行 */
const NO_START = new Set([...'，。、；：！？）》」』】〉”’…—·％%,.;:!?)]}']);
/** 不能留在一行末尾的标点：前引号、前括号跟着后面的字走 */
const NO_END = new Set([...'（《「『【〈“‘([{']);
/** 英文、数字、钱的符号这一类：连着的一串（$30,000、SUV、10%）当成一块，不从中间折 */
const wordy = (g: string): boolean => { const c = cp(g); return g.length === 1 && ((c > 0x20 && c < 0x7f) || c === 0xa5 || c === 0xffe5); };
/** 把小块并成“不能拆开的一块一块”。空格跟着前面那一块（一行就不会以空格开头）。各块原样接起来就是原文 */
function tokens(text: string): string[] {
  const out: string[] = []; let last = '';
  for (const g of glyphs(text)) {
    if (out.length && (g === ' ' || NO_START.has(g) || NO_END.has(last) || (wordy(g) && wordy(last)))) out[out.length - 1] += g; else out.push(g);
    last = g;
  }
  return out;
}
/** “…”前面不留的东西：空白、话还没说完的标点、前引号前括号、已经有的省略号 */
const SOFT = new Set([...' ，、；：,;:·—…', ...NO_END]);
/** 这一行后面还有没放下的字：行末写上 …。放不下就从末尾一个一个去掉，去到放得下为止 */
function dots(measure: (t: string) => number, row: string, width: number): string {
  const gs = glyphs(row), trim = () => { while (gs.length && SOFT.has(gs[gs.length - 1])) gs.pop(); };
  trim();
  while (gs.length > 1 && measure(gs.join('') + DOTS) > width) { gs.pop(); trim(); }
  return gs.join('') + DOTS;
}
/** 折行，并且说一声有没有截断（planPoster 要知道“后面还有没有字”，才好在最后一行写 …） */
function flow(measure: (t: string) => number, text: string, width: number, max: number): { rows: string[]; cut: boolean } {
  const rows: string[] = [], n = Math.floor(max);
  if (typeof text !== 'string' || !text) return { rows, cut: false };
  if (!(n >= 1)) return { rows, cut: true };
  let cur = '';
  for (const tok of tokens(text)) {
    if (rows.length > n) break; /* 已经多出一行，够知道后面还有了，剩下的不用再量 */
    if (measure(cur + tok) <= width) { cur += tok; continue; }
    if (cur) { rows.push(cur); cur = ''; }
    if (measure(tok) <= width) { cur = tok; continue; }
    /* 这一块自己就比一行宽（很长的英文网名）：只好一个字一个字地折。一行至少放一个字，再窄也要往下走 */
    for (const g of glyphs(tok)) {
      if (!cur || measure(cur + g) <= width) { cur += g; continue; }
      /* the space or the comma after a split-up word must not start the next row: the last letter goes down with it */
      const gs = g === ' ' || NO_START.has(g) ? glyphs(cur) : [];
      if (gs.length > 1) { const tail = [gs.pop() as string]; while (gs.length > 1 && NO_START.has(tail[0])) tail.unshift(gs.pop() as string); rows.push(gs.join('')); cur = tail.join('') + g; } else { rows.push(cur); cur = g; }
    }
  }
  if (cur) rows.push(cur);
  if (rows.length <= n) return { rows, cut: false };
  rows.length = n; rows[n - 1] = dots(measure, rows[n - 1], width);
  return { rows, cut: true };
}
/** 把一段字折成最多 max 行，每行不超过 width。没截断的时候，各行原样接起来就是原文；放不完就截断，最后一行以 … 结尾。
    折的地方讲规矩：句号逗号不落在行首，前引号不留在行尾，$30,000 这样的一串不从中间折。空字符串返回 []。
    只有一种情况会超宽：单单一个字就比 width 宽，那一行只放它一个 */
export function wrap(measure: (t: string) => number, text: string, width: number, max: number): string[] { return flow(measure, text, width, max).rows; }

// ── 排一张图 ──
/** 字的颜色：深色的正文、标签上的黄字、那一句话的灰、格子里小字的灰、格子的底、页脚的白 */
const INK = '#2b2540', GOLD = '#ffd54f', SUB = '#5b5870', DIM = '#7a7690', CELL = '#f4f2f9', WHITE = '#ffffff', FOOT = 'rgba(255,255,255,.9)';
/** 白卡里的字都排在 x 96–984 之间（888 宽）：标签的右边、右边那一列格子的右边也都是 984 */
const LEFT = 96, RIGHT = 984, WIDE = RIGHT - LEFT;
/** 名字那一行：头像占着 x 64–320，名字从 336 起；这一行的中线在 616，标签高 56（y 588–644） */
const NAME_X = 336, NAME_Y = 616, TAG_H = 56, TAG_PAD = 24;
/** 大字：一行时中线在 760，从 96 号往下缩；缩到 60 号还放不下就折成两行，行高 72。大字这一块至少算到 y 808（96 号字的底），下面的字才不会因为大字缩小了而跟着上下跳 */
const TITLE_Y = 760, TITLE_FROM = 96, TITLE_MIN = 60, TITLE_LH = 72;
/** 格子：两列（左 96、左 564，各宽 420），高 116，上下隔 16，最下一排的底在 y 1260。没有格子的时候，字最低也只排到 1260 */
const CELL_X2 = 564, CELL_W = 420, CELL_H = 116, CELL_GAP = 16, CELL_BOTTOM = 1260, CELL_PAD = 24;
/** 页脚：两行都从 x 72 起，缩到 936 宽以内 */
const FOOT_X = 72, FOOT_W = 936;

const tidy = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
/** 把一行字从 from 号起两号两号地缩，缩到放得下、或者到了 min 号为止（和 Promos.tsx 的 fit 一个缩法，只是不碰画布） */
function shrink(measure: Measure, text: string, weight: string, width: number, from: number, min: number): number {
  let s = from; while (s > min && measure(text, s, weight) > width) s -= 2; return s;
}

/** 把一张分享卡排成清单：白卡里的名字、标签、大字、一句话、一行一行的字、格子，和白卡下面的两行页脚。按清单的先后画就对（框在它上面的字之前）。
    字从上往下排，格子从卡底往上排；字排到离格子顶 16 px 就停，后面还有没排下的，最后一行末尾写 …。
    name 是图上写的名字（shareName() 给的）；measure 量一行字的宽度 */
export function planPoster(card: ShareCard, name: string, measure: Measure): Op[] {
  const ops: Op[] = [];
  const at = (size: number, weight: string) => (t: string) => measure(t, size, weight);
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => { ops.push({ t: 'box', x, y, w, h, r, fill }); };
  const put = (text: string, x: number, y: number, size: number, weight: string, color: string, align: 'left' | 'right' = 'left') => { if (text) ops.push({ t: 'text', text, x, y, size, weight, color, align }); };
  /** 只许一行的字：放不下就截断加 … */
  const one = (text: string, size: number, weight: string, width: number): string => flow(at(size, weight), text, width, 1).rows[0] || '';

  /* 标签：深底黄字的小圆角条，右边对齐到 984。名字排在它左边，所以先排它 */
  const tag = one(tidy(card.tag), 30, 'bold', 280), tagW = tag ? Math.ceil(measure(tag, 30, 'bold')) + TAG_PAD * 2 : 0, tagX = RIGHT - tagW;
  if (tag) { box(tagX, NAME_Y - TAG_H / 2, tagW, TAG_H, TAG_H / 2, INK); put(tag, RIGHT - TAG_PAD, NAME_Y, 30, 'bold', GOLD, 'right'); }
  /* 名字：从 56 号往下缩，不许碰到标签（留 16 px）；缩到 28 号还放不下才截断 */
  const who = tidy(name), room = (tag ? tagX - 16 : RIGHT) - NAME_X;
  if (who) { const s = shrink(measure, who, 'bold', room, 56, 28); put(one(who, s, 'bold', room), NAME_X, NAME_Y, s, 'bold', INK); }

  /* 大字 */
  const title = tidy(card.title); let y = TITLE_Y + TITLE_FROM / 2;
  if (title) {
    const s = shrink(measure, title, 'bold', WIDE, TITLE_FROM, TITLE_MIN), rows = measure(title, s, 'bold') <= WIDE ? [title] : wrap(at(s, 'bold'), title, WIDE, 2);
    rows.forEach((r, i) => put(r, LEFT, TITLE_Y + (i - (rows.length - 1) / 2) * TITLE_LH, s, 'bold', INK));
    y = Math.max(y, TITLE_Y + ((rows.length - 1) / 2) * TITLE_LH + s / 2);
  }

  /* 格子从卡底往上排，所以先算它们占到哪：上面的字要知道自己能排到多低。值是空的格子不画（不留一个空框） */
  const cells = (Array.isArray(card.cells) ? card.cells : []).map((c): [string, string] => [tidy(c?.[0]), tidy(c?.[1])]).filter((c) => c[1]).slice(0, 6);
  const tiers = Math.ceil(cells.length / 2), cellsTop = CELL_BOTTOM - tiers * CELL_H - Math.max(0, tiers - 1) * CELL_GAP, floor = tiers ? cellsTop - 16 : CELL_BOTTOM;

  /* 一句话（44 号，最多 3 行，行高 60），再是一行一行的字（40 号，一共最多 7 行，行高 58）。先攒着不画：排完才知道最后一行是谁、要不要写 … */
  const body: { text: string; y: number; size: number; weight: string; color: string }[] = [];
  y += 16;
  /** 排一段字，返回“有没有整条没排下的”（一条排到一半截断的，flow 已经替它写了 …） */
  const lay = (texts: string[], size: number, weight: string, color: string, lh: number, cap: number, min: number = size): boolean => {
    /* 放得下几行：最后一行字的底（中线往下半个字号）不能低过 floor */
    const budget = Math.min(cap, Math.max(0, Math.floor((floor - size / 2 - y - lh / 2) / lh) + 1)); let used = 0, left = false;
    for (const raw of texts) {
      const t = tidy(raw); if (!t) continue;
      if (used >= budget) { left = true; break; }
      /* A line that is a little too wide (English runs longer) is first set a few sizes smaller, down to min, so it stays on one row; only if that is not enough does it wrap at the full size */
      const fit = shrink(measure, t, weight, WIDE, size, min); let sz = measure(t, fit, weight) <= WIDE ? fit : size, f = flow(at(sz, weight), t, WIDE, budget - used);
      /* wrapped at the full size and the rows that are left are not enough: smaller, down to min, before anything is cut off */
      while (f.cut && sz > min) { sz -= 2; f = flow(at(sz, weight), t, WIDE, budget - used); }
      if (f.cut && sz < size) { sz = size; f = flow(at(sz, weight), t, WIDE, budget - used); }
      for (const r of f.rows) body.push({ text: r, y: y + lh / 2 + lh * used++, size: sz, weight, color });
    }
    if (used) y += used * lh + 12;
    return left;
  };
  const subLeft = lay([card.sub], 44, '600', SUB, 60, 3), linesLeft = lay(Array.isArray(card.lines) ? card.lines : [], 40, '500', INK, 58, 7, 32);
  if ((subLeft || linesLeft) && body.length) { const b = body[body.length - 1]; b.text = dots(at(b.size, b.weight), b.text, WIDE); }
  for (const b of body) put(b.text, LEFT, b.y, b.size, b.weight, b.color);

  /* 格子：上面一行小字（28 号），下面是值（40 号粗体，太长就缩，缩到 24 号还放不下就折成两行，两行也放不下才截断）。单出来的最后一个占满一整排，不让右边空着半张卡 */
  cells.forEach(([k, v], i) => {
    const lone = i === cells.length - 1 && i % 2 === 0, x = i % 2 ? CELL_X2 : LEFT, w = lone ? WIDE : CELL_W, top = cellsTop + Math.floor(i / 2) * (CELL_H + CELL_GAP), inner = w - CELL_PAD * 2;
    box(x, top, w, CELL_H, 20, CELL);
    put(one(k, 28, '500', inner), x + CELL_PAD, top + 36, 28, '500', DIM);
    const s = shrink(measure, v, 'bold', inner, 40, 24);
    if (measure(v, s, 'bold') <= inner) { put(v, x + CELL_PAD, top + 80, s, 'bold', INK); return; }
    /* Still too wide at 24 (long English names like a home's full name): two rows instead of cutting it off, 28 down to 22; only what still doesn't fit ends with … */
    let s2 = 28, two = flow(at(s2, 'bold'), v, inner, 2);
    while (two.cut && s2 > 22) { s2 -= 2; two = flow(at(s2, 'bold'), v, inner, 2); }
    if (two.rows.length < 2) { put(two.rows[0] || '', x + CELL_PAD, top + 80, s2, 'bold', INK); return; }
    two.rows.forEach((r, j) => put(r, x + CELL_PAD, top + 68 + j * 30, s2, 'bold', INK));
  });

  /* 页脚：白卡下面的两行，直接写在底色上 */
  const s1 = shrink(measure, POSTER_BRAND, 'bold', FOOT_W, 44, 20); put(one(POSTER_BRAND, s1, 'bold', FOOT_W), FOOT_X, 1346, s1, 'bold', WHITE);
  const s2 = shrink(measure, POSTER_FOOT, '500', FOOT_W, 26, 16); put(one(POSTER_FOOT, s2, '500', FOOT_W), FOOT_X, 1404, s2, '500', FOOT);
  return ops;
}

/** 挪过以后，白卡里最后一行字的底离格子顶（没有格子就是离白卡的底）留多少 */
export const LIFT_GAP = 40;
/** 字排完了，白卡里还空着一大截（成就卡的说明只有一行；留影卡、渔获卡没有格子，下半张全空）：把白卡的上半截——标签、名字、大字、一句话、一行一行的字——
    连同白卡的上沿和头像一起往下挪，空出来的高度让给顶上的街景，卡上就不会空着一大条。格子和页脚不动，白卡的底也不动。
    返回挪过的清单（新的一份，原来那份不动）和挪了多少 dy：白卡从 POSTER_CARD.y + dy 起、头像的圆心在那条线上、街景高 POSTER.photoH + dy。街景最多挪成正方形 */
export function liftPoster(ops: Op[]): { ops: Op[]; dy: number } {
  const cellTops = ops.flatMap((o) => (o.t === 'box' && o.fill === CELL ? [o.y] : [])), bottom = POSTER_CARD.y + POSTER_CARD.h, top = cellTops.length ? Math.min(...cellTops) : bottom;
  /* 上半截：格子以外的框（标签的底），和格子顶上面的字。页脚在白卡下面、格子里的字在格子顶下面，都不算 */
  const up = (o: Op): boolean => (o.t === 'box' ? o.fill !== CELL : o.y < top);
  const low = ops.filter(up).map((o) => (o.t === 'box' ? o.y + o.h : o.y + o.size / 2));
  const dy = low.length ? Math.max(0, Math.min(POSTER.w - POSTER.photoH, Math.floor((cellTops.length ? top : bottom) - LIFT_GAP - Math.max(...low)))) : 0;
  return { ops: ops.map((o): Op => (dy && up(o) ? { ...o, y: o.y + dy } : { ...o })), dy };
}
