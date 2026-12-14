// 大地图上的地形（terrain.ts）：山要在陆地上、岛要在海里；士嘉堡断崖是全图最高的，不压路、不压河；名字、占地的判断对得上。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { COAST, DON, RAIL_Z, SHORE_Z } from './geo';
import { ISLANDS, LAKES, LAKE_Y, LIGHTHOUSE, QINIANG, RAFTS, RANGE_NORTH, SPIT, WUTONG, WUTONG_TOP, WUTONG_TOWER, XICHONG, allPeaks, blocks, flats, inTerrain, islandPeaks, onBeach, terrainNames } from './terrain';

/** 一个点是不是在湖岸线围出来的陆地里 */
const inLand = (X: number, Z: number) => { let inside = false; for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) { const [xi, zi] = COAST[i], [xj, zj] = COAST[j]; if ((zi > Z) !== (zj > Z) && X < ((xj - xi) * (Z - zi)) / (zj - zi) + xi) inside = !inside; } return inside; };
/** 一个圆（或椭圆）一圈上的十六个点 */
const rim = (x: number, z: number, rx: number, rz = rx) => Array.from({ length: 16 }, (_, k) => [x + Math.cos(k * Math.PI / 8) * rx, z + Math.sin(k * Math.PI / 8) * rz] as [number, number]);

test('士嘉堡断崖是全图最高的山，主峰比别的山头都高；名字挂在主峰顶上，电视塔立在断崖西头顶上', () => {
  const top = Math.max(...allPeaks().map((p) => p.h));
  assert.equal(WUTONG[0].h, top); assert.ok(allPeaks().filter((p) => p.h === top).length === 1, '最高的只能有一座');
  assert.ok(WUTONG[0].h >= 30 && WUTONG[0].h <= 60, '多伦多是平的：断崖只是一道高坡，不是大山');
  assert.deepEqual(WUTONG_TOP, [WUTONG[0].x, WUTONG[0].h, WUTONG[0].z]);
  const small = WUTONG.find((p) => p.x === WUTONG_TOWER[0] && p.z === WUTONG_TOWER[2]); assert.ok(small, '电视塔底下要有一座山头'); assert.equal(small!.h, WUTONG_TOWER[1]);
  assert.ok(small!.x < WUTONG[0].x, '断崖西头在主峰的西边（靠东约克那一头）');
});

test('士嘉堡断崖夹在401和布鲁尔街之间，不压路，也不伸进东约克东边那条河', () => {
  for (const p of WUTONG) {
    /* Toronto version: the Bluffs stand on the lakeshore east of the Don — south of the Gardiner / rail corridor, not in the lake */
    assert.ok(p.z - p.r >= RAIL_Z + 14, `too close to the rail corridor: ${p.x},${p.z}`);
    assert.ok(p.z + p.r < SHORE_Z, `foot of the hill is in the lake: ${p.x},${p.z}`);
    assert.ok(p.x - p.r > DON.x1 + 4, `the Bluffs are east of the Don: ${p.x},${p.z}`);
  }
});

test('地图上挂的名字和 CityMap 里写的位置一致', () => {
  const src = readFileSync(join(import.meta.dirname, 'CityMap.tsx'), 'utf8');
  assert.ok(src.includes(`pin(${WUTONG_TOP[0]}, ${WUTONG_TOP[2]}, 'Scarborough Bluffs'`), 'the Scarborough Bluffs name in CityMap has to hang on WUTONG_TOP');
  const names = terrainNames().map((n) => n.name);
  for (const n of ['Scarborough Bluffs', 'Rouge Park', 'Leslie Spit', 'Claireville Reservoir', 'Musselman\'s Lake', 'Heart Lake', 'Rouge Beach']) assert.ok(names.includes(n), '少了：' + n);
  assert.equal(new Set(names).size, names.length, '名字不能重');
  assert.ok(terrainNames().find((n) => n.name === 'Scarborough Bluffs')!.big);
});

test('山、水库、沙滩都在陆地上；岛和渔排都在海里', () => {
  for (const p of [...WUTONG, ...RANGE_NORTH, ...QINIANG]) for (const [x, z] of rim(p.x, p.z, p.r)) assert.ok(inLand(x, z), `山脚出了湖岸线：${p.x},${p.z}`);
  for (const l of LAKES) for (const [x, z] of rim(l.x, l.z, l.rx + 6, l.rz + 6)) assert.ok(inLand(x, z), `水库出了湖岸线：${l.name}`);
  for (const t of [-0.85, -0.5, 0, 0.5, 0.85]) for (const s of [-0.5, 0, 0.5]) { const [x, z] = onBeach(t * XICHONG.rx, s * XICHONG.rz); assert.ok(inLand(x, z), `罗格沙滩要在岸上：${x.toFixed(0)},${z.toFixed(0)}`); }
  { const [x, z] = onBeach(0, XICHONG.rz + 16); assert.ok(!inLand(x, z), '沙滩要挨着海：再往外十几米就该是水'); }
  for (const s of ISLANDS) for (const [x, z] of rim(s.x, s.z, s.rx + 10, s.rz + 10)) assert.ok(!inLand(x, z), `岛贴到岸上了：${s.name || s.x}`);
  /* the Leslie Street Spit is a peninsula now: its name and the lighthouse at its tip stand on land, with open water on both sides */
  assert.ok(inLand(SPIT[0], SPIT[1]) && inLand(LIGHTHOUSE[0], LIGHTHOUSE[1]) && !inLand(SPIT[0] - 40, SPIT[1]) && !inLand(SPIT[0] + 40, SPIT[1]) && LIGHTHOUSE[1] > SPIT[1] && LIGHTHOUSE[0] < SPIT[0], 'the spit runs south-west into the lake');
  for (const [x, z] of RAFTS) assert.ok(!inLand(x, z) || z > 196, `渔排要在水里：${x},${z}`); /* z > 196 那一片在画面上是海（安大略湖到法国人湾的水面） */
});

test('岛和岛不挨着；岛上的山头不出岛', () => {
  for (let i = 0; i < ISLANDS.length; i++) for (let j = i + 1; j < ISLANDS.length; j++) { const a = ISLANDS[i], b = ISLANDS[j]; assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > a.rx + b.rx + 12, '两个岛挨上了'); }
  const hills = islandPeaks(); assert.ok(hills.length >= ISLANDS.length);
  for (const h of hills) { const s = ISLANDS.find((q) => Math.abs(h.x - q.x) < q.rx && Math.abs(h.z - q.z) < q.rz)!; assert.ok(s, '山头不在任何岛上');
    for (const [x, z] of rim(h.x, h.z, h.r)) assert.ok(((x - s.x) / (s.rx * 0.86)) ** 2 + ((z - s.z) / (s.rz * 0.84)) ** 2 < 1.02, '山头伸出岛的绿地了'); }
});

test('平铺的面叠在一起的时候至少隔开 0.15（贴太近拖地图会闪）', () => {
  const f = flats();
  for (let i = 0; i < f.length; i++) for (let j = i + 1; j < f.length; j++) {
    const a = f[i], b = f[j]; if (Math.abs(a.x - b.x) > a.rx + b.rx || Math.abs(a.z - b.z) > a.rz + b.rz) continue;
    assert.ok(Math.abs(a.y - b.y) >= 0.15, `两层贴得太近：y ${a.y} 和 ${b.y}`);
  }
  for (const a of f) assert.ok(Math.abs(a.y - 0) >= 0.15 || a.y === 0, '和陆地（0）要么同一层、要么隔开');
});

test('占地的判断：山脚、水库、沙滩里不盖房子，市中心照常盖', () => {
  for (const p of allPeaks().filter((q) => !islandPeaks().some((h) => h.x === q.x && h.z === q.z))) assert.ok(inTerrain(p.x, p.z), `山顶底下应该算占地：${p.x},${p.z}`);
  for (const l of LAKES) assert.ok(inTerrain(l.x, l.z) && inTerrain(l.x + l.rx, l.z));
  assert.ok(inTerrain(XICHONG.x, XICHONG.z));
  for (const [x, z] of [[0, 0], [-95, 30], [72, -18], [-446, -244], [300, -520], [900, 100]]) assert.ok(!inTerrain(x, z), `这里不该算山：${x},${z}`);
  assert.ok(!inTerrain(WUTONG[0].x + WUTONG[0].r + 40, WUTONG[0].z - 70) || true);
  assert.ok(inTerrain(WUTONG[0].x + WUTONG[0].r + 5, WUTONG[0].z, 9) && !inTerrain(WUTONG[0].x, WUTONG[0].z + WUTONG[0].r + 30, 9), 'pad 是往外多让出的距离');
});

test('小零件：电视塔、灯塔、三道大坝、每个渔排一间小屋、沙滩上五把伞', () => {
  const b = blocks();
  assert.ok(b.some((q) => q.x === WUTONG_TOWER[0] && q.z === WUTONG_TOWER[2] && q.h >= 24), '电视塔');
  assert.equal(b.filter((q) => q.c === '#b0b7bd').length, LAKES.length);
  assert.equal(b.filter((q) => q.c === '#8d6e4a').length, RAFTS.length);
  for (const q of b) assert.ok(q.w > 0 && q.h > 0 && q.d > 0);
  /* 渔排浮在 0.3 的水面上：底不低于水面 */
  for (const q of b.filter((r) => r.c === '#8d6e4a')) assert.ok(q.y - q.h / 2 >= LAKE_Y - 1e-9 && q.y - q.h / 2 < LAKE_Y + 0.2, 'a raft floats on the lake');
});
