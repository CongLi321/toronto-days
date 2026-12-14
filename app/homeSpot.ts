// 家里看得见的三样（2026-11-27）：门口那辆车停在哪、牌子上写什么；西墙那张海报写什么；大地图上那块绿牌子写什么。
// 只有算术和字，不碰浏览器。Room.tsx、HomeCar.tsx、MyPlaces.tsx 来问。
// 车位不是估的：下面的尺寸照抄 Room.tsx（屋外的地、地台）和 RideScene.tsx（方块车 BoxCar）里真画出来的东西，
// homeSpot.test.ts 会去读那两个文件的原文——谁改了那边的尺寸、这里没跟上，测试就红。主人的规矩：东西不许互相穿过去。
import { CARS, HOMES } from './data';

/** 屋外那片地：一个半径 30 的圆，铺在 y = −0.32（Room.tsx「屋外：一小片地」） */
export const YARD_R = 30, YARD_Y = -0.32;
/** 地台比屋子每边多出来的一圈（Room.tsx 那块宽 w + 0.6、深 d + 0.6 的灰台子） */
export const PAD_EDGE = 0.3;
/**
 * 方块车从自己的中心往外各占多远（RideScene.tsx 的 BoxCar，一倍大小）：
 * 车头 4.1 / 2；车尾算上尾灯 2.06 + 0.05 / 2；两侧算上轮子 0.92 + 0.22 / 2；车顶最高 1.08 + 0.5 / 2。
 * 轮子最低点正好在车自己的 y = 0，所以把车放在地面的高度上，轮子就落在地上，不陷也不飘。
 */
export const CAR_FRONT = 2.05, CAR_BACK = 2.085, CAR_SIDE = 1.03, CAR_TOP = 1.33;
/** 牌子挂在车顶上面多高（从车自己的 y = 0 算）：比车顶高出三十公分，不贴着车顶 */
export const PLATE_Y = CAR_TOP + 0.3;

export interface CarSpot { x: number; y: number; z: number; /** 绕竖轴转多少。车身东西向：车头朝西、尾灯朝东（镜头只在屋子的东南边转，看得到尾灯） */ ry: number }
/**
 * 车停在哪：屋子南边偏西的空地上（w、d 是屋子的宽和深，扩建过的按扩建后的算）。
 * 南边是敞开的那一面，镜头从东南往里看，车在画面左下，不挡屋里；东边留给阳台菜园，所以车靠西。
 */
export function carSpot(w: number, d: number): CarSpot { return { x: -w / 2 + 2.6, y: YARD_Y, z: d / 2 + 3.2, ry: Math.PI / 2 }; }
/** 车在地上占的那块长方形（已经按 carSpot 的朝向转过）：x0 是车头（西），x1 是尾灯（东），z0 靠屋子，z1 靠外 */
export function carFoot(w: number, d: number): { x0: number; x1: number; z0: number; z1: number } {
  const s = carSpot(w, d); return { x0: s.x - CAR_FRONT, x1: s.x + CAR_BACK, z0: s.z - CAR_SIDE, z1: s.z + CAR_SIDE };
}
/** 那块长方形的四个角 [x, z] */
export function carCorners(w: number, d: number): [number, number][] { const f = carFoot(w, d); return [[f.x0, f.z0], [f.x1, f.z0], [f.x0, f.z1], [f.x1, f.z1]]; }

/** 这个编号是不是 4S 店里真有的车（'constructor' 这种靠原型才查得到的不算；串门时车的编号是别人发来的） */
export const isCar = (car: unknown): car is string => typeof car === 'string' && Object.hasOwn(CARS, car);
/** 车上那块牌子：自己家是「我的车 · 车名」，去好友家看到的是「名字的车 · 车名」。不认识的车没有牌子 */
export function carPlate(car: unknown, owner?: string): string {
  if (!isCar(car)) return ''; const who = (owner || '').trim();
  return `${who ? who + '\'s car' : 'My car'} · ${CARS[car].name}`;
}

/** 西墙那张海报的底色和字：租的房还是原来那张橙底的；自己买下的换成红底 */
export const POSTER_RENT = { bg: '#ff8a3d', text: 'You\'re a\nTorontonian now' }, POSTER_OWN_BG = '#c62828', POSTER_OWN_TOP = 'My own place';
/** 房名在海报上怎么分行：「士巴丹拿一房一厅」写成「士巴丹拿 / 一房一厅」。名字的头几个字就是它所在的那一片（HOMES 的 area 里间隔号后面那一段），从那里断开；对不上就不断 */
export function posterName(home: string): string {
  const h = Object.hasOwn(HOMES, home) ? HOMES[home] : null; if (!h) return '';
  const place = h.area.split(' · ')[1] || '';
  return place && h.name.startsWith(place + ' ') && h.name.length > place.length + 1 ? `${place}\n${h.name.slice(place.length + 1)}` : h.name; /* 英文名字在空格处断开，空格不带到下一行 */
}
/**
 * 海报写什么。own：这间屋是不是住的人自己买下的（自己家看存档里的 owns，串门看房主报上来的 own）。
 * 写「自己的房」不写「红本在手」：能买的房里有老街区的单间，现实里有没有红本没核实过，这里不下这个判断。
 * 房名分成两行是为了字够大：整个名字挤在一行，最长的七个字只有分开写的一半多一点高。
 */
export function posterOf(own: boolean, home: string): { bg: string; text: string } {
  const name = own ? posterName(home) : '';
  return name ? { bg: POSTER_OWN_BG, text: `${POSTER_OWN_TOP}\n${name}` } : POSTER_RENT;
}

/** 大地图上「我住的地方」那块绿牌子：住的是自己买下的房写「我的家」，租的还是「我的出租屋」 */
export function homeSign(home: string, owns: readonly string[]): string {
  const name = Object.hasOwn(HOMES, home) ? HOMES[home].name : '';
  return `🏠 ${owns.includes(home) && name ? 'My Home' : 'My Place'} · ${name}`;
}
