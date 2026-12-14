// 大地图上的楼：一块地一栋楼、一栋楼一个门牌；进去是哪间屋子跟着公司的名字和格子走；不在地块上的方块不算楼。
// 地图上到底有哪些地块只有浏览器里才列得出来（CityMap.tsx 里盖的），所以这里证的是算术：照着它盖楼的两套格子把每个位置都盖满，也没有两块地落进同一格。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CELLS_X, CELLS_Z, SERIAL_BASE, refKey, serialOf, towerCell, whereKey } from './buildings';
import type { Inside } from './households';
import { MAP_K } from './spread';
import { LOT_NEAR, TOWER_SHOPS, TOWER_WORKS, lotCell, lotIndex, lotKey, lotOf, lotTops, officeOf, sameCell, towerRoom, type LotXZ } from './towers';
import { roomPlan } from './venueRooms';
import { ROOM_REFS, companyAt, roomOfTower } from './venues';

const WHATS = ['Office Tower', 'Apartment block', 'Factory', 'Street shop'];
const seeded = (seed: number) => { let s = seed; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; };
/** CityMap.tsx 点一栋楼的时候造的那一间（id 写的是地块中心取整） */
const inside = (what: string, x: number, z: number): Inside => { const tw = towerRoom(what, x, z); return { ...tw.room, id: `t:${Math.round(x)}:${Math.round(z)}`, title: tw.title, sub: tw.sub, from: 'map' }; };

test('点中的方块离地块中心 2 米以内才算这块地上的楼；别的方块不算楼', () => {
  const lots: [number, number][] = [[-330.4, -1230.2], [-295.9, -1230.2], [100, 200]];
  assert.equal(LOT_NEAR, 2);
  assert.equal(lotOf(lots, -330.4, -1230.2), lots[0], '楼的主体正好在地块中心'); assert.equal(lotOf(lots, -331.5, -1229), lots[0], '偏一米多也算'); assert.equal(lotOf(lots, 100, 198), lots[2], '正好 2 米');
  assert.equal(lotOf(lots, 100, 197.9), null, '2 米开外不算'); assert.equal(lotOf(lots, -327.4, -1232.2), null, '屋顶上偏着放的水箱（偏 3 米、2 米）不算');
  assert.equal(lotOf(lots, -313, -1230), null, '两块地中间的小路'); assert.equal(lotOf(lots, 0, 0), null, '不在地块上的方块（雕像、牌坊柱、城墙）'); assert.equal(lotOf([], 0, 0), null); assert.equal(lotOf(lots, NaN, 0), null);
  /* 带着楼顶高度的地块也能用，拿回来的就是表里的那一项 */
  const tall = [[100, 200, 43] as const, [160, 200, 8] as const]; assert.equal(lotOf(tall, 161, 201), tall[1]);
});

test('地块的门牌：和进屋以后从 id 算出来的是同一个，编号是 256 + 格子号', () => {
  assert.deepEqual(lotCell(-330, -1230), [41, 17]); assert.equal(lotKey(-330, -1230), 't.41.17'); assert.equal(lotKey(-330.4, -1230.4), 't.41.17'); assert.equal(lotKey(-1320, -1644), 't.0.0'); assert.equal(lotKey(1751, 611), 't.127.93');
  /* id 里是取整以后的数，所以格子也按取整以后的算：-1296.4 取整是 -1296，落在第 1 格，不是第 0 格 */
  assert.deepEqual(towerCell(-1296.4, -1620.4), [0, 0]); assert.deepEqual(lotCell(-1296.4, -1620.4), [1, 1]); assert.equal(whereKey({ id: `t:${Math.round(-1296.4)}:${Math.round(-1620.4)}` }), 't.1.1');
  const rnd = seeded(20261127);
  for (let i = 0; i < 4000; i++) {
    const x = -1297 + rnd() * 3026, z = -1621 + rnd() * 2216, what = WHATS[i % 4], v = inside(what, x, z), [cx, cz] = lotCell(x, z);
    assert.equal(whereKey(v), lotKey(x, z), v.id); assert.equal(serialOf(v), SERIAL_BASE + cz * CELLS_X + cx); assert.ok(cx >= 0 && cx < CELLS_X && cz >= 0 && cz < CELLS_Z);
    assert.ok(cz * CELLS_X + cx < 12032, '格子号都在 12,032 以内');
  }
});

test('两块地至少在一个方向上隔 25.4 米（取整以后 24.4 米）：格子一定不同', () => {
  const rnd = seeded(77123); let pairs = 0;
  for (let i = 0; i < 40000; i++) {
    const x = -1297 + rnd() * 3026, z = -1621 + rnd() * 2216, far = 25.4 + rnd() * 60, near = (rnd() - 0.5) * 90, alongX = rnd() < 0.5, x2 = x + (alongX ? far : near), z2 = z + (alongX ? near : far);
    if (x2 > 1729 || z2 > 595 || x2 < -1297 || z2 < -1621) continue;
    assert.notEqual(lotKey(x, z), lotKey(x2, z2), `(${x}, ${z}) 和 (${x2}, ${z2})`); assert.deepEqual(sameCell([[x, z], [x2, z2]]), []); pairs++;
  }
  assert.ok(pairs > 30000, `真的比过的点对：${pairs}`);
  /* 查得出撞在一起的：先占的排前面 */
  assert.deepEqual(sameCell([[0, 0], [100, 0], [3, 4], [101, 2], [5, 5]]), [[0, 2], [1, 3], [0, 4]]); assert.deepEqual(sameCell([]), []); assert.deepEqual(sameCell([[7, 7]]), []);
});

test('照着 CityMap 盖楼的两套格子把每个位置都盖满：没有两块地是同一个门牌，也没有一块出了格子', () => {
  assert.equal(MAP_K, 1.5, '地图再放大的话，下面的间距和 buildings.ts 的格子都要重算');
  for (const seed of [20251125, 77123, 5, 314159]) {
    const rnd = seeded(seed), a: LotXZ[] = [], b: LotXZ[] = [];
    /* 第一套（填充楼）：23 米的格子、抖动 ±2.5 米，再整个放大 1.5 倍 */
    for (let gx = -598; gx <= 598; gx += 23) for (let gz = -328; gz <= 136; gz += 23) a.push([(gx + (rnd() - 0.5) * 5) * MAP_K, (gz + (rnd() - 0.5) * 5) * MAP_K]);
    /* 第二套（普通的楼）：27 米的格子、抖动 ±0.8 米；离第一套的地两个方向都不到 26.5 米的不盖（CityMap.tsx 里 12.5 + 11 + 3 的那一句） */
    const near = new Map<string, LotXZ[]>(), bin = (x: number, z: number) => Math.floor(x / 60) + ',' + Math.floor(z / 60);
    for (const l of a) { const k = bin(l[0], l[1]); near.set(k, [...(near.get(k) || []), l]); }
    const taken = (x: number, z: number) => { for (const dx of [-60, 0, 60]) for (const dz of [-60, 0, 60]) for (const [lx, lz] of near.get(bin(x + dx, z + dz)) || []) if (Math.abs(lx - x) < 26.5 && Math.abs(lz - z) < 26.5) return true; return false; };
    for (let gx = -48; gx <= 64; gx++) for (let gz = -60; gz <= 22; gz++) { const x = gx * 27 + (rnd() - 0.5) * 1.6, z = gz * 27 + (rnd() - 0.5) * 1.6; if (!taken(x, z)) b.push([x, z]); }
    const all = [...a, ...b]; assert.equal(a.length, 53 * 21); assert.ok(b.length > 7000, `第二套盖了 ${b.length} 块`);
    assert.deepEqual(sameCell(all), [], `种子 ${seed}`); assert.equal(new Set(all.map(([x, z]) => lotKey(x, z))).size, all.length);
    /* 都在格子里面，用不着“收到最边上那一格”（收边会让两块地撞在一起） */
    for (const [x, z] of all) { const rx = Math.round(x), rz = Math.round(z); assert.ok(rx >= -1320 && rx < -1320 + 24 * CELLS_X && rz >= -1644 && rz < -1644 + 24 * CELLS_Z, `(${x}, ${z})`); }
  }
});

test('写字楼：公司名照旧，屋子跟着公司的行当走，名字和屋子对得上', () => {
  const want: Record<string, string> = {
    'Gulfstream Tech': 'office/tech', 'Polaris Microelectronics': 'office/tech', 'Ferry Docks Software': 'office/tech', 'Lotus Data': 'office/tech', 'Goose Robotics': 'office/tech', 'Galaxy Interactive': 'office/tech', 'York Sensors': 'office/tech', 'Port Credit Networks': 'office/tech',
    'Sycamore Capital': 'office/finance', 'Mimico Fund': 'office/finance', 'Great Lakes Supply Chain': 'office/trade', 'Humber Bay Cross-Border': 'office/trade', 'Minghua Shipping': 'office/trade', 'Pacific Electronics Trading': 'office/trade', 'Danforth Logistics': 'office/trade', 'Lychee Live': 'office/ecom',
    'Pickering Smart Manufacturing': 'office', 'Bayview Biotech': 'workshop/lab', 'Deep Blue Energy': 'office', 'East York Jewellery Group': 'office', 'Don Valley Architecture': 'studio/design', 'Kleinburg Precision': 'office', 'Dixie Tooling': 'office', 'Oshawa Battery': 'office',
  };
  const seen = new Map<string, string>();
  for (let x = -1290; x < 1720; x += 13) for (let z = -1610; z < 590; z += 17) {
    const tw = towerRoom('Office Tower', x, z); seen.set(tw.title, refKey(tw.room));
    assert.equal(tw.title, companyAt(x, z)); assert.equal(tw.title, roomOfTower('Office Tower', x, z).title, '还是原来那家公司'); assert.deepEqual(tw.room, officeOf(tw.title)); assert.equal(tw.sub, 'A company in the office tower · come take a look');
  }
  assert.deepEqual(Object.fromEntries([...seen].sort()), Object.fromEntries(Object.entries(want).sort()), '24 家公司各进哪种办公室');
  assert.deepEqual([...new Set(seen.values())].sort(), ['office', 'office/ecom', 'office/finance', 'office/tech', 'office/trade', 'studio/design', 'workshop/lab'], '五种办公室都用上了，做设计的进设计工作室、做生物的进实验室');
  /* 认的是名字里的字：“华强电子贸易”有“电子”没有“微电子”，是做贸易的；看不出行当的是普通办公室 */
  assert.deepEqual(officeOf('Acme Microelectronics'), { kind: 'office', v: 'tech' }); assert.deepEqual(officeOf('Acme Electronics'), { kind: 'office' }); assert.deepEqual(officeOf(''), { kind: 'office' }); assert.deepEqual(officeOf('Tech Trading'), { kind: 'office', v: 'tech' }, '两样都沾的按先写的那条算');
});

test('街边小店轮着是六种店，厂房轮着是两种厂，居民楼是大堂；标题和小字的原话', () => {
  assert.deepEqual(TOWER_SHOPS.map(([title, room, sub]) => [title, refKey(room), sub]), [
    ['Corner Store', 'shop', 'Buy a bottle of water and chat with the owner'], ['Fruit Shop', 'shop/fruit', 'Pick out some fruit and chat with the owner'], ['Pharmacy', 'shop/pharmacy', 'The everyday medicines are behind the counter. Ask the clerk for what you need'],
    ['Clothing Store', 'shop/clothes', 'Come in, look at the clothes and chat with the owner'], ['Souvenir Shop', 'shop/gift', 'Pick out a souvenir and chat with the owner'], ['Hardware Store', 'shop/hardware', 'Screws, light bulbs, power bars: ask the owner for what you need'],
  ]);
  assert.deepEqual(TOWER_WORKS.map(([title, room, sub]) => [title, refKey(room), sub]), [['Electronics Factory', 'factory', 'Machines are humming on the shop floor'], ['Auto Parts Plant', 'factory/parts', 'The stamping press comes down again and again, and parts come out by the bin']]);
  /* 按格子轮：往东走一格换一种，六格一轮；往南走一格跳两种 */
  const at = (cx: number, cz: number): [number, number] => [-1320 + cx * 24 + 12, -1644 + cz * 24 + 12];
  for (let cz = 0; cz < 12; cz++) for (let cx = 0; cx < 24; cx++) {
    const shop = towerRoom('Street shop', ...at(cx, cz)), works = towerRoom('Factory', ...at(cx, cz)), [title, room, sub] = TOWER_SHOPS[(cx + cz * 2) % 6], [wTitle, wRoom, wSub] = TOWER_WORKS[(cx + cz) % 2];
    assert.deepEqual(shop, { room, title, sub }); assert.deepEqual(works, { room: wRoom, title: wTitle, sub: wSub });
    assert.notEqual(towerRoom('Street shop', ...at(cx + 1, cz)).title, title, '隔壁一格不是同一种店'); assert.notEqual(towerRoom('Street shop', ...at(cx, cz + 1)).title, title); assert.notEqual(towerRoom('Factory', ...at(cx + 1, cz)).title, wTitle);
  }
  assert.deepEqual(towerRoom('Street shop', -330, -1230), { room: { kind: 'shop', v: 'clothes' }, title: 'Clothing Store', sub: 'Come in, look at the clothes and chat with the owner' }, '地块 41-17：(41 + 17 × 2) % 6 = 3，从 0 数第 3 种是服装店');
  assert.equal(towerRoom('Street shop', -1320 + 5 * 24 + 12, -1644 + 12).title, 'Hardware Store', '地块 5-0：(5 + 0) % 6 = 5，最后一种是五金店');
  assert.deepEqual(towerRoom('Factory', -330, -1230), { room: { kind: 'factory' }, title: 'Electronics Factory', sub: 'Machines are humming on the shop floor' });
  assert.deepEqual(towerRoom('Apartment block', -330, -1230), { room: { kind: 'lobby', v: 'home' }, title: 'Apartment block', sub: 'Come in, rest your feet and chat with the people inside' }); assert.deepEqual(towerRoom('别的', 0, 0).room, { kind: 'lobby' });
});

test('地图上的楼一共用得到 17 间屋子，都是搭得出来的；永远不给“人家”；同一栋楼怎么点都是同一间', () => {
  const used = new Set<string>(), known = new Set(ROOM_REFS.map(refKey)), rnd = seeded(9);
  for (let i = 0; i < 6000; i++) {
    const x = -1297 + rnd() * 3026, z = -1621 + rnd() * 2216, what = [...WHATS, '别的'][i % 5], tw = towerRoom(what, x, z);
    used.add(refKey(tw.room)); assert.notEqual(tw.room.kind, 'home', what); assert.ok(tw.title.length >= 2 && tw.sub.length >= 4);
    /* 地块中心取不取整、再问一次，都是同一间：屋子、名字、门牌只看这块地 */
    assert.deepEqual(towerRoom(what, x, z), tw); if (what !== 'Office Tower') assert.deepEqual(towerRoom(what, Math.round(x), Math.round(z)), tw);
    assert.equal(towerRoom(what, Math.round(x), Math.round(z)).title, tw.title, '公司名认的也是取整以后的位置');
  }
  assert.deepEqual([...used].sort(), ['factory', 'factory/parts', 'lobby', 'lobby/home', 'office', 'office/ecom', 'office/finance', 'office/tech', 'office/trade', 'shop', 'shop/clothes', 'shop/fruit', 'shop/gift', 'shop/hardware', 'shop/pharmacy', 'studio/design', 'workshop/lab']);
  for (const k of used) assert.ok(known.has(k), `${k} 是 venues.ts 里有的屋子（venues.test.ts 逐间查过）`);
  for (const [, room] of [...TOWER_SHOPS, ...TOWER_WORKS]) assert.ok(roomPlan(room, 0).items.length > 3, refKey(room));
});

test('楼顶多高：量的是摆在地块中心的方块，偏着放的、贴地的影子、底图上的路不算', () => {
  const lots: LotXZ[] = [[100, 200], [160, 200], [220, 200], [-1296.4, 50]];
  const tops = lotTops(lots, {
    box: [{ p: [100, 1.2, 200], s: [25, 0.4, 25] }, { p: [100, 45.2, 200], s: [5, 2.4, 5] }, { p: [103.3, 60, 200.3], s: [1.6, 1, 1.6] }, { p: [160, 1.2, 200], s: [25, 0.4, 25] }, { p: [160, 4.5, 200], s: [9, 7, 9] }, { p: [-1297.9, 9, 50], s: [2, 2, 2] }],
    g2: [{ p: [100, 22, 200], s: [11, 42, 11] }], roof: [{ p: [160, 10, 200], s: [7.5, 4, 7.5] }],
    shadow: [{ p: [100, 500, 200], s: [20, 1, 20] }], 'base:box': [{ p: [220, 300, 200], s: [30, 1, 30] }], none: undefined,
  });
  /* 楼顶是加出来的小数（45.2 + 2.4 / 2 在电脑里是 46.400000000000006），按厘米比 */
  assert.deepEqual(tops.map(([x, z, top]) => [x, z, Math.round(top * 100) / 100]), [[100, 200, 46.4], [160, 200, 12], [220, 200, 0], [-1296.4, 50, 10]]);
  /* 最后那块地的中心取整以后在第 1 格，那个方块偏了 1.5 米、落在第 0 格里：照样量得到 */
  assert.notEqual(lotKey(-1296.4, 50), lotKey(-1297.9, 50)); assert.deepEqual(lotTops([], { box: [{ p: [0, 5, 0], s: [1, 1, 1] }] }), []);
  /* 门牌 → 地块：小牌靠它从服务器报回来的门牌找回楼的位置和高度 */
  const index = lotIndex(tops); assert.equal(index.size, 4); assert.equal(index.get(lotKey(100, 200)), tops[0]); assert.equal(index.get('t.59.76'), tops[0]); assert.equal(index.get('t.0.0'), undefined);
});

test('CityMap.tsx 点楼进屋走的是地块：不在地块上的不进，屋子和 id 都按地块中心算', () => {
  const src = readFileSync(join(import.meta.dirname, 'CityMap.tsx'), 'utf8');
  assert.ok(src.includes('const lot = lotOf(lotsAt, x, z); if (!lot) return;')); assert.ok(src.includes('const tw = towerRoom(what, lot[0], lot[1]);'));
  assert.ok(src.includes('id: `t:${Math.round(lot[0])}:${Math.round(lot[1])}`')); assert.ok(src.includes('const clash = sameCell(lotsAt);'), '开发模式下拿真的地块再查一遍');
  assert.ok(!src.includes('roomOfTower'), '地图不再直接用 venues.ts 的 roomOfTower'); assert.ok(!src.includes('\r'), 'CityMap.tsx 是 LF');
});
