// 出身签上的字（originCard.ts）：签面、落脚点、还要等多久、重开的确认。原话钉在这里，数要和数据里的一样。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FURN, HOMES, STARTS } from './data';
import { ORIGINS, ORIGIN_ORDER } from './origins';
import { REDRAW_MS } from '../server/originLot.mjs';
import { LOT_TEXT, cardOf, lotNote, oddsLine, restartText, startCashOf, startChoices, startingFundsLabel, waitText } from './originCard';

const T0 = 1795000000000, H = 3600e3, MIN = 60e3;
const yuan = (n: number) => '$' + n.toLocaleString('en-US');

test('签面：五种签都有名字、图标、每次抽中的机会、带来什么；认不出的签没有签面', () => {
  const pct: Record<string, number> = { poor: 47, grad: 29, debt: 12, rich: 10, wealthy: 2 };
  for (const id of ORIGIN_ORDER) {
    const o = ORIGINS[id], c = cardOf(id)!;
    assert.equal(c.id, id); assert.equal(c.name, o.name); assert.equal(c.icon, o.icon);
    assert.equal(c.title, o.name);
    assert.equal(c.odds, 'Chance on each draw: ' + pct[id] + '%'); assert.equal(pct[id], o.weight);
    assert.equal(c.brings, o.tip); assert.equal(c.gift, FURN[o.gift].name);
    assert.equal(c.home === '', o.home === null, id + '：家里安排住处的才有住处那一句');
  }
  const w = cardOf('wealthy')!;
  assert.equal(w.title, 'Generational Wealth'); assert.equal(w.odds, 'Chance on each draw: 2%');
  assert.equal(w.gift, 'Record player & vinyl'); assert.equal(startingFundsLabel(ORIGINS[w.id]), 'Starting cash $60,000');
  for (const bad of ['', 'toString', 'constructor', '__proto__', '不存在', 'POOR']) assert.equal(cardOf(bad), null, bad);
});

test('签面上的「签上第一关」：五种签各一句，原话照定稿，数和出身表、住处表对得上', () => {
  const want: Record<string, string> = {
    poor: 'First milestone · Get through your first rent day without owing the landlord a cent',
    grad: 'First milestone · Within two weeks, land a job that requires a college diploma',
    debt: 'First milestone · Pay it off yourself before the withdrawal date',
    rich: 'First milestone · Pay the rent on your first rent day and keep your net worth at or above $16,000',
    wealthy: 'First milestone · When the four rent-free weeks end, be worth one week\'s rent more than when you arrived (at least $66,000)',
  };
  for (const id of ORIGIN_ORDER) assert.equal(cardOf(id)!.goal, want[id], id);
  assert.equal(ORIGINS.rich.cash, 16000, '家里有点底要守住的就是家里给的那笔');
  assert.equal(ORIGINS.wealthy.cash! + HOMES[ORIGINS.wealthy.home!].rent, 66000, '家里有矿：来时的钱加一周房租');
});

test('家里安排的住处那一句：住处的名字、片区、房租都是 HOMES 里的数，第一次交租的日子是出身表里的数', () => {
  assert.equal(cardOf('wealthy')!.home, 'Your family arranged your housing: Lakefront One-Bedroom (Downtown · Lakefront). First four weeks: rent paid by your family. After that, $6,000 a week.');
  assert.equal(cardOf('rich')!.home, 'Your family arranged your housing: Spadina One-Bedroom (Downtown · Spadina). Weekly rent $1,500. First payment is due in 7 days.');
  for (const id of ['rich', 'wealthy'] as const) {
    const o = ORIGINS[id], h = HOMES[o.home!], line = cardOf(id)!.home;
    assert.ok(line.includes(h.name) && line.includes(` (${h.area})`), line); assert.ok(line.includes(yuan(h.rent)), '房租要和住处表里的一样：' + line);
    const money = line.match(/\$[\d,]+/g) || []; assert.deepEqual(money, [yuan(h.rent)], '这一句里只有房租这一个钱数');
  }
  assert.equal(ORIGINS.wealthy.rentDays, 28, '“头四周”说的是 28 天'); assert.ok(cardOf('rich')!.home.includes(`in ${ORIGINS.rich.rentDays} days`));
  for (const id of ['poor', 'grad', 'debt']) assert.equal(cardOf(id)!.home, '');
});

test('起步的钱：五种签乘三个落脚点，和出身表写的一样', () => {
  const want: Record<string, [number, number, number]> = { poor: [3000, 2600, 2200], grad: [7000, 6600, 6200], debt: [1800, 1400, 1000], rich: [16000, 16000, 16000], wealthy: [60000, 60000, 60000] };
  const starts = ['bunk', 'qinghu', 'baishizhou']; assert.deepEqual(Object.keys(STARTS), starts);
  for (const id of ORIGIN_ORDER) starts.forEach((st, i) => {
    assert.equal(startCashOf(id, st), want[id][i], `${id} 在 ${st}`);
    const o = ORIGINS[id]; assert.equal(startCashOf(id, st), o.cash ?? Math.max(300, STARTS[st].cash + o.cashAdd));
  });
  for (const bad of ['', 'toString', '不存在']) { assert.equal(startCashOf('grad', bad), 6200, '认不出的落脚点按帕克代尔'); assert.equal(startCashOf(bad, 'bunk'), 3000, '认不出的签按白手起家'); }
});

test('cash ranges before the draw are disjoint and show the outstanding loan separately', () => {
  assert.deepEqual(ORIGIN_ORDER.map(id => startingFundsLabel(ORIGINS[id])), [
    'Starting cash $16,000', 'Starting cash $60,000', 'Starting cash $6,200–$7,000',
    'Starting cash $1,000–$1,800 · Loan owed $3,000', 'Starting cash $2,200–$3,000',
  ]);
  const ranges = ORIGIN_ORDER.map(id => Object.keys(STARTS).map(start => startCashOf(id, start)))
    .sort((a, b) => Math.min(...a) - Math.min(...b));
  for (let i = 1; i < ranges.length; i++) assert.ok(Math.max(...ranges[i - 1]) < Math.min(...ranges[i]));
});

test('签面下面的落脚点：自己选住处的签有三个选项，现金是这支签下的真数；家里安排的没有选项', () => {
  const g = startChoices('grad'); assert.deepEqual(g.map((x) => x.id), ['bunk', 'qinghu', 'baishizhou']);
  assert.deepEqual(g[2], { id: 'baishizhou', cash: 6200, title: 'Parkdale Room · Weekly rent $800', sub: 'Old Toronto · Parkdale · Starting cash $6,200 · A newcomer\'s first stop. A rented room in an old walk-up; the radiator clanks in the middle of the night.' });
  assert.equal(startChoices('poor')[0].sub, 'North York · Finch West · Starting cash $3,000 · A bunk in a shared room, paid by the week. Somewhere to land while you get your SIN and a bank account.'); assert.equal(startChoices('poor')[0].title, 'Finch Bunk Bed · Weekly rent $200');
  for (const id of ['poor', 'grad', 'debt']) for (const c of startChoices(id)) {
    const h = HOMES[STARTS[c.id].home];
    assert.equal(c.cash, startCashOf(id, c.id)); assert.equal(c.title, `${h.name} · Weekly rent ${yuan(h.rent)}`); assert.equal(c.sub, `${h.area} · Starting cash ${yuan(c.cash)} · ${h.desc}`);
  }
  assert.deepEqual(startChoices('debt').map((x) => x.cash), [1800, 1400, 1000]);
  for (const id of ['rich', 'wealthy', '', 'toString']) assert.deepEqual(startChoices(id), [], id);
});

test('还要等多久：不到一小时说分钟，其余说小时，都往上取整；到点了就不说', () => {
  assert.equal(waitText(T0 + 59 * MIN, T0), 'Next new draw in 59 min.');
  assert.equal(waitText(T0 + H, T0), 'Next new draw in 1 h.');
  assert.equal(waitText(T0 + 23 * H + 59 * MIN, T0), 'Next new draw in 24 h.');
  assert.equal(waitText(T0 + REDRAW_MS, T0), 'Next new draw in 24 h.', '刚抽完');
  assert.equal(waitText(T0 + 17 * H, T0), 'Next new draw in 17 h.'); assert.equal(waitText(T0 + 16 * H + 20 * MIN, T0), 'Next new draw in 17 h.');
  assert.equal(waitText(T0 + 61 * MIN, T0), 'Next new draw in 2 h.', '往上取整：说 2 小时的时候，2 小时以后一定抽得了');
  assert.equal(waitText(T0 + 59 * MIN + 30e3, T0), 'Next new draw in 1 h.'); assert.equal(waitText(T0 + 1, T0), 'Next new draw in 1 min.'); assert.equal(waitText(T0 + 90e3, T0), 'Next new draw in 2 min.');
  for (const [next, now] of [[T0, T0], [T0 - 1, T0], [T0 - REDRAW_MS, T0], [NaN, T0], [T0, NaN], [0, T0]]) assert.equal(waitText(next, now), '');
  /* 说出来的时间永远不比真的短 */
  for (let ms = 1; ms <= REDRAW_MS; ms += 977531) { const m = /(\d+) (min|h)\./.exec(waitText(T0 + ms, T0))!; assert.ok(+m[1] * (m[2] === 'h' ? H : MIN) >= ms, String(ms)); }
});

test('签面上方的交代：24 小时内又来抽、这支签放下过；刚抽出来的不用交代', () => {
  const next = T0 + 17 * H;
  assert.equal(lotNote({ id: 'debt', next, down: false, fresh: false }, T0), 'You already drew in the last 24 hours, so your backstory is still "Raised in a Garage". Next new draw in 17 h.');
  assert.equal(lotNote({ id: 'debt', next, down: true, fresh: false }, T0), 'You set this draw (Raised in a Garage) aside, so your backstory is "Working-Class Roots". Next new draw in 17 h.');
  assert.equal(lotNote({ id: 'debt', next: T0 + REDRAW_MS, down: false, fresh: true }, T0), '');
  assert.equal(lotNote({ id: 'poor', next, fresh: false }, T0), 'You already drew in the last 24 hours, so your backstory is still "Working-Class Roots". Next new draw in 17 h.');
  assert.equal(lotNote({ id: 'poor', next, down: true, fresh: false }, T0), 'You already drew in the last 24 hours, so your backstory is still "Working-Class Roots". Next new draw in 17 h.', '抽到的就是白手起家：没有放下这回事');
  /* 等的时间过了却没出新签（账号在云端还有存档）：不能再说“24 小时内”，也不说还要等 */
  assert.equal(lotNote({ id: 'grad', next: T0 - H, fresh: false }, T0), 'This account has already drawn, so your backstory is still "First-Gen Graduate".');
  assert.equal(lotNote({ id: 'grad', next: T0 - H, down: true }, T0), 'You set this draw (First-Gen Graduate) aside, so your backstory is "Working-Class Roots".');
  for (const bad of ['', 'toString', '不存在']) assert.equal(lotNote({ id: bad, next, fresh: false }, T0), '');
});

test('重开的确认：写清第几天、身家多少；24 小时内还是同一支，满了或者没抽过才抽新的', () => {
  const head = 'Restart for sure? This wipes this life (Day 12, net worth $4,380): money, home, car and job all start over. Friends and chat history stay. ';
  const same = head + 'Only one origin draw every 24 hours. Restarting now still gives you "Raised in a Garage".', fresh = head + 'After a restart you\'ll get a new origin draw.';
  assert.equal(restartText(12, 4380, { id: 'debt', at: T0 }, T0 + 7 * H), same);
  assert.equal(restartText(12, 4380, { id: 'debt', at: T0, down: false }, T0 + REDRAW_MS - 1), same, '差 1 毫秒满 24 小时');
  assert.equal(restartText(12, 4380, { id: 'debt', at: T0 }, T0 + REDRAW_MS), fresh, '刚满 24 小时');
  assert.equal(restartText(12, 4380, { id: 'debt', at: T0 }, T0 - H), same, '时钟倒退按没满算，和服务器一样');
  assert.equal(restartText(12, 4380, null, T0), fresh, '没抽过'); assert.equal(restartText(12, 4380, undefined, T0), fresh);
  for (const bad of [{ id: '', at: T0 }, { id: 'toString', at: T0 }, { id: 'debt', at: NaN }]) assert.equal(restartText(12, 4380, bad, T0), fresh, '认不出的记录当成没抽过');
  /* 放下过的签：重开拿到的还是它，所以还是按白手起家，要说实话 */
  assert.equal(restartText(12, 4380, { id: 'debt', at: T0, down: true }, T0 + H), head + 'Only one origin draw every 24 hours. You set this draw (Raised in a Garage) aside, so your backstory after restarting will still be "Working-Class Roots".');
  assert.equal(restartText(12, 4380, { id: 'debt', at: T0, down: true }, T0 + REDRAW_MS), fresh);
  assert.equal(restartText(3, 1100, { id: 'poor', at: T0, down: true }, T0 + H), 'Restart for sure? This wipes this life (Day 3, net worth $1,100): money, home, car and job all start over. Friends and chat history stay. Only one origin draw every 24 hours. Restarting now still gives you "Working-Class Roots".');
  /* 本机抽的签服务器上没有记录：重开时连上了服务器，拿到的是服务器抽的那支，所以不能说“还是这一支” */
  assert.equal(restartText(12, 4380, { id: 'debt', at: T0, by: 'local' }, T0 + H), head + 'Only one origin draw every 24 hours. This draw (Raised in a Garage) was made on this device. If you\'re connected to the server when you restart, the server\'s draw counts instead.');
  assert.equal(restartText(12, 4380, { id: 'debt', at: T0, by: 'local', down: true }, T0 + H), head + 'Only one origin draw every 24 hours. This draw (Raised in a Garage) was made on this device, and you set it aside once. If you\'re connected to the server when you restart, the server\'s draw counts instead.');
  assert.equal(restartText(12, 4380, { id: 'debt', at: T0, by: 'server' }, T0 + H), same); assert.equal(restartText(12, 4380, { id: 'debt', at: T0, by: 'local' }, T0 + REDRAW_MS), fresh);
  /* 欠着钱的、数坏掉的，也写得出一句正常的话 */
  assert.ok(restartText(1, -1900, null, T0).includes('(Day 1, net worth -$1,900)')); assert.ok(restartText(2, 1234567.4, null, T0).includes('net worth $1,234,567)'));
  assert.ok(restartText(NaN, NaN, null, T0).includes('(Day 1, net worth $0)')); assert.ok(restartText(0, -0.2, null, T0).includes('(Day 1, net worth $0)'));
});

test('写死的句子和按钮：和定稿一字不差；比例那一行就是真的比例', () => {
  assert.equal(LOT_TEXT.title, 'Before Toronto');
  assert.ok(LOT_TEXT.intro.includes('Draw a backstory'));
  assert.match(LOT_TEXT.rules, /24 hours/);
  assert.ok(LOT_TEXT.rules.includes(ORIGINS.poor.name));
  assert.equal(LOT_TEXT.draw, 'Reveal my backstory');
  assert.equal(LOT_TEXT.take, 'Move in');
  assert.equal(oddsLine(), '🌙 Working-Class Roots 47% · 🎓 First-Gen Graduate 29% · 🧰 Raised in a Garage 12% · 🔑 Family in the City 10% · 🎵 Generational Wealth 2%');
  assert.equal(LOT_TEXT.downAsk, 'Once set aside, there\'s no going back for this draw\'s 24 hours: money and housing follow "Working-Class Roots", and you learn 25% faster.'); assert.equal(ORIGINS.poor.learn, 1.25);
  assert.equal(LOT_TEXT.downYes, 'Set aside'); assert.equal(LOT_TEXT.downNo, 'Think it over');
  assert.equal(LOT_TEXT.local, 'Not connected to the server, so this draw was made on this device. Other players can\'t see your origin badge.');
  assert.equal(LOT_TEXT.restartYes, 'Wipe and restart'); assert.equal(LOT_TEXT.restartNo, 'Think it over');
  assert.equal(REDRAW_MS, 24 * H, '句子里的“24 小时”是照这个数算的');
});

test('每一句都干净：没有露出来的花括号和坏掉的数，不说“全服”“前 2%”，不带枫信号那样的 8 位数字', () => {
  const all: string[] = [...Object.values(LOT_TEXT), oddsLine()];
  for (const id of [...ORIGIN_ORDER, '', 'toString']) {
    const c = cardOf(id); if (c) all.push(c.title, c.odds, c.brings, c.goal, c.home);
    for (const s of startChoices(id)) all.push(s.title, s.sub);
    for (const down of [false, true]) for (const fresh of [false, true]) for (const dt of [-H, 1, 59 * MIN, 17 * H, REDRAW_MS]) all.push(lotNote({ id, next: T0 + dt, down, fresh }, T0));
    for (const down of [false, true]) for (const by of ['server', 'local']) for (const dt of [0, REDRAW_MS - 1, REDRAW_MS]) for (const [day, worth] of [[1, 0], [12, 4380], [400, 12345678], [7, -1900]]) all.push(restartText(day, worth, { id, at: T0, down, by }, T0 + dt));
  }
  for (const dt of [1, MIN, H, REDRAW_MS]) all.push(waitText(T0 + dt, T0));
  assert.ok(all.filter(Boolean).length > 150);
  for (const t of all) {
    assert.ok(!/[{}]/.test(t), '花括号露出来了：' + t); assert.ok(!/undefined|NaN|null|\[object/.test(t), '坏掉的数露出来了：' + t);
    assert.ok(!/all players|whole server|nationwide|\brank|top\s*\d+\s*%|\d+\s*(in|out of)\s*(a |every )?\d+|\d+\s*in a hundred/i.test(t), '只能写每次抽中的机会，不能说有多少人是这支签：' + t);
    assert.ok(!/\d{8}/.test(t), '不带 8 位数字：' + t);
    assert.ok(!/top[- ]?up|purchase|limited[- ]time|boosted|better odds/i.test(t), '签不卖，也没有促销的话：' + t);
    assert.ok(!/[　-〿㐀-鿿＀-￯]/.test(t), 'Chinese or full-width punctuation left: ' + t);
    assert.ok(!/[.!?][A-Z]/.test(t), 'two sentences glued together without a space: ' + t);
  }
});
