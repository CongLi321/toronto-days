// 湖滨大厦、梅尔拉斯特曼广场的大堂和物业服务中心（rooms/parkLobbies.ts，spec-match.md 3.2 和 4.2 的 M4）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这三间自己的：规格里钉的家具和件数、窗里数得出三条连廊、员工从闸机中间的通道刷卡进出、骑手和送餐机器人、笼里悬停的无人机、L 形前台和门禁闸旁的保安。
// 最后一组等总装的人接上以后才跑（现在跳过）：屋子、场所真的指到这三间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { PLACE_DEFS } from './data';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm, type Stand } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Box6, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { SKY_CAGE, TENCENT_GATES, TENCENT_GATE_Z, estateOffice, skycityLobby, tencentLobby } from './rooms/parkLobbies';
import { PLACE_ROOM, ROOM_REFS, ROOM_SOUND } from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

const MINE = { tencent: tencentLobby, skycity: skycityLobby, estate: estateOffice };
type V = keyof typeof MINE;
const VARIANTS: V[] = ['tencent', 'skycity', 'estate'];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'lobby', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<V, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v](), v); BUILT.set(v, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const feet = (p: RoomPlan, n: string): Foot4[] => p.items.filter((it) => it.n === n && it.layer === 'std').map(itemFoot);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const f = feet(p, n); assert.ok(f.length, `lobby/${p.v} 里没有${n}`); return f[0]; };
const boxesOf = (p: RoomPlan, n: string): Box6[] => p.items.filter((it) => it.n === n).flatMap((it) => it.parts.map(partBox));
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const gap = (x: number, z: number, f: Foot4) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
const near = (s: { x: number; z: number }, fs: Foot4[], d: number) => fs.some((f) => gap(s.x, s.z, f) <= d);
const people = (p: RoomPlan): Stand[] => [...p.stand, ...p.extras];
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
/** 一个零件在地上转过的角是不是斜的（不是 90 度的倍数）：无人机的机臂是斜着交叉的 */
const slanted = (x: { ry?: number }) => Math.abs(Math.sin((x.ry || 0) * 2)) > 0.99;

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照规格；自己排好了背景人；声音是安静的', () => {
  for (const v of VARIANTS) { assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样'); assert.equal(MINE[v]().own, true, v + '：自己把背景人排好了（own），不走 EXTRA'); }
  const t = planOf('tencent'), s = planOf('skycity'), e = planOf('estate');
  assert.deepEqual([t.w, t.d, t.h, t.door, t.walls], [16, 10, 6, 3, 'all']); assert.deepEqual([s.w, s.d, s.h, s.door, s.walls], [16, 10, 6.5, 3, 'all']);
  assert.deepEqual([e.w, e.d, e.h, e.walls], [12, 8.4, 3.4, 'all']); assert.ok(Math.abs(e.door - 2.2) < 1e-9, '物业中心的门在 z = 2.2');
  assert.equal(t.wall, '#f2f1ec', '湖滨大厦是白墙'); assert.equal(new Set(VARIANTS.map((v) => planOf(v).wall + planOf(v).floor)).size, 3, '三间的墙色、地色各不一样');
  /* 两座塔楼的大堂用自己的灯带、灯环，物业中心用普通的顶灯 */
  assert.equal(count(t, 'overhead light'), 0); assert.equal(count(s, 'overhead light'), 0); assert.equal(count(e, 'overhead light'), 1); assert.ok(count(t, 'LED strip', 'ceil') >= 1 && count(s, 'light ring', 'ceil') >= 1);
  assert.equal(ROOM_SOUND.lobby, 'quiet', '三间都挂在大堂下面，背景声是安静的（规格没给这三间另加声音）');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'lobby/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length <= 14, nm + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 90, nm + ' 会动的东西零件太多');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
  }
  /* 规格写的会动的东西：滨海一个送餐机器人，梅尔拉斯特曼广场两架无人机，物业中心没有 */
  assert.deepEqual(VARIANTS.map((v) => planOf(v).movers.length), [1, 2, 0]);
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有，有走动的，有坐着的', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'lobby/' + v, all = people(p);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    assert.ok(all.some((s) => s.walk), nm + ' 要有走动的'); assert.ok(all.some((s) => s.a === 'Sitting' && s.on), nm + ' 要有坐着的');
  }
});

test('湖滨大厦：一整面落地窗，窗里一高一矮两栋楼和正好三条连廊；六台刷卡闸机中间留通道，四个员工从通道刷卡进出；前台、访客机、大屏、外卖柜、咖啡角都在', () => {
  const p = planOf('tencent'), X = p.w / 2, all = people(p);
  for (const [n, layer, min] of [['floor-to-ceiling window', 'wall', 1], ['tower silhouette', 'wall', 2], ['big screen', 'wall', 1], ['front desk', 'std', 1], ['visitor kiosk', 'std', 2], ['delivery locker', 'std', 1], ['coffee corner', 'std', 1], ['high table', 'std', 2], ['card turnstile', 'std', 6]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `湖滨大厦的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'visitor kiosk'), 2, '访客机两台'); assert.equal(count(p, 'card turnstile'), 6, '刷卡闸机六台');
  /* 落地窗：一整面（宽 14 米以上、从地脚到快顶），窗外是天 */
  const glass = p.items.find((it) => it.n === 'floor-to-ceiling window'); assert.ok(glass); const gb = partBox(glass.parts[0]);
  assert.equal(glass.parts[0].c, '@sky'); assert.ok(glass.parts[0].glow); assert.ok(gb[3] - gb[0] >= 14 && gb[1] <= 0.3 && gb[4] >= 5.5, '落地窗是一整面 ' + gb);
  /* 两栋楼一高一矮，都在窗里；三条连廊每条都搭在两栋楼上、各在一个高度、都低于矮的那栋楼顶、画在楼的前面 */
  const towers = boxesOf(p, 'tower silhouette').sort((a, b) => b[4] - a[4]), [tall, short] = towers, links = boxesOf(p, 'skybridge');
  assert.equal(towers.length, 2); assert.ok(tall[4] - short[4] >= 0.8, '一高一矮'); for (const b of towers) assert.ok(b[0] >= gb[0] && b[3] <= gb[3] && b[4] <= gb[4], '楼在窗里');
  assert.equal(links.length, 3, '窗里数得出三条连廊'); assert.equal(new Set(links.map((b) => b[1].toFixed(2))).size, 3, '三条连廊各在一个高度');
  const ovx = (a: Box6, b: Box6) => Math.min(a[3], b[3]) - Math.max(a[0], b[0]) > 0.05;
  for (const b of links) { assert.ok(ovx(b, tall) && ovx(b, short), '连廊两头搭在两栋楼上'); assert.ok(b[4] < short[4] && b[1] > short[1], '连廊在矮的那栋楼身上'); assert.ok(b[5] > tall[5], '连廊画在楼的前面'); }
  /* 六台闸机一排，中心照 TENCENT_GATES；最宽的空当在正中间，就是员工走的通道 */
  const gates = feet(p, 'card turnstile').sort((a, b) => a[0] - b[0]);
  for (const f of gates) assert.ok(Math.abs(mid(f)[1] - TENCENT_GATE_Z) < 1e-9, '六台在一排');
  assert.deepEqual(gates.map((f) => +mid(f)[0].toFixed(3)), TENCENT_GATES);
  const gaps = gates.slice(1).map((f, i) => f[0] - gates[i][2]), wide = Math.max(...gaps); assert.equal(gaps.indexOf(wide), 2, '通道在左三台和右三台中间'); assert.ok(wide >= 1.5, '通道宽 ' + wide);
  const lane: [number, number] = [gates[2][2], gates[3][0]], front = gates[0][3], back = gates[0][1];
  /* 刷卡过闸的：路线从闸机这一排的一边走到另一边，整条都在通道里、离两边的闸机都够 0.24 米；进去两个、出来两个 */
  const through = all.filter((s) => s.walk && Math.min(s.z, s.walk[1]) < back && Math.max(s.z, s.walk[1]) > front && Math.min(s.x, s.walk[0]) > lane[0] + 0.24 && Math.max(s.x, s.walk[0]) < lane[1] - 0.24);
  assert.ok(through.length >= 4, '刷卡过闸的 ' + through.length); assert.ok(through.filter((s) => s.walk![1] < s.z).length >= 2 && through.filter((s) => s.walk![1] > s.z).length >= 2, '进去两个、出来两个');
  /* 前台：两位上班的站在台后（台子和闸机之间），面朝镜头；前台前面有人办事 */
  const desk = footOfName(p, 'front desk');
  for (const s of p.stand.filter((x) => x.staff)) assert.ok(s.z < desk[1] && s.z > front && gap(s.x, s.z, desk) < 0.8 && s.x > desk[0] && s.x < desk[2] && (s.ry || 0) === 0, '前台两位站在台后');
  assert.ok(all.some((s) => !s.staff && s.z > desk[3] && near(s, [desk], 0.6)), '有人在前台办事');
  assert.ok(all.some((s) => near(s, feet(p, 'visitor kiosk'), 0.6) && (s.ry || 0) === P), '有访客在访客机前');
  /* 大屏在左墙高处，下沿 1.9 米以上（墙根留给装扮），屏是亮的 */
  for (const n of ['big screen frame', 'big screen', 'big screen image']) for (const b of boxesOf(p, n)) assert.ok(b[0] <= -X + 0.01 && b[1] >= 1.9, n + ' 不在左墙高处');
  assert.ok(p.items.find((it) => it.n === 'big screen')!.parts.every((x) => x.glow), '大屏是亮的');
  /* 外卖柜靠右墙、离门口一米二以上；骑手（黄衣服、抱着餐）站在柜前；送餐机器人一头停在外卖柜前、一头停在闸机旁 */
  const lockers = feet(p, 'delivery locker');
  for (const f of lockers) { assert.ok(f[2] > X - 0.02 && f[0] > X - 0.6, '外卖柜靠右墙'); assert.ok(f[3] < p.door - 1.2 || f[1] > p.door + 1.2, '外卖柜避开门口'); }
  const rider = all.find((s) => s.wear === 2 && s.hold === 'box'); assert.ok(rider, 'Delivery Courier'); assert.ok(near(rider, lockers, 0.8) && rider.hat?.startsWith('helmet'), '骑手戴着头盔站在外卖柜前');
  const bot = p.movers.find((m) => m.mode === 'stop'); assert.ok(bot, '送餐机器人');
  const at = (e: number[]) => ({ x: e[0], z: e[2] });
  assert.ok([bot.a, bot.b].some((e) => near(at(e), lockers, 1.0)) && [bot.a, bot.b].some((e) => near(at(e), gates, 1.0)), '机器人在外卖柜和闸机之间来回'); assert.ok(Math.hypot(bot.a[0] - bot.b[0], bot.a[2] - bot.b[2]) >= 2);
  /* 咖啡角在右前；两个人坐在高脚桌的吧凳上（人抬高 0.3 米） */
  for (const f of [...feet(p, 'coffee corner'), ...feet(p, 'high table')]) assert.ok(mid(f)[0] > 0 && mid(f)[1] > 0, '咖啡角在右前');
  const sitters = all.filter((s) => s.a === 'Sitting' && s.on && near(s, feet(p, 'high table'), 0.3)); assert.equal(sitters.length, 2, '两人坐在咖啡角'); for (const s of sitters) assert.equal(s.y, 0.3, '坐在吧凳上');
});

test('梅尔拉斯特曼广场：窗里两栋塔楼中间一座悬空连桥；亮着的产品墙上一排排无人机，三座无人机展台，试飞展示笼里一架在悬停，大堂上空还飞着一架；演示的人拿手机，一圈人围着看', () => {
  const p = planOf('skycity'), X = p.w / 2, all = people(p), [cx, cz] = SKY_CAGE;
  for (const [n, layer, min] of [['floor-to-ceiling window', 'wall', 1], ['tower silhouette', 'wall', 2], ['suspended bridge', 'wall', 1], ['product wall', 'std', 1], ['drone display', 'std', 3], ['flight demo cage', 'std', 1], ['front desk', 'std', 1], ['turnstile', 'std', 3], ['Sofa', 'std', 2]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `梅尔拉斯特曼广场的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'turnstile'), 3, '三台闸机'); assert.equal(count(p, 'Sofa'), 2, '两张沙发');
  /* 悬空连桥：高过 3.5 米，左右两头各搭在一栋楼上，在窗里 */
  const bridge = boxesOf(p, 'suspended bridge')[0], towers = boxesOf(p, 'tower silhouette'), glass = boxesOf(p, 'floor-to-ceiling window')[0];
  const touch = (t: Box6) => Math.min(t[3], bridge[3]) - Math.max(t[0], bridge[0]) > 0.05 && t[1] < bridge[4] && t[4] > bridge[1];
  assert.ok(bridge[1] > 3.5, '连桥悬在半空'); assert.ok(towers.some((t) => t[3] < 0 && touch(t)) && towers.some((t) => t[0] > 0 && touch(t)), '连桥两头搭在两栋楼上'); assert.ok(bridge[0] > glass[0] && bridge[3] < glass[3], '连桥在窗里');
  /* 产品墙靠左墙，背板亮着，三层每层四架小无人机（每架两根斜着的机臂） */
  const wall = p.items.find((it) => it.n === 'product wall'); assert.ok(wall); const wf = itemFoot(wall);
  assert.ok(wf[0] >= -X - 1e-9 && wf[0] < -X + 0.05 && wf[2] - wf[0] < 0.5 && wf[3] - wf[1] >= 3.9, '产品墙顺着左墙'); assert.ok(wall.parts.some((x) => x.glow), '产品墙是亮的');
  assert.ok(wall.parts.filter(slanted).length >= 24, '产品墙上的无人机模型不到十二架');
  /* 每座展台顶上都有一架无人机 */
  for (const it of p.items.filter((x) => x.n === 'drone display')) assert.ok(it.parts.filter((x) => slanted(x) && partBox(x)[1] > 0.95).length >= 2, '展台上没有无人机');
  /* 试飞展示笼 2.4 见方，中心在 SKY_CAGE，在屋子右边；笼里那架上下悬停（两头都在笼子里、高度在笼子以内） */
  const cage = footOfName(p, 'flight demo cage'); assert.ok(Math.abs(cage[2] - cage[0] - 2.4) < 0.01 && Math.abs(cage[3] - cage[1] - 2.4) < 0.01, '笼子 2.4 见方'); assert.ok(Math.abs(mid(cage)[0] - cx) < 1e-9 && Math.abs(mid(cage)[1] - cz) < 1e-9 && cx > 0);
  const cageTop = Math.max(...p.items.find((it) => it.n === 'flight demo cage')!.parts.map((x) => partBox(x)[4])), hover = p.movers.find((m) => m.mode === 'swing' && m.a[1] < 3);
  assert.ok(hover, '笼里悬停的无人机');
  for (const e of [hover.a, hover.b]) assert.ok(gap(e[0], e[2], cage) === 0 && e[1] >= 0.3 && e[1] + 0.1 < cageTop, '悬停的那架不在笼子里');
  assert.ok(Math.abs(hover.a[1] - hover.b[1]) >= 1 && hover.a[0] === hover.b[0] && hover.a[2] === hover.b[2], '笼里那架是上下动的');
  const fly = p.movers.find((m) => m !== hover); assert.ok(fly && fly.mode === 'swing' && fly.a[1] === 4.6 && fly.b[1] === 4.6 && Math.abs(fly.a[0] - fly.b[0]) >= 4, '大堂上空 4.6 米来回飞的一架');
  for (const m of p.movers) assert.ok(m.parts.filter(slanted).length === 2, '会动的两件都是无人机');
  /* 演示的人拿着手机站在笼子边、面朝笼子；另外至少四个人在 2.5 米以内围着看 */
  const demo = all.find((s) => s.hold === 'phone' && gap(s.x, s.z, cage) <= 0.8 && facing(s, cx, cz)); assert.ok(demo, '拿手机演示的人');
  const crowd = all.filter((s) => s !== demo && gap(s.x, s.z, cage) <= 1.2 && Math.hypot(s.x - demo.x, s.z - demo.z) <= 2.5 && facing(s, cx, cz)); assert.ok(crowd.length >= 4, '围着看的 ' + crowd.length);
  /* 前台：两位上班的站在台后、面朝门那一边；员工抱着纸箱走过；沙发上坐着人 */
  const desk = footOfName(p, 'front desk'); for (const s of p.stand.filter((x) => x.staff)) assert.ok(s.x < desk[0] && gap(s.x, s.z, desk) < 0.8 && s.ry === P / 2, '前台两位站在台后');
  assert.ok(all.some((s) => s.walk && s.hold === 'box' && Math.abs(s.walk[0] - s.x) >= 4), '员工抱着纸箱走过');
  assert.ok(all.filter((s) => s.a === 'Sitting' && s.on && near(s, feet(p, 'Sofa'), 0.3)).length >= 2, '两张沙发上都坐着人');
});

test('物业服务中心：L 形物业前台、绿色快递柜、公告栏、3 × 2 监控屏、两道门禁闸、报修登记台、访客登记机都在；保安在门禁闸旁，住户取件、老人看公告、有人填报修单', () => {
  const p = planOf('estate'), X = p.w / 2, B = -p.d / 2, all = people(p);
  for (const [n, layer, min] of [['management desk', 'std', 1], ['parcel locker', 'std', 1], ['bulletin board', 'wall', 1], ['security monitor', 'wall', 1], ['access gate', 'std', 2], ['maintenance request desk', 'std', 1], ['visitor sign-in kiosk', 'std', 1], ['waiting chair', 'std', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `物业中心的${n}(${layer}）不到 ${min} 件`);
  /* 前台是 L 形：一段顺着 x 的长台，右头往前拐出一段 */
  const deskIt = p.items.find((it) => it.n === 'management desk'); assert.ok(deskIt);
  const bodies = deskIt.parts.filter((x) => x.g === 'box' && Math.abs(x.s[1] - 1.05) < 1e-9).map(partBox); assert.equal(bodies.length, 2, '前台是两段');
  const long = bodies.find((b) => b[3] - b[0] > 2 * (b[5] - b[2])), side = bodies.find((b) => b[5] - b[2] > b[3] - b[0]); assert.ok(long && side, 'L 形：一段顺着 x、一段往前拐');
  assert.ok(side[2] >= long[5] - 1e-9 && side[2] <= long[5] + 1e-9 && side[0] < long[3] && side[3] > long[3] - 0.8, '拐出来的那段接在长台的右头、往前');
  /* 快递柜靠左墙，有一块亮着的取件屏 */
  const locker = footOfName(p, 'parcel locker'), lockerIt = p.items.find((it) => it.n === 'parcel locker')!; assert.ok(locker[0] <= -X + 0.01 && locker[2] - locker[0] < 0.6, '快递柜靠左墙'); assert.ok(lockerIt.parts.some((x) => x.glow), '取件屏');
  /* 公告栏贴在后墙，上面至少六张通知；监控屏 3 × 2，六块都亮着 */
  const board = p.items.find((it) => it.n === 'bulletin board')!, notes = board.parts.filter((x) => x.s[0] === 0.4 && (x.c === '#fafafa' || x.c === '#fff3c4'));
  assert.ok(partBox(board.parts[0])[2] <= B + 1e-9, '公告栏贴着后墙'); assert.ok(notes.length >= 6, '公告栏上的通知 ' + notes.length);
  const screens = p.items.find((it) => it.n === 'security monitor')!.parts.filter((x) => x.glow);
  assert.equal(screens.length, 6); assert.equal(new Set(screens.map((x) => x.p[0].toFixed(2))).size, 3, '三列'); assert.equal(new Set(screens.map((x) => x.p[1].toFixed(2))).size, 2, '两排');
  /* 两道门禁闸挡在通往小区里面的玻璃门前 */
  const gates = feet(p, 'access gate'), inner = boxesOf(p, 'inner door glass')[0]; assert.ok(inner && p.items.find((it) => it.n === 'inner door glass')!.parts[0].c === '@sky', '后墙上通往小区里面的玻璃门');
  for (const f of gates) assert.ok(f[0] < inner[3] && f[2] > inner[0] && f[1] - B < 1.6, '门禁闸挡在玻璃门前');
  /* 上班的两位：一个戴帽子的保安站在门禁闸旁，一个文员在前台后面 */
  const staff = p.stand.filter((s) => s.staff), guard = staff.find((s) => s.hat?.startsWith('cap')), clerk = staff.find((s) => s !== guard);
  assert.ok(guard && near(guard, gates, 0.6), '保安站在门禁闸旁'); assert.ok(clerk && clerk.z < long[2] && gap(clerk.x, clerk.z, itemFoot(deskIt)) < 0.8, '文员在前台后面');
  /* 客人：抱着箱子在快递柜前取件的住户、面朝公告栏的老人、在报修台填单的、在访客登记机前的；还有抱着箱子走过来的快递员 */
  assert.ok(all.some((s) => s.hold === 'box' && !s.walk && near(s, [locker], 0.8)), '住户在快递柜前取件');
  const bb = partBox(board.parts[0]); assert.ok(all.some((s) => (s.ry || 0) === P && s.x > bb[0] && s.x < bb[3] && s.z < B + 1.0), '老人站在公告栏前看通知');
  assert.ok(all.some((s) => near(s, feet(p, 'maintenance request desk'), 0.6)), '有人在报修台填单'); assert.ok(all.some((s) => near(s, feet(p, 'visitor sign-in kiosk'), 0.6)), '访客在登记机前');
  assert.ok(all.some((s) => s.walk && s.hold === 'box' && near({ x: s.walk[0], z: s.walk[1] }, [locker], 1.5)), '快递员抱着箱子走到快递柜前');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，三间之间也不一样；摆法也不同于原来那间小大堂', () => {
  const mine = new Set(VARIANTS.map((v) => 'lobby/' + v)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这三间的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这三间的一间一样`); }
  const old = stdSig(roomPlan({ kind: 'lobby' }, 0)); for (const v of VARIANTS) assert.notEqual(stdSig(planOf(v)), old, v + ' 还是原来那间小大堂');
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；每间都有能用的点', () => {
  const bigs = [...bigPropsFor('lobby'), ...SIGN_PROPS], smalls = smallPropsFor('lobby');
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'lobby/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, nm + ' 找不到贴墙的空位'); assert.ok(ws.some((s) => s.open), nm + ' 没有身后空着的贴墙空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    const sp = spotsOf(p); assert.ok(sp.length >= 1 && sp.length <= 6 && spotsOf(m).length <= 6, nm + ' 能用的点 ' + sp.length);
  }
  /* 各间排得上的事：滨海的绿植浇点水；梅尔拉斯特曼广场的沙发、物业中心的等候椅坐一会儿，而且坐得上那个现成的座 */
  assert.ok(spotsOf(planOf('tencent')).some((s) => s.thing.n === 'Potted plant' && s.thing.label === 'Water it'), '湖滨大厦的绿植排不上“浇点水”');
  for (const [v, n] of [['skycity', 'Sofa'], ['estate', 'waiting chair']] as [V, string][]) { const s = spotsOf(planOf(v)).find((x) => x.thing.n === n); assert.ok(s && s.thing.label === 'Sit a while' && s.seat && s.seat.a === 'Sitting', `lobby/${v} 的${n}排不上“坐一会儿”`); }
});

/* 接上以后才跑：ROOM_REFS 里有了这三间（总装的人改完 venues.ts、venueRooms.ts） */
const wired = VARIANTS.every((v) => ROOM_REFS.some((r) => r.kind === 'lobby' && r.v === v));
test('接上以后：roomPlan 搭出来的就是这三间；湖滨大厦、梅尔拉斯特曼广场一到就在自己的大堂，枫叶花园的物业服务中心进去是物业中心；街上的写字楼还是原来那间大堂', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'lobby', v }, seed)), fingerprint(planOf(v)), `roomPlan(lobby/${v}, ${seed}) 不是这一间`);
  assert.deepEqual([PLACE_ROOM.sp_tencent, PLACE_ROOM.sp_skycity, PLACE_ROOM.estatedesk], [{ kind: 'lobby', v: 'tencent' }, { kind: 'lobby', v: 'skycity' }, { kind: 'lobby', v: 'estate' }]);
  /* The sixty places (budget.ts): the Bay Adelaide Centre and Absolute Towers landmarks are retired — their place cards are gone, so nobody arrives in those lobbies
     (the two rooms stay in code, wired to their place ids above). The property management office still has its card and still opens its own room. */
  for (const [d, place] of [['tencent', 'sp_tencent'], ['skycity', 'sp_skycity']]) { assert.equal(PLACE_DEFS[place], undefined, place + ' has no card any more'); assert.equal(insideOfPlace(d, place), null, place); }
  for (const [d, place, v, title] of [['estate', 'estatedesk', 'estate', 'Property Management Office']]) {
    const one = insideOfPlace(d, place); assert.ok(one, place); assert.deepEqual([one.kind, one.v, one.title], ['lobby', v, title], place); assert.equal(PLACE_DEFS[place].name, title);
  }
  assert.ok(PLACE_DEFS.estatedesk.acts?.includes('parcel'), '物业中心卡上的收快递照样能做');
  const plain = roomPlan({ kind: 'lobby' }, 0); assert.ok(['front desk', 'Sofa'].every((n) => plain.items.some((it) => it.n === n)), '没有变体的大堂还是原来那间');
});
