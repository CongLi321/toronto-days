// 一家店在一条街上有几个门，一个门就是一间屋（主人那份方案定的：三家海鲜大排档从今晚起是三家店）：各有各的 id、各有各的门牌，服务器按门牌分开数人。
// 管的是 placeInside.ts 的 insideOfPlace 多出来的第四个参数 door，和 InsideBar.tsx 走到门口点“进入”时按人站的位置挑门的那一句。不传 door 的老路一点不变。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { bldInside, doorOf, whereKey } from './buildings';
import { DISTRICTS, PLACE_DEFS, type DistrictId } from './data';
import { OPEN_DOORS } from './budget';
import { LAYOUTS, RAW_STREETS, type Layout } from './layouts';
import { indoorSpotPlace, insideOfPlace } from './placeInside';
import { roomOfPlace } from './venues';
import { roomOfDoor } from './doorRoom';
import { WORK_AT } from './workplaces';

/* 2026-11-27 "the sixty places" (budget.ts): a shop keeps only its first door on a street, the others are scenery. So "three seafood doors are three rooms" cannot happen in the game any more,
   and insideOfPlace / doorOf only ever see the real streets (LAYOUTS). What these tests keep: the shops that have several buildings on the street as built (RAW_STREETS) now have exactly one door
   (or none, when the place is closed), it is door 0, and the `door` argument still picks that building and falls back to it for anything else — including the buildings that used to be the 2nd and 3rd door. */

const layout = (d: string): Layout => (LAYOUTS as Record<string, () => Layout>)[d]();
const doorsAt = (d: string, place: string) => layout(d).blds.flatMap((b, i) => (b.place === place ? [i] : []));
/** the same on the street as built: every building that carries the place, open or not */
const rawDoorsAt = (d: string, place: string) => (RAW_STREETS as Record<string, () => Layout>)[d]().blds.flatMap((b, i) => (b.place === place ? [i] : []));
/** every door on the real streets that leads into a room: [street, place, building] */
const OPEN: [string, string, number][] = Object.keys(RAW_STREETS).flatMap((d) => layout(d).blds.flatMap((b, i): [string, string, number][] => (b.place && roomOfPlace(b.place) ? [[d, b.place, i]] : [])));
/** 人站在这栋楼门口的那个点（Street.tsx 判断“走到哪家门口”用的就是它） */
const doorstep = (d: string, i: number): [number, number] => { const b = layout(d).blds[i]; return [b.x + b.w * 0.3, b.z + b.face * (b.d / 2 + 1)]; };
/** 一家店在这条街上的第 i 栋门里，照规矩应当是哪一间（不经过 insideOfPlace 自己再写一遍） */
const expected = (d: string, place: string, i: number) => {
  const base = roomOfPlace(place); if (!base) throw new Error(`${place} 没有屋子`); const hit = roomOfDoor(place, layout(d).blds[i].sign, d), r = hit?.room || base;
  return { ...r, id: `p:${d}:${place}:${i}:${layout(d).blds.length}`, title: hit?.title || PLACE_DEFS[place].name, sub: DISTRICTS[d as DistrictId].name, from: 'street', place };
};

/** 今晚数出来的 8 家多门的店，一共 20 个门（和 buildings.test.ts 顶上钉的是同一张） */
const MULTI: Record<string, number> = { 'dafen:artshop': 2, 'zhongying:dutyfree': 3, 'gankeng:hatshop': 2, 'gankeng:hakkahouse': 2, 'shuibei:goldmkt': 3, 'yantian:fishmkt': 2, 'yantian:seafood': 3, 'hk:chaa': 3 };

test('8 家多门的店：每个门各是一间，id 和门牌都不同，还是同一家店的名字和屋子', () => {
  /* 2026-11-27: on the street as built these 8 shops still have 20 buildings; on the real street the first one is the door when the place is open (4 of the 8), and none otherwise */
  let raw = 0, doors = 0;
  for (const [key, count] of Object.entries(MULTI)) {
    const [d, place] = key.split(':'), all = rawDoorsAt(d, place), idx = doorsAt(d, place); assert.equal(all.length, count, key); raw += all.length;
    assert.deepEqual(idx, OPEN_DOORS[d]?.includes(place) ? [all[0]] : [], `${key}: only the first building stays a door, and only when the place is open`);
    for (const i of all.slice(1)) assert.equal(layout(d).blds[i].place, undefined, `${key}: building ${i} is scenery now`);
    for (const i of idx) {
      const v = insideOfPlace(d, place, undefined, i); if (!v) throw new Error(`${key} 进不去`); doors++;
      assert.deepEqual(v, expected(d, place, i), key);
      assert.equal(whereKey(v), `p.${d}.${place}.0`, '门牌是“这家店的第几个门”');
      assert.deepEqual(v, bldInside(d, i), '和名单里那一间是同一份（buildings.ts）');
    }
  }
  assert.equal(raw, 20); assert.equal(doors, 4, 'artshop, goldmkt, fishmkt and the Buffalo diner');
  /* every open door in the city is its own room: ids and keys all different, each the first door of its shop */
  const got = OPEN.map(([d, place, i]) => insideOfPlace(d, place, undefined, i)!); assert.equal(got.length, 29);
  got.forEach((v, n) => { const [d, place, i] = OPEN[n]; assert.deepEqual(v, expected(d, place, i), `${d}:${place}`); assert.equal(whereKey(v), `p.${d}.${place}.0`); });
  assert.equal(new Set(got.map((v) => v.id)).size, got.length, 'id 两两不同'); assert.equal(new Set(got.map((v) => whereKey(v))).size, got.length, '门牌两两不同');
  /* 2026-11-27: the three seafood places in the Port Lands are scenery: no door, and the key no longer counts them */
  assert.equal(rawDoorsAt('yantian', 'seafood').length, 3); assert.deepEqual(doorsAt('yantian', 'seafood'), []);
  assert.deepEqual(rawDoorsAt('yantian', 'seafood').map((i) => whereKey(insideOfPlace('yantian', 'seafood', undefined, i)!)), ['p.yantian.seafood.0', 'p.yantian.seafood.0', 'p.yantian.seafood.0']);
});

test('不传 door：和原来一模一样，是这家店在街上的第一个门', () => {
  for (const [key] of Object.entries(MULTI)) {
    const [d, place] = key.split(':'), first = doorsAt(d, place)[0]; if (first === undefined) continue; /* 2026-11-27: a closed shop has no door to be "the first" */
    assert.deepEqual(insideOfPlace(d, place), expected(d, place, first), key); assert.deepEqual(insideOfPlace(d, place), insideOfPlace(d, place, undefined, first));
    assert.equal(whereKey(insideOfPlace(d, place)!), `p.${d}.${place}.0`);
  }
  /* 全城每条街、每个挂在楼上的场所：传它自己那一栋的门号，和不传一样（只有一个门的店，门号说的就是它） */
  let one = 0;
  for (const d of Object.keys(LAYOUTS)) {
    const L = layout(d), seen = new Map<string, number>();
    for (const b of L.blds) if (b.place) seen.set(b.place, (seen.get(b.place) || 0) + 1);
    L.blds.forEach((b, i) => {
      if (!b.place || seen.get(b.place) !== 1) return; one++;
      assert.deepEqual(insideOfPlace(d, b.place, undefined, i), insideOfPlace(d, b.place), `${d}:${b.place}`);
    });
  }
  /* 2026-11-27: every shop has one door now: the 34 open doors minus the two that are signposts (fishing deck, beach); it was 100-odd */
  assert.equal(one, Object.values(OPEN_DOORS).flat().length - 2, `只有一个门的店：${one} 家`); assert.equal(one, 30);
});

test('door 指的那一栋不是这家店、超出了街、是负数：照旧按第一个门算，不会进错店', () => {
  /* 2026-11-27: the gold jewellers (Little India) instead of the seafood doors; both shops have one door now, and the buildings that used to be their 2nd / 3rd door are "not this shop" too */
  for (const [d, place] of [['shuibei', 'goldmkt'], ['dafen', 'artshop']]) {
    const own = doorsAt(d, place), other = layout(d).blds.findIndex((b) => b.place !== place), first = insideOfPlace(d, place), was = rawDoorsAt(d, place).slice(1);
    assert.ok(other >= 0 && own.length === 1 && was.length >= 1);
    for (const door of [other, ...was, 999, -1, NaN, 2.5]) assert.deepEqual(insideOfPlace(d, place, undefined, door), first, `${d}:${place} 门号 ${door}`);
    assert.equal(first?.id.split(':')[3], String(own[0]));
  }
  /* 指到一栋没挂场所的楼（只有招牌的、背景楼）：也照旧 */
  const bare = layout('dafen').blds.findIndex((b) => !b.place); assert.ok(bare >= 0);
  assert.deepEqual(insideOfPlace('dafen', 'artshop', undefined, bare), insideOfPlace('dafen', 'artshop'));
  const first = insideOfPlace('yantian', 'fishmkt');
  /* doorOf 在这条街上找不到这家店（undefined）：照旧 */
  assert.equal(doorOf('dongmen', 'seafood', 0, 0), undefined); assert.equal(doorOf('yantian', 'seafood', 0, 0), undefined, 'the seafood doors are scenery now'); assert.deepEqual(insideOfPlace('yantian', 'fishmkt', undefined, undefined), first);
  /* 在外面的场所、没有这个场所：照旧是 null */
  /* 2026-11-27: the market hall ('snack') has a room now; the place without a venue room is your own front door */
  assert.equal(insideOfPlace('village', 'home', undefined, 3), null); assert.equal(insideOfPlace('dongmen', 'nowhere', undefined, 0), null);
});

test('别的几条路不受 door 影响：整栋楼的地标、立牌、只能从屋里走进去的、上班换了屋子的', () => {
  /* 整栋楼的地标：来这儿的人都在屋里，永远是第 0 栋、一共 1 栋 */
  /* 2026-11-27: the CN Tower instead of First Canadian Place (retired) */
  assert.equal(indoorSpotPlace('chunsun'), 'sp_chunsun'); assert.deepEqual(insideOfPlace('chunsun', 'sp_chunsun', undefined, 3), insideOfPlace('chunsun', 'sp_chunsun')); assert.equal(insideOfPlace('chunsun', 'sp_chunsun', undefined, 3)?.id, 'p:chunsun:sp_chunsun:0:1');
  assert.equal(indoorSpotPlace('pingan'), null);
  /* 立在街上的牌子（安大略湖的钓台）：街上没有它的楼，传什么门号都是按牌子排 */
  assert.deepEqual(insideOfPlace('bay', 'fishing', undefined, 0), insideOfPlace('bay', 'fishing')); assert.equal(whereKey(insideOfPlace('bay', 'fishing', undefined, 0)!), 'p.bay.fishing.0');
  /* 机场的安检口：只能从出发大厅走进去 */
  assert.deepEqual(insideOfPlace('airport', 'security', undefined, 2), insideOfPlace('airport', 'security')); assert.equal(whereKey(insideOfPlace('airport', 'security')!), 'p.airport.security.0');
  /* 上班：换了屋子（港堡楼上的外贸办公室）也能指定门号；commute.ts 不传，照旧 */
  /* 2026-11-27: no job has a room of its own any more (WORK_AT has no `room`; the export office in the Harbour Castle went with its landmark). insideOfPlace still takes one, so it is tried with a made-up room on a job that works behind an open door */
  assert.ok(Object.values(WORK_AT).every((w) => !w?.room)); const dev = Object.values(WORK_AT).find((w) => w?.d === 'tech' && w.place === 'office'); if (!dev?.place) throw new Error('someone should work in the Liberty Village office');
  const room = { kind: 'office', v: 'trade' } as const, at = doorsAt(dev.d, dev.place)[0];
  assert.deepEqual(insideOfPlace(dev.d, dev.place, room, at), insideOfPlace(dev.d, dev.place, room)); assert.equal(insideOfPlace(dev.d, dev.place, room)?.v, 'trade');
  const fm = doorsAt('yantian', 'fishmkt'), { id, title, sub, from, place } = expected('yantian', 'fishmkt', fm[0]);
  assert.deepEqual(insideOfPlace('yantian', 'fishmkt', { kind: 'office' }, fm[0]), { kind: 'office', id, title, sub, from, place }, '换了屋子、指定了门');
});

test('站在哪个门口就进哪一间：InsideBar.tsx 按人站的位置挑门', () => {
  /* 2026-11-27: every open door in the city (each shop has one): standing at it, or anywhere else on the street, finds that building */
  for (const [d, place, i] of OPEN) {
    const [x, z] = doorstep(d, i); assert.equal(doorOf(d, place, x, z), i, `${d}:${place}`); assert.equal(doorOf(d, place, x + 40, z), i);
    const v = insideOfPlace(d, place, undefined, doorOf(d, place, x, z));
    assert.equal(v && whereKey(v), `p.${d}.${place}.0`, `${d}:${place}：站在门口`); assert.equal(v?.id.split(':')[3], String(i));
  }
  const bar = readFileSync(join(import.meta.dirname, 'InsideBar.tsx'), 'utf8');
  assert.ok(bar.includes('insideOfPlace(district, panel, undefined, doorOf(district, panel, myPos.x, myPos.z))'), '走到门口点“进入”的那一句带着门号');
  assert.ok(bar.includes("import { doorOf } from './buildings';"));
});
