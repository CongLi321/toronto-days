// 楼里有谁：每栋楼什么时候进去都有人；街上的 300 位不会同时在街上和家里；楼里的人不上街。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { awayAt, HOME_BASE, HOME_MAX, HOME_SLOTS, PEOPLE_TOTAL, RESIDENT_COUNT, STAFF_BASE, STAFF_COUNT, WORKER_COUNT, people, personaOf, presentIn, residentById, residents, whereAt } from './residents';
import { bldPeople, hashKey, hello, homeInside, homePeople, insideCtx, nightShift, staffPeople, towerPeople } from './households';

const T0 = Date.UTC(2026, 10, 26, 17, 0, 0); /* 多伦多时间中午 12 点（冬令时，UTC−5） */
const HOUR = 3600000;

test('人：街上的 300 位编号和名字不变；后面是住在小楼里的和在楼里上班的，都查得到', () => {
  const all = people(), first = residents();
  assert.equal(all.length, PEOPLE_TOTAL); assert.equal(first.length, RESIDENT_COUNT);
  assert.equal(STAFF_BASE, HOME_BASE + HOME_SLOTS * HOME_MAX); assert.equal(PEOPLE_TOTAL, STAFF_BASE + STAFF_COUNT + WORKER_COUNT); assert.ok(PEOPLE_TOTAL < 10000, '编号最多四位数');
  for (let i = 0; i < RESIDENT_COUNT; i++) assert.equal(all[i], first[i]);
  assert.equal(new Set(first.map((r) => r.name)).size, RESIDENT_COUNT, '街上的 300 位不重名');
  all.forEach((p, i) => { assert.equal(p.i, i); assert.equal(p.id, 'r' + i); assert.ok(p.name && p.job && p.from && p.say && p.age >= 19 && p.age < 60, 'r' + i); });
  for (const i of [0, 299, 300, 1299, 1300, PEOPLE_TOTAL - 1]) assert.equal(residentById('r' + i), all[i]);
  for (const bad of ['r' + PEOPLE_TOTAL, 'r99999', 'r-1', 'x12', 'r', '', 'r1.5', 12, null, undefined]) assert.equal(residentById(bad), null, String(bad));
  /* 在楼里上班的人，行当是楼里的行当；资料写得出来 */
  for (let i = STAFF_BASE; i < STAFF_BASE + 40; i++) { assert.match(all[i].job, /Front desk|Security|Property|Cleaning|manager|Parcel|super|Elevator/); assert.ok(personaOf(all[i]).includes(all[i].name)); }
});

test('楼里的人不上街：街上出现的只有前 300 位', () => {
  for (let h = 0; h < 24; h += 3) {
    for (const place of ['village', 'cbd', 'hqb']) for (const i of presentIn(place, T0 + h * HOUR)) assert.ok(i < RESIDENT_COUNT);
    for (const i of [HOME_BASE, HOME_BASE + 77, STAFF_BASE, PEOPLE_TOTAL - 1]) assert.equal(whereAt(i, T0 + h * HOUR), null);
  }
});

test('小楼：什么时候进去都有人；户主在外面的时候不在家，在家的时候不在街上', () => {
  let ownerHome = 0, ownerOut = 0;
  for (let k = 0; k < 420; k++) for (const h of [0, 7, 13, 20]) {
    const ms = T0 + h * HOUR, who = homePeople(k, ms);
    if (k >= RESIDENT_COUNT) { assert.deepEqual(who, [], '空房里没有人'); continue; }
    assert.ok(who.length >= 1 && who.length <= 3, `第 ${k} 栋 ${h} 点没人`); assert.equal(new Set(who).size, who.length);
    for (const i of who) assert.ok(people()[i], '人要查得到');
    if (k < RESIDENT_COUNT) { const out = awayAt(k, ms) !== null; /* 出门了、去上班了，都算不在家 */ assert.equal(who.includes(k), !out, '户主要么在家要么在外面'); if (out) ownerOut++; else ownerHome++; }
  }
  assert.ok(ownerHome > 100 && ownerOut > 100, '户主有时在家有时不在');
  /* 同一栋楼、同一个时刻，问几次都是同一批人；不同的楼住的不是同一批人 */
  assert.deepEqual(homePeople(12, T0), homePeople(12, T0)); assert.notDeepEqual(homePeople(12, T0).filter((i) => i >= HOME_BASE), homePeople(13, T0).filter((i) => i >= HOME_BASE));
  const seen = new Set<number>(); for (let k = 0; k < HOME_MAX; k++) for (const i of homePeople(k, T0).filter((x) => x >= HOME_BASE)) { assert.ok(!seen.has(i), '同住的人只住一栋'); seen.add(i); }
});

test('门牌：头 300 栋是“某某家”，再多的是空房（玩家买下以后是“我的小楼”）', () => {
  const a = homeInside(5), b = homeInside(RESIDENT_COUNT + 5), o = residents()[5];
  assert.equal(a.title, o.name + '\'s home'); assert.equal(a.kind, 'home'); assert.equal(a.id, 'h:5'); assert.equal(a.from, 'map'); assert.ok(a.sub.includes(o.job) && a.sub.includes(o.from));
  assert.equal(b.title, 'Empty house'); assert.equal(b.id, 'h:' + (RESIDENT_COUNT + 5)); assert.ok(b.sub.includes('for sale'));
  assert.equal(homeInside(RESIDENT_COUNT + 5, true).title, 'My house'); assert.equal(homeInside(-1).title, 'Empty house');
});

test('上班的人：白天一两位，夜里一位值班的，白班夜班不是同一个人；同一栋楼每次问都一样', () => {
  const day = T0, night = T0 + 12 * HOUR; assert.equal(nightShift(day), false); assert.equal(nightShift(night), true); assert.equal(nightShift(T0 + 9 * HOUR), true); assert.equal(nightShift(T0 - 5 * HOUR + 1), false);
  for (const key of ['s:cbd:3', 't:120:-340', 's:village:0', 't:0:0']) {
    const d = staffPeople(key, day), n = staffPeople(key, night);
    assert.ok(d.length >= 1 && d.length <= 2 && n.length === 1); assert.equal(new Set(d).size, d.length);
    for (const i of [...d, ...n]) assert.ok(i >= STAFF_BASE && i < PEOPLE_TOTAL);
    assert.ok(!d.includes(n[0]), '夜班是另一个人'); assert.deepEqual(staffPeople(key, day + 60000), d); assert.deepEqual(towerPeople(key, day), d);
  }
  assert.notDeepEqual(staffPeople('s:cbd:3', day), staffPeople('s:cbd:4', day));
  assert.equal(hashKey('abc'), hashKey('abc')); assert.notEqual(hashKey('abc'), hashKey('abd')); assert.ok(hashKey('') >= 0);
});

test('街上的楼：大堂里有上班的人，可能还有来逛街、进了楼的居民（街上站着的那几位不算）；人家里住着一两位', () => {
  const n = 20, shown = 10;
  for (const d of ['cbd', 'hqb', 'village']) for (const h of [2, 10, 19]) {
    const ms = T0 + h * HOUR, onStreet = presentIn(d, ms).slice(0, shown), inside = new Set<number>();
    for (let b = 0; b < n; b++) {
      const who = bldPeople('lobby', d, b, n, ms, shown); assert.ok(who.length >= 1 && who.length <= 5); assert.equal(new Set(who).size, who.length);
      for (const i of who) { if (i < RESIDENT_COUNT) { assert.ok(!onStreet.includes(i), '站在街上的人不能同时在楼里'); assert.ok(presentIn(d, ms).includes(i), '楼里的居民得是这会儿来了这条街的'); assert.ok(!inside.has(i), '一个人只在一栋楼里'); inside.add(i); } else assert.ok(i >= STAFF_BASE); }
      const fam = bldPeople('home', d, b, n, ms, shown); assert.ok(fam.length >= 1 && fam.length <= 2 && fam.every((i) => i >= HOME_BASE && i < STAFF_BASE));
    }
  }
});

test('开口的第一句和给聊天接口的背景：每个人都有，写明了在哪', () => {
  const home = homeInside(9), lobby = { kind: 'lobby' as const, id: 's:cbd:3:20', title: 'International Commerce Centre', sub: 'Financial District', from: 'street' as const };
  for (const i of [9, HOME_BASE + 18, STAFF_BASE + 3]) { assert.ok(hello('home', i, home.title).length >= 4 && hello('lobby', i, lobby.title).length >= 4); }
  assert.equal(hello('home', PEOPLE_TOTAL + 5, 'x'), '');
  assert.ok(insideCtx(home, 9).includes('your own home')); assert.ok(insideCtx(home, HOME_BASE + 18).includes(home.title)); assert.ok(insideCtx(lobby, STAFF_BASE + 3).includes('work')); assert.ok(insideCtx(lobby, 40).includes('lobby'));
  for (const s of [insideCtx(home, 9), insideCtx(lobby, 40)]) assert.ok(s.length < 160 && !/[<>{}\[\]]/.test(s), '背景是一句短话，不带符号');
});
