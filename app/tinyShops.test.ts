// 找換店、修鞋配钥匙、手机维修 · 贴膜、杂货 · 五金、职业介绍所五间屋子（rooms/tinyShops.ts，spec-match.md 3.5 和 4.2 的 M18）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位、有事可做），
// 再加这五间自己的：规格里钉的家具和件数；兑换窗口中间那一格是空的（看得见柜员）、四个人排着队；钥匙墙上一排排钥匙、配钥匙机上转着的刀轮、坐着修鞋的师傅；
// 压着手机的柜台、侧坐在维修工位前的师傅；五金墙、螺丝抽屉、斜靠的梯子、码成三层的油漆桶、一台饮料冷柜都没有；贴满招工单的后墙、两张登记桌、左前的 A 字招工牌。
// 最后几组等总装的人接上以后才跑（现在跳过）：屋子、街上的招牌、背景声真的指到这五间，别的招牌和芬治劳务市场不受影响。
import test from 'node:test';
import assert from 'node:assert/strict';
import { bldInside, refKey, shapeOf } from './buildings';
import { LAYOUTS } from './layouts';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import {
  BUY, CABLES, CASES, CASE_COLS, CASE_ROWS, CHALK, CUTTER_AT, CUTTER_SPIN, DESKS, DRAWER_COLS, DRAWER_FRONT, DRAWER_ROWS, FILM_PAD, FRAME, GLUE, HAMMER_HEAD, KEYS, KEY_CAPS, KEY_COLS, KEY_ROWS,
  LADDER_TILT, LAMP, PAINTS, PHONES, PIPES, RATE_ROWS, SCREEN, SELL, SHEETS, SHEET_COLS, SHEET_HEAD, SHEET_ROWS, SHOES, SHOE_PAIRS, SHOE_ROWS, SLOT, TOOLS, TOPUP_SCREEN, WINDOW_AT,
  exchangeBooth, hardwareShop, keyStall, laborAgency, phoneFix,
} from './rooms/tinyShops';
import { TOWER_SHOPS } from './towers';
import * as venues from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

type Key = 'shop/exchange' | 'shop/keys' | 'shop/phonefix' | 'shop/hardware' | 'hall/labor';
const MINE: Record<Key, { kind: venues.RoomKind; v: string; make: () => Rm }> = {
  'shop/exchange': { kind: 'shop', v: 'exchange', make: exchangeBooth }, 'shop/keys': { kind: 'shop', v: 'keys', make: keyStall }, 'shop/phonefix': { kind: 'shop', v: 'phonefix', make: phoneFix },
  'shop/hardware': { kind: 'shop', v: 'hardware', make: hardwareShop }, 'hall/labor': { kind: 'hall', v: 'labor', make: laborAgency },
};
const KEYS_ALL = Object.keys(MINE) as Key[];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, kind: venues.RoomKind, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind, v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Key, RoomPlan>();
const planOf = (k: Key): RoomPlan => { let p = BUILT.get(k); if (!p) { const m = MINE[k]; p = planFrom(m.make(), m.kind, m.v); BUILT.set(k, p); } return p; };
const named = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer));
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => named(p, n, layer).length;
const stdNames = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort();
const stdSig = (p: RoomPlan) => stdNames(p).join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = named(p, n, 'std')[0]; assert.ok(it, `${p.kind}/${p.v} 里没有${n}`); return itemFoot(it); };
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const gap = (x: number, z: number, f: Foot4) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 deg 度 */
const facing = (s: Stand, tx: number, tz: number, deg = 25) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((deg * P) / 180); };
const everyone = (p: RoomPlan) => [...p.stand, ...p.extras];
const top = (it: Item) => Math.max(...it.parts.map((x) => partBox(x)[4]));
const has = (p: RoomPlan, list: [string, Item['layer'], number][]) => { for (const [n, layer, min] of list) assert.ok(count(p, n, layer) >= min, `${p.kind}/${p.v} 的${n}(${layer}）不到 ${min} 件`); };
/** 这个人站在这件家具前面（near 以内）、面朝它（朝着它占地上离自己最近的那一点） */
const atFront = (s: Stand, f: Foot4, near = 0.6) => !s.staff && gap(s.x, s.z, f) > 0 && gap(s.x, s.z, f) < near && facing(s, Math.max(f[0], Math.min(f[2], s.x)), Math.max(f[1], Math.min(f[3], s.z)), 10);
/* 便利店那一套：这五间里一件都不该有（规格：五金店没有饮料冷柜；另外四间本来就不卖饮料） */
const STORE_STUFF = ['freezer case', 'drink fridge', 'drink cooler', 'store shelf', 'low shelf', 'ladder and bucket'];

test('五间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、顶灯照规格', () => {
  for (const k of KEYS_ALL) { const m = MINE[k]; assert.equal(fingerprint(planFrom(m.make(), m.kind, m.v)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(m.make().own, true, k + '：自己把背景人排好了（own），不走 EXTRA'); }
  const want: Record<Key, [number, number, number, number, string, string]> = {
    'shop/exchange': [8, 6.5, 3.4, 1.25, '#e8eef0', '#c7c2b8'], 'shop/keys': [9, 7, 3.2, 1.5, '#efe6d6', '#a9a59c'], 'shop/phonefix': [10, 7, 3.4, 1.5, '#eef3f8', '#cfd6dc'],
    'shop/hardware': [11, 8, 3.6, 2, '#ece7dc', '#9e9a92'], 'hall/labor': [11, 8, 3.6, 2, '#f1ebe0', '#b9b3a6'],
  };
  for (const k of KEYS_ALL) { const p = planOf(k); assert.deepEqual([p.w, p.d, p.h, p.door, p.wall, p.floor], want[k], k); assert.equal(p.walls, 'all'); assert.equal(count(p, 'overhead light'), 1, k + ' 有一盏普通顶灯'); }
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；件数、零件、会动的东西在限度里；门口 1 米空着；便利店那一套一件都没有', () => {
  for (const k of KEYS_ALL) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length <= 14, k + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, k + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${k}:${it.n} 在门口 1 米里`); }
    for (const n of STORE_STUFF) assert.equal(count(p, n), 0, `${k} 里不该有${n}`);
  }
  /* 规格写的会动的东西：只有修鞋配钥匙那片刀轮在转；别的四间没有 */
  assert.equal(planOf('shop/keys').movers.length, 1); for (const k of KEYS_ALL.filter((x) => x !== 'shop/keys')) assert.equal(planOf(k).movers.length, 0, k);
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有', () => {
  for (const k of KEYS_ALL) {
    const p = planOf(k);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, k + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, k + '：上班的两个位置排在最前面（夜里只留第一位）');
    assert.ok(p.stand.length - 2 >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1, k + ' 背景人');
  }
});

test('找換店：玻璃兑换窗口（窗下一道小槽，中间那一格空着看得见柜员）、发亮的汇率牌、验钞机；柜员在窗口里，老板在验钞机前，四个人排成一列', () => {
  const p = planOf('shop/exchange'), [wx] = WINDOW_AT;
  has(p, [['exchange window', 'std', 1], ['bill counter', 'std', 1], ['safe', 'std', 1], ['waiting chair', 'std', 1], ['Potted plant', 'std', 1], ['exchange rate board', 'wall', 1], ['licence', 'wall', 1], ['wait-here line', 'flat', 1], ['camera', 'ceil', 1]]);
  assert.equal(count(p, 'exchange window'), 1); assert.equal(count(p, 'bill counter'), 1);
  const win = named(p, 'exchange window')[0], wf = itemFoot(win); assert.ok(Math.abs(mid(wf)[0] - wx) < 1e-9 && Math.abs(mid(wf)[1] - WINDOW_AT[1]) < 1e-9, '兑换窗口在 WINDOW_AT');
  /* 玻璃框：四根立柱撑到 2.2 米以上；小槽是一块深色的扁块，贴着台面、在玻璃框的外面（客人这一侧）、在窗口正中 */
  const posts = win.parts.filter((x) => x.c === FRAME && x.s[1] >= 1.0); assert.equal(posts.length, 4, '玻璃框的四根立柱'); assert.ok(posts.every((x) => partBox(x)[4] >= 2.2));
  const slot = win.parts.find((x) => x.c === SLOT); assert.ok(slot, '窗下的小槽'); const sb = partBox(slot);
  assert.ok(sb[1] >= 1.0 && sb[4] <= 1.1, '小槽贴着台面'); assert.ok(sb[2] > Math.max(...posts.map((x) => partBox(x)[5])), '小槽在玻璃框外面'); assert.ok(Math.abs((sb[0] + sb[3]) / 2 - wx) < 0.05, '小槽在窗口正中');
  /* 中间那一格是空的：1.2–2.2 米高、窗口正中左右 0.4 米里没有一个零件（屋里画不出透明的玻璃，挡上了就看不见柜员） */
  assert.ok(!win.parts.some((x) => { const b = partBox(x); return b[0] < wx + 0.4 && b[3] > wx - 0.4 && b[1] < 2.2 && b[4] > 1.2; }), '窗口中间那一格挡住了柜员');
  /* 汇率牌：贴后墙、整块高过窗口的门头；五行，每行一道红的（买入）一道绿的（卖出），都亮着 */
  const board = named(p, 'exchange rate board')[0], header = top(win);
  for (const x of board.parts) { const b = partBox(x); assert.ok(b[2] < -p.d / 2 + 0.1, '汇率牌贴后墙'); assert.ok(b[1] >= header - 0.02, '汇率牌高过窗口的门头'); }
  assert.equal(board.parts.filter((x) => x.glow && x.c === BUY).length, RATE_ROWS); assert.equal(board.parts.filter((x) => x.glow && x.c === SELL).length, RATE_ROWS); assert.ok(RATE_ROWS >= 4);
  /* 柜员（行当表第一位）在窗口里面、正对着中间那一格、面朝外；老板在验钞机那张小桌前、面朝它；验钞机亮着读数屏；保险柜也在柜台后面 */
  const desk = footOfName(p, 'bill counter'), safe = footOfName(p, 'safe'), [teller, boss] = p.stand;
  assert.ok(named(p, 'bill counter')[0].parts.some((x) => x.glow), '验钞机亮着读数屏');
  assert.ok(teller.z < wf[1] && Math.abs(teller.x - wx) < 0.4 && (teller.ry || 0) === 0 && !teller.on, '柜员在窗口里面朝外站着');
  assert.ok(boss.z < wf[1] && boss.z > desk[3] && gap(boss.x, boss.z, desk) < 0.6 && facing(boss, mid(desk)[0], mid(desk)[1], 10), '老板在验钞机前点钱');
  assert.ok(desk[3] < wf[1] && safe[3] < wf[1], '验钞机和保险柜都在柜台后面');
  /* 排队：四个人（有名有姓的客人）站成一列，正对着窗口、面朝它；第一个在一米线里面递东西，后面三个在一米线外，前后隔 0.5–1 米 */
  const line = itemFoot(named(p, 'wait-here line')[0]), queue = p.stand.filter((s) => !s.staff && !s.on && Math.abs(s.x - wx) < 1e-9).sort((a, b) => a.z - b.z);
  assert.equal(queue.length, 4, '窗口前排着四个人'); for (const s of queue) assert.equal(s.ry, P, '排队的面朝窗口');
  assert.ok(queue[0].z - wf[3] < 0.6 && queue[0].z < line[1], '第一个站在窗口前、一米线里面'); for (const s of queue.slice(1)) assert.ok(s.z > line[3], '后面三个在一米线外等');
  for (let i = 1; i < 4; i++) { const d = queue[i].z - queue[i - 1].z; assert.ok(d >= 0.5 && d <= 1.0, `第 ${i} 个和前一个隔 ${d}`); }
  /* 等候椅靠左墙，上面坐着人 */
  const bench = footOfName(p, 'waiting chair'); assert.ok(bench[0] < -p.w / 2 + 0.2, '等候椅靠左墙');
  assert.ok(everyone(p).filter((s) => s.a === 'Sitting' && s.on && gap(s.x, s.z, bench) < 1e-9).length >= 2, '等候椅上坐着人');
});

test('修鞋配钥匙：钥匙墙上五排钥匙、配钥匙机上一片飞快转着的刀轮、矮矮的修鞋台、补鞋机、一架修好的鞋；配钥匙的站着，修鞋的坐在小板凳上，四个等着的', () => {
  const p = planOf('shop/keys');
  has(p, [['key wall', 'std', 1], ['key cutting machine', 'std', 1], ['cobbler bench', 'std', 1], ['shoe rack', 'std', 1], ['shoe stitcher', 'std', 1], ['plastic stool', 'std', 2], ['key lightbox', 'wall', 1], ['price board', 'wall', 1]]);
  for (const n of ['key wall', 'key cutting machine', 'cobbler bench', 'shoe rack']) assert.equal(count(p, n), 1, n); assert.equal(count(p, 'plastic stool'), 2, '两张小板凳');
  /* 钥匙墙：靠后墙，五排十二把钥匙坯（细的钥匙身三种金属色，每把一个彩色胶套） */
  const wall = named(p, 'key wall')[0], wallF = itemFoot(wall); assert.ok(wallF[1] < -p.d / 2 + 0.01, '钥匙墙靠后墙');
  const blades = wall.parts.filter((x) => x.g === 'box' && KEYS.includes(x.c) && x.s[0] < 0.03), caps = wall.parts.filter((x) => x.g === 'box' && KEY_CAPS.includes(x.c) && Math.abs(x.s[0] - 0.05) < 1e-9);
  assert.equal(blades.length, KEY_ROWS * KEY_COLS); assert.equal(caps.length, KEY_ROWS * KEY_COLS); assert.equal(new Set(blades.map((x) => x.c)).size, KEYS.length); assert.ok(KEY_ROWS * KEY_COLS >= 40);
  /* 刀轮：配钥匙机正上方、台面以上，原地飞快地转；一片半径 0.1 米以内的小圆刀（按外包盒的角量，转起来扫不出 0.13 米） */
  const machine = footOfName(p, 'key cutting machine'), [mv] = p.movers; assert.deepEqual(mv.a, CUTTER_AT); assert.deepEqual(mv.a, mv.b, '刀轮原地转');
  assert.ok(mv.spin === CUTTER_SPIN && CUTTER_SPIN >= 5, '刀轮转得快'); assert.ok(mv.a[0] > machine[0] && mv.a[0] < machine[2] && mv.a[2] > machine[1] && mv.a[2] < machine[3], '刀轮在配钥匙机上');
  const table = named(p, 'key cutting machine')[0].parts.reduce((a, b) => (a.s[0] * a.s[2] >= b.s[0] * b.s[2] ? a : b)); assert.ok(mv.a[1] + Math.min(...mv.parts.map((x) => partBox(x)[1])) > partBox(table)[4], '刀轮在台面上方');
  assert.ok(Math.max(...mv.parts.map((x) => { const b = partBox(x); return Math.max(Math.hypot(b[0], b[2]), Math.hypot(b[0], b[5]), Math.hypot(b[3], b[2]), Math.hypot(b[3], b[5])); })) <= 0.13, '刀轮不大');
  assert.ok(mv.parts.some((x) => x.g === 'cyl' && x.s[0] <= 0.1 && x.s[1] <= 0.03), '刀轮是一片扁扁的圆刀');
  /* 配钥匙的师傅（行当表第一位）站在钥匙墙和机器之间、面朝外；修鞋的师傅坐在修鞋台后面的小板凳上、面朝外 */
  const bench = footOfName(p, 'cobbler bench'), benchIt = named(p, 'cobbler bench')[0], [smith, cobbler] = p.stand;
  assert.ok(!smith.on && smith.a !== 'Sitting' && (smith.ry || 0) === 0 && smith.z > wallF[3] && smith.z < machine[1] && smith.x > machine[0] && smith.x < machine[2], '配钥匙的师傅站在钥匙墙和机器之间');
  assert.ok(cobbler.a === 'Sitting' && cobbler.on && gap(cobbler.x, cobbler.z, bench) < 1e-9 && (cobbler.ry || 0) === 0, '修鞋师傅坐在修鞋台后的小板凳上');
  /* 修鞋台是矮台（最高的是鞋楦上那只鞋，不到 1 米）：台上一罐黄胶水、一根铁鞋楦顶着一只鞋 */
  assert.ok(top(benchIt) < 1.0 && top(benchIt) > 0.85, '矮台，鞋楦上顶着一只鞋'); assert.ok(benchIt.parts.some((x) => x.g === 'cyl' && x.c === GLUE), '胶水罐'); assert.ok(benchIt.parts.some((x) => x.g === 'sph' && partBox(x)[1] > 0.85), '鞋楦上的鞋');
  /* 鞋架：靠后墙，四层、每层五双修好的鞋，每双夹着一张取鞋单 */
  const rack = named(p, 'shoe rack')[0]; assert.ok(itemFoot(rack)[1] < -p.d / 2 + 0.01, '鞋架靠后墙');
  assert.equal(rack.parts.filter((x) => x.g === 'sph' && SHOES.includes(x.c)).length, SHOE_ROWS * SHOE_PAIRS * 2); assert.equal(rack.parts.filter((x) => x.c === '#fafafa').length, SHOE_ROWS * SHOE_PAIRS);
  /* 钥匙灯箱贴后墙、亮着 */
  const sign = named(p, 'key lightbox')[0]; assert.ok(sign.parts.filter((x) => x.glow).length >= 4 && sign.parts.every((x) => partBox(x)[2] < -p.d / 2 + 0.1 && partBox(x)[1] >= 1.9));
  /* 客人：一个站在配钥匙机前等钥匙，一个光着脚坐在塑料凳上、面朝修鞋师傅，一个在修鞋台前递鞋 */
  const guests = p.stand.filter((s) => !s.staff), stools = named(p, 'plastic stool').map(itemFoot);
  assert.ok(guests.some((s) => atFront(s, machine)), '有人在配钥匙机前等');
  assert.ok(guests.some((s) => s.a === 'Sitting' && stools.some((f) => gap(s.x, s.z, f) < 1e-9) && facing(s, cobbler.x, cobbler.z, 5)), '有人坐着等鞋、看着师傅修');
  assert.ok(guests.some((s) => atFront(s, bench) && s.hold === 'bag'), '有人在修鞋台前递鞋');
});

test('手机维修 · 贴膜：压着一排手机的玻璃柜台、靠左墙的维修工位（放大镜台灯亮着）、贴膜台、手机壳墙、话费充值机；两位师傅都坐着，四个客人', () => {
  const p = planOf('shop/phonefix'), X = p.w / 2;
  has(p, [['repair counter', 'std', 1], ['repair desk', 'std', 1], ['screen protector station', 'std', 1], ['phone case wall', 'std', 1], ['top-up kiosk', 'std', 1], ['waiting chair', 'std', 1], ['Potted plant', 'std', 1], ['price lightbox', 'wall', 1]]);
  for (const n of ['repair counter', 'repair desk', 'screen protector station', 'phone case wall', 'top-up kiosk']) assert.equal(count(p, n), 1, n);
  /* 手机壳墙：靠后墙，五排十二个壳子，八种以上颜色 */
  const cw = named(p, 'phone case wall')[0], cases = cw.parts.filter((x) => CASES.includes(x.c) && Math.abs(x.s[0] - 0.12) < 1e-9);
  assert.ok(itemFoot(cw)[1] < -p.d / 2 + 0.01, '手机壳墙靠后墙'); assert.equal(cases.length, CASE_ROWS * CASE_COLS); assert.ok(new Set(cases.map((x) => x.c)).size >= 8);
  /* 维修柜台：台面上平放着一排七部手机（扁的、在同一条线上），至少三部亮着屏 */
  const counter = named(p, 'repair counter')[0], cf = itemFoot(counter), phones = counter.parts.filter((x) => PHONES.includes(x.c) && x.s[1] <= 0.01);
  assert.equal(phones.length, PHONES.length); assert.equal(new Set(phones.map((x) => x.p[2])).size, 1, '手机排成一排'); assert.ok(phones.every((x) => partBox(x)[1] >= 0.94), '手机平放在台面上');
  assert.ok(counter.parts.filter((x) => x.glow && x.c === SCREEN).length >= 3, '有的手机亮着屏');
  /* 维修工位靠左墙；台灯的放大镜那一圈亮着；修手机的师傅（行当表第一位）坐在工位前、面朝左墙（侧对着镜头） */
  const desk = named(p, 'repair desk')[0], df = itemFoot(desk), [fixer, filmer] = p.stand;
  assert.ok(df[0] < -X + 0.11, '维修工位靠左墙'); assert.ok(desk.parts.some((x) => x.glow && x.c === LAMP), '放大镜台灯亮着');
  assert.ok(fixer.a === 'Sitting' && fixer.on && gap(fixer.x, fixer.z, df) < 1e-9 && facing(fixer, -X, fixer.z, 5), '修手机的师傅坐在维修工位前');
  /* 贴膜台上一块亮着的无尘灯板；贴膜的坐在台后、面朝外 */
  const film = named(p, 'screen protector station')[0], ff = itemFoot(film); assert.ok(film.parts.some((x) => x.glow && x.c === FILM_PAD), '无尘灯板');
  assert.ok(filmer.a === 'Sitting' && filmer.on && gap(filmer.x, filmer.z, ff) < 1e-9 && (filmer.ry || 0) === 0, '贴膜的坐在贴膜台后');
  /* 话费充值机亮着屏；客人：柜台前一个、贴膜台前一个、充值机前一个、等候椅上坐一个 */
  const kiosk = footOfName(p, 'top-up kiosk'), chairs = footOfName(p, 'waiting chair'), guests = p.stand.filter((s) => !s.staff);
  assert.ok(named(p, 'top-up kiosk')[0].parts.some((x) => x.glow && x.c === TOPUP_SCREEN), '充值机亮着屏');
  assert.ok(guests.some((s) => atFront(s, cf)), '柜台前有人'); assert.ok(guests.some((s) => atFront(s, ff)), '贴膜台前有人看着'); assert.ok(guests.some((s) => atFront(s, kiosk, 0.7)), '充值机前有人');
  assert.ok(guests.some((s) => s.a === 'Sitting' && gap(s.x, s.z, chairs) < 1e-9), '等候椅上坐着人');
});

test('杂货 · 五金：五金墙挂满锤子扳手、螺丝抽屉柜、水管架、电线卷、斜靠的梯子、码成三层的油漆桶、杂货架、收银台，没有饮料冷柜；老板拿着扳手给人讲，店员收银', () => {
  const p = planOf('shop/hardware');
  has(p, [['hardware wall', 'std', 1], ['screw drawer cabinet', 'std', 1], ['plumbing pipe rack', 'std', 1], ['cable spool', 'std', 1], ['ladder', 'std', 1], ['paint can pile', 'std', 1], ['sundries shelf', 'std', 1], ['checkout counter', 'std', 1], ['plastic stool', 'std', 1], ['shop sign', 'wall', 1]]);
  for (const n of ['hardware wall', 'screw drawer cabinet', 'plumbing pipe rack', 'cable spool', 'ladder', 'paint can pile']) assert.equal(count(p, n), 1, n);
  /* 五金墙：靠后墙、4 米宽；锤子在最上面一排；挂着的工具一件不少 */
  const tw = named(p, 'hardware wall')[0], twf = itemFoot(tw), heads = tw.parts.filter((x) => x.c === HAMMER_HEAD);
  assert.ok(twf[1] < -p.d / 2 + 0.02 && twf[2] - twf[0] >= 3.9, '五金墙靠后墙、够宽'); assert.equal(heads.length, TOOLS.hammer);
  assert.equal(tw.parts.length - 3, 2 * (TOOLS.hammer + TOOLS.wrench + TOOLS.saw + TOOLS.pliers) + TOOLS.tape, '挂着的工具'); assert.ok(TOOLS.hammer + TOOLS.wrench + TOOLS.saw + TOOLS.pliers + TOOLS.tape >= 20);
  /* 工具都挂在洞洞板上：在下面那截木柜的上方、洞洞板的前面 */
  const board = tw.parts[2], bb = partBox(board); for (const x of tw.parts.slice(3)) { const b = partBox(x); assert.ok(b[1] >= bb[1] && b[4] <= bb[4] && b[5] > bb[5] - 0.01, '工具挂在洞洞板上'); }
  /* 螺丝抽屉柜：靠后墙，八排六格，每格一个彩色拉手 */
  const dr = named(p, 'screw drawer cabinet')[0]; assert.ok(itemFoot(dr)[1] < -p.d / 2 + 0.01); assert.equal(dr.parts.filter((x) => x.c === DRAWER_FRONT).length, DRAWER_ROWS * DRAWER_COLS); assert.equal(dr.parts.length, 2 + 2 * DRAWER_ROWS * DRAWER_COLS);
  /* 水管架：十二根躺着的长水管，三种颜色；电线卷：四个电线盘 */
  const pipes = named(p, 'plumbing pipe rack')[0].parts.filter((x) => x.g === 'cyl' && x.rz === P / 2 && PIPES.includes(x.c) && x.s[1] >= 2); assert.equal(pipes.length, 12); assert.equal(new Set(pipes.map((x) => x.c)).size, 3);
  assert.equal(named(p, 'cable spool')[0].parts.filter((x) => x.g === 'cyl' && x.rz === P / 2 && CABLES.includes(x.c) && x.s[0] >= 0.2).length, CABLES.length);
  /* 梯子：两根梯帮都斜着、顶往后墙倒；脚离墙半米以上，顶贴着墙、高过 2.3 米；八根横档 */
  const lad = named(p, 'ladder')[0], lf = itemFoot(lad), rails = lad.parts.filter((x) => x.s[1] >= 2);
  assert.equal(rails.length, 2); assert.ok(rails.every((x) => x.rx === -LADDER_TILT), '梯帮斜着'); assert.equal(lad.parts.length - 2, 8, '八根横档');
  assert.ok(lf[1] < -p.d / 2 + 0.05 && lf[3] > -p.d / 2 + 0.5 && top(lad) > 2.3, '斜靠在后墙上');
  /* 顶上那一头离后墙比脚近：把梯帮的上端、下端照它真的转角（rx）转一下，比 z */
  for (const x of rails) { const a = x.rx || 0, half = x.s[1] / 2, zTop = x.p[2] + half * Math.sin(a), zFoot = x.p[2] - half * Math.sin(a); assert.ok(zTop < zFoot - 0.3, '顶往后墙倒'); assert.ok(zTop - partBox(x)[2] < 0.05, '顶贴着后墙那一侧'); }
  /* 油漆桶堆：九桶码成三层（6、2、1），白桶身，盖子各种颜色 */
  const bodies = named(p, 'paint can pile')[0].parts.filter((x) => x.g === 'cyl' && x.c === '#f4f4f1' && Math.abs(x.s[0] - 0.16) < 1e-9), tiers = new Map<number, number>();
  for (const x of bodies) { const y = Math.round(partBox(x)[1] * 100) / 100; tiers.set(y, (tiers.get(y) || 0) + 1); }
  assert.deepEqual([...tiers].sort((a, b) => a[0] - b[0]).map(([, n]) => n), [6, 2, 1], '三层：6、2、1'); assert.ok(PAINTS.length >= 5);
  /* 人：店员（行当表第一位）在收银台和右墙之间、面朝屋里；老板拿着扳手站在五金墙前，对面一个客人面朝他 */
  const till = footOfName(p, 'checkout counter'), [clerk, boss] = p.stand, guests = p.stand.filter((s) => !s.staff);
  assert.ok(till[2] > p.w / 2 - 1.5 && clerk.x > till[2] && gap(clerk.x, clerk.z, till) < 0.6 && clerk.ry === -P / 2, '店员在收银台后面');
  assert.ok(boss.hold === 'wrench' && boss.z > twf[3] && gap(boss.x, boss.z, twf) < 0.7, '老板拿着扳手站在五金墙前');
  assert.ok(guests.some((s) => Math.hypot(s.x - boss.x, s.z - boss.z) < 1.0 && facing(s, boss.x, boss.z, 5) && facing(boss, s.x, s.z, 5)), '老板和一个客人面对面讲');
  /* 三个客人各在一样东西前：水管架、电线卷、收银台 */
  for (const n of ['plumbing pipe rack', 'cable spool', 'checkout counter']) assert.ok(guests.some((s) => atFront(s, footOfName(p, n))), `${n}前有客人`);
});

test('职业介绍所：后墙贴满招工单、两张登记桌后各坐一位中介、左前两块 A 字招工牌、小黑板、左墙一排塑料凳上坐着等活的，两个人站着看招工单，一个在桌前填表', () => {
  const p = planOf('hall/labor'), X = p.w / 2, Z = p.d / 2;
  has(p, [['registration table', 'std', 2], ['hiring sandwich board', 'std', 2], ['small chalkboard', 'std', 1], ['plastic stool', 'std', 4], ['water cooler', 'std', 1], ['job posting wall', 'wall', 1], ['red banner', 'wall', 1]]);
  assert.equal(count(p, 'registration table'), 2); assert.equal(count(p, 'hiring sandwich board'), 2);
  /* 招工单墙：贴后墙，四排二十二张，每隔一张顶上一道红条；横着盖住后墙的六成以上 */
  const sw = named(p, 'job posting wall')[0], sheets = sw.parts.filter((x) => SHEETS.includes(x.c) && Math.abs(x.s[2] - 0.05) < 1e-9), heads = sw.parts.filter((x) => x.c === SHEET_HEAD);
  assert.equal(sheets.length, SHEET_ROWS * SHEET_COLS); assert.equal(heads.length, (SHEET_ROWS * SHEET_COLS) / 2); assert.ok(sw.parts.every((x) => partBox(x)[2] < -Z + 0.1), '招工单贴后墙');
  assert.ok(Math.max(...sw.parts.map((x) => partBox(x)[3])) - Math.min(...sw.parts.map((x) => partBox(x)[0])) >= 0.6 * p.w, '招工单贴满了后墙');
  /* 两位中介（上班的）各坐一张登记桌、面朝外 */
  const desks = named(p, 'registration table').map(itemFoot), [a, b] = p.stand;
  for (const s of [a, b]) assert.ok(s.a === 'Sitting' && s.on && (s.ry || 0) === 0 && desks.some((f) => gap(s.x, s.z, f) < 1e-9), '中介坐在登记桌后');
  assert.notEqual(desks.findIndex((f) => gap(a.x, a.z, f) < 1e-9), desks.findIndex((f) => gap(b.x, b.z, f) < 1e-9), '两位各坐一张');
  desks.forEach((f, i) => assert.ok(Math.abs(mid(f)[0] - DESKS[i][0]) < 1e-9, '登记桌在 DESKS'));
  /* 有人站在登记桌前填表；两个人站在后墙前 0.8 米以内、面朝招工单 */
  const guests = p.stand.filter((s) => !s.staff);
  assert.ok(guests.some((s) => !s.on && desks.some((f) => atFront(s, f))), '有人在桌前填表');
  assert.equal(guests.filter((s) => !s.on && s.z < -Z + 0.8 && s.ry === P).length, 2, '两个人站着看招工单');
  /* A 字招工牌：两块都在左前（屋子的左半、前半），板子是斜着立的 */
  for (const it of named(p, 'hiring sandwich board')) { const [x, z] = mid(itemFoot(it)); assert.ok(x < 0 && z > 0, '招工牌立在左前'); assert.ok(it.parts.filter((q) => q.rx).length >= 2, 'A 字架的两块板是斜的'); }
  /* 小黑板：面朝外，板上至少四道白粉笔 */
  assert.ok(named(p, 'small chalkboard')[0].parts.filter((x) => x.c === CHALK && x.s[2] <= 0.01).length >= 4, '小黑板上写着字（白粉笔的横线）');
  /* 塑料凳：一排靠左墙（同一个 x），上面坐着三个等活的 */
  const stools = named(p, 'plastic stool').map(itemFoot); assert.equal(new Set(stools.map((f) => mid(f)[0])).size, 1, '塑料凳排成一排'); assert.ok(stools.every((f) => f[0] < -X + 0.5), '塑料凳靠左墙');
  assert.ok(everyone(p).filter((s) => s.a === 'Sitting' && s.on && stools.some((f) => gap(s.x, s.z, f) < 1e-9)).length >= 3, '三个坐着等活的');
});

/* 原来这几扇门进去的屋子占地的家具（venueRooms.ts 现在的样子，照 roomPlan 抄下来）：接线以后修鞋配钥匙、五金店那一间 roomPlan 拿到的就是新的了，所以写死在这里 */
const OLD = { bank: ['queue ticket machine', 'ATM', 'form desk', 'counter', 'advisor desk', 'waiting chair', 'Potted plant'], phones: ['small cart', 'island case', 'counter', 'cardboard box', 'repair bench', 'store shelf', 'parts cabinet'], jobs: ['queue ticket machine', 'plastic stool', 'job board', 'sign-in desk', 'service window', 'interview table', 'water cooler'],
  hardware: ['freezer case', 'checkout counter', 'ladder and bucket', 'low shelf', 'store shelf'] };
test('一间一个样子：占地家具的名字和全城别的每一间都不一样，五间之间也不一样；摆法也不同；和原来那间最多共用一两样', () => {
  const sigs = KEYS_ALL.map((k) => stdSig(planOf(k))), shapes = KEYS_ALL.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 5); assert.equal(new Set(shapes).size, 5);
  for (const r of venues.ROOM_REFS) { if ((KEYS_ALL as string[]).includes(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这五间里的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这五间里的一间一样`); }
  /* 找換店原来是整间银行，三家修手机的原来是五个档口的手机市场，修鞋配钥匙和五金店原来是便利店多一把梯子，日结、职业介绍原来是整间芬治劳务市场 */
  const same = (k: Key, old: string[]) => stdNames(planOf(k)).filter((n) => old.includes(n));
  assert.deepEqual(same('shop/exchange', OLD.bank), ['waiting chair', 'Potted plant'].sort()); assert.deepEqual(same('shop/phonefix', OLD.phones), []); assert.deepEqual(same('shop/keys', OLD.hardware), []);
  assert.deepEqual(same('shop/hardware', OLD.hardware), ['checkout counter']); assert.deepEqual(same('hall/labor', OLD.jobs), ['plastic stool', 'water cooler'].sort());
});

/** 装扮的档数（roomDress 的 CAP，照 layoutOf 的算法另算一遍）：2 × 大件 × 贴墙空位 × 小件 × 地面空位 × 地垫 × 墙色 × 地色，空位各最多用 4 个 */
function capOf(p: RoomPlan): number {
  const ws = wallSpots(p).slice(0, 4), fs = floorSpots(p, ws).slice(0, 4);
  return 2 * (ws.length ? Math.max(1, bigPropsFor(p.kind).length) : 1) * Math.max(1, ws.length) * (fs.length ? Math.max(1, smallPropsFor(p.kind).length) : 1) * Math.max(1, fs.length) * DOOR_MATS.length * WALL_TINTS.length * FLOOR_TINTS.length;
}
test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；每间都坐得下歇一会儿；地图上的五金店档数够用', () => {
  for (const k of KEYS_ALL) {
    const p = planOf(k), bigs = [...bigPropsFor(p.kind), ...SIGN_PROPS], smalls = smallPropsFor(p.kind), ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, k + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${k} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const mat of DOOR_MATS) { const it = propItem(mat, p.w / 2 - 0.6, p.door, P / 2); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${k}:${mat.name}`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, k + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${k} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, k + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${k} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length >= 1 && spotsOf(m).length <= 6, k + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.label === 'Sit a while'), k + ' 排不上「坐一会儿」'); assert.ok(!sp.some((s) => s.thing.label === 'Buy water'), k + '：没有冷柜，也就排不上“买瓶水”');
    assert.ok(capOf(p) >= 256, `${k} 的 CAP 只有 ${capOf(p)}`);
  }
  /* 大地图上的“五金店”（towers.ts）用的就是重搭的这一间：每个格子一个编号，要 CAP ≥ 256 + 12,032（roomDress.test 的 TOWER_REFS） */
  const tower = TOWER_SHOPS.find(([t]) => t === 'Hardware Store'); assert.ok(tower); assert.deepEqual(tower[1], { kind: 'shop', v: 'hardware' });
  const cap = capOf(planOf('shop/hardware')); assert.ok(cap >= 12288 && cap % 7919 !== 0, `shop/hardware 的 CAP 只有 ${cap}`);
});

/* 接上以后才跑：ROOM_REFS 里有了这四间新的（总装的人改完 venues.ts 的招牌规则、venueRooms.ts 的分派） */
const NEW: Key[] = ['shop/exchange', 'shop/keys', 'shop/phonefix', 'hall/labor'];
const wired = NEW.every((k) => venues.ROOM_REFS.some((r) => refKey(r) === k));
/** 全城挂着这块招牌的楼：[片区, 第几栋] */
const signAt = (sign: string): [string, number][] => Object.entries(LAYOUTS).flatMap(([d, make]) => make().blds.flatMap((b, i): [string, number][] => (b.sign === sign ? [[d, i]] : [])));
/** 街上只挂招牌的这八栋楼，进去该是哪间（spec-match.md 2.2 第 31、43 名） */
const STREET: [string, string, Key][] = [['hk', 'Currency Exchange', 'shop/exchange'], /* Parkdale (Queen St W) no longer has the shoe-repair-and-keys booth or the phone-repair shop: shop/keys is reached by its sign rule only (checked below) */
  ['longhua', 'Top-Up · Phone Repair', 'shop/phonefix'], ['longhua', 'Temp Agency · Daily Pay', 'hall/labor'], ['shuibei', 'Currency Exchange · Money Transfer', 'shop/exchange']]; /* St. Lawrence Market (Front St E) and the Distillery District no longer have a phone-screen booth or a hardware store */
test('接上以后：roomPlan 搭出来的就是这五间；街上那八栋楼进去是对的屋子、顶上写着招牌；别的招牌、芬治劳务市场、手机城不受影响；背景声对', { skip: !wired }, () => {
  for (const k of KEYS_ALL) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: MINE[k].kind, v: MINE[k].v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`);
  for (const [d, sign, k] of STREET) {
    const at = signAt(sign); assert.equal(at.length, 1, sign); assert.equal(at[0][0], d, sign);
    const v = bldInside(d, at[0][1]); assert.ok(v, sign); assert.deepEqual([refKey(v), v.title], [k, sign], sign);
  }
  /* 全城只挂招牌的楼里，进这四间新屋子的正好就是上面七栋；没有一个场所直接指到它们 */
  const got: string[] = []; for (const [d, make] of Object.entries(LAYOUTS)) make().blds.forEach((b, i) => { if (b.place) return; const r = refKey(venues.roomOfSign(b.sign, b.h)); if ((NEW as string[]).includes(r)) got.push(`${d}:${i}`); });
  assert.deepEqual(got.sort(), STREET.filter(([, , k]) => k !== 'shop/hardware').map(([d, sign]) => `${d}:${signAt(sign)[0][1]}`).sort());
  for (const r of Object.values(venues.PLACE_ROOM)) assert.ok(!(NEW as string[]).includes(refKey(r)), refKey(r));
  /* 招牌的几种写法 */
  for (const [sign, k] of [['Currency Exchange Shop', 'shop/exchange'], ['Money Exchange', 'shop/exchange'], ['Keys Cut', 'shop/keys'], ['Shoe Repair', 'shop/keys'], ['Screen Protectors', 'shop/phonefix'], ['Cell Repair', 'shop/phonefix'], ['Daily pay', 'hall/labor'], ['Hardware Store', 'shop/hardware']] as [string, Key][])
    assert.equal(refKey(venues.roomOfSign(sign, 12)), k, sign);
  /* 别的不受影响：芬治劳务市场还是那间大厅，手机城还是档口，银行还是银行，大药房、士多照旧 */
  const sanhe = insideOfPlace('longhua', 'sanhe'); assert.ok(sanhe); assert.equal(refKey(sanhe), 'hall/jobs');
  for (const [sign, k] of [['Phone City', 'market/phones'], ['Bank', 'bank'], ['Pharmacy', 'shop/pharmacy'], ['Corner Store', 'shop']]) assert.equal(refKey(venues.roomOfSign(sign, 12)), k, sign);
  /* 背景声：修鞋配钥匙是机器声（刀轮在转），职业介绍所是人声，另外三间安静 */
  assert.equal(venues.soundOf('shop', 'keys'), 'machine'); assert.equal(venues.soundOf('hall', 'labor'), 'crowd');
  for (const v of ['exchange', 'phonefix', 'hardware']) assert.equal(venues.soundOf('shop', v), 'quiet', v);
});
