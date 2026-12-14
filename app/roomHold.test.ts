// 屋里做事的两条规矩（spec-polish 三·3、三·4，单元 PL2）：交出去的事（run）那边说没办成（返回 false），小人不走过去、按钮不灰 6 秒；
// 钓鱼的时候小人一直坐在钓位上，关了钓鱼面板才走回来。运行：npx tsx --test app/roomHold.test.ts
// 第 1 组只用钓鱼面板（fishUi.ts）和一个假的“座位”，现在就跑。第 2 组要等总装的人把 roomUi.ts 的 holdThing / letGo / STAY_MS 接上（PL2-1、PL2-2），
// 第 3 组还要等 roomDo.ts 的“返回 false 就不算做了”（PL2-3、PL2-4）；接上以前这两组自己跳过，接上以后一条都不许跳。
// holdThing、letGo、STAY_MS 接线以前不存在：都从 roomUi 的模块对象上按名字取，不直接 import（不然接线以前这个文件过不了类型检查）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { FLOW_TEXT, dropPass, registerAirport } from './airportFlow';
import { STAMPS } from './album';
import { closeFish, fishNow, openFish, registerFish, type FishSeat } from './fishUi';
import { leaveInside } from './inside';
import { doThing, onRun, whyNot } from './roomDo';
import * as UI from './roomUi';
import { barLine, thingsOf, type Spot, type Thing } from './roomUse';
import * as S from './store';

const { DO_MS, buttonOf, isDoing, meAt, meGoal, pickSpot, roomUiNow, setRoomSpots, startDoing, toggleList } = UI;
const R = UI as unknown as Record<string, unknown>;
const uiWired = typeof R.holdThing === 'function';
const doWired = readFileSync(join(import.meta.dirname, 'roomDo.ts'), 'utf8').includes('fn(spot) === false');
const holdThing = (run: string, now?: number): void => (R.holdThing as (run: string, now?: number) => void)(run, now);
const letGo = (now?: number): void => (R.letGo as (now?: number) => void)(now);
const stayMs = (): number => R.STAY_MS as number;

/* 钓台那张表里真的那几行：下面钉的「正在钓鱼……」「🎣 钓位 · 开钓 · $3 · 30 分钟」就是玩家看到的原话 */
const PIER = thingsOf('pier');
const thing = (n: string): Thing => { const t = PIER.find((x) => x.n === n); assert.ok(t, '钓台的表里没有' + n); return t; };
/** 平常站的地方（门这一侧的前排）。每个点离它都在 3 米以上：走一趟不少于 0.6 秒，下面的“走回来”看得出来 */
const DOOR: [number, number] = [5.2, 2.4];
const spot = (i: number, n: string, at: [number, number]): Spot => ({ i, thing: thing(n), at, ry: 0, top: 1, c: [at[0], at[1] - 0.6] });
/** 手搭的一间钓台：0 鱼讯牌、1 钓位、2 长椅、3 钓位、4 绿植 */
const SPOTS: Spot[] = [spot(0, 'fishing report board', [-6.4, 1.8]), spot(1, 'fishing spot', [-3, -1]), spot(2, 'seating bench', [0, 2]), spot(3, 'fishing spot', [1.5, -1]), spot(4, 'Potted plant', [-1, 2.2])];
/** 换一间屋再进来：上一条留下的选中、正在做的都清掉（6 秒没到的 doing 会让 doThing 一进门就返回 false） */
const fresh = (spots: Spot[] = SPOTS, id = 'r') => { setRoomSpots(null, []); setRoomSpots(id, spots); };
const doing = () => roomUiNow().doing;

test('表里的钓台那几行和这里搭的点对得上（钓位交给 fish，鱼讯牌交给 fishinfo，长椅、绿植是屋里自己的事）', () => {
  assert.deepEqual(SPOTS.map((s) => s.thing.run ?? ''), ['fishinfo', 'fish', '', 'fish', '']);
  assert.equal(SPOTS[1].thing.ing, 'Fishing…');
  for (const s of SPOTS) assert.ok(Math.hypot(s.at[0] - DOOR[0], s.at[1] - DOOR[1]) >= 3, s.thing.n + ' 离门口不到 3 米');
});

test('钓鱼面板：打开抛竿那一页时叫 hold("fish")，只看鱼讯不叫；关面板叫 free；不给座位就不管小人', () => {
  const runs: Record<string, () => void> = {}, holds: string[] = []; let frees = 0;
  const fake: FishSeat = { hold: (r) => { holds.push(r); }, free: () => { frees++; } };
  closeFish();
  registerFish((name, fn) => { runs[name] = fn; }, fake);
  assert.deepEqual(Object.keys(runs).sort(), ['fish', 'fishinfo']);
  openFish('info'); assert.equal(fishNow().step, 'info'); assert.deepEqual(holds, [], '只看鱼讯（6 秒的“看一眼”）：小人不去钓位');
  openFish('fish'); assert.equal(fishNow().step, 'ready'); assert.deepEqual(holds, ['fish'], '鱼讯那一页点〔🎣 开钓〕：去钓位坐下');
  openFish('fish'); openFish('info'); assert.deepEqual(holds, ['fish'], '已经在抛竿那一页：不再叫一次');
  assert.equal(frees, 0, '面板开着：一直坐着');
  assert.equal(closeFish(), null); assert.equal(fishNow().step, 'off'); assert.equal(frees, 1, '关面板：小人走回来');
  assert.equal(closeFish(), null); assert.equal(frees, 1, '关着再关：不叫');
  openFish('fish'); assert.deepEqual(holds, ['fish', 'fish'], '从关着直接开抛竿那一页：去钓位');
  closeFish(); assert.equal(frees, 2);
  runs.fish(); assert.equal(fishNow().step, 'ready'); assert.equal(holds.length, 3, '点钓位（登记的 fish）：开抛竿那一页、去钓位坐下');
  closeFish(); assert.equal(frees, 3);
  runs.fishinfo(); assert.equal(fishNow().step, 'info'); assert.equal(holds.length, 3, '点鱼讯牌（登记的 fishinfo）：只看，不去钓位');
  closeFish(); assert.equal(frees, 4, '鱼讯那一页关了也叫 free：letGo 只结束一直做着的那种，6 秒的它不碰');
  registerFish((name, fn) => { runs[name] = fn; }); /* 再登记一次、不给座位：原来那个座位作废 */
  openFish('fish'); closeFish(); runs.fish(); closeFish();
  assert.equal(holds.length, 3, '没人给座位：不叫 hold'); assert.equal(frees, 4, '没人给座位：不叫 free');
  assert.equal(fishNow().step, 'off', '面板最后是关着的');
});

const UI_SKIP = !uiWired && '等总装接 roomUi.ts 的 holdThing / letGo / STAY_MS（PL2-1、PL2-2）';

test('接上以后：holdThing 去选中的钓位一直坐着，左下角那一条选着它、灰着写「正在钓鱼……」', { skip: UI_SKIP }, () => {
  const STAY = stayMs();
  assert.equal(STAY, 6 * 60 * 60 * 1000, '六个钟头，只是一个“到头”的数');
  assert.ok(STAY > DO_MS && STAY < 2 ** 31 - 1, '比 6 秒长，setTimeout 也放得下（放不下的数浏览器会马上就响）');
  fresh(); pickSpot(3); toggleList(true);
  holdThing('fish', 1000);
  assert.deepEqual(doing(), { i: 3, start: 1000, until: 1000 + STAY });
  assert.equal(roomUiNow().sel, 3, '左下角那一条选着这个钓位'); assert.equal(roomUiNow().list, false, '列表收起来');
  assert.equal(isDoing(1000 + 3_600_000), true, '一个钟头以后还坐着');
  const until = doing()!.until, goal = meGoal(SPOTS[3], []);
  assert.equal(meAt(DOOR, goal, 1000, until, 1000 + 60_000).phase, 'do', '一分钟以后还在钓位上');
  assert.deepEqual(buttonOf(SPOTS[2].thing, '', SPOTS[3].thing), { text: 'Fishing…', off: true }, '这时候点别的家具：只是选中，按钮灰着');
  const u = roomUiNow();
  assert.deepEqual(buttonOf(u.spots[u.sel].thing, '', u.spots[u.doing!.i].thing), { text: 'Fishing…', off: true });
  assert.equal(barLine(u.spots[u.sel].thing), '🎣 fishing spot · Start fishing · $3 · 30 min');
});

test('接上以后：letGo 让钓鱼到此为止，小人沿原路走回来；再放一次不改', { skip: UI_SKIP }, () => {
  fresh(); pickSpot(3); holdThing('fish', 1000);
  letGo(61_000);
  assert.deepEqual(doing(), { i: 3, start: 1000, until: 61_000 });
  assert.equal(isDoing(61_000), false, '按钮亮回来');
  const goal = meGoal(SPOTS[3], []);
  assert.equal(meAt(DOOR, goal, 1000, 61_000, 61_100).phase, 'back', '放下以后正往回走');
  assert.equal(meAt(DOOR, goal, 1000, 61_000, 64_100).phase, 'home', '三秒以后站回门口');
  letGo(62_000); assert.equal(doing()!.until, 61_000, '已经放下了：再放一次不改');
});

test('接上以后：letGo 不碰 6 秒的那种（它自己会结束），什么都没做时也不出事', { skip: UI_SKIP }, () => {
  fresh(); startDoing(4, 70_000);
  letGo(71_000);
  assert.deepEqual(doing(), { i: 4, start: 70_000, until: 70_000 + DO_MS });
  fresh(); letGo(71_000); assert.equal(doing(), null);
});

test('接上以后：holdThing 用哪个点——正在做的就是钓位就接着；不然用选中的钓位；都不是就用第一个钓位', { skip: UI_SKIP }, () => {
  const STAY = stayMs();
  fresh(); holdThing('fish');
  assert.equal(doing()!.i, 1, '没选中、没在做：这间屋第一个钓位'); assert.equal(roomUiNow().sel, 1);
  fresh(); pickSpot(2); holdThing('fish', 5000);
  assert.equal(doing()!.i, 1, '选中的是长椅：还是第一个钓位'); assert.equal(roomUiNow().sel, 1);
  fresh(); startDoing(3, 10_000); holdThing('fish', 11_000);
  assert.deepEqual(doing(), { i: 3, start: 10_000, until: 11_000 + STAY }, '正在 6 秒地做钓位 3：接着做，不从门口重走一趟');
  fresh(); startDoing(3, 10_000); pickSpot(1); holdThing('fish', 11_000);
  assert.equal(doing()!.i, 3, '正在做的钓位比选中的那个先'); assert.equal(doing()!.start, 10_000);
  fresh(); startDoing(2, 10_000); holdThing('fish', 11_000);
  assert.deepEqual(doing(), { i: 1, start: 11_000, until: 11_000 + STAY }, '正在坐长椅（不是这件事）：换成钓位，从现在走起');
  fresh(); startDoing(3, 10_000); holdThing('fish', 10_000 + DO_MS + 1);
  assert.deepEqual(doing(), { i: 1, start: 10_000 + DO_MS + 1, until: 10_000 + DO_MS + 1 + STAY }, '那 6 秒已经做完了：不算“正在做”，重新走一趟');
});

test('接上以后：这间屋没有钓位，holdThing 什么都不做；出门、换屋清掉一直做着的那件事', { skip: UI_SKIP }, () => {
  fresh([{ ...SPOTS[2], i: 0 }], 'r2'); holdThing('fish', 1000);
  assert.equal(doing(), null); assert.equal(roomUiNow().sel, -1);
  fresh(); holdThing('fish', 1000); assert.notEqual(doing(), null);
  setRoomSpots('r3', SPOTS); assert.equal(doing(), null, '换了屋子');
  fresh(); holdThing('fish', 1000); setRoomSpots(null, []); assert.equal(doing(), null, '出了门');
});

const DO_SKIP = !(uiWired && doWired) && '等总装接 roomDo.ts 的“返回 false 就不算做了”（PL2-3、PL2-4，在 PL2-1、PL2-2 之后）';
const realRandom = Math.random;
/** 一个新角色（白手起家）：所有章都盖过了（免得盖章的奖励钱搅乱账），$2000、不累，不在上班、摆摊、跑单，不在任何屋里，手上没有登机牌，钓鱼面板关着 */
function newGame(p: Partial<S.State> = {}) {
  S.resetGame(); Math.random = () => 0.9; S.createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom;
  leaveInside(); dropPass(); closeFish();
  S.set({ mode: 'street', district: 'tech', panel: null, stamps: Object.keys(STAMPS), money: 2000, energy: 80, shift: null, mini: null, ride: null, ...p });
}
/** 一件交出去的事：表里只写 run 的名字，不花钱、不费时间 */
const own = (run: string): Spot => ({ i: 0, thing: { n: '测试台', icon: '🧪', label: '试一下 ' + run, cost: 0, mins: 0, pose: 'Idle', run, say: [] }, at: [-2, -1], ry: 0, top: 1, c: [-2, -1.6] });

test('接上以后：run 返回 false 就不算做了——小人不走过去、按钮不灰；返回 true 或者什么都不返回都算办成了，做 6 秒', { skip: DO_SKIP }, () => {
  newGame(); const no = own('pl2-no'); fresh([no]); pickSpot(0);
  const off = [onRun('pl2-no', () => false), onRun('pl2-yes', () => true), onRun('pl2-void', () => {})];
  const m0 = S.get().money, t0 = S.get().mins;
  assert.equal(doThing(no), false); assert.equal(doing(), null); assert.equal(isDoing(), false, '按钮不灰');
  assert.deepEqual(buttonOf(no.thing, whyNot(no.thing), null), { text: '试一下 pl2-no', off: false }, '左下角按钮还是亮的');
  assert.equal(S.get().money, m0); assert.equal(S.get().mins, t0);
  for (const run of ['pl2-yes', 'pl2-void']) {
    const sp = own(run); fresh([sp]); pickSpot(0);
    assert.equal(doThing(sp), true, run);
    const d = doing()!; assert.equal(d.i, 0); assert.equal(d.until - d.start, DO_MS, run + '：办成了，小人走过去做 6 秒');
    assert.equal(doThing(sp), false, run + '：6 秒里再点不算');
  }
  off.forEach((f) => f());
});

test('接上以后：点钓位开钓，小人一直坐着（没被盖成 6 秒），关面板才走回来；饵钱在面板里抛竿时才扣', { skip: DO_SKIP }, () => {
  newGame(); fresh(); pickSpot(3);
  registerFish(onRun, { hold: holdThing, free: letGo });
  const m0 = S.get().money;
  assert.equal(doThing(SPOTS[3]), true);
  assert.equal(fishNow().step, 'ready', '开的是抛竿那一页');
  const d = doing()!; assert.equal(d.i, 3, '坐的是点的那个钓位'); assert.equal(d.until - d.start, stayMs(), '没被盖成 6 秒');
  assert.equal(isDoing(Date.now() + 60_000), true, '一分钟以后还坐着');
  assert.equal(S.get().money, m0, '点钓位不扣钱');
  assert.equal(doThing(SPOTS[1]), false, '钓着的时候别的事点不了（一个人一次只做一件事）');
  closeFish();
  assert.ok(doing()!.until <= Date.now(), '关面板：小人走回来'); assert.equal(isDoing(), false, '按钮亮回来');
  fresh(); pickSpot(0);
  assert.equal(doThing(SPOTS[0]), true); assert.equal(fishNow().step, 'info');
  assert.equal(doing()!.until - doing()!.start, DO_MS, '看鱼讯：6 秒的“看一眼”');
  closeFish(); registerFish(onRun); /* 放回不带座位的登记，免得这一条的座位留给别的用例 */
});

test('接上以后：机场没牌点「过安检」——小人不动、按钮不灰，屏幕上方一字不差地说为什么；不在登机口点登机也一样', { skip: DO_SKIP }, () => {
  newGame({ district: 'airport' }); registerAirport(onRun);
  const gate = thingsOf('hall', 'security').find((t) => t.n === 'metal detector');
  assert.ok(gate && gate.run === 'security');
  const sec: Spot = { i: 0, thing: gate, at: [0, 1.4], ry: Math.PI, top: 2.2, c: [0, 0.6] };
  fresh([sec], 'p:airport:security'); pickSpot(0);
  const id0 = S.get().toastId, t0 = S.get().mins;
  assert.equal(doThing(sec), false);
  assert.equal(doing(), null, '小人不走过去');
  assert.equal(FLOW_TEXT.noPass, 'Get your boarding pass at the check-in counter first (it\'s free; you pay for the ticket at boarding).');
  assert.equal(S.get().toast, FLOW_TEXT.noPass); assert.equal(S.get().toastId, id0 + 1, '只说一次');
  assert.equal(S.get().mins, t0, '没过时间');
  assert.deepEqual(buttonOf(sec.thing, whyNot(sec.thing), isDoing() ? sec.thing : null), { text: 'Go through security', off: false }, '左下角按钮还是亮的「过安检」');
  const desk = thingsOf('hall', 'gate').find((t) => t.n === 'gate counter');
  assert.ok(desk && desk.run === 'board');
  const board: Spot = { i: 0, thing: desk, at: [1, 1.4], ry: Math.PI, top: 1.2, c: [1, 0.6] };
  newGame({ district: 'airport', money: 5000, energy: 100 }); fresh([board], 'p:airport:gate'); pickSpot(0);
  assert.equal(whyNot(board.thing), '', '钱够、不累：按钮本来是亮的');
  assert.equal(doThing(board), false); assert.equal(doing(), null);
  assert.equal(S.get().toast, FLOW_TEXT.lookOnly, '不在登机口这个场所：只能看看飞机');
});
