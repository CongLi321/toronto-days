// 第一加拿大广场、港堡酒店的两间屋子（rooms/towerLobbies.ts，spec-match.md 3.2 和 4.2 的 M3）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomChecks.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这两间自己的：规格表里“钉的”家具一样不少、摆的地方对、人在干规格说的事，两间各是各的样子，也和全城别的屋子（包括原来那间小大堂）不一样。
// 最后一组等总装的人把它们接进 venueRooms.ts、venues.ts 才跑：没接的时候跳过。
import test from 'node:test';
import assert from 'node:assert/strict';
import { allBuildings, refKey, shapeOf } from './buildings';
import { insideOfPlace } from './placeInside';
import { LIFT_X, MODEL_AT, REVOLVE_LIFT_X, ROPES, TOWER_STEPS, guomaoLobby, pinganLobby } from './rooms/towerLobbies';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { AMBS, type Amb } from './sfx';
import * as venues from './venues';
import { roomPlan, type Item, type Part, type RoomPlan, type Stand } from './venueRooms';

const { ROOM_REFS, ROOM_SOUND, roomOfPlace } = venues;
const VARIANTS = ['pingan', 'guomao'] as const;
type V = (typeof VARIANTS)[number];
const BUILD: Record<V, () => Rm> = { pingan: pinganLobby, guomao: guomaoLobby };
/** 规格 3.2 那张表里的大小：宽 × 深 × 高 */
const SIZE: Record<V, [number, number, number]> = { pingan: [17, 10, 7], guomao: [15, 9.5, 5] };

/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'lobby', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<string, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(BUILD[v](), v); BUILT.set(v, p); } return p; };
const named = (p: RoomPlan, n: string): Item[] => p.items.filter((it) => it.n === n);
/** 叫这个名字的东西正好一件，拿出来 */
const only = (p: RoomPlan, n: string): Item => { const got = named(p, n); assert.equal(got.length, 1, `lobby/${p.v} 里的${n}该是一件，现在 ${got.length} 件`); return got[0]; };
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const mid = (f: readonly number[]): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const top = (x: Part) => x.p[1] + (x.g === 'sph' ? x.s[1] : x.s[1] / 2);
const bottom = (x: Part) => x.p[1] - (x.g === 'sph' ? x.s[1] : x.s[1] / 2);
/** 这个人面朝的方向（ry = 0 朝 +z、P/2 朝 +x）和他到 (x, z) 的方向夹角的余弦：1 是正对着 */
const facing = (s: Stand, x: number, z: number) => { const dx = x - s.x, dz = z - s.z, L = Math.hypot(dx, dz); return (Math.sin(s.ry || 0) * dx + Math.cos(s.ry || 0) * dz) / L; };
/** 面朝一件家具：朝着它占地上离自己最近的那一点 */
const facingFoot = (s: Stand, f: readonly number[]) => facing(s, Math.max(f[0], Math.min(f[2], s.x)), Math.max(f[1], Math.min(f[3], s.z)));
const lum = (c: string) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255); };

test('两间都搭得出来、每次一样；大小照规格；件数、零件、会动的东西在限度里；人自己排好了（own）', () => {
  for (const v of VARIANTS) {
    const r = BUILD[v](), p = planOf(v), nm = 'lobby/' + v, [w, d, h] = SIZE[v];
    assert.equal(r.own, true, nm + '：背景人自己排，不走 EXTRA'); assert.equal(fingerprint(planFrom(r, v)), fingerprint(p), nm + ' 两次搭出来不一样');
    assert.deepEqual([p.w, p.d, p.h], [w, d, h], nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 700, `${nm} 零件 ${partsOf(p)}，要给装扮和以后留余量`);
    assert.ok(p.movers.length >= 1 && p.movers.length <= 6, nm + ' 会动的东西'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 40, nm + ' 会动的东西零件太多');
    assert.equal(p.door, p.d / 2 - 2, nm + ' 的门在右墙 d/2 − 2'); assert.equal(p.walls, 'all'); assert.equal(named(p, 'overhead light').length, 0, nm + ' 用自己的灯，不要普通的顶灯');
  }
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；墙和地板混得了色；没有一间是左右对称的', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'lobby/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同（roomDress.test.ts 对每间屋子查的同一条） */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
  }
});

test('人：上班的排在最前面；客人的位置不少于四个；有背景人、不超过 24 个；门口一块空着', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'lobby/' + v, staff = p.stand.filter((s) => s.staff).length;
    assert.ok(staff >= 2, nm + ' 上班的'); assert.ok(p.stand.slice(0, staff).every((s) => s.staff), nm + '：上班的位置排在最前面（楼里来上班的人按顺序先占）');
    assert.ok(p.stand.length - staff >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1 && p.extras.length <= 24, `${nm} 背景人 ${p.extras.length}`);
    for (const s of [...p.stand, ...p.extras]) assert.ok(!(s.x > p.w / 2 - 1.0 && Math.abs(s.z - p.door) < 0.6), `${nm}: (${s.x}, ${s.z}) 堵着门`);
  }
});

test('平安：后墙正中一块 5 米高的大楼剖面灯箱，塔身一节比一节窄；右边四部快速电梯，门上都亮着楼层数', () => {
  const p = planOf('pingan'), box = only(p, 'tower cross-section lightbox'), f = itemFoot(box);
  assert.equal(box.layer, 'wall'); assert.ok(Math.abs(mid(f)[0]) < 0.5, '灯箱在后墙正中'); assert.ok(f[3] <= -p.d / 2 + 0.2, '灯箱贴着后墙');
  const panel = box.parts.filter((x) => x.glow && x.g === 'box' && x.s[1] > 4); assert.equal(panel.length, 1, '一块发亮的灯片'); assert.equal(panel[0].s[1], 5, '灯片 5 米高');
  const steps = box.parts.filter((x) => x.g === 'box' && !x.glow && x.s[2] === 0.08).sort((a, b) => a.p[1] - b.p[1]);
  assert.equal(steps.length, TOWER_STEPS.length, '塔身的节数');
  for (let i = 1; i < steps.length; i++) { assert.ok(steps[i].s[0] < steps[i - 1].s[0], `第 ${i} 节没有比下面那节窄`); assert.ok(Math.abs(bottom(steps[i]) - top(steps[i - 1])) < 1e-9, `第 ${i} 节没有压在下面那节上`); }
  for (const x of steps) assert.ok(top(x) <= top(panel[0]) && bottom(x) >= bottom(panel[0]), '塔身在灯片里面');
  const lifts = named(p, 'express elevator'); assert.equal(lifts.length, 4, '四部快速电梯'); assert.deepEqual(lifts.map((it) => +mid(itemFoot(it))[0].toFixed(3)), LIFT_X);
  for (const it of lifts) {
    assert.equal(it.layer, 'wall'); assert.ok(mid(itemFoot(it))[0] > 2, '电梯在后墙右边');
    const doorTop = Math.max(...it.parts.filter((x) => bottom(x) < 0.01).map(top)), lit = it.parts.filter((x) => x.glow);
    assert.equal(lit.length, 1, '门上一块楼层数'); assert.ok(bottom(lit[0]) > doorTop, '楼层数在门框上面');
  }
});

test('平安：左边观光层售票台（4.2 米长、三个窗口三块屏）；中间四排蛇形排队栏杆；电梯前安检机、安检门、三台检票闸机', () => {
  const p = planOf('pingan'), desk = only(p, 'observation deck ticket desk'), df = itemFoot(desk);
  assert.ok(df[0] < -p.w / 2 + 1.3 && mid(df)[0] < -p.w / 4, '售票台在左边'); const long = Math.max(df[2] - df[0], df[3] - df[1]); assert.ok(long >= 4.2 && long <= 4.3, '售票台长 ' + long);
  assert.equal(desk.parts.filter((x) => x.glow).length, 3, '三个窗口各一块屏');
  const ropes = named(p, 'queue rope'); assert.equal(ropes.length, 4); assert.ok(ropes.length >= 3);
  const rows = ropes.map(itemFoot).sort((a, b) => a[1] - b[1]);
  for (let i = 1; i < rows.length; i++) { assert.ok(rows[i][1] - rows[i - 1][3] >= 0.8, '两排栏杆中间站得下人'); assert.notEqual(mid(rows[i])[0], mid(rows[i - 1])[0], '一排往左错、一排往右错，拉出来是蛇形'); }
  assert.deepEqual(rows.map((f) => mid(f).map((n) => +n.toFixed(3))), [...ROPES].sort((a, b) => a[1] - b[1]));
  const xray = itemFoot(only(p, 'X-ray scanner')), arch = itemFoot(only(p, 'metal detector')), gates = named(p, 'ticket turnstile').map(itemFoot);
  assert.equal(gates.length, 3, '三台检票闸机'); const liftX0 = Math.min(...LIFT_X) - 0.6, liftX1 = Math.max(...LIFT_X) + 0.6;
  for (const g of gates) {
    assert.ok(g[3] < arch[1] && g[3] < xray[1], '闸机在安检后面（离电梯更近）'); assert.ok(g[1] > -p.d / 2 + 1.0, '闸机前面留出等电梯的地方');
    assert.ok(mid(g)[0] > liftX0 && mid(g)[0] < liftX1, '闸机对着电梯');
  }
  assert.ok(Math.abs(mid(xray)[1] - mid(arch)[1]) < 0.01 && xray[2] < arch[0], '安检机和安检门并排，安检机在左');
  assert.ok(Math.max(...rows.map((f) => f[2])) < xray[0], '排完队往右走到安检');
});

test('平安：前面一座 2.6 米高的大楼模型（顶上塔尖）；后左角一部观光电梯在井里上下（10 秒一趟）；左前一个纪念品柜', () => {
  const p = planOf('pingan'), model = only(p, 'tower model'), mf = itemFoot(model), hi = Math.max(...model.parts.map(top));
  assert.ok(hi >= 2.6 && hi <= 2.7, '模型高 ' + hi); assert.ok(mid(mf)[1] > p.d / 4, '模型在前面');
  assert.ok(model.parts.some((x) => x.g === 'cyl' && top(x) >= 2.55 && x.s[0] <= 0.03), '顶上一根塔尖');
  const shaft = only(p, 'glass elevator'), sf = itemFoot(shaft), [sx, sz] = mid(sf);
  assert.ok(sx < -p.w / 2 + 1.5 && sz < -p.d / 2 + 1.5, '观光电梯在后左角');
  assert.equal(p.movers.length, 1); const m = p.movers[0];
  assert.equal(m.mode, 'stop'); assert.equal(m.t, 10); assert.ok([m.a[0] - sx, m.a[2] - sz, m.b[0] - sx, m.b[2] - sz].every((n) => Math.abs(n) < 1e-9), '轿厢在井的正中，只上下走'); assert.ok(m.b[1] - m.a[1] >= 4, '上下走 4 米多');
  for (const x of m.parts) { const half = x.s[0] / 2; assert.ok(sx - half > sf[0] + 0.08 && sx + half < sf[2] - 0.08, '轿厢比井的立柱小一圈'); }
  assert.ok(Math.max(...m.parts.map(top)) + m.b[1] <= Math.max(...shaft.parts.map(top)), '轿厢升到顶也在井里');
  const shop = itemFoot(only(p, 'souvenir case')); assert.ok(mid(shop)[0] < -p.w / 2 + 1 && mid(shop)[1] > 0, '纪念品柜在左前');
});

test('平安的人：两位售票员在售票台后面、一位安检员守着安检门；栏杆里排着六个背包拿手机的游客；有人对着模型拍照；一对坐在长椅上', () => {
  const p = planOf('pingan'), staff = p.stand.filter((s) => s.staff), df = itemFoot(only(p, 'observation deck ticket desk')), af = itemFoot(only(p, 'metal detector'));
  assert.equal(staff.length, 3, '售票员两位、安检员一位');
  const sellers = staff.filter((s) => s.x < df[0] && s.x > -p.w / 2 && s.z > df[1] && s.z < df[3]); assert.equal(sellers.length, 2, '售票员在售票台和左墙之间');
  for (const s of sellers) assert.ok(facingFoot(s, df) > 0.99, '售票员面朝售票台');
  const guard = staff.filter((s) => gapTo(s.x, s.z, af) <= 1.0); assert.equal(guard.length, 1, '安检员站在安检门旁边'); assert.ok(facingFoot(guard[0], af) > 0.99, '安检员面朝安检门');
  const rows = named(p, 'queue rope').map(itemFoot).sort((a, b) => a[1] - b[1]), x0 = Math.min(...rows.map((f) => f[0])), x1 = Math.max(...rows.map((f) => f[2]));
  const queued = p.extras.filter((s) => (s.hold === 'bag' || s.hold === 'phone') && s.x > x0 && s.x < x1 && rows.some((f, i) => i > 0 && s.z > rows[i - 1][3] && s.z < f[1]));
  assert.equal(queued.length, 6, '栏杆里排着六个游客'); assert.ok(queued.some((s) => s.hold === 'bag') && queued.some((s) => s.hold === 'phone'), '有背包的，也有拿手机的');
  assert.ok(queued.every((s) => Math.abs(Math.abs(s.ry || 0) - P / 2) < 1e-9), '排队的人顺着栏杆朝左或朝右');
  const mf = itemFoot(only(p, 'tower model')), [mx, mz] = mid(mf);
  assert.ok(p.stand.some((s) => !s.staff && s.hold === 'phone' && gapTo(s.x, s.z, mf) <= 1.0 && facing(s, mx, mz) > 0.99), '有人举着手机对着模型拍');
  const bench = itemFoot(only(p, 'seating bench')), pair = p.stand.filter((s) => s.a === 'Sitting' && s.on && gapTo(s.x, s.z, bench) < 0.3);
  assert.equal(pair.length, 2, '一对坐在长椅上'); assert.ok(pair.every((s) => !s.staff && (s.ry || 0) === 0), '坐着的两位面朝镜头');
});

test('港堡：后墙左半一面历史照片墙（三排泛黄照片），旁边一根楼层格子（十二块从下往上叠，越往上越浅）；右边金框的旋转餐厅专梯，门上一盏红色圆灯', () => {
  const p = planOf('guomao'), wall = only(p, 'history photo wall'), wf = itemFoot(wall);
  assert.equal(wall.layer, 'wall'); assert.ok(mid(wf)[0] < 0, '照片墙在后墙左半'); assert.ok(wf[3] <= -p.d / 2 + 0.2);
  const photos = wall.parts.filter((x) => x.g === 'box' && x.s[2] === 0.06 && x.s[0] === 0.78);
  assert.equal(photos.length, 15, '三排五列'); assert.equal(new Set(photos.map((x) => x.p[1])).size, 3, '三排'); assert.ok(new Set(photos.map((x) => x.c)).size >= 4, '照片的颜色有深有浅');
  const grid = only(p, 'floor grid'), gf = itemFoot(grid), lift = only(p, 'revolving restaurant elevator'), lf = itemFoot(lift);
  const blocks = grid.parts.filter((x) => x.g === 'box' && x.s[2] === 0.07).sort((a, b) => a.p[1] - b.p[1]);
  assert.equal(blocks.length, 12, '十二块'); assert.equal(new Set(blocks.map((x) => x.s[0])).size, 1, '一样宽');
  for (let i = 1; i < 12; i++) { assert.ok(bottom(blocks[i]) > top(blocks[i - 1]), `第 ${i + 1} 块没有叠在上一块上面`); assert.ok(lum(blocks[i].c) > lum(blocks[i - 1].c), `第 ${i + 1} 块没有比下面浅`); }
  assert.ok(gf[0] >= wf[2] && gf[2] <= lf[0], '楼层格子在照片墙和专梯之间'); assert.ok(gf[0] - wf[2] < 1.0, '紧挨着照片墙');
  assert.equal(lift.layer, 'wall'); assert.ok(mid(lf)[0] > 0, '专梯在后墙右边'); assert.ok(Math.abs(mid(lf)[0] - REVOLVE_LIFT_X) < 1e-9);
  const doorTop = Math.max(...lift.parts.filter((x) => bottom(x) < 0.01).map(top)), lamp = lift.parts.filter((x) => x.glow);
  assert.equal(lamp.length, 1); assert.equal(lamp[0].g, 'cyl', '圆灯'); assert.equal(lamp[0].c, '#e53935', '红色'); assert.ok(bottom(lamp[0]) > doorTop, '灯在门上面');
});

test('港堡：中间圆台上的旋转餐厅模型，那一圈窗以 0.25 慢慢转；水晶吊灯三圈小水晶挂在它正上方；左前大堂吧两张皮沙发夹一张茶几；老式前台；几盆棕榈', () => {
  const p = planOf('guomao'), mf = itemFoot(only(p, 'revolving restaurant model')), [mx, mz] = mid(mf);
  assert.deepEqual([+mx.toFixed(3), +mz.toFixed(3)], MODEL_AT); assert.ok(Math.abs(mx) < p.w / 4 && Math.abs(mz) < p.d / 4, '模型在屋子中间');
  assert.equal(p.movers.length, 1); const m = p.movers[0];
  assert.equal(m.spin, 0.25, '慢慢转'); assert.ok([m.a[0] - mx, m.a[2] - mz, m.b[0] - mx, m.b[2] - mz].every((n) => Math.abs(n) < 1e-9), '绕模型的中轴转'); assert.ok(m.parts.filter((x) => x.glow && x.g === 'box').length >= 8, '一圈窗');
  const ch = only(p, 'crystal chandelier'); assert.equal(ch.layer, 'ceil');
  const beads = ch.parts.filter((x) => x.g === 'sph'), rings = new Map<number, number>(); for (const x of beads) rings.set(x.p[1], (rings.get(x.p[1]) || 0) + 1);
  assert.ok([...rings.values()].filter((n) => n >= 8).length >= 3, '三圈小水晶'); assert.ok(beads.every((x) => x.glow), '水晶都亮着');
  const cx = beads.reduce((s, x) => s + x.p[0], 0) / beads.length, cz = beads.reduce((s, x) => s + x.p[2], 0) / beads.length; assert.ok(Math.hypot(cx - mx, cz - mz) < 0.05, '吊灯在模型正上方');
  assert.ok(Math.min(...ch.parts.map(bottom)) > Math.max(...only(p, 'revolving restaurant model').parts.map(top)) + 0.3, '吊灯碰不到模型');
  const sofas = named(p, 'leather sofa').map(itemFoot), tea = itemFoot(only(p, 'tea table'));
  assert.equal(sofas.length, 2, '两张皮沙发'); for (const f of sofas) assert.ok(mid(f)[0] < 0 && mid(f)[1] > 0, '沙发在左前');
  const [a, b] = sofas.sort((u, w) => u[0] - w[0]); assert.ok(tea[0] > a[2] && tea[2] < b[0], '茶几夹在两张沙发中间');
  const desk = itemFoot(only(p, 'vintage front desk')); assert.ok(mid(desk)[0] > 0, '前台在右边'); assert.ok(named(p, 'Potted plant').length >= 2, '几盆棕榈');
});

test('港堡的人：两位礼宾（一位在前台后面）；三个人在专梯前排队；白衣服务员从专梯走到大堂吧；老人坐沙发端着茶；游客拿手机拍照片墙', () => {
  const p = planOf('guomao'), staff = p.stand.filter((s) => s.staff), desk = itemFoot(only(p, 'vintage front desk'));
  assert.equal(staff.length, 2, '礼宾两位'); assert.ok(staff.some((s) => s.z < desk[1] && s.x > desk[0] && s.x < desk[2] && facingFoot(s, desk) > 0.99), '一位在前台后面，面朝前台');
  const lf = itemFoot(only(p, 'revolving restaurant elevator')), queue = p.stand.filter((s) => !s.staff && s.z < -2 && s.x > lf[0] - 0.5 && s.x < lf[2] + 0.5 && facing(s, REVOLVE_LIFT_X, -p.d / 2) > 0.9);
  assert.equal(queue.length, 3, '专梯前排着三个人');
  const sofas = named(p, 'leather sofa').map(itemFoot), walkers = p.extras.filter((s) => s.walk);
  assert.equal(walkers.length, 1); const w = walkers[0], end = w.walk!;
  assert.equal(w.wear, 6, '服务员穿白衣服'); assert.ok(Math.abs(w.x - REVOLVE_LIFT_X) <= 1.5 && w.z < -2.5, '从专梯那边出发');
  assert.ok(sofas.some((f) => gapTo(end[0], end[1], f) <= 1.5), '走到大堂吧'); assert.ok(Math.hypot(end[0] - w.x, end[1] - w.z) >= 4, '一路走过大半个大堂');
  assert.ok(p.stand.some((s) => s.a === 'Sitting' && s.on && s.hold === 'cup' && sofas.some((f) => gapTo(s.x, s.z, f) < 0.3)), '老人坐在皮沙发上端着茶');
  const wf = itemFoot(only(p, 'history photo wall'));
  assert.ok(p.stand.some((s) => !s.staff && s.hold === 'phone' && s.x > wf[0] && s.x < wf[2] && facing(s, s.x, -p.d / 2) > 0.99), '游客对着照片墙拍');
});

test('一栋一个样子：两间的摆法、占地家具的名字合起来都不一样；也和全城别的任何一间不一样（包括原来那间小大堂）', () => {
  const sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.notEqual(sigs[0], sigs[1]); assert.notEqual(shapes[0], shapes[1]);
  const old = roomPlan({ kind: 'lobby' }, 0); assert.ok(!shapes.includes(shapeOf(old)), '和原来的小大堂一样'); assert.ok(!sigs.includes(stdSig(old)));
  /* 接线以后名单里也有这两间，跳过它们自己 */
  const mine = new Set(VARIANTS.map((v) => 'lobby/' + v));
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const s = stdSig(roomPlan(r, 0)); assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和平安或港堡一模一样：${s}`); }
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排', () => {
  const bigs = [...bigPropsFor('lobby'), ...SIGN_PROPS], smalls = smallPropsFor('lobby');
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'lobby/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, nm + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    assert.ok(spotsOf(p).length >= 1 && spotsOf(p).length <= 6 && spotsOf(m).length <= 6, nm + ' 能用的点');
  }
});

/* 接没接上：名单里有这两间（venues.ts 的 PLACE_ROOM 改了）。只改了 PLACE_ROOM、没接分派（venueRooms.ts）的时候，下面第一条会红：roomPlan 给的还是原来那间小大堂 */
const wired = VARIANTS.every((v) => ROOM_REFS.some((r) => r.kind === 'lobby' && r.v === v));
/* soundOf 和 SOUND_V 是 M8 接线时加进 venues.ts 的：还没加的时候是 undefined，那一句跳过 */
const sound = venues as unknown as { soundOf?: (kind: venues.RoomKind, v?: string) => Amb };

test('接上以后 · roomPlan 给的就是这里搭的，十二种配色都一样（不看种子）', { skip: !wired }, () => {
  for (const v of VARIANTS) { const want = fingerprint(planOf(v)); for (let s = 0; s < 12; s++) assert.equal(fingerprint(roomPlan({ kind: 'lobby', v }, s)), want, `lobby/${v} 第 ${s} 种配色`); }
  /* 别的大堂（背景写字楼、居民楼）还是原来那间 */
  const old = new Set(roomPlan({ kind: 'lobby' }, 0).items.map((it) => it.n)); assert.ok(old.has('front desk') && old.has('Sofa'));
});

test('接上以后 · 打车到平安、港堡，一到就在这两间里；名单里各一栋；背景声是安静的', { skip: !wired }, () => {
  for (const [place, v] of [['trip_pingan', 'pingan'], ['trip_guomao', 'guomao']] as const) {
    assert.equal(refKey(roomOfPlace(place)!), 'lobby/' + v, place);
    /* Sixty places (2026-11-27): both tower landmarks are retired — nobody can reach these two lobbies, so they are not on the building list any more
       (was: exactly one listed building each). The rooms stay in code; the place → room data is still pinned. */
    const list = allBuildings().filter((b) => b.v.place === place); assert.equal(list.length, 0, place + ' is no longer on the list'); assert.ok(!allBuildings().some((b) => b.ref === 'lobby/' + v));
    const inside = insideOfPlace(v, place); assert.ok(inside, place); assert.equal(inside.kind, 'lobby'); assert.equal(inside.v, v, place + ' 走进去是 lobby/' + v);
    const amb = sound.soundOf ? sound.soundOf('lobby', v) : ROOM_SOUND.lobby; assert.equal(amb, 'quiet'); assert.ok((AMBS as readonly string[]).includes(amb));
  }
});
