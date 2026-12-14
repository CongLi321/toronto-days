// 机场自己的屋子（都是 hall 的变体）：登机口、到达大厅、安检口、出发大厅（重搭过，不再和火车站共用一个函数）四间都搭好了。
// 屋子摆得规不规矩（不穿模、不闪、人不站进家具）由 venues.test.ts 查；这里钉的是“它得是个登机口”。
import test from 'node:test';
import assert from 'node:assert/strict';
import { parkedFleet, STREET_STANDS, MAP_STANDS, terminalApron } from './pearsonApron';
import { ACTS, PLACE_DEFS } from './data';
import { LAYOUTS, RAW_STREETS } from './layouts';
import { boxOf, footOf, roomPlan, type Item, type Mover, type RoomPlan, type Stand } from './venueRooms';
import { OUTDOOR, PLACE_ROOM, ROOM_REFS, roomOfPlace, roomOfSign } from './venues';

const hall = (v?: string): RoomPlan => roomPlan(v ? { kind: 'hall', v } : { kind: 'hall' }, 0);
const g = hall('gate'), P = Math.PI;
const named = (n: string, p: RoomPlan = g): Item[] => p.items.filter((it) => it.n === n);
const gap = (x: number, z: number, f: number[]) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
/** 一件东西所有零件合起来的外包盒 [x0, y0, z0, x1, y1, z1] */
const hull = (list: Item[]): number[] => { const bs = list.flatMap((it) => it.parts.map(boxOf)); assert.ok(bs.length, '没有这件东西'); return [0, 1, 2].map((k) => Math.min(...bs.map((b) => b[k]))).concat([3, 4, 5].map((k) => Math.max(...bs.map((b) => b[k])))); };
const everyone = (p: RoomPlan = g): Stand[] => [...p.stand, ...p.extras];
/** 占地的家具名单（不重样、排好序）：两间屋子名单不同，就不是同一种摆法 */
const stdNames = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');

test('数据：到达大厅、安检口、登机口是三个新场所，各进各的屋；指廊的招牌进登机口那间，老规则不动', () => {
  assert.deepEqual(PLACE_DEFS.arrivals, { name: 'Arrivals Hall', icon: '🛬', note: 'Some get picked up; some drag their own suitcase to the train.' });
  assert.deepEqual(PLACE_DEFS.security, { name: 'Security', icon: '🛂', note: 'People seeing you off can only come this far.' });
  assert.deepEqual(PLACE_DEFS.gate, { name: 'Gate', icon: '🛫', acts: ['planes'], note: 'The tarmac is right outside the floor-to-ceiling windows.' }); assert.ok(ACTS.planes && ACTS.planes.cost === 0, '登机口那件现成的事是看飞机起降，不收钱');
  assert.deepEqual([PLACE_ROOM.arrivals, PLACE_ROOM.security, PLACE_ROOM.gate], [{ kind: 'hall', v: 'arrivals' }, { kind: 'hall', v: 'security' }, { kind: 'hall', v: 'gate' }]);
  assert.deepEqual(PLACE_ROOM.checkin, { kind: 'hall', v: 'airport' }, '出发大厅的名字不变'); assert.deepEqual(PLACE_ROOM.station, { kind: 'hall', v: 'station' });
  for (const id of ['arrivals', 'security', 'gate']) { assert.ok(!OUTDOOR.has(id)); assert.equal(roomOfPlace(id)?.kind, 'hall'); assert.ok(ROOM_REFS.some((r) => r.kind === 'hall' && r.v === id), id + ' 那间屋子要被逐间查到'); }
  assert.deepEqual(roomOfSign('Concourse · Boarding Gates', 10), { kind: 'hall', v: 'gate' }); assert.deepEqual(roomOfSign('Boarding Gate 12', 10), { kind: 'hall', v: 'gate' });
  assert.deepEqual(roomOfSign('Airport Hotel', 46), { kind: 'hotel' }); assert.deepEqual(roomOfSign('Airport Freight · Logistics', 16), { kind: 'depot', v: 'warehouse' }, '货运站进去是仓库（康科德物流园那一种）');
  assert.deepEqual(roomOfSign('Arrivals Hall', 14), { kind: 'hall', v: 'station' }, '只看招牌的话还是老样子'); assert.deepEqual(roomOfSign('Mini Train Station', 12), { kind: 'hall', v: 'minitrain' }); assert.deepEqual(roomOfSign('Employment Agency', 12), { kind: 'hall', v: 'labor' });
});

test('机场这条街：还是 8 栋楼，没有一栋没招牌；到达大厅成了场所，安检口和登机口在街上没有楼', () => {
  const L = LAYOUTS.airport(); assert.equal(L.blds.length, 8); assert.ok(L.blds.every((b) => !!b.sign), '三栋背景楼也有名字了');
  /* 2026-11-27 "the sixty places": the street is built as before (RAW_STREETS), but only Departures stays a door; the other buildings keep their signs as scenery */
  assert.deepEqual(RAW_STREETS.airport().blds.map((b) => b.place || ''), ['metro', 'checkin', 'airfood', 'store', 'arrivals', '', '', '']);
  assert.deepEqual(L.blds.map((b) => b.place || ''), ['', 'checkin', '', '', '', '', '', '']); assert.deepEqual(L.blds.map((b) => b.sign), RAW_STREETS.airport().blds.map((b) => b.sign));
  assert.deepEqual(L.blds.filter((b) => b.face === 0).map((b) => b.sign), ['Concourse · Security', 'Airport Hotel', 'Airport Freight · Logistics']);
  assert.equal(L.blds[1].sign, 'Terminal 1 · Departures'); assert.equal(L.blds[4].sign, 'Terminal 1 · Arrivals'); assert.equal(L.placeAt, undefined, '机场没有立牌的场所');
  /* 三栋背景楼点进去各是什么：指廊进去先是安检口（不过安检进不了登机口），酒店是酒店，货运站是仓库 */
  assert.deepEqual(L.blds.slice(5).map((b) => { const r = roomOfSign(b.sign, b.h); return r.kind + (r.v ? '/' + r.v : ''); }), ['hall/security', 'hotel', 'depot/warehouse']);
});

test('the gate has a glazed rear wall framed around the view of the parked fleet', () => {
  assert.deepEqual([g.w, g.d, g.h], [17, 10, 6]); assert.equal(g.walls, 'all');
  for (const n of ['window header', 'floor-to-ceiling window', 'gate counter', 'gate seat', 'charging station', 'queue barrier', 'boarding door']) assert.ok(named(n).length, n);
  const frame = hull(named('window mullion')); assert.ok(frame[3] - frame[0] >= 16 && frame[4] - frame[1] >= 4.5);
  assert.equal(g.movers.length, 0);
  /* 后墙高处一排六边形的发亮小窗：七个，每个是三块转了 0、60、120 度的长方形 */
  const hex = named('hexagonal skylight'); assert.equal(hex.length, 1); assert.equal(hex[0].parts.length, 21); assert.ok(hex[0].parts.every((x) => x.glow && x.p[1] - 0.37 > frame[4]), '小窗在落地窗上面');
  assert.equal(new Set(hex[0].parts.map((x) => x.p[0].toFixed(2))).size, 7); assert.deepEqual([...new Set(hex[0].parts.map((x) => +(((x.rz || 0) * 180) / P).toFixed(0)))].sort((a, b) => a - b), [0, 60, 120]);
  assert.equal(roomPlan({ kind: 'hall', v: 'gate' }, 12), g); assert.deepEqual(roomPlan({ kind: 'hall', v: 'gate' }, 5).items, g.items, '换配色不换摆法');
});

test('Pearson stands keep parked jets outside walking areas, clear of other stands and the runways', () => {
  for (const stands of [STREET_STANDS, MAP_STANDS]) {
    assert.equal(stands.length, 10);
    const boxes = stands.map((stand) => hull([{ n: 'aircraft', layer: 'std', parts: parkedFleet([stand]) }]));
    for (const [i, b] of boxes.entries()) {
      assert.ok(b[1] >= -0.01);
      if (stands === STREET_STANDS) assert.ok(b[2] > 8 && b[3] - b[0] > 42);
      else assert.ok(b[0] > -29.5 && b[3] < 37.5);
      for (const other of boxes.slice(i + 1)) assert.ok(b[3] < other[0] || other[3] < b[0] || b[5] < other[2] || other[5] < b[2]);
    }
  }
  const windowView = terminalApron(g.d); assert.equal(windowView.filter((p) => p.g === 'sph' && p.c === '#f5f6f3').length, 5);
  assert.ok(windowView.every((p) => boxOf(p)[5] < -g.d / 2));
});

test('登机口里的人：柜台后面有人，排队的朝着柜台，六排候机椅上坐着十来位', () => {
  const staff = g.stand.filter((s) => s.staff), guest = g.stand.filter((s) => !s.staff); assert.equal(staff.length, 2); assert.ok(guest.length >= 4);
  const desks = named('gate counter').map(footOf), behind = (f: number[]) => everyone().filter((s) => s.x > f[0] && s.x < f[2] && s.z < f[1] && s.z > f[1] - 1);
  for (const f of desks) assert.equal(behind(f).length, 1, '每个柜台后面一个人'); assert.ok(desks.some((f) => behind(f)[0] === staff[0]), '头一个上班的位置在柜台后面（夜里只有他值班）');
  const rows = named('gate seat').map(footOf), sitting = everyone().filter((s) => s.a === 'Sitting'); assert.equal(rows.length, 6); assert.ok(sitting.length >= 12);
  for (const s of sitting) { assert.ok(s.on && rows.some((f) => gap(s.x, s.z, f) < 0.05), `(${s.x}, ${s.z}) 坐在候机椅上`); }
  for (const f of rows) assert.ok(sitting.filter((s) => gap(s.x, s.z, f) < 0.05).length >= 2, '每一排都有人坐');
  assert.ok(sitting.filter((s) => s.ry === P).length >= 8, '多数人朝着窗外的飞机坐');
  const ropes = hull(named('queue barrier')), queue = everyone().filter((s) => !s.on && !s.staff && !s.walk && s.x > ropes[0] && s.x < ropes[3] && s.z > ropes[2] && s.z < ropes[5]);
  assert.ok(queue.length >= 4, '隔离带里排着队'); for (const s of queue) assert.equal(s.ry, P, '排队的朝着柜台');
  assert.ok(guest.some((s) => !s.on && s.z < -4 && s.ry === P), '有个熟人站在窗前看飞机'); assert.equal(g.extras.filter((s) => s.walk).length, 2);
});

test('到达大厅：两条行李转盘，箱子从一头的挡帘里出来、在皮带上走到另一头；接机栏杆外面站着举手机、拎袋子等人的；问询台后面有人', () => {
  const a = hall('arrivals'); assert.deepEqual([a.w, a.d, a.h], [15, 9, 4.2]); assert.equal(a.walls, 'all'); assert.equal(a.v, 'arrivals');
  const belts = named('baggage carousel', a); assert.ok(belts.length >= 2, '两条行李转盘'); for (const n of ['arrivals railing', 'info desk', 'luggage cart', 'Potted plant']) assert.ok(named(n, a).length >= 1, '到达大厅里没有' + n);
  assert.ok(named('flight screen', a).some((it) => it.layer === 'wall'), '后墙上有航班屏'); for (const n of ['service window', 'queue ticket machine', 'check-in counter', 'ticket gate', 'gate counter', 'X-ray scanner']) assert.equal(named(n, a).length, 0, '到达大厅里不该有' + n);
  /* 会动的：循环走的箱子。每条转盘上至少四只，贴着皮带面、从右边的罩子走到左边的罩子，整趟都在这条转盘的占地里；合起来不超过 12 个零件 */
  const loops = a.movers.filter((m) => m.mode === 'loop'); assert.ok(loops.length >= 2); assert.ok(a.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 12, '省电模式的预算紧');
  for (const it of belts) {
    const f = footOf(it), belt = Math.max(...it.parts.map(boxOf).map((b) => b[4]).filter((y) => y < 0.5)), hoods = it.parts.map(boxOf).filter((b) => b[4] > 1.2);
    const on = loops.filter((m) => [m.a, m.b].every((p) => p[0] > f[0] && p[0] < f[2] && p[2] > f[1] && p[2] < f[3]));
    assert.ok(on.reduce((n, m) => n + (m.n || 1), 0) >= 4, '每条转盘上至少四只箱子'); assert.equal(hoods.length, 2, '两头各一个罩子');
    for (const m of on) {
      assert.ok(Math.abs(m.a[1] - belt) < 1e-9 && m.a[1] === m.b[1] && m.parts.every((p) => Math.abs(boxOf(p)[1]) < 1e-9), '箱子平躺在皮带面上');
      assert.ok(m.a[0] > m.b[0] + 3, '从右往左走一整条'); for (const [p, h] of [[m.a, hoods[1]], [m.b, hoods[0]]] as const) assert.ok(p[0] > h[0] && p[0] < h[3], '两头都藏在罩子里');
    }
  }
  /* 栏杆外面（靠镜头那一侧）站着等人的，都朝着里面；有人举手机，有人拎袋子 */
  const rail = footOf(named('arrivals railing', a)[0]), greet = everyone(a).filter((s) => !s.walk && s.z > rail[3] && s.z < rail[3] + 1.2 && s.x > rail[0] && s.x < rail[2]);
  assert.ok(greet.length >= 6, '栏杆外面等人的有六个以上'); for (const s of greet) assert.equal(s.ry, P, '接机的朝着出来的人'); assert.ok(greet.some((s) => s.hold === 'phone') && greet.some((s) => s.hold === 'bag'));
  /* 转盘前面等箱子的朝着转盘，后面的朝着镜头 */
  for (const f of belts.map(footOf)) { const near = everyone(a).filter((s) => !s.walk && s.x > f[0] && s.x < f[2] && Math.abs(s.z - (f[1] + f[3]) / 2) < 1.4); assert.ok(near.length >= 4, '转盘边上有人等箱子'); for (const s of near) assert.equal(s.ry ?? 0, s.z > f[3] ? P : 0); }
  /* 问询台后面是头一个上班的（夜里只有他值班） */
  const desk = footOf(named('info desk', a)[0]), first = a.stand.find((s) => s.staff); assert.ok(first && first.x > desk[0] && first.x < desk[2] && first.z < desk[1] && first.z > desk[1] - 1, '问询台后面有人');
  assert.equal(roomPlan({ kind: 'hall', v: 'arrivals' }, 12), a); assert.deepEqual(roomPlan({ kind: 'hall', v: 'arrivals' }, 5).items, a.items, '换配色不换摆法');
});

test('安检口：三条通道，每条一台安检机（托盘装着包在皮带上穿过机器）和一道安检门；前面验证台和蛇形队，后面整理台', () => {
  const s = hall('security'); assert.deepEqual([s.w, s.d, s.h], [14, 9, 4.2]); assert.equal(s.walls, 'all'); assert.equal(s.v, 'security');
  const xr = named('X-ray scanner', s).map(footOf), arch = named('metal detector', s).map(footOf); assert.equal(xr.length, 3, '三台安检机'); assert.equal(arch.length, 3, '三道安检门');
  assert.ok(named('document check desk', s).length >= 1); assert.ok(named('queue barrier', s).length >= 2); assert.equal(named('repacking table', s).length, 1); for (const n of ['service window', 'queue ticket machine', 'check-in counter', 'turnstile', 'baggage carousel']) assert.equal(named(n, s).length, 0, '安检口里不该有' + n);
  /* 会动的：每台安检机上托盘从前往后走，贴着皮带面，整趟在机器的占地里；合起来不超过 12 个零件 */
  assert.ok(s.movers.length >= 2); assert.ok(s.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 12, '省电模式的预算紧');
  for (const f of xr) {
    const m = s.movers.find((x) => [x.a, x.b].every((p) => p[0] > f[0] && p[0] < f[2] && p[2] > f[1] && p[2] < f[3])); assert.ok(m, '每台安检机上都有托盘在走');
    assert.ok(m.a[2] > m.b[2] + 2 && m.a[1] === m.b[1] && m.a[0] === m.b[0], '托盘从前面进、后面出'); assert.ok(m.mode === 'loop' && (m.n || 1) >= 2);
  }
  /* 一条通道：安检门挨在安检机的右边，前后对齐 */
  for (const g of arch) assert.ok(xr.some((f) => g[0] - f[2] > 0.2 && g[0] - f[2] < 0.6 && g[1] > f[1] && g[3] < f[3]), '每道安检门旁边是一台安检机');
  /* 人：有人正站在门里（在家具上的位置）；头一个上班的在验证台后面；队里的人站在两道隔离带中间；整理台前面有人收拾东西，朝着台子 */
  assert.ok(everyone(s).some((p) => p.on && arch.some((g) => gap(p.x, p.z, g) === 0)), '有人正在过安检门');
  const pods = named('document check desk', s).map(footOf), first = s.stand.find((p) => p.staff); assert.ok(first && pods.some((f) => first.x > f[0] && first.x < f[2] && first.z < f[1] && first.z > f[1] - 1), '验证台后面有人');
  const ropes = named('queue barrier', s).map(footOf).sort((p, q) => p[1] - q[1]), queue = everyone(s).filter((p) => p.z > ropes[0][3] && p.z < ropes[1][1]); assert.ok(queue.length >= 2, '蛇形队里有人');
  const table = footOf(named('repacking table', s)[0]); assert.ok(xr.every((f) => table[3] < f[1]), '整理台在安检机后面');
  assert.ok(everyone(s).filter((p) => p.ry === P && p.z > table[3] && p.z < table[3] + 0.8 && p.x > table[0] && p.x < table[2]).length >= 2, '整理台前面有人收拾东西');
  assert.equal(roomPlan({ kind: 'hall', v: 'security' }, 12), s); assert.deepEqual(roomPlan({ kind: 'hall', v: 'security' }, 5).items, s.items, '换配色不换摆法');
});

test('出发大厅：两座值机岛五个值机柜台，柜台后面的传送带上箱子在走；后墙航班大屏，门洞正对着两座岛中间的过道；四台自助值机机，排队的朝着柜台', () => {
  const a = hall('airport'); assert.deepEqual([a.w, a.d, a.h], [17, 10, 5]); assert.equal(a.walls, 'all'); assert.equal(a.v, 'airport');
  const desks = named('check-in counter', a).map(footOf), belts = named('baggage belt', a), isles = belts.map(footOf).sort((p, q) => p[0] - q[0]), kiosks = named('check-in kiosk', a);
  assert.equal(desks.length, 5, '五个值机柜台'); assert.equal(belts.length, 2, '两座值机岛'); assert.ok(kiosks.length >= 3, '自助值机机至少三台'); assert.ok(a.movers.length >= 1);
  for (const n of ['gate seat', 'luggage cart', 'queue barrier', 'Potted plant', 'suitcase']) assert.ok(named(n, a).length >= 1, '出发大厅里没有' + n);
  for (const n of ['service window', 'queue ticket machine', 'ticket gate', 'waiting room seat', 'gate counter', 'X-ray scanner', 'metal detector', 'baggage carousel', 'floor-to-ceiling window']) assert.equal(named(n, a).length, 0, '出发大厅里不该有' + n);
  const board = named('flight board', a); assert.equal(board.length, 1); assert.equal(board[0].layer, 'wall'); assert.ok(hull(board)[2] <= -a.d / 2 + 0.2 && hull(board)[3] - hull(board)[0] >= 4, '后墙上一块宽过 4 米的航班大屏');
  /* 每个柜台都在一条传送带的正前面（柜台的中心落在传送带的长度里），柜台和传送带之间正好站着一个人，朝着旅客 */
  for (const f of desks) {
    const cx = (f[0] + f[2]) / 2, belt = isles.find((b) => cx > b[0] && cx < b[2] && b[3] < f[1]); assert.ok(belt, `(${cx.toFixed(2)}) 这个柜台后面没有传送带`);
    const behind = everyone(a).filter((s) => s.x > f[0] && s.x < f[2] && s.z < f[1] && s.z > belt[3]); assert.equal(behind.length, 1, '每个柜台后面一个人'); assert.equal(behind[0].ry ?? 0, 0, '柜台后面的人朝着旅客');
  }
  assert.deepEqual(isles.map((b) => desks.filter((f) => (f[0] + f[2]) / 2 > b[0] && (f[0] + f[2]) / 2 < b[2]).length), [3, 2], '左边那座三个柜台，右边那座两个');
  const first = a.stand.find((s) => s.staff); assert.ok(first && desks.some((f) => first.x > f[0] && first.x < f[2] && first.z < f[1] && first.z > f[1] - 1), '头一个上班的在值机柜台后面（夜里只有他值班，机场地勤上班也站这儿）');
  /* 托运的箱子：平躺在皮带面上，从一头的罩子里出来、整个钻进另一头的罩子；每条至少四只，合起来不超过 12 个零件 */
  const loops = a.movers.filter((m) => m.mode === 'loop'); assert.ok(a.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 12, '省电模式的预算紧');
  for (const it of belts) {
    const f = footOf(it), bs = it.parts.map(boxOf), top = Math.max(...bs.filter((b) => b[4] < 0.9 && b[3] - b[0] > 2).map((b) => b[4]));
    const hoods = bs.filter((b) => b[1] > 0.79 && b[4] > 1.2 && b[4] < 1.6 && b[3] - b[0] >= 0.5); assert.equal(hoods.length, 2, '两头各一个罩子');
    const inHood = (p: readonly number[], m: Mover) => hoods.findIndex((h) => m.parts.every((x) => { const b = boxOf(x); return p[0] + b[0] >= h[0] - 1e-9 && p[0] + b[3] <= h[3] + 1e-9 && p[1] + b[4] < h[4]; }));
    const on = loops.filter((m) => [m.a, m.b].every((p) => p[0] > f[0] && p[0] < f[2] && p[2] > f[1] && p[2] < f[3])); assert.ok(on.reduce((n, m) => n + (m.n || 1), 0) >= 4, '每条传送带上至少四只箱子');
    for (const m of on) {
      assert.ok(Math.abs(m.a[1] - top) < 1e-9 && m.a[1] === m.b[1] && m.parts.every((p) => Math.abs(boxOf(p)[1]) < 1e-9), '箱子平躺在皮带面上');
      const ia = inHood(m.a, m), ib = inHood(m.b, m); assert.ok(ia >= 0 && ib >= 0 && ia !== ib, '箱子从一头的罩子里出来、整个钻进另一头的罩子'); assert.ok(Math.abs(m.a[0] - m.b[0]) > 3, '走一整条');
    }
  }
  /* 后墙上的门洞：从地面开到人头顶上，上面挂着安检指示牌；正对着两座岛中间的过道，过道从后墙到前面没有一件占地的家具；有人拎着包顺着过道往里走 */
  const door = hull(named('doorway', a)), sign = hull(named('security sign', a)), [left, right] = isles;
  assert.ok(door[2] <= -a.d / 2 + 0.2 && door[1] < 0.05 && door[4] >= 2.2, '门洞在后墙上，从地面开到人头顶上'); assert.ok(sign[1] > door[4] && sign[0] <= door[0] && sign[3] >= door[3], '门洞上面挂着安检指示牌');
  assert.ok(left[2] <= door[0] + 1e-9 && right[0] >= door[3] - 1e-9, '门洞在两座岛中间');
  for (const it of a.items.filter((x) => x.layer === 'std')) { const f = footOf(it); assert.ok(f[2] <= door[0] + 1e-9 || f[0] >= door[3] - 1e-9, it.n + ' 挡在去安检的过道上'); }
  assert.ok(a.extras.some((s) => s.walk && !s.on && s.walk[0] > door[0] && s.walk[0] < door[3] && s.walk[1] < -a.d / 2 + 1 && s.z > 0), '有人从前面顺着过道往门洞走');
  /* 自助值机机：屏幕朝着镜头，前面有人在用（朝着机器） */
  for (const it of kiosks) { const f = footOf(it); assert.ok(it.parts.some((x) => x.glow && x.c !== '#ffffff' && boxOf(x)[5] > (f[1] + f[3]) / 2 + 0.05), '自助值机机的屏幕朝着镜头'); }
  const users = everyone(a).filter((s) => !s.walk && kiosks.map(footOf).some((f) => s.x > f[0] && s.x < f[2] && s.z > f[3] && s.z < f[3] + 0.8)); assert.ok(users.length >= 2, '有人在用自助值机机'); for (const s of users) assert.equal(s.ry, P);
  /* 柜台前排队的（柜台前沿往外一米以内）都朝着柜台；候机椅背靠背，两个朝向都有人坐 */
  const front = Math.max(...desks.map((f) => f[3])), queue = everyone(a).filter((s) => !s.walk && !s.on && !s.staff && s.z > front && s.z < front + 1 && desks.some((f) => s.x > f[0] && s.x < f[2]));
  assert.ok(queue.length >= 4, '柜台前排着队'); for (const s of queue) assert.equal(s.ry, P, '排队的朝着柜台');
  const rows = named('gate seat', a).map(footOf), sitting = everyone(a).filter((s) => s.a === 'Sitting'); assert.ok(rows.length >= 2 && sitting.length >= 4);
  for (const s of sitting) assert.ok(s.on && rows.some((f) => gap(s.x, s.z, f) < 0.05), `(${s.x}, ${s.z}) 坐在候机椅上`); assert.ok(sitting.some((s) => s.ry === P) && sitting.some((s) => s.ry === 0), '背靠背：两个朝向都有人坐');
  assert.equal(roomPlan({ kind: 'hall', v: 'airport' }, 12), a); assert.deepEqual(roomPlan({ kind: 'hall', v: 'airport' }, 5).items, a.items, '换配色不换摆法');
});

test('机场的屋子各是各的样子：出发大厅、登机口、到达大厅、安检口都不是哪一间的翻版；四间都是白墙浅灰地，后墙高处一排六角天窗', () => {
  /* 设计定的是“出发大厅、安检口、登机口、到达大厅，加上火车站那间，两两的占地家具名单都不一样”（出发大厅重搭过，不再和火车站共用一个函数） */
  const BUILT = ['gate', 'arrivals', 'security', 'airport', 'station'];
  const names = new Map<string, string>(); for (const v of [...BUILT, '', 'jobs', 'border']) { const s = stdNames(hall(v || undefined)), other = names.get(s); assert.ok(other === undefined, `hall/${v} 和 hall/${other} 占地的家具名单一样`); names.set(s, v); }
  for (const n of ['service window', 'waiting chair', 'queue ticket machine', 'check-in counter', 'ticket gate']) assert.equal(named(n).length, 0, '登机口里不该有' + n);
  for (const v of ['gate', 'arrivals', 'security', 'airport']) {
    const p = hall(v), hex = named('hexagonal skylight', p); assert.equal(p.wall, '#f4f6f8'); assert.equal(p.floor, '#d9dde2'); assert.equal(hex.length, 1, v + ' 的六角天窗');
    assert.equal(hex[0].parts.length, 21); assert.equal(new Set(hex[0].parts.map((x) => x.p[0].toFixed(2))).size, 7);
    const low = Math.min(...hex[0].parts.map((x) => boxOf(x)[1])), back = p.items.filter((it) => it.layer === 'wall' && it.n !== 'hexagonal skylight').flatMap((it) => it.parts.map(boxOf)).filter((b) => b[2] <= -p.d / 2 + 0.2);
    assert.ok(back.every((b) => b[4] < low), v + '：六角天窗在后墙上别的东西的上面'); assert.ok(hex[0].parts.every((x) => boxOf(x)[4] < p.h), v + '：没顶穿天花');
    assert.ok(p.stand.filter((s) => s.staff).length === 2 && p.stand.filter((s) => !s.staff).length >= 4 && p.extras.length >= 10, v + ' 上班的两位、熟人四位以上、背景人十位以上');
  }
});
