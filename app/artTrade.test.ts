// 画材、画框批发、打包寄画三间屋子（rooms/artTrade.ts，spec-match.md 3.5 和 4.2 的 M19）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这三间自己的：规格里钉的家具和件数；颜料墙上六十罐颜料一层层挨着排成彩虹、三个拎篮子的画工面朝它挑；两摞画布斜靠着左墙、大的在里面；
// 木线条架上十二根横放的长木条，锯台上一片圆锯片在护罩下面转、师傅站在锯台前；左墙八个空框中间是空的；钉框台上夹着一个框、老板在后面钉；一个客人扛着框来回走；
// 卷画台上一幅画摊开一半、另一半卷成筒；画筒躺成一堆、两头有盖；三个木箱、寄件柜台、地上的电子秤、打包台上的气泡膜；三个抱着画来寄的画工和一个快递员。
// 原来这三栋楼进去都是同一间油画画室：画室的家具一件都不许留。最后几组等总装的人接上以后才跑（现在跳过）：屋子、街上的招牌、背景声真的指到这三间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { bldInside, refKey, shapeOf } from './buildings';
import { LAYOUTS } from './layouts';
import { P, bx, type Rm } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BUBBLE, CANVAS, CANVAS_TALL, CANVAS_WIDE, EMPTY_FRAMES, FRAMES, HANDLES, MAT, NAIL_FRAME, PAINTS, PAINT_LID, PAINT_SHELVES, ROLL, SAMPLES, SAW_SPIN, SEA, SKY, SLAT, TUBES, TUBE_CAP,
  artSupply, frameShop, paintShipping } from './rooms/artTrade';
import { ROOM_REFS, roomOfSign, soundOf, type RoomKind, type RoomRef } from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

type Key = 'shop/artsupply' | 'shop/frame' | 'depot/art';
const MINE: Record<Key, { kind: RoomKind; v: string; make: () => Rm }> = {
  'shop/artsupply': { kind: 'shop', v: 'artsupply', make: artSupply }, 'shop/frame': { kind: 'shop', v: 'frame', make: frameShop }, 'depot/art': { kind: 'depot', v: 'art', make: paintShipping },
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
const stdNames = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort();
const stdSig = (p: RoomPlan) => stdNames(p).join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = named(p, n, 'std')[0]; assert.ok(it, `${p.kind}/${p.v} 里没有${n}`); return itemFoot(it); };
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const gap = (x: number, z: number, f: Foot4) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 deg 度 */
const facing = (s: Stand, tx: number, tz: number, deg = 25) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((deg * P) / 180); };
const guests = (p: RoomPlan) => [...p.stand, ...p.extras].filter((s) => !s.staff);
const top = (it: Item) => Math.max(...it.parts.map((x) => partBox(x)[4]));
/** 原来那间画室的家具：三间里一件都不许有 */
const STUDIO = ['easel', 'paint table', 'still-life stand', 'painting tube'];

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照规格', () => {
  for (const k of KEYS) { const m = MINE[k]; assert.equal(fingerprint(planFrom(m.make(), m.kind, m.v)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(m.make().own, true, k + '：自己把背景人排好了（own），不走 EXTRA'); }
  const a = planOf('shop/artsupply'), f = planOf('shop/frame'), d = planOf('depot/art');
  assert.deepEqual([a.w, a.d, a.h, a.door, a.walls], [11, 8, 3.6, 2, 'all']); assert.deepEqual([f.w, f.d, f.h, f.door, f.walls], [12, 8, 3.8, 2, 'all']); assert.deepEqual([d.w, d.d, d.h, d.door, d.walls], [12, 8, 3.6, 2, 'all']);
  assert.deepEqual([a.wall, a.floor], ['#f3ede2', '#a8916f'], '画材店：米白墙、旧木色的地'); assert.deepEqual([f.wall, f.floor], ['#ece3d3', '#9a9286'], '画框店：米色墙、水泥灰的地'); assert.deepEqual([d.wall, d.floor], ['#efe9de', '#a9a297'], '打包寄画：暖白墙、灰褐的地');
  for (const k of KEYS) assert.equal(count(planOf(k), 'overhead light'), 1, k + ' 一盏普通顶灯');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里；会动的只有画框店的锯片；门口 1 米里没有占地的东西', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, k === 'shop/frame' ? 1 : 0, k + '：规格写的会动的东西只有锯片');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${k}:${it.n} 在门口 1 米里`); }
    /* 原来那间画室的家具一件都不留 */
    for (const n of STUDIO) assert.equal(count(p, n), 0, k + ' 里不该有' + n);
  }
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, k + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, k + '：上班的两个位置排在最前面（照行当表的顺序，夜里留第一位）');
    assert.ok(p.stand.length - 2 >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1, k + ' 背景人');
  }
});

test('画材 · 颜料：后墙颜料墙五层六十罐，每层十二种挨着的颜色、下一层错三格；画笔架五个笔罐十五支笔；左墙两摞斜靠的画布；画框样品墙六个三层的样框；三个拎篮子的画工面朝颜料墙挑颜料', () => {
  const p = planOf('shop/artsupply'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['paint wall', 'std', 1], ['paintbrush rack', 'std', 1], ['canvas pile', 'std', 2], ['palette bin', 'std', 1], ['checkout counter', 'std', 1], ['Potted plant', 'std', 1], ['frame sample wall', 'wall', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `画材店的${n}(${layer}）不到 ${min} 件`);
  /* 颜料墙：背靠后墙；五层隔板上各十二罐，罐身的颜色在一层里是 PAINTS 里连着的十二种，下一层往后错三格；每罐一个白盖子；至少二十种颜色 */
  const wall = named(p, 'paint wall')[0], wf = itemFoot(wall); assert.ok(wf[1] < -Z + 0.01 && wf[3] - wf[1] < 0.5, '颜料墙靠着后墙、是一面薄薄的架子'); assert.ok(wf[2] - wf[0] >= 3.9, '颜料墙一整面');
  const jars = wall.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.1), lids = wall.parts.filter((x) => x.g === 'cyl' && x.c === PAINT_LID);
  assert.equal(jars.length, 60, '六十罐颜料'); assert.equal(lids.length, 60, '每罐一个盖子'); assert.ok(new Set(jars.map((x) => x.c)).size >= 20, '颜料至少二十种颜色');
  const rows = [...new Set(jars.map((x) => Math.round(partBox(x)[1] * 100)))].sort((a, b) => a - b); assert.equal(rows.length, 5, '五层');
  rows.forEach((y, i) => {
    const row = jars.filter((x) => Math.round(partBox(x)[1] * 100) === y).sort((a, b) => a.p[0] - b.p[0]), idx = row.map((x) => PAINTS.indexOf(x.c));
    assert.equal(row.length, 12, `第 ${i + 1} 层十二罐`); assert.equal(idx[0], (i * 3) % PAINTS.length, `第 ${i + 1} 层从第 ${i * 3} 种颜色起`);
    for (let k = 1; k < 12; k++) assert.equal(idx[k], (idx[k - 1] + 1) % PAINTS.length, `第 ${i + 1} 层的颜色要一罐挨一罐`);
    assert.ok(Math.abs(y / 100 - (PAINT_SHELVES[i] + 0.03)) < 0.011, '罐子立在隔板上');
  });
  /* 画笔架：五个笔罐，十五支笔，笔杆大多斜着（往外散开），笔头都在台面以上 */
  const brush = named(p, 'paintbrush rack')[0], handles = brush.parts.filter((x) => x.g === 'cyl' && HANDLES.includes(x.c) && x.s[0] === 0.012);
  assert.equal(handles.length, 15, '十五支笔'); assert.ok(handles.filter((x) => !!x.rz).length >= 10, '笔杆是斜插着的'); assert.ok(handles.every((x) => partBox(x)[4] > 1.15), '笔露出罐口');
  assert.equal(brush.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.08).length, 5, '五个笔罐');
  /* 画布堆：两摞，都靠左墙；每块画布斜靠着（往后倒），底边落在地上；大的在里面（靠墙），小的在外面 */
  for (const [i, it] of named(p, 'canvas pile').entries()) {
    const sizes = i === 0 ? CANVAS_TALL : CANVAS_WIDE, f = itemFoot(it); assert.ok(f[0] < -X + 0.1, '画布堆靠着左墙'); assert.equal(it.parts.length, sizes.length);
    for (const x of it.parts) { assert.ok(x.g === 'box' && (x.rx || 0) < 0, '画布是斜靠着的'); const b = partBox(x); assert.ok(b[1] >= 0 && b[1] < 0.02, '画布的底边落在地上'); assert.ok(CANVAS.includes(x.c), '画布是空白的'); }
    const byWall = [...it.parts].sort((a, b) => a.p[0] - b.p[0]).map((x) => x.s[0] * x.s[1]); for (let k = 1; k < byWall.length; k++) assert.ok(byWall[k] < byWall[k - 1], '大的画布在里面');
  }
  /* 画框样品墙：贴后墙；六个样框，每个三层：外框凸出最少、白卡纸多一点、画最多；外框颜色至少五种 */
  const samples = named(p, 'frame sample wall', 'wall')[0]; for (const x of samples.parts) assert.ok(partBox(x)[2] <= -Z + 0.01 && partBox(x)[5] <= -Z + 0.1, '样框贴着后墙');
  const mats = samples.parts.filter((x) => x.c === MAT); assert.equal(mats.length, SAMPLES.length, '六块白卡纸');
  for (const m of mats) { const same = samples.parts.filter((x) => x.p[0] === m.p[0] && x.p[1] === m.p[1]), fronts = same.map((x) => partBox(x)[5]).sort((a, b) => a - b);
    assert.equal(same.length, 3, '一个样框三层'); assert.ok(fronts[0] < fronts[1] - 0.01 && fronts[1] < fronts[2] - 0.01, '外框、卡纸、画一层比一层凸出'); }
  assert.ok(new Set(SAMPLES.map((s) => FRAMES[s[4]])).size >= 5, '样框的颜色至少五种');
  /* 调色板筐：四块调色板，各有三团颜料 */
  const pal = named(p, 'palette bin')[0]; assert.equal(pal.parts.filter((x) => x.g === 'sph' && x.s[2] === 0.012).length, 4, '四块调色板'); assert.equal(pal.parts.filter((x) => x.g === 'sph' && x.s[0] === 0.025).length, 12);
  /* 上班的：店员（行当表第一位，夜里留她）在收银台和右墙之间、面朝客人；老板站在颜料墙右头 */
  const desk = footOfName(p, 'checkout counter'), [clerk, boss] = p.stand;
  assert.ok(clerk.x > desk[2] && gap(clerk.x, clerk.z, desk) < 0.6 && facing(clerk, ...mid(desk), 10), '店员在收银台后面'); assert.ok(gap(boss.x, boss.z, wf) < 0.8, '老板站在颜料墙边');
  /* 三个拎篮子的画工面朝颜料墙挑颜料；有人在收银台前付钱、有人在画笔架前、有人在画布堆前 */
  const painters = guests(p).filter((s) => s.hold === 'basket' && gap(s.x, s.z, wf) < 0.6 && facing(s, s.x, -Z, 5)); assert.equal(painters.length, 3, '三个画工');
  assert.ok(guests(p).some((s) => s.hold === 'phone' && gap(s.x, s.z, desk) < 0.6 && facing(s, ...mid(desk), 10)), '在收银台前付钱的');
  assert.ok(guests(p).some((s) => gap(s.x, s.z, footOfName(p, 'paintbrush rack')) < 0.6), '在画笔架前挑笔的'); assert.ok(guests(p).some((s) => named(p, 'canvas pile').some((it) => gap(s.x, s.z, itemFoot(it)) < 0.6 && facing(s, -X, s.z, 5))), '看画布的');
});

test('画框批发：后墙木线条架上十二根横放的长木条；锯台上一片圆锯片在护罩下面转，师傅站在锯台前；左墙八个空框中间是空的；钉框台上夹着一个框、老板在后面；客人挑框、扛着框走、坐着看', () => {
  const p = planOf('shop/frame'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['moulding rack', 'std', 1], ['saw table', 'std', 1], ['framing table', 'std', 1], ['finished frame stack', 'std', 2], ['plastic stool', 'std', 1], ['empty frame wall', 'wall', 1], ['sawdust', 'flat', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `画框店的${n}(${layer}）不到 ${min} 件`);
  /* 木线条架：靠后墙；四层，每层前后三根长木条（3.4 米以上，横着放），颜色至少五种 */
  const rack = named(p, 'moulding rack')[0], rf = itemFoot(rack), sticks = rack.parts.filter((x) => x.g === 'box' && x.s[0] >= 3.4);
  assert.ok(rf[1] < -Z + 0.01, '木线条架靠后墙'); assert.equal(sticks.length, 12, '十二根木条'); assert.ok(sticks.every((x) => x.s[0] > 30 * Math.max(x.s[1], x.s[2])), '木条是细长的、横着放');
  assert.equal(new Set(sticks.map((x) => Math.round(partBox(x)[1] * 100))).size, 4, '四层'); assert.ok(new Set(sticks.map((x) => x.c)).size >= 5, '木条至少五种颜色');
  /* 锯片：唯一会动的东西，在原地绕竖轴转；在锯台上面、黄色护罩下面 */
  const [blade] = p.movers, saw = named(p, 'saw table')[0], sf = itemFoot(saw), guard = saw.parts.find((x) => x.c === '#f2c200');
  assert.equal(blade.spin, SAW_SPIN, '锯片在转'); assert.ok(SAW_SPIN > 0); assert.deepEqual(blade.a, blade.b, '锯片在原地转，不挪窝');
  assert.ok(gap(blade.a[0], blade.a[2], sf) === 0, '锯片在锯台上'); assert.ok(guard, '锯台上没有护罩'); const gb = partBox(guard);
  assert.ok(blade.a[1] >= 0.9 && blade.a[1] + 0.05 < gb[1], '锯片在台面上、护罩下面'); assert.ok(blade.a[0] > gb[0] + 0.15 && blade.a[0] < gb[3] - 0.15 && blade.a[2] > gb[2] + 0.15 && blade.a[2] < gb[5] - 0.15, '护罩罩着锯片');
  assert.ok(blade.parts.filter((x) => x.g === 'box').length === 8, '一圈八个锯齿');
  /* 锯木条的师傅（店员，夜里留他）站在锯台前、面朝锯台；台前地上一片木屑 */
  const [sawyer, boss] = p.stand; assert.ok(gap(sawyer.x, sawyer.z, sf) < 0.6 && facing(sawyer, ...mid(sf), 10), '师傅站在锯台前');
  const dust = itemFoot(named(p, 'sawdust')[0]); assert.ok(gap(...mid(dust), sf) < 0.6, '木屑在锯台前');
  /* 空框墙：贴左墙；八个框，每个四根框条；框的正中间没有东西（空的，看得见墙）；颜色至少四种 */
  const wall = named(p, 'empty frame wall', 'wall')[0]; assert.equal(wall.parts.length, EMPTY_FRAMES.length * 4); for (const x of wall.parts) assert.ok(partBox(x)[0] <= -X + 0.001 && partBox(x)[3] <= -X + 0.1, '空框贴着左墙');
  for (const [z, y] of EMPTY_FRAMES) assert.ok(!wall.parts.some((x) => { const b = partBox(x); return b[1] <= y && b[4] >= y && b[2] <= z && b[5] >= z; }), `(${z}, ${y}) 那个框中间不是空的`);
  assert.ok(new Set(EMPTY_FRAMES.map((f) => FRAMES[f[4]])).size >= 4);
  /* 钉框台：台面上平放着一个框（四根框条）和两个夹子；老板（店老板）站在台后面、面朝它 */
  const nail = named(p, 'framing table')[0], nf = itemFoot(nail), bars = nail.parts.filter((x) => x.c === NAIL_FRAME);
  assert.equal(bars.length, 4, '台上一个框'); for (const x of bars) assert.ok(Math.abs(partBox(x)[1] - 0.85) < 1e-6 && x.s[1] <= 0.05, '框平放在台面上');
  assert.equal(nail.parts.filter((x) => x.c === '#22252b').length, 2, '两个夹子'); assert.ok(gap(boss.x, boss.z, nf) < 0.6 && boss.z < nf[1] && facing(boss, ...mid(nf), 10), '老板在钉框台后面');
  /* 客人：一个面朝空框墙挑框，一个面朝成品摞挑，一个扛着框来回走（三米以上），一个坐在塑料凳上面朝钉框台 */
  assert.ok(guests(p).some((s) => s.x < -X + 1.2 && facing(s, -X, s.z, 5)), '在空框墙前挑框的');
  const stack = named(p, 'finished frame stack').find((it) => top(it) < 0.5); assert.ok(stack, '平放的一摞框'); const kf = itemFoot(stack);
  assert.equal(stack.parts.filter((x) => x.s[1] === 0.07).length, 5, '一摞五个框'); assert.ok(guests(p).some((s) => gap(s.x, s.z, kf) < 0.6 && facing(s, ...mid(kf), 10)), '在成品摞前挑的');
  const carrier = p.stand.find((s) => s.walk); assert.ok(carrier && carrier.hold === 'box' && !carrier.staff, '扛着框走的客人'); assert.ok(Math.hypot(carrier.walk![0] - carrier.x, carrier.walk![1] - carrier.z) >= 3, '来回走三米以上');
  const stool = footOfName(p, 'plastic stool'); assert.ok(p.stand.some((s) => s.a === 'Sitting' && gap(s.x, s.z, stool) < 1e-9 && facing(s, ...mid(nf), 10)), '坐在塑料凳上看老板钉框的');
  /* 靠墙的那一摞成品：斜靠着后墙，四幅镶好画的框 */
  const lean = named(p, 'finished frame stack').find((it) => it !== stack)!; assert.ok(itemFoot(lean)[1] < -Z + 0.05 && lean.parts.every((x) => (x.rx || 0) < 0), '成品斜靠着后墙'); assert.equal(lean.parts.length, 8);
});

test('油画速递 · 打包：卷画台上一幅画摊开一半、另一半卷成筒；画筒躺成一堆、两头有盖；三个木箱、寄件柜台、地上的电子秤、打包台上的气泡膜；店员、打包师傅、三个抱着画的画工、一个快递员', () => {
  const p = planOf('depot/art'), X = p.w / 2;
  for (const [n, min] of [['painting rolling table', 1], ['art tube pile', 1], ['wooden crate', 3], ['shipping counter', 1], ['packing table', 1], ['digital scale', 1], ['cardboard box pile', 1], ['roll cage', 1]] as [string, number][]) assert.ok(count(p, n, 'std') >= min, `打包店的${n}不到 ${min} 件`);
  assert.equal(count(p, 'wooden crate'), 3);
  /* 原来进去是画室，接线以后挂在驿站那一种下面：驿站的货架、取件机、滚筒台、编织袋都不要，只有笼车是一样的 */
  for (const n of ['store shelf', 'low shelf', 'counter', 'parcel kiosk', 'roller table', 'woven bag']) assert.equal(count(p, n), 0, '打包店里不该有' + n);
  /* 卷画台：台上一幅画（天和海两块颜色、一个太阳），画的一头卷成一个躺着的筒，筒搁在台面上 */
  const tb = named(p, 'painting rolling table')[0], tf = itemFoot(tb), roll = tb.parts.find((x) => x.c === ROLL);
  assert.ok(tb.parts.some((x) => x.c === SKY) && tb.parts.some((x) => x.c === SEA), '台上摊着一幅画'); assert.ok(roll && roll.g === 'cyl' && Math.abs((roll.rx || 0) - P / 2) < 1e-9, '画的一头卷成了躺着的筒');
  assert.ok(partBox(roll)[1] >= 0.85 - 1e-6, '画筒搁在台面上'); assert.ok(partBox(roll)[5] - partBox(roll)[2] >= 0.9, '卷着的是整幅画的宽度');
  /* 画筒堆：靠左墙；六根长纸筒躺着（1.5 米以上），十二个筒盖；纸筒至少两种颜色 */
  const pile = named(p, 'art tube pile')[0], tubes = pile.parts.filter((x) => x.g === 'cyl' && TUBES.includes(x.c)); assert.ok(itemFoot(pile)[0] < -X + 0.1, '画筒堆靠左墙');
  assert.equal(tubes.length, 6, '六根画筒'); for (const x of tubes) { const b = partBox(x); assert.ok(b[5] - b[2] >= 1.5 && b[4] - b[1] < 0.2, '画筒是躺着的长筒'); }
  assert.equal(pile.parts.filter((x) => x.c === TUBE_CAP).length, 12, '每根两头一个盖'); assert.ok(new Set(tubes.map((x) => x.c)).size >= 2);
  /* 木箱：每个正面至少三条横木条 */
  for (const it of named(p, 'wooden crate')) assert.ok(it.parts.filter((x) => x.c === SLAT).length >= 3, '木箱正面的木条');
  /* 地上的电子秤：贴地的秤台，一块亮红的读数屏，不比人高 */
  const sc = named(p, 'digital scale')[0]; assert.ok(sc.parts.some((x) => partBox(x)[1] === 0 && partBox(x)[4] <= 0.08), '贴地的秤台'); assert.ok(sc.parts.some((x) => x.glow && x.c === '#ff5a4d'), '读数屏'); assert.ok(top(sc) <= 1.1);
  /* 打包台上一大卷横躺的气泡膜 */
  assert.ok(named(p, 'packing table')[0].parts.some((x) => x.c === BUBBLE && x.g === 'cyl' && !!x.rz), '打包台上的气泡膜');
  /* 上班的：寄件柜台后面的店员（驿站店员，夜里留她），卷画台后面面朝台子卷画的打包师傅（分拣员） */
  const desk = footOfName(p, 'shipping counter'), [clerk, packer] = p.stand;
  assert.ok(clerk.z < desk[1] && gap(clerk.x, clerk.z, desk) < 0.5 && (clerk.ry || 0) === 0, '店员在寄件柜台后面'); assert.ok(packer.z < tf[1] && gap(packer.x, packer.z, tf) < 0.5 && facing(packer, ...mid(tf), 10), '打包师傅在卷画台后面');
  /* 三个抱着画来寄的画工：两个在柜台前排着，一个在卷画台前；快递员戴蓝帽、抱着一件守在笼车边 */
  const painters = guests(p).filter((s) => s.hold === 'box' && !s.hat); assert.ok(painters.length >= 3, '抱着画的画工 ' + painters.length);
  assert.equal(painters.filter((s) => gap(s.x, s.z, desk) < 0.6 && facing(s, s.x, desk[1], 5)).length, 2, '柜台前排着两个'); assert.ok(painters.some((s) => gap(s.x, s.z, tf) < 0.6 && facing(s, s.x, tf[1], 5)), '卷画台前一个');
  const cart = footOfName(p, 'roll cage'), courier = guests(p).find((s) => s.hat === 'cap:#1e88e5'); assert.ok(courier && courier.hold === 'box' && gap(courier.x, courier.z, cart) < 0.6 && facing(courier, ...mid(cart), 10), '快递员守在笼车边');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，三间之间也不一样；摆法也不同；和原来那间画室一样家具都不共用，和便利店、驿站最多共用一样', () => {
  const sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of ROOM_REFS) { if ((KEYS as string[]).includes(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和 M19 的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和 M19 的一间一样`); }
  const was = (r: RoomRef) => new Set(roomPlan(r, 0).items.filter((it) => it.layer === 'std').map((it) => it.n));
  for (const k of KEYS) { const now = stdNames(planOf(k)), studio = was({ kind: 'studio' }); assert.deepEqual(now.filter((n) => studio.has(n)), [], k + ' 和原来那间画室还有一样的家具'); }
  for (const [k, old] of [['shop/artsupply', { kind: 'shop' }], ['shop/frame', { kind: 'shop' }], ['depot/art', { kind: 'depot' }]] as [Key, RoomRef][]) {
    const o = was(old), same = stdNames(planOf(k)).filter((n) => o.has(n)); assert.ok(same.length <= 1, `${k} 和 ${refKey(old)} 还有好几样一样的家具：${same}`);
  }
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排；每间至少一件事可做', () => {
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
  }
  /* 画材店的绿植排得上“浇点水”；画框店的塑料凳排得上“坐一会儿”、真的坐得上去；打包店的笼车排得上“搭把手” */
  assert.ok(spotsOf(planOf('shop/artsupply')).some((s) => s.thing.n === 'Potted plant' && s.thing.label === 'Water it'), '画材店的绿植排不上“浇点水”');
  assert.ok(spotsOf(planOf('shop/frame')).some((s) => s.thing.n === 'plastic stool' && s.thing.label === 'Sit a while' && !!s.seat), '画框店的塑料凳排不上“坐一会儿”');
  assert.ok(spotsOf(planOf('depot/art')).some((s) => s.thing.n === 'roll cage' && s.thing.label === 'Lend a hand'), '打包店的笼车排不上“搭把手”');
});

/* 接上以后才跑：ROOM_REFS 里有了这三间（总装的人改完 venues.ts 的招牌规则、venueRooms.ts 的分派） */
const wired = KEYS.every((k) => ROOM_REFS.some((r) => refKey(r) === k));
const indexOf = (d: keyof typeof LAYOUTS, sign: string) => { const i = LAYOUTS[d]().blds.findIndex((b) => b.sign === sign); assert.ok(i >= 0, `${d} 街上没有「${sign}"`); return i; };
const SIGNS: [string, Key][] = [['Art Supplies · Paints', 'shop/artsupply'], ['Custom Framing', 'shop/frame'], ['Art Shipping · Packing', 'depot/art']];
test('接上以后：roomPlan 搭出来的就是这三间；吉尔德那三栋只挂招牌的楼进去各是各的店；全城只有这三栋进这三间，吉尔德别的招牌不受影响', { skip: !wired }, () => {
  for (const k of KEYS) for (const seed of [0, 7]) { const m = MINE[k]; assert.equal(fingerprint(roomPlan({ kind: m.kind, v: m.v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`); }
  for (const [sign, k] of SIGNS) {
    assert.equal(refKey(roomOfSign(sign, 10)), k, sign);
    const v = bldInside('dafen', indexOf('dafen', sign)); assert.ok(v, sign); assert.deepEqual([refKey(v), v.title], [k, sign], sign + ' 那栋楼');
  }
  /* 全城只挂招牌的楼里，进这三间的正好是吉尔德那三栋 */
  const hits: string[] = [];
  for (const [d, make] of Object.entries(LAYOUTS)) for (const b of make().blds) if (b.sign && !b.place && (KEYS as string[]).includes(refKey(roomOfSign(b.sign, b.h)))) hits.push(`${d}:${b.sign}`);
  assert.deepEqual(hits.sort(), SIGNS.map(([s]) => 'dafen:' + s).sort());
  /* 吉尔德别的招牌：国画、油画批发、装饰画、壁画、画吧、临摹、抽象画、写生、肖像，都不进这三间 */
  for (const sign of ['Ink Painting · Calligraphy', 'Wholesale Paintings · Export Orders', 'Decor Art · Hotel Projects', 'Murals · Wall Art', 'Coffee · Art Cafe', 'Famous Painting Copies', 'Abstract Painting Studio', 'Sketching Base', 'Custom Portraits']) assert.ok(!(KEYS as string[]).includes(refKey(roomOfSign(sign, 10))), sign + ' 不该进这三间');
});
test('接上以后：画框店里锯片转着，听到的是机器声；画材店安静；打包店是驿站那种机器声', { skip: !wired }, () => {
  assert.equal(soundOf('shop', 'frame'), 'machine'); assert.equal(soundOf('shop', 'artsupply'), 'quiet'); assert.equal(soundOf('depot', 'art'), 'machine');
});
