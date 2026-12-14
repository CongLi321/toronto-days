// 「人在哪就是在哪」接上没有（规格 spec-move.md 四 W1 第 8 条）：读 app/ 下所有源码（测试文件除外），核每个入口都走 moveDo.ts，
// 没有哪条老路还能“一下回家”“一下进远处的楼”“上班中走开”。这一份要等总装三把各处改完才会绿，归总装的人验收。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import * as S from './store';

const APP = import.meta.dirname;
/** app/ 下所有 .ts / .tsx（测试文件除外），路径写成 phone/Wx.tsx 这样 */
function sources(dir = APP, out: Record<string, string> = {}): Record<string, string> {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (f !== 'node_modules') sources(p, out); continue; }
    if (/\.(ts|tsx)$/.test(f) && !/\.test\.(ts|tsx)$/.test(f)) out[relative(APP, p).split(sep).join('/')] = readFileSync(p, 'utf8');
  }
  return out;
}
const SRC = sources();
const filesWith = (needle: string | RegExp) => Object.keys(SRC).filter((f) => (typeof needle === 'string' ? SRC[f].includes(needle) : needle.test(SRC[f]))).sort();
const count = (f: string, needle: string) => (SRC[f] || '').split(needle).length - 1;

test('老路都堵上了：一下回家、一下进远处的楼、一律出门到老街区、点了就开工', () => {
  assert.deepEqual(filesWith("go('room')").filter((f) => !['store.ts', 'moveDo.ts', 'Trial.tsx'].includes(f)), [], '“家”都要走 moveDo.ts 的 tapHome');
  assert.deepEqual(filesWith("go('street', 'village')"), [], '屋里“✓ 出门”要走 outOfHome（出到家那一片的街）');
  assert.deepEqual(filesWith('enterInside(homeInside('), [], '地图上的小楼要走 goInto（远处的先坐车）');
  assert.deepEqual(filesWith('onClick={goWork}'), [], '“去上班”要走 tapWork'); assert.deepEqual(filesWith('jump(goWork)'), []);
  assert.deepEqual(filesWith(/\btravel\(/), ['phone/Group.tsx', 'store.ts'], '老的一口价 travel() 只剩群里“现在就去”（上班中拦着）');
  assert.ok(!SRC['CityMap.tsx'].includes('enterInside('), '地图上点楼都走 goInto'); assert.ok(SRC['CityMap.tsx'].includes('goStreet(to)'), '地图上的地名走 goStreet');
});

test('上班中拦下的入口都接上了 stayPut()，规矩一直有人看着', () => {
  const want: Record<string, number> = { 'InsideBar.tsx': 1, 'RoomUseBar.tsx': 1, 'Street.tsx': 1 /* was 2: buildings without a place are scenery now (the sixty places), so only the "E" key at a door is left to ask */, 'phone/Wx.tsx': 3, 'phone/Group.tsx': 1, 'Hud.tsx': 1 };
  for (const [f, n] of Object.entries(want)) assert.equal(count(f, 'stayPut()'), n, f);
  assert.ok(SRC['InsideExtras.tsx'].includes('useMove()'), 'InsideExtras.tsx 要挂 useMove()（地址补对、上班离开就作废）');
  assert.ok(SRC['RoomExtras.tsx'].includes('WorkSelf'), '上班的时候自己坐在工位上（W2）');
  assert.ok(SRC['TravelSheet.tsx'].includes('afterTrip(why, travelBy(way, dest, homeTrip))'), '到站以后按这一趟为什么去来办');
  for (const f of ['Hud.tsx', 'phone/Screens.tsx', 'MeSheet.tsx']) assert.ok(SRC[f].includes('tapWork'), f + ' 的“去上班”要走 tapWork');
});

test('store.ts、Hud.tsx 里规矩靠着的那几处还在', () => {
  /* Shifts are paid by the hour now (pay.ts): the whole shift's minutes (240 for the usual four hours, pinned in pay.test.ts) are still booked in one go at the moment the shift ends */
  assert.ok(SRC['store.ts'].includes('advance(cost.mins)') && SRC['store.ts'].includes('cost = shiftCost(hrs, state.style'), '一班还是下班那一刻一下记四个钟（拦下那句用现实的秒）');
  assert.ok(SRC['store.ts'].includes('export function quitShift'), '总装前置 P1：中途作废一班');
  const line = SRC['store.ts'].split('\n').find((l) => l.includes('toast(`While you were away, your character')) || '';
  assert.ok(line.includes('rested') && !/went back|slept/i.test(line), '离开回来人在原地，话要对上：' + line.trim().slice(0, 60));
  assert.ok(SRC['Hud.tsx'].includes('/ 16000'), '上班卡最多 16 秒：拦下那句“还有 N 秒”跟着它（moveRule.ts 的 SHIFT_MS）');
});

test('离开十一分钟回来：补时间、回精力，人还在原地，提示说“歇了”', () => {
  S.resetGame(); S.set({ created: true, mode: 'street', district: 'tech', energy: 30 });
  assert.ok(S.catchUp(11 * 60 * 1000) > 0);
  assert.equal(S.get().mode, 'street'); assert.equal(S.get().district, 'tech'); assert.ok(S.get().energy > 30);
  assert.ok(S.get().toast.includes('rested'), S.get().toast); assert.ok(!/went back|your room|slept/i.test(S.get().toast), S.get().toast);
});
