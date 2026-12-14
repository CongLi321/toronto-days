// 街口的广告横幅挂在哪：自己找一个不碰任何东西的位置。纯计算，不碰浏览器的东西，测试里能直接跑。
//
// 横幅是拉在街道上空的一块牌子，两头各用两根钢索拉到街边：
//   街边是高楼   → 钢索固定在墙上（比店招高、比灯笼低的地方）
//   街边的楼很矮 → 在楼顶边上立一根小桅杆，钢索拉到桅杆顶
//   街边没有楼（湖边、空地）→ 在街沿立一根杆子
// 这样地面上什么都不占，不会插进雨棚、摊位、停着的车和电动车里；牌面两头离墙一米，让开店招和空调外机。
// 找位置的时候再让开行道树、路灯和老公寓墙上的空调外机——碰到了就自己往前后挪。
import { acUnits, decoSeed, seeded, type Layout } from './layouts';

/** 横幅一头的固定点 */
export interface BannerEnd {
  /** 固定在墙上 / 楼顶的小桅杆上 / 街沿的立杆上 */ kind: 'wall' | 'roof' | 'post';
  /** 固定点的 z 和高度 */ z: number; y: number;
  /** 桅杆或立杆是从多高立起来的（固定在墙上的用不到） */ from: number;
}
export interface BannerSpot { /** 挂在街上的哪个 x */ x: number; /** 牌面的宽、高和中心高度 */ w: number; h: number; y: number; ends: [BannerEnd, BannerEnd] }

/** 牌面两头离街沿留多宽：给钢索，也让开墙上的店招（离墙 0.2 米）和空调外机（离墙最多 0.55 米） */
export const BANNER_SIDE = 1.0;
/** 牌面中心的高度。牌面最低处 3.8 米，比雨棚（最高 3.34 米）高；最高处 5.7 米，比灯笼（最低 6.85 米）和头顶的电线（6.4 米起）低 */
export const BANNER_Y = 4.75;
/** 钢索固定在多高 */
export const BANNER_ANCHOR = 6.4;
/** 从出生点往前多少米：先试正前方 11 米（刚进街时整块都在画面里），不行就一点点往前后挪 */
const TRY = [11, 11.5, 10.5, 12, 10, 12.5, 9.5, 13, 9, 13.5, 14, 14.5, 15, 15.5, 16, 16.5, 17, 17.5, 18, 8.5, 8];

export function bannerSpot(L: Layout, district: string): BannerSpot | null {
  const w = L.half * 2 - BANNER_SIDE * 2, h = Math.min(1.7, w * 0.24);
  if (w < 4) return null;
  const frontAc = acUnits(L, seeded(decoSeed(district))).filter((a) => a.s[0] === 0.9);
  for (const off of TRY) {
    const x = L.start[0] + off;
    if (x > L.bounds[1] - 5) continue;
    /* 树冠伸进街道上空的行道树（树冠半径大约是 2.2 × 缩放）、路灯的灯杆、摊位的棚顶 */
    if (L.trees.some(([tx, tz, sc]) => Math.abs(tz) - 2.2 * sc < L.half && Math.abs(x - tx) < 2.2 * sc + 0.4)) continue;
    if (L.lamps.some(([lx, lz]) => Math.abs(lz) < L.half + 0.5 && Math.abs(x - lx) < 0.8)) continue;
    if (L.stalls.some(([sx]) => Math.abs(x - sx) < 1.6)) continue;
    const ends: BannerEnd[] = [];
    for (const s of [-1, 1]) {
      const edge = s * L.half;
      /* 这一侧临街、而且 x 落在它门面范围附近的楼（北侧的楼门朝 +z，南侧朝 -z） */
      const here = L.blds.filter((b) => b.face === -s && Math.abs(b.z + b.face * (b.d / 2) - edge) < 0.3 && x > b.x - b.w / 2 - 0.7 && x < b.x + b.w / 2 + 0.7);
      if (!here.length) {
        /* 没有楼：在街沿立一根杆子，杆子脚下不能有东西 */
        const pz = s * (L.half - 0.12);
        const at = (px: number, qz: number, r: number) => Math.abs(x - px) < r && Math.abs(pz - qz) < r;
        if (L.scooters.some(([px, qz]) => at(px, qz, 1)) || L.people.some(([px, qz]) => at(px, qz, 0.7)) || (L.board && at(L.board[0], L.board[1], 2)) || Object.values(L.placeAt || {}).some(([px, qz]) => at(px, qz, 1.6))) break;
        ends.push({ kind: 'post', z: pz, y: BANNER_ANCHOR, from: 0 }); continue;
      }
      const b = here[0];
      /* 正好在两栋楼的接缝或者楼角上（楼角有落水管）：换个位置 */
      if (here.length > 1 || x < b.x - b.w / 2 + 0.7 || x > b.x + b.w / 2 - 0.7) break;
      /* 墙上这个位置有空调外机：换个位置 */
      if (frontAc.some((a) => Math.abs(a.p[2] - s * (L.half - 0.3)) < 0.05 && Math.abs(a.p[0] - x) < 0.75 && a.p[1] < BANNER_ANCHOR + 0.6)) break;
      if (b.h >= BANNER_ANCHOR + 0.5) ends.push({ kind: 'wall', z: edge, y: BANNER_ANCHOR, from: BANNER_ANCHOR });
      /* 矮楼：桅杆立在楼顶边上往里 0.3 米，顶比楼顶高 1.4 米以上，下面那根钢索才不会蹭到屋檐 */
      else ends.push({ kind: 'roof', z: s * (L.half + 0.3), y: Math.max(BANNER_ANCHOR, b.h + 1.4), from: b.h });
    }
    if (ends.length === 2) return { x, w, h, y: BANNER_Y, ends: ends as [BannerEnd, BannerEnd] };
  }
  return null;
}
