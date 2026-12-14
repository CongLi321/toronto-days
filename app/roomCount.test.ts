import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allBuildings, cellXZ } from './buildings';
import { atXZ, sceneOfAt } from './roomCount';
import { lotKey } from './towers';

const src = (name: string) => readFileSync(join(import.meta.dirname, name), 'utf8');
const seeded = (seed: number) => { let s = seed; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; };

test('门牌 → 场景：服务器把楼里的人算在哪个场景，和 net.ts 报位置用的写法一样', () => {
  assert.equal(sceneOfAt('p.dongmen.shaxian.0'), 'street:dongmen'); assert.equal(sceneOfAt('p.yantian.seafood.2'), 'street:yantian'); assert.equal(sceneOfAt('s.dongmen.17'), 'street:dongmen');
  assert.equal(sceneOfAt('p.chunsun.sp_chunsun.0'), 'street:chunsun', '整栋楼的地标也是 street:片区'); assert.equal(sceneOfAt('p.airport.security.0'), 'street:airport'); /* a kept landmark (CN Tower) instead of a retired one */
  assert.equal(sceneOfAt('t.41.17'), 'map', '大地图上的楼在 map 场景');
  for (const bad of ['', 'h:3', 'p.dongmen', 'street:dongmen', 'map', 't.-1.3']) assert.equal(sceneOfAt(bad), '', bad);
  /* 名单里的每一栋：场景就是它所在的那条街（或者那个地标），从来不是空的 */
  const all = allBuildings(); assert.ok(all.length >= 42); /* the sixty places: 42 of them have a room (was 300+) */
  for (const b of all) assert.equal(sceneOfAt(b.at), `street:${b.district}`, b.at);
});

test('大地图的门牌 → 位置：那一格的正中间；来回换算还是同一格', () => {
  assert.deepEqual(atXZ('t.41.17'), [-324, -1224]); assert.deepEqual(atXZ('t.41.17'), cellXZ(41, 17)); assert.deepEqual(atXZ('t.0.0'), [-1308, -1632]); assert.deepEqual(atXZ('t.127.93'), [1740, 600]);
  for (const bad of ['', 'p.dongmen.ktv.0', 's.dongmen.17', 't.1', 't.1234.1', 'h:2']) assert.equal(atXZ(bad), null, bad);
  const rnd = seeded(1127);
  for (let i = 0; i < 5000; i++) {
    const x = -1297 + rnd() * 3026, z = -1621 + rnd() * 2216, key = lotKey(x, z), back = atXZ(key);
    if (!back) throw new Error(`${key} 算不回位置`);
    assert.equal(lotKey(back[0], back[1]), key, `(${x}, ${z})`);
    assert.ok(Math.abs(back[0] - Math.round(x)) <= 12 && Math.abs(back[1] - Math.round(z)) <= 12, '离地块中心不到半格');
  }
});

test('only the top board renders an online total, including when place names are enabled', () => {
  const top = src('TopBits.tsx');
  assert.equal(top.match(/count\.format\(players\)/g)?.length, 1);
  assert.match(top, /connected \? 'live on' : 'live'/);
  assert.doesNotMatch(top, /VIRTUAL_POP|STARTING_VIEWS/);
  assert.match(src('CityMap.tsx'), /text=\{PIN_ALIAS\[p.name\] \|\| p.name\}/);
  for (const file of ['CityMap.tsx', 'Street.tsx', 'InsideBar.tsx', 'phone/Phone.tsx', 'phone/Qq.tsx']) {
    assert.doesNotMatch(src(file), /<DoorCounts|<TowerCounts|pinTail\(|only one online|s => s\.online\b|n => n\.sceneCounts\b/, file);
  }
  const room = src('RoomOnline.tsx');
  assert.ok(room.includes('reportAt(scene, at, undefined, v.entry)') && room.includes("reportAt(scene, '')"));
  assert.ok(room.includes('return null;'));
});
