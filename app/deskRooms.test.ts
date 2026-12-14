// 中介门店、直播电商、UPS寄件点重搭的三间屋子（rooms/deskRooms.ts，spec-match.md 3.5 的 M27 三行和 4.2 的 M27）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts、roomWay.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位、能用的点、走过去的路），
// 再加这三间自己的：规格里钉的家具和件数、别的文件认的名字（UPS的笼车“搭把手”、两间写字楼的绿植“浇点水”）、经纪人坐在工位里朝外、夫妻坐在洽谈桌对面、
// 主播拿着话筒在直播间里对着手机、运营看着屏幕、打包的站在台子后面、UPS的店员穿黑衣、寄首饰的客人在保价台前；上班坐的位置（workPost.ts 的 'seat'）落在对的那张椅子上。
// 最后一组等总装的人接上以后才跑（现在跳过）：roomPlan 给的就是这三间，华人地产经纪、跨境电商产业园、小印度的直播基地和UPS进去是它们，UPS不再和驿站同一种摆法。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeKey, shapeOf } from './buildings';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BODY_TIGHT, END_FREE, freeOf, wayOf, type P2 } from './roomWay';
import { AGENT_DESKS, BOOTHS, CAGE, DESK_SEATS, HOST_Z, PACK_TABLES, PICK, SEAL, SEND, SF_CART, TALK, agencyShop, liveRoom, sfCounter } from './rooms/deskRooms';
import { ROOM_INFO, ROOM_REFS, ROOM_SOUND, roomOfSign, soundOf, type RoomKind } from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';
import { postIndex, postStand } from './workPost';

const MINE = { agency: { kind: 'office', make: agencyShop }, ecom: { kind: 'office', make: liveRoom }, sf: { kind: 'depot', make: sfCounter } } as const;
type V = keyof typeof MINE;
const VARIANTS: V[] = ['agency', 'ecom', 'sf'];
const nameOf = (v: V) => MINE[v].kind + '/' + v;
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, kind: RoomKind, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind, v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
const build = (v: V): RoomPlan => planFrom(MINE[v].make(), MINE[v].kind, v);
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<V, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = build(v); BUILT.set(v, p); } return p; };
const named = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer));
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => named(p, n, layer).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = named(p, n, 'std')[0]; assert.ok(it, `${p.kind}/${p.v} 里没有${n}`); return itemFoot(it); };
const rectGap = (a: Foot4, b: Foot4) => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
/** 面朝一件家具：朝着它占地里离自己最近的那一点 */
const facingFoot = (s: Stand, f: Foot4) => facing(s, Math.max(f[0], Math.min(f[2], s.x)), Math.max(f[1], Math.min(f[3], s.z)));
const everyone = (p: RoomPlan) => [...p.stand, ...p.extras];
const inside = (s: { x: number; z: number }, f: Foot4) => gapTo(s.x, s.z, f) === 0;
const near = (a: number, b: number, e = 0.011) => Math.abs(a - b) < e;

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照这份设计', () => {
  for (const v of VARIANTS) { assert.equal(fingerprint(build(v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样'); assert.equal(MINE[v].make().own, true, v + '：自己把背景人排好了（own），不走 EXTRA'); }
  const a = planOf('agency'), e = planOf('ecom'), s = planOf('sf');
  assert.deepEqual([a.w, a.d, a.h, a.door, a.walls], [11, 7.5, 3.4, 1.75, 'all'], '中介门店 11 × 7.5 × 3.4，门在右墙');
  assert.deepEqual([e.w, e.d, e.h, e.door, e.walls], [15, 9.5, 4, 2.75, 'all'], '直播电商 15 × 9.5 × 4');
  assert.deepEqual([s.w, s.d, s.h, s.door, s.walls], [11, 8, 3.4, 2, 'all'], 'UPS 11 × 8 × 3.4');
  assert.deepEqual([a.wall, a.floor, a.light.tint], ['#f2efe9', '#c8c2b8', '#fff4e0'], '中介：暖白的墙、浅灰的地');
  assert.deepEqual([e.wall, e.floor, e.light.tint], ['#f2f2f4', '#b9bec6', '#f4f7ff'], '直播电商：白墙、灰色环氧地坪、偏冷的光');
  assert.deepEqual([s.wall, s.floor, s.light.tint], ['#eeeeee', '#9ea3a8', '#f6f8ff'], 'UPS：浅灰墙、深一点的灰地');
  assert.equal(count(a, 'overhead light'), 1); assert.equal(count(s, 'overhead light'), 1); assert.equal(count(e, 'overhead light'), 0, '直播电商用自己的六根日光灯'); assert.equal(count(e, 'fluorescent light', 'ceil'), 6);
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里，三间都没有会动的东西', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = nameOf(v);
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, 0, nm + '：规格写的是没有会动的东西');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
  }
});

test('人：上班的正好两个、排在最前面；客人至少四个、背景人至少一个；坐着的都在家具上、不走动；上班坐的位置落在对的那张椅子上', () => {
  assert.deepEqual(ROOM_INFO.office.roles, ['Receptionist', 'Office administrator'], '写字楼的行当表还是这两位'); assert.deepEqual(ROOM_INFO.depot.roles, ['Parcel depot clerk', 'Sorter'], '驿站的行当表还是这两位');
  for (const v of VARIANTS) {
    const p = planOf(v), nm = nameOf(v);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    for (const s of everyone(p).filter((x) => x.a === 'Sitting')) assert.ok(s.on && !s.walk && p.items.some((it) => it.layer === 'std' && gapTo(s.x, s.z, itemFoot(it)) < 0.3), `${nm}: (${s.x}, ${s.z}) 坐着的人不在家具上`);
    /* 镜像以后上班的位置还是同一个下标（workPost.test.ts 按“第几个”认） */
    /* 2026-11-27 "the sixty places": nobody works in these three rooms any more (the realty office and the e-commerce park are scenery; `agent` works on the street, `ecom` and `streamer` stand at the
       second stall of the Pacific Mall atrium — workPost.ts POST). The rooms are still checked with the two kinds of post there are: a 'seat' job (`dev`: the first seated non-staff chair) and a staff-slot job (`ecom`: slot 1) */
    for (const job of ['dev', 'ecom', 'streamer']) assert.equal(postIndex(mirrorPlan(p), job), postIndex(p, job), nm + ' ' + job);
    assert.equal(postIndex(p, 'agent'), -1, 'the realty agent has no post indoors any more');
  }
  /* 中介：上「房产中介」的班坐第三张工位的经纪人椅子（第一张有人坐、不是店员的位置），朝着门外 */
  const a = planOf('agency'), ai = postIndex(a, 'dev'), [d2x, d2z] = AGENT_DESKS[2]; assert.ok(ai >= 2, '中介的工位位置排在店员后面');
  assert.deepEqual([a.stand[ai].x, a.stand[ai].z, a.stand[ai].ry, a.stand[ai].staff], [d2x, Math.round((d2z + DESK_SEATS.agent) * 100) / 100, 0, undefined], '房产中介坐第三张工位的经纪人椅子');
  assert.equal(postStand(a, 'dev')!.wear, 6, '经纪人是白衬衫'); assert.equal(postStand(a, 'agent'), null);
  /* 直播电商：上「跨境电商运营」「带货主播」的班都坐选品桌前运营那把椅子（workPost.ts 两份工都是 'seat'） */
  /* 2026-11-27: the seat in this room is still the operator's chair at the picking table (asked with a 'seat' job); `ecom` and `streamer` are staff slot 1 now */
  const e = planOf('ecom'), ei = postIndex(e, 'dev'); assert.ok(ei >= 2); assert.equal(postIndex(e, 'ecom'), 1); assert.equal(postIndex(e, 'streamer'), 1);
  assert.ok(inside(e.stand[ei], footOfName(e, 'product picking table')), '运营坐在选品桌那里'); assert.equal(e.stand[ei].hold, undefined, '运营手里不拿话筒');
});

test('中介门店：左前的房源橱窗、后墙的房源墙和钥匙箱；三张经纪人工位里坐着经纪人、对面坐着来问房的；洽谈桌上经纪人和一对夫妻在谈；不再是 8 个工位的公司', () => {
  const p = planOf('agency'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['listings window', 'std', 1], ['listings wall', 'wall', 1], ['agent desk', 'std', 3], ['meeting table', 'std', 1], ['key box', 'wall', 1], ['water cooler', 'std', 1], ['Potted plant', 'std', 1], ['logo band', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `中介的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'agent desk'), 3, '三张经纪人工位');
  for (const n of ['workstation', 'meeting room', 'front desk', 'printer', 'feature wall', 'logo', 'whiteboard', 'projector screen', 'listings board', 'livestream corner']) assert.equal(count(p, n), 0, `还留着普通公司的${n}`);
  /* 房源橱窗：顺着左墙立在前半间，两米多长，玻璃上贴着十几张房源单，房源单在朝屋里的那一面 */
  const board = named(p, 'listings window')[0], bf = itemFoot(board), glass = board.parts.find((x) => x.c === '#d6ecf5')!, sheets = board.parts.filter((x) => x.c === '#ffffff' || x.c === '#fff59d');
  assert.ok(bf[0] < -X + 0.2 && bf[1] > 0 && bf[3] - bf[1] >= 2.4, '房源橱窗不在左前 ' + bf); assert.ok(sheets.length >= 12, '房源单太少');
  assert.ok(sheets.every((x) => partBox(x)[0] > partBox(glass)[3] - 0.001), '房源单要贴在朝屋里的那一面'); assert.ok(board.parts.some((x) => x.c === '#e53935'), '有几张贴着红色的急售条');
  const reader = p.extras.find((s) => gapTo(s.x, s.z, bf) < 1.0); assert.ok(reader && facingFoot(reader, bf), '橱窗前有一个在看房源的');
  /* 房源墙：贴在后墙上，二十几张房源单；钥匙箱也在后墙，挂着十来个钥匙牌 */
  const wall = named(p, 'listings wall')[0]; assert.ok(wall.parts.every((x) => partBox(x)[2] <= -Z + 0.001), '房源墙要贴在后墙上');
  assert.ok(wall.parts.filter((x) => x.c === '#ffffff' || x.c === '#fff59d').length >= 20, '房源墙上的房源单不到二十张');
  assert.ok(named(p, 'key box')[0].parts.length >= 11 && named(p, 'key box')[0].parts.every((x) => partBox(x)[2] <= -Z + 0.001), '钥匙箱要在后墙上、挂着钥匙牌');
  /* 三张工位排成一排；每张有一台亮着的显示器；头两张坐着上班的经纪人，第三张坐着另一位经纪人，都在桌子后面朝着门外，白衬衫 */
  const desks = named(p, 'agent desk').map(itemFoot); assert.ok(desks.every((f) => near(f[1], desks[0][1]) && f[2] - f[0] >= 1.39), '三张工位要排成一排');
  assert.ok(named(p, 'agent desk').every((it) => it.parts.some((x) => x.glow)), '每张工位上一台亮着的显示器');
  AGENT_DESKS.forEach(([x, z], k) => {
    const agent = p.stand.find((s) => s.x === x && near(s.z, z + DESK_SEATS.agent)); assert.ok(agent, `第 ${k} 张工位没坐经纪人`);
    assert.equal(!!agent.staff, k < 2, `第 ${k} 张工位：头两张是上班的`); assert.ok(agent.a === 'Sitting' && (agent.ry || 0) === 0 && agent.wear === 6 && inside(agent, desks[k]), `第 ${k} 张工位的经纪人要坐在桌子后面朝外`);
  });
  const askers = p.extras.filter((s) => s.a === 'Sitting'); assert.equal(askers.length, 2, '头两张工位对面各坐一个来问房的');
  for (const s of askers) assert.ok(s.ry === P && desks.some((f) => inside(s, f) && s.z > (f[1] + f[3]) / 2), `(${s.x}, ${s.z}) 来问房的要坐在工位对面、朝着经纪人`);
  /* 洽谈桌：经纪人坐里面朝外，一对夫妻坐对面朝着他 */
  const talk = footOfName(p, 'meeting table'), at = everyone(p).filter((s) => s.a === 'Sitting' && inside(s, talk));
  assert.equal(at.length, 3, '洽谈桌坐着三个人'); assert.equal(at.filter((s) => (s.ry || 0) === 0 && s.z < TALK.z).length, 1, '经纪人坐里面朝外');
  const couple = at.filter((s) => s.ry === P && s.z > TALK.z); assert.equal(couple.length, 2, '一对夫妻坐对面'); assert.ok(near(Math.abs(couple[0].x - couple[1].x), 0.76), '夫妻挨着坐');
  assert.ok(p.stand.some((s) => !s.staff && s.a !== 'Sitting' && s.hold === 'phone'), '有一个站着打电话的');
});

test('直播电商：后墙前三个小直播间，主播拿着话筒对着补光灯圈里的手机讲；左墙货架、选品桌前的运营看着屏幕；两张打包台后面三个打包的；快递筐、门边的快递笼车', () => {
  const p = planOf('ecom'), Z = p.d / 2;
  for (const [n, layer, min] of [['livestream booth', 'std', 3], ['packing table', 'std', 2], ['parcel bin', 'std', 1], ['parcel roll cage', 'std', 1], ['store shelf', 'std', 1], ['product picking table', 'std', 1], ['Potted plant', 'std', 1], ['data screen', 'wall', 1], ['data bar', 'wall', 3]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `直播电商的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'livestream booth'), 3); assert.equal(count(p, 'packing table'), 2);
  for (const n of ['workstation', 'meeting room', 'front desk', 'printer', 'feature wall', 'livestream corner', 'projector screen', 'whiteboard']) assert.equal(count(p, n), 0, `还留着粉色普通办公室的${n}`);
  /* 三个直播间靠后墙一字排开，各有一块不同颜色的背景板、一个亮着的灯圈和一部手机；每间正好一个拿话筒的主播，在直播间里面、脸朝外 */
  const booths = named(p, 'livestream booth'); assert.equal(new Set(booths.map((it) => it.parts[0].c)).size, 3, '三块背景板颜色各不相同');
  const hosts = everyone(p).filter((s) => s.hold === 'mic'); assert.equal(hosts.length, 3, '三个主播');
  booths.forEach((it, k) => { const f = itemFoot(it);
    assert.ok(f[1] < -Z + 0.3, `第 ${k} 个直播间没靠后墙`); assert.ok(near((f[0] + f[2]) / 2, BOOTHS[k][0]), 'BOOTHS 记的就是直播间的位置');
    assert.ok(it.parts.some((x) => x.g === 'cyl' && x.glow && x.s[0] >= 0.25), `第 ${k} 个直播间没有亮着的补光灯圈`); assert.ok(it.parts.some((x) => x.g === 'box' && x.c === '#15171c'), `第 ${k} 个直播间没有手机`);
    const inBooth = hosts.filter((s) => inside(s, f)); assert.equal(inBooth.length, 1, `第 ${k} 个直播间里要正好一个主播`);
    const h = inBooth[0]; assert.ok(h.on && (h.ry || 0) === 0 && near(h.z, BOOTHS[k][1] + HOST_Z) && !h.staff, `第 ${k} 个直播间的主播要在样品台后面朝外`); });
  assert.ok(hosts.some((s) => s.a === 'Sitting') && hosts.some((s) => s.a !== 'Sitting'), '有坐着播的（首饰、零食），也有站着播的（衣服）');
  assert.ok(booths[0].parts.filter((x) => x.c === '#d4a017').length >= 6, '首饰直播间的托盘上摆着金饰'); assert.ok(booths[1].parts.filter((x) => x.g === 'box' && near(x.s[1], 0.68)).length >= 4, '衣服直播间挂着一排衣服');
  assert.ok(booths[2].parts.filter((x) => x.g === 'cyl' && near(x.s[1], 0.22)).length >= 2, '零食茶叶直播间摆着茶叶罐');
  /* 选品桌：运营背对门坐着、看着桌上那台亮着的显示器 */
  const pick = named(p, 'product picking table')[0], screen = pick.parts.find((x) => x.glow)!, op = p.stand[postIndex(p, 'dev')]; /* 2026-11-27: the operator's chair is the room's 'seat' post; `ecom` itself is a staff slot now */
  assert.ok(near(itemFoot(pick)[0] + 0.9, PICK.x), 'PICK 记的就是选品桌的位置'); assert.ok(op.a === 'Sitting' && facing(op, screen.p[0], screen.p[2]), '运营看着屏幕');
  /* 打包的：至少三个人站在打包台后面、朝着台子；台上有纸箱和面单 */
  const packs = named(p, 'packing table').map(itemFoot), packers = everyone(p).filter((s) => s.a !== 'Sitting' && !s.walk && packs.some((f) => gapTo(s.x, s.z, f) < 0.6 && s.z < f[1] && facingFoot(s, f)));
  assert.ok(packers.length >= 3, '打包台后面要有三个打包的'); assert.ok(named(p, 'packing table').every((it) => it.parts.some((x) => x.c === '#ffffff') && it.parts.filter((x) => x.g === 'box').length >= 10), '打包台上有纸箱和面单');
  assert.deepEqual(PACK_TABLES.map(([x]) => x), packs.map((f) => Math.round((f[0] + f[2]) * 50) / 100));
  /* 上班的：一个在货架前理货，一个抱着样品从货架那头走到直播间门口 */
  const shelves = named(p, 'store shelf').map(itemFoot), [s0, s1] = p.stand;
  assert.ok(shelves.some((f) => gapTo(s0.x, s0.z, f) < 1.0 && facingFoot(s0, f)) && s0.hold === 'box', '理货的在货架前');
  assert.ok(s1.walk && s1.hold === 'box' && shelves.some((f) => gapTo(s1.x, s1.z, f) < 1.0) && booths.some((it) => gapTo(s1.walk![0], s1.walk![1], itemFoot(it)) < 1.0), '送样品的从货架走到直播间');
  /* 快递员抱着箱子站在快递笼车边；笼车在门这一边 */
  const cage = footOfName(p, 'parcel roll cage'); assert.ok(cage[0] > 0 && near((cage[0] + cage[2]) / 2, CAGE.x), '快递笼车在门这一边');
  assert.ok(p.extras.some((s) => s.hold === 'box' && gapTo(s.x, s.z, cage) < 0.8 && facingFoot(s, cage)), '笼车边有个来拉货的快递员');
});

test('UPS寄件点：黑衣店员一个在寄件柜台后面、一个在保价封装台当面封件；寄首饰的客人拎着袋子在保价台前；快递员抱着箱子走到笼车边；自助寄件机、地秤、包装材料架；不再是驿站', () => {
  const p = planOf('sf'), X = p.w / 2;
  for (const [n, layer, min] of [['shipping counter', 'std', 1], ['packing supply rack', 'std', 1], ['insured packing station', 'std', 1], ['self-serve shipping kiosk', 'std', 1], ['roll cage', 'std', 1], ['floor scale', 'std', 1], ['parcel pile', 'std', 1], ['brand wall', 'wall', 1], ['rate board', 'wall', 1], ['rate board line', 'wall', 3]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `UPS的${n}(${layer}）不到 ${min} 件`);
  for (const n of ['store shelf', 'low shelf', 'counter', 'parcel kiosk', 'roller table', 'woven bag', 'brand band', 'brand lettering']) assert.equal(count(p, n), 0, `还留着驿站的${n}`);
  const counterF = footOfName(p, 'shipping counter'), seal = footOfName(p, 'insured packing station'), cart = footOfName(p, 'roll cage'), kiosk = footOfName(p, 'self-serve shipping kiosk');
  assert.ok(near((counterF[0] + counterF[2]) / 2, SEND.x) && near((seal[0] + seal[2]) / 2, SEAL.x) && near((cart[0] + cart[2]) / 2, SF_CART.x), 'SEND、SEAL、SF_CART 记的就是这几件的位置');
  /* 店员：两个都穿黑衣；一个站在柜台和后墙之间朝外，一个站在保价台里面一边 */
  const [a, b] = p.stand; assert.ok(a.wear === 7 && b.wear === 7, 'UPS的店员穿黑衣');
  assert.ok(a.z < counterF[1] && a.x > counterF[0] && a.x < counterF[2] && gapTo(a.x, a.z, counterF) < 0.6 && (a.ry || 0) === 0, '一个店员在寄件柜台后面');
  assert.ok(b.z < seal[1] && gapTo(b.x, b.z, seal) < 0.6 && facingFoot(b, seal), '一个店员在保价封装台里面');
  /* 客人：寄首饰的拎着袋子在保价台外面朝着它；抱着箱子的在柜台前；拿手机的在自助寄件机前 */
  const jewel = p.stand.find((s) => !s.staff && s.hold === 'bag'); assert.ok(jewel && jewel.z > seal[3] && gapTo(jewel.x, jewel.z, seal) < 0.6 && facingFoot(jewel, seal), '保价台前没有寄首饰的客人');
  assert.ok(named(p, 'insured packing station')[0].parts.some((x) => x.c === '#c62828') && named(p, 'insured packing station')[0].parts.some((x) => x.c === '#e3f2fd'), '保价台上一个封口袋、一只首饰盒');
  assert.ok(p.stand.some((s) => !s.staff && !s.walk && s.hold === 'box' && s.z > counterF[3] && gapTo(s.x, s.z, counterF) < 0.6 && facingFoot(s, counterF)), '柜台前没有抱着箱子寄件的');
  assert.ok(p.stand.some((s) => s.hold === 'phone' && gapTo(s.x, s.z, kiosk) < 0.8 && facingFoot(s, kiosk)), '自助寄件机前没有扫码的');
  assert.ok(kiosk[2] > X - 1 && named(p, 'self-serve shipping kiosk')[0].parts.some((x) => x.glow), '自助寄件机靠右墙、屏幕亮着');
  /* 快递员：抱着箱子，从柜台那头走到笼车边，站住的时候朝着笼车 */
  const courier = p.stand.find((s) => s.walk && s.hold === 'box'); assert.ok(courier, '没有推货的快递员'); const end = courier.walk!;
  assert.ok(gapTo(courier.x, courier.z, counterF) < 1.0 && gapTo(end[0], end[1], cart) < 0.6 && Math.hypot(end[0] - courier.x, end[1] - courier.z) >= 1.5 && facingFoot({ x: end[0], z: end[1], ry: end[2] }, cart), '快递员要从柜台那头走到笼车边');
  /* 柜台上电子秤的绿色读数、地秤的读数都亮着；地秤的钢板贴着地 */
  assert.ok(named(p, 'shipping counter')[0].parts.some((x) => x.glow && x.c === '#39e58c'), '柜台上的电子秤读数'); const scale = named(p, 'floor scale')[0];
  assert.ok(scale.parts.some((x) => x.glow) && partBox(scale.parts[0])[4] <= 0.07, '地秤是一块贴地的钢板加一块读数');
  /* 包装材料架顺着左墙，插着十几片压扁的纸箱 */
  const rack = named(p, 'packing supply rack')[0]; assert.ok(itemFoot(rack)[0] < -X + 0.1, '包装材料架靠左墙'); assert.ok(rack.parts.filter((x) => x.g === 'box' && near(x.s[0], 0.05)).length >= 10, '材料架上插着压扁的纸箱');
});

test('一间一个样子：占地家具的名字和全城别的种类的每一间都不一样，三间之间也不一样；摆法也不同于全城任何一间（UPS不再和驿站同一种摆法）', () => {
  const mine = new Set(VARIANTS.map(nameOf)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    VARIANTS.forEach((v, k) => { if (r.kind !== MINE[v].kind) assert.notEqual(s, sigs[k], `${refKey(r)} 摆的家具名字和 ${nameOf(v)} 一模一样：${s}`); });
    assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这三间的一间一样`); }
  assert.notEqual(shapeOf(planOf('sf')), shapeOf(roomPlan({ kind: 'depot' }, 0)), 'UPS和Canada Post 邮局不再是同一种摆法');
});

test('背景声跟着种类走：两间写字楼是敲键盘的声音，UPS是机器声（这三间不加自己的背景声）', () => {
  assert.equal(soundOf('office', 'agency'), ROOM_SOUND.office); assert.equal(soundOf('office', 'ecom'), 'keys'); assert.equal(ROOM_SOUND.office, 'keys');
  assert.equal(soundOf('depot', 'sf'), ROOM_SOUND.depot); assert.equal(ROOM_SOUND.depot, 'machine');
});

/** 从 a 走到 b 的路上（两头 END_FREE 以内不算）第一个站不下人的地方，和 roomWay.test.ts 的量法一样；都站得下返回 null */
function firstBad(plan: RoomPlan, w: readonly P2[]): [number, number] | null {
  const free = freeOf(plan, [], BODY_TIGHT), a = w[0], b = w[w.length - 1];
  for (let i = 1; i < w.length; i++) { const p = w[i - 1], q = w[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05));
    for (let k = 0; k <= n; k++) { const x = p[0] + ((q[0] - p[0]) * k) / n, z = p[1] + ((q[1] - p[1]) * k) / n;
      if (Math.hypot(x - a[0], z - a[1]) < END_FREE || Math.hypot(x - b[0], z - b[1]) < END_FREE) continue; if (!free(x, z)) return [+x.toFixed(2), +z.toFixed(2)]; } }
  return null;
}

test('装扮的空位、玩家的站位、能用的点、走过去的路：空位都够四个，合适的每件摆设放上去都守规矩，门里铺得下地垫；玩家有六个站位；中介、电商排得上“浇点水”，UPS第一个点是笼车“搭把手”', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = nameOf(v), ws = wallSpots(p), fs = floorSpots(p), bigs = [...bigPropsFor(p.kind), ...SIGN_PROPS], smalls = smallPropsFor(p.kind), M = PROP_LIMIT.mat;
    assert.ok(ws.length >= 4, `${nm} 的贴墙空位只有 ${ws.length} 个`); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    /* 门里面的地垫（roomDress 的 matSpot）：贴着右墙里面一点，那块地上没有贴地的东西，离家具也有空 */
    const mx = Math.round((p.w / 2 - 0.3 - M.d / 2) * 100) / 100, mat: Foot4 = [mx - M.d / 2, p.door - M.w / 2, mx + M.d / 2, p.door + M.w / 2];
    assert.ok(p.items.every((it) => it.layer !== 'flat' || rectGap(mat, itemFoot(it)) >= 0.05) && p.items.every((it) => it.layer !== 'std' || rectGap(mat, itemFoot(it)) > 0.1), nm + ' 门里铺不下地垫');
    const m = mirrorPlan(p), vs = visitorSpots(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    /* 最难走的样子：前四个贴墙空位、前四个地面空位全摆上东西（真的装扮只摆一大一小），每件都按尺寸上限的整块方块算（不叫能用的名字，不占“浇点水”那一组的名额），原样和对调都算 */
    const L = PROP_LIMIT, block = (n: string, x: number, z: number, w: number, h: number): Item => ({ n, layer: 'std', parts: [bx(x, 0, z, w, h, w, '#9e9e9e')] });
    const crowded: RoomPlan = { ...p, items: [...p.items, ...ws.slice(0, 4).map((s) => block('装扮大件', s.x, s.z, L.big.w, L.big.h)), ...fs.slice(0, 4).map((s) => block('装扮小件', s.x, s.z, L.small.w, L.small.h))] };
    for (const q of [p, m, crowded, mirrorPlan(crowded)]) {
      const sp = spotsOf(q), tag = nm + (q === p ? '' : q === m ? '（对调）' : '（摆满）'), home = visitorSpots(q, 1)[0];
      assert.ok(sp.length >= 1 && sp.length <= 6, tag + ' 能用的点 ' + sp.length); assert.ok(home, tag + ' 没有玩家站位');
      if (v === 'sf') assert.ok(sp[0].thing.n === 'roll cage' && sp[0].thing.label === 'Lend a hand', tag + ' 的第 0 个点不是笼车“搭把手”'); else assert.ok(sp.some((s) => s.thing.n === 'Potted plant' && s.thing.label === 'Water it'), tag + ' 排不上“浇点水”');
      for (const s of sp) { const w = wayOf(q, home, s.at, everyone(q)), bad = firstBad(q, w); assert.equal(bad, null, `${tag}：走到第 ${s.i} 个点（${s.thing.n}）的路在 ${bad} 穿过了家具`); }
    }
  }
});

/* 接上以后才跑：总装的人在 venueRooms.ts 的 office、depot 那两截接上了这三间（三个变体本来就在 ROOM_REFS 里，所以拿 roomPlan 搭出来的是不是这里搭的来认） */
const wired = VARIANTS.every((v) => fingerprint(roomPlan({ kind: MINE[v].kind, v }, 0)) === fingerprint(planOf(v)));

test('接上以后：roomPlan 搭出来的就是这三间，十二种配色都一样；华人地产经纪、跨境电商产业园、小印度的直播基地、UPS进去就是它们；上班坐的位置、能用的点照样对', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7, 12]) assert.equal(fingerprint(roomPlan({ kind: MINE[v].kind, v }, seed)), fingerprint(planOf(v)), `roomPlan(${nameOf(v)}, ${seed}) 不是这一间`);
  /* 2026-11-27: Markham Centre ('longgang') is a retired landmark and the three doors are scenery; the places still open these rooms when asked directly (insideOfPlace does not need the district to exist) */
  const ley = insideOfPlace('village', 'leyoujia'), hub = insideOfPlace('longgang', 'ecomhub'), sf = insideOfPlace('shuibei', 'sf'); assert.ok(ley); assert.ok(hub); assert.ok(sf);
  assert.deepEqual([ley.kind, ley.v], ['office', 'agency'], '老街区的华人地产经纪'); assert.deepEqual([hub.kind, hub.v], ['office', 'ecom'], '万锦的跨境电商产业园'); assert.deepEqual([sf.kind, sf.v], ['depot', 'sf'], '小印度的UPS');
  assert.deepEqual(roomOfSign('Livestream Studio · Jewellery Sales', 12), { kind: 'office', v: 'ecom' }, '小印度挂着“直播基地”的那一栋');
  assert.notEqual(shapeKey({ kind: 'depot' }), shapeKey({ kind: 'depot', v: 'sf' }), '名单里UPS和驿站分成两种摆法');
  assert.equal(postStand(roomPlan(ley, 0), 'dev')!.x, AGENT_DESKS[2][0], '房产中介上班坐第三张工位'); assert.equal(postStand(roomPlan(ley, 0), 'agent'), null); assert.ok(postStand(roomPlan(hub, 0), 'ecom') && postStand(roomPlan(hub, 0), 'streamer'));
  assert.equal(spotsOf(roomPlan({ kind: 'depot', v: 'sf' }, 0))[0].thing.label, 'Lend a hand');
});
