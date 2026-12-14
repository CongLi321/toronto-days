// 三百位街坊的日子：行当对得上上班的地方，上班的钟点在班上，饭点去吃饭，晚上和周末去干自己喜欢的事；人进了哪间屋子也跟着走。
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACE_DEFS } from './data';
import { LAYOUTS } from './layouts';
import { bldPeople, homePeople } from './households';
import { PLACES, RESIDENT_COUNT, ROOM_MAX, SCENE_MIN, DOOR_MIN, awayAt, cityDow, cityHour, cityWeekend, goingAt, presentIn, residents, sceneOf, visitorsIn, whereAt, workersIn, workingAt } from './residents';
import { doorScenes, sceneIds } from './townScenes';
import { EATS, ERRANDS, HOBBIES, OFFICE_JOB, hobbiesOf, isMealTime, onShift, outingOf, siteOf, slotOf } from './routine';

const HOUR = 3600000;
/** 2026-11-23 是星期一。多伦多时间（冬令时，UTC−5）这一天的 h 点 */
const at = (h: number, day = 0) => Date.UTC(2026, 10, 23 + day, 0, 0, 0) + (h + 5) * HOUR;
const places = new Set(PLACES.map((p) => p.id as string));
/** 一条街 / 一个地标上有没有这个场所 */
const hasPlace = (d: string, place: string) => { const L = (LAYOUTS as Record<string, () => { blds: { place?: string }[]; placeAt?: Record<string, unknown> }>)[d]?.(); return !!L && (L.blds.some((b) => b.place === place) || !!L.placeAt?.[place]); };

test('钟点和星期：多伦多时间；星期一到星期五上班，星期六、星期天是周末', () => {
  assert.equal(Math.round(cityHour(at(9))), 9); assert.equal(cityDow(at(9)), 1); assert.equal(cityDow(at(9, 5)), 6); assert.equal(cityDow(at(9, 6)), 0);
  assert.equal(cityWeekend(at(9)), false); assert.equal(cityWeekend(at(9, 5)), true); assert.equal(cityWeekend(at(23.5, 4)), false); assert.equal(cityWeekend(at(0.5, 5)), true);
  assert.deepEqual([7, 12, 20, 2].map(slotOf), [0, 1, 2, 3]);
  assert.ok(onShift('office', 10) && !onShift('office', 20) && onShift('night', 23) && onShift('night', 2) && !onShift('night', 12) && onShift('early', 7) && !onShift('early', 17));
});

test('行当对得上上班的地方：那条街上真有那个场所；满城跑的、不上班的没有固定的地方', () => {
  /* The table as it stands after the enter budget (2026-11-27, routine.ts): every workplace is a street, a landmark or one of the open doors */
  for (const [job, d, place] of [['Assembly Line Worker', 'longhua', 'factory'], ['Programmer', 'tech', 'office'], ['Software Developer', 'tech', 'office'], ['Walk-in Clinic Nurse', 'hospital', 'clinic'], ['Fitness Trainer', 'fitness', 'gym'], ['Market vendor', 'dongmen', 'snack'], ['Jewellery counter clerk', 'shuibei', 'goldmkt'],
    ['Stock clerk', 'village', 'store'], ['Pacific Mall booth helper', 'hqb', 'market'], ['Phone Repair', 'hqb', 'phones'], ['Studio painter', 'dafen', 'artshop'], ['Airport Ground Crew', 'airport', 'checkin'], ['Barista', 'tech', 'luckin'], ['Line Cook', 'dongmen', 'mcd'], ['Bank Teller', 'bankhall', 'bank']] as const) {
    const s = siteOf(job); assert.deepEqual(s, { d, place }, job); assert.ok(doorScenes().some((x) => x.d === d && x.place === place), `${job}: ${d}/${place} is not a door the player can enter`);
  }
  /* trades whose workplace is scenery now: out on that street */
  for (const [job, d] of [['GO Train Security Screener', 'tech'], ['GO Train Operator', 'tech'], ['Realtor', 'village'], ['Construction Worker', 'bay'], ['York University Student', 'szu'], ['TMU Student', 'szu']] as const) assert.deepEqual(siteOf(job), { d }, job);
  for (const job of ['Delivery Courier', 'Rideshare Driver', 'Moving van driver', 'Retired, minding the grandkids', 'New grad, job hunting', 'Freelancer', 'Postpartum nanny']) assert.equal(siteOf(job), null, job);
  let withSite = 0;
  for (const r of residents()) {
    if (!r.site) continue; withSite++;
    assert.ok(places.has(r.site.d), `${r.name}(${r.job}）上班的那一片不存在：${r.site.d}`); assert.equal(r.haunts[0], r.site.d, '上班的那一片排在常去的地方最前面');
    if (r.site.place) { assert.ok(PLACE_DEFS[r.site.place], r.site.place); assert.ok(hasPlace(r.site.d, r.site.place), `${r.job}:${r.site.d} 没有 ${r.site.place}`); }
  }
  assert.ok(withSite >= 170 && withSite <= 270, '有固定上班地点的人 ' + withSite);
  assert.ok(OFFICE_JOB.test('Programmer') && !OFFICE_JOB.test('Assembly Line Worker') && !OFFICE_JOB.test('Walk-in Clinic Nurse'));
});

test('爱好、要办的事、吃饭的地方：去的都是真有的地方；每个人两样爱好，年纪不一样偏好不一样', () => {
  for (const h of HOBBIES) for (const [d, place] of h.at) { assert.ok(places.has(d), `${h.name} 去的地方不存在：${d}`); if (place) assert.ok(hasPlace(d, place), `${h.name}:${d} 没有 ${place}`); }
  for (const e of ERRANDS) { assert.ok(e.hours[0] < e.hours[1]); for (const [d, place] of e.at) { assert.ok(places.has(d), e.name + ' ' + d); if (place) assert.ok(hasPlace(d, place), `${e.name}:${d} 没有 ${place}`); } }
  for (const [d, list] of Object.entries(EATS)) { assert.ok(places.has(d), d); for (const p of list) assert.ok(hasPlace(d, p), `${d} 没有 ${p}`); }
  const ids = new Set(HOBBIES.map((h) => h.id)), count: Record<string, number> = {};
  for (const r of residents()) { assert.equal(r.hobbies.length, 2); assert.notEqual(r.hobbies[0], r.hobbies[1]); for (const h of r.hobbies) { assert.ok(ids.has(h)); count[h] = (count[h] || 0) + 1; } }
  for (const h of HOBBIES) assert.ok((count[h.id] || 0) >= 8, `${h.name} 只有 ${count[h.id] || 0} 个人喜欢`);
  const old = residents().filter((r) => r.age >= 45), young = residents().filter((r) => r.age <= 28), likes = (list: typeof old, id: string) => list.filter((r) => r.hobbies.includes(id)).length / list.length;
  assert.ok(likes(old, 'park') > likes(young, 'park') && likes(young, 'net') > likes(old, 'net'), '年纪大的更爱逛公园，年轻的更爱上网');
  assert.deepEqual(hobbiesOf(30, (k) => (k * 0.37) % 1), hobbiesOf(30, (k) => (k * 0.37) % 1));
});

test('出门去哪：饭点去吃饭、晚上去玩、白天办事——同样的人同样的时段每次都一样', () => {
  const p = { haunts: ['village', 'hqb', 'cbd'], hobbies: ['gym', 'night'], base: 'tech' }, roam = () => 'bay';
  assert.ok(isMealTime(12) && isMealTime(19) && !isMealTime(15));
  const meal = outingOf(p, 12.2, false, [0.1, 0.5, 0.5, 0.5], roam); assert.equal(meal.why, 'meal'); assert.equal(meal.d, 'tech'); assert.ok(EATS.tech.includes(meal.place!));
  assert.notEqual(outingOf(p, 15, false, [0.1, 0.5, 0.5, 0.5], roam).why, 'meal', '不是饭点不去吃饭');
  const errand = outingOf(p, 10, false, [0.45, 0.5, 0.2, 0.5], roam); assert.equal(errand.why, 'errand');
  const bank = ERRANDS.find((e) => e.id === 'bank')!; for (let x = 0; x < 1; x += 0.05) assert.notEqual(outingOf(p, 10, true, [0.45, x, 0.2, 0.5], roam).d, bank.at[0][0], '周末银行不办事');
  const fun = outingOf(p, 21, false, [0.6, 0.3, 0.2, 0.5], roam); assert.equal(fun.why, 'hobby'); assert.ok(['fitness', 'dongmen'].includes(fun.d));
  assert.equal(outingOf(p, 21, false, [0.95, 0.3, 0.2, 0.5], roam).why, 'stroll');
  assert.deepEqual(outingOf(p, 21, false, [0.6, 0.3, 0.2, 0.5], roam), fun);
});

test('一天下来：上班的钟点多数人在班上，周末写字楼空了、店里厂里照常；在家、出门、上班三样只占一样', () => {
  const count = (ms: number) => { let work = 0, out = 0, home = 0; for (let i = 0; i < RESIDENT_COUNT; i++) { const g = goingAt(i, ms), w = workingAt(i, ms); if (g) out++; else if (w) work++; else home++;
    /* out in the open on a street (whereAt) only when not inside a room: people who came for a place behind a door are in that room; people at work with a room are in it, the others work out on their street */
    const s = sceneOf(i, ms); assert.deepEqual(awayAt(i, ms), g || w); assert.equal(!!s, !!(g || w)); assert.equal(whereAt(i, ms), s && !s.place ? s.d : null); if (g) assert.deepEqual(s, g); else if (w) { assert.equal(s!.why, 'work'); assert.equal(s!.d, w.d); } } return { work, out, home }; };
  const mon10 = count(at(10.5)), mon21 = count(at(21)), mon4 = count(at(4)), sat10 = count(at(10.5, 5));
  // At 4 a.m. the city still staffs each scene and street door; up to eleven other neighbours may be out.
  const reserved = sceneIds().length * SCENE_MIN + doorScenes().filter(door => !door.spot).length * DOOR_MIN;
  assert.ok(mon10.work >= 90, '星期一上午在班上的 ' + mon10.work); assert.ok(mon4.home >= RESIDENT_COUNT - reserved - 11 && mon4.home > mon21.home, '凌晨四点在家的 ' + mon4.home + '（其余的是每个场景留的那两位）'); assert.ok(mon21.out > mon10.out, '晚上出门的比上午多');
  assert.ok(sat10.work < mon10.work * 0.75, `周末上班的（${sat10.work}）比平常（${mon10.work}）少`);
  const office = residents().filter((r) => r.site && r.rhythm === 'office' && OFFICE_JOB.test(r.job)), shop = residents().filter((r) => r.site && !OFFICE_JOB.test(r.job));
  const rate = (list: typeof office, ms: number) => list.filter((r) => workingAt(r.i, ms)).length / Math.max(1, list.length);
  assert.ok(rate(office, at(11)) > 0.8 && rate(office, at(11, 5)) < 0.3, '写字楼里的人平常在班上，周末不在'); assert.ok(shop.filter((r) => workingAt(r.i, at(11, 5)) || workingAt(r.i, at(22, 5)) || workingAt(r.i, at(8, 5))).length > shop.length * 0.5, '店里厂里周末照常');
  for (const r of residents()) if (!r.site) assert.equal(workingAt(r.i, at(11)), null, r.job + ' 没有固定上班的地方');
  /* 上班的人在公司那间屋子里，不在家，也不在街上 */
  let seen = 0;
  for (const r of residents()) { const w = workingAt(r.i, at(10.5)); if (!w || goingAt(r.i, at(10.5)) || !r.site?.place) continue;
    /* a room holds ROOM_MAX residents: the first ones on shift are inside it, the rest of the crew are out front on that street — one or the other, never both, never at home */
    const inRoom = workersIn(r.site.d, r.site.place, at(10.5)).includes(r.i), outFront = presentIn(r.site.d, at(10.5)).includes(r.i);
    assert.ok(inRoom !== outFront, r.name + ' at work is in one place'); assert.ok(workersIn(r.site.d, r.site.place, at(10.5)).length <= ROOM_MAX); if (outFront) assert.equal(workersIn(r.site.d, r.site.place, at(10.5)).length, ROOM_MAX, '只有屋里站满了才有人在门口');
    assert.ok(!homePeople(r.i, at(10.5)).includes(r.i), '上班的人不在家'); if (inRoom) seen++; }
  assert.ok(seen >= 40, '在屋里上班的 ' + seen);
});

test('进了哪间屋子：在这儿上班的、冲着这儿来的排在前面；冲着别处来的不会出现在这间；一个人同一时刻只在一个地方', () => {
  const ms = at(10.5), n = 12;
  const fac = bldPeople('factory', 'longhua', 3, n, ms, 10, 'factory').filter((i) => i < RESIDENT_COUNT), workers = workersIn('longhua', 'factory', ms);
  assert.ok(workers.length >= 3, '厂里上班的居民 ' + workers.length); assert.deepEqual(fac.slice(0, Math.min(workers.length, ROOM_MAX)), workers.slice(0, ROOM_MAX), '在厂里上班的排在最前面');
  for (const i of fac.slice(0, Math.min(workers.length, ROOM_MAX))) assert.deepEqual(residents()[i].site, { d: 'longhua', place: 'factory' }, residents()[i].job + ' works in the plant');
  /* 晚上：冲着某个场所来的人在那个场所里（不在街上），也只在那一个场所里 */
  const eve = at(20.5); let aimed = 0;
  for (const door of doorScenes()) {
    if (door.spot) continue; const who = visitorsIn(door.d, door.place, eve), inRoom = bldPeople(door.kind, door.d, 0, n, eve, 10, door.place);
    for (const i of who) { assert.deepEqual(goingAt(i, eve), sceneOf(i, eve)); assert.equal(goingAt(i, eve)!.place, door.place); assert.ok(inRoom.includes(i), `${door.d} ${door.place} 里应该有 r${i}`); assert.ok(!presentIn(door.d, eve).includes(i), '在屋里的人不在街上'); aimed++; }
    for (const other of doorScenes()) if (other !== door && !other.spot) for (const i of who) assert.ok(!bldPeople(other.kind, other.d, 1, n, eve, 10, other.place).includes(i), '冲着别处来的不在这间');
  }
  assert.ok(aimed >= 30, '冲着场所来的 ' + aimed);
  for (const i of [3, 77, 150, 299]) { const g = awayAt(i, eve), home = homePeople(i, eve).includes(i); assert.equal(home, !g, '在家和不在家只占一样'); }
});
