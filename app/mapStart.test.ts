// 大地图打开时镜头对着哪儿（mapStart.ts）。毛病是 look-3-move 第 9 条量出来的：住雪柏单间（北约克）的人在家刷新，
// 镜头还对着市中心，家的绿牌在 1280×640 的屏幕上落在 (897, 81)，一半压在顶栏底下。这里用同一个镜头（视角 42 度，CityMap.tsx）把牌子投到屏幕上算。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MAP_EYE, MAP_LOOK0, mapStart, type MapView, type V3 } from './mapStart';

/** CityMap.tsx 里大地图镜头的视角 */
const FOV = 42;
/** 巡检员刷新那一次量到的：北约克那块地名（芬治总站）落位以后的位置；家的绿牌挂在它右上方 (+12, 高 +42, +12)（MyPlaces.tsx） */
const LONGHUA = { x: 60, y: 26, z: -435 };
const SIGN: V3 = [LONGHUA.x + 12, LONGHUA.y + 42, LONGHUA.z + 12];
/** 「📍 你在这里」挂在地名左上方 (-12, 高 +30, -12) */
const HERE: V3 = [LONGHUA.x - 12, LONGHUA.y + 30, LONGHUA.z - 12];

/** 照 MapControls 的做法摆镜头（站在 pos、看着 target、头朝上），把一个点投到屏幕上，回 [-1, 1] 的坐标（y 向上） */
function ndc(v: MapView, p: V3, w: number, h: number): [number, number] {
  const c = new THREE.PerspectiveCamera(FOV, w / h, 10, 7000);
  c.position.set(...v.pos); c.lookAt(...v.target); c.updateMatrixWorld(true);
  const q = new THREE.Vector3(...p).project(c); return [q.x, q.y];
}
const px = (q: [number, number], w: number, h: number) => [Math.round(((q[0] + 1) / 2) * w), Math.round(((1 - q[1]) / 2) * h)];

test('没有存着的镜头、也不知道人在哪：还是老的那个（对着市中心）', () => {
  assert.deepEqual(mapStart(null), { pos: [150, 480, 456], target: [-60, 0, -30] });
  assert.deepEqual(mapStart(null, undefined, undefined), mapStart(null));
  assert.deepEqual(MAP_LOOK0, [-60, 0, -30], '默认看的点没被改动');
});

test('刚从楼里出来：回到进去之前的镜头，比人站在哪优先；回的是新数组', () => {
  const back: MapView = { pos: [1, 200, 3], target: [4, 0, 6] };
  const v = mapStart(back, { x: 60, z: -435 }, { x: 0, z: 0 });
  assert.deepEqual(v, back);
  v.pos[0] = 999; v.target[2] = 999;
  assert.deepEqual(back, { pos: [1, 200, 3], target: [4, 0, 6] }, '改回来的那一份不动存着的那一份');
  const d = mapStart(null); d.target[0] = 5; assert.deepEqual(MAP_LOOK0, [-60, 0, -30], '改默认的结果也不动默认值');
});

test('没有存着的镜头：对着人站的那一片；那一片找不到地名就对着家那一片；坐标不是数的不算', () => {
  assert.deepEqual(mapStart(null, { x: 60, z: -435 }, { x: -500, z: 10 }), { pos: [270, 480, 51], target: [60, 0, -435] });
  assert.deepEqual(mapStart(null, undefined, { x: -500, z: 10 }), { pos: [-290, 480, 496], target: [-500, 0, 10] }, '人在水牛城这种没有地名的地方：看家');
  assert.deepEqual(mapStart(null, { x: NaN, z: 3 }, { x: -500, z: 10 }).target, [-500, 0, 10]);
  assert.deepEqual(mapStart(null, { x: Infinity, z: 3 }).target, [-60, 0, -30]);
});

test('挪过去以后远近、斜度和原来一样：镜头总在看的点东南上方同一个位置', () => {
  for (const at of [{ x: 60, z: -435 }, { x: -900, z: 300 }, { x: 1200, z: -1200 }, { x: 0, z: 0 }]) {
    const v = mapStart(null, at);
    assert.deepEqual(v.target, [at.x, 0, at.z], '看的点在地面上');
    assert.deepEqual([0, 1, 2].map((i) => v.pos[i] - v.target[i]), MAP_EYE);
  }
  const d0 = Math.hypot(...MAP_EYE), d1 = new THREE.Vector3(...mapStart(null, { x: 60, z: -435 }).pos).distanceTo(new THREE.Vector3(60, 0, -435));
  assert.ok(Math.abs(d0 - d1) < 1e-9); assert.ok(d0 > 90 && d0 < 1500, '在 MapControls 允许的远近里（90–1500）');
});

test('照着量到的那一次算：老镜头把北约克家的牌子投在 1280×640 的 (897, 81)，和截图上一样', () => {
  const [x, y] = px(ndc(mapStart(null), SIGN, 1280, 640), 1280, 640);
  assert.ok(Math.abs(x - 897) <= 20 && Math.abs(y - 81) <= 20, `算出来是 (${x}, ${y})`);
});

test('刷新以后在家（北约克）：家的绿牌和「你在这里」都在屏幕中间那一块，离顶栏（上面 70 像素）远远的', () => {
  for (const [w, h] of [[1280, 720], [1280, 640], [844, 390], [667, 375]]) {
    const v = mapStart(null, LONGHUA, LONGHUA);
    for (const [name, p] of [['家的绿牌', SIGN], ['你在这里', HERE]] as const) {
      const q = ndc(v, p, w, h), [x, y] = px(q, w, h);
      assert.ok(Math.abs(q[0]) < 0.3 && Math.abs(q[1]) < 0.3, `${w}×${h} ${name} 在 (${x}, ${y})`);
      assert.ok(y > 70 + 40, `${w}×${h} ${name} 离顶栏不够远：y = ${y}`);
    }
  }
});
