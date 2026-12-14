// 只此一栋的屋子不左右对调、车站一类的大厅地址不写「第 N 家」（spec-polish 三·1、三·2，PL1）。
// 为什么要钉：装扮的拨盘里 0 号一定是“对调”（(0 × 7919 + 101) mod CAP = 101，单数），而只此一栋的摆法那一栋原来一定是 0 号——
// 钓台的亨伯湾拱桥、机场的几个大厅、照真地方搭的地标屋就这样全被画反了。只此一栋的用不着靠对调和别人区分，所以不对调（现在它们按门牌拿号，也照样不对调）。
// 名单（allBuildings）是现取的：对房间的几批还在往里添屋子，这里不钉“一共几栋”“只此一栋的有几栋”，只钉规矩和几处点了名的地方。
// 最后两组等总装的人接上那几行（roomDress.ts 的 dressOf、buildings.ts 的 addressOf）才跑，没接时跳过。
// 第五组（DS，2026-11-27 下午）：只此一栋的楼不再都是 0 号，按门牌拿号（buildings.ts 的 soleSerial），装扮和副标题各说各的。
// 单独跑：npx tsx --test app/soleRooms.test.ts（要搭整张名单和每间屋子的几份装扮，十几秒）
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { addressOf, allBuildings, buildingAt, numbered, refKey, shapeTotal, soleSerial, type Building } from './buildings';
import { DISTRICTS, type DistrictId } from './data';
import { homeInside, type Inside } from './households';
import { faults, fingerprint, itemFoot } from './roomChecks';
import { dialsOf, dressOf, dressPlan, mirrorPlan, roomLine } from './roomDress';
import type { Item } from './venueRooms';
import { ROOM_REFS } from './venues';

const listed = (at: string): Building => { const b = buildingAt(at); if (!b) throw new Error('名单上没有这栋楼：' + at); return b; };
const districtName = (d: string): string => DISTRICTS[d as DistrictId].name;
const midX = (it: Item): number => { const f = itemFoot(it); return (f[0] + f[2]) / 2; };
/** 规格点了名的四间只此一栋：钓台、出发大厅、到达大厅、登机口 */
const SOLE = ['p.bay.fishing.0', 'p.airport.checkin.0', 'p.airport.arrivals.0', 'p.airport.gate.0'];
/** 不论“家”的十间屋子（buildings.ts 的 NOT_SHOP 原样抄一份：改那张单子要连这里一起改，才知道是有意的） */
const NOT_SHOP = ['hall', 'hall/airport', 'hall/arrivals', 'hall/security', 'hall/gate', 'hall/station', 'hall/border', 'hall/bus', 'hall/minitrain', 'hall/luohu'];
/** 看画面二点了名、读着怪的九间大厅（spec-polish 二·B） */
/* Sixty places (2026-11-27): only four of the nine halls can still be entered (the sign-only airport hall, Finch Station, the Pickering shuttle, the Unionville mini train and the Buffalo border hall are scenery or gone); their room kinds are still pinned through NOT_SHOP above. */
const HALLS = ['p.airport.checkin.0', 'p.airport.arrivals.0', 'p.dongmen.port.0', 'p.cbd.civic.0'];
/** 人才市场、日结、职业介绍：是一家家开的（今天是 hall/jobs，对房间第三批接上以后日结、职业介绍是 hall/labor），照旧排号 */
/* Sixty places: the two sign-only labour offices on North York (s.longhua.8 / s.longhua.9) can no longer be entered; hall/labor is still checked by kind in test 2. */
const SHOPS = ['p.longhua.sanhe.0'];

/* 接线了没有：认的是总装的人换上去的那一句，不认注释 */
const src = (f: string): string => readFileSync(join(import.meta.dirname, f), 'utf8');
const dressWired = src('roomDress.ts').includes('shapeTotal(v) === 1'), addrWired = src('buildings.ts').includes('onStreet && numbered(v)');

// ── 一、shapeTotal ──
test('shapeTotal：名单里每一栋都等于它那一种摆法的栋数；点了名的四间是 1；名单以外的是 0；一声不提醒', () => {
  const keep = console.warn; let warned = 0; console.warn = () => { warned++; };
  try {
    const all = allBuildings(), group = new Map<string, number>(); for (const b of all) group.set(b.shape, (group.get(b.shape) || 0) + 1);
    let sole = 0;
    for (const b of all) { const n = shapeTotal(b.v); assert.equal(n, group.get(b.shape), `${b.at}(${b.ref})`); if (n === 1) { sole++; assert.equal(b.n, soleSerial(b.at), b.at + '：只此一栋的那一栋按门牌拿号'); } }
    assert.ok(sole >= 40, `只此一栋的楼 ${sole} 栋（规格写的时候 56 栋，对房间接得越多越多）`);
    for (const at of SOLE) assert.equal(shapeTotal(listed(at).v), 1, at + ' 只此一栋');
    /* 同一种摆法不止一栋的：圣劳伦斯市场上只挂招牌的楼里有，地铁站是最大的一组 */
    /* Sixty places (2026-11-27): sign-only buildings and metro signposts are no longer on the list, and every place that can be entered opens a different scene, so every listed building is the only one of its shape. */
    assert.equal(sole, all.length, `every listed building is one of a kind: ${sole} / ${all.length}`);
    assert.ok(!all.some((b) => b.cat === 'sign' || b.cat === 'plain'), 'no sign-only or plain buildings on the list');
    /* 名单以外的：大地图上的楼、买下的小楼、开发工具里随手编的 id、门牌是名单里的但屋子不是那一间、写法认不出来的 */
    assert.equal(shapeTotal({ kind: 'office', id: 't:-336:-1236', title: 'Gulfstream Tech', sub: 'A company in the office tower · come take a look', from: 'map' }), 0);
    assert.equal(shapeTotal(homeInside(300, true)), 0); assert.equal(shapeTotal(homeInside(0)), 0);
    assert.equal(shapeTotal({ kind: 'shop', id: 'x:随手编的', title: '试', sub: '随便看看', from: 'street' }), 0);
    const fish = listed('p.bay.fishing.0'); assert.equal(shapeTotal({ ...fish.v, kind: 'gym', v: undefined }), 0, '门牌对上了、屋子不是那一间：不算');
    for (const id of ['', 'zzz', 'h:abc', 't:x:y', 's:dongmen:', 'p:nowhere:x:0:1', 's:dongmen:999:25']) assert.equal(shapeTotal({ kind: 'lobby', id, title: '', sub: '', from: 'map' }), 0, JSON.stringify(id));
    /* id 里的“第几栋”对不上的（只能从别的屋里走进去的安检口）：门牌照旧认成第 0 个门，栋数和名单里那一栋一样 */
    const sec = listed('p.airport.security.0'); assert.equal(shapeTotal({ ...sec.v, id: 'p:airport:security:8:10' }), shapeTotal(sec.v));
    /* 问两次一样（记着的） */
    for (const b of all.slice(0, 40)) assert.equal(shapeTotal({ ...b.v }), shapeTotal(b.v));
  } finally { console.warn = keep; }
  assert.equal(warned, 0, 'shapeTotal 不提醒（提醒是 serialOf 的事）');
});

// ── 二、numbered ──
test('numbered：只有车站、口岸、机场的几间大厅、行政服务大厅不论“家”；人才市场、职业介绍所、证券营业部、博物馆照旧排号', () => {
  const names = new Set(ROOM_REFS.map(refKey));
  for (const k of NOT_SHOP) { assert.ok(names.has(k), k + ' 要是一间真有的屋子（名单上写错了字就白写）'); const [kind, v] = k.split('/'); assert.equal(numbered({ kind: kind as Inside['kind'], v }), false, k); }
  for (const b of allBuildings()) assert.equal(numbered(b.v), !NOT_SHOP.includes(b.ref), `${b.at}(${b.ref})`);
  for (const at of HALLS) assert.equal(numbered(listed(at).v), false, at + ' 是大厅');
  for (const at of SHOPS) assert.equal(numbered(listed(at).v), true, at + ' 是一家家开的');
  assert.equal(numbered({ kind: 'hall', v: 'stocks' }), true, 'Securities Branch'); assert.equal(numbered({ kind: 'hall', v: 'labor' }), true, '职业介绍所'); assert.equal(numbered({ kind: 'hall', v: 'jobs' }), true, '人才市场');
  assert.equal(numbered({ kind: 'museum' }), true); assert.equal(numbered({ kind: 'shop' }), true); assert.equal(numbered({ kind: 'metro' }), true, '地铁站的地址本来就另写线路，不归这里');
  assert.equal(numbered({ kind: 'hall' }), false, '行政服务大厅'); assert.equal(numbered({ kind: 'hall', v: 'border' }), false, 'Border crossing'); assert.equal(numbered({ kind: 'hall', v: '' }), false, '空的变体就是没有变体');
});

// ── 三、dressPlan 的 still ──
test('dressPlan 带 still：不对调、门在右墙、整间守规矩；别的拨盘一样不动，对调回去就是不带 still 的那一份；不传和传 false 一字不差', () => {
  let flipped = 0, kept = 0;
  for (const r of ROOM_REFS) for (const n of [0, 1, 2, 3, 5, 8]) {
    const nm = `${refKey(r)} 第 ${n} 号`, s = dressPlan(r, n, undefined, true), p = dressPlan(r, n), f = dressPlan(r, n, undefined, false);
    assert.equal(s.flip, false, nm); assert.equal(f.flip, p.flip, nm); assert.equal(p.flip, dialsOf(r, n).flip, nm);
    assert.equal(s.code, p.code); assert.equal(s.note, p.note, nm + '：那句话不变'); assert.equal(s.wall, p.wall); assert.equal(s.floor, p.floor); assert.equal(s.items.length, p.items.length);
    if (s.walls === 'all') { const door = s.items.find((it) => it.n === 'door'); assert.ok(door, nm + ' 的门'); assert.equal(Math.sign(midX(door)), 1, nm + '：不对调，门在右墙'); }
    assert.deepEqual(faults(s, { doorLeft: false }), [], nm);
    assert.equal(fingerprint(f), fingerprint(p), nm + '：传 false 和不传一样');
    if (p.flip) { flipped++; assert.equal(fingerprint(mirrorPlan(s)), fingerprint(p), nm + '：对调是最后一步，把不对调的那一份对调回去就是原来那一份'); assert.notEqual(fingerprint(s), fingerprint(p)); }
    else { kept++; assert.equal(fingerprint(s), fingerprint(p), nm + '：本来就不对调的，带不带 still 都一样'); }
  }
  /* 0 号一定对调（这一整类毛病的根），两种情形都真的走过 */
  for (const r of ROOM_REFS) assert.equal(dialsOf(r, 0).flip, true, refKey(r) + ' 的 0 号');
  assert.ok(flipped > 0 && kept > 0, `对调的 ${flipped} 份、本来不对调的 ${kept} 份`);
});

// ── 四、接上以后 ──
test('接上以后：只此一栋的不对调（门在右墙），别的照拨盘；钓台的大桥、渔具摊在右手边，鱼讯牌在左手边', { skip: dressWired ? false : '还没接线：roomDress.ts 的 dressOf 还没传 still' }, () => {
  let sole = 0, flips = 0, many = 0;
  for (const b of allBuildings()) {
    const d = dressOf(b.v), one = shapeTotal(b.v) === 1, nm = `${b.at}(${b.ref})`;
    assert.equal(d.flip, dialsOf(b.v, b.n).flip && !one, nm); assert.equal(d.code, b.n, nm);
    if (one) { sole++; assert.equal(d.flip, false, nm + ' 只此一栋'); if (d.walls === 'all') { const door = d.items.find((it) => it.n === 'door'); assert.ok(door, nm); assert.equal(Math.sign(midX(door)), 1, nm + '：门在右墙'); } }
    else { many++; if (d.flip) flips++; }
  }
  assert.ok(sole >= 40, '只此一栋的 ' + sole);
  /* Sixty places (2026-11-27): no shape is shared by two listed buildings any more, so nothing on the list is mirrored ("about half of the shared ones are mirrored" has nothing left to count; the dial itself is still pinned in test 3). */
  assert.equal(many, 0, `同一种摆法不止一栋的楼：${many} 栋`); assert.equal(flips, 0);
  /* 钓台照 venueRooms.ts 的 pierDeck 摆：面朝海的时候西边在右手，大桥画在右边；渔具摊在右前、鱼讯牌在左前 */
  const pier = dressOf(listed('p.bay.fishing.0').v), named = (n: string) => pier.items.filter((it) => it.n === n);
  assert.equal(pier.flip, false);
  for (const n of ['bridge tower', 'bridge deck', 'tackle stand']) { const got = named(n); assert.ok(got.length >= 1, '钓台里要有' + n); for (const it of got) assert.ok(midX(it) > 0, `${n} 在右手边：x = ${midX(it)}`); }
  const board = named('fishing report board'); assert.equal(board.length, 1); assert.ok(midX(board[0]) < 0, '鱼讯牌在左手边');
});

// ── 五、只此一栋的楼各说各的（领队看画面三：只此一栋的全是 0 号，103 栋里 53 栋的副标题是同一句） ──
test('只此一栋的楼按门牌拿编号：装扮和副标题不再都一样——最多的一句不超过 5%（至少容 4 栋），句子的种数过半；太古广场六间六句；机场、博物馆、图书馆里互相走得到的几间各说各的', () => {
  const sole = allBuildings().filter((b) => shapeTotal(b.v) === 1), by = new Map<string, string[]>();
  for (const b of sole) { const d = dressOf(b.v); assert.equal(d.code, soleSerial(b.at), b.at); assert.equal(d.flip, false, b.at); by.set(d.note, [...(by.get(d.note) || []), b.at]); }
  const [topNote, topList] = [...by].sort((a, b) => b[1].length - a[1].length)[0], cap = Math.max(4, Math.ceil(sole.length * 0.05));
  assert.ok(topList.length <= cap, `"${topNote}」有 ${topList.length} 栋（上限 ${cap}):${topList.join('、')}`);
  assert.ok(by.size >= sole.length / 2, `只此一栋的 ${sole.length} 栋只有 ${by.size} 句`);
  /* 原来扎堆的三句（25、16、7 栋），现在也不过上限 */
  for (const old of ['a newspaper rack by the wall, pothos trailing from a plant stand', 'a water cooler by the wall, pothos trailing from a plant stand', 'a big potted areca palm, a row of recycling bins']) assert.ok((by.get(old)?.length || 0) <= cap, `"${old}」还有 ${by.get(old)?.length} 栋`);
  /* 太古广场六栋档口楼：各有招牌件，六句不同 */
  /* Sixty places (2026-11-27): Pacific Mall keeps two stall doors (market, phones) out of the six. */
  const hqb = sole.filter((b) => b.district === 'hqb' && b.v.kind === 'market'); assert.equal(hqb.length, 2, '太古广场两栋档口楼都是只此一栋');
  assert.equal(new Set(hqb.map((b) => dressOf(b.v).note)).size, 2, hqb.map((b) => `${b.v.title}:${dressOf(b.v).note}`).join(' / '));
  /* 从一间走得到另一间（这栋楼里还有）的几处：出发大厅 → 安检 → 登机口 → 到达大厅、城市博物馆两个展厅、图书馆和音乐厅 */
  /* Sixty places: the museum and library landmarks are retired; the airport's four linked halls are the remaining case. */
  for (const d of ['airport']) {
    const here = sole.filter((b) => b.district === d); assert.ok(here.length >= 2, d + ' 只此一栋的 ' + here.length);
    assert.equal(new Set(here.map((b) => dressOf(b.v).note)).size, here.length, d + '：' + here.map((b) => `${b.v.title}"${dressOf(b.v).note}"`).join('、'));
  }
});

test('接上以后：大厅的地址只写片区名，名字牌第二行跟着变；人才市场、街上的店照旧「第 N 家」', { skip: addrWired ? false : '还没接线：buildings.ts 的 addressOf 还没看 numbered' }, async () => {
  for (const at of HALLS) { const b = listed(at); assert.equal(addressOf(b.v), districtName(b.district), at); }
  /* Sixty places (2026-11-27): Finch Station, the Buffalo border hall and the sign-only shop s.dongmen.17 cannot be entered any more; Union Station, City Hall and the Market Food Hall stand in. */
  assert.equal(addressOf(listed('p.airport.checkin.0').v), 'Pearson Airport'); assert.equal(addressOf(listed('p.dongmen.port.0').v), 'St. Lawrence Market'); assert.equal(addressOf(listed('p.cbd.civic.0').v), 'Financial District');
  assert.equal(addressOf(listed('p.longhua.sanhe.0').v), 'North York · No. 1'); assert.equal(addressOf(listed('p.dongmen.snack.0').v), 'St. Lawrence Market · No. 23');
  /* 街上的每一栋：大厅只写片区名，别的（地铁站另写线路）照旧是「片区 · 第几家」——机场街上的机场餐饮、便利店还是第 N 家 */
  for (const b of allBuildings()) if (b.bld >= 0 && b.v.kind !== 'metro') assert.equal(addressOf(b.v), numbered(b.v) ? `${districtName(b.district)} · No. ${b.bld + 1}` : districtName(b.district), b.at);
  /* 屋里顶上那一条的副标题：「皮尔逊机场 · 这家屋里多了什么」 */
  const hall = listed('p.airport.checkin.0'); assert.equal(roomLine(hall.v), `Pearson Airport · ${dressOf(hall.v).note}`);
  const { plateLines } = await import('./RoomPlate');
  assert.deepEqual(plateLines(hall.v), ['Departures', 'Pearson Airport']); assert.deepEqual(plateLines(listed('p.dongmen.port.0').v), ['Union Station', 'St. Lawrence Market']);
});
