// 手机上读数的小条：帧数怎么算、三条线怎么判、小条和「复制结果」上的原话、换场景时「停了多久」怎么记。
// 这些数主人要拿去判断「手机上行不行」，算错一处结论就错，所以每一条都钉死。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BUDGET, CALLS_MS, COPY, FREEZE_MS, FRESH_MS, WINDOW_MS, chipLines, chipText, freshText, grade, makeMeter, probeQuery, reportText, sceneOf, screenText, summarize, type Row } from './perfStats';

const ROOT = join(import.meta.dirname, '..');
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} 应该约等于 ${b}`);
const row = (p: Partial<Row> = {}): Row => ({ scene: 'City map', kind: 'map', lite: true, dpr: 1, fps: 24.3, p95: 60.4, worst: 96.2, calls: 650, freeze: 1.8, ...p });

test('预算的三个数：大地图 450、街 300、其余 120；测速工具里写的是同样三个数', () => {
  assert.deepEqual(BUDGET, { map: 450, street: 300, other: 120 });
  const m = /const BUDGET = \{ map: (\d+), street: (\d+), other: (\d+) \}/.exec(readFileSync(join(ROOT, 'tools', 'headless', 'mobile-perf.mjs'), 'utf8'));
  assert.ok(m, 'tools/headless/mobile-perf.mjs 里要有一行 const BUDGET = { map: …, street: …, other: … }');
  assert.deepEqual([+m[1], +m[2], +m[3]], [BUDGET.map, BUDGET.street, BUDGET.other], '改一处要改两处：两边的数不一样了');
});

test('summarize：一帧都没有是三个 0；全是 16.7 毫秒就是 60 帧上下', () => {
  assert.deepEqual(summarize([]), { fps: 0, p95: 0, worst: 0 });
  const s = summarize(Array(120).fill(16.7)); near(s.fps, 1000 / 16.7); assert.equal(Math.round(s.fps), 60); near(s.p95, 16.7); near(s.worst, 16.7);
  assert.deepEqual(summarize([20]), { fps: 50, p95: 20, worst: 20 }, '只有一帧也算得出来');
});

test('summarize：夹一个 500 毫秒的长帧——帧数按平均间隔掉下来，最慢是 500，95% 那一档不受一帧的影响', () => {
  const s = summarize([...Array(30).fill(16.7), 500, ...Array(29).fill(16.7)]);
  near(s.fps, 1000 / ((59 * 16.7 + 500) / 60)); assert.equal(Math.round(s.fps), 40); assert.equal(s.worst, 500); near(s.p95, 16.7);
  /* 长帧占到一成：95% 那一档也跟着变 */
  assert.equal(summarize([...Array(18).fill(10), 300, 400]).p95, 400); assert.equal(summarize([...Array(19).fill(10), 400]).p95, 400); assert.equal(summarize([...Array(39).fill(10), 400]).p95, 10);
  /* 顺序打乱结果一样；不改传进来的数组 */
  const g = [40, 10, 30, 20], before = g.slice(); assert.deepEqual(summarize(g), { fps: 40, p95: 40, worst: 40 }); assert.deepEqual(g, before);
});

test('summarize：不是正数的间隔（同一刻的两帧、坏数）不算，不会除出无穷大', () => {
  assert.deepEqual(summarize([0, -5, NaN, Infinity]), { fps: 0, p95: 0, worst: 0 });
  assert.deepEqual(summarize([0, 25, NaN, 25]), { fps: 40, p95: 25, worst: 25 });
});

test('grade 的三条线：流畅 = 30 帧以上而且 95% 的帧不超过 50 毫秒；能玩 = 20 帧以上；其余是卡', () => {
  assert.equal(grade({ fps: 30, p95: 50, worst: 900 }), 'Smooth', '正好踩线算流畅；最慢的那一帧不参与打分');
  assert.equal(grade({ fps: 60, p95: 17, worst: 17 }), 'Smooth');
  assert.equal(grade({ fps: 60, p95: 50.1, worst: 60 }), 'Playable', '帧数够但是抖：不算流畅');
  assert.equal(grade({ fps: 29.9, p95: 20, worst: 20 }), 'Playable');
  assert.equal(grade({ fps: 20, p95: 400, worst: 400 }), 'Playable');
  assert.equal(grade({ fps: 19.9, p95: 10, worst: 10 }), 'Laggy');
  assert.equal(grade(summarize([])), 'Laggy');
});

test('小条上的原话', () => {
  assert.equal(chipText(row()), 'City map · Power saver · 24 fps · slowest 96 ms · 650 draws (budget 450) · Playable');
  assert.equal(chipText(row({ scene: 'Street · Parkdale', kind: 'street', fps: 41.6, p95: 30, worst: 48.4, calls: 414.6 })), 'Street · Parkdale · Power saver · 42 fps · slowest 48 ms · 415 draws (budget 300) · Smooth');
  assert.equal(chipText(row({ scene: 'Indoors', kind: 'other', lite: false, fps: 12, p95: 120, worst: 210, calls: 87 })), 'Indoors · Normal quality · 12 fps · slowest 210 ms · 87 draws (budget 120) · Laggy');
  /* 像素比不是 1 的时候写出来：带 &dpr=1.5 时看得见它生效了 */
  assert.equal(chipText(row({ dpr: 1.5 })), 'City map · Power saver · pixel ratio 1.5 · 24 fps · slowest 96 ms · 650 draws (budget 450) · Playable');
  assert.equal(chipText(row({ dpr: 1.0000001 })), chipText(row()));
  assert.equal(freshText(1.8), 'Just switched: froze for 1.8 s'); assert.equal(freshText(0.04), 'Just switched: froze for 0.0 s'); assert.equal(freshText(2.449), 'Just switched: froze for 2.4 s');
});

test('小条的一到两行：刚换场景多一行；一帧还没量到先说「正在量」，不拿 0 帧去打「卡」', () => {
  assert.deepEqual(chipLines(row(), 48, false), ['City map · Power saver · 24 fps · slowest 96 ms · 650 draws (budget 450) · Playable']);
  assert.deepEqual(chipLines(row(), 48, true), ['City map · Power saver · 24 fps · slowest 96 ms · 650 draws (budget 450) · Playable', 'Just switched: froze for 1.8 s']);
  assert.deepEqual(chipLines(row({ fps: 0, p95: 0, worst: 0, lite: false }), 0, true), ['City map · Normal quality · measuring…', 'Just switched: froze for 1.8 s']);
  assert.ok(!chipLines(row({ fps: 0 }), 0, false).join('').includes('Laggy'));
});

test('场景的叫法和按哪一档预算：先后和 Game.tsx 画哪个场景的先后一样', () => {
  const base = { created: true, riding: false, inside: false, mode: 'map' as const, place: 'Parkdale', plaza: false };
  assert.deepEqual(sceneOf({ ...base, created: false, riding: true, inside: true }), { scene: 'Character creator', kind: 'other' }, '没建角色：别的都不看');
  assert.deepEqual(sceneOf({ ...base, riding: true, inside: true, mode: 'street' }), { scene: 'On the road', kind: 'other' }, '在路上排在进屋前面');
  assert.deepEqual(sceneOf({ ...base, inside: true, mode: 'street' }), { scene: 'Indoors', kind: 'other' });
  assert.deepEqual(sceneOf(base), { scene: 'City map', kind: 'map' });
  assert.deepEqual(sceneOf({ ...base, mode: 'street' }), { scene: 'Street · Parkdale', kind: 'street' });
  assert.deepEqual(sceneOf({ ...base, mode: 'room' }), { scene: 'Rented room', kind: 'other' });
  assert.deepEqual(sceneOf({ ...base, mode: 'street', place: 'Allan Gardens', plaza: true }), { scene: 'Square · Allan Gardens', kind: 'other' }, '地标广场也是 street 模式，但预算是 120 那一档');
  for (const k of [sceneOf(base), sceneOf({ ...base, mode: 'street' }), sceneOf({ ...base, mode: 'room' })]) assert.ok(BUDGET[k.kind] > 0);
});

test('网址：带 fps 才有小条；dpr 限制在 0.5–2，不带 fps 时不起作用', () => {
  assert.equal(probeQuery(''), null); assert.equal(probeQuery('?results'), null); assert.equal(probeQuery('?dpr=1.5'), null, '不带 fps，dpr 不起作用');
  assert.equal(probeQuery('?fps=0&dpr=1.5'), null); assert.equal(probeQuery('?nofps=1'), null);
  assert.deepEqual(probeQuery('?fps=1'), { dpr: null }); assert.deepEqual(probeQuery('?fps'), { dpr: null }); assert.deepEqual(probeQuery('?a=b&fps=1'), { dpr: null });
  assert.deepEqual(probeQuery('?fps=1&dpr=1.5'), { dpr: 1.5 }); assert.deepEqual(probeQuery('?dpr=1&fps=1'), { dpr: 1 });
  assert.deepEqual(probeQuery('?fps=1&dpr=3'), { dpr: 2 }); assert.deepEqual(probeQuery('?fps=1&dpr=0.1'), { dpr: 0.5 });
  for (const bad of ['abc', '', '0', '-1', 'NaN', 'Infinity']) assert.deepEqual(probeQuery('?fps=1&dpr=' + bad), { dpr: null }, `dpr=${bad} 不是一个能用的像素比：不动它`);
});

test('「复制结果」的原话：开头三行，每个去过的场景一行，最后留一行填手机型号', () => {
  const head = { when: '2026/11/27 03:10:00', ua: 'Mozilla/5.0 (Linux; Android 10; K)', screen: screenText(844, 390, 3), gpu: 'Adreno (TM) 730' };
  assert.equal(screenText(844, 390, 3), '844×390, device pixel ratio 3'); assert.equal(screenText(667.4, 375, 2.625), '667×375, device pixel ratio 2.63');
  const text = reportText(head, [row(), row({ scene: 'Indoors', kind: 'other', fps: 58.6, p95: 21.2, worst: 33.4, calls: 86.7, freeze: 0.42, dpr: 1.5 })]);
  assert.deepEqual(text.split('\n'), [
    'Toronto Days · Phone readout · 2026/11/27 03:10:00',
    'Browser: Mozilla/5.0 (Linux; Android 10; K)',
    'Screen: 844×390, device pixel ratio 3 · GPU: Adreno (TM) 730',
    'City map · Power saver · pixel ratio 1 · 24 fps · 95% of frames within 60 ms · slowest 96 ms · 650 draws (budget 450) · froze 1.8 s on switch · Playable',
    'Indoors · Power saver · pixel ratio 1.5 · 59 fps · 95% of frames within 21 ms · slowest 33 ms · 87 draws (budget 120) · froze 0.4 s on switch · Smooth',
    'Phone model (fill in yourself):',
  ]);
  assert.equal(reportText({ ...head, gpu: '' }, []).split('\n')[2], 'Screen: 844×390, device pixel ratio 3 · GPU: unavailable');
  assert.deepEqual(reportText(head, []).split('\n').slice(3), ['No reading yet: wait until the strip shows a frame rate, then tap again.', 'Phone model (fill in yourself):']);
  assert.deepEqual(COPY, { btn: 'Copy results', close: 'Hide', ok: 'Copied', fail: 'Can\'t copy: long-press the text above, select all, copy' });
});

/** 从 t0 起每隔 gap 毫秒喂一帧，喂 n 帧；返回最后一帧的时刻 */
const feed = (m: ReturnType<typeof makeMeter>, t0: number, n: number, gap: number, scene: string, calls: number): number => { let t = t0; for (let i = 0; i < n; i++) { t = t0 + i * gap; m.frame(t, scene, calls); } return t; };

test('记账：一帧都没喂过读不出东西；稳稳的 50 帧读出来就是 50 帧，只看最近 2 秒', () => {
  const m = makeMeter(); assert.equal(m.read(1000), null);
  assert.deepEqual([WINDOW_MS, CALLS_MS, FREEZE_MS, FRESH_MS], [2000, 1000, 5000, 10000]);
  m.frame(1000, 'City map', 600); const first = m.read(1000)!;
  assert.deepEqual([first.scene, first.frames, first.fps, first.freeze, first.fresh, first.calls], ['City map', 0, 0, 0, true, 0], '第一帧：还没有间隔，先不出帧数；它带来的计数是进场景之前的，也不记');
  /* 先慢后快：头 3 秒每帧 100 毫秒，后 3 秒每帧 20 毫秒——读到的只是后面那一段 */
  let t = feed(m, 1100, 30, 100, 'City map', 600); t = feed(m, t + 20, 150, 20, 'City map', 600);
  const r = m.read(t)!; near(r.fps, 50); near(r.p95, 20); near(r.worst, 20); assert.equal(r.frames, 101, '2 秒、每帧 20 毫秒：两头都算是 101 帧');
  assert.equal(r.fresh, true, '进来还不到 10 秒'); near(r.freeze, 0.1, 1e-9);
  const later = m.read(t + 3000)!; assert.equal(later.frames, 0, '帧停了 3 秒：窗口里没有帧了'); assert.equal(later.calls, 0);
});

test('记账：换场景——以前的帧不混进来；换过来那一下记成「停了多久」，本身不算这个场景里的一帧', () => {
  const m = makeMeter(); let t = feed(m, 0, 200, 16, 'City map', 980); /* 大地图上待了 3.2 秒 */
  m.frame(t + 1800, 'Street · Parkdale', 980); t += 1800; /* 点了「老街区」：画面停了 1.8 秒，下一帧已经在街上（渲染器的计数还是上一帧大地图的） */
  let r = m.read(t)!; assert.deepEqual([r.scene, r.frames, r.fresh, r.calls], ['Street · Parkdale', 0, true, 0]); near(r.freeze, 1.8);
  t = feed(m, t + 25, 80, 25, 'Street · Parkdale', 410); r = m.read(t)!;
  near(r.fps, 40); near(r.worst, 25); assert.equal(r.frames, 80); assert.equal(r.calls, 410, '大地图那 980 次不算在街上'); near(r.freeze, 1.8);
});

test('记账：换过来以后头 5 秒里开始的停顿，更长的顶上去；5 秒以后的不算「切过来停了多久」', () => {
  const m = makeMeter(); m.frame(0, 'Character creator', 40); m.frame(16, 'Character creator', 40);
  m.frame(416, 'City map', 40); /* 换过来停了 0.4 秒 */
  m.frame(432, 'City map', 900); m.frame(1632, 'City map', 900); /* 第二帧编译着色器，卡了 1.2 秒 */
  near(m.read(1632)!.freeze, 1.2); assert.equal(m.read(1632)!.worst, 1200, '这一下也是大地图上的一帧');
  let t = feed(m, 1648, 230, 16, 'City map', 900); /* 顺了 3.7 秒，到 5312：离换过来 4896 毫秒 */
  assert.ok(t - 416 < FREEZE_MS); m.frame(t + 2000, 'City map', 900); t += 2000; /* 4.9 秒时开始卡，卡了 2 秒：开始的那一刻还在头 5 秒里，算 */
  near(m.read(t)!.freeze, 2.0); assert.equal(m.read(t)!.fresh, true);
  t = feed(m, t + 16, 100, 16, 'City map', 900); assert.ok(t - 416 > FREEZE_MS); m.frame(t + 3000, 'City map', 900); t += 3000; /* 换过来 8 秒多以后又卡了 3 秒：这是玩的时候卡，不是切场景 */
  const r = m.read(t)!; near(r.freeze, 2.0); assert.equal(r.worst, 3000); assert.equal(r.fresh, false, '过了 10 秒，「刚切过来」那一行收掉');
});

test('记账：「刚切过来」那一行留 10 秒', () => {
  const m = makeMeter(); m.frame(5000, 'Rented room', 30);
  assert.equal(m.read(5000 + FRESH_MS)!.fresh, true); assert.equal(m.read(5000 + FRESH_MS + 1)!.fresh, false);
  m.frame(20000, 'City map', 30); assert.equal(m.read(20000)!.fresh, true, '再换一次场景，重新算');
});

test('记账：切到后台再回来，中间那两分钟不是卡', () => {
  const m = makeMeter(); let t = feed(m, 0, 100, 20, 'City map', 500);
  m.pause(); m.frame(t + 120000, 'City map', 500); t += 120000; /* 回来以后的第一帧不算间隔 */
  t = feed(m, t + 20, 50, 20, 'City map', 500);
  const r = m.read(t)!; near(r.worst, 20); near(r.fps, 50); near(r.freeze, 0.02);
  /* 没打招呼的话，这一下会被当成卡了两分钟——所以页面一隐藏就要调 pause */
  const n = makeMeter(); feed(n, 0, 100, 20, 'City map', 500); n.frame(1980 + 120000, 'City map', 500); assert.equal(n.read(121980)!.worst, 120000);
});

test('记账：一帧画几次取最近 1 秒里的最大值——拍头像那种额外的画面把计数冲掉一下，不影响读数', () => {
  const m = makeMeter(); let t = 0;
  for (let i = 0; i < 120; i++) { t = i * 16; m.frame(t, 'City map', i % 30 === 7 ? 6 : 845); } /* 每隔半秒有一帧读到的是拍头像那一遍（6 次） */
  assert.equal(m.read(t)!.calls, 845);
  /* 东西真的少了：1 秒以后读数跟着降下来，不会一直挂着旧的最大值 */
  t = feed(m, t + 16, 70, 16, 'City map', 640); assert.equal(m.read(t)!.calls, 640);
});

test('小条不联网、不用 drei 的 Html；不带 ?fps 时外面那一层一个钩子都不挂', () => {
  const probe = readFileSync(join(ROOT, 'app', 'PerfProbe.tsx'), 'utf8'), stats = readFileSync(join(ROOT, 'app', 'perfStats.ts'), 'utf8');
  for (const src of [probe, stats]) for (const bad of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'sendBeacon', 'EventSource', "from './net'"]) assert.ok(!src.includes(bad), `读数的小条不往任何地方发东西，却出现了 ${bad}`);
  assert.ok(!/@react-three\/drei/.test(probe), '不用 drei 的 Html：自己往 body 里加一个 div');
  const outer = /export default function PerfProbe\(\)[^\n]*/.exec(probe); assert.ok(outer, 'PerfProbe.tsx 要有一行写完的 export default function PerfProbe()');
  assert.ok(/probeQuery\(location\.search\)/.test(outer[0]) && /: null; \}$/.test(outer[0].trim()), '外面那一层：看网址，不带 fps 就返回 null');
  assert.ok(!/\buse[A-Z]\w*\(/.test(outer[0]), '外面那一层不能有钩子');
  assert.ok(!/\b(window|document|navigator|localStorage)\b/.test(stats) && !/^import /m.test(stats), 'perfStats.ts 是纯计算：不碰浏览器，什么都不引');
});
