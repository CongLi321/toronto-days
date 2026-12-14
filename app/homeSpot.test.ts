// 家里看得见的三样（homeSpot.ts）：门口的车停在哪、牌子上的原话；西墙海报的原话；大地图上那块牌子的原话。
// 最要紧的一条是主人的规矩「东西不许互相穿过去」：车位照着屋子真画出来的尺寸验，所以这份测试先去读 Room.tsx、RideScene.tsx 的原文，
// 把下面用到的每个尺寸和原文对上——那边谁改了尺寸，这里第一条就红，提醒重新算车位。
// 运行：npx tsx --test app/homeSpot.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CARS, EXT_MAX, HOMES, POTS, ROOMS, roomSize } from './data';
import { BUYABLE } from './homeGoal';
import { CAR_COLOR } from './showOff';
import { CAR_BACK, CAR_FRONT, CAR_SIDE, CAR_TOP, PAD_EDGE, PLATE_Y, POSTER_OWN_BG, POSTER_OWN_TOP, POSTER_RENT, YARD_R, YARD_Y, carCorners, carFoot, carPlate, carSpot, homeSign, isCar, posterName, posterOf } from './homeSpot';

const src = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8');
const ROOM = src('Room.tsx'), RIDE = src('RideScene.tsx'), CAR = src('HomeCar.tsx'), MAP = src('MyPlaces.tsx'), NIGHT = src('night.ts');
const has = (text: string, piece: string, what: string) => assert.ok(text.includes(piece), `${what}：原文里找不到「${piece}」。那边的尺寸或写法变了，车位和这份测试要跟着重算`);
const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-9, `${what}:${a} ≠ ${b}`);

// ── 屋子里真画出来的东西（数字和 Room.tsx 的原文一一对上，见第一条测试） ──
/** 屋外那片地：圆的半径和高度 */
const YARD = { r: 30, y: -0.32 };
/** 地台：比屋子宽出、深出多少（各分到两边） */
const PAD = { more: 0.6, h: 0.3, y: -0.16 };
/** 阳台菜园：中心在屋子东墙外多远、底板多宽、栏杆离中心多远、栏杆多粗 */
const GARDEN = { off: 0.95, slab: 1.7, rail: 0.8, railW: 0.07 };
/** 镜头：盯着哪个高度、最近多近、最多压到多低（从正上方算起的角度） */
const CAM = { targetY: 1.4, minDist: 12, maxPolar: 1.3 };
/** 西墙上的门和海报：离墙面多远、中心多高、多宽、多高 */
const DOOR = { off: 0.04, y: 2.1, w: 1.9, h: 4.2 }, POSTER = { off: 0.05, y: 3.4, w: 1.5, h: 1.9 };
/** 墙多高；踢脚线多高；空调（北墙上）的中心高度、宽、高 */
const WALL_H = 6, SKIRT_H = 0.5, AC = { y: 4.9, w: 2.2, h: 0.75 };
// ── 方块车真画出来的东西（数字和 RideScene.tsx 的原文一一对上） ──
const BODY = { w: 1.8, h: 0.62, len: 4.1, y: 0.55 }, ROOF = { w: 1.62, h: 0.5, len: 2.1, y: 1.08, z: 0.15 };
const LAMP = { z: 2.06, d: 0.05 }, WHEEL = { x: 0.92, z: 1.35, r: 0.3, w: 0.22 };

/** 七种住处 × 扩建 0–2 次，一共 21 种屋子 */
const SIZES = Object.keys(ROOMS).flatMap((home) => Array.from({ length: EXT_MAX + 1 }, (_, ext) => ({ home, ext, ...roomSize(home, ext) })));
const each = (f: (s: { home: string; ext: number; w: number; d: number; view?: boolean }, tag: string) => void) => SIZES.forEach((s) => f(s, `${s.home} 扩建 ${s.ext} 次（${s.w} × ${s.d})`));

test('这份测试靠的尺寸，和 Room.tsx、RideScene.tsx 里真画出来的是同一套', () => {
  assert.equal(SIZES.length, 21); assert.deepEqual(Object.keys(ROOMS).sort(), Object.keys(HOMES).sort(), '每种住处都有屋子的大小');
  /* 2026-11-28: the patch of grass round the home is the paved pad of rooms/around.ts now, drawn 1.8 times bigger; its top (0.03 below the group's origin, times the scale)
     is at the same height the yard was, so the car still stands on it. The pad reaches RW / 2 + 10.8 from the middle: further out than the car's spot (d / 2 + 3.2) */
  has(ROOM, 'const HOME_K = 1.8;', '家比别的屋子画大多少'); has(ROOM, `<group position={[0, ${(YARD.y + 0.03 * 1.8).toFixed(3)}, 0]} scale={HOME_K}><RoomBeyond plan={around} /></group>`, '屋外那片地');
  has(ROOM, `<mesh position={[0, ${PAD.y}, 0]}><boxGeometry args={[RW + ${PAD.more}, ${PAD.h}, RD + ${PAD.more}]} />`, '地台');
  has(ROOM, `<Garden x={RW / 2 + ${GARDEN.off}} />`, '阳台菜园的位置'); has(ROOM, 'const len = POTS * 1.3 + 0.6;', '阳台菜园的长度');
  has(ROOM, `<boxGeometry args={[${GARDEN.slab}, 0.12, len]} />`, '阳台的底板'); has(ROOM, `<mesh position={[${GARDEN.rail}, 1.05, 0]}><boxGeometry args={[${GARDEN.railW}, ${GARDEN.railW}, len]} />`, '阳台的栏杆');
  has(ROOM, `<OrbitControls makeDefault target={[0, ${CAM.targetY}, 0]} enablePan={false} minDistance={HOME_NEAR}`, '镜头盯的地方和最近的距离'); has(ROOM, `maxPolarAngle={${CAM.maxPolar}}`, '镜头最多压多低');
  has(ROOM, 'const fit = (x: number, z: number, pad = 0.6)', '屋里的东西离墙至少多远'); has(ROOM, 'fit(3.5, 2.5)', '自己站的地方'); has(ROOM, 'fit(-1.5, 1.5)', '房主站的地方');
  has(ROOM, `<mesh position={[-RW / 2 + ${DOOR.off}, ${DOOR.y}, Math.min(2.8, RD / 2 - 1.2)]} rotation={[0, PI / 2, 0]}><planeGeometry args={[${DOOR.w}, ${DOOR.h}]} />`, '西墙的门');
  has(ROOM, `<mesh position={[-RW / 2 + ${POSTER.off}, ${POSTER.y}, Math.max(-1.6, -RD / 2 + 1.1)]} rotation={[0, PI / 2, 0]}><planeGeometry args={[${POSTER.w}, ${POSTER.h}]} /><meshBasicMaterial map={poster} /></mesh>`, '西墙的海报');
  has(ROOM, `const WALL = ${WALL_H};`, '墙高'); has(ROOM, `<mesh position={[-RW / 2 + 0.03, 0.25, 0]}><boxGeometry args={[0.06, ${SKIRT_H}, RD]} />`, '西墙的踢脚线');
  has(ROOM, `<mesh position={[Math.max(-RW / 2 + 1.4, room.view ? -RW / 2 + 1.6 : -3.4), ${AC.y}, -RD / 2 + 0.35]}><boxGeometry args={[${AC.w}, ${AC.h}, 0.6]} />`, '空调');
  has(RIDE, 'export function BoxCar({ color, big = 1, head }: { color: string; big?: number; head?: THREE.Material }) {', '方块车要能被别的文件引');
  /* head (the night headlights of the ride's traffic, 2026-11-27) is optional and HomeCar.tsx does not pass it: the parked car's footprint is unchanged */
  assert.ok(!CAR.includes('head='), 'the parked car has no headlight beam');
  has(RIDE, `<mesh position={[0, ${BODY.y}, 0]}><boxGeometry args={[${BODY.w}, ${BODY.h}, ${BODY.len}]} />`, 'car body');
  has(RIDE, `<mesh position={[0, ${ROOF.y}, ${ROOF.z}]}><boxGeometry args={[${ROOF.w}, ${ROOF.h}, ${ROOF.len}]} />`, '车顶');
  has(RIDE, `position={[x, 0.62, ${LAMP.z}]}><boxGeometry args={[0.36, 0.14, ${LAMP.d}]} />`, '尾灯');
  has(RIDE, `{[[-${WHEEL.x}, ${WHEEL.z}], [${WHEEL.x}, ${WHEEL.z}], [-${WHEEL.x}, -${WHEEL.z}], [${WHEEL.x}, -${WHEEL.z}]].map(([x, z], i) => <mesh key={i} position={[x, ${WHEEL.r}, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[${WHEEL.r}, ${WHEEL.r}, ${WHEEL.w}, 12]} />`, '四个轮子');
  /* homeSpot.ts 里抄的那几个数，就是从上面这些算出来的 */
  assert.equal(YARD_R, YARD.r); assert.equal(YARD_Y, YARD.y); near(PAD_EDGE, PAD.more / 2, '地台每边多出来的一圈');
  near(CAR_FRONT, BODY.len / 2, '车头'); near(CAR_BACK, LAMP.z + LAMP.d / 2, '车尾（算上尾灯）'); near(CAR_SIDE, WHEEL.x + WHEEL.w / 2, '两侧（算上轮子）'); near(CAR_TOP, ROOF.y + ROOF.h / 2, '车顶');
  assert.ok(CAR_BACK >= BODY.len / 2 && CAR_BACK >= ROOF.z + ROOF.len / 2 && CAR_BACK >= WHEEL.z + WHEEL.r && CAR_SIDE >= BODY.w / 2 && CAR_SIDE >= ROOF.w / 2, '占地要把车身、车顶、轮子、尾灯全包进去');
  /* 轮子的原文里中心高度和半径是同一个数（上面那一句对过），所以轮子最低点正好在车自己的 y = 0 */
  near(PAD.y + PAD.h / 2, -0.01, '地台的顶面'); near(PAD.y - PAD.h / 2, -0.31, '地台的底面'); assert.ok(YARD.y < PAD.y - PAD.h / 2, '屋外的地比地台的底面还低一点，两个面不重在一起');
});

test('carSpot：屋子南边偏西，车身东西向，轮子落在屋外那片地上', () => {
  const b = carSpot(12, 10); /* 帕克代尔单间（12 × 10） */
  assert.deepEqual(Object.keys(b), ['x', 'y', 'z', 'ry']); near(b.x, -3.4, '帕克代尔 x'); near(b.z, 8.2, '帕克代尔 z'); assert.equal(b.y, -0.32); assert.equal(b.ry, Math.PI / 2);
  each(({ w, d }, tag) => {
    const s = carSpot(w, d);
    near(s.x, -w / 2 + 2.6, tag + ' x'); near(s.z, d / 2 + 3.2, tag + ' z'); assert.equal(s.y, YARD.y, tag + '：车自己的 y = 0 是轮子的最低点，放在地面的高度上才不陷不飘');
    assert.ok(s.x < 0 && s.z > d / 2, tag + '：在屋子的南边、偏西');
  });
});

test('carFoot 就是那辆方块车转过以后占的地方：车头朝西、尾灯朝东', () => {
  each(({ w, d }, tag) => {
    const s = carSpot(w, d), f = carFoot(w, d), cos = Math.cos(s.ry), sin = Math.sin(s.ry);
    /* 车自己的四个角：左右各 CAR_SIDE，车头在 −z，车尾（尾灯）在 +z。绕竖轴转 ry：x' = x·cos + z·sin，z' = −x·sin + z·cos */
    const pts = [[-CAR_SIDE, -CAR_FRONT], [CAR_SIDE, -CAR_FRONT], [-CAR_SIDE, CAR_BACK], [CAR_SIDE, CAR_BACK]].map(([x, z]) => [s.x + x * cos + z * sin, s.z - x * sin + z * cos]);
    near(Math.min(...pts.map((p) => p[0])), f.x0, tag + ' 西头'); near(Math.max(...pts.map((p) => p[0])), f.x1, tag + ' 东头');
    near(Math.min(...pts.map((p) => p[1])), f.z0, tag + ' 靠屋子那一侧'); near(Math.max(...pts.map((p) => p[1])), f.z1, tag + ' 靠外那一侧');
    near(s.x + LAMP.z * sin, s.x + LAMP.z, tag + '：尾灯在东头（镜头只在屋子东南边转，看得到尾灯）');
    assert.deepEqual(carCorners(w, d), [[f.x0, f.z0], [f.x1, f.z0], [f.x0, f.z1], [f.x1, f.z1]]);
    near(f.x1 - f.x0, CAR_FRONT + CAR_BACK, tag + ' 车长'); near(f.z1 - f.z0, CAR_SIDE * 2, tag + ' 车宽');
  });
});

test('七种住处 × 扩建 0–2 次：四个角都在地台外面至少半米、在屋外那片地以内，东头不过屋子的东墙', () => {
  each(({ w, d }, tag) => {
    const padX = w / 2 + PAD_EDGE, padZ = d / 2 + PAD_EDGE, f = carFoot(w, d);
    for (const [x, z] of carCorners(w, d)) {
      const dx = Math.max(0, Math.abs(x) - padX), dz = Math.max(0, Math.abs(z) - padZ), out = Math.hypot(dx, dz);
      assert.ok(out >= 0.5, `${tag}：角 (${x}, ${z}) 离地台只有 ${out.toFixed(2)} 米`);
      assert.ok(Math.hypot(x, z) <= YARD_R - 1, `${tag}：角 (${x}, ${z}) 快出屋外那片地了（离圆心 ${Math.hypot(x, z).toFixed(1)} 米）`);
    }
    assert.ok(f.z0 - padZ >= 0.5, tag + '：整辆车在地台南沿以外，不是只有四个角在外面');
    assert.ok(f.x1 <= w / 2, `${tag}：东头 ${f.x1} 过了东墙 ${w / 2}，要让开东边的阳台菜园`);
    assert.ok(f.x0 >= -padX, `${tag}：车头 ${f.x0} 伸到西墙外皮 ${-padX} 的西边去了`);
  });
});

test('不穿模：车不碰阳台菜园、屋里站的人和宠物；镜头压到最低也在车和牌子的上面', () => {
  const len = POTS * 1.3 + 0.6;
  /* 镜头离它盯的那一点最近 12 米、最多压到 1.3 弧度，所以镜头最低也有这么高 */
  const camLow = CAM.targetY + CAM.minDist * Math.cos(CAM.maxPolar);
  each(({ w, d }, tag) => {
    const f = carFoot(w, d), s = carSpot(w, d);
    const g = { x0: w / 2 + GARDEN.off - GARDEN.slab / 2, x1: w / 2 + GARDEN.off + GARDEN.rail + GARDEN.railW / 2, z0: -len / 2, z1: len / 2 };
    assert.ok(g.x0 > w / 2 && (f.x1 < g.x0 || f.z0 > g.z1), `${tag}：车和阳台菜园叠在一起了`);
    assert.ok(g.x0 - f.x1 >= 3, `${tag}：车离阳台菜园不到三米（${(g.x0 - f.x1).toFixed(2)})`);
    /* 屋里的人、宠物、家具都被 fit() 留在屋里（离墙线至少 0.5 米），车整个在墙线以南两米开外 */
    assert.ok(f.z0 - d / 2 >= 2, `${tag}：车离屋子的南沿只有 ${(f.z0 - d / 2).toFixed(2)} 米`);
    assert.ok(s.y + CAR_TOP < camLow - 3 && s.y + PLATE_Y < camLow - 3, `${tag}：镜头最低 ${camLow.toFixed(2)} 米，车顶 ${(s.y + CAR_TOP).toFixed(2)} 米，镜头不会钻进车里`);
    assert.ok(s.y + CAR_TOP < WALL_H, tag + '：车比墙矮');
  });
  near(PLATE_Y, CAR_TOP + 0.3, '牌子比车顶高出三十公分');
});

test('HomeCar.tsx 照 carSpot 摆车：一倍大小的方块车，省电模式的两块在车的占地以内', () => {
  has(CAR, 'if (!isCar(car)) return null;', '不认识的车不画'); has(CAR, 'const s = carSpot(w, d)', '车位从 carSpot 来');
  has(CAR, '<group position={[s.x, s.y, s.z]}>', '车的位置'); has(CAR, '<group rotation={[0, s.ry, 0]}>{isLite() ? <LiteCar color={color} /> : <BoxCar color={color} />}</group>', '车的朝向；不传 big，就是一倍大小');
  has(CAR, "<Label position={[0, PLATE_Y, 0]} kind={owner ? 'tag' : 'mine'} px={22} text={carPlate(car, owner)} />", 'plate label');
  /* 省电模式的车身：宽、长和原来一样，往下多画到离地 0.12；车顶和原来一样 */
  const LITE = { w: 1.8, h: 0.74, len: 4.1, y: 0.49 };
  has(CAR, `<mesh position={[0, ${LITE.y}, 0]}><boxGeometry args={[${LITE.w}, ${LITE.h}, ${LITE.len}]} />`, '省电模式的车身'); has(CAR, `<mesh position={[0, ${ROOF.y}, ${ROOF.z}]}><boxGeometry args={[${ROOF.w}, ${ROOF.h}, ${ROOF.len}]} />`, '省电模式的车顶');
  assert.ok(LITE.w / 2 <= CAR_SIDE && LITE.len / 2 <= CAR_FRONT && LITE.len / 2 <= CAR_BACK, '省电模式的车身不比原来的车占地大');
  near(LITE.y + LITE.h / 2, BODY.y + BODY.h / 2, '省电模式的车身顶面和原来一样高'); assert.ok(LITE.y - LITE.h / 2 > 0.05 && LITE.y - LITE.h / 2 < 0.2, '省电模式的车身离地留一点缝：不陷进地里，也不飘');
  assert.equal((CAR.match(/<mesh /g) || []).length, 2, '省电模式只画车身和车顶两块');
});

test('Room.tsx 接上了：订了场地不画车；自己家读自己的车，串门读房主的', () => {
  has(ROOM, "{!venue && <HomeCar w={RW} d={RD} car={visit ? visit.car : myCar} owner={visit ? visit.name || 'TA' : undefined} />}", '门口的车');
  has(ROOM, 'const posterDef = posterOf(visit ? !!visit.own : owned, visit ? visit.home : myHome);', '海报看是不是自己的房');
  has(ROOM, "const poster = useMemo(() => textTex(posterDef.bg, posterDef.text, '#fff7e6', 256, 320), [posterDef.bg, posterDef.text]);", '海报的贴图');
  has(ROOM, 'const owned = useGame((s) => s.owns.includes(s.home)), myCar = useGame((s) => s.car);', '自己家：名下有没有这一套、开的什么车');
});

test('牌子上的原话：自己家「我的车 · 车名」，好友家「名字的车 · 车名」；不认识的车没有牌子', () => {
  assert.deepEqual(Object.keys(CARS), ['mini', 'suv', 'audi', 'bmw', 'lux', 'ev', 'minivan', 'pickup']);
  for (const id of Object.keys(CARS)) {
    assert.ok(isCar(id)); assert.match(CAR_COLOR[id], /^#[0-9a-f]{6}$/, id + ' 有自己的颜色');
    assert.equal(carPlate(id), `My car · ${CARS[id].name}`); assert.equal(carPlate(id, 'Ah Ming'), `Ah Ming's car · ${CARS[id].name}`);
  }
  assert.equal(carPlate('mini', ''), `My car · ${CARS.mini.name}`); assert.equal(carPlate('bmw', '  Fang '), `Fang's car · ${CARS.bmw.name}`);
  for (const bad of ['', 'tank', 'constructor', '__proto__', 'toString', 'MINI', null, undefined, 7, {}, ['mini']]) { assert.equal(isCar(bad), false, String(bad)); assert.equal(carPlate(bad, 'Ah Ming'), '', String(bad)); }
});

test('海报的原话：租的还是橙底「来了就是 / 多伦多人」；自己买下的是红底「自己的房」加房名', () => {
  assert.deepEqual(POSTER_RENT, { bg: '#ff8a3d', text: 'You\'re a\nTorontonian now' }); assert.equal(POSTER_OWN_BG, '#c62828'); assert.equal(POSTER_OWN_TOP, 'My own place');
  assert.deepEqual(BUYABLE, ['qinghu', 'baishizhou', 'shangsha', 'keji', 'bay']);
  assert.deepEqual(BUYABLE.map((id) => posterOf(true, id)), [
    { bg: '#c62828', text: 'My own place\nSheppard\nBasement Room' }, { bg: '#c62828', text: 'My own place\nParkdale\nRoom' }, { bg: '#c62828', text: 'My own place\nSpadina\nOne-Bedroom' },
    { bg: '#c62828', text: 'My own place\nLiberty Village\nShared Condo Room' }, { bg: '#c62828', text: 'My own place\nLakefront\nOne-Bedroom' },
  ]);
  for (const id of Object.keys(HOMES)) {
    assert.deepEqual(posterOf(false, id), POSTER_RENT, id + '：租的');
    assert.equal(posterName(id).split('\n').join(' '), HOMES[id].name, id + '：分了行（在空格处断开），字一个不多一个不少'); assert.ok(posterName(id).split('\n').every((l) => l === l.trim() && l), id + '：每一行头尾不带空格');
  }
  assert.equal(posterName('bunk'), 'Finch Bunk Bed', '对不上所在那一片的名字不断开');
  /* 串门时住处的编号是别人发来的：不认识的编号（net.ts 兜底成 'village'）不敢写「自己的房」 */
  for (const bad of ['village', '', 'constructor', '__proto__', 'toString']) { assert.equal(posterName(bad), ''); assert.deepEqual(posterOf(true, bad), POSTER_RENT, bad); }
});

test('海报上的字够大、不出边；海报在西墙上不压着门、踢脚线、空调，也不出墙', () => {
  has(NIGHT, 'const ems = Math.max(0.01, ...lines.map((l) => g.measureText(l).width / 100)), size = Math.min(h / (lines.length + 0.6), (w / ems) * 0.9);', '贴图上字号的算法（量真的字宽：最宽的一行占九成宽）');
  has(NIGHT, 'lines.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.12));', '贴图上行距的算法');
  const W = 256, H = 320, EM = 0.62; /* EM：粗体英文字母平均约 0.62 个字高宽（Node 里没有画布，量不了，按这个估；真画的时候 night.ts 用 measureText 量） */
  for (const p of [POSTER_RENT, ...BUYABLE.map((id) => posterOf(true, id))]) {
    const lines = p.text.split('\n'), longest = Math.max(...lines.map((l) => l.length)), size = Math.min(H / (lines.length + 0.6), (W / (longest * EM)) * 0.9);
    assert.ok(lines.length <= 3 && longest <= 17, `"${p.text}」最多三行、最长的一行不超过 17 个字母`); assert.ok(size >= 21, `"${p.text}」字号 ${size.toFixed(1)}，太小了`);
    assert.ok(longest * EM * size <= W * 0.9 + 1e-9 && (lines.length - 1) * size * 1.12 + size <= H, `"${p.text}」出了海报的边`);
  }
  each(({ w, d, view }, tag) => {
    const pz = Math.max(-1.6, -d / 2 + 1.1), dz = Math.min(2.8, d / 2 - 1.2);
    assert.ok((dz - DOOR.w / 2) - (pz + POSTER.w / 2) >= 0.5, `${tag}：海报和门之间不到半米`);
    assert.ok(pz - POSTER.w / 2 >= -d / 2 + 0.3 && POSTER.y + POSTER.h / 2 < WALL_H && POSTER.y - POSTER.h / 2 > SKIRT_H, tag + '：海报在墙面以内，不压踢脚线');
    assert.ok(POSTER.off > 0 && POSTER.off < 0.1 && POSTER.off !== DOOR.off, tag + '：海报贴着墙面、在墙的里侧，和门不在同一个面上');
    /* 空调挂在北墙上、离西墙有一段：它最西边那一面比海报所在的面更靠屋里，而且整个在海报的上面 */
    const acX = Math.max(-w / 2 + 1.4, view ? -w / 2 + 1.6 : -3.4);
    assert.ok(acX - AC.w / 2 > -w / 2 + POSTER.off && AC.y - AC.h / 2 > POSTER.y + POSTER.h / 2, tag + '：空调碰到海报了');
  });
});

test('大地图上那块牌子：住的是自己买下的房写「我的家」，租的还是「我的出租屋」', () => {
  assert.equal(homeSign('baishizhou', []), '🏠 My Place · Parkdale Room');
  assert.equal(homeSign('qinghu', ['qinghu']), '🏠 My Home · Sheppard Basement Room');
  assert.equal(homeSign('bay', ['qinghu', 'bay']), '🏠 My Home · Lakefront One-Bedroom');
  assert.equal(homeSign('keji', ['qinghu']), '🏠 My Place · Liberty Village Shared Condo Room', '名下有别的房，可现在住的这套是租的');
  assert.equal(homeSign('gongzu', []), '🏠 My Place · Community Housing Unit (TCHC)');
  assert.equal(homeSign('nowhere', ['nowhere']), '🏠 My Place · ', '不认识的住处：和原来一样只剩前半句');
  for (const id of Object.keys(HOMES)) { assert.equal(homeSign(id, []), `🏠 My Place · ${HOMES[id].name}`); assert.equal(homeSign(id, [id]), `🏠 My Home · ${HOMES[id].name}`); }
  has(MAP, 'text={homeSign(home, owns)} onClick={() => tapHome()} />', '地图上的牌子'); has(MAP, 'owns = useGame((s) => s.owns)', '买下来的那一刻牌子要跟着变');
});
