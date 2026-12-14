// 「家当」的算术和原话（showOff.ts）：从存档算出哪九样、别人发来的垃圾怎么收、主页那一行和头顶那一行怎么写、回来卡的单子怎么读。
// 运行：npx tsx --test app/showOff.test.ts
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { ACHIEVEMENTS, createCharacter, get, resetGame, set } from './store';
import { CARS, HOMES, TITLES } from './data';
import { BUYABLE } from './homeGoal';
import { ACH_TITLES } from './achTitles';
import { CAR_COLOR, HIDE_NAMES, HIDE_TITLE, SHOW_NOTE, asHide, backEmpty, backLines, backSms, headTag, hideName, hideNote, nextHide, peerNote, peerTagsOf, readBack, readShow, showIcons, showLine, showOf, type Show } from './showOff';

const KEYS = ['ach', 'car', 'eb', 'home', 'homes', 'own', 'plots', 'tid', 'tl'];
/** 成就一共几张：跟着游戏走，不写死（今晚从 34 张变成 55 张） */
const N = ACHIEVEMENTS.length;
const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
/** 一份什么都没有的家当，测试里往上盖 */
const show = (over: Partial<Show> = {}): Show => ({ home: '', own: 0, homes: 0, plots: 0, car: '', eb: 0, tl: 0, ach: 0, tid: '', ...over });
/** 一个有两套房、一辆车、一栋小楼的存档 */
const rich = () => ({ home: 'shangsha', owns: ['qinghu', 'shangsha'], plots: [{ key: 'p:1:2', paid: 80000 }], car: 'mini' as string | null, ebike: 2, xp: 75, ach: ['gold', 'home', 'homes5'], tally: { wear: 'home' } });

test('新角色的家当：除了住哪，全是 0 和空', () => {
  const s = showOf(get());
  assert.deepEqual(s, { home: get().home, own: 0, homes: 0, plots: 0, car: '', eb: 0, tl: 0, ach: 0, tid: '' });
  assert.ok(HOMES[s.home], '新角色住的地方是 HOMES 里的一处');
});

test('正好九个键；枫信号、现金、存款、出身都不在里面', () => {
  set({ money: 987654, bank: 123456, gjj: 24680 });
  const s = showOf(get()), json = JSON.stringify(s);
  assert.deepEqual(Object.keys(s).sort(), KEYS);
  for (const k of ['no', 'money', 'bank', 'gjj', 'origin', 'name', 'id']) assert.ok(!(k in s), `家当里不该有 ${k}`);
  for (const n of ['987654', '123456', '24680']) assert.ok(!json.includes(n), '钱数漏进了家当');
  assert.deepEqual(Object.keys(showOf(rich())).sort(), KEYS);
});

test('从存档算：住的是自己的房、名下几套、小楼、车、电鸡、称号序号、成就张数', () => {
  assert.deepEqual(showOf(rich()), { home: 'shangsha', own: 1, homes: 2, plots: 1, car: 'mini', eb: 2, tl: 4, ach: 3, tid: 'home' });
  assert.equal(showOf({ ...rich(), home: 'keji' }).own, 0, '住的这套不在名下：是租的');
  assert.equal(showOf({ ...rich(), owns: ['qinghu', 'qinghu', 'shangsha'] }).homes, 2, '同一套不数两遍');
  assert.equal(showOf({ ...rich(), car: null }).car, '');
  /* 称号序号跟着 TITLES 的门槛走：刚好到门槛就升 */
  TITLES.forEach(([need], i) => { assert.equal(showOf({ ...rich(), xp: need }).tl, i); if (i) assert.equal(showOf({ ...rich(), xp: need - 1 }).tl, i - 1); });
  assert.equal(showOf({ ...rich(), xp: 99999 }).tl, TITLES.length - 1);
});

test('戴着的称号卡：要真拿到了这张卡、而且这张卡真有称号，才带出去', () => {
  assert.equal(showOf(rich()).tid, 'home');
  assert.equal(showOf({ ...rich(), tally: { wear: 'topcar' } }).tid, '', '没拿到的卡不能戴');
  assert.equal(showOf({ ...rich(), tally: { wear: 'gold' } }).tid, '', '「第一桶金」没有称号');
  assert.equal(showOf({ ...rich(), tally: { wear: '' } }).tid, '');
  assert.equal(showOf({ ...rich(), tally: undefined }).tid, '', '老存档没有 tally，也不抛错');
  assert.equal(showOf({ ...rich(), tally: {} }).tid, '');
});

test('readShow：垃圾进来不抛错；不是对象返回 null；不认识的房、车、称号卡变空，数字夹住', () => {
  for (const x of [null, undefined, NaN, 1e308, 0, 7, '', '__proto__', 'constructor', [], [1, 2], true, () => 1]) assert.equal(readShow(x), null, `${String(x)} 不是一份家当`);
  assert.deepEqual(readShow({}), show(), '空对象是一份什么都没有的家当');
  assert.deepEqual(readShow({ home: 'bay', own: 1, homes: 1e308, plots: 1e308, car: 'lux', eb: 99, tl: 1e308, ach: 1e308, tid: 'homes5' }),
    { home: 'bay', own: 1, homes: BUYABLE.length, plots: 600, car: 'lux', eb: 2, tl: TITLES.length - 1, ach: 200, tid: 'homes5' });
  assert.deepEqual(readShow({ home: 'moon', own: 1, homes: -3, plots: NaN, car: 'tank', eb: -1, tl: Infinity, ach: '12', tid: 'nosuch' }), show(), '不认识的房没法说「自己的」，own 也归 0');
  assert.deepEqual(readShow({ homes: 2.9, plots: 1.2, eb: 1.9, tl: 3.7, ach: 12.5 }), show({ homes: 2, plots: 1, eb: 1, tl: 3, ach: 12 }), '小数去掉零头');
  /* 靠原型才查得到的名字，不是真的编号 */
  for (const bad of ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'HOMES5', 'Lux', ' lux', 12, null, {}, ['lux']]) {
    assert.deepEqual(readShow({ home: bad, car: bad, tid: bad }), show(), `${String(bad)} 不该被认成编号`);
  }
  assert.deepEqual(readShow(JSON.parse('{"__proto__":{"car":"lux","homes":3},"constructor":{"car":"bmw"},"car":"mini"}')), show({ car: 'mini' }));
  assert.deepEqual(readShow(Object.create({ car: 'lux', homes: 3, tid: 'homes5' })), show(), '原型链上的值不算数');
  assert.deepEqual(Object.keys(readShow({ home: 'qinghu', money: 5, no: '12345678', origin: 'rich', extra: [1] }) ?? {}).sort(), KEYS, '多出来的键一个不留');
});

test('自己算出来的家当，再读一遍一字不差（两头用的是同一道收拾）', () => {
  for (const s of [showOf(get()), showOf(rich()), showOf({ ...rich(), car: 'lux', xp: 9999, plots: new Array(600).fill(0) })]) assert.deepEqual(readShow(JSON.parse(JSON.stringify(s))), s);
});

test('主页那一行：原话；没有的那一段不写', () => {
  assert.equal(showLine(show({ home: 'shangsha', own: 1, homes: 2, plots: 1, car: 'mini', tl: 4, ach: 12 }), N),
    `🏠 Lives at Spadina One-Bedroom (owned) · Owns 2 homes · 1 small house · 🚗 ${CARS.mini.name} · Hustler · Achievements 12/${N}`);
  assert.equal(showLine(show({ home: 'baishizhou' }), N), `🏠 Lives at Parkdale Room (rented) · Fresh Newcomer · Achievements 0/${N}`);
  assert.equal(showLine(show({ home: 'gongzu', tl: 2 }), N), `🏠 Lives at Community Housing Unit (TCHC) · Worker · Achievements 0/${N}`, '名字自己带括号的，不再跟一个（租的）');
  assert.equal(showLine(show({ home: 'baishizhou', homes: 1, tl: 1, ach: 3 }), N), `🏠 Lives at Parkdale Room (rented) · Owns 1 home · Parkdale Tenant · Achievements 3/${N}`, '名下有房，但现在住的是租的');
  assert.equal(showLine(show({ plots: 3 }), N), `3 small houses · Fresh Newcomer · Achievements 0/${N}`);
  assert.equal(showLine(show(), N), `Fresh Newcomer · Achievements 0/${N}`);
  assert.equal(showLine(show({ car: 'bmw', tl: 8 }), N), `🚗 ${CARS.bmw.name} · 6ix Big Shot · Achievements 0/${N}`);
  const plain = showLine(show({ home: 'qinghu' }), N);
  for (const w of ['Owns', 'small house', '🚗', 'owned', 'Origin', 'Working-Class Roots', '$']) assert.ok(!plain.includes(w), `没有的那一段不该出现：${w}`);
  assert.equal(showLine(show({ ach: 150 }), N), `Fresh Newcomer · Achievements ${N}/${N}`, '对方报的张数比这一版的总数还多：按总数写');
  assert.equal(showLine(show({ ach: 7 }), 0), 'Fresh Newcomer · 7 achievements', '不知道总数时不写分母');
  assert.equal(showLine(show({ ach: 1 }), 0), 'Fresh Newcomer · 1 achievement');
  /* no Chinese or full-width punctuation left in any of it */
  for (const id of Object.keys(HOMES)) for (const own of [0, 1] as const) assert.ok(!/[　-〿㐀-鿿＀-￯]/.test(showLine(show({ home: id, own, homes: 2, plots: 2, car: 'lux', tl: 3, ach: 5 }), N)));
});

test('称号卡的称号盖过经验称号；不认识的 id 什么都不盖', () => {
  assert.equal(showLine(show({ tl: 2, tid: 'homes5' }), N), `Toronto Landlord · Achievements 0/${N}`);
  assert.equal(showLine(show({ tl: 2, tid: 'nosuch' }), N), `Worker · Achievements 0/${N}`);
  assert.equal(readShow({ tid: 'nosuch' })?.tid, ''); assert.equal(readShow({ tid: '__proto__' })?.tid, ''); assert.equal(readShow({ tid: 'homes5' })?.tid, 'homes5');
  assert.equal(headTag('Ah Ming', { tl: 2, tid: 'homes5' }), 'Ah Ming · Toronto Landlord');
  assert.equal(headTag('Ah Ming', { tid: 'homes5' }), 'Ah Ming · Toronto Landlord', '经验称号是第 0 级时，戴着的卡照样显示');
  assert.equal(headTag('Ah Ming', { tl: 2, tid: '__proto__' }), 'Ah Ming · Worker');
  for (const id of Object.keys(ACH_TITLES)) assert.equal(headTag('Ah Ming', { tid: id }), `Ah Ming · ${ACH_TITLES[id]}`);
});

test('头顶那一行：什么都没有 / 只有称号 / 两套房加车', () => {
  assert.equal(headTag('Ah Ming', {}), 'Ah Ming');
  assert.equal(headTag('Ah Ming', { tl: 0, c: '', h: 0 }), 'Ah Ming');
  assert.equal(headTag('Ah Ming', { tl: 2 }), 'Ah Ming · Worker');
  assert.equal(headTag('Ah Ming', { tl: 2, c: 'mini', h: 2 }), 'Ah Ming · Worker 🏠2 🚗');
  assert.equal(headTag('Ah Ming', { tl: 2, c: 'mini', h: 1 }), 'Ah Ming · Worker 🏠 🚗', '一套房不写数字');
  assert.equal(headTag('Ah Ming', { c: 'lux' }), 'Ah Ming 🚗');
  assert.equal(headTag('Ah Ming', { h: 5 }), 'Ah Ming 🏠5');
  assert.equal(headTag('Ah Ming', { tl: 99, c: 'tank', h: 99 }), `Ah Ming · ${TITLES[TITLES.length - 1][1]} 🏠${BUYABLE.length}`, '越界的数夹住，不认识的车不画');
  assert.equal(headTag('Ah Ming', { tl: NaN, c: 'constructor', h: -2 }), 'Ah Ming');
  assert.equal(headTag('Ah Ming', null as never), 'Ah Ming');
});

test('peerTagsOf：四样都收拾干净，盖得掉对方发来的原值', () => {
  assert.deepEqual(peerTagsOf({ id: 'u1', name: 'Ah Ming', x: 1, z: 2, tl: 3, c: 'suv', h: 2, tid: 'home' }), { tl: 3, c: 'suv', h: 2, tid: 'home' });
  for (const x of [null, undefined, 5, 'x', [], {}, { tl: '3', c: 7, h: [], tid: {} }]) assert.deepEqual(peerTagsOf(x), { tl: 0, c: '', h: 0, tid: '' });
  assert.deepEqual({ ...{ tl: 1e308, c: '__proto__', h: -1, tid: 'toString' }, ...peerTagsOf({ tl: 1e308, c: '__proto__', h: -1, tid: 'toString' }) }, { tl: TITLES.length - 1, c: '', h: 0, tid: '' });
});

test('街上的名片和身家榜的短记号', () => {
  assert.equal(peerNote({}), ''); assert.equal(peerNote({ tl: 2 }), ' · Worker');
  assert.equal(peerNote({ tl: 2, c: 'mini' }), ` · Worker · 🚗 ${CARS.mini.name}`);
  assert.equal(peerNote({ c: 'audi' }), ` · 🚗 ${CARS.audi.name}`); assert.equal(peerNote({ tl: 2, tid: 'topcar', c: 'nope' }), ' · ON Big Shot');
  assert.equal(showIcons(show()), ''); assert.equal(showIcons(show({ homes: 1 })), '🏠'); assert.equal(showIcons(show({ homes: 2, car: 'suv' })), '🏠2 🚗'); assert.equal(showIcons(show({ car: 'suv' })), '🚗');
});

test('车的颜色：八款车一款不少，和赶路时那辆一样', () => {
  assert.deepEqual(Object.keys(CAR_COLOR).sort(), Object.keys(CARS).sort());
  assert.deepEqual(CAR_COLOR, { mini: '#f2f2f2', ev: '#4fa3e0', minivan: '#8fa3b0', suv: '#2f6f4f', pickup: '#c8641e', audi: '#5a6068', bmw: '#1f3a5f', lux: '#1b1b22' });
});

test('「谁能看我的家当」那一行的原话', () => {
  assert.equal(HIDE_TITLE, 'Who can see my stuff'); assert.deepEqual([...HIDE_NAMES], ['Everyone', 'Friends only', 'Private']);
  const stuff = 'Your stuff means: where you live, how many homes, what car, your title, your achievement count and your net worth. Now: ';
  assert.equal(hideNote(0), stuff + 'Everyone');
  assert.equal(hideNote(1), stuff + 'Friends only. It is left off the net-worth board too');
  assert.equal(hideNote(2), stuff + 'Private. It is left off the net-worth board too');
  assert.ok(!hideNote(0).includes('Origin'), '出身不在家当里，这句话不能说它在');
  assert.deepEqual([nextHide(0), nextHide(1), nextHide(2)], [1, 2, 0]);
  for (const x of [undefined, null, -1, 3, 1.5, '1', NaN, {}]) { assert.equal(asHide(x), 0); assert.equal(hideName(x), 'Everyone'); assert.equal(nextHide(x), 1); }
  assert.equal(SHOW_NOTE, 'Like net worth, your stuff is a game number reported from each player\'s own device. It\'s just for fun.');
});

test('readBack：垃圾进来是三张空单子', () => {
  for (const x of [null, undefined, 5, 'back', [], {}, { visits: 'x', likes: 7, news: {} }, { visits: [null, 3, 'a', [], {}], likes: [{ id: 5, name: [] }], news: [{ name: 'Xiao Fang' }, { text: '没名字' }] }]) {
    const b = readBack(x); assert.deepEqual(b, { visits: [], likes: [], news: [] }); assert.ok(backEmpty(b)); assert.deepEqual(backLines(b), []); assert.equal(backSms(b), '');
  }
});

test('readBack：每张最多 20 条，名字截 20 个字，喜报正文截 120 个字，别的键丢掉', () => {
  const many = Array.from({ length: 50 }, (_, i) => ({ id: 'u' + i, name: 'Neighbours' + i, t: 1000 + i, k: i % 2, secret: 'x' }));
  const b = readBack({ t: 'back', visits: many, likes: many, news: many.map((x) => ({ ...x, uid: x.id, text: '喜' })) });
  assert.equal(b.visits.length, 20); assert.equal(b.likes.length, 20); assert.equal(b.news.length, 20);
  assert.equal(b.visits[19].id, 'u49', '留的是最新的 20 个'); assert.deepEqual(Object.keys(b.visits[0]).sort(), ['id', 'k', 'name', 't']);
  assert.deepEqual(Object.keys(b.news[0]).sort(), ['id', 'name', 't', 'text', 'uid']);
  const long = readBack({ visits: [{ id: 'a', name: '名'.repeat(50), t: 1 }], news: [{ id: 'p', uid: 'a', name: '字'.repeat(50), text: '喜'.repeat(300), t: 1 }] });
  assert.equal(long.visits[0].name, '名'.repeat(20)); assert.equal(long.news[0].name, '字'.repeat(20)); assert.equal(long.news[0].text, '喜'.repeat(120));
  assert.deepEqual(readBack({ likes: [{ id: 'a', name: '老K', t: 'x', k: 'yes' }, { id: 'b', name: 'Ah Ming', t: 5, k: 1 }] }).likes, [{ id: 'a', name: '老K', t: 0, k: 0 }, { id: 'b', name: 'Ah Ming', t: 5, k: 1 }]);
});

test('回来卡上的几行和那条短信：原话', () => {
  const b = readBack({
    visits: [{ id: 'a', name: 'Ah Ming', t: 1 }, { id: 'b', name: 'Xiao Fang', t: 2 }], likes: [{ id: 'k', name: '老K', t: 3, k: 1 }],
    news: [{ id: 'p1', uid: 'b', name: 'Xiao Fang', text: '🏠 Day 30 in Toronto, bought "Parkdale Room". On the property ladder!', t: 4 }],
  });
  assert.deepEqual(backLines(b), ['🏠 Ah Ming, Xiao Fang dropped by your place', '👏 老K congratulated you on your good news', '📣 Your friend Xiao Fang: 🏠 Day 30 in Toronto, bought "Parkdale Room". On the property ladder!']);
  assert.equal(backSms(b), 'While you were away: Ah Ming, Xiao Fang dropped by your place; 老K congratulated you; your friend Xiao Fang shared good news.');
  assert.equal(backSms(readBack({ visits: [{ id: 'a', name: 'Ah Ming', t: 1 }, { id: 'b', name: 'Xiao Fang', t: 2 }], likes: [{ id: 'k', name: '老K', t: 3, k: 1 }] })), 'While you were away: Ah Ming, Xiao Fang dropped by your place; 老K congratulated you.');
  /* 不是喜报的帖：写「赞了你的动态」，不写道喜 */
  const plain = readBack({ likes: [{ id: 'k', name: '老K', t: 3, k: 0 }, { id: 'm', name: 'Ah Ming', t: 4, k: 1 }] });
  assert.deepEqual(backLines(plain), ['👏 Ah Ming congratulated you on your good news', '♥ 老K liked your post']); assert.equal(backSms(plain), 'While you were away: Ah Ming congratulated you; 老K liked your post.');
});

test('回来卡：名字最多列 3 个，多了写「and 2 more」；喜报最多 3 条，每条截 80 个字', () => {
  const five = ['Ah Ming', 'Xiao Fang', '老K', 'Ah Zhen', 'Da Liu'].map((name, i) => ({ id: 'u' + i, name, t: i + 1 }));
  assert.deepEqual(backLines(readBack({ visits: five })), ['🏠 Ah Ming, Xiao Fang, 老K and 2 more dropped by your place']);
  assert.equal(backSms(readBack({ visits: five })), 'While you were away: Ah Ming, Xiao Fang, 老K and 2 more dropped by your place.');
  assert.deepEqual(backLines(readBack({ visits: five.slice(0, 3) })), ['🏠 Ah Ming, Xiao Fang, 老K dropped by your place']);
  /* 数的是人不是名字：一位好友发了两条喜报只说一次；两个重名的人是两个人 */
  const twice = readBack({ news: [{ id: 'p1', uid: 'b', name: 'Xiao Fang', text: '🚗 提车了。', t: 2 }, { id: 'p2', uid: 'b', name: 'Xiao Fang', text: '🪪 移民了。', t: 1 }] });
  assert.equal(backSms(twice), 'While you were away: your friend Xiao Fang shared good news.'); assert.equal(backLines(twice).length, 2, '卡上两条喜报都列');
  assert.equal(backSms(readBack({ visits: [{ id: 'a1', name: 'Ah Ming', t: 1 }, { id: 'a2', name: 'Ah Ming', t: 2 }] })), 'While you were away: Ah Ming, Ah Ming dropped by your place.');
  const news = Array.from({ length: 5 }, (_, i) => ({ id: 'p' + i, uid: 'u' + i, name: 'Friends' + i, text: '喜'.repeat(81 + i), t: i + 1 }));
  const lines = backLines(readBack({ news })); assert.equal(lines.length, 3);
  assert.equal(lines[0], `📣 Your friend Friends0: ${'喜'.repeat(80)}…`);
  assert.equal(backLines(readBack({ news: [{ id: 'p', uid: 'u', name: 'Xiao Fang', text: '喜'.repeat(80), t: 1 }] }))[0], `📣 Your friend Xiao Fang: ${'喜'.repeat(80)}`, '刚好 80 个字不加省略号');
  assert.equal(backLines(readBack({ news: [{ id: 'p', uid: 'u', name: 'Xiao Fang', text: '第一行\n\n第二行', t: 1 }] }))[0], '📣 Your friend Xiao Fang: 第一行 第二行', '换行压成一个空格，卡上不会被撑高');
});

test('一千份随机垃圾：哪个函数都不抛错，出来的数都在界内', () => {
  const junk = [undefined, null, NaN, Infinity, -Infinity, 1e308, -1e308, -1, 0, 0.5, 1, 2, 3, 9, 600, 601, '', 'lux', 'mini', 'bay', 'qinghu', 'homes5', '__proto__', 'constructor', [], {}, [1], { a: 1 }, true, false];
  let seed = 20261127; const pick = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return junk[seed % junk.length]; };
  for (let i = 0; i < 1000; i++) {
    const o = { home: pick(), own: pick(), homes: pick(), plots: pick(), car: pick(), eb: pick(), tl: pick(), ach: pick(), tid: pick(), c: pick(), h: pick(), visits: [pick(), { id: pick(), name: pick(), t: pick(), k: pick() }], likes: pick(), news: [{ id: pick(), uid: pick(), name: pick(), text: pick(), t: pick() }] };
    const s = readShow(o); if (!s) throw new Error('对象应该读得出一份家当');
    assert.deepEqual(Object.keys(s).sort(), KEYS);
    assert.ok(s.home === '' || !!HOMES[s.home]); assert.ok(s.car === '' || !!CARS[s.car]); assert.ok(s.tid === '' || !!ACH_TITLES[s.tid]);
    for (const [k, hi] of [['homes', BUYABLE.length], ['plots', 600], ['eb', 2], ['tl', TITLES.length - 1], ['ach', 200]] as const) assert.ok(Number.isInteger(s[k]) && s[k] >= 0 && s[k] <= hi, `${k} 越界：${s[k]}`);
    assert.ok(s.own === 0 || s.own === 1);
    assert.equal(typeof showLine(s, N), 'string'); assert.equal(typeof showIcons(s), 'string'); assert.deepEqual(readShow(s), s, '收拾过的再收拾一遍不变');
    const t = peerTagsOf(o); assert.ok(Number.isInteger(t.tl) && t.tl >= 0 && t.tl < TITLES.length && Number.isInteger(t.h) && t.h >= 0 && t.h <= BUYABLE.length);
    assert.ok(headTag('Ah Ming', o as never).startsWith('Ah Ming')); assert.equal(typeof peerNote(o as never), 'string');
    const b = readBack(o); assert.ok(b.visits.length <= 20 && b.likes.length <= 20 && b.news.length <= 20); backLines(b); backSms(b);
  }
});
