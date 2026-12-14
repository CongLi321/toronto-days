// 比特芯片、星火孵化器、证券营业部三间新屋子（rooms/techRooms.ts，spec-match.md 3.5 的 M21 三行和 4.2 的 M21）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts、roomWay.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位、能用的点、走过去的路），
// 再加这三间自己的：规格里钉的家具和件数；工程师坐着调板子、白大褂在探针台、有人抱着晶圆盒走过；台上的人拿着话筒、六个人坐着听、五个人敲电脑、两个人在玻璃小间里谈；
// 十个老人坐着看大屏（有人端着茶杯）、柜员在柜台后面、有人在交易机前、有人站着指着屏；上班的位置（workPost.ts）落在对的人身上；交接单里那一行招牌规则只认得该认的三栋楼。
// 最后一组等总装的人接上以后才跑（现在跳过）：roomPlan 给的就是这三间，比特芯片、星火孵化器、市中心的证券营业部进去是它们。
import test from 'node:test';
import assert from 'node:assert/strict';
import { bldInside, refKey, shapeOf } from './buildings';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { insideOfPlace } from './placeInside';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BODY_TIGHT, END_FREE, freeOf, wayOf, type P2 } from './roomWay';
import { BENCHES, BENCH_SEAT, BURNIN, COUNTERS, DESKS, DESK_SEATS, FRONT, KIOSKS, PANTRY, PITCH_ROWS, PODS, PROBE, RACK, ROW_N, ROW_SEATS, SEAT_ROWS, SPARK, STAGE, TEA, WAIT, chipLab, coworkSpace, seatX, stockHall } from './rooms/techRooms';
import { PLACE_ROOM, ROOM_INFO, ROOM_REFS, ROOM_SOUND, roomOfSign, soundOf, type RoomKind } from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';
import { postIndex, postStand } from './workPost';

const MINE = { chip: { kind: 'workshop', make: chipLab }, cowork: { kind: 'office', make: coworkSpace }, stocks: { kind: 'hall', make: stockHall } } as const;
type V = keyof typeof MINE;
const VARIANTS: V[] = ['chip', 'cowork', 'stocks'];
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
const feetOf = (p: RoomPlan, n: string): Foot4[] => named(p, n, 'std').map(itemFoot);
const rectGap = (a: Foot4, b: Foot4) => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
/** 面朝一件家具：朝着它占地里离自己最近的那一点 */
const facingFoot = (s: { x: number; z: number; ry?: number }, f: Foot4) => facing(s, Math.max(f[0], Math.min(f[2], s.x)), Math.max(f[1], Math.min(f[3], s.z)));
const everyone = (p: RoomPlan) => [...p.stand, ...p.extras];
const inside = (s: { x: number; z: number }, f: Foot4) => gapTo(s.x, s.z, f) === 0;
const near = (a: number, b: number, e = 0.011) => Math.abs(a - b) < e;
/* 屋子里的位置都取到厘米（rooms/techRooms.ts 的 r2），比的时候这边也取一次 */
const r2 = (n: number): number => Math.round(n * 100) / 100;
const sitters = (p: RoomPlan, n: string) => { const fs = feetOf(p, n); return everyone(p).filter((s) => s.a === 'Sitting' && fs.some((f) => inside(s, f))); };

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照这份设计', () => {
  for (const v of VARIANTS) { assert.equal(fingerprint(build(v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样'); assert.equal(MINE[v].make().own, true, v + '：自己把背景人排好了（own），不走 EXTRA'); }
  const c = planOf('chip'), w = planOf('cowork'), s = planOf('stocks');
  assert.deepEqual([c.w, c.d, c.h, c.door, c.walls], [14, 9, 3.6, 2.5, 'all'], '测试实验室 14 × 9 × 3.6，门在右墙');
  assert.deepEqual([w.w, w.d, w.h, w.door, w.walls], [15, 9.5, 4, 2.75, 'all'], '联合办公 15 × 9.5 × 4');
  assert.deepEqual([s.w, s.d, s.h, s.door, s.walls], [15, 9, 4, 2.5, 'all'], '证券营业部 15 × 9 × 4');
  assert.deepEqual([c.wall, c.floor, c.light.tint], ['#eef1f4', '#a7b3ad', '#f2f7ff'], '实验室：冷白的墙、灰绿的防静电地坪、偏冷的光');
  assert.deepEqual([w.wall, w.floor, w.light.tint], ['#f4f2ee', '#a9a6a0', '#fff3e0'], '孵化器：暖白的墙、水泥地、暖光');
  assert.deepEqual([s.wall, s.floor, s.light.tint], ['#efe9df', '#c4bfb4', '#fff6e8'], '营业部：米色的墙、水磨石地');
  for (const p of [c, w, s]) assert.equal(count(p, 'overhead light'), 0, '三间都用自己的灯');
  assert.equal(count(c, 'light panel', 'ceil'), 6); assert.equal(count(w, 'pendant light', 'ceil'), 6); assert.equal(count(s, 'fluorescent light', 'ceil'), 6);
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里，三间都没有会动的东西', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = nameOf(v);
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, 0, nm + '：规格写的是没有会动的东西');
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
    /* roomChecks.test.ts 在顶面最大的那个正放方块上盖一块色块来试“不闪”：最大的那块两个方向都要宽过 0.1 米（一条 13 米长的薄亮条会被挑中，那条测试就放不进去） */
    let best: number[] | null = null;
    for (const it of p.items) for (const x of it.parts) { if (x.g !== 'box' || x.rx || x.rz || Math.abs(Math.sin((x.ry || 0) * 2)) > 1e-6) continue; const b = partBox(x); if (!best || (b[3] - b[0]) * (b[5] - b[2]) > (best[3] - best[0]) * (best[5] - best[2])) best = [...b]; }
    assert.ok(best && best[3] - best[0] > 0.1 && best[5] - best[2] > 0.1, nm + ' 里顶面最大的方块太窄：' + best);
  }
});

test('人：上班的正好两个、排在最前面；客人至少四个、背景人至少一个；坐着的都在家具上、不走动；上班的位置落在对的人身上', () => {
  assert.deepEqual(ROOM_INFO.workshop.roles, ['Engineer', 'Lab manager']); assert.deepEqual(ROOM_INFO.office.roles, ['Receptionist', 'Office administrator']); assert.deepEqual(ROOM_INFO.hall.roles, ['Counter clerk', 'Greeter']);
  for (const v of VARIANTS) {
    const p = planOf(v), nm = nameOf(v);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    for (const s of everyone(p).filter((x) => x.a === 'Sitting')) assert.ok(s.on && !s.walk && p.items.some((it) => it.layer === 'std' && gapTo(s.x, s.z, itemFoot(it)) < 0.3), `${nm}: (${s.x}, ${s.z}) 坐着的人不在家具上`);
    for (const job of ['chip', 'dev']) assert.equal(postIndex(mirrorPlan(p), job), postIndex(p, job), nm + ' ' + job + '：对调以后还是同一个下标');
  }
  /* 比特芯片：上「芯片验证工程师」的班站第 0 个店员位置（workPost.ts 的 chip: 0），就是第一张示波器工作台前坐着调板子的那位工程师 */
  const c = planOf('chip'), ci = postIndex(c, 'chip'), at0 = c.stand[ci], bench0 = feetOf(c, 'oscilloscope bench')[0];
  assert.equal(ci, 0); assert.ok(at0.a === 'Sitting' && at0.ry === P && inside(at0, bench0), '芯片验证工程师坐在第一张示波器工作台前，脸朝后墙');
  assert.deepEqual([at0.x, at0.z], [r2(BENCHES[0][0] + BENCH_SEAT.x), r2(BENCHES[0][1] + BENCH_SEAT.z)]); assert.equal(postStand(c, 'chip')!.walk, undefined);
  /* 孵化器：第一个坐着的客人（写字楼的工都认 'seat'）是散座长桌上敲电脑的，不是台下听路演的 */
  const w = planOf('cowork'), wi = postIndex(w, 'dev'); assert.ok(wi >= 2, '坐着的位置排在店员后面'); assert.ok(feetOf(w, 'shared long table').some((f) => inside(w.stand[wi], f)), '写字楼的工坐的是散座长桌');
});

test('比特芯片：发黄光的洁净间窗、三张示波器工作台（亮着的波形、电路板）、探针台（黑罩子、显微镜）、晶圆盒架、两台一格格亮着的老化测试柜、白板；工程师坐着调板子，白大褂在探针台，有人抱着晶圆盒走过；不再是创客中心那间', () => {
  const p = planOf('chip'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['probe station', 'std', 1], ['oscilloscope bench', 'std', 3], ['cleanroom window', 'wall', 1], ['wafer box rack', 'std', 1], ['burn-in test cabinet', 'std', 2], ['whiteboard', 'wall', 1], ['Potted plant', 'std', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `实验室的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'oscilloscope bench'), 3, '三张示波器工作台'); assert.equal(count(p, 'burn-in test cabinet'), 2, '两台老化测试柜');
  for (const n of ['workbench', 'parts cabinet', 'pegboard', 'test flight cage', 'assembly table', 'prototype rack']) assert.equal(count(p, n), 0, `还留着创客中心的${n}`);
  /* 洁净间窗：贴在后墙上，一大块发黄光的玻璃（4 米多宽），里面一个穿白色连体服的人 */
  const win = named(p, 'cleanroom window')[0], glass = win.parts.filter((x) => x.glow && x.c === '#ffd54f');
  assert.ok(win.parts.every((x) => partBox(x)[2] <= -Z + 0.001), '洁净间窗要贴在后墙上'); assert.ok(glass.length === 1 && glass[0].s[0] >= 4 && glass[0].s[1] >= 1.4, '窗里是一大块黄光');
  assert.ok(win.parts.some((x) => x.c === '#fafafa'), '窗里看得见穿洁净服的人');
  /* 三张工作台排成一排：每张一块亮着的示波器屏、上面两条波形，一块绿色电路板，一台显示器；每张前面坐着一位工程师，脸朝后墙、对着自己的示波器 */
  const benches = named(p, 'oscilloscope bench'), bf = benches.map(itemFoot);
  assert.ok(bf.every((f) => near(f[1], bf[0][1])), '三张工作台排成一排'); BENCHES.forEach(([x], k) => assert.ok(near((bf[k][0] + bf[k][2]) / 2, x), 'BENCHES 记的就是工作台的位置'));
  benches.forEach((it, k) => {
    const screen = it.parts.find((x) => x.glow && x.c === '#0d1b2a'); assert.ok(screen, `第 ${k} 张工作台没有示波器屏`);
    assert.ok(it.parts.filter((x) => x.glow && x.s[1] < 0.02).length >= 2, `第 ${k} 张示波器屏上没有波形`); assert.ok(it.parts.some((x) => x.c === '#1b5e20'), `第 ${k} 张工作台上没有电路板`);
    const eng = everyone(p).filter((s) => s.a === 'Sitting' && inside(s, bf[k])); assert.equal(eng.length, 1, `第 ${k} 张工作台前要正好坐一位工程师`);
    assert.ok(eng[0].ry === P && screen.p[2] < eng[0].z && Math.abs(screen.p[0] - eng[0].x) < 0.5, `第 ${k} 张工作台的工程师要对着示波器`);
  });
  /* 探针台：在左后角，台上一个黑罩子、罩子上一台显微镜；一个穿白大褂的站在前面看显微镜 */
  const probe = named(p, 'probe station')[0], pf = itemFoot(probe); assert.ok(pf[0] < -X + 1.2 && pf[1] < -Z + 0.6, '探针台在左后角'); assert.ok(near((pf[0] + pf[2]) / 2, PROBE.x) && near((pf[1] + pf[3]) / 2, PROBE.z));
  assert.ok(probe.parts.some((x) => x.c === '#15171c' && x.s[1] >= 0.4) && probe.parts.some((x) => x.g === 'cyl' && x.c === '#e0e0e0'), '探针台上有黑罩子和显微镜');
  const coat = p.stand.find((s) => s.wear === 6); assert.ok(coat && coat.z > pf[3] && gapTo(coat.x, coat.z, pf) < 0.6 && facingFoot(coat, pf) && !coat.walk, '探针台前要有一个穿白大褂的');
  /* 抱着晶圆盒的：从晶圆盒架那头走到探针台前，站住的时候朝着探针台 */
  const rf = footOfName(p, 'wafer box rack'), walker = everyone(p).find((s) => s.walk && s.hold === 'box'); assert.ok(walker, '没有抱着晶圆盒走的');
  const end = walker.walk!; assert.ok(gapTo(walker.x, walker.z, rf) < 1.0 && gapTo(end[0], end[1], pf) < 0.6 && Math.hypot(end[0] - walker.x, end[1] - walker.z) >= 1.5 && facingFoot({ x: end[0], z: end[1], ry: end[2] }, pf), '抱晶圆盒的要从架子走到探针台');
  /* 晶圆盒架顺着左墙，十几个晶圆盒；实验室管理员（第二个店员位置）站在架子前拿着平板 */
  assert.ok(rf[0] < -X + 0.01 && near((rf[1] + rf[3]) / 2, RACK.z), '晶圆盒架顺着左墙'); assert.ok(named(p, 'wafer box rack')[0].parts.filter((x) => x.c === '#cfe8f5').length >= 12, '晶圆盒太少');
  const boss = p.stand[1]; assert.ok(gapTo(boss.x, boss.z, rf) < 0.6 && facingFoot(boss, rf) && boss.hold === 'phone', '管理员在晶圆盒架前');
  /* 老化测试柜：靠后墙，每台十二格亮着的槽，两台加起来有亮橙色的；柜前有人看读数 */
  const burn = named(p, 'burn-in test cabinet'), bnf = burn.map(itemFoot); bnf.forEach((f, k) => { assert.ok(f[1] < -Z + 0.02, `第 ${k} 台老化测试柜没靠后墙`); assert.ok(near((f[0] + f[2]) / 2, BURNIN[k][0])); });
  assert.ok(burn.every((it) => it.parts.filter((x) => x.glow && near(x.s[0], 0.24) && near(x.s[1], 0.2)).length === 12), '每台老化测试柜十二格槽'); assert.ok(burn.some((it) => it.parts.some((x) => x.c === '#ffb74d')), '有一格是橙色的');
  assert.ok(p.stand.some((s) => !s.staff && s.hold === 'phone' && bnf.some((f) => gapTo(s.x, s.z, f) < 0.6 && facingFoot(s, f))), '老化测试柜前没有看读数的');
  assert.ok(named(p, 'whiteboard')[0].parts.every((x) => partBox(x)[2] <= -Z + 0.001), '白板贴在后墙上');
});

test('星火孵化器：小路演台上的人拿着话筒讲，台前两排路演椅坐着六个人听；两张散座长桌五个人敲电脑；两间玻璃小间里有人谈事；茶水吧、懒人沙发、前台、入驻墙；不再是普通写字楼', () => {
  const p = planOf('cowork'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['shared long table', 'std', 2], ['glass pod', 'std', 2], ['pitch stage', 'std', 1], ['pitch seating', 'std', 2], ['pantry bar', 'std', 1], ['bean bag', 'std', 3], ['front desk', 'std', 1], ['Potted plant', 'std', 1], ['tenant wall', 'wall', 1], ['logo', 'wall', 1], ['logo band', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `孵化器的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'shared long table'), 2); assert.equal(count(p, 'glass pod'), 2); assert.equal(count(p, 'pitch seating'), 2);
  for (const n of ['workstation', 'meeting room', 'printer', 'livestream corner', 'locker']) assert.equal(count(p, n), 0, `还留着普通写字楼的${n}`);
  /* 路演台：在左后，台上一块亮着的屏；正好一个拿话筒的人站在台上（高 0.3 米）、屏的前面、脸朝外 */
  const stage = named(p, 'pitch stage')[0], sf = itemFoot(stage), screen = stage.parts.find((x) => x.glow && x.c === '#e3f2fd'); assert.ok(screen, '路演台上没有屏');
  assert.ok(sf[0] < 0 && sf[1] < -Z + 0.3 && near((sf[0] + sf[2]) / 2, STAGE.x), '路演台在左后'); assert.ok(stage.parts.some((x) => x.glow && x.c === SPARK), '路演台前沿一条橙色灯带');
  const mics = everyone(p).filter((s) => s.hold === 'mic'); assert.equal(mics.length, 1, '一个拿话筒讲的');
  const talk = mics[0]; assert.ok(talk.on && talk.y === 0.3 && inside(talk, sf) && (talk.ry || 0) === 0 && screen.p[2] < talk.z && !talk.staff, '讲的人站在台上、屏前面、脸朝外');
  /* 两排路演椅：一排四把，坐着六个人，都朝着路演台 */
  const rows = feetOf(p, 'pitch seating'); rows.forEach((f, k) => { assert.ok(near((f[1] + f[3]) / 2, PITCH_ROWS[k][1]) && f[1] > sf[3], `第 ${k} 排路演椅要在台子前面`); assert.equal(named(p, 'pitch seating')[k].parts.filter((x) => x.g === 'box' && near(x.s[1], 0.07)).length, ROW_SEATS.length); });
  const listeners = sitters(p, 'pitch seating'); assert.equal(listeners.length, 6, '六个人坐着听'); assert.ok(listeners.every((s) => s.ry === P && facing(s, s.x, sf[3])), '听的人都朝着路演台');
  /* 散座长桌：每张两边各三台打开的笔记本，五个人坐着敲电脑，脸对着自己那台笔记本 */
  const desks = named(p, 'shared long table'), df = desks.map(itemFoot); DESKS.forEach(([x, z], k) => assert.ok(near((df[k][0] + df[k][2]) / 2, x) && near((df[k][1] + df[k][3]) / 2, z)));
  assert.ok(desks.every((it) => it.parts.filter((x) => x.glow).length === DESK_SEATS.xs.length * 2), '每张长桌六台亮着的笔记本'); assert.ok(desks.every((it) => it.parts.some((x) => x.c === SPARK)), '长桌中间一道橙色隔条');
  const typists = sitters(p, 'shared long table'); assert.equal(typists.length, 5, '五个人在散座敲电脑');
  for (const s of typists) { const k = df.findIndex((f) => inside(s, f)), cz = DESKS[k][1], side = s.z > cz ? 1 : -1;
    assert.equal(s.ry || 0, side > 0 ? P : 0, `(${s.x}, ${s.z}) 要脸朝桌子`); assert.ok(desks[k].parts.some((x) => x.glow && near(x.p[0], s.x) && Math.sign(x.p[2] - cz) === side && Math.abs(x.p[2] - cz) < Math.abs(s.z - cz)), `(${s.x}, ${s.z}) 面前没有笔记本`); }
  /* 玻璃小间：在右后；第一间两个人面对面坐着谈，第二间一个人对着亮着的屏开会 */
  const pods = named(p, 'glass pod'), pf = pods.map(itemFoot); pf.forEach((f, k) => { assert.ok(f[0] > 0 && f[1] < -Z + 0.2, `第 ${k} 间玻璃小间要在右后`); assert.ok(near((f[0] + f[2]) / 2, PODS[k][0])); });
  assert.ok(pods.every((it) => it.parts.filter((x) => x.c === '#d6ecf5').length === 3), '每间三面玻璃');
  const in0 = everyone(p).filter((s) => inside(s, pf[0])), in1 = everyone(p).filter((s) => inside(s, pf[1]));
  assert.equal(in0.length, 2, '第一间里两个人'); assert.ok(in0.every((s) => s.a === 'Sitting') && near((in0[0].ry || 0) + (in0[1].ry || 0), 0) && facing(in0[0], in0[1].x, in0[1].z) && facing(in0[1], in0[0].x, in0[0].z), '两个人面对面坐着谈');
  assert.equal(in1.length, 1, '第二间里一个人'); assert.ok(pods[1].parts.some((x) => x.glow && x.s[0] >= 0.8), '第二间后面挂着一块亮着的屏');
  /* 上班的：前台站在门边那张前台后面脸朝外；行政在茶水吧前补咖啡豆 */
  const fd = footOfName(p, 'front desk'), [s0, s1] = p.stand; assert.ok(near((fd[0] + fd[2]) / 2, FRONT.x) && fd[2] > X - 1.5, '前台在门这一边');
  assert.ok(s0.z < fd[1] && gapTo(s0.x, s0.z, fd) < 0.6 && (s0.ry || 0) === 0, '前台站在前台后面'); const pan = footOfName(p, 'pantry bar');
  assert.ok(pan[0] < -X + 0.02 && near((pan[1] + pan[3]) / 2, PANTRY.z), '茶水吧顺着左墙'); assert.ok(gapTo(s1.x, s1.z, pan) < 0.6 && facingFoot(s1, pan) && s1.hold === 'box', '行政在茶水吧前');
  assert.ok(named(p, 'pantry bar')[0].parts.some((x) => x.glow && x.c === '#39e58c'), '茶水吧上一台咖啡机');
  /* 懒人沙发上两个人坐着聊天；入驻墙在左墙上，十几块彩色方块 */
  assert.equal(sitters(p, 'bean bag').length, 2, '懒人沙发上坐着两个'); const tiles = named(p, 'tenant wall')[0];
  assert.ok(tiles.parts.every((x) => partBox(x)[0] <= -X + 0.001) && tiles.parts.length >= 16 && new Set(tiles.parts.map((x) => x.c)).size >= 6, '入驻墙在左墙上、一格格彩色方块');
});

test('证券营业部：后墙一整面行情大屏（红绿亮条、K 线），四排散户座位坐着十个看屏的老人（有人端着茶杯）；两个开户柜台后面有柜员；三台自助交易机；有人站着指着屏；不再是金融公司的办公室', () => {
  const p = planOf('stocks'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['market ticker wall', 'wall', 1], ['investor seating', 'std', 3], ['account opening counter', 'std', 2], ['self-serve trading kiosk', 'std', 3], ['tea station', 'std', 1], ['waiting chair', 'std', 1], ['Potted plant', 'std', 1], ['wall clock', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `营业部的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'investor seating'), SEAT_ROWS.length); assert.equal(count(p, 'account opening counter'), 2); assert.equal(count(p, 'self-serve trading kiosk'), 3);
  for (const n of ['workstation', 'meeting room', 'ticker screen', 'service window', 'queue ticket machine', 'teller counter']) assert.equal(count(p, n), 0, `还留着别的屋子的${n}`);
  /* 行情大屏：贴在后墙上，13 米多宽；六十多根亮条，红的、绿的都不少；下沿在 1.85 米以上（墙边摆的东西挡不住） */
  const wall = named(p, 'market ticker wall')[0], boxes = wall.parts.map(partBox), lit = wall.parts.filter((x) => x.glow);
  assert.ok(boxes.every((b) => b[2] <= -Z + 0.001), '行情大屏要贴在后墙上'); assert.ok(Math.max(...boxes.map((b) => b[3])) - Math.min(...boxes.map((b) => b[0])) >= 13, '大屏不够宽');
  assert.ok(lit.length >= 60, '大屏上的亮条太少：' + lit.length); assert.ok(lit.filter((x) => x.c === '#ff3b30').length >= 15 && lit.filter((x) => x.c === '#2ecc71').length >= 15, '红的、绿的都要不少');
  assert.ok(Math.min(...boxes.map((b) => b[1])) >= 1.85, '大屏的下沿要高过装扮的大件');
  /* 散户座位：四排一样长，都朝着大屏；坐着十个老人，都脸朝后墙，三个以上端着茶杯 */
  const rows = feetOf(p, 'investor seating'); rows.forEach((f, k) => { assert.ok(near((f[1] + f[3]) / 2, SEAT_ROWS[k][1], 0.03) && f[2] - f[0] >= ROW_N * 0.56 - 0.01, `第 ${k} 排散户座位`); });
  const fans = sitters(p, 'investor seating'); assert.equal(fans.length, 10, '十个老人坐着看屏'); assert.ok(fans.every((s) => s.ry === P && rows.some((f) => inside(s, f))), '看屏的老人都脸朝后墙');
  assert.ok(fans.filter((s) => s.hold === 'cup').length >= 3, '有人端着茶杯'); assert.ok(fans.every((s) => SEAT_ROWS.some(([x, z]) => near(s.z, z) && Array.from({ length: ROW_N }, (_, k) => x - seatX(k)).some((sx) => near(s.x, sx)))), '老人坐在座位上');
  /* 开户柜台：顺着左墙，台上一道玻璃隔断；两个上班的各站在一个柜台后面，脸朝屋里；第一个柜台前坐着拎包来开户的 */
  const counters = named(p, 'account opening counter'), cf = counters.map(itemFoot); cf.forEach((f, k) => assert.ok(f[0] < -X + 1.0 && near((f[1] + f[3]) / 2, COUNTERS[k][1]), `第 ${k} 个开户柜台要顺着左墙`));
  assert.ok(counters.every((it) => it.parts.some((x) => x.c === '#d6ecf5')), '柜台上一道玻璃隔断');
  p.stand.slice(0, 2).forEach((s, k) => assert.ok(s.staff && s.x < cf[k][0] && gapTo(s.x, s.z, cf[k]) < 0.6 && s.ry === P / 2, `第 ${k} 个柜员要在柜台后面`));
  const opener = everyone(p).find((s) => s.hold === 'bag'); assert.ok(opener && opener.a === 'Sitting' && inside(opener, cf[0]) && opener.ry === -P / 2, '第一个柜台前坐着来开户的');
  /* 等候椅对着柜台，有人坐着看手机等叫号 */
  const wf = footOfName(p, 'waiting chair'); assert.ok(near((wf[0] + wf[2]) / 2, WAIT.x, 0.05) && wf[0] > cf[0][2]);
  assert.ok(everyone(p).some((s) => s.a === 'Sitting' && s.hold === 'phone' && inside(s, wf) && s.ry === -P / 2), '等候椅上有人等叫号');
  /* 自助交易机：顺着右墙一排三台，屏幕亮着；第二台前有人在下单 */
  const kiosks = named(p, 'self-serve trading kiosk'), kf = kiosks.map(itemFoot); kf.forEach((f, k) => assert.ok(f[2] > X - 0.05 && near((f[1] + f[3]) / 2, KIOSKS[k][1]), `第 ${k} 台交易机要顺着右墙`));
  assert.ok(kiosks.every((it) => it.parts.filter((x) => x.glow).length >= 5), '交易机的屏幕亮着'); assert.ok(p.stand.some((s) => !s.staff && gapTo(s.x, s.z, kf[1]) < 0.6 && facingFoot(s, kf[1])), '交易机前没有下单的');
  /* 站在最前面一排和大屏之间、脸朝大屏的那一位（规格：一个站着指着屏） */
  const front = Math.min(...rows.map((f) => f[1])); assert.ok(p.stand.some((s) => !s.staff && s.a !== 'Sitting' && !s.hold && s.ry === P && s.z < front && s.z > -Z + 0.5), '没有站在大屏前看行情的');
  /* 茶水台在左前，有人端着杯子接水 */
  const tf = footOfName(p, 'tea station'); assert.ok(tf[0] < -X + 0.02 && near((tf[1] + tf[3]) / 2, TEA.z) && tf[1] > 0); assert.ok(p.extras.some((s) => s.hold === 'cup' && gapTo(s.x, s.z, tf) < 0.6 && facingFoot(s, tf)), '茶水台前没有接水的');
});

test('一间一个样子：占地家具的名字和全城别的种类的每一间都不一样，三间之间也不一样；摆法也不同于全城任何一间', () => {
  const mine = new Set(VARIANTS.map(nameOf)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    VARIANTS.forEach((v, k) => { if (r.kind !== MINE[v].kind) assert.notEqual(s, sigs[k], `${refKey(r)} 摆的家具名字和 ${nameOf(v)} 一模一样：${s}`); });
    assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这三间的一间一样`); }
});

test('背景声跟着种类走：实验室是机器声，孵化器是敲键盘的声音，营业部是人声（规格就是这三种，所以不加自己的背景声）', () => {
  assert.equal(ROOM_SOUND.workshop, 'machine'); assert.equal(ROOM_SOUND.office, 'keys'); assert.equal(ROOM_SOUND.hall, 'crowd');
  for (const v of VARIANTS) assert.equal(soundOf(MINE[v].kind, v), ROOM_SOUND[MINE[v].kind], nameOf(v));
});

/** 从 a 走到 b 的路上（两头 END_FREE 以内不算）第一个站不下人的地方，和 roomWay.test.ts 的量法一样；都站得下返回 null */
function firstBad(plan: RoomPlan, w: readonly P2[]): [number, number] | null {
  const free = freeOf(plan, [], BODY_TIGHT), a = w[0], b = w[w.length - 1];
  for (let i = 1; i < w.length; i++) { const p = w[i - 1], q = w[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05));
    for (let k = 0; k <= n; k++) { const x = p[0] + ((q[0] - p[0]) * k) / n, z = p[1] + ((q[1] - p[1]) * k) / n;
      if (Math.hypot(x - a[0], z - a[1]) < END_FREE || Math.hypot(x - b[0], z - b[1]) < END_FREE) continue; if (!free(x, z)) return [+x.toFixed(2), +z.toFixed(2)]; } }
  return null;
}

test('装扮的空位、玩家的站位、能用的点、走过去的路：空位都够四个，合适的每件摆设放上去都守规矩，门里铺得下地垫；玩家有六个站位；三间都排得上“浇点水”，营业部进门第一件是坐一会儿', () => {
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
    /* 最难走的样子：前四个贴墙空位、前四个地面空位全摆上东西（真的装扮只摆一大一小），每件都按尺寸上限的整块方块算，原样和对调都算 */
    const L = PROP_LIMIT, block = (n: string, x: number, z: number, w: number, h: number): Item => ({ n, layer: 'std', parts: [bx(x, 0, z, w, h, w, '#9e9e9e')] });
    const crowded: RoomPlan = { ...p, items: [...p.items, ...ws.slice(0, 4).map((s) => block('装扮大件', s.x, s.z, L.big.w, L.big.h)), ...fs.slice(0, 4).map((s) => block('装扮小件', s.x, s.z, L.small.w, L.small.h))] };
    for (const q of [p, m, crowded, mirrorPlan(crowded)]) {
      const sp = spotsOf(q), tag = nm + (q === p ? '' : q === m ? '（对调）' : '（摆满）'), home = visitorSpots(q, 1)[0];
      assert.ok(sp.length >= 1 && sp.length <= 6, tag + ' 能用的点 ' + sp.length); assert.ok(home, tag + ' 没有玩家站位');
      assert.ok(sp.some((s) => s.thing.n === 'Potted plant' && s.thing.label === 'Water it'), tag + ' 排不上“浇点水”');
      if (v === 'stocks') assert.ok(sp[0].thing.n === 'waiting chair' && sp[0].thing.label === 'Sit a while', tag + ' 的第 0 个点不是等候椅“坐一会儿”');
      for (const s of sp) { const w = wayOf(q, home, s.at, everyone(q)), bad = firstBad(q, w); assert.equal(bad, null, `${tag}：走到第 ${s.i} 个点（${s.thing.n}）的路在 ${bad} 穿过了家具`); }
    }
  }
});

/* 交接单里总装的人插进 venues.ts SIGN_RULES 最前面的那一行（spec-match 4.2 M21 的 (c)），原样抄在这里：全城挂着招牌的楼里，它只认得这三栋 */
const RULES: [RegExp, string][] = [[/Securities/, 'hall/stocks'], [/Incubator/, 'office/cowork'], [/Chip(?!s)/, 'workshop/chip']]; /* "Chip", not the "Chips" of a fish-and-chips sign */
test('招牌规则只认得该认的楼：“证券”只有市中心那栋证券营业部，“孵化器”只有星火孵化器，“芯片”只有比特芯片', () => {
  const hits: Record<string, string[]> = {};
  /* Sixty places (2026-11-27): this is about painted signs, so it reads the untrimmed streets (on the trimmed ones BitChip and Spark Incubator keep the sign but carry no place) */
  for (const [d, make] of Object.entries(RAW_STREETS)) make().blds.forEach((b) => { for (const [re, ref] of RULES) if (b.sign && re.test(b.sign)) (hits[ref] ||= []).push(`${d}:${b.sign}:${b.place || ''}`); });
  assert.deepEqual(hits, { 'hall/stocks': ['cbd:Bay St Securities · Brokerage:'], 'office/cowork': ['tech:Spark Incubator:spark'], 'workshop/chip': ['tech:BitChip:bitchip'] });
  /* 证券营业部被新规则抢走以后，金融公司的办公室还在名单里（市中心的金融公司那个场所挂着它） */
  assert.deepEqual(PLACE_ROOM.finance, { kind: 'office', v: 'finance' });
});

/* 接上以后才跑：总装的人在 venueRooms.ts 的 workshop、office、hall 三截接上了这三间，venues.ts 加了招牌规则、两家场所换了屋子，三个变体才进 ROOM_REFS */
const wired = VARIANTS.every((v) => ROOM_REFS.some((r) => refKey(r) === nameOf(v)));

test('接上以后：roomPlan 搭出来的就是这三间，十二种配色都一样；比特芯片、星火孵化器、市中心的证券营业部进去就是它们；上芯片验证工程师的班坐第一张工作台', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7, 12]) assert.equal(fingerprint(roomPlan({ kind: MINE[v].kind, v }, seed)), fingerprint(planOf(v)), `roomPlan(${nameOf(v)}, ${seed}) 不是这一间`);
  const chip = insideOfPlace('tech', 'bitchip'), spark = insideOfPlace('tech', 'spark'); assert.ok(chip); assert.ok(spark);
  assert.deepEqual([chip.kind, chip.v], ['workshop', 'chip'], '自由村的比特芯片'); assert.deepEqual([spark.kind, spark.v], ['office', 'cowork'], '自由村的星火孵化器');
  const i = LAYOUTS.cbd().blds.findIndex((b) => b.sign === 'Bay St Securities · Brokerage'); assert.ok(i >= 0); const st = bldInside('cbd', i); assert.ok(st); assert.deepEqual([st.kind, st.v], ['hall', 'stocks'], '市中心那栋证券营业部');
  assert.deepEqual(roomOfSign('Securities Branch', 9), { kind: 'hall', v: 'stocks' }); assert.deepEqual(roomOfSign('Spark Incubator', 12), { kind: 'office', v: 'cowork' }); assert.deepEqual(roomOfSign('BitChip', 12), { kind: 'workshop', v: 'chip' });
  assert.ok(ROOM_REFS.some((r) => refKey(r) === 'office/finance'), '金融公司的办公室还在名单里');
  const lab = roomPlan(chip, 0), post = postStand(lab, 'chip'); assert.ok(post); assert.deepEqual([post.x, post.z, post.a], [r2(BENCHES[0][0] + BENCH_SEAT.x), r2(BENCHES[0][1] + BENCH_SEAT.z), 'Sitting'], '芯片验证工程师坐第一张示波器工作台');
  for (const v of VARIANTS) assert.ok(spotsOf(roomPlan({ kind: MINE[v].kind, v }, 0)).some((s) => s.thing.label === 'Water it'), nameOf(v));
});
