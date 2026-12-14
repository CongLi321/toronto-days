// 家里（自己的出租屋、买下的房、串门、订的场地）默认镜头摆在哪（2026-11-27，PL3）。
// 方向照旧从东南往屋里看，只算两件事：退多远、画面往哪挪——让地台、两面墙、西墙那张海报、门口的车连牌子都落在没被界面挡住的那一块里
// （上面的顶栏和需求条、下面的底栏、操作面板）。原来距离只跟着屋子大小走，1280×720 的雪柏单间车尾半截在底栏底下，844×390 的海报在需求条底下。
// 纯算术：three 的相机只拿来投影，不碰浏览器。Room.tsx 来问；homeCam.test.ts 会去读 Room.tsx 的原文，把下面抄的数一一对上。
import * as THREE from 'three';
import { CAR_BACK, CAR_FRONT, CAR_SIDE, CAR_TOP, PAD_EDGE, PLATE_Y, YARD_Y, carSpot } from './homeSpot';

/** 镜头的张角（Room.tsx 原来就是 36） */
export const HOME_FOV = 36;
/** 镜头盯着的那一点：Room.tsx 里 OrbitControls 的 target（homeSpot.test.ts 也钉着 1.4） */
export const HOME_TARGET: readonly [number, number, number] = [0, 1.4, 0];
/** 从盯着的那一点往哪边退：东南偏上，和原来的 (13k, 12k, 15k) 同一个方向 */
export const HOME_DIR: readonly [number, number, number] = [9, 8.5, 17];
/** 最近、最远退多远：OrbitControls 的 minDistance / maxDistance。摆到这个范围外面，玩家第一次拖动镜头就会被弹回去 */
export const HOME_NEAR = 12, HOME_FAR = 150;
/** 墙高：Room.tsx 的 const WALL = 6 */
const WALL = 6;
/** 西墙海报：照 Room.tsx「门（西墙）+ 海报」那一行——离墙面 0.05、中心高 3.4、宽 1.5、高 1.9，前后的中心在 max(-1.6, -RD / 2 + 1.1) */
const POSTER = { off: 0.05, y: 3.4, w: 1.5, h: 1.9 };
/** 车上的牌子是贴在屏幕上的 22 像素高的字（HomeCar.tsx 的 Label），中心在 PLATE_Y：往上多留 35 公分，字的上半截也算进去 */
const PLATE_UP = 0.35;

/** 屏幕四边被界面占掉多少像素：上、下、左、右 */
export interface HomePad { t: number; b: number; l: number; r: number }
/** 一块长方形的四条边（像素）。getBoundingClientRect 给的 DOMRect 就是这个样子 */
export interface Rect { left: number; top: number; right: number; bottom: number }
/** 空着的那一块最小多大：再小屋子就缩成一个点了，宁可让界面压着一点 */
const MIN_FREE = 120;

/**
 * 屏幕上空着的那一块：上面顶栏加需求条（电脑 90、窄屏 82、矮横屏 84），下面底栏（电脑和窄屏 88、矮横屏 70），左右 12（窄屏 8）。
 * palette：操作面板（Hud.tsx 的 .palette）量出来的那一块。上沿在下半屏的（电脑、竖屏：横着摆在底栏上面）→ 下面让到它的上沿再空 8；
 * 不然左沿在右半屏的（矮横屏：竖着靠右）→ 右边让到它的左沿再空 8。量不到（还没挂上、宽高是 0）就不管它。
 * 空着的那一块至少 120 × 120：下面和右边让得太多时往回收。
 */
export function homePad(W: number, H: number, palette?: Rect | null): HomePad {
  const p: HomePad = W > H && H <= 540 ? { t: 84, b: 70, l: 12, r: 12 } : W <= 720 ? { t: 82, b: 88, l: 8, r: 8 } : { t: 90, b: 88, l: 12, r: 12 };
  if (palette && palette.right - palette.left > 0 && palette.bottom - palette.top > 0) {
    if (palette.top >= H * 0.45) p.b = Math.max(p.b, H - palette.top + 8);
    else if (palette.left >= W * 0.5) p.r = Math.max(p.r, W - palette.left + 8);
  }
  p.b = Math.max(0, Math.min(p.b, H - p.t - MIN_FREE)); p.r = Math.max(0, Math.min(p.r, W - p.l - MIN_FREE));
  return p;
}

/**
 * 默认镜头一定要看见的点（RW、RD 是屋子扩建以后的宽和深）：地台四角；后墙两个墙顶角和西墙靠外的墙顶角；西墙海报四角；
 * 有车时车占的那个盒子的八个角（homeSpot.ts 的 carSpot，车头朝西）和牌子上沿那一点。
 */
export function homePoints(RW: number, RD: number, car: boolean): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) out.push([sx * (RW / 2 + PAD_EDGE), 0, sz * (RD / 2 + PAD_EDGE)]);
  out.push([-RW / 2, WALL, -RD / 2], [RW / 2, WALL, -RD / 2], [-RW / 2, WALL, RD / 2]);
  const pz = Math.max(-1.6, -RD / 2 + 1.1);
  for (const dy of [-1, 1]) for (const dz of [-1, 1]) out.push([-RW / 2 + POSTER.off, POSTER.y + (dy * POSTER.h) / 2, pz + (dz * POSTER.w) / 2]);
  if (car) {
    const s = carSpot(RW, RD);
    for (const x of [s.x - CAR_FRONT, s.x + CAR_BACK]) for (const z of [s.z - CAR_SIDE, s.z + CAR_SIDE]) for (const y of [YARD_Y, YARD_Y + CAR_TOP]) out.push([x, y, z]);
    out.push([s.x, YARD_Y + PLATE_Y + PLATE_UP, s.z]);
  }
  return out;
}

/**
 * 默认镜头：pos 镜头的位置（盯着 HOME_TARGET），dist 离盯着的那一点多远，off 视口往右、往下挪多少像素（setViewOffset 的 x、y）。
 * 距离：先二分出“要看的点刚好装进空着的那一块”的距离，和原来的距离（|(13, 12, 15)| × max(RW / 12, RD / 10)）取大的——大屋子不比原来凑得更近——
 * 再夹在 12–36（OrbitControls 的限位）。然后把这些点的外框挪到空着那一块的正中。夹到 36 还装不下的（小横屏上的大屋子），外框比空着的那一块大，两头各出去一点。
 */
export function homeCam(RW: number, RD: number, W: number, H: number, car: boolean, pad: HomePad = homePad(W, H)): { pos: [number, number, number]; dist: number; off: [number, number] } {
  const cam = new THREE.PerspectiveCamera(HOME_FOV, W / H, 0.5, 600), target = new THREE.Vector3(...HOME_TARGET), dir = new THREE.Vector3(...HOME_DIR).normalize(), v = new THREE.Vector3();
  const pts = homePoints(RW, RD, car).map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const rw = Math.max(MIN_FREE, W - pad.l - pad.r), rh = Math.max(MIN_FREE, H - pad.t - pad.b);
  const measure = (D: number) => {
    cam.position.copy(target).addScaledVector(dir, D); cam.lookAt(target); cam.updateMatrixWorld();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of pts) { v.copy(p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    return { x0, x1, y0, y1 };
  };
  /* 镜头至少要退到每个点的前面一米（不然有的点跑到镜头后面去，投影出来是反的，二分会被骗），再往后二分找“刚好装得下”的距离 */
  const ahead = Math.max(...pts.map((p) => v.copy(p).sub(target).dot(dir)));
  let lo = Math.max(HOME_NEAR, ahead + 1), hi = 400;
  for (let i = 0; i < 30; i++) { const D = (lo + hi) / 2, m = measure(D); if (((m.x1 - m.x0) / 2) * W <= rw && ((m.y1 - m.y0) / 2) * H <= rh) hi = D; else lo = D; }
  const dist = Math.min(HOME_FAR, Math.max(HOME_NEAR, hi)), m = measure(dist);
  const cx = (((m.x0 + m.x1) / 2) * W) / 2 + W / 2, cy = H / 2 - (((m.y0 + m.y1) / 2) * H) / 2;
  return { pos: [cam.position.x, cam.position.y, cam.position.z], dist, off: [Math.round(cx - (pad.l + rw / 2)), Math.round(cy - (pad.t + rh / 2))] };
}
