// 头上的小件（2026-11-27）：发型、眼镜或口罩、帽子。把形象整数变成一组小块，纯算术，不碰 three；拼成网格、挂到 Head 骨头上的是 gearMesh.ts。
// 两个人物模型都没有发型网格、没有贴图，所以发型、眼镜、帽子只能用小方块、圆柱、球拼出来，挂在头的骨头上，人怎么动它都跟着。
// 单位和 Interior.tsx 的 HATS 是同一套：人按 0.4 倍画时的米，原点在头的关节（大约下巴的高度），x 向右、y 向上、z 向前。
// 男女两个模型的头不一样大、眼睛高低不一样，所以位置都从 HEADS 那张表推出来；那张表是 tools/person-anchors.mjs 从模型里量的，personModels.test.ts 钉着它，
// 那个测试还在两个模型真的头表面上取点，查每一件有没有戳进头里、头发和脸有没有从帽子、口罩里钻出来。
// 帽子的颜色跟上衣走，发型小件跟发色走，耳机是黑的：都不占形象编码里新的位。戴帽子（包括耳机）时，丸子头和蓬蓬头不画，因为帽子就在那个位置。
import { unpackLook } from './lookCode';

/**
 * 小块的形状。size 的意思跟着形状走：
 * box 长、高、厚（x、y、z 方向的全长）；cyl 竖着的圆柱 [x 半径, 高, z 半径]；cylx 横着的圆柱，轴朝左右 [长, y 半径, z 半径]；
 * sph 椭球的三个半径；ring 朝前的圆环 [半径, 半径, 管子的半径]
 */
export type GearShape = 'box' | 'cyl' | 'cylx' | 'sph' | 'ring';
/** 一块是什么：测试按它决定查什么（帽顶要罩住头发，镜腿要贴着头但不戳进去……） */
export type GearKind = 'crown' | 'brim' | 'cuff' | 'pom' | 'cup' | 'band' | 'post' | 'rim' | 'lens' | 'bridge' | 'hinge' | 'temple' | 'mask' | 'tie' | 'tail' | 'bun' | 'bangs' | 'puff';
/** 颜色：'hair' 跟发色，'shirt' 跟上衣，或者一个色值 */
export type GearColor = 'hair' | 'shirt' | `#${string}`;
export type GearBit = { kind: GearKind; shape: GearShape; at: [number, number, number]; size: [number, number, number]; color: GearColor };

/**
 * 两个模型的头，tools/person-anchors.mjs 量的（只算权重里头占九成以上的顶点）。下标就是性别：0 男（person.glb）1 女（woman.glb）。
 * eye 一只眼睛中心的 |x|、y、z；eyeFront 眼睛最靠前的 z；eyeTop / eyeLow 眼睛最高、最低的 y；top 头发最高的 y；back 后脑勺的 z；
 * halfW 头的半宽（耳朵那里）；nose 脸最靠前（鼻尖）的 z；hairX 头发 x 的范围（女模型是偏分，不对称）；
 * brow 眉毛最高的 y；fore 额头（眉毛以上四厘米）最靠前的 z（女模型偏分的刘海垂在这儿）；face 眼镜框后面那片脸最靠前的 z
 */
export type Head = { eye: [number, number, number]; eyeFront: number; eyeTop: number; eyeLow: number; top: number; back: number; halfW: number; nose: number; hairX: [number, number]; brow: number; fore: number; face: number };
export const HEADS: readonly [Head, Head] = [
  { eye: [0.043, 0.087, 0.127], eyeFront: 0.143, eyeTop: 0.104, eyeLow: 0.070, top: 0.238, back: -0.106, halfW: 0.112, nose: 0.169, hairX: [-0.102, 0.104], brow: 0.109, fore: 0.148, face: 0.149 },
  { eye: [0.044, 0.082, 0.130], eyeFront: 0.145, eyeTop: 0.098, eyeLow: 0.066, top: 0.216, back: -0.105, halfW: 0.107, nose: 0.160, hairX: [-0.105, 0.042], brow: 0.117, fore: 0.162, face: 0.157 },
];
/* 帽子的圆心比头的关节靠前 2 厘米：两个模型的头从上往下看，中心都在 z = 0.02 到 0.03 之间（今晚量的），圆心放在 0 的话前面的刘海会从帽子里钻出来 */
const CZ = 0.02;

/* 镜框、耳机这些固定颜色 */
const BLACK = '#15171c', GOLD = '#b08d57', SHADE = '#111111', MASK = '#e8f1f5', WHITE = '#f4f4f1';
const bit = (kind: GearKind, shape: GearShape, at: [number, number, number], size: [number, number, number], color: GearColor): GearBit => ({ kind, shape, at, size, color });

/**
 * 发型小件。寸头只靠上色（Person.tsx），这里没有块。
 * 和规格那张起步表不一样的地方（都是在两个模型的头表面上查出来的）：扎马尾的球往前挪，贴住后脑勺（照表放会离头 7 毫米，飘着）；
 * 齐刘海贴着额头最靠前的地方、下沿在眉毛上面（照表放男的额头会从刘海中间穿出来，女的会挡住眉毛）；
 * 蓬蓬头往后挪 2 厘米（照表放会挡住女模型的眼睛）；双马尾往外挪 1 厘米（照表放会埋进女模型的头发）
 */
function hairBits(cut: number, h: Head, hat: number): GearBit[] {
  const T = h.top;
  switch (cut) {
    case 2: return [bit('tie', 'sph', [0, T - 0.03, h.back + 0.006], [0.03, 0.03, 0.03], 'hair'), bit('tail', 'cyl', [0, T - 0.1, h.back - 0.03], [0.035, 0.17, 0.035], 'hair')];
    case 3: return hat ? [] : [bit('bun', 'sph', [0, T + 0.035, -0.03], [0.055, 0.05, 0.055], 'hair')];
    case 4: return [bit('bangs', 'box', [0, h.brow + 0.026, h.fore + 0.011], [0.19, 0.04, 0.02], 'hair')];
    case 5: return hat ? [] : [bit('puff', 'sph', [0, T - 0.07, -0.03], [0.15, 0.125, 0.15], 'hair')];
    /* 戴耳机时两条辫子往后挪到耳罩后面：原地放的话耳罩和竖杆正好插在辫子里（2026-11-27 在画面上看到的） */
    case 6: return [-1, 1].map((s) => bit('tail', 'cyl', [s * 0.135, T - 0.13, hat === 4 ? -0.058 : -0.03], [0.03, 0.15, 0.03], 'hair'));
    default: return [];
  }
}

/** 眼镜三种共用的鼻梁、镜腿 */
function frameBits(h: Head, z: number, half: number, color: GearColor): GearBit[] {
  const [EX, EY] = h.eye, T = 0.006, side = h.halfW + 0.004, inner = EX - half, outer = EX + half;
  return [
    bit('bridge', 'box', [0, EY + 0.005, z], [inner * 2, T, T], color),
    ...[-1, 1].flatMap((s) => [
      bit('hinge', 'box', [s * (outer + side) / 2, EY, z], [side - outer + T, T, T], color),
      bit('temple', 'box', [s * side, EY, (z + h.back * 0.35) / 2], [T, T, z - h.back * 0.35], color),
    ]),
  ];
}

/** 脸上戴的。镜片在眼睛前面 1.2 厘米，而且在镜框后面那片脸（鼻梁两边、眉毛、女模型垂下来的刘海）前面 6 毫米，不然刘海会从镜框中间穿出来 */
function faceBits(face: number, h: Head): GearBit[] {
  const [EX, EY] = h.eye, z = Math.max(h.eyeFront + 0.012, h.face + 0.006), T = 0.006, W = 0.056, H = 0.04;
  switch (face) {
    case 1: return [...[-1, 1].flatMap((s) => [
      bit('rim', 'box', [s * EX, EY + (H - T) / 2, z], [W, T, T], BLACK), bit('rim', 'box', [s * EX, EY - (H - T) / 2, z], [W, T, T], BLACK),
      bit('rim', 'box', [s * (EX - (W - T) / 2), EY, z], [T, H, T], BLACK), bit('rim', 'box', [s * (EX + (W - T) / 2), EY, z], [T, H, T], BLACK),
    ]), ...frameBits(h, z, W / 2, BLACK)];
    case 2: return [...[-1, 1].map((s) => bit('rim', 'ring', [s * EX, EY, z], [0.026, 0.026, 0.004], GOLD)), ...frameBits(h, z, 0.026, GOLD)];
    case 3: return [...[-1, 1].map((s) => bit('lens', 'box', [s * EX, EY, z], [0.06, 0.04, 0.008], SHADE)), ...frameBits(h, z, 0.03, SHADE)];
    case 4: return [bit('mask', 'box', [0, EY - 0.055, 0.125], [0.15, 0.065, 0.1], MASK)];
    default: return [];
  }
}

/**
 * 头上戴的。帽子的高低跟着头发最高处走（女模型的头发矮 2 厘米，帽子跟着低 2 厘米），男女都正好扣在头上。
 * 和规格那张起步表不一样的地方：帽子的圆心都往前挪了 2 厘米（见 CZ）；渔夫帽的帽顶往下接到帽檐底下、半径大 5 到 10 毫米（不然帽檐会从头发中间穿过去，女模型的刘海会从帽顶、帽檐钻出来）；
 * 毛线帽改成「一圈帽口 + 上面一个半球」（一整个球的话，下半个球要么挡眼睛，要么耳朵上面的头皮从球里钻出来），帽口在眉毛上面 1.5 厘米；
 * 耳机的耳罩贴着耳朵外面（照表放离头 1 厘米多，飘着）
 */
function hatBits(hat: number, h: Head): GearBit[] {
  const T = h.top, EY = h.eye[1];
  switch (hat) {
    case 1: return [bit('crown', 'cyl', [0, T - 0.023, CZ], [0.135, 0.075, 0.145], 'shirt'), bit('brim', 'box', [0, T - 0.048, 0.18], [0.2, 0.018, 0.13], 'shirt')];
    case 2: {
      const brim = T - 0.053, low = brim - 0.007, high = T + 0.03;
      return [bit('crown', 'cyl', [0, (low + high) / 2, CZ], [0.13, high - low, 0.145], 'shirt'), bit('brim', 'cyl', [0, brim, CZ], [0.185, 0.014, 0.195], 'shirt')];
    }
    case 3: {
      /* 帽口一圈 4.5 厘米高；上面的半球从帽口底下一直顶到头发上面 3 厘米，球心放在正中间，下半个球就整个藏在帽口里，不会露出来挡眼睛 */
      const low = h.brow + 0.015, high = T + 0.03, mid = (low + high) / 2;
      return [bit('cuff', 'cyl', [0, low + 0.0225, CZ], [0.14, 0.045, 0.15], 'shirt'), bit('crown', 'sph', [0, mid, CZ], [0.14, high - mid, 0.15], 'shirt'), bit('pom', 'sph', [0, high + 0.016, CZ], [0.028, 0.028, 0.028], WHITE)];
    }
    case 4: {
      const cx = h.halfW + 0.012, band = T + 0.012, cupTop = EY + 0.005 + 0.024;
      return [
        ...[-1, 1].map((s) => bit('cup', 'cylx', [s * cx, EY + 0.005, 0], [0.022, 0.024, 0.024], BLACK)),
        bit('band', 'box', [0, band, 0], [cx * 2 + 0.012, 0.012, 0.03], BLACK),
        ...[-1, 1].map((s) => bit('post', 'box', [s * cx, (cupTop + band) / 2, 0], [0.012, band - cupTop, 0.02], BLACK)),
      ];
    }
    default: return [];
  }
}

/**
 * 形象整数 → 头上的小块。新的四位全是 0（老存档、街坊）时一块都没有，Person.tsx 就不多画一次。
 * 眼睛颜色只靠上色、寸头只靠上色，这里都不出块。
 */
export function gearBits(look: number): GearBit[] {
  const l = unpackLook(look), h = HEADS[l.sex] || HEADS[0];
  return [...underHat(hairBits(l.cut, h, l.hat), hatLow(l.hat, h)), ...faceBits(l.face, h), ...hatBits(l.hat, h)];
}

/** 帽子（帽顶、帽口、帽檐）最低处有多高；不戴帽子、戴耳机是无穷大 */
export function hatLow(hat: number, h: Head): number {
  return Math.min(Infinity, ...hatBits(hat, h).filter((b) => b.kind === 'crown' || b.kind === 'cuff' || b.kind === 'brim').map((b) => bitBounds(b).lo[1]));
}
/**
 * 戴着帽子时，头发小件只留帽子最低那一圈下面的部分（2026-11-27 在画面上看到的）：
 * 不截的话，马尾的球和辫子上头从鸭舌帽、渔夫帽、毛线帽的帽顶后面伸出来，双马尾的上头和齐刘海从毛线帽的帽口钻出来（齐刘海按外框算刚好在帽口里面，可帽子画出来是多边形、比外框小一圈，挡不住）。
 * 方块、圆柱从上面截短；球（扎马尾的那个）截不了，整个不画；截完不到 5 毫米的也不画。
 */
function underHat(bits: GearBit[], low: number): GearBit[] {
  return bits.flatMap((b) => {
    const { lo, hi } = bitBounds(b); if (hi[1] <= low) return [b];
    if (b.shape === 'sph' || low - lo[1] < 0.005) return [];
    return [{ ...b, at: [b.at[0], (lo[1] + low) / 2, b.at[2]], size: [b.size[0], low - lo[1], b.size[2]] }];
  });
}

/** 这个形象头上有没有小块（没有就不用建网格） */
export const hasGear = (look: number) => gearBits(look).length > 0;

/** 小块的外框：x、y、z 各自的最小、最大（测试和网格的包围盒用） */
export function bitBounds(b: GearBit): { lo: [number, number, number]; hi: [number, number, number] } {
  const [x, y, z] = b.at, [a, c, d] = b.size;
  const half: [number, number, number] = b.shape === 'box' ? [a / 2, c / 2, d / 2] : b.shape === 'cyl' ? [a, c / 2, d] : b.shape === 'cylx' ? [a / 2, c, d] : b.shape === 'ring' ? [a + d, c + d, d] : [a, c, d];
  return { lo: [x - half[0], y - half[1], z - half[2]], hi: [x + half[0], y + half[1], z + half[2]] };
}

/** 一个点在不在这一块里面（测试拿模型的头表面来查戳没戳穿）。grow 把这一块往外放大（负数是往里缩），单位米 */
export function insideBit(b: GearBit, p: readonly number[], grow = 0): boolean {
  const dx = p[0] - b.at[0], dy = p[1] - b.at[1], dz = p[2] - b.at[2], [a, c, d] = b.size;
  const ell = (u: number, ru: number, v: number, rv: number) => (u / Math.max(ru + grow, 1e-6)) ** 2 + (v / Math.max(rv + grow, 1e-6)) ** 2 <= 1;
  switch (b.shape) {
    case 'box': return Math.abs(dx) <= a / 2 + grow && Math.abs(dy) <= c / 2 + grow && Math.abs(dz) <= d / 2 + grow;
    case 'cyl': return Math.abs(dy) <= c / 2 + grow && ell(dx, a, dz, d);
    case 'cylx': return Math.abs(dx) <= a / 2 + grow && ell(dy, c, dz, d);
    case 'sph': return (dx / Math.max(a + grow, 1e-6)) ** 2 + (dy / Math.max(c + grow, 1e-6)) ** 2 + (dz / Math.max(d + grow, 1e-6)) ** 2 <= 1;
    case 'ring': return Math.hypot(Math.hypot(dx, dy) - a, dz) <= d + grow;
  }
}
