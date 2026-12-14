// 家里的默认镜头（homeCam.ts）：屋子、西墙海报、门口的车连牌子，都要落在没被顶栏、需求条、底栏、操作面板挡住的那一块里。
// 镜头这件事今晚没人在浏览器里看过，所以这里照 Room.tsx 的摆法真建一个 three 的相机去投影，一个像素一个像素地量；
// 第一条先读 Room.tsx 的原文，把 homeCam.ts 抄的墙高、海报、镜头的限位对上——那边谁改了，这里第一条就红。
// 运行：npx tsx --test app/homeCam.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { ROOMS, roomSize } from './data';
import { CAR_BACK, CAR_FRONT, CAR_SIDE, CAR_TOP, PAD_EDGE, PLATE_Y, YARD_Y, carSpot } from './homeSpot';
import { HOME_DIR, HOME_FAR, HOME_FOV, HOME_NEAR, HOME_TARGET, homeCam, homePad, homePoints, type HomePad, type Rect } from './homeCam';

const ROOM = readFileSync(join(import.meta.dirname, 'Room.tsx'), 'utf8');
const has = (piece: string, what: string) => assert.ok(ROOM.includes(piece), `${what}：Room.tsx 里找不到「${piece}」。那边改了，homeCam.ts 和这份测试要跟着改`);
const num = (re: RegExp, what: string) => { const m = ROOM.match(re); assert.ok(m, `${what}：Room.tsx 里认不出来`); return m.slice(1).map(Number); };
/** Room.tsx 里真画出来的墙高和海报（第一条测试从原文读出来） */
const [WALL] = num(/const WALL = (\d+(?:\.\d+)?);/, '墙高');
const [P_OFF, P_Y, P_Z, P_BACK, P_W, P_H] = num(/<mesh position=\{\[-RW \/ 2 \+ ([\d.]+), ([\d.]+), Math\.max\((-[\d.]+), -RD \/ 2 \+ ([\d.]+)\)\]\} rotation=\{\[0, PI \/ 2, 0\]\}><planeGeometry args=\{\[([\d.]+), ([\d.]+)\]\} \/><meshBasicMaterial map=\{poster\} \/>/, '西墙的海报');
const near = (a: number, b: number, what: string, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${what}:${a} ≠ ${b}`);

/** 七种住处 × 扩建 0、1、2 */
const SIZES = Object.keys(ROOMS).flatMap((home) => [0, 1, 2].map((ext) => ({ home, ext, ...roomSize(home, ext) })));
/** 四种屏幕和那上面的操作面板：电脑屏幕横着摆在底栏上面（630 × 110、离底 76），844×390 竖着靠右（globals.css 矮横屏那一段：right 10、宽 216、top 98） */
const SCREENS: { W: number; H: number; pal: Rect }[] = [
  ...([[1280, 720], [1366, 768], [1024, 768]] as const).map(([W, H]) => ({ W, H, pal: { left: W / 2 - 315, right: W / 2 + 315, top: H - 76 - 110, bottom: H - 76 } })),
  { W: 844, H: 390, pal: { left: 618, right: 834, top: 98, bottom: 320 } },
];
/** 照 Room.tsx 的摆法建一个相机：位置 pos、看着 HOME_TARGET、张角、长宽比、视口偏移。返回把世界里的一点投到屏幕像素的函数 */
function shoot(f: { pos: [number, number, number]; off: [number, number] }, W: number, H: number) {
  const cam = new THREE.PerspectiveCamera(HOME_FOV, W / H, 0.5, 600); cam.position.set(...f.pos); cam.lookAt(HOME_TARGET[0], HOME_TARGET[1], HOME_TARGET[2]);
  cam.setViewOffset(W, H, f.off[0], f.off[1], W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  return (p: readonly [number, number, number]): [number, number] => { const q = new THREE.Vector3(...p).project(cam); return [((q.x + 1) / 2) * W, ((1 - q.y) / 2) * H]; };
}
/** 门口那辆车的八个角和牌子上沿（照 homeSpot.ts 的 carSpot 和 HomeCar.tsx 的牌子，自己算，不用 homePoints） */
function carPts(w: number, d: number): [number, number, number][] {
  const s = carSpot(w, d), out: [number, number, number][] = [];
  for (const x of [s.x - CAR_FRONT, s.x + CAR_BACK]) for (const z of [s.z - CAR_SIDE, s.z + CAR_SIDE]) for (const y of [YARD_Y, YARD_Y + CAR_TOP]) out.push([x, y, z]);
  out.push([s.x, YARD_Y + PLATE_Y + 0.35, s.z]); return out;
}
/** 西墙海报的四个角和中心（照 Room.tsx 原文读出来的数） */
function posterPts(w: number, d: number): { corners: [number, number, number][]; mid: [number, number, number] } {
  const x = -w / 2 + P_OFF, z = Math.max(P_Z, -d / 2 + P_BACK);
  return { corners: [-1, 1].flatMap((dy) => [-1, 1].map((dz): [number, number, number] => [x, P_Y + (dy * P_H) / 2, z + (dz * P_W) / 2])), mid: [x, P_Y, z] };
}
const inFree = ([x, y]: [number, number], W: number, H: number, p: HomePad) => x >= p.l - 1 && x <= W - p.r + 1 && y >= p.t - 1 && y <= H - p.b + 1;
const show = ([x, y]: [number, number]) => `(${Math.round(x)}, ${Math.round(y)})`;

test('homeCam.ts 抄的数和 Room.tsx 的原文是同一套；Room.tsx 用的是它', () => {
  assert.equal(WALL, 6, '墙高');
  assert.deepEqual([P_OFF, P_Y, P_Z, P_BACK, P_W, P_H], [0.05, 3.4, -1.6, 1.1, 1.5, 1.9], '海报：离墙、中心高、前后、宽、高');
  has(`target={[${HOME_TARGET.join(', ')}]}`, '镜头盯着的那一点'); has('minDistance={HOME_NEAR} maxDistance={HOME_FAR}', '镜头最近、最远');
  has('c.fov = HOME_FOV', '张角'); has('homeCam(RW, RD, W, H, hasCar, homePad(W, H, ', '摆镜头用 homeCam'); has("document.querySelector('main > .palette')", '量操作面板');
  has('c.setViewOffset(W, H, f.off[0], f.off[1], W, H)', '视口偏移'); has('c.clearViewOffset()', '出了家把偏移清掉'); has('requestAnimationFrame(place)', '下一帧再量一次');
  has('}, [camera, RW, RD, size.width, size.height, hasCar, preview]);', '屏幕大小、屋子大小、有没有车变了就重摆');
  has('const hasCar = !venue && (isCar(visit ? visit.car : myCar) || !!outsideBike);', '订了场地不画车，镜头也不留车的位置');
  assert.ok(!ROOM.includes('c.position.set(13 * k'), '老的摆法（只跟着屋子大小退）拿掉了');
  /* 默认方向在 OrbitControls 的限位以内：不然第一次拖动就会被弹到别的角度 */
  const [minP, maxP, minA, maxA] = num(/minPolarAngle=\{([\d.]+)\} maxPolarAngle=\{([\d.]+)\} minAzimuthAngle=\{([\d.]+)\} maxAzimuthAngle=\{([\d.]+)\}/, '镜头的角度限位');
  const [dx, dy, dz] = HOME_DIR, polar = Math.acos(dy / Math.hypot(dx, dy, dz)), azim = Math.atan2(dx, dz);
  assert.ok(polar > minP && polar < maxP && azim > minA && azim < maxA, `默认方向 polar ${polar.toFixed(3)}, azimuth ${azim.toFixed(3)} 出了限位`);
  /* 要看的点：地台四角、两面墙的墙顶、海报四角、车的八个角和牌子 */
  for (const { w, d } of SIZES) {
    const pts = homePoints(w, d, true), str = (p: readonly number[]) => p.map((n) => n.toFixed(6)).join(',');
    const want = [
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz): [number, number, number] => [sx * (w / 2 + PAD_EDGE), 0, sz * (d / 2 + PAD_EDGE)])),
      [-w / 2, WALL, -d / 2], [w / 2, WALL, -d / 2], [-w / 2, WALL, d / 2], ...posterPts(w, d).corners, ...carPts(w, d),
    ] as [number, number, number][];
    assert.deepEqual(new Set(pts.map(str)), new Set(want.map(str)), `${w} × ${d}：要看的点`);
    assert.equal(homePoints(w, d, false).length, pts.length - 9, '没有车就少车的八个角和牌子');
  }
});

test('七种住处 × 扩建 0–2 × 四种屏幕：车连牌子、海报都在空着的那一块里；地板填满可用视口', () => {
  for (const { W, H, pal } of SCREENS) for (const { home, ext, w, d } of SIZES) {
    const tag = `${W}×${H} ${home} 扩建 ${ext} 次（${w} × ${d})`, pad = homePad(W, H, pal), f = homeCam(w, d, W, H, true, pad), px = shoot(f, W, H);
    assert.ok(f.dist >= HOME_NEAR && f.dist <= HOME_FAR, `${tag}：距离 ${f.dist} 超出镜头限位`);
    assert.ok(Number.isInteger(f.off[0]) && Number.isInteger(f.off[1]), `${tag}：偏移要取整`);
    const projected = homePoints(w,d,true).map(px);
    const xs = projected.map(([x]) => x), ys = projected.map(([,y]) => y);
    const fill = Math.max((Math.max(...xs)-Math.min(...xs))/(W-pad.l-pad.r), (Math.max(...ys)-Math.min(...ys))/(H-pad.t-pad.b));
    assert.ok(fill > 0.98 && fill < 1.02, tag + ': room fills the available viewport');
    /* 方向没变：镜头在盯着的那一点沿 (13, 12, 15) 退 dist 远 */
    const rel = f.pos.map((n, i) => n - HOME_TARGET[i]), dir = new THREE.Vector3(...HOME_DIR).normalize();
    near(Math.hypot(...rel), f.dist, tag + '：位置和距离', 1e-6); near(rel[0] / f.dist, dir.x, tag + '：方向 x', 1e-6); near(rel[1] / f.dist, dir.y, tag + '：方向 y', 1e-6); near(rel[2] / f.dist, dir.z, tag + '：方向 z', 1e-6);
    /* 空着的那一块：在顶栏和需求条下面、底栏上面，不和操作面板叠 */
    assert.ok(pad.t >= (W > H && H <= 540 ? 84 : 90) && pad.b >= (W > H && H <= 540 ? 70 : 88), tag + '：让开顶栏、需求条、底栏');
    const free = { left: pad.l, right: W - pad.r, top: pad.t, bottom: H - pad.b };
    assert.ok(free.bottom <= pal.top - 8 || free.right <= pal.left - 8, `${tag}：空着的那一块压在操作面板上`);
    for (const p of carPts(w, d)) assert.ok(inFree(px(p), W, H, pad), `${tag}：车（连牌子）的一点 ${show(px(p))} 不在空着的那一块（上 ${pad.t}、下 ${H - pad.b}、左 ${pad.l}、右 ${W - pad.r}）里`);
    const post = posterPts(w, d);
    if (f.dist < HOME_FAR) for (const p of post.corners) assert.ok(inFree(px(p), W, H, pad), `${tag}：海报的角 ${show(px(p))} 不在空着的那一块里`);
    else assert.ok(inFree(px(post.mid), W, H, pad), `${tag}：退到 36 还装不下的屋子，海报的中心 ${show(px(post.mid))} 也该在里面`);
  }
});

test('点名的那一间：雪柏单间、没扩建，1280×720 和 844×390 上车和海报整个看得见（原来车尾在底栏底下、海报在需求条底下）', () => {
  const { w, d } = roomSize('qinghu', 0);
  for (const { W, H, pal } of SCREENS.filter((s) => (s.W === 1280 && s.H === 720) || (s.W === 844 && s.H === 390))) {
    const pad = homePad(W, H, pal), f = homeCam(w, d, W, H, true, pad), px = shoot(f, W, H);
    assert.ok(f.dist < HOME_FAR, `${W}×${H}：雪柏单间不用退到底`);
    for (const p of [...carPts(w, d), ...posterPts(w, d).corners]) assert.ok(inFree(px(p), W, H, pad), `${W}×${H}:${show(px(p))} 被界面挡着`);
  }
  /* 原来的镜头（只跟着屋子大小退、不挪画面）在 1280×720 上把车尾放到了底栏（离底 88）底下：这份测试量得出那个毛病 */
  const oldW = 10, oldD = 8;
  const k = Math.max(oldW / 12, oldD / 10), cam = new THREE.PerspectiveCamera(36, 1280 / 720, 0.5, 600); cam.position.set(13 * k, 12 * k, 15 * k); cam.lookAt(HOME_TARGET[0], HOME_TARGET[1], HOME_TARGET[2]); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const low = Math.max(...carPts(oldW, oldD).map((p) => ((1 - new THREE.Vector3(...p).project(cam).y) / 2) * 720));
  assert.ok(low > 720 - 88, `原来的镜头车的最低点在 ${Math.round(low)}，应该在底栏底下`);
  /* 844×390 上原来的镜头把海报的上沿放在需求条（到 84）底下 */
  const small = new THREE.PerspectiveCamera(36, 844 / 390, 0.5, 600); small.position.set(13 * k, 12 * k, 15 * k); small.lookAt(HOME_TARGET[0], HOME_TARGET[1], HOME_TARGET[2]); small.updateProjectionMatrix(); small.updateMatrixWorld();
  const top = Math.min(...posterPts(oldW, oldD).corners.map((p) => ((1 - new THREE.Vector3(...p).project(small).y) / 2) * 390));
  assert.ok(top < 84, `原来的镜头海报的上沿在 ${Math.round(top)}，应该在需求条底下`);
});

test('没有车：退得不比有车的远（要看的东西少了）', () => {
  for (const { W, H, pal } of SCREENS) for (const { w, d } of SIZES) {
    const pad = homePad(W, H, pal), a = homeCam(w, d, W, H, false, pad), b = homeCam(w, d, W, H, true, pad);
    assert.ok(a.dist <= b.dist + 1e-9, `${W}×${H} ${w} × ${d}：没车 ${a.dist.toFixed(2)} 比有车 ${b.dist.toFixed(2)} 还远`);
  }
});

test('homePad：三种屏幕的默认；面板在底下让底边、在右边让右边；空着的那一块不小于 120 × 120；同样的输入同样的结果', () => {
  assert.deepEqual(homePad(1280, 720), { t: 90, b: 88, l: 12, r: 12 }, '电脑');
  assert.deepEqual(homePad(390, 844), { t: 82, b: 88, l: 8, r: 8 }, '窄屏（竖着拿）');
  assert.deepEqual(homePad(844, 390), { t: 84, b: 70, l: 12, r: 12 }, '矮横屏');
  assert.deepEqual(homePad(1280, 720, null), homePad(1280, 720), '量不到面板');
  assert.deepEqual(homePad(1280, 720, { left: 0, right: 0, top: 0, bottom: 0 }), homePad(1280, 720), '面板还没挂上（宽高是 0）');
  const bottom = homePad(1280, 720, { left: 325, right: 955, top: 534, bottom: 644 });
  assert.deepEqual(bottom, { t: 90, b: 720 - 534 + 8, l: 12, r: 12 }, '面板在底下：让到它的上沿再空 8');
  const right = homePad(844, 390, { left: 618, right: 834, top: 98, bottom: 320 });
  assert.deepEqual(right, { t: 84, b: 70, l: 12, r: 844 - 618 + 8 }, '面板在右边：让到它的左沿再空 8');
  assert.deepEqual(homePad(1280, 720, { left: 900, right: 1270, top: 100, bottom: 300 }), { t: 90, b: 88, l: 12, r: 1280 - 900 + 8 }, '电脑上面板在右上：让右边');
  /* 窄得只剩两百来像素的屏幕，面板又占了一半：右边往回收，空着的那一块还有 120 宽 */
  const tiny = homePad(220, 500, { left: 110, right: 215, top: 10, bottom: 200 });
  assert.equal(220 - tiny.l - tiny.r, 120, '空着的那一块至少 120 宽'); assert.ok(tiny.r >= 8);
  for (const [W, H] of [[1280, 720], [1366, 768], [1024, 768], [844, 390], [667, 375], [568, 320], [390, 844], [320, 568]]) {
    for (const pal of [null, { left: W / 2 - 315, right: W / 2 + 315, top: H - 186, bottom: H - 76 }, { left: W - 226, right: W - 10, top: 98, bottom: H - 70 }]) {
      const p = homePad(W, H, pal); assert.ok(W - p.l - p.r >= 120 && H - p.t - p.b >= 120, `${W}×${H}：空着的那一块只有 ${W - p.l - p.r} × ${H - p.t - p.b}`);
      assert.deepEqual(homePad(W, H, pal), p, '同样的输入两次结果一样');
    }
  }
  assert.deepEqual(homeCam(10, 8, 1280, 720, true), homeCam(10, 8, 1280, 720, true), 'homeCam 同样的输入两次结果一样');
});
