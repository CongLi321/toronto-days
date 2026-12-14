// 累计数（tally.ts）的测试：加得上、有上限、读档校验、北京日期、记满以后有多大。运行：npx tsx --test app/tally.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TALLY0, TALLY_AT_MAX, TALLY_CAP, TALLY_KEYS_MAX, TALLY_KEY_LEN, TALLY_PLAIN, TALLY_TOP, cityYmd, tallyAt, tallyGot, tallyKinds, tallyN, tallyOk, tallyUp, tallyWear, type Tally } from './tally';

/** 造一个指定长度的键：开头 + 四位序号，不够长就用 x 补齐 */
const pad = (head: string, i: number, len: number) => (head + String(i).padStart(4, '0')).padEnd(len, 'x');
/** 往某一类里记 n 个不同的键 */
const fill = (t: Tally, head: string, n: number, len = head.length + 4) => { for (let i = 0; i < n; i++) t = tallyUp(t, pad(head, i, len)); return t; };
/** 每一类都记到上限、200 张卡都有日期、还戴着一个称号：键多长、每个数记到多少由参数定 */
function full(len: { in: number; eat: number; fish: number; plain: number; id: number }, each: number, day: number): Tally {
  let t = TALLY0();
  for (let i = 0; i < TALLY_CAP.in; i++) t = tallyUp(t, pad('in:', i, len.in), each);
  for (let i = 0; i < TALLY_CAP.eat; i++) t = tallyUp(t, pad('eat:', i, len.eat), each);
  for (let i = 0; i < TALLY_CAP.fish; i++) t = tallyUp(t, pad('fish:', i, len.fish), each);
  for (let i = 0; i < TALLY_PLAIN; i++) t = tallyUp(t, pad('k', i, len.plain), each);
  for (let i = 0; i < TALLY_AT_MAX; i++) t = tallyGot(t, pad('c', i, len.id), day, 20261127);
  return tallyWear(t, 'abcdefghijkl');
}

test('这个文件只引一样：城市的钟（server/cityClock.mjs，它自己什么都不引），所以 store.ts 引它不会成环', () => {
  const src = readFileSync(join(import.meta.dirname, 'tally.ts'), 'utf8'), clock = readFileSync(join(import.meta.dirname, '../server/cityClock.mjs'), 'utf8');
  assert.deepEqual(src.match(/^\s*import\s.*$/gm), ['import { torontoOffsetMin } from \'../server/cityClock.mjs\';']); assert.equal(/\brequire\(/.test(src), false);
  assert.equal(/^\s*import\s/m.test(clock), false); assert.equal(/\brequire\(|\bIntl\b\.|toLocale/.test(clock), false, 'pure arithmetic: no Intl, no system time zone');
});

test('空的累计数：三样都在，每次给的是新的一份', () => {
  assert.deepEqual(TALLY0(), { n: {}, at: {}, wear: '' }); assert.notEqual(TALLY0(), TALLY0()); assert.notEqual(TALLY0().n, TALLY0().n);
  assert.deepEqual(TALLY_CAP, { eat: 120, in: 240, fish: 40 }); assert.equal(TALLY_PLAIN, 40); assert.equal(TALLY_KEYS_MAX, 440); assert.equal(TALLY_KEY_LEN, 40); assert.equal(TALLY_AT_MAX, 200);
});

test('tallyUp：加得上，返回的是新的一份，原来那份没被改', () => {
  const a = TALLY0(), b = tallyUp(a, 'shift'), c = tallyUp(b, 'shift'), d = tallyUp(c, 'eat:rice', 3);
  assert.deepEqual(a, TALLY0(), '原来那份不能动'); assert.notEqual(b, a); assert.notEqual(b.n, a.n);
  assert.equal(b.n.shift, 1); assert.equal(c.n.shift, 2); assert.equal(b.n.shift, 1, '上一份也不能被后面的改到');
  assert.deepEqual(d.n, { shift: 2, 'eat:rice': 3 }); assert.equal(d.at, c.at, '没动的那两样原样带过去'); assert.equal(d.wear, '');
});

test('tallyUp：by 不是正整数就原样返回', () => {
  const t = tallyUp(TALLY0(), 'shift');
  for (const by of [0, -1, -0.5, NaN, Infinity, -Infinity, 1.5, '2' as never, null as never]) assert.equal(tallyUp(t, 'shift', by), t, `by = ${String(by)}`);
  assert.equal(tallyUp(t, 'shift', undefined).n.shift, 2, '不传就是加 1');
});

test('tallyUp：每一类有上限，满了以后新的键不记，已有的键照样往上加', () => {
  let t = fill(TALLY0(), 'eat:', 120); assert.equal(tallyKinds(t, 'eat').length, 120);
  const more = tallyUp(t, 'eat:number121'); assert.equal(more, t, '第 121 种不记'); assert.equal(tallyN(more, 'eat:number121'), 0);
  t = tallyUp(t, pad('eat:', 7, 8)); assert.equal(tallyN(t, 'eat:0007'), 2, '已有的键照样加'); assert.equal(tallyKinds(t, 'eat').length, 120);
  t = fill(t, 'in:', 240); assert.equal(tallyKinds(t, 'in').length, 240, '吃的满了不挡着门'); assert.equal(tallyUp(t, 'in:village:store'), t, '第 241 扇门不记');
  t = fill(t, 'fish:', 40); assert.equal(tallyUp(t, 'fish:big'), t, '第 41 种鱼不记');
  t = fill(t, 'k', 40); assert.equal(tallyUp(t, 'shift'), t, '不带前缀的第 41 个不记'); assert.equal(tallyUp(t, 'k0003').n.k0003, 2);
  assert.equal(Object.keys(t.n).length, 440); assert.ok(tallyOk(t));
});

test('tallyUp：前缀不在表里的键，和不带前缀的算一类，一共 40 个', () => {
  let t = fill(TALLY0(), 'pet:', 25); t = fill(t, 'k', 15);
  assert.equal(Object.keys(t.n).length, 40); assert.equal(tallyUp(t, 'toy:ball'), t); assert.equal(tallyUp(t, 'clear'), t);
  assert.equal(tallyUp(t, 'eat:rice').n['eat:rice'], 1, '表里有的那几类不受影响');
});

test('tallyUp：键最多 40 个字符，空的不记；一个数最多记到 99,999', () => {
  const k40 = 'in:' + 'a'.repeat(37), k41 = 'in:' + 'a'.repeat(38), t0 = TALLY0();
  assert.equal(k40.length, 40); assert.equal(tallyUp(t0, k40).n[k40], 1); assert.equal(tallyUp(t0, k41), t0); assert.equal(tallyUp(t0, ''), t0); assert.equal(tallyUp(t0, 7 as never), t0);
  const top = tallyUp(t0, 'shift', TALLY_TOP - 1); assert.equal(top.n.shift, 99998);
  const at = tallyUp(top, 'shift', 5); assert.equal(at.n.shift, 99999, '不会超过顶'); assert.equal(tallyUp(at, 'shift'), at, '到顶以后原样返回'); assert.ok(tallyOk(at));
});

test('原型上的名字当普通的键用，不会查到函数', () => {
  let t = TALLY0();
  for (const k of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) { assert.equal(tallyN(t, k), 0, k); t = tallyUp(t, k); assert.equal(tallyN(t, k), 1, k); t = tallyUp(t, k); assert.equal(tallyN(t, k), 2, k); }
  assert.equal(Object.keys(t.n).length, 4); assert.ok(tallyOk(t));
  const back = JSON.parse(JSON.stringify(t)) as Tally; assert.ok(tallyOk(back)); assert.equal(tallyN(back, '__proto__'), 2); assert.equal(tallyN(back, 'constructor'), 2);
  assert.equal(tallyAt(TALLY0(), 'constructor'), null); assert.deepEqual(tallyGot(TALLY0(), 'constructor', 3, 20261127).at.constructor, [3, 20261127]);
});

test('tallyGot：记下哪天拿到的；同一张卡记两次，日期是第一次的', () => {
  const a = TALLY0(), b = tallyGot(a, 'wage1', 33, 20261127), c = tallyGot(b, 'wage1', 90, 20270102);
  assert.deepEqual(a, TALLY0()); assert.deepEqual(b.at, { wage1: [33, 20261127] }); assert.equal(c, b, '已经记过的不覆盖'); assert.deepEqual(tallyAt(c, 'wage1'), [33, 20261127]);
  assert.deepEqual(tallyGot(b, 'gold', 33.9, 20261127).at.gold, [33, 20261127], '天数取整'); assert.deepEqual(tallyGot(b, 'gold', -4, 20261127).at.gold, [0, 20261127]); assert.deepEqual(tallyGot(b, 'gold', 1e9, 20261127).at.gold, [99999, 20261127]);
  assert.equal(b.n, a.n, '累计数那一半原样带过去'); assert.equal(tallyAt(b, 'gold'), null);
});

test('tallyGot：id 不合规矩、日期不像日期，原样返回（不往存档里写过不了校验的数）', () => {
  const t = tallyGot(TALLY0(), 'wage1', 1, 20261127);
  for (const id of ['', 'a', 'HOMES5', 'thirteenchars', 'a b', 'in:x', 'Achievements', 5 as never]) assert.equal(tallyGot(t, id, 1, 20261127), t, `id = ${String(id)}`);
  for (const ymd of [0, NaN, 2026, 20261301, 20261100, 20261132, 19991231, 2026112.5, '20261127' as never]) assert.equal(tallyGot(t, 'gold', 1, ymd), t, `ymd = ${String(ymd)}`);
  for (const day of [NaN, Infinity, '3' as never]) assert.equal(tallyGot(t, 'gold', day, 20261127), t, `day = ${String(day)}`);
});

test('tallyGot：最多记 200 张卡的日期', () => {
  let t = TALLY0(); for (let i = 0; i < 200; i++) t = tallyGot(t, pad('c', i, 5), i, 20261127);
  assert.equal(Object.keys(t.at).length, 200); assert.equal(tallyGot(t, 'c9999', 1, 20261127), t); assert.ok(tallyOk(t));
});

test('tallyWear：戴上、换一个、摘下；不合规矩的 id 不认', () => {
  const a = TALLY0(), b = tallyWear(a, 'homes5'), c = tallyWear(b, 'wage1'), d = tallyWear(c, '');
  assert.equal(a.wear, ''); assert.equal(b.wear, 'homes5'); assert.equal(c.wear, 'wage1'); assert.equal(d.wear, ''); assert.equal(b.n, a.n); assert.equal(b.at, a.at);
  for (const id of ['HOMES5', 'a', 'thirteenchars', 'a b', 'Landlord', ' homes5', 3 as never, null as never]) assert.equal(tallyWear(b, id), b, `id = ${String(id)}`);
  assert.equal(tallyWear(b, 'homes5'), b, '已经戴着的再戴一次，原样返回'); assert.equal(tallyWear(b, 'ab').wear, 'ab'); assert.equal(tallyWear(b, 'abcdefghijkl').wear, 'abcdefghijkl');
});

test('tallyN / tallyKinds：没记过是 0；某一类记过哪些，只算真的发生过的', () => {
  let t = TALLY0(); assert.equal(tallyN(t, 'shift'), 0); assert.deepEqual(tallyKinds(t, 'eat'), []);
  t = tallyUp(tallyUp(tallyUp(tallyUp(t, 'eat:rice'), 'eat:rice'), 'eat:cup'), 'in:village:store');
  assert.equal(tallyN(t, 'eat:rice'), 2); assert.deepEqual(tallyKinds(t, 'eat').sort(), ['cup', 'rice']); assert.deepEqual(tallyKinds(t, 'in'), ['village:store'], '后半截里的冒号原样留着');
  assert.deepEqual(tallyKinds(t, 'e'), [], '前缀要整段对上'); assert.deepEqual(tallyKinds(t, 'fish'), []);
  const odd: Tally = { n: { 'eat:rice': 0, 'eat:': 4, 'eat:cup': 1, eat: 9 }, at: {}, wear: '' };
  assert.deepEqual(tallyKinds(odd, 'eat'), ['cup'], '数是 0 的、后半截是空的、不带冒号的都不算');
  assert.equal(tallyN({ n: { shift: -3, clear: 1.5, x: '7' as never }, at: {}, wear: '' }, 'shift'), 0); assert.equal(tallyN({ n: { clear: 1.5 }, at: {}, wear: '' }, 'clear'), 0);
});

test('拿到的不像一份累计数（手搭的存档里没有这个字段）：当成空的，不抛错', () => {
  for (const bad of [undefined, null, 'x', 7, [], { n: {} }, { n: [], at: {}, wear: '' }] as never[]) {
    assert.equal(tallyN(bad, 'shift'), 0); assert.deepEqual(tallyKinds(bad, 'eat'), []); assert.equal(tallyAt(bad, 'wage1'), null);
    assert.deepEqual(tallyUp(bad, 'shift'), { n: { shift: 1 }, at: {}, wear: '' }); assert.deepEqual(tallyGot(bad, 'wage1', 2, 20261127), { n: {}, at: { wage1: [2, 20261127] }, wear: '' }); assert.deepEqual(tallyWear(bad, 'wage1'), { n: {}, at: {}, wear: 'wage1' });
  }
});

test('tallyOk：好的认，坏的不认', () => {
  const good = tallyWear(tallyGot(tallyUp(tallyUp(TALLY0(), 'shift', 12), 'in:village:store'), 'wage1', 3, 20261127), 'wage1');
  assert.ok(tallyOk(TALLY0())); assert.ok(tallyOk(good)); assert.ok(tallyOk(JSON.parse(JSON.stringify(good))), '存取一遍以后还认'); assert.deepEqual(JSON.parse(JSON.stringify(good)), good);
  assert.ok(tallyOk({ n: { shift: 0 }, at: {}, wear: '' }), '0 也是合法的数');
  const bad: [string, unknown][] = [
    ['数组', []], ['字符串', 'x'], ['数字', 3], ['空', null], ['None', undefined], ['只有 n', { n: {} }], ['没有 wear', { n: {}, at: {} }], ['没有 at', { n: {}, wear: '' }],
    ['n 是数组', { n: [], at: {}, wear: '' }], ['at 是数组', { n: {}, at: [], wear: '' }], ['wear 不是字', { n: {}, at: {}, wear: 0 }],
    ['值是 -1', { n: { a: -1 }, at: {}, wear: '' }], ['值是 NaN', { n: { a: NaN }, at: {}, wear: '' }], ['值是字符串', { n: { a: '3' }, at: {}, wear: '' }], ['值是 1.5', { n: { a: 1.5 }, at: {}, wear: '' }],
    ['值是 null（NaN 存过一遍就成了它）', { n: { a: null }, at: {}, wear: '' }], ['值超过顶', { n: { a: TALLY_TOP + 1 }, at: {}, wear: '' }], ['值是对象', { n: { a: {} }, at: {}, wear: '' }],
    ['wear 13 个字符', { n: {}, at: {}, wear: 'abcdefghijklm' }], ['wear 有大写', { n: {}, at: {}, wear: 'Homes5' }], ['wear 1 个字符', { n: {}, at: {}, wear: 'a' }],
    ['键 41 个字符', { n: { ['k'.repeat(41)]: 1 }, at: {}, wear: '' }], ['键是空的', { n: { '': 1 }, at: {}, wear: '' }],
    ['at 的 id 不合规矩', { n: {}, at: { 'Wage 1': [1, 20261127] }, wear: '' }], ['at 只有一个数', { n: {}, at: { wage1: [1] }, wear: '' }], ['at 多一个数', { n: {}, at: { wage1: [1, 20261127, 5] }, wear: '' }],
    ['at 不是数组', { n: {}, at: { wage1: 20261127 }, wear: '' }], ['at 的天数是负的', { n: {}, at: { wage1: [-1, 20261127] }, wear: '' }], ['at 的日期不像日期', { n: {}, at: { wage1: [1, 2026] }, wear: '' }], ['at 的日期是字符串', { n: {}, at: { wage1: [1, '20261127'] }, wear: '' }],
  ];
  for (const [what, v] of bad) assert.equal(tallyOk(v), false, what);
});

test('tallyOk：键数超了不认（一共 500 个、某一类超了、日期超过 200 张）', () => {
  const many = (head: string, n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [head + i, 1]));
  assert.equal(tallyOk({ n: many('in:', 500), at: {}, wear: '' }), false, '500 个键');
  assert.equal(tallyOk({ n: many('in:', 240), at: {}, wear: '' }), true); assert.equal(tallyOk({ n: many('in:', 241), at: {}, wear: '' }), false);
  assert.equal(tallyOk({ n: many('eat:', 120), at: {}, wear: '' }), true); assert.equal(tallyOk({ n: many('eat:', 121), at: {}, wear: '' }), false);
  assert.equal(tallyOk({ n: many('k', 40), at: {}, wear: '' }), true); assert.equal(tallyOk({ n: many('k', 41), at: {}, wear: '' }), false);
  assert.equal(tallyOk({ n: { ...many('k', 20), ...many('pet:', 21) }, at: {}, wear: '' }), false, '前缀不在表里的和不带前缀的合起来算');
  const dates = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => ['c' + i, [i, 20261127]]));
  assert.equal(tallyOk({ n: {}, at: dates(200), wear: '' }), true); assert.equal(tallyOk({ n: {}, at: dates(201), wear: '' }), false);
});

test('cityYmd：按多伦多时间算日期（冬天 UTC−5，夏令时 UTC−4），不看设备的时区', () => {
  assert.equal(cityYmd(Date.UTC(2026, 10, 27, 5, 0)), 20261127, '世界时 5 点，多伦多刚到 11 月 27 日零点');
  assert.equal(cityYmd(Date.UTC(2026, 10, 27, 4, 59)), 20261126);
  assert.equal(cityYmd(Date.UTC(2026, 6, 1, 4, 0)), 20260701, 'summer: midnight EDT is 04:00 UTC'); assert.equal(cityYmd(Date.UTC(2026, 6, 1, 3, 59)), 20260630);
  assert.equal(cityYmd(Date.UTC(2027, 0, 1, 5, 0)), 20270101, '跨年'); assert.equal(cityYmd(Date.UTC(2027, 0, 1, 4, 59)), 20261231); assert.equal(cityYmd(Date.UTC(2028, 1, 29, 5, 0)), 20280229, '闰年'); assert.equal(cityYmd(0), 19691231);
  for (const bad of [NaN, Infinity, -Infinity, 9e15, '5' as never, undefined as never]) assert.equal(cityYmd(bad), 0, String(bad));
  assert.ok(String(cityYmd(Date.now())).length === 8);
  assert.deepEqual(tallyGot(TALLY0(), 'wage1', 5, cityYmd(Date.UTC(2026, 10, 27, 16, 0))).at.wage1, [5, 20261127], 'cityYmd 给的日期 tallyGot 认');
});

test('记满以后有多大：按游戏里真有的键长不超过 20,000 个字符；按上限能撑到的最坏情形不超过 30,000', () => {
  /* 游戏里最长的键：门 29 个字符（in:powerplant:trip_xiaomeisha），吃的 16 个（eat:sx_zhengjiao），卡的 id 8 个（shift100）；每个数记到 9,999 */
  const real = full({ in: 29, eat: 16, fish: 13, plain: 5, id: 8 }, 9999, 9999);
  assert.equal(Object.keys(real.n).length, TALLY_KEYS_MAX); assert.equal(Object.keys(real.at).length, TALLY_AT_MAX); assert.ok(tallyOk(real));
  assert.ok(JSON.stringify(real).length <= 20000, `按真有的键长记满是 ${JSON.stringify(real).length} 个字符`);
  /* 最坏：每个键都是 40 个字符、每个数都到顶、200 张卡的 id 都是 12 个字符。离云存档的 80,000 还远 */
  const worst = full({ in: 40, eat: 40, fish: 40, plain: 40, id: 12 }, TALLY_TOP, TALLY_TOP);
  assert.equal(Object.keys(worst.n).length, TALLY_KEYS_MAX); assert.equal(Object.keys(worst.at).length, TALLY_AT_MAX); assert.ok(tallyOk(worst)); assert.ok(tallyOk(JSON.parse(JSON.stringify(worst))));
  assert.ok(JSON.stringify(worst).length < 30000, `最坏是 ${JSON.stringify(worst).length} 个字符`);
  /* 记满以后再怎么调都不会变大 */
  let t = worst; for (const k of ['in:new', 'eat:new', 'fish:new', 'shift', 'pet:cat']) t = tallyUp(t, k); t = tallyGot(t, 'newcard', 1, 20261127);
  for (const k of Object.keys(worst.n).slice(0, 50)) t = tallyUp(t, k, 1000);
  assert.equal(JSON.stringify(t).length, JSON.stringify(worst).length);
});
