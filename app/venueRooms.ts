import { donegalPub } from './rooms/donegalPub';
// 每一种屋子里摆什么：健身房是跑步机、哑铃架、瑜伽垫；网吧是一排排电脑；银行是柜台、取号机、等候椅……
// 这个文件只出数据（每件家具由哪些几何体拼成、摆在哪，人站在哪、坐在哪），不碰 three、不碰浏览器：Interior.tsx 负责画，
// venues.test.ts 负责查——家具之间不能互相插进去、不能摆到墙外面、人不能站进家具里、两个颜色不一样的面不能贴在同一个平面上（会闪）。
//
// 坐标：屋子的中心是原点，x 从左到右，z 从后墙（负）到敞开的正面（正，镜头在这边），y 是高度，单位是米（人大约 1.8 米高）。
// 家具先在自己的坐标里拼好（正面朝 +z，也就是朝镜头），再用 put() 摆到屋里的某个位置、转一个角度。
import type { RoomKind, RoomRef } from './venues'; import { HQB_HALLS } from './rooms/hqbHalls';

import { P, bx, cy, sp, el, wheel, disc, at, lift, chair, gchair, stool, barstool, table, round, counter, monitor, sofa, plant, shelf, gondola, fridge, bed, waitRow, pcDesk, workDesk, kiosk, atm, lockers, treadmill, dumbbells, benchPress, mannequin, car, scooter, easel, benchSeat, benchBack, planter, drawers, glassCase, cartons, showcase, egate, ropeLine, robotArm, waterCooler, speaker, nightstand, Rm, SOFT, WALLS, SNACKS, ART, type V3, type Part, type Item, type Stand, type RoomPlan, type Pick } from './roomKit';
import { AROUND_FOG, cityAround } from './rooms/around';
import { stLawrenceHall } from './rooms/marketHall';
import { cityHall, villageHall } from './rooms/cityMuseum';
import { pinganLobby, guomaoLobby } from './rooms/towerLobbies';
import { tencentLobby, skycityLobby, estateOffice } from './rooms/parkLobbies';
import { waterPlant, dataCenter } from './rooms/plantRooms';
import { grandLibrary, concertHall } from './rooms/libraryHall';
import { borderMuseum, artGallery } from './rooms/townMuseums';
import { collegeCafe } from './rooms/collegeCafe';
import { luohuStation, busStation, miniTrain } from './rooms/stationHalls';
import { hatWorkshop, songTeahouse, leichaHouse } from './rooms/gankengShops';
import { cheungRoom, hotpotRoom, roastRoom } from './rooms/dishRooms';
import { herbalShop, dessertShop, paintCafe } from './rooms/drinkRooms';
import { octFactory, yamenHall } from './rooms/oldHalls';
import { driedGoods, freshMarket, beachShop } from './rooms/freshShops';
import { giftShop, hkGoods, cosmeticsShop, pharmacyShop } from './rooms/giftShops';
import { homeLobby, partsFactory, bioLab } from './rooms/mapRooms';
import { aiciStall, breakfastStall, cibaStall, fishballStall, offalStall, waffleStall } from './rooms/streetSnacks';
import { watchShop, recordShop, applianceShop, pawnShop } from './rooms/counterShops';
import { exchangeBooth, keyStall, phoneFix, hardwareShop, laborAgency } from './rooms/tinyShops';
import { artSupply, frameShop, paintShipping } from './rooms/artTrade';
import { inkStudio, copyLine, muralStudio } from './rooms/artStudios';
import { chipLab, coworkSpace, stockHall } from './rooms/techRooms';
import { clothesStalls, fabricShop, tailorShop } from './rooms/clothRooms';
import { wineShop, bambooShop, dyeShop, sneakerShop } from './rooms/craftShops';
import { congeeRoom, malatangRoom, saladBar, themeRestaurant } from './rooms/moreDishes';
import { bbqRoom, seafoodHall } from './rooms/grillRooms';
import { dimsumHall, chaaRoom } from './rooms/teaHalls';
import { agencyShop, liveRoom, sfCounter } from './rooms/deskRooms';
import { watchTower, photoHall, assayDesk, goldsmithBench } from './rooms/gankengShuibei';
import { rebelClub, ballroomBowl, comedyBloor } from './rooms/torontoEntertainment';
import { nathanPhillipsSquare } from './rooms/nathanPhillips';
import { raptorsArena } from './rooms/raptorsArena';
import { cnTowerDeck, ballpark, christiePits, lakeLookout, cruiseDock, beachShore, castleHall, lectureHall } from './rooms/sixtyRooms';
import { rinkSeason } from './gtaOutings';
import { celebrationSquare, mattamyCentre, motorMuseum } from './rooms/gtaVenues';
import { woodbineCasino } from './rooms/woodbineCasino';
import { niagaraPromenade } from './rooms/niagara';
import { cedarFarm, pineLake } from './rooms/northCountry';
import { OUTSKIRT_SCENES } from './rooms/outskirts';
import { autoMall } from './rooms/autoMall';
export { at } from './roomKit';
export type { V3, Part, Layer, Item, Pose, Hold, Stand, Mover, RoomPlan } from './roomKit';

// ── 2026-11-29：三十个生活场景，各有各的屋子（主人给的单子）。这些屋子自带背景人（own），不再走下面 EXTRA 那一套 ──
/** 传送带：长 len（沿 x），皮带面在 0.83 高。上面走的货用 move() 另外放 */
const conveyor = (len: number, belt = '#2b2f36'): Part[] => { const n = Math.max(2, Math.round(len / 2.2) + 1);
  return [bx(0, 0.7, 0, len, 0.1, 0.7, '#8a9099'), bx(0, 0.8, 0, len - 0.1, 0.03, 0.56, belt), ...Array.from({ length: n }, (_, k) => bx(-len / 2 + 0.2 + (k * (len - 0.4)) / (n - 1), 0, 0, 0.1, 0.7, 0.6, '#6b7078'))]; };
/** 一圈玻璃柜围成的岛：中间站一个人（on）。四面各一截柜子 */
const ring = (lit: string, top: Part[] = []): Part[] => [...at(glassCase(2.4, lit), 0, 0.8), ...at(glassCase(2.4, lit), 0, -0.8), ...at(glassCase(1.0, lit), -0.9, 0, P / 2), ...at(glassCase(1.0, lit), 0.9, 0, P / 2), ...top];
/** 一摞轮胎 */
const tyres = (n: number): Part[] => Array.from({ length: n }, (_, i) => [cy(0, i * 0.22, 0, 0.34, 0.2, '#15171c'), cy(0, i * 0.22 + 0.2, 0, 0.17, 0.012, '#8a9099')]).flat();
/** 吊扇的叶片（挂在天花上自己转；吊杆另外算天花上的东西） */
const fanBlades = (): Part[] => [cy(0, -0.06, 0, 0.12, 0.12, '#6b7078'), ...[0, 1, 2].map((i) => bx(0, -0.02, 0, 1.7, 0.02, 0.16, '#d7dade', { ry: (i * P) / 3 }))];

/** 电子厂的车间：两条流水线（皮带上的板子一块块往前走），线边一排排坐着的工人，后墙三台贴片机和一台回流焊炉，质检台，零件架，栈板和地牛。蓝工服蓝工帽，线长戴红帽在线尾来回巡 */
function elecFactory(): Rm {
  const r = new Rm(15, 9, 4.4); r.own = true; r.wall = '#dfe3e6'; r.floor = '#9aa3ab'; r.light = { amb: 1.2, point: 9, tint: '#f4fbff' };
  const W = { wear: 4, hat: 'cap:#1565c0' }, xs = [-5.5, -4.0, -2.5, -1.0, 0.5, 2.0];
  r.flat('aisle marking', -0.5, 2.95, 13.6, 0.1, '#f2c200').flat('aisle marking', -0.5, 3.9, 13.6, 0.1, '#f2c200').flat('anti-static mat', -1.5, 0.25, 9.8, 5.0, '#7f9c90', 0.006);
  const line = (): Part[] => [...conveyor(9.0, '#1b5e20'), bx(-4.42, 0.8, -0.3, 0.05, 1.15, 0.05, '#8a9099'), bx(4.42, 0.8, -0.3, 0.05, 1.15, 0.05, '#8a9099'), bx(0, 1.95, -0.3, 8.9, 0.06, 0.12, '#f7fbff', { glow: true }),
    ...[-3.4, -0.4, 2.6].map((x) => bx(x, 0.83, -0.2, 0.34, 0.3, 0.06, '#cfd8dc'))];
  for (const z of [-1.0, 1.5]) { r.put('assembly line', line(), -1.5, z); xs.forEach((x) => r.put('work stool', stool('#3d6fb4'), x, z + 0.75)); }
  const board = (c: string): Part[] => [bx(0, 0, 0, 0.36, 0.04, 0.28, c), bx(0.06, 0.04, 0.02, 0.12, 0.035, 0.1, '#cfd8dc'), bx(-0.09, 0.04, -0.05, 0.08, 0.03, 0.08, '#15171c')];
  r.move(board('#1b5e20'), [-5.8, 0.83, -1.0], [2.8, 0.83, -1.0], 20, { n: 6 }).move(board('#0d47a1'), [2.8, 0.83, 1.5], [-5.8, 0.83, 1.5], 24, { n: 6 });
  const smt = (c: string, w: number): Part[] => [bx(0, 0, 0, w, 1.5, 1.0, c), bx(-0.15, 0.75, 0.503, w * 0.5, 0.5, 0.008, '#3fd0ff', { glow: true }), bx(w / 2 - 0.28, 0.9, 0.503, 0.26, 0.36, 0.008, '#15171c'),
    cy(w / 2 - 0.2, 1.5, -0.2, 0.045, 0.12, '#e53935', { glow: true }), cy(w / 2 - 0.2, 1.62, -0.2, 0.045, 0.12, '#fdd835', { glow: true }), cy(w / 2 - 0.2, 1.74, -0.2, 0.045, 0.12, '#39e58c', { glow: true })];
  r.put('production machine', smt('#e9edf0', 2.0), -5.6, -3.95).put('production machine', smt('#d7dade', 2.2), -3.2, -3.95).put('production machine', smt('#e9edf0', 2.0), -0.7, -3.95);
  r.put('reflow oven', [bx(0, 0, 0, 3.2, 1.3, 1.0, '#cfd3d8'), bx(0, 1.3, 0, 3.0, 0.35, 0.8, '#b0b6bd'), bx(0, 0.5, 0.503, 2.6, 0.3, 0.008, '#ff7043', { glow: true }), cy(-1.2, 1.65, 0, 0.14, 0.9, '#8a9099'), cy(1.2, 1.65, 0, 0.14, 0.9, '#8a9099')], 2.3, -3.95);
  r.put('parts rack', shelf(2.4, 2.2, 0.5, '#8a9099', ['#1e88e5', '#1e88e5', '#fdd835', '#e53935', '#1e88e5', '#43a047'], 5), 5.9, r.B + 0.27);
  r.put('QC station', [...table(1.7, 0.8, 0.78, '#f4f4f1'), bx(-0.5, 0.78, -0.1, 0.5, 0.03, 0.4, '#1b5e20'), cy(0.55, 0.78, -0.2, 0.04, 0.5, '#8a9099'), cy(0.42, 1.25, -0.08, 0.14, 0.04, '#fff7d6', { glow: true }), ...at(lift(monitor('#c8f7d0'), 0.78), 0.1, -0.22), ...at(stool('#f4f4f1'), 0, 0.75)], 5.4, -1.3);
  r.put('pallet', [bx(0, 0, 0, 1.3, 0.14, 1.1, '#a67c52'), ...[0, 1, 2, 3].map((k) => bx(-0.32 + (k % 2) * 0.64, 0.14, -0.26 + Math.floor(k / 2) * 0.52, 0.6, 0.5, 0.5, '#c9a36b')), bx(0, 0.64, 0, 0.62, 0.48, 0.5, '#b98f62')], 5.7, 1.4);
  r.put('pallet jack', [bx(0, 0.08, 0.3, 0.5, 0.06, 1.2, '#f2c200'), bx(0, 0.08, -0.4, 0.5, 0.5, 0.15, '#f2c200'), bx(0, 0.58, -0.45, 0.04, 0.6, 0.04, '#22252b', { rx: -0.3 })], 5.3, 3.95, P / 2);
  r.back('production board', -3.3, 2.95, 4.4, 0.7, '#101418').back('board digits', -4.5, 2.95, 1.3, 0.3, '#39e58c', { glow: true }, 0.09).back('board digits', -2.5, 2.95, 1.3, 0.3, '#ffb300', { glow: true }, 0.09);
  r.back('banner', 2.5, 3.0, 3.6, 0.42, '#c62828').back('banner lettering', 2.5, 3.0, 2.8, 0.16, '#ffe082', {}, 0.09);
  r.left('safety board', -1.6, 1.9, 2.4, 1.3, '#2e7d32').left('board lettering', -1.6, 2.15, 1.6, 0.3, '#ffffff', {}, 0.09).put('fire extinguisher', [cy(0, 0, 0, 0.11, 0.5, '#d32f2f'), cy(0, 0.5, 0, 0.04, 0.1, '#22252b')], r.L + 0.25, 4.1);
  r.right('time clock', 0.3, 1.4, 0.4, 0.5, '#15171c').right('time clock screen', 0.3, 1.5, 0.26, 0.2, '#3fd0ff', { glow: true }, 0.09);
  r.ceil('linear light', [-4.5, -0.5, 3.5].map((x) => bx(x, 4.2, 0.2, 0.3, 0.06, 5, '#f7fbff', { glow: true })));
  /* 上班的：线长在线尾的通道上来回巡；品检员坐在质检台前 */
  r.who(-6.4, 3.42, { staff: true, walk: [3.6, 3.42], wear: 4, hat: 'cap:#c62828' }); r.stand.push({ x: 5.4, z: -0.55, ry: P, a: 'Sitting', on: true, staff: true, wear: 6, hat: 'cap:#f4f4f1' });
  r.sit(xs[1], -0.25, P, W).sit(xs[4], -0.25, P, W).sit(xs[2], 2.25, P, W).sit(xs[5], 2.25, P, W).who(-5.6, -2.7, { ry: P, a: 'Clapping', ...W }).who(6.75, 0.45, { ry: -P / 2 });
  for (const k of [0, 2, 3, 5]) r.exs(xs[k], -0.25, P, W); for (const k of [0, 1, 3, 4]) r.exs(xs[k], 2.25, P, W);
  r.ex(-3.2, -2.7, { ry: P, a: 'Clapping', ...W }).ex(2.3, -2.7, { ry: P, ...W }).ex(5.9, -3.3, { ry: P, ...W }).ex(3.75, 2.4, { walk: [3.75, -2.5, P], hold: 'box', ...W });
  return r;
}

/** 自由村里的一家公司：前台和形象墙，三排十二张双屏工位，玻璃会议室里正在开会，白板前的站会，茶水间（咖啡机、微波炉、冰箱），懒人沙发和休息区 */
function techOffice(acc: string): Rm {
  const r = new Rm(15, 9.5); r.own = true; r.wall = '#eef1f4'; r.floor = '#cfd4da';
  r.back('feature wall', -5.4, 2.0, 3.2, 1.3, '#101a2b').back('logo', -5.4, 2.05, 1.6, 0.42, acc, { glow: true }, 0.1).put('front desk', counter(2.6, 0.7, 1.08, '#f4f4f1', acc), -5.4, -3.3);
  const scr = ['#9fd8ff', '#1e2a3a', '#c8f7d0', '#1e2a3a', '#e8f0ff'];
  const devDesk = (k: number): Part[] => [...at(table(1.5, 0.7, 0.74, '#e9e4da', '#9aa0a8'), 0, -0.2), bx(0, 0.74, -0.52, 1.5, 0.4, 0.03, acc), ...at(lift(monitor(scr[k % 5]), 0.74), -0.33, -0.36), ...at(lift(monitor(scr[(k + 1) % 5]), 0.74), 0.33, -0.36),
    bx(0, 0.74, -0.02, 0.44, 0.02, 0.14, '#22252b'), cy(0.6, 0.74, -0.05, 0.04, 0.11, ['#ffffff', '#ff7043', '#26a69a'][k % 3]), ...at(chair('#3b3f4a'), 0, 0.44, P)];
  const dx = [-4.8, -3.1, -1.4, 0.3], dz = [-1.3, 0.75, 2.8];
  dz.forEach((z, i) => dx.forEach((x, k) => r.put('workstation', devDesk(i * 4 + k), x, z)));
  r.put('meeting room', [...table(2.0, 0.9, 0.74, '#f4f4f1'), ...at(chair('#3b3f4a'), -0.5, 0.75, P), ...at(chair('#3b3f4a'), 0.5, 0.75, P), ...at(chair('#3b3f4a'), -0.5, -0.75), ...at(chair('#3b3f4a'), 0.5, -0.75), bx(0, 0.74, 0, 0.5, 0.02, 0.34, '#22252b'),
    bx(0.42, 0, 1.33, 2.5, 1.0, 0.05, '#cfe3ee'), bx(0, 2.25, 1.33, 3.5, 0.05, 0.05, '#8a9099'), bx(-1.72, 0, 1.33, 0.06, 2.25, 0.06, '#8a9099'), bx(1.72, 0, 1.33, 0.06, 2.25, 0.06, '#8a9099'), bx(-1.72, 0, -0.05, 0.05, 1.0, 2.6, '#cfe3ee')], 5.4, -3.2);
  r.back('projector screen', 5.4, 1.85, 1.8, 1.0, '#1d6fb8', { glow: true }).back('projector image', 5.1, 1.9, 0.9, 0.5, '#9fd8ff', { glow: true }, 0.09);
  /* 茶水间：一条台面（咖啡机、微波炉、水壶、一摞杯子），旁边是冰箱，墙上是吊柜 */
  r.put('tea station', [...counter(3.4, 0.6, 0.95, '#f4f4f1', '#8a6442'), bx(-1.1, 1.0, 0, 0.5, 0.55, 0.42, '#22252b'), bx(-1.1, 1.3, 0.213, 0.3, 0.1, 0.006, '#ff7043', { glow: true }), bx(-0.2, 1.0, 0, 0.6, 0.36, 0.42, '#e9edf0'), bx(-0.24, 1.08, 0.213, 0.36, 0.2, 0.006, '#15171c'),
    cy(0.6, 1.0, 0, 0.1, 0.26, '#cfd3d8'), cy(1.1, 1.0, 0.05, 0.05, 0.24, '#ffffff'), cy(1.3, 1.0, 0.05, 0.05, 0.16, '#ffffff')], -1.4, -4.3).put('Fridge', fridge(), 1.1, -4.4);
  r.back('wall cabinet', -1.4, 2.3, 3.4, 0.6, '#d7dade', {}, 0.2);
  r.left('whiteboard', 1.2, 1.6, 2.8, 1.25, '#fafafa'); for (let i = 0; i < 8; i++) r.left('sticky note', 0.25 + (i % 4) * 0.56, 1.95 - Math.floor(i / 4) * 0.5, 0.36, 0.36, ['#fff59d', '#ffab91', '#a5d6a7', '#90caf9'][i % 4], {}, 0.09);
  r.put('bean bag', [el(0, 0.33, 0, 0.5, 0.32, 0.5, '#ffb300'), el(1.15, 0.33, 0.2, 0.5, 0.32, 0.5, '#26a69a')], 2.4, 2.1).put('Sofa', sofa(2.0, '#5b8fd0'), 4.9, 4.0, P).put('tea table', table(0.9, 0.5, 0.4, '#e9e4da'), 4.9, 2.9);
  r.put('printer', [bx(0, 0, 0, 0.6, 0.9, 0.6, '#d7dade'), bx(0, 0.9, 0, 0.5, 0.12, 0.5, '#3b3f4a')], r.R - 0.5, -0.6).put('Potted plant', plant(1.2), r.L + 0.6, -2.15).put('Potted plant', plant(1.3), 6.8, 0.75);
  r.put('water cooler', waterCooler(), r.L + 0.4, 4.2);
  r.who(-5.9, -4.2, { staff: true }).who(-4.9, -4.2, { staff: true });
  const seat = (i: number, k: number): [number, number] => [dx[k], dz[i] + 0.44];
  r.sit(...seat(0, 1)).sit(...seat(1, 2)).sit(...seat(2, 0)).who(-6.75, 0.5, { ry: -P / 2, a: 'Clapping' }).who(-1.9, -3.3, { ry: P, hold: 'cup' }).who(3.3, 0.4, { hold: 'phone' });
  for (const [i, k] of [[0, 0], [0, 2], [0, 3], [1, 0], [1, 1], [1, 3], [2, 1], [2, 2], [2, 3]]) r.exs(...seat(i, k));
  r.exs(4.9, -2.45, P, { on: true }).exs(5.9, -2.45, P).exs(4.9, -3.95, 0).exs(5.9, -3.95, 0);
  r.ex(-6.6, 1.5, { ry: -P / 2 }).ex(-6.45, 2.4, { ry: -P / 2 - 0.4 }).ex(-0.6, -3.25, { ry: P, hold: 'cup' }).exs(2.4, 2.1, 0, { y: 0.2 }).exs(4.4, 4.0, P).ex(1.7, -0.3, { walk: [-6.0, -0.3], hold: 'phone' });
  return r;
}

/** 太古广场的电子市场：后墙一排五个档口（玻璃柜台、身后顶到天花的货架），中间两圈玻璃柜的岛，右边两张维修台（台灯、拆开的机器），到处是纸箱和拉货的小推车。v：phones 是二手手机档口 */
function elecMarket(v: string): Rm {
  const phones = v === 'phones', r = new Rm(14, 9); r.own = true; r.wall = '#eef1f4'; r.floor = '#c9ced6'; r.light = { amb: 1.25, point: 8, tint: '#f4fbff' };
  const lit = phones ? '#d9fff2' : '#dbeeff', goods = phones ? ['#15171c', '#e9edf0', '#3fd0ff', '#ff7ad9', '#15171c', '#ffd23f'] : ['#1e88e5', '#22252b', '#43a047', '#e53935', '#8a9099', '#fdd835'], xs = [-5.6, -3.4, -1.2, 1.0, 3.2];
  const top = (k: number): Part[] => [0, 1, 2, 3].map((i) => bx(-0.66 + i * 0.44, 0.98, 0.02, 0.16, phones ? 0.02 : 0.1, 0.3, goods[(k + i) % 6]));
  xs.forEach((x, i) => { r.put('store shelf', shelf(2.0, 2.4, 0.4, '#3a4152', goods, 5), x, r.B + 0.22).put('counter', [...glassCase(2.0, lit), ...top(i)], x, -3.0);
    r.back('booth number', x, 2.95, 1.8, 0.36, ['#1565c0', '#c62828', '#2e7d32', '#6a1b9a', '#ef6c00'][i]).back('booth number lettering', x, 2.95, 1.1, 0.14, '#ffffff', { glow: true }, 0.09); });
  r.put('parts cabinet', drawers(), 5.8, r.B + 0.27);
  r.put('island case', ring(lit, [bx(-0.6, 0.98, 0.8, 0.5, 0.06, 0.3, goods[0]), bx(0.4, 0.98, 0.8, 0.3, 0.12, 0.26, goods[2]), bx(0, 0.98, -0.8, 0.6, 0.08, 0.3, goods[3])]), -3.6, 0.3).put('island case', ring(lit, [bx(-0.5, 0.98, 0.8, 0.4, 0.1, 0.3, goods[1]), bx(0.5, 0.98, 0.8, 0.4, 0.05, 0.3, goods[5])]), 0.6, 0.3);
  const bench = (k: number): Part[] => [...table(0.75, 1.6, 0.76, '#e9e4da'), cy(0, 0.76, -0.6, 0.03, 0.5, '#8a9099'), cy(0.1, 1.24, -0.5, 0.13, 0.04, '#fff7d6', { glow: true }),
    ...(phones ? [bx(-0.05, 0.76, 0.0, 0.2, 0.02, 0.36, '#15171c'), bx(0.14, 0.76, 0.42, 0.16, 0.015, 0.3, '#3fd0ff', { glow: true }), bx(-0.18, 0.76, 0.5, 0.2, 0.06, 0.2, '#fdd835')] : [bx(0, 0.76, 0.35, 0.24, 0.5, 0.5, '#22252b'), bx(0.123, 0.86, 0.35, 0.006, 0.3, 0.36, '#3fd0ff', { glow: true }), ...at(lift(monitor('#9fd8ff'), 0.76), -0.05, -0.2, -P / 2)]),
    bx(0.2, 0.76, -0.25, 0.12, 0.1, 0.12, ['#e53935', '#1e88e5'][k % 2]), ...at(stool('#3b3f4a'), 0.75, 0)];
  r.put('repair bench', bench(0), 4.4, -0.6).put('repair bench', bench(1), 4.4, 1.5);
  r.put('cardboard box', cartons(), -6.3, 2.2).put('cardboard box', cartons(), -6.3, 3.7).put('cardboard box', cartons(), 1.6, 3.8);
  r.put('small cart', [bx(0, 0.12, 0, 0.6, 0.05, 0.9, '#3d85c6'), bx(0, 0.17, -0.42, 0.5, 0.9, 0.04, '#8a9099'), bx(0, 0.17, 0.05, 0.5, 0.4, 0.5, '#c9a36b'), bx(0.02, 0.57, 0.05, 0.44, 0.36, 0.44, '#b98f62'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => cy(i * 0.24, 0, k * 0.36, 0.06, 0.12, '#15171c'))], -1.5, 3.9);
  r.left('ad lightbox', -1.2, 2.2, 2.4, 0.9, phones ? '#00bfa5' : '#2979ff', { glow: true }).left('lightbox lettering', -1.2, 2.2, 1.6, 0.3, '#ffffff', { glow: true }, 0.09);
  r.ceil('hanging sign', [[-3.6, 0.3], [0.6, 0.3]].flatMap(([x, z], i) => [bx(x, 2.75, z, 1.6, 0.4, 0.05, i ? '#c62828' : '#1565c0'), bx(x - 0.6, 3.15, z, 0.02, 0.14, 0.02, '#8a9099'), bx(x + 0.6, 3.15, z, 0.02, 0.14, 0.02, '#8a9099')]));
  r.who(xs[1], -3.69, { staff: true }).who(xs[3], -3.69, { staff: true });
  r.who(-5.6, -1.9, { ry: P }).who(-1.2, -1.95, { ry: P, hold: 'phone' }).who(-3.6, 1.95, { ry: P }).who(0.6, 1.95, { ry: P, hold: 'bag' }).who(3.45, -0.6, { ry: P / 2 });
  r.ex(xs[0], -3.69).ex(xs[2], -3.69).ex(xs[4], -3.69).ex(-3.6, 0.3, { on: true }).ex(0.6, 0.3, { on: true, ry: P });
  r.extras.push({ x: 5.15, z: -0.6, ry: -P / 2, a: 'Sitting', on: true }, { x: 5.15, z: 1.5, ry: -P / 2, a: 'Sitting', on: true });
  r.ex(1.0, -1.9, { ry: P }).ex(3.2, -1.95, { ry: P, hold: 'bag' }).ex(-3.4, -1.9, { ry: P }).ex(3.45, 1.5, { ry: P / 2, hold: 'phone' }).ex(-5.2, 3.0, { walk: [3.4, 3.0], hold: 'bag' }).ex(-2.2, -1.2, { walk: [2.6, -1.2], hold: 'box' });
  return r;
}

/** 小印度的珠宝交易中心：后墙三节亮金色的首饰柜和墙上的壁龛，中间两圈岛柜，验金台和保险柜，一张洽谈的小圆桌；红地毯，吊灯 */
function goldMarket(): Rm {
  const r = new Rm(14, 9); r.own = true; r.wall = '#f6efe2'; r.floor = '#d9cdb8'; r.light = { amb: 1.25, point: 8, tint: '#fff1d0' };
  const lit = '#ffe9a8', S = { wear: 7 };
  r.flat('red runner', -1.0, 0.5, 9.4, 1.5, '#b71c1c');
  [-4.4, -1.2, 2.0].forEach((x, i) => { r.put('jewellery display case', [...glassCase(3.0, lit), ...[-1, 0, 1].flatMap((k) => [cy(k * 0.9, 0.98, 0, 0.09, 0.2, '#263238'), sp(k * 0.9, 1.2, 0, 0.07, '#ffd54f')]), bx(1.3, 0.98, 0.05, 0.22, 0.3, 0.04, '#cfe8f5', { rx: -0.25 })], x, -3.0);
    r.back('wall niche', x, 2.1, 2.4, 1.1, '#3e2723').back('niche light', x, 2.1, 2.0, 0.8, i === 1 ? '#fff3c4' : lit, { glow: true }, 0.09); });
  r.back('gold-letter sign', -1.2, 3.02, 5.0, 0.4, '#8d1c1c').back('sign lettering', -1.2, 3.02, 3.4, 0.16, '#ffd54f', { glow: true }, 0.09);
  r.put('island case', ring(lit, [sp(-0.6, 1.06, 0.8, 0.08, '#ffd54f'), sp(0.5, 1.06, 0.8, 0.08, '#e0e0e0'), sp(0, 1.06, -0.8, 0.08, '#ffd54f')]), -3.4, 0.5).put('island case', ring(lit, [sp(-0.5, 1.06, 0.8, 0.08, '#e0e0e0'), sp(0.6, 1.06, 0.8, 0.08, '#ffd54f')]), 0.9, 0.5);
  r.put('gold testing desk', [...counter(1.8, 0.7, 0.95, '#3e2723', '#d4af37'), bx(-0.5, 1.0, 0, 0.36, 0.08, 0.3, '#cfd3d8'), bx(-0.5, 1.08, 0, 0.3, 0.02, 0.24, '#15171c'), cy(0.3, 1.0, 0, 0.03, 0.32, '#8a9099'), cy(0.42, 1.3, 0.08, 0.1, 0.03, '#fff7d6', { glow: true })], 4.9, -3.2);
  r.put('safe', [bx(0, 0, 0, 0.9, 1.3, 0.7, '#37474f'), bx(0, 0.2, 0.353, 0.7, 0.9, 0.006, '#455a64'), cy(0, 0.6, 0.36, 0.1, 0.03, '#cfd3d8', { rx: P / 2 })], 6.45, -4.05);
  r.put('meeting table', [...round(0.5, 0.74, '#f1e6d0'), cy(0, 0.74, 0, 0.12, 0.02, '#b71c1c'), ...at(chair('#8d1c1c'), -0.85, 0, P / 2), ...at(chair('#8d1c1c'), 0.85, 0, -P / 2)], 4.8, 0.4);
  r.put('Potted plant', plant(1.4), r.L + 0.7, 3.6).put('Potted plant', plant(1.2), 6.3, 3.9);
  r.ceil('pendant light', [[-3.4, 0.5], [0.9, 0.5], [4.8, 0.4]].flatMap(([x, z]) => [bx(x, 2.75, z, 0.02, 0.5, 0.02, '#8a9099'), sp(x, 2.6, z, 0.22, '#fff3c4', { glow: true }), sp(x - 0.25, 2.5, z, 0.1, '#ffe082', { glow: true }), sp(x + 0.25, 2.5, z, 0.1, '#ffe082', { glow: true })]));
  r.who(-4.4, -3.72, { staff: true, ...S }).who(2.0, -3.72, { staff: true, ...S });
  r.who(-4.9, -2.0, { ry: P }).who(-0.8, -2.0, { ry: P }).who(-3.4, 2.2, { ry: P }).who(2.4, -2.0, { ry: P }).sit(3.95, 0.4, P / 2);
  r.ex(-1.2, -3.72, S).ex(-3.4, 0.5, { on: true, ...S }).ex(0.9, 0.5, { on: true, ry: P, ...S }).ex(4.9, -4.0, S).ex(-3.9, -2.0, { ry: P }).ex(1.5, -2.0, { ry: P, hold: 'bag' }).ex(0.9, 2.2, { ry: P }).ex(4.9, -2.3, { ry: P });
  r.exs(5.65, 0.4, -P / 2).ex(6.3, 1.5, { ry: -P / 2, wear: 7, hat: 'cap:#263238' }).ex(-4.6, 3.0, { walk: [2.6, 3.0], hold: 'bag' });
  return r;
}

/** 海鲜市场：后墙两层的鱼缸（亮着蓝光，一格一格），前面三张铺着碎冰的台子（鱼、虾、蟹），右边是干货摊（一袋袋的瑶柱虾米、杆子上挂着的咸鱼），电子秤，泡沫箱，地上是湿的 */
function fishMarket(): Rm {
  const r = new Rm(14, 9); r.own = true; r.wall = '#e8f1f4'; r.floor = '#9fb2ba'; r.light = { amb: 1.2, point: 8, tint: '#eafaff' };
  const A = { wear: 9 };
  const tank = (k: number): Part[] => [bx(0, 0, 0, 2.4, 0.5, 0.7, '#8a9099'), bx(0, 0.5, 0, 2.4, 0.62, 0.7, '#4fc3f7', { glow: true }), bx(0, 1.12, 0, 2.44, 0.08, 0.74, '#8a9099'), bx(0, 1.2, 0, 2.4, 0.62, 0.7, '#29b6f6', { glow: true }), bx(0, 1.82, 0, 2.44, 0.06, 0.74, '#8a9099'),
    ...[0, 1, 2].map((i) => el(-0.7 + i * 0.7, 0.8 + ((i + k) % 2) * 0.72, 0.36, 0.16, 0.06, 0.02, ['#ff8a65', '#eceff1', '#ffd54f'][(i + k) % 3]))];
  [-5.4, -2.8, -0.2, 2.4].forEach((x, i) => r.put('fish tank', tank(i), x, r.B + 0.4));
  const ice = (k: number): Part[] => [bx(0, 0, 0, 2.2, 0.7, 1.0, '#8a9099'), bx(0, 0.7, 0, 2.26, 0.1, 1.06, '#f4f9ff'), ...[0, 1, 2, 3, 4, 5].map((i) => el(-0.8 + (i % 3) * 0.8, 0.86, i < 3 ? -0.22 : 0.22, k === 1 ? 0.12 : 0.24, 0.05, k === 1 ? 0.12 : 0.09, k === 0 ? ['#b0bec5', '#cfd8dc'][i % 2] : k === 1 ? '#ef5350' : '#ff8a65')),
    bx(0.95, 0.8, 0.45, 0.2, 0.14, 0.02, '#fffde7'), bx(-0.9, 0.8, -0.4, 0.3, 0.1, 0.24, '#22252b')];
  [-5.0, -2.2, 0.6].forEach((x, i) => r.put('ice table', ice(i), x, -1.2));
  const sack = (c: string): Part[] => [cy(0, 0, 0, 0.3, 0.5, '#d9c9a3'), cy(0, 0.5, 0, 0.26, 0.06, c)];
  r.put('dried goods stand', [bx(0, 0, -0.4, 2.6, 0.5, 0.5, '#8d6e63'), ...[-0.9, -0.3, 0.3, 0.9].map((x, i) => at(sack(['#ffcc80', '#ef9a9a', '#bcaaa4', '#fff59d'][i]), x, 0.3)).flat(), ...[-0.9, -0.3, 0.3, 0.9].map((x, i) => bx(x, 0.5, -0.4, 0.44, 0.2, 0.36, ['#a1887f', '#ffb74d', '#e6ee9c', '#d7ccc8'][i])),
    bx(-1.25, 0, -0.6, 0.06, 2.1, 0.06, '#8a9099'), bx(1.25, 0, -0.6, 0.06, 2.1, 0.06, '#8a9099'), bx(0, 2.1, -0.6, 2.56, 0.05, 0.05, '#8a9099'), ...[-0.9, -0.45, 0, 0.45, 0.9].map((x) => bx(x, 1.55, -0.6, 0.14, 0.5, 0.03, '#bca58a'))], 5.0, -3.3);
  r.put('dried goods stand', [bx(0, 0, 0, 2.2, 0.75, 0.9, '#8d6e63'), bx(0, 0.75, 0, 2.26, 0.04, 0.96, '#cfd8dc'), ...[0, 1, 2, 3, 4, 5].map((i) => bx(-0.72 + (i % 3) * 0.72, 0.79, i < 3 ? -0.22 : 0.22, 0.56, 0.12, 0.34, ['#ffcc80', '#bcaaa4', '#ef9a9a', '#fff59d', '#d7ccc8', '#ffb74d'][i]))], 4.9, 0.3);
  r.put('foam box', [bx(0, 0, 0, 0.8, 0.45, 0.55, '#f4f9ff'), bx(0.04, 0.45, 0, 0.7, 0.4, 0.5, '#e3f2fd'), bx(0.9, 0, 0.03, 0.7, 0.4, 0.5, '#f4f9ff')], -6.2, 3.6).put('foam box', [bx(0, 0, 0, 0.8, 0.45, 0.55, '#f4f9ff'), bx(0.02, 0.45, 0, 0.72, 0.4, 0.5, '#e3f2fd')], 2.9, 3.8);
  r.put('water bucket', [cy(0, 0, 0, 0.24, 0.42, '#1e88e5'), cy(0.6, 0, 0.1, 0.24, 0.42, '#e53935'), cy(0.3, 0, 0.45, 0.26, 0.34, '#43a047')], -3.4, 3.72);
  r.flat('water stain', -2.2, 0.6, 3.0, 1.0, '#8aa3ad').flat('water stain', 1.6, 2.4, 2.0, 0.8, '#8aa3ad').left('price board', 0.8, 2.0, 2.2, 0.9, '#01579b').left('price lettering', 0.8, 2.0, 1.6, 0.3, '#ffffff', { glow: true }, 0.09);
  r.ceil('stall light', [-5.0, -2.2, 0.6, 4.9].map((x) => sp(x, 2.75, -1.0, 0.15, '#fff3c4', { glow: true })));
  r.who(-5.0, -2.2, { staff: true, ...A }).who(0.6, -2.2, { staff: true, ...A });
  r.who(-5.0, -0.2, { ry: P }).who(-1.8, -0.2, { ry: P, hold: 'bag' }).who(1.0, -0.2, { ry: P }).who(4.9, 1.35, { ry: P }).who(3.0, -1.6, { ry: P / 2 });
  r.ex(-2.2, -2.2, A).ex(4.6, -2.4, A).ex(4.9, -0.65, { ...A, a: 'Clapping' }).ex(-5.9, -0.25, { ry: P, hold: 'basket' }).ex(-2.9, -0.25, { ry: P }).ex(0.0, -0.25, { ry: P, hold: 'basket' }).ex(5.9, 1.4, { ry: P, hold: 'bag' })
    .ex(-6.0, 2.2, { walk: [2.4, 2.2], hold: 'basket' }).ex(1.6, 3.1, { walk: [-4.3, 3.1], hold: 'box', ...A });
  return r;
}

/** 物流园的仓库：三排顶到梁的高货架（一层层的栈板和纸箱），一条分拣的传送带（包裹一个个往前走），后墙的卸货口倒着一辆货车，叉车在黄线里来回跑，笼车，打包台。黄背心、安全帽 */
function warehouse(): Rm {
  const r = new Rm(16, 10, 5.4); r.own = true; r.wall = '#dfe3e6'; r.floor = '#a9b0b6'; r.light = { amb: 1.2, point: 10, tint: '#f7fbff' };
  const V = { wear: 2, hat: 'helmet:#fdd835' }, box = ['#c9a36b', '#b98f62', '#d7c19a', '#c9a36b', '#8fb0d6'];
  const rack = (n: number): Part[] => { const len = n * 1.3, out: Part[] = [];
    for (let i = 0; i <= n; i += n / 2) for (const k of [-1, 1]) out.push(bx(-len / 2 + i * 1.3, 0, k * 0.5, 0.1, 3.9, 0.1, '#1565c0'));
    for (const y of [1.25, 2.55]) for (const k of [-1, 1]) out.push(bx(0, y, k * 0.5, len, 0.12, 0.08, '#ff8f00'));
    for (let i = 0; i < n; i++) for (const [j, y] of [[0, 0], [1, 1.37], [2, 2.67]] as [number, number][]) { const x = -len / 2 + 0.65 + i * 1.3; out.push(bx(x, y, 0, 1.1, 0.12, 1.0, '#a67c52'), bx(x, y + 0.12, 0, 1.0, 0.5 + ((i + j) % 3) * 0.15, 0.9, box[(i * 2 + j) % 5])); }
    return out; };
  r.put('tall rack', rack(4), 2.8, -4.3).put('tall rack', rack(4), 3.6, -1.6).put('tall rack', rack(4), 3.6, 0.9);
  r.back('loading dock', -4.8, 1.6, 3.0, 3.2, '#263238').back('loading dock', -1.2, 1.6, 2.4, 3.2, '#37474f').back('slogan banner', -3.0, 4.4, 6.4, 0.5, '#c62828').back('slogan lettering', -3.0, 4.4, 4.6, 0.18, '#ffe082', {}, 0.09);
  r.put('delivery truck', [bx(0, 0.9, 0, 2.5, 2.4, 1.3, '#eceff1'), bx(0, 1.0, 0.1, 2.3, 2.2, 1.14, '#455a64'), bx(-1.35, 0.9, 0.95, 0.06, 2.4, 0.9, '#cfd8dc', { ry: 0.5 }), bx(1.35, 0.9, 0.95, 0.06, 2.4, 0.9, '#cfd8dc', { ry: -0.5 }), bx(0, 0.5, 0.6, 2.5, 0.4, 0.14, '#263238'),
    wheel(-0.95, 0.42, 0.2, 0.42, 0.3, '#15171c'), wheel(0.95, 0.42, 0.2, 0.42, 0.3, '#15171c'), bx(-0.5, 1.0, 0.3, 0.8, 0.6, 0.6, box[0]), bx(0.45, 1.0, 0.3, 0.7, 0.9, 0.6, box[1]), bx(-0.5, 1.6, 0.3, 0.7, 0.5, 0.56, box[2])], -4.8, -4.25);
  r.put('conveyor belt', [...conveyor(6.2), bx(-2.2, 0.83, -0.4, 0.5, 0.5, 0.1, '#ffb300'), bx(1.4, 0.83, -0.4, 0.5, 0.5, 0.1, '#ffb300'), bx(0, 0.86, -0.36, 6.1, 0.1, 0.03, '#8a9099')], -4.1, 0.6);
  const parcel = (k: number): Part[] => [bx(0, 0, 0, 0.44, 0.3 + (k % 2) * 0.1, 0.4, box[k]), bx(0, 0.3 + (k % 2) * 0.1, 0, 0.06, 0.004, 0.41, '#8d6e63')];
  r.move(parcel(0), [-7.0, 0.83, 0.6], [-1.2, 0.83, 0.6], 16, { n: 3 }).move(parcel(1), [-7.0, 0.83, 0.6], [-1.2, 0.83, 0.6], 16, { n: 3, off: 0.5 }); /* 两组错开半格：一条线上六个包裹 */
  const cage = (k: number): Part[] => [bx(0, 0.14, 0, 0.9, 0.05, 0.7, '#8a9099'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => bx(i * 0.43, 0.14, j * 0.33, 0.04, 1.3, 0.04, '#8a9099')), bx(0, 0.19, 0, 0.7, 0.4, 0.5, box[k % 5]), bx(0.05, 0.59, 0, 0.6, 0.3, 0.45, box[(k + 2) % 5]), bx(-0.05, 0.89, 0, 0.5, 0.26, 0.4, box[(k + 1) % 5])];
  [-6.6, -5.3, -4.0].forEach((x, i) => r.put('roll cage', cage(i), x, 3.6));
  r.put('packing table', [...table(2.0, 0.8, 0.85, '#d7c19a'), bx(-0.5, 0.85, 0, 0.5, 0.34, 0.44, box[0]), cy(0.3, 0.85, 0.1, 0.09, 0.07, '#bca58a'), bx(0.7, 0.85, -0.1, 0.3, 0.2, 0.3, '#15171c')], -1.3, -2.6);
  r.flat('forklift lane', 2.9, 3.5, 7.4, 1.9, '#8d949a', 0.006).flat('forklift lane edge', 2.9, 2.5, 7.4, 0.1, '#f2c200').flat('forklift lane edge', 2.9, 4.5, 7.4, 0.1, '#f2c200');
  /* 叉车：朝 +x 开，叉上一块栈板一箱货；司机是几块方的 */
  const fork: Part[] = [bx(0, 0.2, 0, 1.5, 0.7, 0.95, '#fdd835'), bx(-0.55, 0.9, 0, 0.4, 0.5, 0.9, '#f9a825'), bx(0.72, 0.1, 0, 0.1, 2.2, 0.8, '#37474f'), bx(1.25, 0.14, -0.25, 1.0, 0.05, 0.1, '#37474f'), bx(1.25, 0.14, 0.25, 1.0, 0.05, 0.1, '#37474f'),
    ...[[-0.6, -0.42], [0.55, -0.42], [-0.6, 0.42], [0.55, 0.42]].map(([x, z]) => bx(x, 0.9, z, 0.05, 1.15, 0.05, '#263238')), bx(-0.02, 2.05, 0, 1.3, 0.05, 0.95, '#263238'),
    ...[[-0.45, -0.5], [0.45, -0.5], [-0.45, 0.5], [0.45, 0.5]].map(([x, z]) => cy(x, 0.24, z, 0.24, 0.14, '#15171c', { rx: P / 2 })), bx(0, 0.9, 0, 0.36, 0.5, 0.4, '#fdd835'), sp(0, 1.56, 0, 0.15, '#eab98f'), sp(0, 1.66, 0, 0.16, '#ffffff'),
    bx(1.3, 0.19, 0, 0.9, 0.1, 0.8, '#a67c52'), bx(1.3, 0.29, 0, 0.8, 0.6, 0.7, box[0])];
  r.move(fork, [0.2, 0, 3.5], [4.6, 0, 3.5], 18, { mode: 'stop' });
  r.ceil('high bay light', [[-4, -2], [-4, 2.4], [0.5, 0], [4.5, -2.6], [4.5, 2.6]].flatMap(([x, z]) => [cy(x, 4.7, z, 0.3, 0.3, '#455a64'), cy(x, 4.66, z, 0.24, 0.04, '#f7fbff', { glow: true })]));
  r.put('fire extinguisher', [cy(0, 0, 0, 0.11, 0.5, '#d32f2f'), cy(0, 0.5, 0, 0.04, 0.1, '#22252b')], r.L + 0.25, -1.2);
  r.who(-1.3, -1.75, { staff: true, ry: P, ...V }).who(-5.6, 1.55, { staff: true, ry: P, a: 'Clapping', ...V });
  r.who(-3.4, 1.55, { ry: P, ...V }).who(-1.7, 2.9, { hold: 'phone' }).who(-2.4, -0.6, { ...V }).who(0.6, -2.9, { ry: P / 2, ...V }).who(-7.0, -1.9, { ry: P / 2 });
  r.ex(-4.5, 1.55, { ry: P, a: 'Clapping', ...V }).ex(-2.3, 1.55, { ry: P, ...V }).ex(-6.6, -0.35, { ry: 0, ...V }).ex(-4.8, -2.45, { walk: [-4.8, -0.35], hold: 'box', ...V }).ex(-2.85, -2.45, { walk: [-2.85, -0.35], hold: 'box', ...V })
    .ex(1.2, -2.95, { walk: [5.8, -2.95], ...V }).ex(-1.9, 3.6, { ry: P / 2, ...V }).ex(6.9, -0.4, { ry: -P / 2, ...V });
  return r;
}

/** 汽修厂：左边的举升机把一辆车顶在半空（师傅站在车底下），中间一辆车掀着引擎盖，后墙的工具柜、工作台和一墙的扳手，机油桶，一摞摞轮胎，空压机；右前是接待的柜台和等候椅 */
function garage(): Rm {
  const r = new Rm(15, 9, 4.4); r.own = true; r.wall = '#e3e6e8'; r.floor = '#8f979d'; r.light = { amb: 1.2, point: 9, tint: '#f7fbff' };
  const T = { wear: 4, hat: 'cap:#263238' };
  r.flat('bay marking', -4.6, -1.2, 3.6, 5.0, '#7f878d', 0.006).flat('bay marking', -0.5, -1.0, 2.6, 5.0, '#7f878d', 0.006).flat('oil stain', -0.9, 2.3, 1.0, 0.6, '#5f666b').flat('oil stain', -5.2, 2.0, 0.7, 0.5, '#5f666b');
  r.put('car lift', [bx(-1.55, 0, 0, 0.26, 3.1, 0.34, '#f9a825'), bx(1.55, 0, 0, 0.26, 3.1, 0.34, '#f9a825'), bx(0, 3.1, 0, 3.36, 0.14, 0.2, '#f9a825'), bx(-0.95, 1.9, -0.7, 1.0, 0.08, 0.14, '#263238'), bx(0.95, 1.9, -0.7, 1.0, 0.08, 0.14, '#263238'),
    bx(-0.95, 1.9, 0.7, 1.0, 0.08, 0.14, '#263238'), bx(0.95, 1.9, 0.7, 1.0, 0.08, 0.14, '#263238'), ...lift(car('#1e88e5'), 1.72)], -4.6, -1.2);
  r.put('service bay', [...car('#b0bec5'), bx(0, 1.02, 1.62, 1.5, 0.05, 1.0, '#b0bec5', { rx: 0.95 }), bx(0, 0.78, 1.5, 1.2, 0.2, 0.7, '#37474f'), cy(0.3, 0.98, 1.5, 0.12, 0.08, '#ff7043')], -0.5, -1.2);
  r.put('tool cabinet', [bx(0, 0, 0, 1.4, 1.5, 0.6, '#c62828'), ...[0, 1, 2, 3, 4].map((i) => bx(0, 0.12 + i * 0.27, 0.303, 1.24, 0.21, 0.006, '#e53935')), ...[0, 1, 2, 3, 4].map((i) => bx(0, 0.2 + i * 0.27, 0.31, 0.5, 0.03, 0.01, '#cfd3d8')), bx(0, 1.5, 0, 1.44, 0.05, 0.64, '#22252b')], 2.6, r.B + 0.34);
  r.put('workbench', [...table(2.2, 0.8, 0.9, '#8d6e63', '#37474f'), bx(-0.7, 0.9, 0, 0.3, 0.2, 0.3, '#37474f'), bx(-0.7, 1.1, 0.05, 0.12, 0.1, 0.4, '#8a9099'), bx(0.2, 0.9, 0, 0.5, 0.26, 0.4, '#546e7a'), cy(0.8, 0.9, 0.1, 0.08, 0.2, '#fdd835')], 4.9, r.B + 0.45);
  for (let i = 0; i < 7; i++) r.back('tool', 3.9 + i * 0.34, 2.0 + (i % 2) * 0.12, 0.1, 0.5 - (i % 3) * 0.08, ['#8a9099', '#cfd3d8', '#e53935'][i % 3], {}, 0.09); r.back('tool wall', 4.9, 2.05, 2.6, 0.95, '#6d4c41');
  r.put('oil drum', [cy(0, 0, 0, 0.3, 0.9, '#1565c0'), cy(0, 0.9, 0, 0.26, 0.03, '#0d47a1'), cy(0, 0, 0.72, 0.3, 0.9, '#2e7d32'), cy(0, 0.9, 0.72, 0.26, 0.03, '#1b5e20')], 6.95, -3.3);
  r.put('tire', [...tyres(4), ...at(tyres(3), 0.75, 0.1)], r.L + 0.45, 2.3).put('tire', tyres(2), 1.4, 0.9);
  r.put('air compressor', [cy(0, 0.25, 0, 0.26, 0.9, '#c62828', { rz: P / 2 }), bx(0, 0.72, 0, 0.5, 0.3, 0.3, '#37474f'), bx(-0.3, 0, 0, 0.06, 0.26, 0.4, '#22252b'), bx(0.3, 0, 0, 0.06, 0.26, 0.4, '#22252b')], -6.9, -3.9);
  r.put('floor jack', [bx(0, 0, 0, 0.3, 0.14, 0.7, '#e53935'), bx(0, 0.14, -0.2, 0.06, 0.5, 0.06, '#22252b', { rx: 0.6 })], 1.4, -0.4);
  r.put('checkout counter', [...counter(1.8, 0.6, 1.0, '#eceff1', '#1565c0'), bx(0.4, 1.05, 0, 0.3, 0.24, 0.26, '#15171c'), bx(-0.4, 1.05, 0, 0.3, 0.02, 0.22, '#ffffff')], 5.3, 0.3).put('waiting chair', waitRow(3, '#3d85c6'), 4.6, 4.0, P).put('water cooler', waterCooler(), 6.9, 4.15);
  r.back('signboard', -2.4, 3.6, 7.0, 0.6, '#1565c0').back('sign lettering', -2.4, 3.6, 5.0, 0.22, '#ffffff', { glow: true }, 0.09).right('price board', -1.6, 2.1, 1.8, 1.0, '#c62828').right('price lettering', -1.6, 2.2, 1.2, 0.2, '#ffffff', {}, 0.09);
  r.ceil('linear light', [-4.6, -0.5, 4.2].map((x) => bx(x, 4.25, -0.6, 0.3, 0.06, 4.6, '#f7fbff', { glow: true })));
  r.stand.push({ x: -4.6, z: -0.5, ry: P, on: true, staff: true, hold: 'wrench', ...T }); r.who(-0.5, 1.6, { staff: true, ry: P, a: 'Clapping', ...T });
  r.who(5.3, 1.25, { ry: P }).who(0.9, 2.6, { ry: P }).who(-2.6, 2.4, { ry: P }).sit(4.6, 4.0, P).who(-6.6, 0.6, { ry: P / 2 });
  r.ex(4.9, -3.2, { ry: P, a: 'Clapping', hold: 'wrench', ...T }).ex(5.3, -0.5, { wear: 6 }).exs(5.16, 4.0, P).ex(2.6, -3.3, { ry: P, ...T }).ex(-5.6, 3.3, { walk: [0.9, 3.4], hold: 'wrench', ...T }).ex(1.4, -2.3, { ry: -P / 2, ...T });
  return r;
}

/** 人才市场的招工大厅：后墙一排五个招聘窗口（玻璃后面坐着招工的），墙上贴满招工单，中间三张面试桌（一问一答），塑料凳上坐着等活的年轻人，门口的登记台 */
function jobsHall(): Rm {
  const r = new Rm(14, 9, 3.6); r.own = true; r.wall = '#eef0ea'; r.floor = '#c4c9c2'; r.light = { amb: 1.2, point: 8, tint: '#fbfff4' };
  const S = { wear: 6 }, wx = [-5.6, -3.6, -1.6, 0.4, 2.4];
  r.put('service window', [...counter(10.2, 0.7, 1.05, '#f4f4f1', '#2e7d32'), ...[-5, -3, -1, 1, 3, 5].map((x) => bx(x, 1.1, 0, 0.05, 0.9, 0.6, '#8a9099')), bx(0, 1.1, -0.2, 10.1, 0.86, 0.02, '#cfe8f5'),
    ...wx.map((x) => bx(x + 1.6 + 0.5, 1.1, 0.1, 0.3, 0.22, 0.26, '#15171c'))], -1.6, -3.3);
  wx.forEach((x, i) => r.back('window number', x, 2.75, 1.5, 0.36, i % 2 ? '#1565c0' : '#c62828').back('window number lettering', x, 2.75, 0.9, 0.14, '#ffffff', { glow: true }, 0.09));
  r.back('banner', -1.6, 3.28, 9.6, 0.4, '#c62828').back('banner lettering', -1.6, 3.28, 7.0, 0.14, '#ffe082', {}, 0.09);
  for (let i = 0; i < 8; i++) r.left('job posting', -3.2 + (i % 4) * 1.5, 2.2 - Math.floor(i / 4) * 0.95, 1.2, 0.8, ['#fff59d', '#ffffff', '#ffccbc', '#c8e6c9'][i % 4], {}, 0.05);
  const stand = (c: string): Part[] => [bx(0, 0.5, 0, 1.3, 1.4, 0.06, '#f4f4f1'), bx(0, 1.5, 0.033, 1.1, 0.3, 0.006, c), bx(0, 0.75, 0.033, 1.0, 0.6, 0.006, '#fff59d'), bx(-0.55, 0, 0, 0.06, 0.5, 0.5, '#8a9099'), bx(0.55, 0, 0, 0.06, 0.5, 0.5, '#8a9099')];
  [[-5.9, -0.6], [-5.9, 1.1], [-5.9, 2.8]].forEach(([x, z], i) => r.put('job board', stand(['#c62828', '#1565c0', '#2e7d32'][i]), x, z, P / 2));
  const desk = (): Part[] => [...table(1.2, 0.6, 0.74, '#e9e4da'), bx(0, 0.74, -0.1, 0.3, 0.02, 0.22, '#ffffff'), bx(0.4, 0.74, 0.1, 0.1, 0.14, 0.02, '#c62828'), ...at(chair('#3b3f4a'), 0, -0.62), ...at(chair('#3d85c6'), 0, 0.62, P)];
  [0.2, 2.6, 5.0].forEach((x) => r.put('interview table', desk(), x, 0.3));
  const sx = [-3.1, -2.2, -1.3, -0.4], sz = [2.5, 3.5];
  sz.forEach((z, i) => sx.forEach((x, k) => r.put('plastic stool', stool((i + k) % 2 ? '#e53935' : '#1e88e5'), x, z)));
  r.put('sign-in desk', [...counter(1.6, 0.6, 1.0, '#f4f4f1', '#2e7d32'), bx(0.3, 1.05, 0, 0.3, 0.02, 0.22, '#ffffff'), cy(-0.4, 1.05, 0, 0.04, 0.14, '#1565c0')], 4.9, 3.5).put('queue ticket machine', kiosk('#2e7d32'), 4.1, -2.2).put('water cooler', waterCooler(), r.L + 0.4, 4.1);
  r.ceil('linear light', [-3.5, 2.5].map((x) => bx(x, 3.42, 0.4, 0.3, 0.06, 4.6, '#f7fbff', { glow: true })));
  r.who(wx[1], -4.05, { staff: true, ...S }).who(4.9, 2.6, { staff: true, ry: 0, ...S });
  r.who(wx[0], -2.3, { ry: P }).who(wx[3], -2.3, { ry: P, hold: 'phone' }).sit(sx[1], sz[0]).sit(sx[2], sz[1], P, { hold: 'phone' }).sit(0.2, 0.92).who(-4.9, 1.1, { ry: -P / 2 });
  r.ex(wx[0], -4.05, S).ex(wx[2], -4.05, S).ex(wx[3], -4.05, S).ex(wx[4], -4.05, S).ex(wx[1], -2.3, { ry: P }).ex(wx[2], -2.3, { ry: P, hold: 'bag' }).ex(wx[4], -2.3, { ry: P });
  r.exs(0.2, -0.32, 0, S).exs(2.6, -0.32, 0, S).exs(5.0, -0.32, 0, S).exs(2.6, 0.92).exs(5.0, 0.92);
  r.exs(sx[0], sz[0]).exs(sx[3], sz[0], P, { hold: 'phone' }).exs(sx[0], sz[1], P, { hold: 'phone' }).exs(sx[1], sz[1]).exs(sx[3], sz[1]).ex(-4.9, -0.6, { ry: -P / 2 }).ex(-4.75, 3.3, { walk: [-4.75, -1.6], hold: 'bag' }).ex(2.0, 3.2, { hold: 'phone' });
  return r;
}

// ── 2026-11-27：机场自己的屋子（都是 hall 的变体，自带背景人）。共同的样子：白墙、浅灰地、后墙高处一排六边形的发亮小窗 ──
/** 后墙高处那一排六边形的发亮小窗（地图上那座航站楼的屋顶就是这个花样）：一个六边形是三块转了 0、60、120 度的长方形叠出来的。y 是这一排的中心高度，上下各占 0.37 米 */
function hexRow(r: Rm, y: number, n = 7, gap = 2.2): void {
  r.items.push({ n: 'hexagonal skylight', layer: 'wall', parts: Array.from({ length: n }, (_, k) => [0, 1, 2].map((j): Part => ({ g: 'box', p: [(k - (n - 1) / 2) * gap, y, r.B + 0.015], s: [0.42, 0.727, 0.03], c: '#dff1ff', glow: true, rz: (j * P) / 3 }))).flat() });
}
/** 一只立着的拉杆箱 */
const suitcase = (c: string): Part[] => [bx(0, 0.06, 0, 0.4, 0.6, 0.26, c), bx(0, 0.66, 0, 0.2, 0.3, 0.03, '#8a9099'), cy(-0.14, 0, 0, 0.04, 0.06, '#15171c'), cy(0.14, 0, 0, 0.04, 0.06, '#15171c')];

/** Glazed boarding lounge with two staffed counters and six rows of seats facing the apron. */
function gateHall(): Rm {
  const r = new Rm(17, 10, 6); r.own = true; r.lamp = false; r.wall = '#f4f6f8'; r.floor = '#d9dde2'; r.light = { amb: 1.25, point: 9, tint: '#f7fbff' };
  const U = { wear: 4 }, BL = '#1565c0', c1 = 1.0, c2 = 5.4, seatX = (c: number, k: number) => +(c + (k - 2.5) * 0.56).toFixed(2);
  // The rear wall is glazed in RoomShell. Frame it here, leaving the apron visible through it.
  r.items.push({ n: 'floor-to-ceiling window', layer: 'std', parts: [bx(0, 0, r.B + 0.06, 16.6, 0.3, 0.12, '#d9e0e5')] });
  r.back('window header', 0, 4.9, 16.8, 0.12, '#edf0f2', {}, 0.12);
  for (let k = 0; k < 9; k++) r.back('window mullion', -8.3 + k * 2.075, 2.55, 0.08, 4.5, '#f4f4f1', {}, 0.14);
  for (const y of [0.3, 3.4, 4.8]) r.back('window mullion', 0, y, 16.68, 0.08, '#f4f4f1', {}, 0.14);
  hexRow(r, 5.42);
  r.back('boarding door', -7.3, 1.3, 1.3, 2.4, '#3d4853', {}, 0.16).back('boarding door', -7.3, 2.62, 1.5, 0.24, BL, { glow: true }, 0.18);
  r.ceil('boarding gate sign', [bx(-4.1, 3.1, -2.9, 2.4, 0.6, 0.1, '#1a237e'), bx(-4.7, 3.22, -2.847, 0.7, 0.36, 0.006, '#ffb300', { glow: true }), bx(-3.6, 3.3, -2.847, 1.1, 0.12, 0.006, '#ffffff', { glow: true }), bx(-5.1, 3.7, -2.9, 0.03, 2.3, 0.03, '#8a9099'), bx(-3.1, 3.7, -2.9, 0.03, 2.3, 0.03, '#8a9099')])
    .ceil('linear light', [-5, 0, 5].map((x) => bx(x, 5.9, 0.5, 0.3, 0.06, 6.4, '#f7fbff', { glow: true })));
  /* 航空公司的牌子是不带字的色块 */
  r.left('airline sign', -1.6, 2.7, 1.8, 0.7, '#c62828', { glow: true }).left('airline sign', 0.8, 2.7, 1.8, 0.7, '#2e7d32', { glow: true }).left('airline sign', 3.2, 2.7, 1.8, 0.7, '#6a1b9a', { glow: true }).right('exit sign', 3.0, 2.75, 1.3, 0.36, '#2e7d32', { glow: true });
  const desk = (): Part[] => [bx(0, 0, 0, 1.4, 1.05, 0.6, '#e9edf0'), bx(0, 1.05, 0, 1.46, 0.04, 0.66, BL), bx(0, 0.35, 0.303, 1.0, 0.4, 0.006, BL), ...at(lift(monitor('#9fd8ff'), 1.09), -0.3, 0, P), bx(0.4, 1.09, 0.05, 0.16, 0.1, 0.2, '#22252b')];
  for (const x of [-5.3, -2.9]) r.put('gate counter', desk(), x, -3.7);
  for (const x of [-6.5, -4.1, -1.7]) r.put('queue barrier', ropeLine(2.2, BL), x, -1.7, P / 2);
  /* 后两排朝着窗外的飞机，最前一排朝镜头 */
  for (const c of [c1, c2]) r.put('gate seat', waitRow(6, '#3d6fb4'), c, -2.5, P).put('gate seat', waitRow(6, '#3d6fb4'), c, -0.3, P).put('gate seat', waitRow(6, '#3d6fb4'), c, 2.0);
  const charger = (): Part[] => [bx(0, 0, 0, 0.3, 1.3, 0.3, '#eceff1'), bx(0, 1.3, 0, 0.36, 0.05, 0.36, BL), bx(0, 0.75, 0.153, 0.2, 0.34, 0.006, '#39e58c', { glow: true }), bx(0, 0.4, 0.153, 0.2, 0.1, 0.006, '#22252b')];
  r.put('charging station', charger(), 3.2, -4.0).put('charging station', charger(), 7.9, -1.2, -P / 2).put('Potted plant', plant(1.3), -7.7, 4.2).put('Potted plant', plant(1.3), 7.6, -4.2).put('water cooler', waterCooler(), r.L + 0.3, -2.0, P / 2);
  [[2.98, -2.5], [-0.98, -0.3], [7.4, 2.0]].forEach(([x, z], i) => r.put('suitcase', suitcase(['#c62828', '#1565c0', '#fdd835'][i]), x, z));
  /* 人：一号柜台后面是窗口工作人员，引导员站在队尾旁边；二号柜台后面那位是背景人。排队的朝着柜台，后两排坐着的朝着窗 */
  r.who(-5.3, -4.45, { staff: true, ...U }).who(-1.0, -3.4, { staff: true, ...U });
  r.who(-5.3, -2.6, { ry: P }).sit(seatX(c1, 2), -2.52).sit(seatX(c2, 4), -0.32, P, { hold: 'phone' }).sit(seatX(c1, 5), 2.02, 0).who(4.4, -4.2, { ry: P }).who(-2.9, -2.6, { ry: P, hold: 'bag' });
  r.ex(-2.9, -4.45, U).ex(-5.3, -1.8, { ry: P, hold: 'bag' }).ex(-5.3, -1.0, { ry: P, hold: 'phone' }).ex(-2.9, -1.8, { ry: P }).ex(1.2, -4.1, { ry: P, hold: 'phone' });
  r.exs(seatX(c1, 0), -2.52).exs(seatX(c1, 4), -2.52).exs(seatX(c2, 1), -2.52).exs(seatX(c2, 3), -2.52, P, { hold: 'phone' }).exs(seatX(c2, 5), -2.52).exs(seatX(c1, 1), -0.32).exs(seatX(c1, 3), -0.32, P, { hold: 'cup' }).exs(seatX(c2, 0), -0.32).exs(seatX(c2, 2), -0.32)
    .exs(seatX(c1, 0), 2.02, 0).exs(seatX(c1, 2), 2.02, 0, { hold: 'phone' }).exs(seatX(c2, 1), 2.02, 0).exs(seatX(c2, 4), 2.02, 0);
  r.ex(-6.5, 3.6, { walk: [6.0, 3.8], hold: 'bag' }).ex(7.2, 0.9, { walk: [-7.0, 1.0], hold: 'phone' });
  return r;
}

/**
 * 机场的到达大厅：后面两条行李转盘（箱子从一头的挡帘里出来、转到另一头的挡帘里去），后墙一块航班屏和一块行李提取的黄牌；中间一道接机栏杆，
 * 栏杆外面站着举手机、拎袋子等人的；右边问询台，靠右墙一排行李车；前面一张长椅，两盆绿植。左墙上一个通道口，是从登机口那边走过来的。
 */
function arrivalsHall(): Rm {
  const r = new Rm(15, 9, 4.2); r.own = true; r.lamp = false; r.wall = '#f4f6f8'; r.floor = '#d9dde2'; r.light = { amb: 1.25, point: 9, tint: '#f7fbff' };
  const U = { wear: 4 }, BL = '#1565c0', cz = -2.3, L = 4.2;
  hexRow(r, 3.75);
  r.back('flight screen', -3.4, 2.5, 4.4, 1.1, '#101418'); for (let i = 0; i < 4; i++) r.back('flight screen lettering', -3.4, 2.83 - i * 0.22, 4.0, 0.09, ['#ffb300', '#39e58c', '#ffb300', '#ff5a36'][i], { glow: true }, 0.09);
  r.back('baggage sign', 2.6, 2.55, 2.6, 0.6, '#fdd835').back('baggage sign lettering', 2.6, 2.55, 1.8, 0.2, '#15171c', {}, 0.09);
  r.left('passage', -2.6, 1.2, 1.8, 2.4, '#3d4853', {}, 0.12).left('passage sign', -2.6, 2.75, 1.8, 0.36, '#fdd835', { glow: true }, 0.14).right('exit sign', -1.0, 2.75, 1.4, 0.36, '#2e7d32', { glow: true });
  r.ceil('linear light', [-4.5, 0, 4.5].map((x) => bx(x, 4.1, 0.3, 0.3, 0.06, 6.0, '#f7fbff', { glow: true })));
  /* 行李转盘：底座、黑皮带、中间一道斜脊，两头各一个罩子挂着挡帘。箱子平躺着在前面那一半皮带上走，从右边罩子里出来、钻进左边罩子 */
  const carousel = (): Part[] => [bx(0, 0, 0, L, 0.42, 1.5, '#9aa3ab'), bx(0, 0.42, 0, L - 0.1, 0.03, 1.4, '#2b2f36'), bx(0, 0.45, 0, L - 1.6, 0.22, 0.5, '#cfd3d8'),
    ...[-1, 1].flatMap((s) => [bx(s * (L / 2 - 0.35), 0.45, 0, 0.7, 0.8, 1.5, '#b0b6bd'), bx(s * (L / 2 - 0.71), 0.5, 0, 0.02, 0.6, 1.2, '#22252b')])];
  const bag = (c: string): Part[] => [bx(0, 0, 0, 0.5, 0.2, 0.34, c)];
  for (const [cx, c1, c2] of [[-4.2, '#c62828', '#1565c0'], [1.6, '#fdd835', '#22252b']] as const) {
    r.put('baggage carousel', carousel(), cx, cz);
    /* 一条转盘两组箱子，每组两只，错开四分之一圈：四只箱子隔得一样远，两种颜色交替着出来 */
    const a: V3 = [cx + L / 2 - 0.35, 0.45, cz + 0.45], b: V3 = [cx - L / 2 + 0.35, 0.45, cz + 0.45];
    r.move(bag(c1), a, b, 16, { mode: 'loop', n: 2 }).move(bag(c2), a, b, 16, { mode: 'loop', n: 2, off: 0.5 });
  }
  /* 接机栏杆：上下两道横杆，一排立柱 */
  const rail = (len: number): Part[] => { const n = Math.round(len / 1.5) + 1;
    return [bx(0, 1.0, 0, len, 0.06, 0.06, '#cfd3d8'), bx(0, 0.5, 0, len, 0.04, 0.04, '#cfd3d8'), ...Array.from({ length: n }, (_, k) => -len / 2 + (k * len) / (n - 1)).flatMap((x) => [cy(x, 0, 0, 0.035, 1.0, '#9aa0a8'), cy(x, 0, 0, 0.13, 0.02, '#9aa0a8')])]; };
  r.put('arrivals railing', rail(9.0), -2.1, 0.9);
  r.put('info desk', [...counter(1.8, 0.7, 1.05, '#e9edf0', BL), ...at(lift(monitor('#9fd8ff'), 1.1), -0.4, -0.1, P), cy(0.7, 1.1, -0.2, 0.03, 1.0, '#8a9099'), bx(0.7, 2.1, -0.2, 0.5, 0.5, 0.06, BL, { glow: true }), bx(0.7, 2.18, -0.167, 0.08, 0.3, 0.006, '#ffffff', { glow: true })], 5.3, -0.6);
  /* 一排套在一起的行李车 */
  const cart = (dz: number): Part[] => [bx(0, 0.12, dz, 0.56, 0.04, 0.9, '#8a9099'), bx(0, 0.16, dz - 0.43, 0.56, 0.7, 0.04, '#8a9099'), bx(-0.26, 0.16, dz + 0.43, 0.03, 0.86, 0.03, '#8a9099'), bx(0.26, 0.16, dz + 0.43, 0.03, 0.86, 0.03, '#8a9099'),
    bx(0, 1.02, dz + 0.43, 0.6, 0.05, 0.05, BL), ...[-1, 1].map((s) => cy(s * 0.22, 0, dz + 0.3, 0.06, 0.12, '#15171c'))];
  r.put('luggage cart', [0, -0.3, -0.6, -0.9].flatMap(cart), 6.95, -2.6);
  r.put('seating bench', benchBack(2.0, '#3d6fb4'), -5.2, 3.7, P).put('Potted plant', plant(1.0), -6.95, 3.95).put('Potted plant', plant(1.0), -7.0, -4.0);
  /* 人：问询台后面是窗口工作人员（夜里只有他），引导员站在栏杆的出口；转盘前后等箱子的，栏杆外面接机的都朝着里面 */
  r.who(5.3, -1.4, { staff: true, ...U }).who(3.3, 0.35, { staff: true, ry: -P / 2, ...U });
  r.who(-3.6, -1.15, { ry: P, hold: 'phone' }).who(2.4, -1.15, { ry: P }).who(-1.0, 1.45, { ry: P, hold: 'phone' }).who(4.5, 0.3, { ry: P }).sit(-4.7, 3.7, P);
  r.ex(-5.2, -3.5).ex(-2.9, -3.55, { hold: 'phone' }).ex(0.6, -3.5).ex(2.9, -3.55, { hold: 'bag' }).ex(-5.3, -1.15, { ry: P, hold: 'bag' }).ex(-4.5, -1.1, { ry: P }).ex(0.4, -1.15, { ry: P, hold: 'phone' }).ex(1.3, -1.1, { ry: P });
  r.ex(-6.0, 1.45, { ry: P, hold: 'phone' }).ex(-4.8, 1.4, { ry: P }).ex(-3.7, 1.9, { ry: P, hold: 'bag' }).ex(-2.6, 1.45, { ry: P, hold: 'phone' }).ex(0.3, 1.45, { ry: P }).ex(1.6, 1.5, { ry: P, hold: 'phone' }).exs(-5.6, 3.7, P);
  r.ex(-1.3, -3.4, { walk: [-1.3, 0.25], hold: 'bag' }).ex(2.6, 2.7, { walk: [-3.8, 2.75], hold: 'phone' });
  return r;
}

/**
 * 机场的安检口：三条通道，每条一台安检机（托盘装着包在皮带上穿过机器，旁边一个小台子上的屏幕朝着看图的人）和一道安检门（门后站着拿检测棒的）；
 * 前面两张验证台、两道隔离带拦出来的蛇形队；后面一张长长的整理台，右后方的通道口通往登机口。
 */
function securityHall(): Rm {
  const r = new Rm(14, 9, 4.2); r.own = true; r.lamp = false; r.wall = '#f4f6f8'; r.floor = '#d9dde2'; r.light = { amb: 1.25, point: 9, tint: '#f7fbff' };
  const U = { wear: 4 }, BL = '#1565c0', xm = [-5.0, -1.4, 2.2], zm = -1.0, gx = xm.map((x) => +(x + 1.35).toFixed(2));
  hexRow(r, 3.75, 7, 2.0);
  r.back('passage entrance', 4.9, 1.25, 2.2, 2.5, '#3d4853', {}, 0.12).back('passage sign', 4.9, 2.85, 2.2, 0.4, '#fdd835', { glow: true }, 0.14).back('passage sign lettering', 4.6, 2.85, 1.2, 0.14, '#15171c', {}, 0.16);
  /* 墙上的须知只画几道横条，不写真的安检规定 */
  r.left('notice board', 0.6, 1.9, 1.6, 1.2, BL, {}, 0.05); for (let i = 0; i < 4; i++) r.left('notice lettering', 0.6, 2.25 - i * 0.22, 1.2, 0.08, '#ffffff', {}, 0.08);
  r.right('exit sign', -2.0, 2.75, 1.4, 0.36, '#2e7d32', { glow: true });
  r.ceil('linear light', [-4.5, 0, 4.5].map((x) => bx(x, 4.1, 0.3, 0.3, 0.06, 6.0, '#f7fbff', { glow: true })));
  /* 安检机：长长的底座和皮带，中间一截罩着的机器，进出两头挂着铅帘；左边一个小台子，屏幕朝左，看图的人站在那儿 */
  const xray = (): Part[] => [bx(0, 0, 0, 0.8, 0.72, 3.0, '#b0b6bd'), bx(0, 0.72, 0, 0.66, 0.03, 3.0, '#22252b'), bx(0, 0.75, 0, 0.96, 0.92, 1.3, '#dfe3e8'), bx(0, 1.67, 0, 0.98, 0.06, 1.32, BL),
    bx(0, 0.77, 0.665, 0.6, 0.55, 0.02, '#3a3d45'), bx(0, 0.77, -0.665, 0.6, 0.55, 0.02, '#3a3d45'), bx(-0.78, 0, 0.1, 0.5, 0.9, 0.45, '#cfd3d8'), ...at(lift(monitor('#3fd0ff'), 0.9), -0.78, 0.1, -P / 2)];
  /* 安检门：两根立柱一道横梁，立柱上一条绿灯，横梁上一块红灯 */
  const arch = (): Part[] => [bx(-0.45, 0, 0, 0.12, 2.1, 0.55, '#cfd3d8'), bx(0.45, 0, 0, 0.12, 2.1, 0.55, '#cfd3d8'), bx(0, 2.1, 0, 1.02, 0.2, 0.55, '#cfd3d8'),
    bx(-0.45, 0.3, 0.279, 0.06, 1.5, 0.006, '#39e58c', { glow: true }), bx(0.45, 0.3, 0.279, 0.06, 1.5, 0.006, '#39e58c', { glow: true }), bx(0, 2.15, 0.279, 0.5, 0.1, 0.006, '#ff5a36', { glow: true })];
  xm.forEach((x, i) => {
    r.put('X-ray scanner', xray(), x, zm).put('metal detector', arch(), gx[i], zm);
    /* 托盘装着包从前面进机器、从后面出来：一条皮带两只，三条一共十二个零件 */
    r.move([bx(0, 0, 0, 0.5, 0.07, 0.4, BL), bx(0.03, 0.07, 0, 0.3, 0.13, 0.26, ['#6d4c41', '#c62828', '#22252b'][i])], [x, 0.75, zm + 1.3], [x, 0.75, zm - 1.3], 10, { mode: 'loop', n: 2 });
  });
  /* 验证台：查证件和登机牌的小台子，屏幕朝着后面坐班的人 */
  const podium = (): Part[] => [bx(0, 0, 0, 1.0, 1.0, 0.5, '#e9edf0'), bx(0, 1.0, 0, 1.06, 0.04, 0.56, BL), bx(0, 0.3, 0.253, 0.7, 0.35, 0.006, BL), ...at(lift(monitor('#9fd8ff'), 1.04), 0.15, -0.05, P),
    bx(-0.3, 1.04, 0.1, 0.22, 0.06, 0.16, '#22252b'), cy(-0.42, 1.04, -0.15, 0.02, 0.5, '#8a9099'), sp(-0.42, 1.6, -0.15, 0.06, '#22252b')];
  r.put('document check desk', podium(), -3.0, 1.35).put('document check desk', podium(), 0.6, 1.35);
  r.put('queue barrier', ropeLine(6.0, BL), -3.4, 2.5).put('queue barrier', ropeLine(6.0, BL), -2.2, 3.6);
  const T = 9.2, table: Part[] = [bx(0, 0.76, 0, T, 0.05, 0.7, '#e9edf0'), ...[-1, -1 / 3, 1 / 3, 1].flatMap((k) => [-0.28, 0.28].map((z) => bx(k * (T / 2 - 0.1), 0, z, 0.05, 0.76, 0.05, '#8a9099'))),
    bx(-T / 2 + 0.45, 0.81, 0, 0.5, 0.24, 0.4, BL), bx(-0.8, 0.81, 0.05, 0.42, 0.22, 0.28, '#22252b'), bx(2.6, 0.81, -0.05, 0.36, 0.3, 0.26, '#c62828')];
  r.put('repacking table', table, -1.6, -3.85).put('Potted plant', plant(1.0), 6.4, -3.9).put('Potted plant', plant(1.0), -6.4, 4.0);
  /* 人：一号验证台后面是窗口工作人员（夜里只有他），引导员拿着检测棒站在二号门后面；排队的顺着蛇形队走，过门的、放包的、收拾东西的 */
  r.who(-3.0, 0.75, { staff: true, ...U }).who(gx[1], -1.95, { staff: true, ...U });
  r.who(-3.0, 1.95, { ry: P, hold: 'phone' }).who(xm[1], 0.95, { ry: P, hold: 'bag' }).who(gx[1], zm, { ry: P, on: true }).who(-1.0, -3.0, { ry: P }).who(-2.5, 3.05, { ry: P / 2 });
  r.ex(0.6, 0.75, U).ex(0.6, 1.95, { ry: P, hold: 'bag' }); xm.forEach((x) => r.ex(x - 1.3, -0.9, { ry: P / 2, ...U }));
  r.ex(xm[0], 0.95, { ry: P, hold: 'bag' }).ex(xm[2], 0.95, { ry: P }).ex(gx[0], zm, { ry: P, on: true }).ex(gx[0], -1.95, U).ex(gx[2], -1.95, U);
  r.ex(-4.6, -3.0, { ry: P, hold: 'bag' }).ex(1.6, -3.0, { ry: P }).ex(-4.6, 3.05, { ry: P / 2, hold: 'bag' }).ex(-1.4, 3.05, { ry: P / 2 }).ex(-1.0, 4.1, { ry: -P / 2, hold: 'phone' }).ex(0.2, 4.1, { ry: -P / 2 });
  r.ex(4.6, -1.8, { walk: [4.6, -3.9], hold: 'bag' });
  return r;
}

/**
 * 机场的出发大厅（重搭，名字不变）：两座值机岛，一共五个值机柜台；柜台后面是行李传送带，托运的箱子从一头罩子的挡帘里出来、钻进另一头，岛的背板上每个柜台头顶一块航空公司的色块（不带字）。
 * 后墙左边一块航班大屏，中间一个挂着安检指示牌的门洞（两座岛中间的过道正对着它），右边四台自助值机机；柜台前面隔离带拦出排队的道，一对背靠背的候机椅，一排行李车，绿植。
 */
function airportHall(): Rm {
  const r = new Rm(17, 10, 5); r.own = true; r.lamp = false; r.wall = '#f4f6f8'; r.floor = '#d9dde2'; r.light = { amb: 1.25, point: 9, tint: '#f7fbff' };
  const U = { wear: 4 }, BL = '#1565c0', zb = -3.95, zc = -2.67, zs = -3.3, zq = -1.95, sc = -5.2, seatX = (k: number) => +(sc + (k - 2.5) * 0.56).toFixed(2);
  const AIR = ['#c62828', '#2e7d32', '#6a1b9a', '#ef6c00', '#00838f'];
  hexRow(r, 4.55);
  /* 后墙：左边航班大屏（一行行航班、去哪、状态，只画色条），中间门洞上挂着黄色的安检指示牌和朝前的箭头，右边自助值机的蓝牌 */
  r.back('flight board', -4.9, 3.05, 5.6, 1.5, '#101418');
  for (let i = 0; i < 6; i++) r.back('flight board lettering', -6.0, 3.6 - i * 0.22, 3.0, 0.09, i % 3 === 1 ? '#ffffff' : '#ffb300', { glow: true }, 0.09).back('flight board lettering', -3.05, 3.6 - i * 0.22, 1.5, 0.09, ['#39e58c', '#39e58c', '#ffb300', '#39e58c', '#ff5a36', '#39e58c'][i], { glow: true }, 0.09);
  r.back('doorway', -0.85, 1.25, 1.7, 2.5, '#3d4853', {}, 0.12).back('security sign', -0.85, 2.82, 2.2, 0.42, '#fdd835', { glow: true }, 0.14).back('security sign lettering', -1.1, 2.82, 1.2, 0.15, '#15171c', {}, 0.16);
  r.items.push({ n: 'security arrow', layer: 'wall', parts: [bx(-0.1, 2.68, r.B + 0.15, 0.05, 0.24, 0.02, '#15171c'), ...[-1, 1].map((s): Part => ({ g: 'box', p: [-0.1 + s * 0.05, 2.87, r.B + 0.15], s: [0.16, 0.05, 0.02], c: '#15171c', rz: (-s * P) / 4 }))] });
  /* 地上一道黄线顺着两座岛中间的过道一直通到门洞：去安检跟着线走。装扮也不会把小摆设放在这条道上 */
  r.flat('floor guide line', -0.85, -1.84, 0.12, 6.08, '#fdd835');
  r.back('self check-in sign', 6.1, 2.9, 3.2, 0.5, BL).back('self check-in sign lettering', 5.8, 2.9, 1.8, 0.18, '#ffffff', { glow: true }, 0.09).right('exit sign', 3.0, 2.75, 1.3, 0.36, '#2e7d32', { glow: true });
  r.ceil('linear light', [-5.5, 0, 5.5].map((x) => bx(x, 4.88, 0.6, 0.3, 0.06, 6.4, '#f7fbff', { glow: true })));
  /* 值机岛：一条行李传送带（两头各一个罩子挂着挡帘），后面一块背板，背板上每个柜台头顶一块航空公司的色块 */
  const isle = (len: number, rel: number[], cols: string[]): Part[] => [...conveyor(len), bx(0, 0, -0.42, len + 0.1, 1.9, 0.08, '#d5dade'),
    ...[-1, 1].flatMap((s) => [bx(s * (len / 2 - 0.3), 0.8, 0, 0.6, 0.62, 0.76, '#b0b6bd'), bx(s * (len / 2 - 0.61), 0.84, 0, 0.02, 0.5, 0.6, '#22252b')]),
    ...rel.map((x, i) => bx(x, 1.48, -0.375, 1.0, 0.32, 0.01, cols[i], { glow: true }))];
  /* 值机柜台：正面一道航空公司的颜色，台面上的屏幕朝着柜台后面的人，旁边一台打登机牌的小机器，右手边一台称行李的秤 */
  const desk = (c: string): Part[] => [bx(0, 0, 0, 1.2, 1.0, 0.6, '#e9edf0'), bx(0, 1.0, 0, 1.24, 0.04, 0.64, '#b0b6bd'), bx(0, 0.4, 0.303, 0.9, 0.34, 0.006, c),
    ...at(lift(monitor('#9fd8ff'), 1.04), -0.25, -0.05, P), bx(0.3, 1.04, 0.1, 0.22, 0.12, 0.18, '#22252b'), bx(0.92, 0, 0, 0.52, 0.24, 0.5, '#6b7078'), bx(0.92, 0.24, 0, 0.48, 0.03, 0.46, '#22252b')];
  const isles: { x: number; len: number; ds: number[]; c: number; bags: [string, string] }[] = [{ x: -4.9, len: 6.0, ds: [-7.0, -5.05, -3.1], c: 0, bags: ['#c62828', '#22252b'] }, { x: 2.05, len: 3.9, ds: [0.75, 2.7], c: 3, bags: ['#fdd835', BL] }];
  for (const { x, len, ds, c, bags } of isles) {
    r.put('baggage belt', isle(len, ds.map((d) => +(d - x).toFixed(2)), AIR.slice(c, c + ds.length)), x, zb);
    ds.forEach((d, i) => r.put('check-in counter', desk(AIR[c + i]), d, zc));
    /* 托运的箱子平躺在皮带上，从一头的罩子里出来、钻进另一头的罩子（走到头一下子回到起点，藏在罩子里）：左边那座往左走，右边那座往右走。一座四只、两座八个零件 */
    const s = x < 0 ? -1 : 1, a: V3 = [+(x - s * (len / 2 - 0.3)).toFixed(2), 0.83, zb], b: V3 = [+(x + s * (len / 2 - 0.3)).toFixed(2), 0.83, zb], t = Math.round(len * 2.4);
    r.move([bx(0, 0, 0, 0.5, 0.2, 0.34, bags[0])], a, b, t, { mode: 'loop', n: 2 }).move([bx(0, 0, 0, 0.5, 0.2, 0.34, bags[1])], a, b, t, { mode: 'loop', n: 2, off: 0.5 });
  }
  /* 自助值机机：白色的机身，斜着朝上的屏幕，屏幕下面出登机牌的口，头顶一块蓝牌 */
  const self = (): Part[] => [bx(0, 0, 0, 0.56, 1.05, 0.44, '#eceff1'), { g: 'box', p: [0, 1.15, 0.02], s: [0.5, 0.36, 0.05], c: '#22252b', rx: -0.5 }, { g: 'box', p: [0, 1.163, 0.044], s: [0.44, 0.3, 0.006], c: '#3fd0ff', glow: true, rx: -0.5 },
    bx(0, 1.05, -0.17, 0.5, 0.4, 0.08, '#eceff1'), bx(0, 1.45, -0.16, 0.56, 0.24, 0.1, BL), bx(0, 1.53, -0.107, 0.4, 0.08, 0.006, '#ffffff', { glow: true }), bx(0, 0.72, 0.223, 0.3, 0.04, 0.006, '#22252b')];
  for (const x of [4.9, 5.7, 6.5, 7.3]) r.put('check-in kiosk', self(), x, zc);
  /* 排队的道：每座岛前面一道隔离带；左边那座人多，再加一道，拦成来回折的两条 */
  r.put('queue barrier', ropeLine(5.0, BL), -4.9, -1.0).put('queue barrier', ropeLine(3.6, BL), -5.9, -0.1).put('queue barrier', ropeLine(3.2, BL), 2.0, -1.0);
  /* 一对背靠背的候机椅：后一排朝着柜台和航班大屏，前一排朝外 */
  r.put('gate seat', waitRow(6, '#3d6fb4'), sc, 1.0, P).put('gate seat', waitRow(6, '#3d6fb4'), sc, 1.55);
  /* 一排套在一起的行李车，两盆绿植，三只拉杆箱（一只在柜台前等着上秤） */
  const trolley = (dz: number): Part[] => [bx(0, 0.12, dz, 0.56, 0.04, 0.9, '#8a9099'), bx(0, 0.16, dz - 0.43, 0.56, 0.7, 0.04, '#8a9099'), bx(-0.26, 0.16, dz + 0.43, 0.03, 0.86, 0.03, '#8a9099'), bx(0.26, 0.16, dz + 0.43, 0.03, 0.86, 0.03, '#8a9099'),
    bx(0, 1.02, dz + 0.43, 0.6, 0.05, 0.05, BL), ...[-1, 1].map((s) => cy(s * 0.22, 0, dz + 0.3, 0.06, 0.12, '#15171c'))];
  r.put('luggage cart', [0, -0.3, -0.6, -0.9].flatMap(trolley), -7.85, 3.3).put('Potted plant', plant(1.2), -7.8, 4.4).put('Potted plant', plant(1.2), 7.8, -4.35);
  [[-6.4, -1.9], [2.75, 1.6], [-3.0, 1.0]].forEach(([x, z], i) => r.put('suitcase', suitcase(['#c62828', '#fdd835', '#1565c0'][i]), x, z));
  /* 人：三号柜台后面是窗口工作人员（夜里只有他），引导员站在自助值机机旁边；别的柜台后面是背景人。柜台前、隔离带里排队的朝着柜台；候机椅后一排朝里、前一排朝外坐；一个人拎着包往安检的门洞走。
     右边两个柜台前面和最右那台自助值机机前面空着：玩家点“办登机牌”时站那儿 */
  r.who(-3.1, zs, { staff: true, ...U }).who(4.4, -1.2, { staff: true, ry: (3 * P) / 4, ...U });
  r.who(-5.05, zq, { ry: P, hold: 'bag' }).who(5.7, -2.0, { ry: P }).sit(seatX(1), 1.57, 0, { hold: 'phone' }).who(-1.25, -2.0, { ry: P, hold: 'phone' }).who(2.2, 1.6, { ry: P });
  r.ex(-7.0, zs, U).ex(-5.05, zs, U).ex(0.75, zs, U).ex(2.7, zs, U);
  r.ex(-7.0, zq, { ry: P, hold: 'bag' }).ex(-3.1, zq, { ry: P }).ex(-5.05, -1.4, { ry: P }).ex(-3.1, -1.4, { ry: P, hold: 'bag' });
  r.ex(-6.6, -0.55, { ry: -P / 2, hold: 'bag' }).ex(-5.6, -0.55, { ry: -P / 2 }).ex(4.9, -2.0, { ry: P, hold: 'phone' }).ex(6.5, -2.0, { ry: P, hold: 'phone' }).ex(-2.6, 2.6, { ry: P, hold: 'bag' });
  r.exs(seatX(0), 0.98).exs(seatX(2), 0.98, P, { hold: 'phone' }).exs(seatX(4), 0.98).exs(seatX(3), 1.57, 0).exs(seatX(5), 1.57, 0, { hold: 'cup' });
  r.ex(-0.5, 3.6, { walk: [-0.5, -4.3], hold: 'bag' }).ex(7.0, 0.2, { walk: [-2.0, 0.2], hold: 'phone' });
  return r;
}

/** 吊扇：吊杆算天花上的东西，叶片自己转 */
function fan(r: Rm, x: number, z: number, y: number) { r.ceil('ceiling fan rod', [bx(x, y, z, 0.04, r.h - y, 0.04, '#6b7078')]); r.move(fanBlades(), [x, y, z], [x, y, z], 1, { spin: 4.5 }); }

/** 猪脚饭 / 烧腊快餐：一条不锈钢的出餐台（玻璃食品柜里一盘盘的菜，杆子上挂着烧鸭叉烧，大饭煲，汤桶），后面是戴厨师帽的师傅；六张不锈钢桌子坐满了吃饭的打工人，有人排队，有骑手进来找位置 */
function fastRice(): Rm {
  const r = new Rm(11, 8); r.own = true; r.wall = '#f6efe2'; r.floor = '#cdbfa8';
  const C = { wear: 6, hat: 'chef' }, RIDER = { wear: 2, hat: 'helmet:#fdd835' };
  r.put('food pass', [...counter(5.0, 0.8, 1.0, '#cfd3d8', '#b0b6bd'), bx(-1.3, 1.05, 0.1, 2.0, 0.5, 0.55, '#ffe9b8', { glow: true }), bx(-1.3, 1.55, 0.1, 2.06, 0.04, 0.6, '#8a9099'),
    ...[0, 1, 2, 3].map((i) => bx(-2.05 + i * 0.5, 1.06, 0.12, 0.42, 0.1, 0.4, ['#8d4a2b', '#c6893f', '#6d4c41', '#d7a86e'][i])), bx(0.3, 1.05, -0.2, 0.05, 1.0, 0.05, '#8a9099'), bx(1.7, 1.05, -0.2, 0.05, 1.0, 0.05, '#8a9099'), bx(1.0, 2.05, -0.2, 1.5, 0.05, 0.05, '#8a9099'),
    ...[0, 1, 2, 3].map((i) => bx(0.5 + i * 0.34, 1.55, -0.2, 0.2, 0.46, 0.12, ['#b5451f', '#8d2f17', '#c8642a', '#b5451f'][i])), cy(2.15, 1.05, 0, 0.26, 0.4, '#e9edf0'), cy(2.15, 1.45, 0, 0.2, 0.06, '#22252b'), bx(-2.3, 1.05, -0.15, 0.3, 0.25, 0.3, '#15171c')], -2.0, -2.6);
  r.back('kitchen window', -2.0, 1.7, 4.2, 0.9, '#3b3f4a').back('kitchen light', -2.0, 1.75, 3.6, 0.5, '#fff1c9', { glow: true }, 0.09).back('menu board', -2.0, 2.75, 4.8, 0.7, '#1f2227');
  for (let i = 0; i < 4; i++) r.back('menu board lettering', -3.75 + i * 1.17, 2.75, 0.95, 0.46, ['#fff3e0', '#ffd98a', '#ffffff', '#ffab91'][i], { glow: true }, 0.09);
  r.put('drink cooler', fridge(), 4.3, r.B + 0.33).put('sterilizer cabinet', [bx(0, 0, 0, 0.6, 1.5, 0.5, '#cfd3d8'), bx(0, 0.8, 0.253, 0.46, 0.5, 0.006, '#9fd8ff', { glow: true }), bx(0, 0.2, 0.253, 0.46, 0.4, 0.006, '#8a9099')], r.L + 0.35, -3.5);
  const t4 = (k: number): Part[] => [...table(1.2, 0.7, 0.74, '#cfd3d8', '#8a9099'), ...[[-0.3, -0.62], [0.3, -0.62], [-0.3, 0.62], [0.3, 0.62]].flatMap(([x, z]) => at(stool(k % 2 ? '#e53935' : '#1e88e5'), x, z)), cy(0.48, 0.74, 0, 0.045, 0.14, '#8d6e63'), cy(0.48, 0.74, 0.14, 0.03, 0.12, '#c62828'),
    bx(-0.48, 0.74, 0, 0.14, 0.08, 0.1, '#f4f4f1'), cy(-0.2, 0.74, -0.16, 0.13, 0.05, '#ffffff'), cy(0.15, 0.74, 0.16, 0.13, 0.05, '#ffffff'), cy(-0.2, 0.79, -0.16, 0.09, 0.02, '#8d4a2b')];
  const tx = [-3.9, -1.6, 0.7], tz = [-0.3, 2.1]; tz.forEach((z, i) => tx.forEach((x, k) => r.put('dining table', t4(i + k), x, z)));
  for (const z of [-0.4, 2.2]) r.put('small table', [...table(0.7, 0.7, 0.74, '#cfd3d8', '#8a9099'), ...at(stool('#e53935'), 0, -0.62), ...at(stool('#e53935'), 0, 0.62), cy(0.2, 0.74, 0, 0.045, 0.14, '#8d6e63')], 3.2, z);
  r.left('price poster', 1.0, 1.9, 2.2, 1.1, '#c62828').left('poster lettering', 1.0, 2.0, 1.5, 0.3, '#ffe082', {}, 0.09); fan(r, -1.0, 1.0, 2.75);
  r.who(-3.2, -3.45, { staff: true, a: 'Clapping', ...C }).who(-1.0, -3.45, { staff: true, ...C });
  const seat = (k: number, i: number, s: number): [number, number, number] => [tx[k] + (s % 2 ? 0.3 : -0.3), tz[i] + (s < 2 ? -0.62 : 0.62), s < 2 ? 0 : P];
  r.sit(...seat(0, 0, 2)).sit(...seat(1, 0, 1)).sit(...seat(2, 1, 3)).sit(3.2, 0.22).who(-2.2, -1.63, { ry: P }).who(-1.2, -1.63, { ry: P });
  for (const [k, i, s] of [[0, 0, 0], [0, 0, 3], [1, 0, 2], [1, 0, 3], [2, 0, 0], [2, 0, 2], [0, 1, 0], [0, 1, 1], [0, 1, 2], [1, 1, 1], [1, 1, 3], [2, 1, 0]]) r.exs(...seat(k, i, s), k === 2 ? RIDER : {});
  r.exs(3.2, 1.58, 0).ex(-3.2, -1.63, { ry: P }).ex(0.2, -1.63, { ry: P, hold: 'phone' }).ex(0.4, -3.45, C).ex(4.0, 3.45, { walk: [-4.6, 3.45], ...RIDER, hold: 'phone' });
  return r;
}

/** 奶茶店：后面一条操作台（四个茶桶、小料柜、水果、果糖机），旁边是制冰机；前面的吧台上是点单屏和封口机，取餐架上摆着打好包的袋子；店员忙成一排，门口等着的有客人也有骑手 */
function teaShop(acc: string): Rm {
  const r = new Rm(10, 7.6); r.own = true; r.wall = '#fff6ea'; r.floor = '#e9dfd0';
  const S = { wear: acc === '#26a69a' ? 9 : acc === '#ec407a' ? 8 : acc === '#ffb300' ? 2 : 1, hat: 'cap:' + acc }, RIDER = { wear: 2, hat: 'helmet:#fdd835', hold: 'phone' as const };
  r.back('menu', -1.6, 2.6, 5.6, 0.75, '#1f2227').back('brand band', -1.6, 3.12, 5.6, 0.22, acc); for (let i = 0; i < 4; i++) r.back('menu lettering', -3.7 + i * 1.4, 2.6, 1.2, 0.5, ['#ffffff', '#ffd98a', acc, '#ffffff'][i], { glow: true }, 0.09);
  r.put('operator console', [...counter(5.6, 0.6, 0.92, '#cfd3d8', '#b0b6bd'), ...[0, 1, 2, 3].flatMap((i) => [cy(-2.3 + i * 0.5, 0.97, -0.05, 0.17, 0.42, '#d7dade'), cy(-2.3 + i * 0.5, 1.39, -0.05, 0.14, 0.04, '#8a9099'), bx(-2.3 + i * 0.5, 1.05, 0.14, 0.05, 0.05, 0.1, '#22252b')]),
    bx(0.5, 0.97, 0, 1.5, 0.12, 0.44, '#e9edf0'), ...[0, 1, 2, 3, 4].map((i) => bx(-0.1 + i * 0.3, 1.09, 0, 0.24, 0.03, 0.36, ['#3e2723', '#ffcc80', '#e53935', '#aed581', '#fff59d'][i])), bx(0.5, 1.3, 0.1, 1.5, 0.02, 0.3, '#cfe8f5'),
    cy(1.75, 0.97, 0, 0.2, 0.1, '#8d6e63'), sp(1.68, 1.14, 0, 0.09, '#fdd835'), sp(1.84, 1.14, 0.04, 0.09, '#fb8c00'), sp(1.76, 1.25, -0.02, 0.09, '#fdd835'), bx(2.4, 0.97, 0, 0.36, 0.5, 0.36, '#22252b')], -1.7, -3.35);
  r.put('ice machine', [bx(0, 0, 0, 0.75, 1.0, 0.6, '#cfd3d8'), bx(0, 0.55, 0.303, 0.6, 0.36, 0.006, '#9fd8ff', { glow: true }), bx(0, 1.0, 0, 0.7, 0.05, 0.55, '#8a9099')], 2.0, -3.4);
  r.put('bar counter', [...counter(4.4, 0.65, 1.05, '#ffffff', acc), bx(-1.5, 1.1, 0, 0.36, 0.3, 0.06, '#15171c', { rx: -0.3 }), bx(-0.3, 1.1, -0.05, 0.42, 0.5, 0.4, '#cfd3d8'), bx(-0.3, 1.6, 0.0, 0.3, 0.05, 0.5, '#e53935'), bx(-0.3, 1.3, 0.203, 0.3, 0.12, 0.006, '#39e58c', { glow: true }),
    cy(0.6, 1.1, 0, 0.055, 0.3, '#ffffff'), cy(0.78, 1.1, 0, 0.055, 0.24, '#ffffff'), cy(1.2, 1.1, 0.1, 0.07, 0.18, acc), bx(1.7, 1.1, 0.15, 0.14, 0.2, 0.02, '#ffffff')], -1.7, -1.6);
  r.put('order pickup rack', [...counter(1.1, 0.5, 1.05, '#ffffff', acc), ...[0, 1, 2].map((i) => bx(-0.33 + i * 0.33, 1.1, 0, 0.24, 0.32, 0.2, ['#c9a36b', '#f4f4f1', '#c9a36b'][i])), bx(0, 1.5, -0.2, 1.0, 0.24, 0.03, acc)], 1.75, -1.6);
  r.put('high table', [bx(0, 1.0, 0, 0.5, 0.05, 2.6, '#8a6442'), bx(0, 0, -1.2, 0.06, 1.0, 0.06, '#6b7078'), bx(0, 0, 1.2, 0.06, 1.0, 0.06, '#6b7078'), ...at(barstool(acc), 0.6, -0.8), ...at(barstool(acc), 0.6, 0), ...at(barstool(acc), 0.6, 0.8)], r.L + 0.3, 1.6);
  for (const [x, z] of [[-1.0, 2.5], [2.2, 2.7]]) r.put('round table', [...round(0.4, 0.74, '#f1e6d0'), ...at(chair(acc), -0.7, 0, P / 2), ...at(chair(acc), 0.7, 0, -P / 2), cy(0.1, 0.74, 0.05, 0.05, 0.16, '#ffffff'), cy(-0.12, 0.74, -0.08, 0.05, 0.16, '#ffe0b2')], x, z);
  r.put('sandwich board', [bx(0, 0, 0, 0.5, 0.06, 0.4, '#8a9099'), bx(0, 0.06, 0, 0.6, 1.3, 0.05, acc), bx(0, 0.5, 0.028, 0.44, 0.6, 0.006, '#fff3e0', { glow: true })], 3.6, 0.4);
  r.ceil('pendant light', [-3.2, -1.7, -0.2].flatMap((x) => [bx(x, 2.6, -1.6, 0.02, 0.7, 0.02, '#3b3f4a'), sp(x, 2.5, -1.6, 0.17, '#ffd98a', { glow: true })])).left('poster', -1.6, 1.9, 1.6, 1.1, acc, { glow: true });
  r.who(-2.9, -2.45, { staff: true, a: 'Clapping', ...S }).who(-0.5, -2.45, { staff: true, ry: 0, ...S });
  r.who(-2.4, -0.6, { ry: P }).who(-1.2, -0.6, { ry: P, hold: 'phone' }).who(1.75, -0.7, { ry: P }).sit(-1.7, 2.5, P / 2).sit(r.L + 0.9, 1.6, -P / 2, { y: 0.3 });
  r.ex(-1.7, -2.5, { ry: P, ...S }).ex(-3.4, -0.6, { ry: P }).ex(-0.2, -0.65, { ry: P, hold: 'bag' }).ex(2.9, -0.9, { ry: P / 2 + P, ...RIDER }).ex(3.7, -1.9, { ry: -P / 2, ...RIDER, wear: 4, hat: 'helmet:#1e88e5' })
    .exs(-0.3, 2.5, -P / 2).exs(1.5, 2.7, P / 2).exs(2.9, 2.7, -P / 2).exs(r.L + 0.9, 0.8, -P / 2, { y: 0.3 }).exs(r.L + 0.9, 2.4, -P / 2, { y: 0.3 }).ex(3.3, 1.5, { walk: [0.4, 0.9, P], ...RIDER });
  return r;
}

/** 咖啡厅：吧台上一台咖啡机和磨豆机，旁边亮着灯的甜品柜；一角是两张对着的沙发和矮桌，三张木桌上开着笔记本电脑，书架，几盆绿植，一面大窗 */
function coffeeShop(): Rm {
  const r = new Rm(10, 7.6); r.own = true; r.wall = '#efe6da'; r.floor = '#b99873'; r.light = { amb: 1.1, point: 7, tint: '#ffe9c4' };
  const acc = '#6d4c41', S = { wear: 7 };
  r.put('bar counter', [...counter(4.2, 0.7, 1.05, '#3e2a20', '#d7b98a'), bx(-1.3, 1.1, -0.05, 0.75, 0.42, 0.5, '#cfd3d8'), bx(-1.3, 1.52, -0.05, 0.7, 0.04, 0.44, '#8a9099'), cy(-1.5, 1.56, -0.05, 0.05, 0.08, '#ffffff'), cy(-1.3, 1.56, -0.05, 0.05, 0.08, '#ffffff'), cy(-1.1, 1.56, -0.05, 0.05, 0.08, '#ffffff'),
    bx(-1.3, 1.2, 0.203, 0.5, 0.1, 0.006, '#ff7043', { glow: true }), cy(-0.5, 1.1, 0, 0.09, 0.3, '#22252b'), cy(-0.5, 1.4, 0, 0.13, 0.2, '#6d4c41'), bx(0.7, 1.1, 0.05, 0.36, 0.3, 0.06, '#15171c', { rx: -0.3 }), cy(1.5, 1.1, 0.1, 0.07, 0.16, '#cfe8f5')], -2.2, -2.4);
  r.put('dessert case', [bx(0, 0, 0, 1.4, 0.7, 0.6, '#3e2a20'), bx(0, 0.7, -0.24, 1.36, 0.62, 0.04, '#fff3d6', { glow: true }), bx(0, 1.32, 0, 1.4, 0.04, 0.6, '#8a9099'), bx(0, 1.0, -0.02, 1.34, 0.02, 0.4, '#cfe8f5'), bx(-0.68, 0.7, 0, 0.03, 0.62, 0.56, '#8a9099'), bx(0.68, 0.7, 0, 0.03, 0.62, 0.56, '#8a9099'),
    ...[0, 1, 2, 3].map((i) => cy(-0.48 + i * 0.32, 0.7, 0.05, 0.1, 0.1, ['#f48fb1', '#fff59d', '#8d6e63', '#ffffff'][i])),
    ...[0, 1, 2].map((i) => cy(-0.32 + i * 0.32, 1.02, 0.02, 0.09, 0.08, ['#c62828', '#ffe0b2', '#6d4c41'][i]))], 0.9, -2.4).put('order pickup rack', [...counter(1.0, 0.5, 1.05, '#3e2a20', '#d7b98a'), cy(-0.2, 1.1, 0, 0.05, 0.14, '#ffffff'), cy(0.15, 1.1, 0, 0.05, 0.14, '#ffffff')], 2.6, -2.4);
  r.back('menu', -2.2, 2.5, 4.0, 0.8, '#263238'); for (let i = 0; i < 3; i++) r.back('menu lettering', -3.4 + i * 1.2, 2.5, 0.95, 0.5, ['#ffffff', '#ffd98a', '#c8e6c9'][i], { glow: true }, 0.09);
  r.back('cup rack', 1.6, 2.2, 2.2, 0.08, '#8a6442', {}, 0.18); for (let i = 0; i < 5; i++) r.back('coffee beans', 0.8 + i * 0.4, 2.4, 0.22, 0.32, ['#6d4c41', '#3e2723', '#a1887f', '#6d4c41', '#d7ccc8'][i], {}, 0.14);
  r.items.push({ n: 'shop logo', layer: 'wall', parts: [disc(3.9, 2.4, r.B + 0.03, 0.42, acc)] });
  r.left('window', 1.2, 1.75, 3.6, 2.0, '@sky', { glow: true }, 0.04).left('window frame', 1.2, 1.75, 0.07, 2.14, '#f4f4f1', {}, 0.09).left('window frame', 1.2, 1.75, 3.74, 0.07, '#f4f4f1', {}, 0.09);
  r.put('Sofa', sofa(1.8, '#8d6e63'), -3.4, -0.2).put('Sofa', sofa(1.8, '#8d6e63'), -3.4, 2.9, P).put('tea table', [...table(1.1, 0.6, 0.42, '#8a6442', '#5d4037'), bx(-0.2, 0.42, 0, 0.34, 0.02, 0.24, '#cfd3d8'), bx(-0.2, 0.44, -0.12, 0.34, 0.22, 0.02, '#9fd8ff', { glow: true }), cy(0.3, 0.42, 0.1, 0.045, 0.1, '#ffffff')], -3.4, 1.35);
  const wood = (k: number): Part[] => [...table(0.8, 0.7, 0.74, '#a67c52', '#5d4037'), ...at(chair(acc), -0.75, 0, P / 2), ...at(chair(acc), 0.75, 0, -P / 2), bx(-0.14, 0.74, 0, 0.26, 0.02, 0.34, '#cfd3d8'), bx(-0.02, 0.76, 0, 0.02, 0.22, 0.34, k % 2 ? '#9fd8ff' : '#c8f7d0', { glow: true, rz: -0.25 }), cy(0.22, 0.74, 0.18, 0.045, 0.1, '#ffffff')];
  [[-0.4, 0.3], [-0.4, 2.5], [2.3, 0.6]].forEach(([x, z], i) => r.put('wooden table', wood(i), x, z));
  r.put('bookshelf', shelf(1.4, 2.0, 0.4, '#8a6442', ART, 4), 4.2, r.B + 0.22).put('Potted plant', plant(1.0), r.L + 0.5, -1.25).put('Potted plant', plant(1.0), 4.4, -0.7).put('Potted plant', plant(1.0), 4.35, 3.2);
  r.ceil('pendant light', [[-2.9, -2.4], [-1.5, -2.4], [-0.4, 0.3], [-0.4, 2.5], [2.3, 0.6], [-3.4, 1.35]].flatMap(([x, z]) => [bx(x, 2.65, z, 0.02, 0.65, 0.02, '#3b3f4a'), sp(x, 2.55, z, 0.16, '#ffd98a', { glow: true })]));
  r.who(-3.2, -3.2, { staff: true, ...S }).who(-1.4, -3.2, { staff: true, a: 'Clapping', ...S });
  r.who(-2.2, -1.45, { ry: P }).who(2.6, -1.5, { ry: P, hold: 'cup' }).sit(-1.15, 0.3, P / 2).sit(0.35, 2.5, -P / 2).sit(-3.8, -0.15, 0).who(3.3, 2.4, { hold: 'phone' });
  r.exs(0.35, 0.3, -P / 2).exs(-1.15, 2.5, P / 2).exs(1.55, 0.6, P / 2).exs(3.05, 0.6, -P / 2).exs(-3.0, -0.15, 0).exs(-3.4, 2.85, P).ex(0.9, -1.5, { ry: P }).ex(-1.2, -1.45, { ry: P, hold: 'phone' }).ex(0.9, -3.2, S);
  return r;
}

/** 超市：后墙一排生鲜冷柜和饮料冰箱，三排六组大货架，果蔬岛和促销堆头，三条收银线（传送带、扫码的屏）在排队，购物车、购物篮；穿绿马甲的理货员推着补货车 */
function superMarket(): Rm {
  const r = new Rm(16, 10, 3.6); r.own = true; r.wall = '#f4f6f1'; r.floor = '#dfe2dc'; r.light = { amb: 1.25, point: 9, tint: '#ffffff' };
  const G = { wear: 3, hat: 'cap:#2e7d32' };
  const chill = (k: number): Part[] => [bx(0, 0, 0, 2.2, 0.5, 0.8, '#eceff1'), bx(0, 0.5, -0.3, 2.2, 1.4, 0.2, '#eceff1'), bx(0, 1.9, -0.1, 2.2, 0.12, 0.6, '#eceff1'), bx(0, 0.5, -0.19, 2.1, 1.38, 0.02, '#e3f6ff', { glow: true }),
    ...[0, 1, 2].flatMap((i) => [bx(0, 0.52 + i * 0.45, 0.06, 2.06, 0.03, 0.5, '#cfd8dc'), ...[0, 1, 2, 3].map((j) => bx(-0.78 + j * 0.52, 0.55 + i * 0.45, 0.05, 0.44, 0.22, 0.4, [['#ef9a9a', '#e57373', '#ffcdd2', '#ef5350'], ['#fff9c4', '#ffffff', '#bbdefb', '#fff59d'], ['#c8e6c9', '#a5d6a7', '#dcedc8', '#81c784']][(i + k) % 3][j]))])];
  [-6.6, -4.3, -2.0, 0.3].forEach((x, i) => r.put('freezer case', chill(i), x, r.B + 0.45)); [2.4, 3.4, 4.4].forEach((x) => r.put('drink fridge', fridge(), x, r.B + 0.33));
  const goods = [['#e53935', '#fdd835', '#1e88e5', '#43a047'], ['#fb8c00', '#f4f4f1', '#8e24aa', '#00897b'], ['#6d4c41', '#ec407a', '#fdd835', '#1e88e5'], ['#43a047', '#e53935', '#f4f4f1', '#fb8c00']];
  const aisle = (k: number): Part[] => [bx(0, 0, 0, 4.0, 0.14, 0.9, '#b0b6bd'), bx(0, 0.14, 0, 3.96, 1.6, 0.06, '#e9edf0'), bx(0, 1.74, 0, 4.0, 0.05, 0.5, '#8a9099'),
    ...[0, 1, 2, 3].flatMap((i) => [bx(0, 0.14 + i * 0.4, 0, 3.94, 0.03, 0.84, '#cfd3d8'), ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((j) => bx(-1.47 + j * 0.98, 0.17 + i * 0.4, s * 0.25, 0.9, 0.26, 0.3, goods[(i + k + (s > 0 ? 1 : 0)) % 4][j])))])];
  const az = [-2.3, -0.3, 1.7], ax = [-4.6, -0.2]; az.forEach((z, i) => ax.forEach((x, k) => r.put('store shelf', aisle(i * 2 + k), x, z)));
  r.put('produce island', [bx(0, 0, 0, 2.4, 0.6, 1.4, '#8d6e63'), ...[0, 1, 2, 3, 4, 5].map((i) => bx(-0.78 + (i % 3) * 0.78, 0.6, i < 3 ? -0.34 : 0.34, 0.7, 0.16, 0.6, '#a1887f')), ...[0, 1, 2, 3, 4, 5].flatMap((i) => [0, 1, 2].map((j) => sp(-0.98 + (i % 3) * 0.78 + j * 0.2, 0.86, (i < 3 ? -0.34 : 0.34) + (j % 2) * 0.12, 0.11, ['#e53935', '#fb8c00', '#fdd835', '#7cb342', '#8e24aa', '#43a047'][i])))], 4.8, -1.8);
  r.put('promo display', [bx(0, 0, 0, 1.4, 0.5, 1.4, '#c62828'), bx(0, 0.5, 0, 1.2, 0.4, 1.2, '#fdd835'), bx(0, 0.9, 0, 0.9, 0.36, 0.9, '#c62828'), bx(0, 1.26, 0, 0.04, 0.6, 0.04, '#8a9099'), bx(0, 1.86, 0, 0.9, 0.4, 0.04, '#ffeb3b', { glow: true })], 4.8, 0.5);
  const lane = (): Part[] => [bx(0, 0, 0, 0.7, 0.85, 1.8, '#eceff1'), bx(0, 0.85, -0.2, 0.56, 0.03, 1.2, '#22252b'), bx(0, 0.85, 0.72, 0.5, 0.3, 0.3, '#cfd3d8'), bx(-0.2, 1.15, 0.72, 0.26, 0.24, 0.04, '#15171c', { ry: 0.5 }), bx(0.37, 0.4, 0.1, 0.03, 0.6, 0.9, '#c62828'), cy(0.2, 0.85, 0.3, 0.02, 0.9, '#8a9099'), bx(0.2, 1.75, 0.3, 0.4, 0.26, 0.04, '#2e7d32', { glow: true })];
  const lx = [2.4, 4.0, 5.6]; lx.forEach((x) => r.put('checkout counter', lane(), x, 3.5));
  const cart = (): Part[] => [bx(0, 0.34, 0, 0.5, 0.42, 0.8, '#b0b6bd'), bx(0, 0.36, 0, 0.44, 0.38, 0.74, '#eceff1'), bx(0, 0.9, -0.44, 0.5, 0.04, 0.05, '#c62828'), bx(-0.22, 0.34, -0.42, 0.03, 0.57, 0.03, '#8a9099'), bx(0.22, 0.34, -0.42, 0.03, 0.57, 0.03, '#8a9099'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => cy(i * 0.2, 0, k * 0.32, 0.05, 0.34, '#3b3f4a'))];
  r.put('shopping cart', [...cart(), ...at(cart(), 0, 0.36), ...at(cart(), 0, 0.72)], 7.2, -0.6).put('shopping baskets', [0, 1, 2, 3, 4].map((i) => bx(0, i * 0.1, 0, 0.44, 0.09, 0.32, i % 2 ? '#c62828' : '#e53935')), 7.3, 1.2);
  r.put('rice and oil stack', [...[0, 1, 2].flatMap((i) => [el(-0.6 + i * 0.6, 0.16, -0.2, 0.3, 0.16, 0.42, '#f1e6d0'), el(-0.6 + i * 0.6, 0.46, -0.2, 0.3, 0.15, 0.42, '#fff8e1')]), ...[0, 1, 2, 3].map((i) => cy(-0.7 + i * 0.46, 0, 0.5, 0.14, 0.5, '#fbc02d')), ...[0, 1, 2, 3].map((i) => cy(-0.7 + i * 0.46, 0.5, 0.5, 0.05, 0.08, '#e53935'))], -6.5, 3.9);
  r.put('restocking cart', [bx(0, 0.14, 0, 0.7, 0.05, 1.0, '#3d85c6'), bx(0, 0.19, -0.48, 0.6, 0.8, 0.04, '#8a9099'), bx(0, 0.19, 0, 0.56, 0.36, 0.5, '#c9a36b'), bx(0, 0.55, 0.05, 0.5, 0.3, 0.44, '#b98f62'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => cy(i * 0.28, 0, k * 0.4, 0.06, 0.14, '#15171c'))], -7.2, -1.3);
  r.back('section sign', -3.2, 3.1, 8.6, 0.4, '#2e7d32').back('section lettering', -3.2, 3.1, 5.0, 0.16, '#ffffff', { glow: true }, 0.09).back('section sign', 3.4, 3.1, 3.2, 0.4, '#1565c0').back('section lettering', 3.4, 3.1, 1.8, 0.16, '#ffffff', { glow: true }, 0.09);
  r.ceil('hanging sign', az.flatMap((z, i) => [bx(-2.2, 2.7, z, 1.3, 0.4, 0.04, ['#c62828', '#1565c0', '#ef6c00'][i]), bx(-2.2, 3.1, z, 0.02, 0.3, 0.02, '#8a9099')])).ceil('linear light', [-5, 0, 5].map((x) => bx(x, 3.45, 0.2, 0.3, 0.05, 6, '#ffffff', { glow: true })));
  r.flat('checkout line', 4.0, 2.2, 4.6, 0.08, '#f2c200');
  r.who(lx[0] - 0.65, 3.85, { staff: true, wear: 0 }).who(-6.3, -1.3, { staff: true, ry: P, a: 'Clapping', ...G });
  r.who(lx[0] + 0.65, 3.1, { ry: P / 2 + P, hold: 'basket' }).who(-4.6, -3.45, { ry: P, hold: 'basket' }).who(4.8, -0.65, { ry: P }).who(2.7, -0.3, { ry: -P / 2, hold: 'basket' }).who(0.3, -3.5, { ry: P }).who(6.6, -2.4, { ry: -P / 2, hold: 'basket' });
  r.ex(lx[1] - 0.65, 3.85, { wear: 0 }).ex(lx[2] - 0.65, 3.85, { wear: 0 }).ex(lx[1] + 0.65, 3.1, { ry: -P / 2, hold: 'bag' }).ex(lx[2] + 0.65, 3.1, { ry: -P / 2 }).ex(lx[0] + 0.65, 1.9, { ry: 0, hold: 'basket' }).ex(lx[1] + 0.65, 1.9, { ry: 0, hold: 'basket' })
    .ex(-6.6, -3.5, { ry: P }).ex(-2.0, -3.5, { ry: P, hold: 'basket' }).ex(3.4, -3.6, { ry: P }).ex(3.1, -1.9, { ry: P / 2 }).ex(5.95, 0.5, { ry: -P / 2 })
    .ex(-7.0, 0.7, { walk: [1.4, 0.7], hold: 'basket' }).ex(1.4, -1.3, { walk: [-5.2, -1.3], hold: 'bag' }).ex(-7.2, 2.9, { walk: [0.6, 2.9], hold: 'box', ...G });
  return r;
}

/** 夜市（露天）：后面一排五个带棚子的小吃摊——烧烤（炭火、冒烟）、柠檬茶、炒粉、糖水、铁板豆腐；前面三个铺在地上的摊（饰品、手机壳、袜子）；四张折叠桌坐满了人；头顶两串彩灯，背后是街上的楼和霓虹 */
function nightMarket(): Rm {
  const r = new Rm(17, 10.5, 4.6); r.own = true; r.walls = 'back'; r.lamp = false; r.wall = '#1c2233'; r.floor = '#444852'; r.light = { amb: 0.95, point: 6, tint: '#ffd9a0' };
  const AP = { wear: 6 }, xs = [-6.6, -3.6, -0.6, 2.4, 5.4], aw = [['#e53935', '#fff3e0'], ['#fdd835', '#2e7d32'], ['#1e88e5', '#fff3e0'], ['#ec407a', '#fff3e0'], ['#fb8c00', '#3e2723']];
  [[-7.0, 2.2, 3.0, 4.2], [-3.9, 1.8, 2.6, 3.4], [-1.0, 2.2, 2.6, 4.2], [2.4, 1.6, 3.4, 3.0], [6.3, 2.1, 3.8, 4.0]].forEach(([x, y, w, h], i) => { r.back('building silhouette', x, y, w, h, i % 2 ? '#262d42' : '#2c3450');
    for (let k = 0; k < 4; k++) r.back('window light', x - w / 2 + 0.5 + (k % 2) * (w - 1.0), y + h / 2 - 0.6 - Math.floor(k / 2) * 0.8, 0.5, 0.36, (i + k) % 3 ? '#ffd98a' : '#9fd8ff', { glow: true }, 0.09); });
  r.back('neon signboard', -3.9, 1.3, 2.0, 0.5, '#ff3ea5', { glow: true }, 0.1).back('neon signboard', 2.4, 0.9, 2.6, 0.5, '#39e58c', { glow: true }, 0.1).back('neon signboard', 6.3, 1.2, 1.2, 0.9, '#3fd0ff', { glow: true }, 0.1);
  const stall = (i: number, top: Part[]): Part[] => [bx(0, 0, 0, 2.2, 0.85, 0.9, '#6d7078'), bx(0, 0.85, 0, 2.26, 0.04, 0.96, '#cfd3d8'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => bx(a * 1.08, 0.89, b * 0.43, 0.05, 1.5, 0.05, '#8a9099')),
    ...[0, 1, 2, 3].map((k) => bx(-0.9 + k * 0.6, 2.39, 0, 0.6, 0.06, 1.3, aw[i][k % 2])), bx(0, 2.2, 0.62, 2.4, 0.2, 0.03, aw[i][0]), sp(0, 2.2, 0.3, 0.1, '#fff3c4', { glow: true }), ...top];
  const tops: Part[][] = [
    [bx(-0.3, 0.89, 0, 1.3, 0.14, 0.4, '#2b2f36'), bx(-0.3, 1.03, 0, 1.2, 0.02, 0.3, '#ff5a36', { glow: true }), ...[0, 1, 2, 3, 4, 5].map((k) => bx(-0.8 + k * 0.2, 1.06, 0, 0.03, 0.02, 0.5, '#c9a36b')), bx(0.75, 0.89, 0, 0.4, 0.1, 0.5, '#e9edf0'), cy(0.75, 0.99, 0.1, 0.05, 0.14, '#c62828')],
    [cy(-0.7, 0.89, -0.1, 0.2, 0.46, '#d7dade'), cy(-0.2, 0.89, -0.1, 0.2, 0.46, '#d7dade'), ...[0, 1, 2, 3, 4].map((k) => sp(0.35 + (k % 3) * 0.2, 0.98 + Math.floor(k / 3) * 0.16, 0.05 + (k % 2) * 0.12, 0.1, '#fdd835')), cy(0.85, 0.89, -0.2, 0.055, 0.3, '#ffffff'), cy(0.95, 0.89, 0.1, 0.055, 0.2, '#ffffff')],
    [bx(-0.5, 0.89, 0, 0.6, 0.12, 0.6, '#3a3d45'), el(-0.5, 1.07, 0, 0.36, 0.08, 0.36, '#22252b'), el(-0.5, 1.12, 0, 0.26, 0.05, 0.26, '#e8c98a'), sp(-0.5, 0.98, 0.33, 0.06, '#ff7043', { glow: true }), bx(0.5, 0.89, 0, 0.7, 0.08, 0.5, '#e9edf0'), bx(0.5, 0.97, 0, 0.6, 0.06, 0.4, '#f1e6d0')],
    [...[0, 1, 2, 3, 4, 5].map((k) => cy(-0.8 + (k % 3) * 0.45, 0.89, k < 3 ? -0.2 : 0.2, 0.15, 0.1, '#ffffff')), ...[0, 1, 2, 3, 4, 5].map((k) => cy(-0.8 + (k % 3) * 0.45, 0.99, k < 3 ? -0.2 : 0.2, 0.11, 0.02, ['#ffe0b2', '#f48fb1', '#fff59d', '#a5d6a7', '#ce93d8', '#ffcc80'][k])), bx(0.7, 0.89, 0, 0.5, 0.34, 0.5, '#8fd3f4')],
    [bx(-0.2, 0.89, 0, 1.5, 0.08, 0.6, '#2b2f36'), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => bx(-0.8 + (k % 4) * 0.4, 0.97, k < 4 ? -0.14 : 0.14, 0.24, 0.08, 0.2, k % 3 ? '#e8d8b0' : '#bfa26a')), cy(0.8, 0.89, 0, 0.06, 0.18, '#c62828'), cy(0.95, 0.89, 0.15, 0.06, 0.18, '#6d4c41')],
  ];
  xs.forEach((x, i) => r.put('snack stall', stall(i, tops[i]), x, -3.6));
  const mat = (i: number): Part[] => [bx(0, 0, 0, 1.8, 0.03, 1.2, ['#5e35b1', '#00897b', '#c62828'][i]), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => bx(-0.72 + (k % 4) * 0.48, 0.03, -0.38 + Math.floor(k / 4) * 0.38, 0.3, i === 2 ? 0.05 : 0.08, 0.24, ['#ffd54f', '#f48fb1', '#80deea', '#ffffff', '#aed581', '#ff8a65'][(k + i * 2) % 6])),
    cy(0.98, 0, 0.4, 0.03, 0.9, '#8a9099'), sp(0.98, 0.94, 0.4, 0.09, '#fff3c4', { glow: true }), ...at(stool('#3d85c6'), 0, 1.0)];
  const mx = [-6.6, -4.2, -1.8]; mx.forEach((x, i) => r.put('sidewalk stall', mat(i), x, 2.3));
  const fold = (k: number): Part[] => [bx(0, 0.68, 0, 1.0, 0.04, 1.0, '#c62828'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => bx(a * 0.42, 0, b * 0.42, 0.04, 0.68, 0.04, '#8a9099')), ...[[0, -0.78], [0, 0.78], [-0.78, 0], [0.78, 0]].flatMap(([x, z]) => at(stool(k % 2 ? '#1e88e5' : '#e53935'), x, z)),
    cy(0.2, 0.72, 0.1, 0.04, 0.24, '#2e7d32'), cy(-0.2, 0.72, -0.15, 0.04, 0.24, '#2e7d32'), cy(0.05, 0.72, -0.2, 0.14, 0.03, '#ffffff'), cy(-0.2, 0.72, 0.22, 0.14, 0.03, '#ffffff')];
  const fx = [2.6, 5.4], fz = [0.3, 2.9]; fz.forEach((z, i) => fx.forEach((x, k) => r.put('folding table', fold(i + k), x, z)));
  for (const [x, z] of [[-8.2, -1.9], [8.2, -1.9], [-8.2, 0.9], [8.2, 0.9]]) r.put('lamp post', [bx(0, 0, 0, 0.08, 3.5, 0.08, '#6b7078')], x, z);
  r.ceil('hanging light string', [-1.9, 0.9].flatMap((z, j) => [bx(0, 3.42, z, 16.4, 0.015, 0.015, '#22252b'), ...Array.from({ length: 16 }, (_, k) => sp(-7.7 + k * 1.03, 3.3, z, 0.09, ['#ffd23f', '#ff5a4d', '#3fd0ff', '#39e58c'][(k + j) % 4], { glow: true }))]));
  r.put('garbage bin', [cy(0, 0, 0, 0.26, 0.8, '#2e7d32'), cy(0, 0.8, 0, 0.28, 0.05, '#1b5e20')], 0.4, 4.6).put('E-bike', scooter('#fdd835'), 7.7, -3.6).put('E-bike', scooter('#1e88e5'), 7.5, 4.5, P / 2);
  r.move([sp(0, 0, 0, 0.14, '#9aa0a8'), sp(0.2, 0.25, 0.05, 0.11, '#b0b6bd')], [-6.9, 1.3, -3.6], [-6.7, 2.1, -3.6], 2.6, { n: 2 });
  r.who(xs[0], -4.6, { staff: true, a: 'Clapping', ...AP }).who(xs[2], -4.6, { staff: true, ...AP });
  r.who(xs[0] + 0.4, -2.5, { ry: P }).who(xs[1], -2.5, { ry: P, hold: 'phone' }).who(xs[3] - 0.3, -2.5, { ry: P }).sit(fx[0], fz[0] + 0.78).sit(fx[1] - 0.78, fz[0], P / 2).who(mx[1], 1.15, { ry: 0 }).who(0.6, 2.4, { ry: -P / 2, hold: 'bag' });
  r.ex(xs[1], -4.6, AP).ex(xs[3], -4.6, { a: 'Clapping', ...AP }).ex(xs[4], -4.6, AP).ex(xs[0] - 0.5, -2.5, { ry: P, hold: 'bag' }).ex(xs[2], -2.5, { ry: P }).ex(xs[2] + 0.9, -2.45, { ry: P, hold: 'phone' }).ex(xs[4], -2.5, { ry: P }).ex(xs[4] + 0.9, -2.4, { ry: P, wear: 2, hat: 'helmet:#fdd835' });
  for (const [x, z, ry] of [[fx[0], fz[0] - 0.78, 0], [fx[0] + 0.78, fz[0], -P / 2], [fx[1], fz[0] + 0.78, P], [fx[1] + 0.78, fz[0], -P / 2], [fx[0], fz[1] + 0.78, P], [fx[0] - 0.78, fz[1], P / 2], [fx[0], fz[1] - 0.78, 0], [fx[1], fz[1] - 0.78, 0], [fx[1] - 0.78, fz[1], P / 2], [fx[1] + 0.78, fz[1], -P / 2]]) r.exs(x, z, ry);
  mx.forEach((x) => r.exs(x, 3.3, P, AP)); r.ex(mx[0], 1.15, { ry: 0, hold: 'phone' }).ex(mx[2], 1.1, { ry: 0 }).ex(mx[2] + 0.9, 1.15, { ry: 0, hold: 'bag' });
  r.ex(-7.4, -1.0, { walk: [7.0, -1.2], hold: 'bag' }).ex(0.2, 0.2, { walk: [-7.2, 0.1], hold: 'cup' }).ex(7.4, -1.85, { walk: [-7.0, -1.75], hold: 'phone' });
  return r;
}

/** 电影院：左边是大堂（亮着的海报灯箱、爆米花柜台、自助售票机、等场的沙发、检票口），一道隔墙过去是放映厅——一整面银幕，四排一排比一排高的红座椅上坐着看电影的人 */
function cinema(): Rm {
  const r = new Rm(16, 10, 5.6); r.own = true; r.lamp = false; r.wall = '#3a1f2b'; r.floor = '#4a3440'; r.light = { amb: 0.85, point: 5, tint: '#ffd9c4' };
  const S = { wear: 0, hat: 'cap:#c62828' }, cx = 2.6;
  [-7.0, -5.4, -3.8].forEach((x, i) => r.back('film poster', x, 2.3, 1.2, 1.7, ['#ff7043', '#3fd0ff', '#b56bff'][i], { glow: true }).back('poster lettering', x, 1.75, 0.9, 0.2, '#ffffff', { glow: true }, 0.09));
  r.back('showtime screen', -5.4, 3.75, 4.4, 0.6, '#101418').back('showtime lettering', -5.4, 3.75, 3.6, 0.16, '#ffb300', { glow: true }, 0.09);
  r.put('popcorn counter', [...counter(3.0, 0.7, 1.05, '#c62828', '#ffd54f'), bx(-0.9, 1.1, 0, 0.7, 0.8, 0.5, '#fff3c4', { glow: true }), bx(-0.9, 1.9, 0, 0.76, 0.12, 0.56, '#c62828'), bx(-0.9, 1.1, 0.26, 0.5, 0.3, 0.02, '#ffca28'), bx(0.2, 1.1, 0, 0.5, 0.6, 0.4, '#22252b'), bx(0.2, 1.45, 0.203, 0.36, 0.14, 0.006, '#e53935', { glow: true }),
    ...[0, 1, 2].map((i) => cy(0.85 + i * 0.2, 1.1, 0.1, 0.07, 0.22, i % 2 ? '#ffffff' : '#e53935')), bx(1.25, 1.1, -0.15, 0.3, 0.25, 0.3, '#15171c')], -5.6, -2.6);
  for (const z of [0.6, 1.7]) r.put('fare machine', kiosk('#c62828'), r.L + 0.25, z, P / 2);
  r.put('Sofa', sofa(2.4, '#7a2e4d'), -5.6, 3.9, P).put('divider wall', [bx(0, 0, 0, 0.2, 3.4, 6.2, '#2a1620'), bx(0.103, 1.6, 0.4, 0.006, 0.5, 2.0, '#ffb300', { glow: true })], -2.4, -1.9);
  r.put('ticket check stand', [bx(0, 0, 0, 0.5, 1.0, 0.5, '#2a1620'), bx(0, 1.0, 0, 0.56, 0.04, 0.56, '#ffd54f'), cy(0, 0, 0.9, 0.04, 0.9, '#d4af37'), cy(0, 0, 1.8, 0.04, 0.9, '#d4af37'), bx(0, 0.82, 1.35, 0.03, 0.04, 0.9, '#8d1c1c')], -2.4, 1.6);
  r.left('snack price board', -2.6, 2.3, 2.0, 1.0, '#ffd54f', { glow: true }).left('price lettering', -2.6, 2.3, 1.4, 0.3, '#c62828', {}, 0.09);
  /* 放映厅：银幕和上面的“画面”，四排座椅一排比一排高 */
  r.back('movie screen frame', cx, 2.9, 9.0, 4.0, '#0c0d10').back('movie screen', cx, 2.9, 8.6, 3.6, '#27467f', { glow: true }, 0.09).back('picture sky', cx, 3.7, 8.5, 1.6, '#f6a65b', { glow: true }, 0.11).back('picture mountain', cx - 1.4, 2.6, 5.0, 0.9, '#3b2a4f', { glow: true }, 0.13).back('picture sun', cx + 2.2, 3.3, 0.9, 0.9, '#ffe9a8', { glow: true }, 0.13);
  const row = (k: number): Part[] => [...(k ? [bx(0, 0, 0, 8.4, k * 0.3, 1.1, '#33222c')] : []), ...Array.from({ length: 9 }, (_, i) => [bx(-3.6 + i * 0.9, k * 0.3 + 0.24, 0, 0.62, 0.16, 0.55, '#a02323'), bx(-3.6 + i * 0.9, k * 0.3 + 0.4, 0.26, 0.62, 0.62, 0.1, '#8d1c1c'), bx(-3.6 + i * 0.9 - 0.36, k * 0.3 + 0.24, 0.02, 0.07, 0.36, 0.5, '#1b1418')]).flat(),
    bx(-3.6 + 8 * 0.9 + 0.36, k * 0.3 + 0.24, 0.02, 0.07, 0.36, 0.5, '#1b1418')];
  const rz = [0.0, 1.15, 2.3, 3.45]; rz.forEach((z, k) => r.put('seat row', row(k), cx, z));
  r.flat('aisle light', -1.9, 1.7, 0.08, 4.6, '#ffb300').ceil('projection port', [bx(cx, 4.6, 4.7, 0.7, 0.4, 0.5, '#1b1418'), bx(cx, 4.7, 4.44, 0.3, 0.2, 0.02, '#e3f2fd', { glow: true })]);
  r.who(-6.3, -3.6, { staff: true, ...S }).who(-3.2, 1.6, { staff: true, ry: -P / 2, ...S });
  const seat = (k: number, i: number): [number, number, number, Partial<Stand>] => [cx - 3.6 + i * 0.9, rz[k], P, { y: k * 0.3 }];
  r.sit(...seat(0, 3)).sit(...seat(1, 5)).sit(...seat(2, 2)).sit(...seat(2, 6)).who(-6.2, -1.6, { ry: P }).who(-7.0, 0.6, { ry: -P / 2 }).sit(-6.2, 3.85, P);
  for (const [k, i] of [[0, 1], [0, 4], [0, 5], [0, 7], [1, 0], [1, 1], [1, 3], [1, 4], [1, 7], [1, 8], [2, 0], [2, 3], [2, 4], [2, 7], [3, 1], [3, 2], [3, 4], [3, 5], [3, 6], [3, 8]]) r.exs(...seat(k, i));
  r.ex(-5.0, -3.6, S).ex(-5.0, -1.6, { ry: P, hold: 'cup' }).ex(-7.0, 1.7, { ry: -P / 2, hold: 'phone' }).exs(-5.0, 3.85, P).ex(-4.4, -0.6, { walk: [-3.5, 3.3, P / 2], hold: 'cup' }).ex(-7.0, 2.8, { hold: 'phone' });
  return r;
}

/** 体育馆：木地板上一个篮球场（两个篮架，有人在投篮、有人在跑位，球在弹），后面三层看台和计分板；右边两张乒乓球桌、一块羽毛球场；场边的替补席、球筐、记录台 */
function arena(): Rm {
  const r = new Rm(17, 10.5, 6.8); r.own = true; r.wall = '#e9edf0'; r.floor = '#d2a56c'; r.light = { amb: 1.25, point: 10, tint: '#ffffff' };
  const A = { wear: 0 }, B2 = { wear: 4 }, W = '#f7f7f2';
  /* 篮球场的线：边线、中线、中圈、两个三秒区 */
  r.flat('court floor', -2.6, 0.1, 10.0, 5.0, '#c8935a', 0.006).flat('court line', -2.6, -2.4, 10.0, 0.06, W).flat('court line', -2.6, 2.6, 10.0, 0.06, W).flat('court line', -7.6, 0.1, 0.06, 5.0, W).flat('court line', 2.4, 0.1, 0.06, 5.0, W).flat('court line', -2.6, 0.1, 0.06, 5.0, W);
  r.flat('key area', -6.7, 0.1, 1.8, 1.9, '#c0503a', 0.02).flat('key area', 1.5, 0.1, 1.8, 1.9, '#c0503a', 0.02).items.push({ n: 'centre circle', layer: 'flat', parts: [cy(-2.6, 0.014, 0.1, 0.9, 0.012, '#f7f7f2'), cy(-2.6, 0.018, 0.1, 0.82, 0.012, '#c8935a')] });
  const hoop = (dir: number): Part[] => [bx(0, 0, 0, 0.5, 0.2, 0.9, '#22252b'), bx(0, 0.2, 0, 0.14, 2.7, 0.14, '#3a3d45'), bx(dir * 0.45, 2.75, 0, 0.9, 0.12, 0.12, '#3a3d45'), bx(dir * 0.9, 2.5, 0, 0.05, 1.05, 1.6, '#f7fbff'), bx(dir * 0.93, 2.75, 0, 0.006, 0.42, 0.56, '#c62828'),
    cy(dir * 1.18, 2.72, 0, 0.23, 0.03, '#ff6d00'), cy(dir * 1.18, 2.4, 0, 0.2, 0.3, '#f4f4f1')];
  r.put('basketball hoop', hoop(1), -8.1, 0.1).put('basketball hoop', hoop(-1), 2.9, 0.1);
  r.put('bleachers', [...[0, 1, 2].flatMap((k) => [bx(0, 0, -0.8 + k * 0.8, 9.8, 1.2 - k * 0.4, 0.8, '#b8bec6'), bx(0, 1.2 - k * 0.4, -0.86 + k * 0.8, 9.6, 0.1, 0.5, ['#1565c0', '#ef6c00', '#1565c0'][k])]), bx(-4.94, 0, 0, 0.08, 1.9, 2.4, '#8a9099'), bx(4.94, 0, 0, 0.08, 1.9, 2.4, '#8a9099')], -2.6, -4.05);
  r.back('scoreboard', 5.6, 4.9, 3.4, 1.4, '#101418').back('score', 4.7, 4.95, 0.9, 0.7, '#ff5a36', { glow: true }, 0.09).back('score', 6.5, 4.95, 0.9, 0.7, '#39e58c', { glow: true }, 0.09).back('quarter number', 5.6, 4.5, 0.5, 0.26, '#ffb300', { glow: true }, 0.09);
  r.back('banner', -2.6, 4.9, 8.0, 0.6, '#c62828').back('banner lettering', -2.6, 4.9, 6.0, 0.2, '#ffe082', {}, 0.09);
  const pp = (): Part[] => [bx(0, 0.7, 0, 1.3, 0.06, 2.3, '#1b5e20'), bx(0, 0.76, 0, 1.36, 0.14, 0.02, '#f4f4f1'), bx(0, 0.762, 0, 0.02, 0.004, 2.3, '#f4f4f1'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.5, 0, k * 0.9, 0.06, 0.7, 0.06, '#3a3d45'))];
  r.put('ping pong table', pp(), 4.6, -3.3).put('ping pong table', pp(), 6.9, -3.3);
  r.flat('badminton court', 5.5, 2.0, 3.8, 5.2, '#2e7d5b', 0.006).flat('badminton line', 5.5, -0.6, 3.8, 0.05, W).flat('badminton line', 5.5, 4.6, 3.8, 0.05, W).flat('badminton line', 3.6, 2.0, 0.05, 5.2, W).flat('badminton line', 7.4, 2.0, 0.05, 5.2, W);
  r.put('badminton net', [bx(-1.9, 0, 0, 0.06, 1.62, 0.06, '#3a3d45'), bx(1.9, 0, 0, 0.06, 1.62, 0.06, '#3a3d45'), bx(0, 0.8, 0, 3.8, 0.7, 0.015, '#eceff1'), bx(0, 1.5, 0, 3.8, 0.05, 0.03, '#ffffff')], 5.5, 2.0);
  r.put('team bench', [...benchBack(3.2, '#1565c0'), bx(1.3, 0.47, 0.1, 0.3, 0.3, 0.2, '#e53935'), cy(-1.3, 0.47, 0.1, 0.05, 0.22, '#3fd0ff')], -5.6, 4.4, P).put('ball cart', [bx(0, 0, 0, 0.9, 0.06, 0.6, '#8a9099'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.42, 0.06, k * 0.27, 0.04, 0.8, 0.04, '#8a9099')),
    ...[0, 1, 2, 3, 4].map((i) => sp(-0.24 + (i % 3) * 0.24, 0.3 + Math.floor(i / 3) * 0.25, (i % 2) * 0.1 - 0.05, 0.13, '#e65100'))], -2.6, 4.5);
  r.put('scorer\'s table', [...table(1.8, 0.6, 0.76, '#eceff1'), bx(0, 0.76, 0, 0.5, 0.3, 0.06, '#101418'), bx(0, 0.86, 0.033, 0.36, 0.14, 0.006, '#ff5a36', { glow: true }), ...at(chair('#3b3f4a'), -0.5, 0.6, P), ...at(chair('#3b3f4a'), 0.5, 0.6, P)], 0.2, 3.7).put('water cooler', waterCooler(), r.L + 0.4, 4.6);
  r.ceil('arena light', [[-5.5, 0], [-2.6, 0], [0.3, 0], [5.5, -2.6], [5.5, 2]].flatMap(([x, z]) => [bx(x, 6.3, z, 1.2, 0.12, 0.6, '#455a64'), bx(x, 6.26, z, 1.0, 0.04, 0.44, '#f7fbff', { glow: true })]));
  r.move([sp(0, 0, 0, 0.13, '#e65100')], [-5.3, 0.14, 0.9], [-5.3, 1.05, 0.9], 0.8, { mode: 'swing' }).move([sp(0, 0, 0, 0.03, '#ffffff')], [4.6, 0.9, -4.1], [4.6, 0.9, -2.5], 1.1, { mode: 'swing' }).move([sp(0, 0, 0, 0.05, '#fff59d')], [5.3, 2.1, 0.7], [5.6, 2.3, 3.3], 1.6, { mode: 'swing' });
  r.who(0.7, 4.3, { staff: true, ry: P, on: true, a: 'Sitting' }).who(-1.0, 3.2, { staff: true, ry: P, wear: 7 });
  r.who(-6.2, 0.9, { ry: -P / 2, a: 'Jump', ...A }).who(-5.5, -0.6, { ry: -P / 2, ...B2 }).who(-3.4, 1.4, { ry: -P / 2, ...A }).who(5.5, 0.5, { ry: 0, a: 'Jump', hold: 'racket' }).who(4.6, -1.65, { ry: P, hold: 'racket' }).who(2.6, 3.9, { ry: P / 2 });
  r.ex(-4.4, -1.3, { walk: [0.6, -1.5], ...B2 }).ex(0.9, 1.7, { walk: [-4.2, 1.9], ...A }).ex(-1.4, 0.2, { ry: -P / 2, ...B2 }).ex(0.9, -0.4, { ry: P / 2, a: 'Clapping', ...A }).ex(5.5, 3.6, { ry: P, hold: 'racket' }).ex(4.6, -4.95, { ry: 0, hold: 'racket' }).ex(6.9, -4.95, { ry: 0, hold: 'racket' })
    .ex(6.9, -1.65, { ry: P, hold: 'racket' });
  const tier = (k: number, x: number): Stand => ({ x, z: -4.05 - 0.8 + k * 0.8 + 0.05, y: 1.3 - k * 0.4 - 0.4, ry: 0, a: k === 1 && x > -2 ? 'Clapping' : 'Sitting', on: true });
  r.extras.push(tier(0, -6.4), tier(0, -4.2), tier(0, -3.3), tier(0, -0.6), tier(0, 1.3), tier(1, -5.5), tier(1, -2.4), tier(1, -1.4), tier(1, 0.4), tier(2, -6.9), tier(2, -4.9), tier(2, -3.0), tier(2, -0.2), tier(2, 1.7));
  r.exs(-6.4, 4.4, P).exs(-5.4, 4.4, P).exs(-4.6, 4.4, P, { hold: 'cup' }).exs(-0.3, 4.3, P);
  return r;
}

/** 地铁站：后面是屏蔽门和进站的列车（开过来、停一会儿、再开走），站台上排着队的人；中间一排闸机；前面是安检机（包在皮带上走）、安检门、自助售票机、客服中心、线路图、往出口去的扶梯 */
function metro(): Rm {
  const r = new Rm(17, 10, 4.4); r.own = true; r.wall = '#e6eaee'; r.floor = '#c9ced4'; r.light = { amb: 1.25, point: 9, tint: '#f4fbff' };
  const G = { wear: 7, hat: 'cap:#1a237e' }, line = '#2e9c6a', gx = [-5.0, -3.5, -2.0, -0.5, 1.0, 2.5], dx = [-5.6, -1.9, 1.9, 5.6];
  r.back('tunnel', 0, 1.6, 17, 3.2, '#22262d').back('station name sign', -4.6, 3.75, 3.2, 0.5, line).back('station name lettering', -4.6, 3.75, 2.2, 0.18, '#ffffff', { glow: true }, 0.09).back('station name sign', 4.6, 3.75, 3.2, 0.5, line).back('station name lettering', 4.6, 3.75, 2.2, 0.18, '#ffffff', { glow: true }, 0.09);
  r.flat('track', 0, -4.15, 17, 1.6, '#3a3f47').flat('tactile strip', 0, -2.75, 16.6, 0.3, '#f2c200').flat('waiting line', -5.6, -1.9, 1.2, 1.5, '#aab2ba', 0.006).flat('waiting line', -1.9, -1.9, 1.2, 1.5, '#aab2ba', 0.006).flat('waiting line', 1.9, -1.9, 1.2, 1.5, '#aab2ba', 0.006).flat('waiting line', 5.6, -1.9, 1.2, 1.5, '#aab2ba', 0.006);
  /* 屏蔽门：一排玻璃，四个门洞上面亮着绿灯 */
  const seg: [number, number][] = [[-8.3, -6.3], [-4.9, -2.6], [-1.2, 1.2], [2.6, 4.9], [6.3, 8.3]];
  r.put('platform doors', [bx(0, 2.25, 0, 16.6, 0.3, 0.2, '#b0b6bd'), ...seg.flatMap(([a, b]) => [bx((a + b) / 2, 0, 0, b - a, 2.25, 0.06, '#cfe8f5'), bx(a, 0, 0, 0.06, 2.26, 0.12, '#8a9099'), bx(b, 0, 0, 0.06, 2.26, 0.12, '#8a9099')]),
    ...dx.map((x) => bx(x, 2.3, 0.103, 1.2, 0.12, 0.006, '#39e58c', { glow: true }))], 0, -3.15);
  /* 列车：白车身、一道绿腰线、一排黑窗 */
  const train: Part[] = [bx(0, 0.45, 0, 8.0, 2.3, 1.3, '#f4f7fa'), bx(0, 1.0, 0.653, 8.0, 0.22, 0.006, line), ...[-3.2, -1.6, 0, 1.6, 3.2].map((x) => bx(x, 1.5, 0.653, 1.0, 0.7, 0.006, '#1c2530')), ...[-2.4, -0.8, 0.8, 2.4].map((x) => bx(x, 0.5, 0.656, 0.5, 1.75, 0.006, '#cfd8dc')),
    bx(0, 0.2, 0, 7.6, 0.25, 1.1, '#3a3f47'), bx(0, 2.75, 0, 7.6, 0.12, 1.0, '#cfd3d8')];
  r.move(train, [-4.3, 0, -4.2], [0.2, 0, -4.2], 26, { mode: 'stop' });
  gx.forEach((x) => r.put('turnstile', egate(), x, 0.2));
  r.put('railing', [bx(0, 0, 0, 2.5, 0.05, 0.05, '#8a9099'), bx(0, 0.5, 0, 2.5, 0.05, 0.05, '#8a9099'), bx(0, 0.95, 0, 2.5, 0.06, 0.06, '#8a9099'), bx(-1.2, 0, 0, 0.06, 0.95, 0.06, '#8a9099'), bx(1.2, 0, 0, 0.06, 0.95, 0.06, '#8a9099')], -7.05, 0.2);
  r.put('railing', [bx(0, 0, 0, 4.9, 0.05, 0.05, '#8a9099'), bx(0, 0.5, 0, 4.9, 0.05, 0.05, '#8a9099'), bx(0, 0.95, 0, 4.9, 0.06, 0.06, '#8a9099'), bx(-2.4, 0, 0, 0.06, 0.95, 0.06, '#8a9099'), bx(2.4, 0, 0, 0.06, 0.95, 0.06, '#8a9099'), bx(0, 0, 0, 0.06, 0.95, 0.06, '#8a9099')], 5.8, 0.2);
  for (const x of [-3.75, 3.75]) r.put('pillar', [bx(0, 0, 0, 0.6, 4.4, 0.6, '#dfe3e8'), bx(0, 1.9, 0, 0.64, 0.5, 0.64, line), bx(0, 2.0, 0.323, 0.4, 0.3, 0.006, '#ffffff', { glow: true })], x, -1.5);
  r.put('platform seat', benchBack(2.0, '#3d6fb4'), 0, -1.2);
  /* 安检：X 光机（皮带穿过去）、安检门、放包的筐 */
  r.put('X-ray scanner', [bx(0, 0, 0, 1.5, 1.35, 0.9, '#eceff1'), bx(0, 0.5, 0, 2.9, 0.08, 0.7, '#8a9099'), bx(0, 0.58, 0, 2.8, 0.02, 0.56, '#22252b'), bx(-1.35, 0, 0, 0.08, 0.5, 0.6, '#6b7078'), bx(1.35, 0, 0, 0.08, 0.5, 0.6, '#6b7078'), bx(0, 1.35, 0, 0.5, 0.34, 0.06, '#15171c'), bx(0, 1.42, 0.033, 0.4, 0.22, 0.006, '#3fd0ff', { glow: true }),
    bx(-0.4, 0.9, 0.453, 0.5, 0.2, 0.006, '#1565c0')], 4.6, 3.0).put('metal detector', [bx(-0.42, 0, 0, 0.12, 2.1, 0.5, '#cfd3d8'), bx(0.42, 0, 0, 0.12, 2.1, 0.5, '#cfd3d8'), bx(0, 2.1, 0, 0.96, 0.16, 0.5, '#cfd3d8'), bx(0, 2.13, 0.253, 0.4, 0.08, 0.006, '#39e58c', { glow: true })], 4.6, 1.6);
  r.move([bx(0, 0, 0, 0.4, 0.26, 0.3, '#3d4a5c'), bx(0, 0.26, 0, 0.16, 0.05, 0.04, '#22252b')], [3.4, 0.6, 3.0], [5.8, 0.6, 3.0], 9, { n: 2 });
  for (const z of [1.2, 2.0, 2.8]) r.put('fare machine', kiosk('#1565c0'), r.L + 0.25, z, P / 2);
  r.put('customer service booth', [bx(0, 0, 0, 2.0, 1.0, 1.2, '#f4f7fa'), bx(0, 1.0, 0.5, 2.0, 1.1, 0.04, '#cfe8f5'), bx(-0.98, 1.0, 0, 0.04, 1.1, 1.2, '#cfe8f5'), bx(0.98, 1.0, 0, 0.04, 1.1, 1.2, '#cfe8f5'), bx(0, 2.1, 0, 2.1, 0.3, 1.3, line), bx(0, 2.18, 0.653, 1.3, 0.14, 0.006, '#ffffff', { glow: true })], -5.6, 1.95);
  r.put('route map', [bx(-1.1, 0, 0, 0.06, 0.6, 0.5, '#8a9099'), bx(1.1, 0, 0, 0.06, 0.6, 0.5, '#8a9099'), bx(0, 0.6, 0, 2.4, 1.5, 0.08, '#f4f7fa'), bx(0, 1.6, 0.043, 2.0, 0.05, 0.006, '#e53935'), bx(0.2, 1.3, 0.043, 1.8, 0.05, 0.006, '#2e9c6a'), bx(-0.2, 1.0, 0.043, 1.9, 0.05, 0.006, '#1e88e5'),
    bx(0.3, 1.3, 0.046, 0.05, 0.7, 0.006, '#fb8c00'), ...[-0.7, 0, 0.7].map((x) => cy(x, 1.3, 0.05, 0.05, 0.012, '#ffffff', { rx: P / 2 }))], -1.9, 2.5);
  const th = Math.atan2(2.0, 3.6);
  r.put('escalator', [{ g: 'box', p: [-0.2, 1.13, 0], s: [4.12, 0.2, 0.8], c: '#5f6368', rz: -th }, { g: 'box', p: [-0.2, 1.49, -0.42], s: [4.12, 0.6, 0.05], c: '#bfe3f7', rz: -th }, { g: 'box', p: [-0.2, 1.49, 0.42], s: [4.12, 0.6, 0.05], c: '#bfe3f7', rz: -th },
    bx(1.95, 0, 0, 0.7, 0.04, 0.9, '#8a9099'), bx(-1.9, 2.4, 0, 0.5, 0.3, 0.06, '#2e7d32'), bx(-1.9, 2.47, 0.033, 0.36, 0.16, 0.006, '#ffffff', { glow: true })], -6.2, 4.3);
  r.ceil('wayfinding sign', [[-4.5, -0.9], [0, -0.9], [4.5, -0.9]].flatMap(([x, z], i) => [bx(x, 3.2, z, 2.4, 0.4, 0.06, '#1a237e'), bx(x, 3.25, z + 0.033, 1.7, 0.16, 0.006, i === 1 ? '#ffb300' : '#ffffff', { glow: true }), bx(x - 0.9, 3.6, z, 0.03, 0.8, 0.03, '#8a9099'), bx(x + 0.9, 3.6, z, 0.03, 0.8, 0.03, '#8a9099')]))
    .ceil('linear light', [-5.5, 0, 5.5].map((x) => bx(x, 4.25, 1.6, 0.3, 0.05, 5.4, '#f7fbff', { glow: true })));
  r.who(-5.6, 1.75, { staff: true, on: true, ry: 0, wear: 4, hat: 'cap:#1a237e' }).who(6.0, 1.7, { staff: true, ry: -P / 2, ...G });
  r.who(dx[1], -2.3, { ry: P }).who(dx[2], -2.3, { ry: P, hold: 'phone' }).who(gx[2], 1.35, { ry: P, hold: 'phone' }).who(-1.9, 3.5, { ry: P }).who(-7.4, 2.0, { ry: -P / 2 }).sit(-0.5, -1.2, 0);
  r.ex(dx[0], -2.3, { ry: P }).ex(dx[0], -1.55, { ry: P, hold: 'bag' }).ex(dx[1], -1.55, { ry: P }).ex(dx[2], -1.55, { ry: P }).ex(dx[3], -2.3, { ry: P, hold: 'phone' }).ex(dx[3], -1.55, { ry: P, hold: 'bag' }).exs(0.5, -1.2, 0)
    .ex(gx[0], 0.2, { on: true, ry: P }).ex(gx[3], 0.2, { on: true, ry: P, hold: 'phone' }).ex(gx[4], 0.2, { on: true, ry: 0 }).ex(gx[1], 1.35, { ry: P }).ex(gx[3], 1.4, { ry: P, hold: 'bag' }).ex(gx[4], 1.4, { ry: P })
    .ex(3.3, 1.9, { ry: P / 2, ...G }).ex(4.6, 3.95, { ry: P, hold: 'bag' }).ex(5.9, 3.9, { ry: P }).ex(-7.4, 1.2, { ry: -P / 2, hold: 'phone' }).ex(-0.9, 3.5, { ry: P, hold: 'phone' })
    .ex(-7.6, -0.72, { walk: [7.6, -0.72], hold: 'bag' }).ex(7.2, 4.4, { walk: [-3.2, 4.45], hold: 'phone' }).ex(0.8, -2.05, { walk: [-0.9, -2.1] }).ex(1.95, 3.4, { walk: [1.95, 1.5, P], hold: 'bag' });
  return r;
}

/**
 * 湖滨中心南桥的钓台（露天，只有后面一面“墙”）：海和天画在后墙上——整面是天（跟着白天黑夜变），下面一截是海，海上是对岸的山和右手边那座大桥的剪影；
 * 栏杆贴着后沿一整排，整块地面都是栈桥的木板。五个钓位（小马扎、竿架，竿子斜搭着伸过栏杆，浮漂在栏杆外面一沉一浮），三只鱼护桶；
 * 右前方是渔具摊（柜台、遮阳伞、货架），左前方一块鱼讯牌，前排两张面朝海的长椅，垃圾桶，救生圈架，两盏路灯。
 */
function pierDeck(): Rm {
  const r = new Rm(17, 9, 5); r.own = true; r.walls = 'back'; r.lamp = false; r.wall = '#6f93ad'; r.floor = '#b58a5a'; r.light = { amb: 1.2, point: 7, tint: '#fff4dc' };
  const SEA = '#2c6f93', FAR = '#6f93a8', BR = '#e3e9ee', RAIL = '#e9edf0', fx = [-6.4, -3.4, -0.4, 2.6, 5.6], fz = -3.0, zr = -4.15;
  /* 后墙上一层层往外凸，厚度都不一样（两个颜色不共面）：天、对岸、海、浪、桥墩、桥面、桥塔。面朝海的时候西边在右手，大桥就画在右边 */
  r.back('sky', 0, 2.5, 17, 5, '@sky', { glow: true }, 0.015).back('far shore', 0, 1.61, 17, 0.22, FAR, {}, 0.055).back('lake', 0, 0.8, 17, 1.6, SEA, {}, 0.07);
  r.items.push({ n: 'distant hills', layer: 'wall', parts: [[-6.3, 2.1, 0.8], [-3.4, 1.9, 1.05], [-0.7, 2.2, 0.6], [1.6, 1.5, 0.4]].map(([x, rx, ry]) => el(x, 1.55, r.B + 0.04, rx, ry, 0.02, FAR)) },
    { n: 'sun', layer: 'wall', parts: [disc(0.9, 3.4, r.B + 0.04, 0.4, '#ffe9b8', { glow: true })] });
  for (const [x, y, w] of [[-6.0, 0.5, 1.6], [-2.2, 0.9, 1.2], [1.0, 0.35, 1.8], [3.6, 1.1, 1.0], [6.4, 0.7, 1.4], [-4.4, 1.25, 0.8]]) r.back('wave', x, y, w, 0.03, '#5fa3c7', {}, 0.076);
  r.back('bridge deck', 5.25, 1.96, 6.5, 0.08, BR, {}, 0.09); for (const x of [2.6, 3.9, 5.7, 7.9]) r.back('bridge pier', x, 1.735, 0.08, 0.37, BR, {}, 0.083); for (const x of [4.6, 6.8]) r.back('bridge tower', x, 2.4, 0.14, 1.8, BR, {}, 0.1);
  r.items.push({ n: 'stay cable', layer: 'wall', parts: [...[4.6, 6.8].flatMap((tx) => [-1, 1].flatMap((sd) => [1, 2, 3].map((k): Part => ({ g: 'box', p: [tx + sd * k * 0.165, 2 + k * 0.2, r.B + 0.075], s: [k * 0.5186, 0.02, 0.02], c: BR, rz: -sd * Math.atan2(0.4, 0.33) })))),
    sp(4.6, 3.36, r.B + 0.11, 0.035, '#ff5a4d', { glow: true }), sp(6.8, 3.36, r.B + 0.11, 0.035, '#ff5a4d', { glow: true })] });
  for (let i = 0; i < 9; i++) r.flat('plank gap', 0, -3.6 + i * 0.95, 17, 0.03, '#946c44');
  /* 栏杆贴着后沿一整排；脚下那一条“水面”把它的占地一直连到后墙，谁也没法把东西摆到栏杆外面的“海里”去 */
  r.put('railing', [bx(0, 1.0, 0, 16.9, 0.07, 0.08, RAIL), bx(0, 0.5, 0, 16.9, 0.05, 0.04, RAIL), ...[-8.4, 8.4, ...Array.from({ length: 11 }, (_, k) => -7.15 + k * 1.5)].map((x) => bx(x, 0, 0, 0.08, 1.0, 0.08, RAIL)), bx(0, 0, -0.17, 16.9, 0.05, 0.24, SEA)], 0, zr);
  /* 钓位：小马扎（交叉的腿、一块布面）、竿架、饵料箱。竿子另算一件贴着后沿的东西——它要伸过栏杆，算进钓位就和栏杆“插在一起”了；不给小人手里加鱼竿 */
  const seat = (k: number): Part[] => [bx(0, 0.41, 0, 0.44, 0.04, 0.34, ['#1565c0', '#2e7d32', '#c62828'][k % 3]), ...[-0.19, 0.19].flatMap((x) => [0.6, -0.6].map((a) => bx(x, 0.004, 0, 0.03, 0.46, 0.03, '#8a9099', { rx: a }))),
    bx(0, 0, -0.7, 0.04, 1.04, 0.04, '#6b7078'), bx(0, 1.04, -0.7, 0.16, 0.03, 0.04, '#6b7078'), bx(-0.065, 1.07, -0.7, 0.03, 0.09, 0.04, '#6b7078'), bx(0.065, 1.07, -0.7, 0.03, 0.09, 0.04, '#6b7078'), bx(0.4, 0, -0.15, 0.3, 0.2, 0.22, '#2e7d32'), bx(0.4, 0.2, -0.15, 0.32, 0.03, 0.24, '#1b5e20')];
  fx.forEach((x, i) => {
    r.put('fishing spot', seat(i), x, fz);
    r.items.push({ n: 'fishing rod', layer: 'wall', parts: [{ g: 'box', p: [x, 1.17, fz - 0.78], s: [0.03, 0.03, 1.526], c: ['#22252b', '#6d4c41', '#c62828'][i % 3], rx: P / 4 }, bx(x, 0.14, zr - 0.16, 0.012, 1.57, 0.012, '#eef3f7')] });
    /* 浮漂：五只各有各的快慢，沉下去的时候下半截没进那条“水面”里。一只两个零件，合起来十个 */
    r.move([cy(0, 0, 0, 0.035, 0.12, '#f4f4f1'), sp(0, 0.16, 0, 0.05, '#ff3d2e')], [x, 0, zr - 0.15], [x, 0.12, zr - 0.15], [2.3, 3.1, 2.6, 3.4, 2.8][i], { mode: 'swing', off: i * 0.23 });
  });
  const pail = (c: string): Part[] => [cy(0, 0, 0, 0.19, 0.3, c), cy(0, 0.3, 0, 0.16, 0.012, '#9fd8ff'), bx(0, 0.3, 0, 0.42, 0.02, 0.02, '#8a9099')];
  [0, 2, 3].forEach((i, k) => r.put('fish bucket', pail(['#3d85c6', '#e53935', '#f4f4f1'][k]), fx[i] - 0.62, fz - 0.2));
  const lamp = (): Part[] => [bx(0, 0, 0, 0.1, 3.6, 0.1, '#4a5560'), bx(0, 3.5, 0.3, 0.08, 0.08, 0.7, '#4a5560'), bx(0, 3.42, 0.55, 0.28, 0.08, 0.36, '#fff3c4', { glow: true })];
  for (const x of [-7.8, 7.8]) r.put('street lamp', lamp(), x, -3.75);
  r.put('life ring stand', [bx(0, 0, 0, 0.08, 1.7, 0.08, '#e9edf0'), bx(0, 0.85, 0.05, 0.7, 0.8, 0.03, '#f4f4f1'), disc(0, 1.25, 0.09, 0.3, '#ff6d00'), disc(0, 1.25, 0.1, 0.16, '#f4f4f1'), bx(0, 0.9, 0.068, 0.5, 0.1, 0.006, '#c62828')], 6.9, -3.85);
  /* 前排：两张面朝海的长椅；鱼讯牌上五道横条一道比一道短（小鱼多、大鱼少）；渔具摊朝着栈桥中间，摊上插着几根出借的竿子 */
  for (const x of [-2.6, 1.4]) r.put('seating bench', benchBack(2.0, '#a67c52'), x, 3.3, P);
  r.put('fishing report board', [bx(-0.55, 0, 0, 0.06, 0.5, 0.5, '#8a9099'), bx(0.55, 0, 0, 0.06, 0.5, 0.5, '#8a9099'), bx(0, 0.5, 0, 1.3, 1.5, 0.06, '#f4f4f1'), bx(0, 1.72, 0.033, 1.1, 0.2, 0.006, '#1565c0'),
    ...[0.5, 0.3, 0.13, 0.04, 0.03].map((p, i) => bx(-0.5 + (0.14 + p * 0.9) / 2, 1.42 - i * 0.2, 0.033, 0.14 + p * 0.9, 0.1, 0.006, ['#90a4ae', '#4fc3f7', '#29b6f6', '#ff8f00', '#8d6e63'][i]))], -6.9, 3.5);
  r.put('tackle stand', [...counter(2.0, 0.6, 0.95, '#3f6f8f', '#e9edf0'), bx(0, 0.4, 0.303, 1.3, 0.36, 0.006, '#fff59d'), bx(-0.6, 1.0, 0, 0.32, 0.12, 0.26, '#2e7d32'), bx(-0.2, 1.0, 0.05, 0.3, 0.1, 0.24, '#c62828'), bx(0.45, 1.0, 0, 0.36, 0.06, 0.3, '#cfd3d8'), cy(0.45, 1.06, 0, 0.14, 0.02, '#f4f4f1'),
    cy(0.9, 1.0, -0.12, 0.1, 0.25, '#455a64'), ...[0, 1, 2, 3].map((k) => cy(0.84 + k * 0.04, 1.0, -0.12 + (k % 2) * 0.05, 0.012, 1.2 + k * 0.1, ['#22252b', '#6d4c41', '#c62828', '#1565c0'][k])), cy(0, 0, -0.45, 0.04, 2.4, '#8a9099')], 6.6, 3.4, -P / 2);
  r.put('tackle rack', shelf(1.2, 1.7, 0.4, '#8a6442', ['#ff7043', '#fdd835', '#4fc3f7', '#f4f4f1', '#2e7d32'], 4), 8.1, 3.8, -P / 2).ceil('beach umbrella', [cy(7.05, 2.4, 3.4, 1.3, 0.1, '#1e88e5'), cy(7.05, 2.5, 3.4, 0.75, 0.1, '#f4f4f1'), cy(7.05, 2.6, 3.4, 0.2, 0.08, '#1e88e5')]);
  r.put('garbage bin', [cy(0, 0, 0, 0.26, 0.8, '#2e7d32'), cy(0, 0.8, 0, 0.28, 0.05, '#1b5e20')], 4.6, 3.9);
  /* 人：管理员沿前排来回走，店老板站在渔具摊后面；熟人两位坐长椅、三位站在钓位之间看湖；钓位上坐着的、栈桥上散步的是背景人。看湖、钓鱼的都背对镜头 */
  r.who(-5.2, 2.2, { staff: true, walk: [4.6, 2.3], wear: 1, hat: 'cap:#ef6c00' }).who(7.5, 3.5, { staff: true, ry: -P / 2 });
  r.sit(-3.1, 3.3, P).sit(1.9, 3.3, P, { hold: 'cup' }).who(-4.75, -3.6, { ry: P }).who(-1.8, -3.6, { ry: P, hold: 'phone' }).who(4.25, -3.6, { ry: P });
  fx.forEach((x, i) => r.exs(x, fz, P, i === 3 ? { hat: 'cap:#f4f4f1' } : {}));
  r.ex(-7.2, 0.3, { walk: [5.2, 0.5], hold: 'phone' }).ex(4.4, -1.3, { walk: [-6.6, -1.5] });
  return r;
}

/** 每一种屋子：多大、摆什么、人站哪。v 是变体 */
const BUILD: Record<RoomKind, (v: string, pk: Pick) => Rm> = {
  // 一户人家的客厅：沙发、茶几、电视、饭桌
  home(_v, pk) {
    const r = new Rm(12, 8.4), cloth = pk(SOFT, 1); r.wall = pk(WALLS, 2); r.floor = pk(['#c9a678', '#b98f62', '#d4b58a'], 3);
    r.window(-3.2, 1.9, 2.6, 1.5).picture(0.3, 2.1, 1.3, 0.9, cloth);
    r.put('Sofa', sofa(3, cloth), -3.2, r.B + 0.45).put('tea table', table(1.6, 0.8, 0.45, '#8a6442', '#6d4c41'), -3.2, -2.1);
    r.put('TV stand', [bx(0, 0, 0, 3, 0.6, 0.6, '#8a6442'), bx(0, 0.6, -0.1, 2.2, 1.25, 0.08, '#15171c'), bx(0, 0.66, -0.057, 2.08, 1.13, 0.008, '#2a5d8f', { glow: true })], 2.6, r.B + 0.34);
    r.put('meal table', [...table(1.7, 1.1, 0.76, '#8a6442', '#6d4c41'), ...at(stool('#3b3f4a'), -1.1, 0), ...at(stool('#3b3f4a'), 1.1, 0)], 3.2, 2.4).put('Potted plant', plant(1.3), -5.2, 3);
    r.who(-2.5, 0.4).who(1.2, 1.3).who(3.6, 0.2).who(-0.4, 2.3).who(-4.4, 2.1);
    return r;
  },
  // 写字楼、居民楼的大堂：前台、形象墙、两组沙发、电梯
  lobby(_v, pk) { if (_v === 'casino') return woodbineCasino(); if (_v === 'cntower') return cnTowerDeck(); if (_v === 'home') return homeLobby(); if (_v === 'tencent') return tencentLobby(); if (_v === 'skycity') return skycityLobby(); if (_v === 'estate') return estateOffice(); if (_v === 'pingan') return pinganLobby(); if (_v === 'guomao') return guomaoLobby();
    const r = new Rm(12, 8.4), cloth = pk(SOFT, 1); r.wall = pk(WALLS, 2); r.floor = pk(['#d9d6cf', '#cfd6dc', '#ded7c8'], 3);
    r.window(-4.6, 1.9, 2.0, 1.5).back('feature wall', 0, 2.1, 4.2, 1.2, '#3b3f4a').back('feature wall light', 0, 2.1, 2.0, 0.3, '#ffd98a', { glow: true }, 0.09);
    r.back('elevator', 3.6, 1.2, 1.1, 2.4, '#aeb4bb').back('elevator', 4.9, 1.2, 1.1, 2.4, '#aeb4bb').back('elevator light', 4.25, 2.6, 0.5, 0.12, '#7cfc9a', { glow: true });
    r.put('front desk', counter(4.4, 0.8, 1.1, '#8a6442', '#f4f4f1'), 0, -2.9).put('Sofa', sofa(2.6, cloth), r.L + 0.45, 0.2, P / 2).put('Sofa', sofa(2.2, cloth), r.R - 0.45, -0.1, -P / 2);
    r.put('Potted plant', plant(1.3), -5.3, 3.4).put('Potted plant', plant(1.3), 5.3, 3.6);
    r.who(-0.9, -3.75, { staff: true }).who(1.1, -3.75, { staff: true }).who(-3.6, 1.0).who(3.6, 1.6).who(0.4, 2.2).who(-1.8, -1.6).who(2.2, -1.4);
    return r;
  },
  // 一家公司：前台和形象墙、两排工位、一间会议室、饮水机和打印机。变体：大厂、金融、外贸、中介、电商
  office(v, pk) { if (v === 'agency') return agencyShop(); if (v === 'ecom') return liveRoom(); if (v === 'cowork') return coworkSpace();
    if (v === 'tech') return techOffice('#2979ff');
    const r = new Rm(14, 9), acc = v === 'finance' ? '#b8860b' : v === 'trade' ? '#1565c0' : v === 'ecom' ? '#e91e63' : v === 'agency' ? '#2e7d32' : v === 'tech' ? '#2979ff' : pk(['#00a884', '#ff7043', '#7e57c2', '#2979ff'], 1);
    r.wall = '#eef1f4'; r.floor = '#cfd4da';
    r.back('feature wall', -4.6, 2.0, 3.4, 1.3, '#2b2f36').back('logo', -4.6, 2.05, 1.6, 0.42, acc, { glow: true }, 0.1).put('front desk', counter(3.0, 0.7, 1.08, '#f4f4f1', acc), -4.6, -3.0);
    for (const [z, n] of [[-0.9, 0], [1.9, 1]]) for (let k = 0; k < 4; k++) r.put('workstation', workDesk(acc, k + n), -3.6 + k * 1.7, z);
    r.put('meeting room', [...table(2.0, 0.9, 0.74, '#f4f4f1'), ...at(chair('#3b3f4a'), -0.5, 0.75, P), ...at(chair('#3b3f4a'), 0.5, 0.75, P), ...at(chair('#3b3f4a'), -0.5, -0.75), ...at(chair('#3b3f4a'), 0.5, -0.75),
      bx(0.42, 0, 1.33, 2.5, 1.0, 0.05, '#cfe3ee'), bx(0, 2.25, 1.33, 3.5, 0.05, 0.05, '#8a9099'), bx(-1.72, 0, 1.33, 0.06, 2.25, 0.06, '#8a9099'), bx(1.72, 0, 1.33, 0.06, 2.25, 0.06, '#8a9099'), bx(-1.72, 0, -0.05, 0.05, 1.0, 2.6, '#cfe3ee')], 5.2, -3.0);
    r.back('projector screen', 5.2, 1.8, 1.8, 1.0, '#1d6fb8', { glow: true }).left('whiteboard', 0.6, 1.6, 2.4, 1.2, '#fafafa');
    r.put('water cooler', waterCooler(), r.L + 0.4, 3.9).put('Potted plant', plant(1.2), r.L + 0.6, 2.6).put('printer', [bx(0, 0, 0, 0.6, 0.9, 0.6, '#d7dade'), bx(0, 0.9, 0, 0.5, 0.12, 0.5, '#3b3f4a')], r.R - 0.5, 0.2);
    if (v === 'ecom') r.put('livestream corner', [bx(0, 0, -0.5, 2.4, 2.2, 0.08, '#f8bbd0'), cy(-0.7, 0, 0.5, 0.03, 1.5, '#3b3f4a'), disc(-0.7, 1.6, 0.5, 0.26, '#fff7e0', { glow: true }), ...at(shelf(1.0, 1.4, 0.35, '#ffffff', SNACKS, 3), 0.6, -0.25), cy(0.2, 0, 0.6, 0.02, 1.2, '#3b3f4a'), bx(0.2, 1.2, 0.6, 0.09, 0.16, 0.02, '#15171c')], 4.4, 3.2, P);
    else if (v === 'agency') { for (let i = 0; i < 12; i++) r.back('listings board', -1.6 + (i % 6) * 0.62, 2.4 - Math.floor(i / 6) * 0.72, 0.5, 0.6, i % 4 === 1 ? '#fff59d' : '#ffffff', {}, 0.05); r.put('meeting table', [...round(0.5, 0.74, '#f4f4f1'), ...at(chair(acc), -0.8, 0, P / 2), ...at(chair(acc), 0.8, 0, -P / 2)], 4.6, 3.0); }
    else if (v === 'finance') { for (let i = 0; i < 4; i++) r.back('ticker screen', -1.5 + i * 1.05, 2.2, 0.95, 0.6, '#101418', {}, 0.05).back('ticker line', -1.5 + i * 1.05, 2.2 + (i % 2 ? 0.1 : -0.08), 0.75, 0.05, i % 2 ? '#39e58c' : '#ff5a36', { glow: true }, 0.08); r.put('Potted plant', plant(1.5), 4.6, 3.4); }
    else if (v === 'trade') { for (let i = 0; i < 3; i++) r.items.push({ n: 'world clock', layer: 'wall', parts: [disc(-1.6 + i * 0.9, 2.3, r.B + 0.03, 0.3, '#fafafa')] }); r.put('sample box', cartons(), 4.6, 3.2).put('sample rack', shelf(1.5, 1.8, 0.4, '#e8e4dc', SNACKS), r.L + 0.22, -1.5, P / 2); }
    else if (v === 'tech') { r.put('bean bag', [el(0, 0.33, 0, 0.5, 0.32, 0.5, '#ffb300'), el(1.1, 0.33, 0.2, 0.5, 0.32, 0.5, '#26a69a')], 4.2, 3.3); for (let i = 0; i < 10; i++) r.back('sticky note', -1.7 + (i % 5) * 0.5, 2.5 - Math.floor(i / 5) * 0.5, 0.36, 0.36, ['#fff59d', '#ffab91', '#a5d6a7', '#90caf9'][i % 4], {}, 0.05); }
    else r.put('Potted plant', plant(1.5), 4.6, 3.4);
    r.who(-5.1, -3.85, { staff: true }).who(-4.0, -3.85, { staff: true }).sit(-1.9, -0.42).sit(1.5, 2.38).sit(-3.6, 2.38).who(3.0, 0.5).who(-5.7, 0.4);
    return r;
  },
  // 健身房：一屋子举铁的人。后墙三个深蹲架（架子里的人扛着杠铃一蹲一起）、三张卧推凳、四台器械、两排哑铃架和镜子、两块硬拉的垫子；角上三台跑步机
  gym() {
    const r = new Rm(15, 10); r.wall = '#e8ecef'; r.floor = '#4a4f57'; r.light = { amb: 1.25, point: 8, tint: '#ffffff' };
    r.window(-5.05, 1.75, 3.6, 2.3).back('mirror', 0.2, 1.6, 6.4, 2.2, '#cfe8f5').left('mirror', 0.2, 1.5, 5.2, 2.0, '#cfe8f5');
    const tx = [-6.4, -5.05, -3.7]; tx.forEach((x) => r.put('treadmill', treadmill(), x, -3.75));
    /* 深蹲架：四根立柱、顶上一圈横梁、两根保护杠，后面的挂钩上备着一根杠铃 */
    const rack = (): Part[] => [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.7, 0, k * 0.6, 0.08, 2.3, 0.08, '#30343a')), bx(0, 2.3, -0.6, 1.48, 0.08, 0.08, '#30343a'), bx(0, 2.3, 0.6, 1.48, 0.08, 0.08, '#30343a'),
      bx(-0.7, 2.3, 0, 0.08, 0.08, 1.12, '#30343a'), bx(0.7, 2.3, 0, 0.08, 0.08, 1.12, '#30343a'), bx(-0.7, 0.7, 0, 0.06, 0.06, 1.12, '#c62828'), bx(0.7, 0.7, 0, 0.06, 0.06, 1.12, '#c62828'),
      bx(0, 1.85, -0.5, 1.9, 0.04, 0.04, '#cfd3d8'), bx(-0.86, 1.67, -0.5, 0.05, 0.4, 0.4, '#15171c'), bx(0.86, 1.67, -0.5, 0.05, 0.4, 0.4, '#15171c')];
    const rx = [-1.9, 0.2, 2.3]; rx.forEach((x) => r.put('squat rack', rack(), x, -3.7));
    r.put('locker', lockers(1.8), 5.6, r.B + 0.28);
    const bxs = [-4.6, -2.2, 0.2]; bxs.forEach((x) => r.put('bench press', benchPress(), x, -0.9));
    /* 器械：后面一摞配重片，一个座位一块靠背，头顶一根拉杆 */
    const machine = (c: string): Part[] => [bx(0, 0, -0.5, 0.5, 1.9, 0.3, '#30343a'), bx(0, 0.3, -0.346, 0.3, 1.2, 0.008, c), bx(0, 1.9, -0.1, 0.9, 0.08, 1.0, '#8a9099'), bx(-0.41, 0, 0.36, 0.06, 1.9, 0.06, '#8a9099'), bx(0.41, 0, 0.36, 0.06, 1.9, 0.06, '#8a9099'),
      bx(0, 0.4, 0.12, 0.5, 0.08, 0.5, '#1f2227'), bx(0, 0.48, -0.16, 0.5, 0.6, 0.08, '#1f2227'), bx(0, 1.6, 0.2, 0.9, 0.05, 0.05, '#cfd3d8'), cy(0, 0, 0.12, 0.05, 0.4, '#6b7078')];
    const ms: [number, number][] = [[3.0, -0.9], [4.7, -0.9], [3.0, 1.5], [4.7, 1.5]]; ms.forEach(([x, z], i) => r.put('weight machine', machine(['#c62828', '#1565c0', '#f2c200', '#2e7d32'][i]), x, z));
    r.put('dumbbell rack', dumbbells(), r.L + 0.3, -1.2, P / 2).put('dumbbell rack', dumbbells(), r.L + 0.3, 1.6, P / 2).put('dumbbell bench', benchSeat(1.2, '#1f2227'), -6.0, -1.2, P / 2).put('dumbbell bench', benchSeat(1.2, '#1f2227'), -6.0, 1.6, P / 2);
    r.flat('deadlift mat', -3.2, 2.7, 2.6, 1.6, '#22252b').flat('deadlift mat', -0.4, 2.7, 2.6, 1.6, '#22252b');
    r.put('plate tree', [cy(0, 0, 0, 0.3, 0.05, '#30343a'), cy(0, 0.05, 0, 0.04, 1.1, '#8a9099'), cy(0, 0.2, 0, 0.24, 0.08, '#15171c'), cy(0, 0.32, 0, 0.22, 0.08, '#c62828'), cy(0, 0.44, 0, 0.2, 0.08, '#1565c0'), cy(0, 0.56, 0, 0.17, 0.08, '#f2c200')], 1.5, 3.9);
    r.put('kettlebell', [sp(0, 0.16, 0, 0.16, '#15171c'), sp(0.42, 0.14, 0.05, 0.14, '#c62828'), sp(0.8, 0.12, 0, 0.12, '#1565c0')], -5.9, 3.9);
    r.put('front desk', counter(2.2, 0.6, 1.05, '#30343a', '#ff7043'), r.R - 1.0, 0.9, P / 2).right('Membership rates', 0.9, 2.2, 1.6, 0.7, '#ff7043', { glow: true }).put('water cooler', waterCooler(), r.R - 0.4, 4.4);
    /* 上班的：教练站在深蹲架旁边盯动作，前台在柜台后面 */
    r.who(1.25, -2.3, { staff: true, ry: P }).who(r.R - 0.32, 0.9, { staff: true, ry: -P / 2 });
    const run = (x: number): Stand => ({ x, z: -3.6, y: 0.2, ry: P, a: 'Run', on: true }), squat = (x: number): Stand => ({ x, z: -3.65, ry: 0, a: 'Squat', bar: 1.42, on: true }), dead = (x: number): Stand => ({ x, z: 2.7, ry: 0, a: 'Squat', bar: 0.82 });
    /* 有名有姓的客人也都在练：两个深蹲、一个硬拉、一个坐在卧推凳上、一个在器械上、一个在跑 */
    r.stand.push(squat(rx[0]), squat(rx[2]), dead(-3.2), run(tx[0])); r.sit(bxs[0], -0.55).sit(ms[1][0], ms[1][1] + 0.12, 0);
    r.extras.push(squat(rx[1]), dead(-0.4), run(tx[1]), run(tx[2]));
    r.exs(bxs[1], -0.55).exs(bxs[2], -0.55).exs(ms[0][0], ms[0][1] + 0.12, 0).exs(ms[2][0], ms[2][1] + 0.12, 0).exs(ms[3][0], ms[3][1] + 0.12, 0).exs(-6.0, -1.2, -P / 2, { hold: 'dumbbell' }).exs(-6.0, 1.6, -P / 2, { hold: 'dumbbell' });
    /* 龙门架（两根立柱、一根横梁、两边的配重和拉索），前面的人在夹胸；哑铃区站着两个举哑铃的 */
    r.put('Power rack', [bx(-1.3, 0, 0, 0.3, 2.4, 0.5, '#30343a'), bx(1.3, 0, 0, 0.3, 2.4, 0.5, '#30343a'), bx(0, 2.4, 0, 2.9, 0.12, 0.3, '#30343a'), bx(-1.3, 0.3, 0.253, 0.2, 1.4, 0.006, '#c62828'), bx(1.3, 0.3, 0.253, 0.2, 1.4, 0.006, '#1565c0'),
      bx(-0.95, 1.2, 0, 0.02, 1.2, 0.02, '#cfd3d8', { rz: -0.35 }), bx(0.95, 1.2, 0, 0.02, 1.2, 0.02, '#cfd3d8', { rz: 0.35 })], 3.9, 3.55);
    r.ex(3.9, 2.8, { ry: 0, a: 'Clapping' }).ex(-5.3, 2.9, { ry: P / 2, a: 'Clapping', hold: 'dumbbell' }).ex(-5.35, 0.25, { ry: P / 2, a: 'Clapping', hold: 'dumbbell' });
    return r;
  },
  // 网吧：四排二十四台电脑，座位上都是在打游戏的人；前台和零食架、饮料柜、等位的沙发。灯暗，屏幕和灯带是亮的
  netbar() {
    const r = new Rm(14, 10); r.wall = '#262b3a'; r.floor = '#30364a'; r.light = { amb: 0.8, point: 4, tint: '#9db4ff' }; r.lamp = false;
    const rows = [-3.5, -1.3, 0.9, 3.1], xs = [-6.1, -4.6, -3.1, -1.6, -0.1, 1.4], seat = ['#ff3d5a', '#3fd0ff', '#b56bff', '#39e58c'], scr = ['#3fd0ff', '#7cfc9a', '#ffb84d', '#ff7ad9'];
    /* 每台机子：显示器上挂着耳机，桌子底下一条跑马灯；三台里有一台桌上摆着泡面和饮料 */
    const more = (i: number, k: number): Part[] => [bx(0.28, 1.2, -0.36, 0.16, 0.1, 0.06, seat[(i + k) % 4]), bx(0, 0.04, -0.5, 1.2, 0.03, 0.03, scr[(i + k) % 4], { glow: true }),
      ...((i * 2 + k) % 3 === 0 ? [cy(-0.48, 0.74, -0.02, 0.06, 0.12, '#e53935'), cy(-0.48, 0.86, -0.02, 0.065, 0.015, '#f4f4f1'), cy(-0.32, 0.74, 0.02, 0.035, 0.12, '#3fd0ff')] : [])];
    rows.forEach((z, i) => xs.forEach((x, k) => r.put('computer station', pcDesk(seat[(i + k) % 4], scr[(i * 2 + k) % 4], more(i, k)), x, z)));
    r.put('Snack shelf', shelf(2.4, 1.9, 0.4, '#2f3445', SNACKS), 4.6, r.B + 0.22).put('front desk', [...counter(2.6, 0.7, 1.08, '#1b1d26', '#3fd0ff'), bx(-0.7, 1.13, 0, 0.4, 0.3, 0.3, '#15171c'), cy(0.5, 1.13, 0.1, 0.07, 0.16, '#e53935'), cy(0.7, 1.13, 0.1, 0.07, 0.16, '#fdd835')], 4.6, -3.3);
    r.put('drink cooler', fridge(), r.R - 0.34, -1.2, -P / 2).put('Sofa', sofa(2.0, '#3a3f55'), 4.2, 4.3, P);
    r.back('Neon', 4.6, 2.75, 2.6, 0.5, '#ff3ea5', { glow: true }).back('LED strip', -3.1, 3.05, 7.4, 0.07, '#3fd0ff', { glow: true }).left('poster', -1.0, 1.9, 1.6, 1.1, '#b56bff', { glow: true });
    r.who(4.1, -4.13, { staff: true }).who(5.2, -4.13, { staff: true });
    const mine = new Set(['0,0', '2,1', '3,2', '1,3']); /* 这四个座位留给有名有姓的客人，别的座位上是背景人 */
    rows.forEach((z, i) => xs.forEach((x, k) => { if (mine.has(k + ',' + i)) r.sit(x, z + 0.48); else r.exs(x, z + 0.48); }));
    r.who(2.9, 0.6).who(4.6, -1.9, { ry: P }).exs(3.7, 4.25).exs(4.7, 4.25);
    return r;
  },
  // 银行营业厅：一排柜台窗口、一米线、等候椅、理财经理的桌子、取款机、取号机、填单台
  bank() {
    const r = new Rm(13, 8.4); r.wall = '#f2efe9'; r.floor = '#d8d2c6';
    r.back('Bank logo band', -2.35, 2.9, 8.0, 0.5, '#c62828').back('Bank name', -2.35, 2.9, 2.6, 0.24, '#ffe9b8', { glow: true }, 0.1);
    const win = [-2.85, -0.95, 0.95, 2.85];
    r.put('counter', [bx(0, 0, 0, 7.8, 1.05, 0.7, '#e7e1d6'), bx(0, 1.05, 0, 7.9, 0.05, 0.8, '#8a6442'), ...[-3.8, -1.9, 0, 1.9, 3.8].map((x) => bx(x, 1.1, 0, 0.06, 1.1, 0.5, '#8a9099')), bx(0, 2.2, 0, 7.8, 0.12, 0.5, '#8a9099'),
      ...win.flatMap((x) => [bx(x, 2.32, 0.02, 0.9, 0.3, 0.06, '#15171c'), bx(x, 2.38, 0.054, 0.5, 0.18, 0.008, '#ff5a36', { glow: true }), bx(x, 1.1, -0.2, 1.7, 0.5, 0.03, '#bfe3f7')])], -2.35, -2.75);
    r.flat('wait-here line', -2.35, -1.5, 7.6, 0.1, '#f2c200').put('waiting chair', waitRow(5, '#3d6fb4'), -3.2, 0.6, P).put('waiting chair', waitRow(5, '#3d6fb4'), -3.2, 2.0, P);
    r.put('advisor desk', [...table(1.6, 0.8, 0.74, '#8a6442'), ...at(lift(monitor('#9fd8ff'), 0.74), -0.4, -0.1), ...at(chair('#3b3f4a'), 0, -0.75), ...at(chair('#7a8799'), -0.4, 0.75, P), ...at(chair('#7a8799'), 0.4, 0.75, P)], 4.4, -2.9);
    for (const z of [-0.9, 0.1]) r.put('ATM', atm(), r.R - 0.3, z, -P / 2);
    r.put('queue ticket machine', kiosk('#c62828'), 2.6, 2.6).put('form desk', counter(1.4, 0.5, 1.05, '#e7e1d6', '#8a6442'), -5.6, 3.6).put('Potted plant', plant(1.1), 5.8, 3.55);
    r.who(-3.3, -3.7, { staff: true }).who(1.6, 2.4, { staff: true });
    r.sit(-2.64, 0.58).sit(-3.76, 1.98).who(-5.2, -1.85, { ry: P }).who(5.45, 0.1, { ry: P / 2 }).who(0.6, 1.2);
    return r;
  },
  // 家庭诊所 / 医院的门诊大厅：挂号、收费、取药三个窗口，叫号屏，候诊椅，一间诊室，导诊台，体重秤，轮椅。医院多一片输液区
  clinic(v) {
    const big = v === 'hospital', r = new Rm(big ? 15.4 : 13, 8.4), dx = big ? 1.2 : 0; r.wall = '#eef4f2'; r.floor = '#dfe7e4';
    r.put('service window', [bx(0, 0, 0, 5.6, 1.05, 0.7, '#f7faf9'), bx(0, 1.05, 0, 5.7, 0.05, 0.8, '#2e9c6a'), ...[-2.8, -0.93, 0.93, 2.8].map((x) => bx(x, 1.1, 0, 0.06, 1.0, 0.5, '#9aa6a2')), bx(0, 2.1, 0, 5.6, 0.1, 0.5, '#9aa6a2'),
      ...[-1.87, 0, 1.87].flatMap((x) => [bx(x, 2.2, 0.02, 1.3, 0.32, 0.06, '#2e9c6a'), bx(x, 2.27, 0.054, 0.8, 0.18, 0.008, '#eafff3', { glow: true })])], -3.3 + dx, -2.9);
    r.back('Queue screen', -3.3 + dx, 2.95, 3.2, 0.5, '#15171c').back('Queue number', -3.3 + dx, 2.95, 2.6, 0.2, '#ff5a36', { glow: true }, 0.09);
    r.back('cross', 0.9 + dx, 2.3, 0.3, 1.0, '#e53935', {}, 0.07).back('cross', 0.9 + dx, 2.3, 1.0, 0.3, '#e53935', {}, 0.07);
    r.put('Exam room', [bx(-1.9, 0, 0, 0.06, 1.5, 2.5, '#cfe3dd'), bx(0.5, 0, 1.22, 2.9, 1.5, 0.06, '#cfe3dd'), ...at(table(1.3, 0.65, 0.74, '#f4f4f1'), -0.9, 0.25), ...at(lift(monitor('#9fd8ff'), 0.74), -1.1, 0.2), ...at(chair('#2e9c6a'), -0.9, -0.5),
      ...at(bed(0.8, 1.9, '#8fd3f4'), 0.95, -0.75, P / 2), bx(0.95, 2.0, -0.25, 2.0, 0.04, 0.04, '#9aa6a2'), bx(1.75, 0.9, -0.25, 0.4, 1.1, 0.04, '#9fd4c2')], 4.5 + dx, -2.9);
    r.put('clinic chair', waitRow(5, '#5aa58c'), -3.3 + dx, 0.4, P).put('clinic chair', waitRow(5, '#5aa58c'), -3.3 + dx, 1.8, P);
    r.put('Triage desk', [...counter(1.8, 0.6, 1.05, '#f7faf9', '#2e9c6a'), bx(0, 0.35, 0.303, 0.3, 0.1, 0.008, '#e53935'), bx(0, 0.25, 0.303, 0.1, 0.3, 0.008, '#e53935')], 3.4 + dx, 1.4);
    r.put('Scale', [bx(0, 0, 0, 0.4, 0.06, 0.5, '#cfd8dc'), cy(0, 0.06, -0.2, 0.03, 1.3, '#9aa6a2'), bx(0, 1.3, -0.2, 0.3, 0.22, 0.06, '#f4f4f1')], -5.9 + dx, 3.4);
    r.put('Wheelchair', [bx(0, 0.45, 0, 0.5, 0.06, 0.5, '#2b2f36'), bx(0, 0.51, -0.23, 0.5, 0.5, 0.04, '#2b2f36'), wheel(-0.3, 0.3, -0.05, 0.3, 0.04, '#9aa6a2'), wheel(0.3, 0.3, -0.05, 0.3, 0.04, '#9aa6a2'), bx(0, 0.14, 0.32, 0.4, 0.03, 0.14, '#9aa6a2')], -5.6 + dx, -0.9).put('Potted plant', plant(1.1), 5.8 + dx, 3.55);
    if (big) { [-2.2, -0.4, 1.4].forEach((z) => r.put('IV chair', [bx(0, 0.4, 0, 0.6, 0.1, 0.6, '#5aa58c'), bx(0, 0.5, -0.27, 0.6, 0.7, 0.08, '#5aa58c'), bx(0, 0, 0, 0.5, 0.4, 0.5, '#9aa6a2'), cy(0.5, 0, -0.1, 0.02, 1.9, '#9aa6a2'), bx(0.5, 1.6, -0.1, 0.12, 0.2, 0.05, '#e3f2fd')], r.L + 0.5, z, P / 2));
      r.left('IV area', -0.4, 2.6, 2.4, 0.4, '#2e9c6a').put('Stretcher', [...at(bed(0.75, 1.9, '#e3f2fd'), 0, 0), wheel(-0.3, 0.1, 0.7, 0.1, 0.05, '#555b63'), wheel(0.3, 0.1, 0.7, 0.1, 0.05, '#555b63')], r.L + 1.6, 3.5, P / 2); }
    if (big) { r.put('Hospital bed', [...bed(0.9, 2.0, '#e3f2fd'), bx(-0.47, 0.44, 0.2, 0.03, 0.3, 1.2, '#9aa6a2'), bx(0.47, 0.44, 0.2, 0.03, 0.3, 1.2, '#9aa6a2'), cy(0.7, 0, -0.8, 0.02, 1.9, '#9aa6a2'), bx(0.7, 1.6, -0.8, 0.12, 0.2, 0.05, '#e3f2fd'),
      bx(-0.75, 0, -0.85, 0.36, 1.1, 0.3, '#eceff1'), bx(-0.75, 1.1, -0.85, 0.4, 0.3, 0.06, '#15171c'), bx(-0.75, 1.18, -0.817, 0.3, 0.14, 0.006, '#39e58c', { glow: true })], 0.2, 3.2, P / 2); r.ex(0.2, 2.0, { ry: 0, wear: 6, hat: 'nurse' }); }
    r.who(3.4 + dx, 0.75, { staff: true, wear: 6, hat: 'nurse' }).sit(3.6 + dx, -3.4, 0, { staff: true, wear: 6 });
    r.sit(-2.74 + dx, 0.38).sit(-3.86 + dx, 1.78).who(-3.3 + dx, -2.0, { ry: P }).who(0.9 + dx, 2.9).who(-5.2 + dx, 1.4);
    if (big) r.sit(r.L + 0.52, -0.4, P / 2);
    return r;
  },
  // 商场的中庭：两层。一楼一排店面和橱窗，奶茶亭，扶梯上二楼；二楼一圈走廊，玻璃栏杆后面是店面和影院
  mall(_v, pk) {
    const r = new Rm(16, 10, 6.4); r.wall = '#f1ede6'; r.floor = '#e6e1d8'; r.light = { amb: 1.3, point: 9, tint: '#fff6e6' };
    const shops = ['#e91e63', '#1e88e5', '#43a047', '#fb8c00', '#8e24aa'], k0 = pk([0, 1, 2, 3, 4], 1);
    [-6, -2, 2, 6].forEach((x, i) => { r.back('signboard', x, 2.75, 3.6, 0.5, shops[(i + k0) % 5], { glow: true }).back('Shop window', x - 0.75, 1.3, 1.9, 2.0, '#cfe8f5').back('doorway', x + 1.05, 1.15, 1.1, 2.3, '#3b3f4a'); r.put('mannequin', mannequin(shops[(i + k0 + 2) % 5]), x - 0.75, r.B + 0.5); });
    r.ceil('Second floor', [bx(0, 3.2, -3.8, 16, 0.2, 2.4, '#d9d4ca'), bx(-2.4, 3.4, -2.63, 11.2, 0.95, 0.05, '#bfe3f7'), bx(6.5, 3.4, -2.63, 3.0, 0.95, 0.05, '#bfe3f7'), bx(-2.4, 4.35, -2.63, 11.2, 0.05, 0.08, '#8a9099'), bx(6.5, 4.35, -2.63, 3.0, 0.05, 0.08, '#8a9099'), bx(4.1, 3.2, -2.28, 1.8, 0.2, 0.64, '#d9d4ca')]);
    [-5.4, 0, 5.4].forEach((x, i) => r.back('Second-floor sign', x, 5.65, 4.6, 0.45, shops[(i + k0 + 3) % 5], { glow: true }).back('Second-floor window', x, 4.35, 4.2, 1.7, i === 1 ? '#1c2530' : '#cfe8f5'));
    r.back('Movie poster', 0, 4.35, 2.6, 1.2, '#ff7043', { glow: true }, 0.09);
    for (const x of [-4, 0]) r.put('pillar', [cy(0, 0, 0, 0.18, 3.2, '#d9d4ca')], x, -2.85);
    const th = Math.atan2(3.3, 5.7), ex = 1.25, ez = -1.95;
    r.put('escalator', [{ g: 'box', p: [ex, 1.86, ez], s: [6.59, 0.2, 0.9], c: '#5f6368', rz: th }, { g: 'box', p: [ex, 2.26, ez - 0.47], s: [6.59, 0.7, 0.05], c: '#bfe3f7', rz: th }, { g: 'box', p: [ex, 2.26, ez + 0.47], s: [6.59, 0.7, 0.05], c: '#bfe3f7', rz: th },
      { g: 'box', p: [ex, 2.64, ez - 0.47], s: [6.59, 0.06, 0.09], c: '#22252b', rz: th }, { g: 'box', p: [ex, 2.64, ez + 0.47], s: [6.59, 0.06, 0.09], c: '#22252b', rz: th }, bx(-2.3, 0, ez, 0.9, 0.04, 1.0, '#8a9099')]);
    r.put('Bubble tea kiosk', [bx(0, 0, 0.8, 2.4, 1.0, 0.4, '#ffffff'), bx(-1.0, 0, -0.1, 0.4, 1.0, 1.4, '#ffffff'), bx(1.0, 0, -0.1, 0.4, 1.0, 1.4, '#ffffff'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => cy(i * 1.1, 1.0, k * 0.9, 0.04, 1.2, '#8a9099')),
      bx(0, 2.2, 1.0, 2.5, 0.3, 0.05, shops[(k0 + 3) % 5], { glow: true }), bx(-1.22, 2.2, 0, 0.05, 0.3, 1.95, shops[(k0 + 3) % 5]), bx(1.22, 2.2, 0, 0.05, 0.3, 1.95, shops[(k0 + 3) % 5]), bx(-0.5, 1.0, 0.8, 0.3, 0.4, 0.3, '#cfd3d8'), cy(0.3, 1.0, 0.8, 0.06, 0.24, '#ffffff'), cy(0.5, 1.0, 0.8, 0.06, 0.18, '#ffffff')], -4.0, 1.0);
    r.put('seating bench', benchSeat(2.0), 1.4, 2.7).put('planter box', planter(), -7.2, 4.2).put('planter box', planter(), 7.2, 0.4).put('Pop-up stand', [...table(1.6, 0.7, 0.8, '#ffffff'), bx(0, 0.85, -0.3, 1.6, 1.3, 0.04, shops[(k0 + 1) % 5]), bx(-0.4, 0.8, 0.05, 0.3, 0.2, 0.3, '#fdd835'), bx(0.3, 0.8, 0.05, 0.4, 0.14, 0.3, '#f4f4f1')], 4.8, 1.6);
    r.put('service desk', counter(2.0, 0.6, 1.05, '#ffffff', '#e91e63'), r.L + 0.9, 1.6, P / 2);
    r.ceil('Hanging banner', [-5, 0, 5].map((x, i) => bx(x, 4.7, 1.6, 0.9, 1.4, 0.03, shops[(i + k0) % 5])));
    r.who(r.L + 0.28, 1.6, { staff: true, ry: P / 2 }).who(-4.0, 0.9, { staff: true, on: true });
    r.who(1.9, 0.5).who(-1.0, 3.3).who(5.9, 3.6).sit(1.4, 2.7, 0).who(-4.2, -3.7, { y: 3.4, on: true }).who(2.2, -3.9, { y: 3.4, on: true }).who(-1.2, -0.3);
    /* 中庭的珠宝柜（一圈亮着的柜子，柜姐站在里面），和拎着袋子逛的人 */
    r.put('Jewellery case', ring('#ffe9a8', [sp(-0.6, 1.06, 0.8, 0.08, '#ffd54f'), sp(0.5, 1.06, 0.8, 0.08, '#e0e0e0')]), 5.0, -0.1);
    r.ex(5.0, -0.1, { on: true, wear: 7 }).ex(3.35, -0.1, { ry: P / 2 }).ex(-6.0, 4.3, { walk: [6.4, 4.3], hold: 'bag' }).ex(-2.2, -0.9, { walk: [3.2, -0.9], hold: 'bag' });
    return r;
  },
  // 酒店大堂：前台和背景墙（三个钟）、电梯、沙发区、行李车、自助早餐台、吊灯
  hotel() {
    const r = new Rm(13, 8.4, 3.8); r.wall = '#efe6d6'; r.floor = '#d9c9ae';
    r.flat('Rug', -3.9, 1.9, 4.6, 3.2, '#7a3b46').back('Feature wall', -2.6, 2.1, 5.2, 2.6, '#6d4c41').back('Gold trim', -2.6, 3.1, 4.6, 0.06, '#d4af37', {}, 0.09);
    r.items.push({ n: 'world clock', layer: 'wall', parts: [-3.8, -2.6, -1.4].map((x) => disc(x, 2.4, r.B + 0.09, 0.26, '#fafafa')) });
    r.back('elevator', 3.3, 1.2, 1.1, 2.4, '#aeb4bb').back('elevator', 4.6, 1.2, 1.1, 2.4, '#aeb4bb').back('elevator light', 3.95, 2.6, 0.5, 0.12, '#ffd98a', { glow: true });
    r.put('front desk', [...counter(4.8, 0.8, 1.1, '#5d4037', '#f1ede6'), ...at(lift(monitor('#9fd8ff'), 1.15), -1.2, -0.1, P), cy(0.6, 1.15, 0.1, 0.07, 0.06, '#d4af37'), cy(1.8, 1.15, 0, 0.09, 0.3, '#1565c0'), sp(1.8, 1.6, 0, 0.2, '#e91e63')], -2.6, -2.8);
    r.put('Sofa', sofa(2.2, '#b08a5b'), -5.4, 1.9, P / 2).put('Sofa', sofa(2.2, '#b08a5b'), -2.4, 1.9, -P / 2).put('tea table', round(0.5, 0.45, '#5d4037'), -3.9, 1.9);
    r.put('luggage cart', [bx(0, 0.12, 0, 0.7, 0.06, 1.1, '#b8860b'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => cy(i * 0.3, 0.18, k * 0.5, 0.025, 1.4, '#d4af37')), bx(0, 1.58, -0.5, 0.66, 0.04, 0.04, '#d4af37'), bx(0, 1.58, 0.5, 0.66, 0.04, 0.04, '#d4af37'),
      bx(0, 0.18, 0.2, 0.5, 0.6, 0.3, '#1565c0'), bx(0, 0.18, -0.2, 0.45, 0.45, 0.28, '#6d4c41')], 1.4, -0.4);
    r.put('Breakfast bar', [...counter(3.0, 0.7, 0.9, '#f1ede6', '#5d4037'), ...[-1.0, -0.3, 0.4].flatMap((x) => [bx(x, 0.95, 0, 0.5, 0.14, 0.4, '#cfd3d8'), el(x, 1.09, 0, 0.24, 0.12, 0.19, '#e9edf0')]), cy(1.05, 0.95, 0.1, 0.1, 0.3, '#ff9800', { glow: true }), cy(1.3, 0.95, 0.1, 0.1, 0.3, '#fdd835', { glow: true }), cy(1.15, 0.95, -0.18, 0.12, 0.12, '#ffffff')], r.R - 0.45, -1.4, -P / 2);
    r.ceil('pendant light', [sp(0, 3.3, 0.6, 0.2, '#ffe9b8', { glow: true }), sp(-0.4, 3.15, 0.6, 0.13, '#ffe9b8', { glow: true }), sp(0.4, 3.15, 0.6, 0.13, '#ffe9b8', { glow: true }), sp(0, 3.15, 0.2, 0.13, '#ffe9b8', { glow: true }), sp(0, 3.15, 1.0, 0.13, '#ffe9b8', { glow: true })]);
    r.put('Potted plant', plant(1.0), -5.9, 3.66).put('Potted plant', plant(1.3), 5.8, 3.5).put('Potted plant', plant(1.1), -5.9, -0.6);
    r.who(-3.4, -3.72, { staff: true }).who(2.5, -0.2, { staff: true });
    r.sit(-5.35, 1.9, P / 2).sit(-2.45, 1.9, -P / 2).who(-1.4, -1.85, { ry: P }).who(5.2, -1.4, { ry: P / 2 }).who(0.6, 2.4);
    return r;
  },
  // 法庭：台上是审判席（三把高背椅），台下书记员的桌子，两边是原告席和被告席，一道栏杆后面是旁听席
  court() {
    const r = new Rm(12, 9, 3.8); r.wall = '#efe9de'; r.floor = '#9a7b5b';
    r.back('wainscot', 0, 0.6, 12, 1.2, '#7a5a3e').items.push({ n: 'Crest', layer: 'wall', parts: [disc(0, 2.8, r.B + 0.03, 0.55, '#c9a04a')] });
    r.put('Judge\'s bench', [bx(0, 0, 0, 7.6, 0.3, 1.9, '#7a5a3e'), bx(0, 0.3, 0.45, 6.2, 0.95, 0.6, '#5d4037'), bx(0, 1.25, 0.45, 6.3, 0.05, 0.7, '#3e2a20'),
      ...[-1.6, 0, 1.6].flatMap((x) => [bx(x, 0.71, -0.35, 0.5, 0.08, 0.5, '#3e2a20'), bx(x, 0.79, -0.6, 0.5, 1.0, 0.06, '#3e2a20'), bx(x, 1.3, 0.6, 0.5, 0.14, 0.04, '#f4f4f1')])], 0, -3.5);
    r.put('Clerk\'s desk', [...table(1.8, 0.6, 0.74, '#5d4037', '#3e2a20'), bx(0.3, 0.74, 0, 0.36, 0.02, 0.26, '#3b3f4a'), bx(0.3, 0.76, -0.13, 0.36, 0.24, 0.02, '#9fd8ff', { glow: true }), ...at(chair('#3e2a20'), 0, -0.55)], 0, -1.5);
    r.put('Plaintiff\'s table', [...table(0.7, 2.0, 0.74, '#5d4037', '#3e2a20'), ...at(chair('#7a5a3e'), -0.7, -0.5, P / 2), ...at(chair('#7a5a3e'), -0.7, 0.5, P / 2), bx(0, 0.74, 0, 0.14, 0.12, 0.5, '#f4f4f1')], -4.3, -0.4);
    r.put('Defendant\'s table', [...table(0.7, 2.0, 0.74, '#5d4037', '#3e2a20'), ...at(chair('#7a5a3e'), 0.7, -0.5, -P / 2), ...at(chair('#7a5a3e'), 0.7, 0.5, -P / 2), bx(0, 0.74, 0, 0.14, 0.12, 0.5, '#f4f4f1')], 4.3, -0.4);
    r.put('railing', [bx(0, 0, 0, 5.0, 0.9, 0.08, '#5d4037')], -3.3, 1.4).put('railing', [bx(0, 0, 0, 5.0, 0.9, 0.08, '#5d4037')], 3.3, 1.4);
    for (const z of [2.3, 3.5]) for (const x of [-3.0, 3.0]) r.put('public gallery', benchBack(3.6, '#7a5a3e'), x, z, P);
    r.sit(0, -2.05, 0, { staff: true }).who(5.5, 1.0, { staff: true });
    r.sit(-5.0, -0.9, P / 2).sit(-3.6, 2.3).sit(2.2, 3.5).who(0, 2.9).who(-5.5, 2.9);
    return r;
  },
  // 小餐馆：出餐台和后厨的窗口、墙上的菜牌、饮料柜、几张桌子。变体：面馆、快餐、蒸笼点心、烧烤、茶餐厅、海鲜档、茶楼
  eatery(v) { if (v === 'tearoom') return dimsumHall(); if (v === 'chaa') return chaaRoom(); if (v === 'bbq') return bbqRoom(); if (v === 'seafood') return seafoodHall(); if (v === 'congee') return congeeRoom(); if (v === 'malatang') return malatangRoom(); if (v === 'salad') return saladBar(); if (v === 'theme') return themeRestaurant(); if (v === 'breakfast') return breakfastStall(); if (v === 'offal') return offalStall(); if (v === 'ciba') return cibaStall(); if (v === 'fishball') return fishballStall(); if (v === 'aici') return aiciStall(); if (v === 'waffle') return waffleStall(); if (v === 'hotpot') return hotpotRoom(); if (v === 'cheung') return cheungRoom(); if (v === 'roast') return roastRoom(); if (v === 'leicha') return leichaHouse();
    if (v === '') return fastRice();
    const r = new Rm(11, 8), pal = ({ fastfood: ['#d32f2f', '#ffca28'], chaa: ['#2e7d32', '#f5f0e1'], bbq: ['#5d4037', '#ff7043'], seafood: ['#0277bd', '#e1f5fe'], tearoom: ['#8d1c1c', '#d4af37'], steam: ['#6d4c41', '#fff3e0'], noodle: ['#c62828', '#fff8e1'] } as Record<string, string[]>)[v] || ['#e65100', '#fff3e0'];
    r.wall = '#f6efe2'; r.floor = v === 'fastfood' ? '#e8e2d5' : '#cdbfa8';
    const extra: Part[] = v === 'noodle' ? [cy(1.3, 1.1, 0, 0.28, 0.4, '#b0b6bd'), cy(0.6, 1.1, 0.1, 0.13, 0.2, '#ffffff')] : v === 'steam' || v === 'tearoom' ? [0, 1, 2].flatMap((i) => [cy(1.2, 1.1 + i * 0.13, 0, 0.3, 0.12, '#c9a36b'), cy(0.5, 1.1 + i * 0.13, 0, 0.24, 0.12, '#d7b77a')])
      : v === 'bbq' ? [bx(1.1, 1.1, 0, 1.1, 0.12, 0.4, '#2b2f36'), bx(1.1, 1.22, 0, 0.9, 0.02, 0.26, '#ff5a36', { glow: true })] : v === 'fastfood' ? [bx(1.3, 1.1, 0, 0.6, 0.5, 0.4, '#c62828'), bx(0.4, 1.1, 0, 0.5, 0.3, 0.4, '#cfd3d8')] : v === 'chaa' ? [bx(1.2, 1.1, 0, 1.0, 0.4, 0.5, '#ffe9b8', { glow: true })] : [cy(1.3, 1.1, 0, 0.22, 0.3, '#b0b6bd'), cy(0.7, 1.1, 0, 0.18, 0.24, '#f4f4f1')];
    r.put('food pass', [...counter(4.6, 0.7, 1.05, '#f4f4f1', pal[0]), ...extra, bx(-1.6, 1.1, 0.05, 0.3, 0.25, 0.3, '#15171c')], -1.9, -2.7);
    r.back('kitchen window', -1.9, 1.6, 3.6, 0.7, '#3b3f4a').back('menu board', -1.9, 2.55, 4.4, 0.8, '#1f2227');
    for (let i = 0; i < 4; i++) r.back('menu board lettering', -3.55 + i * 1.1, 2.55, 0.9, 0.56, [pal[1], '#ffd98a', '#ffffff', pal[1]][i], { glow: true }, 0.09);
    r.put('drink cooler', fridge(), 4.3, r.B + 0.33);
    const t4 = (): Part[] => v === 'tearoom' ? [...round(0.7, 0.74, '#f1e6d0'), cy(0, 0.74, 0, 0.36, 0.03, '#8d1c1c'), cy(0.15, 0.77, 0, 0.14, 0.1, '#c9a36b'), cy(-0.18, 0.77, 0.1, 0.07, 0.12, '#f4f4f1'), ...at(chair(pal[0]), 0, 0.98, P), ...at(chair(pal[0]), 0, -0.98), ...at(chair(pal[0]), -0.98, 0, P / 2), ...at(chair(pal[0]), 0.98, 0, -P / 2)]
      : [...table(1.2, 0.7, 0.74, '#f1e6d0'), ...[[-0.3, -0.62], [0.3, -0.62], [-0.3, 0.62], [0.3, 0.62]].flatMap(([x, z]) => at(stool(pal[0]), x, z)), cy(0.42, 0.74, 0, 0.04, 0.14, '#8d1c1c'), cy(-0.42, 0.74, 0, 0.05, 0.12, '#cfd3d8'), cy(-0.1, 0.74, 0.14, 0.13, 0.07, '#ffffff')];
    const big = v === 'tearoom', spots: [number, number][] = big ? [[-3.6, -0.3], [-0.6, 0.3], [-3.2, 2.4]] : [[-3.8, -0.4], [-1.2, -0.4], [-3.8, 2.0], [-1.2, 2.0]];
    spots.forEach(([x, z]) => r.put('dining table', t4(), x, z));
    for (const z of [0.0, 2.6]) r.put('small table', [...table(0.7, 0.7, 0.74, '#f1e6d0'), ...at(stool(pal[0]), 0, -0.62), ...at(stool(pal[0]), 0, 0.62)], 3.2, z);
    if (v === 'seafood') for (const z of [-0.4, 1.6]) r.put('fish tank', [bx(0, 0, 0, 1.6, 0.6, 0.5, '#8a9099'), bx(0, 0.6, 0, 1.6, 0.6, 0.5, '#4fc3f7', { glow: true }), bx(0, 1.2, 0, 1.64, 0.04, 0.54, '#8a9099')], r.L + 0.3, z, P / 2);
    /* 每一种馆子自己的那一样东西（2026-11-29）：面馆的煮面档、蒸笼塔、快餐的点餐机、烧烤炉、茶餐厅的面包柜、海鲜档的冰鲜台、茶楼的点心车 */
    const own: Record<string, [string, Part[]]> = {
      noodle: ['Noodle station', [bx(0, 0, 0, 1.5, 0.85, 0.7, '#b0b6bd'), cy(-0.4, 0.85, 0, 0.26, 0.36, '#8a9099'), cy(0.35, 0.85, 0, 0.22, 0.3, '#8a9099'), sp(-0.4, 1.4, 0, 0.2, '#f4f4f1'), sp(-0.3, 1.65, 0.05, 0.14, '#f4f4f1'), bx(0.35, 1.15, 0, 0.3, 0.04, 0.3, '#e8c98a')]],
      steam: ['Steamer stack', [bx(0, 0, 0, 1.0, 0.7, 0.8, '#8a9099'), ...[0, 1, 2, 3, 4, 5].map((i) => cy(0, 0.7 + i * 0.16, 0, 0.36, 0.15, i % 2 ? '#c9a36b' : '#d7b77a')), sp(0.1, 1.86, 0, 0.18, '#f4f4f1'), sp(-0.05, 2.08, 0.04, 0.12, '#f4f4f1')]],
      fastfood: ['Order kiosk', [...at(kiosk('#d32f2f'), -0.4, 0), ...at(kiosk('#d32f2f'), 0.4, 0), bx(0, 1.4, -0.1, 1.5, 0.5, 0.06, '#ffca28', { glow: true })]],
      bbq: ['grill', [bx(0, 0, 0, 1.6, 0.8, 0.5, '#2b2f36'), bx(0, 0.8, 0, 1.5, 0.03, 0.36, '#ff5a36', { glow: true }), ...[0, 1, 2, 3, 4, 5, 6].map((i) => bx(-0.6 + i * 0.2, 0.84, 0, 0.03, 0.02, 0.6, '#c9a36b')), bx(0, 1.9, 0, 1.7, 0.3, 0.7, '#8a9099'), bx(-0.8, 0.8, -0.2, 0.05, 1.1, 0.05, '#8a9099'), bx(0.8, 0.8, -0.2, 0.05, 1.1, 0.05, '#8a9099')]],
      chaa: ['bakery case', [bx(0, 0, 0, 1.4, 0.8, 0.6, '#2e7d32'), bx(0, 0.8, -0.24, 1.36, 0.6, 0.04, '#fff3d6', { glow: true }), bx(0, 1.4, 0, 1.4, 0.04, 0.6, '#8a9099'), ...[0, 1, 2, 3].map((i) => el(-0.45 + i * 0.3, 0.88, 0.02, 0.12, 0.08, 0.12, i % 2 ? '#e8b25c' : '#d99a3e'))]],
      seafood: ['seafood ice table', [bx(0, 0, 0, 1.6, 0.7, 0.8, '#8a9099'), bx(0, 0.7, 0, 1.66, 0.1, 0.86, '#f4f9ff'), ...[0, 1, 2, 3].map((i) => el(-0.5 + i * 0.34, 0.86, i % 2 ? 0.14 : -0.14, 0.18, 0.05, 0.08, i % 2 ? '#ff8a65' : '#b0bec5'))]],
      tearoom: ['dim sum cart', [bx(0, 0.2, 0, 1.2, 0.05, 0.6, '#cfd3d8'), bx(0, 0.75, 0, 1.2, 0.05, 0.6, '#cfd3d8'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.56, 0, k * 0.26, 0.04, 1.0, 0.04, '#8a9099')),
        ...[0, 1, 2].flatMap((i) => [cy(-0.36 + i * 0.36, 0.8, 0, 0.15, 0.1, '#d7b77a'), cy(-0.36 + i * 0.36, 0.9, 0, 0.15, 0.1, '#c9a36b')]), cy(0.3, 0.25, 0, 0.14, 0.2, '#cfd3d8')]],
    };
    if (own[v]) r.put(own[v][0], own[v][1], 2.0, -2.95);
    r.who(-2.8, -3.52, { staff: true }).who(-1.0, -3.52, { staff: true });
    if (big) r.sit(-3.6, 0.68).sit(-0.6, -0.68, 0).sit(-4.18, 2.4, P / 2); else r.sit(-3.5, 0.22).sit(-1.5, -1.02, 0).sit(-0.9, 2.62);
    r.sit(3.2, 0.62).who(-0.4, -1.75, { ry: P }).who(1.6, 1.4);
    return r;
  },
  // 奶茶店 / 咖啡馆：吧台上是机器和杯子、墙上的菜单、取餐架、靠墙的高脚桌、两张小圆桌、吊灯
  cafe(v, pk) { if (v === 'herbal') return herbalShop(); if (v === 'dessert') return dessertShop(); if (v === 'art') return paintCafe(); if (v === 'teahouse') return songTeahouse(); return v === 'tea' ? teaShop(pk(['#ff7043', '#26a69a', '#ec407a', '#ffb300'], 1)) : coffeeShop(); },
  // 小店：后墙一排货架、中间几排矮货架、冷柜、收银台。变体：水果店、五金店、药店、服装店、手信店
  shop(v, pk) { if (v === 'wine') return wineShop(); if (v === 'craft') return bambooShop(); if (v === 'dye') return dyeShop(); if (v === 'shoes') return sneakerShop(); if (v === 'fabric') return fabricShop(); if (v === 'tailor') return tailorShop(); if (v === 'artsupply') return artSupply(); if (v === 'frame') return frameShop(); if (v === 'exchange') return exchangeBooth(); if (v === 'keys') return keyStall(); if (v === 'phonefix') return phoneFix(); if (v === 'hardware') return hardwareShop(); if (v === 'watch') return watchShop(); if (v === 'records') return recordShop(); if (v === 'appliance') return applianceShop(); if (v === 'pawn') return pawnShop(); if (v === 'gift') return giftShop(); if (v === 'hk') return hkGoods(); if (v === 'cosmetics') return cosmeticsShop(); if (v === 'pharmacy') return pharmacyShop(); if (v === 'dried') return driedGoods(); if (v === 'fresh') return freshMarket(); if (v === 'beach') return beachShop(); if (v === 'hat') return hatWorkshop();
    if (v === 'super') return superMarket();
    const r = new Rm(10, 7.6), acc = v === 'pharmacy' ? '#2e9c6a' : v === 'fruit' ? '#43a047' : v === 'hardware' ? '#ef6c00' : v === 'clothes' ? '#ad1457' : v === 'gift' ? '#c62828' : pk(['#12a05c', '#1e88e5', '#e53935'], 1);
    const goods = v === 'pharmacy' ? ['#ffffff', '#e8f5e9', '#a5d6a7', '#ffffff', '#bbdefb', '#fff9c4'] : v === 'hardware' ? ['#8a9099', '#cfd3d8', '#ef6c00', '#3b3f4a', '#f2c200', '#1565c0'] : v === 'gift' ? ['#c62828', '#d4af37', '#8d1c1c', '#f4e3c1', '#c62828', '#2e7d32']
      : v === 'fruit' ? ['#fb8c00', '#e53935', '#fdd835', '#7cb342', '#8e24aa', '#ef5350'] : v === 'clothes' ? ['#90caf9', '#f48fb1', '#fff59d', '#a5d6a7', '#ce93d8', '#ffffff'] : SNACKS;
    r.wall = '#f4f1ea'; r.floor = '#d9d4c8';
    [-3.6, -1.1, 1.4].forEach((x) => r.put('store shelf', shelf(2.4, 2.0, 0.45, '#e8e4dc', goods), x, r.B + 0.25));
    if (v === 'pharmacy') { r.back('Green cross', 3.8, 2.3, 0.3, 1.0, '#2e9c6a', { glow: true }, 0.07).back('Green cross', 3.8, 2.3, 1.0, 0.3, '#2e9c6a', { glow: true }, 0.07); r.put('glass case', glassCase(1.8, '#e8fff3'), 3.7, -2.9); }
    else if (v === 'clothes') { r.back('Fitting-room curtain', 3.9, 1.2, 1.4, 2.4, '#ad1457'); r.put('mannequin', mannequin('#ad1457'), 3.2, -2.2).put('mannequin', mannequin('#1565c0'), 4.2, -2.4); }
    else r.put('freezer case', fridge(), 3.5, r.B + 0.33).put('freezer case', fridge(), 4.45, r.B + 0.33);
    if (v === 'fruit') { for (const [x, z] of [[-2.6, 0.2], [-2.6, 2.2], [0.6, 1.2]]) r.put('fruit stand', [bx(0, 0, 0, 2.2, 0.5, 0.9, '#a67c52'), bx(0, 0.5, 0, 2.2, 0.06, 0.9, '#8a6442'),
      ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => sp(-0.84 + (k % 4) * 0.56, 0.7, -0.2 + Math.floor(k / 4) * 0.42, 0.15, goods[(k + Math.round(x + z)) % 6]))], x, z); r.put('watermelon', [sp(0, 0.26, 0, 0.26, '#2e7d32'), sp(0.5, 0.24, 0.1, 0.24, '#388e3c'), sp(0.22, 0.24, -0.42, 0.24, '#2e7d32')], 3.0, 3.25); }
    else if (v === 'clothes') { for (const [x, z] of [[-2.8, 0.2], [-0.4, 0.2], [-2.8, 2.2], [-0.4, 2.2]]) r.put('clothing rack', [bx(-0.9, 0, 0, 0.05, 1.5, 0.4, '#8a9099'), bx(0.9, 0, 0, 0.05, 1.5, 0.4, '#8a9099'), bx(0, 1.48, 0, 1.8, 0.04, 0.04, '#8a9099'),
      ...[0, 1, 2, 3, 4, 5].map((k) => bx(-0.7 + k * 0.28, 0.7, 0, 0.06, 0.76, 0.42, goods[(k + Math.round(x * 2 + z)) % 6]))], x, z); r.left('mirror', 1.2, 1.4, 1.0, 2.0, '#cfe8f5'); }
    else { r.put('low shelf', gondola(2.4, goods), -2.6, 0.2).put('low shelf', gondola(2.4, goods), -2.6, 2.2).put('low shelf', gondola(2.0, goods), 0.6, 1.2); if (v === 'hardware') r.put('ladder and bucket', [bx(0, 0, 0, 0.5, 1.8, 0.06, '#f2c200', { rx: 0.2 }), cy(0.6, 0, 0.1, 0.16, 0.34, '#1565c0'), cy(0.95, 0, 0.2, 0.16, 0.34, '#f4f4f1')], 3.0, 3.25); }
    r.put('checkout counter', [...counter(1.8, 0.6, 1.0, '#ffffff', acc), bx(0.4, 1.05, 0, 0.3, 0.26, 0.3, '#15171c'), bx(-0.5, 1.05, 0, 0.4, 0.2, 0.3, goods[1])], 3.7, -0.6, P / 2).right('Sign colour', -0.6, 2.3, 1.8, 0.5, acc);
    r.who(4.5, -0.6, { staff: true, ry: -P / 2 }).who(-4.4, 1.2, { staff: true }).who(-1.0, -2.4, { ry: P }).who(1.9, 2.9).who(-0.9, 1.2).who(1.8, -1.6, { ry: P }).who(-3.9, -1.9, { ry: P });
    return r;
  },
  // 市场里的档口：后墙一排柜台加货架、中间一圈岛柜、零件柜、纸箱。变体：手机、珠宝、海鲜干货
  market(v) { if (v === 'assay') return assayDesk(); if (v === 'goldsmith') return goldsmithBench(); if (v === 'clothes') return clothesStalls();
    if (Object.hasOwn(HQB_HALLS, v)) return HQB_HALLS[v](); /* 太古广场的六栋档口楼一栋一个样子（rooms/hqbHalls.ts）；别的街上的钟表、电器、修手机小店照旧走下面 */ if (v === '' || v === 'phones') return elecMarket(v); if (v === 'gold') return goldMarket(); if (v === 'fish') return fishMarket();
    if (v === 'veg') return stLawrenceHall(); /* 2026-11-28: the market hall is St. Lawrence's long brick hall now (rooms/marketHall.ts); the old small veg market below is kept only as a record */
    if (v === 'veg-old') { /* 菜市场：一排排菜摊。后墙五个摊、中间两条长案（两面都摆菜），右边是鱼档（鱼缸、冰台）和肉档（一排红灯）。摊主站在摊后面，买菜的在过道里 */
      const r = new Rm(13, 8.4); r.wall = '#eef3f1'; r.floor = '#b8c4cc'; r.light = { amb: 1.2, point: 8, tint: '#fff6e0' };
      const veg = ['#43a047', '#7cb342', '#e53935', '#fb8c00', '#fdd835', '#8e24aa', '#f4f4f1', '#c0ca33', '#d84315', '#66bb6a'];
      /* 一个菜摊：木案子，上面六堆菜（方的是成捆的叶菜，圆的是瓜果），一块价牌 */
      const stall = (k: number, w = 2.0, d = 0.9): Part[] => [bx(0, 0, 0, w, 0.75, d, '#8d6e63'), bx(0, 0.75, 0, w + 0.06, 0.04, d + 0.06, '#cfd8dc'),
        ...[0, 1, 2, 3, 4, 5].map((i): Part => { const x = -w / 2 + 0.36 + (i % 3) * ((w - 0.72) / 2), z = (i < 3 ? -1 : 1) * d * 0.22, c = veg[(k * 3 + i * 7) % veg.length];
          return (i + k) % 3 === 0 ? { g: 'sph', p: [x, 0.93, z], s: [0.2, 0.15, 0.17], c } : bx(x, 0.79, z, 0.5, 0.16 + ((i + k) % 2) * 0.06, d * 0.36, c); }),
        bx(-w / 2 + 0.2, 0.79, d / 2 - 0.06, 0.24, 0.16, 0.02, '#fffde7'), bx(w / 2 - 0.22, 0.79, -d / 2 + 0.2, 0.26, 0.05, 0.22, '#cfd3d8'), bx(w / 2 - 0.22, 0.84, -d / 2 + 0.1, 0.16, 0.14, 0.03, '#15171c')]; /* 最后两块：电子秤 */
      const bxs = [-5.3, -3.1, -0.9, 1.3, 3.5]; bxs.forEach((x, i) => { r.put('Veggie stall', stall(i), x, -3.05); r.back('price sign', x, 2.3, 1.7, 0.36, i % 2 ? '#2e7d32' : '#c62828').back('Price tag text', x, 2.3, 1.2, 0.14, '#fffde7', {}, 0.09); });
      for (const [z, k0] of [[-0.5, 5], [1.7, 9]]) [-4.6, -2.45, -0.3].forEach((x, i) => r.put('Veggie stall', stall(k0 + i, 2.0, 1.2), x, z));
      r.put('Fish stall', [bx(0, 0, 0, 2.1, 0.7, 0.9, '#8a9099'), bx(0, 0.7, 0, 2.1, 0.1, 0.9, '#f4f9ff'), ...[0, 1, 2, 3, 4].map((i) => el(-0.75 + i * 0.38, 0.86, (i % 2 ? 0.14 : -0.14), 0.2, 0.05, 0.08, i % 2 ? '#b0bec5' : '#cfd8dc')), cy(0.85, 0.8, -0.25, 0.16, 0.14, '#a67c52')], 4.4, -0.5);
      r.put('fish tank', [bx(0, 0, 0, 1.6, 0.5, 0.6, '#8a9099'), bx(0, 0.5, 0, 1.6, 0.6, 0.6, '#4fc3f7', { glow: true }), bx(0, 1.1, 0, 1.64, 0.04, 0.64, '#8a9099')], 5.6, r.B + 0.34);
      r.put('Meat stall', [bx(0, 0, 0, 2.1, 0.75, 0.9, '#8d6e63'), bx(0, 0.75, 0, 2.16, 0.04, 0.96, '#cfd8dc'), ...[0, 1, 2, 3].map((i) => bx(-0.72 + i * 0.48, 0.79, 0, 0.36, 0.12, 0.5, i % 2 ? '#c62828' : '#e57373')),
        bx(-1.0, 0, -0.4, 0.06, 2.0, 0.06, '#8a9099'), bx(1.0, 0, -0.4, 0.06, 2.0, 0.06, '#8a9099'), bx(0, 2.0, -0.4, 2.06, 0.05, 0.05, '#8a9099'), ...[0, 1, 2].map((i) => bx(-0.6 + i * 0.6, 1.5, -0.4, 0.16, 0.5, 0.12, '#b71c1c'))], 4.4, 1.7);
      r.ceil('stall light', [...bxs.map((x) => sp(x, 2.75, -2.9, 0.14, '#fff3c4', { glow: true })), ...[-4.6, -2.45, -0.3].flatMap((x) => [sp(x, 2.75, -0.5, 0.14, '#fff3c4', { glow: true }), sp(x, 2.75, 1.7, 0.14, '#fff3c4', { glow: true })]), ...[3.8, 4.4, 5.0].map((x) => sp(x, 2.3, 1.5, 0.13, '#ff5a4d', { glow: true }))]);
      r.put('foam box', [bx(0, 0, 0, 0.7, 0.4, 0.5, '#f4f9ff'), bx(0.05, 0.4, 0, 0.6, 0.36, 0.46, '#e3f2fd'), bx(0.8, 0, 0.05, 0.6, 0.36, 0.5, '#f4f9ff')], -5.6, 3.5).left('Green stripe', 0, 1.0, 8.0, 0.2, '#2e7d32');
      r.who(-3.1, -3.85, { staff: true }).who(4.4, -1.3, { staff: true });
      r.who(-5.3, -2.0, { ry: P }).who(1.3, -2.0, { ry: P }).who(2.0, 0.6).who(-2.45, 0.6, { ry: 0 }).who(3.0, 3.2);
      r.ex(-5.3, -3.85).ex(-0.9, -3.85).ex(1.3, -3.85).ex(3.5, -3.85).ex(-6.05, -0.5, { ry: P / 2 }).ex(-6.05, 1.7, { ry: P / 2 }).ex(4.4, 0.95, { ry: 0 })
        .ex(-3.1, -2.0, { ry: P }).ex(3.5, -2.0, { ry: P }).ex(-4.6, 0.6, { ry: P }).ex(-0.3, 0.6, { ry: 0 }).ex(-2.45, 2.95, { ry: 0, hold: 'basket' }).ex(-0.2, 2.95, { ry: 0 }).ex(4.4, 2.9, { ry: P, hold: 'basket' });
      /* 门口两个水果摊（一堆堆的橙子、苹果、香蕉、西瓜）和一摞塑料筐 */
      const fruit = (k: number): Part[] => [bx(0, 0, 0, 2.0, 0.6, 0.8, '#8d6e63'), bx(0, 0.6, 0, 2.06, 0.04, 0.86, '#a1887f'), ...[0, 1, 2, 3].flatMap((i) => [0, 1, 2, 3, 4].map((j) => sp(-0.75 + i * 0.5 + (j % 2) * 0.13, 0.74 + (j > 3 ? 0.14 : 0), -0.2 + Math.floor(j / 2) * 0.2, 0.1, ['#fb8c00', '#e53935', '#fdd835', '#2e7d32'][(i + k) % 4])))];
      r.put('fruit stand', fruit(0), -3.2, 3.75).put('fruit stand', fruit(2), -0.8, 3.75).put('Plastic crate', [...[0, 1, 2].map((i) => bx(0, i * 0.3, 0, 0.6, 0.28, 0.4, ['#1e88e5', '#e53935', '#1e88e5'][i])), ...[0, 1].map((i) => bx(0.75, i * 0.3, 0.05, 0.6, 0.28, 0.4, '#43a047'))], 1.6, 3.85);
      r.ex(-6.0, 2.6, { walk: [5.2, 2.55], hold: 'basket' });
      return r;
    }
    const r = new Rm(13, 8.4), lit = v === 'gold' ? '#ffe08a' : v === 'phones' ? '#d6e4ff' : v === 'fish' ? '#8fd8ff' : v === 'veg' ? '#e6ffd9' : '#bfe9ff';
    const goods = v === 'gold' ? ['#d4af37', '#f4e3c1', '#8d1c1c', '#d4af37', '#ffffff', '#c9a04a'] : v === 'veg' ? ['#43a047', '#e53935', '#fb8c00', '#7cb342', '#fdd835', '#8e24aa'] : v === 'fish' ? ['#e3f2fd', '#ffffff', '#90caf9', '#b0bec5', '#ffffff', '#ffe0b2'] : ['#2e7d32', '#1565c0', '#22252b', '#f2c200', '#cfd3d8', '#c62828'];
    r.wall = v === 'gold' ? '#f7efe2' : '#eef1f4'; r.floor = v === 'fish' || v === 'veg' ? '#b8c4cc' : '#cfd4da';
    [-5.3, -3.1, -0.9, 1.3, 3.5].forEach((x) => { r.put('store shelf', shelf(2.0, 2.1, 0.4, '#dfe3e8', goods), x, r.B + 0.22).put('counter', glassCase(1.9, lit), x, -2.75); r.back('booth number', x, 2.6, 1.0, 0.3, '#15171c').back('booth number lettering', x, 2.6, 0.6, 0.16, '#ffb300', { glow: true }, 0.09); });
    r.put('island case', [...at(glassCase(1.9, lit), -1.0, 0.9), ...at(glassCase(1.9, lit), 1.0, 0.9), ...at(glassCase(1.9, lit), -1.0, -0.9), ...at(glassCase(1.9, lit), 1.0, -0.9), ...at(glassCase(1.2, lit), -2.25, 0, P / 2), ...at(glassCase(1.2, lit), 2.25, 0, P / 2)], 0.2, 1.0);
    r.put('parts cabinet', drawers(), r.R - 0.3, -0.6, -P / 2).put('cardboard box', cartons(), -5.6, 2.9).put('cardboard box', cartons(), 5.2, -3.5);
    r.who(-3.1, -3.42, { staff: true }).who(0.2, 1.0, { staff: true, on: true }).who(-5.3, -1.9, { ry: P }).who(1.3, -1.9, { ry: P }).who(-3.2, 1.0, { ry: P / 2 }).who(4.2, 1.6).who(0.2, 3.2, { ry: P });
    return r;
  },
  // 书吧 / 图书馆 / 书店：靠墙的高书架、两张阅览桌和台灯、服务台、还书车、沙发角
  library(v) { if (v === 'grand') return grandLibrary();
    const r = new Rm(12, 8.4), books = ['#c62828', '#1565c0', '#2e7d32', '#f9a825', '#6a1b9a', '#00838f', '#5d4037', '#ef6c00']; r.wall = '#f3ecdf'; r.floor = '#b98f62';
    [-4.8, -2.4, 0.0, 2.4].forEach((x) => r.put('bookshelf', shelf(2.3, 2.3, 0.4, '#8a6442', books, 5), x, r.B + 0.22)); r.put('bookshelf', shelf(2.2, 2.3, 0.4, '#8a6442', books, 5), r.L + 0.22, -1.4, P / 2);
    const desk = (): Part[] => [...table(2.4, 0.9, 0.74, '#a67c52'), ...at(chair('#5b8fd0'), -0.6, 0.72, P), ...at(chair('#5b8fd0'), 0.6, 0.72, P), ...at(chair('#5b8fd0'), -0.6, -0.72), ...at(chair('#5b8fd0'), 0.6, -0.72), cy(0, 0.74, 0, 0.03, 0.3, '#3b3f4a'), sp(0, 1.1, 0, 0.1, '#ffe9b8', { glow: true }), bx(-0.6, 0.74, 0.15, 0.3, 0.03, 0.22, '#fafafa'), bx(0.7, 0.74, -0.15, 0.3, 0.03, 0.22, '#fafafa')];
    if (v === 'store') r.put('new books table', [...table(2.4, 1.2, 0.8, '#a67c52'), ...[0, 1, 2, 3, 4, 5].map((k) => bx(-0.9 + (k % 3) * 0.9, 0.8, -0.3 + Math.floor(k / 3) * 0.6, 0.5, 0.1 + (k % 3) * 0.06, 0.36, books[k]))], -1.6, -0.1); else r.put('reading table', desk(), -1.6, -0.1);
    r.put('reading table', desk(), -1.6, 2.4).put('service desk', [...counter(2.2, 0.7, 1.05, '#8a6442', '#f3ecdf'), ...at(lift(monitor('#9fd8ff'), 1.1), 0.4, 0, P)], 4.6, -2.8);
    r.put('Book cart', [bx(0, 0.2, 0, 0.5, 0.05, 0.9, '#9aa0a8'), bx(0, 0.62, 0, 0.5, 0.05, 0.9, '#9aa0a8'), ...[-1, 1].map((k) => bx(0, 0, k * 0.42, 0.5, 0.95, 0.04, '#9aa0a8')), ...[0, 1, 2, 3].map((k) => bx(0, 0.67, -0.3 + k * 0.2, 0.36, 0.26, 0.14, books[k + 2]))], 1.8, -2.2);
    r.put('Sofa', sofa(1.8, '#5bb08a'), r.R - 0.45, 0.2, -P / 2).put('small round table', round(0.32, 0.5, '#8a6442'), 4.2, 0.2).put('Floor lamp', [cy(0, 0, 0, 0.16, 0.03, '#3b3f4a'), cy(0, 0.03, 0, 0.02, 1.5, '#3b3f4a'), sp(0, 1.62, 0, 0.16, '#ffe9b8', { glow: true })], r.R - 0.5, -1.3);
    if (v !== 'store') { /* 自习位：一排三个带隔板和台灯的小桌；查询电脑：靠左墙一张站着用的台子 */
      r.put('study seat', [...at(table(3.0, 0.6, 0.74, '#d9c7a3'), 0, -0.2), ...[-1.5, -0.5, 0.5, 1.5].map((x) => bx(x, 0.74, -0.2, 0.04, 0.45, 0.6, '#8a6442')), bx(0, 0.74, -0.48, 3.0, 0.45, 0.04, '#8a6442'),
        ...[-1, 0, 1].flatMap((x) => [cy(x + 0.3, 0.74, -0.35, 0.02, 0.26, '#3b3f4a'), sp(x + 0.3, 1.04, -0.35, 0.07, '#ffe9b8', { glow: true }), bx(x - 0.1, 0.74, -0.15, 0.3, 0.03, 0.22, '#fafafa'), ...at(chair('#5b8fd0'), x, 0.45, P)])], 2.0, 3.0);
      r.put('catalogue computer', [...table(1.4, 0.5, 1.0, '#8a6442'), ...at(lift(monitor('#9fd8ff'), 1.0), -0.35, 0), ...at(lift(monitor('#c8f7d0'), 1.0), 0.35, 0)], r.L + 0.3, 1.4, P / 2);
      r.exs(1.0, 3.45).exs(2.0, 3.45).exs(3.0, 3.45).ex(-4.9, 1.4, { ry: -P / 2 });
    }
    r.who(4.6, -3.65, { staff: true }).who(-3.1, -3.0, { staff: true, ry: P });
    if (v !== 'store') r.sit(-2.2, 0.62); r.sit(-1.0, 3.12).sit(-2.2, 1.68, 0).who(0.2, -3.0, { ry: P }).sit(r.R - 0.5, 0.2, -P / 2).who(1.6, 0.9);
    return r;
  },
  // 夜校的教室：黑板、投影幕布、讲台、三排课桌、公告栏
  class(v) { if (v === 'lecture') return lectureHall();
    const r = new Rm(12, 8.4); r.wall = '#f1efe6'; r.floor = '#c4b59a';
    r.back('chalkboard', -1.4, 1.75, 5.2, 1.5, '#24483a').back('Chalk tray', -1.4, 0.96, 5.4, 0.08, '#8a6442', {}, 0.12).back('Chalk writing', -2.6, 2.1, 2.0, 0.07, '#e8f3ee', {}, 0.08).back('Chalk writing', -2.2, 1.8, 2.8, 0.07, '#e8f3ee', {}, 0.08).back('Chalk writing', -0.2, 1.45, 1.6, 0.07, '#ffe082', {}, 0.08);
    r.back('stage curtain', 3.6, 1.9, 2.4, 1.5, '#f7fbff', { glow: true }).items.push({ n: 'bell', layer: 'wall', parts: [disc(5.4, 2.8, r.B + 0.03, 0.24, '#fafafa')] });
    r.flat('Podium', -0.4, -3.35, 8.4, 1.6, '#b39b78').put('Lectern', [bx(0, 0, 0, 1.0, 1.05, 0.5, '#8a6442'), bx(0, 1.05, 0, 0.36, 0.02, 0.26, '#3b3f4a')], 1.6, -2.9);
    const rows = [-0.9, 0.7, 2.3], xs = [-4.4, -2.8, -1.2, 0.4];
    rows.forEach((z, i) => xs.forEach((x, k) => r.put('classroom desk', [...at(table(1.1, 0.5, 0.72, '#d9c7a3'), 0, -0.15), bx(0.1, 0.72, -0.15, 0.26, 0.02, 0.2, (i + k) % 3 ? '#fafafa' : '#90caf9'), ...at(chair('#7a8799'), 0, 0.42, P)], x, z)));
    r.right('bulletin board', -0.9, 1.7, 2.0, 1.1, '#2e7d32').put('water cooler', waterCooler(), r.R - 0.4, -2.6);
    r.who(-1.2, -3.0, { staff: true, walk: [-3.8, -3.0, P] }).who(4.4, 0.9, { staff: true }).sit(xs[0], rows[0] + 0.42).sit(xs[2], rows[1] + 0.42).sit(xs[3], rows[2] + 0.42).sit(xs[1], rows[2] + 0.42).who(3.0, 3.2);
    return r;
  },
  // 车间：一条长流水线和一排工位、后面几台大机器、栈板上的纸箱、地上的黄线、安全看板、打卡机。变体：新能源车厂（线上是车身，旁边是机械臂）
  factory(v) { if (v === 'parts') return partsFactory();
    if (v !== 'car') return elecFactory();
    const r = new Rm(15, 9, 4.4); r.wall = '#dfe3e6'; r.floor = '#9aa3ab'; r.light = { amb: 1.2, point: 9, tint: '#f4fbff' };
    r.flat('aisle marking', 0, 1.9, 14, 0.12, '#f2c200').flat('aisle marking', 0, 3.5, 14, 0.12, '#f2c200');
    const mach = (c: string, w: number): Part[] => [bx(0, 0, 0, w, 1.5, 1.3, c), bx(-0.2, 0.8, 0.653, w * 0.55, 0.4, 0.008, '#3fd0ff', { glow: true }), bx(w / 2 - 0.3, 0.95, 0.653, 0.3, 0.4, 0.008, '#15171c'), cy(w / 2 - 0.2, 1.5, 0, 0.05, 0.3, '#39e58c', { glow: true })];
    if (v === 'car') {
      r.flat('Line track', -0.9, -0.9, 13, 2.6, '#7f8891').put('car body', car('#e9edf0'), -3.9, -0.9, P / 2).put('car body', car('#c62828'), 1.6, -0.9, P / 2);
      for (const x of [-3.9, 1.6, -1.1]) r.put('robot arm', robotArm(), x, -3.2); r.put('robot arm', robotArm(), 4.6, -3.2);
      r.who(-1.1, 1.2, { staff: true }).who(5.6, -0.9, { staff: true }).who(-6.3, 1.2).who(2.6, 2.7).who(-3.4, 2.7).who(0.4, 4.0).who(5.4, 2.7);
    } else {
      r.put('assembly line', [bx(0, 0.62, 0, 11.1, 0.1, 0.8, '#8a9099'), bx(0, 0.72, 0, 11, 0.1, 0.7, '#2b2f36'), ...[-5, -2.5, 0, 2.5, 5].map((x) => bx(x, 0, 0, 0.1, 0.62, 0.7, '#8a9099')), ...Array.from({ length: 10 }, (_, k) => bx(-5 + k * 1.1, 0.82, 0, 0.4, 0.18, 0.3, k % 2 ? '#f4f4f1' : '#3d85c6'))], -1.0, -0.6);
      for (const x of [-5.5, -3.3, -1.1, 1.1, 3.3]) r.put('work stool', [...stool('#3d6fb4'), cy(0.42, 0, 0, 0.02, 1.2, '#8a9099'), sp(0.42, 1.24, 0, 0.09, '#fff7d6', { glow: true })], x, 0.3);
      r.put('production machine', mach('#e9edf0', 2.6), -4.9, -3.3).put('production machine', mach('#d7dade', 3.4), -1.1, -3.3).put('production machine', mach('#e9edf0', 2.2), 2.6, -3.3);
      r.put('pallet', [bx(0, 0, 0, 1.3, 0.14, 1.1, '#a67c52'), ...[0, 1, 2, 3].map((k) => bx(-0.32 + (k % 2) * 0.64, 0.14, -0.26 + Math.floor(k / 2) * 0.52, 0.6, 0.5, 0.5, '#c9a36b')), bx(0, 0.64, 0, 0.62, 0.48, 0.5, '#b98f62')], 5.8, 2.7);
      r.put('pallet jack', [bx(0, 0.08, 0.3, 0.5, 0.06, 1.2, '#f2c200'), bx(0, 0.08, -0.4, 0.5, 0.5, 0.15, '#f2c200'), bx(0, 0.58, -0.45, 0.04, 0.6, 0.04, '#22252b', { rx: -0.3 })], 3.9, 2.7);
      r.who(-2.2, 1.1, { staff: true }).who(5.7, -0.6, { staff: true }).sit(-5.5, 0.3).sit(1.1, 0.3).sit(-1.1, 0.3).who(2.2, 2.7).who(-6.5, 2.7);
    }
    r.left('safety board', -1.6, 1.9, 2.4, 1.3, '#2e7d32').left('board lettering', -1.6, 2.15, 1.6, 0.3, '#ffffff', {}, 0.09).put('fire extinguisher', [cy(0, 0, 0, 0.11, 0.5, '#d32f2f'), cy(0, 0.5, 0, 0.04, 0.1, '#22252b')], r.L + 0.25, 0.9);
    r.right('time clock', 0.9, 1.4, 0.4, 0.5, '#15171c').right('time clock screen', 0.9, 1.5, 0.26, 0.2, '#3fd0ff', { glow: true }, 0.09);
    r.ceil('linear light', [-4, 0, 4].map((x) => bx(x, 4.2, -0.5, 0.3, 0.06, 5, '#f7fbff', { glow: true })));
    return r;
  },
  // 理发店：三面镜子、三把理发椅、洗头床、等位的沙发、收银台、门口的三色柱
  salon(_v, pk) {
    const r = new Rm(10, 7.6), acc = pk(['#c62828', '#00897b', '#5e35b1'], 1); r.wall = '#f4efe9'; r.floor = '#cfc6b8';
    const xs = [-3.4, -1.4, 0.6];
    xs.forEach((x) => { r.back('mirror', x, 1.8, 1.3, 1.5, '#d6ecf7').back('Mirror light', x, 2.63, 1.3, 0.08, '#fff3c4', { glow: true }, 0.09);
      r.put('Mirror shelf', [bx(0, 0.75, 0, 1.3, 0.06, 0.35, '#8a6442'), cy(-0.4, 0.81, 0, 0.04, 0.18, '#26a69a'), cy(-0.25, 0.81, 0, 0.04, 0.14, '#ec407a'), cy(0.4, 0.81, 0, 0.05, 0.2, '#f4f4f1')], x, r.B + 0.2);
      r.put('Barber chair', [cy(0, 0, 0, 0.3, 0.06, '#cfd3d8'), cy(0, 0.06, 0, 0.07, 0.36, '#cfd3d8'), bx(0, 0.42, 0, 0.6, 0.12, 0.6, acc), bx(0, 0.54, 0.27, 0.56, 0.7, 0.1, acc), bx(-0.33, 0.54, -0.02, 0.06, 0.16, 0.48, '#22252b'), bx(0.33, 0.54, -0.02, 0.06, 0.16, 0.48, '#22252b'), bx(0, 0.2, -0.45, 0.4, 0.04, 0.2, '#cfd3d8')], x, -2.3); });
    r.put('Shampoo bed', [bx(0, 0.35, 0.2, 0.7, 0.14, 1.5, '#22252b'), bx(0, 0, 0.6, 0.6, 0.35, 0.1, '#6b7078'), bx(0, 0, -0.2, 0.6, 0.35, 0.1, '#6b7078'), bx(0, 0, -0.8, 0.7, 0.8, 0.5, '#f4f4f1'), el(0, 0.8, -0.8, 0.26, 0.05, 0.19, '#3b3f4a')], 3.6, -2.7);
    r.put('Sofa', sofa(2.2, '#b08a5b'), r.L + 0.45, 1.6, P / 2).put('Magazine table', round(0.3, 0.45, '#8a6442'), -3.5, 1.6).put('Tool cart', [bx(0, 0, 0, 0.4, 0.8, 0.4, '#30343a'), cy(-0.1, 0.8, 0, 0.04, 0.16, '#26a69a'), cy(0.1, 0.8, 0.05, 0.04, 0.12, '#f4f4f1')], -0.4, -1.3);
    r.put('checkout counter', [...counter(1.5, 0.55, 1.05, '#ffffff', acc), bx(0.3, 1.1, 0, 0.3, 0.24, 0.3, '#15171c')], 3.9, 0.2, P / 2);
    r.put('Barber pole', [cy(0, 0, 0, 0.1, 0.2, '#cfd3d8'), cy(0, 0.2, 0, 0.09, 0.25, '#d32f2f', { glow: true }), cy(0, 0.45, 0, 0.09, 0.25, '#ffffff', { glow: true }), cy(0, 0.7, 0, 0.09, 0.25, '#1565c0', { glow: true }), cy(0, 0.95, 0, 0.1, 0.1, '#cfd3d8')], 4.6, 3.2);
    r.who(xs[1], -1.5, { staff: true, ry: P }).who(4.6, 0.2, { staff: true, ry: -P / 2 }).sit(xs[1], -2.3).sit(r.L + 0.5, 1.6, P / 2).who(1.8, 1.6).who(-1.0, 2.6).sit(xs[0], -2.3);
    return r;
  },
  // KTV 包厢：大屏幕和音箱、三面沙发围着茶几、小舞台和麦克风架、点歌台、转灯和彩色灯带
  ktv() {
    const r = new Rm(10, 7.6); r.wall = '#2a2238'; r.floor = '#3a2f4a'; r.light = { amb: 0.75, point: 4, tint: '#ffb3e6' }; r.door = 3.1; r.lamp = false;
    r.back('Screen frame', 0.6, 1.9, 4.0, 2.2, '#111317').back('Screen', 0.6, 1.95, 3.7, 1.9, '#3a6bd6', { glow: true }, 0.09).back('Lyrics', 0.6, 1.25, 2.6, 0.16, '#ffffff', { glow: true }, 0.11);
    r.back('LED strip', 0, 3.1, 9.6, 0.07, '#ff3ea5', { glow: true }).left('LED strip', 0, 3.1, 7.2, 0.07, '#3fd0ff', { glow: true }).right('LED strip', -0.6, 3.1, 6.0, 0.07, '#39e58c', { glow: true });
    r.put('Speaker', speaker(), -1.8, r.B + 0.3).put('Speaker', speaker(), 3.1, r.B + 0.3).put('Small stage', [bx(0, 0, 0, 2.0, 0.15, 1.6, '#4a3b63'), cy(0.5, 0.15, 0.4, 0.02, 1.3, '#cfd3d8'), sp(0.5, 1.5, 0.4, 0.05, '#22252b')], -3.7, -2.7);
    r.put('Sofa', sofa(3.8, '#7a2e4d'), r.L + 0.45, 0.9, P / 2).put('Sofa', sofa(3.2, '#7a2e4d'), r.R - 0.45, 0.4, -P / 2).put('Sofa', sofa(4.4, '#7a2e4d'), 0, 3.25, P);
    r.put('tea table', [...table(2.6, 1.1, 0.5, '#15171c', '#3a3d45'), cy(-0.8, 0.5, 0, 0.3, 0.03, '#f4f4f1'), sp(-0.9, 0.6, 0.05, 0.09, '#fb8c00'), sp(-0.7, 0.6, -0.05, 0.09, '#e53935'), sp(-0.8, 0.6, 0.12, 0.08, '#7cb342'),
      ...[0, 1, 2, 3].map((k) => cy(0.1 + k * 0.22, 0.5, -0.2, 0.04, 0.24, '#2e7d32')), cy(0.9, 0.5, 0.25, 0.03, 0.2, '#22252b'), sp(0.9, 0.73, 0.25, 0.05, '#8a9099'), cy(0.3, 0.5, 0.3, 0.07, 0.12, '#c62828')], 0, 1.0);
    r.put('karaoke console', [bx(0, 0, 0, 0.5, 1.0, 0.4, '#22252b'), bx(0, 1.0, 0.02, 0.44, 0.03, 0.32, '#3fd0ff', { glow: true })], 3.0, -2.9);
    r.ceil('Disco light', [sp(0, 3.0, 0.6, 0.26, '#e0e0e0'), sp(0.3, 3.0, 0.6, 0.06, '#ff3ea5', { glow: true }), sp(-0.3, 3.0, 0.6, 0.06, '#3fd0ff', { glow: true }), sp(0, 3.0, 0.9, 0.06, '#fdd835', { glow: true }), sp(0, 3.0, 0.3, 0.06, '#39e58c', { glow: true })]);
    r.move([sp(0.5, 0, 0, 0.07, '#ff3ea5', { glow: true }), sp(-0.5, 0, 0, 0.07, '#3fd0ff', { glow: true }), sp(0, 0, 0.5, 0.07, '#fdd835', { glow: true }), sp(0, 0, -0.5, 0.07, '#39e58c', { glow: true })], [0, 2.9, 0.6], [0, 2.9, 0.6], 1, { spin: 1.8 });
    r.who(3.2, 2.75, { staff: true }).who(1.9, -2.0, { staff: true });
    r.who(-3.9, -2.7, { y: 0.15, on: true, a: 'Clapping', hold: 'mic' }).sit(r.L + 0.5, 0.2, P / 2).sit(r.L + 0.5, 1.7, P / 2).sit(r.R - 0.5, 0.2, -P / 2).who(-1.4, -1.2, { a: 'Jump', hold: 'mic' }).who(1.2, -0.8, { a: 'Clapping' });
    return r;
  },
  // 酒吧：吧台和亮着灯的酒架、一排吧凳、小舞台（话筒、音箱、鼓）、几张高脚桌、霓虹灯
  bar(v) { return v === 'rebel' ? rebelClub() : donegalPub(); },
  // 麻将馆：三张麻将桌、茶水柜、墙上“严禁赌博”的牌子
  mahjong() { return collegeCafe(); },
  // 快递驿站：靠墙和中间的货架上全是包裹、柜台、取件机、滚筒台、笼车、一堆编织袋
  depot(v) { if (v === 'sf') return sfCounter(); if (v === 'art') return paintShipping();
    if (v === 'warehouse') return warehouse();
    const r = new Rm(11, 8), acc = v === 'sf' ? '#d32f2f' : '#1e88e5', dark = v === 'sf' ? '#22252b' : '#0d47a1', boxes = ['#b98f62', '#c9a36b', '#e9e4da', '#8fb0d6', '#b98f62', '#d7c19a'];
    r.wall = '#eef1f4'; r.floor = '#c9ced6';
    r.back('brand band', 0, 2.9, 10.6, 0.45, dark).back('brand lettering', -3.2, 2.9, 2.2, 0.2, '#ffe9b8', { glow: true }, 0.09);
    [-4.1, -1.5].forEach((x) => r.put('store shelf', shelf(2.5, 2.1, 0.5, '#8a9099', boxes), x, r.B + 0.27).put('low shelf', gondola(2.5, boxes), x, -1.6));
    r.put('counter', [...counter(2.4, 0.7, 1.0, '#ffffff', acc), bx(-0.6, 1.05, 0, 0.4, 0.06, 0.4, '#cfd3d8'), bx(0.5, 1.05, 0, 0.3, 0.2, 0.3, '#15171c'), bx(0.1, 1.05, 0.1, 0.12, 0.12, 0.2, '#22252b')], 3.3, -2.6).put('parcel kiosk', kiosk(acc), 4.9, 0.4);
    r.put('roller table', [bx(0, 0.6, 0, 2.6, 0.08, 0.7, '#8a9099'), ...[-1.2, 1.2].map((x) => bx(x, 0, 0, 0.08, 0.6, 0.6, '#8a9099')), ...[0, 1, 2, 3, 4, 5].map((k) => bx(-1.05 + k * 0.42, 0.68, 0, 0.1, 0.03, 0.62, '#3b3f4a')), bx(-0.6, 0.71, 0, 0.5, 0.3, 0.4, boxes[0]), bx(0.4, 0.71, 0.05, 0.4, 0.22, 0.4, boxes[2])], -3.0, 2.2);
    r.put('roll cage', [bx(0, 0.14, 0, 0.9, 0.05, 0.7, '#8a9099'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.43, 0.14, k * 0.33, 0.04, 1.3, 0.04, '#8a9099')), bx(0, 0.19, 0, 0.7, 0.4, 0.5, boxes[1]), bx(0.05, 0.59, 0, 0.6, 0.3, 0.45, boxes[3]), bx(-0.05, 0.89, 0, 0.5, 0.26, 0.4, boxes[0])], 0.4, 2.4);
    r.put('woven bag', [el(0, 0.3, 0, 0.5, 0.3, 0.4, '#7fa38a'), el(0.7, 0.28, 0.2, 0.45, 0.28, 0.38, '#d9d4c8'), el(0.3, 0.78, 0.1, 0.42, 0.24, 0.36, '#c9b79a')], 2.4, 3.1);
    r.who(3.3, -3.42, { staff: true }).who(-3.0, 3.2, { staff: true, ry: P }).who(3.3, -1.7, { ry: P }).who(-0.2, -0.4).who(1.6, 0.8).who(-5.0, 0.4).who(3.9, 3.2);
    return r;
  },
  // 办事的大厅。默认是行政服务大厅：一排窗口、叫号屏、等候椅、自助机。变体：口岸（自助通道、人工柜台）、火车站、人才市场（贴满招工单的展板）；机场的出发大厅、登机口、到达大厅、安检口在上面各有自己的函数（下面火车站那一支里的 airport 已经走不到了，留着不动）
  hall(v) { if (v === 'stocks') return stockHall(); if (v === 'labor') return laborAgency(); if (v === 'luohu') return luohuStation(); if (v === 'bus') return busStation(); if (v === 'minitrain') return miniTrain();
    if (v === 'jobs') return jobsHall(); if (v === 'gate') return gateHall(); if (v === 'arrivals') return arrivalsHall(); if (v === 'security') return securityHall(); if (v === 'airport') return airportHall();
    const r = new Rm(14, 9, 4.2); r.wall = '#eef0f2'; r.floor = '#d5d9de';
    if (v === 'border') {
      r.back('wayfinding sign', 0, 3.4, 9, 0.6, '#0b6b3a').back('Sign lettering', -2, 3.4, 2.6, 0.24, '#ffffff', { glow: true }, 0.09).back('Sign lettering', 2.4, 3.4, 1.8, 0.24, '#ffe082', { glow: true }, 0.09);
      [-5.2, -3.6, -2.0, -0.4].forEach((x) => r.put('self-serve lane', egate(), x, -1.0));
      [2.2, 4.6].forEach((x) => r.put('teller counter', [bx(0, 0, 0, 1.5, 1.1, 1.0, '#e9edf0'), bx(0, 1.1, 0.42, 1.5, 0.04, 0.24, '#8a9099'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.72, 1.1, k * 0.47, 0.05, 1.1, 0.05, '#8a9099')), bx(0, 2.2, 0, 1.6, 0.08, 1.1, '#8a9099'), bx(0, 2.3, 0.5, 0.8, 0.2, 0.04, '#39e58c', { glow: true })], x, -1.4));
      r.flat('yellow line', 0, 0.9, 13, 0.14, '#f2c200'); for (const z of [1.9, 2.9]) r.put('railing', ropeLine(6, '#1565c0'), -2.6, z);
      r.put('Baggage scanner', [bx(0, 0, 0, 2.6, 0.7, 0.9, '#8a9099'), bx(0, 0.7, 0, 1.2, 0.7, 0.94, '#cfd3d8'), bx(-0.95, 0.7, 0, 0.7, 0.03, 0.8, '#22252b'), bx(0.95, 0.7, 0, 0.7, 0.03, 0.8, '#22252b')], 4.2, 3.4);
      r.who(2.2, -2.3, { staff: true }).who(0.9, 1.7, { staff: true }).who(-5.2, 0.2, { ry: P }).who(-2.0, 0.3, { ry: P }).who(-3.4, 2.4, { ry: P }).who(2.2, 0.0, { ry: P }).who(5.9, 0.6);
    } else if (v === 'station' || v === 'airport') {
      r.back('big screen', 0, 3.3, 9.6, 1.1, '#101418'); for (let i = 0; i < 4; i++) r.back('Big screen text', 0, 3.66 - i * 0.24, 8.8, 0.1, ['#ffb300', '#39e58c', '#ffb300', '#ff5a36'][i], { glow: true }, 0.09);
      if (v === 'station') [-5.6, -4.0, -2.4, -0.8, 0.8, 2.4].forEach((x) => r.put('ticket gate', egate(), x, -3.2));
      else [-5.4, -3.2, -1.0, 1.2, 3.4].forEach((x, i) => { r.put('check-in counter', [bx(0, 0, 0, 1.2, 1.0, 0.6, '#e9edf0'), bx(0, 1.0, 0, 1.24, 0.04, 0.64, '#8a9099'), bx(0.95, 0, 0.3, 0.6, 0.3, 1.2, '#22252b'), ...at(lift(monitor('#9fd8ff'), 1.04), -0.2, 0, P)], x, -3.2); r.back('airline sign', x, 2.3, 1.4, 0.4, ['#c62828', '#1565c0', '#2e7d32', '#6a1b9a', '#ef6c00'][i], { glow: true }); });
      for (const z of [-0.4, 1.0]) for (const x of [-3.6, 0.2]) r.put('waiting room seat', waitRow(6, '#3d6fb4'), x, z, P);
      [-1.0, 0.0, 1.0].forEach((z) => r.put('fare machine', kiosk('#1565c0'), r.R - 0.25, z, -P / 2));
      r.put('luggage cart', [bx(0, 0.2, 0, 0.6, 0.05, 0.9, '#8a9099'), bx(0, 0.2, -0.42, 0.6, 0.8, 0.04, '#8a9099'), bx(0, 0.25, 0.05, 0.45, 0.5, 0.6, '#1565c0')], 4.6, 3.0).put('Potted plant', plant(1.3), -6.4, 3.8);
      if (v === 'station') { r.back('GO train', -1.6, 1.85, 10.6, 1.3, '#f4f7fa', {}, 0.04).back('GO train stripe', -1.6, 1.5, 10.5, 0.16, '#1565c0', {}, 0.07); for (let i = 0; i < 7; i++) r.back('GO train window', -6.1 + i * 1.5, 2.05, 1.0, 0.4, '#1c2530', {}, 0.07);
        [[2.3, -0.3], [2.3, 1.1], [-5.75, 1.1]].forEach(([x, z], i) => r.put('suitcase', [bx(0, 0.06, 0, 0.4, 0.6, 0.26, ['#c62828', '#1565c0', '#fdd835'][i]), bx(0, 0.66, 0, 0.2, 0.3, 0.03, '#8a9099'), cy(-0.14, 0, 0, 0.04, 0.06, '#15171c'), cy(0.14, 0, 0, 0.04, 0.06, '#15171c')], x, z)); }
      r.who(-6.4, -3.2 + 1.9, { staff: true }).who(4.2, 0.4, { staff: true }).sit(-3.32, -0.42).sit(0.48, 0.98).sit(-4.44, 0.98).who(v === 'station' ? -2.4 : -3.2, v === 'station' ? -2.15 : -1.95, { ry: P }).who(2.0, 2.8).who(-1.6, 2.6);
    } else if (v === 'jobs') {
      r.back('banner', 0, 3.5, 9, 0.5, '#c62828').back('banner lettering', 0, 3.5, 6, 0.2, '#ffe082', {}, 0.09);
      const board = (i: number): Part[] => [bx(-0.9, 0, 0, 0.06, 2.0, 0.3, '#8a9099'), bx(0.9, 0, 0, 0.06, 2.0, 0.3, '#8a9099'), bx(0, 0.6, 0, 1.8, 1.3, 0.06, '#1e5fa8'),
        ...Array.from({ length: 12 }, (_, k) => bx(-0.66 + (k % 4) * 0.44, 0.72 + Math.floor(k / 4) * 0.38, 0.034, 0.36, 0.3, 0.008, ['#ffffff', '#fff59d', '#ffccbc'][(k + i) % 3]))];
      [-4.6, -1.6, 1.4, 4.4].forEach((x, i) => r.put('job board', board(i), x, -1.4)); [-3.1, -0.1, 2.9].forEach((x, i) => r.put('job board', board(i + 1), x, 1.2));
      r.put('sign-in desk', [...counter(3.0, 0.6, 1.0, '#e9edf0', '#1565c0'), bx(-0.6, 1.05, 0, 0.4, 0.04, 0.3, '#fafafa'), bx(0.5, 1.05, 0, 0.3, 0.1, 0.3, '#fafafa')], -4.6, -3.4);
      for (const [x, z, c] of [[1.6, 3.2, '#d32f2f'], [2.4, 3.4, '#1565c0'], [5.6, 2.9, '#d32f2f'], [-5.6, 3.2, '#1565c0']] as [number, number, string][]) r.put('plastic stool', stool(c), x, z);
      r.who(-4.6, -4.05, { staff: true }).who(5.4, -0.2, { staff: true }).who(-4.6, -0.6, { ry: P }).who(-1.6, -0.5, { ry: P }).who(1.4, -0.6, { ry: P }).who(-0.1, 2.1, { ry: P }).who(2.9, 2.1, { ry: P }).sit(1.6, 3.2, 0);
    } else {
      r.back('Queue screen', -1.6, 3.4, 5.0, 0.6, '#101418').back('Queue number', -1.6, 3.4, 4.2, 0.2, '#ff5a36', { glow: true }, 0.09);
      r.put('service window', [bx(0, 0, 0, 9.6, 1.05, 0.7, '#e9edf0'), bx(0, 1.05, 0, 9.7, 0.05, 0.8, '#1565c0'), ...[-4.8, -2.88, -0.96, 0.96, 2.88, 4.8].map((x) => bx(x, 1.1, 0, 0.06, 1.0, 0.5, '#8a9099')), bx(0, 2.1, 0, 9.6, 0.1, 0.5, '#8a9099'),
        ...[-3.84, -1.92, 0, 1.92, 3.84].flatMap((x) => [bx(x, 2.2, 0.02, 1.0, 0.3, 0.06, '#15171c'), bx(x, 2.26, 0.054, 0.5, 0.16, 0.008, '#39e58c', { glow: true })])], -1.6, -3.1);
      r.flat('wait-here line', -1.6, -1.9, 9.4, 0.1, '#f2c200'); for (const z of [-0.5, 0.9, 2.3]) r.put('waiting chair', waitRow(6, '#3d6fb4'), -2.2, z, P);
      [-2.4, -1.2, 0.0].forEach((z) => r.put('Self-serve kiosk', kiosk('#1565c0'), r.R - 0.25, z, -P / 2));
      r.put('queue ticket machine', kiosk('#c62828'), 3.6, 2.7).put('form desk', counter(1.6, 0.5, 1.05, '#e9edf0', '#8a9099'), -6.0, 3.6).put('Potted plant', plant(1.3), 6.3, 3.9);
      r.who(-3.5, -4.05, { staff: true }).who(2.4, 2.4, { staff: true }).sit(-1.36, -0.52).sit(-3.04, 0.88).sit(-0.8, 2.28).who(-5.4, -2.2, { ry: P }).who(0.3, -2.2, { ry: P }).who(6.2, -1.2, { ry: P / 2 });
    }
    return r;
  },
  // 画室 / 画廊：墙上挂满画、几个画架、颜料桌、静物台。变体：设计工作室、陶艺
  studio(v) { if (v === 'ink') return inkStudio(); if (v === 'wholesale') return copyLine(); if (v === 'mural') return muralStudio(); if (v === 'oct') return octFactory();
    const r = new Rm(11, 8); r.wall = '#f6f2ea'; r.floor = '#c9b79a';
    if (v === 'design') {
      for (let i = 0; i < 15; i++) r.back('Mood board', -3.6 + (i % 5) * 0.62, 2.5 - Math.floor(i / 5) * 0.56, 0.5, 0.44, ART[(i * 3) % 7], {}, 0.05);
      for (const [x, z] of [[-3.4, -1.0], [-1.7, -1.0], [-3.4, 1.6], [-1.7, 1.6]]) r.put('workstation', workDesk('#ff7043', Math.round(x + z)), x, z);
      r.put('Sample table', [...table(2.2, 1.0, 0.9, '#e9e4da'), bx(-0.5, 0.9, 0, 0.6, 0.02, 0.8, '#fafafa'), bx(0.5, 0.9, 0.1, 0.5, 0.2, 0.4, '#3fb6a8'), cy(0.9, 0.9, -0.3, 0.05, 0.4, '#f4f4f1')], 2.8, -2.6).put('Sofa', sofa(2.0, '#3fb6a8'), 2.9, 2.6, P).put('Potted plant', plant(1.5), 4.8, 0.2);
      r.who(2.8, -1.7, { staff: true, ry: P }).who(0.6, 0.4, { staff: true }).sit(-3.4, -0.52).sit(-1.7, 2.08).who(4.2, -1.2).who(0.4, 3.0).who(-4.9, 0.4);
    } else if (v === 'pottery') {
      r.put('Pottery shelf', shelf(2.4, 2.0, 0.45, '#8a6442', ['#c98b5e', '#8d6e63', '#e0c9a6', '#5d7fa3', '#a1887f', '#d7ccc8']), -3.8, r.B + 0.25).put('Pottery shelf', shelf(2.4, 2.0, 0.45, '#8a6442', ['#e0c9a6', '#5d7fa3', '#c98b5e', '#a1887f', '#8d6e63', '#d7ccc8']), -1.3, r.B + 0.25);
      r.put('Kiln', [bx(0, 0, 0, 1.2, 1.5, 1.0, '#8a9099'), bx(0, 0.5, 0.503, 0.6, 0.5, 0.008, '#ff7043', { glow: true }), cy(0.3, 1.5, 0, 0.1, 0.5, '#6b7078')], 3.9, r.B + 0.55);
      for (const [x, z] of [[-3.2, 0.2], [-1.0, 0.2], [1.2, 0.2]]) r.put('pottery wheel', [bx(0, 0, 0, 0.7, 0.5, 0.7, '#cfd3d8'), cy(0, 0.5, 0, 0.26, 0.04, '#8a9099'), el(0, 0.68, 0, 0.14, 0.16, 0.14, '#b08d6e'), ...at(stool('#8a6442'), 0, 0.7)], x, z);
      r.put('Glazing table', [...table(2.0, 0.8, 0.8, '#a67c52'), ...[0, 1, 2, 3].map((k) => cy(-0.7 + k * 0.45, 0.8, 0, 0.1, 0.16, ['#5d7fa3', '#c98b5e', '#e0c9a6', '#2e7d32'][k]))], 3.2, 2.2);
      r.who(-2.1, 1.4, { staff: true }).who(3.2, 1.3, { staff: true, ry: 0 }).sit(-3.2, 0.9).sit(1.2, 0.9).who(-3.8, -2.6, { ry: P }).who(1.4, -2.4).who(-0.4, 2.8);
    } else {
      ([[-4.2, 2.1, 1.3, 1.0], [-2.5, 1.75, 1.0, 1.4], [-0.9, 2.2, 1.5, 0.9], [1.0, 1.8, 1.1, 1.3], [2.8, 2.2, 1.6, 1.0], [4.6, 1.75, 0.9, 1.2]] as number[][]).forEach(([x, y, w, h], i) => r.picture(x, y, w, h, ART[i % 7]));
      r.left('picture', -1.0, 1.9, 1.4, 1.0, ART[3]).left('picture', 1.4, 1.7, 1.0, 1.3, ART[5]);
      ([[-3.6, -1.4, 0.3], [-1.2, -2.0, -0.2], [1.4, -1.5, 0.1], [-2.6, 1.2, 0.5], [0.6, 1.0, -0.4]] as number[][]).forEach(([x, z, ry], i) => r.put('easel', easel(ART[(i * 2 + 1) % 7]), x, z, ry));
      r.put('paint table', [...table(1.6, 0.7, 0.74, '#8a6442'), ...[0, 1, 2, 3, 4, 5].map((k) => cy(-0.6 + k * 0.24, 0.74, -0.1, 0.05, 0.12, ART[k])), el(0.2, 0.76, 0.18, 0.2, 0.015, 0.14, '#e8e2d5')], 3.9, -2.6);
      r.put('still-life stand', [bx(0, 0, 0, 0.7, 0.8, 0.7, '#e8e2d5'), cy(-0.1, 0.8, 0, 0.1, 0.34, '#3d85c6'), sp(0.18, 0.89, 0.1, 0.09, '#fb8c00'), sp(0.1, 0.88, -0.14, 0.08, '#e53935')], 3.6, 1.4).put('painting tube', [cy(0, 0, 0, 0.25, 0.6, '#6d4c41'), cy(-0.08, 0.1, 0, 0.04, 0.9, '#fafafa'), cy(0.08, 0.1, 0.06, 0.04, 0.8, '#f2e8d5')], -4.9, 2.9);
      r.who(-3.4, -0.6, { staff: true, ry: P }).who(3.9, -1.6, { staff: true }).who(-0.2, -3.1, { ry: P }).who(2.2, -3.1, { ry: P }).who(0.9, 1.9, { ry: P }).who(-4.6, 0.6).who(2.0, 2.9);
    }
    return r;
  },
  // 创客中心 / 实验室：靠墙三张工作台和洞洞板（烙铁、示波器、3D 打印机）、零件柜、样机架、拼装桌。变体：无人机实验室（试飞笼里悬着一架）
  workshop(v) { if (v === 'chip') return chipLab(); if (v === 'lab') return bioLab();
    const r = new Rm(12, 8.4); r.wall = '#eceff1'; r.floor = '#b0b8c0';
    const tools = ['#c62828', '#f2c200', '#1565c0', '#22252b', '#ef6c00'];
    const onBench: Part[][] = [[bx(-0.6, 0.9, 0, 0.3, 0.16, 0.24, '#3b3f4a'), cy(-0.2, 0.9, 0.1, 0.02, 0.2, '#f2c200'), bx(0.4, 0.9, 0, 0.5, 0.02, 0.36, '#2e7d32'), sp(0.9, 1.3, -0.1, 0.1, '#fff7d6', { glow: true }), cy(0.9, 0.9, -0.1, 0.02, 0.36, '#8a9099')],
      [bx(-0.5, 0.9, -0.05, 0.6, 0.4, 0.4, '#cfd3d8'), bx(-0.6, 1.0, 0.154, 0.3, 0.22, 0.008, '#39e58c', { glow: true }), bx(0.5, 0.9, -0.05, 0.4, 0.3, 0.36, '#3b3f4a'), bx(0.5, 1.05, 0.134, 0.2, 0.08, 0.008, '#ff5a36', { glow: true })],
      [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.3 - 0.4, 0.9, k * 0.26, 0.04, 0.7, 0.04, '#3b3f4a')), bx(-0.4, 1.6, 0, 0.66, 0.04, 0.58, '#3b3f4a'), bx(-0.4, 0.95, 0, 0.5, 0.02, 0.44, '#ff7043', { glow: true }), bx(-0.4, 0.97, 0, 0.14, 0.2, 0.14, '#f4f4f1'), bx(0.6, 0.9, 0, 0.3, 0.3, 0.3, '#c9a36b')]];
    [-4.2, -1.4, 1.4].forEach((x, i) => { r.back('pegboard', x, 1.95, 2.4, 1.1, '#c9a36b'); for (let k = 0; k < 5; k++) r.back('tool', x - 0.8 + k * 0.4, 1.95 + (k % 2) * 0.16, 0.12, 0.5, tools[(k + i) % 5], {}, 0.1); r.put('workbench', [...table(2.4, 0.8, 0.9, '#a67c52', '#5f6368'), ...onBench[i]], x, r.B + 0.5); });
    r.put('parts cabinet', drawers(), r.R - 0.3, -1.6, -P / 2).put('prototype rack', shelf(2.2, 2.0, 0.45, '#8a9099', ['#22252b', '#cfd3d8', '#ff7043', '#3d85c6']), r.L + 0.25, 0.4, P / 2).right('whiteboard', 0.6, 1.7, 1.6, 1.1, '#fafafa');
    r.put('assembly table', [...table(2.6, 1.2, 0.9, '#e9e4da'), bx(-0.8, 0.9, 0, 0.36, 0.02, 0.26, '#3b3f4a'), bx(-0.8, 0.92, -0.13, 0.36, 0.24, 0.02, '#9fd8ff', { glow: true }), bx(0.2, 0.9, 0.1, 0.5, 0.12, 0.4, '#c9a36b'), cy(0.9, 0.9, -0.2, 0.08, 0.2, '#ff7043'), ...at(stool('#3d6fb4'), -0.6, 0.85), ...at(stool('#3d6fb4'), 0.6, 0.85)], -0.9, 0.5);
    if (v === 'drone') r.put('test flight cage', [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => cy(i * 1.3, 0, k * 1.1, 0.04, 2.6, '#8a9099')), bx(0, 2.6, -1.1, 2.66, 0.05, 0.05, '#8a9099'), bx(0, 2.6, 1.1, 2.66, 0.05, 0.05, '#8a9099'), bx(-1.3, 2.6, 0, 0.05, 0.05, 2.2, '#8a9099'), bx(1.3, 2.6, 0, 0.05, 0.05, 2.2, '#8a9099'),
      cy(0, 0, 0, 0.6, 0.03, '#ff7043'), bx(0, 1.5, 0, 0.9, 0.05, 0.08, '#22252b', { ry: P / 4 }), bx(0, 1.5, 0, 0.9, 0.05, 0.08, '#22252b', { ry: -P / 4 }), bx(0, 1.44, 0, 0.22, 0.1, 0.22, '#f4f4f1'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => cy(i * 0.32, 1.56, k * 0.32, 0.17, 0.01, '#9aa0a8')), sp(0, 1.4, 0.12, 0.03, '#ff5a36', { glow: true })], 3.6, 1.7);
    else r.put('Display stand', [bx(0, 0, 0, 1.6, 0.9, 0.9, '#e9e4da'), cy(-0.4, 0.9, 0, 0.16, 0.3, '#3d85c6'), bx(0.3, 0.9, 0, 0.5, 0.24, 0.4, '#22252b'), sp(0.3, 1.25, 0, 0.1, '#39e58c', { glow: true })], 3.6, 1.7);
    r.who(-1.4, -2.8, { staff: true, ry: P }).who(5.1, -0.1, { staff: true }).who(-4.2, -2.8, { ry: P }).sit(-1.5, 1.35).who(1.4, -2.7, { ry: P }).who(1.6, 3.5).who(-3.6, 2.9);
    return r;
  },
  // 展厅。默认是 4S 店：三台车停在圆台上、品牌墙、洽谈桌、沙发。变体：电动车行、二手家具店
  showroom(v) {
    if (v !== 'ebike' && v !== 'furniture') return autoMall(); /* 2026-11-28: the Auto Mall's big glass hall (rooms/autoMall.ts); the old three-car room below is no longer reached */
    const r = new Rm(14, 9); r.wall = '#f4f5f7'; r.floor = v === 'furniture' ? '#c9b79a' : '#e2e5ea'; r.light = { amb: 1.35, point: 9, tint: '#ffffff' };
    if (v === 'ebike') {
      const cols = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#f4f4f1'];
      r.back('brand wall', 0, 2.8, 13, 0.6, '#1e88e5').put('Helmet rack', [bx(0, 0, 0, 2.6, 0.06, 0.4, '#8a9099'), bx(0, 0.9, 0, 2.6, 0.06, 0.4, '#8a9099'), bx(0, 1.6, 0, 2.6, 0.06, 0.4, '#8a9099'), bx(-1.27, 0, 0, 0.06, 1.66, 0.4, '#8a9099'), bx(1.27, 0, 0, 0.06, 1.66, 0.4, '#8a9099'),
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => sp(-0.9 + (k % 4) * 0.6, 1.1 + Math.floor(k / 4) * 0.7, 0, 0.17, cols[k % 5]))], -4.6, r.B + 0.25);
      for (const z of [-1.5, 1.0]) [-5.2, -3.8, -2.4, -1.0, 0.4].forEach((x, i) => r.put('E-bike', scooter(cols[(i + (z > 0 ? 2 : 0)) % 5]), x, z, 0.35));
      r.put('Plate counter', [...counter(2.2, 0.6, 1.0, '#ffffff', '#1e88e5'), ...[0, 1, 2].map((k) => bx(-0.5 + k * 0.4, 1.05, 0, 0.3, 0.03 + k * 0.02, 0.16, k % 2 ? '#1565c0' : '#fdd835'))], 4.6, -3.0);
      r.put('Charging locker', [bx(0, 0, 0, 1.2, 1.8, 0.5, '#30343a'), ...[0, 1, 2, 3, 4, 5].map((k) => bx(-0.3 + (k % 2) * 0.6, 0.2 + Math.floor(k / 2) * 0.52, 0.253, 0.44, 0.4, 0.008, k === 3 ? '#ff5a36' : '#39e58c', { glow: true }))], r.R - 0.3, -0.4, -P / 2);
      r.put('tire', [cy(0, 0, 0, 0.3, 0.14, '#15171c'), cy(0, 0.14, 0, 0.3, 0.14, '#15171c'), cy(0, 0.28, 0, 0.3, 0.14, '#15171c'), cy(0.7, 0, 0.1, 0.3, 0.14, '#15171c')], 4.8, 1.6);
      r.who(4.6, -3.8, { staff: true }).who(2.4, 0.2, { staff: true }).who(-3.1, -0.3, { ry: P }).who(-0.3, 2.3).who(3.2, 2.9).who(-5.9, 2.6).who(2.2, -2.0);
    } else if (v === 'furniture') {
      r.put('Sofa', sofa(2.4, '#5b8fd0'), -4.6, r.B + 0.45).put('Sofa', sofa(1.8, '#b08a5b'), -1.9, r.B + 0.45).put('Wardrobe', [bx(0, 0, 0, 1.6, 2.1, 0.6, '#8a6442'), bx(0, 0.1, 0.303, 0.03, 1.9, 0.008, '#5d4037')], 0.6, r.B + 0.32).put('Wardrobe', [bx(0, 0, 0, 1.2, 1.9, 0.55, '#d7ccc8'), bx(0, 0.1, 0.278, 0.03, 1.7, 0.008, '#8d6e63')], 2.2, r.B + 0.3);
      r.put('Bed', bed(1.5, 2.0, '#5bb08a'), 4.8, -3.0).put('Mattress', [bx(0, 0.9, 0, 1.4, 1.8, 0.2, '#f4f4f1', { rx: -0.16 })], r.L + 0.4, 0.8, P / 2);
      r.put('Dining set', [...table(1.4, 0.8, 0.76, '#a67c52'), ...at(chair('#a67c52'), -0.4, 0.72, P), ...at(chair('#a67c52'), 0.4, 0.72, P), ...at(chair('#a67c52'), -0.4, -0.72), ...at(chair('#a67c52'), 0.4, -0.72)], -3.2, 0.4);
      r.put('Stack of chairs', [...chair('#3b3f4a'), ...lift(chair('#3b3f4a'), 0.12), ...lift(chair('#3b3f4a'), 0.24)], -0.6, 0.6).put('Desk', [...table(1.2, 0.6, 0.74, '#e9e4da'), bx(0.3, 0.74, 0, 0.1, 0.3, 0.1, '#fdd835')], 1.4, 0.4).put('tea table', table(1.2, 0.6, 0.42, '#8a6442', '#6d4c41'), 3.6, 0.8);
      r.put('Floor lamp', [cy(0, 0, 0, 0.16, 0.03, '#3b3f4a'), cy(0, 0.03, 0, 0.02, 1.5, '#3b3f4a'), sp(0, 1.62, 0, 0.16, '#ffe9b8', { glow: true })], 5.9, 0.6).put('Cash desk', [...counter(1.6, 0.6, 1.0, '#8a6442', '#f4f4f1'), bx(0.3, 1.05, 0, 0.3, 0.24, 0.3, '#15171c')], -5.4, 3.4);
      r.who(-5.4, 4.05, { staff: true, ry: P }).who(0.4, 2.2, { staff: true }).who(-4.6, -2.6, { ry: P }).who(1.4, 1.5, { ry: P }).who(3.6, 2.2).who(-1.8, 2.6).who(5.6, -0.9);
    } else {
      r.back('brand wall', 0, 2.3, 6, 1.6, '#15171c').back('brand lettering', 0, 2.4, 2.4, 0.5, '#e9edf0', { glow: true }, 0.09);
      ([[-4.4, -0.9, 0.5, '#f4f4f1'], [0, -1.8, 0, '#c62828'], [4.4, -0.9, -0.5, '#22252b']] as [number, number, number, string][]).forEach(([x, z, ry, c]) => { r.put('Turntable', [cy(0, 0, 0, 2.5, 0.02, '#cfd3d8')], x, z, 0, 'flat'); r.put('Show car', lift(car(c), 0.02), x, z, ry); });
      r.put('meeting table', [...round(0.5, 0.74, '#f4f4f1'), ...at(chair('#3b3f4a'), -0.8, 0, P / 2), ...at(chair('#3b3f4a'), 0.8, 0, -P / 2), ...at(chair('#3b3f4a'), 0, 0.8, P)], -4.8, 3.2).put('Sofa', sofa(2.2, '#7a8799'), 4.0, 3.8, P).put('tea table', table(1.0, 0.5, 0.42, '#f4f4f1'), 4.0, 2.8);
      r.ceil('spotlight', [-4.4, 0, 4.4].map((x) => cy(x, 3.2, -1, 0.3, 0.05, '#fff7e0', { glow: true })));
      r.who(-1.9, 1.7, { staff: true }).who(2.2, 2.2, { staff: true }).who(-1.75, -1.2).who(1.8, -1.2).who(0, 1.2, { ry: P }).sit(-5.6, 3.2, P / 2).who(-6.3, 1.7);
    }
    return r;
  },
  // 宠物店：后墙一格格的小屋子（里面各有一只）、鱼缸、货架上的粮、猫爬架、美容台、地上趴着一只狗
  pet() {
    const r = new Rm(10, 7.6), fur = ['#b98f62', '#f4f4f1', '#e59a4c', '#8a9099', '#3b3f4a', '#d9c7a3']; r.wall = '#fdf6ea'; r.floor = '#e3d6bf';
    const pup = (c: string, x: number, y: number, z: number): Part[] => [el(x, y + 0.16, z, 0.2, 0.15, 0.26, c), sp(x + 0.08, y + 0.3, z + 0.2, 0.12, c), sp(x, y + 0.42, z + 0.16, 0.04, c), sp(x + 0.16, y + 0.42, z + 0.16, 0.04, c)];
    r.put('Hut wall', [bx(0, 0, 0, 4.6, 0.5, 0.6, '#e8dcc6'), bx(0, 0.5, -0.27, 4.6, 2.0, 0.04, '#fff3d6', { glow: true }), ...[-2.3, -0.77, 0.77, 2.3].map((x) => bx(x, 0.5, 0.01, 0.06, 1.99, 0.58, '#ffffff')), bx(0, 1.47, 0.01, 4.56, 0.06, 0.58, '#ffffff'), bx(0, 2.5, 0.01, 4.72, 0.06, 0.62, '#ffffff'),
      ...[0, 1, 2, 3, 4, 5].flatMap((k) => pup(fur[k], -1.53 + (k % 3) * 1.53, 0.5 + Math.floor(k / 3) * 1.03, -0.02))], -1.9, r.B + 0.32);
    r.put('fish tank', [bx(0, 0, 0, 1.6, 0.8, 0.5, '#5d4037'), bx(0, 0.8, 0, 1.6, 0.7, 0.5, '#4fc3f7', { glow: true }), bx(0, 1.5, 0, 1.64, 0.05, 0.54, '#5d4037')], 2.6, r.B + 0.27).put('store shelf', shelf(2.0, 1.9, 0.4, '#e8dcc6', ['#ff7043', '#ffca28', '#66bb6a', '#42a5f5', '#ab47bc']), r.L + 0.22, 0.6, P / 2);
    r.put('Cat tree', [bx(0, 0, 0, 0.8, 0.08, 0.8, '#d7c4a3'), cy(-0.2, 0.08, 0, 0.06, 1.1, '#c9a36b'), cy(0.2, 0.08, 0, 0.06, 1.7, '#c9a36b'), bx(-0.2, 1.18, 0, 0.5, 0.05, 0.5, '#d7c4a3'), bx(0.2, 1.78, 0, 0.5, 0.05, 0.5, '#d7c4a3'), ...pup('#e59a4c', 0.18, 1.83, -0.05)], -3.0, 2.5);
    r.put('Grooming table', [...table(1.1, 0.6, 0.85, '#cfd3d8'), cy(-0.5, 0.85, -0.2, 0.02, 0.7, '#8a9099'), bx(-0.25, 1.52, -0.2, 0.5, 0.03, 0.03, '#8a9099'), ...pup('#f4f4f1', 0, 0.85, -0.05)], 0.8, 0.0).put('Dog', pup('#b98f62', 0, 0, 0), -0.6, 2.5);
    r.put('checkout counter', [...counter(1.6, 0.55, 1.0, '#ffffff', '#ff7043'), bx(0.3, 1.05, 0, 0.3, 0.24, 0.3, '#15171c')], 3.9, -0.4, P / 2);
    r.who(4.6, -0.4, { staff: true, ry: -P / 2 }).who(0.8, -0.75, { staff: true }).who(-1.9, -2.5, { ry: P }).who(2.6, -2.6, { ry: P }).who(-1.6, 1.2).who(2.2, 2.6).who(-0.2, -1.6, { ry: P });
    return r;
  },
  // 民宿 / 旅馆的一间房：大床和床头灯、衣柜、窗下的小沙发和圆桌、行李架、墙上的电视
  inn(_v, pk) {
    const r = new Rm(9, 7), sheet = pk(['#5b8fd0', '#d0735b', '#5bb08a', '#c9a36b'], 1); r.wall = pk(['#f3ead9', '#eaf0ee', '#f4e9e4'], 2); r.floor = '#b98f62';
    r.window(2.4, 1.95, 2.4, 1.5).flat('Rug', -0.9, 0.5, 2.8, 1.4, '#c9b79a');
    r.put('Bed', bed(1.8, 2.1, sheet), -0.9, r.B + 1.2).put('Nightstand', nightstand(), -2.25, r.B + 0.3).put('Nightstand', nightstand(), 0.45, r.B + 0.3);
    r.put('Wardrobe', [bx(0, 0, 0, 1.4, 2.1, 0.6, '#8a6442'), bx(0, 0.1, 0.303, 0.03, 1.9, 0.008, '#5d4037')], r.L + 0.33, -1.6, P / 2).put('Sofa', sofa(1.6, pk(SOFT, 3)), 2.4, r.B + 0.45).put('round table', round(0.35, 0.6, '#8a6442'), 2.4, -1.6);
    r.put('luggage rack', [bx(0, 0.4, 0, 0.9, 0.04, 0.5, '#8a6442'), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.4, 0, k * 0.2, 0.04, 0.4, 0.04, '#8a6442')), bx(0, 0.44, 0, 0.7, 0.3, 0.44, '#1565c0')], -3.6, 1.7);
    r.right('TV', -0.6, 1.6, 1.3, 0.75, '#15171c').right('TV screen', -0.6, 1.6, 1.2, 0.66, '#3a6bd6', { glow: true }, 0.09);
    r.who(3.2, 2.4, { staff: true }).who(1.0, 2.3, { staff: true }).sit(2.4, r.B + 0.5, 0).who(-2.6, 0.6).who(0.9, 0.2).who(-0.9, 2.0);
    return r;
  },
  // 床位房：三张上下铺、铁皮柜、一张小桌、晾着的衣服、塑料桶
  dorm() {
    const r = new Rm(9, 7), cols = ['#5b8fd0', '#d0735b', '#5bb08a']; r.wall = '#e9e6dc'; r.floor = '#b7b0a2';
    const bunk = (c: string): Part[] => [...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => bx(i * 0.44, 0, k * 0.97, 0.06, 1.75, 0.06, '#6f7a86')),
      ...[0.3, 1.25].flatMap((y, i) => [bx(0, y, 0, 0.88, 0.06, 2.0, '#6f7a86'), bx(0, y + 0.06, 0, 0.8, 0.1, 1.86, '#e9e4da'), bx(0, y + 0.16, 0.3, 0.78, 0.08, 1.1, i ? '#c9b79a' : c), bx(0, y + 0.16, -0.7, 0.5, 0.08, 0.3, '#ffffff')]), bx(0.47, 0.3, 0.6, 0.03, 1.0, 0.3, '#6f7a86')];
    r.window(0, 2.1, 1.6, 1.1).put('bunk bed', bunk(cols[0]), r.L + 0.52, -2.3).put('bunk bed', bunk(cols[1]), r.L + 0.52, 0.0).put('bunk bed', bunk(cols[2]), r.R - 0.52, -2.3, P);
    r.put('Metal locker', lockers(1.8), 1.9, r.B + 0.28).put('small table', [...table(0.9, 0.6, 0.7, '#a67c52'), cy(-0.2, 0.7, 0, 0.07, 0.12, '#e53935'), cy(0.2, 0.7, 0.05, 0.08, 0.2, '#cfd3d8'), ...at(stool('#d32f2f'), -0.75, 0), ...at(stool('#1565c0'), 0.75, 0)], 0, -0.4);
    r.ceil('Clothesline', [bx(0, 2.6, 1.7, 6.5, 0.02, 0.02, '#555b63'), ...[-2.2, -0.8, 0.6, 2.0].map((x, i) => bx(x, 2.0, 1.7, 0.5, 0.6, 0.04, ['#90caf9', '#f4f4f1', '#ef9a9a', '#3b3f4a'][i]))]);
    r.put('Plastic bucket', [cy(0, 0, 0, 0.18, 0.3, '#d32f2f'), cy(0.45, 0, 0.1, 0.18, 0.3, '#1565c0')], -2.6, 2.7).put('Fan', [cy(0, 0, 0, 0.2, 0.04, '#8a9099'), cy(0, 0.04, 0, 0.025, 1.0, '#8a9099'), disc(0, 1.2, 0.03, 0.24, '#cfd3d8')], 1.9, 2.5);
    r.who(2.9, 1.6, { staff: true }).who(1.2, 0.9, { staff: true }).sit(-0.75, -0.4, -P / 2).who(-2.6, -0.5).who(2.6, -0.9).who(-1.4, 1.7);
    return r;
  },
  // 庙：神龛、供桌（蜡烛和供果）、香炉、三个蒲团、红柱子、功德箱、签筒桌、钟和鼓、红灯笼。变体：祠堂（供的是一排排牌位）
  temple(v) {
    const r = new Rm(10, 8, 4.2); r.wall = '#a8382c'; r.floor = '#8d8478'; r.light = { amb: 1.0, point: 7, tint: '#ffd9a0' };
    r.back('Shrine', 0, 2.0, 4.2, 3.2, '#5d1f1a').back('Shrine trim', 0, 3.7, 4.4, 0.22, '#d4af37', {}, 0.1).back('Couplet', -2.6, 1.9, 0.4, 2.6, '#d4af37', {}, 0.08).back('Couplet', 2.6, 1.9, 0.4, 2.6, '#d4af37', {}, 0.08);
    if (v === 'shrine') r.put('Memorial tablets', [bx(0, 0, 0.1, 3.2, 0.9, 1.0, '#5d4037'), bx(0, 0.9, -0.1, 3.2, 0.3, 0.6, '#4e342e'), ...Array.from({ length: 7 }, (_, k) => bx(-1.2 + k * 0.4, 0.9, 0.34, 0.16, 0.4, 0.06, '#3e2a20')), ...Array.from({ length: 6 }, (_, k) => bx(-1.0 + k * 0.4, 1.2, -0.1, 0.16, 0.44, 0.06, '#3e2a20'))], 0, r.B + 0.66);
    else r.put('Statue', [bx(0, 0, 0, 1.6, 0.9, 0.9, '#5d4037'), bx(0, 0.9, 0, 0.9, 0.9, 0.6, '#2e7d4f'), bx(0, 1.8, 0, 1.2, 0.3, 0.5, '#2e7d4f'), sp(0, 2.34, 0, 0.26, '#b5452f'), bx(0, 2.52, 0, 0.5, 0.18, 0.4, '#22252b'), bx(0, 1.95, 0.26, 0.2, 0.36, 0.06, '#15171c')], 0, r.B + 0.6);
    r.put('Offering table', [bx(0, 0, 0, 2.6, 0.85, 0.8, '#8d1c1c'), bx(0, 0.3, 0.403, 2.2, 0.2, 0.008, '#d4af37'), ...[-1.0, 1.0].flatMap((x) => [cy(x, 0.85, 0, 0.05, 0.3, '#c62828'), sp(x, 1.2, 0, 0.05, '#ffcf6b', { glow: true })]), cy(-0.4, 0.85, 0, 0.2, 0.03, '#f4f4f1'), sp(-0.46, 0.96, 0, 0.09, '#fb8c00'), sp(-0.32, 0.96, 0.04, 0.09, '#fb8c00'), cy(0.4, 0.85, 0, 0.2, 0.03, '#f4f4f1'), sp(0.4, 0.96, 0, 0.1, '#e53935')], 0, -2.1);
    r.put('Incense burner', [cy(0, 0, 0, 0.16, 0.5, '#6b5b3a'), cy(0, 0.5, 0, 0.42, 0.4, '#8a7446'), cy(0, 0.9, 0, 0.38, 0.02, '#c9bfa6'), ...[-0.1, 0, 0.1].flatMap((x) => [cy(x, 0.92, 0, 0.01, 0.4, '#8d6e63'), sp(x, 1.33, 0, 0.02, '#ff7043', { glow: true })])], 0, -0.6);
    [-1.1, 0, 1.1].forEach((x) => r.put('Prayer cushion', [cy(0, 0, 0, 0.33, 0.12, '#d9a441')], x, 0.9));
    for (const x of [-3.7, 3.7]) r.put('Red pillar', [cy(0, 0, 0, 0.22, 4.2, '#8d1c1c'), cy(0, 0, 0, 0.26, 0.2, '#6b5b3a')], x, -1.4);
    r.put('donation box', [bx(0, 0, 0, 0.7, 0.9, 0.5, '#8d1c1c'), bx(0, 0.9, 0, 0.4, 0.02, 0.08, '#15171c'), bx(0, 0.3, 0.253, 0.3, 0.3, 0.008, '#d4af37')], 2.4, -0.6).put('Fortune-stick table', [...table(1.0, 0.6, 0.74, '#5d4037', '#3e2a20'), cy(0, 0.74, 0, 0.1, 0.3, '#c9a36b')], -3.6, 1.7);
    r.put('bell', [bx(-0.4, 0, 0, 0.08, 1.5, 0.08, '#5d4037'), bx(0.4, 0, 0, 0.08, 1.5, 0.08, '#5d4037'), bx(0, 1.5, 0, 0.96, 0.08, 0.08, '#5d4037'), cy(0, 0.7, 0, 0.3, 0.7, '#8a7446')], -4.0, -3.2).put('Drum', [bx(-0.4, 0, 0, 0.08, 1.0, 0.5, '#5d4037'), bx(0.4, 0, 0, 0.08, 1.0, 0.5, '#5d4037'), wheel(0, 1.2, 0, 0.42, 0.6, '#c62828')], 4.0, -3.2);
    r.ceil('lantern', [-3, -1, 1, 3].map((x) => sp(x, 3.5, 0.8, 0.26, '#ff5a36', { glow: true })));
    r.who(2.6, 1.0, { staff: true }).who(-2.4, 0.2, { staff: true }).who(-1.1, 1.75, { ry: P }).who(1.1, 1.75, { ry: P }).who(-3.6, 2.8).who(3.6, 2.9).who(0, 2.9, { ry: P });
    return r;
  },
  // 展馆：墙上的画和射灯、几个展柜、长凳、服务台。变体：会展（一个个展位）、老屋（八仙桌、太师椅、牌匾、石磨）
  museum(v) { if (v === 'motor') return motorMuseum(); if (v === 'castle') return castleHall(); if (v === 'fort') return watchTower(); if (v === 'photo') return photoHall(); if (v === 'yamen') return yamenHall(); if (v === 'border') return borderMuseum(); if (!v) return artGallery(); if (v === 'city') return cityHall(); if (v === 'village') return villageHall();
    const r = new Rm(13, 8.4, 4.2);
    if (v === 'expo') {
      r.wall = '#f4f5f7'; r.floor = '#b8bec6'; r.flat('red runner', 0, 0.2, 2.2, 7.6, '#b03a3a');
      const booth = (c: string, k: number): Part[] => [bx(0, 0, 0, 3.4, 0.12, 2.2, '#e9edf0'), bx(0, 0.12, -1.0, 3.4, 2.3, 0.08, c), bx(0, 2.0, -0.95, 3.0, 0.3, 0.02, '#ffffff', { glow: true }), bx(-0.7, 0.9, -0.95, 1.2, 0.75, 0.02, '#3fd0ff', { glow: true }), bx(0.9, 0.12, 0.6, 1.0, 0.9, 0.5, '#ffffff'),
        ...(k % 2 ? [cy(-0.8, 0.12, 0.3, 0.2, 0.7, '#f4f4f1'), sp(-0.8, 1.0, 0.3, 0.2, '#f4f4f1'), sp(-0.8, 1.02, 0.47, 0.04, '#3fd0ff', { glow: true })] : [bx(-0.8, 0.12, 0.3, 0.6, 0.5, 0.6, '#3b3f4a'), bx(-0.8, 0.62, 0.3, 0.44, 0.3, 0.44, c)])];
      ([[-3.85, -2.4, '#1565c0'], [3.85, -2.4, '#2e7d32'], [-3.85, 1.9, '#ef6c00'], [3.85, 1.9, '#6a1b9a']] as [number, number, string][]).forEach(([x, z, c], k) => r.put('exhibitor booth', booth(c, k), x, z));
      r.ceil('hanging banner', [-3.85, 3.85].map((x, i) => bx(x, 3.5, 0, 1.6, 0.5, 0.04, i ? '#2e7d32' : '#1565c0')));
      r.who(-1.9, -1.9, { staff: true }).who(1.9, 2.3, { staff: true }).who(0, -0.4).who(-0.6, 2.7).who(1.2, -2.9).who(0.4, 1.2).who(-1.8, 0.4, { ry: -P / 2 });
    } else if (v === 'old') {
      r.wall = '#d9cfbb'; r.floor = '#8f8777'; r.light = { amb: 1.0, point: 7, tint: '#ffe2b0' };
      r.back('Plaque', 0, 3.3, 3.0, 0.7, '#3e2a20').back('plaque lettering', 0, 3.3, 2.2, 0.3, '#d4af37', {}, 0.09).left('old photo', -1.2, 1.9, 1.0, 0.8, '#bcae96').left('old photo', 0.6, 1.9, 1.0, 0.8, '#a89a82');
      r.put('long altar table', [bx(0, 0, 0, 3.2, 1.0, 0.45, '#5d4037'), cy(-1.1, 1.0, 0, 0.14, 0.5, '#5d7fa3'), cy(1.1, 1.0, 0, 0.14, 0.5, '#5d7fa3'), bx(0, 1.0, 0, 0.5, 0.6, 0.2, '#3e2a20')], 0, r.B + 0.25);
      r.put('square dining table', [...table(1.1, 1.1, 0.8, '#5d4037', '#3e2a20'), cy(0, 0.8, 0, 0.12, 0.16, '#8d6e63'), cy(0.3, 0.8, 0.1, 0.04, 0.06, '#f4f4f1')], 0, -2.7);
      for (const k of [-1, 1]) r.put('armchair', [bx(0, 0, 0, 0.7, 0.45, 0.6, '#5d4037'), bx(0, 0.45, -0.27, 0.7, 0.75, 0.06, '#5d4037'), bx(-0.32, 0.45, 0.02, 0.06, 0.3, 0.52, '#5d4037'), bx(0.32, 0.45, 0.02, 0.06, 0.3, 0.52, '#5d4037')], k * 1.25, -2.7, k * -0.4);
      r.put('display case', showcase([cy(0, 0, 0, 0.14, 0.34, '#5d7fa3')]), -3.9, -0.4).put('display case', showcase([bx(0, 0, 0, 0.5, 0.12, 0.3, '#8d6e63'), bx(0, 0.12, 0, 0.3, 0.2, 0.2, '#c9a36b')]), 3.9, -0.4);
      r.put('millstone', [cy(0, 0, 0, 0.5, 0.35, '#9a958a'), cy(0, 0.35, 0, 0.45, 0.2, '#8a857a'), bx(0.5, 0.42, 0, 0.5, 0.06, 0.06, '#5d4037')], -4.6, 2.5).put('clay jar', [cy(0, 0, 0, 0.26, 0.6, '#8d6e63'), cy(0.6, 0, 0.1, 0.2, 0.44, '#a1887f'), cy(0.25, 0, 0.55, 0.16, 0.34, '#6d4c41')], 4.4, 2.9);
      for (const x of [-5.4, 5.4]) r.put('wooden post', [cy(0, 0, 0, 0.2, 4.2, '#5d4037')], x, -1.9);
      r.ceil('lantern', [-2.5, 2.5].map((x) => sp(x, 3.4, 0.6, 0.26, '#ff7043', { glow: true })));
      r.who(1.9, -1.4, { staff: true }).who(-2.2, 1.6, { staff: true }).who(-3.9, 0.6, { ry: P }).who(3.9, 0.6, { ry: P }).who(0, -1.4, { ry: P }).who(0.6, 2.6).who(-1.6, 3.2);
    } else {
      r.wall = '#f4f1ec'; r.floor = '#b9a88c';
      ([[-4.6, 2.1, 1.5, 1.1], [-2.3, 2.0, 1.1, 1.4], [0, 2.2, 2.2, 1.4], [2.4, 2.0, 1.1, 1.4], [4.6, 2.1, 1.5, 1.1]] as number[][]).forEach(([x, y, w, h], i) => r.picture(x, y, w, h, ART[(i * 2) % 7], '#c9a04a'));
      r.ceil('spotlight', [-4.6, -2.3, 0, 2.3, 4.6].map((x) => bx(x, 3.9, -3.2, 0.2, 0.12, 0.2, '#fff3c4', { glow: true })));
      r.put('display case', showcase([cy(0, 0, 0, 0.14, 0.36, '#1565c0')]), -3.8, -0.6).put('display case', showcase([bx(0, 0, 0, 0.5, 0.1, 0.24, '#5d4037'), bx(0, 0.1, 0, 0.06, 0.3, 0.06, '#8a6442'), bx(0.17, 0.17, 0, 0.26, 0.2, 0.02, '#f4f4f1')]), 0, 0.4).put('display case', showcase([sp(0, 0.16, 0, 0.16, '#d4af37')]), 3.8, -0.6);
      r.put('fence', ropeLine(2.8), 0, -3.3).put('bench', benchSeat(2.2, '#5d4037'), 0, 2.9).put('service desk', counter(2.0, 0.6, 1.0, '#ffffff', '#8a6442'), -4.9, 2.9);
      r.who(-4.9, 3.62, { staff: true, ry: P }).who(1.7, -2.4, { staff: true }).who(-2.3, -3.0, { ry: P }).who(-0.4, -2.5, { ry: P }).who(4.6, -3.0, { ry: P }).who(-3.8, 0.6, { ry: P }).who(2.4, 1.6).sit(0.5, 2.9, 0);
    }
    return r;
  },
  // 洗浴中心：一大一小两个泡池（池子里泡着人）、汗蒸房、一排躺椅、搓澡床、储物柜、毛巾架、前台
  bath() {
    const r = new Rm(13, 8.4); r.wall = '#f1e7d8'; r.floor = '#cfe3e8'; r.light = { amb: 1.1, point: 7, tint: '#ffe9c4' };
    const pool = (w: number, d: number, water: string): Part[] => [bx(0, 0, 0, w - 0.3, 0.5, d - 0.3, water, { glow: true }), bx(0, 0, -d / 2 + 0.1, w, 0.7, 0.2, '#e9edf0'), bx(0, 0, d / 2 - 0.1, w, 0.7, 0.2, '#e9edf0'), bx(-w / 2 + 0.1, 0, 0, 0.2, 0.7, d - 0.4, '#e9edf0'), bx(w / 2 - 0.1, 0, 0, 0.2, 0.7, d - 0.4, '#e9edf0')];
    r.put('Soaking pool', pool(3.8, 2.8, '#4fc3f7'), -3.6, -2.3).put('Soaking pool', pool(2.8, 2.0, '#80deea'), 0.9, -2.9);
    r.put('Sauna room', [bx(0, 0, 0, 2.4, 2.3, 2.0, '#a67c52'), bx(-0.4, 0.1, 1.003, 0.7, 1.8, 0.008, '#ffcf8a', { glow: true }), bx(0.6, 1.2, 1.003, 0.6, 0.5, 0.008, '#ffe9b8', { glow: true })], 4.9, -3.0);
    r.put('Towel rack', shelf(1.0, 1.6, 0.4, '#a67c52', ['#ffffff', '#e3f2fd', '#fff3e0']), -1.1, r.B + 0.22).put('locker', lockers(2.6), r.L + 0.28, -0.2, P / 2);
    const lx = [-5.2, -3.9, -2.6, -1.3]; lx.forEach((x) => r.put('Lounger', [bx(0, 0, 0.1, 0.7, 0.35, 1.7, '#e0c9a6'), bx(0, 0.35, -0.62, 0.7, 0.55, 0.12, '#e0c9a6', { rx: -0.45 }), bx(0, 0.35, 0.3, 0.6, 0.06, 1.0, '#ffffff')], x, 2.5));
    r.put('Scrub table', [bx(0, 0, 0, 0.8, 0.75, 1.9, '#f4f4f1'), bx(0, 0.75, -0.7, 0.5, 0.08, 0.3, '#bbdefb')], 2.6, 0.2).put('front desk', [...counter(2.0, 0.6, 1.05, '#a67c52', '#8d1c1c'), bx(0.3, 1.1, 0, 0.3, 0.24, 0.3, '#15171c')], r.R - 0.9, -0.4, P / 2);
    r.put('Potted plant', plant(1.1), 5.8, 3.55).put('water cooler', waterCooler(), 3.9, 3.8);
    r.ceil('Steam', [sp(-3.6, 2.7, -2.3, 0.5, '#ffffff'), sp(-2.8, 2.9, -2.6, 0.36, '#ffffff'), sp(0.9, 2.6, -2.9, 0.42, '#ffffff')]);
    r.back('slogan banner', 2.9, 2.6, 2.2, 0.4, '#8d1c1c').back('slogan lettering', 2.9, 2.6, 1.6, 0.16, '#ffe9b8', {}, 0.09);
    /* 泡在池子里的人只露出肩膀以上（站得比地面低，下半身被水挡住） */
    const soak = (x: number, z: number, ry = 0): Stand => ({ x, z, y: -0.72, ry, on: true });
    r.who(1.9, 0.2, { staff: true, ry: P / 2 }).who(r.R - 0.3, -0.4, { staff: true, ry: -P / 2 });
    r.stand.push(soak(-4.4, -2.3, 0.4), soak(0.9, -2.9)); r.sit(lx[1], 2.25, 0).who(0.4, 1.6).who(4.4, 2.6);
    r.extras.push(soak(-3.0, -2.6, -0.5), soak(-3.7, -1.7, 0.2), soak(1.6, -2.6, -0.6)); r.exs(lx[0], 2.25, 0).exs(lx[3], 2.25, 0);
    return r;
  },
  // 2026-11-29 新添的五种：汽修厂、电影院、体育馆、地铁站、夜市（露天）。搭法都在上面各自的函数里
  garage() { return garage(); }, cinema(v) { if (v==='comedy') return comedyBloor(); return v === 'concert' ? concertHall() : cinema(); }, arena(v) { if (v==='nathan') return nathanPhillipsSquare(); if (v==='celebration') return celebrationSquare(); if (v==='velodrome') return mattamyCentre(); if (v==='ballroom') return ballroomBowl(); if (v === 'cedarfarm') return cedarFarm(); return v === 'raptors' ? raptorsArena() : v === 'ballpark' ? ballpark() : v === 'pits' ? christiePits() : v && Object.hasOwn(OUTSKIRT_SCENES, v) ? OUTSKIRT_SCENES[v]() : arena(); }, metro() { return metro(); }, nightmkt() { return nightMarket(); },
  // 控制室（电厂、水厂）：一整面墙的大屏、两排操作台、机柜、流程图、安全帽架。灯暗，屏是亮的
  control(v) { if (v === 'water') return waterPlant(); if (v === 'datacenter') return dataCenter();
    const r = new Rm(12, 8.4), acc = v === 'water' ? '#29b6f6' : '#ffb300'; r.wall = '#2a3140'; r.floor = '#3b4354'; r.light = { amb: 0.9, point: 5, tint: '#bcd3ff' }; r.lamp = false;
    for (let row = 0; row < 2; row++) for (let col = 0; col < 4; col++) { const x = -3.3 + col * 2.2, y = 2.6 - row * 1.15, k = row * 4 + col;
      r.back('big screen', x, y, 2.1, 1.05, '#0f1722').back('Line chart', x - 0.1, y + 0.22, 1.6, 0.05, [acc, '#39e58c', '#ff5a36'][k % 3], { glow: true }, 0.09).back('Line chart', x + 0.2, y - 0.05, 1.2, 0.05, ['#39e58c', acc, '#b56bff'][k % 3], { glow: true }, 0.09).back('Bar chart', x - 0.6, y - 0.3, 0.5, 0.18, '#3fd0ff', { glow: true }, 0.09); }
    const desk = (): Part[] => [bx(0, 0, -0.15, 1.9, 0.74, 0.8, '#39414f'), bx(0, 0.74, -0.15, 2.0, 0.04, 0.86, '#22262f'), ...at(lift(monitor('#9fd8ff'), 0.78), -0.45, -0.4), ...at(lift(monitor('#c8f7d8'), 0.78), 0.45, -0.4), bx(0, 0.78, 0, 1.2, 0.02, 0.2, acc, { glow: true }), ...at(gchair('#3d6fb4'), 0, 0.62, P)];
    [-3.6, -1.2, 1.2, 3.6].forEach((x) => r.put('operator console', desk(), x, -1.3)); [-2.4, 0, 2.4].forEach((x) => r.put('operator console', desk(), x, 1.1));
    r.put('server rack', [0, 1, 2].flatMap((k) => [bx(-0.75 + k * 0.75, 0, 0, 0.7, 2.0, 0.6, '#1b2029'), ...[0, 1, 2, 3].map((i) => bx(-0.75 + k * 0.75, 0.4 + i * 0.4, 0.303, 0.4, 0.06, 0.008, i === (k + 1) % 4 ? '#ffb300' : '#39e58c', { glow: true }))]), r.L + 0.33, -2.7, P / 2);
    r.put('hard hat rack', [bx(0, 0, 0, 1.0, 1.0, 0.4, '#39414f'), ...['#fdd835', '#f4f4f1', '#e53935'].map((c, k) => sp(-0.3 + k * 0.3, 1.13, 0, 0.14, c))], 5.4, r.B + 0.22);
    r.right('process diagram', -1.0, 1.9, 2.6, 1.3, '#0f1722').right('Pipeline', -1.0, 2.15, 2.0, 0.06, acc, { glow: true }, 0.09).right('Pipeline', -0.6, 1.7, 1.4, 0.06, '#39e58c', { glow: true }, 0.09);
    r.put('Red phone', [bx(0, 0, 0, 0.4, 1.0, 0.3, '#39414f'), bx(0, 1.0, 0, 0.24, 0.1, 0.2, '#d32f2f')], 5.6, 0.2);
    r.who(0, 2.9, { staff: true }).sit(-1.2, -0.68, P, { staff: true }).sit(1.2, -0.68).sit(0, 1.72).who(-4.6, 2.6).who(4.6, 1.6).who(-5.0, -0.2);
    return r;
  },
  // 2026-11-27：安大略湖南桥的钓台（露天）。搭法在上面的 pierDeck 里
  pier(v) { if (v === 'niagara') return niagaraPromenade(); if (v === 'pinelake') return pineLake(); return v === 'lookout' ? lakeLookout() : v === 'dock' ? cruiseDock() : v === 'beach' ? beachShore() : pierDeck(); },
};

/** 别的屋子里的背景人：各自在干这个地方该干的事。位置和上面摆的家具是对着的（测试会查：坐着的旁边要有家具，站着的不能站进家具里） */
const EXTRA: Partial<Record<RoomKind, (r: Rm, v: string) => void>> = {
  lobby(r) { r.exs(-5.5, -0.4, P / 2).exs(5.5, 0.3, -P / 2).ex(4.25, -3.2, { ry: P }); },
  office(r) { r.exs(-3.6, -0.42).exs(-0.2, -0.42).exs(1.5, -0.42).exs(-1.9, 2.38).exs(-0.2, 2.38).exs(4.7, -2.25).exs(5.7, -3.75, 0); },
  bank(r) { r.exs(-3.76, 0.58).exs(-4.32, 0.58).exs(-2.08, 1.98).exs(-3.2, 1.98).ex(-1.4, -1.85, { ry: P }).ex(0.5, -1.85, { ry: P }).exs(4.0, -2.15).ex(5.45, -0.9, { ry: P / 2 }); },
  clinic(r, v) { const dx = v === 'hospital' ? 1.2 : 0; r.exs(-3.86 + dx, 0.38).exs(-4.42 + dx, 0.38).exs(-2.18 + dx, 1.78).exs(-3.3 + dx, 1.78).ex(-5.17 + dx, -2.05, { ry: P }).ex(-1.43 + dx, -2.05, { ry: P });
    if (v === 'hospital') r.exs(r.L + 0.52, -2.2, P / 2).exs(r.L + 0.52, 1.4, P / 2); },
  mall(r) { r.ex(-5.6, -3.4, { ry: P }).ex(-1.6, -3.5, { ry: P }).ex(-4.0, 2.7, { ry: P }).ex(-4.0, 3.5, { ry: P }).ex(3.2, 3.4).ex(6.3, 1.7).ex(-6.0, -0.6).exs(0.75, 2.7, 0).exs(2.05, 2.7, 0)
    .ex(-6.5, -3.6, { y: 3.4, on: true }).ex(5.9, -3.7, { y: 3.4, on: true }).ex(0.3, -3.9, { y: 3.4, on: true, ry: P }); },
  hotel(r) { r.exs(-5.35, 1.2, P / 2).exs(-5.35, 2.6, P / 2).exs(-2.45, 2.6, -P / 2).ex(-3.0, -1.85, { ry: P }).ex(-4.2, -1.9, { ry: P }).ex(5.2, -2.4, { ry: P / 2 }); },
  court(r) { for (const x of [-1.6, 0, 1.6]) r.exs(x, -3.85, 0, { y: 0.3 }); r.exs(-5.0, 0.1, P / 2).exs(5.0, -0.9, -P / 2).exs(5.0, 0.1, -P / 2).exs(-2.4, 2.3).exs(-3.0, 3.5).exs(3.4, 2.3).exs(2.6, 2.3).exs(3.8, 3.5); },
  eatery(r, v) {
    if (v === 'tearoom') r.exs(-3.6, -1.28, 0).exs(-2.62, -0.3, -P / 2).exs(-0.6, 1.28).exs(0.38, 0.3, -P / 2).exs(-3.2, 3.38).exs(-2.22, 2.4, -P / 2);
    else r.exs(-4.1, -1.02, 0).exs(-4.1, 0.22).exs(-0.9, 0.22).exs(-0.9, -1.02, 0).exs(-3.5, 2.62).exs(-4.1, 1.38, 0).exs(-1.5, 1.38, 0);
    r.exs(3.2, 1.98, 0).ex(-1.6, -1.75, { ry: P }).ex(-2.8, -1.75, { ry: P });
  },
  cafe(r) { r.ex(-1.6, 0.4, { ry: P }).exs(3.3, -0.1, -P / 2).exs(1.9, 2.3, P / 2).exs(3.3, 2.3, -P / 2).exs(r.L + 0.9, 0.4, -P / 2, { y: 0.3 }).exs(r.L + 0.9, 2.0, -P / 2, { y: 0.3 }); },
  shop(r) { r.ex(-3.0, -2.5, { ry: P }).ex(0.6, -2.4, { ry: P }).ex(2.9, -0.6, { ry: P / 2 }); },
  market(r, v) { if (v === 'veg') return; r.ex(-5.3, -3.42).ex(1.3, -3.42).ex(3.5, -3.42).ex(-0.9, -1.9, { ry: P }).ex(3.5, -1.9, { ry: P }).ex(-2.0, 3.0).ex(2.0, 3.0).ex(-0.9, 1.0, { on: true }).ex(1.3, 1.0, { on: true }); },
  library(r, v) { if (v === 'store') r.ex(-1.6, 1.0, { ry: P }).ex(-3.2, -0.1, { ry: P / 2 }); else r.exs(-1.0, 0.62).exs(-2.2, -0.82, 0); r.exs(-2.2, 3.12).exs(-1.0, 1.68, 0).ex(-4.6, -3.0, { ry: P }).ex(2.4, -3.1, { ry: P }); },
  class(r) { const xs = [-4.4, -2.8, -1.2, 0.4], rows = [-0.9, 0.7, 2.3]; for (const [k, i] of [[1, 0], [2, 0], [0, 1], [1, 1], [3, 1], [0, 2], [2, 2]]) r.exs(xs[k], rows[i] + 0.42); },
  factory(r, v) { if (v === 'car') r.ex(-3.9, 0.6, { ry: P }).ex(1.6, 0.6, { ry: P }).ex(4.4, -0.9, { ry: -P / 2 }); else r.exs(-3.3, 0.3).exs(3.3, 0.3).ex(-4.9, -2.3, { ry: P }).ex(-1.1, -2.3, { ry: P }).ex(2.6, -2.3, { ry: P }); },
  salon(r) { r.exs(0.6, -2.3).ex(-3.4, -1.5, { ry: P }).ex(0.6, -1.5, { ry: P }).exs(r.L + 0.5, 2.2, P / 2).exs(r.L + 0.5, 1.0, P / 2); },
  ktv(r) { r.exs(-1.4, 3.2).exs(0, 3.2).exs(1.4, 3.2).exs(r.R - 0.5, 1.2, -P / 2).exs(r.R - 0.5, -0.8, -P / 2).exs(r.L + 0.5, -0.6, P / 2); },
  bar(r) { r.exs(-4.3, -1.72, P, { y: 0.3 }).exs(-1.9, -1.72, P, { y: 0.3 }).exs(-2.95, 1.4, -P / 2, { y: 0.3 }).exs(-1.25, 2.4, P / 2, { y: 0.3 }).exs(0.05, 2.4, -P / 2, { y: 0.3 }).exs(1.95, 1.2, P / 2, { y: 0.3 }).exs(3.25, 1.2, -P / 2, { y: 0.3 })
    .ex(2.4, -0.9, { ry: P, a: 'Clapping' }).ex(4.0, -0.9, { ry: P, a: 'Clapping' }); },
  depot(r) { r.ex(3.3, -0.8, { ry: P }).ex(4.9, 1.1, { ry: P }).ex(-4.1, -2.6, { ry: P }); },
  hall(r, v) {
    if (v === 'border') r.ex(-3.6, 0.25, { ry: P }).ex(-0.4, 0.25, { ry: P }).ex(-4.6, 2.4, { ry: P }).ex(-2.2, 2.4, { ry: P }).ex(-1.0, 2.4, { ry: P }).ex(4.6, 0.0, { ry: P });
    else if (v === 'station' || v === 'airport') r.exs(-2.2, -0.42).exs(-5.0, -0.42).exs(1.04, -0.42).exs(-0.64, -0.42).exs(-3.88, 0.98).exs(1.6, 0.98).exs(-1.2, 0.98);
    else if (v === 'jobs') r.ex(4.4, -0.6, { ry: P }).ex(-3.1, 2.0, { ry: P }).ex(-3.7, -0.6, { ry: P }).ex(0.7, -0.55, { ry: P });
    else r.exs(-2.48, -0.52).exs(-3.6, -0.52).exs(-1.92, 0.88).exs(-0.8, 0.88).exs(-2.48, 2.28).exs(-3.04, 2.28).ex(-3.52, -2.25, { ry: P }).ex(-1.6, -2.25, { ry: P }).ex(6.2, 0.0, { ry: P / 2 });
  },
  studio(r, v) { if (v === 'design') r.exs(-1.7, -0.52).exs(-3.4, 2.08); else if (v === 'pottery') r.exs(-1.0, 0.9); else r.ex(-1.1, -1.2, { ry: P }).ex(1.5, -0.7, { ry: P }).ex(-2.4, 2.0, { ry: P }); },
  workshop(r) { r.exs(-0.3, 1.35).ex(-2.7, 0.5, { ry: -P / 2 }); },
  showroom(r, v) { if (v === 'ebike') r.ex(1.6, -1.0).ex(3.9, -2.0, { ry: P }); else if (v === 'furniture') r.ex(-1.9, -2.8, { ry: P }).ex(4.8, -1.2, { ry: P }); else r.ex(-4.4, 1.9, { ry: P }).ex(4.4, 1.9, { ry: P }).exs(-4.0, 3.2, -P / 2).exs(4.0, 3.75); },
  pet(r) { r.ex(-3.4, -2.5, { ry: P }).ex(-0.4, -2.7, { ry: P }); },
  temple(r) { r.ex(0, 1.75, { ry: P }); },
  museum(r, v) { if (v === 'expo') r.ex(1.8, -2.4, { ry: P / 2 }).ex(-1.75, 2.2, { ry: -P / 2 }).ex(1.0, 0.2); else if (v === 'old') r.ex(1.2, 1.0).ex(-2.6, -1.2, { ry: P / 2 }); else r.ex(0.7, -2.5, { ry: P }).ex(2.4, -3.0, { ry: P }).ex(3.8, 0.6, { ry: P }).exs(-0.5, 2.9, 0); },
  control(r) { r.exs(-3.6, -0.68).exs(3.6, -0.68).exs(-2.4, 1.72).exs(2.4, 1.72); },
};

const CACHE = new Map<string, RoomPlan>();
/** 这间屋子里摆什么。seed：同一种屋子换几种配色（同一栋楼每次进去都一样） */
export function roomPlan(ref: RoomRef, seed = 0): RoomPlan {
  const v = ref.v || '', s = Math.abs(Math.floor(seed)) % 12, key = `${ref.kind}:${v}:${s}`; const seasonKey = v === 'celebration' ? key + (rinkSeason() ? ':ice' : ':jets') : key; const hit = CACHE.get(seasonKey); if (hit) return hit;
  const pk: Pick = (list, salt) => list[(s * 7 + salt * 5) % list.length];
  const r = BUILD[ref.kind](v, pk); if (!r.own) EXTRA[ref.kind]?.(r, v);
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  /* no place ends at its walls (2026-11-28): unless the room brought its own surroundings, it stands on a pad in the middle of the city (rooms/around.ts) */
  if (!r.beyond.length) { let sd = 0; for (const ch of ref.kind + v) sd = (sd * 31 + ch.charCodeAt(0)) % 997; r.beyond = cityAround(r.side, r.side, { water: ref.kind === 'pier', apron: ref.kind === 'hall' && ['gate', 'airport', 'security', 'arrivals'].includes(v), seed: sd, kind: ref.kind }); r.fog = AROUND_FOG; }
  const plan: RoomPlan = { kind: ref.kind, v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls, ...(r.beyond.length ? { beyond: { parts: r.beyond, fog: r.fog } } : {}) };
  CACHE.set(seasonKey, plan); return plan;
}

// ── 给测试和画图用的几何算术 ──
/** 一个几何体转过以后，八个角落在哪（世界坐标） */
export function corners(p: Part): V3[] {
  const [hx, hy, hz] = p.g === 'box' ? [p.s[0] / 2, p.s[1] / 2, p.s[2] / 2] : p.g === 'cyl' ? [p.s[0], p.s[1] / 2, p.s[2]] : p.s;
  const a = p.rx || 0, b = p.ry || 0, c = p.rz || 0, out: V3[] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    let x = sx * hx, y = sy * hy, z = sz * hz;
    [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
    [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
    [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
    out.push([p.p[0] + x, p.p[1] + y, p.p[2] + z]);
  }
  return out;
}
/** 一个几何体的外包盒：[x0, y0, z0, x1, y1, z1] */
export function boxOf(p: Part): [number, number, number, number, number, number] {
  const cs = corners(p); return [Math.min(...cs.map((c) => c[0])), Math.min(...cs.map((c) => c[1])), Math.min(...cs.map((c) => c[2])), Math.max(...cs.map((c) => c[0])), Math.max(...cs.map((c) => c[1])), Math.max(...cs.map((c) => c[2]))];
}
/** 一件家具占的地：[x0, z0, x1, z1] */
export function footOf(it: Item): [number, number, number, number] {
  const bs = it.parts.map(boxOf); return [Math.min(...bs.map((b) => b[0])), Math.min(...bs.map((b) => b[2])), Math.max(...bs.map((b) => b[3])), Math.max(...bs.map((b) => b[5]))];
}
