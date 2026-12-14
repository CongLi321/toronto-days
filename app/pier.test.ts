// 湖滨中心南桥的钓台：这间露天的屋子长什么样、谁在这儿、街上的牌子立在哪、卡上写了什么。
// 屋子摆得规不规矩（不穿模、不闪、人不站进家具）由 venues.test.ts 查；这里钉的是“它得是个钓台”。
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, PLACE_DEFS } from './data';
import { LAYOUTS } from './layouts';
import { insideOfPlace } from './placeInside';
import { boxOf, footOf, roomPlan, type Item, type Stand } from './venueRooms';
import { OUTDOOR, PLACE_ROOM, ROOM_INFO, ROOM_KINDS, ROOM_SOUND, VENUE_ROLES, busy, roomOfPlace } from './venues';

const p = roomPlan({ kind: 'pier' }, 0), P = Math.PI;
const named = (n: string): Item[] => p.items.filter((it) => it.n === n);
const one = (n: string): Item => { const list = named(n); assert.equal(list.length, 1, `${n} 应该只有一件`); return list[0]; };
const gap = (x: number, z: number, f: number[]) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
const everyone = (): Stand[] => [...p.stand, ...p.extras];
/** 栏杆顶上那根横杆：它的中线在哪（z）、顶面多高 */
const rail = () => { const b = boxOf(one('railing').parts[0]); return { z: (b[2] + b[5]) / 2, top: b[4] }; };

test('钓台是一种新屋子，排在最后；用的是现成的行当，行当表还是 69 个，全城的店员不换人', () => {
  assert.equal(ROOM_KINDS.length, 39); assert.equal(ROOM_KINDS[ROOM_KINDS.length - 1], 'pier', '新种类只能加在最后');
  const info = ROOM_INFO.pier; assert.equal(info.icon, '🎣'); assert.deepEqual(info.roles, ['Moderator', 'Owner']); assert.equal(info.doing, 'fishing');
  assert.ok((ROOM_INFO.library.roles as string[]).includes('Moderator'), '图书馆有管理员'); assert.ok((ROOM_INFO.eatery.roles as string[]).includes('Owner'), '饭馆有店老板');
  assert.equal(VENUE_ROLES.length, 69);
  assert.deepEqual(VENUE_ROLES, [...new Set(ROOM_KINDS.filter((k) => k !== 'pier').flatMap((k) => ROOM_INFO[k].roles as string[]))], '有没有钓台，行当表都是同一张');
  assert.deepEqual(info.staff, ['One rod per person, and take your garbage with you.', 'No fishing from the boat slips, so don\'t wander over there.', 'Bait is $3 a cup. You can borrow a rod at the stand.']);
  assert.deepEqual(info.guest, ['Sat here all afternoon and got two little ones.', 'Doesn\'t matter if I catch anything. I\'m here for the lake breeze.', 'They bite a bit better around dusk.']);
  assert.equal(ROOM_SOUND.pier, 'water'); assert.ok(busy('pier', 15, true) > busy('pier', 15), '周末人多一些');
});

test('露天，只有后面一面墙：天和海画在后墙上，大桥在右手边，整块地面都是栈桥的木板', () => {
  assert.equal(p.walls, 'back'); assert.deepEqual([p.w, p.d, p.h], [17, 9, 5]);
  assert.equal(named('door').length, 0, '露天的地方没有门'); assert.equal(named('overhead light').length, 0, '也没有天花上的灯');
  const sky = one('sky').parts[0], sb = boxOf(sky); assert.equal(sky.c, '@sky'); assert.equal(sky.glow, true); assert.deepEqual([sb[0], sb[1], sb[3], sb[4]], [-8.5, 0, 8.5, 5], '整面后墙都是天');
  const sea = boxOf(one('lake').parts[0]); assert.deepEqual([sea[0], sea[1], sea[3]], [-8.5, 0, 8.5]); assert.ok(sea[4] > 1 && sea[4] < 2, '海只占下面一截');
  for (const n of ['sky', 'lake', 'far shore', 'distant hills', 'bridge deck', 'bridge tower', 'stay cable']) for (const it of named(n)) assert.equal(it.layer, 'wall', n + ' 是画在后墙上的');
  assert.deepEqual([...new Set(p.items.filter((it) => it.layer === 'flat').map((it) => it.n))], ['plank gap'], '地上只有木板，不铺海');
  const deck = boxOf(one('bridge deck').parts[0]); assert.ok(deck[0] > 0 && deck[3] === 8.5, '面朝海的时候大桥在右手边，一直伸到画面外');
  assert.equal(named('bridge tower').length, 2); assert.equal(one('stay cable').parts.filter((x) => x.g === 'box').length, 12, '斜拉桥：两座塔各六根拉索');
  /* 栏杆贴着后沿一整排，占地一直连到后墙：别的家具都在它朝镜头的这一边，谁也摆不到“海里”去 */
  const rf = footOf(one('railing')); assert.ok(rf[0] <= -8.4 && rf[2] >= 8.4, '栏杆是一整排'); assert.ok(rf[1] <= -p.d / 2 + 0.1 && rf[3] < -4, '栏杆贴着后沿');
  for (const it of p.items) if (it.layer === 'std' && it.n !== 'railing') assert.ok(footOf(it)[1] > rf[3], it.n + ' 在栏杆里面');
  const count = (n: string) => named(n).length;
  assert.deepEqual([count('fishing spot'), count('fish bucket'), count('seating bench'), count('street lamp'), count('tackle stand'), count('tackle rack'), count('beach umbrella'), count('fishing report board'), count('garbage bin'), count('life ring stand')], [5, 3, 2, 2, 1, 1, 1, 1, 1, 1]);
  assert.equal(roomPlan({ kind: 'pier' }, 12), p); assert.deepEqual(roomPlan({ kind: 'pier' }, 7).items, p.items, '换配色不换摆法');
});

test('五个钓位：每个都有一个能坐的位置（面朝海），竿子从竿架上斜着伸过栏杆', () => {
  const spots = named('fishing spot'), r = rail(); assert.ok(spots.length >= 5);
  const rods = named('fishing rod'); assert.equal(rods.length, spots.length, '一个钓位一根竿：一人一杆');
  spots.forEach((it, i) => {
    const f = footOf(it), seats = everyone().filter((s) => s.on && !s.staff && gap(s.x, s.z, f) < 0.3);
    assert.equal(seats.length, 1, `第 ${i} 个钓位上要有一个能坐的位置`); assert.equal(seats[0].a, 'Sitting'); assert.equal(seats[0].ry, P, '钓鱼的人背对镜头、面朝海'); assert.ok(seats[0].z > r.z + 0.8, '人坐在栏杆里面');
    const rod = rods[i].parts[0], b = boxOf(rod); assert.equal(rods[i].layer, 'wall', '竿子不算占地的家具（不然就和栏杆插在一起了）');
    assert.ok(rod.p[0] >= f[0] && rod.p[0] <= f[2], '竿子在自己的钓位上'); assert.ok(b[2] < r.z - 0.1 && b[5] > r.z + 0.5, '竿子从栏杆里面伸到栏杆外面');
    const overRail = rod.p[1] + (rod.p[2] - r.z) * Math.tan(rod.rx || 0); assert.ok(overRail > r.top + 0.1, `竿子从栏杆上面过去，不穿过栏杆（过栏杆时高 ${overRail.toFixed(2)})`);
    assert.ok(b[4] > b[1] + 0.8 && rod.rx! > 0, '竿梢朝海那一头翘起来');
  });
});

test('浮漂在栏杆外面一沉一浮：来回荡的不少于四只，各有各的快慢，零件合起来不超过 12 个', () => {
  const bob = p.movers.filter((m) => m.mode === 'swing'), r = rail(); assert.ok(bob.length >= 4); assert.equal(bob.length, named('fishing spot').length, '一个钓位一只浮漂');
  assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 12, '省电模式的预算紧');
  const xs = named('fishing rod').map((it) => it.parts[0].p[0]);
  for (const m of bob) {
    assert.ok(m.a[2] < r.z - 0.05 && m.b[2] < r.z - 0.05, '浮漂在栏杆外面'); assert.ok(xs.includes(m.a[0]) && m.a[0] === m.b[0], '浮漂在自己那根竿子底下');
    assert.ok(m.a[1] >= 0 && m.b[1] > m.a[1] && m.b[1] - m.a[1] <= 0.3, '上下动一小截'); assert.ok(m.t >= 2 && m.t <= 4);
  }
  assert.equal(new Set(bob.map((m) => m.t)).size, bob.length, '五只不齐步');
});

test('钓台上的人：管理员沿前排来回走，店老板在渔具摊后面；熟人两位坐长椅、三位站在钓位之间看湖', () => {
  const staff = p.stand.filter((s) => s.staff), guest = p.stand.filter((s) => !s.staff); assert.equal(staff.length, 2); assert.equal(guest.length, 5);
  /* 排在前面的那个位置给第一个行当（管理员），夜里也只有他值班 */
  const [keeper, boss] = staff; assert.ok(keeper.walk, '管理员在巡'); assert.ok(Math.hypot(keeper.walk![0] - keeper.x, keeper.walk![1] - keeper.z) >= 8, '沿着前排走一长趟'); assert.ok(keeper.z > 1.5 && keeper.walk![1] > 1.5, '走的是前排');
  assert.ok(!boss.walk && gap(boss.x, boss.z, footOf(one('tackle stand'))) < 0.6, '店老板守着摊'); assert.ok(boss.x > footOf(one('tackle stand'))[2], '站在柜台后面（柜台朝着栈桥中间）');
  const benches = named('seating bench').map(footOf), onBench = guest.filter((s) => s.on && benches.some((f) => gap(s.x, s.z, f) < 0.3)), watching = guest.filter((s) => !s.on);
  assert.equal(onBench.length, 2); assert.equal(watching.length, 3); assert.equal(new Set(onBench.map((s) => benches.findIndex((f) => gap(s.x, s.z, f) < 0.3))).size, 2, '一张长椅坐一位');
  for (const s of watching) { assert.equal(s.ry, P, '看湖的背对镜头'); assert.ok(s.z < -3, '站在栏杆边'); for (const it of named('fishing spot')) assert.ok(gap(s.x, s.z, footOf(it)) >= 1, '站在两个钓位之间，不挤着钓鱼的人'); }
  for (const s of everyone()) if (s.a === 'Sitting') assert.equal(s.ry, P, '坐着的都面朝海');
  const fishing = p.extras.filter((s) => s.on), strolling = p.extras.filter((s) => s.walk); assert.equal(fishing.length, 5); assert.equal(strolling.length, 2); assert.equal(p.extras.length, 7);
});

test('街上的牌子：立在湖滨中心靠海一侧的西半段，不加楼，离路灯和站着的路人都不少于 2 米', () => {
  const L = LAYOUTS.bay(), at = L.placeAt?.fishing; assert.deepEqual(at, [-36, 7.5]); /* on the lakeside promenade of Queens Quay W */ assert.deepEqual(Object.keys(L.placeAt || {}), ['fishing']);
  const [x, z] = at!; assert.ok(x >= L.bounds[0] && x <= L.bounds[1] && z >= L.bounds[2] && z <= L.bounds[3], '牌子在走得到的范围里'); assert.ok(x < 0 && z > 0 && L.sea, '大桥在这条街的西边，牌子也在西半段、靠海的一侧');
  for (const [lx, lz] of L.lamps) assert.ok(Math.hypot(lx - x, lz - z) >= 2, `离路灯 (${lx}, ${lz}) 太近`);
  for (const [px, pz] of L.people) assert.ok(Math.hypot(px - x, pz - z) >= 2, `离站着的路人 (${px.toFixed(1)}, ${pz.toFixed(1)}) 太近`);
  assert.equal(L.blds.length, 21,'立牌不加楼：别的屋子的编号、配色、店员都不变'); assert.ok(L.blds.every((b) => b.place !== 'fishing'));
  const v = insideOfPlace('bay', 'fishing'); assert.equal(v?.kind, 'pier'); assert.match(v?.id || '', /^p:bay:fishing:\d+:\d+$/, '门牌的写法是“p:街:场所:第几栋:一共几栋”'); assert.equal(v?.title, 'Harbourfront Fishing Deck'); assert.equal(v?.place, 'fishing'); assert.equal(v?.from, 'street');
});

test('那张卡：只说核实过的三件事——南桥能钓、北桥禁钓、一人一杆', () => {
  assert.deepEqual(PLACE_DEFS.fishing, { name: 'Harbourfront Fishing Deck', icon: '🎣', acts: ['sunset'], note: 'A wooden deck off the Harbourfront boardwalk where fishing is allowed. One rod each, take your garbage with you, and keep your line clear of the tour boats. Tap an empty spot on the pier to start fishing.' });
  /* Harbourfront (Queens Quay W): a fishing deck off the boardwalk, clear of the tour boats, one rod each */
  for (const w of ['Harbourfront Fishing Deck', 'tour boats', 'One rod each']) assert.ok((PLACE_DEFS.fishing.name + PLACE_DEFS.fishing.note).includes(w), '卡上要有“' + w + '”');
  assert.ok(!/[0-9０-９]|hours?\b|\bopen\b|\bfine[sd]?\b|expir|until/i.test(PLACE_DEFS.fishing.note || ''), '不写开放时间、不写罚多少、不写哪天到期');
  assert.ok(ACTS.sunset && ACTS.sunset.cost === 0, '卡上那件现成的事是看日落');
  assert.deepEqual(PLACE_ROOM.fishing, { kind: 'pier' }); assert.equal(roomOfPlace('fishing')?.kind, 'pier'); assert.ok(!OUTDOOR.has('fishing'), '钓台进得去，不是只弹一张卡');
});
