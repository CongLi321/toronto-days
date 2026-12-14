// “每一栋能进的楼，里面都不一样”的证明。装扮（roomDress.ts）在原来的屋子外面加一层：左右对调、一件大摆设、一件小摆设、一块地垫、墙和地板的色调。
// 这里从几头盯着：对调守规矩；空位是照规矩找的（这里另写了一遍规矩来量，不用被测的那个函数）；每间屋子、每件合适的摆设、每个位置逐份过严格检查；
// 编号拆出来的拨盘一一对应、够用；每间屋子每个用得到的编号（大约十九万个）图纸都不同；全城数得出来的每一栋楼搭成成品，两两不同、整间守规矩。
// 屋子的名单是从 ROOM_REFS、楼的名单是从 allBuildings() 现取的：今晚还有人在添屋子，这里不钉“一共几间”。
// 这个文件要跑一分钟左右，单独跑：npx tsx --test app/roomDress.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { SERIAL_BASE, CELLS_X, CELLS_Z, addressOf, allBuildings, refKey, serialOf, shapeKey, shapeTotal, soleSerial, type Building } from './buildings';
import { hashKey, homeInside, type Inside } from './households';
import { HOME_MAX } from './residents';
import { BESPOKE } from './roomBespoke';
import { faults, fingerprint, gapTo, itemFoot, partBox, planLines, type Foot4 } from './roomChecks';
import { DIAL_PRIME, DIAL_SHIFT, DRESS_KEEP, FLOOR_MIX, FLOOR_TINTS, SPOT_RULES, WALL_MIX, WALL_TINTS, dialSizes, dialsOf, dressOf, dressPlan, dressSpots, floorSpots, mirrorPlan, roomLine, tint, tintPlan, wallSpots,
  type Dials, type Spot } from './roomDress';
import { DOOR_MATS, PROP_LIMIT, SIGN_PROPS, bigPropsFor, propById, propItem, smallPropsFor, type RoomProp } from './roomProps';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';
import { ROOM_REFS, type RoomRef } from './venues';

const SEEDS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const P = Math.PI;
const rectGap = (a: readonly number[], b: readonly number[]): number => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
const square = (s: { x: number; z: number }, side: number): Foot4 => [s.x - side / 2, s.z - side / 2, s.x + side / 2, s.z + side / 2];
const partCount = (p: RoomPlan): number => p.items.reduce((n, it) => n + it.parts.length, 0);
const plus = (p: RoomPlan, it: Item): RoomPlan => ({ ...p, items: [...p.items, it] });
const place = (prop: RoomProp, s: Spot): Item => propItem(prop, s.x, s.z, s.ry);
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
/** 开发模式下的提醒先收起来（不然测试的输出里全是它），顺便数一数提醒了几次 */
function quiet<T>(fn: () => T): { out: T; warned: number } {
  const keep = console.warn; let warned = 0; console.warn = () => { warned++; };
  try { return { out: fn(), warned }; } finally { console.warn = keep; }
}
const refOf = (name: string): RoomRef => { const r = ROOM_REFS.find((x) => refKey(x) === name); if (!r) throw new Error('名单里没有这间屋子：' + name); return r; };

/** 大地图上的普通楼用得到的 17 间（spec 设计第 5 节：大堂、5 种写字楼、6 种小店、2 种厂房；spec-match 的 M15 换下整车线，加了居民楼大堂、冲压车间、实验室、设计工作室）：它们要撑起地图上的每一个格子 */
const TOWER_REFS = ['lobby', 'office', 'office/tech', 'office/finance', 'office/trade', 'office/ecom', 'shop', 'shop/fruit', 'shop/pharmacy', 'shop/clothes', 'shop/gift', 'shop/hardware', 'factory', 'factory/parts', 'lobby/home', 'studio/design', 'workshop/lab'];
const TOWER_CELLS = CELLS_X * CELLS_Z;
/** 这间屋子用得到的编号：名单里的和认不出来的排在 0–255；地图上的楼是 256 + 格子号；买下的小楼是 256 + 小楼编号 */
const usedSerials = (r: RoomRef): number => SERIAL_BASE + (TOWER_REFS.includes(refKey(r)) ? TOWER_CELLS : r.kind === 'home' && !r.v ? HOME_MAX : 0);

// ── 一、对调 ──
test('左右对调：对调两次回到原样；每个零件的外包盒正好左右互换；门翻到左墙以后整间仍然守规矩；原来的图纸一个字没动', () => {
  let plans = 0, parts = 0;
  for (const r of ROOM_REFS) for (const s of SEEDS) {
    const p = roomPlan(r, s), nm = `${refKey(r)} 第 ${s} 种配色`, before = s === 0 ? JSON.stringify(p) : '', m = mirrorPlan(p); plans++;
    assert.notEqual(m, p); assert.notEqual(m.items, p.items, '对调是另出一份');
    assert.equal(JSON.stringify(mirrorPlan(m)), JSON.stringify(p), nm + '：对调两次要回到原样');
    assert.equal(m.items.length, p.items.length); assert.equal(m.door, p.door); assert.equal(m.w, p.w); assert.equal(m.wall, p.wall);
    p.items.forEach((it, i) => { assert.equal(m.items[i].n, it.n); assert.equal(m.items[i].layer, it.layer); it.parts.forEach((x, k) => {
      const a = partBox(x), b = partBox(m.items[i].parts[k]); parts++;
      if (Math.abs(a[0] + b[3]) > 1e-9 || Math.abs(a[3] + b[0]) > 1e-9 || Math.abs(a[1] - b[1]) > 1e-9 || Math.abs(a[4] - b[4]) > 1e-9 || Math.abs(a[2] - b[2]) > 1e-9 || Math.abs(a[5] - b[5]) > 1e-9) assert.fail(`${nm}:${it.n} 的第 ${k} 个零件对调以后外包盒不是左右互换`);
      assert.equal(m.items[i].parts[k].c, x.c);
    }); });
    [...p.stand, ...p.extras].forEach((st, i) => { const t = [...m.stand, ...m.extras][i];
      assert.ok(t.x === -st.x || (t.x === 0 && st.x === 0), nm + ' 的人'); assert.equal(t.z, st.z); assert.equal(t.ry || 0, -(st.ry || 0) || 0); assert.equal(t.a, st.a); assert.equal(t.staff, st.staff);
      if (st.walk) { assert.ok(t.walk, nm + ' 的路线'); assert.equal(t.walk[0], -st.walk[0] || 0); assert.equal(t.walk[1], st.walk[1]); assert.equal(t.walk[2] === undefined ? undefined : t.walk[2] || 0, st.walk[2] === undefined ? undefined : -st.walk[2] || 0); } });
    p.movers.forEach((mv, i) => { const t = m.movers[i]; assert.equal(t.a[0], -mv.a[0] || 0); assert.equal(t.b[0], -mv.b[0] || 0); assert.equal(t.a[2], mv.a[2]); assert.equal(t.b[1], mv.b[1]); assert.equal(t.spin || 0, -(mv.spin || 0) || 0); assert.equal(t.t, mv.t); });
    assert.deepEqual(faults(m, { doorLeft: true }), [], nm + '：对调以后按门在左墙查');
    if (s === 0) {
      assert.equal(JSON.stringify(p), before, nm + '：原来的图纸被改了');
      /* 没有哪间屋子是左右对称的：对调出来的一定是另一个样子，带不带颜色都是（“对调”这个拨盘才算数） */
      assert.notEqual(fingerprint(m), fingerprint(p), nm + '：对调以后和原来一样'); assert.notEqual(fingerprint(m, { colours: false }), fingerprint(p, { colours: false }), nm + '：对调以后和原来一样（不看颜色）');
    }
  }
  assert.ok(plans >= 936 && parts > 100000, `查过的图纸 ${plans} 份、零件 ${parts} 个`);
  /* 门在右墙的时候按“门在左墙”查不出毛病，是因为左边本来就没门；反过来，对调以后门口那件东西要对着左墙才查得出来 */
  const shop = roomPlan({ kind: 'shop' }, 0), crate: Item = { n: '挡门的箱子', layer: 'std', parts: [{ g: 'box', p: [shop.w / 2 - 0.4, 0.2, shop.door], s: [0.4, 0.4, 0.4], c: '#123456' }] }, blocked = mirrorPlan(plus(shop, crate));
  assert.ok(faults(blocked, { doorLeft: true }).includes('shop: 挡门的箱子 blocks the door')); assert.ok(!faults(blocked).includes('shop: 挡门的箱子 blocks the door'));
});

// ── 二、色调 ──
test('色调：墙往六个浅色里混 15%、地板往五个里混 12%，每间屋子混出来的各不相同；和墙同色的零件跟着墙换', () => {
  assert.equal(WALL_TINTS.length, 6); assert.equal(FLOOR_TINTS.length, 5); assert.equal(WALL_MIX, 0.15); assert.equal(FLOOR_MIX, 0.12);
  assert.equal(new Set(WALL_TINTS).size, 6); assert.equal(new Set(FLOOR_TINTS).size, 5);
  assert.equal(tint('#f3ead9', '#fff4d6', 0.15), '#f5ecd9'); assert.equal(tint('#c9a678', '#b9c2c9', 0.12), '#c7a982'); assert.equal(tint('#fff', '#000', 0.5), '#808080'); assert.equal(tint('#F3EAD9', '#f3ead9', 0.5), '#f3ead9');
  assert.equal(tint('#123456', '#abcdef', 0), '#123456'); assert.equal(tint('#123456', '#abcdef', 1), '#abcdef');
  assert.equal(tint('@sky', '#ffffff', 0.5), '@sky', '认不出来的颜色原样返回'); assert.equal(tint('floor', '#ffffff', 0.5), 'floor');
  let follow = 0;
  for (const r of ROOM_REFS) for (const s of SEEDS) {
    const p = roomPlan(r, s), nm = `${refKey(r)} 第 ${s} 种配色`;
    assert.match(p.wall, /^#[0-9a-f]{6}$/i, nm + ' 的墙色要是 #rrggbb，不然混不了色'); assert.match(p.floor, /^#[0-9a-f]{6}$/i, nm + ' 的地板色');
    const walls = WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX)), floors = FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX));
    assert.equal(new Set(walls).size, 6, nm + '：六个墙色混出来有重的 ' + walls); assert.equal(new Set(floors).size, 5, nm + '：五个地板色混出来有重的 ' + floors);
    if (s) continue;
    /* 换色另出一份；和墙（地板）同色的零件跟着换，别的零件、别的东西一样都不动 */
    const before = JSON.stringify(p), q = tintPlan(p, walls[3], floors[2]); assert.equal(JSON.stringify(p), before, nm + '：换色改到了原来的图纸');
    assert.equal(q.wall, walls[3]); assert.equal(q.floor, floors[2]); assert.equal(q.items.length, p.items.length); assert.equal(q.stand, p.stand); assert.equal(q.light, p.light);
    p.items.forEach((it, i) => it.parts.forEach((x, k) => { const y = q.items[i].parts[k], want = x.c === p.wall ? walls[3] : x.c === p.floor ? floors[2] : x.c; if (want !== x.c) follow++;
      if (y.c !== want) assert.fail(`${nm}:${it.n} 的颜色该是 ${want}，却是 ${y.c}`); assert.deepEqual({ ...y, c: x.c }, x); }));
    assert.equal(fingerprint(q, { colours: false }), fingerprint(p, { colours: false }), nm + '：换色不该动摆法');
  }
  assert.ok(follow >= 1, '至少有一间屋子里有和墙同色的零件（图书馆），跟着换的那条路才算走过');
});

// ── 三、空位 ──
/** 这里另写一遍量法（不用 roomDress.ts 里的那个函数）：人和路线取得更密（每 2 厘米一个点） */
function measure(p: RoomPlan) {
  const std = p.items.filter((it) => it.layer === 'std').map(itemFoot), flat = p.items.filter((it) => it.layer === 'flat').map(itemFoot), high = p.items.filter((it) => it.layer === 'wall' || it.layer === 'ceil').flatMap((it) => it.parts.map(partBox));
  const pts: [number, number][] = [], line: [number, number][] = [];
  for (const s of [...p.stand, ...p.extras]) { pts.push([s.x, s.z]); if (s.walk) { const [x2, z2] = s.walk, len = Math.hypot(x2 - s.x, z2 - s.z); for (let d = 0; d <= len; d += 0.02) line.push([s.x + ((x2 - s.x) * d) / len, s.z + ((z2 - s.z) * d) / len]); pts.push([x2, z2]); } }
  /* 会动的东西：一路上每个位置都算（两头之间取 50 步） */
  const moving = (f: Foot4, h: number): number => { let near = Infinity; for (const m of p.movers) for (const part of m.parts) { const b = partBox(part); if (b[1] + Math.min(m.a[1], m.b[1]) >= h + 0.14) continue;
    for (let i = 0; i <= 50; i++) { const u = i / 50, x = m.a[0] + (m.b[0] - m.a[0]) * u, z = m.a[2] + (m.b[2] - m.a[2]) * u; near = Math.min(near, rectGap(f, [b[0] + x, b[2] + z, b[3] + x, b[5] + z])); } } return near; };
  return { X: p.w / 2, Z: p.d / 2, std, flat, high, furn: (f: Foot4) => Math.min(Infinity, ...std.map((o) => rectGap(f, o))), people: (f: Foot4) => Math.min(Infinity, ...pts.map(([x, z]) => gapTo(x, z, f))), route: (f: Foot4) => Math.min(Infinity, ...line.map(([x, z]) => gapTo(x, z, f))), moving,
    atDoor: (f: Foot4) => f[2] > p.w / 2 - 1.3 && f[1] < p.door + 1.0 && f[3] > p.door - 1.0 };
}

test('空位是照规矩找的：贴墙的离墙 0.24 米、离家具 0.14、离人 0.42、不在门口、不压前沿、互相隔 1.2 米；地面的 0.8 米见方、离家具 0.12、离人 0.34、不压贴地的东西、互相隔 1.4 米、离大件 1.2 米', () => {
  assert.deepEqual({ ...SPOT_RULES }, { wallGap: 0.24, front: 0.5, doorSide: 1.0, doorIn: 1.3, bigFurn: 0.14, bigPeople: 0.42, sweep: 0.14, bigApart: 1.2, clear: 0.8, smallFurn: 0.12, smallPeople: 0.34, flat: 0.03, smallApart: 1.4, fromBig: 1.2, use: 4 });
  assert.deepEqual(PROP_LIMIT.big, { w: 0.72, d: 0.72, h: 1.85, parts: 14 }); assert.deepEqual(PROP_LIMIT.small, { w: 0.5, d: 0.5, h: 1.1, parts: 10 }); assert.deepEqual(PROP_LIMIT.mat, { w: 0.9, d: 0.6, h: 0.05, parts: 2 });
  const few: string[] = [], e = 1e-6; let walls = 0, floors = 0, mats = 0;
  for (const r of ROOM_REFS) {
    const p = roomPlan(r, 0), nm = refKey(r), M = measure(p), w = wallSpots(p), use = w.slice(0, 4), f = floorSpots(p), got = dressSpots(r);
    assert.deepEqual(got.wall, use, nm + '：装扮用的是前四个贴墙空位'); assert.deepEqual(got.floor, f.slice(0, 4), nm + '：装扮用的是前四个地面空位'); assert.deepEqual(floorSpots(p, use), f);
    /* 规格量过：每间屋子都找得到贴墙的空位（最少的澡堂 1 个），地面空位都够 4 个 */
    if (w.length < 1) few.push(`${nm} 找不到贴墙的空位`); if (f.length < 4) few.push(`${nm} 的地面空位只有 ${f.length} 个`);
    w.forEach((s, i) => { const at = `${nm} 第 ${i} 个贴墙空位 (${s.x}, ${s.z})`, box = square(s, 0.72); walls++;
      if (s.side === 'back') { assert.ok(Math.abs(box[1] - (-M.Z + 0.24)) < e, at + ' 离后墙不是 0.24 米'); assert.equal(s.ry, 0); assert.ok(box[0] >= -M.X + 0.24 - e && box[2] <= M.X - 0.24 + e, at); }
      else if (s.side === 'left') { assert.ok(Math.abs(box[0] - (-M.X + 0.24)) < e, at + ' 离左墙不是 0.24 米'); assert.equal(s.ry, P / 2, at + ' 正面要朝屋里'); assert.ok(box[1] >= -M.Z + 0.24 - e, at); }
      else { assert.equal(s.side, 'right'); assert.ok(Math.abs(box[2] - (M.X - 0.24)) < e, at + ' 离右墙不是 0.24 米'); assert.equal(s.ry, -P / 2, at + ' 正面要朝屋里'); assert.ok(box[1] >= -M.Z + 0.24 - e, at); }
      assert.ok(box[3] <= M.Z - 0.5 + e, at + ' 压着前沿'); assert.ok(!M.atDoor(box), at + ' 在门口');
      /* 路线：找空位时每 0.2 米取一个点（和检查函数取的同一批），点和点中间最多再近 0.1 米，所以这里量的是“真的离路线不少于 0.42 − 0.1” */
      assert.ok(M.furn(box) >= 0.14 - e, at + ' 离家具太近 ' + M.furn(box)); assert.ok(M.people(box) >= 0.42 - e, at + ' 离人太近 ' + M.people(box)); assert.ok(M.route(box) >= 0.42 - 0.1 - e, at + ' 离路线太近 ' + M.route(box)); assert.ok(M.moving(box, 1.85) >= 0.14 - e, at + ' 离会动的东西太近');
      for (const b of M.high) if (b[1] < 1.85 && b[0] < box[2] && b[3] > box[0] && b[2] < box[3] && b[5] > box[1]) assert.fail(at + ' 的盒子碰到了贴墙的、挂在高处的零件');
      /* 身后那截墙是不是空的：盒子和墙之间那条缝里没有贴墙的零件（1.85 米以下），也没有家具 */
      const gap: Foot4 = s.side === 'back' ? [box[0], -M.Z, box[2], box[1]] : s.side === 'left' ? [-M.X, box[1], box[0], box[3]] : [box[2], box[1], M.X, box[3]];
      const behind = M.high.some((b) => b[1] < 1.85 && b[0] < gap[2] && b[3] > gap[0] && b[2] < gap[3] && b[5] > gap[1]) || M.std.some((o) => rectGap(gap, o) < 0.14 - e);
      assert.equal(s.open, !behind, at + ' 的“身后是空的”标错了'); if (i > 0 && s.open) assert.ok(w[i - 1].open, at + '：身后空着的要排在前面');
      for (let k = 0; k < i; k++) assert.ok(Math.hypot(s.x - w[k].x, s.z - w[k].z) >= 1.2 - e, `${at} 和第 ${k} 个离得不到 1.2 米`);
    });
    let inner = false;
    f.forEach((s, i) => { const at = `${nm} 第 ${i} 个地面空位 (${s.x}, ${s.z})`, box = square(s, 0.8), edge = Math.abs(s.x) > M.X - 0.63 - e || Math.abs(s.z) > M.Z - 0.63 - e; floors++;
      assert.equal(s.side, 'floor'); assert.equal(s.ry, 0); assert.ok(box[0] >= -M.X + 0.02 - e && box[2] <= M.X - 0.02 + e && box[1] >= -M.Z + 0.02 - e && box[3] <= M.Z - 0.02 + e, at + ' 出了屋子'); assert.ok(!M.atDoor(box), at + ' 在门口');
      assert.ok(M.furn(box) >= 0.12 - e, at + ' 离家具太近 ' + M.furn(box)); assert.ok(M.people(box) >= 0.34 - e, at + ' 离人太近'); assert.ok(M.route(box) >= 0.34 - 0.1 - e, at + ' 离路线太近 ' + M.route(box)); assert.ok(M.moving(box, 1.1) >= 0.14 - e, at + ' 离会动的东西太近');
      for (const o of M.flat) assert.ok(rectGap(box, o) >= 0.03 - e, at + ' 压着贴地的东西');
      for (const b of M.high) if (b[1] < 1.1 && b[0] < box[2] && b[3] > box[0] && b[2] < box[3] && b[5] > box[1]) assert.fail(at + ' 碰到了贴墙的零件');
      for (let k = 0; k < i; k++) assert.ok(Math.hypot(s.x - f[k].x, s.z - f[k].z) >= 1.4 - e, `${at} 和第 ${k} 个离得不到 1.4 米`);
      for (const b of use) assert.ok(Math.hypot(s.x - b.x, s.z - b.z) >= 1.2 - e, at + ' 离大件的位置不到 1.2 米');
      /* 先挑靠墙和靠前沿的：一旦开始用屋子中间的，后面就不会再有靠边的 */
      if (!edge) inner = true; else assert.ok(!inner, at + '：靠边的要排在屋子中间的前面');
    });
    /* 大件和小件隔着 1.2 米：两个“盒子”（0.72 和 0.5 米见方）之间至少还空着 0.3 米，谁也碰不到谁，所以下面可以分开检查 */
    for (const a of got.wall) for (const b of got.floor) assert.ok(rectGap(square(a, 0.72), square(b, 0.5)) >= 0.3, `${nm}：大件 (${a.x}, ${a.z}) 和小件 (${b.x}, ${b.z}) 挨得太近`);
    /* 地垫：只有带门的屋子才铺；铺在门里面（右墙边上，长边顺着墙），不压任何贴地的东西，也碰不到大件和小件的位置 */
    if (p.walls !== 'all') assert.equal(got.mat, null, nm + ' 是露天的，没有门，不铺地垫');
    if (got.mat) { mats++; const m = got.mat, mf: Foot4 = [m.x - 0.3, m.z - 0.45, m.x + 0.3, m.z + 0.45];
      assert.equal(m.z, p.door, nm + ' 的地垫要对着门'); assert.equal(m.ry, P / 2); assert.ok(Math.abs(mf[2] - (M.X - 0.3)) < e, nm + ' 的地垫离门 0.3 米');
      for (const o of M.flat) assert.ok(rectGap(mf, o) >= 0.05 - e, nm + ' 的地垫压着贴地的东西'); assert.ok(M.furn(mf) > 0.04, nm + ' 的地垫挨着家具');
      for (const a of got.wall) assert.ok(rectGap(square(a, 0.72), mf) >= 0.1, nm + ' 的地垫挨着大件'); for (const b of got.floor) assert.ok(rectGap(square(b, 0.5), mf) >= 0.1, nm + ' 的地垫挨着小件'); }
    else if (p.walls === 'all') assert.ok(M.flat.some((o) => rectGap([M.X - 0.9, p.door - 0.45, M.X - 0.3, p.door + 0.45], o) < 0.05), nm + ' 有门、门里面也空着，却没铺地垫');
    /* 同一间屋子换配色不换摆法：十二种配色找出来的空位是同一批（装扮只认第 0 种配色找的） */
    for (const s of [1, 5, 7, 11]) { const q = roomPlan(r, s); assert.deepEqual(wallSpots(q), w, `${nm} 第 ${s} 种配色的贴墙空位不一样`); assert.deepEqual(floorSpots(q), f, `${nm} 第 ${s} 种配色的地面空位不一样`); }
  }
  assert.deepEqual(few, []);
  assert.ok(walls >= 400 && floors >= 1200 && mats >= 70, `一共 ${walls} 个贴墙空位、${floors} 个地面空位、${mats} 间铺地垫`);
  /* 露天的两处（夜市、钓台）两边没有墙，也找得到位置 */
  for (const k of ['nightmkt', 'pier'] as const) { const s = dressSpots({ kind: k }); assert.ok(s.wall.length >= 4, k + ' 的大件位置'); assert.equal(s.mat, null); assert.equal(dialSizes({ kind: k }).mat, 1); }
});

// ── 四、加了东西仍然守规矩 ──
test('每间屋子 ×（每件合适的大件和 14 件招牌件 × 每个贴墙位置）、（每件合适的小件 × 每个地面位置）、每种地垫：逐份过严格检查', () => {
  let big = 0, small = 0, mat = 0;
  for (const r of ROOM_REFS) for (const seed of [0, 5]) {
    const p = roomPlan(r, seed), nm = refKey(r), s = dressSpots(r), bigs = bigPropsFor(r.kind), smalls = smallPropsFor(r.kind);
    if (seed === 0) { assert.deepEqual(faults(p), [], nm + '：底子本身要守规矩'); assert.ok(bigs.length >= 4 && bigs.length <= 12, nm + ' 合适的大件 ' + bigs.length); assert.ok(smalls.length >= 3 && smalls.length <= 8, nm + ' 合适的小件 ' + smalls.length); }
    const tryIt = (prop: RoomProp, at: Spot, side: number, tall: number) => {
      const it = place(prop, at), f = itemFoot(it), box = square(at, side), bad = faults(plus(p, it), { only: [it] });
      if (bad.length) assert.fail(`${nm} 第 ${seed} 种配色：${prop.name} 摆在 (${at.x}, ${at.z}) 不守规矩：${bad.join('；')}`);
      /* 摆上去以后还在给它留的那个盒子里（空位是按盒子找的） */
      if (f[0] < box[0] - 1e-6 || f[2] > box[2] + 1e-6 || f[1] < box[1] - 1e-6 || f[3] > box[3] + 1e-6 || Math.max(...it.parts.map((x) => partBox(x)[4])) > tall + 1e-6) assert.fail(`${nm}:${prop.name} 摆在 (${at.x}, ${at.z}) 出了留给它的盒子`);
      assert.equal(it.n, prop.name); assert.equal(it.layer, prop.layer);
    };
    for (const at of s.wall) for (const prop of [...bigs, ...SIGN_PROPS]) { tryIt(prop, at, 0.72, 1.85); big++; }
    for (const at of s.floor) for (const prop of smalls) { tryIt(prop, at, 0.5, 1.1); small++; }
    if (s.mat) for (const prop of DOOR_MATS) { const it = place(prop, s.mat), bad = faults(plus(p, it), { only: [it] }); mat++; if (bad.length) assert.fail(`${nm}:${prop.name} 不守规矩：${bad.join('；')}`); assert.equal(it.layer, 'flat'); assert.ok(Math.max(...it.parts.map((x) => partBox(x)[4])) <= 0.05); }
  }
  assert.ok(big >= 9000 && small >= 3500 && mat >= 800, `查过 ${big} 份大件、${small} 份小件、${mat} 份地垫`);
});

test('装扮好的成品整间再查：零件不超 900、会动的东西没多、上班和客人的位置都还在、整间守规矩；一间屋子最多多 26 个零件', () => {
  assert.equal(PROP_LIMIT.big.parts + PROP_LIMIT.small.parts + PROP_LIMIT.mat.parts, 26); assert.equal(PROP_LIMIT.sign.parts, PROP_LIMIT.big.parts);
  let most = 0, flips = 0, n = 0;
  for (const r of ROOM_REFS) for (const k of [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233, 377, 610, 987]) {
    const base = roomPlan(r, k), d = dressPlan(r, k), nm = `${refKey(r)} 第 ${k} 号`, added = d.items.length - base.items.length; n++; if (d.flip) flips++;
    assert.deepEqual(faults(d, { doorLeft: d.flip }), [], nm);
    assert.ok(added >= 2 && added <= 3, nm + ' 多了 ' + added + ' 件'); assert.ok(partCount(d) - partCount(base) <= 26, nm + ' 多出来的零件'); assert.ok(partCount(d) <= 900, nm + ' 零件太多 ' + partCount(d)); most = Math.max(most, partCount(d));
    assert.equal(d.movers.length, base.movers.length, nm + '：会动的东西一件不加'); assert.ok(d.movers.length <= 14);
    assert.equal(d.stand.length, base.stand.length); assert.equal(d.stand.filter((s) => s.staff).length, base.stand.filter((s) => s.staff).length); assert.equal(d.extras.length, base.extras.length);
    assert.ok(d.stand.filter((s) => !s.staff).length >= 4, nm + ' 客人的位置'); assert.equal(d.kind, r.kind); assert.equal(d.v, r.v || ''); assert.equal(d.w, base.w); assert.equal(d.d, base.d); assert.equal(d.h, base.h); assert.equal(d.door, base.door); assert.equal(d.light, base.light);
  }
  assert.ok(most > 500 && most <= 900, '零件最多的一间 ' + most); assert.ok(flips > n * 0.3 && flips < n * 0.7, `对调的大约一半：${flips} / ${n}`);
});

// ── 五、拨盘 ──
const dialKey = (d: Dials) => [d.flip ? 1 : 0, d.big, d.bigAt, d.small, d.smallAt, d.mat, d.wall, d.floor].join(',');
const shapeDial = (d: Dials) => [d.flip ? 1 : 0, d.big, d.bigAt, d.small, d.smallAt].join(',');

test('拨盘够用、一一对应：每间屋子 CAP ≥ 256；地图上用得到的 17 间 CAP ≥ 256 + 12,032；人家的形状数 ≥ 256 + 小楼数；数得出来的每一组，形状数 ≥ 这一组的间数', () => {
  assert.equal(DIAL_PRIME, 7919); assert.equal(DIAL_SHIFT, 101); assert.equal(TOWER_CELLS, 12032); assert.equal(SERIAL_BASE, 256);
  for (const name of TOWER_REFS) refOf(name);
  /* 两个钉死的例子（小吃店：12 件大件 × 4 个位置、8 件小件 × 4 个位置、6 种地垫）：c = (n × 7919 + 101) mod CAP，从低位往高位拆 */
  assert.deepEqual(dialSizes({ kind: 'eatery' }), { flip: 2, big: 12, bigAt: 4, small: 8, smallAt: 4, mat: 6, wall: 6, floor: 5, shapes: 3072, cap: 552960 });
  assert.deepEqual(dialsOf({ kind: 'eatery' }, 0), { n: 0, c: 101, flip: true, big: 2, bigAt: 0, small: 1, smallAt: 0, mat: 0, wall: 0, floor: 0 });
  assert.deepEqual(dialsOf({ kind: 'eatery' }, 1), { n: 1, c: 8020, flip: false, big: 2, bigAt: 2, small: 3, smallAt: 2, mat: 2, wall: 0, floor: 0 });
  /* 500 号逐步拆：c = 3,959,601 mod 552,960 = 88,881 → 对调 1，余 44,440 → 大件 4，余 3,703 → 位置 3，余 925 → 小件 5，余 115 → 位置 3，余 28 → 地垫 4，余 4 → 墙色 4，余 0 → 地板色 0 */
  assert.deepEqual(dialsOf({ kind: 'eatery' }, 500), { n: 500, c: 88881, flip: true, big: 4, bigAt: 3, small: 5, smallAt: 3, mat: 4, wall: 4, floor: 0 });
  /* 编号不是规矩的整数：取整、取正；不是数的当 0 */
  assert.deepEqual(dialsOf({ kind: 'eatery' }, -3), dialsOf({ kind: 'eatery' }, 3)); assert.deepEqual(dialsOf({ kind: 'eatery' }, 2.9), dialsOf({ kind: 'eatery' }, 2)); assert.deepEqual(dialsOf({ kind: 'eatery' }, NaN), dialsOf({ kind: 'eatery' }, 0));
  let least = Infinity;
  for (const r of ROOM_REFS) {
    const nm = refKey(r), z = dialSizes(r), s = dressSpots(r), used = usedSerials(r);
    /* 档数就是“合适的几件 × 找到的位置（最多四个）”，不是另写的一张表 */
    assert.equal(z.flip, 2); assert.equal(z.big, bigPropsFor(r.kind).length); assert.equal(z.bigAt, Math.min(4, wallSpots(roomPlan(r, 0)).length)); assert.equal(z.small, smallPropsFor(r.kind).length); assert.equal(z.smallAt, s.floor.length); assert.equal(z.mat, s.mat ? 6 : 1); assert.equal(z.wall, 6); assert.equal(z.floor, 5);
    assert.equal(z.shapes, 2 * z.big * z.bigAt * z.small * z.smallAt, nm); assert.equal(z.cap, z.shapes * z.mat * 30, nm); least = Math.min(least, z.cap);
    assert.ok(z.cap >= 256, `${nm} 的 CAP 只有 ${z.cap}`); assert.equal(gcd(DIAL_PRIME, z.cap), 1, nm + '：7919 和 CAP 要互质'); assert.ok(z.cap >= used, `${nm} 用得到 ${used} 个编号，CAP 只有 ${z.cap}`);
    if (TOWER_REFS.includes(nm)) assert.ok(z.cap >= 12288, `${nm} 要撑起地图上的每个格子，CAP 只有 ${z.cap}`);
    if (nm === 'home') { assert.ok(z.shapes >= 256 + 400, `人家的形状数 ${z.shapes} 不够`); assert.ok(z.shapes >= SERIAL_BASE + HOME_MAX, '每一栋买下的小楼连形状都不一样'); }
    /* 用得到的每个编号：拨盘各在各的档数以内，拆出来的一组不重样；形状那五个拨盘要隔满 shapes 个编号才会重复 */
    const seen = new Set<string>(), last = new Map<string, number>();
    for (let n = 0; n < used; n++) {
      const d = dialsOf(r, n), key = dialKey(d), sk = shapeDial(d), prev = last.get(sk);
      if (d.c !== (n * 7919 + 101) % z.cap || d.n !== n) assert.fail(`${nm} 第 ${n} 号打散得不对`);
      if (d.big >= z.big || d.bigAt >= z.bigAt || d.small >= z.small || d.smallAt >= z.smallAt || d.mat >= z.mat || d.wall >= 6 || d.floor >= 5 || Math.min(d.big, d.bigAt, d.small, d.smallAt, d.mat, d.wall, d.floor) < 0) assert.fail(`${nm} 第 ${n} 号的拨盘出了档：${key}`);
      /* 从拨盘能算回 c：拆的顺序就是 对调、大件、大件放哪、小件、小件放哪、地垫、墙色、地板色 */
      const back = (d.flip ? 1 : 0) + 2 * (d.big + z.big * (d.bigAt + z.bigAt * (d.small + z.small * (d.smallAt + z.smallAt * (d.mat + z.mat * (d.wall + 6 * d.floor))))));
      if (back !== d.c) assert.fail(`${nm} 第 ${n} 号：从拨盘算不回 c`);
      if (seen.has(key)) assert.fail(`${nm} 第 ${n} 号和前面的编号拆出了同一组拨盘`); seen.add(key);
      if (prev !== undefined && n - prev < z.shapes) assert.fail(`${nm} 第 ${prev} 号和第 ${n} 号形状相同，相隔不到 ${z.shapes}`); last.set(sk, n);
    }
    assert.equal(seen.size, used);
  }
  assert.ok(least >= 3600, '最紧的一间屋子 CAP ' + least + '（规格估的最差情况是 3,600）');
  /* 数得出来的每一组（同一种摆法一起排号）：间数不超过形状数，所以它们连形状都两两不同；同一组里的屋子拨盘档数、空位都一样 */
  const groups = new Map<string, Building[]>(); for (const b of allBuildings()) groups.set(b.shape, [...(groups.get(b.shape) || []), b]);
  let biggest = 0;
  for (const [shape, list] of groups) {
    biggest = Math.max(biggest, list.length);
    /* 只此一栋的那一栋按门牌拿号（buildings.ts 的 soleSerial），也在 0–223 里，所以下面“用得到的每个编号”那几条照样管得到它 */
    assert.deepEqual(list.map((b) => b.n).sort((a, b) => a - b), list.length === 1 ? [soleSerial(list[0].at)] : list.map((_, i) => i), shape + ' 这一组的编号要是 0、1、2……（只此一栋的按门牌）'); assert.ok(list.every((b) => b.n < 224));
    for (const b of list) { const z = dialSizes(b.v); assert.ok(z.shapes >= list.length, `${b.ref} 这一组有 ${list.length} 间，形状只有 ${z.shapes} 种`); assert.deepEqual(z, dialSizes(list[0].v), `${b.ref} 和 ${list[0].ref} 是同一种摆法，拨盘档数要一样`); assert.deepEqual(dressSpots(b.v), dressSpots(list[0].v)); }
    assert.equal(new Set(list.map((b) => shapeDial(dialsOf(b.v, b.n)))).size, list.length, shape + ' 这一组里有两栋楼形状相同');
  }
  /* 2026-11-27, the sixty places (budget.ts): every place that can be entered opens a different scene, so every listed building is the only one of its layout (was: the biggest group, the transit stations, had 60+).
     Numbering inside a group of several (0, 1, 2…) is still checked above for whatever groups exist, and for every serial a room can get in the loop over ROOM_REFS. */
  assert.equal(biggest, 1, '最大的一组 ' + biggest + ' 间');
  /* 同一种摆法、只差颜色的屋子：档数和空位一样，所以一起排号才不会撞 */
  for (const [a, b] of [] as [string, string][]) { assert.equal(shapeKey(refOf(a)), shapeKey(refOf(b))); assert.deepEqual(dialSizes(refOf(a)), dialSizes(refOf(b))); assert.deepEqual(dressSpots(refOf(a)), dressSpots(refOf(b))); }
});

// ── 六、每个编号的图纸都不同 ──
/* 一份图纸写成一行行字（roomChecks.ts 的 planLines），每行算两路 32 位的散列，各自加起来：这个“和”不看行的顺序，而且可以一块一块地加——
   底子（换过色、对调过的）一块、大件一块、小件一块、地垫一块。两份图纸画出来一样，和就一样；所以和不一样，图纸一定不一样。 */
type Sum = [number, number, number];
const mix = (h: number): number => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
function sumOf(lines: string[]): Sum {
  let A = 0, B = 0;
  for (const s of lines) { let a = 0x811c9dc5, b = 0x9e3779b9; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(((b << 5) | (b >>> 27)) ^ c, 0x9e3779b1); } A = (A + mix(a)) >>> 0; B = (B + mix(b ^ s.length)) >>> 0; }
  return [A, B, lines.length];
}
const add = (...list: Sum[]): Sum => list.reduce((m, x): Sum => [(m[0] + x[0]) >>> 0, (m[1] + x[1]) >>> 0, m[2] + x[2]]);
const NONE: Sum = [0, 0, 0];
/** 只有这一件东西的那几行（去掉“屋子”那一行） */
const itemSum = (base: RoomPlan, it: Item, flip: boolean): Sum => { const bare: RoomPlan = { ...base, items: [it], stand: [], extras: [], movers: [] }; return sumOf(planLines(flip ? mirrorPlan(bare) : bare).filter((l) => !l.startsWith('room '))); };

test('每间屋子、每个用得到的编号（大约十九万个），装扮出来的图纸都不同', () => {
  const seen = new Set<string>(), first = new Map<string, RoomRef>(); let count = 0, tied = 0, rooms = 0;
  for (const r of ROOM_REFS) {
    const nm = refKey(r), fp = SEEDS.map((s) => fingerprint(roomPlan(r, s))), twin = first.get(fp.join('|'));
    /* 还没搭出来的屋子先长成默认的样子，和别的屋子一模一样（到达大厅、安检口搭好以前和行政服务大厅是同一间）：
       它们是同一种摆法、一起排号，同一个编号不会发给两栋楼，所以这里只算一次 */
    if (twin) { assert.equal(shapeKey(r), shapeKey(twin), `${nm} 和 ${refKey(twin)} 画出来一模一样，就得是同一种摆法、一起排号`); continue; }
    first.set(fp.join('|'), r); rooms++;
    const spots = dressSpots(r), bigs = bigPropsFor(r.kind), smalls = smallPropsFor(r.kind), base0 = roomPlan(r, 0), memo = new Map<string, Sum>();
    const once = (key: string, make: () => Sum): Sum => { let v = memo.get(key); if (!v) { v = make(); memo.set(key, v); } return v; };
    const compose = (n: number): Sum => {
      const d = dialsOf(r, n), cls = fp.indexOf(fp[n % 12]);
      const baseSum = once(`底:${cls}:${d.wall}:${d.floor}:${d.flip}`, () => { const b = roomPlan(r, cls), t = tintPlan(b, tint(b.wall, WALL_TINTS[d.wall], WALL_MIX), tint(b.floor, FLOOR_TINTS[d.floor], FLOOR_MIX)); return sumOf(planLines(d.flip ? mirrorPlan(t) : t)); });
      const bigSum = spots.wall.length ? once(`大:${d.big}:${d.bigAt}:${d.flip}`, () => itemSum(base0, place(bigs[d.big], spots.wall[d.bigAt]), d.flip)) : NONE;
      const smallSum = spots.floor.length ? once(`小:${d.small}:${d.smallAt}:${d.flip}`, () => itemSum(base0, place(smalls[d.small], spots.floor[d.smallAt]), d.flip)) : NONE;
      const mat = spots.mat, matSum = mat ? once(`垫:${d.mat}:${d.flip}`, () => itemSum(base0, place(DOOR_MATS[d.mat], mat), d.flip)) : NONE;
      return add(baseSum, bigSum, smallSum, matSum);
    };
    const used = usedSerials(r);
    for (let n = 0; n < used; n++) { const s = compose(n); seen.add(s.join('.')); count++; }
    /* 上面的和是一块一块拼的。抽一批编号把成品真的搭出来，整份图纸的和要对得上：拼法和装扮真正做的是同一回事 */
    for (let n = 0; n < used; n += n < 24 ? 1 : 211) { assert.deepEqual(sumOf(planLines(dressPlan(r, n))), compose(n), `${nm} 第 ${n} 号：一块一块拼出来的和成品对不上`); tied++; }
  }
  assert.equal(seen.size, count, `有 ${count - seen.size} 个编号装扮出来的图纸和别的重样了`);
  /* 每间屋子至少用得到 256 个编号，抽查的是头 24 个再加隔 211 抽的两个，所以每间至少对过 26 份成品 */
  assert.equal(count, rooms * 256 + TOWER_REFS.length * TOWER_CELLS + HOME_MAX); assert.ok(count >= 185000 && rooms >= 80 && tied >= rooms * 26, `${rooms} 间屋子、${count} 个（屋子，编号）、对过 ${tied} 份成品`);
});

// ── 七、全城数得出来的每一栋楼 ──
test('数得出来的每一栋楼搭成成品：整间图纸没有重复；去掉颜色，同一种摆法里仍然没有重复；每一间整间守规矩；同一栋楼每次是同一份', () => {
  const all = allBuildings(), full = new Map<string, string>(), plate = new Set<string>(), bare = new Map<string, string>(); let flips = 0;
  assert.ok(all.length >= 42, '名单里的楼 ' + all.length + ' 栋'); /* the sixty places: 42 of them have a room (was 396+ before sign-only and background buildings became scenery) */
  for (const b of all) {
    const d = dressOf(b.v), nm = `${b.at}(${b.ref}，第 ${b.n} 号）`;
    assert.equal(d.code, b.n, nm + ' 的编号'); assert.equal(serialOf(b.v), b.n); assert.equal(d.kind, b.v.kind); assert.equal(d.v, b.v.v || ''); if (d.flip) flips++;
    assert.equal(d.flip, dialsOf(b.v, b.n).flip && shapeTotal(b.v) !== 1, nm + '：只此一栋的屋子不左右对调，别的照拨盘'); assert.ok(d.note.length >= 10 && d.note.includes(', ') && !/[，、。]/.test(d.note), nm + ' 的那句话：' + d.note);
    /* ① 整间图纸（每个零件、每个位置、颜色）两两不同；加上名字牌上的两行字当然也不同 */
    const f = fingerprint(d), was = full.get(f); if (was) assert.fail(`${nm} 和 ${was} 的图纸一模一样`); full.set(f, nm); plate.add(`${f}|${b.v.title}|${addressOf(b.v)}`);
    /* ② 去掉颜色和字，同一种摆法里仍然两两不同（不同摆法的屋子本来就不一样） */
    const g = b.shape + '|' + fingerprint(d, { colours: false }), twin = bare.get(g); if (twin) assert.fail(`${nm} 和 ${twin} 去掉颜色以后一模一样`); bare.set(g, nm);
    /* ③ 成品整间过一遍严格检查 */
    assert.deepEqual(faults(d, { doorLeft: d.flip }), [], nm); assert.ok(partCount(d) <= 900, nm);
    const sg = Object.prototype.hasOwnProperty.call(BESPOKE, b.at) ? propById(BESPOKE[b.at].big) : undefined; /* 点了名的楼（roomBespoke.ts）带着它的招牌件再搭一次 */ assert.equal(dressPlan(b.v, b.n, sg).note, d.note); assert.equal(fingerprint(dressPlan(b.v, b.n, sg, shapeTotal(b.v) === 1)), f, nm + '：同一栋楼算两次要是同一份图纸');
    /* 点了名的地方（roomBespoke.ts）：屋里要有那件招牌件 */
    const named = Object.prototype.hasOwnProperty.call(BESPOKE, b.at) ? propById(BESPOKE[b.at].big) : undefined; if (named) assert.ok(d.items.some((it) => it.n === named.name), `${nm} 里没有它的${named.name}`);
  }
  assert.equal(full.size, all.length); assert.equal(plate.size, all.length); assert.equal(bare.size, all.length);
  /* the sixty places: when no layout is shared by two buildings (many = 0), nothing is mirrored at all */
  const many = all.filter((b) => shapeTotal(b.v) > 1).length; assert.ok(many ? flips > many * 0.3 && flips < many * 0.7 : flips === 0, `同一种摆法不止一栋的楼里，对调的大约一半：${flips} / ${many}`); /* 只此一栋的一栋都不对调 */
  for (const at of Object.keys(BESPOKE)) assert.ok(all.some((b) => b.at === at), '点名表里的门牌不在名单上：' + at);
});

// ── 八、装扮真的是照拨盘摆的 ──
test('装扮照拨盘来：对调、换色、哪件摆在哪，逐样对得上；摆设不跟着墙换色；出来的是新的一份，缓存着的底子不动', () => {
  for (const [name, n] of [['eatery', 0], ['eatery', 1], ['shop', 7], ['lobby', 2473], ['home', 556], ['metro', 64], ['nightmkt', 3], ['pier', 2], ['library', 5], ['bath', 9], ['factory', 12000]] as [string, number][]) {
    const r = refOf(name), base = roomPlan(r, n), before = JSON.stringify(base), d = dialsOf(r, n), z = dressSpots(r), plan = dressPlan(r, n), at = `${name} 第 ${n} 号`, sx = d.flip ? -1 : 1;
    assert.equal(JSON.stringify(roomPlan(r, n)), before, at + '：缓存着的底子被改了'); assert.equal(roomPlan(r, n), base); assert.notEqual(plan.items, base.items);
    assert.equal(plan.flip, d.flip); assert.equal(plan.code, n); assert.equal(plan.wall, tint(base.wall, WALL_TINTS[d.wall], 0.15)); assert.equal(plan.floor, tint(base.floor, FLOOR_TINTS[d.floor], 0.12));
    const big = bigPropsFor(r.kind)[d.big], small = smallPropsFor(r.kind)[d.small], more = plan.items.slice(base.items.length), want = [big.name, small.name, ...(z.mat ? [DOOR_MATS[d.mat].name] : [])];
    assert.deepEqual(more.map((it) => it.n), want, at + ' 多出来的东西'); assert.equal(plan.note, `${big.note}, ${small.note}`);
    const mid = (it: Item) => { const f = itemFoot(it); return [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2]; }, near = (it: Item, s: { x: number; z: number }, slack: number) => { const [x, zz] = mid(it); assert.ok(Math.abs(x - sx * s.x) <= slack && Math.abs(zz - s.z) <= slack, `${at}:${it.n} 没摆在 (${sx * s.x}, ${s.z})，在 (${x}, ${zz})`); };
    near(more[0], z.wall[d.bigAt], 0.36); near(more[1], z.floor[d.smallAt], 0.25); if (z.mat) near(more[2], z.mat, 0.01);
    /* 摆设用的是它自己的颜色：和没对调、没换色时摆出来的同一件，颜色一个不差 */
    assert.deepEqual(more[0].parts.map((x) => x.c), big.parts().map((x) => x.c)); assert.deepEqual(more[1].parts.map((x) => x.c), small.parts().map((x) => x.c));
    /* 原来的家具一件不少、顺序不变；门（有门的屋子）跟着翻到左墙 */
    assert.deepEqual(plan.items.slice(0, base.items.length).map((it) => it.n), base.items.map((it) => it.n));
    const door = plan.items.find((it) => it.n === 'door'); if (base.walls === 'all') { assert.ok(door, at + ' 的门'); assert.equal(Math.sign(mid(door)[0]), sx, at + '：门在哪面墙'); }
  }
  /* 同一间屋子挨着的两个编号，不是只差一样 */
  const a = dialsOf({ kind: 'eatery' }, 0), b = dialsOf({ kind: 'eatery' }, 1); assert.ok([a.flip !== b.flip, a.big !== b.big, a.bigAt !== b.bigAt, a.small !== b.small, a.smallAt !== b.smallAt, a.mat !== b.mat].filter((x) => x).length >= 3);
});

// ── 九、点了名的地方 ──
test('点了名的地方：大件换成招牌件，摆在同一个位置，其余拨盘照编号走；表里写错的当没写', () => {
  assert.equal(SIGN_PROPS.length, 14);
  for (const name of ['lobby', 'hall/station', 'hall']) for (const sign of SIGN_PROPS) for (const n of [0, 1, 6]) {
    const r = refOf(name), d = dialsOf(r, n), plain = dressPlan(r, n), plan = dressPlan(r, n, sign), big = bigPropsFor(r.kind)[d.big], small = smallPropsFor(r.kind)[d.small], at = `${name} 第 ${n} 号换成${sign.name}`;
    assert.ok(plan.items.some((it) => it.n === sign.name), at); assert.ok(!plan.items.slice(roomPlan(r, n).items.length).some((it) => it.n === big.name), at + '：原来的大件该让位');
    assert.equal(plan.note, `${sign.note}, ${small.note}`); assert.equal(plan.items.length, plain.items.length); assert.equal(plan.flip, plain.flip); assert.equal(plan.wall, plain.wall); assert.equal(plan.floor, plain.floor);
    assert.deepEqual(itemFoot(plan.items[plan.items.length - 2]), itemFoot(plain.items[plain.items.length - 2]), at + '：小件不动');
    assert.notEqual(fingerprint(plan, { colours: false }), fingerprint(plain, { colours: false })); assert.deepEqual(faults(plan, { doorLeft: plan.flip }), [], at);
  }
  /* 不是招牌件的东西传进来不算数（大件、小件、地垫不能冒充） */
  const r = refOf('lobby'), plain = fingerprint(dressPlan(r, 4));
  for (const id of ['fishtank', 'umbrella', 'mat_red']) { const p = propById(id); assert.ok(p); assert.equal(fingerprint(dressPlan(r, 4, p)), plain, id + ' 不是招牌件'); }
  /* 接进门牌：往表里临时写一行（用完删掉），这栋楼就换上招牌件；写的不是招牌件、编号不存在，都当没写 */
  /* the sixty places: no plain lobby is on the list any more; the trial row goes on the service hall (City Hall counter), one of the three kinds tried above */
  const b = allBuildings().find((x) => x.ref === 'hall' && !Object.prototype.hasOwnProperty.call(BESPOKE, x.at)); assert.ok(b, '名单里要有一间没点名的大厅');
  const before = dressOf(b.v), f0 = fingerprint(before);
  try {
    BESPOKE[b.at] = { big: 'sig_globe' }; const named = dressOf(b.v);
    assert.ok(named.items.some((it) => it.n === 'globe'), '点了名的大堂里要有地球仪'); assert.ok(named.note.startsWith(propById('sig_globe')!.note + ', '), named.note); assert.equal(named.code, before.code); assert.equal(named.flip, before.flip);
    assert.equal(roomLine(b.v), `${addressOf(b.v)} · ${named.note}`);
    BESPOKE[b.at] = { big: 'fishtank' }; assert.equal(fingerprint(dressOf(b.v)), f0, '表里写的不是招牌件：当没写');
    BESPOKE[b.at] = { big: '没有这一件' }; assert.equal(fingerprint(dressOf(b.v)), f0, '表里写的编号不存在：当没写');
  } finally { delete BESPOKE[b.at]; }
  assert.equal(fingerprint(dressOf(b.v)), f0);
});

// ── 十、那一行字 ──
test('副标题那一行：「地址 · 这家屋里多了什么」；上班进来的保持原样；地图上的楼写地块，买下的小楼写第几栋', () => {
  /* 小吃店第 0 号：拨盘是（对调，第 2 件大件，第 1 件小件）——饮水机和绿萝花架 */
  assert.equal(dressPlan({ kind: 'eatery' }, 0).note, 'a water cooler by the wall, pothos trailing from a plant stand'); assert.equal(dressPlan({ kind: 'eatery' }, 1).note, 'a water cooler by the wall, a teapot sitting on a little stool');
  assert.equal(dressPlan({ kind: 'eatery' }, 500).note, 'a tower air conditioner by the wall, a guitar on a stand'); /* 500 号：第 4 件大件、第 5 件小件 */
  const all = allBuildings();
  /* 街上的楼：地址是游戏里的排号 */
  /* the sixty places: sign-only buildings are scenery (not on the list); the example is the Market Food Hall door on St. Lawrence */
  const shop = all.find((b) => b.at === 'p.dongmen.snack.0'); assert.ok(shop, '圣劳伦斯市场上要有一个门');
  assert.equal(roomLine(shop.v), `${addressOf(shop.v)} · ${dressOf(shop.v).note}`); assert.match(roomLine(shop.v), /^St\. Lawrence Market · No\. \d+ · [^,·]{10,52}, [^,·]{10,52}$/);
  for (const b of all) { const line = roomLine(b.v); if (b.cat === 'work') continue; assert.equal(line, `${addressOf(b.v)} · ${dressOf(b.v).note}`, b.at); assert.ok(line.length <= 104, b.at + ' 的那一行太长：' + line); assert.ok(!/undefined|null|NaN/.test(line), line); }
  /* 上班进来的：那一行说的是来干什么，不换 */
  /* the sixty places: no job has a room of its own any more (workplaces.ts), so the list has no 'work' entries; the rule itself is pinned by the hand-made room on the next line */
  const work = all.filter((b) => b.cat === 'work'); assert.equal(work.length, 0);
  assert.equal(roomLine({ kind: 'office', v: 'trade', id: 'p:guomao:tradejobs:0:1', title: 'Harbour Castle', sub: 'Work · Export Sales Rep', from: 'street', place: 'tradejobs' }), 'Work · Export Sales Rep');
  /* 大地图上的楼：(-336, -1236) 落在第 41 列、第 17 行的格子，编号 256 + 17 × 128 + 41 = 2473 */
  const tower: Inside = { kind: 'office', id: 't:-336:-1236', title: 'Gulfstream Tech', sub: 'A company in the office tower · come take a look', from: 'map' };
  assert.equal(serialOf(tower), 2473); assert.equal(dressOf(tower).code, 2473); assert.equal(roomLine(tower), 'Lot 41-17 · a water cooler by the wall, a row of recycling bins');
  /* 买下的小楼：第 300 号小楼写「第 301 栋」，编号 256 + 300 */
  const mine = homeInside(300, true); assert.equal(dressOf(mine).code, 556); assert.equal(roomLine(mine), `Building 301 · ${dressPlan({ kind: 'home' }, 556).note}`); assert.match(roomLine(mine), /^Building 301 · [^,·]{10,52}, [^,·]{10,52}$/);
  /* 认不出来的 id（开发工具里随手编的）：照样有装扮，编号落在 224–255，地址那一截用原来的副标题；开发的时候提醒一声 */
  const odd: Inside = { kind: 'shop', id: 'x:随手编的', title: '试', sub: '随便看看', from: 'street' }, got = quiet(() => ({ d: dressOf(odd), line: roomLine(odd) }));
  assert.ok(got.out.d.code >= 224 && got.out.d.code <= 255, '编号 ' + got.out.d.code); assert.equal(got.out.line, `随便看看 · ${got.out.d.note}`); assert.ok(got.warned >= 1); assert.deepEqual(faults(got.out.d, { doorLeft: got.out.d.flip }), []);
});

// ── 十一、缓存和退路 ──
test('最近用过的 16 份留着，同一栋楼拿到的是同一份；出了错退回原装的图纸', () => {
  assert.equal(DRESS_KEEP, 16);
  const tower = (i: number): Inside => ({ kind: 'lobby', id: `t:${-1300 + i * 24}:-1600`, title: 'Apartment block', sub: '', from: 'map' });
  const a = dressOf(tower(0)); assert.equal(dressOf(tower(0)), a, '同一栋楼两次拿到的是同一份');
  for (let i = 1; i < 16; i++) dressOf(tower(i));
  assert.equal(dressOf(tower(0)), a, '刚好 16 份，都还留着'); /* 这一问把它挪到了“最近用过”的那一头 */
  for (let i = 16; i < 31; i++) dressOf(tower(i));
  assert.equal(dressOf(tower(0)), a, '又来了 15 份，它是最近用过的，还留着');
  for (let i = 31; i < 47; i++) dressOf(tower(i));
  const again = dressOf(tower(0)); assert.notEqual(again, a, '又来了 16 份别的，最久没用的那一份丢掉了'); assert.equal(JSON.stringify(again), JSON.stringify(a), '重搭出来的和原来一样');
  /* 出错的退路：第一次读 id 就出错的一栋楼。拿到的是原装的图纸（roomPlan 缓存着的那些家具，一件没加），不对调，没有那句话 */
  let reads = 0; const broken = { kind: 'shop', title: '试', sub: 'St. Lawrence Market', from: 'street', get id(): string { if (reads++ === 0) throw new Error('读不出来'); return 's:nowhere:1:1'; } } as Inside;
  const got = quiet(() => dressOf(broken)), raw = roomPlan({ kind: 'shop' }, hashKey('s:nowhere:1:1'));
  assert.equal(got.out.items, raw.items, '退回的是原装的图纸'); assert.equal(got.out.flip, false); assert.equal(got.out.code, -1); assert.equal(got.out.note, ''); assert.equal(got.out.wall, raw.wall); assert.equal(got.warned, 1, '开发的时候要说一声');
});
