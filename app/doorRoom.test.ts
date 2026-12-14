// 门上的招牌也算数（doorRoom.ts）：一个场所挂在几个门上，门上的招牌说得更细的，进去的屋子跟招牌走。
// 前五组接线以前就能跑：表的写法、每一行都管着街上真的门、一个门最多对上一行、三家店（东区唐人街鱼丸粉面、小印度牛肉粿条、奥特莱斯车仔面）进去是表里的屋子、
// 太古广场那家牛肉粿条不动、新书台的书店（第一次有门进得去）摆得规矩。后面几组等总装的人把它接进 venues.ts、placeInside.ts、buildings.ts 才跑，没接的时候跳过。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { allBuildings, bldInside, buildingAt, refKey, serialOf, shapeKey, whereKey } from './buildings';
import { ACTS, DISTRICTS, FOODS, PLACE_DEFS, type DistrictId } from './data';
import { DOOR_RULES, roomOfDoor, type DoorRule } from './doorRoom';
import { LAYOUTS, RAW_STREETS, type Layout } from './layouts';
import { insideOfPlace } from './placeInside';
import { faults } from './roomChecks';
import { floorSpots, mirrorPlan, wallSpots } from './roomDress';
import { spotsOf, visitorSpots } from './roomUse';
import { AMBS, type Amb } from './sfx';
import * as venues from './venues';
import { roomPlan } from './venueRooms';

const { ROOM_KINDS, ROOM_REFS, ROOM_SOUND, roomOfPlace, roomOfSign } = venues;
type RoomKind = venues.RoomKind;
type RoomRef = venues.RoomRef;
const layout = (d: string): Layout => (LAYOUTS as Record<string, () => Layout>)[d]();
/* 接没接上，看总装的人改的那几个文件里有没有那一句：接一半的时候，接上的那几组照样跑 */
const src = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8');
const placeWired = src('placeInside.ts').includes('roomOfDoor('), buildingsWired = src('buildings.ts').includes('roomOfDoor('), refsWired = src('venues.ts').includes('DOOR_RULES.map(');
const signsWired = src('venues.ts').includes("R('library', 'store')");
/* soundOf 和 SOUND_V 是总装的人加进 venues.ts 的：还没加的时候是 undefined，这一组跳过 */
const sound = venues as unknown as { soundOf?: (kind: RoomKind, v?: string) => Amb; SOUND_V?: Partial<Record<string, Amb>> };

/** 全城每个门：街上挂着场所、那个场所有卡也有屋子的楼（buildings.ts 名单里 door 那一类） */
interface Door { d: string; i: number; place: string; sign?: string }
const doorsIn = (streets: Record<string, () => Layout>): Door[] => Object.keys(streets).flatMap((d) => streets[d]().blds.flatMap((b, i) => (b.place && PLACE_DEFS[b.place] && roomOfPlace(b.place) ? [{ d, i, place: b.place, sign: b.sign }] : [])));
const DOORS: Door[] = doorsIn(LAYOUTS as Record<string, () => Layout>);
/* 2026-11-27 "the sixty places": the streets the game uses (LAYOUTS) keep only the open doors of budget.ts — 31 of them lead into a room. The table is still written against the streets as built
   (RAW_STREETS, 156 such doors): rows for doors that are scenery now were left in on purpose, like the rooms behind them. So "is this row about a real sign" is checked on the untrimmed streets,
   and "what do you get when you walk in" on the real ones. */
const RAW_DOORS: Door[] = doorsIn(RAW_STREETS as Record<string, () => Layout>);
const rawDoorOfSign = (d: string, sign: string): Door => { const got = RAW_DOORS.filter((x) => x.d === d && x.sign === sign); assert.equal(got.length, 1, `${d}: the door signed "${sign}" on the untrimmed street`); return got[0]; };
/* Rows that no door has even on the untrimmed streets: the tea room with live folk songs (Unionville's sign is "Cream Tea & Scones" now) and the fish-ball noodle shop in Chinatown (its building lost `place: 'eat'` to "Dumplings & Noodles") */
const ORPHAN_ROWS = ['tea /Folk Songs/', 'eat /· Noodles/'];
/** 这个门对上了表里哪几行（照规矩自己再算一遍，不经过 roomOfDoor） */
const hits = (x: Door): DoorRule[] => DOOR_RULES.filter(([p, re, , only]) => p === x.place && (!only || only === x.d) && !!x.sign && x.sign.search(re) >= 0);
const doorOfSign = (d: string, sign: string): Door => { const got = DOORS.filter((x) => x.d === d && x.sign === sign); assert.equal(got.length, 1, `${d} 上挂“${sign}”的门`); return got[0]; };
/** 这份交接里的三家店：片区、门上的招牌、场所、进去的屋子（黑溪手冲咖啡原来是第四家，现在那栋楼挂的就是咖啡馆，见最后一组） */
/* 2026-11-27: the two noodle doors (Chinatown fish balls, the Buffalo food court) are scenery now. The examples are the three "Family Restaurant" doors that stayed open:
   each gets the kitchen its sign names, and its own name on the bar inside (the 5th field of the row) */
const MINE: [d: string, sign: string, place: string, room: RoomRef, title: string][] = [
  ['village', 'Momo House · Tibetan Kitchen', 'eat', { kind: 'eatery', v: 'steam' }, 'Momo House'],
  ['zhongying', 'Dumplings & Noodles', 'eat', { kind: 'eatery', v: 'tearoom' }, 'Dumpling House'],
  ['shuibei', 'Kebab House · Biryani', 'eat', { kind: 'eatery', v: 'bbq' }, 'Kebab House'],
];
const BOOKSTORE: RoomRef = { kind: 'library', v: 'store' };

test('表的写法：场所有卡也有屋子，片区是真的街，规则不带 g / y，屋子是现成的种类，换来的是另一种摆法', () => {
  assert.ok(DOOR_RULES.length >= MINE.length);
  for (const [place, re, room, d, title] of DOOR_RULES) {
    const at = `${place} ${re}`, base = roomOfPlace(place);
    assert.ok(PLACE_DEFS[place] && base, at + '：这个场所得有卡、有屋子');
    assert.ok(!/[gy]/.test(re.flags), at + '：带 g / y 的规则会记着上一次查到哪');
    assert.ok(re.source.length >= 2 && !re.test(''), at + '：空招牌也能对上的规则会把整个场所都换掉');
    assert.ok(ROOM_KINDS.includes(room.kind), at + '：种类');
    assert.deepEqual(Object.keys(room).sort(), room.v === undefined ? ['kind'] : ['kind', 'v'], at + '：没有变体就不写 v（和 PLACE_ROOM 的写法一样）');
    if (room.v !== undefined) assert.ok(/^[a-z]{2,12}$/.test(room.v), at + '：变体');
    if (d !== undefined) assert.ok(Object.prototype.hasOwnProperty.call(LAYOUTS, d), at + '：片区');
    /* the limit was 12 for Chinese titles; English ones run longer ("Pour-Over Coffee" is 16) and the card names shown in the same bar are longer still */
    if (title !== undefined) assert.ok(title.length >= 2 && title.length <= 24 && title.trim() === title, at + '：标题');
    if (!base) continue;
    assert.ok(refKey(room) !== refKey(base) || title, at + '：指的就是这个场所平常那间，这一行白写');
    if (refKey(room) !== refKey(base)) assert.notEqual(shapeKey(room), shapeKey(base), at + `:${refKey(room)} 和 ${refKey(base)} 只差颜色，玩家看到的还是同一间（那间屋子的新样子还没接上）`);
  }
});

test('每一行都管着街上真的门；一个门最多对上一行，所以行的先后不影响结果', () => {
  /* 2026-11-27: checked on the untrimmed streets (see RAW_DOORS above); every real door is one of those, with the same sign */
  assert.ok(RAW_DOORS.length > 100, `全城的门：${RAW_DOORS.length}`); assert.equal(DOORS.length, 29);
  for (const x of DOORS) assert.ok(RAW_DOORS.some((y) => y.d === x.d && y.i === x.i && y.place === x.place && y.sign === x.sign), `${x.d} ${x.i} ${x.place}`);
  const used = new Set<DoorRule>(); let changed = 0;
  for (const x of RAW_DOORS) {
    const h = hits(x), at = `${x.d} 第 ${x.i} 栋「${x.sign}" (${x.place})`;
    assert.ok(h.length <= 1, `${at} 同时对上了 ${h.length} 行`); h.forEach((r) => used.add(r)); if (h.length && DOORS.some((y) => y.d === x.d && y.i === x.i)) changed++;
    assert.deepEqual(roomOfDoor(x.place, x.sign, x.d), h.length ? (h[0][4] ? { room: h[0][2], title: h[0][4] } : { room: h[0][2] }) : null, at);
    assert.deepEqual(roomOfDoor(x.place, x.sign, x.d), roomOfDoor(x.place, x.sign, x.d), at + '：问两次是同一个答案');
  }
  for (const r of DOOR_RULES) if (!ORPHAN_ROWS.includes(`${r[0]} ${r[1]}`)) assert.ok(used.has(r), `${r[0]} ${r[1]}${r[3] ? '（' + r[3] + '）' : ''} 一个门都没管着：招牌、场所或者片区写错了`);
  assert.deepEqual(DOOR_RULES.filter((r) => !used.has(r)).map((r) => `${r[0]} ${r[1]}`), ORPHAN_ROWS, 'the rows no door has: exactly the two known ones');
  assert.equal(changed, 1, 'Union Station retains its named door variant');
});

test('三家店进去是表里的屋子：东区唐人街鱼丸粉面、小印度牛肉粿条、奥特莱斯车仔面是面馆', () => {
  for (const [d, sign, place, room, title] of MINE) {
    const x = rawDoorOfSign(d, sign); assert.equal(layout(d).blds[x.i].place, undefined); assert.equal(x.place, place, `${d}"${sign}」挂的场所`);
    assert.deepEqual(roomOfDoor(place, sign, d), { room, title }, `${d}"${sign}"`);
    assert.notEqual(refKey(roomOfPlace(place)!), refKey(room), '原来进去不是这一间');
    /* 指的是现成的屋子：都在 ROOM_REFS 里，venues.test.ts 一直在逐间按严格的规矩查 */
    assert.ok(ROOM_REFS.some((r) => refKey(r) === refKey(room)), refKey(room));
  }
  /* 简体的车仔面也认；不写片区的行换一条街也认 */
  assert.deepEqual(roomOfDoor('chaa', 'Cart Noodles', 'hk'), { room: { kind: 'eatery', v: 'noodle' } }); assert.deepEqual(roomOfDoor('eat', 'Fish Balls · Noodles', 'village'), { room: { kind: 'eatery', v: 'noodle' } });
  /* 2026-11-27: the Buffalo food court's noodle bowls are a door only on the untrimmed street now; its row still answers */
  const bowls = rawDoorOfSign('hk', 'Food Court · Noodle Bowls'); assert.equal(bowls.place, 'chaa'); assert.ok(!DOORS.some((x) => x.d === 'hk' && x.i === bowls.i), 'scenery on the real street'); assert.deepEqual(roomOfDoor('chaa', bowls.sign, 'hk'), { room: { kind: 'eatery', v: 'noodle' } });
});

test('太古广场那家牛肉粿条不动；没有招牌、招牌对不上、场所不对、片区不对的都是 null', () => {
  /* 太古广场的潮汕牛肉粿条归 spec-hqb（明天给它一间自己的屋子）：那份方案加一行带 d: 'hqb' 的时候，这一句跟着改 */
  /* Pacific Mall's congee house and Little India's kebab house are plain eateries: no row of the table changes their room */
  /* 2026-11-27: Pacific Mall's congee house is a door on the untrimmed street only; Little India's kebab house has a row of its own now (the charcoal grill), so the second plain eatery here is Liberty Village's lunch counter */
  const hqb = rawDoorOfSign('hqb', 'Congee & Noodle House'); assert.equal(hqb.place, 'eat'); assert.equal(roomOfDoor('eat', 'Congee & Noodle House', 'hqb'), null);
  const lunch = rawDoorOfSign('tech', 'Lunch Counter · Sandwiches'); assert.equal(lunch.place, 'eat'); assert.equal(roomOfDoor('eat', 'Lunch Counter · Sandwiches', 'tech'), null);
  const diner = rawDoorOfSign('hk', 'Diner · Burgers & Shakes'); assert.equal(diner.place, 'chaa'); assert.equal(roomOfDoor('chaa', diner.sign, 'hk'), null, 'the Buffalo diner is the plain diner room again');
  assert.equal(roomOfDoor('eat', 'Teochew beef rice noodles', 'shuibei'), null, 'the row for the old rice-noodle shop is gone with the shop');
  assert.equal(roomOfDoor('tea', undefined, 'nantou'), null, '没有招牌（立牌、地标）'); assert.equal(roomOfDoor('tea', '', 'nantou'), null);
  assert.equal(roomOfDoor('chaa', 'Spadina Fish Balls · Noodles', 'zhongying'), null, '招牌对上了，场所不是那一行的'); assert.equal(roomOfDoor('nowhere', 'Spadina Fish Balls · Noodles', 'zhongying'), null);
  /* 手冲咖啡、接驳大巴那两行拿掉了：那两栋楼挂的就是咖啡馆、接驳大巴站，表里不再替它们换屋子 */
  assert.equal(roomOfDoor('tea', 'Pour-Over Coffee', 'nantou'), null); assert.equal(roomOfDoor('metro', 'Shuttle Bus · Frenchman\'s Bay', 'dapeng'), null);
  assert.equal(roomOfDoor('eat', 'Pork Knuckle Rice', 'village'), null); assert.equal(roomOfDoor('tea', 'Bubble Tea · Lemon Tea', 'hqb'), null); assert.equal(roomOfDoor('chaa', 'Bing Sutt HK Diner', 'hk'), null);
});

test('新书台的书店（library/store）：黑溪的独立书店接上以后第一次有门进得去，先按严格的规矩查一遍', () => {
  for (const s of [0, 1, 5]) {
    const plan = roomPlan(BOOKSTORE, s); assert.equal(plan.kind, 'library'); assert.equal(plan.v, 'store');
    assert.deepEqual(faults(plan), [], `第 ${s} 种配色`); assert.deepEqual(faults(mirrorPlan(plan), { doorLeft: true }), [], `第 ${s} 种配色，左右对调以后`);
  }
  const plan = roomPlan(BOOKSTORE, 0), names = new Set(plan.items.map((it) => it.n));
  assert.ok(plan.w >= 8 && plan.w <= 17 && plan.d >= 6.5 && plan.d <= 10.5 && plan.h >= 3 && plan.h <= 7);
  assert.ok(plan.items.length >= 8); assert.ok(plan.items.reduce((n, it) => n + it.parts.length, 0) <= 900); assert.ok(plan.movers.length <= 14);
  /* 书店也留一张阅览桌（多伦多的书店多半有），可没有图书馆那一排自习位和查询电脑 */
  assert.ok(names.has('new books table') && names.has('bookshelf') && !names.has('study seat') && !names.has('catalogue computer'), '是卖书的店，不是阅览室');
  assert.ok(roomPlan({ kind: 'library' }, 0).items.some((it) => it.n === 'study seat'), '阅览室那间有自习位（上面那句才有意义）');
  assert.notEqual(shapeKey(BOOKSTORE), shapeKey({ kind: 'library' }), '和阅览室不是同一种摆法');
  assert.equal(roomPlan(BOOKSTORE, 0), plan); assert.equal(roomPlan(BOOKSTORE, 12), plan);
  assert.ok(plan.stand.filter((s) => s.staff).length >= 2); assert.ok(plan.stand.filter((s) => !s.staff).length >= 4); assert.ok(plan.extras.length >= 1);
  /* 装扮要的空位、玩家站的位置 */
  assert.ok(wallSpots(plan).length >= 1, '贴墙的空位'); assert.ok(floorSpots(plan).length >= 4, '地面的空位'); assert.ok(visitorSpots(plan).length >= 3, '玩家站的位置');
  for (const s of spotsOf(plan)) assert.ok(s.thing.n && Number.isFinite(s.at[0]) && Number.isFinite(s.at[1]));
  /* 和别的种类的任何一间，占地家具的名字合起来不一样 */
  const sig = (r: RoomRef) => [...new Set(roomPlan(r, 0).items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|'), mine = sig(BOOKSTORE);
  for (const r of ROOM_REFS) if (r.kind !== 'library') assert.notEqual(sig(r), mine, `${refKey(r)} 和新书台的书店摆的东西一模一样`);
});

test('接上以后 · 背景声：soundOf 先查「种类/变体」，没写的跟种类走', { skip: !sound.soundOf || !sound.SOUND_V }, () => {
  const soundOf = sound.soundOf!, SOUND_V = sound.SOUND_V!;
  assert.equal(soundOf('control'), 'keys'); assert.equal(soundOf('control', ''), 'keys'); assert.equal(soundOf('control', '没有这个变体'), 'keys');
  for (const k of ROOM_KINDS) { assert.equal(soundOf(k), ROOM_SOUND[k], k); assert.equal(soundOf(k, 'zz'), ROOM_SOUND[k], k); }
  for (const r of ROOM_REFS) assert.equal(soundOf(r.kind, r.v), SOUND_V[refKey(r)] ?? ROOM_SOUND[r.kind], refKey(r));
  for (const [key, amb] of Object.entries(SOUND_V)) {
    const [kind, v, ...rest] = key.split('/');
    assert.ok(ROOM_KINDS.includes(kind as RoomKind) && !!v && !rest.length, `${key}：键是「种类/变体」`); assert.ok(amb && AMBS.includes(amb), `${key}:${amb} 不是一种背景声`);
    assert.ok(ROOM_REFS.some((r) => refKey(r) === key), `${key} 不是一间用得到的屋子`); assert.equal(soundOf(kind as RoomKind, v), amb);
  }
});

test('接上以后 · ROOM_REFS：门上的招牌指的屋子都在里面，严格的测试逐间查得到', { skip: !refsWired }, () => {
  for (const [place, re, room] of DOOR_RULES) assert.ok(ROOM_REFS.some((r) => refKey(r) === refKey(room)), `${place} ${re} → ${refKey(room)}`);
  assert.equal(new Set(ROOM_REFS.map(refKey)).size, ROOM_REFS.length, '不重样');
});

test('接上以后 · 招牌规则：独立书店进去是新书台的书店，机场货运是仓库', { skip: !signsWired }, () => {
  assert.deepEqual(roomOfSign('Indie Bookstore', 10), BOOKSTORE); assert.deepEqual(roomOfSign('Airport Freight · Logistics', 16), { kind: 'depot', v: 'warehouse' });
  /* 街上真挂着的那两块（都是只有招牌的楼） */
  for (const [d, sign, want] of [['nantou', 'Indie Bookstore', BOOKSTORE], ['airport', 'Airport Freight · Logistics', { kind: 'depot', v: 'warehouse' }]] as [string, string, RoomRef][]) {
    const b = layout(d).blds.find((x) => x.sign === sign); assert.ok(b && !b.place, `${d}"${sign}"`); assert.deepEqual(roomOfSign(b!.sign, b!.h), want);
  }
  assert.ok(ROOM_REFS.some((r) => refKey(r) === 'library/store'), 'library/store 第一次进名单');
});

test('接上以后 · 走进去：对上一行的门进去是那一间，别的门和原来一模一样；一家店几个门，各看各的招牌', { skip: !placeWired }, () => {
  let changed = 0;
  for (const x of DOORS) {
    const h = hits(x)[0], base = roomOfPlace(x.place)!, def = PLACE_DEFS[x.place]; if (h) changed++;
    const want = { ...(h ? h[2] : base), id: `p:${x.d}:${x.place}:${x.i}:${layout(x.d).blds.length}`, title: (h && h[4]) || def.name, sub: DISTRICTS[x.d as DistrictId]?.name || '', from: 'street', place: x.place };
    assert.deepEqual(insideOfPlace(x.d, x.place, undefined, x.i), want, `${x.d} 第 ${x.i} 栋「${x.sign}"`);
  }
  assert.equal(changed, 1);
  for (const [d,sign] of MINE) assert.equal(layout(d).blds[rawDoorOfSign(d,sign).i].place, undefined);
  /* a door with a row that has no title keeps the card's name (Union Station) */
  const port = doorOfSign('dongmen', 'Union Station →'), vp = insideOfPlace('dongmen', 'port', undefined, port.i)!; assert.equal(refKey(vp), 'hall/luohu'); assert.equal(vp.title, PLACE_DEFS.port.name);
  /* 2026-11-27: of the three Buffalo diners only the first is a door now, and no row changes it: it is the plain diner room (it was the burger counter).
     The other two are scenery; their rows still read each sign on its own (roast beef → the roast-meat room, noodle bowls → the noodle shop) */
  const chaa = DOORS.filter((x) => x.d === 'hk' && x.place === 'chaa'), got = chaa.map((x) => insideOfPlace('hk', 'chaa', undefined, x.i)!);
  assert.deepEqual(chaa, []);
  const rawChaa = RAW_DOORS.filter((x) => x.d === 'hk' && x.place === 'chaa'); assert.equal(rawChaa.length, 3);
  assert.deepEqual(rawChaa.map((x) => { const hit = roomOfDoor('chaa', x.sign, 'hk'); return hit ? refKey(hit.room) : ''; }), ['', 'eatery/roast', 'eatery/noodle'], '一家店几个门，各看各的招牌');
  /* 不传门号：是这家店在街上的第一个门，看的是那个门的招牌 */
  assert.equal(roomOfPlace('chaa')?.v, 'chaa'); const fish = rawDoorOfSign('zhongying', 'Dumplings & Noodles'); assert.deepEqual(insideOfPlace('zhongying', 'eat'), insideOfPlace('zhongying', 'eat', undefined, fish.i));
  assert.deepEqual(insideOfPlace('zhongying', 'eat', undefined, 0), insideOfPlace('zhongying', 'eat'), 'a building that is not this shop: the shop\'s first door');
  /* 传了屋子的（上班换了屋子）不看招牌；立牌、只能从屋里走进去的、整栋楼的地标没有门上的招牌，照旧 */
  assert.deepEqual(insideOfPlace('zhongying', 'eat', { kind: 'office' }, fish.i)?.kind, 'office'); assert.equal(insideOfPlace('zhongying', 'eat', { kind: 'office' }, fish.i)?.v, undefined);
  /* 2026-11-27: kept landmarks instead of the retired ones (First Canadian Place, the museum) */
  for (const [d, place] of [['bay', 'fishing'], ['meisha', 'beach'], ['airport', 'security'], ['airport', 'gate'], ['chunsun', 'sp_chunsun'], ['hospital', 'clinic']]) {
    const v = insideOfPlace(d, place); assert.ok(v, `${d}:${place}`); assert.equal(refKey(v), refKey(roomOfPlace(place)!), `${d}:${place}`); assert.equal(v.title, PLACE_DEFS[place].name);
  }
});

test('接上以后 · 名单：门的屋子、走进去拿到的、编号三样对得上', { skip: !buildingsWired }, () => {
  const doors = allBuildings().filter((b) => b.cat === 'door'); assert.equal(doors.length, DOORS.length);
  for (const b of doors) {
    assert.deepEqual(b.v, insideOfPlace(b.district, b.v.place || '', undefined, b.bld), b.at); assert.deepEqual(bldInside(b.district, b.bld), b.v, b.at);
    assert.equal(b.ref, refKey(b.v)); assert.equal(serialOf(b.v), b.n, b.at);
  }
  for (const [d,,place] of MINE) assert.equal(buildingAt('p.'+d+'.'+place+'.0'),undefined);
  /* 2026-11-27: the diner is the diner room again, the pour-over café has its own room; Pacific Mall's congee house and Pickering's shuttle stop are scenery, so they are off the list */
  assert.equal(buildingAt('p.hqb.eat.0'), undefined); assert.equal(buildingAt('p.hk.chaa.0'), undefined); assert.equal(buildingAt('p.nantou.cafe.0'), undefined);
  assert.equal(buildingAt('p.dapeng.shuttle.0'), undefined); assert.equal(buildingAt('p.nantou.tea.0'), undefined); assert.equal(buildingAt('p.dapeng.metro.0'), undefined);
});

/* 名不副实的两扇门（look-3-rooms 第 3、4 条）：屋子早就对了，街上的按钮、屋里的名字牌、卡上的菜单和招的工还是别的地方的。
   修法是让那栋楼挂上该挂的场所，于是按钮（“☕ 进入 咖啡馆”“🚌 进入 接驳大巴站”）、名字牌、卡都跟着场所走，不再靠门上的招牌换屋子 */
test('黑溪手冲咖啡挂的是咖啡馆、皮克灵接驳大巴挂的是接驳大巴站：屋子、名字、图标、卡上的东西都是这一种地方的', () => {
  const cafe = rawDoorOfSign('nantou', 'Pour-Over Coffee'); assert.equal(cafe.place, 'cafe');
  const c = PLACE_DEFS.cafe; assert.equal(c.name, 'Café'); assert.equal(c.icon, '☕'); assert.equal(c.foods, 'cafe'); assert.ok(c.jobs?.includes('barista') && !c.jobs.includes('tea'), '招的是咖啡师，不是奶茶店店员');
  assert.ok(Object.values(FOODS).some((f) => f.at === 'cafe' && /Latte/.test(f.name)) && !Object.values(FOODS).some((f) => f.at === 'cafe' && /Cheese Foam|Lemon Tea/i.test(f.name)), '菜单是咖啡，不是奶盖茶、柠檬茶');
  /* 2026-11-27: still a café behind a café card; with the sixty places this door got the café room with books and pictures and its own name on the bar (a row for the place 'cafe' — the room is not borrowed from another kind of place) */
  assert.deepEqual(roomOfPlace('cafe'), { kind: 'cafe' }); assert.equal(layout('nantou').blds[cafe.i].place,undefined);
  /* 2026-11-27: the shuttle stop is scenery on the real street; the untrimmed street still hangs the right place on it, and the place still has its own card and room */
  const bus = rawDoorOfSign('dapeng', 'Shuttle Bus · Pickering GO Station'); assert.equal(bus.place, 'shuttle'); assert.equal(layout('dapeng').blds[bus.i].place, undefined);
  const s = PLACE_DEFS.shuttle; assert.equal(s.name, 'Shuttle Bus Stop'); assert.equal(s.icon, '🚌'); assert.equal(s.special, undefined, '不是地铁站那张列着地铁线的卡');
  assert.ok(s.acts && s.acts.length >= 2 && s.acts.every((id) => ACTS[id]), '卡上有事可做'); assert.ok(/shuttle bus/i.test(s.note || '') && /Rouge/.test(s.note || ''), '卡上写着车往哪开');
  assert.ok(ACTS.busboard.cost === 0 && ACTS.buswait.cost === 0, '在车站等车、看发车牌不要钱'); assert.match(ACTS.busboard.text, /departure board/); assert.match(ACTS.buswait.name, /wait/i);
  assert.deepEqual(roomOfPlace('shuttle'), { kind: 'hall', v: 'bus' }); const vb = insideOfPlace('dapeng', 'shuttle', undefined, bus.i)!; assert.deepEqual([vb.kind, vb.v, vb.title, vb.place], ['hall', 'bus', 'Shuttle Bus Stop', 'shuttle']);
  /* One check per kind: a door that opens the transit station says so on its sign (GO train, GO train, UP Express, streetcar or bus stop: the place is "Transit Station" now); a bubble tea door has no "coffee" on its sign; no row of the table swaps their room */
  for (const x of RAW_DOORS) {
    if (x.place === 'metro') assert.match(x.sign || '', /GO train|station|GO Train|UP Express|TTC/i, `${x.d} 第 ${x.i} 栋「${x.sign}」挂的是地铁站`);
    if (x.place === 'tea') assert.doesNotMatch(x.sign || '', /coffee|caf[eé]/i, `${x.d} 第 ${x.i} 栋「${x.sign}」挂的是奶茶店`);
  }
  assert.ok(!DOOR_RULES.some(([p]) => p === 'metro'), '地铁站的门不再靠这张表换成汽车站'); assert.deepEqual(DOOR_RULES.filter(([, re]) => 'Pour-Over Coffee'.search(re) >= 0).map(([p, , room]) => [p, room.kind]), [['cafe', 'cafe']], '手冲咖啡不再靠这张表换成咖啡店: the one row is for the café place itself and stays a café');
});
