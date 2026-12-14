// 成就卡的横幅、整张卡、卡册开没开着（achUi.ts），和横幅 / 卡上那几句原话。运行：npx tsx --test app/achUi.test.ts
// 界面（AchCard.tsx、ach.css）今晚没人在浏览器里看过，所以把它答应的事尽量钉在这里：
// 每一句玩家看得到的话、一次几张出几条横幅、什么时候先等着、称号戴得上戴不上，还有样式表里写死的层级和三种档次的颜色。
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  WALL_LINK, achNow, closeAch, closeCard, closeWall, nextLine, openCard, openWall, popHeld, prizeLine, pushCards, resetAch, revealNext, wearTitle, wornLine,
  type AchPrize,
} from './achUi';
import { achTitle } from './achTitles';
import { GUIDE } from './guide';
import { ACHIEVEMENTS, checkAchievements, createCharacter, get, resetGame, set } from './store';
import { BUYABLE } from './homeGoal';

const APP = import.meta.dirname;
const read = (name: string) => readFileSync(join(APP, name), 'utf8');
const realRandom = Math.random;
beforeEach(() => { resetAch(); resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });

/** 一张真卡给了什么。摆设的叫法在 achCards.ts（界面从那里拿），这里照规格写死：今晚送的三件，和给钓鱼的卡留的鱼缸 */
const GIFT_NAME: Record<string, string> = { plant: 'a potted plant', moneytree: 'a potted money tree', teatable: 'a coffee table', fishtank: 'a fish tank' };
const cardOf = (id: string) => { const a = ACHIEVEMENTS.find((x) => x.id === id); assert.ok(a, '成就表里没有 ' + id); return a; };
const prizeOf = (id: string): AchPrize => { const a = cardOf(id); return { reward: a.reward, title: achTitle(id), gift: a.gift ? GIFT_NAME[a.gift] : '' }; };
test('all fresh cards are revealed in order, one at a time, including large batches', () => {
  const ids = ['gold', 'home', 'wage1', 'car', 'million'];
  set({ ach: ids });
  pushCards([...ids, 'gold', 'unknown']);
  assert.deepEqual(achNow().queue, ids);
  openWall(); revealNext(); assert.equal(achNow().card, null); closeWall();
  for (const id of ids) {
    revealNext(); assert.equal(achNow().card, id);
    revealNext(); assert.equal(achNow().card, id);
    closeCard();
  }
  assert.deepEqual(achNow().queue, []);
  openCard('home'); assert.equal(achNow().card, 'home');
});

test('openCard：只有拿到了的卡打得开；卡册记得上次停在哪一类；closeAch 两样一起收', () => {
  openCard('gold'); assert.equal(achNow().card, null, '没拿到的卡打不开');
  openCard('__proto__'); openCard(12 as never); assert.equal(achNow().card, null);
  set({ ach: ['gold', 'home'] });
  openCard('gold'); assert.equal(achNow().card, 'gold'); openCard('home'); assert.equal(achNow().card, 'home');
  closeCard(); assert.equal(achNow().card, null);
  openWall(); assert.equal(achNow().wall, true); assert.equal(achNow().cat, '');
  openWall('home'); assert.equal(achNow().cat, 'home');
  closeWall(); assert.equal(achNow().wall, false);
  openWall(); assert.equal(achNow().cat, 'home', '不给类别：停在上次看的那一类');
  openWall(undefined); assert.equal(achNow().cat, 'home', '卡册里传一个查不到的类别过来，也不换');
  openCard('gold'); pushCards(['home']); closeAch();
  assert.deepEqual(achNow(), { queue: ['home'], card: null, wall: false, cat: 'home' }, '收起来不动排着队的横幅');
  resetAch(); assert.deepEqual(achNow(), { queue: [], card: null, wall: false, cat: '' });
});

test('wearTitle：没拿到的卡戴不上，存档一个字不动', () => {
  const before = get();
  assert.equal(wearTitle('homes5'), false); assert.equal(get(), before, '存档对象没换过');
  assert.equal(wearTitle('__proto__'), false); assert.equal(wearTitle('constructor'), false); assert.equal(wearTitle(12 as never), false); assert.equal(wearTitle(''), false);
  assert.equal(get(), before); assert.equal(get().tally.wear, '');
});

test('wearTitle：拿到了但没有称号的卡（第一桶金）戴不上', () => {
  set({ money: 12000 }); assert.deepEqual(checkAchievements(0), ['gold']); assert.equal(achTitle('gold'), '');
  const before = get(); assert.equal(wearTitle('gold'), false); assert.equal(get(), before); assert.equal(get().tally.wear, '');
});

test('wearTitle：拿到的「五套房」戴得上，再点一次摘下；换一张直接换；钱、卡、家具都不动', () => {
  set({ owns: [...BUYABLE] }); const got = checkAchievements(0);
  assert.ok(got.includes('homes5') && got.includes('home'), '五套房都在名下，这两张都该拿到：' + got.join(','));
  const { money, ach, owned } = get();
  assert.equal(wearTitle('homes5'), true); assert.equal(get().tally.wear, 'homes5');
  assert.equal(wearTitle('homes5'), false, '再点同一张 = 摘下'); assert.equal(get().tally.wear, '');
  assert.equal(wearTitle('home'), true); assert.equal(wearTitle('homes5'), true, '戴着别的时候点这一张：换成这一张'); assert.equal(get().tally.wear, 'homes5');
  assert.equal(get().money, money); assert.equal(get().ach, ach); assert.equal(get().owned, owned);
  assert.ok(get().tally.at.homes5, '戴称号不动“哪天拿到的”');
});

test('popHeld：上班、小游戏、街头小事、在路上、结局卡、开场白没看完、上面盖着东西的时候先等着', () => {
  const s = get(); assert.equal(s.seenIntro, false, '刚建好的角色开场白还没看');
  assert.equal(popHeld(s, false, false), true, '开场白没看完');
  const calm = { ...s, seenIntro: true };
  assert.equal(popHeld(calm, false, false), false);
  assert.equal(popHeld({ ...calm, shift: { q: 0, order: [0, 1, 2] } }, false, false), true, '正在上班');
  assert.equal(popHeld({ ...calm, ride: { end: 0, n: 0, kind: 'pick', at: null } }, false, false), true, '骑手正在跑单');
  assert.equal(popHeld({ ...calm, mini: 'stall' }, false, false), true, '摆摊的小游戏');
  assert.equal(popHeld({ ...calm, endShow: true }, false, false), true, '结局卡开着');
  assert.equal(popHeld(calm, true, false), true, 'on the way');
  assert.equal(popHeld(calm, false, true), true, '整张卡或者分享面板盖在上面');
});

test('整张卡上“奖励”那一行的原话', () => {
  const inv = ' (in your furniture inventory; set it up back at your place)';
  assert.equal(prizeLine(prizeOf('homes5')), 'Reward: Title "Toronto Landlord"');
  assert.equal(prizeLine(prizeOf('starter')), 'Reward: a potted money tree' + inv);
  assert.equal(prizeLine(prizeOf('door10')), 'Reward: a potted plant' + inv);
  assert.equal(prizeLine(prizeOf('gold')), 'Reward: $200 (received)');
  assert.equal(prizeLine(prizeOf('home')), 'Reward: $1,000 (received) + Title "Homeowner"');
  assert.equal(prizeLine({ reward: 300, title: '', gift: 'a potted plant' }), 'Reward: $300 (received) + a potted plant' + inv);
  assert.equal(prizeLine({ reward: 0, title: 'Fishing Nut', gift: 'a fish tank' }), 'Reward: Title "Fishing Nut" + a fish tank' + inv);
  assert.equal(prizeLine({ reward: 0, title: '', gift: '' }), '', '什么都没给：这一行不画');
});

test('戴上称号以后那一句：没接上“家当”之前不说别人看得到', () => {
  assert.equal(wornLine('Toronto Landlord', false), 'Now wearing it. Your profile shows "Toronto Landlord".');
  assert.equal(wornLine('Toronto Landlord', true), 'Now wearing it. Your profile, and your page when others visit, shows "Toronto Landlord".');
  assert.ok(!/others|everyone|people/i.test(wornLine('Working Stiff', false)));
});

test('最下面“下一张”那一行的原话', () => {
  assert.equal(nextLine({ icon: '🔩', name: 'Thirty Shifts', now: 1, need: 30 }), 'Next: 🔩 Thirty Shifts · 1/30 ›');
  assert.equal(nextLine({ icon: '🪙', name: 'First Nest Egg', now: 3200.6, need: 10000 }), 'Next: 🪙 First Nest Egg · 3,200/10,000 ›', '大数带千分位，往下取整');
  assert.equal(nextLine({ icon: '🟢', name: 'Green Plates', now: 0, need: 1 }), 'Next: 🟢 Green Plates ›', '只有是 / 否的卡不写进度');
  assert.equal(nextLine({ icon: '🚪', name: 'Every Open Door', now: 14, need: 10 }), 'Next: 🚪 Every Open Door · 10/10 ›', '显示的“现在”不超过“要多少”');
  assert.equal(nextLine({ icon: '🚪', name: 'Every Open Door', now: -3, need: 10 }), 'Next: 🚪 Every Open Door · 0/10 ›');
  assert.equal(nextLine(null), 'You have every card in this category.');
  assert.equal(WALL_LINK, 'Open the card book ›', '只剩“下一张”从来不提的那几张时写的那一句：不催，也不说“都拿到了”');
});

test('这些话里没有不该有的词：不催分享、不比名次、不说别人看得到', () => {
  const all: string[] = [nextLine(null), WALL_LINK, nextLine({ icon: '🔩', name: 'Thirty Shifts', now: 1, need: 30 }), wornLine('Toronto Landlord', false)];
  for (const a of ACHIEVEMENTS) { all.push(prizeLine(prizeOf(a.id))); }
  /* 「全勤」那张老卡的条件里本来就有“签到”两个字，但条件不上横幅，也不在“奖励”那一行里，所以这里查得到它就是多写了 */
  for (const t of all) assert.ok(!/\bshare|forward|daily check-in|invite|\blikes?\b|log ?in|MapleChat ID|\bonline\b|\brank|more than \d|top \d+%|http|QR code|others can see/i.test(t), `"${t}」里有不该有的字眼`);
  assert.ok(all.length > ACHIEVEMENTS.length);
});

// ── 下面查界面的两个文件里写死的东西（没有浏览器可看，先把规格点了名的钉住）──

test('ach.css：横幅 45、整张卡 46；整张卡放开选中和触摸；三种档次的颜色；不用 .scrim / .card / 单独的 .ach', () => {
  assert.ok(existsSync(join(APP, 'ach.css')), 'ach.css 还没建');
  const css = read('ach.css'); assert.ok(!css.includes('\r'), 'ach.css 是 LF 文件');
  const rule = (sel: string) => { const m = css.match(new RegExp('(?:^|\\})\\s*' + sel.replace(/[.\-]/g, '\\$&') + '\\{([^}]*)\\}', 'm')); assert.ok(m, 'ach.css 里没有 ' + sel + ' 这条规则'); return m[1]; };
  assert.match(css, /rotateY\(180deg\)/); assert.match(css, /backface-visibility:hidden/);
  const scrim = rule('.ach-scrim');
  assert.match(scrim, /z-index:46\b/); assert.match(scrim, /user-select:text/); assert.match(scrim, /touch-action:auto/); assert.match(scrim, /inset:0/);
  assert.match(rule('.ach-cu'), /#b87333/); assert.match(rule('.ach-ag'), /#9aa3ad/); assert.match(rule('.ach-au'), /#e0a82e/);
  /* 选择器里的类名：都得是 ach- 开头（进了店以后 .scrim 会被挪到右上角；检查工具按 .scrim .card 找东西；phone.css 里已经有一个 .ach） */
  const plain = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const classes = new Set([...plain.matchAll(/\.(-?[_a-zA-Z][\w-]*)(?=[^{}]*\{)/g)].map((m) => m[1]));
  assert.ok(classes.size >= 10);
  for (const c of classes) assert.ok(c.startsWith('ach-') && !c.startsWith('ach-wall'), `ach.css 里的类名 .${c} 不是 ach- 开头，或者占了卡册（ach-wall）的名字`);
  assert.match(plain, /@media \(orientation:landscape\) and \(max-height:480px\)/, '矮横屏那一段');
  assert.match(plain, /@media \(orientation:portrait\)/, '竖屏那一段');
  assert.ok(!plain.includes('!important'));
});

test('AchCard.tsx：按钮和提示的原话都在；不用 toast()；类名都是 ach- 开头', () => {
  assert.ok(existsSync(join(APP, 'AchCard.tsx')), 'AchCard.tsx 还没建');
  const src = read('AchCard.tsx'); assert.ok(!src.includes('\r'), 'AchCard.tsx 是 LF 文件');
  for (const t of ['Done', 'Next card', 'Wear title', 'Wearing · Take off', 'Share card']) assert.ok(src.includes(`>${t}<`) || src.includes(`'${t}'`), `按钮「${t}」不见了`);
  assert.match(src, /openShare\('ach', \{ id \}\)/, '「存成图片」开的是这张卡的分享图');
  assert.ok(!/\btoast\(/.test(src), '卡上的反馈写在卡里：提示条的层级比卡低，看不见');
  assert.match(src, /export default function AchLayer\(/);
  assert.match(src, /<AchWall \/>/, '卡册开着时由这一层画出来');
  const names = [...src.matchAll(/className=(?:"([^"]+)"|\{'([^']+)')/g)].flatMap((m) => (m[1] || m[2]).split(/\s+/)).filter(Boolean);
  assert.ok(names.length >= 10);
  for (const c of names) assert.ok(c.startsWith('ach-'), `AchCard.tsx 里的类名 ${c} 不是 ach- 开头`);
  for (const c of names) assert.ok(!c.startsWith('ach-wall'), `类名 ${c} 是卡册那一边的`);
  for (const w of ['MapleChat ID', 'Online', 'online', 'ranking', 'Ranking', 'QR code', 'http']) assert.ok(!src.includes(w), `AchCard.tsx 里出现了「${w}"`);
});

test('多漂指南里有“成就卡是什么”这一条，说的数和成就表对得上', () => {
  const item = GUIDE.flatMap((c) => c.items).find(([q]) => q === 'What are achievement cards?');
  assert.ok(item, '指南里没有这一条');
  assert.equal(item[1], 'When life reaches certain milestones, the game records a card: finishing your first shift, visiting ten shops, buying your first home… There are over fifty, in bronze, silver and gold. Some cards come with a title you can wear; some give you an item for your home. The original thirty-four still pay a bonus; the newer ones don\'t. Tap "Achievement Cards" on the trophy wall in "My profile" to see how far you are from each one.');
  const money = ACHIEVEMENTS.filter((a) => a.reward > 0).length;
  assert.equal(money, 34, '有奖金的卡不是三十四张了，指南那一句要跟着改'); assert.ok(ACHIEVEMENTS.length > 50 && ACHIEVEMENTS.length < 60, '“五十多张”对不上了');
  assert.ok(ACHIEVEMENTS.some((a) => a.id === 'wage1') && ACHIEVEMENTS.some((a) => a.id === 'door10') && ACHIEVEMENTS.some((a) => a.id === 'home'), '指南举的三个例子都得真有这张卡');
  const cat = GUIDE.find((c) => c.items.includes(item)); assert.ok(cat); assert.equal(cat.cat, 'Body and money');
  assert.equal(cat.items[cat.items.indexOf(item) - 1][0], 'What are gold beans?', '这一条接在“金豆是什么”后面');
});
