// 加拿大国旗（枫叶旗）的画法（纯数据，能单独测）。多伦多版：市政厅前面升的是枫叶旗。
//   旗面长宽比 2:1；左右两条红边各占旗长的四分之一，中间一块白的是个正方形；
//   正中一片红色的枫叶：十一个尖，左右对称，叶柄朝下。
// 国旗要画对、挂正：不拿它做装饰图案，也不印在广告上。

/** 旗面的长、宽各多少小方格 */
export const FLAG_W = 40, FLAG_H = 20;
export const FLAG_RED = '#D80621', FLAG_WHITE = '#FFFFFF';
/** 两条红边各多宽（小方格）：旗长的四分之一 */
export const BAND = FLAG_W / 4;
/** 枫叶右半边的轮廓，从叶尖顺着右边走到叶柄的右下角。坐标照标准图样（旗面 9600 × 4800，原点在旗面正中，往右、往下是正） */
const HALF: [number, number][] = [
  [0, -2000], [332, -1348], [423, -1321], [750, -1510], [546, -458], [657, -401], [1080, -855], [1185, -608], [1258, -570],
  [1800, -685], [1614, -113], [1648, -34], [1860, 65], [919, 827], [899, 900], [1015, 1220], [156, 1069], [45, 1167], [90, 2030],
];
/** 标准图样里一个小方格多大（9600 / 40） */
const UNIT = 9600 / FLAG_W;
/** 整片枫叶的轮廓（小方格，从旗面左上角量）：右半边从叶尖走到叶柄，左半边照着镜像走回叶尖 */
export const LEAF: [number, number][] = [
  ...HALF.map(([x, y]): [number, number] => [FLAG_W / 2 + x / UNIT, FLAG_H / 2 + y / UNIT]),
  ...HALF.slice(1).reverse().map(([x, y]): [number, number] => [FLAG_W / 2 - x / UNIT, FLAG_H / 2 + y / UNIT]),
];
/** 把国旗画到一块画布上（宽 w 像素，高是宽的一半） */
export function drawFlag(g: CanvasRenderingContext2D, w: number): void {
  const u = w / FLAG_W, h = u * FLAG_H;
  g.fillStyle = FLAG_WHITE; g.fillRect(0, 0, w, h);
  g.fillStyle = FLAG_RED; g.fillRect(0, 0, BAND * u, h); g.fillRect(w - BAND * u, 0, BAND * u, h);
  g.beginPath(); LEAF.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u))); g.closePath(); g.fill();
}
