// 签上第一关（originBeats.ts）：哪天发哪条短信、只发一次；每一关过和不过；一下跳过很多天不补判；背债那一关和自动扣款的先后；不碰钱。原话钉在这里。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOMES, JOBS } from './data';
import { ORIGINS, ORIGIN_ORDER } from './origins';
import { BEATS, BEAT_DONE, BEAT_TOAST, OB_GONE, OB_PASS, OB_SMS, goalLine, goalOf, goalTail, originBeat, runOriginBeat, type BeatState } from './originBeats';

const DAY = 1440;
const mk = (p: Partial<BeatState> = {}): BeatState => ({ created: true, origin: 'poor', ob: 0, owed: 0, job: null, debt: null, mins: 0, ...p });
type Day = Partial<BeatState> & { worth?: number };
type Line = { day: number; from: string; text: string };

/** 和 store.ts 一样从第 1 天起一天一天换日（第 0 天在建角色之前就换过了）。每天先按 f 摆好存档再看一次；同一天再看一遍必须什么都不做 */
function walk(origin: string, last: number, f: (day: number) => Day = () => ({}), days?: number[]) {
  let ob = 0; const log: Line[] = [], toasts: number[] = [];
  for (const day of days ?? Array.from({ length: last }, (_, k) => k + 1)) {
    const { worth = 0, ...p } = f(day), s = () => mk({ origin, ob, mins: day * DAY + 300, ...p });
    const out = originBeat(s(), day, worth); if (!out) continue;
    ob = out.ob; for (const [from, text] of out.sms) log.push({ day, from, text }); if (out.toast) toasts.push(day);
    assert.equal(originBeat(s(), day, worth), null, `${origin} 第 ${day} 天看第二遍：不再发、不再判`);
  }
  return { ob, log, toasts };
}
/** 这一关在第几天记成了到期（一天一天看，没到期回 -1） */
const goneDay = (origin: string, f: (day: number) => Day) => { for (let d = 1; d <= 60; d++) if (walk(origin, d, f).ob & OB_GONE) return d; return -1; };
const plain = Object.keys(JOBS).find((k) => !JOBS[k].edu)!, college = Object.keys(JOBS).find((k) => JOBS[k].edu === 1)!, bachelor = Object.keys(JOBS).find((k) => JOBS[k].edu === 2)!;
const DEBT = () => ({ amt: ORIGINS.debt.debt!.amt, due: ORIGINS.debt.debt!.days });

test('没建角色、出身认不出来（老存档）、天数不对：什么都不回，个人页也不接话', () => {
  for (let day = 0; day <= 40; day++) for (const worth of [0, 1e6]) {
    assert.equal(originBeat(mk({ created: false, origin: 'wealthy' }), day, worth), null, '没建角色');
    for (const origin of ['', 'toString', '__proto__', 'constructor', '不存在', 'POOR']) assert.equal(originBeat(mk({ origin }), day, worth), null, origin);
  }
  for (const day of [-1, 1.5, NaN, Infinity]) assert.equal(originBeat(mk(), day, 0), null, String(day));
  for (const s of [mk({ created: false }), mk({ origin: '' }), mk({ origin: 'toString' })]) { assert.equal(goalLine(s), ''); assert.equal(goalTail(s), ''); }
  assert.equal(goalOf(''), ''); assert.equal(goalOf('toString'), '');
});

test('第二条短信：每种签在对的那一天、发对的那一句，只发一次', () => {
  /* 都按过不了关来过 40 天，只剩第二条短信 */
  assert.deepEqual(walk('poor', 40, () => ({ owed: 300 })).log, [{ day: 1, from: 'Mina', text: 'Settled in? The café near your place has a help-wanted sign in the window.' }]);
  assert.deepEqual(walk('grad', 40, () => ({ job: plain })).log, [{ day: 1, from: 'Co-op advisor', text: 'The campus job board is still open to grads. Put your placement supervisor down as a reference.' }]);
  assert.deepEqual(walk('debt', 40, (d) => ({ debt: d <= 14 ? DEBT() : null })).log, [{ day: 7, from: 'Bay Street Bank', text: '[Bay Street Bank] Your small loan of $3000.00 will be withdrawn automatically in 7 days. Please keep enough in your account.' }]);
  assert.deepEqual(walk('rich', 40, () => ({ worth: 5000 })).log, [{ day: 6, from: 'Cousin Jo', text: 'The Spadina rent is due tomorrow. I left the details on the fridge.' }]);
  assert.deepEqual(walk('wealthy', 40, () => ({ worth: 30000 })).log, [{ day: 21, from: 'Aunt Rae', text: 'One week left on the prepaid rent. Check your budget before the next payment.' }]);
  /* 发的日子是从出身表里算出来的：第一次交租的前一天、免租期还剩一周、离扣款还有一周 */
  assert.deepEqual(ORIGIN_ORDER.map((id) => BEATS[id].smsDay), [6, 21, 1, 7, 1]);
  assert.equal(BEATS.rich.smsDay, ORIGINS.rich.rentDays - 1); assert.equal(BEATS.wealthy.smsDay, ORIGINS.wealthy.rentDays - 7); assert.equal(BEATS.debt.smsDay, ORIGINS.debt.debt!.days - 7);
  /* 那一天看到的就记上了：同一天、以后哪天都不会再发 */
  const once = originBeat(mk({ origin: 'rich' }), 6, 0)!; assert.equal(once.ob, OB_SMS); assert.equal(originBeat(mk({ origin: 'rich', ob: once.ob }), 6, 0), null);
});

test('背债出国的第二条短信：债还在才发，钱数和还剩几天都取存档里的', () => {
  assert.deepEqual(originBeat(mk({ origin: 'debt', debt: { amt: 3300, due: 12 } }), 7, 0)!.sms, [['Bay Street Bank', '[Bay Street Bank] Your small loan of $3300.00 will be withdrawn automatically in 5 days. Please keep enough in your account.']], '玩家提前还过、又借了一笔：说的就是手上这一笔');
  assert.equal(originBeat(mk({ origin: 'debt', debt: null, ob: OB_PASS }), 7, 0), null, '已经自己还清了：不发');
  for (const debt of [{ amt: 0, due: 14 }, { amt: 3000, due: 7 }, { amt: 3000, due: 3 }]) assert.equal(originBeat(mk({ origin: 'debt', debt }), 7, 0), null, '没钱可扣、或者扣款日已经到了：不发 ' + JSON.stringify(debt));
  /* 第 7 天之前就还清了：那天不发提醒，过境的话照样回 */
  assert.deepEqual(walk('debt', 30, (d) => ({ debt: d < 3 ? DEBT() : null })).log, [{ day: 3, from: 'Dad', text: 'I hear you paid that money back yourself. Well done.' }]);
});

test('白手起家：第一次交租的第二天（第 8 天）不欠房东就过；欠着就到期', () => {
  assert.equal(BEATS.poor.from, ORIGINS.poor.rentDays + 1); assert.equal(BEATS.poor.to, 8);
  const ok = walk('poor', 40, (d) => ({ owed: d < 8 ? 500 : 0 }));
  assert.deepEqual(ok.log, [{ day: 1, from: 'Mina', text: 'Settled in? The café near your place has a help-wanted sign in the window.' }, { day: 8, from: 'Mina', text: 'First rent paid! Next coffee is on me.' }], '第 7 天还欠着、第 8 天交上了：只看第 8 天');
  assert.deepEqual(ok.toasts, [8]); assert.equal(ok.ob, OB_SMS | OB_PASS);
  const no = walk('poor', 40, (d) => ({ owed: d === 8 ? 1 : 0 }));
  assert.deepEqual(no.log.map((l) => l.day), [1], '没过：什么都不说'); assert.deepEqual(no.toasts, []); assert.equal(no.ob, OB_SMS | OB_GONE);
  assert.equal(goneDay('poor', () => ({ owed: 200 })), 8);
});

test('应届毕业生：半个月内（第 0 到 15 天）找到要大专学历的工作就过；没学历要求的不算', () => {
  for (const job of [college, bachelor]) {
    const ok = walk('grad', 40, (d) => ({ job: d >= 5 ? job : d >= 2 ? plain : null }));
    assert.deepEqual(ok.log, [{ day: 1, from: 'Co-op advisor', text: 'The campus job board is still open to grads. Put your placement supervisor down as a reference.' }, { day: 5, from: 'Mom', text: 'You landed it! Call after your first day and tell me about the team.' }], job); assert.deepEqual(ok.toasts, [5]);
  }
  assert.deepEqual(walk('grad', 40, () => ({ job: college })).log.map((l) => l.from), ['Co-op advisor', 'Mom'], '第 1 天就有工作：提醒和过境同一天来，提醒在前');
  assert.ok(walk('grad', 15, (d) => ({ job: d === 15 ? college : null })).ob & OB_PASS, '第 15 天找到也算');
  const no = walk('grad', 40, (d) => ({ job: d >= 16 ? college : plain }));
  assert.deepEqual(no.log.map((l) => l.from), ['Co-op advisor'], '第 16 天才找到：过期了，不算'); assert.equal(no.ob, OB_SMS | OB_GONE);
  assert.equal(goneDay('grad', () => ({ job: plain })), 15); assert.equal(goneDay('grad', () => ({ job: '不存在' })), 15);
});

test('背债出国：扣款日（第 14 天）之前自己还清就过；拖到自动扣款不算', () => {
  const ok = walk('debt', 40, (d) => ({ debt: d < 10 ? DEBT() : null }));
  assert.deepEqual(ok.log, [{ day: 7, from: 'Bay Street Bank', text: '[Bay Street Bank] Your small loan of $3000.00 will be withdrawn automatically in 7 days. Please keep enough in your account.' }, { day: 10, from: 'Dad', text: 'I hear you paid that money back yourself. Well done.' }]);
  assert.deepEqual(ok.toasts, [10]);
  assert.ok(walk('debt', 14, (d) => ({ debt: d < 14 ? DEBT() : null })).ob & OB_PASS, '第 13 天当天还上：第 14 天早上（扣款之前）看到，算自己还的');
  assert.equal(goneDay('debt', () => ({ debt: DEBT() })), 14);
});

test('背债出国：第 14 天自动扣款以后，债没了也不算自己还的（换日时先看这一关、再扣款）', () => {
  /* 照 store.ts 的 rollDay 摆：先看签上第一关，再到期自动扣款。玩家一直没还，钱够扣 */
  let debt: BeatState['debt'] = DEBT(), ob = 0; const said: string[] = [];
  for (let day = 1; day <= 30; day++) {
    const out = originBeat(mk({ origin: 'debt', debt, ob, mins: day * DAY }), day, 0);
    if (out) { ob = out.ob; said.push(...out.sms.map(([f]) => f)); assert.equal(out.toast, ''); }
    if (debt && day >= debt.due) debt = null; /* 自动扣款 */
  }
  assert.equal(ob, OB_SMS | OB_GONE); assert.deepEqual(said, ['Bay Street Bank'], '家里不会回「你自己还上了」');
  /* 一下跳过了第 14 天，回来时债已经被扣掉了：也只是到期 */
  assert.deepEqual(originBeat(mk({ origin: 'debt', debt: null }), 15, 0), { ob: OB_GONE, sms: [], toast: '' });
  /* 为什么这一句在 store.ts 里必须放在自动扣款之前：反过来的话，第 14 天先扣掉再看，就会被当成自己还的 */
  assert.ok(originBeat(mk({ origin: 'debt', debt: null }), 14, 0)!.ob & OB_PASS);
});

test('家里有点底：第一个房租日的第二天，不欠钱而且身家还有 $8,000 才过', () => {
  assert.equal(BEATS.rich.from, ORIGINS.rich.rentDays + 1); assert.equal(BEATS.rich.to, 8);
  const ok = walk('rich', 40, (d) => ({ worth: d === 8 ? 8000 : 0 }));
  assert.deepEqual(ok.log, [{ day: 6, from: 'Cousin Jo', text: 'The Spadina rent is due tomorrow. I left the details on the fridge.' }, { day: 8, from: 'Cousin Jo', text: 'Sounds like you have the sublet sorted. How is the plant doing?' }]);
  assert.deepEqual(ok.toasts, [8]);
  assert.equal(walk('rich', 40, (d) => ({ worth: d === 8 ? 7999 : 1e6 })).ob, OB_SMS | OB_GONE, '差一块钱');
  assert.equal(walk('rich', 40, () => ({ owed: 1, worth: 20000 })).ob, OB_SMS | OB_GONE, '欠着房租，钱再多也不算');
  assert.equal(goneDay('rich', () => ({ worth: 100 })), 8);
});

test('家里有矿：免租的四周过完那天（第 28 天），身家比来时多出一周房租才过', () => {
  assert.equal(BEATS.wealthy.to, ORIGINS.wealthy.rentDays); assert.equal(ORIGINS.wealthy.cash! + HOMES[ORIGINS.wealthy.home!].rent, 66000);
  const ok = walk('wealthy', 40, (d) => ({ worth: d === 28 ? 36000 : 0 }));
  assert.deepEqual(ok.log, [{ day: 21, from: 'Aunt Rae', text: 'One week left on the prepaid rent. Check your budget before the next payment.' }, { day: 28, from: 'Aunt Rae', text: 'A whole month already! Pick a record for me next time I visit.' }]);
  assert.deepEqual(ok.toasts, [28]);
  assert.equal(walk('wealthy', 40, (d) => ({ worth: d === 28 ? 35999 : 1e6 })).ob, OB_SMS | OB_GONE, '第 27 天、第 29 天再有钱也只看第 28 天');
  assert.equal(goneDay('wealthy', () => ({ worth: 0 })), 28);
});

test('一次跳过很多天：不补判成过境，也不补发错过的那条短信', () => {
  const skip = { ob: OB_GONE, sms: [], toast: '' };
  assert.deepEqual(originBeat(mk({ origin: 'poor' }), 12, 0), skip);
  assert.deepEqual(originBeat(mk({ origin: 'rich' }), 9, 1e5), skip);
  assert.deepEqual(originBeat(mk({ origin: 'wealthy' }), 40, 1e7), skip);
  assert.deepEqual(originBeat(mk({ origin: 'grad', job: college }), 16, 0), skip);
  assert.deepEqual(originBeat(mk({ origin: 'debt', debt: null }), 99, 0), skip);
  /* 从第 5 天一下到第 22 天：第 21 天那条提醒错过了就不发；第 28 天照常看 */
  const w = walk('wealthy', 0, () => ({ worth: 50000 }), [5, 22, 28]);
  assert.deepEqual(w.log.map((l) => l.day), [28]); assert.equal(w.ob, OB_PASS);
  /* 正好跳到发短信的那一天：照发（那就是它的日子） */
  assert.deepEqual(walk('wealthy', 0, () => ({ worth: 0 }), [3, 21]).log.map((l) => l.day), [21]);
});

test('任何情况都不碰钱：只回 ob、短信、提示；不改传进来的存档；写回存档的只有 ob', () => {
  const freeze = (s: BeatState) => { if (s.debt) Object.freeze(s.debt); return Object.freeze(s); };
  let n = 0;
  for (const origin of ORIGIN_ORDER) for (let day = 0; day <= 40; day++) for (const ob of [0, 1, 2, 3, 4, 5]) for (const worth of [-500, 0, 8000, 36000, 1e7]) {
    for (const p of [{}, { owed: 300 }, { job: college }, { debt: DEBT() }]) {
      const s = freeze(mk({ origin, ob, mins: day * DAY, ...p })), before = JSON.stringify(s);
      const out = originBeat(s, day, worth); assert.equal(JSON.stringify(s), before);
      if (!out) continue; n++;
      assert.deepEqual(Object.keys(out).sort(), ['ob', 'sms', 'toast']);
      assert.ok(Number.isInteger(out.ob) && out.ob >= 0 && out.ob <= 7 && (out.ob & ob) === ob, '记过的位不会被抹掉');
      assert.ok(!((out.ob & OB_PASS) && (out.ob & OB_GONE)), '不会又过境又到期');
      const calls: string[] = [];
      runOriginBeat(s, day, worth, { set: (x) => { assert.deepEqual(Object.keys(x), ['ob']); calls.push('set'); }, addSms: (f, t) => { assert.ok(typeof f === 'string' && typeof t === 'string'); calls.push('sms'); }, toast: () => calls.push('toast'), later: (f) => f() });
      assert.deepEqual(calls, ['set', ...out.sms.map(() => 'sms'), ...(out.toast ? ['toast'] : [])], '先记 ob，再发短信，最后弹提示');
    }
  }
  assert.ok(n > 300, String(n));
});

test('过境的提示等这一轮结算做完再弹：不会被同一次换日里后面的提示（比如交房租）盖掉', async () => {
  let shown = '';
  runOriginBeat(mk({ origin: 'wealthy', mins: 28 * DAY }), 28, 40000, { set: () => {}, addSms: () => {}, toast: (t) => { shown = t; } });
  assert.equal(shown, '', '还没弹');
  shown = '交了房租 $6,000'; /* store.ts 的 advance 在换日以后接着交房租 */
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(shown, BEAT_TOAST); assert.equal(BEAT_TOAST, 'First test of your draw passed: on your feet');
  /* 没过境：没有提示要弹 */
  let calls = 0; runOriginBeat(mk({ origin: 'wealthy' }), 28, 0, { set: () => {}, addSms: () => {}, toast: () => { calls++; } });
  await new Promise((r) => setTimeout(r, 0)); assert.equal(calls, 0);
});

test('个人页「我是谁」那一行：没到期写目标，过了关写「立住了」，到期没过就消失', () => {
  const at = (origin: string, day: number, ob = 0) => mk({ origin, ob, mins: day * DAY + 600 });
  assert.equal(goalLine(at('poor', 3)), 'First milestone · Get through your first rent day without owing the landlord a cent');
  assert.equal(goalLine(at('poor', 3, OB_SMS)), 'First milestone · Get through your first rent day without owing the landlord a cent');
  assert.equal(goalLine(at('poor', 9, OB_SMS | OB_PASS)), BEAT_DONE); assert.equal(BEAT_DONE, 'On your feet');
  assert.equal(goalLine(at('poor', 9, OB_SMS | OB_GONE)), '');
  assert.equal(goalLine(at('poor', 9)), '', '过了最后一天、还没换日记上：也不再写');
  assert.equal(goalLine(at('wealthy', 28)), 'First milestone · When the four rent-free weeks end, be worth one week\'s rent more than when you arrived (at least $36,000)', '最后一天当天还写着');
  assert.equal(goalLine(at('wealthy', 29)), '');
  assert.equal(goalLine(at('grad', 400, OB_PASS)), 'On your feet', '过了关一直写着');
  for (const id of ORIGIN_ORDER) assert.equal(goalLine({ ...at(id, 0), familyGrant: ORIGINS[id].cash }), goalOf(id), '个人页和签面上是同一句');
  /* 接在「🧳 白手起家」后面、句号前面（MeSheet.tsx 那一行） */
  const line = (s: BeatState) => `${ORIGINS.poor.icon} ${ORIGINS.poor.name}${goalTail(s)}.`;
  assert.equal(line(at('poor', 3)), '🌙 Working-Class Roots. First milestone · Get through your first rent day without owing the landlord a cent.');
  assert.equal(line(at('poor', 30, OB_PASS)), '🌙 Working-Class Roots, on your feet.');
  assert.equal(line(at('poor', 30, OB_GONE)), '🌙 Working-Class Roots.');
  /* 存档里坏掉的 ob 当成 0 */
  for (const ob of [-1, 1.5, NaN, -8]) { assert.equal(goalLine(at('poor', 3, ob)), goalOf('poor')); assert.equal(originBeat(at('poor', 1, ob), 1, 0)!.ob, OB_SMS, String(ob)); }
});

test('每一句都干净：没有花括号和坏掉的数，钱数是出身表和住处表里的数，没有排名、没有倒计时', () => {
  const all: string[] = [BEAT_TOAST, BEAT_DONE];
  for (const id of ORIGIN_ORDER) {
    const b = BEATS[id]; all.push(b.goal(0), goalOf(id), ...b.reply);
    for (const debt of [null, DEBT(), { amt: 3300.4, due: 9 }]) { const m = b.sms(mk({ origin: id, debt }), b.smsDay); if (m) all.push(...m); }
    assert.ok(b.from <= b.to && b.smsDay < b.to, id + '：第二条短信在期限之前');
  }
  assert.ok(all.length >= 20);
  for (const t of all) {
    assert.ok(t.length > 0 && !/[{}]/.test(t), '花括号露出来了：' + t); assert.ok(!/undefined|NaN|null|\[object/.test(t), '坏掉的数露出来了：' + t);
    assert.ok(!/whole server|all players|\brank|countdown|\d+\s*days? left|penalt|\breward|\$\s*-/i.test(t), '不排名、不倒数、不罚不奖：' + t);
    assert.ok(!/[　-〿㐀-鿿＀-￯]/.test(t), 'Chinese or full-width punctuation left: ' + t);
  }
  assert.ok(goalOf('rich').includes('$16,000')); assert.ok(goalOf('wealthy').includes('$66,000'));
});

test('new and legacy characters see and earn the housing milestone at their own threshold', () => {
  for (const [origin, day, grant, target] of [
    ['rich', 8, 16000, 16000], ['wealthy', 28, 60000, 66000],
    ['rich', 8, null, 8000], ['wealthy', 28, null, 36000],
  ] as const) {
    const state = mk({ origin, familyGrant: grant, mins: day * DAY });
    assert.ok(goalLine(state).includes('$' + target.toLocaleString('en-US')));
    assert.ok(originBeat(state, day, target)!.ob & OB_PASS);
    assert.ok(originBeat(state, day, target - 1)!.ob & OB_GONE);
  }
});
