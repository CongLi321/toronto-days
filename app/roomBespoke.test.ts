// 点了名的地方（roomBespoke.ts）、屋里的名字牌（RoomPlate.tsx），和“游戏里画的就是装扮好的那一份”（Interior.tsx 的 planOf）。
// 点名表：就是那十处（定稿留下的四处 + 太古广场六栋档口楼）、门牌都在名单里、写的都是招牌件而且各给它本来的那个地方；成品里真有那件、整间守规矩、和全城别的楼不重样，那件东西全城只此一件。
// 太古广场六间：各摆一件自己行当的东西，副标题六句各不相同（原来六间都是「墙边一台饮水机，花架上垂着绿萝」），不左右对调。
// 拿掉的四处也钉在这里：那几栋楼换成了自己手搭的屋子，屋里本来就有售票台、旋转餐厅、问询处、售票窗（spec-match.md 第六节第 5 条），只照编号普通地装扮。
// 名字牌：两行字的原话、什么时候只写一行、牌子立在后墙顶上不碰屋里任何东西、镜头让出来的高度装得下它。
// 单独跑：npx tsx --test app/roomBespoke.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { addressOf, allBuildings, buildingAt, shapeTotal, type Building } from './buildings';
import { homeInside, type Inside } from './households';
import { planOf } from './Interior';
import { BESPOKE } from './roomBespoke';
import { PLACE_DEFS } from './data';
import { faults, fingerprint, partBox } from './roomChecks';
import { dialsOf, dressOf, dressPlan, openFloor, roomLine } from './roomDress';
import { PLATE, PLATE_TOP, plateBox, plateLines } from './RoomPlate';
import { SIGN_PROPS, propById, smallPropsFor } from './roomProps';
import { roomPlan, type RoomPlan } from './venueRooms';
import { ROOM_REFS } from './venues';

/** 太古广场六栋档口楼：门牌 → [楼名, 招牌件] */
/* Pacific Mall: the atrium (the place `market`) and the used-phone wing (the place `phones`) carry their place's name; the other four wings carry their sign */
/* 2026-11-27, the sixty places (budget.ts): of the six Pacific Mall wings only the two that are still doors (`market`, `phones`) are on the list; the four sign-only wings are scenery now */
const HQB: Record<string, [string, string]> = { 'p.hqb.market.0': [PLACE_DEFS.market.name, 'sig_scope'], 'p.hqb.phones.0': [PLACE_DEFS.phones.name, 'sig_oldphones'] };
/** 今天定下来的十处：门牌 → 招牌件（定稿留下的四处，加太古广场六栋） */
/* After the sixty places: the table is just the two Pacific Mall doors (the other eight buildings can no longer be entered, see GONE below) */
const KEPT: Record<string, string> = { ...Object.fromEntries(Object.entries(HQB).map(([at, [, id]]) => [at, id])) };
/** 拿掉的四处：门牌 → 原来给它的招牌件（新屋子里已经有同样的东西） */
/* After the sixty places only one of those four rooms can still be entered: the Union Station concourse (hall/luohu), now behind the `port` door on St. Lawrence. It still must not be named (it has its own info desk). */
const DROPPED: Record<string, string> = { 'p.dongmen.port.0': 'sig_info' };
/* Door plates that used to be on the table (or were dropped from it earlier) and whose building is not on the list any more: plate → the sign prop made for it. The props stay in the library, unused. */
const GONE: Record<string, string> = { 'p.tencent.sp_tencent.0': 'sig_trophy', 'p.skycity.sp_skycity.0': 'sig_globe', 'p.estate.estatedesk.0': 'sig_keys', 'p.longhua.station.0': 'sig_clock', 's.hqb.3': 'sig_cams', 's.hqb.4': 'sig_robot', 's.hqb.8': 'sig_ringlight', 's.hqb.10': 'sig_aerial',
  'p.pingan.trip_pingan.0': 'sig_tickets', 'p.guomao.trip_guomao.0': 'sig_revolve', 'p.luohuport.sp_luohuport.0': 'sig_info', 's.gankeng.19': 'sig_booth' };
const listed = (at: string): Building => { const b = buildingAt(at); if (!b) throw new Error('名单上没有这栋楼：' + at); return b; };
const partCount = (p: RoomPlan): number => p.items.reduce((n, it) => n + it.parts.length, 0);

// ── 一、点名表 ──
test('点名表就是那十处：门牌都在名单上，写的都是招牌件，每件只用一次，而且给的就是它本来为之做的那个地方', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(BESPOKE).map(([at, b]) => [at, b.big])), KEPT);
  const used = new Set<string>();
  for (const [at, { big }] of Object.entries(BESPOKE)) {
    const b = listed(at), p = propById(big); if (!p) throw new Error(at + ' 写的招牌件不存在：' + big);
    assert.equal(p.size, 'sign', `${at} 写的 ${big} 不是招牌件`); assert.ok(!used.has(big), big + ' 用了两次'); used.add(big);
    /* 招牌件自己记着是给哪个场所、哪块招牌做的（roomProps.ts 的 home）：门牌对上的必须就是那一家 */
    if (p.home?.place) assert.equal(b.v.place, p.home.place, `${p.name} 是给 ${p.home.place} 做的，不是 ${at}`);
    /* 没挂场所的楼按片区和招牌上的字认：门牌是“街上第几栋”，楼的顺序一变，这里马上对不上 */
    if (p.home?.sign) assert.equal(b.v.title, p.home.sign, `${p.name} 是给「${p.home.sign}」做的，${at} 却是「${b.v.title}"`); if (p.home?.district) assert.equal(b.district, p.home.district, `${p.name} 的片区`);
  }
  assert.equal(SIGN_PROPS.length, 14, '库里 14 件招牌件：定稿的 8 件（拿掉的四件留在库里，只是今天没有楼用）加太古广场六件');
  for (const id of Object.values(DROPPED)) { assert.ok(propById(id), id); assert.ok(!used.has(id), id + ' 已经拿掉了'); }
  /* The sixty places: the buildings that left the list are not on the table either (a row for a building nobody can enter would be dead), and their props are still in the library */
  for (const [at, id] of Object.entries(GONE)) { assert.equal(buildingAt(at), undefined, at + ' can no longer be entered'); assert.ok(!Object.prototype.hasOwnProperty.call(BESPOKE, at), at); assert.equal(propById(id)?.size, 'sign', id); assert.ok(!used.has(id), id); }
  assert.equal(Object.keys(BESPOKE).length + new Set(Object.values(GONE)).size, SIGN_PROPS.length, 'every sign prop is either in use (2) or accounted for as unused (12)');
});

test('拿掉的四处：楼还在名单上，不在点名表里，装扮就是照编号的普通那一份（新屋子里已经有售票台、旋转餐厅、问询处、售票窗）', () => {
  for (const at of Object.keys(DROPPED)) {
    const b = listed(at), d = dressOf(b.v), sign = propById(DROPPED[at]); if (!sign) throw new Error(DROPPED[at]);
    assert.ok(!Object.prototype.hasOwnProperty.call(BESPOKE, at), at + ' 不该再点名');
    assert.equal(fingerprint(d), fingerprint(dressPlan(b.v, b.n, undefined, shapeTotal(b.v) === 1)), at + '：和不点名时的装扮一模一样（只此一栋的不对调，buildings.ts 的 shapeTotal）');
    assert.ok(!d.note.startsWith(sign.note), `${at} 的那句话不该再说「${sign.note}":${d.note}`);
  }
});

// ── 二、点了名的十栋楼的成品 ──
test('点了名的十栋：游戏里画的那一份里有它的招牌件（只有一件），那句话先说它，整间守规矩，和不点名的那一份不一样', () => {
  for (const [at, id] of Object.entries(KEPT)) {
    const b = listed(at), sign = propById(id), d = dressOf(b.v); if (!sign) throw new Error(id);
    assert.equal(planOf(b.v), openFloor(d), at + '：屋里画的就是装扮好的这一份（Interior.tsx 的 planOf）');
    assert.equal(d.items.filter((it) => it.n === sign.name).length, 1, `${at} 里要有一件${sign.name}`);
    assert.ok(d.note.startsWith(sign.note + ', '), `${at} 的那句话：${d.note}`);
    assert.equal(roomLine(b.v), `${addressOf(b.v)} · ${d.note}`); assert.ok(roomLine(b.v).includes(sign.note));
    assert.deepEqual(faults(d, { doorLeft: d.flip }), [], at); assert.ok(partCount(d) <= 900, at + ' 的零件太多');
    assert.equal(d.code, b.n, at + ' 的编号'); assert.notEqual(fingerprint(d, { colours: false }), fingerprint(dressPlan(b.v, b.n, undefined, shapeTotal(b.v) === 1), { colours: false }), at + '：换上招牌件以后形状要变');
  }
});

test('太古广场六栋档口楼：各摆一件自己行当的招牌件，副标题六句各不相同（原来六间都是「墙边一台饮水机，花架上垂着绿萝」）；只此一栋，不左右对调', () => {
  const lines = new Set<string>(), smalls = smallPropsFor('market');
  for (const [at, [title, id]] of Object.entries(HQB)) {
    const b = listed(at), sign = propById(id), d = dressOf(b.v), line = roomLine(b.v); if (!sign) throw new Error(id);
    assert.equal(b.v.title, title, at + ' 是哪一栋'); assert.equal(b.district, 'hqb'); assert.equal(b.v.kind, 'market', title + ' 是电子市场那一种屋子');
    assert.equal(d.items.filter((it) => it.n === sign.name).length, 1, `${title} 里要有一件${sign.name}`);
    /* 副标题：「太古广场 · 第 N 家 · 招牌件那半句，小件那半句」，小件照这栋楼的编号挑 */
    const small = smalls[dialsOf(b.v, b.n).small]; assert.ok(small, title + ' 的小件'); assert.equal(d.note, `${sign.note}, ${small.note}`, title);
    assert.equal(line, `${addressOf(b.v)} · ${sign.note}, ${small.note}`); assert.match(line, /^Pacific Mall · No\. \d+ · /); assert.ok(!line.includes('water cooler'), title + '：' + line);
    assert.equal(shapeTotal(b.v), 1, title + ' 是只此一栋'); assert.equal(d.flip, false, title + '：只此一栋的不左右对调'); assert.deepEqual(faults(d), [], title);
    lines.add(line);
  }
  assert.equal(lines.size, 2, '六间的副标题各不相同：' + [...lines].join(' / ')); /* two wings left that can be entered */
  /* 原话：锦绣是太古广场街上第 3 栋 */
  assert.ok(roomLine(listed('p.hqb.market.0').v).startsWith('Pacific Mall · No. 3 · an oscilloscope glowing on a cart, '), roomLine(listed('p.hqb.market.0').v));
});

test('点了名的十栋和全城别的楼都不重样；它们的招牌件全城只此一件（别的楼、哪一间原装屋子里都没有同名的东西）', () => {
  const all = allBuildings(), seen = new Map<string, string>(), names = Object.values(KEPT).map((id) => propById(id)?.name || id), holders = new Map<string, string[]>();
  for (const b of all) {
    const d = dressOf(b.v), f = fingerprint(d), twin = seen.get(f);
    if (twin && (b.at in KEPT || twin in KEPT)) assert.fail(`${b.at} 和 ${twin} 的图纸一模一样`); seen.set(f, b.at);
    for (const it of d.items) if (names.includes(it.n)) holders.set(it.n, [...(holders.get(it.n) || []), b.at]);
  }
  for (const [at, id] of Object.entries(KEPT)) { const nm = propById(id)?.name || id; assert.deepEqual(holders.get(nm), [at], `${nm} 只在 ${at} 里`); }
  /* 大地图上的楼、买下的小楼用的也是这些原装屋子：原装的里面没有，它们装扮出来也就没有（大件只从普通的 12 件里挑） */
  for (const r of ROOM_REFS) { const p = roomPlan(r, 0); assert.ok(!p.items.some((it) => names.includes(it.n)), `${r.kind}/${r.v || ''} 原装就有招牌件同名的东西`); }
});

// ── 三、名字牌上的字 ──
test('名字牌：第一行是店名（街上招牌的字），第二行是地址；整栋楼的地标只写一行；地图上的楼写地块，买下的小楼写第几栋，地铁站写线路', () => {
  /* 地标本身就是一栋楼：地址就是它的名字，只写一行 */
  /* The sixty places: the examples are kept landmarks now (the two towers used before are retired) */
  assert.deepEqual(plateLines(listed('p.chunsun.sp_chunsun.0').v), ['CN Tower']);
  assert.deepEqual(plateLines(listed('p.bankhall.bank.0').v), ['Bay Street Bank']);
  /* 地标里“这栋楼里还有”的场所：店名加上它在哪 */
  /* (deleted: kept landmarks have no `more` places any more — the property office example cannot occur. A place name that already carries the landmark's name stays on one line:) */
  assert.deepEqual(plateLines(listed('p.hospital.clinic.0').v), ['Sunnybrook Hospital · Walk-in Clinic']);
  /* 街上的楼：游戏里的排号，从 1 数 */
  /* The station hall example is Union Station (the `port` door on St. Lawrence) now that the Finch Station door is closed */
  const north = plateLines(listed('p.dongmen.port.0').v); assert.equal(north[0], 'Union Station'); assert.equal(north[1], 'St. Lawrence Market'); /* 车站的大厅不论“家”，地址只写片区名（buildings.ts 的 numbered） */
  assert.deepEqual(plateLines(listed('p.airport.checkin.0').v), ['Departures', 'Pearson Airport']); assert.match(plateLines(listed('p.dongmen.snack.0').v)[1] || '', /^St\. Lawrence Market · No\. \d+$/);
  /* a place behind a signpost (no building): the district name only; a room reached from another room likewise */
  assert.deepEqual(plateLines(listed('p.meisha.beach.0').v), ['Beach', 'Woodbine Beach']); assert.deepEqual(plateLines(listed('p.airport.gate.0').v), ['Gate', 'Pearson Airport']);
  /* 大地图上的楼、买下的小楼 */
  const tower: Inside = { kind: 'office', id: 't:-336:-1236', title: 'Gulfstream Tech', sub: 'A company in the office tower · come take a look', from: 'map' };
  assert.deepEqual(plateLines(tower), ['Gulfstream Tech', 'Lot 41-17']); assert.deepEqual(plateLines(homeInside(300, true)), ['My house', 'Building 301']);
  /* 地铁站：第二行写这一片现成的线路字样 */
  /* The sixty places: no landmark scene has a metro signpost any more, so no listed building is a transit station; the rule itself (addressOf: a metro room shows the district's line) is still exercised with a hand-made room */
  assert.ok(!allBuildings().some((b) => b.cat === 'spotmetro' || b.v.kind === 'metro'), 'no transit station room can be entered from a scene');
  assert.deepEqual(plateLines({ kind: 'metro', id: 'p:chunsun:metro', title: 'Transit Station', sub: '', from: 'street' }), ['Transit Station', 'Lakeshore West · Union']);
  /* 认不出来的（开发工具里随手编的）：不出现空白和 undefined */
  assert.deepEqual(plateLines({ kind: 'lobby', id: 'zzz', title: '', sub: '', from: 'street' }), ['here']);
  assert.deepEqual(plateLines({ kind: 'shop', id: 'x:随手编的', title: '  试试  ', sub: '随便看看', from: 'street' }), ['试试', '随便看看']);
  /* 名单上每一栋：一到两行，第一行就是屋里顶上那一条的店名，第二行就是地址；每行不超过 16 个字（牌子上放得下） */
  let two = 0;
  for (const b of allBuildings()) {
    const L = plateLines(b.v); assert.ok(L.length === 1 || L.length === 2, b.at); assert.equal(L[0], b.v.title, b.at + ' 的店名');
    if (L.length === 2) { two++; assert.equal(L[1], addressOf(b.v), b.at + ' 的地址'); assert.ok(!L[0].includes(L[1]), b.at); } else assert.ok(b.v.title.includes(addressOf(b.v)), b.at + ' 只写一行的时候地址就在店名里');
    for (const s of L) { assert.ok(s.length >= 3 && s.length <= 36, `${b.at} 的牌子：${s}`); assert.ok(!/undefined|null|NaN/.test(s), s); }
  }
  assert.ok(two > allBuildings().filter((b) => b.cat !== 'spot').length * 0.8, /* a landmark is its own address: one line (17 of them since 2026-11-29) */ `大多数楼的牌子是两行：${two}`);
});

test('名字牌立在后墙顶上：比墙顶高、不碰屋里任何东西（包括会动的），左右各留半米，镜头多让出来的高度装得下它，长宽比和贴图一样', () => {
  assert.equal(PLATE.px / PLATE.py, PLATE.w / PLATE.h, '贴图和牌子一个比例，字不会被拉扁');
  for (const r of ROOM_REFS) {
    const p = roomPlan(r, 0), nm = `${r.kind}/${r.v || ''}`, b = plateBox(p), [x, y, z] = b.pos, bottom = y - b.h / 2, top = y + b.h / 2;
    assert.equal(x, 0, nm); assert.equal(z, -p.d / 2 - 0.1, nm + '：落在后墙正上方'); assert.ok(Math.abs(b.w / b.h - PLATE.w / PLATE.h) < 1e-9, nm);
    assert.ok(bottom >= p.h + 0.04, `${nm}：牌子底边 ${bottom} 要高过墙顶 ${p.h}`); assert.ok(top <= p.h + PLATE_TOP + 1e-9, `${nm}：牌子顶 ${top} 超出了镜头让出来的 ${p.h + PLATE_TOP}`);
    assert.ok(b.w / 2 <= p.w / 2 - 0.5, nm + '：左右各留半米');
    /* 屋里所有零件（家具、挂墙的、挂天花的、会动的东西走到最高处）都在牌子底边以下 */
    const tops = [...p.items.flatMap((it) => it.parts.map((q) => partBox(q)[4])), ...p.movers.flatMap((m) => m.parts.map((q) => partBox(q)[4] + Math.max(m.a[1], m.b[1])))];
    assert.ok(Math.max(...tops) < bottom, `${nm}：有东西高到 ${Math.max(...tops)}，碰到了牌子（底边 ${bottom})`);
  }
});

// ── 四、游戏里画的就是装扮好的那一份 ──
test('屋里画的图纸就是装扮（planOf = dressOf）：街上的店、只挂招牌的楼、地图上的楼、买下的小楼都一样；对调过的门在左墙', () => {
  /* The sixty places: the kinds on the list are door / board / link / spot ('sign', 'plain' and 'work' are no longer produced, buildings.ts) */
  const all = allBuildings(), pick = ['door', 'board', 'link', 'spot'].map((c) => all.find((b) => b.cat === c)).filter((b): b is Building => !!b);
  assert.equal(pick.length, 4); assert.deepEqual([...new Set(all.map((b) => b.cat))].sort(), ['board', 'door', 'link', 'spot']);
  const more: Inside[] = [{ kind: 'office', id: 't:-336:-1236', title: 'Gulfstream Tech', sub: '', from: 'map' }, homeInside(300, true), ...pick.map((b) => b.v)];
  for (const v of more) {
    const d = dressOf(v), p = planOf(v); assert.equal(p, openFloor(d), v.id); assert.equal(p.w, p.d); assert.ok(p.items.length >= roomPlan(v, d.code).items.length + 2, v.id + '：不是原装的那一份（多了大件、小件）');
    const door = p.items.find((it) => it.n === 'door'); if (door && p.walls === 'all') assert.equal(Math.sign(partBox(door.parts[0])[0] + partBox(door.parts[0])[3]), d.flip ? -1 : 1, v.id + '：门在哪面墙');
  }
});
