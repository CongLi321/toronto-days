// 六种小吃档（rooms/streetSnacks.ts，spec-match.md 3.5 和 4.2 的 M16）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位和地垫、玩家的站位），
// 再加这六间自己的：共同的底子（餐牌、长灶台）、规格里钉的灶具和件数、各家的人在干什么（排队的、端杯站着吃的、抡木槌的、按模具的、窗口等的），
// 六间两两的占地家具名字和摆法都不一样，也不是原来那间坐着吃的快餐店。
// 最后两组等总装的人接上以后才跑（现在跳过）：屋子、招牌、场所、背景声真的指到这六间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { bldInside, refKey, shapeOf } from './buildings';
import { roomOfDoor } from './doorRoom';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { P, bx, type Rm, type Stand } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { DOOR_MATS, PROP_LIMIT, SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { BALLS, BUBBLES, FOOD, OFFAL_SKEWERS, SHELL, SNACK_KINDS, STEAMER_LAYERS, aiciStall, breakfastStall, cibaStall, fishballStall, offalStall, waffleStall, type Snack } from './rooms/streetSnacks';
import { ROOM_REFS, roomOfPlace, roomOfSign, soundOf } from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

const MINE: Record<Snack, () => Rm> = { breakfast: breakfastStall, offal: offalStall, ciba: cibaStall, fishball: fishballStall, aici: aiciStall, waffle: waffleStall };
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'eatery', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<Snack, RoomPlan>();
const planOf = (v: Snack): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v](), v); BUILT.set(v, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const named = (p: RoomPlan, n: string) => p.items.filter((it) => it.n === n && it.layer === 'std');
const one = (p: RoomPlan, n: string): Item => { const it = named(p, n)[0]; assert.ok(it, `eatery/${p.v} 里没有${n}`); return it; };
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const mid = (f: Foot4): [number, number] => [(f[0] + f[2]) / 2, (f[1] + f[3]) / 2];
const rectGap = (a: Foot4, b: Foot4) => Math.hypot(Math.max(b[0] - a[2], 0, a[0] - b[2]), Math.max(b[1] - a[3], 0, a[1] - b[3]));
const everyone = (p: RoomPlan): Stand[] => [...p.stand, ...p.extras];
const seated = (p: RoomPlan) => everyone(p).filter((s) => s.a === 'Sitting' && s.on);
const standing = (p: RoomPlan) => everyone(p).filter((s) => s.a !== 'Sitting' && !s.on);
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };
const colourParts = (it: Item, c: string) => it.parts.filter((x) => x.c === c);

test('六间都搭得出来，每次搭出来一模一样；10 × 7 × 3.4 的窄铺，门在右墙，自己排背景人；共同的底子：后墙一块餐牌、墙根一条长灶台', () => {
  for (const v of SNACK_KINDS) {
    const p = planOf(v), s = SHELL[v];
    assert.equal(fingerprint(planFrom(MINE[v](), v)), fingerprint(p), v + ' 两次搭出来不一样'); assert.equal(MINE[v]().own, true, v + '：自己把背景人排好了（own），不走 EXTRA');
    assert.deepEqual([p.kind, p.w, p.d, p.h, p.walls, p.wall, p.floor], ['eatery', 10, 7, 3.4, 'all', s.wall, s.floor], v);
    assert.ok(Math.abs(p.door - 1.5) < 1e-9, v + ' 的门在右墙 d/2 − 2'); assert.equal(count(p, 'door', 'wall'), 1); assert.equal(count(p, 'overhead light', 'ceil'), 1, v + ' 留着普通顶灯');
    /* 餐牌：后墙上一块深色底板，四条发亮的色条（不写字） */
    assert.equal(count(p, 'menu sign', 'wall'), 1, v + ' 的餐牌'); const strips = p.items.filter((it) => it.n === 'menu sign lettering' && it.layer === 'wall');
    assert.equal(strips.length, 4, v + ' 的餐牌色条'); for (const it of strips) assert.ok(it.parts.every((x) => x.glow), v + ' 的餐牌色条要发亮');
    /* 长灶台：贴着后墙、2.8 米以上长，台面上摆着这一家自己的锅和东西 */
    const st = named(p, 'stove counter'); assert.equal(st.length, 1, v + ' 的灶台'); const f = itemFoot(st[0]);
    assert.ok(f[1] < -p.d / 2 + 0.05, v + ' 的灶台没贴着后墙'); assert.ok(f[2] - f[0] >= 2.8, v + ' 的灶台不够长'); assert.ok(st[0].parts.length >= 6, v + ' 的灶台上什么都没有');
  }
  /* 六间的墙色、地色、灶台上摆的东西各不相同 */
  assert.equal(new Set(SNACK_KINDS.map((v) => planOf(v).wall)).size, 6); assert.equal(new Set(SNACK_KINDS.map((v) => planOf(v).floor)).size, 6);
  assert.equal(new Set(SNACK_KINDS.map((v) => JSON.stringify(named(planOf(v), 'stove counter')[0].parts.slice(3)))).size, 6, '六家灶台上摆的东西有一样的');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const v of SNACK_KINDS) {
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
  }
  /* 会动的：只有糍粑的木槌、鱼丸的木槌（规格里别的四家没有会动的） */
  assert.deepEqual(SNACK_KINDS.map((v) => planOf(v).movers.length), [0, 0, 1, 1, 0, 0]);
});

test('人：上班的正好两个、排在最前面（店老板、服务员），都站在自己的灶具后面面朝街；客人至少四个，有背景人、有走动的', () => {
  for (const v of SNACK_KINDS) {
    const p = planOf(v), nm = 'eatery/' + v;
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面（行当表是店老板、服务员）');
    for (const s of p.stand.slice(0, 2)) assert.ok((s.ry || 0) === 0 && s.a !== 'Sitting', nm + ' 上班的要站着、面朝街（镜头这一边）');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 1, nm + ' 背景人');
    assert.ok(everyone(p).some((s) => s.walk && !s.staff), nm + ' 要有拿着东西走动的');
  }
});

test('早餐：门里一口大油锅炸着油条、旁边沥油架上躺着炸好的，老板在锅后面；两只豆浆桶靠后墙并排；取餐台前排着四个拎袋子的上班族；三张折叠桌', () => {
  const p = planOf('breakfast');
  for (const [n, min] of [['dough fritter wok', 1], ['soy milk bucket', 2], ['bun steamer', 1], ['folding table', 3], ['pickup counter', 1], ['drink cooler', 1]] as [string, number][]) assert.ok(named(p, n).length >= min, `早餐铺的${n}不到 ${min} 件`);
  assert.equal(named(p, 'soy milk bucket').length, 2, '规格：两只豆浆桶'); assert.equal(named(p, 'folding table').length, 3, '规格：三张折叠桌');
  /* 油条锅：油面上漂着、沥油架上躺着，一共八根以上油条；店老板站在锅后面（离街远的那一边）面朝锅，手在动 */
  const wok = one(p, 'dough fritter wok'), wf = itemFoot(wok), boss = p.stand[0];
  assert.ok(colourParts(wok, FOOD.youtiao).length >= 8, '油条锅里外的油条不到八根'); assert.ok(wok.parts.some((x) => x.g === 'cyl' && x.c === '#e0a83a' && x.s[0] >= 0.45), '大油锅里没有油面');
  assert.ok(boss.z < wf[1] && gapTo(boss.x, boss.z, wf) < 0.6 && facing(boss, ...mid(wf)) && boss.a === 'Clapping', '店老板不在油锅后面炸油条');
  /* 两只豆浆桶：贴着后墙、并排挨着，前面各一个出浆的龙头 */
  const [b1, b2] = named(p, 'soy milk bucket').map(itemFoot);
  for (const f of [b1, b2]) assert.ok(f[1] < -p.d / 2 + 0.2, '豆浆桶没靠后墙'); assert.ok(rectGap(b1, b2) < 0.2, '两只豆浆桶要并排');
  /* 取餐台：服务员在后面递豆浆；前面排着四个拎袋子的人，一个接一个（间隔 0.5–0.7 米），都面朝取餐台，第一个挨着台子 */
  const cf = itemFoot(one(p, 'pickup counter')), [cx, cz] = mid(cf), server = p.stand[1];
  assert.ok(server.z < cf[1] && gapTo(server.x, server.z, cf) < 0.6 && server.hold === 'cup', '服务员不在取餐台后面递豆浆');
  const queue = p.stand.filter((s) => !s.staff && s.hold === 'bag' && s.a !== 'Sitting' && Math.abs(s.x - cx) < 0.15 && s.z > cf[3] && facing(s, cx, cz)).sort((a, b) => a.z - b.z);
  assert.ok(queue.length >= 4, `取餐台前排队的只有 ${queue.length} 个`); assert.ok(queue[0].z - cf[3] < 0.6, '排第一个的离取餐台太远');
  for (let i = 1; i < queue.length; i++) { const d = queue[i].z - queue[i - 1].z; assert.ok(d >= 0.5 && d <= 0.7, `排队的第 ${i - 1},${i} 个隔了 ${d} 米`); }
  /* 折叠桌：每张四张塑料凳，至少两位坐着面朝桌子 */
  for (const it of named(p, 'folding table')) {
    const f = itemFoot(it), [tx, tz] = mid(f); assert.equal(it.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.18 && x.s[1] === 0.45).length, 4, '一张折叠桌四张塑料凳');
    assert.ok(seated(p).filter((s) => gapTo(s.x, s.z, f) < 1e-9 && facing(s, s.x, tz)).length >= 2, `(${tx}, ${tz}) 那张折叠桌坐着吃的不到两个`);
  }
});

test('牛杂：一口特大的牛杂锅，锅沿一圈插满往外斜的竹签；萝卜筐、剪刀砧板；没有桌子凳子，左墙一条窄台，人都端着杯站着吃', () => {
  const p = planOf('offal');
  for (const n of ['beef offal pot', 'daikon basket', 'scissors and cutting board', 'narrow ledge']) assert.equal(named(p, n).length, 1, '牛杂档的' + n);
  /* 大锅：直径一米四以上，比灶台上任何一口锅都大一倍；锅里深褐色的汤，牛杂、萝卜各几块 */
  const pot = one(p, 'beef offal pot'), [px, pz] = mid(itemFoot(pot)), body = pot.parts.filter((x) => x.g === 'cyl' && !x.glow).sort((a, b) => b.s[0] - a.s[0])[0];
  assert.ok(body.s[0] >= 0.7, '牛杂锅不够大'); assert.ok(named(p, 'stove counter')[0].parts.filter((x) => x.g === 'cyl' && !x.glow).every((x) => x.s[0] * 2 <= body.s[0]), '灶台上有一口锅和牛杂锅差不多大');
  assert.ok(pot.parts.some((x) => x.c === FOOD.broth), '锅里没有汤'); assert.ok(colourParts(pot, FOOD.offal).length >= 5 && colourParts(pot, FOOD.radish).length >= 3, '锅里的牛杂、萝卜');
  /* 竹签：正好那么多根，一圈插在锅沿上（离锅心 0.7 米），下半截在汤里、上半截露出来，都往外斜 */
  const rimTop = partBox(body)[4], sticks = pot.parts.filter((x) => x.g === 'cyl' && x.s[0] <= 0.01 && x.s[1] >= 0.3);
  assert.equal(sticks.length, OFFAL_SKEWERS, '锅沿的竹签');
  for (const x of sticks) { const b = partBox(x), dx = x.p[0] - px, dz = x.p[2] - pz;
    assert.ok(Math.abs(Math.hypot(dx, dz) - 0.7) < 0.02, '竹签不在锅沿上'); assert.ok(b[1] < rimTop && b[4] > rimTop + 0.15, '竹签要插进锅里、露出一截');
    assert.ok(-(x.rz || 0) * dx + (x.rx || 0) * dz > 0.1, '竹签要往外斜'); }
  /* 店老板站在锅后面面朝锅、手在动（剪牛杂）；服务员在剪刀砧板后面；砧板上一块圆砧板、两片交叉的刀身 */
  const boss = p.stand[0], pf = itemFoot(pot); assert.ok(boss.z < pf[1] && gapTo(boss.x, boss.z, pf) < 0.6 && facing(boss, px, pz) && boss.a === 'Clapping', '店老板不在锅后面剪牛杂');
  const board = one(p, 'scissors and cutting board'), bf = itemFoot(board); assert.ok(p.stand[1].z < bf[1] && gapTo(p.stand[1].x, p.stand[1].z, bf) < 0.6, '服务员不在剪刀砧板后面');
  assert.equal(board.parts.filter((x) => x.g === 'box' && Math.abs(Math.abs(x.ry || 0) - 0.5) < 1e-9).length, 2, '剪刀的两片刀身'); assert.ok(board.parts.some((x) => x.g === 'cyl' && x.s[0] >= 0.2 && x.s[1] <= 0.06), '砧板');
  assert.ok(colourParts(one(p, 'daikon basket'), FOOD.radish).length >= 4, '萝卜筐里的萝卜');
  /* 没有桌子、凳子、椅子，没有一个人坐着 */
  assert.deepEqual(p.items.filter((it) => it.layer === 'std' && /桌|凳|椅/.test(it.n)).map((it) => it.n), [], '牛杂档不该有桌凳'); assert.equal(seated(p).length, 0, '牛杂档里没有坐着的');
  /* 窄台：贴着左墙、四米以上长、一米来高；前面至少四个人面朝墙、端着杯在吃 */
  const lf = itemFoot(one(p, 'narrow ledge')), top = Math.max(...one(p, 'narrow ledge').parts.map((x) => partBox(x)[4]));
  assert.ok(lf[0] < -p.w / 2 + 0.02 && lf[2] - lf[0] <= 0.32 && lf[3] - lf[1] >= 4, '窄台要顺着左墙、窄而长'); assert.ok(top >= 1.0 && top <= 1.15, '窄台一米来高');
  assert.ok(standing(p).filter((s) => gapTo(s.x, s.z, lf) < 0.45 && facing(s, s.x - 1, s.z) && s.hold === 'cup').length >= 4, '窄台前端着杯吃的不到四个');
  /* 规格：五个以上站着端杯吃的；锅前有面朝锅的客人 */
  assert.ok(standing(p).filter((s) => !s.staff && s.hold === 'cup').length >= 5, '站着端杯吃的不到五个');
  assert.ok(p.stand.filter((s) => !s.staff && Math.hypot(s.x - px, s.z - pz) < 1.6 && facing(s, px, pz)).length >= 2, '锅前面朝锅的客人');
});

test('糍粑：石臼里一团糯米，木槌举过头顶再砸下来（swing），师傅站在臼后面抡；游客围着看、拍；糍粑蒸笼、花生芝麻盆、两张矮方桌', () => {
  const p = planOf('ciba');
  for (const [n, k] of [['stone mortar', 1], ['rice cake steamer', 1], ['peanut sesame basin', 1], ['small table', 2], ['bench', 1]] as [string, number][]) assert.equal(named(p, n).length, k, '糍粑档的' + n);
  const mort = one(p, 'stone mortar'), mf = itemFoot(mort), [mx, mz] = mid(mf), dough = mort.parts.filter((x) => x.c === FOOD.rice);
  assert.equal(dough.length, 1, '石臼里的糯米团'); const doughTop = partBox(dough[0])[4];
  /* 木槌：只在竖直方向一上一下，正对着石臼；举起来比落下来高 0.6 米以上；落下来槌头刚碰到糯米团 */
  assert.equal(p.movers.length, 1); const m = p.movers[0], head = m.parts[0];
  assert.equal(m.mode, 'swing'); assert.ok(m.a[0] === m.b[0] && m.a[2] === m.b[2], '木槌要竖直上下'); assert.ok(gapTo(m.a[0], m.a[2], mf) < 1e-9 && Math.hypot(m.a[0] - mx, m.a[2] - mz) < 0.1, '木槌不在石臼正上方');
  assert.ok(m.a[1] - m.b[1] >= 0.6, '木槌举得不够高'); const low = partBox(head)[1] + m.b[1]; assert.ok(low >= doughTop - 0.06 && low <= doughTop + 0.1, `槌头落到 ${low}，糯米团顶在 ${doughTop}`);
  /* 师傅（店老板）：站在臼后面面朝石臼、手在动；木槌的柄伸到他跟前 */
  const master = p.stand[0]; assert.ok(master.z < mf[1] && gapTo(master.x, master.z, mf) < 0.6 && facing(master, mx, mz) && master.a === 'Clapping', '师傅不在石臼后面抡槌');
  const handleEnd = Math.min(...m.parts.map((x) => partBox(x)[2])) + m.a[2]; assert.ok(handleEnd > master.z && handleEnd - master.z < 0.35, '木槌的柄没伸到师傅手里');
  /* 游客：三个以上站着围在石臼边（1.3 米以内）面朝它，两个以上举着手机 */
  const watch = standing(p).filter((s) => !s.staff && !s.walk && Math.hypot(s.x - mx, s.z - mz) < 1.3 && facing(s, mx, mz));
  assert.ok(watch.length >= 3, `围着看的只有 ${watch.length} 个`); assert.ok(watch.filter((s) => s.hold === 'phone').length >= 2, '拍照的不到两个');
  /* 花生芝麻盆：一盆花生碎、一盆黑芝麻；伙计在后面滚糍粑 */
  const pw = one(p, 'peanut sesame basin'), pf = itemFoot(pw); assert.ok(colourParts(pw, FOOD.peanut).length >= 1 && colourParts(pw, FOOD.sesame).length >= 1, 'peanut sesame basin');
  assert.ok(p.stand[1].z < pf[1] && gapTo(p.stand[1].x, p.stand[1].z, pf) < 0.6 && p.stand[1].a === 'Clapping', '伙计不在花生芝麻盆后面滚糍粑');
  /* 糍粑蒸笼靠后墙；两张矮方桌各四张小竹凳、坐了四位以上 */
  assert.ok(itemFoot(one(p, 'rice cake steamer'))[1] < -p.d / 2 + 0.2, '糍粑蒸笼没靠后墙');
  for (const it of named(p, 'small table')) assert.equal(it.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.15 && x.s[1] === 0.32).length, 4, '一张矮方桌四张小竹凳');
  assert.ok(seated(p).filter((s) => named(p, 'small table').some((it) => gapTo(s.x, s.z, itemFoot(it)) < 1e-9)).length >= 4, '矮方桌上坐着吃的不到四个');
});

test('鱼丸：打鱼浆台上一只大钢盆，木槌在盆上一下一下地打（swing），师傅站在台后面；鱼丸锅里浮着白鱼丸；冰鲜鱼箱；两张小圆桌、两张塑料凳', () => {
  const p = planOf('fishball');
  for (const [n, k] of [['fish paste table', 1], ['fish ball pot', 1], ['iced fish box', 1], ['small table', 2], ['plastic stool', 2]] as [string, number][]) assert.equal(named(p, n).length, k, '鱼丸档的' + n);
  const table = one(p, 'fish paste table'), tf = itemFoot(table), basin = table.parts.filter((x) => x.g === 'cyl' && x.s[0] >= 0.35 && x.s[1] >= 0.2);
  assert.equal(basin.length, 1, '打鱼浆台上的大钢盆'); const [bx0, bz0] = [basin[0].p[0], basin[0].p[2]];
  const paste = table.parts.filter((x) => x.g === 'cyl' && x.c === FOOD.paste); assert.equal(paste.length, 1, '盆里的鱼浆'); const pasteTop = partBox(paste[0])[4];
  /* 木槌：竖直上下，正对着钢盆；落下来槌头贴着鱼浆 */
  assert.equal(p.movers.length, 1); const m = p.movers[0];
  assert.equal(m.mode, 'swing'); assert.ok(m.a[0] === m.b[0] && m.a[2] === m.b[2] && Math.hypot(m.a[0] - bx0, m.a[2] - bz0) < 0.05, '木槌不在钢盆正上方');
  assert.ok(m.a[1] - m.b[1] >= 0.3, '木槌抬得不够高'); const low = partBox(m.parts[0])[1] + m.b[1]; assert.ok(low >= pasteTop - 0.05 && low <= pasteTop + 0.08, `槌头落到 ${low}，鱼浆面在 ${pasteTop}`);
  /* 师傅站在台后面面朝钢盆、手在动；伙计在鱼丸锅后面；有客人站在台前看师傅打浆 */
  const master = p.stand[0]; assert.ok(master.z < tf[1] && gapTo(master.x, master.z, tf) < 0.6 && facing(master, bx0, bz0) && master.a === 'Clapping', '师傅不在打鱼浆台后面');
  const pot = one(p, 'fish ball pot'), kf = itemFoot(pot); assert.ok(p.stand[1].z < kf[1] && gapTo(p.stand[1].x, p.stand[1].z, kf) < 0.6, '伙计不在鱼丸锅后面');
  assert.ok(p.stand.some((s) => !s.staff && s.z > tf[3] && gapTo(s.x, s.z, tf) < 0.6 && facing(s, ...mid(tf))), '没有人在台前看打鱼浆');
  /* 鱼丸锅：一圈火、水面上浮着八颗白鱼丸；冰鲜鱼箱里四条鱼 */
  const balls = colourParts(pot, FOOD.ball).filter((x) => x.g === 'sph'); assert.equal(balls.length, BALLS, '锅里的鱼丸'); assert.ok(pot.parts.some((x) => x.glow), '鱼丸锅底下要有火');
  const water = pot.parts.find((x) => x.c === '#dfe9ea'); assert.ok(water); for (const b of balls) assert.ok(Math.abs(b.p[1] - partBox(water)[4]) < 0.05, '鱼丸要浮在水面上');
  assert.equal(colourParts(one(p, 'iced fish box'), FOOD.fish).length, 4, '冰鲜鱼箱里的鱼');
  /* 小圆桌：三张塑料凳，坐了两位以上 */
  for (const it of named(p, 'small table')) { const f = itemFoot(it); assert.equal(it.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.18 && x.s[1] === 0.45).length, 3, '一张小圆桌三张塑料凳');
    assert.ok(seated(p).filter((s) => gapTo(s.x, s.z, f) < 1e-9).length >= 2, '小圆桌上坐着吃的不到两个'); }
});

test('艾糍：阿婆在模具案板后面按模具，伙计在揉艾草面团；茶果蒸笼八层、比人还高；竹匾上晾着茶果；左墙两条长凳坐着吃的', () => {
  const p = planOf('aici');
  for (const [n, k] of [['tea cake steamer', 1], ['mould board', 1], ['mugwort dough basin', 1], ['bamboo tray', 3], ['bench', 2]] as [string, number][]) assert.equal(named(p, n).length, k, '艾糍档的' + n);
  /* 茶果蒸笼：八层竹蒸笼一层叠一层（每层 0.15 米），连盖子一米八以上高，底下有火、顶上冒白汽 */
  const st = one(p, 'tea cake steamer'), layers = st.parts.filter((x) => x.g === 'cyl' && x.s[0] === 0.4 && x.s[1] === 0.14).map((x) => partBox(x)[1]).sort((a, b) => a - b);
  assert.equal(layers.length, STEAMER_LAYERS, '茶果蒸笼的层数'); for (let i = 1; i < layers.length; i++) assert.ok(Math.abs(layers[i] - layers[i - 1] - 0.15) < 1e-9, '蒸笼要一层叠一层');
  assert.ok(Math.max(...st.parts.filter((x) => x.g !== 'sph' || x.s[0] < 0.1).map((x) => partBox(x)[4])) >= 1.8, '茶果蒸笼不够高'); assert.ok(st.parts.some((x) => x.glow), '蒸笼底下要有火');
  assert.ok(itemFoot(st)[1] < -p.d / 2 + 0.1, '茶果蒸笼没靠后墙');
  /* 模具案板：三块深色木模具（压出来的圆印），四个以上压好的茶果，一团团艾草面团 */
  const board = one(p, 'mould board'), bf = itemFoot(board), [bx0, bz0] = mid(bf);
  assert.equal(board.parts.filter((x) => x.g === 'box' && x.c === '#5d4037').length, 3, '三块木模具'); assert.ok(colourParts(board, FOOD.cake).length >= 4 && colourParts(board, FOOD.dough).length >= 1, '案板上的茶果和面团');
  /* 阿婆（店老板）站在案板后面面朝它、手在按；伙计在艾草盆后面揉，盆里是绿色的面团；案板前有人在买 */
  const granny = p.stand[0]; assert.ok(granny.z < bf[1] && gapTo(granny.x, granny.z, bf) < 0.6 && facing(granny, bx0, bz0) && granny.a === 'Clapping', '阿婆不在模具案板后面按模具');
  const basin = one(p, 'mugwort dough basin'), af = itemFoot(basin); assert.ok(colourParts(basin, FOOD.dough).length >= 1, '艾草盆里没有绿面团');
  assert.ok(p.stand[1].z < af[1] && gapTo(p.stand[1].x, p.stand[1].z, af) < 0.6 && p.stand[1].a === 'Clapping', '伙计不在艾草盆后面揉面团');
  assert.ok(p.stand.some((s) => !s.staff && s.z > bf[3] && gapTo(s.x, s.z, bf) < 0.6 && facing(s, bx0, bz0)), '案板前没有买茶果的');
  /* 竹匾：每只上面晾着六个以上茶果 */
  for (const it of named(p, 'bamboo tray')) assert.ok(it.parts.filter((x) => x.c === FOOD.cake || x.c === FOOD.rice).length >= 6, '竹匾上晾的茶果');
  /* 两条长凳顺着左墙，坐着吃的三个以上 */
  for (const it of named(p, 'bench')) { const f = itemFoot(it); assert.ok(f[0] < -p.w / 2 + 0.4 && f[3] - f[1] > f[2] - f[0], '长凳要顺着左墙'); }
  assert.ok(seated(p).filter((s) => named(p, 'bench').some((it) => gapTo(s.x, s.z, itemFoot(it)) < 1e-9)).length >= 3, '长凳上坐着吃的不到三个');
});

test('鸡蛋仔：一道红色外卖窗（两根柱子一道横梁、上面一道雨篷），窗后两台鸡蛋仔炉、一锅咖喱鱼蛋；五个人在窗口等；全是站着吃，两张高脚站桌', () => {
  const p = planOf('waffle');
  for (const [n, k] of [['takeout window', 1], ['egg waffle iron', 2], ['curry fish ball pot', 1], ['standing table', 2], ['drink cooler', 1]] as [string, number][]) assert.equal(named(p, n).length, k, '鸡蛋仔档的' + n);
  /* 外卖窗：三米半以上长，两根柱子撑到 2.3 米以上；前面一道雨篷挂在高处 */
  const win = one(p, 'takeout window'), wf = itemFoot(win), wz = mid(wf)[1];
  assert.ok(wf[2] - wf[0] >= 3.5, '外卖窗不够长'); assert.equal(win.parts.filter((x) => x.g === 'box' && x.s[1] >= 1.2 && partBox(x)[4] >= 2.3).length, 2, '外卖窗的两根柱子');
  const awn = p.items.filter((it) => it.n === 'awning' && it.layer === 'ceil'); assert.equal(awn.length, 1, 'awning');
  for (const x of awn[0].parts) { const b = partBox(x); assert.ok(b[0] >= wf[0] - 0.1 && b[3] <= wf[2] + 0.1 && b[5] > wf[3], '雨篷要在外卖窗上方、伸到窗前'); }
  /* 鸡蛋仔炉：底下一圈火，黑铁板上一粒粒金黄的小球，上面那块铁板掀开着（斜着） */
  for (const it of named(p, 'egg waffle iron')) { assert.equal(colourParts(it, FOOD.bubble).filter((x) => x.g === 'sph').length, BUBBLES, '鸡蛋仔炉上的小球'); assert.ok(it.parts.some((x) => x.glow), '鸡蛋仔炉要有火');
    assert.ok(it.parts.some((x) => x.g === 'box' && Math.abs(x.rx || 0) > 0.8), '鸡蛋仔炉的盖板要掀开着'); assert.ok(itemFoot(it)[3] < wf[1], '鸡蛋仔炉要在外卖窗后面'); }
  /* 咖喱鱼蛋锅：金黄的咖喱汁，五串竹签串着的鱼蛋 */
  const curry = one(p, 'curry fish ball pot'); assert.ok(curry.parts.some((x) => x.g === 'cyl' && x.c === FOOD.curry), '咖喱汁');
  assert.equal(curry.parts.filter((x) => x.g === 'cyl' && x.s[0] <= 0.01).length, 5, '五串鱼蛋'); assert.ok(colourParts(curry, FOOD.curry).filter((x) => x.g === 'sph').length >= 10, '竹签上的鱼蛋');
  /* 店老板守着两台炉子（面朝窗口、手在动），服务员在咖喱鱼蛋锅后面装杯 */
  const boss = p.stand[0], irons = named(p, 'egg waffle iron').map(itemFoot); assert.ok(boss.a === 'Clapping' && irons.every((f) => boss.z < f[1] && gapTo(boss.x, boss.z, f) < 0.6), '店老板不在两台鸡蛋仔炉后面');
  const cf = itemFoot(curry); assert.ok(p.stand[1].z < cf[1] && gapTo(p.stand[1].x, p.stand[1].z, cf) < 0.6 && p.stand[1].hold === 'cup', '服务员不在咖喱鱼蛋锅后面');
  /* 窗口前：五个以上站着面朝窗口等的（在窗前 0.6 米以内、在窗的宽度里） */
  const waiting = standing(p).filter((s) => !s.walk && s.z > wf[3] && s.z - wf[3] < 0.6 && s.x > wf[0] && s.x < wf[2] && facing(s, s.x, wz));
  assert.ok(waiting.length >= 5, `窗口前等的只有 ${waiting.length} 个`);
  /* 全是站着吃：没有一个坐着的，没有凳子椅子；站桌是高脚的（一米以上），每张旁边有人站着吃 */
  assert.equal(seated(p).length, 0, '鸡蛋仔档里没有坐着的'); assert.deepEqual(p.items.filter((it) => it.layer === 'std' && /凳|椅/.test(it.n)).map((it) => it.n), []);
  for (const it of named(p, 'standing table')) { const f = itemFoot(it); assert.ok(Math.max(...it.parts.map((x) => partBox(x)[4])) >= 1.05, '站桌要是高脚的');
    assert.ok(standing(p).filter((s) => gapTo(s.x, s.z, f) < 0.4).length >= 1, '站桌旁边没有人'); }
  assert.ok(standing(p).filter((s) => named(p, 'standing table').some((it) => gapTo(s.x, s.z, itemFoot(it)) < 0.4)).length >= 3, '围着站桌吃的不到三个');
});

test('一间一个样子：六间两两的占地家具名字、摆法都不一样，和全城别的每一间也不一样；没有一间是原来那种坐满人的快餐店', () => {
  const mine = new Set(SNACK_KINDS.map((v) => 'eatery/' + v)), sigs = SNACK_KINDS.map((v) => stdSig(planOf(v))), shapes = SNACK_KINDS.map((v) => shapeOf(planOf(v)));
  assert.equal(new Set(sigs).size, 6, '六间的家具名字有一样的'); assert.equal(new Set(shapes).size, 6, '六间的摆法有一样的');
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这六间里的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这六间里的一间一样`); }
  /* 原来这几栋进去是：小餐馆（老街区、黑溪、于人村四栋）、快餐（奥特莱斯）。现在没有出餐台、餐桌、点餐机，坐着的人也比原来那间少 */
  for (const v of ['', 'fastfood']) { const old = roomPlan({ kind: 'eatery', v }, 0);
    for (const k of SNACK_KINDS) { const p = planOf(k); assert.notEqual(shapeOf(p), shapeOf(old), `eatery/${k} 和 eatery/${v} 是同一种摆法`); assert.ok(seated(p).length < seated(old).length, `eatery/${k} 坐着的人不比原来那间少`); } }
  for (const k of SNACK_KINDS) assert.deepEqual(planOf(k).items.filter((it) => it.layer === 'std' && /^(出餐台|餐桌|点餐机)$/.test(it.n)).map((it) => it.n), [], `eatery/${k} 还摆着快餐店的东西`);
});

test('装扮的空位、门里的地垫和玩家的站位：贴墙、地面都找得到，合适的每件摆设放上去都守规矩；地垫铺得下；玩家有六个站位，第 0 个在门这一侧的前排；每家都有一件能用的', () => {
  const bigs = [...bigPropsFor('eatery'), ...SIGN_PROPS], smalls = smallPropsFor('eatery'), M = PROP_LIMIT.mat;
  const USE: Record<Snack, [string, string]> = { breakfast: ['drink cooler', 'Buy water'], offal: ['drink cooler', 'Buy water'], ciba: ['bench', 'Sit a while'], fishball: ['plastic stool', 'Sit a while'], aici: ['bench', 'Sit a while'], waffle: ['drink cooler', 'Buy water'] };
  for (const v of SNACK_KINDS) {
    const p = planOf(v), nm = 'eatery/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, nm + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    /* 地垫：贴着右墙里面一点、对着门，那块地上没有贴地的东西、离家具也有空（照 roomDress 找地垫的办法），每种地垫铺上去都守规矩 */
    const mx = Math.round((p.w / 2 - 0.3 - M.d / 2) * 100) / 100, mf: Foot4 = [mx - M.d / 2, p.door - M.w / 2, mx + M.d / 2, p.door + M.w / 2];
    for (const it of p.items) { if (it.layer === 'flat') assert.ok(rectGap(mf, itemFoot(it)) >= 0.05, nm + ' 的地垫压着贴地的东西'); if (it.layer === 'std') assert.ok(rectGap(mf, itemFoot(it)) > 0.04, nm + ' 的地垫挨着' + it.n); }
    for (const prop of DOOR_MATS) { const it = propItem(prop, mx, p.door, P / 2); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name}`); }
    /* 玩家站位：原样和对调以后都是六个，第 0 个在门这一侧的前排 */
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    /* 能用的点：一到六个，原样和对调以后都排得上这一家的那件事 */
    const [thing, label] = USE[v], sp = spotsOf(p), spm = spotsOf(m);
    assert.ok(sp.length >= 1 && sp.length <= 6 && spm.length >= 1 && spm.length <= 6, nm + ' 能用的点 ' + sp.length);
    for (const list of [sp, spm]) assert.ok(list.some((s) => s.thing.n === thing && s.thing.label === label), `${nm} 的${thing}排不上「${label}"`);
  }
});

/* 接上以后才跑：ROOM_REFS 里有了这六间（总装的人改完 venueRooms.ts 的分派和 venues.ts 的招牌规则、场所表） */
const wired = SNACK_KINDS.every((v) => ROOM_REFS.some((r) => r.kind === 'eatery' && r.v === v));
/** 街上挂着这几块招牌的楼，和进去应该是哪一间 */
const SIGNS: [string, Snack][] = [['Breakfast · Soy Milk & Fried Dough', 'breakfast'], ['Sticky Rice Cakes', 'ciba'], ['Handmade Fish Balls', 'fishball'], ['Rice Cakes · Tea Snacks', 'aici'], ['Buffalo Wings · Fries', 'waffle']];
test('接上以后：roomPlan 搭出来的就是这六间；六块招牌认得出来，奥特莱斯“雞蛋仔 魚蛋”那个场所进去是鸡蛋仔档；全城进得去这六间的正好是这六栋楼', { skip: !wired }, () => {
  for (const v of SNACK_KINDS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: 'eatery', v }, seed)), fingerprint(planOf(v)), `roomPlan(eatery/${v}, ${seed}) 不是这一间`);
  const ref = (s: string) => refKey(roomOfSign(s, 12));
  for (const [sign, v] of [...SIGNS, ['Beef Offal · Radish', 'offal'] /* the sign still reads as an offal stall; the Distillery District no longer has one */, ['Soy Milk · Fried Dough', 'breakfast'], ['Egg Waffle', 'waffle'], ['Tea Snacks', 'aici']] as [string, Snack][]) assert.equal(ref(sign), 'eatery/' + v, sign);
  /* 别的招牌照旧：木桶饭还是小餐馆，茶餐厅、拉面也不跟着变 */
  assert.equal(ref('Hunan wooden-bucket rice'), 'eatery'); assert.equal(ref('HK Diner'), 'eatery/chaa'); assert.equal(ref('Lanzhou Noodles'), 'eatery/noodle');
  const hk = roomOfPlace('hksnack'); assert.ok(hk); assert.equal(refKey(hk), 'eatery/waffle', '奥特莱斯的街头小食进去是鸡蛋仔档');
  /* 全城每一栋楼走进去：落在这六间里的，正好就是挂着这六块招牌的六栋，一块招牌一栋、各进各的那一间 */
  /* Sixty places (2026-11-27): only buildings that carry a place can be entered, and none of the open doors leads into one of these six rooms;
     the "every building, which room" walk now reads the untrimmed streets (same rule the street used: a place's door → doorRoom / PLACE_ROOM, a sign-only building → its sign), as pure data. */
  for (const [d, f] of Object.entries(LAYOUTS)) f().blds.forEach((b, i) => {
    if (!b.place) return; const got = bldInside(d, i);
    assert.ok(!got || got.kind !== 'eatery' || !(SNACK_KINDS as readonly string[]).includes(got.v || ''), `${d} #${i} (${b.sign || b.place}) is an open door into eatery/${got?.v}`);
  });
  const hit: string[] = [], RAW_FISHBALL: [string, Snack] = ['Spadina Fish Balls · Noodles', 'fishball'];
  for (const [d, f] of Object.entries(RAW_STREETS)) f().blds.forEach((b, i) => {
    const got = b.place ? roomOfDoor(b.place, b.sign, d)?.room || roomOfPlace(b.place) : roomOfSign(b.sign, b.h); if (!got || got.kind !== 'eatery' || !(SNACK_KINDS as readonly string[]).includes(got.v || '')) return;
    const want = [...SIGNS, RAW_FISHBALL].find(([s]) => s === b.sign); assert.ok(want, `${d} 第 ${i} 栋（${b.sign || b.place}）也进了 eatery/${got.v}`); assert.equal(got.v, want[1], `${d} 的${b.sign}`); hit.push(want[0]);
  });
  /* Toronto streets: the soy-milk breakfast stall, the rice-cake, fish-ball and tea-snack stalls no longer stand on any street (their signs are still recognised, above);
     the only door left into one of these six rooms is Buffalo's wings counter. Parkdale's "Diner · All-Day Breakfast" is a diner, not the breakfast stall */
  /* Sixty places: on the untrimmed streets two buildings read as one of the six — Buffalo's wings counter (place hksnack, closed now) and Chinatown's
     "Spadina Fish Balls · Noodles", which lost its `eat` place to "Dumplings & Noodles" and is a painted sign only, so its text reads as the fish-ball stall. Neither can be entered. */
  assert.deepEqual(hit.sort(), ['Buffalo Wings · Fries', RAW_FISHBALL[0]]); assert.equal(ref('Diner · All-Day Breakfast'), 'eatery');
});
test('接上以后：背景声——早餐、牛杂、鸡蛋仔是滋滋的煎炸声，糍粑、鱼丸、艾糍跟着饭馆走（人声）', { skip: !wired }, () => {
  for (const v of ['breakfast', 'offal', 'waffle'] as const) assert.equal(soundOf('eatery', v), 'sizzle', v);
  for (const v of ['ciba', 'fishball', 'aici'] as const) assert.equal(soundOf('eatery', v), 'crowd', v);
});
