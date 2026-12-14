// 大地图“拉开”的规矩（spread.ts）：挨着的东西整块一起挪；不挨着的拉开；拉开以后会撞的并成一块。
// 这里用造出来的小布局检查算法本身；真地图上“有没有撞”是在浏览器里拿整张场景查的（见 docs/FEATURES.md 里的做法）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MAP_K, TOUCH, freeAt, gapXZ, near, rigid, setMembers, solveBodies, spreadXZ, sweptNear, type Foot } from './spread';
import { HANDSHAKES, LAMPS, ROADS_X, COAST, AVE_Z, inRiverAt } from './geo';
import { HOME_FOLK } from './homeFolk';
import { NEIGHBORS } from './neighbors';

const box = (x: number, z: number, w: number, d: number, y0 = 0, y1 = 10): Foot => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1 });
const disc = (x: number, z: number, r: number, y0 = 0, y1 = 10): Foot => ({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y0, y1, r });

test('两样东西隔多远：方对方、圆对方、圆对圆', () => {
  assert.equal(gapXZ(box(0, 0, 10, 10), box(20, 0, 10, 10)), 10);
  assert.ok(gapXZ(box(0, 0, 10, 10), box(8, 0, 10, 10)) < 0, '叠着的是负数');
  assert.ok(Math.abs(gapXZ(box(0, 0, 10, 10), box(13, 14, 10, 10)) - 5) < 1e-9, '斜对角按直线距离算（3-4-5）');
  /* 圆的外接方框和方块的角叠着，可圆本身离得远：不算挨着 */
  const hill = disc(0, 0, 50), hut = box(46, 46, 10, 10);
  assert.ok(hill.x1 > hut.x0 && hill.z1 > hut.z0, '外接方框是叠着的');
  assert.ok(gapXZ(hill, hut) > 5, '圆到方块其实还隔着好几米：' + gapXZ(hill, hut).toFixed(1));
  assert.ok(Math.abs(gapXZ(disc(0, 0, 10), disc(30, 0, 10)) - 10) < 1e-9);
  assert.ok(gapXZ(disc(0, 0, 10), box(0, 0, 4, 4)) < 0, '方块在圆里面');
  /* 高度上隔得远的不算挨着（桥从楼顶上过去） */
  assert.equal(near(box(0, 0, 10, 10, 0, 5), box(0, 0, 10, 10, 20, 25), TOUCH), false);
  assert.equal(near(box(0, 0, 10, 10, 0, 5), box(0, 0, 10, 10, 5.5, 9), TOUCH), true);
});

test('挨着的整块一起挪，不挨着的各自拉开', () => {
  /* 一块地、地上一栋楼、楼顶一个水箱；远处另一栋楼 */
  const feet = [box(100, 100, 60, 60, 1, 1.6), box(90, 90, 12, 12, 1, 40), box(88, 90, 3, 3, 40, 42), box(300, 100, 12, 12, 1, 30)];
  const s = solveBodies(feet);
  assert.equal(s.of[0], s.of[1]); assert.equal(s.of[1], s.of[2]); assert.notEqual(s.of[0], s.of[3]);
  assert.equal(s.shift.length, 2);
  /* 第一块：整体的中心是 (100, 100)，挪 (K-1) × 中心 */
  assert.ok(Math.abs(s.shift[s.of[0]][0] - (MAP_K - 1) * 100) < 1e-9 && Math.abs(s.shift[s.of[0]][1] - (MAP_K - 1) * 100) < 1e-9);
  assert.ok(Math.abs(s.shift[s.of[3]][0] - (MAP_K - 1) * 300) < 1e-9);
  /* 两块之间的空当变大了 */
  const before = gapXZ(feet[0], feet[3]), after = gapXZ(feet[0], feet[3], s.shift[s.of[0]], s.shift[s.of[3]]);
  assert.ok(after > before + 50, `拉开之前隔 ${before}，之后隔 ${after.toFixed(0)}`);
});

test('说好是一起的（老公寓群），隔着巷子也算一个整体', () => {
  const feet = [box(0, 0, 7, 7), box(12, 0, 7, 7), box(24, 0, 7, 7)]; // 中间隔 5 米，比“挨着”的距离宽
  assert.equal(new Set(solveBodies(feet).of).size, 3, '不说明的话是三个整体');
  const s = solveBodies(feet, [[0, 1, 2]]);
  assert.equal(new Set(s.of).size, 1);
  assert.deepEqual(s.shift[0].map((v) => Math.round(v * 100) / 100), [Math.round((MAP_K - 1) * 12 * 100) / 100, 0]);
});

test('挪的过程中会撞上、会穿过去的两个整体并成一个：原来不碰的不会碰，院子里的不会跑到院子外面', () => {
  assert.equal(sweptNear(box(0, 0, 10, 10), box(30, 0, 10, 10), 1, [0, 0], [-60, 0]), true, '从右边穿到左边：半路上撞过');
  assert.equal(sweptNear(box(0, 0, 10, 10), box(30, 0, 10, 10), 1, [0, 0], [60, 0]), false, '越挪越远');
  assert.equal(sweptNear(box(0, 0, 10, 10), box(30, 30, 10, 10), 1, [0, 0], [-60, 0]), false, '从旁边错过去');
  assert.equal(sweptNear(box(0, 0, 10, 10, 0, 5), box(30, 0, 10, 10, 20, 30), 1, [0, 0], [-60, 0]), false, '从头顶上过去');
  assert.equal(sweptNear(disc(0, 0, 10), box(20, 8, 2, 2), 0.3, [0, 0], [-11, 0]), false, '挪进了圆的外接方框的角里，可离圆本身还有半米多');
  assert.equal(sweptNear(disc(0, 0, 10), box(20, 8, 2, 2), 0.3, [0, 0], [-14, 0]), true, '再往里挪就蹭到圆了');
  /* 一个“凹”字形的大院（三面墙连在一起），凹口里靠着一面墙放着一间小屋。各挪各的话，墙会追上小屋 */
  const walls = [box(0, -50, 200, 6), box(-97, 0, 6, 100), box(97, 0, 6, 100)], hut = box(86, 30, 8, 8);
  const feet = [...walls, hut];
  assert.ok(gapXZ(walls[2], hut) > TOUCH, '原来不挨着');
  const s = solveBodies(feet);
  assert.ok(s.merged >= 1, '应该并过一次'); assert.equal(s.of[3], s.of[2]);
  /* 并了以后小屋跟着大院走，离墙的距离和原来一模一样 */
  assert.ok(Math.abs(gapXZ(walls[2], hut, s.shift[s.of[2]], s.shift[s.of[3]]) - gapXZ(walls[2], hut)) < 1e-9);
});

test('随便摆一千样东西：不同整体之间拉开以后一定不挨着，同一个整体里相对位置一点不变', () => {
  let seed = 4242; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let round = 0; round < 4; round++) {
    const feet: Foot[] = [];
    for (let i = 0; i < 260; i++) {
      const x = (rnd() - 0.5) * 1400, z = (rnd() - 0.5) * 1000, y0 = rnd() < 0.2 ? 20 : 0;
      feet.push(rnd() < 0.2 ? disc(x, z, 5 + rnd() * 50, y0, y0 + 30) : box(x, z, 4 + rnd() * 70, 4 + rnd() * 70, y0, y0 + 5 + rnd() * 40));
    }
    const s = solveBodies(feet);
    for (let i = 0; i < feet.length; i++) for (let j = i + 1; j < feet.length; j++) {
      if (s.of[i] === s.of[j]) continue;
      assert.equal(near(feet[i], feet[j], TOUCH, s.shift[s.of[i]], s.shift[s.of[j]]), false, `第 ${round} 轮：${i} 和 ${j} 拉开以后挨上了`);
      /* 半路上也没挨上过（细分四十步看） */
      const A = s.shift[s.of[i]], B = s.shift[s.of[j]];
      for (let q = 1; q < 40; q++) assert.equal(near(feet[i], feet[j], TOUCH * 0.5, [A[0] * q / 40, A[1] * q / 40], [B[0] * q / 40, B[1] * q / 40]), false, `第 ${round} 轮：${i} 和 ${j} 在半路上（${q}/40）挨上了`);
    }
    /* 整体的中心正好放大了 K 倍 */
    s.box.forEach((b, k) => { assert.ok(Math.abs(s.shift[k][0] - (MAP_K - 1) * (b.x0 + b.x1) / 2) < 1e-9 && Math.abs(s.shift[k][1] - (MAP_K - 1) * (b.z0 + b.z1) / 2) < 1e-9); });
    assert.ok(s.shift.length > 20, '不该全并成一坨：' + s.shift.length);
  }
});

test('别的文件来问“这里挪了多少”：脚下有东西就跟着它，没有就按自己的位置放大', () => {
  const feet = [box(100, 100, 60, 60, 1, 1.6), box(90, 90, 12, 12, 1, 40), disc(-300, 0, 40, 0, 30)], s = solveBodies(feet);
  setMembers(feet, (i) => s.shift[s.of[i]]);
  try {
    assert.deepEqual(rigid(120, 120), s.shift[s.of[0]], '站在地块上：跟着地块');
    assert.deepEqual(rigid(90, 90), s.shift[s.of[1]], '楼的位置：跟着楼（和地块是同一个整体）');
    assert.deepEqual(rigid(-300, 10), s.shift[s.of[2]], '山上');
    assert.deepEqual(rigid(-265, 35).map((v) => Math.round(v * 100) / 100), [Math.round((MAP_K - 1) * -265 * 100) / 100, Math.round((MAP_K - 1) * 35 * 100) / 100], '在山的外接方框里、可不在山上：不跟着山');
    assert.deepEqual(rigid(500, -200), [(MAP_K - 1) * 500, (MAP_K - 1) * -200]);
    assert.deepEqual(spreadXZ(500, -200), [MAP_K * 500, MAP_K * -200]);
    /* 拉开以后的地图上哪里是空的 */
    const [dx, dz] = s.shift[s.of[0]];
    assert.equal(freeAt(100 + dx, 100 + dz, 10), false, '地块上不空');
    assert.equal(freeAt(100 + dx + 30 + 10 + 3, 100 + dz, 10, 2), true, '紧挨着地块外面、留够余量：空');
    assert.equal(freeAt(100 + dx + 30 + 10 + 1, 100 + dz, 10, 2), false, '余量不够：不算空');
  } finally { setMembers([], () => [0, 0]); }
});

test('老公寓群：地图上的地名和 geo.ts 里的位置是同一处；不压在路上、不在河里', () => {
  const src = readFileSync(join(import.meta.dirname, 'CityMap.tsx'), 'utf8');
  const at = (name: string) => { const m = src.match(new RegExp("pin\\(\\s*(-?[\\d.]+)\\s*,\\s*(-?[\\d.]+)\\s*,\\s*'" + name + "'")); assert.ok(m, '找不到地名：' + name); return [Number(m![1]), Number(m![2])]; };
  assert.deepEqual(at('Parkdale'), HANDSHAKES[0]); assert.deepEqual(at('St. James Town'), HANDSHAKES[1]); assert.deepEqual(at('Scarborough Rentals'), HANDSHAKES[2]);
  for (const [x, z] of HANDSHAKES) {
    const half = 12.6 + 1; // 三栋楼两条巷子，再留一米
    assert.ok(ROADS_X.every((rx) => Math.abs(x - rx) > 10 + half || z - half > 196 || z + half < -190), `(${x}, ${z}) 压在竖向路上`);
    assert.ok(Math.abs(z - AVE_Z) > 13 + half, `(${x}, ${z}) is on Bloor St`); assert.ok(Math.abs(z + 120) > 11 + half, `(${x}, ${z}) 压在401 高速上`);
    assert.ok(!inRiverAt(x, z, half), `(${x}, ${z}) is in a river`);
    assert.ok(Math.abs(z - 112) > 4 + half, `(${x}, ${z}) 压在高架底下`);
  }
});

test('路灯不立在路口中间；湖岸线是一圈闭合的点', () => {
  for (const [x, z] of LAMPS) if (Math.abs(z - 70) < 20) assert.ok(ROADS_X.every((rx) => Math.abs(x - rx) > 15), `布鲁尔街上 x = ${x} 的路灯立在竖向路的路口里`);
  assert.ok(LAMPS.length >= 18, '路灯被删得太多了：' + LAMPS.length);
  assert.ok(COAST.length >= 30 && COAST.every(([x, z]) => Number.isFinite(x) && Number.isFinite(z)));
});

test('小楼里住的人：够分、不重名、不和能处交情的街坊撞名，话不长', () => {
  assert.ok(HOME_FOLK.length >= 42, '地图上最多 42 栋小楼，人要够分');
  assert.equal(new Set(HOME_FOLK.map((p) => p.n)).size, HOME_FOLK.length, '有重名');
  const nb = Object.values(NEIGHBORS).map((n) => n.name);
  for (const p of HOME_FOLK) {
    assert.ok(!nb.some((name) => name.endsWith(p.n)), `${p.n} 和街坊撞名了（街坊：${nb.find((name) => name.endsWith(p.n))})`);
    assert.ok(p.n && p.job && p.from && p.say, '缺内容：' + JSON.stringify(p));
    assert.ok(p.say.length <= 72 /* 英文版：一句英文比中文长，资料卡上放得下两行 */,`${p.n} 的话太长：${p.say}`);
    assert.ok(!/[0-9０-９]|元|块钱|工资|月薪/.test(p.say), `${p.n} 的话里不要写钱和数字：${p.say}`);
  }
});
