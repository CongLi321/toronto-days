// 大地图上的地形：大山、海岛、水库、沙滩、渔排。
// 坐标都是“拉开之前”的（和 geo.ts 的湖岸线同一个坐标系），画的时候连位置带大小整体乘 MAP_K——地图再放大，它们跟着长。
// 这些东西画在底图上（MapTerrain.tsx），不参加“街区挪位”的计算；它们占的地由 inTerrain() 告诉盖房子的代码（小房子、普通楼落位之前都会问一声）。
// 多伦多版：士嘉堡断崖、橡树岭的丘陵、罗格山谷、莱斯利沙嘴都是真有的地方；多伦多是平的，所以这些“山”都压得很矮。
// 克莱尔维尔水库在西北（宾顿和旺市之间）、马瑟曼湖在东北（斯托夫维尔）、信贷河水库在密西沙加。没名字的小礁是随手画的，不标名字。

export interface Peak { x: number; z: number; /** 山脚的半径 */ r: number; /** 高 */ h: number; /** 颜色 */ c: string; /** 几条棱（不写 12） */ seg?: number }
export interface Flat { x: number; z: number; rx: number; rz: number; /** 画在多高（海 -0.6、沙 -0.25、陆地 0、水面 0.3） */ y: number; c: string; /** 绕竖轴转多少（弧度） */ rot?: number }
export interface Block { x: number; y: number; z: number; w: number; h: number; d: number; c: string; rot?: number; round?: boolean }
export interface Named { x: number; z: number; name: string; /** 名字牌挂多高 */ y: number; big?: boolean }

/** 士嘉堡断崖：多伦多东边湖岸上的一道高坡（Scarborough Bluffs）。多伦多是平的，全图最高的也就是这道坡——比北边橡树岭的丘陵高一点。
 *  夹在 401 和布鲁尔街之间，当河的东边、港口区的东北。主坡在中间，往东、往北各有一道缓坡，西南角是断崖西头——电视塔立在那 */
export const WUTONG: Peak[] = [
  { x: 575, z: 150, r: 24, h: 38, c: '#2e7d32', seg: 16 },
  { x: 615, z: 152, r: 20, h: 28, c: '#388e3c', seg: 14 },
  { x: 648, z: 152, r: 14, h: 16, c: '#4f9a52', seg: 11 },
  { x: 548, z: 146, r: 16, h: 22, c: '#3f9148', seg: 11 },
];
/** 士嘉堡断崖的坡顶（地名挂在这里） */
export const WUTONG_TOP: [number, number, number] = [575, 38, 150];
/** 断崖西头的坡顶：电视塔立在这 */
export const WUTONG_TOWER: [number, number, number] = [548, 22, 146];

/** 北边的一道丘陵：橡树岭冰碛（Oak Ridges Moraine）。多伦多北边没有大山，只有这一溜缓缓的土丘，再往北还是陆地 */
export const RANGE_NORTH: Peak[] = [
  { x: -650, z: -960, r: 62, h: 20, c: '#2e7d32' }, { x: -500, z: -985, r: 74, h: 27, c: '#3f9148', seg: 13 }, { x: -340, z: -1010, r: 66, h: 21, c: '#2e7d32', seg: 11 },
  { x: -180, z: -985, r: 82, h: 32, c: '#3f9148', seg: 14 }, { x: -10, z: -1020, r: 70, h: 24, c: '#2e7d32' }, { x: 160, z: -990, r: 84, h: 34, c: '#3f9148', seg: 14 },
  { x: 330, z: -1025, r: 68, h: 22, c: '#2e7d32', seg: 11 }, { x: 490, z: -995, r: 80, h: 30, c: '#3f9148', seg: 13 }, { x: 650, z: -1010, r: 70, h: 23, c: '#2e7d32' },
  { x: 770, z: -950, r: 56, h: 18, c: '#3f9148', seg: 11 },
];
/** 罗格山谷：士嘉堡和皮克灵之间的一片林子和缓坡（Rouge National Urban Park），在罗格沙滩的北边。主坡加四个小土丘 */
export const QINIANG: Peak[] = [
  { x: 800, z: 86, r: 40, h: 26, c: '#2e7d32', seg: 14 },
  { x: 750, z: 56, r: 30, h: 18, c: '#3f9148' }, { x: 846, z: 50, r: 28, h: 16, c: '#388e3c', seg: 11 },
  { x: 772, z: 126, r: 22, h: 14, c: '#388e3c' }, { x: 838, z: 124, r: 20, h: 12, c: '#3f9148', seg: 10 },
];

/** 湖里的小岛：中心、东西向的半径、南北向的半径、岛上土丘多高、名字（没名字的不标）。
 *  多伦多群岛（中央岛、沃德岛、汉兰角）不在这里——它是湖对面那一大片，在 LocalLife.tsx 里画。这里是港口区外面的莱斯利沙嘴，和东边湖里两个没名字的小礁 */
export const ISLANDS: { x: number; z: number; rx: number; rz: number; h: number; name: string }[] = [
  { x: 1300, z: 300, rx: 26, rz: 20, h: 10, name: '' },
  { x: 1420, z: 372, rx: 15, rz: 12, h: 6, name: '' },
];
/** 莱斯利沙嘴的东头有一座灯塔 */
export const LIGHTHOUSE: [number, number] = [212, 316];
/** The Leslie Street Spit is part of the mainland now (geo.ts COAST): a long arm of landfill reaching south-west into the lake from the Port Lands. Its name hangs here */
export const SPIT: [number, number] = [252, 282];
/** Height of the lake surface (the land is at 0) */
export const LAKE_Y = -0.6;

/** 水库和湖：中心、两个半径、名字、大坝在哪一头（'s' 南、'n' 北、'e' 东、'w' 西） */
export const LAKES: { x: number; z: number; rx: number; rz: number; name: string; dam: 'n' | 's' | 'e' | 'w' }[] = [
  { x: -700, z: -400, rx: 44, rz: 28, name: 'Claireville Reservoir', dam: 's' },
  { x: 470, z: -760, rx: 58, rz: 36, name: 'Musselman\'s Lake', dam: 's' },
  { x: -520, z: -720, rx: 38, rz: 28, name: 'Heart Lake', dam: 'w' },
];
/** 罗格沙滩：罗格河入湖口的一道沙滩（中心、两个半径、顺着湖岸斜多少：那一段湖岸是从西南往东北走的） */
export const XICHONG = { x: 800, z: 170, rx: 40, rz: 8, rot: 0 };
/** 沙滩上顺着长的方向走 t、往湖那边偏 s 的位置 */
export const onBeach = (t: number, s = 0): [number, number] => [XICHONG.x + t * Math.cos(XICHONG.rot) + s * Math.sin(XICHONG.rot), XICHONG.z - t * Math.sin(XICHONG.rot) + s * Math.cos(XICHONG.rot)];
/** 湖上的浮码头：漂在法国人湾外面的钓鱼筏（每个一块木排加一间小屋） */
export const RAFTS: [number, number][] = [[786, 352], [804, 366], [790, 384], [812, 394], [828, 372], [822, 350]];

/** 岛上的小山（照岛的大小配：大岛两个山头） */
export function islandPeaks(): Peak[] {
  const out: Peak[] = [];
  ISLANDS.forEach((s, i) => {
    out.push({ x: s.x - s.rx * 0.12, z: s.z, r: Math.min(s.rx, s.rz) * 0.62, h: s.h, c: i % 2 ? '#3f9148' : '#2e7d32', seg: 10 });
    if (s.rx > 36) out.push({ x: s.x + s.rx * 0.42, z: s.z + s.rz * 0.1, r: Math.min(s.rx, s.rz) * 0.4, h: s.h * 0.6, c: '#388e3c', seg: 9 });
  });
  return out;
}
/** 所有的山（画的时候用） */
export const allPeaks = (): Peak[] => [...WUTONG, ...RANGE_NORTH, ...QINIANG, ...islandPeaks()];
/** 平铺的面：岛的沙滩和绿地、水库的岸和水面、罗格的沙。一层一层隔开至少 0.15，贴太近了拖地图的时候会闪 */
export function flats(): Flat[] {
  const out: Flat[] = [];
  /* 小岛画在湖面（0.3）上面：莱斯利沙嘴在市区南边那一大片湖面的范围里，照原来的高度（沙 -0.25、绿地 0）会被湖面盖住 */
  for (const s of ISLANDS) { out.push({ x: s.x, z: s.z, rx: s.rx, rz: s.rz, y: 0.46, c: '#ecdcae' }); out.push({ x: s.x, z: s.z, rx: s.rx * 0.86, rz: s.rz * 0.84, y: 0.62, c: '#9ccb6e' }); }
  for (const l of LAKES) { out.push({ x: l.x, z: l.z, rx: l.rx + 3, rz: l.rz + 3, y: 0.15, c: '#cfc79a' }); out.push({ x: l.x, z: l.z, rx: l.rx, rz: l.rz, y: 0.32, c: '#4db6e6' }); }
  out.push({ x: XICHONG.x, z: XICHONG.z, rx: XICHONG.rx, rz: XICHONG.rz, y: 0.18, c: '#f1dfae', rot: XICHONG.rot });
  return out;
}
/** 小零件：电视塔、灯塔、大坝、渔排、沙滩上的伞 */
export function blocks(): Block[] {
  const out: Block[] = []; const [tx, ty, tz] = WUTONG_TOWER;
  /* 断崖西头顶上的电视塔：白塔身、两道红箍、顶上一截细杆 */
  out.push({ x: tx, y: ty - 3, z: tz, w: 5, h: 4, d: 5, c: '#cfd8dc' }, { x: tx, y: ty + 13, z: tz, w: 1.8, h: 28, d: 1.8, c: '#f5f7f8' },
    { x: tx, y: ty + 12, z: tz, w: 2.3, h: 2.2, d: 2.3, c: '#e53935' }, { x: tx, y: ty + 21, z: tz, w: 2.3, h: 2.2, d: 2.3, c: '#e53935' }, { x: tx, y: ty + 31, z: tz, w: 0.6, h: 8, d: 0.6, c: '#e53935' });
  /* 灯塔：白筒、红顶 */
  out.push({ x: LIGHTHOUSE[0], y: 7.5, z: LIGHTHOUSE[1], w: 3.2, h: 15, d: 3.2, c: '#f5f7f8', round: true }, { x: LIGHTHOUSE[0], y: 16.1, z: LIGHTHOUSE[1], w: 4, h: 2.2, d: 4, c: '#e53935', round: true });
  /* 水库的大坝：一道灰色的堤，横在水库的一头 */
  for (const l of LAKES) {
    const ns = l.dam === 'n' || l.dam === 's', sign = l.dam === 's' || l.dam === 'e' ? 1 : -1;
    out.push({ x: l.x + (ns ? 0 : sign * (l.rx + 1)), y: 1.7, z: l.z + (ns ? sign * (l.rz + 1) : 0), w: ns ? l.rx * 1.3 : 5, h: 3.4, d: ns ? 5 : l.rz * 1.3, c: '#b0b7bd' });
  }
  /* 渔排：木排浮在水面上（安大略湖到法国人湾那一片的水面画在 0.3），上面一间小屋 */
  RAFTS.forEach(([x, z], i) => { out.push({ x, y: LAKE_Y + 0.35, z, w: 13, h: 0.7, d: 8, c: '#8d6e4a' }, { x: x - 3, y: LAKE_Y + 2, z: z + (i % 2 ? 1.5 : -1.5), w: 4.4, h: 2.6, d: 3.4, c: i % 2 ? '#4a8fd0' : '#e0b24a' }); });
  /* 罗格沙滩上的几把伞 */
  ['#ef5350', '#42a5f5', '#ffee58', '#66bb6a', '#ff8a65'].forEach((c, i) => { const [x, z] = onBeach(-30 + i * 15, -2 + (i % 2) * 3); out.push({ x, y: 2.2, z, w: 5, h: 1.6, d: 5, c, round: true }); });
  /* 沙滩后面的几顶帐篷（2026-11-28：罗格是能去的露营地了） */
  ['#ef6c00', '#1e88e5', '#43a047', '#fdd835'].forEach((c, i) => { const [x, z] = onBeach(-24 + i * 15, -12 - (i % 2) * 3); out.push({ x, y: 2.6, z, w: 4.2, h: 2.6, d: 4.2, c }); });
  return out;
}
/** 地图上要挂名字的地形 */
export function terrainNames(): Named[] {
  const out: Named[] = [{ x: WUTONG_TOP[0], z: WUTONG_TOP[2], name: 'Scarborough Bluffs', y: WUTONG_TOP[1] + 14, big: true }, { x: QINIANG[0].x, z: QINIANG[0].z, name: 'Rouge Park', y: QINIANG[0].h + 10 },
    { x: XICHONG.x, z: XICHONG.z, name: 'Rouge Beach', y: 12, big: true }];
  out.push({ x: SPIT[0], z: SPIT[1], name: 'Leslie Spit', y: 14 });
  for (const s of ISLANDS) if (s.name) out.push({ x: s.x, z: s.z, name: s.name, y: s.h + 10 });
  for (const l of LAKES) out.push({ x: l.x, z: l.z, name: l.name, y: 12 });
  return out;
}

/** (x, z)（拉开之前的坐标）是不是在山脚里、水库里、沙滩上——这些地方不盖房子。pad = 四周再让出多少 */
export function inTerrain(x: number, z: number, pad = 0): boolean {
  for (const p of WUTONG) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return true;
  for (const p of RANGE_NORTH) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return true;
  for (const p of QINIANG) if (Math.hypot(x - p.x, z - p.z) < p.r + pad) return true;
  for (const l of LAKES) if (((x - l.x) / (l.rx + 6 + pad)) ** 2 + ((z - l.z) / (l.rz + 6 + pad)) ** 2 < 1) return true;
  { const dx = x - XICHONG.x, dz = z - XICHONG.z, c = Math.cos(XICHONG.rot), s = Math.sin(XICHONG.rot), t = dx * c - dz * s, w = dx * s + dz * c; if ((t / (XICHONG.rx + pad)) ** 2 + (w / (XICHONG.rz + 4 + pad)) ** 2 < 1) return true; }
  return false;
}
