// 关着门的屋子：只留一位值班的保安或者保洁，不画背景人，冲着这儿来的、在这儿上班的街坊都不在；开着门的时候一点不变。
// 关没关门和场所那张卡是同一句（roomDo.ts 的 shutNow）。Node 里不按现实的钟走（realClock.ts），所以这里拨的是游戏的钟。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GUARD_JOBS, SHUT_HELLO, SHUT_MAX, guardStand, nightGuard, shutHello, shutWhere } from './shutRoom';
import { hashKey, hello, homeInside, homePeople, insideCtx, peopleFor, type Inside } from './households';
import { extrasInside, extrasNow, peopleInside, placedInside, planOf, roomShut, seatPeople } from './Interior';
import { RESIDENTS_SHOWN } from './StreetResidents';
import { LAYOUTS } from './layouts';
import { hoursOf } from './roomDo';
import { SPOT_LIST, spotPlace } from './spots';
import { insideOfPlace } from './placeInside';
import { resetGame, set } from './store';
import { PEOPLE_TOTAL, RESIDENT_COUNT, STAFF_BASE, STAFF_COUNT, WORKER_BASE, people } from './residents';
import type { Stand } from './roomKit';

const HOUR = 3600000, NIGHT = Date.UTC(2026, 10, 27, 8, 0, 0) /* 多伦多时间 11 月 27 日凌晨 3 点（冬令时，UTC−5） */, NOON = NIGHT + 9 * HOUR;
/** 会关门的屋子：地标的主场所和「这栋楼里还有」里跟着地标开关门的厅，有营业时间、能进去的 */
const SHUTTABLE: Inside[] = SPOT_LIST.flatMap((s) => [spotPlace(s), ...(s.more || [])].map((p) => {
  const h = hoursOf(p); if (!h || (h.hours[0] === 0 && h.hours[1] === 24)) return null;
  return insideOfPlace(s.id, p);
})).filter((v): v is Inside => !!v);
const clock = (h: number) => { resetGame(); set({ mins: h * 60 }); }; /* 游戏里第 0 天的 h 点 */
const plainStand = (s: Stand) => !s.a && !s.on && !s.y && !s.bar && !s.hat && !s.hold && s.wear === undefined;

test('值班的人：一定是保安或者保洁，在楼里上班的那一批里；同一栋楼每次是同一位，不同的楼多半不是同一位', () => {
  assert.deepEqual(GUARD_JOBS, ['Security guard', 'Cleaning lady']); assert.equal(SHUT_MAX, 1);
  const seen = new Set<number>();
  for (let k = 0; k < 60; k++) {
    const g = nightGuard(hashKey('s:museum:' + k)); seen.add(g);
    assert.ok(g >= STAFF_BASE && g < STAFF_BASE + STAFF_COUNT, '是楼里上班的人，不是街坊，也不是场所的店员'); assert.ok(GUARD_JOBS.includes(people()[g].job), people()[g].job);
    assert.equal(nightGuard(hashKey('s:museum:' + k)), g);
  }
  assert.ok(seen.size > 20, `六十栋楼只有 ${seen.size} 位值班的`);
  for (const bad of [NaN, -5, Infinity, 1e12, 0.5]) { const g = nightGuard(bad); assert.ok(GUARD_JOBS.includes(people()[g].job), String(bad)); }
});

test('值班的人站哪：先挑平常站着的上班位置，再挑平常站着的客人位置；话筒、帽子、工服都不要；坐着的位置不站进去', () => {
  const desk: Stand = { x: 0, z: -2, staff: true, a: 'Sitting', on: true, y: 0.45 }, guide: Stand = { x: -2, z: -3.9, staff: true, ry: 0, hold: 'mic', hat: 'cap:#1e88e5', wear: 4 };
  const guest: Stand = { x: 1, z: 1, ry: 3.14, walk: [3, 1] }, seat: Stand = { x: 2, z: 2, a: 'Sitting', on: true };
  assert.deepEqual(guardStand([desk, guide, guest]), { x: -2, z: -3.9, staff: true, ry: 0 }, '讲解员的位置：人站过去，话筒、帽子、工服不要');
  assert.deepEqual(guardStand([desk, seat, guest]), { x: 1, z: 1, staff: true, ry: 3.14, walk: [3, 1] }, '上班的位置都是坐着的：站到客人那个来回走的位置上巡一圈');
  assert.deepEqual(guardStand([desk, seat]), { x: 0, z: -2, staff: true, a: 'Sitting', on: true, y: 0.45 }, '一个能站的位置都没有：照原样坐着，不站到椅子里去');
  assert.equal(guardStand([]), undefined);
});

test('会关门的屋子都找得到平常站着的位置给值班的人（不走上面那条退路）', () => {
  const ids = SHUTTABLE.map((v) => v.id);
  /* 2026-11-27, the sixty places (budget.ts): seven landmarks are left and none has `more` halls. Four of them have opening hours and a room: the CN Tower, Rogers Centre, the Bay Street Bank and the University of Toronto
     (the gym and the hospital never close, Christie Pits is outdoors). Was: 15+ rooms, among them the museum and library halls. */
  assert.ok(SHUTTABLE.length >= 4, `会关门的屋子只有 ${SHUTTABLE.length} 间`);
  for (const want of ['p:chunsun:sp_chunsun:0:1', 'p:chunjian:sp_chunjian:0:1', 'p:bankhall:bank:0:1', 'p:szu:trip_szu:0:1']) assert.ok(ids.includes(want), want);
  for (const v of SHUTTABLE) {
    const plan = planOf(v), s = guardStand(plan.stand); assert.ok(s, v.id);
    assert.ok(plainStand(s) && s.staff === true, `${v.id}:${JSON.stringify(s)}`);
    assert.ok(plan.stand.some((x) => x.x === s.x && x.z === s.z), `${v.id}：站的是图纸上的位置（离家具够远，venues.test.ts 钉着）`);
  }
});

test('凌晨三点：会关门的屋里只有一位值班的，没有背景人，没有街坊', () => {
  clock(3);
  for (const v of SHUTTABLE) {
    assert.equal(roomShut(v), true, v.id);
    const at = placedInside(v, NIGHT);
    assert.equal(at.length, 1, `${v.id}:${at.map((x) => people()[x.i].job).join('、')}`);
    const [{ i, s }] = at; assert.ok(GUARD_JOBS.includes(people()[i].job), `${v.id}:${people()[i].job}`); assert.ok(i >= STAFF_BASE && i < WORKER_BASE);
    assert.ok(plainStand(s), `${v.id}：值班的人不坐评委席、不拿话筒`);
    assert.deepEqual(peopleInside(v, NIGHT), [i], '顶上那一排名字里也只有他');
    assert.deepEqual(extrasInside(v, planOf(v), NIGHT, 24), [], `${v.id}：关着门，一个背景人都不画`);
    assert.deepEqual(placedInside(v, NIGHT + 20 * 60000).map((x) => x.i), [i], '过二十分钟再看还是同一位');
  }
});

test('冲着这儿来的、在这儿上班的街坊：开着门的时候在屋里，关了门就不在', () => {
  let withFolk = 0;
  for (const v of SHUTTABLE) for (let h = 9; h < 18; h += 2) {
    const ms = NIGHT + (h - 3) * HOUR, open = peopleFor(v, ms, 0), shut = peopleFor(v, ms, 0, true);
    assert.ok(open.length >= 1, v.id); if (open.some((i) => i < RESIDENT_COUNT)) withFolk++;
    assert.equal(shut.length, SHUT_MAX); assert.ok(shut.every((i) => i >= STAFF_BASE), `${v.id}：关着门的屋里没有街坊`);
  }
  assert.ok(withFolk > 10, `开着门的时候只有 ${withFolk} 回屋里有街坊：这条测试就没测到东西`);
});

test('中午十二点：开着门，屋里和原来一模一样', () => {
  clock(12);
  for (const v of SHUTTABLE) {
    assert.equal(roomShut(v), false, v.id);
    const shown = v.id.split(':')[2] === spotPlace(SPOT_LIST.find((x) => x.id === v.id.split(':')[1])!) ? 0 : RESIDENTS_SHOWN; /* 和 placedInside 一样：地标本身那间屋把来这儿的人全算进屋，别的厅只算街上没画出来的 */
    assert.deepEqual(placedInside(v, NOON), seatPeople(planOf(v), peopleFor(v, NOON, shown)), v.id);
    assert.deepEqual(extrasInside(v, planOf(v), NOON, 24), extrasNow(planOf(v), v.id, NOON, 24), v.id);
  }
  /* 音乐厅、城市博物馆白天有背景人：关门那一条真的把人撤掉了，不是本来就没有 */
  /* the sixty places: the examples are the Rogers Centre stands and the U of T lecture hall (the concert hall and the city museum are retired) */
  for (const id of ['p:chunjian:sp_chunjian:0:1', 'p:szu:trip_szu:0:1']) { const v = SHUTTABLE.find((x) => x.id === id)!; assert.ok(extrasInside(v, planOf(v), NOON, 24).length > 0, id); }
});

test('不会关门的地方不看钟点：人家、街上的楼、没有营业时间的场所，半夜照旧', () => {
  clock(3);
  const home = homeInside(9); assert.equal(roomShut(home), false); assert.deepEqual(peopleFor(home, NIGHT, 0, true), homePeople(9, NIGHT), '人家没有关门这一说');
  const lobby: Inside = { kind: 'lobby', id: 's:cbd:3:20', title: 'International Commerce Centre', sub: 'Financial District', from: 'street' };
  assert.equal(roomShut(lobby), false); assert.deepEqual(peopleFor(lobby, NIGHT, 10, true), peopleFor(lobby, NIGHT, 10));
  const d = (Object.keys(LAYOUTS) as (keyof typeof LAYOUTS)[]).find((k) => LAYOUTS[k]().blds.some((b) => b.place === 'store'))!, store = insideOfPlace(d, 'store')!;
  assert.equal(hoursOf('store'), undefined); assert.equal(roomShut(store), false, '便利店没有营业时间，半夜照常');
  assert.deepEqual(placedInside(store, NIGHT), seatPeople(planOf(store), peopleFor(store, NIGHT, RESIDENTS_SHOWN)));
});

test('值班的人开口说关门了；给聊天接口的背景也写着关门了；开着门的时候原来的话不变', () => {
  /* the sixty places: the example is Rogers Centre (the city museum is retired) */
  const v = SHUTTABLE.find((x) => x.id === 'p:chunjian:sp_chunjian:0:1')!, g = nightGuard(hashKey('s:chunjian:0'));
  assert.deepEqual(peopleFor(v, NIGHT, 0, true), [g], '值班的人按这栋楼挑（和 bldPeople 认的是同一个楼名）');
  const line = hello(v.kind, g, v.title, true); assert.ok(SHUT_HELLO.includes(line)); assert.equal(line, shutHello(hashKey(v.title + g)));
  assert.ok(!SHUT_HELLO.includes(hello(v.kind, g, v.title)), '开着门的时候说的还是原来那几句');
  assert.equal(hello(v.kind, 5, v.title, true), hello(v.kind, 5, v.title), '街坊不说值班的话');
  assert.equal(hello(v.kind, PEOPLE_TOTAL + 3, v.title, true), '');
  const ctx = insideCtx(v, g, true);
  assert.equal(ctx, `${shutWhere(v.title)}. The player just walked in from outside and is talking to you face to face.`); assert.ok(ctx.includes('closed') && ctx.includes(v.title) && ctx.length < 200 && !/[\u3000-\u303f\uff00-\uffef]/.test(ctx) && !/[<>{}[\]]/.test(ctx));
  assert.equal(insideCtx(v, g), insideCtx(v, g, false)); assert.ok(!insideCtx(v, g).includes('closed'));
  assert.equal(insideCtx(homeInside(9), 9, true), insideCtx(homeInside(9), 9), '自己家里没有关门这一说');
  for (const s of SHUT_HELLO) assert.ok(s.length >= 12 && s.length <= 70 && /[.!?]$/.test(s), s);
});
