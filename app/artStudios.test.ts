// 国画书法、油画批发、壁画墙绘三间屋子（rooms/artStudios.ts，spec-match.md 3.5 和 4.2 的 M20）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这三间自己的：规格里钉的家具和件数；挂轴上的墨和印都落在画心上、山水的山脚藏在水里；书法家站着写大字、学生坐着练米字格、店主坐着泡茶；
// 六个流水画架画的是同一幅向日葵，从左到右一架画到一步，墙上挂满的就是画完的那一幅，成品墙每排七幅一模一样；
// 壁画左半边上好了色、右半边只有轮廓和格子，脚手架架在交界上，画师站在平台上接着画，样稿桌上的小样是画完的样子。
// 原来这四栋楼进去都是同一间油画画室：画室的家具一件都不许留。最后两组等总装的人接上以后才跑（现在跳过）：屋子、街上的招牌、背景声真的指到这三间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { bldInside, refKey, shapeOf } from './buildings';
import { LAYOUTS } from './layouts';
import { P, bx, type Part, type Rm } from './roomKit';
import { faults, fingerprint, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BRUSHES_LOW, BRUSHES_TOP, CANVAS_WHITE, DECK, DESK_A, DESK_B, DRAFT, DRAFT_TOWERS, GRID, INK, LEAF, LINE_H, LINE_W, LINE_X, LINE_Z, MOUNTS, MURAL, MURAL_EDGE, MURAL_SKY, OCHRE, ORDERS, ORDER_COLS,
  OUTLINE, OUTLINE_TOWERS, PAINTED_TOWERS, PETAL, PIC_H, PIC_W, PRIMER, RACK_PIC, SCROLLS, SCROLL_Y, SEA, SEAL, SEAT_DZ, SEED, SIGN_RED, SKETCH, TABLE_BROWN, THIN, VASE, WALL_COLS, WALL_ROWS, XUAN,
  copyLine, inkStudio, muralStudio, paperOf } from './rooms/artStudios';
import { ROOM_REFS, roomOfSign, soundOf, type RoomRef } from './venues';
import { roomPlan, type Item, type RoomPlan, type Stand } from './venueRooms';

type Key = 'studio/ink' | 'studio/wholesale' | 'studio/mural';
const MINE: Record<Key, { v: string; make: () => Rm }> = { 'studio/ink': { v: 'ink', make: inkStudio }, 'studio/wholesale': { v: 'wholesale', make: copyLine }, 'studio/mural': { v: 'mural', make: muralStudio } };
const KEYS = Object.keys(MINE) as Key[];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'studio', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Key, RoomPlan>();
const planOf = (k: Key): RoomPlan => { let p = BUILT.get(k); if (!p) { p = planFrom(MINE[k].make(), MINE[k].v); BUILT.set(k, p); } return p; };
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
const guests = (p: RoomPlan) => everyone(p).filter((s) => !s.staff);
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
/** 一个零件在画面的哪个位置：立着的画看 x、y，正面朝 +z */
const inRect = (x: Part, cx: number, cy: number, w: number, h: number, e = 1e-6) => { const b = partBox(x); return b[0] >= cx - w / 2 - e && b[3] <= cx + w / 2 + e && b[1] >= cy - h / 2 - e && b[4] <= cy + h / 2 + e; };
/** 原来那间画室的家具：三间里一件都不许有 */
const STUDIO = ['easel', 'paint table', 'still-life stand', 'painting tube'];

test('三间都搭得出来，每次搭出来一模一样；大小、门、墙色、地色、灯照规格', () => {
  for (const k of KEYS) { const m = MINE[k]; assert.equal(fingerprint(planFrom(m.make(), m.v)), fingerprint(planOf(k)), k + ' 两次搭出来不一样'); assert.equal(m.make().own, true, k + '：自己把背景人排好了（own），不走 EXTRA'); }
  const a = planOf('studio/ink'), b = planOf('studio/wholesale'), c = planOf('studio/mural');
  assert.deepEqual([a.w, a.d, a.h, a.door, a.walls], [12, 8, 3.6, 2, 'all']); assert.deepEqual([b.w, b.d, b.h, b.door, b.walls], [15, 9, 4, 2.5, 'all']);
  assert.deepEqual([c.w, c.d, c.h, c.walls], [13, 8.4, 4.4, 'all']); assert.ok(near(c.door, 2.2), '壁画那间的门在 z = 2.2');
  assert.deepEqual([a.wall, a.floor], ['#efe8da', '#8c6e52'], '国画：宣纸色的墙、深色木地板'); assert.deepEqual([b.wall, b.floor], ['#f1ece2', '#a09a90'], '油画批发：白墙、水泥地'); assert.deepEqual([c.wall, c.floor], ['#e6e2da', '#9e9a94'], '壁画：浅灰的墙、水泥地');
  for (const k of KEYS) assert.equal(count(planOf(k), 'overhead light'), 1, k + ' 一盏普通顶灯');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件在限度里；规格写的“会动的”是无；门口 1 米里没有占地的东西', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.deepEqual(faults(p), [], k); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], k + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, k + ' 的大小');
    assert.ok(p.items.length >= 8, k + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${k} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.equal(p.movers.length, 0, k + '：规格写的会动的东西是“无”');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, k); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, k);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), k + ' 对调以后和原来一样');
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${k}:${it.n} 在门口 1 米里`); }
    for (const n of STUDIO) assert.equal(count(p, n), 0, k + ' 里不该有' + n);
  }
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有', () => {
  for (const k of KEYS) {
    const p = planOf(k);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, k + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, k + '：上班的两个位置排在最前面（照行当表“画师、画室店主”的顺序，夜里留第一位）');
    assert.ok(p.stand.length - 2 >= 4, k + ' 客人的位置'); assert.ok(p.extras.length >= 1, k + ' 背景人');
  }
});

test('国画 · 书法：六条挂轴（一幅山水夹在一对对联中间），墨和印都落在画心上；两张红木长案，书法家站着写大字、学生坐着练米字格；笔架十三支笔；店主坐着泡茶，对面坐着喝茶的客人；宫灯挂在长案上方', () => {
  const p = planOf('studio/ink'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['calligraphy table', 'std', 2], ['brush rack', 'std', 1], ['rice paper rack', 'std', 1], ['scroll jar', 'std', 1], ['tea table', 'std', 1], ['Potted plant', 'std', 1], ['hanging scroll wall', 'wall', 1], ['palace lantern', 'ceil', 2], ['Rug', 'flat', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `国画店的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'calligraphy table'), 2);
  /* 挂轴墙：每条一块裱边、一张画心（比裱边窄一圈、在裱边前面）、一根天杆一根地轴；画心上的墨、印都在画心的范围里、在宣纸前面；每条至少一方红印 */
  const wall = named(p, 'hanging scroll wall', 'wall')[0], B = -Z;
  for (const x of wall.parts) { const b = partBox(x); assert.ok(b[2] >= B - 1e-9 && b[5] <= B + 0.1, '挂轴贴着后墙、不比 10 厘米厚'); }
  SCROLLS.forEach(([x, w, h, kind, m]) => {
    const { pw, ph, py } = paperOf(w, h), here = wall.parts.filter((q) => Math.abs(q.p[0] - x) < w / 2);
    const mount = here.filter((q) => q.g === 'box' && q.c === MOUNTS[m] && q.s[0] === w), paper = here.filter((q) => q.g === 'box' && q.c === XUAN);
    assert.equal(mount.length, 1, `${kind} 的裱边`); assert.equal(paper.length, 1, `${kind} 的画心`); assert.ok(partBox(paper[0])[5] > partBox(mount[0])[5] + 0.01, '画心在裱边前面');
    assert.ok(near(partBox(mount[0])[2], B) && near(partBox(paper[0])[2], B), '裱边和画心都贴着墙');
    assert.ok(inRect(paper[0], x, SCROLL_Y, w - 0.1, h - 0.1), '画心比裱边窄一圈'); assert.equal(here.filter((q) => q.g === 'cyl' && !!q.rz).length, 2, '一根天杆、一根地轴');
    const ink = here.filter((q) => q !== mount[0] && q !== paper[0] && !(q.g === 'cyl' && q.rz && Math.abs(q.rz - P / 2) < 1e-9));
    assert.ok(ink.length >= 8, `${kind} 上只有 ${ink.length} 笔`);
    for (const q of ink) { assert.ok(inRect(q, x, py, pw, ph), `${kind}(x ${x}）上有一笔落到画心外面去了`); assert.ok(partBox(q)[5] > partBox(paper[0])[5] + 1e-6, '墨在宣纸前面'); }
    assert.ok(ink.some((q) => q.c === SEAL), `${kind} 没有盖印`);
    if (kind === 'hill') {
      /* 山水：山尖是转过的方块，山脚藏在前面那一道水里（水比山靠前、盖得住山脚） */
      const peaks = ink.filter((q) => q.g === 'box' && near(q.rz || 0, P / 4)), water = ink.filter((q) => q.g === 'box' && !q.rz && q.s[0] > 1);
      assert.equal(peaks.length, 2, '两座山'); assert.equal(water.length, 1, '一道水');
      const wb = partBox(water[0]); for (const pk of peaks) { const b = partBox(pk); assert.ok(b[1] >= wb[1] && b[1] <= wb[4] && wb[5] > b[5], '山脚藏在水后面'); }
    }
  });
  /* 中堂配对联：山水夹在两条对联中间，两条对联一样宽、一样的裱边 */
  const kinds = SCROLLS.map((s) => s[3]); assert.deepEqual(kinds.slice(0, 3), ['couplet', 'hill', 'couplet']); assert.deepEqual([SCROLLS[0][1], SCROLLS[0][4]], [SCROLLS[2][1], SCROLLS[2][4]]);
  /* 两张长案：后面那张（书法家的）纸上是大字、没有格子；前面那张（学生的）纸上是红色的米字格（五竖三横），字写在格子里；两张都有砚台 */
  const [da, db] = named(p, 'calligraphy table').sort((a, b) => itemFoot(a)[1] - itemFoot(b)[1]), fa = itemFoot(da), fb = itemFoot(db);
  assert.deepEqual(mid(fa).map((n) => +n.toFixed(2)), DESK_A, '书法家那张长案的位置'); assert.deepEqual([mid(fb)[0], fb[3] - 0.45].map((n) => +n.toFixed(2)), DESK_B, '学生那张长案的位置');
  assert.equal(da.parts.filter((q) => q.c === '#d84a3a').length, 0); assert.equal(db.parts.filter((q) => q.c === '#d84a3a').length, 8, '米字格五竖三横');
  assert.ok(da.parts.filter((q) => q.c === INK).length >= 16, '书法家的纸上写了八个大字'); assert.ok(db.parts.filter((q) => q.c === INK).length >= 10, '学生的纸上写了五个字');
  for (const d of [da, db]) { assert.equal(d.parts.filter((q) => q.c === '#2b2b2b').length, 1, '砚台'); assert.ok(d.parts.some((q) => q.c === XUAN && q.g === 'box'), '铺着宣纸'); }
  /* 书法家（画师，夜里留他）站在后面那张长案后面、面朝长案；一个客人站在长案对面看他写 */
  const [master, owner] = p.stand;
  assert.ok(!master.on && master.z < fa[1] && gap(master.x, master.z, fa) < 0.6 && facing(master, ...mid(fa), 10), '书法家站在长案后面写');
  assert.ok(guests(p).some((s) => s.z > fa[3] && gap(s.x, s.z, fa) < 0.6 && facing(s, ...mid(fa), 10)), '站在长案对面看写字的');
  /* 学生坐在前面那张长案后面的凳子上，面朝长案 */
  const student = guests(p).find((s) => s.a === 'Sitting' && gap(s.x, s.z, fb) === 0); assert.ok(student && student.on && facing(student, ...mid(fb), 10), '学生坐着练字');
  assert.deepEqual([student.x, student.z], [DESK_B[0], DESK_B[1] - 0.78]);
  /* 茶几：店主（画室店主）坐在左边的椅子上面朝茶几泡茶，对面椅子上坐着喝茶的客人，两人面对面 */
  const tea = named(p, 'tea table')[0], tf = itemFoot(tea), board = tea.parts.find((q) => q.g === 'box' && q.s[0] === 1.0 && q.s[2] === 0.6)!;
  assert.ok(owner.a === 'Sitting' && owner.on && gap(owner.x, owner.z, tf) === 0 && facing(owner, board.p[0], board.p[2], 10), '店主坐在茶几边');
  const drinker = guests(p).find((s) => s.a === 'Sitting' && gap(s.x, s.z, tf) === 0); assert.ok(drinker && facing(drinker, owner.x, owner.z, 5) && facing(owner, drinker.x, drinker.z, 5), '喝茶的客人和店主面对面');
  assert.ok(tea.parts.filter((q) => q.c === '#fafafa').length === 4 && tea.parts.some((q) => q.c === '#7a3b28'), '四只白杯、一把紫砂壶');
  /* 两个客人站在挂轴前面朝后墙看，一个拿手机拍 */
  const viewers = guests(p).filter((s) => s.z < -3 && facing(s, s.x, -Z, 5)); assert.ok(viewers.length >= 2 && viewers.some((s) => s.hold === 'phone'), '看挂轴的');
  /* 落地笔架：靠左墙，上梁七支、下梁六支，笔头朝下；有人在笔架前看笔 */
  const rack = named(p, 'brush rack')[0], rf = itemFoot(rack); assert.ok(rf[0] < -X + 0.35, '笔架靠左墙');
  assert.equal(rack.parts.filter((q) => q.g === 'sph').length, BRUSHES_TOP + BRUSHES_LOW, '十三个笔头');
  assert.ok(everyone(p).some((s) => gap(s.x, s.z, rf) < 0.8 && s.z > rf[1] && s.z < rf[3] && facing(s, rf[0], s.z, 5)), '看笔的');
  /* 宣纸架靠后墙，四层，每层两卷横躺的纸卷；画缸里斜插着六卷画 */
  const paperRack = named(p, 'rice paper rack')[0]; assert.ok(itemFoot(paperRack)[1] < -Z + 0.02, '宣纸架靠后墙'); assert.equal(paperRack.parts.filter((q) => q.g === 'cyl' && near(q.rz || 0, P / 2)).length, 8);
  assert.equal(named(p, 'scroll jar')[0].parts.filter((q) => q.g === 'cyl' && (!!q.rx || !!q.rz)).length, 6, '画缸里六卷画');
  /* 两盏宫灯正挂在两张长案上方，最低处 2.3 米以上 */
  for (const [lt, [x, z]] of named(p, 'palace lantern', 'ceil').map((it, i): [Item, [number, number]] => [it, [DESK_A, DESK_B][i]])) { assert.ok(lt.parts.every((q) => near(q.p[0], x) && near(q.p[2], z))); assert.ok(Math.min(...lt.parts.map((q) => partBox(q)[1])) >= 2.3); }
});

/** 一个流水画架画到了哪儿：画布前面那几层颜色（排好序） */
function stageColours(it: Item): string[] {
  const canvas = it.parts.find((q) => q.g === 'box' && q.c === CANVAS_WHITE && q.s[0] === LINE_W && q.s[1] === LINE_H)!, front = partBox(canvas)[5];
  return [...new Set(it.parts.filter((q) => partBox(q)[5] > front + 1e-6 && inRect(q, canvas.p[0], canvas.p[1], LINE_W, LINE_H)).map((q) => q.c))].sort();
}
test('油画批发 · 外贸订单：六个流水画架画同一幅向日葵，从左到右一架画到一步，六个画工背对镜头坐成一排；成品墙三排、每排七幅一模一样，中排就是画工画的那一幅；订单板、晾画架、打卷台；老板拿着单子在画工背后来回走', () => {
  const p = planOf('studio/wholesale'), X = p.w / 2, Z = p.d / 2;
  for (const [n, layer, min] of [['production easel', 'std', 6], ['painting drying rack', 'std', 2], ['roll-up table', 'std', 1], ['bench', 'std', 1], ['finished works wall', 'wall', 1], ['work order board', 'wall', 1], ['old canvas', 'flat', 1], ['fluorescent light', 'ceil', 2]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `油画批发的${n}(${layer}）不到 ${min} 件`);
  /* 六个画架：同样大小的画布排成一排（同一个 z、照 LINE_X 从左到右），画布朝镜头 */
  const easels = named(p, 'production easel').map((it) => ({ it, c: it.parts.find((q) => q.g === 'box' && q.c === CANVAS_WHITE && q.s[0] === LINE_W && q.s[1] === LINE_H)! })).sort((a, b) => a.c.p[0] - b.c.p[0]);
  assert.equal(easels.length, 6); assert.deepEqual(easels.map((e) => e.c.p[0]), LINE_X); assert.equal(new Set(easels.map((e) => e.c.p[2])).size, 1, '排成一排');
  /* 一架一步：起稿 → 铺底色 → 花瓶、茎、叶 → 花瓣 → 花心 → 落款 */
  const want = [[SKETCH, CANVAS_WHITE], [OCHRE, TABLE_BROWN, SKETCH], [OCHRE, TABLE_BROWN, VASE, LEAF, SKETCH], [OCHRE, TABLE_BROWN, VASE, LEAF, PETAL], [OCHRE, TABLE_BROWN, VASE, LEAF, PETAL, SEED],
    [OCHRE, TABLE_BROWN, VASE, LEAF, PETAL, SEED, SIGN_RED]].map((l) => [...l].sort());
  easels.forEach((e, k) => assert.deepEqual(stageColours(e.it), want[k], `第 ${k + 1} 个画架该画到第 ${k} 步`));
  /* 六个画工：每个画架前的圆凳上坐一个，面朝自己的画；第一个是上班的画师（夜里留他赶货），另外五个是背景人 */
  easels.forEach((e, k) => { const s = everyone(p).find((q) => near(q.x, LINE_X[k]) && near(q.z, LINE_Z + SEAT_DZ));
    assert.ok(s && s.a === 'Sitting' && s.on && facing(s, e.c.p[0], e.c.p[2], 5), `第 ${k + 1} 个画架前没有面朝画坐着的画工`); if (k === 0) assert.equal(s, p.stand[0], '第一个画工就是上班的画师'); });
  /* 成品墙：二十一幅，三排；同一排七幅一模一样（颜色、位置、大小都一样，只是挪了地方），三排三种画 */
  const wall = named(p, 'finished works wall', 'wall')[0], frames = wall.parts.filter((q) => q.g === 'box' && q.s[2] === 0.04); assert.equal(frames.length, WALL_ROWS.length * WALL_COLS, '二十一个画框');
  const fw = PIC_W + 0.14, fh = PIC_H + 0.14, r3 = (n: number) => Math.round(n * 1000) / 1000;
  const sigOf = (f: Part) => wall.parts.filter((q) => q !== f && Math.abs(q.p[0] - f.p[0]) < fw / 2 && Math.abs(q.p[1] - f.p[1]) < fh / 2).map((q) => [q.g, q.c, r3(q.p[0] - f.p[0]), r3(q.p[1] - f.p[1]), q.s.map(r3), r3(q.rz || 0)].join('|')).sort().join(';');
  const rowSigs = WALL_ROWS.map(([, y]) => { const row = frames.filter((f) => near(f.p[1], y)); assert.equal(row.length, WALL_COLS); const sigs = row.map(sigOf); assert.equal(new Set(sigs).size, 1, `高 ${y} 那一排七幅不一样`); return sigs[0]; });
  assert.equal(new Set(rowSigs).size, 3, '三排是三种画'); for (const f of frames) assert.ok(near(partBox(f)[2], -Z, 1e-9), '画框贴着后墙');
  /* 中排挂的就是画工画的那一幅：颜色和画完的那一架一样 */
  const sunRow = frames.filter((f) => near(f.p[1], WALL_ROWS[1][1]))[0], sunCols = [...new Set(wall.parts.filter((q) => q !== sunRow && q.c !== CANVAS_WHITE && Math.abs(q.p[0] - sunRow.p[0]) < fw / 2 && Math.abs(q.p[1] - sunRow.p[1]) < fh / 2).map((q) => q.c))].sort();
  assert.equal(WALL_ROWS[1][0], 'sun'); assert.deepEqual(sunCols, want[5]);
  /* 订单板：九张订单（四种纸色）、九个红图钉，贴在后墙右边；有人在订单板前看单子 */
  const board = named(p, 'work order board', 'wall')[0]; assert.equal(board.parts.filter((q) => q.g === 'box' && q.s[0] === 0.38 && ORDER_COLS.includes(q.c)).length, ORDERS); assert.equal(board.parts.filter((q) => q.g === 'cyl' && q.c === '#e53935').length, ORDERS);
  const bb = board.parts.map(partBox), bx0 = Math.min(...bb.map((b) => b[0])), bx1 = Math.max(...bb.map((b) => b[3])); assert.ok(bx0 > 0, '订单板在后墙右边');
  assert.ok(guests(p).some((s) => s.x > bx0 && s.x < bx1 && s.z < -Z + 1 && facing(s, s.x, -Z, 5)), '看订单板的');
  /* 晾画架：两个都靠左墙、画朝屋里（画上的颜色在画布的右边，也就是朝 +x）；各夹着四幅，一个晾的是向日葵、一个是湖景 */
  const racks = named(p, 'painting drying rack').sort((a, b) => itemFoot(a)[1] - itemFoot(b)[1]);
  for (const rk of racks) {
    const f = itemFoot(rk), canv = rk.parts.filter((q) => q.c === CANVAS_WHITE && q.s[0] === RACK_PIC[0] && q.s[1] === RACK_PIC[1]); assert.ok(f[0] < -X + 0.02, '晾画架靠左墙'); assert.equal(canv.length, 4, '一个晾画架夹四幅');
    for (const c of canv) { const cb = partBox(c); assert.ok(rk.parts.some((q) => q.c !== CANVAS_WHITE && partBox(q)[3] > cb[3] + 1e-6 && partBox(q)[1] > cb[1] && partBox(q)[4] < cb[4] && partBox(q)[2] > cb[2] - 1e-6 && partBox(q)[5] < cb[5] + 1e-6), '画朝屋里'); }
  }
  assert.ok(racks[0].parts.some((q) => q.c === PETAL) && !racks[0].parts.some((q) => q.c === SEA), '前一个晾的是向日葵'); assert.ok(racks[1].parts.some((q) => q.c === SEA) && !racks[1].parts.some((q) => q.c === PETAL), '后一个晾的是湖景');
  /* 外商拿着手机，站在晾画架前面朝它拍样 */
  assert.ok(guests(p).some((s) => s.hold === 'phone' && racks.some((rk) => gap(s.x, s.z, itemFoot(rk)) < 0.8 && facing(s, ...mid(itemFoot(rk)), 10))), '拍样的外商');
  /* 打卷台：一摞五张拆下来的画布（一张比一张高，最上面那张是平放着的向日葵），一幅正卷着的湖景、卷好的一截搁在后沿，三根装好画的纸筒；店员站在台前卷，一个客人在台前等 */
  const roll = named(p, 'roll-up table')[0], rf = itemFoot(roll), stack = roll.parts.filter((q) => q.g === 'box' && q.s[1] === 0.008);
  assert.equal(stack.length, 5); const tops = stack.map((q) => partBox(q)[4]); for (let k = 1; k < 5; k++) assert.ok(tops[k] > tops[k - 1], '一摞画布一张压一张');
  assert.ok(roll.parts.some((q) => q.g === 'cyl' && q.c === PETAL && !q.rx && !q.rz && partBox(q)[1] > Math.max(...tops)), '最上面那张是向日葵');
  assert.ok(roll.parts.some((q) => q.c === SEA && q.s[1] === THIN), '正卷的湖景'); assert.ok(roll.parts.some((q) => q.g === 'cyl' && q.c === '#e8dcc4' && near(q.rz || 0, P / 2)), '卷好的一截');
  assert.equal(roll.parts.filter((q) => q.g === 'cyl' && q.s[1] === 0.8 && near(q.rx || 0, P / 2)).length, 3, '三根纸筒');
  const atDesk = (s: Stand) => s.x > rf[0] && s.x < rf[2] && gap(s.x, s.z, rf) < 0.7 && facing(s, s.x, rf[1], 5);
  assert.ok(p.extras.some(atDesk), '卷画的店员'); assert.ok(p.stand.some((s) => !s.staff && atDesk(s)), '等货的客人');
  /* 老板（画室店主）拿着单子沿着画工背后（镜头这一边）来回走六米以上，走到头面朝画工 */
  const boss = p.stand[1]; assert.ok(boss.walk && !boss.on && boss.a !== 'Sitting', '老板在走');
  assert.ok(Math.hypot(boss.walk[0] - boss.x, boss.walk[1] - boss.z) >= 6 && near(boss.z, boss.walk[1]) && boss.z > LINE_Z + SEAT_DZ + 0.5 && boss.z < 0, '沿着画工背后走'); assert.equal(boss.walk[2], P, '走到头面朝画工');
  /* 长凳上坐着一个等货的；还有一个站在画工后面看他们画的 */
  const bench = footOfName(p, 'bench'); assert.ok(guests(p).some((s) => s.a === 'Sitting' && gap(s.x, s.z, bench) < 0.3), '长凳上坐着等货的');
  assert.ok(guests(p).some((s) => s.z > LINE_Z + SEAT_DZ && s.z < 1 && !s.walk && facing(s, s.x, LINE_Z, 5)), '看画工画画的');
});

test('壁画 · 墙绘：后墙的壁画左半边上好了色、右半边只有轮廓和格子；脚手架架在交界上，画师站在平台上面朝墙接着画；样稿桌上的小样是画完的样子；助手坐着调漆、投影仪和工作灯都对着墙', () => {
  const p = planOf('studio/mural'), Z = p.d / 2, [x0, x1, y0, y1] = MURAL, e = MURAL_EDGE;
  for (const [n, layer, min] of [['scaffold', 'std', 1], ['paint can pile', 'std', 1], ['sketch table', 'std', 1], ['ladder', 'std', 1], ['projector', 'std', 1], ['plastic stool', 'std', 1], ['work light', 'std', 1], ['supply rack', 'std', 1], ['mural in progress', 'wall', 1], ['drop cloth', 'flat', 1]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `壁画店的${n}(${layer}）不到 ${min} 件`);
  /* 壁画：打了白底的一整块墙，所有的颜色都在白底的范围里、在白底前面 */
  const mural = named(p, 'mural in progress', 'wall')[0], primer = mural.parts.filter((q) => q.c === PRIMER); assert.equal(primer.length, 1, '一块白底');
  const pb = partBox(primer[0]); assert.ok(pb[0] <= x0 && pb[3] >= x1 && pb[1] <= y0 && pb[4] >= y1 && near(pb[2], -Z, 1e-9), '白底盖住整幅壁画、贴着后墙');
  const paint = mural.parts.filter((q) => q !== primer[0]); for (const q of paint) { const b = partBox(q); assert.ok(b[0] >= pb[0] - 1e-9 && b[3] <= pb[3] + 1e-9 && b[1] >= pb[1] - 1e-9 && b[4] <= pb[4] + 1e-9 && b[5] > pb[5], '画出了白底'); }
  /* 交界线右边一米以外只有炭笔的轮廓和放大格子；左边画好的那一半一笔轮廓、格子都没有，颜色至少十种 */
  const right = paint.filter((q) => partBox(q)[0] > e + 1.0 + 1e-6), left = paint.filter((q) => partBox(q)[3] <= e + 1e-6);
  assert.deepEqual([...new Set(right.map((q) => q.c))].sort(), [GRID, OUTLINE].sort(), '右半边只有轮廓和格子'); assert.ok(right.filter((q) => q.c === OUTLINE).length >= 12, '四栋楼的轮廓、船和浪');
  assert.equal(paint.filter((q) => q.c === GRID).length, 14, '放大格子八竖六横'); for (const q of paint.filter((x) => x.c === GRID)) assert.ok(partBox(q)[0] >= e - 1e-6, '格子只在没画的那半边');
  assert.ok(!left.some((q) => q.c === GRID || q.c === OUTLINE), '左半边已经上好了色'); assert.ok(new Set(left.map((q) => q.c)).size >= 10, '左半边颜色不够');
  /* 天空已经往右刷出去一截（画师正在刷的地方），不到一米 */
  assert.ok(paint.some((q) => q.c === MURAL_SKY && near(partBox(q)[0], e) && partBox(q)[3] <= e + 1.0 + 1e-6), '交界那儿刷出去的一截天');
  /* 左边四栋楼上好了色、顶在规格写的高度；右边四栋只有轮廓（楼顶一道横线） */
  for (const [x, w, t] of PAINTED_TOWERS) assert.ok(left.some((q) => near(q.p[0], x) && near(q.s[0], w) && near(partBox(q)[4], t)), `画好的楼 ${x}`);
  for (const [x, w, t] of OUTLINE_TOWERS) assert.ok(right.some((q) => q.c === OUTLINE && near(q.p[0], x) && near(q.s[0], w) && near(q.p[1], t)), `只有轮廓的楼 ${x}`);
  /* 脚手架：靠着后墙、跨在交界线上；两块跳板的面在 DECK 高；画师（上班的，夜里留他）站在平台上、离交界不到 0.3 米、面朝墙；头顶不碰天花 */
  const sc = named(p, 'scaffold')[0], sf = itemFoot(sc), deck = sc.parts.filter((q) => q.g === 'box' && q.s[1] === 0.05 && q.s[0] === 2.6);
  assert.ok(sf[0] < e && sf[2] > e && sf[1] < -Z + 0.1, '脚手架靠着后墙、跨在交界线上'); assert.equal(deck.length, 2); for (const q of deck) assert.ok(near(partBox(q)[4], DECK), '跳板的面');
  const painter = p.stand[0]; assert.ok(painter.staff && painter.on && painter.y === DECK && gap(painter.x, painter.z, sf) === 0, '画师站在脚手架的平台上');
  assert.ok(Math.abs(painter.x - e) <= 0.3 && facing(painter, painter.x, -Z, 5) && DECK + 1.8 < p.h, '画师面朝墙画交界那一块');
  /* 老板（画室店主）站在样稿桌后面面朝它，客户站在桌前面朝它看小样 */
  const df = footOfName(p, 'sketch table'), boss = p.stand[1];
  assert.ok(boss.staff && boss.z < df[1] && gap(boss.x, boss.z, df) < 0.5 && facing(boss, ...mid(df), 10), '老板在样稿桌后面'); assert.ok(guests(p).some((s) => s.z > df[3] && gap(s.x, s.z, df) < 0.6 && facing(s, ...mid(df), 10)), '看小样的客户');
  /* 小样：天、绿地、海，八栋楼都上好了色（墙上画好的四栋加只有轮廓的四栋） */
  const draft = named(p, 'sketch table')[0].parts.filter((q) => q.g === 'box' && q.s[1] === THIN);
  for (const c of [MURAL_SKY, '#9ccc65', '#2f7fb8']) assert.ok(draft.some((q) => q.c === c), '小样上的 ' + c);
  assert.equal(draft.filter((q) => near(q.s[0], 0.045 * DRAFT[0])).length, PAINTED_TOWERS.length + OUTLINE_TOWERS.length); assert.equal(DRAFT_TOWERS.length, PAINTED_TOWERS.length + OUTLINE_TOWERS.length);
  /* 助手坐在红凳上，面朝油漆桶堆调漆；前排两只桶开着盖 */
  const stoolF = footOfName(p, 'plastic stool'), pile = named(p, 'paint can pile')[0], pf = itemFoot(pile);
  assert.ok(guests(p).some((s) => s.a === 'Sitting' && gap(s.x, s.z, stoolF) === 0 && facing(s, ...mid(pf), 10)), '坐着调漆的助手'); assert.equal(pile.parts.filter((q) => q.g === 'cyl' && q.s[1] === 0.32).length, 6, '堆着六只桶');
  /* 一个人站着仰头看画师，一个人在画好的那半边前拿手机拍 */
  assert.ok(guests(p).some((s) => !s.walk && facing(s, painter.x, painter.z, 25)), '看画师画的'); assert.ok(guests(p).some((s) => s.hold === 'phone' && s.x < e && facing(s, s.x, -Z, 5)), '拍壁画的');
  /* 投影仪在没画的那半边前面，亮着的镜头朝墙；工作灯两盏亮面也朝墙 */
  const pj = named(p, 'projector')[0], lens = pj.parts.find((q) => q.glow)!, head = pj.parts.find((q) => q.g === 'box' && q.s[0] === 0.3)!;
  assert.ok(mid(itemFoot(pj))[0] > e && partBox(lens)[2] < partBox(head)[2], '投影仪对着没画的那半边');
  const wl = named(p, 'work light')[0], glows = wl.parts.filter((q) => q.glow), heads = wl.parts.filter((q) => q.c === '#f2c200'); assert.equal(glows.length, 2);
  for (const g of glows) assert.ok(heads.some((h) => partBox(g)[2] < partBox(h)[2]), '工作灯的亮面朝墙');
  /* 人字梯三级踏板；一个工人抱着漆桶走五米以上 */
  assert.equal(named(p, 'ladder')[0].parts.filter((q) => q.g === 'box' && !q.rx && q.s[0] === 0.44).length, 3); assert.ok(p.extras.some((s) => s.walk && s.hold === 'box' && Math.hypot(s.walk[0] - s.x, s.walk[1] - s.z) >= 5), '抱着漆桶走的工人');
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，三间之间也不一样；摆法也不同；和原来那间画室一样家具都不共用', () => {
  const sigs = KEYS.map((k) => stdSig(planOf(k))), shapes = KEYS.map((k) => shapeOf(planOf(k)));
  assert.equal(new Set(sigs).size, 3); assert.equal(new Set(shapes).size, 3);
  for (const r of ROOM_REFS) { if ((KEYS as string[]).includes(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和 M20 的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和 M20 的一间一样`); }
  const was = (r: RoomRef) => new Set(roomPlan(r, 0).items.filter((it) => it.layer === 'std').map((it) => it.n));
  for (const k of KEYS) { const studio = was({ kind: 'studio' }); assert.deepEqual(stdNames(planOf(k)).filter((n) => studio.has(n)), [], k + ' 和原来那间画室还有一样的家具'); }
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
  /* 国画店的竹子排得上“浇点水”；油画批发的长凳、壁画店的红凳排得上“坐一会儿”，而且真的坐得上去 */
  assert.ok(spotsOf(planOf('studio/ink')).some((s) => s.thing.n === 'Potted plant' && s.thing.label === 'Water it'), '国画店的竹子排不上“浇点水”');
  assert.ok(spotsOf(planOf('studio/wholesale')).some((s) => s.thing.n === 'bench' && s.thing.label === 'Sit a while' && !!s.seat), '油画批发的长凳排不上“坐一会儿”');
  assert.ok(spotsOf(planOf('studio/mural')).some((s) => s.thing.n === 'plastic stool' && s.thing.label === 'Sit a while' && !!s.seat), '壁画店的红凳排不上“坐一会儿”');
});

/* 接上以后才跑：ROOM_REFS 里有了这三间（总装的人改完 venues.ts 的招牌规则、venueRooms.ts 的分派） */
const wired = KEYS.every((k) => ROOM_REFS.some((r) => refKey(r) === k));
const indexOf = (d: keyof typeof LAYOUTS, sign: string) => { const i = LAYOUTS[d]().blds.findIndex((b) => b.sign === sign); assert.ok(i >= 0, `${d} 街上没有「${sign}"`); return i; };
const SIGNS: [string, Key][] = [['Drawing · Calligraphy Classes', 'studio/ink'], ['Decor Art · Prints', 'studio/wholesale'], ['Murals · Wall Art', 'studio/mural']];
test('接上以后：roomPlan 搭出来的就是这三间；吉尔德那四栋只挂招牌的楼进去各是各的；全城只有这四栋进这三间，吉尔德别的画画的招牌不受影响', { skip: !wired }, () => {
  for (const k of KEYS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'studio', v: MINE[k].v }, seed)), fingerprint(planOf(k)), `roomPlan(${k}, ${seed}) 不是这一间`);
  for (const [sign, k] of SIGNS) {
    assert.equal(refKey(roomOfSign(sign, 10)), k, sign);
    const v = bldInside('dafen', indexOf('dafen', sign)); assert.ok(v, sign); assert.deepEqual([refKey(v), v.title], [k, sign], sign + ' 那栋楼');
  }
  const hits: string[] = [];
  for (const [d, make] of Object.entries(LAYOUTS)) for (const b of make().blds) if (b.sign && !b.place && (KEYS as string[]).includes(refKey(roomOfSign(b.sign, b.h)))) hits.push(`${d}:${b.sign}`);
  assert.deepEqual(hits.sort(), SIGNS.map(([s]) => 'dafen:' + s).sort());
  for (const sign of ['Sketching Base', 'Custom Portraits', 'Famous Painting Copies', 'Abstract Painting Studio', 'Art Supplies · Paints', 'Frames Wholesale', 'Art Shipping · Packing', 'Coffee · Art Cafe', 'Original Art Gallery']) assert.ok(!(KEYS as string[]).includes(refKey(roomOfSign(sign, 10))), sign + ' 不该进这三间');
});
test('接上以后：三间都是画室那种安静', { skip: !wired }, () => {
  for (const k of KEYS) assert.equal(soundOf('studio', MINE[k].v), 'quiet', k);
});
