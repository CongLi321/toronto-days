// 上班的时候自己站在公司哪儿（workPost.ts）。主人 2026-11-27 早上定的：「上班的时候自己必须出现在自己的公司」。
// 这里盯着几件事：每份有屋子的工都写了站哪、一个不多一个不少；站的位置按编号认，原装、装扮过、左右翻过、换了配色种子都是同一个位置、种类也对；
// 自己的那一身照抄那个位置（工服、帽子、手里拿的、姿势），不来回走；原来站那儿的街坊让开、店员不少、不上班时什么都不变；
// 只有自己上班的那一间屋算“在公司”，同一栋楼里别的场所、同一家店别的门都不算。
// 只建图纸不画东西，整个文件跑一次一秒左右。
import test from 'node:test';
import assert from 'node:assert/strict';
import { JOBS } from './data';
import { hashKey, peopleFor, type Inside } from './households';
import { seatPeople } from './Interior';
import { LAYOUTS, type Layout } from './layouts';
import { packLook, unpackLook } from './lookCode';
import { insideOfPlace, otherPlaces } from './placeInside';
import { STAFF_BASE } from './residents';
import { dressOf, mirrorPlan } from './roomDress';
import { linkedPlaces } from './roomLinks';
import { roomPlan, type RoomPlan, type Stand } from './venueRooms';
import { WORK_AT, workDistrict } from './workplaces';
import { POST, isWorkRoom, postIndex, postLook, postStand, seatPlan, workRoomId } from './workPost';

/** 这份工打卡时进的那间屋（照 commute.ts 的 clockIn 算）；没有屋子是 null */
const roomOf = (job: string): Inside | null => { const w = WORK_AT[job]; return w?.place ? insideOfPlace(workDistrict(w, w.d), w.place, w.room) : null; };
const ROOM_JOBS = Object.keys(WORK_AT).filter((j) => !!roomOf(j));
/** 一间屋要核的几份图纸：配色种子 0、1、5，这栋楼自己的种子，装扮以后的，和左右翻过的 */
const plansOf = (v: Inside): [string, RoomPlan][] => {
  const own = roomPlan(v, hashKey(v.id)), dressed = dressOf(v);
  return [['种子 0', roomPlan(v, 0)], ['种子 1', roomPlan(v, 1)], ['种子 5', roomPlan(v, 5)], ['自己的种子', own], ['装扮以后', dressed], ['原装翻过', mirrorPlan(own)], ['装扮翻过', mirrorPlan(dressed)]];
};
const near = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z) < 0.5;
/* 多伦多时间 11:00（白天两个店员都在）和 01:00（夜里只留一位值班）；冬令时，UTC−5 */
const DAY = Date.UTC(2026, 10, 27, 16, 0), NIGHT = Date.UTC(2026, 10, 28, 6, 0);

test('POST 的键正好是有屋子的那些工：一个不多一个不少，都是真的工', () => {
  assert.deepEqual(Object.keys(POST).sort(), [...ROOM_JOBS].sort(), '有屋子的工和 POST 对不上：新加的工要在 workPost.ts 写站哪，删掉的工要从 POST 拿掉');
  /* Sixty places (2026-11-27): WORK_AT was rewritten — 60 jobs = 42 with a room + 13 out on a street + 5 city-wide (was 48 + 7 + 5).
     The tour guide and the lifeguard have a room now; daily, sort, agent, pilot, trade, trademgr, water and plant work on the street. */
  assert.equal(ROOM_JOBS.length, 42, '今晚是 42 份有屋子的工（60 份 = 42 份有屋子 + 13 份在街上 + 5 份满城跑）；数变了先看是不是有意的');
  assert.equal(Object.keys(WORK_AT).length, 60); assert.equal(Object.values(WORK_AT).filter((w) => w && !w.place).length, 13); assert.equal(Object.values(WORK_AT).filter((w) => !w).length, 5);
  for (const w of Object.values(WORK_AT)) assert.ok(!w?.room, 'no job has a room of its own any more');
  for (const j of Object.keys(POST)) { assert.ok(JOBS[j], `${j} 不在 JOBS 里`); assert.ok(POST[j] === 0 || POST[j] === 1 || POST[j] === 'seat', j); }
  for (const j of ['flyer', 'guard', 'site', 'crane', 'port', 'daily', 'sort', 'agent', 'pilot', 'trade', 'trademgr', 'water', 'plant', 'rider', 'courier', 'driver', 'elec', 'security']) assert.ok(!(j in POST), `${j} 没有屋子，不该有位置`);
  assert.ok('guide' in POST && 'lifeguard' in POST);
});

test('每份工的位置：原装、装扮、翻过、换配色种子都是同一个下标，种类也对', () => {
  for (const job of Object.keys(POST)) {
    const v = roomOf(job)!, want = POST[job];
    const idx = plansOf(v).map(([name, p]) => {
      const i = postIndex(p, job); assert.ok(i >= 0, `${job}(${v.id}）在「${name}」里找不到位置`);
      const s = p.stand[i];
      if (want === 'seat') assert.ok(!s.staff && s.on && s.a === 'Sitting', `${job}：'seat' 要指一张有人坐的工位（不是店员位置），「${name}」里指的是 ${JSON.stringify(s)}`);
      else { assert.ok(s.staff, `${job}:${want} 要指店员位置`); assert.equal(p.stand.slice(0, i).filter((x) => x.staff).length, want, `${job}：该是第 ${want} 个店员位置`); }
      return i;
    });
    assert.ok(idx.every((i) => i === idx[0]), `${job}(${v.id}）几份图纸里的下标不一样：${idx.join(',')}`);
  }
});

test('写字楼的人坐第一张工位、流水线普工坐线上，店员位置按「第几个」认（三·3.3 的表）', () => {
  const v = roomOf('dev')!, p = roomPlan(v, hashKey(v.id)), seat = p.stand.findIndex((s) => !s.staff && s.on && s.a === 'Sitting');
  assert.equal(postIndex(p, 'dev'), seat); assert.equal(postIndex(p, 'designer'), seat);
  const f = roomOf('line')!, fp = roomPlan(f, hashKey(f.id)), ls = postStand(fp, 'line')!;
  assert.equal(ls.a, 'Sitting'); assert.equal(ls.wear, 4, '流水线普工是蓝衣（线上工人那一身）'); assert.match(ls.hat || '', /^cap:/, '流水线普工戴工帽');
  const t = roomOf('tea')!, tp = roomPlan(t, hashKey(t.id)), ts = postStand(tp, 'tea')!;
  assert.equal(typeof ts.wear, 'number'); assert.equal(ts.wear, tp.stand.filter((s) => s.staff)[1].wear, 'the bubble tea clerk wears the shop uniform (its colour goes with the shop: the seed is the building, and Pacific Mall has more buildings now)'); assert.match(ts.hat || '', /^cap:/);
  const c = roomOf('cabin')!, cp = roomPlan(c, hashKey(c.id)), staff = cp.stand.filter((s) => s.staff);
  assert.equal(postStand(cp, 'ground')!.x, staff[0].x, '地勤站第 0 个店员位置（窗口）'); assert.equal(postStand(cp, 'cabin')!.x, staff[1].x, '空乘站第 1 个店员位置（引导员）');
  for (const p2 of [p, fp, tp]) { assert.equal(postIndex(p2, null), -1); assert.equal(postIndex(p2, 'rider'), -1); assert.equal(postIndex(p2, 'flyer'), -1); assert.equal(postIndex(p2, 'constructor'), -1); }
  /* 屋里一个能坐的工位都没有（或者店员位置不够）：返回 -1，WorkSelf 不画、照画平常的自己 */
  const bare: RoomPlan = { ...p, stand: p.stand.filter((s) => s.staff).slice(0, 1) };
  assert.equal(postIndex(bare, 'dev'), -1); assert.equal(postIndex(bare, 'tea'), 0); assert.equal(postIndex(bare, 'pc'), -1);
});

test('自己的那一身照抄那个位置：工服、帽子、手里拿的、姿势都一样，不来回走；同一张图纸给同一个对象', () => {
  for (const job of Object.keys(POST)) {
    const v = roomOf(job)!;
    for (const [name, p] of plansOf(v)) {
      const s = postStand(p, job)!, at = p.stand[postIndex(p, job)];
      for (const k of ['wear', 'hat', 'hold', 'a', 'x', 'z', 'y', 'ry', 'on', 'bar'] as const) assert.equal(s[k], at[k], `${job}"${name}」的 ${k}`);
      assert.equal(s.walk, undefined, `${job}"${name}」：上班的自己站在起点，不走`); assert.ok(!('walk' in s));
      assert.equal(postStand(p, job), s, '同一张图纸、同一份工要给同一个对象（Body 挂帽子认对象）');
    }
  }
  const t = roomOf('teacher')!, tp = roomPlan(t, hashKey(t.id));
  assert.ok(tp.stand[postIndex(tp, 'teacher')].walk, '夜校老师的位置本来是来回走的（这条用例就是为它写的）');
  assert.equal(postStand(tp, 'teacher')!.walk, undefined); assert.ok(tp.stand[postIndex(tp, 'teacher')].walk, '原来的图纸不能被改掉');
  assert.equal(postStand(tp, 'rider'), null); assert.equal(postStand(tp, null), null);
});

test('原来站那儿的人让开：上班时没人在那个位置 0.5 米以内，店员一个不少；不上班、在别的屋都原样', () => {
  let checked = 0;
  for (const job of Object.keys(POST)) {
    const v = roomOf(job)!;
    for (const [name, plan] of [['自己的种子', roomPlan(v, hashKey(v.id))], ['装扮以后', dressOf(v)]] as const) {
      const post = plan.stand[postIndex(plan, job)], sp = seatPlan(v, plan, { shift: { q: 0 }, job });
      assert.notEqual(sp, plan); assert.equal(sp.stand.length, plan.stand.length - 1); assert.ok(!sp.stand.includes(post));
      assert.equal(seatPlan(v, plan, { shift: { q: 1 }, job }), sp, '同样的输入给同一份（半分钟重排一次，不用每次重抄）');
      assert.ok(!plan.extras.some((e) => near(e, post)), `${job}"${name}」：有背景人就站在玩家的位置上（背景人不经过 seatPlan）`);
      for (const [when, ms] of [['白天', DAY], ['夜里', NIGHT]] as const) for (const shown of [0, 6]) {
        const who = peopleFor(v, ms, shown), before = seatPeople(plan, who), after = seatPeople(sp, who);
        const bad = after.filter((x) => near(x.s, post));
        assert.deepEqual(bad.map((x) => x.i), [], `${job}"${name}"${when}：上班的时候还有人在玩家的位置上`);
        const staff = (l: { i: number }[]) => l.filter((x) => x.i >= STAFF_BASE).length;
        if (sp.stand.length >= staff(before)) assert.equal(staff(after), staff(before), `${job}"${name}"${when}：店员让开以后要站到客人的位置上，不能少一个`);
        checked++;
      }
    }
    /* 不上班、没有工、在别人的工里：原样返回同一个对象 */
    const plan = roomPlan(v, hashKey(v.id));
    assert.equal(seatPlan(v, plan, { shift: null, job }), plan);
    assert.equal(seatPlan(v, plan, { shift: { q: 0 }, job: null }), plan);
    const other = Object.keys(POST).find((j) => roomOf(j)!.id !== v.id)!;
    assert.equal(seatPlan(v, plan, { shift: { q: 0 }, job: other }), plan, `${job} 的屋子不是 ${other} 上班的地方`);
  }
  assert.ok(checked >= Object.keys(POST).length * 2 * 2 * 2 && Object.keys(POST).length === 42); /* 42 jobs with a room (was 48) */
});

test('只有自己上班的那一间算「在公司」：同一栋楼里别的场所、同一家店别的门都不算', () => {
  for (const job of Object.keys(POST)) {
    const v = roomOf(job)!, d = v.id.split(':')[1];
    assert.equal(workRoomId(job, d), v.id); assert.ok(isWorkRoom(v, job), `${job} 自己的屋`);
    const shown: Inside = { ...v, title: '自由村 · 科技大厦', sub: '上班 · 程序员' }; /* 先定成 Inside 再传：isWorkRoom 只要 id，直接传字面量会被当成多写了 title */
    assert.ok(isWorkRoom(shown, job), '打卡进去的那一份改了标题和副标题，编号不变');
    assert.ok(!isWorkRoom(v, null)); assert.ok(!isWorkRoom(v, 'rider')); assert.ok(!isWorkRoom(v, 'flyer'));
    const place = WORK_AT[job]!.place!;
    for (const p of [...otherPlaces(d, place), ...linkedPlaces(d, place)]) {
      const into = insideOfPlace(d, p); if (!into) continue;
      if (into.id !== v.id) assert.ok(!isWorkRoom(into, job), `${job}：同一栋楼里的「${p}」不是上班的地方`);
    }
    /* 同一家店在这条街上有几个门：打卡永远进 workRoomId 那一间，别的门进去的不算 */
    const L = (LAYOUTS as Record<string, (() => Layout) | undefined>)[d]?.(); /* LAYOUTS 是个没有原型的对象，地标的片区也在里面；查不到就是 undefined */
    (L?.blds || []).forEach((b, k) => { if (b.place !== place) return; const into = insideOfPlace(d, place, WORK_AT[job]!.room, k)!; assert.equal(isWorkRoom(into, job), into.id === workRoomId(job, d), `${job} 第 ${k} 栋的门`); });
  }
  /* 点名的几处：商场里导购对影院和超市；出发大厅里地勤对安检口、到达大厅；老街区同一片的别家 */
  /* Sixty places (2026-11-27): the shopping-mall landmark (mall / cinema / supermarket in one building) is retired and no kept landmark has other places inside,
     so "another place in the same landmark building" is deleted; the same rule is shown with two doors of one street (Pacific Mall's atrium and phone booth), the ballpark,
     and Parkdale's shop and restaurant (the parcel depot is scenery, the sorter works on the street). The airport's linked halls are unchanged. */
  const mall = insideOfPlace('hqb', 'market')!, booth = insideOfPlace('hqb', 'phones')!, park = insideOfPlace('chunjian', 'sp_chunjian')!;
  assert.ok(isWorkRoom(mall, 'shopguide')); assert.ok(!isWorkRoom(booth, 'shopguide')); assert.ok(isWorkRoom(booth, 'hardware')); assert.ok(!isWorkRoom(mall, 'hardware')); assert.ok(isWorkRoom(insideOfPlace('longhua','cinema')!, 'usher')); assert.ok(!isWorkRoom(mall, 'usher')); assert.ok(!isWorkRoom(park, 'shopguide'));
  assert.ok(isWorkRoom(insideOfPlace('airport', 'checkin')!, 'ground')); assert.ok(isWorkRoom(insideOfPlace('airport', 'checkin')!, 'cabin'));
  assert.ok(!isWorkRoom(insideOfPlace('airport', 'security')!, 'ground')); assert.ok(!isWorkRoom(insideOfPlace('airport', 'arrivals')!, 'cabin'));
  assert.ok(!isWorkRoom(insideOfPlace('village', 'store')!, 'waiter')); assert.ok(isWorkRoom(insideOfPlace('village', 'store')!, 'stocker')); assert.ok(isWorkRoom(insideOfPlace('dongmen', 'mcd')!, 'waiter'));
  assert.ok(!isWorkRoom(insideOfPlace('village', 'cainiao')!, 'sort'), 'the sorter works out on the street now: the depot room is nobody\'s workplace'); assert.equal(workRoomId('sort', 'village'), null);
  /* 不是场所的屋：小楼、街上的楼、地图上的楼、坏掉的编号 */
  for (const id of ['h:12', 's:tech:3:17', 't:10:20', 'w:tech:dev', 'p', '', 'p::office:0:17']) assert.ok(!isWorkRoom({ id }, 'dev'), id);
  assert.equal(workRoomId(null, 'tech'), null); assert.equal(workRoomId('flyer', 'village'), null); assert.equal(workRoomId('rider', 'tech'), null); assert.equal(workRoomId('constructor', 'tech'), null);
  assert.equal(workRoomId('dev', 'tech'), workRoomId('dev', 'cbd'), '这份工没有别处的分店：人在哪一片都是自由村那一间');
});

test('上班的长相：位置有工帽就摘掉自己形象里的帽子，别的一位不动', () => {
  const base = { skin: 2, shirt: 3, pants: 1, hair: 4, sex: 1, eye: 2, cut: 3, face: 1 };
  const capped = packLook({ ...base, hat: 2 }), bare = packLook({ ...base, hat: 0 });
  const cap: Stand = { x: 0, z: 0, hat: 'cap:#1565c0', wear: 4 }, none: Stand = { x: 0, z: 0, wear: 6 };
  assert.equal(postLook(capped, cap), bare, '工帽和自己的帽子只戴一顶');
  assert.deepEqual({ ...unpackLook(postLook(capped, cap)), hat: 2 }, unpackLook(capped), '只动帽子那一位');
  assert.equal(postLook(capped, none), capped, '位置没有帽子：自己的帽子照戴');
  assert.equal(postLook(bare, cap), bare, '自己本来没戴帽子：不变');
  for (let h = 1; h <= 4; h++) assert.equal(unpackLook(postLook(packLook({ ...base, hat: h }), { x: 0, z: 0, hat: 'chef' })).hat, 0);
  assert.equal(postLook(0, cap), 0);
});
