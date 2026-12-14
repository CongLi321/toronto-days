// 竖着点开链接的人第一眼要看得到自己捏的小人；横着的画面一点都不能变。
// 投影是手写的（测试里引 three.js 会走它快要下线的 require 入口）；写完和 three.js 自己的镜头对过一遍，
// 三种摆法、四种宽高比、八个点，最大差 4e-16（night/g1-aim-check.mjs）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CREATE_FOV, SHEET_SHARE, createAim, type Aim } from './createAim';

// 量出来的（night/g1-person-height.mjs，两个模型的静止姿势，按捏人页的 0.42 倍、垫高 0.12）
const HEAD = 2.15; /* 头顶：男款 2.146，女款 2.064，取高的 */
const HAT = HEAD + 0.2; /* 今晚要加帽子，多留 20 厘米 */
const HALF = 0.3; /* 身子最宽处的一半（小人在转，所以四面都按这个算） */
const RIM = 1.45; /* 脚下圆台最宽处的半径（Create.tsx 里那个圆柱） */

/** 世界里的一点落在画面的哪：x 从左边算、y 从顶上算，0–1 之间才在画面里 */
type P3 = [number, number, number];
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: P3): P3 => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
function onScreen(aim: Aim, aspect: number, p: P3) {
  const ahead = unit(sub(aim.look, aim.pos)), right = unit(cross(ahead, [0, 1, 0])), up = cross(right, ahead), d = sub(p, aim.pos);
  const half = Math.tan((CREATE_FOV * Math.PI) / 360), deep = dot(d, ahead);
  return { x: (dot(d, right) / (deep * half * aspect) + 1) / 2, y: (1 - dot(d, up) / (deep * half)) / 2 };
}

const WIDE = [667 / 375, 844 / 390, 1280 / 720, 1024 / 768, 1];
const TALL = [390 / 844, 360 / 640, 320 / 568, 412 / 915, 430 / 932];

test('横着的画面：还是今天的两个数', () => {
  for (const a of WIDE) assert.deepEqual(createAim(a), { pos: [1.5, 1.5, 5.4], look: [1.5, 1.0, 0] }, `宽高比 ${a.toFixed(2)}`);
  assert.equal(CREATE_FOV, 38);
});

test('宽高还没量出来、或者不是正数：按横屏算', () => {
  for (const a of [NaN, 0, -1, Infinity]) assert.deepEqual(createAim(a), { pos: [1.5, 1.5, 5.4], look: [1.5, 1.0, 0] }, String(a));
});

test('横着的画面：小人整个在左半边，不会站到靠右的面板后面', () => {
  for (const a of [667 / 375, 844 / 390]) {
    const aim = createAim(a);
    const head = onScreen(aim, a, [0, HEAD, 0]), feet = onScreen(aim, a, [0, 0, 0]);
    const left = onScreen(aim, a, [-HALF, 1, 0]), right = onScreen(aim, a, [HALF, 1, 0]);
    assert.ok(left.x > 0 && right.x < 0.5, `左右 ${left.x.toFixed(3)}–${right.x.toFixed(3)}：矮横屏的面板从画面一半往右才开始`);
    assert.ok(head.y > 0 && feet.y < 1 && head.y < feet.y, `上下 ${head.y.toFixed(3)}–${feet.y.toFixed(3)}`);
  }
});

test('竖屏：镜头正对小人，从上往下看', () => {
  for (const a of TALL) {
    const aim = createAim(a);
    assert.equal(aim.pos[0], 0); assert.equal(aim.look[0], 0);
    assert.ok(aim.look[1] < aim.pos[1], '往下看，小人才会落在画面上半截');
    assert.ok(Math.abs(onScreen(aim, a, [0, 1, 0]).x - 0.5) < 1e-9, '左右居中');
  }
});

test('竖屏：从头顶到脚底都在面板上沿以上，左右都在画面里', () => {
  const line = 1 - SHEET_SHARE;
  assert.equal(SHEET_SHARE, 0.62, '面板最多占下面 62%，和 globals.css 的 max-height:62vh 是同一个数');
  for (const a of TALL) {
    const aim = createAim(a), tag = `宽高比 ${a.toFixed(2)}`;
    const head = onScreen(aim, a, [0, HEAD, 0]), hat = onScreen(aim, a, [0, HAT, 0]), feet = onScreen(aim, a, [0, 0, 0]);
    assert.ok(feet.y < line, `${tag}：脚底在 ${(feet.y * 100).toFixed(1)}%，要在 ${line * 100}% 以上`);
    assert.ok(head.y > 0.07, `${tag}：头顶在 ${(head.y * 100).toFixed(1)}%，上面要给刘海留 7% 以上`);
    assert.ok(hat.y > 0.03, `${tag}：戴了帽子帽顶在 ${(hat.y * 100).toFixed(1)}%，不能顶出画面`);
    assert.ok(feet.y - head.y >= 0.25, `${tag}：小人占画面高度的 ${((feet.y - head.y) * 100).toFixed(1)}%，不能为了保险缩成一个点`);
    for (const y of [0, 1, HEAD]) for (const x of [-HALF, HALF]) { const p = onScreen(aim, a, [x, y, 0]); assert.ok(p.x > 0.05 && p.x < 0.95, `${tag}：身子的边在 ${p.x.toFixed(3)}`); }
    for (const x of [-RIM, RIM]) { const p = onScreen(aim, a, [x, 0.12, 0]); assert.ok(p.x > 0 && p.x < 1, `${tag}：圆台的边在 ${p.x.toFixed(3)}`); }
  }
});

test('竖屏：女款（矮 8 厘米）同样整个看得见', () => {
  const a = 390 / 844, aim = createAim(a);
  const head = onScreen(aim, a, [0, 2.06, 0]);
  assert.ok(head.y > 0.07 && head.y < 0.2, `头顶在 ${(head.y * 100).toFixed(1)}%`);
});

test('老的摆法在竖屏上确实看不到人（所以才要改）', () => {
  const a = 390 / 844, old: Aim = { pos: [1.5, 1.5, 5.4], look: [1.5, 1.0, 0] };
  const mid = onScreen(old, a, [0, 1, 0]);
  assert.ok(mid.x < 0, `小人的正中在画面左边外头：${mid.x.toFixed(3)}`);
});

test('手机转过来，镜头跟着换；每次给的是新的一份，改了不影响下一次', () => {
  assert.notDeepEqual(createAim(390 / 844), createAim(844 / 390));
  const a = createAim(2); a.pos[0] = 99; a.look[1] = 99;
  assert.deepEqual(createAim(2), { pos: [1.5, 1.5, 5.4], look: [1.5, 1.0, 0] });
  const b = createAim(0.5); b.pos[2] = 99;
  assert.equal(createAim(0.5).pos[2], 12);
});
