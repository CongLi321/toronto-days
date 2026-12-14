// 摆设库（roomProps.ts）守不守规矩：件数和名字对得上清单；尺寸、零件数不超；编号、名字、那一小句话不重样；任意两件长得不一样（去掉颜色也不一样）；
// 自己身上没有会闪的面，转到哪面墙边、左右镜像以后也没有；每种屋子都有够用的几件；文字里没有品牌、烟、赌。
// 这里量的是每件东西在自己坐标里的样子，外加一间空屋子里的几种摆法。放进 78 间真屋子的每个空位再逐份查，是 roomDress.test.ts 的事。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR_NAMES, CHAINS } from './brands';
import { P, at, bx, type Part, type V3 } from './roomKit';
import { BIG_PROPS, DOOR_MATS, PROP_CLASS, PROP_LIMIT, SIGN_PROPS, SMALL_PROPS, bigPropsFor, propById, propClass, propItem, smallPropsFor, type RoomProp } from './roomProps';
import { boxOf, footOf } from './venueRooms';
import { PLACE_ROOM, ROOM_KINDS, roomOfSign } from './venues';

const EVERY: RoomProp[] = [...BIG_PROPS, ...SMALL_PROPS, ...DOOR_MATS, ...SIGN_PROPS];
const TURNS = [0, P / 2, P, -P / 2];
/* 钓台是今晚新加的屋子：不管 ROOM_KINDS 那边加没加上，这里都要把它算进去 */
const KINDS: string[] = [...new Set<string>([...ROOM_KINDS, 'pier'])];
const names = (list: readonly RoomProp[]) => list.map((p) => p.name);
const r3 = (n: number | undefined) => Math.round((n || 0) * 1000) / 1000;
/** 一件东西写成一行字（零件排好序）：两件东西这一行一样，画出来就一样。col：带不带颜色和发不发亮 */
const shape = (parts: Part[], col: boolean) => parts.map((x) => `${x.g} ${x.p.map(r3)} ${x.s.map(r3)} rot ${r3(x.rx)},${r3(x.ry)},${r3(x.rz)}` + (col ? ` ${x.c}${x.glow ? '*' : ''}` : '')).sort().join('；');
/** 一组零件合起来的外包盒 [x0, y0, z0, x1, y1, z1] */
const span = (parts: Part[]): number[] => { const bs = parts.map(boxOf); return [0, 1, 2].map((i) => Math.min(...bs.map((b) => b[i]))).concat([3, 4, 5].map((i) => Math.max(...bs.map((b) => b[i])))); };

// ── “会闪”的判断：和 venues.test.ts「不闪」那一条是同一组数（只查镜头看得到的面：顶面、朝镜头的正面、左右两个侧面） ──
interface Bx { n: string; c: string; b: number[] }
const square = (p: Part) => !p.rx && !p.rz && Math.abs(Math.sin((p.ry || 0) * 2)) < 1e-6;
const boxesOf = (n: string, parts: Part[]): Bx[] => parts.filter((x) => x.g === 'box' && square(x)).map((x, i) => ({ n: `${n}#${i}`, c: x.c + (x.glow ? '*' : ''), b: boxOf(x) }));
/** 一间空屋子的地板和三面墙 */
const shell = (w: number, d: number, h: number): Bx[] => [{ n: 'floor', c: 'floor', b: [-w / 2, -0.2, -d / 2, w / 2, 0, d / 2] }, { n: 'back wall', c: 'wall', b: [-w / 2 - 0.2, 0, -d / 2 - 0.2, w / 2 + 0.2, h, -d / 2] },
  { n: 'left wall', c: 'wall', b: [-w / 2 - 0.2, 0, -d / 2, -w / 2, h, d / 2] }, { n: 'right wall', c: 'wall', b: [w / 2, 0, -d / 2, w / 2 + 0.2, h, d / 2] }];
function flashes(boxes: Bx[], w: number): string[] {
  const bad: string[] = [];
  for (let i = 0; i < boxes.length; i++) for (let k = i + 1; k < boxes.length; k++) {
    const A = boxes[i], B = boxes[k]; if (A.c === B.c) continue;
    for (const [ax, side] of [[1, 3], [2, 3], [0, 0], [0, 3]]) {
      if (Math.abs(A.b[ax + side] - B.b[ax + side]) > 0.0025) continue;
      if (ax === 0 && Math.abs(Math.abs(A.b[ax + side]) - w / 2) < 0.003) continue; /* 贴在左右墙上的那一面，看不到 */
      const [u, v] = [0, 1, 2].filter((x) => x !== ax), ou = Math.min(A.b[u + 3], B.b[u + 3]) - Math.max(A.b[u], B.b[u]), ov = Math.min(A.b[v + 3], B.b[v + 3]) - Math.max(A.b[v], B.b[v]);
      if (ou > 0.02 && ov > 0.02) bad.push(`${A.n} 和 ${B.n} 有一个面贴在一起 (${'xyz'[ax]}=${A.b[ax + side].toFixed(3)})`);
    }
  }
  return bad;
}
/* 一间空屋子，尺寸故意取得不整，免得哪件东西的面碰巧落在整数上 */
const W = 9.3, D = 7.7, H = 3.3;

test('清单：12 件大件、8 件小件、6 种地垫、14 件招牌件（定稿 8 件 + 太古广场六栋各一件），名字和顺序对得上', () => {
  assert.deepEqual(names(BIG_PROPS), ['Money tree', 'areca palm', 'water cooler', 'Standing fan', 'tower air conditioner', 'lucky cat cabinet', 'newspaper rack', 'fish tank cabinet', 'Floor lamp', 'vending machine', 'old chest freezer', 'fire hose cabinet']);
  assert.deepEqual(names(SMALL_PROPS), ['umbrella stand', 'pothos plant stand', 'cardboard box pile', 'stool and teapot', 'mop and bucket', 'guitar stand', 'suitcase', 'recycling bins']);
  assert.deepEqual(names(DOOR_MATS), ['red doormat', 'brown doormat', 'grey doormat', 'green doormat', 'blue doormat', 'black doormat']);
  assert.deepEqual(names(SIGN_PROPS), ['observation deck ticket desk', 'revolving restaurant sign', 'trophy case', 'globe', 'key cabinet', 'grandfather clock', 'info desk', 'old ticket booth', 'instrument cart', 'security camera display pole', 'vintage phone display case', 'ring light', 'humanoid robot', 'aerial photo lightbox']);
  /* 编号是存进装扮和点名表里的，钉住：改了它，已经分到这件东西的楼就换了样子 */
  assert.deepEqual(BIG_PROPS.map((p) => p.id), ['moneytree', 'palm', 'cooler', 'fan', 'aircon', 'luckycat', 'newsrack', 'fishtank', 'floorlamp', 'vending', 'freezer', 'firebox']);
  assert.deepEqual(SMALL_PROPS.map((p) => p.id), ['umbrella', 'pothos', 'boxes', 'stoolpot', 'mop', 'guitar', 'suitcase', 'bins']);
  assert.deepEqual(DOOR_MATS.map((p) => p.id), ['mat_red', 'mat_coir', 'mat_grey', 'mat_green', 'mat_blue', 'mat_black']);
  assert.deepEqual(SIGN_PROPS.map((p) => p.id), ['sig_tickets', 'sig_revolve', 'sig_trophy', 'sig_globe', 'sig_keys', 'sig_clock', 'sig_info', 'sig_booth', 'sig_scope', 'sig_cams', 'sig_oldphones', 'sig_ringlight', 'sig_robot', 'sig_aerial']);
  for (const [list, size, layer] of [[BIG_PROPS, 'big', 'std'], [SMALL_PROPS, 'small', 'std'], [DOOR_MATS, 'mat', 'flat'], [SIGN_PROPS, 'sign', 'std']] as const)
    for (const p of list) { assert.equal(p.size, size, p.name); assert.equal(p.layer, layer, p.name + ' 算哪一层'); }
  /* 招牌件和大件是同一个尺寸上限：同一套找空位、同一套检查管得住 */
  assert.deepEqual(PROP_LIMIT.sign, PROP_LIMIT.big); assert.deepEqual(PROP_LIMIT.big, { w: 0.72, d: 0.72, h: 1.85, parts: 14 });
  assert.deepEqual(PROP_LIMIT.small, { w: 0.5, d: 0.5, h: 1.1, parts: 10 }); assert.deepEqual(PROP_LIMIT.mat, { w: 0.9, d: 0.6, h: 0.05, parts: 2 });
});

test('尺寸和零件数不超：转四个方向都不出自己那个盒子，底在地上，零件数在预算里', () => {
  const bad: string[] = [], e = 1e-9;
  for (const p of EVERY) {
    const lim = PROP_LIMIT[p.size], parts = p.parts();
    if (parts.length < 2 || parts.length > lim.parts) bad.push(`${p.name}:${parts.length} 个零件，上限 ${lim.parts}`);
    for (const x of parts) {
      if (![...x.p, ...x.s, x.rx || 0, x.ry || 0, x.rz || 0].every((n) => Number.isFinite(n)) || x.p.length !== 3 || x.s.length !== 3) bad.push(`${p.name}：有零件的位置或者尺寸不是数`);
      if (!x.s.every((n) => n > 0)) bad.push(`${p.name}：有零件的大小不是正数`);
      if (!/^#[0-9a-f]{6}$/.test(x.c)) bad.push(`${p.name}：颜色 ${x.c} 写得不对`);
      if (!['box', 'cyl', 'sph'].includes(x.g)) bad.push(`${p.name}：没有 ${x.g} 这种形状`);
    }
    TURNS.forEach((ry, k) => {
      const b = span(at(parts, 0, 0, ry)), [hw, hd] = k % 2 ? [lim.d / 2, lim.w / 2] : [lim.w / 2, lim.d / 2];
      if (b[0] < -hw - e || b[3] > hw + e || b[2] < -hd - e || b[5] > hd + e) bad.push(`${p.name}：转 ${k} 次以后占地 [${[b[0], b[2], b[3], b[5]].map((n) => n.toFixed(3))}] 出了 ${lim.w} × ${lim.d} 的盒子`);
      if (b[4] > lim.h + e) bad.push(`${p.name}：高 ${b[4].toFixed(3)}，上限 ${lim.h}`);
      if (b[1] < -e) bad.push(`${p.name}：陷进了地板 ${b[1].toFixed(3)}`); if (b[1] > 0.01) bad.push(`${p.name}：底没落在地上（离地 ${b[1].toFixed(3)})`);
    });
    /* 太小的东西在手机上看不出来，等于没摆 */
    const b = span(parts);
    if ((p.size === 'big' || p.size === 'sign') && (b[4] < 0.8 || Math.min(b[3] - b[0], b[5] - b[2]) < 0.3)) bad.push(`${p.name}：大件太小了`);
    if (p.size === 'small' && (b[4] < 0.4 || Math.max(b[3] - b[0], b[5] - b[2]) < 0.3)) bad.push(`${p.name}：小件太小了`);
  }
  assert.deepEqual(bad, []);
  /* 一间屋子最多多 26 个零件（14 + 10 + 2）：最大的屋子 551 个，上限 900 */
  const most = (list: readonly RoomProp[]) => Math.max(...list.map((p) => p.parts().length));
  assert.ok(most([...BIG_PROPS, ...SIGN_PROPS]) + most(SMALL_PROPS) + most(DOOR_MATS) <= 26);
});

test('地垫：正好 0.9 × 0.6、两个零件、贴着地，顶面避开屋里现成的贴地东西', () => {
  for (const m of DOOR_MATS) {
    const parts = m.parts(), [base, inner] = parts.map(boxOf); assert.equal(parts.length, 2, m.name); assert.ok(parts.every((x) => x.g === 'box' && square(x)), m.name);
    assert.deepEqual(footOf({ n: m.name, layer: 'flat', parts }).map(r3), [-0.45, -0.3, 0.45, 0.3], m.name + ' 的占地');
    assert.ok(base[4] <= 0.05 && inner[4] <= 0.05 && base[1] > 0 && inner[1] > 0, m.name + ' 要贴地、不高过 0.05');
    /* 屋里现成的贴地东西顶面在 0.016、0.022、0.03（Rm.flat 的三种写法）：差不到 2.5 毫米、又叠在一起，就会闪 */
    for (const top of [base[4], inner[4]]) for (const other of [0, 0.016, 0.022, 0.03]) assert.ok(Math.abs(top - other) > 0.004, `${m.name} 的顶面 ${top} 离 ${other} 太近`);
    assert.ok(inner[4] - base[4] > 0.004, m.name + ' 的花样要比底高出一截');
    assert.ok(inner[0] - base[0] > 0.02 && base[3] - inner[3] > 0.02 && inner[2] - base[2] > 0.02 && base[5] - inner[5] > 0.02, m.name + ' 的花样四边要缩在底里面');
    assert.notEqual(parts[0].c, parts[1].c, m.name + ' 的花样和底要两个颜色');
  }
  assert.equal(new Set(DOOR_MATS.map((m) => m.parts()[0].c)).size, 6, '六种地垫六个底色');
});

test('编号、名字、那一小句话都不重样；文字是简体中文的短句，没有品牌、烟、赌', () => {
  for (const key of ['id', 'name', 'note'] as const) assert.equal(new Set(EVERY.map((p) => p[key])).size, EVERY.length, key + ' 有重样的');
  assert.equal(EVERY.length, 40);
  /* 品牌：街上那些连锁店和车的真名字，加上几家做饮料、电器的和点了名的那几栋楼背后的公司 */
  const brands = [...Object.values(CHAINS).flatMap((c) => [c.sign.split(' · ')[0], c.short || '']), ...Object.values(CAR_NAMES).map((c) => c[0].split(' · ')[0]),
    'Coca-Cola', 'Coke', 'Pepsi', 'Dasani', 'Nestea', 'Gatorade', 'Red Bull', 'Canada Dry', 'Samsung', 'Whirlpool', 'Dyson', 'Honeywell', 'Huawei', 'Tencent', 'Shopify', 'Xiaomi', 'DJI', 'Harbour Castle', 'Rogers', 'Loblaw'].filter((s) => s.length >= 2);
  assert.ok(brands.length >= 40);
  for (const p of EVERY) {
    assert.match(p.id, /^[a-z][a-z0-9_]{2,15}$/, p.id);
    assert.match(p.name, /^[A-Za-z]+( [a-z]+){0,3}$/, p.name + '：名字只用英文单词，一到四个词'); assert.ok(p.name.length >= 4 && p.name.length <= 28, p.name);
    assert.match(p.note, /^[a-z]+( [a-z-]+){1,10}$/, p.note + '：那一小句话是小写的英文短语，不带标点'); assert.ok(p.note.length >= 10 && p.note.length <= 52, p.note);
    const text = p.id + p.name + p.note;
    for (const b of brands) assert.ok(!text.includes(b), `${p.name} 的文字里有品牌「${b}"`);
    assert.ok(!/cigar|smok|tobacco|gambl|mahjong|poker|\bdice\b|casino|lottery|slot machine|\bchips\b/i.test(text), p.name + ' 的文字里有烟或者赌具');
  }
  /* 定稿里写了原话的那几句 */
  assert.equal(propById('fishtank')?.note, 'a tank of lucky fish');
  assert.deepEqual(SIGN_PROPS.map((p) => p.note), ['a ticket desk for the observation deck in the lobby', 'a sign pointing to the revolving restaurant', 'a case full of trophies by the wall', 'a big globe on display', 'a key cabinet by the wall', 'a grandfather clock by the wall', 'an info desk by the entrance', 'an old-style ticket booth',
    'an oscilloscope glowing on a cart', 'a few security cameras hanging on a pole', 'a case packed with vintage phones', 'a ring light on a stand', 'a humanoid robot standing by', 'an aerial photo in a lightbox']);
  /* 露天的夜市和钓台不一定有墙：它们用得到的那几件，话里不说“墙边” */
  for (const kind of ['nightmkt', 'pier']) for (const p of [...bigPropsFor(kind), ...smallPropsFor(kind)]) assert.ok(!/wall/i.test(p.note), `${kind} 用的${p.name}说了“墙边”`);
  /* 小件摆在地上哪个空位是装扮定的，话里不替它说在门边、墙边 */
  for (const p of SMALL_PROPS) assert.ok(!/door|wall|corner/i.test(p.note), p.name + ' 的话里说了位置');
  for (const m of DOOR_MATS) assert.equal(m.note, `a ${m.name} at the door`);
});

test('任意两件的零件不一样：带颜色不一样，去掉颜色也不一样；每次拿到的是新的一份', () => {
  for (const col of [true, false]) {
    const seen = new Map<string, string>();
    for (const p of EVERY) { const s = shape(p.parts(), col), other = seen.get(s); assert.ok(!other, `${p.name} 和 ${other}${col ? '' : '去掉颜色以后'}长得一模一样`); seen.set(s, p.name); }
    assert.equal(seen.size, 40);
  }
  /* 零件的个数加占地、高度也拉得开：不是靠一两毫米的差别凑出来的“不一样” */
  const rough = new Set(EVERY.map((p) => { const parts = p.parts(), b = span(parts); return `${parts.length} ${(b[3] - b[0]).toFixed(2)} ${b[4].toFixed(2)} ${(b[5] - b[2]).toFixed(2)}`; }));
  assert.equal(rough.size, 40 - 5, '除了六种地垫（同一个占地和高度），别的每件的零件数、长宽高凑起来都不一样');
  for (const p of EVERY) {
    const a = p.parts(), b = p.parts(); assert.notEqual(a, b, p.name); assert.deepEqual(a, b, p.name); assert.ok(a.every((x, i) => x !== b[i] && x.p !== b[i].p && x.s !== b[i].s), p.name + ' 两次拿到的零件是同一个对象');
    a[0].p[0] += 5; a[0].c = '#000000'; a.pop(); assert.deepEqual(p.parts(), b, p.name + '：改了拿到手的那一份，库里的也跟着变了');
  }
});

test('不闪：一件东西自己身上、和地板、和墙，都没有两个颜色不一样的面贴在同一个平面上（四个朝向、三面墙边、门里面）', () => {
  /* 先确认这个检查认得出毛病：柜子正面嵌一块和柜面齐平的门板（正面同一个平面），顶上嵌一块和顶面齐平的垫子（顶面同一个平面）；门板凸出 4 毫米、垫子高出 3 厘米就没事 */
  const body = bx(0, 0, 0, 0.6, 0.8, 0.4, '#8a2b22'), flawed = [body, bx(0, 0.1, 0.1, 0.5, 0.6, 0.2, '#a8382c'), bx(0, 0.7, 0, 0.3, 0.1, 0.3, '#d32f2f')];
  assert.deepEqual(flashes(boxesOf('坏柜子', flawed), W).map((s) => s.slice(-9)), ['(z=0.200)', '(y=0.800)']);
  assert.deepEqual(flashes(boxesOf('好柜子', [body, bx(0, 0.1, 0.201, 0.5, 0.6, 0.006, '#a8382c'), bx(0, 0.8, 0, 0.3, 0.03, 0.3, '#d32f2f')]), W), []);
  assert.ok(flashes([...boxesOf('浮在地上', [bx(0, -0.3, 0, 0.5, 0.3, 0.5, '#123456')]), ...shell(W, D, H)], W).length >= 1, '顶面和地板齐平的也要认得出');
  const bad: string[] = [], room = shell(W, D, H);
  const tryAt = (p: RoomProp, x: number, z: number, ry: number, what: string) => {
    const it = propItem(p, x, z, ry), f = footOf(it);
    if (f[0] < -W / 2 || f[2] > W / 2 || f[1] < -D / 2 || f[3] > D / 2) bad.push(`${p.name}(${what}）出了屋子`);
    for (const s of flashes([...boxesOf(p.name, it.parts), ...room], W)) bad.push(`${what}:${s}`);
  };
  for (const p of EVERY) {
    TURNS.forEach((ry, k) => tryAt(p, 0.13, 0.37, ry, `屋子中间转 ${k} 次`));
    if (p.size === 'mat') { tryAt(p, W / 2 - 0.4, 1.85, P / 2, '右墙的门里面'); tryAt(p, -W / 2 + 0.4, 1.85, -P / 2, '镜像以后左墙的门里面'); continue; }
    /* 装扮的摆法：盒子离墙 0.24 米，正面朝屋里 */
    const off = 0.24 + PROP_LIMIT[p.size].w / 2;
    tryAt(p, 0.4, -D / 2 + off, 0, '贴后墙'); tryAt(p, -W / 2 + off, 0.4, P / 2, '贴左墙'); tryAt(p, W / 2 - off, 0.4, -P / 2, '贴右墙');
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('左右镜像：照装扮的规则（x 取反、ry 取反、rz 取反）翻过去，每个零件的外包盒正好是左右对调', () => {
  const mirror = (x: Part): Part => { const p: V3 = [-x.p[0], x.p[1], x.p[2]]; return { ...x, p, ...(x.ry ? { ry: -x.ry } : {}), ...(x.rz ? { rz: -x.rz } : {}) }; };
  let tilted = 0;
  for (const p of EVERY) for (const ry of TURNS) for (const x of at(p.parts(), 0.7, -0.3, ry)) {
    const b = boxOf(x), m = boxOf(mirror(x)), want = [-b[3], b[1], b[2], -b[0], b[4], b[5]];
    assert.ok(m.every((n, i) => Math.abs(n - want[i]) < 1e-9), `${p.name} 有个零件镜像以后不是左右对调`);
    if (x.rx || x.rz) tilted++;
  }
  assert.ok(tilted >= 40, '库里有斜着放的零件（伞、叶子、杂志），这条规则对它们也要成立');
});

test('每种屋子都有够用的几件：至少 4 件大件、3 件小件；分类和定稿的表一致；夜市、钓台、地铁站、市场各有各的单子', () => {
  /* 定稿第 4 节的分类表 */
  const table: Record<string, string> = { shop: 'eatery cafe shop market salon pet showroom studio nightmkt mahjong bar ktv netbar garage depot', public: 'office lobby bank hall clinic class library control mall hotel cinema arena gym bath metro workshop factory',
    Housing: 'home dorm inn', quiet: 'court temple museum' };
  let n = 0; for (const [cls, list] of Object.entries(table)) for (const k of list.split(' ')) { assert.equal(propClass(k), cls, k); n++; }
  assert.equal(n, 38);
  for (const k of KINDS) assert.ok(PROP_CLASS[k], `${k} 这种屋子还没分类（店、公、住、静）`);
  assert.equal(propClass('pier'), 'shop'); assert.equal(propClass('还没有的屋子'), 'public', '没分类的先按“公”配');
  /* 每件适合哪几类 */
  const fits: [string, string][] = [['Money tree', 'shop public Housing'], ['areca palm', 'shop public Housing quiet'], ['water cooler', 'shop public Housing'], ['Standing fan', 'shop public Housing'], ['tower air conditioner', 'shop public Housing quiet'], ['lucky cat cabinet', 'shop'], ['newspaper rack', 'shop public quiet'], ['fish tank cabinet', 'shop public Housing'], ['Floor lamp', 'shop Housing quiet'], ['vending machine', 'shop public'], ['old chest freezer', 'shop'], ['fire hose cabinet', 'shop public quiet'],
    ['umbrella stand', 'shop public Housing quiet'], ['pothos plant stand', 'shop public Housing quiet'], ['cardboard box pile', 'shop public Housing'], ['stool and teapot', 'shop Housing'], ['mop and bucket', 'shop public Housing'], ['guitar stand', 'shop Housing'], ['suitcase', 'shop public Housing'], ['recycling bins', 'shop public quiet']];
  assert.deepEqual([...BIG_PROPS, ...SMALL_PROPS].map((p) => [p.name, p.fits.join(' ')]), fits);
  for (const p of DOOR_MATS) assert.equal(p.fits.join(' '), 'shop public Housing quiet', p.name); for (const p of SIGN_PROPS) assert.deepEqual(p.fits, [], p.name + ' 是按门牌点名的，不按类配');
  for (const k of KINDS) {
    const big = bigPropsFor(k), small = smallPropsFor(k);
    assert.ok(big.length >= 4 && big.length <= 12, `${k} 的大件 ${big.length} 件`); assert.ok(small.length >= 3 && small.length <= 8, `${k} 的小件 ${small.length} 件`);
    assert.ok(big.every((p) => p.size === 'big') && small.every((p) => p.size === 'small'), k);
    /* 顺序就是库里的顺序：编号拆出来的“第几件”靠它 */
    assert.deepEqual(big, BIG_PROPS.filter((p) => big.includes(p)), k); assert.deepEqual(small, SMALL_PROPS.filter((p) => small.includes(p)), k);
    assert.deepEqual(bigPropsFor(k), big); assert.notEqual(bigPropsFor(k), big, '每次给一张新的单子，别人改了也不碍事');
    /* 库这一头够不够用：哪怕只有一个贴墙空位、一个地面空位、没有地垫，镜像 × 大件 × 小件 × 30 种颜色也过 256 */
    assert.ok(2 * big.length * small.length * 30 >= 256, k);
  }
  const count = (k: string) => [bigPropsFor(k).length, smallPropsFor(k).length];
  assert.deepEqual(count('eatery'), [12, 8]); assert.deepEqual(count('office'), [9, 6]); assert.deepEqual(count('home'), [7, 7]); assert.deepEqual(count('museum'), [5, 3]);
  /* 露天的夜市只用这五件；地铁站不用发财树和鱼缸柜 */
  assert.deepEqual(names(bigPropsFor('nightmkt')), ['areca palm', 'Standing fan', 'vending machine', 'old chest freezer', 'fire hose cabinet']); assert.equal(smallPropsFor('nightmkt').length, 8);
  assert.deepEqual(names(bigPropsFor('metro')), ['areca palm', 'water cooler', 'Standing fan', 'tower air conditioner', 'newspaper rack', 'vending machine', 'fire hose cabinet']); assert.deepEqual(smallPropsFor('metro'), smallPropsFor('office'));
  /* 钓台照夜市的办法，只用露天合适的几件 */
  assert.deepEqual(names(bigPropsFor('pier')), ['areca palm', 'vending machine', 'old chest freezer', 'fire hose cabinet']); assert.deepEqual(names(smallPropsFor('pier')), ['umbrella stand', 'stool and teapot', 'mop and bucket', 'recycling bins']);
  /* 市场（太古广场档口楼、电子 / 黄金 / 海鲜 / 服装市场）：别的照店的单子，只是不摆吉他架；别的店照旧摆得上 */
  assert.deepEqual(names(smallPropsFor('market')), ['umbrella stand', 'pothos plant stand', 'cardboard box pile', 'stool and teapot', 'mop and bucket', 'suitcase', 'recycling bins']); assert.deepEqual(bigPropsFor('market'), bigPropsFor('eatery')); assert.ok(names(smallPropsFor('eatery')).includes('guitar stand'));
  /* 人家：招财猫柜、报刊架、自动售货机、旧冰柜、消防柜不进家门 */
  assert.deepEqual(names(bigPropsFor('home')), ['Money tree', 'areca palm', 'water cooler', 'Standing fan', 'tower air conditioner', 'fish tank cabinet', 'Floor lamp']);
});

test('按编号找、放进屋里：出来的是一件现成的家具，名字是中文名，位置和朝向对', () => {
  for (const p of EVERY) assert.equal(propById(p.id), p); assert.equal(propById('没有这个'), undefined); assert.equal(propById(''), undefined);
  const tank = propById('fishtank')!, it = propItem(tank, 2, -3), own = footOf({ n: 'x', layer: 'std', parts: tank.parts() });
  assert.equal(it.n, 'fish tank cabinet'); assert.equal(it.layer, 'std'); assert.equal(it.parts.length, tank.parts().length);
  assert.deepEqual(footOf(it).map(r3), [own[0] + 2, own[1] - 3, own[2] + 2, own[3] - 3].map(r3));
  assert.equal(propItem(DOOR_MATS[0], 0, 0).layer, 'flat'); assert.equal(propItem(DOOR_MATS[0], 0, 0).n, 'red doormat');
  /* 正面朝 +z：鱼缸柜的门板、售货机的橱窗都在 +z 那一面。贴左墙转 P/2 以后朝 +x（屋里），贴右墙转 -P/2 以后朝 -x */
  const front = (parts: Part[]) => { const thin = parts.filter((x) => x.g === 'box' && Math.min(x.s[0], x.s[2]) <= 0.006); assert.ok(thin.length >= 2); return [Math.min(...thin.map((x) => x.p[0])), Math.min(...thin.map((x) => x.p[2]))]; };
  for (const id of ['fishtank', 'vending', 'aircon', 'freezer', 'firebox', 'sig_booth', 'sig_scope']) {
    const p = propById(id)!;
    assert.ok(front(p.parts())[1] > 0.1, p.name + ' 的面板要在正面'); assert.ok(front(propItem(p, 0, 0, P / 2).parts)[0] > 0.1, p.name + ' 贴左墙时面板朝屋里');
    assert.ok(Math.max(...propItem(p, 0, 0, -P / 2).parts.filter((x) => x.g === 'box' && Math.min(x.s[0], x.s[2]) <= 0.006).map((x) => x.p[0])) < -0.1, p.name + ' 贴右墙时面板朝屋里');
  }
});

test('招牌件：十四处各一件，每件写着是给哪个地方的，那个地方进去确实是说的那种屋子', () => {
  assert.deepEqual(SIGN_PROPS.map((p) => p.home), [{ place: 'trip_pingan' }, { place: 'trip_guomao' }, { place: 'sp_tencent' }, { place: 'sp_skycity' }, { place: 'estatedesk' }, { place: 'station' }, { place: 'sp_luohuport' }, { district: 'gankeng', sign: 'Mini Train Station' },
    { place: 'market' }, { district: 'hqb', sign: 'PC & Gaming' }, { place: 'phones' }, { district: 'hqb', sign: 'Phone Cases' }, { district: 'hqb', sign: 'Toys & Gifts' }, { district: 'hqb', sign: 'RC & Drones' }]);
  const room = (place: string) => { const r = PLACE_ROOM[place]; assert.ok(r, place + ' 不是一个有屋子的场所'); return r.kind + (r.v ? '/' + r.v : ''); };
  for (const place of ['trip_pingan', 'trip_guomao', 'sp_tencent', 'sp_skycity', 'estatedesk']) assert.equal(room(place).split('/')[0], 'lobby', place);
  assert.equal(room('station'), 'hall/station'); assert.equal(room('sp_luohuport'), 'hall/luohu');
  const tiny = roomOfSign('Mini Train Station', 8); assert.deepEqual([tiny.kind, tiny.v], ['hall', 'minitrain']);
  /* 太古广场六件：给的就是那一栋档口楼（每栋一种行当、一间自己的屋子），没有给到别处的电子市场 */
  assert.equal(room('market'), 'market/seg'); assert.equal(room('phones'), 'market/used');
  for (const [sign, v] of [['PC & Gaming', 'hqew'], ['Toys & Gifts', 'yuanwang'], ['Phone Cases', 'acc'], ['RC & Drones', 'drone']]) { const r = roomOfSign(sign, 30); assert.deepEqual([r.kind, r.v], ['market', v], sign); }
  for (const p of [...BIG_PROPS, ...SMALL_PROPS, ...DOOR_MATS]) assert.equal(p.home, undefined, p.name + ' 不是招牌件，不该写给哪个地方');
});
