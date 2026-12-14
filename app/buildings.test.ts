// 名单和门牌：全城数得出来的每一栋能进的楼都在名单里、各有各的门牌；编号在同一种摆法里不重复；名字牌第二行写的是什么。
// 这是“每栋楼里面都不一样”“每栋楼几个人在线”两件事的地基：服务器按门牌数人，装扮按编号挑。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AT_RE as RE_SERVER } from '../server/where.mjs';
import { AT_RE, CELL, CELLS_X, CELLS_Z, SERIAL_BASE, SERIAL_LISTED, addressOf, allBuildings, numbered, bldInside, buildingAt, cellXZ, doorOf, doorsOf, refKey, serialOf, shapeKey, shapeOf, soleSerial, towerCell, whereKey, type Building } from './buildings';
import { DISTRICTS, type DistrictId } from './data';
import { hashKey, homeInside, type Inside } from './households';
import { OPEN_DOORS } from './budget';
import { LAYOUTS, RAW_STREETS, type Layout } from './layouts';
import { linkOnly } from './roomLinks';
import { insideOfPlace } from './placeInside';
import { SPOTS, spotPlace } from './spots';
import { roomPlan, type RoomPlan } from './venueRooms';
import { ROOM_KINDS, ROOM_REFS, roomOfPlace, roomOfSign, roomOfTower } from './venues';
import { WORK_AT } from './workplaces';

/**
 * 今晚数出来的数，全部钉在这一处（施工总表的裁定 16）。往街上添楼、添场所、添屋子以后，只改这里：
 * 先看下面“自己再数一遍”的那条测试过没过——它过了，说明名单没漏没重，这里只是数字该跟着改。
 */
/* 2026-11-27 "the sixty places" (budget.ts): only the open doors and the 7 kept landmarks can be entered. Buildings without a place are scenery and are no longer on the list
   (no 'sign' / 'plain'), kept landmarks have no other places and no metro signpost (no 'spotmore' / 'spotmetro'), no job has a room of its own (no 'work').
   The list went from 523 rooms to 42, and every one of them is the only one with its layout. */
const PIN = {
  /** 数得出来的一共多少间（总装一钉的：原来 396，加安大略湖的钓台 1、机场的安检口和登机口 2；总装三加城市博物馆第二展厅 1、图书馆 · 音乐厅的音乐厅 1） */ total: 63, /* +1: the cathedral */ /* +10 (2026-11-29): the ten places on the edges of the city */ /* +1 (2026-11-28): Christie Pits is a scene now */ /* Toronto street rebuild: every street now has its real background blocks (houses, towers) behind the storefronts, so 'plain' went from 56 to 142 and 'sign' from 113 to 147 */
  /** 各类的间数：挂着场所的门、只有招牌的楼、没招牌的背景楼、街上立牌的场所、只能从别的屋里走进去的、整栋楼的地标、地标里别的场所、地标上的地铁牌、上班才进的屋子 */
  cats: { door: 29, sign: 0, plain: 0, board: 2, link: 3, spot: 29, spotmore: 0, spotmetro: 0, work: 0 } /* door: the 34 open doors minus 'home' (your own room, not a venue room) and the two signposts (fishing deck, beach); link: Security, Gate, Arrivals; spot: the 7 landmarks minus the Christie Pits courts (outdoors) */ /* 多伦多版：CN 塔放回来了（整栋楼的地标 +1），跨湖大桥撤了 */,
  /** 屋子：多少种、多少间（种类 + 变体）、多少种摆法 */ kinds: 39, refs: 190, shapes: 190, /* +10: rooms/outskirts.ts */ /* +1: arena/pits, Christie Pits */ /* +7: the rooms in rooms/sixtyRooms.ts */
  /** 只差颜色的屋子（同一种摆法，一起排号） */
  sameShape: [],
  /** 同一种摆法里间数最多的一组 */ biggest: { n: 1 }, /* every room on the list is the only one with its layout now (it was the 88 homes behind the storefronts) */
  /** 一家店在同一条街上有几个门（一个门一间） */
  /* 2026-11-27: on the untrimmed streets (RAW_STREETS) only; on the streets the game uses, the first of them stays a door and the rest are scenery */
  multiDoor: { 'dafen:artshop': 2, 'zhongying:eat': 2, 'zhongying:dutyfree': 3, 'gankeng:hatshop': 2, 'gankeng:hakkahouse': 2, 'shuibei:goldmkt': 3, 'yantian:fishmkt': 2, 'yantian:seafood': 3, 'hk:chaa': 3 } as Record<string, number>,
};

const all = allBuildings();
const layout = (d: string): Layout => (LAYOUTS as Record<string, () => Layout>)[d]();
const districtName = (d: string) => DISTRICTS[d as DistrictId].name;
const tally = (list: readonly Building[]) => { const n: Record<string, number> = { door: 0, sign: 0, plain: 0, board: 0, link: 0, spot: 0, spotmore: 0, spotmetro: 0, work: 0 }; for (const b of list) n[b.cat]++; return n; };
/** 人站在这栋楼门口的那个点（Street.tsx 判断“走到哪家门口”用的就是它） */
const doorstep = (d: string, i: number): [number, number] => { const b = layout(d).blds[i]; return [b.x + b.w * 0.3, b.z + b.face * (b.d / 2 + 1)]; };

test('门牌的写法：服务器和网页用的是同一条规则，一字不差', () => {
  assert.equal(AT_RE, RE_SERVER, 'buildings.ts 用的就是 server/where.mjs 那一条');
  assert.equal(AT_RE.source, String.raw`^(?:p\.[a-z]{2,12}\.[a-z0-9_]{1,24}\.\d{1,2}|s\.[a-z]{2,12}\.\d{1,3}|t\.\d{1,3}\.\d{1,3})$`); assert.equal(AT_RE.flags, '');
  for (const ok of ['p.yantian.seafood.2', 'p.dongmen.shaxian.0', 'p.pingan.trip_pingan.0', 's.dongmen.17', 's.hk.0', 't.41.17', 't.0.0', 't.127.93']) assert.ok(AT_RE.test(ok), ok);
  for (const bad of ['', 'h:3', 'h.3', 'p:yantian:seafood:2', 'p.Yantian.seafood.2', 'p.yantian.sea-food.2', 'p.yantian.seafood', 'p.yantian.seafood.100', 'p.y.seafood.1', 's.dongmen.1000', 's.dongmen.-1', 's.dongmen.NaN', 't.1234.1', 't.-1.3', 't.1.1\n', ' t.1.1', '<b>t.1.1</b>',
    'p.' + 'a'.repeat(13) + '.x.0', 'p.cbd.' + 'a'.repeat(25) + '.0', 's.dongmen.17.3']) assert.ok(!AT_RE.test(bad), JSON.stringify(bad));
  /* 这个文件会被打进网页：不能引 node: 的东西，也不能引别的文件 */
  const src = readFileSync(join(import.meta.dirname, '..', 'server', 'where.mjs'), 'utf8'); assert.ok(!/\bimport\b|\brequire\b/.test(src)); assert.ok(!src.includes('\r'), 'where.mjs 是 LF');
});

test('名单：间数和各类的数是今晚数出来的那些', () => {
  assert.deepEqual(tally(all), PIN.cats); assert.equal(all.length, PIN.total); assert.equal(Object.values(PIN.cats).reduce((a, b) => a + b, 0), PIN.total, '各类加起来就是总数');
  assert.equal(allBuildings(), all, '名单只排一次');
});

test('名单没漏没重：照着街景和地标的数据自己再数一遍，和名单对得上', () => {
  const n: Record<string, number> = { door: 0, sign: 0, plain: 0, board: 0, spot: 0, spotmore: 0, spotmetro: 0 }, doors: Record<string, number> = {};
  for (const d of Object.keys(LAYOUTS)) {
    const L = layout(d), here = new Set<string>();
    /* 2026-11-27: a building without a place is scenery, it is not counted (n.sign and n.plain stay 0, and so does the list's) */
    for (const b of L.blds) { if (!b.place) continue; if (!roomOfPlace(b.place)) continue; n.door++; here.add(b.place); doors[d + ':' + b.place] = (doors[d + ':' + b.place] || 0) + 1; }
    for (const p of Object.keys(L.placeAt || {})) { if (!roomOfPlace(p) || here.has(p)) continue; n[!L.spot ? 'board' : p === spotPlace(SPOTS[d]) ? 'spot' : p === 'metro' ? 'spotmetro' : 'spotmore']++; }
  }
  const got = tally(all); for (const k of Object.keys(n)) assert.equal(got[k], n[k], k);
  assert.equal(got.link, Object.keys(LAYOUTS).reduce((a, d) => a + linkOnly(d).filter((p) => roomOfPlace(p)).length, 0), 'link');
  /* 2026-11-27: no shop has two doors on a street any more (the first one stays a door): doors and shops are the same number. The untrimmed streets still have the 9 shops with 22 doors */
  const multi = Object.fromEntries(Object.entries(doors).filter(([, k]) => k > 1)); assert.deepEqual(multi, {});
  const places = new Set(all.filter((b) => b.cat === 'door').map((b) => b.district + ':' + b.v.place)); assert.equal(places.size, PIN.cats.door, '一家店一个门：门数就是店数');
  const rawDoors: Record<string, number> = {}; for (const [d, make] of Object.entries(RAW_STREETS)) for (const b of make().blds) if (b.place && roomOfPlace(b.place)) rawDoors[d + ':' + b.place] = (rawDoors[d + ':' + b.place] || 0) + 1;
  assert.deepEqual(Object.fromEntries(Object.entries(rawDoors).filter(([, k]) => k > 1)), PIN.multiDoor);
  /* the doors on the list are exactly the open doors of budget.ts that have a room (your own front door leads home, not into a venue room) */
  const open = Object.entries(OPEN_DOORS).flatMap(([d, list]) => list.filter((p) => roomOfPlace(p)).map((p) => `p.${d}.${p}.0`));
  assert.deepEqual(all.filter((b) => b.cat === 'door' || b.cat === 'board').map((b) => b.at).sort(), [...open].sort());
  /* 上班才进的屋子：干活的屋子和那个场所平常的样子不一样的才另算一间 */
  /* 2026-11-27: no job has a room of its own any more (the export office upstairs in the Harbour Castle went with its landmark), so the list has no 'work' rooms */
  const work = all.filter((b) => b.cat === 'work'); assert.deepEqual(work.map((b) => b.at), []); assert.ok(Object.values(WORK_AT).every((w) => !w?.room), 'WORK_AT has no custom room');
  assert.equal(roomOfPlace('tradejobs'), null);
});

test('名单的顺序定死：街上的楼 → 立牌 → 只能从屋里走进去的 → 地标 → 上班的屋子；街按 LAYOUTS 的顺序，楼按布局的顺序', () => {
  const phase: Record<string, number> = { door: 0, sign: 0, plain: 0, board: 1, link: 2, spot: 3, spotmore: 3, spotmetro: 3, work: 4 }, ds = Object.keys(LAYOUTS);
  for (let i = 1; i < all.length; i++) {
    const a = all[i - 1], b = all[i]; assert.ok(phase[a.cat] <= phase[b.cat], `${a.at} 排在 ${b.at} 前面`);
    if (phase[a.cat] === phase[b.cat] && phase[b.cat] < 4) assert.ok(ds.indexOf(a.district) <= ds.indexOf(b.district), `${a.at} / ${b.at} 的片区顺序`);
    if (phase[b.cat] === 0 && a.district === b.district) assert.ok(a.bld < b.bld, `${a.at} / ${b.at} 的楼顺序`);
  }
  assert.equal(all[0].at, 'p.village.store.0'); assert.equal(all[0].n, soleSerial('p.village.store.0'), '2026-11-27: the corner store is the only plain shop on the list now, so it takes its number from its key'); assert.equal(all[0].bld, 0);
  for (const b of all) { assert.equal(b.bld >= 0, phase[b.cat] === 0, b.at); assert.equal(b.ref, refKey(b.v)); assert.equal(b.shape, shapeKey(b.v)); assert.equal(buildingAt(b.at), b); }
  assert.equal(buildingAt('p.nowhere.x.0'), undefined); assert.equal(buildingAt(''), undefined);
});

test('门牌不重复、都合规；从“进去的那一间”算出来的门牌和名单里的一致', () => {
  assert.equal(new Set(all.map((b) => b.at)).size, all.length, '门牌不重复'); assert.equal(new Set(all.map((b) => b.v.id)).size, all.length, 'Inside.id 也不重复');
  for (const b of all) { assert.match(b.at, AT_RE); assert.equal(whereKey(b.v), b.at, b.v.id); }
  /* 名单里的每一间，和游戏里真走进去拿到的是同一份：没挂场所的楼是 Street.tsx 那一行的写法；场所是 insideOfPlace（一家店的第二、三个门只有 id 里“第几栋”不同） */
  for (const b of all) {
    const L = layout(b.district), bld = L.blds[b.bld];
    assert.ok(b.cat !== 'sign' && b.cat !== 'plain', b.at + ': scenery buildings are not on the list (2026-11-27)');
    if (b.cat === 'door') {
      const first = insideOfPlace(b.district, b.v.place || '', undefined, b.bld); assert.ok(first, b.at);
      assert.deepEqual(b.v, { ...first, id: `p:${b.district}:${b.v.place}:${b.bld}:${L.blds.length}` }); assert.equal(bld.place, b.v.place); assert.deepEqual(bldInside(b.district, b.bld), b.v);
      if (b.at.endsWith('.0')) assert.deepEqual(b.v, insideOfPlace(b.district, b.v.place || ''), '第一个门就是 insideOfPlace 不带门号时给的那一间');
    } else if (b.cat !== 'work') { assert.deepEqual(b.v, insideOfPlace(b.district, b.v.place || '')); assert.ok(b.at.endsWith('.0')); }
  }
  /* 2026-11-27: a scenery building is not on the list and nobody walks into it, but bldInside() still describes it the old way (the room its sign would lead to, an `s:` id) */
  { const L = layout('dongmen'), bld = L.blds[17]; assert.equal(bld.place, undefined); assert.ok(bld.sign);
    assert.deepEqual(bldInside('dongmen', 17), { ...roomOfSign(bld.sign, bld.h), id: `s:dongmen:17:${L.blds.length}`, title: bld.sign, sub: districtName('dongmen'), from: 'street' });
    assert.equal(whereKey(bldInside('dongmen', 17)!), 's.dongmen.17'); assert.equal(buildingAt('s.dongmen.17'), undefined); assert.ok(!all.some((b) => b.at.startsWith('s.'))); }
  /* 门牌里不带“这条街一共几栋楼”：街上添一栋楼，别的门牌不变 */
  /* 2026-11-27: the three Port Lands seafood doors are scenery now, so the key no longer counts "which door of this shop" for them (it was p.yantian.seafood.2); the fish market's one door is door 0 whatever the street's total */
  assert.equal(whereKey({ id: 's:dongmen:17:25' }), 's.dongmen.17'); assert.equal(whereKey({ id: 's:dongmen:17:99' }), 's.dongmen.17'); assert.equal(whereKey({ id: 'p:yantian:seafood:7:9' }), 'p.yantian.seafood.0'); assert.equal(whereKey({ id: 'p:yantian:fishmkt:1:14' }), 'p.yantian.fishmkt.0'); assert.equal(whereKey({ id: 'p:yantian:fishmkt:1:40' }), 'p.yantian.fishmkt.0');
  assert.equal(whereKey({ id: 'p:chunsun:sp_chunsun:0:1' }), 'p.chunsun.sp_chunsun.0'); assert.equal(whereKey({ id: 'p:pingan:trip_pingan:0:1' }), 'p.pingan.trip_pingan.0', 'a retired landmark: the key is still well-formed, it is just not on the list'); assert.equal(buildingAt('p.pingan.trip_pingan.0'), undefined); assert.equal(whereKey({ id: 't:-330:-1230' }), 't.41.17');
  /* id 里的“第几栋”对不上这家店的（立牌、只能从屋里走进去的）：算第 0 个门 */
  assert.equal(whereKey({ id: 'p:yantian:seafood:0:9' }), 'p.yantian.seafood.0'); assert.equal(whereKey({ id: 'p:airport:security:8:10' }), 'p.airport.security.0');
  /* 没有门牌的：买下的小楼（只有房主进得去，不上报、不计数）、认不出来的写法 */
  for (const id of ['h:0', 'h:301', 'w:tech:dev', '', 'x', 's:dongmen:', 's:dongmen:abc:25', 's:DONGMEN:3:25', 's:dongmen:-1:25', 't::', 't:abc:1', 't:1', 'p:cbd', 'p:cbd:<b>:0:1', 'p:cbd:' + 'a'.repeat(30) + ':0:1']) assert.equal(whereKey({ id }), '', JSON.stringify(id));
  assert.equal(whereKey(homeInside(300, true)), '');
});

/* 2026-11-27 "the sixty places": no street has a shop with several doors any more, so "three seafood doors are three rooms" cannot happen in the game.
   What is left of it: on the untrimmed streets those shops still have 2–3 buildings; on the real streets only the first one is a door (and, where the place is an open door, it is door 0 of that shop);
   and for every door on every street, standing at it (or anywhere else) finds that one building. */
test('一家店几个门：站在哪个门口就是哪一间，三家海鲜大排档是三间', () => {
  const seafood = RAW_STREETS.yantian().blds.flatMap((b, i) => (b.place === 'seafood' ? [i] : [])); assert.equal(seafood.length, 3);
  assert.ok(seafood.every((i) => layout('yantian').blds[i].place === undefined), 'the seafood doors are scenery now');
  let kept = 0;
  for (const [key, n] of Object.entries(PIN.multiDoor)) {
    const [d, place] = key.split(':'), raw = RAW_STREETS[d as keyof typeof RAW_STREETS]().blds.flatMap((b, i) => (b.place === place ? [i] : [])), idx = layout(d).blds.flatMap((b, i) => (b.place === place ? [i] : []));
    assert.equal(raw.length, n, key); assert.deepEqual(idx, OPEN_DOORS[d]?.includes(place) ? [raw[0]] : [], `${key}: only the first building stays a door, and only if the place is an open door`); kept += idx.length;
  }
  assert.equal(kept, 4, 'artshop, hats, gold and fish each keep one door');
  let doors = 0;
  for (const d of Object.keys(RAW_STREETS)) layout(d).blds.forEach((b, i) => {
    const place = b.place; if (!place || !roomOfPlace(place)) return; const [x, z] = doorstep(d, i), v = bldInside(d, i)!; doors++;
    assert.equal(doorOf(d, place, x, z), i, `${d}:${place}`); assert.equal(doorOf(d, place, x + 1.5, z - 1), i, '门口附近也算这个门'); assert.equal(doorOf(d, place, -500, 300), i, 'the only door of the shop: any distance');
    assert.equal(whereKey(v), `p.${d}.${place}.0`); assert.equal(v.id.split(':')[3], String(i)); assert.deepEqual(v, insideOfPlace(d, place));
  });
  assert.equal(doors, PIN.cats.door);
  /* 只有一个门的店：站多远都是它；这条街上没有的店、没有的街：undefined（insideOfPlace 自己照旧找） */
  const port = layout('dongmen').blds.findIndex((b) => b.place === 'port'); assert.equal(port, 0); assert.equal(doorOf('dongmen', 'port', -500, 300), port); assert.equal(doorOf('dongmen', 'seafood', 0, 0), undefined); assert.equal(doorOf('dongmen', 'metro', 0, 0), undefined, 'the GO station entrance is scenery now'); assert.equal(doorOf('nowhere', 'metro', 0, 0), undefined);
  assert.equal(doorOf('yantian', 'fishmkt', NaN, NaN), undefined, '位置还没有的时候不乱猜');
  assert.equal(bldInside('yantian', 99), null); assert.equal(bldInside('nowhere', 0), null);
  /* 挂的是在外面的场所（公园、小吃街的卡）：没有屋子，不是一间 */
  /* 2026-11-27: the market hall ('snack') has a room now; the one door left that leads to no venue room is your own front door in Parkdale */
  const card = layout('village').blds.findIndex((b) => b.place === 'home'); assert.ok(card >= 0); assert.equal(roomOfPlace('home'), null); assert.equal(bldInside('village', card), null);
  assert.ok(bldInside('dongmen', layout('dongmen').blds.findIndex((b) => b.place === 'snack')), 'the market hall is a room');
});

test('摆法：只差颜色的屋子算同一种，换配色不换摆法', () => {
  assert.equal(ROOM_KINDS.length, PIN.kinds); assert.equal(ROOM_REFS.length, PIN.refs); assert.equal(new Set(ROOM_REFS.map(refKey)).size, PIN.refs, '屋子的名字不重复');
  const groups = new Map<string, string[]>(); for (const r of ROOM_REFS) groups.set(shapeKey(r), [...(groups.get(shapeKey(r)) || []), refKey(r)]);
  assert.equal(groups.size, PIN.shapes); assert.deepEqual([...groups.values()].filter((l) => l.length > 1).map((l) => l.sort().join(' = ')).sort(), PIN.sameShape);
  /* 十二种配色都是同一种摆法（所以认摆法只用搭第 0 种）；同一间屋子问两次是同一个答案 */
  for (const r of ROOM_REFS) { for (let s = 0; s < 12; s++) assert.equal(r.kind + ':' + shapeOf(roomPlan(r, s)), shapeKey(r), `${refKey(r)} 第 ${s} 种配色`); assert.equal(shapeKey({ ...r }), shapeKey(r)); }
  /* 摆法的名字前面带着种类（排号的时候只用搭这一种屋子的图纸）。这样分没有把本来一样的拆开：不同种的屋子，没有两间摆得一模一样 */
  const raw = new Map<string, Set<string>>(); for (const r of ROOM_REFS) { const k = shapeOf(roomPlan(r, 0)); raw.set(k, (raw.get(k) || new Set<string>()).add(r.kind)); }
  assert.equal(raw.size, groups.size); for (const [k, kinds] of raw) assert.equal(kinds.size, 1, `${[...kinds].join('、')} 摆得一模一样（${k})`);
  assert.equal(refKey({ kind: 'shop' }), 'shop'); assert.equal(refKey({ kind: 'shop', v: 'gift' }), 'shop/gift'); assert.equal(refKey({ kind: 'office', v: 'tech' }), 'office/tech'); assert.equal(refKey(bldInside('yantian', 1)!), 'market/fish');
  assert.notEqual(shapeKey({ kind: 'eatery' }), shapeKey({ kind: 'eatery', v: 'noodle' })); assert.notEqual(shapeKey({ kind: 'shop' }), shapeKey({ kind: 'shop', v: 'gift' }), '手信店重搭以后是自己的摆法');
  /* 指纹只看形状和位置：颜色、发不发亮、名字、灯光变了不算变；一个零件挪半米、一个人换个位置、门换个位置就算变了 */
  const p = roomPlan({ kind: 'shop' }, 0), base = shapeOf(p);
  const tinted: RoomPlan = { ...p, wall: '#000000', floor: '#111111', light: { amb: 0.1, point: 0.2, tint: '#ff0000' }, items: p.items.map((it) => ({ ...it, n: it.n + '？', parts: it.parts.map((q) => ({ ...q, c: '#123456', glow: !q.glow })) })), stand: p.stand.map((s) => ({ ...s, wear: 3 })) };
  assert.equal(shapeOf(tinted), base);
  const moved: RoomPlan = { ...p, items: p.items.map((it, i) => (i ? it : { ...it, parts: it.parts.map((q, k) => (k ? q : { ...q, p: [q.p[0] + 0.5, q.p[1], q.p[2]] as [number, number, number] })) })) };
  assert.notEqual(shapeOf(moved), base); assert.notEqual(shapeOf({ ...p, door: p.door + 0.5 }), base); assert.notEqual(shapeOf({ ...p, stand: p.stand.map((s, i) => (i ? s : { ...s, x: s.x + 0.5 })) }), base); assert.notEqual(shapeOf({ ...p, items: p.items.slice(1) }), base);
});

test('编号：同一种摆法里从 0 起一间一个号，不重复；只此一栋的按门牌拿号；同一栋楼算两次是同一份图纸', () => {
  const seen = new Map<string, number>(), refs = new Map<string, Set<string>>(), group = new Map<string, number>(); for (const b of all) group.set(b.shape, (group.get(b.shape) || 0) + 1);
  for (const b of all) { const k = seen.get(b.shape) || 0, want = group.get(b.shape) === 1 ? soleSerial(b.at) : k; assert.equal(b.n, want, `${b.at} 该是 ${b.ref} 这种摆法的第 ${k} 间（只此一栋的按门牌：${soleSerial(b.at)})`); seen.set(b.shape, k + 1); assert.equal(serialOf(b.v), b.n); refs.set(b.shape, (refs.get(b.shape) || new Set<string>()).add(b.ref)); }
  /* 2026-11-27: the biggest group is 1 — no two rooms on the list share a layout, so each takes its number from its key (the 0, 1, 2… numbering inside a group has nothing to number at the moment) */
  const [top, size] = [...seen.entries()].sort((a, b) => b[1] - a[1])[0]; assert.equal(size, PIN.biggest.n); assert.equal(refs.get(top)!.size, 1); assert.equal(seen.size, all.length);
  assert.ok(size <= SERIAL_LISTED, '数得出来的楼排 0–223，再多就要撞上别的号段'); assert.equal(SERIAL_LISTED, 224); assert.equal(SERIAL_BASE, 256);
  /* 同一种摆法里没有两间是同一个号（手信店重搭以后自己一种摆法，不再和小店一起排号） */
  const shops = all.filter((b) => b.shape === shapeKey({ kind: 'shop' })); assert.ok(shops.some((b) => b.ref === 'shop') && !shops.some((b) => b.ref === 'shop/gift'), '手信店重搭以后不再和小店一起排号'); assert.equal(new Set(shops.map((b) => b.n)).size, shops.length);
  /* 重新造一份一样的“进去的那一间”，编号一样，拿到的图纸也是同一份 */
  for (const b of [all[0], all.find((x) => x.at === 'p.dongmen.port.0')!, all.find((x) => x.at === 'p.yantian.fishmkt.0')!, all.find((x) => x.cat === 'board')!, all.find((x) => x.cat === 'link')!, all.find((x) => x.cat === 'spot')!, all[all.length - 1]]) {
    const again: Inside = JSON.parse(JSON.stringify(b.v)); assert.notEqual(again, b.v); assert.equal(serialOf(again), b.n); assert.equal(roomPlan(again, serialOf(again)), roomPlan(b.v, serialOf(b.v)));
  }
  /* 大地图上的楼：256 + 格子号，一格一个号，一共 12,032 个，最大 12,287 */
  const tower = (x: number, z: number): Inside => ({ ...roomOfTower('Office Tower', x, z).room, id: `t:${Math.round(x)}:${Math.round(z)}`, title: '某公司', sub: '', from: 'map' });
  assert.equal(serialOf(tower(-330, -1230)), 256 + 17 * 128 + 41); assert.equal(serialOf(tower(-1320, -1644)), 256); assert.equal(serialOf(tower(1751, 611)), 12287);
  const cells = new Set<number>(); for (let cx = 0; cx < CELLS_X; cx++) for (let cz = 0; cz < CELLS_Z; cz++) { const [x, z] = cellXZ(cx, cz); cells.add(serialOf(tower(x, z))); }
  assert.equal(cells.size, 12032); assert.equal(Math.min(...cells), 256); assert.equal(Math.max(...cells), 256 + 12032 - 1);
  /* 买下的小楼：256 + 小楼编号。和地图上的楼号段一样，可地图上的楼永远不是“人家”这种屋子，所以同一种摆法里不会相撞 */
  assert.equal(serialOf(homeInside(300, true)), 556); assert.equal(serialOf(homeInside(0)), 256); assert.equal(serialOf(homeInside(699, true)), 955);
  for (const what of ['Office Tower', 'Apartment block', 'Factory', 'Street shop', '别的']) for (const [x, z] of [[0, 0], [120, -340], [-900, 200]]) assert.notEqual(roomOfTower(what, x, z).room.kind, 'home', what);
});

test('认不出来的楼：编号落在 224–255，开发的时候在控制台提醒一声（每栋只说一次）', () => {
  const warns: string[] = [], old = console.warn; console.warn = (...a: unknown[]) => { warns.push(a.join(' ')); };
  try {
    const odd: Inside = { kind: 'gym', id: 'p:cbd:x:3:20', title: '某处', sub: 'Financial District', from: 'street', place: 'x' };
    assert.equal(serialOf(odd), 224 + (hashKey('p:cbd:x:3:20') % 32)); assert.equal(serialOf(odd), serialOf({ ...odd })); assert.ok(serialOf(odd) >= 224 && serialOf(odd) < 256);
    const said = process.env.NODE_ENV === 'production' ? 0 : 1; assert.equal(warns.length, said, '同一栋只提醒一次'); if (said) assert.match(warns[0], /p:cbd:x:3:20/);
    /* 门牌是名单里的，屋子却不是那一间（开发工具里拿真的 id 配了别的屋子）：也当认不出来，不去占那一组的号 */
    const real = all.find((b) => b.at === 'p.yantian.fishmkt.0')!, swapped: Inside = { ...real.v, kind: 'gym', v: undefined };
    assert.equal(serialOf(swapped), 224 + (hashKey(real.v.id) % 32));
    for (const id of ['w:tech:dev', 'h:abc', 't:x:y', '', 'zzz']) { const n = serialOf({ kind: 'lobby', id, title: '', sub: '', from: 'map' }); assert.ok(n >= 224 && n < 256, `${JSON.stringify(id)} → ${n}`); }
  } finally { console.warn = old; }
});

test('只此一栋的楼按门牌拿编号：只看门牌、落在 0–223、和名单怎么排无关；不再个个都是 0 号', () => {
  /* 钉几处原数：算法一改，这些楼的装扮就换了样子，是有意的才改这里 */
  assert.deepEqual(['p.bay.fishing.0', 'p.airport.checkin.0', 'p.longhua.station.0', 'p.hqb.market.0', 'p.hqb.phones.0', 's.hqb.3', 's.hqb.4', 's.hqb.8', 's.hqb.10'].map(soleSerial), [167, 193, 170, 78, 23, 173, 4, 162, 108]);
  for (const at of ['', 'x', 'p.a.b.0', 's.dongmen.17', 't.41.17', '门牌'.repeat(40)]) { const n = soleSerial(at); assert.ok(Number.isInteger(n) && n >= 0 && n < SERIAL_LISTED, `${JSON.stringify(at)} → ${n}`); assert.equal(soleSerial(at), n, '同一个门牌每次一样'); }
  const size = new Map<string, number>(); for (const b of all) size.set(b.shape, (size.get(b.shape) || 0) + 1);
  const sole = all.filter((b) => size.get(b.shape) === 1); assert.ok(sole.length >= 40, '只此一栋的楼 ' + sole.length);
  for (const b of sole) { assert.equal(b.n, soleSerial(b.at), b.at); assert.equal(serialOf(b.v), b.n, b.at); assert.equal(serialOf(JSON.parse(JSON.stringify(b.v)) as Inside), b.n, b.at + '：重新造一份还是这个号'); }
  /* 原来只此一栋的全是 0 号（拨盘处处一样）：现在的号散开了 */
  assert.ok(sole.filter((b) => b.n === 0).length <= 2, '还是 0 号的'); assert.ok(new Set(sole.map((b) => b.n)).size >= sole.length * 0.6, `只此一栋的 ${sole.length} 栋只有 ${new Set(sole.map((b) => b.n)).size} 个不同的号`);
  /* 同一种摆法不止一栋的：照旧 0、1、2……，一个也不按门牌 */
  /* 2026-11-27: there is no such group left on the list (it was 400-odd rooms: the homes, the transit stations, the plain shops) */
  const many = all.filter((b) => (size.get(b.shape) || 0) > 1); assert.equal(many.length, 0); assert.equal(sole.length, all.length); assert.ok(many.every((b) => b.n < (size.get(b.shape) || 0)), '排号的楼编号不超过这一组的间数');
});

test('大地图的格子：24 米一格，128 × 94 格；隔开 24.4 米的两块地不会落进同一格', () => {
  assert.equal(CELL, 24); assert.equal(CELLS_X, 128); assert.equal(CELLS_Z, 94); assert.equal(CELLS_X * CELLS_Z, 12032);
  assert.deepEqual(towerCell(-330, -1230), [41, 17]); assert.deepEqual(towerCell(-1320, -1644), [0, 0]); assert.deepEqual(towerCell(-1296.01, -1620.01), [0, 0]); assert.deepEqual(towerCell(-1296, -1620), [1, 1]); assert.deepEqual(towerCell(1751.9, 611.9), [127, 93]);
  /* 地图上盖楼的范围（CityMap.tsx 的两套格子：34.5 米的在里面，27 米的最远到 x −1296.8…1728.8、z −1620.8…594.8，取整以后再多半米）都在格子里，用不着“收到边上” */
  assert.deepEqual(towerCell(-1297.3, -1621.3), [0, 0]); assert.deepEqual(towerCell(1729.3, 595.3), [127, 93]);
  /* 出了地图的收到最边上那一格：门牌里不能有负数 */
  assert.deepEqual(towerCell(-99999, -99999), [0, 0]); assert.deepEqual(towerCell(99999, 99999), [127, 93]); assert.equal(whereKey({ id: 't:-99999:99999' }), 't.0.93');
  for (let cx = 0; cx < CELLS_X; cx += 7) for (let cz = 0; cz < CELLS_Z; cz += 5) { const [x, z] = cellXZ(cx, cz); assert.deepEqual(towerCell(x, z), [cx, cz]); assert.deepEqual(towerCell(x - 11.9, z + 11.9), [cx, cz]); assert.equal(whereKey({ id: `t:${Math.round(x)}:${Math.round(z)}` }), `t.${cx}.${cz}`); }
  /* 两万对点，至少一个方向隔 24.4 米：格子一定不同 */
  let s = 20261127, pairs = 0; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 20000; i++) {
    const x = -1297 + rnd() * 2990, z = -1621 + rnd() * 2180, far = 24.4 + rnd() * 60, near = (rnd() - 0.5) * 80, alongX = rnd() < 0.5, x2 = x + (alongX ? far : near), z2 = z + (alongX ? near : far);
    if (x2 > 1729 || z2 > 595 || x2 < -1297 || z2 < -1621) continue;
    assert.notEqual(towerCell(x, z).join(), towerCell(x2, z2).join(), `(${x}, ${z}) 和 (${x2}, ${z2})`); pairs++;
  }
  assert.ok(pairs > 15000, '大多数点对都落在地图里、真的比过');
});

test('门口的位置：每个能从街上进的门都有，一个不多一个不少', () => {
  const onStreet = all.filter((b) => b.cat !== 'link' && b.cat !== 'work'), doors = Object.keys(LAYOUTS).flatMap((d) => doorsOf(d).map((x) => ({ d, ...x })));
  assert.equal(doors.length, onStreet.length); assert.deepEqual(doors.map((x) => x.at).sort(), onStreet.map((b) => b.at).sort());
  for (const x of doors) {
    const b = buildingAt(x.at)!, L = layout(x.d); assert.equal(b.district, x.d); assert.equal(x.bld, b.bld); assert.ok(Number.isFinite(x.x) && Number.isFinite(x.z));
    if (x.bld >= 0) { const bld = L.blds[x.bld]; assert.equal(x.h, bld.h); assert.equal(x.face, bld.face); assert.equal(x.z, bld.z + bld.face * (bld.d / 2)); assert.equal(x.x, bld.face ? bld.x + bld.w * 0.3 : bld.x); assert.equal(x.place, bld.place); }
    else { assert.deepEqual([x.x, x.z], L.placeAt?.[x.place || '']); assert.equal(x.face, 0); assert.equal(x.h, 0); assert.equal(x.place, b.v.place); }
  }
  /* 2026-11-27: the Port Lands fish market (was: the third seafood door): the door is on the front of the building, three tenths to the right; it is the only door on that street */
  const i = layout('yantian').blds.findIndex((b) => b.place === 'fishmkt'), bld = layout('yantian').blds[i], door = doorsOf('yantian').find((x) => x.at === 'p.yantian.fishmkt.0')!;
  assert.ok(bld.face === 1 || bld.face === -1); assert.deepEqual(door, { at: 'p.yantian.fishmkt.0', bld: i, place: 'fishmkt', x: bld.x + bld.w * 0.3, z: bld.z + bld.face * (bld.d / 2), face: bld.face, h: bld.h }); assert.deepEqual(doorsOf('yantian'), [door]);
  /* 2026-11-27: a kept landmark has one signpost, its own place — no metro signpost any more; a retired landmark has no doors at all */
  assert.deepEqual(doorsOf('chunsun').map((x) => [x.at, x.x, x.z]), [['p.chunsun.sp_chunsun.0', 6, -36.5]]); assert.deepEqual(doorsOf('pingan'), []); assert.deepEqual(doorsOf('guomao'), []);
  assert.deepEqual(doorsOf('airport').map((x) => x.at), ['p.airport.checkin.0'], 'Security, the Gate and Arrivals have no door on the street'); assert.deepEqual(doorsOf('nowhere'), []); assert.equal(doorsOf('yantian'), doorsOf('yantian'), '算过的记着');
});

test('名字牌第二行：街上的楼写片区和排号，地铁站写线路，地标只写片区名，地图上的楼写地块，买下的小楼写第几栋', () => {
  const at = (key: string) => { const b = buildingAt(key); assert.ok(b, key); return addressOf(b!.v); };
  /* 2026-11-27: the examples are doors that are still open. Scenery buildings and GO station entrances are not on the list any more; addressOf() itself still answers for them (hand-made rooms below) */
  assert.equal(addressOf(bldInside('dongmen', 17)!), 'St. Lawrence Market · No. 18'); assert.equal(at('p.yantian.fishmkt.0'), 'Port Lands · No. 2'); assert.equal(at('p.village.store.0'), 'Parkdale · No. 1'); assert.equal(buildingAt('p.village.eat.0'), undefined);
  assert.equal(addressOf({ kind: 'metro', id: 'p:dongmen:metro:7:32', title: '', sub: '', from: 'street', place: 'metro' }), 'Lakeshore West · King'); assert.equal(buildingAt('p.hk.chaa.0'), undefined); /* 车站、口岸、机场的大厅只写片区名；人才市场照旧排号 */ assert.equal(at('p.airport.checkin.0'), 'Pearson Airport'); assert.equal(at('p.airport.arrivals.0'), 'Pearson Airport'); assert.equal(addressOf(bldInside('airport', 5)!), 'Pearson Airport'); assert.equal(at('p.cbd.civic.0'), 'Financial District'); assert.equal(at('p.dongmen.port.0'), 'St. Lawrence Market'); assert.equal(at('p.longhua.sanhe.0'), 'North York · No. 1');
  assert.equal(at('p.chunsun.sp_chunsun.0'), 'CN Tower'); assert.equal(at('p.hospital.clinic.0'), 'Sunnybrook Hospital'); assert.equal(at('p.szu.trip_szu.0'), 'University of Toronto'); assert.equal(at('p.bay.fishing.0'), 'Harbourfront');
  assert.equal(addressOf({ kind: 'lobby', id: 'p:pingan:trip_pingan:0:1', title: '', sub: 'somewhere', from: 'map' }), 'somewhere', 'a retired landmark is not a district any more: what is there is written, no address is made up');
  assert.equal(addressOf({ kind: 'office', id: 't:-330:-1230', title: 'Gulfstream Tech', sub: '', from: 'map' }), 'Lot 41-17'); assert.equal(addressOf(homeInside(300, true)), 'Building 301'); assert.equal(addressOf(homeInside(0)), 'Building 1');
  /* 认不出来的：有什么写什么，不编地址 */
  assert.equal(addressOf({ kind: 'lobby', id: 'w:tech:dev', title: '', sub: 'Liberty Village', from: 'street' }), 'Liberty Village'); assert.equal(addressOf({ kind: 'lobby', id: 'zzz', title: '', sub: '', from: 'map' }), ''); assert.equal(addressOf({ kind: 'gym', id: 'p:nowhere:x:0:1', title: '', sub: '某处', from: 'street' }), '某处');
  /* id 里的“第几栋”对不上这家店的，不写排号 */
  assert.equal(addressOf({ kind: 'eatery', v: 'seafood', id: 'p:yantian:seafood:0:9', title: '', sub: '', from: 'street' }), 'Port Lands');
  /* 名单里每一间都有地址；街上的楼，同一条街里排号不重复 */
  const seen = new Set<string>();
  for (const b of all) { const a = addressOf(b.v); assert.ok(a.length >= 3 && a.length <= 36, `${b.at}:${a}`); assert.ok(!/undefined|NaN|null/.test(a), a); if (b.bld >= 0 && !numbered(b.v)) assert.equal(a, districtName(b.district), b.at + ' 是大厅，地址只写片区名'); if (b.bld >= 0 && b.v.kind !== 'metro' && numbered(b.v)) { assert.equal(a, `${districtName(b.district)} · No. ${b.bld + 1}`); assert.ok(!seen.has(a), a); seen.add(a); } }
});
