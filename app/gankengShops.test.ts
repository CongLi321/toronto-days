// 于人村的三间屋子（rooms/gankengShops.ts，spec-match.md 3.5 和 4.2 的 M9）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这三间自己的：规格里钉的家具和件数、凉帽墙上的 12 顶凉帽、手作坊里没有饮料冷柜、戏台上唱山歌的和拉二胡的、面朝戏台的茶客、每张擂茶桌一个擂钵一根擂棍。
// 最后几组等总装的人接上以后才跑（现在跳过）：屋子、门上的招牌、街上的招牌、背景声真的指到这三间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { DOOR_RULES, roomOfDoor } from './doorRoom';
import { PLACE_DEFS } from './data';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { CLOTH, FILLS, HAT, LEICHA_TABLES, PESTLE, STAGE_AT, TINS, hatWorkshop, leichaHouse, songTeahouse } from './rooms/gankengShops';
import type { Amb } from './sfx';
import * as venues from './venues';
import { ROOM_REFS, roomOfSign, type RoomKind } from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

type Key = 'shop/hat' | 'cafe/teahouse' | 'eatery/leicha';
const MINE: Record<Key, { kind: RoomKind; v: string; make: () => Rm }> = {
  'shop/hat': { kind: 'shop', v: 'hat', make: hatWorkshop }, 'cafe/teahouse': { kind: 'cafe', v: 'teahouse', make: songTeahouse }, 'eatery/leicha': { kind: 'eatery', v: 'leicha', make: leichaHouse },
};
const KEYS = Object.keys(MINE) as Key[];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, kind: RoomKind, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind, v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Key, RoomPlan>();
const planOf = (k: Key): RoomPlan => { let p = BUILT.get(k); if (!p) { const m = MINE[k]; p = planFrom(m.make(), m.kind, m.v); BUILT.set(k, p); } return p; };
const named = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer));
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => named(p, n, layer).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = named(p, n, 'std')[0]; assert.ok(it, `${p.kind}/${p.v} 里没有${n}`); return itemFoot(it); };
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const gap = (x: number, z: number, f: Foot4) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 deg 度 */
const facing = (s: Stand, tx: number, tz: number, deg = 25) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((deg * P) / 180); };
const everyone = (p: RoomPlan) => [...p.stand, ...p.extras];

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照规格', () => {
  for (const k of KEYS) { const m = MINE[k]; assert.equal(fingerprint(planFrom(m.make(), m.kind, m.v)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(m.make().own, true, k + '：自己把背景人排好了（own），不走 EXTRA'); }
  const h = planOf('shop/hat'), t = planOf('cafe/teahouse'), l = planOf('eatery/leicha');
  assert.deepEqual([h.w, h.d, h.h, h.door, h.walls], [11, 8, 3.6, 2, 'all']); assert.deepEqual([t.w, t.d, t.h, t.door, t.walls], [12, 8.4, 3.8, 2.2, 'all']); assert.deepEqual([l.w, l.d, l.h, l.door, l.walls], [11, 8, 3.6, 2, 'all']);
  assert.deepEqual([h.wall, h.floor], ['#efe4cc', '#9c5d47'], '手作坊：浅土墙、旧砖地'); assert.deepEqual([t.wall, t.floor], ['#d9c08a', '#7a5a3e'], '茶馆：土黄墙、旧木地'); assert.deepEqual([l.wall, l.floor], ['#f1e6cf', '#9a8670']);
  assert.equal(count(t, 'overhead light'), 0, '茶馆天花挂的是灯笼，不要普通顶灯'); assert.equal(count(h, 'overhead light'), 1); assert.equal(count(l, 'overhead light'), 1);
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length <= 14, k + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, k + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
    /* 门口 1 米里没有占地的东西 */
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${k}:${it.n} 在门口 1 米里`); }
  }
  /* 规格写的会动的东西：手作坊、茶馆没有；擂茶店一根擂棍来回晃 */
  assert.equal(planOf('shop/hat').movers.length, 0); assert.equal(planOf('cafe/teahouse').movers.length, 0); assert.equal(planOf('eatery/leicha').movers.length, 1);
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, k + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, k + '：上班的两个位置排在最前面（行当表的顺序）');
    assert.ok(p.stand.length - 2 >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1, k + ' 背景人');
  }
});

test('凉帽手作坊：凉帽墙上 12 顶凉帽、两张编帽台、竹篾捆、成品架、柜台、四张学徒凳都在，没有饮料冷柜；师傅坐着编，两个游客坐学徒凳跟着学', () => {
  const p = planOf('shop/hat'), X = p.w / 2;
  for (const [n, layer, min] of [['straw hat wall', 'wall', 1], ['hat weaving table', 'std', 2], ['bamboo strip bundle', 'std', 1], ['finished goods rack', 'std', 1], ['counter', 'std', 1], ['apprentice stool', 'std', 4], ['hat drying rack', 'std', 1], ['bench', 'std', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `手作坊的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'hat weaving table'), 2); assert.equal(count(p, 'apprentice stool'), 4);
  /* 便利店换色的老毛病：一台饮料冷柜都不许有 */
  for (const n of ['freezer case', 'drink fridge', 'drink cooler', 'store shelf', 'low shelf']) assert.equal(count(p, n), 0, '手作坊里不该有' + n);
  /* 凉帽墙贴在后墙上：12 顶，每顶是米黄的帽檐外面一圈更大的黑布帽帘；两排，从左到右一顶挨一顶 */
  const wall = named(p, 'straw hat wall')[0], brims = wall.parts.filter((x) => x.g === 'cyl' && x.c === HAT), cloth = wall.parts.filter((x) => x.g === 'cyl' && x.c === CLOTH);
  assert.equal(brims.length, 12, '凉帽墙上的凉帽'); assert.equal(cloth.length, 12, '每顶一圈黑布帽帘');
  for (const b of brims) { const c = cloth.find((x) => x.p[0] === b.p[0] && x.p[1] === b.p[1]); assert.ok(c && c.s[0] > b.s[0] && c.p[2] < b.p[2], `(${b.p[0]}, ${b.p[1]}) 那顶的帽帘不在帽檐外面一圈`); }
  assert.deepEqual([...new Set(brims.map((b) => b.p[1]))].sort(), [1.55, 2.6], '两排'); for (const part of wall.parts) assert.ok(partBox(part)[2] < -p.d / 2 + 0.2, '凉帽墙贴着后墙');
  /* 两张编帽台：都在屋子中间、比普通桌子矮；台上都有竹篾和一顶在做的帽子；后面各一张凳子 */
  for (const it of named(p, 'hat weaving table')) {
    const tableTop = Math.max(...it.parts.filter((x) => x.g === 'box' && x.s[0] >= 1.4).map((x) => partBox(x)[4])); assert.ok(Math.abs(tableTop - 0.6) < 1e-9, '编帽台高 0.6（矮台子）');
    assert.ok(it.parts.some((x) => x.c === '#d8c58a' && x.g === 'cyl'), '台上有竹篾'); assert.ok(it.parts.some((x) => x.c === HAT && partBox(x)[1] >= 0.6 - 1e-9), '台上有一顶在做的帽子');
  }
  /* 师傅（店老板，行当表的第二位）坐在一张编帽台后面、面朝镜头；两个游客坐在那张台子前面的学徒凳上，面朝师傅 */
  const [clerk, master] = p.stand, tables = named(p, 'hat weaving table').map(itemFoot);
  assert.ok(!clerk.on && gap(clerk.x, clerk.z, footOfName(p, 'counter')) < 0.6 && clerk.x > footOfName(p, 'counter')[2], '店员站在柜台和右墙之间');
  assert.ok(master.a === 'Sitting' && master.on && (master.ry || 0) === 0, '师傅坐着、面朝镜头'); const mine = tables.find((f) => gap(master.x, master.z, f) < 1e-9); assert.ok(mine, '师傅坐在编帽台后面的凳子上');
  const stools = named(p, 'apprentice stool').map(itemFoot), learners = p.stand.slice(2).filter((s) => s.a === 'Sitting' && stools.some((f) => gap(s.x, s.z, f) < 1e-9) && s.x > mine[0] && s.x < mine[2]);
  assert.equal(learners.length, 2, '两个游客坐学徒凳跟着师傅学'); for (const s of learners) assert.ok(facing(s, master.x, master.z, 15) && s.z > mine[3], '学的人在台子前面、面朝师傅');
  /* 两个人在成品架前试帽子，一个拿手机拍 */
  const rack = footOfName(p, 'finished goods rack'); assert.ok(everyone(p).filter((s) => !s.staff && gap(s.x, s.z, rack) < 0.7 && facing(s, mid(rack)[0], mid(rack)[1], 40)).length >= 2, '成品架前要有两个试戴的');
  assert.ok(everyone(p).some((s) => s.hold === 'phone'), '要有拍照的');
  /* 凉帽墙在后墙、成品架靠后墙、竹篾捆靠左墙、柜台靠右墙 */
  assert.ok(rack[1] < -p.d / 2 + 0.05, '成品架靠后墙'); assert.ok(footOfName(p, 'bamboo strip bundle')[0] < -X + 0.2, '竹篾捆靠左墙'); assert.ok(footOfName(p, 'counter')[2] > X - 1, '柜台靠右墙');
});

test('茶馆 · 听山歌：后面正中一个小戏台，台上有人唱山歌、有人拉二胡；四张八仙茶桌，喝茶的人面朝戏台；茶柜、烧水炉、柜台、竹帘、灯笼都在', () => {
  const p = planOf('cafe/teahouse'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['small stage', 'std', 1], ['square tea table', 'std', 4], ['tea cabinet', 'std', 1], ['kettle stove', 'std', 1], ['counter', 'std', 1], ['bench', 'std', 4], ['stage curtain', 'wall', 1], ['bamboo blind', 'wall', 2], ['lantern', 'ceil', 4]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `茶馆的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'square tea table'), 4);
  /* 戏台：后面正中、靠着后墙，台面 0.4 高 */
  const stage = footOfName(p, 'small stage'); assert.ok(Math.abs(mid(stage)[0]) < 0.05 && stage[1] < -Z + 0.05, '戏台在后面正中 ' + stage);
  const deck = Math.max(...named(p, 'small stage')[0].parts.filter((x) => x.g === 'box' && x.s[0] >= 3.6 && x.s[2] >= 1.5).map((x) => partBox(x)[4])); assert.ok(Math.abs(deck - 0.4) < 1e-9, '戏台高 0.4');
  /* 台上：一个站着拿话筒唱山歌的、一个坐着拉二胡的，都在台面上（y = 0.4）、面朝台下；他们是客人位置的头两个（屋里有街坊就有人在唱） */
  const onStage = everyone(p).filter((s) => gap(s.x, s.z, stage) < 1e-9 && s.y === 0.4 && s.on);
  const singer = onStage.find((s) => s.hold === 'mic' && s.a !== 'Sitting'), erhu = onStage.find((s) => s.a === 'Sitting');
  assert.ok(singer && erhu, '台上要有唱的和拉二胡的'); assert.equal((singer.ry || 0) + (erhu.ry || 0), 0, '台上的人面朝台下');
  assert.equal(p.stand[2], singer); assert.equal(p.stand[3], erhu);
  /* 八仙茶桌：每张桌上一把壶，前面一条长凳；喝茶的至少 8 个，都坐着、面朝戏台 */
  const benches = named(p, 'bench').map(itemFoot);
  for (const it of named(p, 'square tea table')) {
    const f = itemFoot(it); assert.ok(Math.abs(f[2] - f[0] - 1) < 1e-6 && Math.abs(f[3] - f[1] - 1) < 1e-6, '八仙桌是一米见方的');
    assert.ok(it.parts.some((x) => x.g === 'sph' && x.c === '#8d5a3a'), '桌上有一把壶'); assert.ok(benches.some((b) => b[1] - f[3] >= 0 && b[1] - f[3] < 0.1 && b[0] <= f[0] && b[2] >= f[2]), '每张桌子前面一条长凳');
  }
  const drinkers = everyone(p).filter((s) => s.a === 'Sitting' && !s.y && benches.some((b) => gap(s.x, s.z, b) < 1e-9));
  assert.ok(drinkers.length >= 8, '喝茶听歌的 ' + drinkers.length); for (const s of drinkers) assert.ok(facing(s, STAGE_AT[0], STAGE_AT[1], 5), `(${s.x}, ${s.z}) 没有面朝戏台`);
  for (const it of named(p, 'square tea table')) { const f = itemFoot(it); assert.ok(drinkers.some((s) => s.z > f[3] && s.x > f[0] && s.x < f[2]), '每张桌子都有人'); }
  /* 伙计（店员，行当表第一位）提着水壶在柜台和茶桌之间来回走；掌柜（店长）站在柜台后面 */
  const [boy, boss] = p.stand, desk = footOfName(p, 'counter');
  assert.ok(boy.walk && boy.hold === 'cup' && Math.hypot(boy.walk[0] - boy.x, boy.walk[1] - boy.z) >= 3, '伙计提着水壶来回走'); assert.ok(gap(boss.x, boss.z, desk) < 0.5 && boss.z < desk[1] && (boss.ry || 0) === 0, '掌柜在柜台后面、面朝屋里');
  /* 茶柜背靠左墙、柜里至少 12 个茶罐；烧水炉就在柜台边上；竹帘一左一右挂在 1.9 米以上；灯笼都挂在 1.9 米以上 */
  const cab = named(p, 'tea cabinet')[0]; assert.ok(itemFoot(cab)[0] < -X + 0.05, '茶柜靠左墙'); assert.ok(cab.parts.filter((x) => x.g === 'cyl' && TINS.includes(x.c)).length >= 12, '茶柜里的茶罐');
  const stove = footOfName(p, 'kettle stove'); assert.ok(stove[0] - desk[2] >= 0 && stove[0] - desk[2] < 0.3 && stove[1] < desk[3] && stove[3] > desk[1], '烧水炉在柜台边');
  assert.ok(named(p, 'kettle stove')[0].parts.some((x) => x.glow), '炉口亮着火');
  const sides = named(p, 'bamboo blind', 'wall').map((it) => Math.sign(partBox(it.parts[0])[0])); assert.deepEqual(sides.sort(), [-1, 1], '两边墙上各一挂竹帘');
  for (const it of [...named(p, 'bamboo blind'), ...named(p, 'lantern')]) for (const x of it.parts) assert.ok(partBox(x)[1] >= 1.9, it.n + ' 挂得太低');
  assert.ok(named(p, 'lantern').every((it) => it.parts.some((x) => x.glow && x.c === '#d32f2f')), '灯笼是红的、亮的');
});

test('客家擂茶：三张擂茶桌，每张一个大陶擂钵、一根擂棍（第一张的在来回擂）；配料柜一碗碗配料、酿豆腐灶、左墙的簸箕都在；老板戴厨师帽在灶后面，服务员端着碗走', () => {
  const p = planOf('eatery/leicha'), X = p.w / 2;
  for (const [n, layer, min] of [['ground tea table', 'std', 3], ['ingredient cabinet', 'std', 1], ['stuffed tofu stove', 'std', 1], ['winnowing basket', 'wall', 3], ['firewood pile', 'std', 1], ['dish cabinet', 'std', 1], ['bench', 'std', 1], ['range hood', 'ceil', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `擂茶店的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'ground tea table'), 3);
  /* 每张擂茶桌：中间一个大陶擂钵（半径不小于 0.25）；桌上有一根斜着的擂棍，或者会动的那根擂棍就在这张桌子上面 */
  const tables = named(p, 'ground tea table'), [mover] = p.movers;
  assert.equal(mover.mode, 'swing'); assert.ok(mover.parts.every((x) => x.c === PESTLE && !!x.rx), '会动的是一根斜着的擂棍');
  assert.ok(Math.hypot(mover.b[0] - mover.a[0], mover.b[2] - mover.a[2]) > 0.05 && Math.hypot(mover.b[0] - mover.a[0], mover.b[2] - mover.a[2]) < 0.2, '擂棍只在钵里小幅来回');
  tables.forEach((it, i) => {
    const f = itemFoot(it), [cx, cz] = mid(f); assert.deepEqual([cx, cz].map((n) => Math.round(n * 100) / 100), LEICHA_TABLES[i]);
    const bowl = it.parts.find((x) => x.g === 'cyl' && x.s[0] >= 0.25 && Math.abs(x.p[0] - cx) < 1e-9 && Math.abs(x.p[2] - cz) < 1e-9); assert.ok(bowl, `第 ${i} 张桌子中间没有擂钵`);
    const still = it.parts.some((x) => x.c === PESTLE && !!x.rx), moving = Math.abs(mover.a[0] + 0.05 - cx) < 1e-6 && Math.abs(mover.a[2] - (cz - 0.21)) < 1e-6;
    assert.ok(still !== moving, `第 ${i} 张桌子要正好有一根擂棍`);
    /* 擂棍的下端在钵心：从擂棍中心顺着它斜的方向往下半根，落在擂钵里 */
    const stick = still ? it.parts.find((x) => x.c === PESTLE)! : { ...mover.parts[0], p: [mover.a[0] + 0.05, mover.a[1], mover.a[2]] as [number, number, number] }, h = stick.s[1] / 2, a = stick.rx || 0;
    const low = [stick.p[0], stick.p[1] - h * Math.cos(a), stick.p[2] - h * Math.sin(a)]; assert.ok(Math.hypot(low[0] - cx, low[2] - cz) < 0.05 && low[1] > 0.76 && low[1] < 0.96, `第 ${i} 张桌子的擂棍下端不在钵里`);
    /* 每张桌子后面那张凳子上坐着擂茶的人，面朝镜头；围着这张桌子坐的至少两个 */
    const round = everyone(p).filter((s) => s.a === 'Sitting' && Math.hypot(s.x - cx, s.z - cz) < 0.8); assert.ok(round.length >= 2, `第 ${i} 张桌子坐的人`);
    assert.ok(round.some((s) => Math.abs(s.x - cx) < 1e-9 && s.z < cz && (s.ry || 0) === 0), `第 ${i} 张桌子后面没有擂茶的人`);
  });
  /* 配料柜：至少六只碗，碗里的配料至少四种（花生、芝麻、青菜……） */
  const fills = named(p, 'ingredient cabinet')[0].parts.filter((x) => FILLS.includes(x.c)); assert.ok(fills.length >= 6 && new Set(fills.map((x) => x.c)).size >= 4, '配料柜里的配料');
  /* 酿豆腐灶：一口黑锅、一盘白豆腐块、亮着的灶口；上面一个排烟罩 */
  const stoveIt = named(p, 'stuffed tofu stove')[0], stove = itemFoot(stoveIt); assert.ok(stoveIt.parts.some((x) => x.g === 'sph' && x.c === '#22252b'), '灶上一口锅'); assert.ok(stoveIt.parts.filter((x) => x.g === 'box' && x.c === '#f1e2b8').length >= 6, '一盘豆腐块'); assert.ok(stoveIt.parts.some((x) => x.glow), '灶口亮着火');
  const hood = partBox(named(p, 'range hood')[0].parts[0]); assert.ok(hood[0] <= stove[0] + 0.1 && hood[3] >= stove[2] - 0.1, '排烟罩在灶上面');
  /* 簸箕：三个都挂在左墙上，最低处在 1.9 米以上 */
  for (const it of named(p, 'winnowing basket')) for (const x of it.parts) { const b = partBox(x); assert.ok(b[0] < -X + 0.1 && b[1] >= 1.9, '簸箕挂在左墙高处'); }
  /* 老板（店老板，行当表第一位）戴厨师帽、站在灶后面面朝镜头；服务员端着碗走 */
  const [chef, waiter] = p.stand; assert.ok(chef.hat === 'chef' && !chef.on && gap(chef.x, chef.z, stove) < 0.5 && chef.z < stove[1] && (chef.ry || 0) === 0, '老板在灶后面');
  assert.ok(waiter.walk && waiter.hold === 'cup' && Math.hypot(waiter.walk[0] - waiter.x, waiter.walk[1] - waiter.z) >= 3, '服务员端着碗来回走');
  assert.ok(gap(waiter.x, waiter.z, footOfName(p, 'ingredient cabinet')) < 1, '服务员从配料柜那边端碗出来');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，三间之间也不一样；摆法也和原来的便利店、奶茶柜台、老屋展馆不同', () => {
  const sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of ROOM_REFS) { if ((KEYS as string[]).includes(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和于人村的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和于人村的一间一样`); }
  /* 原来这三扇门进去的屋子（换色便利店、奶茶外卖柜台、老屋展馆） */
  for (const [k, old] of [['shop/hat', { kind: 'shop', v: 'gift' }], ['cafe/teahouse', { kind: 'cafe', v: 'tea' }], ['eatery/leicha', { kind: 'museum', v: 'old' }]] as [Key, venues.RoomRef][]) {
    const was = new Set(roomPlan(old, 0).items.filter((it) => it.layer === 'std').map((it) => it.n)), now = stdSig(planOf(k)).split('|');
    assert.ok(now.filter((n) => was.has(n)).length <= 1, `${k} 和原来那间 ${refKey(old)} 还有好几样一样的家具：${now.filter((n) => was.has(n))}`);
  }
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；长凳排得上“坐一会儿”', () => {
  for (const k of KEYS) {
    const p = planOf(k), bigs = [...bigPropsFor(p.kind), ...SIGN_PROPS], smalls = smallPropsFor(p.kind), ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, k + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${k} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    /* 门里面的地垫：贴着右墙里面一点（roomDress 的 matSpot），六种都守规矩 */
    for (const mat of DOOR_MATS) { const it = propItem(mat, p.w / 2 - 0.6, p.door, P / 2); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${mat.name}`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, k + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${k} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, k + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${k} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, k + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.n === 'bench' && s.thing.label === 'Sit a while' && !!s.seat), k + ' 的长凳排不上“坐一会儿”');
  }
});

/* 接上以后才跑：ROOM_REFS 里有了这三间（总装的人改完 venues.ts 的招牌规则和 hatshop 那一行、venueRooms.ts 的三处分派） */
const wired = KEYS.every((k) => ROOM_REFS.some((r) => refKey(r) === k));
const gankeng = LAYOUTS.gankeng().blds, doorOf = (sign: string) => gankeng.findIndex((b) => b.sign === sign);
test('接上以后：roomPlan 搭出来的就是这三间；两家凉帽手作坊进去是手作坊；黑溪的“客家酿豆腐”进去是擂茶店', { skip: !wired }, () => {
  for (const k of KEYS) for (const seed of [0, 7]) { const m = MINE[k]; assert.equal(fingerprint(roomPlan({ kind: m.kind, v: m.v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`); }
  for (const sign of ['Village Hat Shop · Straw Hats', 'Hat Workshop · Weaving Classes']) { const i = doorOf(sign); assert.ok(i >= 0, sign); const v = insideOfPlace('gankeng', 'hatshop', undefined, i); assert.ok(v); assert.deepEqual([v.kind, v.v, v.title], ['shop', 'hat', PLACE_DEFS.hatshop.name]); }
  assert.deepEqual(roomOfSign('Hakka Stuffed Tofu', 11), { kind: 'eatery', v: 'leicha' }); assert.deepEqual(roomOfSign('Teahouse · Folk Songs', 11), { kind: 'cafe', v: 'teahouse' });
  /* the pounded-tea house is now reached from Little India's Hakka Chinese restaurant (Gerrard St E), a sign-only building */
  const hakka = LAYOUTS.shuibei().blds.find((b) => b.sign === 'Hakka Chinese · Chili Chicken'); assert.ok(hakka && !hakka.place); assert.deepEqual(roomOfSign(hakka!.sign, hakka!.h), { kind: 'eatery', v: 'leicha' });
  /* 别的招牌不受影响：于人村的凉帽娃娃文创店还是手信店，普通茶馆还是茶楼 */
  assert.deepEqual(roomOfSign('Straw Hat Dolls · Crafts', 10), { kind: 'shop', v: 'gift' }); assert.equal(roomOfSign('Teahouse', 10).v, 'tearoom');
});
/* 门上的招牌（M8 的 doorRoom.ts）里有了这两行才跑：于人村“茶馆 · 听山歌”和“客家擂茶”两扇门 */
const doorWired = DOOR_RULES.some(([pl, , r]) => pl === 'tea' && r.v === 'teahouse');
test('接上以后：于人村的茶馆进去是戏台茶馆、客家擂茶进去是擂茶店；同一个场所别的门不变', { skip: !wired || !doorWired }, () => {
  /* 2026-11-27 "the sixty places": Unionville's tea room hangs "Cream Tea & Scones" now and opens the bright dessert room under its own name; no sign in the city says "Folk Songs" any more.
     The teahouse-with-a-stage row is still in the table (the room was left in the code): it is asked directly */
  assert.deepEqual(roomOfDoor('tea', 'Tea Room · Live Folk Songs', 'gankeng'), { room: { kind: 'cafe', v: 'teahouse' } }); assert.equal(doorOf('Tea Room · Live Folk Songs'), -1);
  assert.ok(!LAYOUTS.gankeng().blds.some(b=>b.place === 'tea'));
  /* Unionville's heritage house has two doors (the house museum and the old firehall with the village archives): both are the old-house museum; no door rule turns one into an eatery any more */
  for (const sign of ['Heritage House · Museum', 'Old Firehall · Village Archives']) { const i = doorOf(sign); assert.ok(i >= 0, sign); const hall = insideOfPlace('gankeng', 'hakkahouse', undefined, i); assert.ok(hall); assert.deepEqual([hall.kind, hall.v], ['museum', 'old'], sign); }
  assert.ok(!DOOR_RULES.some(([pl]) => pl === 'hakkahouse'));
  /* 全城别的奶茶店、别的老围屋门：招牌里没有“听山歌”“擂茶”的，进去都不是这两间 */
  /* 2026-11-27: most of these doors are scenery now, so the rows are asked for every such door on the streets as built; the ones still open (bubble tea in Chinatown, the tea room here) are walked into as before */
  let others = 0, open = 0;
  for (const [d, make] of Object.entries(RAW_STREETS)) { const live = LAYOUTS[d as keyof typeof LAYOUTS]().blds; make().blds.forEach((b, i) => {
    if ((b.place !== 'tea' && b.place !== 'hakkahouse') || /Folk Songs|Lei Cha/.test(b.sign || '')) return;
    const r = roomOfDoor(b.place, b.sign, d)?.room || venues.roomOfPlace(b.place); others++; assert.ok(r && r.v !== 'teahouse' && r.v !== 'leicha', `${d} 的「${b.sign}」不该进这两间`);
    if (live[i].place === b.place) { const v = insideOfPlace(d, b.place, undefined, i); open++; assert.ok(v && v.v !== 'teahouse' && v.v !== 'leicha', `${d} 的「${b.sign}」不该进这两间`); }
  }); }
  assert.ok(others >= 10, '别的奶茶店和老围屋门 ' + others); assert.equal(open, 1);
});
/* 背景声按变体走（M8 加的 soundOf、SOUND_V）：还没加的时候跳过 */
const sound = venues as unknown as { soundOf?: (kind: RoomKind, v?: string) => Amb; SOUND_V?: Partial<Record<string, Amb>> };
test('接上以后：茶馆里听得到音乐，擂茶店是人声，手作坊是安静的', { skip: !sound.soundOf || !sound.SOUND_V?.['cafe/teahouse'] }, () => {
  const soundOf = sound.soundOf!; assert.equal(soundOf('cafe', 'teahouse'), 'music'); assert.equal(soundOf('eatery', 'leicha'), 'crowd'); assert.equal(soundOf('shop', 'hat'), 'quiet');
});
