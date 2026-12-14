// 地标场景里的布景：每个地标身后那个“主角”和周围的摆设，用一堆简单的几何体搭出来。
// 这个文件只出数据（每个几何体在哪、多大、什么颜色），不碰浏览器的东西：SpotScene.tsx 负责画，测试负责查
// “布景有没有摆进人走路的地方”。
//
// 坐标：广场是 x -44…44、z -11…11 的一块地（人能走的范围再小一圈）。北边（z 更小）是地标所在的一侧，
// 所有立起来的东西都摆在 z < -12.5 或者 z > 12.5，或者 |x| > 36。
import type { Spot } from './spots';

export type V3 = [number, number, number];
/** 一个几何体：box 方块；cyl 圆柱；cone 圆锥；pyr 四棱锥（屋顶）；sph 球；dome 半球 */
export interface Prim { g: 'box' | 'cyl' | 'cone' | 'pyr' | 'sph' | 'dome'; p: V3; s: V3; c: string; r?: V3; /** 贴地的铺装（不算障碍物） */ flat?: boolean; /** 晚上自己会亮 */ glow?: boolean }
export interface Sign { p: V3; w: number; h: number; text: string; bg: string; fg: string; ry?: number }
/** 一栋带窗格的玻璃楼（贴图在画的时候做） */
export interface Tower { p: [number, number]; w: number; d: number; h: number; tone: string }
export interface Scenery { prims: Prim[]; signs: Sign[]; towers: Tower[]; /** 地面是什么：广场、草地、山顶、湖边 */ ground: 'plaza' | 'grass' | 'summit' | 'shore' }

export const PLAZA = { x: 45, z: 45, walkX: 37, walkZ: 37 };
// The existing scenery is authored relative to the old promenade edge.
const originalEdge = 11;
/** 名字牌和属性牌立在广场北边线外侧的哪个位置（x）。人面朝南进来的场景，两块牌子让到两边去：不然正好挡在镜头前面 */
export const boardX = (s: Spot) => (s.look.south ? { name: -16, facts: 15 } : { name: -17, facts: -4.6 });
const N = -originalEdge, PI = Math.PI;
const box = (x: number, z: number, w: number, d: number, h: number, c: string, y0 = 0, r?: V3): Prim => ({ g: 'box', p: [x, y0 + h / 2, z], s: [w, h, d], c, r });
const cyl = (x: number, z: number, rad: number, h: number, c: string, y0 = 0): Prim => ({ g: 'cyl', p: [x, y0 + h / 2, z], s: [rad, h, rad], c });
const cone = (x: number, z: number, rad: number, h: number, c: string, y0 = 0): Prim => ({ g: 'cone', p: [x, y0 + h / 2, z], s: [rad, h, rad], c });
/* 四棱锥的底是一个边长 √2 的正方形（画的时候已经转正了），所以宽和深各除以 √2 */
const pyr = (x: number, z: number, w: number, d: number, h: number, c: string, y0 = 0): Prim => ({ g: 'pyr', p: [x, y0 + h / 2, z], s: [w / 1.4142, h, d / 1.4142], c });
const flat = (x: number, z: number, w: number, d: number, c: string, y = 0.03): Prim => ({ g: 'box', p: [x, y, z], s: [w, 0.04, d], c, flat: true });
const tree = (x: number, z: number, k = 1): Prim[] => [cyl(x, z, 0.28 * k, 2.6 * k, '#6d4c41'), { g: 'sph', p: [x, 3.9 * k, z], s: [1.9 * k, 1.7 * k, 1.9 * k], c: '#3f8f4b' }];
/** 一个站着的小人（几块方的）：工地上戴安全帽的工人、公园里遛狗的人、小区门口的保安。摆在远处当布景，不是能聊天的街坊 */
const figure = (x: number, z: number, shirt: string, hat?: string, pants = '#37474f'): Prim[] => [box(x, z, 0.5, 0.3, 0.9, pants), box(x, z, 0.56, 0.34, 0.75, shirt, 0.9), { g: 'sph', p: [x, 1.86, z], s: [0.2, 0.22, 0.2], c: '#eab98f' },
  ...(hat ? [{ g: 'sph', p: [x, 2.02, z], s: [0.24, 0.14, 0.24], c: hat } as Prim] : [])];
/** 一只狗 */
const dog = (x: number, z: number, c: string): Prim[] => [box(x, z, 0.3, 0.8, 0.32, c, 0.3), box(x, z + 0.5, 0.26, 0.3, 0.28, c, 0.5), ...[[-0.1, -0.3], [0.1, -0.3], [-0.1, 0.3], [0.1, 0.3]].map(([dx, dz]) => box(x + dx, z + dz, 0.08, 0.08, 0.3, c))];
/** 一栋带坡屋顶的小房子 */
const house = (x: number, z: number, w: number, d: number, h: number, wall: string, roof: string): Prim[] => [box(x, z, w, d, h, wall), pyr(x, z, w + 0.8, d + 0.8, h * 0.45, roof, h)];
/** 一张长椅（摆在广场南北两条边外侧） */
const bench = (x: number, z: number): Prim[] => [box(x, z, 2.2, 0.55, 0.1, '#a67c52', 0.42), box(x - 0.9, z, 0.12, 0.5, 0.42, '#5f6368'), box(x + 0.9, z, 0.12, 0.5, 0.42, '#5f6368'), box(x, z + (z < 0 ? -0.26 : 0.26), 2.2, 0.08, 0.5, '#a67c52', 0.5)];

/** 每个场景都有的：广场两头的树、南北边外侧的长椅和花坛 */
function common(s: Spot): Prim[] {
  const out: Prim[] = [];
  for (const x of [-41.5, -38.5, 38.5, 41.5]) for (const z of [-7, 0, 7]) out.push(...tree(x + Math.sign(x) * 3, z + (Math.abs(x) > 40 ? 3.5 : 0), 0.9));
  for (const x of [-26, 26]) { out.push(...bench(x, N - 1.6)); if (!s.look.sea) out.push(...bench(x, originalEdge + 1.6)); }
  if (!s.look.sea) for (const x of [-30, -18, -6, 6, 18, 30]) out.push(...tree(x, originalEdge + 5.5, 1), box(x, originalEdge + 3.2, 3.6, 1, 0.5, '#8d8f94'), box(x, originalEdge + 3.2, 3.2, 0.7, 0.3, '#c2185b', 0.5));
  return out;
}

/** 各种特征物。每个函数返回摆在广场北边（z < -13）的一组几何体 */
const FEATS: Record<string, (s: Spot, sc: Scenery) => void> = {
  civicstage(_s,sc) {
    sc.prims.push(box(0,-26,17,7,6,'#38434b'),box(0,-26,20,9,.7,'#748891',6));
    for(const x of [-13,13])sc.prims.push(box(x,-25,6,.75,3.5,'#246b77',3));
    sc.signs.push({p:[0,4,-22.3],w:11,h:1.4,text:'CELEBRATION SQUARE',bg:'#195e69',fg:'#f2e3bb'});
  },
  trackhall(_s,sc) {
    sc.prims.push(box(0,-30,33,15,8,'#9aafaf'),box(0,-22.3,23,.35,4,'#769aaa'));
    for(let i=-3;i<=3;i++)sc.prims.push(box(i*4.8,-30,5,15.5,.9,'#d8dbd9',9-i*i*.14));
    sc.signs.push({p:[0,6,-22.2],w:17,h:1.35,text:'MATTAMY NATIONAL CYCLING CENTRE',bg:'#394f56',fg:'#ffedc0'});
  },
  motorfront(_s,sc) {
    sc.prims.push(box(0,-30,24,12,8,'#a47861'),box(0,-30,24.5,12.3,.5,'#675b54',8));
    for(const x of [-8,-4,0,4,8])sc.prims.push(box(x,-23.9,3,.12,2.4,'#88a9ac',.8));
    sc.signs.push({p:[0,5.8,-23.87],w:19,h:1.3,text:'CANADIAN AUTOMOTIVE MUSEUM',bg:'#414950',fg:'#ffebc2'});
  },
  resortfront(_s, sc) {
    sc.prims.push(box(0,-32,37,12,7.8,'#605866'),box(-7,-36,16,7,13,'#788a99',7.8),box(0,-25.7,28,.5,5.3,'#6c9aa5'),box(0,-24,30,5,.48,'#b5a18a',5.5));
    for (const x of [-12,12]) sc.prims.push(box(x,-22,.42,.42,5.5,'#907c69'));
    sc.signs.push({p:[0,7,-25.66],w:20,h:1.4,text:'GREAT CANADIAN',bg:'#3e3444',fg:'#f0d6ac'});
  },
  falls(_s, sc) {
    for (let i = 0; i < 30; i++) {
      const a = (i / 29 - .5) * Math.PI;
      const x = 21 * Math.sin(a), z = -27 - 10 * Math.cos(a);
      sc.prims.push(box(x, z, 2.45, 1.35, 7.3, i % 3 ? '#cbebe5' : '#9ad5d3', 0, [0, -a, 0]),
        box(x, z - 2.05, 2.55, 4.3, .29, '#50a9a1', 7.3));
    }
    sc.prims.push(...tree(-24,-29,1.4), ...tree(24,-29,1.2));
  },
  conservatory(_s,sc) {
    sc.prims.push(box(0,-32,24,10,5.2,'#b6d4d1'),box(0,-32,25,10.6,.27,'#6e8980',5.2));
    for(let x=-11;x<=11;x+=2)sc.prims.push(box(x,-26.88,.12,.22,5.1,'#758985'));
    for(const x of [-7,0,7]) sc.prims.push(...tree(x,-22,.7));
  },
  clubfront(_s, sc) {
    sc.prims.push(box(0,-31,38,14,9,'#333341'),box(0,-23.75,34,.4,.5,'#9f65c6',6.5));
    for (const x of [-12,-6,0,6,12]) sc.prims.push(box(x,-23.8,4,.35,4.4,'#597485',.4));
    sc.signs.push({p:[0,7.8,-23.65],w:8,h:1.8,text:'REBEL',bg:'#24233a',fg:'#e5d8ff'});
  },
  bowlfront(_s, sc) {
    sc.prims.push(box(0,-31,29,12,10,'#975845'),box(0,-24,26,2,.5,'#384651',5));
    for(const x of [-9,-3,3,9]) sc.prims.push(box(x,-24.8,3.6,.3,2.7,'#668895',1));
    sc.signs.push({p:[0,7.2,-24.7],w:16,h:2,text:'THE BALLROOM BOWL',bg:'#323e43',fg:'#fbebbc'});
  },
  theatrefront(_s, sc) {
    sc.prims.push(box(0,-31,20,12,8,'#8c4e41'),box(2,-23.9,8,2.2,.45,'#302d37',4));
    for(const x of [-7,-3,1,5]) sc.prims.push(box(x,-24.8,2.2,.27,1.5,'#616673',6));
    sc.signs.push({p:[0,4.9,-24.5],w:11,h:1.35,text:'COMEDY BAR',bg:'#963e4c',fg:'#f7ecca'});
  },
  /** 一组高楼（片区、新城）：五栋高低错开的玻璃楼，脚下一圈裙楼 */
  cluster(s, sc) {
    const tone = s.look.tone || '#9fc3d8';
    ([[-34, -44, 16, 16, 96], [-13, -52, 18, 18, 150], [8, -40, 15, 15, 118], [28, -50, 17, 17, 88], [-24, -78, 20, 18, 126], [18, -80, 18, 18, 104]] as number[][]).forEach(([x, z, w, d, h]) => sc.towers.push({ p: [x, z], w, d, h, tone }));
    sc.prims.push(box(-2, -30, 72, 14, 7, '#d9dee3'), box(-2, -22.6, 72, 0.8, 0.6, '#b0b8c0', 7), box(-2, -23.4, 30, 1.6, 0.4, '#eceff1', 4.4));
    for (const x of [-30, -16, -2, 12, 26]) sc.prims.push(box(x, -22.9, 5.2, 0.2, 3.6, '#7fb0cc', 0.4));
  },
  /** 两栋塔楼 + 半空的连桥（梅尔拉斯特曼广场）：每栋是一根核心筒，外面挂着几块错开的体量 */
  twin(s, sc) {
    for (const [x, h] of [[-13, 132], [13, 118]] as number[][]) {
      sc.prims.push(box(x, -44, 9, 9, h, '#59636e'));
      for (let i = 0; i < 4; i++) { const y = 12 + i * (h - 24) / 4, off = i % 2 ? 3.4 : -3.4; sc.prims.push(box(x + off, -44, 15, 13, (h - 24) / 4 - 3, s.look.tone || '#b8c4cc', y), box(x + off, -37.4, 15, 0.2, (h - 24) / 4 - 3, '#8fb6cc', y)); }
      sc.prims.push(box(x, -44, 11, 11, 3, '#e8edf0', h));
    }
    sc.prims.push(box(0, -44, 17, 3, 1.6, '#e8edf0', 62), box(0, -44, 17, 0.3, 6, '#9aa5ad', 63.6, [0, 0, 0.5]), box(0, -44, 17, 0.3, 6, '#9aa5ad', 63.6, [0, 0, -0.5]));
    sc.prims.push(box(0, -30, 54, 10, 5, '#dfe4e8'));
  },
  /** 波浪屋顶的长场馆（国际会展中心；图书馆和音乐厅那面波浪玻璃墙） */
  hallwave(s, sc) {
    const tone = s.look.tone || '#e6ecf0', dark = tone === '#2f3a46';
    sc.prims.push(box(0, -34, 84, 26, 13, dark ? '#56667a' : '#cfd8dd'));
    for (let i = 0; i < 12; i++) { const x = -38.5 + i * 7; sc.prims.push({ g: 'cyl', p: [x, 13, -34], s: [3.6, 27, 3.6 + (i % 2) * 1.4], c: dark ? '#6f8297' : tone, r: [PI / 2, 0, 0] }); }
    sc.prims.push(box(0, -20.8, 84, 0.3, 9, dark ? '#8fc4e2' : '#9fc6da', 1.2), box(0, -19.6, 26, 2.2, 0.5, '#eceff1', 5.2));
    /* 那面波浪形的玻璃墙：一片一片前后错开 */
    if (dark) for (let i = 0; i < 14; i++) sc.prims.push(box(-39 + i * 6, -20.2 - (i % 3) * 0.5, 5.6, 0.2, 11, i % 2 ? '#a9d6ee' : '#7fb6d6', 1.2, [0, (i % 2 ? 1 : -1) * 0.25, 0]));
    for (const x of [-11, -4, 4, 11]) sc.prims.push(cyl(x, -19.2, 0.3, 5.2, '#cfd8dc'));
    if (dark) for (const x of [-30, -22, 22, 30]) sc.prims.push(cone(x, -20.2, 2.6, 9, '#d7b56d', 1));
  },
  /** 大拱顶的展馆（市中心的会展中心） */
  hallarc(s, sc) {
    sc.prims.push(box(0, -36, 88, 30, 10, '#d5dde3'), { g: 'cyl', p: [0, 10, -36], s: [14, 88, 15], c: s.look.tone || '#dfe7ee', r: [0, 0, PI / 2] });
    sc.prims.push(box(0, -20.6, 40, 0.3, 12, '#8fbdd6', 0.6), box(0, -19.4, 44, 3, 0.6, '#eceff1', 6.4));
    for (const x of [-20, -10, 0, 10, 20]) sc.prims.push(cyl(x, -18.4, 0.35, 6.4, '#cfd8dc'));
    for (const x of [-36, -30, 30, 36]) sc.prims.push(cyl(x, -15, 0.12, 9, '#b0bec5'), box(x + 0.8, -15, 1.5, 0.05, 0.9, '#d32f2f', 7.8));
  },
  /** 商场 + 楼顶一片彩色小楼（央艾中心） */
  mall(s, sc) {
    sc.prims.push(box(0, -36, 80, 30, 16, '#d9d4cc'), box(0, -20.7, 64, 0.3, 11, '#9cc4d8', 1), box(0, -19.6, 30, 2.4, 0.5, '#37474f', 5.6));
    const cols = ['#e07a5f', '#f2cc8f', '#81b29a', '#3d85c6', '#e9c46a', '#d1495b', '#f4a261'];
    for (let i = 0; i < 14; i++) { const x = -34 + (i % 7) * 11.2, z = -30 - Math.floor(i / 7) * 11; sc.prims.push(...house(x, z, 8, 7.5, 8 + (i % 3) * 2.5, cols[i % 7], '#5d4037').map((p) => ({ ...p, p: [p.p[0], p.p[1] + 16, p.p[2]] as V3 }))); }
    sc.towers.push({ p: [-46, -62], w: 16, d: 16, h: 120, tone: '#9fbfd3' }, { p: [44, -64], w: 16, d: 16, h: 96, tone: '#9fbfd3' });
  },
  /** 口岸：一栋很宽的联检楼，前面是遮雨的大棚和一排旗杆 */
  port(s, sc) {
    const tone = s.look.tone || '#dfe5ea';
    sc.prims.push(box(0, -34, 86, 24, 16, tone), box(0, -21.7, 70, 0.3, 9, '#7fb0cc', 5), box(0, -18.6, 60, 7, 0.7, '#eceff1', 5.6), box(0, -34, 90, 26, 1.2, '#b0bec5', 16));
    for (const x of [-27, -18, -9, 0, 9, 18, 27]) sc.prims.push(cyl(x, -15.6, 0.3, 5.6, '#cfd8dc'));
    for (const x of [-14, -7, 0, 7, 14]) sc.prims.push(box(x, -14.9, 0.12, 2.2, 0.9, '#9aa5ad'));
    for (const x of [-38, -34, 34, 38]) sc.prims.push(cyl(x, -14, 0.12, 10, '#b0bec5'), box(x + 0.9, -14, 1.7, 0.05, 1.1, '#d32f2f', 8.6));
    sc.prims.push(box(-30, -50, 12, 12, 36, '#c9d2d8'), pyr(-30, -50, 13, 13, 5, '#90a4ae', 36));
  },
  /** 厂区：一排锯齿屋顶的厂房，水塔，大门和岗亭 */
  factory(s, sc) {
    const wall = s.look.tone || '#c9c2b4';
    for (let i = 0; i < 3; i++) { const z = -30 - i * 20; sc.prims.push(box(0, z, 80, 15, 9, wall)); for (let k = 0; k < 8; k++) sc.prims.push(box(-35 + k * 10, z, 9.6, 15, 3, '#8fa3ad', 9, [0, 0, 0.32])); }
    sc.prims.push(cyl(38, -24, 0.6, 16, '#9aa5ad'), cyl(38, -24, 3.2, 4.4, '#eceff1', 16), cone(38, -24, 3.4, 1.6, '#90a4ae', 20.4));
    sc.prims.push(box(-9, -15, 1.4, 1.4, 6, '#eceff1'), box(9, -15, 1.4, 1.4, 6, '#eceff1'), box(0, -15, 20, 1.4, 1.2, '#1565c0', 6), box(13.4, -15, 3.6, 3, 3, '#f5f5f5'), box(0, -14.4, 16, 0.2, 0.2, '#ffca28', 1.1));
    for (const x of [-34, -26, 26, 34]) sc.prims.push(box(x, -22.3, 5, 0.2, 5, '#5c7f93', 1));
  },
  /** 校园 / 园区：大门、草坪、一栋红砖教学楼带钟楼 */
  campus(s, sc) {
    const brick = s.look.tone || '#b5533c';
    sc.prims.push(box(-11, -15, 2.2, 2.2, 7, '#e8e2d5'), box(11, -15, 2.2, 2.2, 7, '#e8e2d5'), box(0, -15, 26, 2.2, 1.6, brick, 7));
    sc.prims.push(flat(0, -30, 60, 24, '#7cb86a'), box(0, -52, 70, 16, 18, brick), box(0, -43.8, 70, 0.3, 3, '#e8e2d5', 15), box(0, -44, 12, 4, 26, '#e8e2d5'), pyr(0, -44, 13, 5, 6, '#5d4037', 26), { g: 'cyl', p: [0, 21.5, -41.9], s: [1.7, 0.2, 1.7], c: '#fafafa', r: [PI / 2, 0, 0] });
    for (let i = 0; i < 9; i++) sc.prims.push(box(-30 + i * 7.5, -43.9, 3.6, 0.2, 2.2, '#8fb6cc', 4), box(-30 + i * 7.5, -43.9, 3.6, 0.2, 2.2, '#8fb6cc', 9.5));
    for (const [x, z] of [[-24, -24], [-12, -34], [14, -26], [26, -34], [-30, -36], [30, -22]]) sc.prims.push(...tree(x, z, 1.5));
    /* 2026-11-29：操场（一圈红跑道围着绿地）、两个篮球架和一块球场、楼上“图书馆”的牌子 */
    sc.prims.push({ g: 'cyl', p: [2, 0.07, -28], s: [9, 0.04, 5.5], c: '#c0503a', flat: true }, { g: 'cyl', p: [2, 0.09, -28], s: [7.2, 0.04, 3.9], c: '#5fa85a', flat: true }, flat(-22, -17.5, 12, 5, '#c8935a', 0.035));
    for (const x of [-26, -18]) sc.prims.push(cyl(x, -19, 0.14, 3.0, '#455a64'), box(x, -18.5, 1.8, 0.1, 1.1, '#fafafa', 2.6), box(x, -18.3, 0.5, 0.5, 0.06, '#ff6d00', 2.9));
    sc.signs.push({ p: [-24, 8, -43.5], w: 9, h: 2.2, text: 'Reference Library', bg: '#e8e2d5', fg: '#5d4037' });
  },
  /** 集装箱堆场 + 门式吊机 */
  containers(_s, sc) {
    const cols = ['#c62828', '#1565c0', '#2e7d32', '#ef6c00', '#6a1b9a', '#00838f', '#f9a825'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) for (let k = 0; k < 2 + ((i + r) % 3); k++) sc.prims.push(box(-36 + i * 9, -22 - r * 9, 8.4, 3.4, 2.9, cols[(i * 3 + r * 5 + k) % 7], k * 2.95));
    sc.prims.push(box(-30, -34, 1.6, 1.6, 24, '#f9a825'), box(30, -34, 1.6, 1.6, 24, '#f9a825'), box(0, -34, 70, 3, 2.6, '#f9a825', 24), box(6, -34, 5, 4, 3, '#eceff1', 20.8), box(6, -34, 0.2, 0.2, 9, '#455a64', 11.8));
    sc.prims.push(box(0, -56, 90, 4, 1, '#6d6d6d'), box(-18, -56, 30, 3.4, 3.6, '#8d6e63', 1), box(16, -56, 30, 3.4, 3.6, '#546e7a', 1));
  },
  /** 工地：围挡、盖到一半的楼（一层一层的楼板和柱子）、一台塔吊、两堆沙、一间活动板房 */
  worksite(s, sc) {
    sc.prims.push(flat(0, -38, 84, 44, s.look.tone || '#c9b48a'));
    for (let i = 0; i < 6; i++) { sc.prims.push(box(-6, -42, 30, 20, 0.6, '#b9bec4', 3.6 * (i + 1))); for (const [x, z] of [[-19, -50], [7, -50], [-19, -34], [7, -34], [-6, -50], [-6, -34]]) sc.prims.push(box(x, z, 1.2, 1.2, i ? 3 : 3.6, '#9aa3ab', i ? 3.6 * i + 0.6 : 0)); }
    /* 塔吊：黄色的塔身、长臂、短臂上的配重、驾驶室、吊钩吊着一捆料 */
    sc.prims.push(box(26, -42, 1.8, 1.8, 40, '#f9a825'), box(18, -42, 44, 1.2, 1.2, '#f9a825', 40), box(37, -42, 5, 2.4, 2.4, '#6d6d6d', 37.4), box(26, -42, 3, 3, 2.6, '#eceff1', 36), box(4, -42, 0.2, 0.2, 13, '#455a64', 27), box(4, -42, 3, 1.6, 1, '#8d6e63', 26));
    for (let i = 0; i < 9; i++) if (i !== 4) sc.prims.push(box(-36 + i * 9, -15.6, 8.6, 0.3, 2.4, i % 2 ? '#1e88e5' : '#eceff1'));
    sc.prims.push(cone(-30, -26, 5, 3.4, '#d7c08a'), cone(-22, -29, 3.6, 2.4, '#bfa76f'), box(34, -24, 6, 3, 2.8, '#eceff1'), box(34, -22.4, 4, 0.2, 1.2, '#7fb0cc', 1.2));
    /* 2026-11-29：脚手架（楼正面一格一格的钢管，挂着两块绿网）、一堆钢筋、水泥袋、一台搅拌车、一台挖掘机，和几个戴安全帽的工人 */
    for (let i = 0; i < 6; i++) sc.prims.push(box(-6, -31.4, 31, 0.16, 0.16, '#6b7f5e', 3.6 * i + 2.2)); for (let k = 0; k < 7; k++) sc.prims.push(box(-21 + k * 5, -31.4, 0.16, 0.16, 22, '#6b7f5e'));
    sc.prims.push(box(-13, -31.2, 9.6, 0.08, 7, '#2e7d32', 7.4), box(2, -31.2, 9.6, 0.08, 7, '#2e7d32', 14.6));
    sc.prims.push(box(-34, -40, 9, 1.4, 0.5, '#7a3b2e'), box(-34, -41.8, 9, 1.2, 0.4, '#8d4a3a'), box(-33.6, -40.2, 9, 1.0, 0.4, '#8d4a3a', 0.5));
    for (let k = 0; k < 6; k++) sc.prims.push(box(-14 + (k % 3) * 1.1, -22 - Math.floor(k / 3) * 0.8, 1.0, 0.7, 0.3, '#b0b6bd', (k % 2) * 0.3));
    sc.prims.push(box(14, -21, 2.4, 2.4, 2.4, '#f9a825', 0.6), box(18.6, -21, 6.8, 2.4, 0.5, '#455a64', 0.6), { g: 'cyl', p: [19, 2.9, -21], s: [1.5, 4.6, 1.5], c: '#eceff1', r: [0, 0, PI / 2 - 0.22] }, box(13.4, -21, 0.1, 2.0, 0.9, '#7fb0cc', 2.0),
      ...[15, 18, 21].flatMap((x) => [-1, 1].map((k) => ({ g: 'cyl', p: [x, 0.6, -21 + k * 1.1], s: [0.6, 0.5, 0.6], c: '#22252b', r: [PI / 2, 0, 0] } as Prim))));
    sc.prims.push(box(-2, -22.6, 4.4, 0.8, 0.9, '#22252b'), box(-2, -19.8, 4.4, 0.8, 0.9, '#22252b'), box(-2, -21.2, 3.4, 2.6, 1.2, '#f9a825', 0.9), box(-2.8, -20.4, 1.4, 1.2, 1.5, '#fdd835', 2.1), box(-2.8, -19.78, 1.0, 0.06, 0.9, '#7fb0cc', 2.4),
      { g: 'box', p: [0.9, 4.0, -21.8], s: [5.2, 0.6, 0.6], c: '#f9a825', r: [0, 0, 0.75] }, { g: 'box', p: [3.6, 4.2, -21.8], s: [3.6, 0.5, 0.5], c: '#f9a825', r: [0, 0, -1.0] }, box(4.5, -21.8, 1.2, 1.0, 0.9, '#455a64', 2.0));
    for (const [x, z, c] of [[-9, -19, '#fb8c00'], [7, -24, '#fb8c00'], [9.5, -19.5, '#fdd835'], [24, -27, '#fb8c00'], [-26, -21, '#fdd835'], [30, -20, '#1e88e5']] as [number, number, string][]) sc.prims.push(...figure(x, z, c, c === '#1e88e5' ? '#f4f4f1' : '#fdd835'));
  },
  /** 火力发电厂：锅炉房、汽轮机房、两根红白相间的高烟囱、一条斜着上去的输煤栈桥、两座输电塔 */
  powerplant(s, sc) {
    const wall = s.look.tone || '#b8c0c8';
    sc.prims.push(box(-8, -44, 34, 18, 22, wall), box(-8, -34.8, 34, 0.3, 2, '#1565c0', 16), box(22, -40, 22, 14, 11, '#cfd8dc'), box(22, -32.8, 22, 0.3, 1.6, '#90a4ae', 7));
    for (const x of [-30, -40]) { sc.prims.push(cyl(x, -54, 2.4, 52, '#eceff1')); for (const y of [14, 30, 46]) sc.prims.push(cyl(x, -54, 2.55, 4, '#e53935', y)); }
    sc.prims.push({ g: 'box', p: [10, 15, -58], s: [30, 1.6, 2.4], c: '#78909c', r: [0, 0, 0.42] }, box(26, -60, 10, 8, 5, '#546e7a'));
    for (const x of [34, 42]) sc.prims.push(box(x, -24, 0.8, 0.8, 18, '#9aa5ad'), box(x, -24, 8, 0.5, 0.5, '#9aa5ad', 16), box(x, -24, 5.6, 0.5, 0.5, '#9aa5ad', 12));
  },
  /** 自来水厂：三个圆形的沉淀池（上面一座刮泥的桥）、一排滤池、后面的清水泵房 */
  waterworks(s, sc) {
    const wall = s.look.tone || '#dfe8ee';
    for (const x of [-26, 0, 26]) sc.prims.push(cyl(x, -42, 10, 2.2, '#b0bec5'), cyl(x, -42, 9, 0.3, '#4db6e6', 2.2), box(x, -42, 19, 0.6, 0.5, '#78909c', 2.7), cyl(x, -42, 0.9, 1.6, '#78909c', 2.5));
    sc.prims.push(box(0, -62, 70, 10, 7, wall), box(0, -56.8, 70, 0.3, 1.8, '#1e88e5', 4));
    for (let i = 0; i < 5; i++) sc.prims.push(box(-24 + i * 12, -23, 10, 6, 1.4, '#cfd8dc'), box(-24 + i * 12, -23, 8.6, 4.6, 0.2, '#4db6e6', 1.4));
    sc.prims.push(box(38, -25, 8, 6, 5, wall), box(38, -21.9, 5, 0.2, 2, '#7fb0cc', 1.4));
  },
  /** 核电站：两个白色圆顶、汽轮机厂房、几根输电塔 */
  reactor(_s, sc) {
    for (const x of [-16, 16]) sc.prims.push(cyl(x, -50, 11, 26, '#f1f4f6'), { g: 'dome', p: [x, 26, -50], s: [11, 9, 11], c: '#f7f9fa' }, box(x, -36, 16, 10, 12, '#dfe5ea'));
    sc.prims.push(box(0, -30, 60, 8, 8, '#cfd8dc'), box(0, -25.8, 60, 0.3, 2, '#1565c0', 5));
    for (const x of [-40, 40]) { sc.prims.push(box(x, -40, 0.8, 0.8, 22, '#9aa5ad'), box(x, -40, 9, 0.5, 0.5, '#9aa5ad', 20), box(x, -40, 6, 0.5, 0.5, '#9aa5ad', 15)); }
    sc.prims.push(box(-30, -16, 9, 5, 4.6, '#eceff1'), box(-30, -13.4, 7, 0.2, 2.4, '#7fb0cc', 1));
  },
  /** 湖：一片水、九曲桥、亭子（公园） */
  lake(_s, sc) {
    sc.prims.push({ g: 'cyl', p: [0, 0.05, -36], s: [34, 0.06, 15], c: '#4fa8d8', flat: true }, { g: 'cyl', p: [22, 0.06, -52], s: [18, 0.06, 10], c: '#4fa8d8', flat: true });
    sc.prims.push(box(-4, -36, 22, 2, 0.3, '#c8b08a', 0.7), box(-14, -36, 0.4, 0.4, 0.7, '#8d6e63'), box(6, -36, 0.4, 0.4, 0.7, '#8d6e63'), box(-4, -35.1, 22, 0.1, 0.7, '#a1887f', 1), box(-4, -36.9, 22, 0.1, 0.7, '#a1887f', 1));
    for (const [x, z] of [[-9, -22], [-5, -22], [-9, -18.4], [-5, -18.4]]) sc.prims.push(cyl(x, z, 0.16, 3.2, '#8d2f23'));
    sc.prims.push(pyr(-7, -20.2, 6.4, 5.6, 2.2, '#3e4a3d', 3.2), box(-7, -20.2, 4.6, 4, 0.3, '#bca98a'));
    for (const [x, z] of [[-34, -22], [-26, -50], [34, -24], [40, -40], [-40, -38], [8, -60], [-12, -58], [30, -62]]) sc.prims.push(...tree(x, z, 1.7));
    for (const [x, z, h] of [[-30, -84, 90], [-8, -92, 140], [16, -88, 110], [38, -90, 76]] as number[][]) sc.towers.push({ p: [x, z], w: 16, d: 16, h, tone: '#a9c9dc' });
    /* 2026-11-29：湖边的塑胶跑道、一角的健身器材（单杠、扭腰器、漫步机），遛狗的、来锻炼的人 */
    sc.prims.push(flat(0, -16.6, 84, 2.2, '#c0503a', 0.035), flat(0, -16.6, 84, 0.12, '#f4f4f1', 0.045), flat(28, -20.4, 14, 3.6, '#8d9aa3', 0.03));
    sc.prims.push(cyl(22, -20.2, 0.1, 2.4, '#1e88e5'), cyl(25, -20.2, 0.1, 2.4, '#1e88e5'), box(23.5, -20.2, 3.1, 0.12, 0.12, '#fdd835', 2.3), cyl(28.5, -20.4, 0.1, 1.1, '#fdd835'), cyl(28.5, -20.4, 0.55, 0.1, '#1e88e5', 1.1), cyl(28.5, -20.4, 0.06, 1.0, '#fdd835', 1.2), box(28.5, -20.4, 1.0, 0.1, 0.1, '#fdd835', 2.2),
      cyl(31.5, -20.2, 0.1, 1.9, '#43a047'), cyl(33.5, -20.2, 0.1, 1.9, '#43a047'), box(32.5, -20.2, 2.2, 0.12, 0.12, '#43a047', 1.8), box(32.0, -20.2, 0.12, 0.5, 1.3, '#fdd835', 0.4), box(33.0, -20.2, 0.12, 0.5, 1.3, '#fdd835', 0.4));
    sc.prims.push(...figure(-22, -16.8, '#ec407a'), ...dog(-23.6, -16.5, '#8d6e63'), ...figure(14, -16.4, '#1e88e5'), ...dog(15.4, -16.9, '#f4f4f1'), ...figure(23.5, -21.2, '#fb8c00'), ...figure(32.5, -21.3, '#5e35b1'));
  },
  /** 湖滨湿地：水边一丛一丛矮矮的树，一条木栈道伸出去，浅滩上站着几只白鹭 */
  mangrove(_s, sc) {
    for (let i = 0; i < 26; i++) { const x = -42 + i * 3.4, z = -17 - (i % 4) * 2.6; sc.prims.push({ g: 'sph', p: [x, 1.5, z], s: [2.4, 1.7, 2.2], c: i % 3 ? '#2f7d3a' : '#3c8f47' }, cyl(x, z, 0.18, 1, '#5d4037')); }
    sc.prims.push(flat(0, -36, 100, 30, '#6fae8c'), box(4, -24, 3, 22, 0.25, '#b08d57', 0.6));
    for (let z = -14; z >= -34; z -= 4) sc.prims.push(box(2.7, z, 0.2, 0.2, 0.6, '#7a5c3a'), box(5.3, z, 0.2, 0.2, 0.6, '#7a5c3a'));
    for (const [x, z] of [[-18, -32], [-14, -34], [16, -30], [24, -36], [30, -31]]) sc.prims.push(cyl(x, z, 0.05, 0.9, '#37474f'), { g: 'sph', p: [x, 1.15, z], s: [0.5, 0.36, 0.26], c: '#fafafa' }, box(x + 0.34, z, 0.1, 0.08, 0.5, '#fafafa', 1.2, [0, 0, -0.5]));
  },
  /** 一条红色的桥在山坡上绕（橡树岭公园） */
  redbridge(_s, sc) {
    sc.prims.push({ g: 'dome', p: [0, 0, -62], s: [70, 6.5, 34], c: '#57a05a' });
    for (let i = 0; i < 26; i++) { const t = i / 25, x = -46 + t * 92, z = -30 - Math.sin(t * PI * 2.5) * 9 - t * 6, y = 7 + Math.sin(t * PI) * 9; sc.prims.push(box(x, z, 4.2, 2.4, 0.5, '#d32f2f', y, [0, Math.cos(t * PI * 2.5) * 0.5, 0]), box(x, z, 4.2, 0.1, 1, '#ef5350', y + 0.5, [0, Math.cos(t * PI * 2.5) * 0.5, 0]), cyl(x, z, 0.22, y, '#f5f5f5')); }
    for (const [x, z] of [[-30, -20], [-10, -18], [14, -19], [32, -21]]) sc.prims.push(...tree(x, z, 1.4));
  },
  /** 水库：一大片水，一道坝，对面是山 */
  reservoir(_s, sc) {
    sc.prims.push({ g: 'cyl', p: [0, 0.05, -58], s: [70, 0.06, 32], c: '#4a9fce', flat: true }, box(0, -22, 96, 5, 2.4, '#b9b3a8'), box(0, -20, 96, 0.2, 0.9, '#8d8f94', 2.4), box(-30, -22, 5, 6, 5, '#eceff1', 2.4), pyr(-30, -22, 6, 7, 1.8, '#607d8b', 7.4));
    for (const [x, z, r, h] of [[-50, -104, 46, 34], [10, -112, 60, 44], [64, -100, 40, 28]] as number[][]) sc.prims.push(cone(x, z, r, h, '#3c8f47'));
    for (const x of [-40, -30, 30, 40]) sc.prims.push(...tree(x, -15.5, 1.2));
  },
  /** 农场 + 实验室：一垄垄的地、牛棚、几头牛，远处一排白色的新楼 */
  farm(_s, sc) {
    for (let i = 0; i < 8; i++) sc.prims.push(flat(-20, -18 - i * 3.2, 46, 2.2, i % 2 ? '#8bc34a' : '#c5a15a'));
    sc.prims.push(...house(24, -24, 16, 10, 6, '#b5533c', '#5d4037'), box(24, -18.8, 5, 0.2, 4, '#4e342e'), cyl(36, -26, 2.6, 11, '#cfd8dc'), { g: 'dome', p: [36, 11, -26], s: [2.6, 1.8, 2.6], c: '#b0bec5' });
    for (const [x, z] of [[8, -17], [12, -20], [15, -16], [30, -15.5]]) sc.prims.push(box(x, z, 1.9, 0.8, 0.9, '#fafafa', 0.7), box(x + 0.6, z, 0.7, 0.82, 0.5, '#212121', 0.9), box(x - 1.1, z, 0.6, 0.5, 0.5, '#fafafa', 1.2), box(x - 0.7, z - 0.25, 0.14, 0.14, 0.7, '#fafafa'), box(x + 0.7, z + 0.25, 0.14, 0.14, 0.7, '#fafafa'));
    for (const x of [-34, -12, 10, 32]) sc.prims.push(box(x, -64, 18, 12, 22 + (x % 3) * 2, '#f1f4f6'), box(x, -57.8, 18, 0.2, 2, '#7fb0cc', 8), box(x, -57.8, 18, 0.2, 2, '#7fb0cc', 15));
  },
  /** 动物园：大门、围栏、长颈鹿和大象的影子、一辆游览车 */
  zoo(_s, sc) {
    sc.prims.push(box(-10, -15, 3, 3, 8, '#8d6e63'), box(10, -15, 3, 3, 8, '#8d6e63'), box(0, -15, 26, 3, 2.4, '#4e342e', 8), cone(-10, -15, 2.6, 3, '#6b8e23', 8), cone(10, -15, 2.6, 3, '#6b8e23', 8));
    sc.prims.push(flat(0, -40, 96, 40, '#9ccc65'));
    for (let x = -44; x <= 44; x += 4) sc.prims.push(box(x, -21, 0.25, 0.25, 2.2, '#6d4c41'));
    sc.prims.push(box(0, -21, 90, 0.12, 0.12, '#6d4c41', 1.2), box(0, -21, 90, 0.12, 0.12, '#6d4c41', 2));
    for (const [x, z] of [[-24, -34], [-17, -40]]) sc.prims.push(box(x, z, 2.4, 1, 1.6, '#e0b050', 3.2), box(x - 0.9, z, 0.4, 0.4, 3.2, '#e0b050'), box(x + 0.9, z, 0.4, 0.4, 3.2, '#e0b050'), box(x - 1.5, z, 0.6, 0.6, 4.2, '#e0b050', 4.4, [0, 0, 0.35]), box(x - 2.6, z, 1, 0.5, 0.6, '#e0b050', 8.3));
    for (const [x, z] of [[18, -36], [26, -44]]) sc.prims.push(box(x, z, 4, 2.2, 2.4, '#9e9e9e', 1.5), box(x - 2.4, z, 1.4, 1.6, 1.6, '#9e9e9e', 2.4), box(x - 3.2, z, 0.4, 0.4, 2.2, '#9e9e9e', 0.4), ...[[-1.3, -0.7], [-1.3, 0.7], [1.3, -0.7], [1.3, 0.7]].map(([dx, dz]) => box(x + dx, z + dz, 0.7, 0.7, 1.5, '#8a8a8a')));
    sc.prims.push(box(-36, -28, 7, 2.6, 2.4, '#f9a825', 0.6), box(-36, -28, 7.2, 2.7, 0.2, '#fafafa', 3), cyl(-38.5, -26.6, 0.5, 0.3, '#212121', 0.2), cyl(-33.5, -26.6, 0.5, 0.3, '#212121', 0.2));
    for (const [x, z] of [[-40, -46], [-4, -50], [36, -30], [40, -52], [6, -30]]) sc.prims.push(...tree(x, z, 1.8));
  },
  /** 游乐园：过山车的轨道（一个大圈加一道坡）、跳楼机、彩色的大门 */
  coaster(_s, sc) {
    for (let i = 0; i < 28; i++) { const a = (i / 28) * PI * 2; sc.prims.push(box(-16 + Math.cos(a) * 11, -40, 2.6, 1.6, 0.5, '#e53935', 14 + Math.sin(a) * 11, [0, 0, a + PI / 2])); }
    for (let i = 0; i < 16; i++) { const t = i / 15, x = 2 + t * 40, y = 4 + Math.sin(t * PI) * 22; sc.prims.push(box(x, -40, 3, 1.6, 0.5, '#e53935', y, [0, 0, Math.cos(t * PI) * 0.9]), cyl(x, -40, 0.18, y, '#eceff1')); }
    for (const x of [-27, -5]) sc.prims.push(cyl(x, -40, 0.3, 14, '#eceff1'));
    sc.prims.push(cyl(34, -62, 1.2, 46, '#fdd835'), box(34, -62, 6, 6, 2.4, '#1e88e5', 30), cone(34, -62, 2.4, 4, '#e53935', 46));
    sc.prims.push(box(-9, -15, 2.4, 2.4, 7, '#ab47bc'), box(9, -15, 2.4, 2.4, 7, '#26c6da'), box(0, -15, 22, 2.4, 2.2, '#ffca28', 7), cone(-9, -15, 2.2, 3, '#ef5350', 7), cone(9, -15, 2.2, 3, '#ef5350', 7));
    for (const [x, c] of [[-34, '#ef5350'], [-28, '#ffee58'], [28, '#66bb6a'], [36, '#42a5f5']] as [number, string][]) sc.prims.push(cyl(x, -18, 0.05, 3.4, '#9e9e9e'), { g: 'sph', p: [x, 3.9, -18], s: [0.7, 0.85, 0.7], c });
  },
  /** 客家老村：白墙黑瓦的排屋，一座碉楼，门前一口荷塘 */
  village(s, sc) {
    const wall = s.look.tone || '#f2efe6';
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) sc.prims.push(...house(-32 + i * 12.6, -32 - r * 12, 11, 8, 5.2, wall, '#37474f'), box(-32 + i * 12.6, -27.9 - r * 12, 1.4, 0.2, 2.4, '#5d4037'));
    sc.prims.push(box(40, -44, 7, 7, 17, '#d7d0c0'), box(40, -44, 8, 8, 1, '#8d8478', 17), box(40, -40.4, 1, 0.2, 1.4, '#3e2723', 8), box(40, -40.4, 1, 0.2, 1.4, '#3e2723', 13));
    sc.prims.push({ g: 'cyl', p: [-8, 0.05, -19], s: [18, 0.06, 4.6], c: '#4f9fbd', flat: true });
    for (const [x, z] of [[-18, -19], [-10, -20.5], [-2, -18.2], [4, -19.6]]) sc.prims.push({ g: 'cyl', p: [x, 0.12, z], s: [1.1, 0.05, 1.1], c: '#4caf50', flat: true }, { g: 'sph', p: [x + 0.3, 0.45, z], s: [0.3, 0.34, 0.3], c: '#f48fb1' });
    for (const x of [-40, 24]) sc.prims.push(...tree(x, -20, 1.6));
  },
  /** 寺：一层一层往上的台基，黄墙的大殿，门前一只香炉，背后是山 */
  temple(s, sc) {
    const wall = s.look.tone || '#c9952e';
    sc.prims.push(cone(0, -140, 70, 60, '#2f7d3a'), cone(-62, -122, 46, 40, '#3c8f47'));
    for (let i = 0; i < 3; i++) sc.prims.push(box(0, -22 - i * 14, 56 - i * 8, 13, 2.2, '#b9b3a8', i * 2.2), box(0, -15.6 - i * 14, 9, 1.4, 2.2, '#9e9a90', i * 2.2 - 1.1, [0.5, 0, 0]));
    for (let i = 0; i < 3; i++) { const z = -24 - i * 14, y = 2.2 + i * 2.2, w = 26 - i * 3; sc.prims.push(box(0, z, w, 8, 6.4, wall, y), pyr(0, z, w + 5, 12, 4, '#4e342e', y + 6.4), box(0, z + 4.1, w * 0.3, 0.2, 3.6, '#7b1f16', y)); for (const x of [-w / 2 + 1, w / 2 - 1]) sc.prims.push(cyl(x, z + 4.4, 0.35, 6.4, '#8d2f23', y)); }
    sc.prims.push(cyl(12, -14.8, 1, 1.1, '#5d4037'), cyl(12, -14.8, 1.3, 0.3, '#8d6e63', 1.1), pyr(12, -14.8, 2.6, 2.6, 1, '#4e342e', 2.6), box(11, -14.8, 0.12, 0.12, 1.2, '#4e342e', 1.4), box(13, -14.8, 0.12, 0.12, 1.2, '#4e342e', 1.4));
    for (const x of [-34, -26, 26, 34]) sc.prims.push(...tree(x, -18, 1.5));
  },
  /** 山上的度假区：缆车的塔架和吊厢，一层一层的茶园，山顶一座尖顶小镇 */
  cablecar(_s, sc) {
    /* 山是一层一层的茶园梯田垒起来的 */
    for (let i = 0; i < 8; i++) sc.prims.push({ g: 'cyl', p: [0, i * 5 + 2.5, -80], s: [84 - i * 9, 5, 44 - i * 4.6], c: i % 2 ? '#7cb342' : '#558b2f' });
    for (let i = 0; i < 4; i++) { const x = -36 + i * 24, y = 10 + i * 9; sc.prims.push(box(x, -30 - i * 6, 1.2, 1.2, y, '#eceff1'), box(x, -30 - i * 6, 5, 0.5, 0.5, '#eceff1', y)); }
    sc.prims.push(box(0, -39, 76, 0.14, 0.14, '#455a64', 24.4, [0, 0.24, 0.36]));
    for (const [x, y, z] of [[-24, 14.6, -33], [0, 23.6, -39], [22, 31.8, -44.5]]) sc.prims.push(box(x, z, 2.4, 2, 2.2, '#ef5350', y - 3), box(x, z, 0.1, 0.1, 1, '#455a64', y - 0.8));
    for (const [x, c] of [[-10, '#f2cc8f'], [-2, '#e07a5f'], [6, '#f4f1de'], [14, '#81b29a']] as [number, string][]) sc.prims.push(...house(x, -80, 5, 5, 6, c, '#5d4037').map((p) => ({ ...p, p: [p.p[0], p.p[1] + 40, p.p[2]] as V3 })));
    sc.prims.push(cone(2, -84, 1.2, 8, '#5d4037', 40));
  },
  /** 海洋馆：蓝白色的圆顶馆，门口一座跃起的海豚雕塑 */
  aquarium(_s, sc) {
    sc.prims.push(cyl(0, -40, 22, 9, '#e3f2fd'), { g: 'dome', p: [0, 9, -40], s: [22, 13, 22], c: '#4fc3f7' }, box(0, -19.6, 18, 4, 6, '#eceff1'), box(0, -17.5, 10, 0.2, 4, '#0277bd', 0.4), box(0, -19.6, 22, 5, 0.6, '#0288d1', 6));
    sc.prims.push(cyl(-20, -16, 2.2, 0.8, '#b0bec5'), box(-20, -16, 0.8, 0.8, 2.8, '#4a90c2', 1.2, [0, 0, 0.5]), box(-21.2, -16, 0.7, 0.7, 1.6, '#4a90c2', 3.6, [0, 0, 1.1]), box(-19.4, -16, 0.2, 1.4, 0.7, '#4a90c2', 2.4, [0, 0, 0.5]));
    for (const x of [28, 34, 40]) sc.prims.push(...tree(x, -18, 1.3));
    for (const [x, z, r, h] of [[-66, -100, 40, 30], [70, -104, 44, 36]] as number[][]) sc.prims.push(cone(x, z, r, h, '#3c8f47'));
  },
  /** 湖边的民宿小镇：一排三层的彩色小楼，露台上撑着伞 */
  beachtown(_s, sc) {
    const cols = ['#f8bbd0', '#b3e5fc', '#fff59d', '#c8e6c9', '#ffccbc', '#d1c4e9', '#b2dfdb', '#ffe0b2'];
    for (let i = 0; i < 8; i++) { const x = -40 + i * 11.4, h = 9 + (i % 3) * 1.6; sc.prims.push(box(x, -20, 10, 9, h, cols[i]), box(x, -15.3, 7, 1.6, 0.25, '#fafafa', 3.2), box(x, -15.3, 7, 1.6, 0.25, '#fafafa', 6.2), box(x, -15.4, 2, 0.2, 2.4, '#5d4037'), cone(x + 2.4, -15, 1.3, 0.6, i % 2 ? '#ef5350' : '#42a5f5', h + 1.6), cyl(x + 2.4, -15, 0.05, 1.6, '#9e9e9e', h)); }
    for (const [x, z, r, hh] of [[-30, -90, 60, 40], [40, -84, 50, 32]] as number[][]) sc.prims.push(cone(x, z, r, hh, '#3c8f47'));
  },
  /** 山顶：一块刻着名字和海拔的石头，一座亭子，一圈栏杆（栏杆在 SpotScene 里沿着平台边画） */
  summit(_s, sc) {
    sc.prims.push(box(0, -15.4, 3, 1.4, 4.2, '#8d8478'), box(0, -15.4, 4.6, 2.6, 0.7, '#6f675c'));
    for (const [x, z] of [[19, -17], [25, -17], [19, -22], [25, -22]]) sc.prims.push(cyl(x, z, 0.22, 3.6, '#7b3f2a'));
    sc.prims.push(pyr(22, -19.5, 9.6, 8.6, 2.8, '#3e4a3d', 3.6), box(22, -19.5, 7.6, 6.6, 0.3, '#bca98a'));
    for (const [x, z] of [[-30, -16], [-22, -19], [-36, -20], [34, -16], [38, -22]]) sc.prims.push(...tree(x, z, 1.3));
    sc.prims.push(cyl(-12, -15, 0.1, 5, '#b0bec5'), box(-11, -15, 1.8, 0.05, 1.1, '#d32f2f', 3.9));
    /* 远处的山脊（山顶比它们高，所以只露出一点头） */
    for (const [x, z, r, top] of [[-260, -420, 260, 26], [120, -480, 320, 40], [420, -360, 240, 18], [-480, -200, 220, 12]] as number[][]) sc.prims.push({ g: 'cone', p: [x, top - 130, z], s: [r, 260, r], c: '#5f9f6a' });
    const extra = _s.look.extra;
    /* 云海（士嘉堡断崖）：平台外面、比脚下低一点的地方铺着一片云 */
    if (extra === 'clouds') for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; sc.prims.push({ g: 'sph', p: [Math.cos(a) * (82 + (i % 3) * 16), -2.5 - (i % 4) * 1.2, Math.sin(a) * (70 + (i % 2) * 18) - 10], s: [22 + (i % 3) * 6, 5, 16 + (i % 2) * 6], c: '#f4f7fa' }); }
    /* 大石头（卡利登山）：山顶几块叠在一起的巨石 */
    if (extra === 'rock') sc.prims.push({ g: 'sph', p: [-24, 2.6, -24], s: [5.4, 3.6, 4.6], c: '#8d8478' }, { g: 'sph', p: [-19, 1.8, -27], s: [3.6, 2.6, 3.4], c: '#9a9184' }, { g: 'sph', p: [-23, 6.2, -24.5], s: [3, 2.2, 2.8], c: '#857c70' });
    /* 观景台（厄尔贝尔斯公园）：一块悬出去的木平台，上面一架望远镜；怡陶碧谷的楼从脚下冒出头 */
    if (extra === 'deck') { sc.prims.push(box(-24, -19, 12, 9, 0.3, '#a67c52', 0.5), box(-24, -23.4, 12, 0.12, 1.1, '#6d4c41', 0.8), cyl(-22, -21.5, 0.08, 1.4, '#455a64', 0.8), box(-22, -21.5, 0.9, 0.3, 0.3, '#455a64', 2.2)); for (let i = 0; i < 7; i++) sc.towers.push({ p: [-90 + i * 30, -150 - (i % 2) * 14], w: 14, d: 14, h: 26 + ((i * 29) % 30), tone: '#9fc3d8' }); }
    /* 风筝（桑尼布鲁克）：草坡上空飘着几只 */
    if (extra === 'kites') { sc.prims.push(flat(-24, -22, 22, 14, '#8bc34a')); for (const [x, y, z, c] of [[-28, 13, -26, '#ef5350'], [-16, 17, -32, '#fdd835'], [-36, 20, -34, '#42a5f5'], [-8, 11, -22, '#ab47bc']] as [number, number, number, string][]) sc.prims.push(box(x, z, 1.6, 0.05, 1.6, c, y, [0.6, 0.78, 0]), box(x + 0.5, z + 0.6, 0.04, 0.04, 2.4, c, y - 2.6, [0.3, 0, 0.3])); }
    /* 古庙（百年公园）：红墙黑瓦的一间小殿，门口一只香炉 */
    if (extra === 'shrine') sc.prims.push(box(-24, -22, 10, 7, 4.6, '#b23a2e'), pyr(-24, -22, 13, 10, 3, '#3e3a36', 4.6), box(-24, -18.4, 2.2, 0.2, 2.8, '#5d2a20'), cyl(-24, -15.6, 0.8, 0.9, '#5d4037'), cyl(-24, -15.6, 1, 0.25, '#8d6e63', 0.9));
    /* 瀑布（红河谷）：一面石壁，中间一道白水，脚下一个水潭 */
    if (extra === 'fall') sc.prims.push(box(-25, -26, 18, 6, 15, '#7d756a'), box(-31, -24, 7, 5, 9, '#8d8478'), box(-25, -22.9, 3, 0.2, 14, '#e3f2fd', 0.6), box(-25, -22.7, 1.4, 0.2, 14, '#ffffff', 0.6), { g: 'cyl', p: [-25, 0.3, -19.4], s: [5, 0.5, 3], c: '#4fa8d8' });
  },
  /** 过日子用得着的那些楼的门脸：健身房、酒店、法院、银行、写字楼、医院、商场、网吧。extra 说是哪一种——站在门口一看就知道这是什么地方 */
  front(s, sc) {
    const tone = s.look.tone || '#dfe5ea', k = s.look.extra || '';
    const sign = (text: string, x: number, y: number, z: number, w: number, h: number, bg: string, fg: string) => sc.signs.push({ p: [x, y, z], w, h, text, bg, fg });
    const side = (a = 70, b = 96) => { sc.towers.push({ p: [-58, -50], w: 16, d: 16, h: a, tone: '#a9c3d2' }, { p: [58, -52], w: 16, d: 16, h: b, tone: '#c5bfb1' }); };
    if (k === 'gym') { /* 两层的深色盒子，一整面落地窗，腰上一道橙色的招牌，门口一道雨棚 */
      sc.prims.push(box(0, -30, 58, 20, 13, tone), box(0, -19.9, 52, 0.3, 6.4, '#8fd3f4', 1), box(0, -19.85, 58, 0.4, 2.4, '#ff7043', 9.6), box(0, -17.4, 12, 4.6, 0.4, '#263238', 4.4), cyl(-5.4, -15.6, 0.2, 4.4, '#90a4ae'), cyl(5.4, -15.6, 0.2, 4.4, '#90a4ae'));
      for (let i = 0; i < 9; i++) sc.prims.push(box(-24 + i * 6, -19.7, 0.3, 0.2, 6.4, '#455a64', 1));
      for (let i = 0; i < 6; i++) sc.prims.push(box(24 + i * 1.3, -15, 0.4, 1.6, 1, ['#f9a825', '#1e88e5', '#e53935'][i % 3]));
      sign('GoodLife Fitness', 0, 10.8, -19.6, 22, 2, '#ff7043', '#ffffff'); side();
    } else if (k === 'hotel') { /* 裙楼上面一栋高楼，门口是落客的大雨棚，停着一辆的士 */
      sc.prims.push(box(0, -28, 62, 16, 9, tone), box(0, -19.9, 40, 0.3, 4.6, '#8fd3f4', 0.6), box(0, -16.6, 24, 6, 0.6, '#8d6e63', 5.6), cyl(-10, -14.4, 0.3, 5.6, '#d7ccc8'), cyl(10, -14.4, 0.3, 5.6, '#d7ccc8'), cyl(0, -19.4, 1.6, 3.2, '#b3e5fc'));
      sc.prims.push(box(13, -15, 4.2, 1.9, 1.2, '#f9a825'), box(13, -15, 2.2, 1.7, 0.8, '#263238', 1.2), box(-30, -19.6, 0.2, 0.2, 9, '#b0bec5'), box(30, -19.6, 0.2, 0.2, 9, '#b0bec5'));
      sc.towers.push({ p: [-4, -40], w: 30, d: 16, h: 96, tone: '#d9c7a6' });
      sign('Royal York Hotel', 0, 7.4, -19.9, 16, 2, '#5d4037', '#ffe9b8'); side(60, 84);
    } else if (k === 'court') { /* 高台阶、一排柱子、平屋顶，两边是矮一些的配楼 */
      for (let i = 0; i < 3; i++) sc.prims.push(box(0, -16.5 - i * 1.2, 46 - i * 2, 2.4, 0.5 * (i + 1), '#d6cfc0'));
      sc.prims.push(box(0, -32, 56, 24, 1.5, '#d6cfc0'), box(0, -33, 52, 18, 16, tone, 1.5), box(0, -21, 48, 5, 2.4, '#cfc7b6', 13.5), box(0, -23.9, 5, 0.3, 6, '#6d4c41', 1.5), box(-36, -30, 12, 16, 10, '#ddd6c8'), box(36, -30, 12, 16, 10, '#ddd6c8'));
      for (let i = 0; i < 8; i++) sc.prims.push(cyl(-21 + i * 6, -20.6, 0.7, 12, '#f4f0e6', 1.5));
      sc.prims.push(box(26, -15.2, 6, 0.3, 3, '#2e7d32', 0.8), box(23.4, -15.2, 0.2, 0.2, 0.8, '#90a4ae'), box(28.6, -15.2, 0.2, 0.2, 0.8, '#90a4ae'));
      sign('Osgoode Hall', 0, 14.7, -18.44, 20, 1.8, '#cfc7b6', '#5d1f1a'); sign('Hearing List', 26, 3.3, -15.02, 4, 0.8, '#2e7d32', '#ffffff'); side(54, 66);
    } else if (k === 'bank') { /* 白色的方楼，腰上一道红，玻璃门，旁边是亮着蓝灯的自助银行 */
      sc.prims.push(box(0, -30, 50, 20, 18, tone), box(0, -19.85, 50, 0.4, 2.6, '#c62828', 12), box(-6, -19.9, 14, 0.3, 6, '#90caf9', 0.6), box(18, -19.8, 9, 0.5, 4.4, '#1565c0', 0.6), box(0, -18.6, 30, 3, 0.6, '#d6cfc0'));
      for (const x of [-15, 3]) sc.prims.push(box(x, -15.4, 1.2, 1.6, 0.9, '#9e9e9e'), { g: 'sph', p: [x, 1.5, -15.4], s: [0.6, 0.7, 0.8], c: '#9e9e9e' });
      sign('Bay Street Bank', 0, 13.3, -19.6, 20, 2.2, '#c62828', '#ffffff'); sign('24h ATM', 18, 3.9, -19.5, 8, 1, '#1565c0', '#ffffff'); side(80, 64);
    } else if (k === 'office') { /* 三栋玻璃楼共用一个裙楼，门口一块写着各家公司的指示牌 */
      for (const [x, z, w, h] of [[-18, -42, 16, 120], [2, -48, 18, 160], [24, -40, 15, 96]] as number[][]) sc.towers.push({ p: [x, z], w, d: w, h, tone });
      sc.prims.push(box(2, -28, 64, 12, 7, '#d9dee3'), box(2, -21.9, 24, 0.3, 5.4, '#8fd3f4', 0.6), cyl(2, -21.4, 1.8, 3.4, '#b3e5fc'), box(2, -20.4, 18, 3.4, 0.4, '#eceff1', 5), box(-27, -15, 2.4, 0.8, 6, '#37474f'));
      sign('Office Tower', 2, 6.2, -20.6, 12, 1.4, '#37474f', '#ffffff'); sign('Tower A\nTower B\nTower C', -27, 3.6, -14.56, 2.1, 4.6, '#37474f', '#ffd98a'); side(110, 72);
    } else if (k === 'hospital') { /* 白色的门诊大楼，楼上一个红十字，门诊和急诊各一道雨棚，急诊门口停着救护车 */
      sc.prims.push(box(-6, -34, 56, 20, 26, '#eef2f5'), box(30, -28, 16, 14, 14, tone), box(-24, -23.8, 2, 0.4, 7, '#e53935', 17), box(-24, -23.8, 7, 0.4, 2, '#e53935', 19.5), box(-6, -21, 20, 6, 0.6, '#ffffff', 5.4), box(30, -19.2, 12, 3.6, 0.5, '#e53935', 4.6));
      for (const y of [8, 13]) sc.prims.push(box(2, -23.9, 36, 0.3, 2, '#8fb6cc', y)); for (const x of [-14, 2]) sc.prims.push(cyl(x, -18.6, 0.3, 5.4, '#cfd8dc'));
      sc.prims.push(box(26, -15.2, 5, 2.1, 2.2, '#fafafa', 0.5), box(26, -14.13, 5, 0.04, 0.5, '#e53935', 1.3), box(26, -15.2, 0.8, 0.5, 0.3, '#1e88e5', 2.7), cyl(24.4, -14.3, 0.45, 0.3, '#212121', 0.1), cyl(27.6, -14.3, 0.45, 0.3, '#212121', 0.1));
      sign('Toronto General Hospital', 2, 21.6, -23.6, 22, 2.4, '#2e9c6a', '#ffffff'); sign('Clinics', -6, 6.6, -17.9, 5, 1.2, '#2e9c6a', '#ffffff'); sign('Emergency', 30, 5.7, -17.3, 5, 1.2, '#e53935', '#ffffff'); side(66, 58);
    } else if (k === 'mall') { /* 一个很大的盒子，一头高出一截挂着名字，中间是玻璃中庭，墙上一块大屏 */
      sc.prims.push(box(0, -36, 84, 30, 20, '#e9e4da'), box(-26, -36, 26, 31, 24, tone), box(8, -20.8, 30, 0.4, 14, '#9cc4d8', 0.6), box(8, -18.6, 18, 4, 0.5, '#ffffff', 5.6), cyl(0.5, -17.2, 0.3, 5.6, '#cfd8dc'), cyl(15.5, -17.2, 0.3, 5.6, '#cfd8dc'));
      for (let i = 0; i < 5; i++) sc.prims.push(box(-38 + i * 19, -14.6, 0.5, 0.5, 0.9, '#f9a825'));
      sign('Eaton Centre', -26, 21.2, -20.44, 22, 2.6, tone, '#ffffff'); sign('Cinema · Hot Pot · Arcade\nWeekend Member Day', 32, 11, -20.9, 16, 7, '#1c2530', '#ffd98a'); side(88, 110);
    } else if (k === 'market') { /* 菜市场：一个绿顶的大棚，四面敞着，底下一排排摊子，门口停着送货的三轮车 */
      sc.prims.push(flat(0, -27, 66, 24, '#b8c4cc'), box(0, -27, 64, 22, 0.6, tone, 7), box(0, -15.9, 64, 0.4, 2.2, tone, 5.4), box(0, -38.2, 64, 0.5, 7, '#e0d6c3'));
      for (const x of [-31, -15.5, 0, 15.5, 31]) for (const z of [-16.4, -37.6]) sc.prims.push(cyl(x, z, 0.3, 7, '#cfd8dc'));
      for (let i = 0; i < 6; i++) { const x = -26 + i * 10.4; for (const z of [-21, -30]) sc.prims.push(box(x, z, 8, 3, 1, '#8d6e63'), box(x - 2.4, z, 2.2, 2.2, 0.7, ['#43a047', '#e53935', '#fb8c00'][(i + (z < -25 ? 1 : 0)) % 3], 1), box(x, z, 2.2, 2.2, 0.7, ['#7cb342', '#fdd835', '#f4f4f1'][i % 3], 1), box(x + 2.4, z, 2.2, 2.2, 0.7, ['#e53935', '#43a047', '#8e24aa'][i % 3], 1)); }
      sc.prims.push(box(27, -14.6, 3.4, 1.6, 1.2, '#1565c0', 0.5), box(25.6, -14.6, 0.5, 1.4, 1.6, '#263238', 0.5), cyl(26, -13.9, 0.45, 0.3, '#212121', 0.1), cyl(28.2, -13.9, 0.45, 0.3, '#212121', 0.1));
      sign('Food market', 0, 6.5, -15.65, 14, 1.8, tone, '#ffffff'); side(52, 64);
    } else if (k === 'spa') { /* 洗浴中心：米黄色的楼，暗红的檐，门口两盏红灯笼，楼顶冒着白汽 */
      sc.prims.push(box(0, -30, 56, 20, 12, tone), box(0, -30, 58, 22, 1, '#8d1c1c', 12), box(0, -19.9, 10, 0.3, 5.4, '#5d4037', 0.6), box(0, -18.6, 16, 3, 0.5, '#8d1c1c', 6.2), cyl(-6.6, -17.4, 0.25, 6.2, '#d7ccc8'), cyl(6.6, -17.4, 0.25, 6.2, '#d7ccc8'));
      for (const x of [-9, 9]) sc.prims.push({ g: 'sph', p: [x, 5.2, -17.4], s: [0.8, 1, 0.8], c: '#e53935', glow: true });
      for (const [x, y, z] of [[-12, 16, -30], [-4, 18, -32], [6, 16.5, -29], [14, 17.6, -31]]) sc.prims.push({ g: 'sph', p: [x, y, z], s: [3.4, 2.2, 3], c: '#f7fbff' });
      for (const x of [-22, 22]) sc.prims.push(box(x, -15.6, 10, 0.3, 1.8, '#6b8e23', 0.4));
      sign('Spa & Sauna', 0, 9.2, -19.9, 24, 2.2, '#8d1c1c', '#ffe9b8'); side(64, 78);
    } else if (k === 'museum') { /* 博物馆：一栋宽而矮的石头色的楼，一道台阶上去是玻璃门廊，门口挂着几面展览的旗子 */
      sc.prims.push(box(0, -34, 70, 24, 14, tone), box(0, -34, 72, 26, 1.2, '#bfb8a8', 14), box(0, -20.4, 40, 3.6, 1, '#cfc7b6'), box(0, -21.9, 18, 0.3, 8, '#8fbdd6', 1));
      for (const [x, c] of [[-26, '#c62828'], [-20, '#1565c0'], [20, '#2e7d32'], [26, '#f9a825']] as [number, string][]) sc.prims.push(box(x, -21.8, 3.2, 0.2, 9, c, 3));
      sign('Royal Ontario Museum', 0, 11.6, -21.9, 22, 2, '#3e2a20', '#ffe9b8'); side(58, 72);
    } else { /* 网吧：一排临街的铺面，中间那家是深蓝色的门脸和霓虹招牌，门口停着一排电动车，楼上是出租屋 */
      const cols = ['#d7ccc8', '#cfd8dc', tone, '#e0d6c3', '#c8d6c5'];
      [-28, -14, 0, 14, 28].forEach((x, i) => sc.prims.push(box(x, -22, 13.6, 12, 9 + (i % 3) * 1.5, cols[i]), box(x, -15.9, 12, 0.3, 1.4, i === 2 ? '#1a1f4d' : ['#c62828', '#2e7d32', '#000000', '#12a05c', '#ef6c00'][i], 3.4), box(x, -15.95, 6, 0.2, 3, i === 2 ? '#3fd0ff' : '#455a64', 0.4)));
      sc.prims.push(box(-20, -42, 30, 18, 26, '#d7ccc8'), box(18, -44, 34, 18, 30, '#cfd8dc'), box(0, -15.85, 12, 0.3, 0.3, '#ff3ea5', 5));
      for (let i = 0; i < 6; i++) sc.prims.push(box(22 + i * 1.3, -14.6, 0.5, 1.6, 1, ['#f9a825', '#1e88e5', '#e53935', '#43a047'][i % 4]));
      sign('Gaming Lounge · Esports', 0, 4.1, -15.7, 11.6, 1.3, '#1a1f4d', '#3fd0ff'); sign('Shawarma & Falafel', -14, 4.1, -15.7, 11.6, 1.3, '#2e7d32', '#ffffff'); sign('Convenience 24H', 14, 4.1, -15.7, 11.6, 1.3, '#12a05c', '#ffffff'); side(46, 58);
    }
  },
  /** 住宅小区：四栋高层围着一个花园——喷泉、草坪、花坛、小路；门口是门禁道闸和岗亭，一边是地下车库的入口 */
  estate(s, sc) {
    const tone = s.look.tone || '#e8dcc8';
    for (const [x, z, h] of [[-30, -50, 96], [-10, -58, 118], [12, -58, 108], [32, -50, 90]] as number[][]) sc.towers.push({ p: [x, z], w: 15, d: 15, h, tone });
    sc.prims.push(flat(0, -29, 76, 26, '#7cb86a'), flat(0, -29, 3, 26, '#d9cdb8', 0.04), flat(0, -29, 76, 3, '#d9cdb8', 0.045));
    sc.prims.push(cyl(0, -29, 5, 0.6, '#b0bec5'), { g: 'cyl', p: [0, 0.64, -29], s: [4.4, 0.06, 4.4], c: '#4fa8d8' }, cyl(0, -29, 0.5, 2.2, '#cfd8dc'), { g: 'sph', p: [0, 2.6, -29], s: [1.0, 0.7, 1.0], c: '#e3f6ff' }, { g: 'sph', p: [0, 1.5, -29], s: [1.8, 0.4, 1.8], c: '#e3f6ff' });
    for (const [x, z, c] of [[-20, -22, '#ec407a'], [20, -22, '#fdd835'], [-20, -36, '#fb8c00'], [20, -36, '#ab47bc']] as [number, number, string][]) sc.prims.push(cyl(x, z, 2.4, 0.4, '#8d6e63'), { g: 'sph', p: [x, 0.7, z], s: [2.1, 0.5, 2.1], c });
    for (const [x, z] of [[-34, -24], [34, -24], [-34, -38], [34, -38], [-10, -40], [10, -40]]) sc.prims.push(...tree(x, z, 1.4));
    /* 门禁：两根门柱、一道横梁、车行的栏杆、人行的道闸，旁边是岗亭和保安 */
    sc.prims.push(box(-7, -15, 1.6, 1.6, 5, tone), box(7, -15, 1.6, 1.6, 5, tone), box(0, -15, 16, 1.2, 0.9, '#b08968', 5), box(3.2, -15.2, 6, 0.16, 0.16, '#f4f4f1', 1.1), box(3.2, -15.2, 6, 0.1, 0.1, '#e53935', 1.26), box(-3, -15, 0.3, 1.2, 1.1, '#cfd3d8'), box(-4.6, -15, 0.3, 1.2, 1.1, '#cfd3d8'));
    sc.prims.push(box(10.5, -16.5, 2.6, 2.6, 2.8, '#eceff1'), box(10.5, -15.14, 1.8, 0.1, 1.0, '#7fb0cc', 1.2), pyr(10.5, -16.5, 3.4, 3.4, 0.9, '#b08968', 2.8), ...figure(8.6, -14.6, '#1a237e', '#1a237e'), ...figure(-12, -18, '#ec407a'), ...dog(-13.4, -18.4, '#f4f4f1'), ...figure(4, -24, '#43a047'));
    /* 地下车库的入口：一道往下的坡、三面矮墙、顶上的雨棚、蓝色的 P 牌 */
    sc.prims.push(box(-28, -18.5, 8, 9, 0.5, '#4a4f57'), box(-28, -22.4, 9, 1, 3.2, '#b0bec5'), box(-32.3, -18.5, 0.5, 9, 3.2, '#b0bec5'), box(-23.7, -18.5, 0.5, 9, 3.2, '#b0bec5'), box(-28, -18.5, 9.4, 9.4, 0.3, '#78909c', 3.2), box(-28, -13.7, 1.6, 0.2, 1.6, '#1565c0', 3.6));
    sc.signs.push({ p: [0, 6.9, -14.3], w: 9, h: 1.5, text: 'Humber Bay Shores', bg: '#b08968', fg: '#fff7e6' });
  },
  /** 社区球场：两块篮球场（一绿一红）、四个篮架、一圈围网、两根灯杆、场边一张长椅和一排自行车，背后是居民楼 */
  ballcourt(_s, sc) {
    sc.prims.push(flat(-17, -28, 28, 17, '#2e7d5b'), flat(17, -28, 28, 17, '#c0563c'), flat(-17, -28, 0.3, 17, '#ffffff', 0.05), flat(17, -28, 0.3, 17, '#ffffff', 0.05));
    for (const cx of [-17, 17]) for (const sd of [-1, 1]) { const x = cx + sd * 12.6; sc.prims.push(cyl(x, -28, 0.16, 3.4, '#cfd8dc'), box(x - sd * 0.5, -28, 0.12, 1.9, 1.2, '#fafafa', 2.9), box(x - sd * 0.95, -28, 0.7, 0.7, 0.08, '#ff7043', 3.05)); }
    sc.prims.push(box(0, -38, 66, 0.15, 4, '#b0bec5'), box(-33, -29, 0.15, 18, 4, '#b0bec5'), box(33, -29, 0.15, 18, 4, '#b0bec5'));
    for (const x of [-30, 30]) sc.prims.push(cyl(x, -37, 0.22, 10, '#90a4ae'), { g: 'box', p: [x, 10.2, -36.6], s: [2.4, 0.5, 1], c: '#fff7d6', glow: true });
    sc.prims.push(...bench(0, -16.4)); for (let i = 0; i < 5; i++) sc.prims.push(box(22 + i * 1.3, -15, 0.4, 1.6, 1, ['#f9a825', '#1e88e5', '#e53935'][i % 3]));
    for (const [x, z, h] of [[-30, -60, 54], [-8, -66, 70], [16, -62, 60], [38, -64, 48]] as number[][]) sc.towers.push({ p: [x, z], w: 16, d: 14, h, tone: '#c5bfb1' });
  },
  /** 湖边的露营地：一片沙滩、几顶帐篷、一堆篝火、靠在架子上的冲浪板、一串小灯，远处是山 */
  camp(_s, sc) {
    sc.prims.push(flat(0, -26, 100, 28, '#e9d9a8'));
    ([[-26, -20, '#ef6c00'], [-16, -27, '#1e88e5'], [-4, -21, '#43a047'], [8, -28, '#fdd835'], [20, -22, '#e53935'], [30, -29, '#8e24aa']] as [number, number, string][]).forEach(([x, z, c]) => sc.prims.push(pyr(x, z, 4.4, 4.4, 2.8, c), box(x, z + 2.25, 1.2, 0.1, 1.6, '#263238')));
    sc.prims.push(cyl(2, -15.2, 0.9, 0.3, '#5d4037'), { g: 'cone', p: [2, 1, -15.2], s: [0.6, 1.4, 0.6], c: '#ff8a3d', glow: true });
    sc.prims.push(box(-36, -16, 5, 0.3, 0.2, '#8d6e63', 1.6), box(-38.3, -16, 0.2, 0.2, 1.6, '#8d6e63'), box(-33.7, -16, 0.2, 0.2, 1.6, '#8d6e63'));
    for (let i = 0; i < 4; i++) sc.prims.push(box(-37.6 + i * 1.1, -15.7, 0.6, 0.12, 2.4, ['#00acc1', '#ffb300', '#ec407a', '#f4f4f1'][i], 0.1, [0.22, 0, 0]));
    for (const x of [-12, 14]) sc.prims.push(cyl(x, -15.4, 0.1, 3.6, '#8d6e63')); for (let i = 0; i < 9; i++) sc.prims.push({ g: 'sph', p: [-10 + i * 2.75, 3.4 - Math.sin((i / 8) * PI) * 0.5, -15.4], s: [0.2, 0.2, 0.2], c: '#ffe082', glow: true });
    for (const [x, z, r, h] of [[-60, -96, 50, 34], [30, -110, 64, 46], [84, -92, 44, 30]] as number[][]) sc.prims.push(cone(x, z, r, h, '#3c8f47'));
  },
  /** 路口的巨幅画板（TORONTO 字牌那块牌子）：只画牌子、天空和楼群的剪影，不画人像 */
  portrait(_s, sc) {
    sc.prims.push(box(0, -22, 34, 1.4, 16, '#eceff1', 2.4), box(-13, -22, 1.6, 1.6, 2.4, '#9aa5ad'), box(13, -22, 1.6, 1.6, 2.4, '#9aa5ad'), box(0, -21, 40, 6, 1.2, '#b9b3a8'));
    for (let i = 0; i < 14; i++) sc.prims.push({ g: 'sph', p: [-17 + i * 2.6, 1.6, -18.6], s: [1.1, 0.8, 1], c: ['#e53935', '#fdd835', '#ec407a'][i % 3] });
    for (const [x, z, h] of [[-40, -60, 110], [-16, -70, 150], [14, -64, 96], [40, -62, 128]] as number[][]) sc.towers.push({ p: [x, z], w: 16, d: 16, h, tone: '#9fbfd3' });
    sc.signs.push({ p: [0, 10.4, -21.25], w: 33, h: 15, text: 'Diversity\nOur Strength', bg: '#4a90c2', fg: '#ffffff' });
  },
  /** 标语牌：多元就是力量，来了就是邻居 */
  slogan(_s, sc) {
    sc.prims.push(box(-9, -18, 1.2, 1.2, 5, '#8d949b'), box(9, -18, 1.2, 1.2, 5, '#8d949b'), box(0, -18, 28, 0.9, 8.6, '#eceff1', 5), box(0, -18, 34, 5, 0.8, '#b9b3a8'));
    sc.signs.push({ p: [0, 9.3, -17.5], w: 27, h: 7.8, text: 'Diversity Our Strength\nYou\'re a neighbour now', bg: '#c62828', fg: '#fff3c4' });
    for (const [x, z, h] of [[-34, -50, 60], [-10, -58, 84], [16, -52, 70], [38, -56, 54]] as number[][]) sc.towers.push({ p: [x, z], w: 15, d: 15, h, tone: '#b7cbd6' });
    for (const x of [-24, 24]) sc.prims.push(...tree(x, -16, 1.4));
  },
};

/** 一个地标的全部布景 */
export function sceneryOf(s: Spot): Scenery {
  const sc: Scenery = { prims: common(s), signs: [], towers: [], ground: s.kind === 'park' ? 'grass' : s.kind === 'hill' ? 'summit' : s.kind === 'shore' || s.look.sea ? 'shore' : 'plaza' };
  if (s.look.feat && FEATS[s.look.feat]) FEATS[s.look.feat](s, sc);
  /* 城里的地标：远处再补一排楼当天际线（放在所有布景的后面和广场南边的马路对面） */
  if (s.kind === 'tower' || s.kind === 'hall' || s.kind === 'mark') {
    for (let i = 0; i < 8; i++) sc.towers.push({ p: [-126 + i * 36, -168 - (i % 3) * 8], w: 18, d: 18, h: 64 + ((i * 37) % 70), tone: i % 2 ? '#a9c3d2' : '#c5bfb1' });
    if (!s.look.sea) for (let i = 0; i < 6; i++) sc.towers.push({ p: [-100 + i * 40, 74 + (i % 2) * 8], w: 18, d: 18, h: 50 + ((i * 53) % 60), tone: i % 2 ? '#c5bfb1' : '#a9c3d2' });
  }
  /* 山顶的石头上刻名字和海拔 */
  if (s.kind === 'hill') { const alt = s.facts.find(([k]) => k === 'Elevation'); sc.signs.push({ p: [0, 2.9, -14.66], w: 2.6, h: 3, text: s.name.replace('Park', '') + (alt ? '\n' + alt[1] : ''), bg: '#8d8478', fg: '#b71c1c' }); }
  const margin = PLAZA.z - originalEdge;
  for (const part of sc.prims) part.p[2] += Math.sign(part.p[2]) * margin;
  for (const sign of sc.signs) sign.p[2] += Math.sign(sign.p[2]) * margin;
  for (const tower of sc.towers) tower.p[1] += Math.sign(tower.p[1]) * margin;
  return sc;
}
export const FEAT_NAMES = Object.keys(FEATS);
