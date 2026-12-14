// 开局剧本（出身）：比例、抽签、每种剧本开局时手里有什么。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOMES, STARTS } from './data';
import { ORIGINS, ORIGIN_ORDER, ORIGIN_TOTAL, drawOrigin, learnOf, originHomeNote, originIntro, originOdds, originOf, type OriginId } from './origins';
import { advance, createCharacter, dayOf, gainSkill, get, resetGame, set } from './store';

const realRandom = Math.random;
/** 抽签时让 Math.random 返回 r，建一个角色 */
function born(r: number, start = 'baishizhou', fixed = false) {
  resetGame(); Math.random = () => r; try { createCharacter({ name: 'Xiao Chen', look: 0, traits: [], dream: 'house', start }, fixed); } finally { Math.random = realRandom; }
  return get();
}
/** 一个一定抽中这种出身的数：它那一段的正中间 */
function mid(id: OriginId) { let acc = 0; for (const k of ORIGIN_ORDER) { if (k === id) return (acc + ORIGINS[k].weight / 2) / ORIGIN_TOTAL; acc += ORIGINS[k].weight; } throw new Error('没有这个出身'); }

test('剧本表：比例加起来是 100，每种都能抽到；住处、债、学历都是游戏里有的', () => {
  assert.equal(ORIGIN_TOTAL, 100);
  assert.deepEqual([...ORIGIN_ORDER].sort(), Object.keys(ORIGINS).sort(), '抽签的顺序里每种剧本正好出现一次');
  for (const [id, o] of Object.entries(ORIGINS)) {
    assert.equal(o.id, id); assert.ok(o.weight > 0, id + ' 的比例要大于 0');
    assert.ok(o.name && o.icon && o.tip && o.story && o.arrive.text && o.sms[0] && o.sms[1], id + ' 的文字要写全');
    if (o.home) assert.ok(HOMES[o.home], id + ' 的住处要是游戏里有的');
    assert.ok(o.edu >= 0 && o.edu <= 2 && o.learn >= 1 && o.learn <= 1.5 && o.rentDays >= 7);
    if (o.debt) assert.ok(o.debt.amt > 0 && o.debt.amt <= 5000 && o.debt.days >= 7, id + ' 的债要还得起：不超过小额贷最大的一档，至少给一周');
    for (const v of Object.values(o.skills)) assert.ok(v > 0 && v <= 3, '开局自带的技能只是个底子');
    assert.ok(o.arrive.text.includes('{name}') && o.arrive.text.includes('{cash}'));
  }
  /* 没钱的剧本比有钱的多得多；家里很有钱的是极少数 */
  assert.ok(ORIGINS.poor.weight > ORIGINS.grad.weight && ORIGINS.grad.weight > ORIGINS.debt.weight && ORIGINS.debt.weight > ORIGINS.rich.weight && ORIGINS.rich.weight > ORIGINS.wealthy.weight);
  assert.ok(ORIGINS.rich.weight + ORIGINS.wealthy.weight <= 15 && ORIGINS.wealthy.weight <= 3);
  /* 读过大学的大约十个里三个（2020 年人口普查：多伦多每 10 万人里 28,849 人大专及以上） */
  assert.ok(Math.abs(ORIGINS.grad.weight - 28.849) < 1.5);
});

test('抽签：0 到 1 的数落在谁的那一段就是谁；边上的数和坏掉的数也有结果', () => {
  for (const id of ORIGIN_ORDER) assert.equal(drawOrigin(mid(id)), id);
  assert.equal(drawOrigin(0), 'rich'); assert.equal(drawOrigin(0.05), 'rich'); assert.equal(drawOrigin(0.9), 'poor'); assert.equal(drawOrigin(0.999999), 'poor');
  for (const bad of [1, 2, -1, NaN, Infinity, -Infinity]) assert.ok(ORIGINS[drawOrigin(bad)], String(bad));
  assert.equal(drawOrigin(-1), 'rich'); assert.equal(drawOrigin(NaN), 'poor'); assert.equal(drawOrigin(1), 'poor');
  /* 抽很多次，每种出来的次数和写的比例对得上（用固定的随机数，结果每次一样） */
  let seed = 20261126; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
  const n = 40000, got: Record<string, number> = {}; for (let i = 0; i < n; i++) { const id = drawOrigin(rnd()); got[id] = (got[id] || 0) + 1; }
  for (const id of ORIGIN_ORDER) assert.ok(Math.abs((got[id] || 0) / n - ORIGINS[id].weight / 100) < 0.012, `${id}: 抽到 ${(((got[id] || 0) / n) * 100).toFixed(1)}%，应该是 ${ORIGINS[id].weight}%`);
  const odds = originOdds(); assert.equal(odds.reduce((a, o) => a + o.pct, 0), 100); assert.equal(odds[0].id, 'poor'); assert.equal(odds[odds.length - 1].id, 'wealthy');
});

test('白手起家：钱和住处跟着落脚点，没有债；学东西快 25%', () => {
  for (const start of Object.keys(STARTS)) {
    const s = born(mid('poor'), start);
    assert.equal(s.origin, 'poor'); assert.equal(s.money, STARTS[start].cash); assert.equal(s.home, STARTS[start].home); assert.equal(s.rent, HOMES[s.home].rent);
    assert.equal(s.debt, null); assert.equal(s.edu, 0); assert.equal(s.rentDay, dayOf(s.mins) + 7); assert.deepEqual(s.skills, { fit: 0, talk: 0, code: 0, cook: 0, biz: 0 });
  }
  assert.equal(learnOf('poor'), 1.25);
});

test('应届毕业生：多 $4,000、大专学历、带一点编程和口才的底子', () => {
  const s = born(mid('grad'), 'qinghu');
  assert.equal(s.origin, 'grad'); assert.equal(s.money, STARTS.qinghu.cash + 4000); assert.equal(s.home, 'qinghu'); assert.equal(s.edu, 1);
  assert.equal(s.skills.code, 1.5); assert.equal(s.skills.talk, 1); assert.equal(s.skills.fit, 0); assert.equal(s.debt, null);
  assert.ok(s.sms.some((m) => m.from === 'Mom'));
});

test('背债出国：一开局就背着一笔 14 天后扣的小额贷，银行的短信也到了；到期有钱就还清，没钱就滚到下一期', () => {
  const s = born(mid('debt'), 'bunk'), day0 = dayOf(s.mins);
  assert.equal(s.origin, 'debt'); assert.equal(s.money, 1800); assert.equal(s.home, 'bunk');
  assert.deepEqual(s.debt, { amt: 3000, due: day0 + 14 });
  assert.ok(s.sms.some((m) => m.from === 'Bay Street Bank' && m.text.includes('3000')), '要有还款提醒');
  assert.ok(s.sms.some((m) => m.from === 'Dad'));
  assert.equal(learnOf('debt'), 1.3);
  /* 到期那天账上钱够：自动扣掉，债清了 */
  set({ money: 5000, bank: 0, hunger: 100, energy: 100, fun: 100, social: 100, hygiene: 100, bladder: 100, rentDay: day0 + 99 });
  advance(15 * 1440);
  assert.equal(get().debt, null, '到期自动还清');
  /* 到期那天没钱：不会凭空消失，连本带息滚到下一期，而且有上限 */
  born(mid('debt'), 'bunk'); set({ money: 0, bank: 0, hunger: 100, energy: 100, fun: 100, social: 100, hygiene: 100, bladder: 100, rentDay: dayOf(get().mins) + 99 });
  advance(15 * 1440);
  const d = get().debt; assert.ok(d && d.amt > 3000 && d.amt <= 12000, '滚到下一期，金额变大但有顶');
});

test('家里有点底 / 家里有矿：钱多、住处是家里安排的；有矿的头四周不用交租', () => {
  const a = born(mid('rich'), 'bunk');
  assert.equal(a.origin, 'rich'); assert.equal(a.money, 16000); assert.equal(a.home, 'shangsha'); assert.equal(a.rent, HOMES.shangsha.rent); assert.equal(a.rentDay, dayOf(a.mins) + 7);
  const b = born(mid('wealthy'), 'bunk');
  assert.equal(b.origin, 'wealthy'); assert.equal(b.money, 60000); assert.equal(b.home, 'bay'); assert.equal(b.rent, HOMES.bay.rent); assert.equal(b.rentDay, dayOf(b.mins) + 28);
  assert.equal(learnOf('rich'), 1); assert.equal(learnOf('wealthy'), 1);
});

test('不抽签（试玩用）：固定是白手起家，随机数是多少都一样', () => {
  for (const r of [0, 0.05, 0.11, 0.3, 0.45, 0.9]) { const s = born(r, 'baishizhou', true); assert.equal(s.origin, 'poor'); assert.equal(s.money, STARTS.baishizhou.cash); assert.equal(s.debt, null); }
});

test('学东西的快慢跟着出身；认不出来的出身（老存档）按平常算', () => {
  assert.equal(learnOf(''), 1); assert.equal(learnOf('constructor'), 1); assert.equal(learnOf('不存在'), 1); assert.equal(originOf('toString'), null);
  const grow = (origin: string) => { born(mid('poor')); set({ origin, traits: [], perks: {}, skills: { fit: 0, talk: 0, code: 0, cook: 0, biz: 0 } }); gainSkill('cook', 1); return get().skills.cook; };
  const plain = grow(''), poor = grow('poor'), debt = grow('debt'), grad = grow('grad'), rich = grow('rich');
  assert.equal(rich, plain); assert.ok(grad > plain && poor > grad && debt > poor, `${plain} ${grad} ${poor} ${debt}`);
  assert.ok(Math.abs(poor / plain - 1.25) < 0.02 && Math.abs(debt / plain - 1.3) < 0.02 && Math.abs(grad / plain - 1.1) < 0.02);
});

test('开场白：头两页跟着出身走，名字、钱、债都换成真的；老存档按白手起家讲', () => {
  for (const id of ORIGIN_ORDER) {
    const pages = originIntro(id, { name: 'Xiao Chen', cash: '$1,100', debt: id === 'debt' ? { amt: 3000, days: 14 } : null });
    assert.equal(pages.length, 2); assert.ok(pages[0].title.includes(ORIGINS[id].name)); assert.ok(pages[0].text.includes(ORIGINS[id].tip));
    assert.ok(pages[1].text.includes('Xiao Chen') && pages[1].text.includes('$1,100'));
    for (const p of pages) assert.ok(!/[{}]/.test(p.text), '占位的花括号不能露出来：' + p.text);
  }
  const debt = originIntro('debt', { name: 'Xiao Chen', cash: '$1,500', debt: { amt: 3000, days: 14 } })[1].text;
  assert.ok(debt.includes('$3,000') && debt.includes('in 14 days'));
  assert.ok(originIntro('debt', { name: 'Xiao Chen', cash: '$1,500', debt: null })[1].text.includes('$3,000'), '债的数万一拿不到，按剧本里写的讲');
  assert.deepEqual(originIntro('', { name: 'Xiao Chen', cash: '$1,100' }), originIntro('poor', { name: 'Xiao Chen', cash: '$1,100' }));
  assert.equal(originHomeNote('poor'), ''); assert.equal(originHomeNote(''), ''); assert.ok(originHomeNote('wealthy').endsWith('\n\n'));
  assert.ok(originHomeNote('wealthy').includes(String(ORIGINS.wealthy.rentDays + 1)), '写在文字里的房租要和住处表里的一样');
});
