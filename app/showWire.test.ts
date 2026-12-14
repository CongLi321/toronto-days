// 「家当」在服务器那一头的规矩（server/showoff.mjs）：收进来的东西怎么洗、给谁看、街上和屋里各带哪几样、
// 「你不在的时候」怎么攒怎么交，最后来回走一趟：客户端算的 → 服务器洗的 → 客户端读的，一字不差。
// 服务器自测（selftest.mjs）灌垃圾的字段表里没有 show，所以垃圾输入靠这个文件。运行：npx tsx --test app/showWire.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { AWAY_MAX, AWAY_MIN_MS, BRAG_TAG, NEWS_MAX, backMsg, backNews, cleanShow, hideOf, mayShow, noteAway, peerTags, putShow, roomExtra, takeAway } from '../server/showoff.mjs';
import { readBack, readShow, showOf } from './showOff';

const KEYS = ['ach', 'car', 'eb', 'home', 'homes', 'own', 'plots', 'tid', 'tl'];
const ZERO = { home: '', own: 0, homes: 0, plots: 0, car: '', eb: 0, tl: 0, ach: 0, tid: '' };
/** 过一遍网络：发出去的是 JSON，收到的也是 */
const wire = <T>(x: T): T => JSON.parse(JSON.stringify(x));
/** 一个有两套房、一辆车的存档 */
const SAVE = { home: 'shangsha', owns: ['qinghu', 'shangsha'], plots: [{ key: 'p:1:2', paid: 80000 }], car: 'mini' as string | null, ebike: 2, xp: 75, ach: ['gold', 'home'], tally: { wear: 'home' } };
const T0 = 1_800_000_000_000, MIN = 60000;

test('cleanShow：垃圾进来不抛错，返回的正好是九个键', () => {
  const junk: unknown[] = [undefined, null, NaN, 1e308, -1, 0.5, 'show', '__proto__', true, [], [1, 2], [{ home: 'bay' }], {}, () => 1,
    JSON.parse('{"__proto__":{"car":"lux"},"constructor":{"prototype":{"x":1}},"home":"qinghu"}'), Object.create({ car: 'lux', homes: 3 }),
    { home: 1e308, own: 1e308, homes: 1e308, plots: 1e308, car: 1e308, eb: 1e308, tl: 1e308, ach: 1e308, tid: 1e308 }, { homes: -5, plots: -0.1, eb: -1e308, tl: -Infinity, ach: NaN }];
  for (const x of junk) {
    const s = cleanShow(x); assert.deepEqual(Object.keys(s).sort(), KEYS);
    assert.equal(typeof s.home, 'string'); assert.equal(typeof s.car, 'string'); assert.equal(typeof s.tid, 'string'); assert.ok(s.own === 0 || s.own === 1);
    for (const [k, hi] of [['homes', 9], ['plots', 600], ['eb', 2], ['tl', 20], ['ach', 200]] as const) assert.ok(Number.isInteger(s[k]) && s[k] >= 0 && s[k] <= hi, `${k} 越界：${s[k]}`);
    assert.equal(Object.getPrototypeOf(s), Object.prototype, '洗出来的是一个普通对象');
  }
  for (const x of [undefined, null, [], [{ home: 'bay' }], 'show', {}]) assert.deepEqual(cleanShow(x), ZERO);
});

test('cleanShow：数字夹住、小数去零头；编号只留长得像编号的；多出来的键丢掉', () => {
  assert.deepEqual(cleanShow({ home: 'bay', own: 1, homes: 1e308, plots: 1e308, car: 'lux', eb: 1e308, tl: 1e308, ach: 1e308, tid: 'homes5' }), { home: 'bay', own: 1, homes: 9, plots: 600, car: 'lux', eb: 2, tl: 20, ach: 200, tid: 'homes5' });
  assert.deepEqual(cleanShow({ homes: -1, plots: -7, eb: -1, tl: -3, ach: -0.5 }), ZERO, '负数归 0');
  assert.deepEqual(cleanShow({ homes: 2.9, plots: 1.5, eb: 1.9, tl: 3.99, ach: 12.5 }), { ...ZERO, homes: 2, plots: 1, eb: 1, tl: 3, ach: 12 });
  assert.deepEqual(cleanShow({ homes: '3', plots: [5], eb: true, tl: null, ach: { n: 1 } }), ZERO, '不是数的一律当 0（不替对方猜）');
  for (const bad of ['', 'a', 'Bay', 'bay1', 'bay ', 'b-y', 'Lake Ontario', 'a'.repeat(17), '__proto__', 7, null, ['bay'], { id: 'bay' }]) assert.equal(cleanShow({ home: bad }).home, '', `home 不该留：${String(bad)}`);
  for (const bad of ['', 'x', 'LUX', 'lux2', 'a'.repeat(13), '<b>', 7, null]) assert.equal(cleanShow({ car: bad }).car, '', `car 不该留：${String(bad)}`);
  for (const bad of ['', 'x', 'Homes5', 'homes-5', 'a'.repeat(13), '__proto__', '称号', 7, null]) assert.equal(cleanShow({ tid: bad }).tid, '', `tid 不该留：${String(bad)}`);
  assert.equal(cleanShow({ home: 'a'.repeat(16) }).home, 'a'.repeat(16)); assert.equal(cleanShow({ car: 'a'.repeat(12) }).car, 'a'.repeat(12)); assert.equal(cleanShow({ tid: 'nb12' }).tid, 'nb12');
  for (const v of [true, 'yes', 2, '1', {}, [1]]) assert.equal(cleanShow({ own: v }).own, 0, 'own 只认 1');
  const s = cleanShow({ home: 'qinghu', no: '12345678', money: 99999, bank: 5, origin: 'rich', name: 'Ah Ming', secret: 'x', __proto__: { car: 'lux' } });
  assert.deepEqual(s, { ...ZERO, home: 'qinghu' }); assert.ok(!JSON.stringify(s).includes('99999'));
});

test('putShow：家当收下；hide 只认 0 / 1 / 2；带了 hide 或 ask 才回话', () => {
  const u: Record<string, unknown> = { id: 'u1' };
  assert.equal(putShow(u, { t: 'show.put', show: { car: 'mini', homes: 1 } }), null, '只报家当不回话'); assert.deepEqual(u.show, { ...ZERO, car: 'mini', homes: 1 }); assert.equal(u.hide, undefined);
  assert.deepEqual(putShow(u, { t: 'show.put', show: { car: 'mini' }, ask: 1 }), { t: 'show.ok', hide: 0 }, '刚连上问一声：现在是所有人');
  assert.deepEqual(putShow(u, { t: 'show.put', hide: 2 }), { t: 'show.ok', hide: 2 }); assert.equal(u.hide, 2);
  assert.deepEqual(u.show, { ...ZERO, car: 'mini' }, '只改「谁能看」的时候，家当不能被清空');
  for (const bad of [3, -1, 1.5, '1', null, true, [], {}]) { assert.deepEqual(putShow(u, { t: 'show.put', hide: bad }), { t: 'show.ok', hide: 2 }, '别的值不动原来的，但回话告诉这台设备现在是几'); assert.equal(u.hide, 2); }
  assert.deepEqual(putShow(u, { t: 'show.put', hide: 0 }), { t: 'show.ok', hide: 0 }); assert.equal(u.hide, 0);
  assert.deepEqual(putShow(u, { t: 'show.put', hide: 1, show: 'x' }), { t: 'show.ok', hide: 1 }); assert.deepEqual(u.show, { ...ZERO, car: 'mini' }, '家当不是对象：不动原来的');
  putShow(u, { t: 'show.put', show: [] }); assert.deepEqual(u.show, { ...ZERO, car: 'mini' });
  for (const m of [null, undefined, 5, 'x', []]) assert.equal(putShow(u, m), null); assert.equal(putShow(null, { hide: 1 }), null);
  assert.deepEqual(Object.keys(u).sort(), ['hide', 'id', 'show'], '用户记录上只多 show 和 hide 两样');
});

test('hideOf：记录里没有或者乱写的，都算所有人', () => {
  assert.equal(hideOf({}), 0); assert.equal(hideOf({ hide: 1 }), 1); assert.equal(hideOf({ hide: 2 }), 2);
  for (const x of [null, undefined, 5, [], { hide: 3 }, { hide: '2' }, { hide: -1 }, { hide: NaN }]) assert.equal(hideOf(x), 0);
});

test('mayShow：六种组合，加上本人永远看得到', () => {
  const who = (hide?: number) => ({ id: 'f', hide, show: cleanShow({ car: 'bmw' }) });
  assert.equal(mayShow(who(0), false, false), true, '所有人 × 陌生人'); assert.equal(mayShow(who(0), false, true), true, '所有人 × 好友');
  assert.equal(mayShow(who(1), false, false), false, '只给好友 × 陌生人'); assert.equal(mayShow(who(1), false, true), true, '只给好友 × 好友');
  assert.equal(mayShow(who(2), false, false), false, '不公开 × 陌生人'); assert.equal(mayShow(who(2), false, true), false, '不公开 × 好友');
  for (const h of [0, 1, 2]) assert.equal(mayShow(who(h), true, false), true, '本人');
  assert.equal(mayShow(who(undefined), false, false), true, '老记录没有 hide：所有人'); assert.equal(mayShow(null, true, true), false, '没有这个人');
});

test('peerTags：没报过家当 / 不是所有人可见 / 全是 0，都是空对象；有的才带，是 0 或空的键不带', () => {
  assert.deepEqual(peerTags(undefined), {}); assert.deepEqual(peerTags(null), {}); assert.deepEqual(peerTags({ id: 'u' }), {}); assert.deepEqual(peerTags({ id: 'u', show: 'x' }), {});
  const full = cleanShow({ home: 'bay', own: 1, homes: 2, plots: 3, car: 'bmw', eb: 2, tl: 4, ach: 12, tid: 'homes5' });
  assert.deepEqual(peerTags({ show: full, hide: 1 }), {}); assert.deepEqual(peerTags({ show: full, hide: 2 }), {});
  assert.deepEqual(peerTags({ show: cleanShow({}) }), {}); assert.deepEqual(peerTags({ show: cleanShow({ home: 'baishizhou', eb: 2, plots: 4, ach: 30 }) }), {}, '住哪、电鸡、小楼、成就数不上街');
  assert.deepEqual(peerTags({ show: full }), { tl: 4, c: 'bmw', h: 2, tid: 'homes5' }); assert.deepEqual(peerTags({ show: full, hide: 0 }), { tl: 4, c: 'bmw', h: 2, tid: 'homes5' });
  assert.deepEqual(peerTags({ show: cleanShow({ car: 'mini' }) }), { c: 'mini' }); assert.deepEqual(peerTags({ show: cleanShow({ tl: 2 }) }), { tl: 2 });
  assert.deepEqual(peerTags({ show: cleanShow({ homes: 1 }) }), { h: 1 }); assert.deepEqual(peerTags({ show: cleanShow({ tid: 'home' }) }), { tid: 'home' });
  assert.deepEqual(peerTags({ show: { tl: 1e308, car: '<script>', homes: -1, tid: {} } }), { tl: 20 }, '记录被手改坏了，也只带合规的');
  assert.equal(JSON.stringify(peerTags({ show: cleanShow({}) })), '{}', '新玩家一个字节不多');
});

test('roomExtra：这间屋是不是房主自己的、门口停什么车', () => {
  const f = (show: unknown, home = 'qinghu', hide?: number) => ({ id: 'f', room: { home, furn: [] }, show, hide });
  assert.deepEqual(roomExtra(f(cleanShow({ home: 'qinghu', own: 1, homes: 1, car: 'suv' }))), { own: 1, car: 'suv' });
  assert.deepEqual(roomExtra(f(cleanShow({ home: 'qinghu', own: 1, car: 'suv' }), 'baishizhou')), { own: 0, car: 'suv' }, '家当里住的那套和这间屋对不上：不算自己的');
  assert.deepEqual(roomExtra(f(cleanShow({ home: 'qinghu', own: 0 }))), { own: 0, car: '' }, '租的');
  assert.deepEqual(roomExtra(f(cleanShow({ home: 'qinghu', own: 1, car: 'suv' }), 'qinghu', 1)), { own: 1, car: 'suv' }, '只给好友：能进屋的本来就是好友');
  assert.deepEqual(roomExtra(f(cleanShow({ home: 'qinghu', own: 1, car: 'suv' }), 'qinghu', 2)), { own: 0, car: '' }, '不公开：都是空的');
  for (const x of [null, undefined, {}, { room: null }, { show: 'x' }, { show: cleanShow({ own: 1 }) }]) assert.deepEqual(roomExtra(x), { own: 0, car: '' });
});

test('noteAway：同一个人只留最新的一条，最多 20 条，丢的是最老的', () => {
  const u: { away?: { visits: { id: string; name: string; t: number }[]; likes: { id: string; name: string; t: number; k?: number }[] } } = {};
  assert.equal(noteAway(u, 'visits', { id: 'a', name: 'Ah Ming', t: 1 }), true); assert.equal(noteAway(u, 'visits', { id: 'b', name: 'Xiao Fang', t: 2 }), true);
  assert.equal(noteAway(u, 'visits', { id: 'a', name: '阿明改名了', t: 3 }), true);
  assert.deepEqual(u.away, { visits: [{ id: 'b', name: 'Xiao Fang', t: 2 }, { id: 'a', name: '阿明改名了', t: 3 }], likes: [] });
  for (let i = 0; i < 30; i++) noteAway(u, 'visits', { id: 'v' + i, name: 'Neighbours' + i, t: 10 + i });
  assert.equal(u.away?.visits.length, AWAY_MAX); assert.equal(AWAY_MAX, 20); assert.equal(u.away?.visits[0].id, 'v10'); assert.equal(u.away?.visits[19].id, 'v29');
  assert.equal(noteAway(u, 'visits', { id: 'x', name: '名'.repeat(60), t: 99 }), true); assert.equal(u.away?.visits[19].name, '名'.repeat(20), '名字截 20 个字');
  assert.deepEqual(Object.keys(u.away?.visits[19] ?? {}).sort(), ['id', 'name', 't'], '只记是谁、什么时候，不存正文');
});

test('noteAway：点赞记不记是喜报；给喜报道过喜的人，后来又赞了别的帖，还是算道过喜', () => {
  const u: { away?: { visits: unknown[]; likes: { id: string; name: string; t: number; k?: number }[] } } = {};
  noteAway(u, 'likes', { id: 'k', name: '老K', t: 1, k: 1 }); noteAway(u, 'likes', { id: 'm', name: 'Ah Ming', t: 2, k: 0 }); noteAway(u, 'likes', { id: 'k', name: '老K', t: 3, k: 0 });
  assert.deepEqual(u.away?.likes, [{ id: 'm', name: 'Ah Ming', t: 2, k: 0 }, { id: 'k', name: '老K', t: 3, k: 1 }]); assert.deepEqual(u.away?.visits, []);
  noteAway(u, 'likes', { id: 'z', name: '路人', t: 4, k: 'true' }); assert.equal(u.away?.likes[2].k, 1);
});

test('noteAway：垃圾不记，也不抛错', () => {
  const u: Record<string, unknown> = {};
  for (const bad of [null, undefined, 5, 'a', [], {}, { id: 5 }, { id: '' }, { name: '没有 id' }]) assert.equal(noteAway(u, 'visits', bad as never), false);
  for (const kind of ['news', '__proto__', 'constructor', '', null, 7]) assert.equal(noteAway(u, kind as never, { id: 'a', name: 'Ah Ming', t: 1 }), false);
  for (const who of [null, undefined, 5, 'u', []]) assert.equal(noteAway(who, 'visits', { id: 'a', name: 'Ah Ming', t: 1 }), false);
  assert.deepEqual(u, {}, '没记上的时候，用户记录不该被碰');
  const broken: Record<string, unknown> = { away: { visits: 'x', likes: [null, 5, { id: 'k', name: '老K', t: 1, k: 1 }, { name: '没 id' }] } };
  assert.equal(noteAway(broken, 'visits', { id: 'a', t: NaN }), true);
  assert.deepEqual(broken.away, { visits: [{ id: 'a', name: '', t: 0 }], likes: [{ id: 'k', name: '老K', t: 1, k: 1 }] }, '坏了的单子顺手修好');
});

test('takeAway：取完就空，再取是两张空单子', () => {
  const u: Record<string, unknown> = { id: 'u' };
  noteAway(u, 'visits', { id: 'a', name: 'Ah Ming', t: 1 }); noteAway(u, 'likes', { id: 'k', name: '老K', t: 2, k: 1 });
  assert.deepEqual(takeAway(u), { visits: [{ id: 'a', name: 'Ah Ming', t: 1 }], likes: [{ id: 'k', name: '老K', t: 2, k: 1 }] });
  assert.deepEqual(u, { id: 'u' }, '取完连 away 这个键都不留'); assert.deepEqual(takeAway(u), { visits: [], likes: [] });
  for (const x of [null, undefined, 5, [], { away: 'x' }, { away: { visits: 7 } }]) assert.deepEqual(takeAway(x), { visits: [], likes: [] });
});

test('backNews：只要好友的、话题是喜报的、上次下线以后发的；离开不到十分钟返回空', () => {
  const me = { id: 'me', friends: ['f1', 'f2', 'f3'], blocked: ['f3'] };
  const post = (id: string, uid: string, t: number, tag = BRAG_TAG, more: Record<string, unknown> = {}) => ({ id, uid, name: '名' + uid, app: 'red', text: '🏠 买下了「雪柏单间」。上车了！', tag, t, likes: [], comments: [], ...more });
  const since = T0, now = T0 + 60 * MIN;
  const posts = [post('old', 'f1', since - 1), post('edge', 'f1', since), post('a', 'f1', since + 1), post('stranger', 'x9', since + 2), post('chat', 'f2', since + 3, '日常'), post('notag', 'f2', since + 4, ''),
    post('mine', 'me', since + 5), post('blocked', 'f3', since + 6), post('official', 'f1', since + 7, BRAG_TAG, { official: true }), post('b', 'f2', since + 8, BRAG_TAG, { app: 'moments' })];
  assert.equal(BRAG_TAG, 'Good News'); assert.equal(AWAY_MIN_MS, 10 * MIN); assert.equal(NEWS_MAX, 5);
  assert.deepEqual(backNews(posts, me, since, now).map((p) => p.id), ['b', 'a'], '最新的在前');
  assert.deepEqual(backNews(posts, me, since, now)[0], { id: 'b', uid: 'f2', name: '名f2', text: '🏠 买下了「雪柏单间」。上车了！', t: since + 8 }, '只带这五样，不带点赞和评论');
  assert.deepEqual(backNews(posts, me, since, since + 10 * MIN - 1), [], '离开不到十分钟不算'); assert.equal(backNews(posts, me, since, since + 10 * MIN).length, 2, '刚好十分钟算');
  assert.deepEqual(backNews(posts, me, 0, now), [], '从来没下过线（新号）：没有「上次」可说');
  assert.deepEqual(backNews(posts, me, since, now, (p) => p.id !== 'b').map((p) => p.id), ['a'], '服务器说看不到的帖不带');
  assert.deepEqual(backNews(posts, { id: 'solo' }, since, now), [], '没有好友');
  const flood = Array.from({ length: 12 }, (_, i) => post('n' + i, 'f1', since + 100 + i));
  assert.deepEqual(backNews(flood, me, since, now).map((p) => p.id), ['n11', 'n10', 'n9', 'n8', 'n7'], '最多 5 条');
  assert.equal(backNews([post('long', 'f1', since + 1, BRAG_TAG, { text: '喜'.repeat(280), name: '名'.repeat(40) })], me, since, now)[0].text.length, 120);
  for (const x of [null, undefined, 5, 'x', {}, [null, 5, 'p', [], {}, { tag: BRAG_TAG }, { tag: BRAG_TAG, t: 'x', uid: 'f1' }]]) assert.deepEqual(backNews(x, me, since, now), []);
  for (const x of [null, undefined, 5, []]) assert.deepEqual(backNews(posts, x, since, now), []);
  assert.deepEqual(backNews(posts, me, NaN, now), []); assert.deepEqual(backNews(posts, me, since, NaN), []);
});

test('backMsg：三张单子都空就不发；发了就清，再登录一次收不到', () => {
  const now = T0 + 60 * MIN, u: Record<string, unknown> = { id: 'me', friends: ['f1'] };
  assert.equal(backMsg(u, [], T0, now), null); assert.deepEqual<Record<string, unknown>>(u, { id: 'me', friends: ['f1'] }); /* 写明类型：不然这句断言把 u 收窄成只有 id 和 friends，下面就读不了 u.away */
  noteAway(u, 'visits', { id: 'f1', name: 'Ah Ming', t: T0 + 5 }); noteAway(u, 'likes', { id: 'f1', name: 'Ah Ming', t: T0 + 6, k: 1 });
  const posts = [{ id: 'p1', uid: 'f1', name: 'Ah Ming', app: 'red', text: '🚗 提车了。', tag: BRAG_TAG, t: T0 + 7 }];
  const m = backMsg(u, posts, T0, now);
  assert.deepEqual(m, { t: 'back', visits: [{ id: 'f1', name: 'Ah Ming', t: T0 + 5 }], likes: [{ id: 'f1', name: 'Ah Ming', t: T0 + 6, k: 1 }], news: [{ id: 'p1', uid: 'f1', name: 'Ah Ming', text: '🚗 提车了。', t: T0 + 7 }] });
  assert.equal(u.away, undefined); assert.equal(backMsg(u, posts, now, now + MIN), null, '刚上过线，马上再登录：没有新的事');
  assert.equal(backMsg(null, posts, T0, now), null);
  /* 客户端读服务器发的这一条：三张单子原样到手（串门的那张补上 k: 0） */
  assert.deepEqual(readBack(wire(m)), { visits: [{ id: 'f1', name: 'Ah Ming', t: T0 + 5, k: 0 }], likes: [{ id: 'f1', name: 'Ah Ming', t: T0 + 6, k: 1 }], news: [{ id: 'p1', uid: 'f1', name: 'Ah Ming', text: '🚗 提车了。', t: T0 + 7 }] });
});

test('来回一趟：客户端算的家当 → 服务器洗 → 客户端读，逐项相等', () => {
  const mine = showOf(SAVE);
  assert.deepEqual(mine, { home: 'shangsha', own: 1, homes: 2, plots: 1, car: 'mini', eb: 2, tl: 4, ach: 2, tid: 'home' });
  assert.deepEqual(cleanShow(wire(mine)), mine, '服务器一个字都不用改');
  assert.deepEqual(readShow(wire(cleanShow(wire(mine)))), mine);
  /* 整条路：show.put → 存在用户记录上 → 陌生人的主页、同街的人、来串门的好友各自看到的 */
  const u: Record<string, unknown> = { id: 'u1', room: { home: 'shangsha', furn: [] } };
  assert.deepEqual(putShow(u, wire({ t: 'show.put', show: mine, ask: 1 })), { t: 'show.ok', hide: 0 });
  assert.deepEqual(readShow(wire(mayShow(u, false, false) ? u.show : null)), mine); assert.deepEqual(peerTags(u), { tl: 4, c: 'mini', h: 2, tid: 'home' }); assert.deepEqual(roomExtra(u), { own: 1, car: 'mini' });
  putShow(u, wire({ t: 'show.put', show: mine, hide: 2 }));
  assert.equal(readShow(wire(mayShow(u, false, true) ? u.show : null)), null, '不公开以后，连好友的主页上都读不出家当'); assert.deepEqual(peerTags(u), {}); assert.deepEqual(roomExtra(u), { own: 0, car: '' });
  assert.deepEqual(readShow(wire(mayShow(u, true, false) ? u.show : null)), mine, '本人还是看得到自己的');
});
