// 街坊回话的节奏（replyPace.ts、residentChat.ts）：不是话一发出去回话就冒出来——先“看到”，再“打字”，长一点的话分两三条发。
import test from 'node:test';
import assert from 'node:assert/strict';
import { SPLIT_OVER, gapMs, ignoreMs, paceOf, readMs, splitReply, typeMs } from './replyPace';
import { chatWithResident, closeResident, forModel, getResidentChat, openResident, repliesFrom, sayToResident, type Turn } from './residentChat';
import { familiarity } from './residentProfile';

const chars = (s: string) => [...s].length;

test('手脚快慢看脾气：急性子最快，佛系、慢热的慢；认不出的脾气算一般', () => {
  assert.ok(paceOf({ temper: 'Impatient, talks fast' }) < paceOf({ temper: 'Practical, always talking about making money' }));
  assert.ok(paceOf({ temper: 'Practical, always talking about making money' }) < paceOf({ temper: 'Slow to warm up, opens up once you\'re friends' }));
  assert.ok(paceOf({ temper: 'Easygoing, says "not bad" to everything' }) > 1.2); assert.equal(paceOf({ temper: '没见过的脾气' }), 1);
});

test('要等多久：你说得越长，TA 看得越久；回的字越多，打得越久；都有上下限；同样的情况时间一样', () => {
  assert.ok(readMs('Hello', 1, 'k') < readMs('这附近有什么好吃的，能不能给我推荐几家，最好是便宜的', 1, 'k'));
  assert.ok(typeMs('好', 1, 'k') < typeMs('还行，刚测完机子，腿有点酸', 1, 'k'));
  assert.equal(typeMs('还行', 1, 'a'), typeMs('还行', 1, 'a'));
  assert.ok(new Set(Array.from({ length: 30 }, (_, k) => typeMs('还行，刚测完机子，腿有点酸', 1, 'k' + k))).size > 10, '每次上下浮动，不是回回一个节拍');
  for (const pace of [0.68, 1, 1.32]) for (let k = 0; k < 40; k++) {
    const key = 'x' + k, r = readMs('字'.repeat(k * 5), pace, key), t = typeMs('字'.repeat(k * 3), pace, key);
    assert.ok(r >= 1200 && r <= 6500, '看：' + r); assert.ok(t >= 1700 && t <= 40000, '打：' + t);
    assert.ok(gapMs(pace, key) >= 850 && gapMs(pace, key) <= 2300); assert.ok(ignoreMs(pace, key) >= 1000 && ignoreMs(pace, key) <= 2800);
  }
  assert.ok(typeMs('字'.repeat(12), 0.68, 'k') < typeMs('字'.repeat(12), 1.32, 'k'), '急性子打得比佛系的快');
});

test('最短也不会一发出去就回：一句六个字的话、回十三个字，从发出去到看到回话读完再按字数输入', () => {
  for (let k = 0; k < 50; k++) { const total = readMs('还不错 你呢', 1, 'q' + k) + typeMs('还行，刚测完机子，腿有点酸', 1, 'q' + k + ':0'); assert.ok(total >= 6500 && total <= 15000, '一共 ' + total + ' 毫秒'); }
  assert.ok(readMs('嗯', 0.68, 'z') + typeMs('好', 0.68, 'z') >= 2900, '再短的话也有阅读和输入时间');
});

test('长一点的话拆成两三条发：在句号、问号后面断，每条末尾的句号去掉；不改字，不调顺序；短的不拆', () => {
  assert.deepEqual(splitReply('好啊，一起去。'), ['好啊，一起去']); assert.deepEqual(splitReply('在的'), ['在的']); assert.deepEqual(splitReply('   '), []);
  const two = splitReply('还行，刚测完机子，腿有点酸。房东说下个月不涨租，我松了口气。');
  assert.deepEqual(two, ['还行，刚测完机子，腿有点酸', '房东说下个月不涨租，我松了口气']);
  const q = splitReply('你好啊，靓仔。今天这太阳晒得人发懵，你咋有空出来逛？'); assert.equal(q.length, 2); assert.ok(q[1].endsWith('？'), '问号留着');
  const long = '我在太古广场做了八年了。刚来的时候一米柜台都租不起，跟老乡合租半个。后来慢慢有了自己的档口！你要是想入行，先从帮人看档做起。别急着进货，压货最要命。';
  const many = splitReply(long); assert.ok(many.length >= 2 && many.length <= 3, '最多三条：' + many.length);
  for (const text of [long, '还行，刚测完机子，腿有点酸。房东说下个月不涨租，我松了口气。', '一句话没有标点但是很长很长很长很长很长很长很长很长很长']) {
    const parts = splitReply(text); assert.equal(parts.join('').replace(/。/g, ''), text.replace(/。/g, ''), '除了句号，一个字不多一个字不少');
    for (const p of parts) { assert.ok(chars(p) >= 5 || parts.length === 1, '不会冒出一条只有两三个字的：' + p); assert.ok(!p.endsWith('。')); }
  }
  assert.equal(splitReply('字'.repeat(SPLIT_OVER)).length, 1); assert.equal(splitReply('嗯。好的。知道了。行。').length, 1, '加起来很短就不拆');
});

test('真的发一句：先等“看到”的时间，再等“打字”的时间，话才出来；拆成两条的中间还要停一下；发完了“正在打字”要灭掉', async () => {
  const waits: number[] = []; const pause = async (ms: number) => { waits.push(ms); };
  const post = async () => new Response('还行，刚测完机子，腿有点酸。房东说下个月不涨租，我松了口气。');
  openResident(40);
  assert.equal(await sayToResident('还不错 你呢', '', [], post, { decide: () => true, pause }), 'ok');
  const log = getResidentChat().logs.r40;
  assert.deepEqual(log.map((t) => t.role), ['user', 'assistant', 'assistant']); assert.equal(log[1].content, '还行，刚测完机子，腿有点酸'); assert.equal(log[2].content, '房东说下个月不涨租，我松了口气');
  assert.equal(waits.length, 4, '看、打第一条、停一下、打第二条：' + waits.join(','));
  assert.ok(waits[0] >= 500, '先看到：' + waits[0]); assert.ok(waits[1] >= 800, '打第一条：' + waits[1]); assert.ok(waits[2] >= 850 && waits[2] <= 2300, '中间停一下：' + waits[2]); assert.ok(waits[3] >= 900, '打第二条：' + waits[3]);
  assert.ok(waits.reduce((a, b) => a + b, 0) >= 3000, '一共等了 ' + waits.reduce((a, b) => a + b, 0) + ' 毫秒');
  assert.equal(getResidentChat().typing, false); assert.equal(getResidentChat().busy, false);
  /* 接口不可用、回的是写好的台词，也是这个节奏 */
  waits.length = 0; openResident(41);
  assert.equal(await sayToResident('Hello', '', ['这条街晚上热闹。'], async () => new Response('{"error":"no_key"}', { status: 503 }), { decide: () => true, pause }), 'canned');
  assert.ok(waits.length >= 2 && waits[0] >= 500 && waits[1] >= 800, waits.join(','));
  /* 没回的那一句：也不是立刻出小字 */
  waits.length = 0; openResident(42);
  assert.equal(await sayToResident('在吗', '', [], post, { decide: () => false, pause }), 'silent'); assert.equal(waits.length, 1); assert.ok(waits[0] >= 1000);
  closeResident(); assert.equal(getResidentChat().typing, false);
});

test('TA 拆成几条发的一段话：发给模型的时候并回一条（有的模型要一人一句轮着来），最多 200 个字；熟悉度只算一句', () => {
  const log: Turn[] = [{ role: 'user', content: '你呢' }, { role: 'assistant', content: '还行，刚测完机子' }, { role: 'assistant', content: '房东说不涨租' }, { role: 'user', content: '真好' }];
  const m = forModel(log); assert.deepEqual(m.map((t) => t.role), ['user', 'assistant', 'user']); assert.equal(m[1].content, '还行，刚测完机子。房东说不涨租');
  const big = forModel([{ role: 'user', content: 'a' }, { role: 'assistant', content: '字'.repeat(150) }, { role: 'assistant', content: '字'.repeat(150) }]); assert.equal([...big[1].content].length, 200);
  for (let i = 1; i < m.length; i++) assert.notEqual(m[i].role, m[i - 1].role, '一人一句轮着来');
  assert.equal(repliesFrom(log), 1); assert.equal(familiarity(log).lit, 1);
  assert.equal(repliesFrom([{ role: 'assistant', content: '开场白' }, { role: 'user', content: 'a' }, { role: 'note', content: '没接话' }]), 0, 'TA 先开口的不算，没接话的也不算');
});

test('English bubbles retain sentence spacing and decimal amounts', () => {
  const line = 'I spent $3.50 on a coffee. Then I took the streetcar back to my place.';
  assert.equal(splitReply(line).join(' '), line);
  assert.equal(forModel(splitReply(line).map(content => ({ role: 'assistant', content })))[0].content, line);
});

test('leaving and reopening a conversation keeps its pending typing delay', async () => {
  chatWithResident(73, true);
  const resume: (() => void)[] = [];
  const pause = () => new Promise<void>(resolve => resume.push(resolve));
  const turn = sayToResident('Hi there', '', [], async () => new Response('Sounds good!'), { decide: () => true, pause });
  const next = async () => { for (let i = 0; i < 50 && !resume.length; i++) await new Promise(r => setTimeout(r, 1)); assert.ok(resume.length); };
  await next(); closeResident(); resume.shift()!();
  await next(); chatWithResident(73, true);
  assert.equal(getResidentChat().typing, true);
  assert.equal(getResidentChat().logs.r73.at(-1)?.role, 'user');
  resume.shift()!(); assert.equal(await turn, 'ok');
  assert.equal(getResidentChat().typing, false);
  assert.equal(getResidentChat().logs.r73.at(-1)?.content, 'Sounds good!');
  closeResident();
});
