// 图书馆 · 音乐厅的两间屋子（rooms/libraryHall.ts，spec-match.md 3.2 最后两行和 4.2 的 M6）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这两间自己的：规格钉的家具和件数；图书馆的波浪玻璃墙、背靠背的高书架、坐满大半的阅览桌、台阶上看书的人、回廊上往下看的人；音乐厅的舞台和乐团、管风琴、坐满的前三排、两边的包厢。
// 最后两组等总装的人接上以后才跑（现在跳过）：屋子、场所、“这栋楼里还有”、背景声真的指到这两间。
import test from 'node:test';
import assert from 'node:assert/strict';
import { refKey, shapeOf } from './buildings';
import { ACTS, PLACE_DEFS } from './data';
import { insideOfPlace, otherPlaces } from './placeInside';
import { P, bx, type Rm, type Stand } from './roomKit';
import { faults, fingerprint, gapTo, itemFoot, partBox, type Foot4 } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { CONDUCTOR, GALLERY_Y, ROW_RISE, ROW_Z, SEAT_X, STACK_H, STACK_X, STAGE_FRONT, STAGE_H, STEPS, STRINGS, TABLES, WAVE_T, WAVE_X, concertHall, grandLibrary } from './rooms/libraryHall';
import { SPOTS } from './spots';
import * as VENUES from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

/* venues.ts 整个引进来：背景声的 soundOf 要等 M8 接上才有，按名字引一个还不存在的导出会让整个文件加载不起来 */
const { ROOM_REFS, ROOM_SOUND, roomOfPlace } = VENUES;
type RoomKind = VENUES.RoomKind;

type V = 'grand' | 'concert';
const MINE: Record<V, { kind: RoomKind; make: () => Rm }> = { grand: { kind: 'library', make: grandLibrary }, concert: { kind: 'cinema', make: concertHall } };
const VARIANTS: V[] = ['grand', 'concert'];
const nm = (v: V) => MINE[v].kind + '/' + v;
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: V): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: MINE[v].kind, v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<V, RoomPlan>();
const planOf = (v: V): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(MINE[v].make(), v); BUILT.set(v, p); } return p; };
const named = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer));
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => named(p, n, layer).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
const footOfName = (p: RoomPlan, n: string): Foot4 => { const it = p.items.find((x) => x.n === n && x.layer === 'std'); assert.ok(it, `${p.kind}/${p.v} 里没有${n}`); return itemFoot(it); };
const top = (it: Item) => Math.max(...it.parts.map((x) => partBox(x)[4]));
const near = (a: number, b: number, e = 1e-6) => Math.abs(a - b) < e;
const sitting = (s: Stand) => s.a === 'Sitting' && !!s.on;
const inFoot = (s: Stand, f: Foot4) => s.x >= f[0] && s.x <= f[2] && s.z >= f[1] && s.z <= f[3];
/** 站在 (x, z)、朝 ry 的人，是不是面朝 (tx, tz)：朝向和连线的夹角不到 25 度 */
const facing = (s: { x: number; z: number; ry?: number }, tx: number, tz: number) => { const dx = tx - s.x, dz = tz - s.z, L = Math.hypot(dx, dz), ry = s.ry || 0; return (Math.sin(ry) * dx + Math.cos(ry) * dz) / L > Math.cos((25 * P) / 180); };

test('两间都搭得出来，每次搭出来一模一样；大小、门、自己排背景人、不要普通顶灯', () => {
  for (const v of VARIANTS) {
    assert.equal(fingerprint(planFrom(MINE[v].make(), v)), fingerprint(planOf(v)), nm(v) + ' 两次搭出来不一样');
    const r = MINE[v].make(); assert.equal(r.own, true, nm(v) + '：自己把背景人排好了（own），不走 EXTRA'); assert.equal(r.lamp, false, nm(v) + '：用自己的吊灯');
    const p = planOf(v); assert.deepEqual([p.w, p.d, p.h, p.door, p.walls], [17, 10.5, 7, 3.25, 'all'], nm(v)); assert.equal(count(p, 'overhead light'), 0);
  }
  /* 音乐厅是暖木色的墙、深色的地；图书馆比它亮得多 */
  const lum = (c: string) => { const n = parseInt(c.slice(1), 16); return ((n >> 16) & 255) + ((n >> 8) & 255) + (n & 255); };
  const lib = planOf('grand'), hall = planOf('concert');
  assert.ok(lum(hall.floor) < 200 && lum(hall.wall) > lum(hall.floor) + 150, '音乐厅：深色的地、暖木色的墙'); assert.ok(lum(lib.floor) > lum(hall.floor) + 200 && lum(lib.wall) > lum(hall.wall), '图书馆比音乐厅亮');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件、会动的东西在限度里', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), n = nm(v);
    assert.deepEqual(faults(p), [], n); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], n + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, n + ' 的大小');
    assert.ok(p.items.length >= 8, n + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${n} 零件 ${partsOf(p)}，装扮还要再加 26 个`);
    assert.ok(p.movers.length <= 14 && p.movers.reduce((k, m) => k + m.parts.length * (m.n || 1), 0) <= 90, n + ' 会动的东西');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同 */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, n); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, n);
    /* 不是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), n + ' 对调以后和原来一样');
    /* 门口 1 米里没有占地的东西 */
    for (const it of p.items.filter((x) => x.layer === 'std')) { const f = itemFoot(it); assert.ok(!(f[2] > p.w / 2 - 1 && f[1] < p.door + 1 && f[3] > p.door - 1), `${n}:${it.n} 在门口 1 米里`); }
  }
});

test('人：上班的正好两个、排在最前面；客人至少四个，背景人有', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), n = nm(v);
    assert.equal(p.stand.filter((s) => s.staff).length, 2, n + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, n + '：上班的两个位置排在最前面');
    assert.ok(p.stand.length - 2 >= 4, n + ' 客人的位置'); assert.ok(p.extras.length >= 1, n + ' 背景人');
    assert.ok([...p.stand, ...p.extras].some((s) => s.hold === 'phone'), n + ' 要有拿手机拍照的'); assert.ok([...p.stand, ...p.extras].some((s) => s.walk), n + ' 要有走动的');
  }
});

test('图书馆：一整面波浪玻璃墙、白色竖框；左边三排背靠背的高书架；规格钉的家具都在', () => {
  const p = planOf('grand'), X = p.w / 2, B = -p.d / 2;
  for (const [n, layer, min] of [['wavy glass wall', 'wall', 1], ['glass mullion', 'wall', 1], ['bookshelf', 'std', 5], ['long reading table', 'std', 3], ['reading steps', 'std', 1], ['upper gallery', 'ceil', 1], ['service desk', 'std', 1], ['self-checkout kiosk', 'std', 2], ['book return cart', 'std', 1],
    ['pendant light', 'ceil', 3]] as [string, Item['layer'], number][]) assert.ok(count(p, n, layer) >= min, `图书馆的${n}(${layer}）不到 ${min} 件`);
  /* 玻璃墙：8 块 5.5 米高、窗外的天（白天天光、晚上夜色），从左到右厚 0.04、0.07 一前一后错开，贴着后墙，铺满后墙 16 米以上 */
  const glass = named(p, 'wavy glass wall')[0].parts.slice().sort((a, b) => a.p[0] - b.p[0]);
  assert.equal(glass.length, 8); assert.deepEqual(glass.map((x) => x.p[0]), WAVE_X);
  glass.forEach((x, i) => { const b = partBox(x); assert.ok(x.c === '@sky' && x.glow, '玻璃里是窗外的天'); assert.ok(near(b[4] - b[1], 5.5), '5.5 米高'); assert.ok(near(b[5] - b[2], WAVE_T[i % 2]) && near(b[2], B), `第 ${i} 块的厚度`); });
  assert.notEqual(WAVE_T[0], WAVE_T[1]); const gb = glass.map(partBox); assert.ok(gb[7][3] - gb[0][0] >= 16, '玻璃墙铺满后墙');
  const frames = named(p, 'glass mullion')[0].parts.filter((x) => x.s[1] > 5); assert.equal(frames.length, 9, '每两块玻璃之间、两头各一根竖框'); assert.ok(frames.every((x) => x.c === '#f4f4f1'), '竖框是白的');
  for (const f of frames.map(partBox)) assert.ok(f[5] > Math.max(...gb.map((b) => b[5])), '竖框凸在玻璃前面');
  /* 书架：六面、3.2 米高，顺着 z 摆在左半边；每排两面背靠背（一面贴着排的中线往左、一面往右），朝镜头那头一块端板 */
  const shelves = named(p, 'bookshelf', 'std').map((it) => ({ f: itemFoot(it), h: top(it) }));
  assert.equal(shelves.length, 6); for (const s of shelves) { assert.ok(near(s.h, STACK_H), '书架高 ' + s.h); assert.ok(s.f[3] - s.f[1] > s.f[2] - s.f[0] && s.f[2] < -3.5, '书架顺着 z、在左边 ' + s.f); }
  for (const c of STACK_X) { assert.ok(shelves.some((s) => near(s.f[2], c, 1e-3)) && shelves.some((s) => near(s.f[0], c, 1e-3)), `x ${c} 那一排不是背靠背的两面`);
    assert.ok(p.items.some((it) => it.n === 'bookshelf end panel' && near((itemFoot(it)[0] + itemFoot(it)[2]) / 2, c, 1e-3)), `x ${c} 那一排没有端板`); }
  /* 规格写的三排之间是过道：两排之间留出 0.6 米以上，人走得过去 */
  const xs = shelves.map((s) => s.f).sort((a, b) => a[0] - b[0]); for (let i = 1; i + 1 < xs.length; i += 2) assert.ok(xs[i + 1][0] - xs[i][2] >= 0.6, '书架之间的过道太窄');
  assert.ok(Math.min(...xs.map((f) => f[0])) > -X - 1e-6);
});

test('图书馆：三张阅览长桌各六把椅子两盏绿罩台灯、坐满大半；右后三级台阶上坐着看书的；回廊上有人往下看；服务台后两位管理员', () => {
  const p = planOf('grand'), all = [...p.stand, ...p.extras];
  /* 阅览长桌：每张六把椅子（椅面）、两盏绿罩台灯；十八个座位坐了一大半 */
  const tables = named(p, 'long reading table', 'std'); assert.equal(tables.length, 3);
  tables.forEach((it, k) => { const seats = it.parts.filter((x) => x.g === 'box' && near(x.s[0], 0.46) && near(x.s[1], 0.07)), shades = it.parts.filter((x) => x.c === '#1f6b3a');
    assert.equal(seats.length, 6, `第 ${k} 张桌子的椅子`); assert.equal(shades.length, 2, `第 ${k} 张桌子的台灯`); });
  for (const [x, z] of TABLES) assert.ok(tables.some((it) => { const f = itemFoot(it); return near((f[0] + f[2]) / 2, x, 1e-3) && near((f[1] + f[3]) / 2, z, 1e-3); }), `(${x}, ${z}) 没有阅览长桌`);
  const seated = all.filter((s) => sitting(s) && tables.some((it) => inFoot(s, itemFoot(it)))); assert.ok(seated.length >= 10 && seated.length < 18, '阅览桌坐了 ' + seated.length + ' total');
  /* 台阶：在右后，三级从前往后 0.45、0.9、1.35 米高；上面坐着至少三个看书的，最高那级也有人 */
  const steps = footOfName(p, 'reading steps'); assert.ok(steps[0] > 3 && steps[3] < -2.5, '台阶在右后 ' + steps);
  const blocks = named(p, 'reading steps')[0].parts.slice(0, 3).map(partBox); assert.deepEqual(blocks.map((b) => +b[4].toFixed(3)), STEPS.map(([, h]) => h)); assert.deepEqual(blocks.map((b) => +b[5].toFixed(3)), STEPS.map(([z]) => z));
  const onSteps = all.filter((s) => sitting(s) && inFoot(s, steps)); assert.ok(onSteps.length >= 3, '台阶上坐的 ' + onSteps.length);
  assert.ok(onSteps.some((s) => near(s.y || 0, 0.9)), '最高那一级上也坐着人'); for (const s of onSteps) assert.ok(near(s.ry || 0, 0), '台阶上的人面朝屋里');
  /* 二层回廊：挂在高处，楼板面 3.6 米；有一个人站在上面往下看 */
  const gallery = named(p, 'upper gallery', 'ceil')[0], slab = partBox(gallery.parts[0]); assert.ok(near(slab[4], GALLERY_Y) && slab[1] >= 3 && slab[2] < -p.d / 2 + 0.2, '回廊的楼板 ' + slab);
  const up = all.filter((s) => near(s.y || 0, GALLERY_Y)); assert.equal(up.length, 1, '回廊上站一个人'); assert.ok(up[0].on && up[0].a !== 'Sitting' && up[0].x > slab[0] && up[0].x < slab[3] && up[0].z > slab[2] && up[0].z < slab[5] && near(up[0].ry || 0, 0), '站在回廊上、面朝屋里');
  /* 服务台在左前，上班的两位在它后面、面朝镜头；自助借还机、还书车也在前半间 */
  const desk = footOfName(p, 'service desk'); assert.ok(desk[2] < -3 && desk[1] > 1, '服务台在左前 ' + desk);
  for (const s of p.stand.slice(0, 2)) assert.ok(s.z < desk[1] && gapTo(s.x, s.z, desk) < 0.8 && near(s.ry || 0, 0), '管理员不在服务台后面');
  for (const it of [...named(p, 'self-checkout kiosk'), ...named(p, 'book return cart')]) assert.ok(itemFoot(it)[1] > 2, it.n + ' 在前半间');
  /* 有人在书架之间的过道里来回找书：整条路线都在两排书架中间 */
  const walker = all.find((s) => s.walk); assert.ok(walker); const shelves = named(p, 'bookshelf', 'std').map(itemFoot);
  assert.ok(shelves.some((f) => f[2] < walker.x) && shelves.some((f) => f[0] > walker.x) && Math.min(walker.z, walker.walk![1]) > Math.min(...shelves.map((f) => f[1])) && Math.max(walker.z, walker.walk![1]) < Math.max(...shelves.map((f) => f[3])), '找书的人不在书架之间');
  /* 有人仰头拍玻璃墙：拿着手机、面朝后墙 */
  assert.ok(all.some((s) => s.hold === 'phone' && near(s.ry || 0, P) && s.z < -4), '没有拍玻璃墙的');
});

test('音乐厅：后部 0.6 米高的大舞台，乐手七位坐在台上，指挥站在指挥台上面朝乐团；后墙一整面管风琴', () => {
  const p = planOf('concert'), all = [...p.stand, ...p.extras], B = -p.d / 2;
  for (const [n, layer, min] of [['stage', 'std', 1], ['pipe organ', 'wall', 1], ['audience seating', 'std', 5], ['box seats', 'ceil', 2], ['pendant light', 'ceil', 2], ['stage lights', 'ceil', 1], ['wood slat panel', 'wall', 2]] as [string, Item['layer'], number][])
    assert.ok(count(p, n, layer) >= min, `音乐厅的${n}(${layer}）不到 ${min} 件`);
  assert.equal(count(p, 'stage'), 1, '钢琴、谱架、椅子都拼在舞台这一件里'); assert.equal(stdSig(p), ['stage', 'audience seating', 'seating bench'].sort().join('|'), '占地的只有舞台、观众席和过道边一条长椅');
  /* 舞台：从后墙伸到前沿，13 米以上宽，台面 0.6 米 */
  const stage = footOfName(p, 'stage'), deck = partBox(named(p, 'stage')[0].parts[0]);
  assert.ok(near(stage[1], B) && stage[3] <= STAGE_FRONT + 0.05 && stage[2] - stage[0] >= 13, '舞台 ' + stage); assert.ok(near(deck[4], STAGE_H), '舞台高 0.6');
  /* 乐手：七位坐在台上（y 0.6），五位弦乐都面朝指挥，有一位坐在钢琴前 */
  const players = all.filter((s) => sitting(s) && near(s.y || 0, STAGE_H) && inFoot(s, stage)); assert.equal(players.length, 7, '台上坐着的乐手');
  for (const [x, z] of STRINGS) { const s = players.find((o) => near(o.x, x) && near(o.z, z)); assert.ok(s && facing(s, CONDUCTOR[0], CONDUCTOR[1]), `(${x}, ${z}) 的乐手没有面朝指挥`); }
  const piano = named(p, 'stage')[0].parts.filter((x) => x.c === '#141414' && x.g === 'box' && x.s[0] > 1.5); assert.ok(piano.length >= 1, '台上没有三角钢琴');
  const pb = partBox(piano[0]); assert.ok(players.some((s) => s.x < pb[0] && s.x > pb[0] - 0.8 && s.z > pb[2] && s.z < pb[5] && near(s.ry || 0, P / 2)), '没人坐在钢琴前');
  /* 指挥：站着（不坐）、站在指挥台上（比台面高），面朝乐团（背对观众），乐团都在他后面 */
  const cond = all.find((s) => near(s.x, CONDUCTOR[0]) && near(s.z, CONDUCTOR[1])); assert.ok(cond && cond.on && cond.a !== 'Sitting' && (cond.y || 0) > STAGE_H && near(cond.ry || 0, P), '指挥');
  assert.ok(STRINGS.every(([, z]) => z < cond.z), '乐团在指挥的对面');
  /* 管风琴：贴着后墙的一排银色细管，管子在 2.5–6.2 米之间，两头和中间高、两段低 */
  const pipes = named(p, 'pipe organ', 'wall')[0].parts.filter((x) => x.g === 'cyl'); assert.ok(pipes.length >= 30, '管子 ' + pipes.length);
  const pbx = pipes.map(partBox); for (const b of pbx) assert.ok(b[1] >= 2.5 - 1e-9 && b[4] <= 6.2 + 1e-9 && b[2] <= B + 0.2 && b[3] - b[0] <= 0.2, '管子 ' + b);
  const tops = pbx.map((b) => b[4]); assert.ok(near(Math.max(...tops), 6.2) && Math.min(...tops) < 4.2, '管子有高有低'); assert.ok(pbx[pbx.length - 1][3] - pbx[0][0] >= 10, '管风琴一整面');
  const mid = tops[Math.floor(tops.length / 2)], quarter = tops[Math.floor(tops.length / 4)]; assert.ok(mid > quarter + 1 && tops[0] > quarter + 1, '两头和正中高、中间两段低');
});

test('音乐厅：五排观众席一排比一排高，前三排坐满、后两排零星，都面朝舞台；两边墙上高处各一排包厢；检票员站在两边的过道', () => {
  const p = planOf('concert'), all = [...p.stand, ...p.extras], X = p.w / 2;
  /* seat：这一排坐垫的底有多高（台阶垫多高，坐垫就跟着抬多高） */
  const rows = named(p, 'audience seating', 'std').map((it) => ({ f: itemFoot(it), seat: Math.min(...it.parts.filter((x) => x.c === '#8d1c2c').map((x) => partBox(x)[1])) })).sort((a, b) => a.f[1] - b.f[1]);
  assert.equal(rows.length, 5); const stage = footOfName(p, 'stage');
  rows.forEach((r, k) => { assert.ok(r.f[1] > stage[3], `第 ${k} 排在舞台前面`); assert.ok(near(r.seat, k * ROW_RISE + 0.24), `第 ${k} 排的座位高度`); if (k) assert.ok(rows[k - 1].f[3] <= r.f[1] + 1e-6, '排和排不叠在一起'); });
  /* 每一排的座位都朝着舞台：座位、椅背、坐的人；人坐的高度跟着这一排的台阶走 */
  ROW_Z.forEach((z, k) => {
    const here = all.filter((s) => sitting(s) && near(s.z, z));
    for (const s of here) { assert.ok(near(s.ry || 0, P), '观众面朝舞台'); assert.ok(near(s.y || 0, k * ROW_RISE), `第 ${k} 排的人坐的高度`); assert.ok(SEAT_X.some((x) => near(x, s.x)), '观众坐在座位上'); }
    if (k < 3) assert.equal(here.length, SEAT_X.length, `第 ${k} 排没坐满`); else assert.ok(here.length >= 1 && here.length <= SEAT_X.length / 2, `第 ${k} 排应该零星几位，现在 ${here.length}`);
  });
  /* 屋里同时最多画 24 位背景人：排在最前面的是台上的乐团，然后是前三排 */
  const first8 = p.extras.slice(0, 8); assert.ok(first8.every((s) => (s.y || 0) >= STAGE_H - 1e-9 && inFoot(s, stage)), '背景人排在最前面的是台上的八位');
  const next = p.extras.slice(8, 24); assert.ok(next.every((s) => ROW_Z.slice(0, 3).some((z) => near(z, s.z))), '接下来是前三排的观众');
  assert.ok(new Set(next.map((s) => s.x)).size >= 5 && Math.min(...next.map((s) => s.x)) < -2 && Math.max(...next.map((s) => s.x)) > 2, '前三排画不完的时候也是匀开的');
  /* 包厢：左右墙各一排，挂在 3 米以上，贴着各自的墙 */
  const boxes = named(p, 'box seats', 'ceil'); assert.equal(boxes.length, 2);
  const fs = boxes.map((it) => it.parts.map(partBox)); for (const bs of fs) assert.ok(Math.min(...bs.map((b) => b[1])) >= 3 - 1e-9, '包厢挂得太低');
  assert.ok(fs.some((bs) => Math.min(...bs.map((b) => b[0])) <= -X + 0.01) && fs.some((bs) => Math.max(...bs.map((b) => b[3])) >= X - 0.01), '包厢要一边一排');
  /* 吊灯挂在观众席上方，最低 5 米 */
  for (const it of named(p, 'pendant light')) { const bs = it.parts.map(partBox); assert.ok(Math.min(...bs.map((b) => b[1])) >= 5 && Math.min(...bs.map((b) => b[2])) > stage[3], 'pendant light'); }
  /* 检票员：站着、在两边的过道（座位外面），一左一右，面朝场内 */
  const staff = p.stand.filter((s) => s.staff); const rowX = Math.max(...rows.map((r) => r.f[2]));
  assert.ok(staff.every((s) => !s.a && Math.abs(s.x) > rowX + 0.5 && s.z > stage[3] && facing(s, 0, s.z)), '检票员在过道里'); assert.ok(staff.some((s) => s.x < 0) && staff.some((s) => s.x > 0), '一边一位');
  /* 背景人一共四十多位：前三排坐满的 36 位、台上的 8 位，加上后两排和找座的 */
  assert.ok(p.extras.length > 40);
});

test('一间一个样子：占地家具的名字和全城别的每一间都不一样，两间之间也不一样；摆法也和全城每一间不同', () => {
  const mine = new Set(VARIANTS.map(nm)), sigs = VARIANTS.map((v) => stdSig(planOf(v))), shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.notEqual(sigs[0], sigs[1]); assert.notEqual(shapes[0], shapes[1]);
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const p = roomPlan(r, 0), s = stdSig(p);
    assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和这两间的一间一模一样：${s}`); assert.ok(!shapes.includes(shapeOf(p)), `${refKey(r)} 的摆法和这两间的一间一样`); }
  /* 不再是原来那间 5 个书架的小阅览室，也不是电影院 */
  assert.ok(!stdSig(planOf('grand')).split('|').includes('study seat')); assert.ok(!stdSig(planOf('concert')).split('|').includes('seat row'));
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家站位至少三个，第 0 个在门这一侧的前排；图书馆的书架排得上“翻两页”', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), n = nm(v), ws = wallSpots(p), fs = floorSpots(p), bigs = [...bigPropsFor(p.kind), ...SIGN_PROPS], smalls = smallPropsFor(p.kind);
    assert.ok(ws.length >= 1, n + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${n} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${n}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${n}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.ok(vs.length >= 3, n + ' 的玩家站位 ' + vs.length); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${n} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.ok(vm.length >= 3, n + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${n} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    assert.ok(spotsOf(p).length <= 6 && spotsOf(m).length <= 6, n + ' 能用的点');
  }
  /* roomUse.test.ts 要每间屋子都有事可做。规格叫“高书架”，这里叫“书架”：屋里能做的事（roomUse.ts）认的是“书架”，叫别的名字就翻不了书；音乐厅过道边的长椅能坐一会儿 */
  assert.ok(spotsOf(planOf('grand')).some((s) => s.thing.n === 'bookshelf' && s.thing.label === 'Flip a few pages'), '图书馆的书架排不上“翻两页”');
  assert.ok(spotsOf(planOf('concert')).some((s) => s.thing.n === 'seating bench' && s.thing.label === 'Sit a while'), '音乐厅的长椅排不上“坐一会儿”');
});

/* 接上以后才跑：ROOM_REFS 里有了这两间（总装的人改完 venues.ts、venueRooms.ts、data.ts、spots.ts） */
const wired = VARIANTS.every((v) => ROOM_REFS.some((r) => r.kind === MINE[v].kind && r.v === v));
test('接上以后：roomPlan 搭出来的就是这两间；图书馆一到是新的大图书馆，“这栋楼里还有”是音乐厅，卡上的事照样能做', { skip: !wired }, () => {
  for (const v of VARIANTS) for (const seed of [0, 7]) assert.equal(fingerprint(roomPlan({ kind: MINE[v].kind, v }, seed)), fingerprint(planOf(v)), `roomPlan(${nm(v)}, ${seed}) 不是这一间`);
  const lib = insideOfPlace('library', 'library'); assert.ok(lib); assert.deepEqual([lib.kind, lib.v, lib.title], ['library', 'grand', 'Reference Library']);
  const trip = roomOfPlace('trip_library'); assert.ok(trip); assert.deepEqual([trip.kind, trip.v], ['library', 'grand'], '打车到“图书馆 · 音乐厅”也是这一间');
  /* The sixty places (budget.ts): the library landmark is retired, so there is no library scene and no "also in this building" any more.
     The two rooms and their place cards stay in code (unreachable on purpose), and still resolve to these two rooms. */
  assert.equal((SPOTS as Record<string, unknown>).library, undefined, 'the library landmark is retired'); assert.deepEqual(otherPlaces('library', 'library'), []);
  const hall = insideOfPlace('library', 'concert'); assert.ok(hall); assert.deepEqual([hall.kind, hall.v, hall.title], ['cinema', 'concert', 'Concert Hall']);
  /* 2026-11-27: the concert hall went with the library landmark (budget.ts). Its card and room stay in the data, but the act "u_concert" belonged to the retired landmark and is gone, so the card lists no acts */
  const def = PLACE_DEFS.concert; assert.ok(def && !def.acts?.length, 'the concert hall card is still there, with no act left on it');
  /* With the landmark gone its row in spots.ts no longer overlays the card: the library card keeps its own things to do (studying), the afternoon at the library stays on the trip card */
  assert.ok(PLACE_DEFS.library.acts?.includes('study'), '图书馆照样能自习'); assert.ok(PLACE_DEFS.trip_library.acts?.includes('t_library') && ACTS.t_library, '泡一下午');
  /* 街上的电影院、别处的书吧还是原来那两间 */
  assert.ok(roomPlan({ kind: 'cinema' }, 0).items.some((it) => it.n === 'seat row')); assert.ok(roomPlan({ kind: 'library' }, 0).items.some((it) => it.n === 'study seat'));
  assert.equal(ROOM_SOUND.library, 'quiet', '图书馆里是安静的');
});

/* 背景声按变体走要等门上的招牌那一批（M8）把 soundOf 接进 venues.ts；没接就跳过 */
const soundOf = (VENUES as unknown as { soundOf?: (kind: RoomKind, v?: string) => string }).soundOf;
test('接上以后：音乐厅里听到的是音乐，图书馆是安静的，街上的电影院还是电影院的声音', { skip: !wired || !soundOf }, () => {
  assert.ok(soundOf);
  assert.equal(soundOf('cinema', 'concert'), 'music'); assert.equal(soundOf('library', 'grand'), 'quiet'); assert.equal(soundOf('cinema'), ROOM_SOUND.cinema);
});
