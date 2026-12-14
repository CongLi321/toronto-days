// 邮箱账号纯逻辑的测试（server/acctcore.mjs）：地址怎么整理、怎么打码，验证码、次数表、票据、钥匙的每条规矩都用假的时钟钉住。
// 数字照规格 accounts 3.5：验证码 10 分钟、错 5 次作废；重发 60 秒；票据 5 分钟、只能用一次；一个账号最多再加 5 把钥匙。运行：npx tsx --test app/acctcore.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CODE_TRIES, CODE_TTL, KEYS_MAX, TICKET_TTL, addKey, cleanCode, createCodes, createLimiter, createTickets, maskEmail, normEmail, unlock } from '../server/acctcore.mjs';

const MIN = 60e3, HOUR = 3600e3, DAY = 24 * HOUR;
/** 假的时钟：测试里自己往前拨 */
const clock = (t0 = 1_764_000_000_000) => { let t = t0; return { now: () => t, go: (ms: number) => { t += ms; }, at: () => t }; };
/** 全角写法（每个半角字符往后挪 0xfee0），免得源文件里藏着认不出的字 */
const wide = (s: string) => [...s].map((c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0)).join('');
/** 故意传错类型的时候用：服务器收到的东西是别人发来的，什么样都有 */
const bad = <T,>(v: unknown) => v as T;

/** 正好 254 个字符的地址（本地部分 64 个字符的上限也用满了），和多一个字符的 */
const L254 = 'x'.repeat(64) + '@' + 'a'.repeat(63) + '.' + 'b'.repeat(63) + '.' + 'c'.repeat(57) + '.com';
const L255 = 'x'.repeat(64) + '@' + 'a'.repeat(63) + '.' + 'b'.repeat(63) + '.' + 'c'.repeat(58) + '.com';
/** 地址整理的样本表：输入 → 整理后（'' 表示不收）。app/acctRules.test.ts 里有同一张表，核客户端那一份和这里结论一致 */
const EMAIL_SAMPLES: [unknown, string][] = [
  ['qwerty@qq.com', 'qwerty@qq.com'],
  ['Alice.Wang@QQ.COM', 'alice.wang@qq.com'],
  ['  bob@163.com \t', 'bob@163.com'],
  [wide('abc@qq.com'), 'abc@qq.com'],
  ['a+tag_1%x@mail.example.co', 'a+tag_1%x@mail.example.co'],
  ['a.b@gmail.com', 'a.b@gmail.com'],
  ['ab@gmail.com', 'ab@gmail.com'],
  ['a@qq.com\n', 'a@qq.com'],
  ['a@qq.com\r\nBcc: x@y.com', ''],
  ['a\n@qq.com', ''],
  ['a@qq.com\rx', ''],
  ['a b@qq.com', ''],
  ['a@@qq.com', ''],
  ['a@b@qq.com', ''],
  ['@qq.com', ''],
  ['a@', ''],
  ['a@qq', ''],
  ['a@.com', ''],
  ['a@qq..com', ''],
  ['a@qq.com.', ''],
  ['张三@qq.com', ''],
  ['a@例子.中国', ''],
  ['a@例子.com', ''],
  ['a@xn--fiqs8s.com', 'a@xn--fiqs8s.com'],
  ['"a"@qq.com', ''],
  ['a<b>@qq.com', ''],
  ['x'.repeat(64) + '@qq.com', 'x'.repeat(64) + '@qq.com'],
  ['x'.repeat(65) + '@qq.com', ''],
  [L254, L254],
  [L255, ''],
  [L254.toUpperCase(), L254],
  ['a@qq.com' + ' '.repeat(5000), 'a@qq.com'],
  ['a'.repeat(5000) + '@qq.com', ''],
  ['', ''],
  ['   ', ''],
  [null, ''],
  [undefined, ''],
  [123, ''],
  [['a@qq.com'], ''],
  [{ toString: () => 'a@qq.com' }, ''],
  ['__proto__@qq.com', '__proto__@qq.com'],
];

test('邮箱地址的整理：大写、全角、首尾空白、换行、两个 @、长度、中文域名', () => {
  for (const [raw, want] of EMAIL_SAMPLES) assert.equal(normEmail(raw), want, `整理 ${JSON.stringify(raw)?.slice(0, 60)}`);
  /* 254 个字符正好能收，255 个不收 */
  assert.equal(L254.length, 254);
  assert.equal(L255.length, 255);
  /* 带点和不带点的是两个地址：不替玩家合并 */
  assert.notEqual(normEmail('a.b@gmail.com'), normEmail('ab@gmail.com'));
});

test('打码：只留本地部分的第一个字符', () => {
  assert.equal(maskEmail('qwerty@qq.com'), 'q***@qq.com');
  assert.equal(maskEmail('Q@QQ.com'), 'q***@qq.com');
  assert.equal(maskEmail(' Zhang.San@163.com '), 'z***@163.com');
  for (const x of ['', 'qq.com', 'a@@qq.com', null, 42]) assert.equal(maskEmail(x), '', `不合格的地址不打码：${String(x)}`);
});

test('验证码的格式：6 位数字（全角、首尾空白整理掉）', () => {
  assert.equal(cleanCode('483920'), '483920');
  assert.equal(cleanCode(' 012345 '), '012345');
  assert.equal(cleanCode(wide('483920')), '483920');
  for (const x of ['48392', '4839201', 'abcdef', '48 3920', '', null, 483920, ['483920'], '4'.repeat(100)]) assert.equal(cleanCode(x), '', `不像验证码：${String(x)}`);
});

test('验证码对一次就失效；发出去的是 6 位数字', () => {
  const c = clock(), codes = createCodes({ now: c.now });
  const code = codes.issue('a@qq.com', 'u1');
  assert.match(code, /^[0-9]{6}$/);
  assert.deepEqual(codes.check('a@qq.com', code, 'u1'), { ok: true });
  assert.deepEqual(codes.check('a@qq.com', code, 'u1'), { ok: false, why: 'none', left: 0 }, '用过一次就没有了');
  assert.equal(codes.size, 0);
});

test('验证码错 5 次作废，之后对的码也不认；格式不对的不算次数', () => {
  const c = clock(), codes = createCodes({ now: c.now });
  const code = codes.issue('a@qq.com', 'u1'), wrong = code === '000000' ? '111111' : '000000';
  assert.equal(CODE_TRIES, 5);
  for (const x of ['12345', 'abcdef', bad<string>(null), bad<string>(483920)]) assert.deepEqual(codes.check('a@qq.com', x, 'u1'), { ok: false, why: 'format', left: 5 }, `格式不对不占次数：${String(x)}`);
  for (const left of [4, 3, 2, 1, 0]) assert.deepEqual(codes.check('a@qq.com', wrong, 'u1'), { ok: false, why: 'wrong', left });
  assert.deepEqual(codes.check('a@qq.com', code, 'u1'), { ok: false, why: 'none', left: 0 }, '作废以后对的码也不认');
});

test('验证码 10 分钟过期：9 分 59 秒还能用，满 10 分钟就过期', () => {
  const c = clock(), codes = createCodes({ now: c.now });
  assert.equal(CODE_TTL, 10 * MIN);
  const a = codes.issue('a@qq.com', 'u1');
  c.go(10 * MIN - 1000);
  assert.deepEqual(codes.check('a@qq.com', a, 'u1'), { ok: true });
  const b = codes.issue('b@qq.com', 'u1');
  c.go(10 * MIN);
  assert.deepEqual(codes.check('b@qq.com', b, 'u1'), { ok: false, why: 'expired', left: 0 });
  assert.deepEqual(codes.check('b@qq.com', b, 'u1'), { ok: false, why: 'none', left: 0 }, '过期的那条已经扔了');
});

test('重发顶掉旧的：旧码不认，新码认，次数重新数', () => {
  const c = clock(), codes = createCodes({ now: c.now });
  const old = codes.issue('a@qq.com', 'u1'), wrong = old === '000000' ? '111111' : '000000';
  codes.check('a@qq.com', wrong, 'u1'); codes.check('a@qq.com', wrong, 'u1');
  c.go(MIN);
  let fresh = codes.issue('a@qq.com', 'u1');
  /* 新旧两个码碰巧一样（百万分之一）就再要一次，免得测试偶尔红 */
  while (fresh === old) fresh = codes.issue('a@qq.com', 'u1');
  assert.equal(codes.size, 1, '一个邮箱同时只有一个验证码');
  assert.deepEqual(codes.check('a@qq.com', old, 'u1'), { ok: false, why: 'wrong', left: 4 }, '旧码不认，而且次数是新码的');
  assert.deepEqual(codes.check('a@qq.com', fresh, 'u1'), { ok: true });
});

test('别的账号拿着对的码也不认，也不占主人的次数', () => {
  const c = clock(), codes = createCodes({ now: c.now });
  const code = codes.issue('a@qq.com', 'u1');
  for (let i = 0; i < 9; i++) assert.deepEqual(codes.check('a@qq.com', code, 'u2'), { ok: false, why: 'none', left: 0 });
  assert.deepEqual(codes.check('a@qq.com', code, 'u1'), { ok: true });
});

test('验证码表满了：先扔过期的，再扔最早发的', () => {
  const c = clock(), codes = createCodes({ now: c.now, cap: 3 });
  const a = codes.issue('a@qq.com', 'u');
  c.go(11 * MIN);
  const b = codes.issue('b@qq.com', 'u'), cc = codes.issue('c@qq.com', 'u'), d = codes.issue('d@qq.com', 'u');
  assert.equal(codes.size, 3, '过期的 a 被扔了，b c d 都在');
  const e = codes.issue('e@qq.com', 'u');
  assert.equal(codes.size, 3);
  assert.deepEqual(codes.check('b@qq.com', b, 'u'), { ok: false, why: 'none', left: 0 }, '最早发的 b 被挤掉');
  for (const [m, code] of [['c@qq.com', cc], ['d@qq.com', d], ['e@qq.com', e]]) assert.deepEqual(codes.check(m, code, 'u'), { ok: true }, m);
  assert.deepEqual(codes.check('a@qq.com', a, 'u'), { ok: false, why: 'none', left: 0 });
  codes.issue('f@qq.com', 'u'); codes.drop('f@qq.com');
  assert.equal(codes.size, 0, 'drop 把那个邮箱的码作废');
});

test('次数表：60 秒的间隔', () => {
  const c = clock(), lim = createLimiter({ now: c.now });
  assert.equal(lim.waitMs('mail:a@qq.com', MIN), 0, '没记过不用等');
  lim.add('mail:a@qq.com');
  c.go(1000);
  assert.equal(lim.waitMs('mail:a@qq.com', MIN), 59_000);
  c.go(58_999);
  assert.equal(lim.waitMs('mail:a@qq.com', MIN), 1);
  c.go(1);
  assert.equal(lim.waitMs('mail:a@qq.com', MIN), 0);
  assert.equal(lim.waitMs('mail:b@qq.com', MIN), 0, '别的键不受影响');
});

test('次数表：一小时的窗口，滚过去以后恢复；只看不记', () => {
  const c = clock(), lim = createLimiter({ now: c.now });
  for (let i = 0; i < 5; i++) { lim.add('uid:u1'); c.go(10 * MIN); }
  /* 现在离第一次 50 分钟 */
  assert.equal(lim.count('uid:u1', HOUR), 5);
  assert.equal(lim.count('uid:u1', HOUR), 5, 'count 只看不记');
  c.go(10 * MIN - 1);
  assert.equal(lim.count('uid:u1', HOUR), 5, '差 1 毫秒满一小时，第一次还算');
  c.go(1);
  assert.equal(lim.count('uid:u1', HOUR), 4, '满一小时，第一次滚出去了');
  c.go(HOUR);
  assert.equal(lim.count('uid:u1', HOUR), 0);
});

test('次数表：一天的窗口和一小时的窗口各数各的', () => {
  const c = clock(), lim = createLimiter({ now: c.now });
  for (let i = 0; i < 10; i++) { lim.add('mail:a@qq.com'); c.go(2 * HOUR); }
  /* 记了 10 次，每两个钟头一次；现在离第一次 20 小时 */
  assert.equal(lim.count('mail:a@qq.com', DAY), 10);
  assert.equal(lim.count('mail:a@qq.com', HOUR), 0);
  c.go(4 * HOUR);
  assert.equal(lim.count('mail:a@qq.com', DAY), 9, '第一次满 24 小时了');
  c.go(DAY);
  assert.equal(lim.count('mail:a@qq.com', DAY), 0, '整天过去，全部恢复');
});

test('次数表：clear 清掉一个键；键太多先扔最久没记过的', () => {
  const c = clock(), lim = createLimiter({ now: c.now, cap: 2 });
  lim.add('a'); c.go(1); lim.add('b'); c.go(1); lim.add('a'); c.go(1); lim.add('c');
  assert.equal(lim.size, 2);
  assert.equal(lim.count('b', HOUR), 0, 'b 最久没记过，被挤掉');
  assert.equal(lim.count('a', HOUR), 2);
  assert.equal(lim.count('c', HOUR), 1);
  lim.clear('a');
  assert.equal(lim.count('a', HOUR), 0);
});

test('票据只能用一次、换个账号用不了、5 分钟过期', () => {
  const c = clock();
  let n = 0;
  const tk = createTickets({ now: c.now, rid: (bytes: number) => `tk${bytes}-${++n}` });
  assert.equal(TICKET_TTL, 5 * MIN);
  const t1 = tk.make('guest1', 'owner1');
  assert.equal(t1, 'tk18-1', '要 18 个字节的随机串');
  assert.equal(tk.take(t1, 'guest2'), '', '别的账号拿去用不了');
  assert.equal(tk.take(t1, 'guest1'), 'owner1', '票的主人还能用');
  assert.equal(tk.take(t1, 'guest1'), '', '用过一次就作废');
  const t2 = tk.make('guest1', 'owner1');
  c.go(TICKET_TTL - 1);
  assert.equal(tk.take(t2, 'guest1'), 'owner1', '4 分 59 秒还能用');
  const t3 = tk.make('guest1', 'owner1');
  c.go(TICKET_TTL);
  assert.equal(tk.take(t3, 'guest1'), '', '满 5 分钟过期');
  for (const x of ['', null, 42, ['tk18-4'], '__proto__', 'constructor', 'toString']) assert.equal(tk.take(x, 'guest1'), '', `乱传的票：${String(x)}`);
});

test('票据：rid 坏了老给同一个串，也不会把别人的票盖掉', () => {
  const c = clock(), tk = createTickets({ now: c.now, rid: () => 'same' });
  const a = tk.make('g1', 'o1'), b = tk.make('g2', 'o2');
  assert.equal(a, 'same');
  assert.equal(b, 'same~1', '撞了就在后面加序号');
  assert.equal(tk.take(a, 'g1'), 'o1');
  assert.equal(tk.take(b, 'g2'), 'o2');
});

test('addKey：同一把不重复加，满了挤掉最久没用的，刚加的那把不挤；不改传进来的数组', () => {
  assert.equal(KEYS_MAX, 5);
  const keys = [{ h: 'k1', t: 10 }, { h: 'k2', t: 5 }, { h: 'k3', t: 30 }];
  const same = addKey(keys, 'k2', 99);
  assert.deepEqual(same, [{ h: 'k1', t: 10 }, { h: 'k2', t: 99 }, { h: 'k3', t: 30 }], '同一个哈希只改时间');
  assert.deepEqual(keys[1], { h: 'k2', t: 5 }, '传进来的不动');
  let list = addKey(keys, 'k4', 40);
  list = addKey(list, 'k5', 50);
  assert.equal(list.length, 5);
  list = addKey(list, 'k6', 60);
  assert.deepEqual(list.map((k) => k.h), ['k1', 'k3', 'k4', 'k5', 'k6'], '满了挤掉时间最小的 k2');
  /* 时钟回拨了：新钥匙的时间比谁都小，也不能一加进来就被挤掉 */
  assert.deepEqual(addKey(list, 'k7', 1).map((k) => k.h), ['k3', 'k4', 'k5', 'k6', 'k7']);
  assert.deepEqual(addKey([{ h: 'a', t: 1 }, { h: 'b', t: 2 }], 'c', 3, 2).map((k) => k.h), ['b', 'c'], 'max 可以自己给');
});

test('addKey：坏数据洗干净，坏钥匙不加', () => {
  for (const x of [null, undefined, 'k1', 42, { h: 'k1' }]) assert.deepEqual(addKey(x, 'n', 7), [{ h: 'n', t: 7 }], `坏的 keys：${String(x)}`);
  assert.deepEqual(addKey([null, 1, 'x', { h: '' }, { h: 5 }, { t: 3 }, { h: 'k1', t: 'x' }, { h: 'k1', t: 9 }], 'n', 7), [{ h: 'k1', t: 0 }, { h: 'n', t: 7 }]);
  for (const h of ['', null, 42]) assert.deepEqual(addKey([{ h: 'k1', t: 1 }], bad<string>(h), 7), [{ h: 'k1', t: 1 }], `坏钥匙不加：${String(h)}`);
});

test('unlock：最初那把能开；邮箱加的那把能开并记下时间；都不是就开不了', () => {
  const u = { hash: 'main', keys: [{ h: 'k1', t: 1 }, { h: 'k2', t: 2 }] };
  assert.equal(unlock(u, 'main', 100), true);
  assert.deepEqual(u.keys, [{ h: 'k1', t: 1 }, { h: 'k2', t: 2 }], '最初那把不碰 keys');
  assert.equal(unlock(u, 'k2', 200), true);
  assert.deepEqual(u.keys, [{ h: 'k1', t: 1 }, { h: 'k2', t: 200 }], '命中的那一把时间改成现在');
  assert.equal(unlock(u, 'nope', 300), false);
  assert.equal(unlock({ hash: 'main' }, 'k1', 1), false, '没有 keys 的老账号');
  assert.equal(unlock({ hash: 'main', keys: 'k1' }, 'k1', 1), false, 'keys 坏了');
  assert.equal(unlock({ hash: '', keys: [] }, '', 1), false, '空钥匙永远开不了');
  assert.equal(unlock({}, undefined, 1), false, '两边都没有也不算对上');
  for (const x of [null, undefined, 'main', 42]) assert.equal(unlock(x, 'main', 1), false, `坏的账号记录：${String(x)}`);
});

test('只引 node:crypto：这个文件不碰磁盘、不发消息', () => {
  const src = readFileSync(join(import.meta.dirname, '..', 'server', 'acctcore.mjs'), 'utf8');
  const froms = [...src.matchAll(/^\s*import\b[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.deepEqual(froms, ['node:crypto']);
  assert.ok(!/\bimport\s*\(/.test(src) && !/\brequire\s*\(/.test(src), '也没有动态引入');
});
