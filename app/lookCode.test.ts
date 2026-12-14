// 形象编码的测试（app/lookCode.ts、server/looks.mjs）：加了四位以后，老的长相一个都不能变；新四位来回不走样；服务器那份和网页这份算出来一样。
// 运行：npx tsx --test app/lookCode.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { EYE_COLORS, EYE_NAMES, FACE_WEAR, HAIR_STYLES, HEAD_WEAR, SHAPES, onBone, packLook, randomLook, unpackLook, type Look } from './lookCode';
import { LOOK_MAX, normLook } from '../server/looks.mjs';

type Old = { skin: number; shirt: number; pants: number; hair: number; sex: number };
/* 加新位之前的老公式，原样抄在这里当尺子（2026-11-27 以前 Person.tsx 的第 19、20 行）。以后谁动了 lookCode.ts 里那五位，这里会报 */
const oldPack = (l: Old) => l.skin + l.shirt * 10 + l.pants * 100 + l.hair * 1000 + (l.sex ? 10000 : 0);
const oldUnpack = (n: number): Old => ({ skin: (n % 10) % 6, shirt: Math.floor(n / 10) % 10, pants: Math.floor(n / 100) % 10 % 6, hair: Math.floor(n / 1000) % 10 % 6, sex: Math.floor(n / 10000) % 2 });
const five = (l: Look): Old => ({ skin: l.skin, shirt: l.shirt, pants: l.pants, hair: l.hair, sex: l.sex });
/** 一个数是不是合法的形象：九位都在各自的范围里，没有多出来的位 */
const legal = (n: number) => { const l = unpackLook(n); return Number.isInteger(n) && n >= 0 && n <= LOOK_MAX && packLook(l) === n && l.skin <= 5 && l.shirt <= 9 && l.pants <= 5 && l.hair <= 5 && l.sex <= 1 && l.eye <= 5 && l.cut <= 6 && l.face <= 4 && l.hat <= 4; };
/* 几个老的长相（五位都在范围里）：默认的 4321、全 0、每位最大、女的全 0、随手一个 */
const BASES = [4321, 0, 15595, 10000, 2345];
/** 把新四位的每一种搭配走一遍 */
const eachExtra = (f: (eye: number, cut: number, face: number, hat: number) => void) => { for (let eye = 0; eye <= 5; eye++) for (let cut = 0; cut <= 6; cut++) for (let face = 0; face <= 4; face++) for (let hat = 0; hat <= 4; hat++) f(eye, cut, face, hat); };
/** 固定种子的随机数，每次跑出来都一样 */
const seeded = (seed: number) => { let s = seed; return () => (s = (s * 48271) % 2147483647) / 2147483647; };
/** The five shape sliders (digits at 1e9..1e13), all untouched */
const FLAT = { hs: 0, fw: 0, ch: 0, ht: 0, bd: 0 };

test('0 到 19999 每个数：原来五项和老公式解出来一样，新四项都是 0', () => {
  for (let n = 0; n <= 19999; n++) {
    const l = unpackLook(n); assert.deepEqual(l, { ...oldUnpack(n), eye: 0, cut: 0, face: 0, hat: 0, ...FLAT }, '第 ' + n + ' 号变了');
    assert.equal(packLook(oldUnpack(n)), oldPack(oldUnpack(n)), '不写新四项时，拼出来和老公式一样');
  }
  assert.deepEqual(unpackLook(4321), { skin: 1, shirt: 2, pants: 3, hair: 4, sex: 0, eye: 0, cut: 0, face: 0, hat: 0, ...FLAT }); assert.equal(packLook({ skin: 1, shirt: 2, pants: 3, hair: 4, sex: 1 }), 14321);
  for (const b of BASES) assert.equal(oldPack(oldUnpack(b)), b);
});

test('四张表：眼睛 6 种、发型 7 种、脸上 5 种、帽子 5 种，叫法和色值照定稿；合起来 4,536,000 种长相', () => {
  assert.deepEqual(EYE_COLORS.slice(1), ['#3b2416', '#6b4423', '#3d5a73', '#2f5d46', '#0a0a0a']); assert.equal(EYE_COLORS.length, 6);
  for (const c of EYE_COLORS) assert.match(c, /^#[0-9a-f]{6}$/);
  assert.deepEqual(EYE_NAMES, ['As is', 'Dark brown', 'Light brown', 'Grey-blue', 'Dark green', 'Black']);
  assert.deepEqual(HAIR_STYLES, ['As is', 'Buzz cut', 'Ponytail', 'Bun', 'Bangs', 'Fluffy', 'Pigtails']);
  assert.deepEqual(FACE_WEAR, ['None', 'Black frames', 'Round glasses', 'Sunglasses', 'Face mask']);
  assert.deepEqual(HEAD_WEAR, ['None', 'Ball cap', 'Bucket hat', 'Toque', 'Headphones']);
  assert.equal(2 * 6 * 6 * 10 * 6 * EYE_COLORS.length * HAIR_STYLES.length * FACE_WEAR.length * HEAD_WEAR.length, 4536000);
});

test('新四位来回一遍不变，各占各的位，不碰原来五位', () => {
  const seen = new Set<number>();
  for (const b of BASES) eachExtra((eye, cut, face, hat) => {
    const l = { ...oldUnpack(b), eye, cut, face, hat }, n = packLook(l);
    assert.equal(n, b + eye * 100000 + cut * 1000000 + face * 10000000 + hat * 100000000); assert.deepEqual(unpackLook(n), { ...l, ...FLAT }); assert.ok(legal(n)); seen.add(n);
  });
  assert.equal(seen.size, BASES.length * 6 * 7 * 5 * 5, '不同的搭配拼出了同一个数');
  const top = packLook({ skin: 5, shirt: 9, pants: 5, hair: 5, sex: 1, eye: 5, cut: 6, face: 4, hat: 4 });
  assert.equal(top, 446515595); assert.ok(top <= LOOK_MAX && LOOK_MAX === 99999999999999 && LOOK_MAX < Number.MAX_SAFE_INTEGER, '服务器的 32 位整数装得下');
});

test('超出范围的新位解成 0，拼的时候也按 0；原来五位照旧', () => {
  const pick = { 100000: 'eye', 1000000: 'cut', 10000000: 'face', 100000000: 'hat' } as const;
  for (const [at, max] of [[100000, 5], [1000000, 6], [10000000, 4], [100000000, 4]] as const) for (let d = 0; d <= 9; d++) {
    const l = unpackLook(4321 + d * at); assert.equal(l[pick[at]], d <= max ? d : 0, `×${at} 那一位是 ${d}`);
    assert.deepEqual(five(l), oldUnpack(4321)); assert.equal(l.eye + l.cut + l.face + l.hat, d <= max ? d : 0, '别的新位应该还是 0');
  }
  const b = oldUnpack(4321);
  for (const bad of [6, 9, 10, -1, 1.5, NaN, Infinity]) assert.equal(packLook({ ...b, eye: bad }), 4321, 'eye=' + bad);
  assert.equal(packLook({ ...b, cut: 7 }), 4321); assert.equal(packLook({ ...b, face: 5 }), 4321); assert.equal(packLook({ ...b, hat: 5 }), 4321); assert.equal(packLook({ ...b, hat: 10 }), 4321, '进不到 ×10 亿那一位');
  assert.equal(packLook({ ...b, eye: undefined, hat: 2 }), 200004321);
  /* the ×1e9 digit is the head-size slider now (digit 1 = -4); the nine digits below it read the same with or without it */
  assert.deepEqual(unpackLook(1000000000 + 234504321), { ...unpackLook(234504321), hs: -4 });
  /* 乱七八糟的数：新四位不会是负数、小数、NaN */
  for (const n of [NaN, -1, -123456789, 2 ** 31 - 1, 1e308, 0.5, 123456.789]) { const l = unpackLook(n); for (const v of [l.eye, l.cut, l.face, l.hat]) assert.ok(Number.isInteger(v) && v >= 0 && v <= 6, `${n} 解出了 ${v}`); }
});

test('性别那一位不受新位影响：上面四位随便是什么，男还是男，女还是女', () => {
  for (let hi = 0; hi < 10000; hi++) for (const sex of [0, 1]) {
    const l = unpackLook(4321 + sex * 10000 + hi * 100000);
    assert.equal(l.sex, sex, `上面四位是 ${hi} 时性别变了`); assert.deepEqual(five(l), { ...oldUnpack(4321), sex });
  }
});

test('工服只换十位（Interior.tsx 的 wearing）：戴着的眼镜帽子、发型、眼睛都还在', () => {
  /* wearing 的算法原样抄在这里：那个文件引了一大堆画面上的东西，测试里引不动 */
  const wearing = (look: number, wear: number) => look + ((wear % 10) - (Math.floor(look / 10) % 10)) * 10;
  const mine = packLook({ skin: 2, shirt: 4, pants: 1, hair: 0, sex: 1, eye: 3, cut: 2, face: 1, hat: 4 });
  for (let wear = 0; wear <= 9; wear++) assert.deepEqual(unpackLook(wearing(mine, wear)), { ...unpackLook(mine), shirt: wear });
});

test('服务器收形象：不是数字的、负数、太大的都按 0；合法的原样留着；别的收拢成合法的', () => {
  for (const bad of ['x', '12345', '', null, undefined, {}, [], [4321], true, NaN, -1, -0.5, -1e308, 1e308, Infinity, -Infinity, LOOK_MAX + 1, LOOK_MAX * 10, 1e15]) assert.ok(Object.is(normLook(bad), 0), JSON.stringify(bad) + ' → ' + normLook(bad));
  assert.ok(Object.is(normLook(0), 0)); assert.ok(Object.is(normLook(-0), 0)); assert.equal(normLook(0.9), 0);
  /* numbers above nine digits are shape sliders now, so they are legal: 1e9 = head size -4; a 5 in a slider digit means the same as 0 and is cleared */
  assert.equal(normLook(1e9), 1e9); assert.equal(normLook(4e9), 4e9); assert.equal(normLook(5e9), 0); assert.equal(normLook(1e12 + 4321), 1e12 + 4321); assert.equal(normLook(2 ** 31), packLook(unpackLook(2 ** 31)));
  /* 九个 9：前五位按老办法取余（3、9、3、3、1），新四位超范围清零 */
  assert.equal(normLook(999999999), 13393); assert.equal(normLook(4321), 4321); assert.equal(normLook(446515595), 446515595); assert.equal(normLook(19999), 13393);
  assert.equal(normLook(12345.9), normLook(12345), '小数先去掉零头');
  assert.equal(normLook(600004321), 4321, '帽子那一位超范围'); assert.equal(normLook(274604321), 204004321, '脸上 7、眼睛 6 清零，帽子 2、发型 4 留着');
});

test('服务器那份和网页这份是同一个算法：normLook(n) 等于 packLook(unpackLook(n))，合法的 n 原样回来', () => {
  for (let n = 0; n <= 19999; n++) assert.equal(normLook(n), packLook(unpackLook(n)));
  /* 九位数里隔着一个质数取样，十二万多个 */
  for (let n = 0; n <= 999999999; n += 7919) { const got = normLook(n); assert.equal(got, packLook(unpackLook(n)), '第 ' + n + ' 号两边不一样'); assert.ok(legal(got)); assert.equal(normLook(got), got); }
  /* the whole fourteen-digit range, sampled with a step that is not a multiple of 2 or 5 so every digit moves (about 120,000 samples) */
  for (let n = 0; n <= LOOK_MAX; n += 829000007) { const got = normLook(n); assert.equal(got, packLook(unpackLook(n)), 'look ' + n + ' differs between the two copies'); assert.ok(legal(got)); assert.equal(normLook(got), got); }
  /* 上面四位的一万种写法（含超范围的） */
  for (let hi = 0; hi < 10000; hi++) { const n = 15959 + hi * 100000; assert.equal(normLook(n), packLook(unpackLook(n))); assert.ok(legal(normLook(n))); }
  for (const b of BASES) eachExtra((eye, cut, face, hat) => { const n = packLook({ ...oldUnpack(b), eye, cut, face, hat }); assert.equal(normLook(n), n, '合法的 ' + n + ' 被服务器改了'); });
  assert.equal(normLook(LOOK_MAX), packLook(unpackLook(LOOK_MAX)));
});

test('shape sliders (head size, cheeks, chin, height, build): each lives in its own digit above the ninth, -4..4 round-trips, and the nine digits below are untouched', () => {
  assert.deepEqual(SHAPES.map((s) => [s.k, s.at]), [['hs', 1e9], ['fw', 1e10], ['ch', 1e11], ['ht', 1e12], ['bd', 1e13]]);
  const base = { skin: 2, shirt: 4, pants: 1, hair: 0, sex: 1, eye: 3, cut: 2, face: 1, hat: 4 }, low = packLook(base);
  const seen = new Set<number>();
  for (const s of SHAPES) for (let v = -4; v <= 4; v++) {
    const n = packLook({ ...base, [s.k]: v });
    assert.equal(n, low + (v === 0 ? 0 : v + 5) * s.at, `${s.k}=${v}`); assert.deepEqual(unpackLook(n), { ...base, ...FLAT, [s.k]: v }); assert.ok(legal(n)); assert.equal(normLook(n), n, 'the server keeps a legal shape'); seen.add(n);
  }
  assert.equal(seen.size, 1 + SHAPES.length * 8, 'two different sliders packed to the same number');
  /* out-of-range or broken slider values pack as 0 and never carry into another digit */
  for (const bad of [5, -5, 9, 0.5, NaN, Infinity, -Infinity]) for (const s of SHAPES) assert.equal(packLook({ ...base, [s.k]: bad }), low, `${s.k}=${bad}`);
  /* a stored 5 reads as 0, the same as an untouched digit */
  for (const s of SHAPES) assert.deepEqual(unpackLook(low + 5 * s.at), { ...base, ...FLAT });
  const top = packLook({ skin: 5, shirt: 9, pants: 5, hair: 5, sex: 1, eye: 5, cut: 6, face: 4, hat: 4, hs: 4, fw: 4, ch: 4, ht: 4, bd: 4 });
  assert.equal(top, 99999446515595); assert.ok(top <= LOOK_MAX && legal(top)); assert.equal(normLook(top), top);
  assert.deepEqual(unpackLook(packLook({ ...base, hs: -4, fw: 3, ch: -1, ht: 2, bd: -2 })), { ...base, hs: -4, fw: 3, ch: -1, ht: 2, bd: -2 });
});

test('随机一个：第一次打开只给干净的样子（发色是黑、深棕、棕，新的四样都不戴）', () => {
  const rnd = seeded(20261127), skins = new Set<number>(), shirts = new Set<number>(), pants = new Set<number>(), hairs = new Set<number>(), sexes = new Set<number>();
  for (let i = 0; i < 3000; i++) {
    const n = randomLook(rnd, true), l = unpackLook(n); assert.ok(legal(n), String(n)); assert.ok(l.hair <= 2, '第一次给了发色 ' + l.hair); assert.equal(l.eye + l.cut + l.face + l.hat, 0);
    assert.ok(n <= 19999); skins.add(l.skin); shirts.add(l.shirt); pants.add(l.pants); hairs.add(l.hair); sexes.add(l.sex);
  }
  assert.deepEqual([skins.size, shirts.size, pants.size, hairs.size, sexes.size], [6, 10, 6, 3, 2], '该有的颜色没出全');
});

test('随机一个：平时新的四样也一起随机，眼镜和帽子各有一半不戴，每一种都抽得到', () => {
  const rnd = seeded(7), count = { eye: new Map<number, number>(), cut: new Map<number, number>(), face: new Map<number, number>(), hat: new Map<number, number>(), hair: new Map<number, number>() }, N = 8000;
  for (let i = 0; i < N; i++) { const n = i % 2 ? randomLook(rnd, false) : randomLook(rnd), l = unpackLook(n); assert.ok(legal(n), String(n)); for (const k of ['eye', 'cut', 'face', 'hat', 'hair'] as const) count[k].set(l[k], (count[k].get(l[k]) || 0) + 1); }
  assert.deepEqual([count.eye.size, count.cut.size, count.face.size, count.hat.size, count.hair.size], [6, 7, 5, 5, 6]);
  for (const k of ['face', 'hat'] as const) { const none = (count[k].get(0) || 0) / N; assert.ok(none > 0.46 && none < 0.54, `${k} 不戴的占 ${(none * 100).toFixed(1)}%`); for (let v = 1; v <= 4; v++) { const share = (count[k].get(v) || 0) / N; assert.ok(share > 0.09 && share < 0.16, `${k} 第 ${v} 种占 ${(share * 100).toFixed(1)}%`); } }
  for (let v = 0; v <= 5; v++) assert.ok((count.eye.get(v) || 0) / N > 0.13, '眼睛第 ' + v + ' 种太少'); for (let v = 0; v <= 6; v++) assert.ok((count.cut.get(v) || 0) / N > 0.11, '发型第 ' + v + ' 种太少');
});

test('随机一个：同样的随机数得到同样的长相；坏的随机数也只会得到合法的长相', () => {
  assert.equal(randomLook(() => 0, false), 10000); assert.equal(randomLook(() => 0, true), 10000);
  assert.equal(randomLook(() => 0.999, false), 446505595); assert.equal(randomLook(() => 0.999, true), 2595);
  assert.equal(randomLook(() => 0.5, false), 113303353, '0.5 正好落在「戴」的第一种上'); assert.equal(randomLook(() => 0.499, false), 3212242, '0.499 是「不戴」');
  for (const u of [1, 2, -1, NaN, Infinity, -Infinity]) for (const first of [true, false]) assert.ok(legal(randomLook(() => u, first)), `随机数是 ${u} 时拼出了不合法的数`);
  /* 前五项取随机数的顺序和原来建角色页的随机按钮一样：肤色、上衣、裤子、发色、性别 */
  const seq = [0.2, 0.35, 0.7, 0.9, 0.1, 0, 0, 0, 0]; let i = 0;
  assert.equal(randomLook(() => seq[i++], false), packLook({ skin: 1, shirt: 3, pants: 4, hair: 5, sex: 1 })); assert.equal(i, 9, '一共取九个随机数');
  i = 0; assert.equal(randomLook(() => seq[i++], true), packLook({ skin: 1, shirt: 3, pants: 4, hair: 2, sex: 1 })); assert.equal(i, 5, '第一次只取五个');
});

test('顶点跟不跟一根骨头：压在它上面的权重占一半以上才算', () => {
  /* 五个顶点，每个四根骨头四个权重 */
  const joints = [3, 0, 0, 0, 3, 5, 0, 0, 3, 5, 7, 0, 3, 3, 5, 0, 0, 0, 0, 0];
  const weights = [1, 0, 0, 0, 0.5, 0.5, 0, 0, 0.4, 0.35, 0.25, 0, 0.3, 0.3, 0.4, 0, 0, 0, 0, 0];
  assert.equal(onBone(joints, weights, 0, 3), true); assert.equal(onBone(joints, weights, 0, 0), false, '权重是 0 的不算');
  assert.equal(onBone(joints, weights, 1, 3), true); assert.equal(onBone(joints, weights, 1, 5), true, '正好一半也算');
  for (const b of [3, 5, 7, 0]) assert.equal(onBone(joints, weights, 2, b), false, '谁都没过半');
  assert.equal(onBone(joints, weights, 3, 3), true, '同一根骨头写了两遍，权重要加起来'); assert.equal(onBone(joints, weights, 3, 5), false);
  assert.equal(onBone(joints, weights, 4, 0), false, '权重全是 0 的顶点不跟任何骨头'); assert.equal(onBone(joints, weights, 99, 3), false, '没有这个顶点'); assert.equal(onBone(joints, weights, -1, 3), false);
  /* 模型里的权重有时是按 0 到 255 存的整数，一样认得出 */
  assert.equal(onBone(new Uint16Array([9, 2, 0, 0]), new Uint8Array([200, 55, 0, 0]), 0, 9), true); assert.equal(onBone(new Uint16Array([9, 2, 0, 0]), new Uint8Array([200, 55, 0, 0]), 0, 2), false);
  assert.equal(onBone(new Uint16Array([9, 2, 0, 0]), new Float32Array([0.75, 0.25, 0, 0]), 0, 9), true);
});
