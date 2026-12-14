// 形象那个整数到了服务器要过一遍，存下来的一定是合法的：不是数字的按 0，新加的四位超出范围的清零，原来五位按网页那边同样的取余办法收拢。
// 编码（和 app/lookCode.ts 是同一套）：肤色 + 上衣×10 + 裤子×100 + 发色×1000 + 性别×10000 + 眼睛×100000 + 发型×1000000 + 脸上×10000000 + 帽子×100000000。
// 算出来必须和 app/lookCode.ts 的 packLook(unpackLook(n)) 一模一样，app/lookCode.test.ts 对着查。服务器引不了 .ts，所以这里另写一份；不引任何 node: 模块。

/** 形象整数最大到这儿（九位）。小于 2 的 31 次方；×10 亿那一位留着不用 */
export const LOOK_MAX = 99999999999999; /* five more digits above the ninth: the avatar creator's shape sliders (head size, cheeks, chin, height, build) */

/**
 * @param {unknown} n 客户端报上来的形象
 * @returns {number} 一个合法的形象整数
 */
export function normLook(n) {
  /* 不是数字、负数、NaN、大过九位的：没有哪个真的形象长这样，一律按默认的 0（0 和 -0 也从这里走，免得算出一个 -0） */
  if (typeof n !== 'number' || !(n > 0) || n > LOOK_MAX) return 0;
  const v = Math.floor(n), d = (at) => Math.floor(v / at) % 10, extra = (at, max) => (d(at) <= max ? d(at) : 0);
  return d(1) % 6 + d(10) * 10 + (d(100) % 6) * 100 + (d(1000) % 6) * 1000 + (d(10000) % 2) * 10000 + extra(1e5, 5) * 1e5 + extra(1e6, 6) * 1e6 + extra(1e7, 4) * 1e7 + extra(1e8, 4) * 1e8
    + [1e9, 1e10, 1e11, 1e12, 1e13].reduce((a, at) => a + (d(at) === 5 ? 0 : d(at)) * at, 0); /* shape sliders: any digit is fine; 5 means the same as 0 */
}
