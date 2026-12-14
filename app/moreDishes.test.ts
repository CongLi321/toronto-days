// 砂锅粥、麻辣烫、轻食简餐、主题餐厅四间馆子（rooms/moreDishes.ts，spec-match.md 3.5 的 M24 四行和 4.2 的 M24）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位、能用的点），
// 再加这四间自己的：规格里钉的家具和件数、师傅守着炉子和锅、拎篮子夹菜的站在冷柜前、白领坐在高脚桌上对着电脑、鱼在鱼缸墙里游、坐着吃的人都坐在凳子上朝着桌子。
// 最后三组等总装的人接上以后才跑（现在跳过）：roomPlan 给的就是这四间；招牌、场所、门上的招牌都指到它们；砂锅粥是滋滋的炉火声，轻食是安静的。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { PLACE_DEFS } from './data';
import { DOOR_RULES, roomOfDoor } from './doorRoom';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm, type Stand } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BOOTHS, BOOTH_BACK, BOOTH_SIDE, BOOTH_TABLE_Z, COLD_W, FAST_DZ, FAST_TABLES, FOLD_DX, FOLD_DZ, FOLD_TABLES, FOOD, GREENS, HIGH_DZ, HIGH_TABLES, POT_X, SALAD_BAR, STOOL_Y, STOVE, TANK, VEG,
  congeeRoom, malatangRoom, saladBar, themeRestaurant } from './rooms/moreDishes';
import { ROOM_REFS, ROOM_SOUND, SOUND_V, roomOfPlace, roomOfSign, soundOf } from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

type V = 'congee' | 'malatang' | 'salad' | 'theme';
const MINE: Record<V, () => Rm> = { congee: congeeRoom, malatang: malatangRoom, salad: saladBar, theme: themeRestaurant };
const VARIANTS: V[] = ['congee', 'malatang', 'salad', 'theme'];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'eatery', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<V, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v](), v); BUILT.set(v, p); } return p; };
const named = (p: RoomPlan, n: string, layer: Item['layer'] = 'std') => p.items.filter((it) => it.n === n && it.layer === layer);
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = named(p, n)[0]; assert.ok(it, `eatery/${p.v} 里没有${n}`); return itemFoot(it); };
const rectGap = (a: Foot4, b: Foot4) => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
const everyone = (p: RoomPlan): Stand[] => [...p.stand, ...p.extras];
const seated = (p: RoomPlan) => everyone(p).filter((s) => s.a === 'Sitting' && s.on);
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
/** 面朝一件家具：朝着它占地里离自己最近的那一点 */
const facingFoot = (s: Stand, f: Foot4) => facing(s, Math.max(f[0], Math.min(f[2], s.x)), Math.max(f[1], Math.min(f[3], s.z)));
/** 快餐店那一套家具：这四间一样都不该留 */
const LEFTOVER = ['food pass', 'dining table', 'sterilizer cabinet', 'small table', 'kitchen window'];
const r2 = (n: number) => Math.round(n * 100) / 100;

/** 一个座位：坐的人在哪、朝哪，面前那张桌子的桌面（占地） */
interface Seat { x: number; z: number; ry: number; top: Foot4 }
/** 每间屋子里排好的座位，照文件里导出的桌子位置算：屋子里坐着的人得一个个落在这些座位上 */
function seatsOf(v: V): Seat[] {
  const mk = (top: Foot4, list: [number, number, number][]): Seat[] => list.map(([x, z, ry]) => ({ x, z, ry, top }));
  if (v === 'congee') return FOLD_TABLES.flatMap(([x, z]) => mk([x - 0.5, z - 0.35, x + 0.5, z + 0.35], [[x, r2(z - FOLD_DZ), 0], [x, r2(z + FOLD_DZ), P], [r2(x - FOLD_DX), z, P / 2], [r2(x + FOLD_DX), z, -P / 2]]));
  if (v === 'malatang') return FAST_TABLES.flatMap(([x, z]) => mk([x - 0.5, z - 0.35, x + 0.5, z + 0.35], [[x, r2(z - FAST_DZ), 0], [x, r2(z + FAST_DZ), P]]));
  if (v === 'salad') return HIGH_TABLES.flatMap(([x, z]) => mk([x - 1.5, z - 0.35, x + 1.5, z + 0.35], [-1, 0, 1].flatMap((dx): [number, number, number][] => [[r2(x + dx), r2(z - HIGH_DZ), 0], [r2(x + dx), r2(z + HIGH_DZ), P]])));
  const [bbx, bbz] = BOOTH_BACK, [ssx, ssz] = BOOTH_SIDE;
  return BOOTHS.flatMap(([x, z]) => { const tz = z + BOOTH_TABLE_Z; return mk([x - 0.38, tz - 0.38, x + 0.38, tz + 0.38], [[r2(x - bbx), r2(z + bbz), 0], [r2(x + bbx), r2(z + bbz), 0], [r2(x - ssx), r2(z + ssz), P / 2], [r2(x + ssx), r2(z + ssz), -P / 2]]); });
}

test('四间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照这份设计，自己排背景人', () => {
  const SPEC: Record<V, [number, number, number, string, string, RoomPlan['light'], boolean]> = {
    congee: [12, 8, 3.4, '#efe6d6', '#8f8a80', { amb: 1.1, point: 8, tint: '#ffe7c2' }, true], malatang: [12, 8, 3.4, '#fbf1e4', '#c4bdb1', { amb: 1.2, point: 8, tint: '#fff6ea' }, true],
    salad: [12, 8, 3.6, '#f3f5ee', '#d8c3a5', { amb: 1.25, point: 8, tint: '#f8fff2' }, true], theme: [14, 9, 4.2, '#cfe8f3', '#2d4f6c', { amb: 0.95, point: 7, tint: '#d8f0ff' }, false] };
  for (const v of VARIANTS) {
    const p = planOf(v), [w, d, h, wall, floor, light, lamp] = SPEC[v];
    assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(p), v + ' 两次搭出来不一样'); assert.equal(MINE[v]().own, true, v + '：自己把背景人排好了（own），不走 EXTRA');
    assert.deepEqual([p.kind, p.w, p.d, p.h, p.walls, p.wall, p.floor, p.light], ['eatery', w, d, h, 'all', wall, floor, light], v);
    assert.ok(Math.abs(p.door - (d / 2 - 2)) < 1e-9, v + ' 的门在右墙 d/2 − 2'); assert.equal(count(p, 'door', 'wall'), 1);
    assert.equal(count(p, 'overhead light', 'ceil'), lamp ? 1 : 0, v + (lamp ? ' 留着普通顶灯' : ' 用自己的水母灯，不要普通顶灯'));
  }
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里；不是左右对称的', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length <= 14, nm + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, nm + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
    for (const n of LEFTOVER) assert.equal(count(p, n), 0, `${nm} 还留着快餐店的${n}`);
  }
  /* 会动的：只有主题餐厅鱼缸里那两条鱼（规格里另外三间没有会动的） */
  assert.deepEqual(VARIANTS.map((v) => planOf(v).movers.length), [0, 0, 0, 2]);
});

test('人：上班的正好两个、排在最前面（店老板、服务员）；客人至少四个，有坐着吃的也有站着的；坐着的个个落在排好的座位上、面朝自己那张桌子，每张桌子都有人', () => {
  const SITTING: Record<V, number> = { congee: 12, malatang: 8, salad: 9, theme: 13 };
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v, seats = seatsOf(v), sit = seated(p);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面（行当表是店老板、服务员）');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    assert.ok(p.stand.slice(2).some((s) => s.a === 'Sitting') && p.stand.slice(2).some((s) => s.a !== 'Sitting'), nm + ' 有名有姓的客人里，有坐着吃的，也有站着的');
    assert.ok(everyone(p).some((s) => s.walk && Math.hypot(s.walk[0] - s.x, s.walk[1] - s.z) >= 1.5), nm + ' 要有端着东西走动的');
    assert.equal(sit.length, SITTING[v], `${nm} 坐着吃的 ${sit.length} 个`);
    const used = new Set<Seat>();
    for (const s of sit) {
      const seat = seats.find((q) => Math.abs(q.x - s.x) < 1e-9 && Math.abs(q.z - s.z) < 1e-9); assert.ok(seat, `${nm}: (${s.x}, ${s.z}) 不在哪张桌子的座位上`);
      assert.ok(!used.has(seat), `${nm}：两个人坐了同一个座位 (${s.x}, ${s.z})`); used.add(seat);
      assert.ok(Math.abs((s.ry || 0) - seat.ry) < 1e-9 && facingFoot(s, seat.top), `${nm}: (${s.x}, ${s.z}) 没朝着桌子`); assert.ok(!s.staff && !s.walk, nm + '：坐着的人不走动、不是店员');
      assert.equal(s.y, v === 'salad' ? STOOL_Y : undefined, `${nm}: (${s.x}, ${s.z}) 坐的高度`);
    }
    const tables = [...new Set(seats.map((q) => q.top))]; for (const top of tables) assert.ok([...used].filter((q) => q.top === top).length >= 2, `${nm}: (${top}) 那张桌子坐着的不到两个`);
  }
});

test('砂锅粥 · 生滚：后墙一排六个煲仔炉，炉圈发亮、砂锅坐在上面，师傅戴厨师帽守在炉前；排烟罩罩住六口锅，锅上冒白汽；生滚档有鱼片牛肉片，有人在点；左墙海鲜盆里有虾蟹，有人在挑；四张折叠桌每张一煲粥', () => {
  const p = planOf('congee'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, k] of [['clay pot stove row', 'std', 1], ['congee station', 'std', 1], ['seafood tub', 'std', 1], ['folding table', 'std', 4], ['drink cooler', 'std', 1], ['beer case', 'std', 1], ['range hood', 'ceil', 1], ['steam', 'ceil', 1],
    ['menu board', 'wall', 1], ['seafood price board', 'wall', 1], ['string lights', 'ceil', 2]] as [string, Item['layer'], number][]) assert.equal(count(p, n, layer), k, `砂锅粥的${n}(${layer})`);
  /* 煲仔炉排：靠后墙、四米多长；六个发亮的炉圈，每个上面坐一口黑砂锅（比炉圈小一圈），开着盖的看得见白粥 */
  const stove = named(p, 'clay pot stove row')[0], sf = itemFoot(stove);
  assert.ok(sf[1] < -Z + 0.05 && sf[2] - sf[0] >= 4, '煲仔炉排没靠后墙或者不够长 ' + sf);
  const rings = stove.parts.filter((x) => x.g === 'cyl' && x.c === FOOD.ring && x.glow), pots = stove.parts.filter((x) => x.g === 'cyl' && x.c === FOOD.clay);
  assert.equal(rings.length, 6, '六个炉圈'); assert.equal(pots.length, 6, '六口砂锅'); assert.ok(stove.parts.filter((x) => x.c === FOOD.congee).length >= 3, '开着盖的锅里看得见粥');
  for (const pot of pots) { const ring = rings.find((x) => Math.abs(x.p[0] - pot.p[0]) < 1e-9 && Math.abs(x.p[2] - pot.p[2]) < 1e-9); assert.ok(ring, '砂锅没坐在炉圈上');
    assert.ok(ring.s[0] > pot.s[0] && Math.abs(partBox(ring)[4] - partBox(pot)[1]) < 1e-9, '炉圈比锅大一圈，锅底就坐在炉圈上'); }
  assert.deepEqual(pots.map((x) => r2(x.p[0] - STOVE[0])), [...POT_X], 'POT_X 记的就是六口锅');
  /* 师傅：上班的第一个，戴厨师帽、手在动，站在炉排前面（炉排的长度以内），面朝炉子 */
  const cook = p.stand[0]; assert.ok(cook.staff && cook.hat === 'chef' && cook.a === 'Clapping', '守炉子的师傅');
  assert.ok(cook.x > sf[0] && cook.x < sf[2] && cook.z > sf[3] && gapTo(cook.x, cook.z, sf) < 0.5 && facingFoot(cook, sf), `师傅不在炉子前面 (${cook.x}, ${cook.z})`);
  /* 排烟罩罩住六个炉圈，底比人高；白汽在锅的正上方、罩子下面 */
  const hood = partBox(named(p, 'range hood', 'ceil')[0].parts[0]); assert.ok(hood[1] >= 2.2, '排烟罩太低');
  for (const ring of rings) { const b = partBox(ring); assert.ok(hood[0] <= b[0] && hood[3] >= b[3] && hood[2] <= b[2] && hood[5] >= b[5], '排烟罩没罩住炉圈 ' + ring.p); }
  for (const s of named(p, 'steam', 'ceil')[0].parts) { const b = partBox(s); assert.ok(b[1] >= 1.9 && b[4] <= hood[1] && pots.some((x) => Math.abs(x.p[0] - s.p[0]) < 1e-9), '白汽不在锅的正上方、罩子下面 ' + s.p); }
  /* 生滚档：一锅坐在火上的高汤，冰盘上鱼片、牛肉片几排；一位客人站在档前、面朝它点东西 */
  const raw = named(p, 'congee station')[0], rf = itemFoot(raw);
  assert.ok(rf[1] < -Z + 0.05, '生滚档没靠后墙'); assert.ok(raw.parts.some((x) => x.c === FOOD.ring && x.glow), '生滚档的汤锅底下没有火');
  assert.ok(raw.parts.filter((x) => x.c === FOOD.fish).length >= 8 && raw.parts.filter((x) => x.c === FOOD.beef).length >= 4, '鱼片、牛肉片太少');
  assert.ok(p.stand.slice(2).some((s) => s.z > rf[3] && gapTo(s.x, s.z, rf) < 0.6 && facingFoot(s, rf)), '没有人在生滚档前点东西');
  /* 海鲜盆：顺着左墙，四个蓝盆，盆里有活虾活蟹；有人站在盆前面朝它挑 */
  const sea = named(p, 'seafood tub')[0], bf = itemFoot(sea);
  assert.ok(bf[0] < -X + 0.1 && bf[3] - bf[1] > bf[2] - bf[0], '海鲜盆没顺着左墙 ' + bf);
  assert.equal(sea.parts.filter((x) => x.g === 'cyl' && x.c === FOOD.sea).length, 4, '四个海鲜盆'); assert.ok(sea.parts.filter((x) => x.g === 'sph').length >= 8, '盆里的虾蟹太少');
  assert.ok(p.stand.slice(2).some((s) => gapTo(s.x, s.z, bf) < 0.6 && facingFoot(s, bf)), '没有人在海鲜盆前挑');
  /* 四张折叠桌：每张桌上一煲开着盖的粥、四张塑料凳 */
  for (const t of named(p, 'folding table')) { assert.ok(t.parts.some((x) => x.c === FOOD.clay) && t.parts.some((x) => x.c === FOOD.congee), '桌上没有一煲粥');
    assert.equal(t.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.18 && Math.abs(x.s[1] - 0.45) < 1e-9).length, 4, '一张桌四张凳'); }
  /* 帮工端着砂锅从生滚档那边走到炉排这边；饮料柜、啤酒箱靠后墙 */
  assert.ok(p.extras.some((s) => s.walk && s.hold === 'cup' && gapTo(s.x, s.z, rf) < 1.5 && gapTo(s.walk[0], s.walk[1], sf) < 1.5), '没有端砂锅来回走的帮工');
  for (const n of ['drink cooler', 'beer case']) assert.ok(footOfName(p, n)[1] < -Z + 0.15, n + ' 没靠着后墙');
});

test('麻辣烫：后墙一整面自选冷柜，三层五颜六色的菜格；冷柜前三个拎篮子夹菜的；称重台上一台发亮读数的秤，收银的站在后面；煮烫锅红汤里插着一排漏勺，师傅守着；四张快餐桌', () => {
  const p = planOf('malatang'), Z = p.d / 2;
  for (const [n, layer, k] of [['self-serve cooler', 'std', 1], ['small basket stack', 'std', 1], ['weigh station', 'std', 1], ['boiling pot', 'std', 1], ['diner table', 'std', 4], ['drink cooler', 'std', 1], ['range hood', 'ceil', 1], ['steam', 'ceil', 1],
    ['price board', 'wall', 1], ['chili painting', 'wall', 1], ['pendant light', 'ceil', 2]] as [string, Item['layer'], number][]) assert.equal(count(p, n, layer), k, `麻辣烫的${n}(${layer})`);
  /* 自选冷柜：靠后墙、五米长，三层菜格，颜色十来种；顶棚下一条灯 */
  const cold = named(p, 'self-serve cooler')[0], cf = itemFoot(cold), cells = cold.parts.filter((x) => x.g === 'box' && VEG.includes(x.c));
  assert.ok(cf[1] < -Z + 0.05 && cf[2] - cf[0] >= COLD_W, '自选冷柜没靠后墙或者不够长 ' + cf);
  assert.ok(cells.length >= 39, '菜格太少'); assert.ok(new Set(cells.map((x) => x.c)).size >= 8, '菜格的颜色太少'); assert.ok(cold.parts.some((x) => x.glow), '冷柜顶上没有灯');
  /* 三个拎篮子夹菜的站在冷柜前面、面朝它；冷柜头上一摞红篮子 */
  assert.ok(everyone(p).filter((s) => s.hold === 'basket' && gapTo(s.x, s.z, cf) < 0.6 && facingFoot(s, cf)).length >= 3, '冷柜前拎篮子夹菜的不到三个');
  assert.ok(rectGap(footOfName(p, 'small basket stack'), cf) < 0.8, '小篮子没放在冷柜头上'); assert.ok(named(p, 'small basket stack')[0].parts.filter((x) => x.c === '#b71c1c').length >= 5, '一摞红篮子');
  /* 称重台：台面上一台发亮读数的秤，秤上一只红篮子；收银的（上班的第二个）站在台子后面面朝它，一位客人拎着篮子站在台前等着称 */
  const desk = named(p, 'weigh station')[0], df = itemFoot(desk);
  assert.ok(desk.parts.some((x) => x.glow && x.c === '#3fd0ff') && desk.parts.some((x) => x.c === '#d32f2f'), '称重台上没有秤和篮子');
  const till = p.stand[1]; assert.ok(till.staff && till.z < df[1] && gapTo(till.x, till.z, df) < 0.5 && facingFoot(till, df), '收银的不在称重台后面');
  assert.ok(p.stand.slice(2).some((s) => s.hold === 'basket' && s.z > df[3] && gapTo(s.x, s.z, df) < 0.6 && facingFoot(s, df)), '称重台前没有等着称的客人');
  /* 煮烫锅：靠后墙，一锅红汤里七个漏勺；师傅（上班的第一个，厨师帽）站在锅前面朝它 */
  const pot = named(p, 'boiling pot')[0], pf = itemFoot(pot);
  assert.ok(pf[1] < -Z + 0.05, '煮烫锅没靠后墙'); assert.ok(pot.parts.some((x) => x.c === FOOD.soup), '锅里没有红汤'); assert.equal(pot.parts.filter((x) => x.g === 'cyl' && x.c === '#5d6168').length, 7, '七个漏勺');
  const cook = p.stand[0]; assert.ok(cook.staff && cook.hat === 'chef' && cook.z > pf[3] && cook.x > pf[0] && cook.x < pf[2] && gapTo(cook.x, cook.z, pf) < 0.5 && facingFoot(cook, pf), '煮烫的师傅不在锅前');
  /* 每张快餐桌上两碗红汤；饮料柜靠右墙，避开门 */
  for (const t of named(p, 'diner table')) assert.equal(t.parts.filter((x) => x.g === 'cyl' && x.c === FOOD.soup).length, 2, '一张桌两碗麻辣烫');
  const fr = footOfName(p, 'drink cooler'); assert.ok(fr[2] > p.w / 2 - 0.05 && fr[3] < p.door - 0.6, '饮料柜没靠右墙或者挡着门');
});

test('轻食简餐：沙拉吧防喷罩下两排碗，店员在后面装、三个人在前面排成一排；鲜榨机台；两张高脚长桌，每台开着的笔记本前面都坐着人；左墙绿植墙、右墙取餐柜，有人取餐、有骑手走过来', () => {
  const p = planOf('salad'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, k] of [['salad bar', 'std', 1], ['juicer station', 'std', 1], ['long high table', 'std', 2], ['pickup shelf', 'std', 1], ['checkout counter', 'std', 1], ['drink cooler', 'std', 1], ['Potted plant', 'std', 2],
    ['plant wall', 'wall', 1], ['menu', 'wall', 1], ['wood lattice wall', 'wall', 1], ['pendant light', 'ceil', 4]] as [string, Item['layer'], number][]) assert.equal(count(p, n, layer), k, `轻食的${n}(${layer})`);
  /* 沙拉吧：两排十四只碗，碗里的东西颜色不一样；防喷罩（两块浅色玻璃）下一条灯；SALAD_BAR 记的就是它的位置 */
  const bar = named(p, 'salad bar')[0], bf = itemFoot(bar), bowls = bar.parts.filter((x) => x.g === 'cyl' && x.c === '#ffffff'), fill = bar.parts.filter((x) => x.g === 'cyl' && GREENS.includes(x.c));
  assert.equal(bowls.length, 14, '两排十四只碗'); assert.equal(fill.length, 14, '每只碗里都装着东西'); assert.ok(new Set(fill.map((x) => x.c)).size >= 6, '碗里的东西颜色太少');
  assert.ok(bar.parts.filter((x) => x.g === 'box' && x.c === '#d6eef6').length >= 2, '没有防喷罩'); assert.ok(bar.parts.some((x) => x.glow), '防喷罩下没有灯');
  assert.ok(Math.abs((bf[0] + bf[2]) / 2 - SALAD_BAR[0]) < 0.01 && Math.abs((bf[1] + bf[3]) / 2 - SALAD_BAR[1]) < 0.05, 'SALAD_BAR 记的就是沙拉吧 ' + bf);
  /* 店员（上班的第一个）在沙拉吧和后墙之间，面朝客人、手在动；三个人在吧台前排成一排、面朝吧台 */
  const clerk = p.stand[0]; assert.ok(clerk.staff && clerk.a === 'Clapping' && clerk.z < bf[1] && clerk.z > -Z && clerk.x > bf[0] && clerk.x < bf[2] && (clerk.ry || 0) === 0 && gapTo(clerk.x, clerk.z, bf) < 0.5, '装沙拉的店员不在吧台后面');
  const queue = everyone(p).filter((s) => !s.staff && !s.on && s.z > bf[3] && gapTo(s.x, s.z, bf) < 0.6 && facingFoot(s, bf));
  assert.ok(queue.length >= 3 && new Set(queue.map((s) => s.z)).size === 1, '沙拉吧前排队的不到三个，或者没排成一排');
  /* 收银的（上班的第二个）在收银台后面面朝它；鲜榨机台、饮料柜靠后墙 */
  const tf = footOfName(p, 'checkout counter'), cash = p.stand[1]; assert.ok(cash.staff && cash.z < tf[1] && gapTo(cash.x, cash.z, tf) < 0.5 && facingFoot(cash, tf), '收银的不在收银台后面');
  for (const n of ['juicer station', 'drink cooler']) assert.ok(footOfName(p, n)[1] < -Z + 0.15, n + ' 没靠着后墙');
  /* 两张高脚长桌：每张两台开着的笔记本，每台前面都坐着一个人（坐在吧凳上、屏幕朝着他） */
  named(p, 'long high table').forEach((t, k) => { const tz = HIGH_TABLES[k][1], screens = t.parts.filter((x) => x.glow && x.c === '#cfe8ff'); assert.equal(screens.length, 2, '一张桌两台笔记本');
    for (const sc of screens) { const side = Math.sign(sc.p[2] - tz); assert.ok(seated(p).some((s) => Math.abs(s.x - sc.p[0]) < 1e-6 && Math.abs(s.z - (tz + side * HIGH_DZ)) < 1e-6), `(${sc.p[0]}, ${sc.p[2]}) 那台笔记本前面没人`); } });
  /* 绿植墙贴着左墙，密密的叶团；取餐柜靠右墙、避开门，格门上有几格亮着绿灯；有人站在柜前取餐，一个骑手（安全帽、抱着餐）走到柜子边 */
  const green = named(p, 'plant wall', 'wall')[0]; assert.ok(green.parts.filter((x) => x.g === 'sph').length >= 40 && green.parts.every((x) => partBox(x)[0] <= -X + 0.2), '绿植墙不够密或者没贴着左墙');
  const lf = footOfName(p, 'pickup shelf'), lockers = named(p, 'pickup shelf')[0];
  assert.ok(lf[2] > X - 0.05 && lf[3] < p.door - 0.6, '取餐柜没靠右墙或者挡着门'); assert.ok(lockers.parts.filter((x) => x.glow && x.c === '#39e58c').length >= 3, '取餐柜上亮着绿灯的格子太少');
  assert.ok(p.stand.slice(2).some((s) => gapTo(s.x, s.z, lf) < 0.6 && facingFoot(s, lf)), '没有人在取餐柜前取餐');
  assert.ok(p.extras.some((s) => s.walk && (s.hat || '').startsWith('helmet') && s.hold === 'box' && gapTo(s.walk[0], s.walk[1], lf) < 1.0), '没有走到取餐柜前的外卖骑手');
});

test('主题餐厅（海底）：后墙一整面发亮的大鱼缸墙，两条鱼在里面来回游；四个贝壳卡座都坐着人；船舵、服务台，两位服务员穿同一身制服；天花上的海草和水母灯挂得比人高', () => {
  const p = planOf('theme'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, k] of [['aquarium wall', 'wall', 1], ['shell booth seat', 'std', 4], ['ship wheel decor', 'std', 1], ['service desk', 'std', 1], ['drink cooler', 'std', 1], ['hanging seaweed decor', 'ceil', 1], ['jellyfish lamp', 'ceil', 1],
    ['cabin window', 'wall', 3]] as [string, Item['layer'], number][]) assert.equal(count(p, n, layer), k, `主题餐厅的${n}(${layer})`);
  /* 鱼缸墙：贴着后墙，宽过屋子的四分之三，发亮的蓝水，里面有珊瑚、水草、气泡、不动的鱼；TANK 记的就是这一缸水 */
  const tank = named(p, 'aquarium wall', 'wall')[0], water = tank.parts.find((x) => x.g === 'box' && x.glow && x.c === FOOD.sea); assert.ok(water, '鱼缸墙里没有发亮的水');
  const wb = partBox(water); assert.ok(wb[3] - wb[0] >= p.w * 0.75 && wb[2] <= -Z + 0.01 && wb[5] <= -Z + 0.2, '鱼缸墙不够宽或者没贴着后墙'); assert.ok(tank.parts.filter((x) => x.g === 'sph').length >= 20, '缸里的珊瑚、气泡、鱼太少');
  assert.deepEqual([wb[0], wb[3], wb[1], wb[4]].map(r2), [TANK.x - TANK.w / 2, TANK.x + TANK.w / 2, TANK.y, TANK.y + TANK.h].map(r2), 'TANK 记的就是鱼缸');
  /* 两条会游的鱼：来回游（swing），游到哪一头都在鱼缸里、在水面前面（看得见），一高一低 */
  assert.equal(p.movers.length, 2, '两条鱼');
  for (const m of p.movers) { assert.equal(m.mode, 'swing'); assert.ok(Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]) >= 3, '鱼游得太短');
    for (const pt of [m.a, m.b]) for (const part of m.parts) { const b = partBox(part);
      assert.ok(b[0] + pt[0] >= wb[0] && b[3] + pt[0] <= wb[3] && b[1] + pt[1] >= wb[1] && b[4] + pt[1] <= wb[4] && b[2] + pt[2] >= wb[5] && b[5] + pt[2] <= -Z + 0.2, '鱼游出了鱼缸 ' + pt); } }
  assert.notEqual(p.movers[0].a[1], p.movers[1].a[1], '两条鱼在不同的高度');
  /* 贝壳卡座：粉色的贝壳靠背、中间一张蓝色小圆桌；BOOTHS 记的就是它们；每个都坐着至少两位 */
  named(p, 'shell booth seat').forEach((b, k) => { const [bx0, bz0] = BOOTHS[k], f = itemFoot(b);
    assert.ok(b.parts.some((x) => x.g === 'sph' && x.c === '#f8bbd0' && x.s[0] >= 0.9), '没有贝壳靠背'); assert.ok(b.parts.some((x) => x.g === 'cyl' && x.c === '#4fc3f7'), '卡座里没有蓝色小圆桌');
    assert.ok(Math.abs((f[0] + f[2]) / 2 - bx0) < 0.01, 'BOOTHS 记的就是卡座');
    assert.ok(seated(p).filter((s) => gapTo(s.x, s.z, f) === 0).length >= 2, `(${bx0}, ${bz0}) 那个卡座坐着的不到两个`); });
  /* 船舵：八个把手、铜色的轮毂 */
  const helm = named(p, 'ship wheel decor')[0]; assert.equal(helm.parts.filter((x) => x.g === 'cyl' && x.rz !== undefined).length, 8, '八个把手'); assert.ok(helm.parts.some((x) => x.c === '#c9a04a'), '没有铜色的轮毂');
  /* 服务台：上班的第一个站在台子后面面朝屋里；上班的两个穿同一身制服，第二个端着托盘在卡座之间走 */
  const hf = footOfName(p, 'service desk'), host = p.stand[0], waiter = p.stand[1];
  assert.ok(host.staff && host.z < hf[1] && gapTo(host.x, host.z, hf) < 0.5 && facingFoot(host, hf), '服务台后面没人');
  assert.ok(waiter.staff && waiter.walk && waiter.hold === 'cup', '端着托盘走的服务员'); assert.ok(host.wear !== undefined && host.wear === waiter.wear, '两位服务员穿同一身制服');
  /* 有人拿手机对着鱼缸拍 */
  assert.ok(p.stand.slice(2).some((s) => s.hold === 'phone' && s.z < -Z + 1.0 && s.x > wb[0] && s.x < wb[3] && facing(s, s.x, -Z)), '鱼缸前没有拍照的人');
  /* 天花：海草、水母灯都挂在 2.6 米以上，水母灯发亮 */
  for (const n of ['hanging seaweed decor', 'jellyfish lamp']) for (const part of named(p, n, 'ceil')[0].parts) assert.ok(partBox(part)[1] >= 2.6, n + ' 挂得太低');
  assert.ok(named(p, 'jellyfish lamp', 'ceil')[0].parts.filter((x) => x.glow).length >= 4, '水母灯不亮');
  /* 饮料柜靠右墙，避开门 */
  const fr = footOfName(p, 'drink cooler'); assert.ok(fr[2] > X - 0.05 && (fr[3] < p.door - 0.6 || fr[1] > p.door + 0.6), '饮料柜没靠右墙或者挡着门');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，四间之间也不一样；摆法也不同于全城任何一间，更不是这几扇门原来进去的那几间', () => {
  const mine = new Set(VARIANTS.map((v) => 'eatery/' + v)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.equal(new Set(sigs).size, 4, '四间的家具名字一样'); assert.equal(new Set(shapes).size, 4, '四间的摆法一样');
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0);
    assert.ok(!sigs.includes(stdSig(p)), `${refKey(r)} 摆的家具名字和这四间里的一间一模一样：${stdSig(p)}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这四间里的一间一样`); }
  /* 原来：士嘉堡的砂锅粥是海鲜大排档，圣劳伦斯的麻辣烫是面馆，自由村的轻食简餐和卡萨罗马的主题餐厅是小餐馆 */
  for (const [v, old] of [['congee', 'seafood'], ['malatang', 'noodle'], ['salad', ''], ['theme', '']] as [V, string][]) {
    const o = roomPlan({ kind: 'eatery', v: old }, 0); assert.notEqual(shapeOf(planOf(v)), shapeOf(o), `eatery/${v} 和 eatery/${old} 是同一种摆法`); assert.notEqual(stdSig(planOf(v)), stdSig(o)); }
});

test('装扮的空位、门里的地垫和玩家的站位：贴墙、地面都找得到，合适的每件摆设放上去都守规矩；地垫铺得下；玩家有六个站位，第 0 个在门这一侧的前排；饮料柜排得上“买瓶水”', () => {
  const bigs = [...bigPropsFor('eatery'), ...SIGN_PROPS], smalls = smallPropsFor('eatery'), M = PROP_LIMIT.mat;
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'eatery/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 4, `${nm} 的贴墙空位只有 ${ws.length} 个`); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    /* 地垫：贴着右墙里面一点、对着门，那块地上没有贴地的东西、离家具也有空（照 roomDress 找地垫的办法），每种地垫铺上去都守规矩 */
    const mx = r2(p.w / 2 - 0.3 - M.d / 2), mf: Foot4 = [mx - M.d / 2, p.door - M.w / 2, mx + M.d / 2, p.door + M.w / 2];
    for (const it of p.items) { if (it.layer === 'flat') assert.ok(rectGap(mf, itemFoot(it)) >= 0.05, nm + ' 的地垫压着贴地的东西'); if (it.layer === 'std') assert.ok(rectGap(mf, itemFoot(it)) > 0.04, nm + ' 的地垫挨着' + it.n); }
    for (const prop of DOOR_MATS) { const it = propItem(prop, mx, p.door, P / 2); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name}`); }
    /* 玩家站位：原样和对调以后都是六个，第 0 个在门这一侧的前排 */
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    for (const q of [p, m]) { const sp = spotsOf(q), tag = nm + (q === m ? '（对调）' : '');
      assert.ok(sp.length >= 1 && sp.length <= 6, tag + ' 能用的点 ' + sp.length); assert.ok(sp.some((s) => s.thing.n === 'drink cooler' && s.thing.label === 'Buy water'), tag + ' 的饮料柜排不上“买瓶水”'); }
  }
});

/* 接上以后才跑：ROOM_REFS 里有了这四间（总装的人改完 venueRooms.ts 的分派和 venues.ts 的招牌规则、场所） */
const wired = VARIANTS.every((v) => ROOM_REFS.some((r) => r.kind === 'eatery' && r.v === v));
test('接上以后：roomPlan 搭出来的就是这四间；招牌“轻食简餐”“主题餐厅”“砂锅粥 · 生滚”“杨国福麻辣烫”认得出来、别的招牌照旧、街上没有误伤；圣劳伦斯的麻辣烫进去就是麻辣烫', { skip: !wired }, () => {
  const mine = new Set(VARIANTS.map((v) => 'eatery/' + v));
  for (const v of VARIANTS) for (const seed of [0, 7, 12]) assert.equal(fingerprint(roomPlan({ kind: 'eatery', v }, seed)), fingerprint(planOf(v)), `roomPlan(eatery/${v}, ${seed}) 不是这一间`);
  const ref = (s: string) => refKey(roomOfSign(s, 12));
  for (const [sign, v] of [['Light Meals', 'salad'], ['Salad', 'salad'], ['Theme Restaurant', 'theme'], ['Clay Pot Congee', 'congee'], ['Yang\'s Malatang', 'malatang']]) assert.equal(ref(sign), 'eatery/' + v, sign);
  assert.equal(ref('Theme Hotel'), 'hotel'); assert.equal(ref('Hunan wooden-bucket rice'), 'eatery'); assert.equal(ref('Lanzhou Noodles'), 'eatery/noodle'); assert.equal(ref('Fisherman\'s Village Seafood Stalls'), 'eatery/seafood');
  /* 全城只挂招牌的楼：落到这四间的只有自由村的轻食简餐、卡萨罗马的主题餐厅两栋 */
  /* The sixty places (budget.ts): the live streets (LAYOUTS) only keep the open doors, and the malatang and seafood doors are closed (scenery now).
     The sign rules and the door → room wiring are pure data and the rooms stay in code, so they are checked on the streets as written (RAW_STREETS). */
  const hits: string[] = [];
  for (const [d, f] of Object.entries(RAW_STREETS)) for (const b of f().blds) if (b.sign && !b.place && mine.has(refKey(roomOfSign(b.sign, b.h)))) hits.push(d + ':' + b.sign);
  assert.deepEqual(hits.sort(), ['tech:Salad Bar · Light Meals']); /* Liberty Village: the salad bar on Liberty St */
  /* 麻辣烫这个场所：卡、菜单、名字都不变，进去是麻辣烫那一间 */
  const ml = roomOfPlace('malatang'); assert.ok(ml); assert.equal(refKey(ml), 'eatery/malatang');
  let n = 0;
  for (const [d, f] of Object.entries(RAW_STREETS)) f().blds.forEach((b, i) => { if (b.place !== 'malatang') return; const got = insideOfPlace(d, 'malatang', undefined, i); assert.ok(got, d);
    assert.deepEqual([got.kind, got.v], ['eatery', 'malatang'], d); assert.equal(got.title, PLACE_DEFS.malatang.name); n++; });
  assert.ok(n >= 1, '街上找不到麻辣烫');
  for (const [d, f] of Object.entries(LAYOUTS)) assert.ok(!f().blds.some((b) => b.place === 'malatang' || b.place === 'seafood'), d + ': the malatang and seafood doors are closed on the live street');
  for (const v of VARIANTS) assert.ok(spotsOf(roomPlan({ kind: 'eatery', v }, 0)).some((s) => s.thing.label === 'Buy water'), v + ' 接上以后排不上“买瓶水”');
});

/* 门上的招牌（doorRoom.ts）接上以后才跑：DOOR_RULES 里有了砂锅粥那一行 */
/* Toronto street rebuild: Cherry St in the Port Lands has a chowder house where the congee door was, so no seafood door swaps its room any more
   (the DOOR_RULES row is gone); every seafood door on every street is the plain seafood eatery */
const doorsWired = wired && !DOOR_RULES.some((r) => r[0] === 'seafood');
test('Seafood doors: the Port Lands and every other street open the plain seafood eatery; the card and the title stay the place\'s', { skip: !doorsWired }, () => {
  let found = 0; /* the seafood doors are closed on the live streets (the sixty places): the wiring is checked on the streets as written */
  for (const [d, f] of Object.entries(RAW_STREETS)) f().blds.forEach((b, i) => {
    if (b.place !== 'seafood') return;
    const got = insideOfPlace(d, 'seafood', undefined, i); assert.ok(got, `${d} 第 ${i} 栋`); assert.equal(got.title, PLACE_DEFS.seafood.name, '屋里顶上还是场所的名字');
    if (b.sign && b.sign.includes('Clay Pot Congee')) { found++; assert.equal(d, 'yantian'); const hit = roomOfDoor('seafood', b.sign, d); assert.ok(hit); assert.equal(refKey(hit.room), 'eatery/congee'); assert.deepEqual([got.kind, got.v], ['eatery', 'congee']); }
    else assert.deepEqual([got.kind, got.v], ['eatery', 'seafood'], `${d} 的${b.sign || '海鲜大排档'} 不该换屋子`);
  });
  assert.equal(found, 0, 'no congee door is left on the streets'); assert.equal(RAW_STREETS.yantian().blds.filter((b) => b.place === 'seafood').length, 3, 'Cherry St keeps its three seafood doors'); assert.equal(roomOfDoor('seafood', 'Chowder House', 'yantian'), null);
});

/* 背景声（venues.ts 的 SOUND_V）接上以后才跑 */
const soundWired = wired && SOUND_V['eatery/congee'] !== undefined;
test('接上以后 · 背景声：砂锅粥是滋滋的炉火声，轻食简餐是安静的，麻辣烫和主题餐厅跟着小餐馆是人声', { skip: !soundWired }, () => {
  assert.equal(soundOf('eatery', 'congee'), 'sizzle'); assert.equal(soundOf('eatery', 'salad'), 'quiet');
  assert.equal(soundOf('eatery', 'malatang'), ROOM_SOUND.eatery); assert.equal(soundOf('eatery', 'theme'), ROOM_SOUND.eatery); assert.equal(ROOM_SOUND.eatery, 'crowd');
});
