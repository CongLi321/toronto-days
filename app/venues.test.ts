// 屋里的摆设要对得上这个地方，而且摆得规矩：家具不互相插进去、不出墙、不挡门，人不站进家具里，两个颜色不一样的面不贴在同一个平面上（会闪）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACE_DEFS } from './data';
import { MAP_LANDMARKS } from './budget';
import { RAW_STREETS } from './layouts';
import { REMOVED_SPOTS, SPOTS, spotPlace } from './spots';
import { hello, insideCtx, peopleFor, venueStaff, nightShift, type Inside } from './households';
import { PEOPLE_TOTAL, STAFF_BASE, WORKER_BASE, WORKER_EACH, people, personaOf } from './residents';
import { AMBS } from './sfx';
import { OUTDOOR, PLACE_ROOM, ROOM_INFO, ROOM_KINDS, ROOM_REFS, ROOM_SOUND, VENUE_ROLES, busy, companyAt, roomOfPlace, roomOfSign, roomOfTower } from './venues';
import { boxOf, corners, footOf, roomPlan, type Part, type RoomPlan } from './venueRooms';

const name = (p: RoomPlan) => p.kind + (p.v ? '/' + p.v : '');
const plans = (): RoomPlan[] => ROOM_REFS.flatMap((r) => [0, 1, 5].map((s) => roomPlan(r, s)));
const rectGap = (x: number, z: number, f: number[]) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));

test('每个场所要么有屋里的样子，要么明说是在外面；两张表里没有多出来的名字', () => {
  for (const id of Object.keys(PLACE_DEFS)) { const a = !!PLACE_ROOM[id], b = OUTDOOR.has(id); assert.ok(a !== b, `${id}(${PLACE_DEFS[id].name})${a ? '两张表里都有' : '还没定进去是什么样'}`); }
  /* Sixty places (2026-11-27): the retired landmarks' own places (sp_hotel, sp_court, sp_zoo, …) are gone from PLACE_DEFS, but their rows — and the rooms nobody can reach —
     were left in the two tables on purpose. So: a name in the tables is a real place, or exactly the place of a retired landmark; nothing else (a typo still fails). */
  for (const id of [...Object.keys(PLACE_ROOM), ...OUTDOOR]) assert.ok(PLACE_DEFS[id] || (id.startsWith('sp_') && REMOVED_SPOTS.has(id.slice(3))), id + ' 不是一个场所');
  for (const id of MAP_LANDMARKS) { const p = spotPlace(SPOTS[id]); assert.ok(PLACE_DEFS[p] && (!!roomOfPlace(p) || OUTDOOR.has(p)), `${id}: the kept landmark's place ${p} is a real place, indoors or outdoors (Christie Pits is a park)`); }
  /* the six places that got a room with the sixty places are no longer "outdoors" */
  for (const [id, ref] of [['seaside', 'pier/lookout'], ['cruise', 'pier/dock'], ['beach', 'pier/beach'], ['themepark', 'museum/castle'], ['snack', 'market/veg'], ['trip_szu', 'class/lecture'], ['sp_chunsun', 'lobby/cntower'], ['sp_chunjian', 'arena/ballpark']]) {
    const r = roomOfPlace(id); assert.ok(r && !OUTDOOR.has(id), id); assert.equal(r.kind + (r.v ? '/' + r.v : ''), ref, id);
  }
  assert.equal(roomOfPlace('gym')?.kind, 'gym'); assert.equal(roomOfPlace('netbar')?.kind, 'netbar'); assert.equal(roomOfPlace('park'), null); assert.equal(roomOfPlace('没有这个'), null);
  for (const [id, kind] of [['gym', 'gym'], ['sp_hotel', 'hotel'], ['sp_court', 'court'], ['sp_shopmall', 'mall'], ['netbar', 'netbar'], ['bank', 'bank'], ['clinic', 'clinic'], ['office', 'office'], ['library', 'library']])
    assert.equal(roomOfPlace(id)?.kind, kind, id);
});

test('街上的招牌：看字就知道屋里是什么样；认不出来的才当一间小店', () => {
  const want: [string, string, string?][] = [['Internet Cafe · All Night $8', 'netbar'], ['Ironman Fitness', 'gym'], ['Pharmacy', 'shop', 'pharmacy'], ['Bunk Beds $15/night', 'dorm'], ['Decor Art · Hotel Projects', 'studio', 'wholesale'], ['Frames Wholesale', 'shop', 'frame'], ['Theme Hotel', 'hotel'], ['Guesthouse · Sunrise Room', 'inn'],
    ['Barber · Old School', 'salon'], ['Game Room', 'mahjong'], ['Beer House', 'bar'], ['Indie Bookstore', 'library', 'store'], ['Used Books · Records', 'shop', 'records'], ['Livestream Studio · Jewellery Sales', 'office', 'ecom'], ['Cloudsail Drones', 'workshop', 'drone'], ['Employment Agency', 'hall', 'labor'], ['Mini Train Station', 'hall', 'minitrain'],
    ['Fabric Market', 'shop', 'fabric'], ['Trendy Apparel Wholesale', 'shop', 'clothes'], ['Local Treats · Souvenirs', 'shop', 'gift'], ['Fruit Shop', 'shop', 'fruit'], ['Shoe Repair & Key Cutting', 'shop', 'keys'], ['Fish Market', 'market', 'fish'], ['Gold & Silver Jewellery', 'market', 'gold'], ['Phone City', 'market', 'phones'], ['Toys & Gifts', 'market', 'yuanwang'], ['PC & Gaming', 'market', 'hqew'], ['Phone Cases', 'market', 'acc'], ['RC & Drones', 'market', 'drone'], ['Digital City', 'market'],
    ['Dessert Shop', 'cafe', 'dessert'], ['HK Diner', 'eatery', 'chaa'], ['Diner · Brunch', 'eatery', 'tearoom'], ['BBQ', 'eatery', 'bbq'], ['Fisherman\'s Village Seafood Stalls', 'eatery', 'seafood'], ['Rice Roll Shop', 'eatery', 'cheung'], ['Hunan wooden-bucket rice', 'eatery'], ['Wen Family Ancestral Hall', 'temple', 'shrine'], ['Old Photo Studio', 'museum', 'photo'],
    ['North York Factory Zone', 'factory'], ['Shopping Park', 'mall'], ['Kunpeng Software Park', 'office'], ['Spark Incubator', 'office', 'cowork'], ['Design Studio', 'studio', 'design'], ['Pottery Studio', 'studio', 'pottery'], ['Corner Store', 'shop'], ['Apartments', 'home']];
  for (const [sign, kind, v] of want) { const r = roomOfSign(sign, 12); assert.equal(r.kind, kind, sign); assert.equal(r.v, v, sign + ' 的变体'); }
  assert.equal(roomOfSign(undefined, 60).kind, 'lobby'); assert.equal(roomOfSign(undefined, 12).kind, 'home'); assert.equal(roomOfSign('', 12).kind, 'home');
  /* 真的挂在街上的招牌：落到“普通小店”的只能是真的小店 */
  /* Sixty places (2026-11-27): this is about the painted signs, so it reads the untrimmed streets — on the trimmed ones a closed door keeps its sign but loses its place,
     and those signs (Pet Shop, Circle K, …) were never meant to be read by SIGN_RULES */
  const plain: string[] = [];
  for (const f of Object.values(RAW_STREETS)) for (const b of f().blds) if (b.sign && !b.place) { const r = roomOfSign(b.sign, b.h); if (r.kind === 'shop' && !r.v && !/Corner Store|Convenience|General Goods|Kiosk|Tobacco|Liquor|Coin Laundry|Bait & Tackle|Marine Supply|Rentals/.test(b.sign)) plain.push(b.sign); } /* Parkdale's coin laundry and Port Credit's bait shop, chandlery and kayak rental really are plain little shops; momo, roti and patty counters are eateries, the thrift store a clothes shop, the antiques shop a gift shop (SIGN_RULES) */
  for (const [sign, kind, v] of [['Tibetan Momos', 'eatery'], ['Roti & Doubles', 'eatery'], ['Jamaican Patties', 'eatery'], ['Thrift Store', 'shop', 'clothes'], ['Coach House Antiques', 'shop', 'gift'], ['Diner · All-Day Breakfast', 'eatery'], ['Breakfast · Soy Milk', 'eatery', 'breakfast']] as [string, string, string?][]) { const r = roomOfSign(sign, 9); assert.equal(r.kind, kind, sign); assert.equal(r.v, v, sign); }
  assert.deepEqual([...new Set(plain)], [], '这些招牌还没认出来是什么店');
});

test('大地图上的楼：写字楼是一家公司（同一栋楼每次都是同一家），厂房是车间，小店是小店', () => {
  const a = roomOfTower('Office Tower', 120, -340); assert.equal(a.room.kind, 'office'); assert.equal(a.title, companyAt(120, -340)); assert.equal(roomOfTower('Office Tower', 120, -340).title, a.title);
  const names = new Set<string>(); for (let x = -600; x < 600; x += 37) for (let z = -500; z < 200; z += 41) names.add(companyAt(x, z)); assert.ok(names.size >= 12, '公司名要有十几个');
  assert.equal(roomOfTower('Factory', 0, 0).room.kind, 'factory'); assert.equal(roomOfTower('Street shop', 0, 0).room.kind, 'shop'); assert.equal(roomOfTower('Apartment block', 0, 0).room.kind, 'lobby');
});

test('每一种屋子都搭得出来，而且各是各的样子', () => {
  assert.ok(ROOM_REFS.length >= ROOM_KINDS.length + 20, '变体不能少');
  const sig = new Map<string, string>();
  for (const r of ROOM_REFS) {
    /* the one big hall: the Auto Mall showroom (rooms/autoMall.ts, 2026-11-28) has room for eight cars and a separate motorcycle aisle */
    const p = roomPlan(r, 0), big = p.kind === 'showroom' && !p.v, area = p.w * p.d;
    if (big) assert.ok(p.w === 38 && p.d === 34 && area === 1292 && p.h >= 3 && p.h <= 7, name(p));
    /* 2026-11-28 (owner: "the scenes look small and boxed in"): any room may be as big as the showroom; what lies beyond the floor is in plan.beyond */
    else if (p.kind === 'hall' && p.v === 'luohu') assert.deepEqual([p.w,p.d,p.h],[17,10,9.2]);
    else if (p.kind === 'bar' && p.v === 'rebel') assert.deepEqual([p.w,p.d,p.h],[19,19,6.5]);
    else if (p.kind === 'arena' && p.v === 'nathan') assert.deepEqual([p.w,p.d,p.h],[26,26,6]);
    else if (p.kind === 'arena' && p.v === 'celebration') assert.deepEqual([p.w,p.d,p.h],[20,20,5.8]);
    else if (p.kind === 'arena' && p.v === 'velodrome') assert.deepEqual([p.w,p.d,p.h],[24,24,6.8]);
    else if (p.kind === 'arena' && p.v === 'ballroom') assert.deepEqual([p.w,p.d,p.h],[22,22,5.4]);
    else if (p.kind === 'arena' && p.v === 'ballpark') assert.deepEqual([p.w,p.d,p.h],[36,32,9]);
    else if (p.kind === 'arena' && p.v === 'raptors') assert.deepEqual([p.w,p.d,p.h],[36,28,9]);
    else assert.ok(p.w >= 8 && p.w <= 30 && p.d >= 6.5 && p.d <= 17 && p.h >= 3 && p.h <= 7, name(p));
    assert.ok(p.items.length >= 8, name(p) + ' 摆设太少'); assert.ok(p.items.reduce((n, it) => n + it.parts.length, 0) <= 900, name(p) + ' 几何体太多');
    const s = [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|'); const other = sig.get(s);
    assert.ok(!other || other === p.kind, `${name(p)} 和 ${other} 摆的东西一模一样`); sig.set(s, p.kind); /* 同一种屋子的几个变体可以只差在颜色和个别摆设上，不同种的不行 */
    assert.equal(roomPlan(r, 0), p, '同一间屋子每次要拿到同一份'); assert.equal(roomPlan(r, 12), p, '配色十二种一轮');
  }
  /* 招牌性的东西得在：健身房要有跑步机，网吧要有电脑位，银行要有柜台和取款机…… */
  const must: Record<string, string[]> = { gym: ['treadmill', 'dumbbell rack', 'bench press', 'squat rack', 'weight machine', 'Power rack'], netbar: ['computer station', 'front desk', 'drink cooler'], bank: ['counter', 'ATM', 'queue ticket machine', 'waiting chair'], clinic: ['service window', 'clinic chair', 'Exam room', 'Triage desk'], mall: ['escalator', 'Bubble tea kiosk', 'mannequin', 'service desk'],
    hotel: ['front desk', 'luggage cart', 'Breakfast bar', 'Sofa'], court: ['Judge\'s bench', 'Plaintiff\'s table', 'Defendant\'s table', 'public gallery', 'Clerk\'s desk'], office: ['workstation', 'meeting room', 'front desk', 'printer'], eatery: ['food pass', 'dining table'], cafe: ['bar counter', 'order pickup rack'], shop: ['store shelf', 'checkout counter'], market: ['counter', 'island case'],
    library: ['bookshelf', 'reading table'], class: ['classroom desk', 'Lectern'], factory: ['assembly line', 'production machine'], salon: ['Barber chair', 'Shampoo bed', 'Barber pole'], ktv: ['Sofa', 'tea table', 'Speaker', 'karaoke console'], bar: ['bar counter', 'wine rack', 'stage'], mahjong: ['Community game table', 'Board game library', 'Coffee bar'], depot: ['store shelf', 'counter', 'parcel kiosk'],
    hall: ['service window', 'waiting chair', 'queue ticket machine'], studio: ['easel', 'paint table'], workshop: ['workbench', 'parts cabinet'], showroom: ['Show car', 'meeting table'], pet: ['Hut wall', 'fish tank', 'Cat tree'], inn: ['Bed', 'Wardrobe'], dorm: ['bunk bed', 'Metal locker'], temple: ['Offering table', 'Incense burner', 'Prayer cushion'], museum: ['display case', 'bench'],
    control: ['operator console', 'server rack'], home: ['Sofa', 'TV stand', 'meal table'], lobby: ['front desk', 'Sofa'], bath: ['Soaking pool', 'Sauna room', 'Lounger', 'Scrub table', 'locker'],
    garage: ['car lift', 'service bay', 'tool cabinet', 'workbench', 'tire', 'oil drum'], cinema: ['seat row', 'popcorn counter', 'fare machine', 'ticket check stand'], arena: ['bleachers', 'basketball hoop', 'ping pong table', 'badminton net', 'team bench'],
    metro: ['turnstile', 'platform doors', 'X-ray scanner', 'metal detector', 'fare machine', 'route map', 'escalator'], nightmkt: ['snack stall', 'sidewalk stall', 'folding table', 'lamp post'], pier: ['fishing spot', 'railing', 'tackle stand', 'fishing report board', 'fish bucket', 'seating bench'] };
  for (const k of ROOM_KINDS) { const names = new Set(roomPlan({ kind: k }, 0).items.map((it) => it.n)); for (const n of must[k]) assert.ok(names.has(n), `${k} 里没有${n}`); }
  assert.ok(roomPlan({ kind: 'factory', v: 'car' }, 0).items.some((it) => it.n === 'car body')); assert.ok(roomPlan({ kind: 'hall', v: 'border' }, 0).items.some((it) => it.n === 'self-serve lane'));
  assert.ok(roomPlan({ kind: 'workshop', v: 'drone' }, 0).items.some((it) => it.n === 'test flight cage')); assert.ok(roomPlan({ kind: 'clinic', v: 'hospital' }, 0).items.some((it) => it.n === 'IV chair'));
});

test('不穿模：家具在屋里、不互相插进去、不挡门；贴墙的贴着墙；贴地的够薄', () => {
  const bad: string[] = [];
  for (const p of plans()) {
    const std = p.items.filter((it) => it.layer === 'std').map((it) => ({ it, f: footOf(it) })), X = p.w / 2, Z = p.d / 2, e = 0.002;
    for (const { it, f } of std) {
      if (f[0] < -X - e || f[2] > X + e || f[1] < -Z - e || f[3] > Z + e) bad.push(`${name(p)}: ${it.n} is outside the room [${f.map((n) => n.toFixed(2))}]`);
      if (f[2] > X - 0.9 && f[1] < p.door + 0.6 && f[3] > p.door - 0.6) bad.push(`${name(p)}: ${it.n} blocks the door`);
      for (const part of it.parts) { const b = boxOf(part); if (b[1] < -e) bad.push(`${name(p)}: ${it.n} sinks into the floor`); if (b[4] > p.h + e) bad.push(`${name(p)}: ${it.n} pokes through the ceiling`); }
    }
    for (let i = 0; i < std.length; i++) for (let k = i + 1; k < std.length; k++) { const a = std[i].f, b = std[k].f; if (a[0] < b[2] - e && b[0] < a[2] - e && a[1] < b[3] - e && b[1] < a[3] - e) bad.push(`${name(p)}: ${std[i].it.n} and ${std[k].it.n} overlap`); }
    for (const it of p.items) for (const part of it.parts) {
      const b = boxOf(part);
      if (b[0] < -X - e || b[3] > X + e || b[2] < -Z - e || b[5] > Z + 0.3) bad.push(`${name(p)}: ${it.n} (${it.layer}) is outside the room`);
      if (it.layer === 'wall' && !(b[2] <= -Z + 0.2 || b[0] <= -X + 0.2 || b[3] >= X - 0.2)) bad.push(`${name(p)}: ${it.n} is marked as a wall item but is not against a wall`);
      if (it.layer === 'wall' && Math.min(b[3] - b[0], b[5] - b[2]) > 0.2) bad.push(`${name(p)}: ${it.n} is too thick for a wall item`);
      if (it.layer === 'flat' && b[4] > 0.07) bad.push(`${name(p)}: ${it.n} is too tall for a floor item`);
      if (it.layer === 'ceil' && b[1] < 1.9) bad.push(`${name(p)}: ${it.n} hangs too low and would hit people`);
    }
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('不闪：两个颜色不一样的面不会贴在同一个平面上', () => {
  const bad: string[] = [], square = (p: Part) => !p.rx && !p.rz && Math.abs(Math.sin((p.ry || 0) * 2)) < 1e-6;
  for (const p of plans()) {
    const boxes = p.items.flatMap((it) => it.parts.filter((x) => x.g === 'box' && square(x)).map((x) => ({ n: it.n, c: x.c + (x.glow ? '*' : ''), b: boxOf(x) })));
    /* 再把地板和三面墙也算进去 */
    boxes.push({ n: 'floor', c: 'floor', b: [-p.w / 2, -0.2, -p.d / 2, p.w / 2, 0, p.d / 2] }, { n: 'back wall', c: 'wall', b: [-p.w / 2 - 0.2, 0, -p.d / 2 - 0.2, p.w / 2 + 0.2, p.h, -p.d / 2] },
      { n: 'left wall', c: 'wall', b: [-p.w / 2 - 0.2, 0, -p.d / 2, -p.w / 2, p.h, p.d / 2] }, { n: 'right wall', c: 'wall', b: [p.w / 2, 0, -p.d / 2, p.w / 2 + 0.2, p.h, p.d / 2] });
    for (let i = 0; i < boxes.length; i++) for (let k = i + 1; k < boxes.length; k++) {
      const A = boxes[i], B = boxes[k]; if (A.c === B.c) continue;
      /* 只查镜头看得到的面：顶面、朝镜头的正面、左右两个侧面。底面和背面永远看不到 */
      for (const [ax, side] of [[1, 3], [2, 3], [0, 0], [0, 3]]) {
        if (Math.abs(A.b[ax + side] - B.b[ax + side]) > 0.0025) continue;
        if (ax === 0 && Math.abs(Math.abs(A.b[ax + side]) - p.w / 2) < 0.003) continue; /* 贴在左右墙上的那一面，也看不到 */
        const [u, w] = [0, 1, 2].filter((x) => x !== ax), ou = Math.min(A.b[u + 3], B.b[u + 3]) - Math.max(A.b[u], B.b[u]), ow = Math.min(A.b[w + 3], B.b[w + 3]) - Math.max(A.b[w], B.b[w]);
        if (ou > 0.02 && ow > 0.02) bad.push(`${name(p)}: ${A.n} and ${B.n} share a touching face (${'xyz'[ax]}=${A.b[ax + side].toFixed(3)})`);
      }
    }
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('人站的位置：在屋里、不在家具里、互相不挤；上班的有自己的位置', () => {
  const bad: string[] = [];
  for (const p of plans()) {
    const std = p.items.filter((it) => it.layer === 'std').map((it) => ({ n: it.n, f: footOf(it) })), X = p.w / 2 - 0.25, Z = p.d / 2 - 0.25;
    const staff = p.stand.filter((s) => s.staff).length, guest = p.stand.length - staff;
    if (ROOM_INFO[p.kind].roles.length && staff < 2) bad.push(`${name(p)}: staff need two spots`); if (guest < 4) bad.push(`${name(p)}: fewer than four customer spots`);
    /* 背景人和有名有姓的人一起查：都得在屋里、不在家具里、互相不叠在一起 */
    const all = [...p.stand, ...p.extras];
    all.forEach((s, i) => {
      if (Math.abs(s.x) > X || Math.abs(s.z) > Z) bad.push(`${name(p)}: spot ${i} is against a wall or outside the room (${s.x}, ${s.z})`);
      if (!s.on) for (const o of std) if (rectGap(s.x, s.z, o.f) < 0.24) bad.push(`${name(p)}: spot ${i} (${s.x}, ${s.z}) stands inside ${o.n}`);
      if (s.on && !std.some((o) => rectGap(s.x, s.z, o.f) < 0.3) && !(s.y && s.y > 2)) bad.push(`${name(p)}: spot ${i} is marked as on furniture, but there is no furniture next to it`);
      if (!s.on && s.x > p.w / 2 - 1.0 && Math.abs(s.z - p.door) < 0.6) bad.push(`${name(p)}: spot ${i} blocks the door`);
      for (let k = i + 1; k < all.length; k++) { const o = all[k]; if (Math.abs((s.y || 0) - (o.y || 0)) < 1 && Math.hypot(s.x - o.x, s.z - o.z) < 0.5) bad.push(`${name(p)}: spots ${i} and ${k} are crowded together (${s.x}, ${s.z}) (${o.x}, ${o.z})`); }
    });
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('走动的人和会动的东西：路线在屋里、不穿家具；流水线上的货、叉车不出屋子，数量不多', () => {
  const bad: string[] = [];
  for (const p of plans()) {
    const std = p.items.filter((it) => it.layer === 'std').map((it) => ({ n: it.n, f: footOf(it) })), X = p.w / 2 - 0.25, Z = p.d / 2 - 0.25;
    for (const s of [...p.stand, ...p.extras]) {
      if (!s.walk) continue; const [x2, z2] = s.walk, len = Math.hypot(x2 - s.x, z2 - s.z);
      if (len < 1.5) bad.push(`${name(p)}: the route from (${s.x}, ${s.z}) is too short`); if (s.on || s.a === 'Sitting' || s.a === 'Squat') bad.push(`${name(p)}: people who sit or are on furniture cannot have a route`);
      for (let d = 0; d <= len; d += 0.2) { const x = s.x + ((x2 - s.x) * d) / len, z = s.z + ((z2 - s.z) * d) / len;
        if (Math.abs(x) > X || Math.abs(z) > Z) { bad.push(`${name(p)}: the route from (${s.x}, ${s.z}) leaves the room`); break; }
        const hit = std.find((o) => rectGap(x, z, o.f) < 0.24); if (hit) { bad.push(`${name(p)}: the route from (${s.x}, ${s.z}) runs into ${hit.n}`); break; }
        if (x > p.w / 2 - 1.0 && Math.abs(z - p.door) < 0.6) { bad.push(`${name(p)}: the route from (${s.x}, ${s.z}) blocks the door`); break; } }
    }
    if (p.movers.length > 14) bad.push(`${name(p)}: too many movers (${p.movers.length})`);
    if (p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) > 90) bad.push(`${name(p)}: the movers have too many meshes`);
    for (const m of p.movers) { if (!(m.t > 0)) bad.push(`${name(p)}: a mover has no trip time set`);
      for (const at of [m.a, m.b]) for (const part of m.parts) { const b = boxOf(part), x0 = b[0] + at[0], x1 = b[3] + at[0], z0 = b[2] + at[2], z1 = b[5] + at[2];
        if (x0 < -p.w / 2 - 0.01 || x1 > p.w / 2 + 0.01 || z0 < -p.d / 2 - 0.01 || z1 > p.d / 2 + 0.3 || b[1] + at[1] < -0.01) bad.push(`${name(p)}: a mover leaves the room`); } }
  }
  assert.deepEqual([...new Set(bad)], []);
  /* 主人给的单子上点了名的：电子厂要有流水线和生产设备，工人坐成一排排；仓库要有高货架、叉车、传送带；人才市场要有招聘窗口、面试桌和等活的年轻人 */
  const has = (r: Parameters<typeof roomPlan>[0], ...names: string[]) => { const p = roomPlan(r, 0), got = new Set(p.items.map((it) => it.n)); for (const n of names) assert.ok(got.has(n), `${name(p)} 里没有${n}`); return p; };
  const fac = has({ kind: 'factory' }, 'assembly line', 'production machine', 'reflow oven', 'QC station', 'parts rack', 'pallet'); assert.ok(fac.movers.length >= 2, '流水线上的板子要会走');
  assert.ok([...fac.stand, ...fac.extras].filter((s) => s.wear === 4).length >= 14, '工人穿工服'); assert.ok(fac.stand.some((s) => s.staff && s.walk), '线长在巡线');
  const wh = has({ kind: 'depot', v: 'warehouse' }, 'tall rack', 'conveyor belt', 'delivery truck', 'roll cage', 'packing table'); assert.ok(wh.movers.some((m) => m.mode === 'stop'), '叉车要会开');
  const jobs = has({ kind: 'hall', v: 'jobs' }, 'service window', 'interview table', 'plastic stool', 'job board', 'sign-in desk'); assert.ok(jobs.items.filter((it) => it.n === 'interview table').length >= 3 && jobs.items.filter((it) => it.n === 'plastic stool').length >= 8);
  has({ kind: 'office', v: 'tech' }, 'workstation', 'meeting room', 'tea station', 'whiteboard', 'Fridge'); assert.ok(roomPlan({ kind: 'office', v: 'tech' }, 0).items.filter((it) => it.n === 'workstation').length >= 12);
  /* 第二、三批：快餐店、奶茶店、咖啡厅、超市、夜市、电影院、体育馆、地铁站、汽修厂，各有各的样子 */
  has({ kind: 'eatery' }, 'food pass', 'dining table', 'sterilizer cabinet'); assert.ok(roomPlan({ kind: 'eatery' }, 0).items.filter((it) => it.n === 'dining table').length >= 6);
  for (const [v, n] of [['noodle', 'Noodle station'], ['steam', 'Steamer stack'], ['fastfood', 'Order kiosk'], ['bbq', 'grill'], ['chaa', 'bakery case'], ['seafood', 'seafood ice table'], ['tearoom', 'dim sum cart']]) has({ kind: 'eatery', v }, n);
  has({ kind: 'cafe', v: 'tea' }, 'operator console', 'ice machine', 'bar counter', 'order pickup rack'); has({ kind: 'cafe' }, 'bar counter', 'dessert case', 'Sofa', 'wooden table', 'bookshelf');
  const sup = has({ kind: 'shop', v: 'super' }, 'store shelf', 'freezer case', 'drink fridge', 'checkout counter', 'shopping cart', 'produce island', 'promo display'); assert.ok(sup.items.filter((it) => it.n === 'store shelf').length >= 6 && sup.items.filter((it) => it.n === 'checkout counter').length >= 3);
  const nm = roomPlan({ kind: 'nightmkt' }, 0); assert.equal(nm.walls, 'back', '夜市是露天的'); assert.ok(nm.items.filter((it) => it.n === 'snack stall').length >= 5 && nm.items.filter((it) => it.n === 'folding table').length >= 4);
  const cin = roomPlan({ kind: 'cinema' }, 0); assert.ok(cin.items.filter((it) => it.n === 'seat row').length >= 4); assert.ok([...cin.stand, ...cin.extras].filter((s) => s.a === 'Sitting' && s.ry === Math.PI).length >= 20, '观众都朝着银幕坐');
  const met = roomPlan({ kind: 'metro' }, 0); assert.ok(met.items.filter((it) => it.n === 'turnstile').length >= 6); assert.ok(met.movers.some((m) => m.mode === 'stop' && m.parts.length >= 8), '列车要进站');
  const are = roomPlan({ kind: 'arena' }, 0); assert.ok([...are.stand, ...are.extras].filter((s) => s.hold === 'racket').length >= 5 && are.movers.length >= 2, '有人打球，球在动');
  assert.ok([...roomPlan({ kind: 'gym' }, 0).extras].filter((s) => s.hold === 'dumbbell').length >= 4, '健身房有人举哑铃'); assert.ok(roomPlan({ kind: 'garage' }, 0).stand.some((s) => s.staff && s.hold === 'wrench'));
  for (const k of ROOM_KINDS) assert.ok(typeof ROOM_SOUND[k] === 'string' && (AMBS as readonly string[]).includes(ROOM_SOUND[k]), k + ' 没有背景声');
  assert.ok(busy('mall', 15, true) > busy('mall', 15) && busy('office', 10, true) < busy('office', 10) && busy('nightmkt', 21) > busy('nightmkt', 11) && busy('metro', 8) > busy('metro', 14), '周末、早晚高峰、夜里各不一样');
  has({ kind: 'market' }, 'counter', 'island case', 'repair bench', 'cardboard box', 'small cart'); has({ kind: 'market', v: 'gold' }, 'jewellery display case', 'island case', 'gold testing desk', 'safe'); has({ kind: 'market', v: 'fish' }, 'fish tank', 'ice table', 'dried goods stand', 'foam box');
});

test('屋里是热闹的：网吧一排排电脑前都有人，健身房人人在练，别的地方也各有各的人气', () => {
  const net = roomPlan({ kind: 'netbar' }, 0), pcs = net.items.filter((it) => it.n === 'computer station').length, seated = [...net.stand, ...net.extras].filter((s) => s.a === 'Sitting').length;
  assert.ok(pcs >= 24, '网吧的电脑 ' + pcs + ' 台'); assert.ok(seated >= pcs, '每台电脑前都留了人的位置'); assert.ok(net.extras.length >= 16);
  const gym = roomPlan({ kind: 'gym' }, 0), moving = (s: { a?: string }) => s.a === 'Run' || s.a === 'Sitting' || s.a === 'Squat' || s.a === 'Clapping' /* 举哑铃、拉龙门架的 */, count = (n: string) => gym.items.filter((it) => it.n === n).length;
  assert.ok(gym.extras.length >= 10 && gym.extras.every(moving), '健身房的背景人都在练'); assert.ok(gym.stand.filter((s) => !s.staff).every(moving), '来健身的熟人也都在练，没有干站着的');
  /* 主人说：健身房里应该都是举铁的人，有很多器械 */
  assert.ok(count('squat rack') >= 3 && count('bench press') >= 3 && count('weight machine') >= 4 && count('dumbbell rack') >= 2 && count('treadmill') >= 3, '器械要多');
  const lifters = [...gym.stand, ...gym.extras].filter((s) => s.a === 'Squat'); assert.ok(lifters.length >= 5 && lifters.every((s) => (s.bar || 0) > 0.5), '扛着杠铃的至少五个');
  assert.ok([...gym.stand, ...gym.extras].filter((s) => s.a === 'Squat' || s.a === 'Sitting').length > [...gym.stand, ...gym.extras].filter((s) => s.a === 'Run').length * 2, '举铁的比跑步的多得多');
  const mkt = roomPlan({ kind: 'market', v: 'veg' }, 0); assert.ok(mkt.items.filter((it) => it.n === 'Veggie stall').length >= 11, '菜市场要有很多菜摊'); assert.ok(mkt.items.some((it) => it.n === 'Fish stall') && mkt.items.some((it) => it.n === 'Meat stall')); assert.ok(mkt.extras.length >= 12);
  /* 别的屋子：除了人家和客房，都有背景人；坐着的人数对得上这个地方（麻将桌坐满、教室坐了大半） */
  for (const r of ROOM_REFS) { const p = roomPlan(r, 0); if (['home', 'inn', 'dorm'].includes(p.kind)) continue; assert.ok(p.extras.length >= 1, name(p) + ' 里没有背景人'); }
  const sit = (k: Parameters<typeof roomPlan>[0]) => { const p = roomPlan(k, 0); return [...p.stand, ...p.extras].filter((s) => s.a === 'Sitting').length; };
  assert.equal(sit({ kind: 'mahjong' }), 14, 'four communal tables, with two seats free'); assert.ok(sit({ kind: 'class' }) >= 10); assert.ok(sit({ kind: 'eatery' }) >= 10); assert.ok(sit({ kind: 'office' }) >= 9); assert.ok(sit({ kind: 'control' }) >= 7); assert.ok(sit({ kind: 'court' }) >= 12);
  /* 多热闹跟着钟点走，但什么时候都不冷清 */
  for (const k of ROOM_KINDS) for (let h = 0; h < 24; h++) { const f = busy(k, h); assert.ok(f >= 0.3 && f <= 1, `${k} ${h} 点 ${f}`); }
  assert.ok(busy('netbar', 21) > busy('netbar', 10)); assert.ok(busy('gym', 20) > busy('gym', 14)); assert.ok(busy('office', 10) > busy('office', 2)); assert.equal(busy('eatery', 12), 1); assert.ok(busy('ktv', 22) > busy('ktv', 10));
  assert.equal(busy('gym', 20), busy('gym', 44), '钟点绕一圈是一样的');
});

test('几何算术：转过的方块占的地算得对', () => {
  const p: Part = { g: 'box', p: [1, 0.5, 2], s: [2, 1, 4], c: '#fff', ry: Math.PI / 2 }, b = boxOf(p);
  assert.ok(Math.abs(b[0] - -1) < 1e-9 && Math.abs(b[3] - 3) < 1e-9 && Math.abs(b[2] - 1) < 1e-9 && Math.abs(b[5] - 3) < 1e-9); assert.equal(corners(p).length, 8);
  const tilt = boxOf({ g: 'box', p: [0, 1, 0], s: [2, 0.2, 1], c: '#fff', rz: Math.PI / 2 }); assert.ok(Math.abs(tilt[4] - 2) < 1e-9 && Math.abs(tilt[3] - 0.1) < 1e-9);
  assert.deepEqual(footOf({ n: 'x', layer: 'std', parts: [{ g: 'cyl', p: [0, 0.5, 0], s: [0.3, 1, 0.3], c: '#fff' }] }).map((n) => +n.toFixed(3)), [-0.3, -0.3, 0.3, 0.3]);
});

test('在场所里上班的人：行当对得上这个地方，白天两位、夜里换一位值班；说的话、聊天的背景也跟着地方走', () => {
  assert.equal(new Set(VENUE_ROLES).size, VENUE_ROLES.length); assert.ok(VENUE_ROLES.length >= 50); assert.ok(PEOPLE_TOTAL < 10000);
  /* The night shift follows the Toronto clock now (households.ts nightShift uses cityHour; it was Beijing time): 16:00 UTC is 11:00 in Toronto, 06:00 UTC is 01:00 (winter, UTC−5) */
  const all = people(), day = Date.UTC(2026, 10, 27, 16), night = Date.UTC(2026, 10, 28, 6); assert.equal(nightShift(day), false); assert.equal(nightShift(night), true);
  for (const k of ROOM_KINDS) {
    const info = ROOM_INFO[k]; assert.ok(info.icon);
    if (k === 'home' || k === 'lobby') { assert.equal(info.roles.length, 0); continue; }
    assert.equal(info.roles.length, 2, k); assert.ok(info.staff.length >= 3 && info.guest.length >= 3 && info.doing, k);
    for (const line of [...info.staff, ...info.guest]) assert.ok(line.length >= 4 && line.length <= 80, k + '：' + line);
    const d = venueStaff(k, 'p:cbd:x:3:20', day), n = venueStaff(k, 'p:cbd:x:3:20', night);
    assert.equal(d.length, 2); assert.equal(n.length, 1); assert.ok(!d.includes(n[0]), '夜班是另一个人');
    assert.deepEqual(d.map((i) => all[i].job), info.roles, k); assert.equal(all[n[0]].job, info.roles[0]);
    for (const i of [...d, ...n]) { assert.ok(i >= WORKER_BASE && i < PEOPLE_TOTAL); assert.ok(personaOf(all[i]).includes(all[i].job)); assert.ok(info.staff.includes(hello(k, i, '某处'))); }
    assert.ok(info.guest.includes(hello(k, 7, '某处')), k + ' 的客人说的话');
    const v: Inside = { kind: k, id: 'p:cbd:x:3:20', title: '某处', sub: '', from: 'street', place: 'x' };
    assert.ok(insideCtx(v, d[0]).includes('work')); assert.ok(insideCtx(v, 7).includes(info.doing));
    assert.deepEqual(venueStaff(k, 'p:cbd:x:3:20', day + 60000), d); assert.deepEqual(peopleFor(v, day, 10).slice(0, 2), venueStaff(k, 's:cbd:3', day), '屋里排在最前面的是这栋楼里上班的人');
  }
  /* 大堂还是原来那批前台、保安 */
  for (const i of venueStaff('lobby', 't:1:2', day)) assert.ok(i >= STAFF_BASE && i < WORKER_BASE);
  assert.ok(WORKER_EACH >= 4); assert.match(all[WORKER_BASE].job, /./);
  /* 同一种地方、不同的两家，不是同一批人 */
  assert.notDeepEqual(venueStaff('gym', 'p:tech:gym:1:9', day), venueStaff('gym', 'p:fitness:gym:1:2', day));
});
