// 手机「找地方」（phone/FindApp.tsx，规格 spec-find.md 三·4、四 FP2 第 3 条）：在 Node 里把这一页画出来，逐句查玩家看得到的字。
// 存档照 placeGo.test.ts 的 fresh()：住雪柏单间（北约克）、站在自由村街上、$2000、章都盖过、骰子固定。
// 查的是：从哪一片出发、四组的先后、每一行的名字和“去干什么”、坐车多久和“怎么去”单子默认那一档同一个数、“去”和“进去”、两种提示、上班时最上面那一句。
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { STAMPS } from './album';
import { DISTRICTS, type DistrictId } from './data';
import { FIND, FIND_GROUPS, FIND_LINES, estimate, pickAt, rowName } from './findPlaces';
import { BUYABLE } from './homeGoal';
import { enterInside, leaveInside } from './inside';
import { dropArrive } from './mapGo';
import { afterTrip, settle, whereNow } from './moveDo';
import { busyLine } from './moveRule';
import { setNet } from './net';
import FindApp, { FIND_TIP, MAP_SUB } from './phone/FindApp';
import { insideOfPlace } from './placeInside';
import { todOf } from './realClock';
import * as S from './store';
import { closeTrip } from './trip';

const realRandom = Math.random;
after(() => { Math.random = realRandom; });
/** 一个新角色：住雪柏单间，站在自由村街上，$2000，没工作、没病。上一条留下的小条、单子、屋、串门都清掉 */
function fresh(p: Partial<S.State> = {}) {
  Math.random = () => 0.9;
  S.resetGame(); S.createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'qinghu' }, true);
  leaveInside(); closeTrip(); setNet({ visit: null }); afterTrip(null, false); dropArrive();
  S.set({ home: 'qinghu', mode: 'street', district: 'tech', panel: null, stamps: Object.keys(STAMPS), money: 2000, bank: 0, energy: 80, hunger: 80, sick: null, event: { day: S.dayOf(S.get().mins), id: null }, shift: null, ride: null, mini: null, ebike: 0, car: null, job: null, permit: true });
  settle(); S.set(p);
}
const office = insideOfPlace('tech', 'office')!;
/** 正在科技大厦上班（照 moveDo.test.ts 的 atDesk） */
function atDesk() { fresh({ job: 'dev', shift: { q: 0, order: [0, 1, 2] } }); enterInside(office); settle(); }
/** 画出来的整页 */
const page = () => renderToStaticMarkup(createElement(FindApp, { back: () => {} })).replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&'); /* 英文里有撇号和引号：把 React 转义过的还原，下面逐句比原话 */
/** 某一行（data-find="编号"）那一截：从这一行开头到下一行开头 */
function rowOf(html: string, place: string): string {
  const at = html.indexOf(`data-find="${place}"`); assert.ok(at >= 0, place + ' 这一行没画出来');
  const next = html.indexOf('data-find="', at + 10); return html.slice(at, next < 0 ? html.length : next);
}
/** 一行里“坐车多久”那一句 */
const etaOf = (row: string) => /data-find-eta="">([^<]*)<\/small>/.exec(row)?.[1] ?? null;
const count = (html: string, needle: string) => html.split(needle).length - 1;
/** 和 FindApp 里同一个口径：钟点、现金、电鸡、车、邓师傅八折 */
const etaNow = (from: DistrictId, to: DistrictId) => { const s = S.get(); return estimate(from, to, todOf(s.mins) / 60, { money: s.money, ebike: s.ebike, car: s.car, taxiOff: S.nbOk('deng') }); };
/** 上班那句去掉末尾的秒数（现实的钟，两次取之间可能跨过一秒） */
const noSecs = (t: string) => t.replace(/\d+ seconds until your shift ends\.$/, '');

test('1 站在自由村街上：头、看大地图、四组按先后、每一行的名字和“去干什么”，坐车多久和单子默认那一档一样；15 个“去”，没有“进去”，没有橙条', () => {
  fresh(); const html = page();
  assert.ok(html.includes('<b>Maps</b>'), '头上的名字');
  assert.ok(html.includes(`From ${DISTRICTS.tech.name} · Where to get things done`), '头上的小字：从自由村出发');
  assert.ok(html.includes('<b>Open the city map</b>') && html.includes(MAP_SUB) && html.includes('>Open</button>'), '第一行是打开大地图');
  /* 2026-11-27 "the sixty places": the map has no shop marks any more, every marker is a place you can enter */
  assert.equal(MAP_SUB, 'Every marker on the map is a place you can enter: pills are neighbourhoods, round icons are landmarks');
  assert.ok(html.indexOf('Open the city map') < html.indexOf(`<h4>${FIND_GROUPS[0]}</h4>`), '看大地图在四组上面');
  /* 四组的先后照 FIND_GROUPS；每组里的行照 FIND 的先后 */
  const at = FIND_GROUPS.map((g) => html.indexOf(`<h4>${g}</h4>`));
  assert.ok(at.every((i) => i >= 0), '四个组名都在'); assert.deepEqual([...at].sort((a, b) => a - b), at, '四组按先后排');
  assert.deepEqual(FIND_GROUPS, ['Car · Paperwork · Banking', 'Health · Work · School', 'Travel', 'Daily life']);
  let last = -1;
  for (const g of FIND_GROUPS) for (const r of FIND.filter((x) => x.g === g)) {
    const i = html.indexOf(`data-find="${r.place}"`); assert.ok(i > last, r.place + ' 排错了位置'); last = i;
    const row = rowOf(html, r.place);
    assert.ok(row.includes(`<b>${rowName(r)}`), r.place + ' 的名字'); assert.ok(row.includes(r.does), r.place + ' 去干什么');
    assert.equal(etaOf(row), etaNow('tech', pickAt(r, 'tech')), r.place + ' 坐车多久');
    assert.ok(row.includes('>'+ (r.at.includes('tech') ? 'Enter' : 'Go') +'</button>'), r.place);
  }
  const cars = rowOf(html, 'cars');
  assert.equal(etaOf(cars), estimate('tech', 'cbd', todOf(S.get().mins) / 60, { money: 2000, ebike: 0, car: null, taxiOff: false }));
  assert.match(etaOf(cars)!, /^🚆 GO Train about \d+ min · \$\d+ · 3\.7 km$/, '默认那一档是地铁，写着分钟、车费、公里');
  assert.ok(cars.includes('Financial District · Buy new or used cars'), '4S 店在哪一片 · 去干什么');
  assert.equal(count(html, '>Go</button>'), FIND.length-1); assert.equal(FIND.length, 26); /* 2026-11-27: 10 rows (15 before the closed doors left the table) */
  assert.equal(count(html, '>Enter</button>'), 1);
  assert.ok(!html.includes('data-find-say'), '走得开的时候没有橙条');
  assert.ok(html.includes(FIND_TIP), '底下那一句');
  assert.equal(FIND_TIP, 'Tap "Go" and "How to get there" pops up: pick a way and ride over. Fare and time only count once you arrive, and you walk straight in. For places in your current district, tap "Enter" to walk right in. You can\'t leave while you\'re at work, on a delivery run or running a stall.');
  assert.ok(!html.includes('🎯') && !html.includes('🤒'), '平常没有提示');
});

test('2 站在 CBD 街上：4S 店、市政厅、夜校、服装档口四行是“进去”、写着就在这一片；别的是“去”', () => {
  fresh({ district: 'cbd' }); const html = page();
  assert.ok(html.includes('From Financial District · Where to get things done'));
  /* 2026-11-27: the clothing stalls are closed and off the table: three rows are "Enter" in the Financial District. (Choosing the nearest of two districts is no longer on this page — no row is in two; pickAt is checked in findPlaces.test.ts) */
  for (const p of ['cars', 'civic', 'school']) {
    const row = rowOf(html, p);
    assert.ok(row.includes(`data-go="${p}">${FIND_LINES.walkIn}</button>`), p + ' 是“进去”'); assert.equal(etaOf(row), FIND_LINES.here, p);
  }
  assert.equal(FIND_LINES.here, 'Right in this district, a short walk away');
  assert.ok(!html.includes('data-find="clothes"') && !html.includes('data-find="hair"'), 'closed doors have no row');
  assert.equal(count(html, '>Enter</button>'), 3); assert.equal(count(html, '>Go</button>'), FIND.length - 3);
  assert.notEqual(etaOf(rowOf(html, 'sanhe')), FIND_LINES.here, 'the job centre is not in the Financial District');
});

test('3 住士巴丹拿、在自己屋里：按家那一片（CBD）算，4S 店那行是“进去”', () => {
  fresh({ home: 'shangsha', mode: 'room' }); settle(); const html = page();
  assert.ok(html.includes('From Financial District · '), '在家就是家那一片');
  assert.ok(rowOf(html, 'cars').includes('>Enter</button>'));
});

test('4 上班中：最上面一块橙条写着 W1 那一句（拦下的原话），按钮照样画着', () => {
  atDesk(); const html = page();
  const say = /<div class="ph-offline" data-find-say="">([^<]*)<\/div>/.exec(html)?.[1];
  assert.ok(say, '上班中要有橙条');
  assert.equal(noSecs(say), noSecs(busyLine(whereNow())));
  assert.equal(noSecs(say), '💼 You\'re on shift and can\'t leave Liberty St Tech Offices until it ends. ');
  assert.ok(html.indexOf('data-find-say') < html.indexOf('Open the city map'), '橙条在最上面');
  assert.equal(count(html, 'data-go="'), FIND.length, '按钮都还在（点了只说那一句）');
});

test('5 提示：车钱够了 → 4S 店那行“🎯 梯子上的下一步”；生病 → 医院那行“🤒 正病着”；房那一档够了不提示', () => {
  /* 五套房都买了，车款也够 */
  fresh({ owns: [...BUYABLE], loan: 0, money: 20507, hukou: false, quota: false });
  let html = page();
  assert.ok(rowOf(html, 'cars').includes(`<em class="badge">${FIND_LINES.ladder}</em>`), '车款足够：4S 店那行带提示');
  assert.equal(count(html, FIND_LINES.ladder), 1, '只有 4S 店那一行');
  assert.equal(FIND_LINES.ladder, '🎯 Next step on the ladder');
  /* 旧存档也可以直接买车 */
  fresh({ owns: [...BUYABLE], loan: 0, quota: true, money: 999999 });
  html = page(); assert.ok(rowOf(html, 'cars').includes(FIND_LINES.ladder), '车钱够了：4S 店那行带提示');
  /* 车款不足 */
  fresh({ owns: [...BUYABLE], loan: 0, money: 20506 });
  assert.ok(!page().includes(FIND_LINES.ladder), '车款不足不提示');
  /* 房那一档够了（首付够）：在手机里办，不指 4S 店 */
  fresh({ money: 999999 });
  assert.ok(!page().includes(FIND_LINES.ladder), '房那一档不提示');
  fresh({ sick: 'stomach' }); html = page();
  assert.ok(rowOf(html, 'clinic').includes(`<em class="badge">${FIND_LINES.sick}</em>`), '生病：医院那行带提示');
  assert.equal(count(html, FIND_LINES.sick), 1, '只有医院那一行'); assert.equal(FIND_LINES.sick, '🤒 Sick right now');
});

test('6 地标写它的区和开门时间：银行那行“东约克 · 9:00–17:00 开门”，医院全天开不写钟点', () => {
  fresh(); const html = page();
  /* 2026-11-27: the bank is in Mississauga now, the hospital (Sunnybrook) in Midtown */
  assert.ok(rowOf(html, 'bank').includes('Mississauga · Open 9:00–17:00 · Deposits, withdrawals'), rowOf(html, 'bank').slice(0, 300));
  assert.ok(rowOf(html, 'clinic').includes('Midtown · See a doctor'), '医院在北约克、全天开');
});

test('7 人在水牛城：坐车字写先过境；联合车站写过了关就是圣劳伦斯；全是“去”', () => {
  fresh({ mode: 'street', district: 'hk' }); const html = page();
  assert.ok(html.includes(`From ${DISTRICTS.hk.name} · `));
  assert.equal(etaOf(rowOf(html, 'cars')), FIND_LINES.hk); assert.equal(etaOf(rowOf(html, 'port')), FIND_LINES.hkGate);
  assert.equal(count(html, '>Go</button>'), FIND.length); assert.equal(count(html, '>Enter</button>'), 0);
  S.set({ mode: 'street', district: 'tech' });
});
