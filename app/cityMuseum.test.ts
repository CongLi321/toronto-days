// 城市博物馆的两间屋子（rooms/cityMuseum.ts，spec-match.md 3.1 和 4.2 的 M1）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这两间自己的：规格里钉的家具和件数、时间墙从老照片排到彩色照片、讲解员和面朝墙的参观团、沙盘上的小火车、留给装扮的那段墙根。
// 最后一组等总装的人接上以后才跑（现在跳过）：屋子、场所、“这栋楼里还有”真的指到这两间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { ACTS, PLACE_DEFS } from './data';
import { insideOfPlace, otherPlaces } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { TIME_WALL, cityHall, timeX, villageHall } from './rooms/cityMuseum';
import { SPOTS } from './spots';
import { ROOM_REFS, ROOM_SOUND, roomOfPlace } from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

const MINE = { city: cityHall, village: villageHall };
type V = keyof typeof MINE;
const VARIANTS: V[] = ['city', 'village'];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'museum', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<V, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v](), v); BUILT.set(v, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = p.items.find((x) => x.n === n && x.layer === 'std'); assert.ok(it, `museum/${p.v} 里没有${n}`); return itemFoot(it); };
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const overlaps = (a: Foot4, b: Foot4) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
/** 一个颜色有多“彩”：RGB 里最大和最小的差。泛黄的老照片四五十，灰的十来个，彩色的七十以上 */
const chroma = (c: string) => { const n = parseInt(c.slice(1), 16), v = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; return Math.max(...v) - Math.min(...v); };
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };

test('两间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照规格', () => {
  for (const v of VARIANTS) { assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样'); assert.equal(MINE[v]().own, true, v + '：自己把背景人排好了（own），不走 EXTRA'); }
  const c = planOf('city'), g = planOf('village');
  assert.deepEqual([c.w, c.d, c.h, c.door, c.walls], [17, 10.5, 6, 3.25, 'all']); assert.deepEqual([g.w, g.d, g.h, g.door, g.walls], [16, 10, 5.2, 3, 'all']);
  assert.deepEqual([c.wall, c.floor, c.light], ['#eee8dc', '#9a958c', { amb: 1.0, point: 7, tint: '#fff0d8' }]); assert.equal(count(c, 'overhead light'), 0, '第一间用自己的轨道射灯，不要普通顶灯');
  assert.deepEqual([g.wall, g.floor, g.light.tint], ['#e9e2d3', '#8b8378', '#ffe7c2']);
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'museum/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length >= 1 && p.movers.length <= 14, nm + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, nm + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
  }
});

test('人：上班的正好两个、排在最前面，头一个是拿话筒的讲解员；客人至少四个，背景人有，有人拿手机拍照', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'museum/' + v, all = [...p.stand, ...p.extras];
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面（行当表是讲解员、馆员）');
    assert.equal(p.stand[0].hold, 'mic', nm + '：头一个上班的位置是讲解员，拿着话筒'); assert.equal(p.stand[0].ry || 0, 0, nm + '：讲解员面朝镜头');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    assert.ok(all.some((s) => s.hold === 'phone'), nm + ' 要有拿手机拍照的'); assert.ok(all.some((s) => s.walk), nm + ' 要有走动的'); assert.ok(all.some((s) => s.a === 'Sitting' && s.on), nm + ' 长凳上要坐着人');
  }
});

test('第一间：时间墙、从泛黄排到彩色的 11 张老照片、金线和年代点、展题、三块老招牌、沙盘、四个展柜、服务台、长凳、推土机、铜牛，规格钉的都在', () => {
  const p = planOf('city'), X = p.w / 2, B = -p.d / 2;
  for (const [n, layer, min] of [['timeline wall', 'wall', 1], ['timeline', 'wall', 1], ['era marker', 'wall', 11], ['exhibit title', 'wall', 1], ['old shop sign', 'wall', 3], ['city model', 'std', 1], ['display case', 'std', 4], ['service desk', 'std', 1], ['audio guide rack', 'std', 1],
    ['bench', 'std', 2], ['bulldozer model', 'std', 1], ['The Pasture', 'std', 1], ['guide line', 'flat', 1], ['track lighting', 'ceil', 3], ['hanging banner', 'ceil', 2]] as [string, Item['layer'], number][]) assert.ok(count(p, n, layer) >= min, `第一间的${n}(${layer}）不到 ${min} 件`);
  assert.ok(count(p, 'old photo', 'wall') >= 19, '时间墙 11 张、右墙 8 张');
  /* 时间墙上的 11 张：从 -7.0 起每 1.12 米一张，照片的颜色照规格的顺序；前 4 张泛黄、中间 3 张灰、后 4 张彩色 */
  assert.deepEqual(TIME_WALL, ['#b39b78', '#a68d6a', '#b39b78', '#a68d6a', '#9ea3a8', '#8d949b', '#9ea3a8', '#6fa8dc', '#93c47d', '#f6b26b', '#e06666']);
  const onBack = p.items.filter((it) => it.n === 'old photo' && Math.abs(it.parts[1].p[2] - (B + 0.04)) < 1e-9).sort((a, b) => a.parts[1].p[0] - b.parts[1].p[0]);
  assert.equal(onBack.length, 11, '后墙上的老照片');
  onBack.forEach((it, i) => { const [x, y] = it.parts[1].p; assert.ok(Math.abs(x - (-7.0 + i * 1.12)) < 1e-9 && x === timeX(i) && y === 2.8, `第 ${i} 张在 (${x}, ${y})`); assert.equal(it.parts[1].c, TIME_WALL[i]); assert.deepEqual(it.parts[1].s.slice(0, 2), [0.9, 0.66]); });
  const ch = TIME_WALL.map(chroma), oldest = Math.max(...ch.slice(0, 7));
  assert.ok(ch.slice(0, 4).every((c) => c >= 40 && c < 70), '前四张泛黄 ' + ch); assert.ok(ch.slice(4, 7).every((c) => c < 15), '中间三张是灰的 ' + ch); assert.ok(ch.slice(7).every((c) => c > oldest), '后四张比前面的都彩 ' + ch);
  /* 时间墙是一块深色底板，照片、金线、年代点都在它上面；每张照片下面一个年代点 */
  const wallBox = partBox(p.items.find((it) => it.n === 'timeline wall')!.parts[0]);
  for (const it of [...onBack, ...p.items.filter((x) => x.n === 'era marker' || x.n === 'timeline')]) for (const part of it.parts) { const b = partBox(part); assert.ok(b[0] >= wallBox[0] && b[3] <= wallBox[3] && b[1] >= wallBox[1] && b[4] <= wallBox[4], it.n + ' 出了时间墙'); }
  const dots = p.items.filter((it) => it.n === 'era marker').map((it) => it.parts[0].p[0]).sort((a, b) => a - b); assert.deepEqual(dots, TIME_WALL.map((_, i) => timeX(i)));
  /* 老招牌在后墙右段，比铜牛高 */
  const bull = Math.max(...p.items.find((it) => it.n === 'The Pasture')!.parts.map((x) => partBox(x)[4]));
  for (const it of p.items.filter((x) => x.n === 'old shop sign')) { const b = partBox(it.parts[0]); assert.ok(b[0] > wallBox[3] && b[1] > bull, '老招牌在时间墙右边、高过铜牛'); }
  /* 沙盘在屋子中间，四个展柜靠左墙，长凳在前面；吊旗最低 3.2 米 */
  const sand = footOfName(p, 'city model'); assert.ok(Math.abs(mid(sand)[0] + 0.4) < 0.05 && Math.abs(mid(sand)[1] + 0.4) < 0.05 && sand[2] - sand[0] >= 5.6 - 1e-9, '沙盘 ' + sand);
  for (const it of p.items.filter((x) => x.n === 'display case')) { const f = itemFoot(it); assert.ok(f[0] < -X + 0.1 && f[2] - f[0] < 0.7 && f[3] - f[1] > 1.5, '展柜靠左墙、长边顺着墙 ' + f); }
  for (const it of p.items.filter((x) => x.n === 'hanging banner')) assert.ok(Math.min(...it.parts.map((x) => partBox(x)[1])) >= 3.2 - 1e-9, '吊旗太低');
  /* 讲解员站在时间墙前拿着话筒，离他 2.5 米以内至少五个人面朝后墙（参观团），都在他和镜头之间 */
  const guide = p.stand.find((s) => s.staff && s.hold === 'mic'); assert.ok(guide, '没有拿话筒的讲解员');
  const group = [...p.stand, ...p.extras].filter((s) => s !== guide && Math.hypot(s.x - guide.x, s.z - guide.z) <= 2.5 && Math.abs((s.ry || 0) - P) < 1e-9 && s.z > guide.z);
  assert.ok(group.length >= 5, '围着讲解员听的 ' + group.length); assert.ok(group.filter((s) => s.hold === 'phone').length >= 2, '参观团里有两个在拍照');
  assert.ok(guide.z < sand[1] && guide.x > wallBox[0] && guide.x < wallBox[3], '讲解员站在时间墙前');
  /* 沙盘上的小火车：三节，沿着沙盘前沿走一趟 10 秒，两列，整趟都在沙盘上面 */
  const train = p.movers.find((m) => m.mode === 'loop'); assert.ok(train, '沙盘上没有小火车');
  assert.deepEqual([train.parts.length, train.t, train.n, train.a[2], train.b[2]], [3, 10, 2, 0.85, 0.85]);
  /* 台面：台身和台面板是整张 5.6 × 2.8 的两块（四边的玻璃沿只有 0.03 厚，不算） */
  const top = Math.max(...p.items.find((it) => it.n === 'city model')!.parts.filter((x) => x.g === 'box' && x.s[0] >= 5.6 && x.s[2] >= 2.8).map((x) => partBox(x)[4]));
  assert.ok(Math.abs(top - 0.82) < 1e-9, '沙盘高 0.82');
  for (const at of [train.a, train.b]) for (const part of train.parts) { const b = partBox(part), x0 = b[0] + at[0], x1 = b[3] + at[0], z0 = b[2] + at[2], z1 = b[5] + at[2];
    assert.ok(x0 > sand[0] && x1 < sand[2] && z0 > sand[1] && z1 < sand[3], '小火车跑出了沙盘'); assert.ok(b[1] + at[1] >= top - 1e-9, '小火车陷进了沙盘'); }
  /* 左墙 z 2.7–4.6 那一段墙根 1.9 米以下空着（留给装扮的贴墙空位），装扮真的在那儿找得到一个身后空着的位置 */
  const band: Foot4 = [-X, 2.7, -X + 0.96, 4.6];
  for (const it of p.items) for (const part of it.parts) { const b = partBox(part); if (b[1] < 1.9) assert.ok(!overlaps([b[0], b[2], b[3], b[5]], band), `${it.n} 占了左墙留空的那一段`); }
  assert.ok(wallSpots(p).some((s) => s.side === 'left' && s.open && s.z >= 2.7 && s.z <= 4.6), '左墙那一段没找到贴墙空位');
  /* 门口 1 米里没有占地的东西 */
  for (const it of p.items.filter((x) => x.layer === 'std')) assert.ok(!overlaps(itemFoot(it), [X - 1, p.door - 1, X, p.door + 1]), it.n + ' 在门口 1 米里');
});

test('第二间：渔村小屋、小渔船、渔网架、蚝壳墙、老街铺面、邮筒、公用电话、老自行车、建设者展柜、测量仪、老照片、长凳都在；左半渔村、右半老街；马灯在晃、吊扇在转', () => {
  const p = planOf('village');
  for (const [n, layer, min] of [['fishing hut', 'std', 1], ['small fishing boat', 'std', 1], ['fishing net rack', 'std', 1], ['bamboo basket', 'std', 3], ['oyster shell wall', 'wall', 1], ['old storefront', 'std', 1], ['mailbox', 'std', 1], ['pay phone', 'std', 1], ['old bicycle', 'std', 1],
    ['old street lamp', 'std', 1], ['builders\' display case', 'std', 1], ['surveying instrument', 'std', 1], ['old photo', 'wall', 6], ['display panel', 'wall', 1], ['bench', 'std', 1], ['sand patch', 'flat', 1], ['flagstone path', 'flat', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `第二间的${n}(${layer}）不到 ${min} 件`);
  /* 左半是渔村（都在沙地上），右半是老街口（铺面靠后墙，邮筒、公用电话、自行车在石板路上） */
  const sand = itemFoot(p.items.find((it) => it.n === 'sand patch')!), road = itemFoot(p.items.find((it) => it.n === 'flagstone path')!);
  /* 小屋靠后墙、一半在沙地后面，渔网架顺着左墙比沙地长出一点，所以这两件只要中心在沙地上；小渔船整条在沙地上 */
  const inside = (x: number, z: number) => x > sand[0] && x < sand[2] && z > sand[1] && z < sand[3];
  for (const n of ['fishing hut', 'small fishing boat', 'fishing net rack']) { const f = footOfName(p, n), [x, z] = mid(f); assert.ok(x < 0 && inside(x, z), n + ' 不在左半的沙地上 ' + f); }
  const boat = footOfName(p, 'small fishing boat'); assert.ok(inside(boat[0], boat[1]) && inside(boat[2], boat[3]), '小渔船整条在沙地上');
  for (const n of ['mailbox', 'pay phone', 'old bicycle']) { const f = footOfName(p, n); assert.ok(mid(f)[0] > 0 && overlaps(f, road), n + ' 不在右半的石板路上 ' + f); }
  const shop = footOfName(p, 'old storefront'); assert.ok(mid(shop)[0] > 0 && shop[1] < -p.d / 2 + 0.1, '铺面在右后、靠着后墙');
  /* 后墙中段的老照片把两边连起来：都在展板上，展板在小屋和铺面之间 */
  const board = partBox(p.items.find((it) => it.n === 'display panel')!.parts[0]), hut = footOfName(p, 'fishing hut');
  assert.ok(board[0] > hut[2] - 0.2 && board[3] < shop[0], '展板在小屋和铺面之间');
  for (const it of p.items.filter((x) => x.n === 'old photo')) for (const part of it.parts) { const b = partBox(part); assert.ok(b[0] >= board[0] && b[3] <= board[3] && b[1] >= board[1] && b[4] <= board[4], '老照片出了展板'); }
  /* 会动的：马灯挂在小屋屋檐下来回晃，吊扇在铺面里转 */
  const lamp = p.movers.find((m) => m.mode === 'swing'), fan = p.movers.find((m) => m.spin);
  assert.ok(lamp && fan, '马灯和吊扇');
  for (const at of [lamp.a, lamp.b]) assert.ok(at[0] > hut[0] && at[0] < hut[2] && Math.abs(at[2] - hut[3]) < 0.1 && at[1] > 1.4, '马灯不在小屋檐下');
  assert.ok(fan.a[0] > shop[0] && fan.a[0] < shop[2] && fan.a[2] > shop[1] && fan.a[2] < shop[3] && fan.a[1] > 2, '吊扇不在铺面里');
  /* 讲解员在铺面前面朝镜头，四个背景人围成半圈、都朝着他 */
  const guide = p.stand[0], ring = p.extras.filter((s) => Math.hypot(s.x - guide.x, s.z - guide.z) <= 1.5 && facing(s, guide.x, guide.z));
  assert.ok(guide.z > shop[3] && guide.z - shop[3] < 0.8 && guide.x > shop[0] && guide.x < shop[2], '讲解员不在铺面前'); assert.equal(ring.length, 4, '围着讲解员听的背景人');
  /* 馆员站在建设者展柜旁 */
  const desk = footOfName(p, 'builders\' display case'), keeper = p.stand[1]; assert.ok(Math.hypot(Math.max(desk[0] - keeper.x, 0, keeper.x - desk[2]), Math.max(desk[1] - keeper.z, 0, keeper.z - desk[3])) < 0.8, '馆员不在建设者展柜旁');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，两间之间也不一样；摆法也不同于原来那间展厅', () => {
  const mine = new Set(VARIANTS.map((v) => 'museum/' + v)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.notEqual(sigs[0], sigs[1]); assert.notEqual(shapes[0], shapes[1]);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和博物馆的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和博物馆的一间一样`); }
  assert.ok(!stdSig(planOf('city')).split('|').includes('fence'), '第一间不再是原来那间小展厅');
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；长凳排得上“坐一会儿”', () => {
  const bigs = [...bigPropsFor('museum'), ...SIGN_PROPS], smalls = smallPropsFor('museum');
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'museum/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, nm + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, nm + ' 能用的点 ' + sp.length);
    assert.ok(sp.some((s) => s.thing.n === 'bench' && s.thing.label === 'Sit a while'), nm + ' 的长凳排不上“坐一会儿”');
  }
});

/* 接上以后才跑：ROOM_REFS 里有了这两间（总装的人改完 venues.ts、venueRooms.ts、data.ts、spots.ts） */
const wired = VARIANTS.every((v) => ROOM_REFS.some((r) => r.kind === 'museum' && r.v === v));
test('接上以后：roomPlan 搭出来的就是这两间；城市博物馆一到是序厅，“这栋楼里还有”是第二展厅，卡上的事照样能做', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'museum', v }, seed)), fingerprint(planOf(v)), `roomPlan(museum/${v}, ${seed}) 不是这一间`);
  /* 2026-11-27 "the sixty places": the museum is not one of the 7 kept landmarks, so nobody can get into these two rooms any more (they were left in the code on purpose).
     Gone with the landmark: its own place card, "also in this building", and the exhibit act. What is still pinned: the two rooms are wired to their place ids, and Gallery 2 keeps its card */
  assert.equal(SPOTS.museum, undefined); assert.equal(PLACE_DEFS.sp_museum, undefined); assert.equal(insideOfPlace('museum', 'sp_museum'), null); assert.deepEqual(otherPlaces('museum', 'sp_museum'), []);
  assert.deepEqual(roomOfPlace('sp_museum'), { kind: 'museum', v: 'city' }); assert.deepEqual(roomOfPlace('museum2'), { kind: 'museum', v: 'village' });
  const two = insideOfPlace('museum', 'museum2'); assert.ok(two); assert.deepEqual([two.kind, two.v, two.title], ['museum', 'village', 'Royal Ontario Museum · Gallery 2']);
  const def = PLACE_DEFS.museum2; assert.ok(def); assert.ok(def.note?.includes('fishing-village'));
  assert.equal(ACTS.u_exhibit, undefined, 'the exhibit act went with the landmark'); for (const a of def.acts || []) assert.ok(ACTS[a], `Gallery 2 lists an act that does not exist: ${a}`);
  assert.equal(ROOM_SOUND.museum, 'quiet', '博物馆里是安静的');
});
