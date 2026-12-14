// 国旗（枫叶旗）的画法要对：比例、两条红边、正中的枫叶。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BAND, FLAG_H, FLAG_RED, FLAG_W, FLAG_WHITE, LEAF, drawFlag } from './flagSpec';

test('旗面 2:1；两条红边各占四分之一，中间的白底是正方形', () => {
  assert.equal(FLAG_W / FLAG_H, 2); assert.equal(BAND, FLAG_W / 4); assert.equal(FLAG_W - 2 * BAND, FLAG_H);
  assert.match(FLAG_RED, /^#[0-9A-F]{6}$/i); assert.match(FLAG_WHITE, /^#[0-9A-F]{6}$/i);
});

test('枫叶：在白底里面、左右对称、叶尖朝上、叶柄朝下，十一个尖', () => {
  for (const [x, y] of LEAF) assert.ok(x > BAND && x < FLAG_W - BAND && y > 0 && y < FLAG_H, `枫叶出了白底：${x},${y}`);
  const cx = FLAG_W / 2, top = LEAF[0];
  assert.ok(Math.abs(top[0] - cx) < 1e-9 && top[1] < FLAG_H * 0.1, '叶尖在正中的最上面');
  for (const [x, y] of LEAF) assert.ok(LEAF.some(([mx, my]) => Math.abs(mx - (2 * cx - x)) < 1e-9 && Math.abs(my - y) < 1e-9), '左右要对称');
  const low = Math.max(...LEAF.map((p) => p[1])); assert.ok(low > FLAG_H * 0.9, '叶柄一直到下面');
  assert.ok(LEAF.filter(([x, y]) => y === low).every(([x]) => Math.abs(x - cx) < 0.5), '最下面是叶柄，在正中');
  /* 尖：比前后两个点都离叶子中心远的顶点（叶柄的两个角不算） */
  const far = (p: [number, number]) => Math.hypot(p[0] - cx, p[1] - FLAG_H / 2), n = LEAF.length;
  const tips = LEAF.filter((p, i) => p[1] < low - 1e-9 && far(p) > far(LEAF[(i + n - 1) % n]) && far(p) > far(LEAF[(i + 1) % n]));
  assert.equal(tips.length, 11, '枫叶十一个尖');
});

test('画到画布上：先铺白底，再画两条红边，最后一笔画出枫叶', () => {
  const ops: string[] = []; let fill = '';
  const g = { set fillStyle(v: string) { fill = v; }, get fillStyle() { return fill; }, fillRect: (x: number, y: number, w: number, h: number) => ops.push(`rect ${fill} ${x},${y},${w},${h}`),
    beginPath: () => ops.push('begin'), moveTo: (x: number, y: number) => ops.push(`m ${x.toFixed(1)},${y.toFixed(1)}`), lineTo: () => ops.push('l'), closePath: () => ops.push('close'), fill: () => ops.push('fill ' + fill) } as unknown as CanvasRenderingContext2D;
  drawFlag(g, 800);
  assert.equal(ops[0], `rect ${FLAG_WHITE} 0,0,800,400`);
  assert.equal(ops[1], `rect ${FLAG_RED} 0,0,200,400`); assert.equal(ops[2], `rect ${FLAG_RED} 600,0,200,400`);
  assert.equal(ops.filter((o) => o === 'fill ' + FLAG_RED).length, 1); assert.equal(ops.filter((o) => o === 'l').length, LEAF.length - 1);
  assert.ok(ops.includes('m 400.0,33.3'), '第一个点是正上方的叶尖');
});
