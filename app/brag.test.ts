// 喜事（brag.ts）：六种喜事认不认得出、哪些不算、每一句的原话、原话过不过得了服务器的发言检查；还有「眼下这件喜事」那个小开关（bragUi.ts）。
// 认喜事是拿真的存档、真的购买函数走的：buyHome、buyCar、buyPlot、payLoan、applyHukou、attendClass 各走一遍。
// 运行：npx tsx --test app/brag.test.ts
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { applyHukou, attendClass, advance, buyCar, buyHome, buyPlot, clock, createCharacter, exportSave, get, importSave, payLoan, resetGame, sellCar, set } from './store';
import { CARS, COURSES, HOMES } from './data';
import { CAR_NAMES } from './brands';
import { BUYABLE } from './homeGoal';
import { plotArea, plotKey, plotPrice } from './plots';
import { MAP_K } from './spread';
import { checkText } from '../server/moderation.mjs';
import { BRAG_TAG as SERVER_TAG } from '../server/showoff.mjs';
import { BRAG_ASK, BRAG_BTN, BRAG_KINDS, BRAG_SENT, BRAG_SHOW_MS, BRAG_TAG, bragDay, bragKey, bragLike, bragLine, bragOf, bragPost, bragSnap, bragStep, plotAreaOf, type Brag, type BragSave, type BragSeen } from './brag';
import { bragNow, clearBrag, setBrag } from './bragUi';

/** 每条测试从一个刚建好的普通角色开始（不抽签，固定是白手起家） */
beforeEach(() => { resetGame(); createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }, true); clearBrag(); });
const snap = (): BragSave => bragSnap(get());
/** 做一件事，返回这件事前后认出来的喜事 */
const during = (f: () => void): Brag | null => { const before = snap(); f(); return bragOf(before, snap()); };
/** 一份手写的存档样子，测试里往上盖 */
const save = (over: Partial<BragSave> = {}): BragSave => ({ created: true, mins: 5000, owns: [], car: null, plots: [], loan: 0, hukou: false, edu: 0, ...over });
/** 十个区和它们的中心（plots.ts 里算房价用的那张表，拉开之前的坐标） */
const AREAS: [string, number, number][] = [['Downtown', -95, 30], ['East York', 270, 0], ['Etobicoke', -400, -60], ['Mississauga', -620, -200], ['North York', 40, -330], ['Markham', 450, -470], ['Vaughan', -450, -650], ['Oshawa', 640, -470], ['Scarborough', 480, 130], ['Pickering', 1000, 200]];
const keyOf = (a: [string, number, number]) => plotKey(a[1] * MAP_K, a[2] * MAP_K);
/** 公开场合发动态的那一档检查（服务器 feed.post 用的就是这一句） */
const passes = (line: string) => { const c = checkText(line, { max: 280, strict: true }); assert.ok(c.ok, `"${line}」过不了发言检查：${c.ok ? '' : c.why}`); assert.equal(c.ok && c.text, line, '检查以后一个字都没被改'); };

test('话题是「喜报」：和服务器认的是同一个词，过得了 16 个字的话题检查', () => {
  assert.equal(BRAG_TAG, 'Good News'); assert.equal(BRAG_TAG, SERVER_TAG);
  const c = checkText(BRAG_TAG, { max: 16, strict: true }); assert.ok(c.ok && c.text === 'Good News');
  assert.deepEqual([...BRAG_KINDS], ['home', 'car', 'plot', 'loan', 'hukou', 'degree']);
});

test('界面上的原话：那一条的问话、四个按钮、发完的提示、道喜的按钮', () => {
  assert.equal(BRAG_ASK, '📣 Tell everyone?');
  assert.deepEqual(BRAG_BTN, { moments: 'Post on Chirp (friends)', red: 'Post on Chirp (public)', no: 'No thanks', party: '🎉 Have friends over' });
  assert.equal(BRAG_SENT, 'Posted.'); assert.equal(BRAG_SHOW_MS, 20000);
  assert.equal(bragLike(3), '👏 Congrats 3'); assert.equal(bragLike(0), '👏 Congrats'); assert.equal(bragLike(12), '👏 Congrats 12');
});

test('六句话的原话', () => {
  assert.equal(bragLine('home', 'qinghu', 23), '🏠 Day 23 in Toronto, bought "Sheppard Basement Room". On the property ladder!');
  assert.equal(bragLine('car', 'mini', 41), `🚗 Day 41 in Toronto, picked up my car: ${CARS.mini.name}.`);
  assert.equal(bragLine('car', 'suv', 41, true), `🚗 New ride: ${CARS.suv.name}.`);
  assert.equal(bragLine('plot', keyOf(AREAS[5]), 60), '🏡 Day 60 in Toronto, bought a place in Markham.');
  assert.equal(bragLine('loan', '', 80), '🎉 Mortgage paid off. Day 80 in Toronto, debt-free at last.');
  assert.equal(bragLine('hukou', '', 35), '🪪 Day 35 in Toronto, got PR status. New Torontonian reporting in.');
  assert.equal(bragLine('degree', '', 28), '🎓 Finished my night-school bachelor\'s degree. Day 28 in Toronto.');
  /* 不认识的房、车不写；读不出在哪个区的小楼只说在多伦多；天数不对的按第 1 天 */
  for (const bad of ['', 'tank', 'constructor', '__proto__']) { assert.equal(bragLine('home', bad, 3), ''); assert.equal(bragLine('car', bad, 3), ''); assert.equal(bragLine('car', bad, 3, true), ''); }
  for (const bad of ['', 'p:1', 'p::', 'p:a:b', 'x:1:2', 'p:1:2:3']) { assert.equal(plotAreaOf(bad), '', bad); assert.equal(bragLine('plot', bad, 3), '🏡 Day 3 in Toronto, bought a place in Toronto.'); }
  for (const bad of [0, -5, NaN, Infinity]) assert.equal(bragLine('hukou', '', bad), '🪪 Day 1 in Toronto, got PR status. New Torontonian reporting in.');
  assert.equal(bragLine('hukou', '', 7.9), '🪪 Day 7 in Toronto, got PR status. New Torontonian reporting in.');
});

test('第几天：和顶栏的钟一个算法', () => {
  for (const mins of [0, 500, 1439, 1440, 1441, 31 * 1440 + 7, 99999 * 1440]) assert.equal(bragDay(mins), clock(mins).day, String(mins));
  assert.equal(bragDay(0), 1); assert.equal(bragDay(1440), 2); assert.equal(bragDay(NaN), 1); assert.equal(bragDay(-999), 1);
});

test('每一句拿 5 套房、8 款车、10 个区各拼一遍：都过得了发言检查，都不超过 120 个字', () => {
  assert.deepEqual(BUYABLE, ['qinghu', 'baishizhou', 'shangsha', 'keji', 'bay']); assert.deepEqual(Object.keys(CARS), ['mini', 'suv', 'audi', 'bmw', 'lux', 'ev', 'minivan', 'pickup']); assert.equal(AREAS.length, 10);
  const lines: string[] = [];
  for (const day of [1, 23, 365, 99999]) {
    for (const id of BUYABLE) { const l = bragLine('home', id, day); assert.ok(l.includes(`"${HOMES[id].name}"`)); lines.push(l); }
    for (const id of Object.keys(CARS)) {
      const first = bragLine('car', id, day), swap = bragLine('car', id, day, true); assert.ok(first.includes(CARS[id].name) && swap.includes(CARS[id].name)); lines.push(first, swap);
      /* 车名跟着 brands.ts 的开关走：带品牌的叫法和不带品牌的叫法都要过得了 */
      for (const name of CAR_NAMES[id]) lines.push(first.split(CARS[id].name).join(name), swap.split(CARS[id].name).join(name));
    }
    for (const a of AREAS) { assert.equal(plotArea(a[1] * MAP_K, a[2] * MAP_K), a[0], a[0] + ' 的中心算出来就是这个区'); assert.equal(plotAreaOf(keyOf(a)), a[0]); const l = bragLine('plot', keyOf(a), day); assert.ok(l.endsWith(` in ${a[0]}.`)); lines.push(l); }
    lines.push(bragLine('plot', 'p:-1:-1', day), bragLine('plot', '', day), bragLine('loan', '', day), bragLine('hukou', '', day), bragLine('degree', '', day));
  }
  assert.equal(new Set(lines.filter((l) => l.includes('bought a place in'))).size, 4 * 11, '十个区加一句「在多伦多」，四个天数');
  /* 120 = what the "while you were away" card keeps of a friend's good news (showOff.ts NEWS_MAX, server/showoff.mjs): English lines run longer than the 80 the Chinese ones fit in */
  for (const l of lines) { assert.ok(l, '有一句是空的'); passes(l); assert.ok([...l].length <= 120, `"${l}」有 ${[...l].length} 个字`); assert.ok(!/\s{2,}|undefined|NaN|null/.test(l), l); assert.ok(!/[　-〿㐀-鿿＀-￯]/.test(l), 'Chinese or full-width punctuation left: ' + l); }
});

test('买房：真的 buyHome 走一遍，认得出，话里是买下的那一套', () => {
  set({ money: 20000 });
  const b = during(() => buyHome('qinghu'));
  assert.deepEqual(get().owns, ['qinghu'], '这一条要真的买成才算数'); assert.ok(get().loan > 0);
  assert.deepEqual(b, { kind: 'home', id: 'qinghu', line: '🏠 Day 1 in Toronto, bought "Sheppard Basement Room". On the property ladder!', day: 1 });
  /* 过了三十天，还清了再买第二套：天数跟着走 */
  set({ loan: 0, loanPay: 0, money: 50000, mins: 30 * 1440 + 600 });
  assert.deepEqual(during(() => buyHome('baishizhou')), { kind: 'home', id: 'baishizhou', line: '🏠 Day 31 in Toronto, bought "Parkdale Room". On the property ladder!', day: 31 });
  assert.equal(during(() => buyHome('baishizhou')), null, '手上有房贷，这一下没买成：不是喜事');
});

test('车：第一辆是「提车了」，换一辆更好的是「换车了」；换便宜的、卖车都不算', () => {
  set({ quota: true, money: 500000 });
  assert.deepEqual(during(() => buyCar('mini')), { kind: 'car', id: 'mini', line: `🚗 Day 1 in Toronto, picked up my car: ${CARS.mini.name}.`, day: 1 });
  assert.equal(get().car, 'mini');
  assert.deepEqual(during(() => buyCar('audi')), { kind: 'car', id: 'audi', line: `🚗 New ride: ${CARS.audi.name}.`, day: 1 });
  assert.equal(during(() => buyCar('suv')), null, '换了一辆便宜的'); assert.equal(get().car, 'suv');
  assert.equal(during(() => sellCar()), null, '卖车'); assert.equal(get().car, null);
  assert.deepEqual(during(() => buyCar('lux'))?.line, `🚗 Day 1 in Toronto, picked up my car: ${CARS.lux.name}.`, '卖掉以后再买，又是从没有到有');
  assert.equal(bragOf(save({ car: 'mini' }), save({ car: 'tank' })), null, '不认识的车'); assert.equal(bragOf(save(), save({ car: 'constructor' })), null);
});

test('小楼：真的 buyPlot 走一遍，话里写的是它所在的区', () => {
  const [name, u, v] = AREAS[7], x = u * MAP_K, z = v * MAP_K; set({ money: plotPrice(x, z) });
  const b = during(() => { assert.equal(buyPlot(x, z), true); });
  assert.deepEqual(b, { kind: 'plot', id: plotKey(x, z), line: `🏡 Day 1 in Toronto, bought a place in ${name}.`, day: 1 });
  assert.equal(name, 'Oshawa'); assert.equal(get().plots.length, 1);
  assert.equal(during(() => { buyPlot(x, z); }), null, '同一栋买不了第二次');
});

test('还清房贷：一次还清和每周扣完最后一期都算；没有房的不算', () => {
  set({ money: 20000 }); buyHome('qinghu'); set({ money: get().loan });
  assert.deepEqual(during(() => payLoan()), { kind: 'loan', id: '', line: '🎉 Mortgage paid off. Day 1 in Toronto, debt-free at last.', day: 1 });
  assert.equal(get().loan, 0);
  assert.equal(bragOf(save({ owns: ['qinghu'], loan: 604 }), save({ owns: ['qinghu'], loan: 0, mins: 5000 + 7 * 1440 }))?.kind, 'loan', '每周自动扣到 0');
  assert.equal(bragOf(save({ owns: ['qinghu'], loan: 24150 }), save({ owns: ['qinghu'], loan: 23546 })), null, '只是扣了一期');
  assert.equal(bragOf(save({ loan: 500 }), save({ loan: 0 })), null, '名下没有房');
});

test('移民、本科毕业：真的 applyHukou、attendClass 走一遍', () => {
  set({ edu: 2, shebao: 12 });
  const h = during(() => applyHukou());
  assert.equal(get().hukou, true, '这一条要真的入了户才算数');
  assert.deepEqual(h, { kind: 'hukou', id: '', line: '🪪 Day 1 in Toronto, got PR status. New Torontonian reporting in.', day: 1 });
  assert.equal(during(() => applyHukou()), null, '已经是枫叶卡了');
  resetGame(); createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }, true);
  assert.equal(get().edu, 0);
  set({ study: COURSES[0].lessons - 1, money: 9999, energy: 100 });
  assert.equal(during(() => attendClass()), null, '大专毕业不算，本科才算'); assert.equal(get().edu, 1);
  set({ study: COURSES[1].lessons - 2, money: 9999, energy: 100 });
  assert.equal(during(() => attendClass()), null, '只是上了一节课'); assert.equal(get().edu, 1);
  set({ energy: 100 });
  assert.deepEqual(during(() => attendClass()), { kind: 'degree', id: '', line: '🎓 Finished my night-school bachelor\'s degree. Day 1 in Toronto.', day: 1 }); assert.equal(get().edu, 2);
});

test('不算喜事：刚读档、从没建角色到建好、从云端拉回存档、重新开始', () => {
  /* 先攒出一份什么都有的存档 */
  set({ money: 900000, quota: true, edu: 2, shebao: 12 }); buyHome('qinghu'); buyCar('bmw'); applyHukou();
  const rich = snap(), json = exportSave(); assert.deepEqual([rich.owns.length, rich.car, rich.hukou, rich.edu], [1, 'bmw', true, 2]);
  assert.equal(bragOf(null, rich), null, '刚打开页面：没有前一刻'); assert.equal(bragOf(undefined, rich), null); assert.equal(bragOf(rich, null), null);
  resetGame(); const empty = snap(); assert.equal(empty.created, false);
  assert.equal(bragOf(rich, empty), null, 'Start over');
  assert.equal(during(() => createCharacter({ name: '新人', look: 0, traits: [], dream: 'house', start: 'baishizhou' }, false, 'rich')), null, '从没建角色到建好（哪怕抽到的出身自带学历）');
  resetGame();
  const b = during(() => { assert.equal(importSave(json), true); });
  assert.deepEqual(get().owns, ['qinghu'], '这一条要真的拉回来了才算数'); assert.equal(b, null, '从云端拉回存档：前一刻还没有角色');
  assert.equal(bragOf(save({ created: false }), save({ owns: ['qinghu'], car: 'mini', hukou: true, edu: 2 })), null);
});

test('不算喜事：一下多出两套、名下的东西少了、时间倒着走——都是换了一份存档', () => {
  assert.equal(bragOf(save(), save({ owns: ['qinghu', 'baishizhou'] })), null, '一次多两套');
  assert.equal(bragOf(save(), save({ owns: ['qinghu', 'baishizhou'], car: 'lux', hukou: true, edu: 2 })), null, '换了存档以后别的变化也一概不认');
  assert.equal(bragOf(save({ owns: ['qinghu'] }), save({ owns: ['baishizhou'] })), null, '少了一套又多了一套');
  assert.equal(bragOf(save({ owns: ['qinghu'] }), save({ owns: [], car: 'mini' })), null, '名下的房少了');
  assert.equal(bragOf(save(), save({ plots: [{ key: 'p:1:2' }, { key: 'p:3:4' }] })), null, '一次多两栋小楼');
  assert.equal(bragOf(save({ plots: [{ key: 'p:1:2' }] }), save({ plots: [], hukou: true })), null, '小楼少了');
  assert.equal(bragOf(save({ mins: 9000 }), save({ mins: 8999, owns: ['qinghu'] })), null, '时间倒着走了');
  assert.equal(bragOf(save({ mins: 9000 }), save({ mins: NaN, owns: ['qinghu'] })), null);
  assert.equal(bragOf(save(), save({ owns: ['castle'] })), null, '不认识的房');
  assert.equal(bragOf(save(), save()), null, '什么都没变'); assert.equal(bragOf(save(), save({ mins: 99999 })), null, '只是时间过去了');
  assert.equal(during(() => { set({ money: 123456, bank: 99 }); advance(600); }), null, '只是钱和时间变了');
  /* 同一下认出两件：按 BRAG_KINDS 的顺序，先说房 */
  assert.equal(bragOf(save(), save({ owns: ['qinghu'], car: 'mini', hukou: true }))?.kind, 'home');
  assert.equal(bragOf(save(), save({ car: 'mini', hukou: true, edu: 2 }))?.kind, 'car');
  assert.equal(bragOf(save({ car: 'bmw' }), save({ car: 'mini', hukou: true }))?.kind, 'hukou', '换了便宜的车不算，同一下的移民照认');
});

test('发出去的就是一条带「喜报」话题的普通动态：正文是那一句话，别的什么都不带', () => {
  const b: Brag = { kind: 'home', id: 'qinghu', line: bragLine('home', 'qinghu', 23), day: 23 };
  assert.deepEqual(bragPost(b, 'moments'), { t: 'feed.post', app: 'moments', text: '🏠 Day 23 in Toronto, bought "Sheppard Basement Room". On the property ladder!', tag: 'Good News' });
  assert.deepEqual(bragPost(b, 'red'), { t: 'feed.post', app: 'red', text: b.line, tag: 'Good News' });
  assert.deepEqual(Object.keys(bragPost(b, 'red')).sort(), ['app', 'tag', 'text', 't'].sort(), '不带图、不带钱数、不带枫信号');
});

test('盯存档的一步：头一回只记不比；记号没变不重比；每件喜事记号都会变', () => {
  let seen = null as BragSeen | null; /* 写成 as：直接写 = null 的话，类型检查会一直把它当成 null（它是在下面的小函数里改的），读 seen!.snap 时报错 */
  const step = (): Brag | null => { const r = bragStep(seen, get()); seen = r.seen; return r.brag; };
  set({ money: 900000, quota: true, edu: 1, shebao: 12, study: COURSES[1].lessons - 1, energy: 100 });
  assert.equal(step(), null, '头一回：刚读出来的存档不是喜事');
  const first = seen; advance(300); set({ money: 800000 }); assert.equal(step(), null); assert.equal(seen, first, '钱和时间变了，记号没变：还是原来那一份，不重抄');
  const k0 = bragKey(get());
  buyHome('qinghu'); assert.notEqual(bragKey(get()), k0); assert.equal(step()?.kind, 'home'); assert.equal(step(), null, '同一件事不说第二遍');
  buyCar('mini'); assert.equal(step()?.kind, 'car'); buyCar('suv'); assert.equal(step()?.line, `🚗 New ride: ${CARS.suv.name}.`);
  set({ money: get().loan }); payLoan(); assert.equal(step()?.kind, 'loan');
  const [, u, v] = AREAS[9]; set({ money: 600000 }); buyPlot(u * MAP_K, v * MAP_K); assert.equal(step()?.line, `🏡 Day ${clock(get().mins).day} in Toronto, bought a place in Pickering.`);
  attendClass(); assert.equal(get().edu, 2); assert.equal(step()?.kind, 'degree');
  applyHukou(); assert.equal(get().hukou, true); assert.equal(step()?.kind, 'hukou');
  sellCar(); assert.equal(step(), null, '卖车：记号变了，可不是喜事'); assert.equal(seen!.snap.car, null, '样子照样记下，下回再买车才认得出是「从没有到有」');
  resetGame(); assert.equal(step(), null); createCharacter({ name: '再来', look: 0, traits: [], dream: 'house', start: 'baishizhou' }, true); assert.equal(step(), null, '重新开始再建角色');
});

test('bragSnap 抄的是一份：原来的数组后来被改了，抄下来的不跟着变', () => {
  const owns = ['qinghu'], plots = [{ key: 'p:1:2', paid: 80000 }], s = bragSnap({ created: true, mins: 7, owns, car: 'mini', plots, loan: 5, hukou: false, edu: 1 });
  owns.push('bay'); plots[0].key = 'p:9:9'; plots.push({ key: 'p:3:4', paid: 1 });
  assert.deepEqual(s, { created: true, mins: 7, owns: ['qinghu'], car: 'mini', plots: [{ key: 'p:1:2' }], loan: 5, hukou: false, edu: 1 });
  assert.deepEqual(Object.keys(bragSnap(get())).sort(), ['car', 'created', 'edu', 'hukou', 'loan', 'mins', 'owns', 'plots'], '只抄认喜事要看的八样，钱、名字、枫信号都不在里面');
});

test('「眼下这件喜事」的小开关（bragUi.ts）：放进去读得到，只留最新的一件，收起以后是空的', () => {
  assert.equal(bragNow(), null);
  const a: Brag = { kind: 'home', id: 'qinghu', line: bragLine('home', 'qinghu', 3), day: 3 }, b: Brag = { kind: 'car', id: 'mini', line: bragLine('car', 'mini', 4), day: 4 };
  setBrag(a); assert.equal(bragNow(), a); assert.deepEqual(Object.keys(bragNow()!).sort(), ['day', 'id', 'kind', 'line']);
  setBrag(b); assert.equal(bragNow(), b, '后来的盖掉先来的');
  clearBrag(); assert.equal(bragNow(), null); clearBrag(); assert.equal(bragNow(), null, '空的时候再收一次也没事');
});
