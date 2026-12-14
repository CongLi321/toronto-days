// 「找地方」接上没有（规格 spec-find.md 四 FP2 第 4 条）：读源码，核每个叫人去办事的入口都通到 placeGo.ts 的 goPlace。
// 分两半：FP1、FP2 自己改的文件（mapGo、TravelSheet、Phone、LadderStrip、RungCard、guide）现在就该是绿的；
// CityMap.tsx（地图店牌）和 phone/Screens.tsx（「我的人生」三行）归总装的人改，总装 FC1–FC2、FS1–FS4 做完以前那两条是红的。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { findRow } from './findPlaces';

const src = (p: string) => readFileSync(join(import.meta.dirname, p), 'utf8');

test('phone: the dock is Phone / Messages / Maps / Camera; Maps is the `find` app and has its page; there is no separate `map` app, and anything else in the phone that opens the city map still goes through tapMap', () => {
  const phone = src('phone/Phone.tsx');
  /* 2026-11-27 (the phone re-skinned as a North American phone): the dock used to be chat / jobs / home plan / "Find a Place"; "Find a Place" is now called Maps and sits third */
  assert.ok(phone.includes("const DOCK = ['tel', 'wx', 'find', 'game'];"), 'the dock, in order');
  assert.ok(phone.includes("{ id: 'find', name: 'Maps', icon: '🗺️', color: '#34a853' }"), 'the `find` app is in the list, named Maps');
  assert.ok(phone.includes("{ id: 'wx', name: 'Messages', icon: '💬'") && phone.includes("{ id: 'tel', name: 'Phone', icon: '📞'") && phone.includes("{ id: 'cam', name: 'Camera', icon: '📷'"), 'the other three dock apps by name');
  assert.ok(phone.includes("app === 'find'") && phone.includes('<FindApp back={back} />'), '点开是 FindApp');
  assert.ok(phone.includes("import FindApp from './FindApp';"));
  assert.ok(phone.includes("if (id === 'map') { tapMap(); return; }"), '「买房计划」卡上的「去大地图看小楼」还走 tapMap');
  assert.ok(!phone.includes("{ id: 'map',"), '桌面上不再单列「地图」（不然多出一页）');
  /* 桌面一页 12 个：去掉底下那排 4 个以后正好两页，没有只剩一个图标的第三页 */
  const apps = [...phone.matchAll(/{ id: '([a-z]+)', name: '/g)].map((m) => m[1]);
  assert.equal(apps.length - 4, 24, '桌面上（不算底下那排）正好 24 个');
  for (const id of ['tel', 'wx', 'find', 'cam', 'jobs', 'plan']) assert.ok(apps.includes(id), id + ' 在应用清单里');
  assert.equal(new Set(apps).size, apps.length, 'no app id twice');
  /* Nothing on the home screen is named after the apps of the game this one was adapted from */
  for (const old of ['MapleChat', 'PenguinQ', 'Little Orange Book', 'Morning Post', 'Find a Place', 'Toronto Insider']) assert.ok(!phone.includes(`name: '${old}`), old + ' is no longer an app name');
  const find = src('phone/FindApp.tsx');
  assert.ok(find.includes('title="Maps"'), 'the page is headed Maps');
  assert.ok(find.includes('canEnterAt(pickAt(r, from), r.place)') && find.includes("from '../budget'"), 'Maps only lists rows that can be entered, read from the live enter budget');
  assert.ok(!/import\s+['"][^'"]+\.css['"]/.test(find), 'FindApp 不引样式表（测试要在 Node 里画它）');
  assert.ok(find.includes("import { goPlace } from '../placeGo';") && find.includes('goPlace(place)'), '每一行的按钮叫 goPlace');
  assert.ok(find.includes('tapMap()'), '第一行打开大地图走 tapMap（上班中拦着、串门先告辞）');
});

test('梯子：左上角〔去办〕和「买房计划」卡上的按钮，指标、车两档都去 4S 店', () => {
  const strip = src('LadderStrip.tsx');
  assert.ok(strip.includes('rungPlace(r)') && strip.includes('goPlace(p)'), '〔去办〕先问 rungPlace，有就 goPlace');
  assert.ok(strip.includes("openPhone(r.kind === 'loan' ? 'house' : 'plan')"), '房、房贷、小楼照旧开手机');
  const card = src('phone/RungCard.tsx');
  assert.ok(card.includes('goPlace(go)') && card.includes('rungPlace(r)'), '「买房计划」卡：够了给一个去 4S 店的按钮');
  assert.ok(card.includes('!stuck && r.ready'), '卡在“钱在存款里”的时候不给（那时只给去银行）');
  assert.ok(!card.includes("from './Phone'"), 'RungCard 还是不引 Phone.tsx（会绕成一圈）');
});

test('FP1 那一半：单子上那一行、到了就进门的小条', () => {
  assert.ok(src('TravelSheet.tsx').includes('placeLine(to, tripWhy())'), '“怎么去”单子上写到了进哪一家');
  assert.ok(src('mapGo.ts').includes('export function armArrive('), 'mapGo.ts 导出 armArrive');
});

test('多漂指南：小汽车那条指到牌子和「找地方」，新加一条「要办的事去哪儿办？」', () => {
  const guide = src('guide.ts');
  assert.ok(guide.includes('"Maps"') && !guide.includes('Find a Place'), 'the guide calls the app by its current name');
  assert.ok(guide.includes("['Where do I get things done?', '\"Maps\" in the bottom row of your phone"), '新的一条');
  /* 2026-11-27, the enter budget: the map no longer hangs a "🚗 Auto Mall" mark under the Financial District sign; the car entry points at the door on the street and at Maps */
  assert.ok(guide.includes('the Auto Mall in the Financial District (the door with the name tag on Queen St W). It\\\'s also in "Maps" on your phone'), '小汽车那条说牌子在哪');
  assert.ok(!guide.includes('hangs under the Financial District sign'), 'no map mark is promised any more');
});

test('总装 FC1–FC2：大地图上挂店牌（CityMap.tsx）', () => {
  const map = src('CityMap.tsx');
  assert.ok(map.includes("import PlaceMarks from './PlaceMarks';"), 'CityMap.tsx 要引 PlaceMarks（总装 FC1）');
  assert.ok(map.includes('<PlaceMarks pins={pins} labels={names} />'), 'CityMap.tsx 要挂 <PlaceMarks />（总装 FC2）');
});

test('总装 FS1–FS4：手机「我的人生」小汽车、电动车、身份三行有按钮（phone/Screens.tsx）', () => {
  const screens = src('phone/Screens.tsx');
  assert.ok(screens.includes("import { goPlace } from '../placeGo';"), 'Screens.tsx 要引 goPlace（总装 FS1）');
  assert.ok(screens.includes("goPlace('cars')"), '小汽车那行〔去 4S 店〕（总装 FS2）');
  /* 2026-11-27: the e-bike shop is closed and 'ebike' is not a row of the table any more (goPlace would do nothing); e-bikes are sold on the Auto Mall's card, so that row's button goes there too */
  assert.ok(!screens.includes("goPlace('ebike')") && screens.split("goPlace('cars')").length - 1 === 2 && screens.includes('The Auto Mall downtown sells them'), '电动车那行〔去车行〕（总装 FS3）');
  for (const m of screens.matchAll(/goPlace\('([a-z_]+)'\)/g)) assert.ok(findRow(m[1]), `Screens.tsx sends the player to '${m[1]}', which is not a row of FIND`);
  assert.ok(screens.includes("goPlace('civic')"), '身份那行〔去市政厅〕（总装 FS4）');
});
