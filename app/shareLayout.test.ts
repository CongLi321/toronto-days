// 分享图排版的测试：不开浏览器，用一个假的量字函数，查“字和格子都在框里、谁也不压谁、该在的字都在”。运行：npx tsx --test app/shareLayout.test.ts
// 图上的位置和字号都是规格里定死的数（白卡 x 48–1032 / y 548–1292，名字的中线 616，大字的中线 760……），这里一个一个钉住。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR_NAMES } from './brands';
import { DISTRICTS, DREAMS, HOMES, JOBS } from './data';
import { ORIGINS, originOdds, type OriginId } from './origins';
import type { ShareCard } from './shareCard';
import { LIFT_GAP, POSTER, POSTER_BRAND, POSTER_CARD, POSTER_FACE, POSTER_FOOT, cover, liftPoster, planPoster, wrap, type Op } from './shareLayout';
import { ACHIEVEMENTS, get, resetGame, set } from './store';

type TextOp = Extract<Op, { t: 'text' }>; type BoxOp = Extract<Op, { t: 'box' }>;
interface Rect { x0: number; y0: number; x1: number; y1: number }

/** 假的量字函数：汉字、全角标点、表情算一个字号宽，英文、数字、半角符号算 0.55 个；贴在前一个字上的变体选择符和零宽连接符不占地方 */
const em = (t: string): number => { let n = 0; for (const ch of t) { const c = ch.codePointAt(0) ?? 0; n += c === 0x200d || (c >= 0xfe00 && c <= 0xfe0f) ? 0 : c < 0x2000 ? 0.55 : 1; } return n; };
const measure = (t: string, size: number): number => em(t) * size;
/** 给 wrap 用的：按 40 号字量 */
const m40 = (t: string): number => em(t) * 40;

const EPS = 1e-6, INK = '#2b2540';
const isText = (op: Op): op is TextOp => op.t === 'text', isBox = (op: Op): op is BoxOp => op.t === 'box';
/** 一条东西占的地方。字的 y 是中线，上下各半个字号；右对齐的字 x 是右边 */
const rectOf = (op: Op): Rect => {
  if (op.t === 'box') return { x0: op.x, y0: op.y, x1: op.x + op.w, y1: op.y + op.h };
  const w = measure(op.text, op.size), x0 = op.align === 'right' ? op.x - w : op.x;
  return { x0, y0: op.y - op.size / 2, x1: x0 + w, y1: op.y + op.size / 2 };
};
const within = (a: Rect, b: Rect): boolean => a.x0 >= b.x0 - EPS && a.y0 >= b.y0 - EPS && a.x1 <= b.x1 + EPS && a.y1 <= b.y1 + EPS;
const overlap = (a: Rect, b: Rect): boolean => a.x0 < b.x1 - EPS && b.x0 < a.x1 - EPS && a.y0 < b.y1 - EPS && b.y0 < a.y1 - EPS;
const PAGE: Rect = { x0: 0, y0: 0, x1: POSTER.w, y1: POSTER.h };
const CARD: Rect = { x0: POSTER_CARD.x, y0: POSTER_CARD.y, x1: POSTER_CARD.x + POSTER_CARD.w, y1: POSTER_CARD.y + POSTER_CARD.h };
/** 头像连白边占的那一块：清单上的东西都不许伸到它底下（头像是最后画的，会盖住） */
const FACE: Rect = { x0: POSTER_FACE.cx - POSTER_FACE.d / 2 - POSTER_FACE.ring, y0: POSTER_FACE.cy - POSTER_FACE.d / 2 - POSTER_FACE.ring, x1: POSTER_FACE.cx + POSTER_FACE.d / 2 + POSTER_FACE.ring, y1: POSTER_FACE.cy + POSTER_FACE.d / 2 + POSTER_FACE.ring };

const card = (p: Partial<ShareCard> = {}): ShareCard => ({ kind: 'life', tag: 'Milestones', title: 'My Toronto milestones', sub: '', cells: [], lines: [], caption: '', skin: 0, file: 'x', ...p });
const zi = (n: number, ch = '字'): string => ch.repeat(n);
const longest = (xs: string[]): string => xs.reduce((a, b) => (em(b) > em(a) ? b : a), '');
/** 数据表里最长的那几样：排版要按它们留余地 */
const HOME = longest(Object.values(HOMES).map((h) => h.name)), JOB = longest(Object.values(JOBS).map((j) => j.name)), CAR = longest(Object.values(CAR_NAMES).map((c) => c[1]));
const DREAM = longest(Object.values(DREAMS).map((d) => d.name)), PLACE = longest(Object.values(DISTRICTS).map((d) => d.name)), NAME12 = zi(12, 'T'), NAME12_WIDE = zi(12);

/** 一张清单拆开来看：标签的框、格子的框、格子里的字、白卡里别的字（名字、标签、大字、一句话、一行一行的字）、页脚 */
function parts(ops: Op[]) {
  const texts = ops.filter(isText), boxes = ops.filter(isBox), tagBox = boxes.find((b) => b.fill === INK) || null, cells = boxes.filter((b) => b !== tagBox);
  const inCell = (t: TextOp) => cells.some((c) => within(rectOf(t), rectOf(c)));
  const foot = texts.filter((t) => t.y > CARD.y1), cellTexts = texts.filter((t) => t.y <= CARD.y1 && inCell(t)), body = texts.filter((t) => t.y <= CARD.y1 && !inCell(t));
  /** 大字：左边 96、粗体、中线在 724–796 之间的那一两行 */
  const title = body.filter((t) => t.x === 96 && t.weight === 'bold' && t.y >= 724 && t.y <= 796);
  return { texts, boxes, tagBox, cells, foot, cellTexts, body, title, subs: body.filter((t) => t.size === 44 && t.color === '#5b5870'), lines: body.filter((t) => t.x === 96 && t.size >= 32 && t.size <= 40 && t.weight === '500') };
}
/** 一个格子里的值：粗体的那一两行接起来 */
const valueIn = (cellTexts: TextOp[], b: BoxOp): string => cellTexts.filter((t) => t.weight === 'bold' && within(rectOf(t), rectOf(b))).map((t) => t.text).join('');
/** 每一张图都要过的检查。返回拆开的清单，各个测试再接着查自己那一样 */
function audit(c: ShareCard, name: string, label: string) {
  const ops = planPoster(c, name, measure), p = parts(ops);
  for (const op of ops) {
    for (const v of op.t === 'box' ? [op.x, op.y, op.w, op.h, op.r] : [op.x, op.y, op.size]) assert.ok(Number.isFinite(v), `${label}：清单里有不是数的数`);
    if (op.t === 'text') { assert.ok(op.text.trim().length > 0 && op.size >= 14, `${label}：空的字或者小得看不见的字`); assert.ok(op.align === 'left' || op.align === 'right'); assert.ok(!/[\r\n\t]/.test(op.text), `${label}：字里有换行`); }
    else assert.ok(op.w > 0 && op.h > 0, `${label}：没有大小的框`);
    assert.ok(within(rectOf(op), PAGE), `${label}：出了 1080 × 1440：${JSON.stringify(op)}`);
    assert.ok(!overlap(rectOf(op), FACE), `${label}：伸到头像底下了：${JSON.stringify(op)}`);
  }
  /* 格子：个数对、都在白卡里面、最下一排的底在 1260、每个格子里正好一行小字一行值 */
  const want = c.cells.filter((x) => x[1].trim()).slice(0, 6);
  assert.equal(p.cells.length, want.length, `${label}：格子的个数`);
  /* 一个格子里是一行小字，加一行值（太长的值折成两行） */
  for (const b of p.cells) { assert.ok(within(rectOf(b), CARD), `${label}：格子出了白卡`); const inside = p.cellTexts.filter((t) => within(rectOf(t), rectOf(b))), vals = inside.filter((t) => t.weight === 'bold').length; assert.ok(inside.length - vals === 1 && (vals === 1 || vals === 2), `${label}：一个格子里是一行小字加一两行值`); }
  if (p.cells.length) assert.equal(Math.max(...p.cells.map((b) => b.y + b.h)), 1260, `${label}：最下一排格子的底`);
  for (const [, v] of want) assert.ok(p.cells.some((b) => valueIn(p.cellTexts, b) === v.trim()), `${label}：格子的值不在图上或者被截断了：${v}`);
  /* 白卡里别的字：都在白卡里、在 x 96–984 之间，底离格子顶至少 16 px；没有格子就不低过 1260 */
  const cellsTop = p.cells.length ? Math.min(...p.cells.map((b) => b.y)) : 1260 + 16;
  for (const t of p.body) {
    const r = rectOf(t);
    assert.ok(within(r, CARD) && r.x0 >= 96 - EPS && r.x1 <= 984 + EPS, `${label}：字出了白卡里排字的那一块：${t.text}`);
    assert.ok(r.y1 <= cellsTop - 16 + EPS, `${label}：字的底压到格子的顶了：${t.text}（底 ${r.y1}，格子顶 ${cellsTop})`);
  }
  /* 谁也不压谁：任何两行字不重叠，白卡里的字不压在格子上 */
  p.texts.forEach((a, i) => p.texts.slice(i + 1).forEach((b) => assert.ok(!overlap(rectOf(a), rectOf(b)), `${label}：两行字叠在一起：「${a.text}」和「${b.text}"`)));
  for (const t of p.body) for (const b of p.cells) assert.ok(!overlap(rectOf(t), rectOf(b)), `${label}：字压在格子上：${t.text}`);
  /* 大字：整句都在（一行，或者折成两行接起来）；实在太长才许以 … 结尾 */
  const title = c.title.replace(/\s+/g, ' ').trim(), shown = p.title.map((t) => t.text).join('');
  if (title) assert.ok(shown === title || (shown.endsWith('…') && title.startsWith(shown.slice(0, -1))), `${label}：大字不在图上：要「${title}」，图上是「${shown}"`);
  /* 页脚两行每张图都有，都不超过 936 宽 */
  assert.deepEqual(p.foot.map((t) => t.text), [POSTER_BRAND, POSTER_FOOT], `${label}：页脚`);
  for (const t of p.foot) assert.ok(measure(t.text, t.size) <= 936 + EPS && t.x === 72);
  return { ops, ...p };
}
/** 图上这几行接起来是不是原文（没截断），或者是原文的开头加一个 …（截断了） */
const shownAll = (rows: TextOp[], text: string): boolean => rows.map((t) => t.text).join('') === text;
const shownCut = (rows: TextOp[], text: string): boolean => { const s = rows.map((t) => t.text).join(''); return s.endsWith('…') && text.startsWith(s.slice(0, -1)); };

// ── 图的大小、裁街景 ──
test('图是竖版 1080 × 1440（3:4），街景那一块高 608；白卡和头像在说好的位置', () => {
  assert.deepEqual({ ...POSTER }, { w: 1080, h: 1440, photoH: 608 }); assert.equal(POSTER.w / POSTER.h, 3 / 4);
  assert.deepEqual({ ...POSTER_CARD }, { x: 48, y: 548, w: 984, h: 744, r: 44 }); assert.equal(POSTER_CARD.x + POSTER_CARD.w, 1032); assert.equal(POSTER_CARD.y + POSTER_CARD.h, 1292);
  assert.deepEqual({ ...POSTER_FACE }, { cx: 192, cy: 548, d: 240, ring: 8 });
});

test('cover：裁的那一块在原图里面、居中、尽量大，比例和 1080:608 差不到 1 px', () => {
  for (const [sw, sh] of [[1920, 1080], [1080, 1920], [844, 390], [390, 844], [1280, 640], [1080, 608], [2560, 1440], [640, 640], [3000, 500], [301, 1999]]) {
    const r = cover(sw, sh, POSTER.w, POSTER.photoH), tag = `${sw}×${sh}`;
    assert.ok(r.sx >= 0 && r.sy >= 0 && r.sx + r.sw <= sw + EPS && r.sy + r.sh <= sh + EPS, `${tag}：裁到原图外面去了`);
    assert.ok(Math.abs((r.sw / r.sh) * POSTER.photoH - POSTER.w) < 1, `${tag}：比例不对`);
    assert.ok(Math.abs(r.sx - (sw - r.sw) / 2) < EPS && Math.abs(r.sy - (sh - r.sh) / 2) < EPS, `${tag}：没居中`);
    assert.ok(Math.abs(r.sw - sw) < EPS || Math.abs(r.sh - sh) < EPS, `${tag}：还能裁得更大`);
  }
  assert.deepEqual(cover(1080, 608, 1080, 608), { sx: 0, sy: 0, sw: 1080, sh: 608 }, '比例一样就整张用');
  assert.deepEqual(cover(1080, 1920, 1080, 608), { sx: 0, sy: 656, sw: 1080, sh: 608 }, '竖着的原图：裁掉上下');
  assert.deepEqual(cover(192, 192, 240, 240), { sx: 0, sy: 0, sw: 192, sh: 192 }, '方的头像放进方的框：整张用');
  assert.deepEqual(cover(400, 200, 100, 100), { sx: 100, sy: 0, sw: 200, sh: 200 }, '扁的原图放进方的框：裁掉左右');
});

test('cover：原图或者目标的尺寸不是正数，返回一块空的，不出 NaN', () => {
  for (const a of [[0, 1080, 1080, 608], [1920, 0, 1080, 608], [1920, 1080, 0, 608], [1920, 1080, 1080, 0], [-5, 10, 10, 10], [NaN, 10, 10, 10], [Infinity, 10, 10, 10]]) {
    assert.deepEqual(cover(a[0], a[1], a[2], a[3]), { sx: 0, sy: 0, sw: 0, sh: 0 }, JSON.stringify(a));
  }
});

// ── 折行 ──
test('wrap：每行不超宽；没截断的时候，各行接起来就是原文', () => {
  const texts = [...Object.values(ORIGINS).flatMap((o) => [o.tip, o.story.replace(/\n+/g, ''), 'This draw gives you: ' + o.tip]), ...ACHIEVEMENTS.map((a) => a.desc), ...Object.values(DISTRICTS).map((d) => d.blurb), `🔑 包租公 / 包租婆`, `Bought "${HOME}"`, 'Ctrl+C 复制，Ctrl+V 粘贴'];
  for (const text of texts) for (const width of [888, 420, 372, 200, 96]) {
    const rows = wrap(m40, text, width, 999);
    assert.equal(rows.join(''), text, `接起来不是原文（宽 ${width}):${text}`);
    for (const r of rows) assert.ok(m40(r) <= width + EPS, `超宽（宽 ${width}): "${r}"`);
    if (width >= 200) assert.ok(rows.length <= Math.ceil(m40(text) / width) * 2 + 1, `折得太碎（宽 ${width}):${rows.length} 行`); /* 一行再怎么让标点和钱数，也不会空出一半 */
  }
  assert.deepEqual(wrap(m40, 'Toronto', 888, 3), ['Toronto'], '放得下就是一行');
});

test('wrap：放不完就截断，最后一行以 … 结尾，留下的是原文的开头', () => {
  const text = 'Carrying a $3,000 small loan, withdrawn automatically in 14 days; with no way back, you learn everything 30% faster';
  for (const max of [1, 2, 3]) for (const width of [888, 420, 200]) {
    const rows = wrap(m40, text, width, max), all = wrap(m40, text, width, 99);
    if (all.length <= max) { assert.deepEqual(rows, all); continue; }
    assert.equal(rows.length, max); assert.ok(rows[max - 1].endsWith('…') && !rows[max - 1].endsWith('……'));
    for (const r of rows) assert.ok(m40(r) <= width + EPS, `截断以后超宽：「${r}"`);
    assert.deepEqual(rows.slice(0, -1), all.slice(0, max - 1), '前面几行和不截断时一样');
    assert.ok(text.startsWith(rows.join('').slice(0, -1)), '留下的是原文的开头');
  }
  assert.deepEqual(wrap(m40, '一二三，四五六七八九', 4.5 * 40, 1), ['一二三…'], '… 前面不留逗号');
  assert.deepEqual(wrap(m40, '一二…三四五六', 3 * 40, 1), ['一二…'], '原来就有省略号的地方不写成两个');
  assert.deepEqual(wrap(m40, '一二三四五六', 3 * 40, 1), ['一二…'], '为了放下 …，去掉一个字');
});

test('wrap：空字符串、行数不到 1，都返回空的', () => {
  assert.deepEqual(wrap(m40, '', 888, 3), []);
  for (const max of [0, -1, 0.5, NaN]) assert.deepEqual(wrap(m40, 'Toronto', 888, max), [], `行数 ${max}`);
});

test('wrap：句号逗号不落在行首，前引号不留在行尾，$30,000 这样的一串不从中间折', () => {
  assert.deepEqual(wrap(m40, '一二三四，五六七八', 4 * 40, 9), ['一二三', '四，五六', '七八'], '逗号轮到行首：前面那个字陪它下来');
  assert.deepEqual(wrap(m40, '一二三「四五」六', 4 * 40, 9), ['一二三', '「四五」', '六'], '前引号轮到行尾：跟着后面的字走');
  assert.deepEqual(wrap(m40, '起步 $30,000，住安大略湖', 6 * 40, 9), ['起步 ', '$30,000，住', '安大略湖'], '钱数不拆开');
  /* English: breaks fall on spaces, a word or a money amount is never split, and no row starts with a space */
  assert.deepEqual(wrap(m40, 'Save $30,000 on your own today', 12 * 0.55 * 40 + 0.01, 9), ['Save ', '$30,000 on ', 'your own ', 'today']);
  const closers = '，。、；：！？）》」』”’…%,.;:!?)', openers = '（《「『“‘([';
  for (const o of Object.values(ORIGINS)) for (const text of [o.tip, o.story.replace(/\n+/g, '')]) for (const width of [888, 420, 240]) {
    const rows = wrap(m40, text, width, 99);
    rows.forEach((r, i) => {
      if (i > 0) assert.ok(!closers.includes([...r][0]) && r[0] !== ' ', `行首是标点或空格（宽 ${width}): "${r}"`);
      if (i < rows.length - 1) assert.ok(!openers.includes([...r].pop() || ''), `行尾是前引号（宽 ${width}): "${r}"`);
    });
    for (const money of text.match(/\$[\d,]+|\d+%/g) || []) assert.ok(rows.some((r) => r.includes(money)), `"${money}」被拆开了（宽 ${width})`);
  }
});

test('wrap：表情不从中间劈开；一个字就比一行宽、很长的英文，也照样往下走', () => {
  const house = String.fromCodePoint(0x1f3d8, 0xfe0f), family = String.fromCodePoint(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467), flag = String.fromCodePoint(0x1f1e8, 0x1f1f3), thumb = String.fromCodePoint(0x1f44d, 0x1f3fd);
  /* 用“一个码位算一格”来量，一行只许一格：拼起来的表情再长也只能整个占一行 */
  const perCode = (t: string): number => [...t].length;
  assert.deepEqual(wrap(perCode, house + family + flag + thumb + '枫', 1, 9), [house, family, flag, thumb, '枫']);
  assert.deepEqual(wrap(m40, '枫叶人', 10, 9), ['枫', '叶', '人'], '再窄，一行也放一个字');
  const ten = 10 * 0.55 * 40 + 0.01, long = wrap(m40, 'W'.repeat(40), ten, 9); /* 一行正好十个字母（多留 0.01，免得小数加出来差一点点） */
  assert.deepEqual(long, ['W'.repeat(10), 'W'.repeat(10), 'W'.repeat(10), 'W'.repeat(10)], '一串比一行还长的英文：按字母折');
  assert.deepEqual(wrap(m40, 'W'.repeat(40), ten, 2), ['W'.repeat(10), 'W'.repeat(8) + '…']);
});

// ── 排一张图：各样东西的位置 ──
test('标签：深底黄字，右边对齐到 984，y 588–644；框排在字前面', () => {
  for (const tag of ['My backstory', 'Achievement card', 'Dream achieved', 'Milestones', 'Toronto snapshot', 'Catch']) {
    const { ops, tagBox, body } = audit(card({ tag }), NAME12, tag), w = Math.ceil(em(tag) * 30) + 48;
    assert.deepEqual(tagBox, { t: 'box', x: 984 - w, y: 588, w, h: 56, r: 28, fill: '#2b2540' });
    const text = body.find((t) => t.text === tag); assert.deepEqual(text, { t: 'text', text: tag, x: 960, y: 616, size: 30, weight: 'bold', color: '#ffd54f', align: 'right' });
    assert.ok(ops.indexOf(tagBox!) < ops.indexOf(text!), '先画框再画字');
    assert.ok(within(rectOf(text!), rectOf(tagBox!)), '字在框里');
  }
  assert.equal(audit(card({ tag: '' }), NAME12, '没有标签').tagBox, null);
});

test('名字：左 336、中线 616，从 56 号往下缩，不碰到标签；实在太长才截断', () => {
  const nameOf = (c: ShareCard, name: string) => { const p = audit(c, name, name); return { op: p.body.find((t) => t.x === 336), tagBox: p.tagBox }; };
  const short = nameOf(card(), 'A newcomer');
  assert.deepEqual(short.op, { t: 'text', text: 'A newcomer', x: 336, y: 616, size: 56, weight: 'bold', color: '#2b2540', align: 'left' });
  for (const tag of ['Catch', 'My backstory', 'Dream achieved']) {
    const { op, tagBox } = nameOf(card({ tag }), NAME12), room = tagBox!.x - 16 - 336;
    assert.equal(op!.text, NAME12, '12 个字的名字不截断'); assert.ok(op!.size <= 56 && op!.size >= 28 && op!.size % 2 === 0);
    assert.ok(measure(NAME12, op!.size) <= room && (op!.size === 56 || measure(NAME12, op!.size + 2) > room), `缩到刚好放得下为止（${tag}:${op!.size} 号）`);
    assert.ok(rectOf(op!).x1 <= tagBox!.x - 16 + EPS, '离标签至少 16 px');
    /* a 12-character name in full-width characters is twice as wide: it has to shrink, and still is not cut */
    const w = nameOf(card({ tag }), NAME12_WIDE);
    assert.equal(w.op!.text, NAME12_WIDE); assert.ok(w.op!.size < 56 && w.op!.size >= 28 && w.op!.size % 2 === 0);
    assert.ok(measure(NAME12_WIDE, w.op!.size) <= room && measure(NAME12_WIDE, w.op!.size + 2) > room, `缩到刚好放得下为止（${tag}:${w.op!.size} 号）`);
    assert.ok(rectOf(w.op!).x1 <= w.tagBox!.x - 16 + EPS, '离标签至少 16 px');
  }
  assert.equal(nameOf(card({ tag: 'My backstory' }), NAME12_WIDE).op!.size, 32); /* room 754 - 16 - 336 = 402; 402 / 12 = 33.5 */
  const wide = nameOf(card({ tag: 'My backstory' }), 'W'.repeat(40));
  assert.ok(wide.op!.size === 28 && wide.op!.text.endsWith('…') && 'W'.repeat(40).startsWith(wide.op!.text.slice(0, -1)) && rectOf(wide.op!).x1 <= wide.tagBox!.x - 16 + EPS, '缩到 28 号还放不下：截断');
  assert.equal(nameOf(card({ tag: '' }), 'A newcomer').op!.size, 56);
  assert.equal(nameOf(card(), '').op, undefined, '没有名字就不画');
  assert.equal(nameOf(card(), '  Ah Ming\n ').op!.text, 'Ah Ming', '名字两头的空白和换行去掉');
});

test('大字：左 96、中线 760，从 96 号往下缩；缩到 60 号还放不下就折成两行', () => {
  const titleOf = (title: string) => audit(card({ title }), 'Ah Ming', title).title;
  assert.deepEqual(titleOf('My Toronto milestones'), [{ t: 'text', text: 'My Toronto milestones', x: 96, y: 760, size: 76, weight: 'bold', color: '#2b2540', align: 'left' }]);
  assert.equal(titleOf(zi(9))[0].size, 96, '9 个字正好放得下 96 号'); /* 9 × 96 = 864 ≤ 888 */
  assert.deepEqual(titleOf(zi(10)).map((t) => [t.size, t.y]), [[88, 760]]); /* 888 ÷ 10 = 88.8 */
  assert.deepEqual(titleOf(zi(12)).map((t) => [t.size, t.y]), [[74, 760]]); /* 12 × 74 = 888，正好 */
});

test('大字：60 号放不下一行就折两行（中线 724 和 796），两行也放不下才以 … 结尾', () => {
  const titleOf = (title: string) => audit(card({ title }), 'Ah Ming', title).title;
  const fits = zi(14) + 'a'; /* 14.55 × 60 = 873 ≤ 888：还是一行 */
  assert.deepEqual(titleOf(fits).map((t) => [t.text, t.size, t.y]), [[fits, 60, 760]]);
  const two = titleOf(zi(15)); /* 15 × 60 = 900 > 888 */
  assert.deepEqual(two.map((t) => [t.size, t.y, t.x]), [[60, 724, 96], [60, 796, 96]]); assert.equal(two.map((t) => t.text).join(''), zi(15));
  const cut = titleOf(zi(40));
  assert.equal(cut.length, 2); assert.equal(cut[0].text, zi(14)); assert.ok(cut[1].text.endsWith('…') && measure(cut[1].text, 60) <= 888);
  assert.equal(audit(card({ title: '' }), 'Ah Ming', '没有大字').title.length, 0);
});

test('一句话：44 号、灰色、行高 60，从大字下面排起，最多 3 行', () => {
  const one = audit(card({ sub: '每次抽中的机会：2%' }), 'Ah Ming', '一行');
  assert.deepEqual(one.subs, [{ t: 'text', text: '每次抽中的机会：2%', x: 96, y: 854, size: 44, weight: '600', color: '#5b5870', align: 'left' }]);
  const three = audit(card({ sub: zi(45) }), 'Ah Ming', '三行'); /* 888 ÷ 44 = 20 个字一行 */
  assert.deepEqual(three.subs.map((t) => [t.text.length, t.y]), [[20, 854], [20, 914], [5, 974]]); assert.ok(shownAll(three.subs, zi(45)));
  const cut = audit(card({ sub: zi(70) }), 'Ah Ming', '放不完');
  assert.equal(cut.subs.length, 3); assert.ok(shownCut(cut.subs, zi(70)));
  /* 大字折成两行的时候，这一句跟着往下让：两行大字的底在 826 */
  assert.equal(audit(card({ title: zi(15), sub: '一句' }), 'Ah Ming', '两行大字').subs[0].y, 826 + 16 + 30);
  /* 大字缩小了，这一句不跟着往上跳 */
  assert.equal(audit(card({ title: zi(12), sub: '一句' }), 'Ah Ming', '缩小的大字').subs[0].y, 854);
});

test('一行一行的字：40 号、行高 58，一共最多 7 行；一条太长就折行，折出来的也算在 7 行里', () => {
  const seven = Array.from({ length: 7 }, (_, i) => `🧳 第 ${i + 1} 条大事`);
  const a = audit(card({ lines: seven }), 'Ah Ming', '七行');
  assert.deepEqual(a.lines.map((t) => t.text), seven); assert.deepEqual(a.lines.map((t) => t.y), [853, 911, 969, 1027, 1085, 1143, 1201]);
  assert.deepEqual(a.lines[0], { t: 'text', text: seven[0], x: 96, y: 853, size: 40, weight: '500', color: '#2b2540', align: 'left' });
  /* 有那一句的时候，排在它下面 */
  assert.equal(audit(card({ sub: '一句', lines: seven.slice(0, 3) }), 'Ah Ming', '有一句').lines[0].y, 824 + 60 + 12 + 29);
  /* 第 8 条排不下：只有 7 行，最后一行写 … */
  const eight = audit(card({ lines: [...seven, '第 8 条'] }), 'Ah Ming', '八条');
  assert.equal(eight.lines.length, 7); assert.equal(eight.lines[6].text, seven[6] + '…'); assert.deepEqual(eight.lines.slice(0, 6).map((t) => t.text), seven.slice(0, 6));
  /* 三条各折两行是 6 行，第四条只剩 1 行的地方：截断；第五条没地方：不排 */
  const long = audit(card({ lines: [zi(30, '甲'), zi(30, '乙'), zi(30, '丙'), zi(30, '丁'), '戊'] }), 'Ah Ming', '折行');
  assert.equal(long.lines.length, 7); assert.deepEqual(long.lines.map((t) => t.text[0]).join(''), '甲甲乙乙丙丙丁'); assert.ok(long.lines[6].text.endsWith('…') && !long.lines[6].text.endsWith('……'));
  for (const t of long.lines) assert.ok(measure(t.text, 40) <= 888 + EPS);
  /* 空的那几条不占行 */
  assert.deepEqual(audit(card({ lines: ['', '甲', '  ', '乙'] }), 'Ah Ming', '空行').lines.map((t) => [t.text, t.y]), [['甲', 853], ['乙', 911]]);
});

test('格子：两列（左 96、左 564，各宽 420、高 116，上下隔 16），从卡底往上排，最下一排的底在 1260', () => {
  const six: [string, string][] = [['In game', 'Day 365'], ['Net worth', '$12,345,678'], ['Work', JOB], ['Living in', HOME], ['Achievements', `${ACHIEVEMENTS.length} earned`], ['Check-ins', '30 stamps']];
  const a = audit(card({ cells: six }), 'Ah Ming', '六格');
  assert.deepEqual(a.cells.map((b) => [b.x, b.y, b.w, b.h]), [[96, 880, 420, 116], [564, 880, 420, 116], [96, 1012, 420, 116], [564, 1012, 420, 116], [96, 1144, 420, 116], [564, 1144, 420, 116]]);
  a.cells.forEach((b, i) => {
    const inside = a.cellTexts.filter((t) => within(rectOf(t), rectOf(b))), k = inside.find((t) => t.weight === '500'), vs = inside.filter((t) => t.weight === 'bold');
    assert.deepEqual(k, { t: 'text', text: six[i][0], x: b.x + 24, y: b.y + 36, size: 28, weight: '500', color: '#7a7690', align: 'left' });
    assert.equal(vs.map((v) => v.text).join(''), six[i][1]);
    /* 一行的值中线在格子顶下面 80；折成两行的在 68 和 98，字号不超过 28 */
    assert.deepEqual(vs.map((v) => v.y - b.y), vs.length === 1 ? [80] : [68, 98]);
    for (const v of vs) { assert.deepEqual([v.x, v.color, v.align], [b.x + 24, '#2b2540', 'left']); assert.ok(v.size <= (vs.length === 1 ? 40 : 28) && v.size >= 22 && measure(v.text, v.size) <= 372 + EPS); assert.ok(a.ops.indexOf(b) < a.ops.indexOf(v), '先画格子再画里面的字'); }
    assert.ok(a.ops.indexOf(b) < a.ops.indexOf(k!), '先画格子再画里面的字');
  });
  assert.equal(a.cellTexts.find((t) => t.text === 'Day 365')!.size, 40, '放得下的值用 40 号');
  assert.deepEqual(audit(card({ cells: six.slice(0, 4) }), 'Ah Ming', '四格').cells.map((b) => [b.x, b.y]), [[96, 1012], [564, 1012], [96, 1144], [564, 1144]]);
  assert.deepEqual(audit(card({ cells: six.slice(0, 2) }), 'Ah Ming', '两格').cells.map((b) => [b.x, b.y]), [[96, 1144], [564, 1144]]);
  assert.equal(audit(card({ cells: [] }), 'Ah Ming', '没有格子').cells.length, 0);
});

test('格子：最多画 6 个；值是空的不画；单出来的最后一个占满一整排；太长的值先缩小，缩到 24 号还放不下才截断', () => {
  const many: [string, string][] = Array.from({ length: 8 }, (_, i): [string, string] => [`第${i + 1}格`, `值${i + 1}`]);
  const six = planPoster(card({ cells: many }), 'Ah Ming', measure).filter(isText).map((t) => t.text);
  assert.ok(six.includes('值6') && !six.includes('值7') && !six.includes('值8'));
  assert.deepEqual(parts(planPoster(card({ cells: [['Living in', 'Sheppard Basement Room'], ['Goals', ''], ['Work', '  ']] }), 'Ah Ming', measure)).cells.map((b) => [b.x, b.y, b.w]), [[96, 1144, 888]], '只剩一个有值的：一个格子，占满一排');
  assert.deepEqual(audit(card({ cells: many.slice(0, 5) }), 'Ah Ming', '五格').cells.map((b) => [b.x, b.y, b.w]), [[96, 880, 420], [564, 880, 420], [96, 1012, 420], [564, 1012, 420], [96, 1144, 888]]);
  /* 数据表里最长的值：买下最长名字的那套房。40 号放不下，缩到 24 号一行也放不下，折成两行，一个字也不丢 */
  const house = `Bought "${HOME}"`, a = audit(card({ cells: [['In game', 'Day 365'], ['Achievements', '55 / 55'], ['Work', JOB], ['Home', house]] }), 'Ah Ming', '最长的值');
  assert.ok(measure(house, 24) > 372, '这个值 24 号一行放不下，才试得到折两行');
  const hv = a.cellTexts.filter((t) => t.weight === 'bold' && within(rectOf(t), rectOf(a.cells[3])));
  assert.equal(hv.length, 2); assert.equal(hv.map((t) => t.text).join(''), house); assert.ok(hv.every((t) => t.size === hv[0].size && t.size <= 28 && t.size >= 22 && measure(t.text, t.size) <= 372 + EPS && !t.text.endsWith('…')), `折成两行（${hv[0].size} 号）`);
  /* 放得下 24 号一行的值还是一行：缩到刚好放得下 */
  const mid = 'W'.repeat(26), one = parts(planPoster(card({ cells: [['Living in', mid], ['Goals', 'x']] }), 'Ah Ming', measure)).cellTexts.find((t) => t.text === mid)!;
  assert.ok(one.size < 40 && one.size >= 24 && measure(mid, one.size) <= 372 + EPS && measure(mid, one.size + 2) > 372, `缩到刚好放得下（${one.size} 号）`);
  const cutP = parts(planPoster(card({ cells: [['Living in', zi(40)], ['Goals', '买房']] }), 'Ah Ming', measure)), cut = cutP.cellTexts.filter((t) => t.weight === 'bold' && within(rectOf(t), rectOf(cutP.cells[0])));
  assert.ok(cut.length === 2 && cut.every((t) => t.size === 22 && measure(t.text, 22) <= 372 + EPS) && cut[1].text.endsWith('…') && zi(40).startsWith(cut.map((t) => t.text).join('').slice(0, -1)), '40 个字的值：两行 22 号也放不下，截断');
});

test('字排到离格子顶 16 px 就停，后面还有没排下的，最后一行末尾写 …', () => {
  const four: [string, string][] = [['In game', 'Day 9'], ['Achievements', '3 / 55'], ['Work', JOB], ['Living in', HOME]], two = four.slice(0, 2);
  /* 四个格子：格子顶在 1012，字最低到 996。一句占 1 行以后只放得下 1 行字，后面两条排不下 */
  const a = audit(card({ sub: '一句', cells: four, lines: ['甲', '乙', '丙'] }), 'Ah Ming', '四格');
  assert.deepEqual(a.lines.map((t) => [t.text, t.y]), [['甲…', 925]]); assert.ok(rectOf(a.lines[0]).y1 <= 1012 - 16);
  /* 四个格子、三行的一句：正好排到 996；下面的字一行也放不下，于是那一句的最后一行写 … */
  const b = audit(card({ sub: zi(45), cells: four, lines: ['甲'] }), 'Ah Ming', '四格三行');
  assert.equal(b.subs.length, 3); assert.equal(rectOf(b.subs[2]).y1, 996); assert.equal(b.lines.length, 0); assert.ok(shownCut(b.subs, zi(45)));
  /* 三行的一句后面没有别的字：不写 … */
  assert.ok(shownAll(audit(card({ sub: zi(45), cells: four }), 'Ah Ming', '四格三行，没有别的').subs, zi(45)));
  /* 两个格子：格子顶在 1144，字最低到 1128，一句以后放得下 4 行 */
  const c = audit(card({ sub: '一句', cells: two, lines: ['甲', '乙', '丙', '丁', '戊', '己'] }), 'Ah Ming', '两格');
  assert.deepEqual(c.lines.map((t) => t.text), ['甲', '乙', '丙', '丁…']); assert.ok(rectOf(c.lines[3]).y1 <= 1144 - 16 && rectOf(c.lines[3]).y1 + 58 > 1144 - 16, '再多一行就压线了');
  /* 六个格子：格子顶在 880，大字下面没有地方了，一句和一行一行的字都不排（梦想卡本来就没有这两样） */
  const six: [string, string][] = [...four, ['Achievements', '3 earned'], ['Check-ins', '5 stamps']], d = audit(card({ sub: '一句', cells: six, lines: ['甲'] }), 'Ah Ming', '六格');
  assert.equal(d.subs.length + d.lines.length, 0); assert.equal(d.title.length, 1);
});

test('页脚：白卡下面两行，第一行 44 号白色粗体在 y 1346，第二行 26 号在 y 1404；放不下 936 宽就缩', () => {
  const { foot, ops } = audit(card(), 'Ah Ming', '页脚');
  /* 两行英文在正常字宽下使用各自的默认字号。 */
  assert.deepEqual(foot[0], { t: 'text', text: 'Toronto Days · torontodays.com', x: 72, y: 1346, size: 44, weight: 'bold', color: '#ffffff', align: 'left' });
  assert.deepEqual([foot[1].text, foot[1].x, foot[1].y, foot[1].size], ['Life in a game: game money, numbers from my own save.', 72, 1404, 26]);
  assert.deepEqual(ops.slice(-2), foot, '页脚排在清单的最后');
  for (const t of foot) assert.ok(rectOf(t).y0 >= POSTER_CARD.y + POSTER_CARD.h && rectOf(t).y1 <= POSTER.h, '在白卡下面、图里面');
  /* 换一台字特别宽的设备（每个字宽一倍）：两行都缩到 936 以内，字一个不少 */
  const fat = (t: string, size: number): number => em(t) * size * 2, wide = planPoster(card(), 'Ah Ming', fat).filter(isText).slice(-2);
  assert.deepEqual(wide.map((t) => t.text), [POSTER_BRAND, POSTER_FOOT]); for (const t of wide) assert.ok(fat(t.text, t.size) <= 936);
  assert.ok(wide[0].size < 44 && wide[1].size < 26);
});

test('页脚那句话和 shareCard.ts 的 SHARE_FOOT 一字不差', async () => {
  const { SHARE_FOOT } = await import('./shareCard');
  assert.equal(POSTER_FOOT, SHARE_FOOT);
});

test('排版不改卡的内容；同样的卡排两次结果一样；什么都没有的卡只剩页脚，也不出错', () => {
  const c = card({ tag: 'Achievement card', title: '🔑 包租公 / 包租婆', sub: 'Own two homes, one rented out', cells: [['In game', 'Day 9'], ['Achievements', '3 / 55']], lines: ['甲', '乙'] }), before = JSON.stringify(c);
  const a = planPoster(c, NAME12, measure), b = planPoster(c, NAME12, measure);
  assert.equal(JSON.stringify(c), before); assert.deepEqual(a, b); assert.notEqual(a[0], b[0], '每次都是新的清单');
  const empty = planPoster(card({ tag: '', title: '', sub: '', cells: [], lines: [] }), '', measure);
  assert.deepEqual(empty.map((op) => (op.t === 'text' ? op.text : 'box')), [POSTER_BRAND, POSTER_FOOT]);
  /* 字里的换行和连着的空白并成一个空格：画布上一行就是一行 */
  assert.equal(audit(card({ title: '多伦多\n  留影' }), 'Ah Ming', '换行').title[0].text, '多伦多 留影');
});

// ── 六种卡，拿最长的料来排 ──
test('出身签：五种出身（抽到的、放下的）都排得进去，这一签带来什么一个字不丢', () => {
  const odds = originOdds();
  for (const id of Object.keys(ORIGINS) as OriginId[]) for (const down of [false, true]) {
    const o = ORIGINS[id], pct = odds.find((v) => v.id === id)!.pct, line = (down ? 'This start gives you: ' : 'This draw gives you: ') + o.tip;
    const c = card({ kind: 'origin', tag: 'My backstory', title: `${o.icon} ${o.name}`, sub: down ? 'Skipped the draw, chose my own start' : `Chance of drawing this: ${pct}%`, lines: [line], cells: [['Living in', HOME], ['Goals', DREAM]] });
    const a = audit(c, NAME12, `出身签 ${id}`);
    /* 英文的出身名字比四个汉字长：还是一行，从 96 号缩到放得下，不小于 60 号 */
    assert.deepEqual(a.title.map((t) => [t.text, t.y]), [[c.title, 760]]); assert.ok(a.title[0].size >= 60 && a.title[0].size <= 96 && measure(c.title, a.title[0].size) <= 888 && (a.title[0].size === 96 || measure(c.title, a.title[0].size + 2) > 888));
    assert.deepEqual(a.subs.map((t) => t.text), [c.sub]);
    assert.ok(shownAll(a.lines, line) && a.lines.length <= 4, `这一签带来什么没排全：${a.lines.map((t) => t.text).join(' / ')}`);
  }
  assert.ok(Object.values(ORIGINS).some((o) => [...o.tip].length >= 40), '表里应该有一条 40 个字以上的，才算试过最长的');
});

test('成就卡：成就表里每一张（第四格是住处、房子、车三种）都排得进去；40 个字以内的说明一个字不丢', () => {
  const fourths: [string, string][] = [['Living in', HOME], ['Home', `Bought "${HOME}"`], ['Wheels', CAR]];
  assert.ok(ACHIEVEMENTS.length >= 34);
  for (const ach of ACHIEVEMENTS) for (const fourth of fourths) {
    const c = card({ kind: 'ach', tag: 'Achievement card', title: `${ach.icon} ${ach.name}`, sub: ach.desc, cells: [['In game', 'Day 3650'], ['Achievements', `${ACHIEVEMENTS.length} / ${ACHIEVEMENTS.length}`], ['Work', JOB], fourth] });
    const a = audit(c, NAME12, `成就 ${ach.id}`), desc = ach.desc.replace(/\s+/g, ' ').trim();
    assert.equal(a.cells.length, 4); assert.ok(a.subs.length >= 1 && a.subs.length <= 3);
    assert.ok(shownAll(a.subs, desc) || shownCut(a.subs, desc), `成就 ${ach.id}：说明既不是全文也不是开头加 …`);
    if (a.title.length === 1 && em(desc) <= 40) assert.ok(shownAll(a.subs, desc), `成就 ${ach.id}：说明被截断了：${a.subs.map((t) => t.text).join(' / ')}`);
  }
});

test('梦想达成：每一个梦想都排得进去，六个格子的值都在，大字一行放下', () => {
  for (const d of Object.values(DREAMS)) {
    const cells: [string, string][] = [['In game', 'Day 3650'], ['Net worth', '$123,456,789'], ['Work', JOB], ['Living in', HOME], ['Achievements', `${ACHIEVEMENTS.length} earned`], ['Check-ins', '30 stamps']];
    const a = audit(card({ kind: 'dream', tag: 'Dream achieved', title: `Made it: ${d.name}`, cells }), NAME12, `梦想 ${d.name}`);
    /* 英文的梦想名字长：一行放不下的折成两行，不截断，也不压到六个格子 */
    assert.equal(a.cells.length, 6); assert.ok(a.title.length === 1 || a.title.length === 2); assert.equal(a.title.map((t) => t.text).join(''), `Made it: ${d.name}`); assert.ok(a.title[0].size >= 60);
  }
});

test('大事记、留影、渔获：最长的名字也排得进去', () => {
  const lines = ['🧳 Day 3650 in the game', `💼 Working as ${JOB}`, `🏡 Bought "${HOME}"`, `🚗 New wheels: ${CAR}`, `🏆 Dream achieved: ${DREAM}`, '💍 Got married in Toronto', `🎖️ Earned ${ACHIEVEMENTS.length} achievements`];
  const life = audit(card({ lines }), NAME12, 'Milestones');
  assert.deepEqual(life.lines.map((t) => t.text), lines, '七条各占一行，一个字不丢'); assert.equal(life.lines[6].y, 1201);
  const photo = audit(card({ kind: 'photo', tag: 'Toronto snapshot', title: PLACE, sub: 'Day 3650 in the game' }), NAME12, 'Snapshot');
  assert.ok(photo.title.length >= 1 && photo.title.length <= 2); assert.equal(photo.title.map(t => t.text.trim()).join(' '), PLACE); assert.deepEqual(photo.subs.map((t) => t.text), ['Day 3650 in the game']);
  const fish = { name: zi(12, '鱼'), size: zi(12, '斤'), spot: zi(12, '湾') };
  const f = audit(card({ kind: 'fish', tag: 'Catch', title: `🎣 ${fish.name}`, sub: `${fish.size} · ${fish.spot}` }), NAME12, 'Catch');
  assert.equal(f.title.map((t) => t.text).join(''), `🎣 ${fish.name}`); assert.ok(shownAll(f.subs, `${fish.size} · ${fish.spot}`) && f.subs.length === 2);
});

// ── 真的卡：shareCard.ts 的 cardOf 出来的，原样拿来排 ──
test('cardOf 做出来的六种卡，原样排进图里：都在框里，格子的值和大字都在', async () => {
  const { cardOf, shareName, SHARE_NOBODY } = await import('./shareCard');
  const who = { friends: 6, partner: true, married: true }, homes = Object.keys(HOMES), home = homes.find((id) => HOMES[id].name === HOME) || homes[0], job = Object.keys(JOBS).find((id) => JOBS[id].name === JOB) || null;
  const dream = Object.keys(DREAMS).find((id) => DREAMS[id].name === DREAM) || 'house', district = (Object.keys(DISTRICTS) as (keyof typeof DISTRICTS)[]).find((id) => DISTRICTS[id].name === PLACE)!;
  let n = 0; const lay = (c: ShareCard | null, name: string, label: string) => { if (!c) throw new Error(`${label}：没出卡`); n++; return audit(c, name, label); };
  resetGame();
  set({ created: true, name: 'Ah Ming', mins: 3649 * 1440 + 600, home, job, dream, money: 98765432, owns: [home], loan: 0, car: 'suv', hukou: true, permit: true, edu: 2, stamps: Array.from({ length: 30 }, (_, i) => 's' + i), dreamsDone: [dream], pet: { kind: 'cat', name: '煤球', fed: 0, played: 0, love: 80 } });
  for (const id of Object.keys(ORIGINS)) { set({ origin: id }); lay(cardOf('origin', get(), who), NAME12, `真卡 出身签 ${id}`); }
  set({ origin: 'poor' }); assert.equal(lay(cardOf('origin', get(), { ...who, down: true }), SHARE_NOBODY, '真卡 放下的签').subs[0].text, 'Skipped the draw, chose my own start');
  /* 成就：全拿到的存档，一张一张出。哪一张 cardOf 自己不肯出（字里有不该出游戏的东西），那是 shareCard 的测试管的事，这里只排出得来的 */
  set({ ach: ACHIEVEMENTS.map((a) => a.id) }); let cards = 0;
  for (const a of ACHIEVEMENTS) { const c = cardOf('ach', get(), { ...who, id: a.id }); if (!c) continue; cards++; n++; assert.equal(audit(c, shareName('多漂1234'), `真卡 成就 ${a.id}`).cells.length, 4); }
  assert.ok(cards >= 30, `出得来的成就卡只有 ${cards} 张`);
  set({ dreamDone: true }); assert.equal(lay(cardOf('dream', get(), who), NAME12, '真卡 梦想').cells.length, 6);
  const life = lay(cardOf('life', get(), who), NAME12, '真卡 大事记');
  assert.equal(life.lines.length, 7); assert.equal(life.lines[0].text, '🧳 Day 3650 in the game'); assert.ok(!life.lines.some((t) => t.text.endsWith('…')), '七条都排全了');
  set({ mode: 'room' }); assert.equal(lay(cardOf('photo', get(), who), NAME12, '真卡 留影（屋里）').title.map((t) => t.text).join(''), HOME);
  set({ mode: 'street', district }); assert.equal(lay(cardOf('photo', get(), who), NAME12, '真卡 留影（街上）').title.map((t) => t.text).join(''), PLACE);
  lay(cardOf('fish', get(), { ...who, fish: { name: 'One-Pounder', size: '23 cm', spot: 'Lake Ontario South Bridge' } }), NAME12, '真卡 渔获');
  assert.ok(n >= 5 + 1 + 30 + 5);
  resetGame();
});

// ── 白卡贴着字往下挪（liftPoster）：2026-11-27 在画面上看到成就卡的说明和格子之间、留影卡和渔获卡的下半张空着一大条 ──
test('liftPoster：白卡里空着一大截就把上半截往下挪，字离格子顶（没有格子就是离白卡的底）留 40；格子、页脚、原清单都不动', () => {
  const four: [string, string][] = [['In game', 'Day 2'], ['Achievements', '9 / 55'], ['Work', JOB], ['Living in', HOME]], six: [string, string][] = [...four, ['Achievements', '3 earned'], ['Check-ins', '5 stamps']];
  const cases: [string, ShareCard, number][] = [
    ['Achievement card', card({ kind: 'ach', tag: 'Achievement card', title: '💎 百万身家', sub: 'Reach a net worth of $1,000,000', cells: four }), 96], /* 说明的底 876，格子顶 1012 */
    ['留影卡', card({ kind: 'photo', tag: 'Toronto snapshot', title: 'Port Credit', sub: 'Day 2 in the game' }), 376], /* 没有格子：说明的底 876，白卡的底 1292 */
    ['渔获卡', card({ kind: 'fish', tag: 'Catch', title: '🎣 罗非鱼', sub: '一斤二两 · 安大略湖' }), 376],
    ['Milestones', card({ lines: Array.from({ length: 7 }, (_, i) => `🧳 第 ${i + 1} 条大事`) }), 31], /* 第七行的底 1221 */
    ['梦想卡', card({ kind: 'dream', tag: 'Dream achieved', title: 'Made it: 买房', cells: six }), 32], /* 大字的底 808，格子顶 880 */
    ['只有名字', card({ tag: '', title: '', sub: '', cells: [], lines: [] }), POSTER.w - POSTER.photoH], /* 能挪 608，街景最多挪成正方形：472 */
  ];
  for (const [label, c, want] of cases) {
    const plan = planPoster(c, 'Ah Ming', measure), before = JSON.stringify(plan), { ops, dy } = liftPoster(plan);
    assert.equal(JSON.stringify(plan), before, `${label}：原来那份清单被改了`); assert.equal(dy, want, `${label}：挪了 ${dy}`); assert.equal(ops.length, plan.length);
    const cellTops = plan.filter(isBox).filter((b) => b.fill !== INK).map((b) => b.y), top = cellTops.length ? Math.min(...cellTops) : CARD.y1;
    const isUp = (o: Op) => (o.t === 'box' ? o.fill === INK : o.y < top);
    plan.forEach((o, i) => assert.deepEqual(ops[i], isUp(o) ? { ...o, y: o.y + dy } : o, `${label}：第 ${i} 条挪得不对`));
    const up = ops.filter((o, i) => isUp(plan[i])), low = up.length ? Math.max(...up.map((o) => rectOf(o).y1)) : 0;
    if (dy && dy < POSTER.w - POSTER.photoH) assert.ok(Math.abs(top - LIFT_GAP - low) < 1, `${label}：挪完字的底 ${low}，应该在 ${top - LIFT_GAP}`);
    /* 挪完还是一张好图：都在图里、在变短了的白卡里，谁也不压谁，也不伸到跟着挪下来的头像底下 */
    const face: Rect = { ...FACE, y0: FACE.y0 + dy, y1: FACE.y1 + dy }, short: Rect = { ...CARD, y0: CARD.y0 + dy };
    for (const o of ops) { assert.ok(within(rectOf(o), PAGE), `${label}：出了图`); assert.ok(!overlap(rectOf(o), face), `${label}：伸到头像底下了`); }
    for (const o of up) assert.ok(within(rectOf(o), short), `${label}：出了挪过的白卡：${JSON.stringify(o)}`);
    const texts = ops.filter(isText); texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => assert.ok(!overlap(rectOf(a), rectOf(b)), `${label}: "${a.text}」和「${b.text}」叠在一起`)));
    for (const o of up) for (const b of ops.filter(isBox).filter((x) => x.fill !== INK)) assert.ok(!overlap(rectOf(o), rectOf(b)), `${label}：挪下来的字压在格子上`);
  }
  /* 白卡里什么字都没有（只剩页脚）：不挪 */
  assert.equal(liftPoster(planPoster(card({ tag: '', title: '', sub: '', cells: [], lines: [] }), '', measure)).dy, 0);
});
