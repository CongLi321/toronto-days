// 大地图上的隧道口：车、公交、电鸡、地铁都从洞里开出来、开进洞里去，不再在路的尽头凭空冒出来、凭空消失。
// 纯数据和算术（不碰 three），所以能单独测（portals.test.ts）；画出来在 CityExtras.tsx。
//
// 这里的坐标都是地图拉开之前的（和 geo.ts 一样）；画的时候和路、车一起乘 MAP_K。
//
// 做法：每条路（布鲁尔街、401 高速、五条竖向路）和地铁高架都是一段“跑道”，两头各有一个洞口。
//   洞口 = 一截实心的混凝土筒，朝路的那一面贴一块黑的（洞里的黑）。车开过那一面以后，进去的那一半被筒挡住；
//   整辆车都进去了就不画了，再从另一头的洞里出来。所以筒要比最长的车长。
//   西头：布鲁尔街和高架挨着，共用一座山（山上一个公路洞口、一个地铁洞口）。
//   东头：布鲁尔街开进断崖公园那座小山脚下的土包里；高架再往东，自己有一座山。
//   401、竖向路北头：有空地的盖一个小土包，挨着楼和地块的只立一截带草顶的筒。
//   竖向路南头到湖边，是往海底下去的隧道口。
// 每个洞口放在哪、用哪种样子，是照着 tools/headless/map-check.mjs 的检查结果定的（筒和土包不压楼、不压地块、不压树）。改了以后要再跑一遍。
import { AVE_Z, RAIL_Z, RING_Z, ROADS_X } from './geo';

/** 洞口的样子：box = 一截带草顶的筒；hill = 筒上盖一个土包；mountain = 插在一座大山里；face = 只有筒（后面本来就是山） */
export type PortalStyle = 'box' | 'hill' | 'mountain' | 'face';
/** 土包的大小：沿路方向的半径、横向的半径、高 */
export type Mound = [number, number, number];
/** 一段跑道：车在 a 和 b 两个洞口之间跑 */
export interface Run {
  id: string; axis: 'x' | 'z';
  /** 路的中线在另一个方向上的位置 */ lane: number;
  /** 两头洞口那个面的位置（a 小、b 大） */ a: number; b: number;
  /** 洞口的宽、高，洞底离地多高（路是 1，高架的轨面是 16.7） */ w: number; h: number; base: number;
  /** 两头的筒各多长 */ len: [number, number];
  /** 车整个进洞以后，再往里走多远才挪到另一头去（同一条路上所有的车用同一个数，不然快慢一样的车会越跑越近） */ pad: number;
  /** 两头各是什么样子 */ style: [PortalStyle, PortalStyle];
  /** hill 样式的土包多大（不写就用 HILL） */ mound?: [Mound | null, Mound | null];
}
/** 小土包（hill 样式）平常的大小。土包的前沿正好在洞口那个面上，不往路上伸 */
export const HILL: Mound = [16, 22, 13];
/**
 * 竖向路北头：洞口的位置和样子。
 * -420 那条顶着自由村的地块，-40 那条顶着皇后公园（洞口直接开在山脚），150 那条旁边是圣詹姆斯镇的楼，330 那条贴着河：这几处放不下土包
 */
const NORTH: [number, PortalStyle][] = [[-150, 'box'], [-172, 'hill'], [-172, 'hill'], [-172, 'box'], [-172, 'box']];
/** 竖向路南头的洞口（路到 196 就是湖边） */
const SOUTH = 174;
export const RUNS: Run[] = [
  /* 东头的土包比平常的大：要盖住 24 长的筒，旁边就是断崖公园那座小山，连成一片 */
  { id: 'ave', axis: 'x', lane: AVE_Z, a: -570, b: 585, w: 27, h: 8, base: 1, len: [24, 24], pad: 12, style: ['hill', 'hill'], mound: [[24, 24, 15], [24, 24, 15]] },
  /* 西头在黑溪先锋村东边进洞：古城的房子一直排到路边，放不下土包 */
  { id: 'ring', axis: 'x', lane: RING_Z, a: -458, b: 500, w: 19.4 /* 筒比路面（22）宽一点点：以前正好一样宽，筒壁和路沿在同一个平面上，那一条线会闪 */, h: 6.2, base: 1, len: [16, 16], pad: 8, style: ['box', 'hill'] },
  { id: 'rail', axis: 'x', lane: RAIL_Z, a: -570, b: 636, w: 7, h: 6.8, base: 16.7, len: [26, 26], pad: 12.5, style: ['mountain', 'mountain'] },
  ...ROADS_X.map((rx, i): Run => ({ id: 'v' + i, axis: 'z', lane: rx, a: NORTH[i][0], b: SOUTH, w: 18, h: 6.2, base: 1, len: [16, 22], pad: 8, style: [NORTH[i][1], 'box'] })),
];
export const runOf = (id: string): Run => { const r = RUNS.find((x) => x.id === id); if (!r) throw new Error('No such runway: ' + id); return r; };

/** 两座大山：中心、沿路方向的半径、横向的半径、高。西边那座里有布鲁尔街和高架两个洞口；东边那座只有高架的 */
export const MOUNTAINS: { x: number; z: number; ax: number; az: number; h: number }[] = [
  { x: -570 - 27, z: RAIL_Z, ax: 26, az: 26, h: 36 },
  { x: 636 + 27, z: RAIL_Z, ax: 20, az: 26, h: 34 },
];
/** 布鲁尔街两头洞口上面牌子的字（西、东） */
export const SIGNS = ['Bloor St W · to Mississauga', 'Bloor St E · to Scarborough'];
/** 筒壁多厚（筒比洞口每边宽出这么多）、筒顶比洞口高出多少、筒底在洞底下面多少 */
export const WALL = 1.5, ROOF = 1.1, FOOT = 0.6;

/** 各种车从中心到车头（或车尾）多长；地铁是一节车厢的 */
export const HALF_LEN = { car: 5.2, bus: 8.9, scooter: 2.4, train: 10.3 } as const;
/** 一列地铁几节、相邻两节中心隔多远 */
export const TRAIN_CARS = 4, CAR_GAP = 21.5;

/**
 * 一辆车此刻在跑道上的位置，和它该不该画出来。
 * 车从 a 洞里出来往 b 开（dir = 1，反过来是 -1），进了 b 洞再走 pad 那么远，然后挪回 a 洞里面重新出来。
 * 不画 = 整辆车都在洞口那个面的里面了。off 是出发时错开的距离，t 是秒，speed 是每秒走多远。
 */
export function runPos(r: Run, dir: 1 | -1, off: number, speed: number, t: number, half: number): { p: number; show: boolean } {
  const L = r.b - r.a + 2 * r.pad, u = (((off + t * speed) % L) + L) % L;
  const p = dir > 0 ? r.a - r.pad + u : r.b + r.pad - u;
  return { p, show: p + half > r.a && p - half < r.b };
}
/**
 * 一列地铁此刻的位置：返回最后一节车厢中心的位置（列车朝 +x 开，后面每一节往前隔 CAR_GAP），和每一节该不该画。
 * 最前面那一节整个进了 b 洞以后再走 pad 那么远，整列挪回 a 洞里面。
 */
export function trainPos(r: Run, speed: number, t: number): { x: number; show: boolean[] } {
  const span = (TRAIN_CARS - 1) * CAR_GAP, L = r.b - r.a + span + 2 * r.pad, u = (((t * speed) % L) + L) % L, x = r.a - span - r.pad + u;
  return { x, show: Array.from({ length: TRAIN_CARS }, (_, i) => { const c = x + i * CAR_GAP; return c + HALF_LEN.train > r.a && c - HALF_LEN.train < r.b; }) };
}

export type V3 = [number, number, number];
export type Piece = { p: V3; r?: V3; s: V3 };
/** 一个洞口：在哪条跑道的哪一头、洞口那个面在哪、往洞里是哪个方向 */
export interface Portal { id: string; run: Run; end: 0 | 1; at: number; into: 1 | -1; len: number; style: PortalStyle; mound: Mound | null }
export const PORTALS: Portal[] = RUNS.flatMap((run) => ([0, 1] as const).map((end): Portal => {
  const style = run.style[end];
  return { id: run.id + (end ? ':b' : ':a'), run, end, at: end ? run.b : run.a, into: end ? 1 : -1, len: run.len[end], style, mound: style === 'hill' ? run.mound?.[end] || HILL : null };
}));

/** 洞口那个面的中心在地图上的位置（x, z）*/
export const mouthXZ = (p: Portal): [number, number] => (p.run.axis === 'x' ? [p.at, p.run.lane] : [p.run.lane, p.at]);
/** 从洞口往洞里走 d 那么远的位置（x, z）；d 是负的就是洞口外面 */
export const insideXZ = (p: Portal, d: number): [number, number] => (p.run.axis === 'x' ? [p.at + p.into * d, p.run.lane] : [p.run.lane, p.at + p.into * d]);
/** 沿路方向的长度 along、横向的宽度 across，换成地图上 x、z 两个方向各多长 */
const sizeXZ = (p: Portal, along: number, across: number): [number, number] => (p.run.axis === 'x' ? [along, across] : [across, along]);
/** 土包的中心离洞口那个面多远（往洞里）：前沿留 0.4，不压到洞口外面的路 */
export const moundDepth = (m: Mound) => m[0] + 0.4;

/** box 样式的筒，头一级（整个高度的那一段）多长 */
export const boxFull = (len: number) => Math.min(len, Math.max(11.5, len * 0.55));

/** 要画的所有零件，按材质分好：混凝土的筒、筒顶的草、洞口的黑、洞口上沿的一条灯、土包和山（压扁的球） */
export function portalPieces(): { concrete: Piece[]; grass: Piece[]; dark: Piece[]; light: Piece[]; mound: Piece[] } {
  const out = { concrete: [] as Piece[], grass: [] as Piece[], dark: [] as Piece[], light: [] as Piece[], mound: [] as Piece[] };
  for (const p of PORTALS) {
    const { w, h, base } = p.run, W = w + WALL * 2, y0 = base - FOOT, y1 = base + h + ROOF;
    const box = (d0: number, d1: number, across: number, ya: number, yb: number): Piece => { const [x, z] = insideXZ(p, (d0 + d1) / 2), [sx, sz] = sizeXZ(p, Math.abs(d1 - d0), across); return { p: [x, (ya + yb) / 2, z], s: [sx, yb - ya, sz] }; };
    /* 露在外面的筒（box 样式）往里一级一级矮下去，看得出是往地下、往海底去的。头一级要装得下整辆车（车进去以后才不画） */
    const full = p.style === 'box' ? boxFull(p.len) : p.len, rest = p.len - full, H = y1 - y0;
    out.concrete.push(box(0, full, W, y0, y1));
    if (rest > 0.5) { out.concrete.push(box(full, full + rest / 2, W, y0, y0 + H * 0.64)); out.concrete.push(box(full + rest / 2, p.len, W, y0, y0 + H * 0.3)); }
    /* 洞口上面的一道檐：比筒宽一点、往外探一点 */
    out.concrete.push(box(-0.7, 0.5, W + 1.2, y1 - 0.3, y1 + 0.9));
    /* 草顶：只有露在外面的筒才铺（插在山里的、高架上的不铺） */
    if (p.style === 'box') { out.grass.push(box(0.6, full, W + 0.4, y1, y1 + 0.5)); if (rest > 0.5) { out.grass.push(box(full, full + rest / 2, W + 0.4, y0 + H * 0.64, y0 + H * 0.64 + 0.5)); out.grass.push(box(full + rest / 2, p.len, W + 0.4, y0 + H * 0.3, y0 + H * 0.3 + 0.5)); } }
    out.dark.push(box(-0.08, 0.02, w, base + 0.05, base + h));
    out.light.push(box(-0.14, -0.06, w * 0.82, base + h - 0.75, base + h - 0.35));
    if (p.mound) { const [x, z] = insideXZ(p, moundDepth(p.mound)), [sx, sz] = sizeXZ(p, p.mound[0], p.mound[1]); out.mound.push({ p: [x, 0.3, z], s: [sx, p.mound[2], sz] }); }
  }
  for (const m of MOUNTAINS) out.mound.push({ p: [m.x, 0.3, m.z], s: [m.ax, m.h, m.az] });
  return out;
}
/** 山上那块牌子的宽和高 */
export const SIGN_W = 22, SIGN_H = 3.4;
/** 布鲁尔街两头洞口上面的牌子：立在檐上（檐顶比筒顶高 0.9），比洞口那个面往外探一点，朝着路 */
export function portalSigns(): { p: V3; rotY: number; text: string }[] {
  const ave = runOf('ave'), y = ave.base + ave.h + ROOF + 0.9 + SIGN_H / 2;
  /* 往外探 0.9：牌子的底板（厚 0.3，在字后面）要比檐的正面（探出 0.7）再靠外，两个面平齐的话牌子下沿会闪 */
  return SIGNS.map((text, i) => ({ p: [(i ? ave.b : ave.a) + (i ? -0.9 : 0.9), y, ave.lane], rotY: i ? -Math.PI / 2 : Math.PI / 2, text }));
}

/** 洞口和山占的地（x0, z0, x1, z1，拉开之前的坐标，四周多留 margin）：这些地方不盖楼、不盖小楼、不种树 */
export function portalKeepOut(margin = 4): [number, number, number, number][] {
  const out: [number, number, number, number][] = [];
  for (const p of PORTALS) {
    const across = (p.mound ? p.mound[1] : p.run.w / 2 + WALL) + margin, deep = (p.mound ? Math.max(p.len, p.mound[0] * 2 + 0.4) : p.len) + margin;
    const [x0, z0] = insideXZ(p, -margin - 2), [x1, z1] = insideXZ(p, deep), [sx, sz] = sizeXZ(p, 0, across);
    out.push([Math.min(x0, x1) - sx, Math.min(z0, z1) - sz, Math.max(x0, x1) + sx, Math.max(z0, z1) + sz]);
  }
  for (const m of MOUNTAINS) out.push([m.x - m.ax - margin, m.z - m.az - margin, m.x + m.ax + margin, m.z + m.az + margin]);
  return out;
}
/** 这个点是不是落在某个洞口或者山占的地里 */
export const inPortal = (x: number, z: number, margin = 4): boolean => portalKeepOut(margin).some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]);
