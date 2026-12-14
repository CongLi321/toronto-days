// 分享卡的内容（shareCard.ts）：卡上的字只从存档和游戏自己的表里来；没做到的事出不来卡；
// 出游戏的字里没有网址、号码、在线人数、排名、别人的名字、车的品牌；备卡不改存档（发图不给任何东西）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAR_NAMES, REAL_BRANDS } from './brands';
import { DISTRICTS, DREAMS, HOMES, JOBS, type DistrictId } from './data';
import { CATCHES, FISH_SPOT, sizeText } from './fishing';
import { moments } from './meView';
import { socialTargets, composerUrl } from './socialLinks';
import { ORIGINS, ORIGIN_ORDER, originOdds } from './origins';
import { SHARE_FOOT, SHARE_NOBODY, cardOf, frameOk, shareEnv, shareLeak, shareName, type ShareCard, type ShareKind, type ShareWho } from './shareCard';
import { ACHIEVEMENTS, get, resetGame, worthOf, type State } from './store';

resetGame();
/** 一份刚建好角色的存档。卡是照传进去的这份备的，所以不用往游戏里写 */
const base: State = { ...get(), created: true, name: 'Ah Ming' };
const mk = (p: Partial<State> = {}): State => ({ ...base, ...p });
const none: ShareWho = { friends: 0, partner: false, married: false };
const ALL_ACH = ACHIEVEMENTS.map((a) => a.id);
/** 一份什么都有的存档：游戏里第 212 天，两套房、一辆车、一只猫、一家公司，成就全拿了，梦想也达成了 */
const full = (p: Partial<State> = {}): State => mk({
  origin: 'wealthy', mins: 211 * 1440 + 600, job: 'dev', xp: 300, edu: 2, owns: ['qinghu', 'shangsha'], home: 'shangsha', loan: 0, car: 'bmw',
  pet: { kind: 'cat', name: 'Coal', fed: 0, played: 0, love: 60 }, hukou: true, permit: true, co: { name: 'Ah Ming Tech', staff: 5 },
  dream: 'house', dreamDone: true, dreamsDone: ['house', 'cozy'], ach: ALL_ACH, stamps: ['a', 'b', 'c'], money: 123456, bank: 7654321, ...p,
});
/** 一张卡上所有会出游戏的字 */
const textOf = (c: ShareCard): string[] => [c.tag, c.title, c.sub, c.caption, c.file, ...c.lines, ...c.cells.flat()];
const BAD_FILE = /[\\/:*?"<>|\s]/;

test('出身签：五种出身都出卡，机会的数就是抽签表里的数，五个加起来是 100；没抽过签的出不来', () => {
  const odds = originOdds(), skins: Record<string, number> = { poor: 3, grad: 0, debt: 4, rich: 2, wealthy: 1 }; let sum = 0;
  for (const id of ORIGIN_ORDER) {
    const o = ORIGINS[id], pct = odds.find((v) => v.id === id)!.pct, c = cardOf('origin', mk({ origin: id, home: 'baishizhou', dream: 'coder' }), none)!;
    assert.ok(c, id); sum += pct;
    assert.equal(c.kind, 'origin'); assert.equal(c.tag, 'My backstory'); assert.equal(c.title, `${o.icon} ${o.name}`);
    assert.equal(c.sub, `Chance of drawing this: ${pct}%`);
    assert.deepEqual(c.lines, [o.tip]);
    assert.deepEqual(c.cells, [['Living in', 'Parkdale Room'], ['Goals', 'Join Big Tech']]);
    assert.equal(c.caption, `My backstory in Toronto Days is "${o.name}". I had a ${pct}% chance of drawing it. What’s yours?`);
    assert.equal(c.skin, skins[id], id + ' 的底色');
    for (const t of textOf(c)) assert.ok(!/probab|odds|first time|first try|all players|whole server/i.test(t), '只说每次抽中的机会，不说别的：' + t);
  }
  assert.equal(sum, 100);
  const w = cardOf('origin', mk({ origin: 'wealthy', home: 'bay', dream: 'house' }), none)!;
  assert.equal(w.title, '🎵 Generational Wealth'); assert.equal(w.sub, `Chance of drawing this: ${ORIGINS.wealthy.weight}%`); assert.deepEqual(w.cells, [['Living in', 'Lakefront One-Bedroom'], ['Goals', 'Get on the Property Ladder']]);
  assert.equal(w.file, 'Toronto-Days-My-backstory-Generational-Wealth');
  for (const bad of ['', '__proto__', 'toString', 'constructor', '不存在']) assert.equal(cardOf('origin', mk({ origin: bad }), none), null, '认不出的出身：' + bad);
});

test('放下过签的人：卡上不写机会，也不说这支签是抽到的（存档里的出身已经是白手起家，再写机会就是编的）', () => {
  const c = cardOf('origin', mk({ origin: 'poor', home: 'bunk', dream: 'cozy' }), { ...none, down: true })!;
  assert.equal(c.tag, 'My backstory'); assert.equal(c.title, '🌙 Working-Class Roots'); assert.equal(c.skin, 3);
  assert.equal(c.sub, 'Skipped the draw, chose my own start');
  assert.equal(c.caption, 'I chose the "Working-Class Roots" backstory for my life in Toronto Days.');
  assert.deepEqual(c.lines, [ORIGINS.poor.tip]);
  assert.deepEqual(c.cells, [['Living in', 'Finch Bunk Bed'], ['Goals', 'Make the Rental a Home']]);
  for (const t of textOf(c)) assert.ok(!/chance|probab|odds|My origin draw|What would you draw|This draw/i.test(t), t);
  assert.ok(!/\d+%/.test(c.sub + c.caption), '副标题和文案里没有百分比');
  /* 没放下的白手起家照常写机会 */
  assert.equal(cardOf('origin', mk({ origin: 'poor' }), { ...none, down: false })!.sub, `Chance of drawing this: ${originOdds().find((v) => v.id === 'poor')!.pct}%`);
  /* 标着“放下”、存档里却不是白手起家（对不上）：按存档里真的那支签写，不写“按白手起家从零开始”这句假话 */
  assert.deepEqual(cardOf('origin', mk({ origin: 'rich' }), { ...none, down: true }), cardOf('origin', mk({ origin: 'rich' }), none));
});

test('成就卡：拿到的个个出卡，卡上是成就表里的原话，不写奖金；没拿到的、表里没有的出不来', () => {
  const s = full(), total = ACHIEVEMENTS.length;
  for (const id of ['home', 'landlord', 'debtfree', 'car']) assert.ok(ALL_ACH.includes(id), '成就表里要有 ' + id);
  for (const a of ACHIEVEMENTS) {
    const c = cardOf('ach', s, { ...none, id: a.id })!; assert.ok(c, a.id + ' 拿到了就该出卡');
    assert.equal(c.kind, 'ach'); assert.equal(c.tag, 'Achievement card'); assert.equal(c.title, `${a.icon} ${a.name}`); assert.equal(c.sub, a.desc); assert.equal(c.skin, 2); assert.deepEqual(c.lines, []);
    assert.equal(c.caption, `Earned the "${a.name}" achievement in Toronto Days: ${a.desc.replace(/\.+$/, '')}.`); assert.ok(!c.caption.endsWith('..'), c.caption);
    const fourth = ['home', 'landlord', 'debtfree'].includes(a.id) ? ['Home', 'Bought "Spadina One-Bedroom"'] : a.id === 'car' ? ['Wheels', CAR_NAMES.bmw[1]] : ['Living in', 'Spadina One-Bedroom'];
    assert.deepEqual(c.cells, [['In game', 'Day 212'], ['Achievements', `${total} / ${total}`], ['Work', JOBS.dev.name], fourth], a.id);
  }
  assert.equal(cardOf('ach', s, { ...none, id: 'home' })!.caption, 'Earned the "Homeowner" achievement in Toronto Days: Buy a home in Toronto.');
  /* 只拿了一个：那一个出卡，别的不出；“已拿”只数成就表里现在还有的 */
  const few = full({ ach: ['gold', '早就没有了的旧编号'] });
  assert.deepEqual(cardOf('ach', few, { ...none, id: 'gold' })!.cells[1], ['Achievements', `1 / ${total}`]);
  for (const a of ACHIEVEMENTS) if (a.id !== 'gold') assert.equal(cardOf('ach', few, { ...none, id: a.id }), null, a.id + ' 没拿到，不能出卡');
  /* 表里没有的编号，就算存档里写着也不认 */
  for (const bad of ['__proto__', 'toString', 'constructor', '', '早就没有了的旧编号']) assert.equal(cardOf('ach', full({ ach: [...ALL_ACH, bad] }), { ...none, id: bad }), null, bad);
  assert.equal(cardOf('ach', s, none), null, '没说是哪个成就'); assert.equal(cardOf('ach', s, { ...none, id: 42 as unknown as string }), null);
  /* 房子、车后来没有了：第四格退回“住在”，不写一套不存在的房、一辆不存在的车 */
  assert.deepEqual(cardOf('ach', full({ owns: [] }), { ...none, id: 'home' })!.cells[3], ['Living in', 'Spadina One-Bedroom']);
  assert.deepEqual(cardOf('ach', full({ car: null }), { ...none, id: 'car' })!.cells[3], ['Living in', 'Spadina One-Bedroom']);
  assert.deepEqual(cardOf('ach', full({ job: null }), { ...none, id: 'gold' })!.cells[2], ['Work', 'Between jobs']);
});

/** 各种存档、各种入口备出来的一大批卡 */
function everyCard(): ShareCard[] {
  const out: ShareCard[] = [], push = (c: ShareCard | null) => { if (c) out.push(c); }, who: ShareWho = { friends: 7, partner: true, married: true };
  for (const car of [null, ...Object.keys(CAR_NAMES)]) {
    const s = full({ car });
    for (const a of ACHIEVEMENTS) push(cardOf('ach', s, { ...who, id: a.id }));
    push(cardOf('dream', s, who)); push(cardOf('life', s, who)); push(cardOf('life', s, { ...who, married: false })); push(cardOf('life', mk({ car, co: { name: 'Ah Ming Tech', staff: 1 } }), who));
  }
  for (const origin of ORIGIN_ORDER) { push(cardOf('origin', full({ origin }), who)); push(cardOf('origin', full({ origin }), { ...who, down: true })); }
  for (const dream of Object.keys(DREAMS)) push(cardOf('dream', full({ dream }), who));
  for (const mode of ['map', 'street', 'room'] as const) for (const district of Object.keys(DISTRICTS) as DistrictId[]) for (const home of Object.keys(HOMES)) push(cardOf('photo', full({ mode, district, home }), who));
  push(cardOf('photo', full({ mode: 'room' }), { ...who, visiting: true }));
  push(cardOf('fish', full(), { ...who, fish: { name: 'Palm Fish', size: '23 cm', spot: 'Lake Ontario South Bridge' } }));
  push(cardOf('life', mk(), none)); push(cardOf('photo', mk(), none)); push(cardOf('origin', mk({ origin: 'poor' }), none));
  return out;
}

test('出游戏的字：没有网址、连续 8 位数字、枫信号、迁移码、在线、排名、“来多伦多第”，也没有玩家自己起的名字', () => {
  const cards = everyCard(), kinds = new Set(cards.map((c) => c.kind));
  assert.ok(cards.length > 500); for (const k of ['origin', 'ach', 'dream', 'life', 'photo', 'fish'] as ShareKind[]) assert.ok(kinds.has(k), '少了一种卡：' + k);
  const banned: [RegExp, string][] = [[/http/i, '网址'], [/www\./i, '网址'], [/\d{8}/, '连续 8 位数字'], [/MapleChat ID/i, 'MapleChat ID'], [/transfer code/i, 'transfer code'], [/\d\s+(\w+\s+)?online\b/i, 'how many are online'], [/\brank/i, 'ranking'], [/Day \d+ in Toronto/i, 'Day N in Toronto'], [/Ah Ming|阿明/, '玩家起的名字']];
  for (const c of cards) {
    for (const t of textOf(c)) { for (const [re, what] of banned) assert.ok(!re.test(t), `${c.kind} 卡上有${what}:${t}`); assert.ok(!shareLeak(t), t); assert.ok(!/undefined|null|NaN|\[object/.test(t), '漏了没填上的字：' + t); }
    assert.ok(c.tag && c.title && c.caption && c.file, c.kind + ' 的标签、大字、文案、文件名都要有');
    assert.ok(c.caption.includes('Toronto Days'), '文案里要有游戏的名字：' + c.caption); assert.ok((c.caption.endsWith('.') || c.caption.endsWith('?')) && !c.caption.endsWith('..'), c.caption);
    for (const t of textOf(c)) assert.ok(!/[㐀-鿿＀-￯　-〿]/.test(t), 'Chinese or full-width punctuation left on a card: ' + t);
    assert.ok(c.cells.length <= 6 && c.lines.length <= 7, c.kind + ' 的格子最多 6 个、字最多 7 行');
    for (const [k, v] of c.cells) assert.ok(k && v, c.kind + ' 的格子不能有空的');
    assert.ok(Number.isInteger(c.skin) && c.skin >= 0 && c.skin <= 4, '底色只有五套');
  }
  for (const [re, what] of banned) assert.ok(!re.test(SHARE_FOOT), '页脚里有' + what);
  assert.equal(SHARE_FOOT, 'Life in a game: game money, numbers from my own save.');
  for (const t of ['Add my MapleChat ID', 'see HTTPS://a.b', 'www.a.cn', 'number 12345678', '3 people online now', '12 online', 'Online: 3', 'Ranked first', 'City ranking', 'Day 3 in Toronto', 'My transfer code']) assert.ok(shareLeak(t), t);
  /* “Online” on its own is not a head count: there is a job called Online Customer Service, and its holders still get their cards */
  for (const t of ['Net worth $8,008,377', 'Day 1234567 in the game', JOBS.cs.name, 'Frank', 'My Toronto milestones']) assert.ok(!shareLeak(t), t);
  assert.ok(cardOf('dream', full({ job: 'cs' }), none), 'a job with Online in its name does not block the card');
});

test('车：卡上只有不带品牌的叫法', () => {
  for (const id of Object.keys(CAR_NAMES)) {
    /* 2026-11-28 起车名都是编的（Maple Compact…），real 和 plain 一样，没有品牌可拆；哪天又加回带品牌的叫法（「品牌 · 车型」），照样得拆得出来、上不了卡 */
    const [real, plain] = CAR_NAMES[id], branded = real !== plain, brand = branded ? real.split(' · ')[0] : '';
    if (branded) assert.ok(brand && brand !== real && !plain.includes(brand), id + ' 的品牌名要拆得出来');
    const who: ShareWho = { friends: 2, partner: true, married: false }, s = mk({ car: id, ach: ['car'], dream: 'cozy', dreamDone: true });
    /* 游戏里（大事记的原文）是跟着 REAL_BRANDS 走的：开着的时候原文里有品牌，这里要换掉 */
    if (REAL_BRANDS && branded) assert.ok(moments(s, { friends: 0, partner: '', married: false, company: false }).some((m) => m.text.includes(brand)));
    const cards = [cardOf('ach', s, { ...who, id: 'car' })!, cardOf('life', s, who)!, cardOf('dream', s, who)!, cardOf('photo', s, who)!, cardOf('life', full({ car: id }), who)!];
    for (const c of cards) { assert.ok(c); if (branded) for (const t of textOf(c)) assert.ok(!t.includes(brand), `${c.kind} 卡上有品牌名：${t}`); }
    assert.deepEqual(cards[0].cells[3], ['Wheels', plain]);
    assert.ok(cards[1].lines.includes('🚗 New wheels: ' + plain), cards[1].lines.join(' / '));
  }
});

test('大事记：第一行是“游戏里第 N 天”，最多 7 行；对象只写有了对象 / 领了证，不带名字', () => {
  const fresh = cardOf('life', mk({ mins: 500 }), none)!;
  assert.deepEqual(fresh, { kind: 'life', tag: 'Milestones', title: 'My Toronto milestones', sub: '', cells: [], lines: ['🧳 Day 1 in the game'], caption: 'My Toronto days in Toronto Days · Day 1 in the game.', skin: 0, file: 'Toronto-Days-Milestones-Day-1' });
  /* 对象那一条排在原来的位置（公司后面、朋友前面），整条换成不带名字的写法 */
  const s = mk({ mins: 9 * 1440 + 30, job: 'tea', co: { name: 'Ah Ming Tech', staff: 0 } });
  assert.deepEqual(cardOf('life', s, { friends: 3, partner: true, married: false })!.lines, ['🧳 Day 10 in the game', `💼 Working as ${JOBS.tea.name}`, '🏪 Started my own company', '💕 Found a partner in Toronto', '🤝 Made 3 friends']);
  assert.deepEqual(cardOf('life', s, { friends: 3, partner: true, married: true })!.lines, ['🧳 Day 10 in the game', `💼 Working as ${JOBS.tea.name}`, '🏪 Started my own company', '💍 Got married in Toronto', '🤝 Made 3 friends']);
  /* 就算有人把对象的名字当成“有没有对象”传了进来，名字也上不了卡 */
  const named = cardOf('life', s, { friends: 3, partner: 'Xiao Panpan' as unknown as boolean, married: false })!;
  assert.ok(named.lines.includes('💕 Found a partner in Toronto')); for (const t of textOf(named)) assert.ok(!t.includes('Xiao Pan') && !t.includes('Got together') && !t.includes('Married ') && !t.includes(''), t);
  /* 没有对象：不写；光说领了证、没有对象的也不写 */
  for (const who of [{ friends: 3, partner: false, married: false }, { friends: 3, partner: false, married: true }]) for (const t of cardOf('life', s, who)!.lines) assert.ok(!/partner|married|together/i.test(t), t);
  assert.deepEqual(cardOf('life', s, { friends: 0, partner: false, married: false })!.lines, ['🧳 Day 10 in the game', `💼 Working as ${JOBS.tea.name}`, '🏪 Started my own company']);
  assert.deepEqual(cardOf('life', s, { friends: 1, partner: false, married: false })!.lines.slice(-1), ['🤝 Made 1 friend']);
  /* 事多的存档：头一行加上大事记里靠前的 6 条，一共 7 行 */
  const big = cardOf('life', full(), { friends: 7, partner: true, married: true })!;
  assert.deepEqual(big.lines, ['🧳 Day 212 in the game', `💼 Working as ${JOBS.dev.name}`, '🎓 Finished a bachelor\'s degree at night school', `🏡 Bought "${HOMES.qinghu.name}"`, `🏡 Bought "${HOMES.shangsha.name}"`, '🎈 Paid off the mortgage', `🚗 New wheels: ${CAR_NAMES.bmw[1]}`]);
  assert.equal(big.caption, 'My Toronto days in Toronto Days · Day 212 in the game.');
});

test('梦想达成：没达成出不来；达成了是六格，身家就是游戏算的那个数', () => {
  assert.equal(cardOf('dream', full({ dreamDone: false }), none), null);
  const s = full(), c = cardOf('dream', s, none)!;
  assert.deepEqual(c, {
    kind: 'dream', tag: 'Dream achieved', title: 'Made it: Get on the Property Ladder', sub: '', lines: [],
    cells: [['In game', 'Day 212'], ['Net worth', '$' + worthOf(s).toLocaleString('en-US')], ['Work', JOBS.dev.name], ['Living in', HOMES.shangsha.name], ['Achievements', `${ACHIEVEMENTS.length} earned`], ['Check-ins', '3 stamps']],
    caption: 'Day 212 in the game: I achieved "Get on the Property Ladder" in Toronto Days.', skin: 1, file: 'Toronto-Days-Dream-achieved-Get-on-the-Property-Ladder',
  });
  assert.match(c.cells[1][1], /^\$\d{1,3}(,\d{3})+$/); assert.ok(worthOf(s) > 7000000);
  for (const id of Object.keys(DREAMS)) assert.equal(cardOf('dream', full({ dream: id }), none)!.title, 'Made it: ' + DREAMS[id].name);
  assert.deepEqual(cardOf('dream', full({ job: null, stamps: [], ach: [] }), none)!.cells.slice(2), [['Work', 'Between jobs'], ['Living in', HOMES.shangsha.name], ['Achievements', '0 earned'], ['Check-ins', '0 stamps']]);
  for (const bad of ['__proto__', 'toString', '不存在']) assert.equal(cardOf('dream', full({ dream: bad }), none), null, bad);
});

test('留影：在屋里写住处，在街上写片区，看地图和串门时只写多伦多', () => {
  const at = (p: Partial<State>, who: ShareWho = none) => cardOf('photo', mk({ mins: 4 * 1440 + 100, home: 'bay', district: 'hqb', ...p }), who)!;
  assert.deepEqual(at({ mode: 'room' }), { kind: 'photo', tag: 'Toronto snapshot', title: 'Lakefront One-Bedroom', sub: 'Day 5 in the game', cells: [], lines: [], caption: 'Lakefront One-Bedroom in Toronto Days · Day 5 in the game.', skin: 4, file: 'Toronto-Days-Snapshot-Lakefront-One-Bedroom-Day-5' });
  assert.equal(at({ mode: 'street' }).title, 'Pacific Mall'); assert.equal(at({ mode: 'street' }).caption, 'Pacific Mall in Toronto Days · Day 5 in the game.');
  assert.equal(at({ mode: 'map' }).title, 'Toronto'); assert.equal(at({ mode: 'map' }).caption, 'Toronto in Toronto Days · Day 5 in the game.');
  /* 串门时人在别人的屋里：不写自己住处的名字，更不写朋友的 */
  assert.equal(at({ mode: 'room' }, { ...none, visiting: true }).title, 'Toronto');
  for (const id of Object.keys(DISTRICTS) as DistrictId[]) assert.equal(at({ mode: 'street', district: id }).title, DISTRICTS[id].name);
});

test('渔获：三句字给全了才出卡，每句 1 到 12 个字', () => {
  const ok = { name: 'Palm Fish', size: '23 cm', spot: 'Lake Ontario South Bridge' };
  assert.deepEqual(cardOf('fish', mk(), { ...none, fish: ok }), { kind: 'fish', tag: 'Catch', title: '🎣 Palm Fish', sub: '23 cm · Lake Ontario South Bridge', cells: [], lines: [], caption: 'Caught at Lake Ontario South Bridge in Toronto Days: Palm Fish (23 cm).', skin: 3, file: 'Toronto-Days-Catch-Palm-Fish' });
  assert.equal(cardOf('fish', mk(), none), null, '不给渔获');
  /* English runs longer than Chinese: each of the three is 1 to 32 characters */
  assert.ok(cardOf('fish', mk(), { ...none, fish: { ...ok, name: 'x'.repeat(32) } }), '32 个字可以');
  assert.equal(cardOf('fish', mk(), { ...none, fish: { ...ok, name: 'x'.repeat(33) } }), null, '33 个字不行');
  /* the words the fishing game really hands over all make a card: every fish, the real spot, the real size text */
  for (const c of CATCHES) assert.ok(cardOf('fish', mk(), { ...none, fish: { name: c.name, size: sizeText(123.4), spot: FISH_SPOT } }), c.name);
  for (const k of ['name', 'size', 'spot'] as const) {
    for (const bad of ['', '   ', 'x'.repeat(33), '大\n鱼', 7, null, undefined, ['鱼']]) assert.equal(cardOf('fish', mk(), { ...none, fish: { ...ok, [k]: bad as unknown as string } }), null, `${k} = ${JSON.stringify(bad)}`);
    for (const leak of ['12345678', 'www.a.cn', '3 online']) assert.equal(cardOf('fish', mk(), { ...none, fish: { ...ok, [k]: leak } }), null, `${k} = ${leak}`);
  }
});

test('文件名：没有 \\ / : * ? " < > | 和空白，也不会是空的', () => {
  for (const c of everyCard()) { assert.ok(c.file.length >= 5 && c.file.length <= 64 && !BAD_FILE.test(c.file), c.file); assert.ok(c.file.startsWith('Toronto-Days-'), c.file); assert.ok(!/--|-$|\.$/.test(c.file), c.file); }
  assert.equal(cardOf('ach', full(), { ...none, id: 'landlord' })!.file, 'Toronto-Days-Achievements-Landlord-Landlady');
  assert.equal(cardOf('photo', full({ mode: 'street', district: 'hk' }), none)!.file, 'Toronto-Days-Snapshot-Buffalo,-USA-Day-212');
  assert.equal(cardOf('photo', full({ mode: 'street', district: 'cbd' }), none)!.file, 'Toronto-Days-Snapshot-Financial-District-Day-212');
  const odd = cardOf('fish', mk(), { ...none, fish: { name: 'a/b:c*d?', size: '<1> | 2', spot: '南\\桥"钓台"' } })!;
  assert.ok(odd && !BAD_FILE.test(odd.file), odd.file); assert.equal(odd.file, 'Toronto-Days-Catch-a-b-c-d');
});

test('画面能不能进分享图：街上有别的玩家不行，串门不行；进了楼、看地图、在路上可以', () => {
  const v = { mode: 'street', inside: false, riding: false, peers: 0, visiting: false };
  assert.equal(frameOk(v), true, '街上只有自己');
  assert.equal(frameOk({ ...v, peers: 1 }), false, '街上有别的玩家'); assert.equal(frameOk({ ...v, peers: 12 }), false);
  assert.equal(frameOk({ ...v, peers: 3, inside: true }), true, '进了楼'); assert.equal(frameOk({ ...v, peers: 3, riding: true }), true, 'on the way');
  assert.equal(frameOk({ ...v, peers: 3, mode: 'map' }), true, '看地图（peers 是上一条街留下的，不算）'); assert.equal(frameOk({ ...v, peers: 3, mode: 'room' }), true, '在自己屋里');
  assert.equal(frameOk({ ...v, mode: 'room', visiting: true }), false, '串门'); assert.equal(frameOk({ ...v, mode: 'map', visiting: true }), false); assert.equal(frameOk({ ...v, peers: 2, inside: true, visiting: true }), false);
});

test('认 App：先认微信再认 QQ，别的都算普通浏览器', () => {
  const wxAndroid = 'Mozilla/5.0 (Linux; Android 12; M2102J2SC Build/SKQ1.211006.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/86.0.4240.99 MQQBrowser/6.2 TBS/045913 Mobile Safari/537.36 MMWEBID/1234 MicroMessenger/8.0.20.2100(0x28001435) Process/tools WeChat/arm64 Weixin NetType/WIFI Language/zh_CN ABI/arm64';
  const wxIos = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.47(0x18002f2b) NetType/WIFI Language/zh_CN';
  const qqAndroid = 'Mozilla/5.0 (Linux; Android 12; M2102J2SC Build/SKQ1.211006.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/89.0.4389.72 MQQBrowser/6.2 TBS/046247 Mobile Safari/537.36 V1_AND_SQ_8.9.28_3700_YYB_D QQ/8.9.28.10155 NetType/WIFI WebP/0.3.0 Pixel/1080';
  const qqIos = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 QQ/8.9.80.635 V1_IPH_SQ_8.9.80_1_APP_A Pixel/1170 NetType/WIFI';
  const qqBrowser = 'Mozilla/5.0 (Linux; U; Android 12; zh-cn; M2102J2SC Build/SKQ1.211006.001) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/89.0.4389.116 MQQBrowser/13.6 Mobile Safari/537.36';
  const chrome = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
  assert.ok(wxAndroid.includes('MQQBrowser') && wxAndroid.includes('MicroMessenger'));
  assert.equal(shareEnv(wxAndroid), 'wechat'); assert.equal(shareEnv(wxIos), 'wechat');
  assert.equal(shareEnv(qqAndroid), 'qq'); assert.equal(shareEnv(qqIos), 'qq');
  assert.equal(shareEnv(qqBrowser), 'other', 'QQ 浏览器不是 QQ：它能正常下载'); assert.equal(shareEnv(chrome), 'other'); assert.equal(shareEnv(''), 'other');
});

test('图上的名字：只用服务器认过的，最多 12 个字；没有就是“一位多漂”', () => {
  assert.equal(SHARE_NOBODY, 'A newcomer');
  assert.equal(shareName(undefined), 'A newcomer'); assert.equal(shareName(), 'A newcomer'); assert.equal(shareName(''), 'A newcomer'); assert.equal(shareName('   '), 'A newcomer');
  assert.equal(shareName(null as unknown as string), 'A newcomer'); assert.equal(shareName(1234 as unknown as string), 'A newcomer');
  assert.equal(shareName('Ah Ming'), 'Ah Ming'); assert.equal(shareName(' Ah Ming '), 'Ah Ming'); assert.equal(shareName('多漂1234'), '多漂1234');
  assert.equal(shareName('一二三四五六七八九十甲乙'), '一二三四五六七八九十甲乙'); assert.equal(shareName('一二三四五六七八九十甲乙丙丁'), '一二三四五六七八九十甲乙');
  assert.equal(Array.from(shareName('🙂'.repeat(20))).length, 12, '表情也按一个字算，不会切出半个');
  /* 名字本身像一串号码、像网址的，不印到图上 */
  assert.equal(shareName('13800138000'), 'A newcomer'); assert.equal(shareName('www.a.cn'), 'A newcomer'); assert.equal(shareName('http://a.b'), 'A newcomer');
});

test('Toronto sharing destinations preserve the entire room link and caption', () => {
  assert.deepEqual(socialTargets.map(t => t.name), ['X','TikTok','Instagram','LinkedIn','Facebook']);
  const link = 'https://app.torontodays.com/?game=c4&room=KM7T2Q';
  const caption = 'Play & meet at #Toronto Days';
  const x = new URL(composerUrl('x', caption, link));
  assert.equal(x.origin + x.pathname, 'https://x.com/intent/tweet');
  assert.equal(x.searchParams.get('text'), caption);
  assert.equal(x.searchParams.get('url'), link);
  assert.equal(new URL(composerUrl('facebook', caption, link)).searchParams.get('u'), link);
  assert.equal(new URL(composerUrl('linkedin', caption, link)).searchParams.get('url'), link);
  assert.equal(composerUrl('tiktok', caption, link), 'https://www.tiktok.com/tiktokstudio/upload');
  assert.equal(composerUrl('instagram', caption, link), 'https://www.instagram.com/');
});

test('备卡不改存档：发图不给钱、不给东西、不算任务', () => {
  const s = full({ mode: 'street', district: 'hqb' }), who: ShareWho = { friends: 7, partner: true, married: true, id: 'home', fish: { name: 'Xiao Yu', size: '半斤', spot: '钓台' } };
  const mine = JSON.stringify(s), store = JSON.stringify(get());
  for (const k of ['origin', 'ach', 'dream', 'life', 'photo', 'fish'] as ShareKind[]) assert.ok(cardOf(k, s, who), k);
  assert.equal(cardOf('别的' as unknown as ShareKind, s, who), null, '不认识的卡');
  assert.equal(JSON.stringify(s), mine, '传进来的存档一个字段都没动'); assert.equal(JSON.stringify(get()), store, '游戏里的存档也没动：钱、任务、成就都没变');
});
