// 形象编码：一个人的长相是一个整数，这里管它怎么拼、怎么拆、怎么随机一个。纯算术，不碰界面；服务器那一份是 server/looks.mjs，测试对着查两边是不是一样。
// 低五位是原来就有的（算法一个字没改，从 Person.tsx 搬过来）：肤色 + 上衣×10 + 裤子×100 + 发色×1000 + 性别×10000（0 男 1 女）。
// 2026-11-27 在性别上面加了四位：眼睛×100000 + 发型×1000000 + 脸上×10000000 + 帽子×100000000。
// 新四位是 0 就是原来的样子，所以老存档、街坊、工服（只动十位）解出来都和以前一样。新四位超出范围的按 0 算；原来五位还是老的取余办法。
// 最大 999,999,999，小于 2 的 31 次方；×10 亿那一位留着不用。

/** 眼睛的颜色。第 0 个是模型原样的近黑，不另外上色，这里的色值只给色块看；整只眼睛是一个颜色，没有眼白，所以只给深色 */
export const EYE_COLORS: string[] = ['#272727', '#3b2416', '#6b4423', '#3d5a73', '#2f5d46', '#0a0a0a'];
/** 眼睛颜色的叫法（给读屏和色块的说明用） */
export const EYE_NAMES: string[] = ['As is', 'Dark brown', 'Light brown', 'Grey-blue', 'Dark green', 'Black'];
/** 发型。第 0 个是模型原样；寸头只靠上色，其余的是挂在头上的小件 */
export const HAIR_STYLES: string[] = ['As is', 'Buzz cut', 'Ponytail', 'Bun', 'Bangs', 'Fluffy', 'Pigtails'];
/** 脸上戴的 */
export const FACE_WEAR: string[] = ['None', 'Black frames', 'Round glasses', 'Sunglasses', 'Face mask'];
/** 头上戴的 */
export const HEAD_WEAR: string[] = ['None', 'Ball cap', 'Bucket hat', 'Toque', 'Headphones'];

/** 一个人的长相。新加的四项可以不写，不写就是 0（原样、不戴） */
export type Look = { skin: number; shirt: number; pants: number; hair: number; sex: number; /** 眼睛颜色 */ eye?: number; /** 发型 */ cut?: number; /** 脸上戴的 */ face?: number; /** 头上戴的 */ hat?: number;
  /** Shape sliders from the avatar creator, each a whole number from -4 to 4 (0 = the model as it is): head size, face width, chin length, height, build */
  hs?: number; fw?: number; ch?: number; ht?: number; bd?: number };
/** The five shape sliders: key, the digit it lives in, its name and what the two ends mean */
export const SHAPES: { k: 'hs' | 'fw' | 'ch' | 'ht' | 'bd'; at: number; name: string; lo: string; hi: string; tab: 'head' | 'body' }[] = [
  { k: 'hs', at: 1e9, name: 'Head size', lo: 'Small', hi: 'Large', tab: 'head' }, { k: 'fw', at: 1e10, name: 'Cheeks', lo: 'Hollow', hi: 'Full', tab: 'head' }, { k: 'ch', at: 1e11, name: 'Chin length', lo: 'Short', hi: 'Long', tab: 'head' },
  { k: 'ht', at: 1e12, name: 'Height', lo: 'Short', hi: 'Tall', tab: 'body' }, { k: 'bd', at: 1e13, name: 'Build', lo: 'Slim', hi: 'Broad', tab: 'body' },
];
/* a slider value -4..4 is stored as one digit: 0 = untouched, otherwise value + 5 (so 5 also means 0) */
const shapeDigit = (v: number | undefined) => (typeof v === 'number' && Number.isInteger(v) && v !== 0 && v >= -4 && v <= 4 ? v + 5 : 0);
const shapeOf = (n: number, at: number) => { const d = Math.floor(n / at) % 10; return d ? d - 5 : 0; };
/** 拆出来的长相：九项都有 */
export type FullLook = Required<Look>;

/* 新四位各自最大到几，跟着上面四张表走 */
const EYE_MAX = EYE_COLORS.length - 1, CUT_MAX = HAIR_STYLES.length - 1, FACE_MAX = FACE_WEAR.length - 1, HAT_MAX = HEAD_WEAR.length - 1;
/* 拼的时候：新四项不是 1 到最大值之间的整数就按 0，免得进位弄脏别的位 */
const part = (v: number | undefined, max: number) => (typeof v === 'number' && Number.isInteger(v) && v > 0 && v <= max ? v : 0);
/* 拆的时候：取出那一位，超出范围的（连同负数、NaN）按 0 */
const digit = (n: number, at: number, max: number) => { const d = Math.floor(n / at) % 10; return d > 0 && d <= max ? d : 0; };

export const packLook = (l: Look) => l.skin + l.shirt * 10 + l.pants * 100 + l.hair * 1000 + (l.sex ? 10000 : 0) + part(l.eye, EYE_MAX) * 100000 + part(l.cut, CUT_MAX) * 1000000 + part(l.face, FACE_MAX) * 10000000 + part(l.hat, HAT_MAX) * 100000000
  + SHAPES.reduce((a, s) => a + shapeDigit(l[s.k]) * s.at, 0);
export const unpackLook = (n: number): FullLook => ({ skin: (n % 10) % 6, shirt: Math.floor(n / 10) % 10, pants: Math.floor(n / 100) % 10 % 6, hair: Math.floor(n / 1000) % 10 % 6, sex: Math.floor(n / 10000) % 2, eye: digit(n, 100000, EYE_MAX), cut: digit(n, 1000000, CUT_MAX), face: digit(n, 10000000, FACE_MAX), hat: digit(n, 100000000, HAT_MAX),
  hs: shapeOf(n, 1e9), fw: shapeOf(n, 1e10), ch: shapeOf(n, 1e11), ht: shapeOf(n, 1e12), bd: shapeOf(n, 1e13) });

/**
 * 随机一个长相。rnd 每次给一个 0 到 1 之间的数（Math.random 就行）。
 * first 为真是第一次打开建角色那一页：发色只在黑、深棕、棕里取，新的四样都不戴，先给一个干净的样子，没人一上来是灰头发。
 * 否则新的四样也一起随机，眼镜和帽子各有一半机会不戴。
 */
export function randomLook(rnd: () => number, first = false): number {
  /* 坏的随机数（1、负数、NaN）按 0 算，免得拼出范围外的数 */
  const to = (n: number) => { const u = rnd(); return u >= 0 && u < 1 ? Math.floor(u * n) : 0; };
  const half = (n: number) => { const u = rnd(); return u >= 0.5 && u < 1 ? 1 + Math.floor((u - 0.5) * 2 * n) : 0; };
  /* 前五项的顺序和原来建角色页里的随机按钮一样 */
  const base = { skin: to(6), shirt: to(10), pants: to(6), hair: to(first ? 3 : 6), sex: rnd() < 0.5 ? 1 : 0 };
  if (first) return packLook(base);
  return packLook({ ...base, eye: to(EYE_MAX + 1), cut: to(CUT_MAX + 1), face: half(FACE_MAX), hat: half(HAT_MAX) });
}

/**
 * 第 i 个顶点是不是跟着这根骨头走：它压在这根骨头上的权重占了一半以上。
 * joints、weights 是模型的 skinIndex、skinWeight，每个顶点四个数排成一排。
 * 用处：男模型的「Eyes」材质里，眼睛和鞋是同一种材质，给眼睛上色时只染跟着 Head 走的那些顶点，鞋不受影响。
 */
export function onBone(joints: ArrayLike<number>, weights: ArrayLike<number>, i: number, bone: number): boolean {
  let on = 0, all = 0;
  for (let k = 0; k < 4; k++) { const w = weights[i * 4 + k] || 0; all += w; if (joints[i * 4 + k] === bone) on += w; }
  return all > 0 && on * 2 >= all;
}
