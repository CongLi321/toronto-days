// Shared pieces for the street layouts: the Bld / Layout types and a few helpers. One file per street lives next to this one (app/streets/<id>.ts).

export const PI = Math.PI;
export type Bld = {
  x: number; z: number; w: number; d: number; h: number;
  /** Wall finish. 'brick' = brick with sash windows (Toronto's Victorian main streets; `color` picks the brick: red, buff, painted); 'glass' = curtain wall;
   *  'tan' = concrete apartment slab; 'mkt' = pale commercial block; 'plain' = flat colour (strip-mall boxes, sheds) */
  tex: 'tan' | 'glass' | 'mkt' | 'plain' | 'brick';
  color?: string; face: 1 | -1 | 0; sign?: string; signColor?: string; place?: string;
  /** Roof on a low building: 'gable' = a peaked gable facing the street (bay-and-gable houses), 'cornice' = flat roof with a heavy cornice (old storefront blocks), 'mansard' = dark mansard roof */
  roof?: 'gable' | 'cornice' | 'mansard';
};
export type Layout = {
  half: number; len: number; paving: string; blds: Bld[]; bounds: [number, number, number, number];
  start: [number, number]; yaw: number; board: [number, number] | null; lamps: [number, number, number][];
  people: [number, number, number][]; stalls: [number, number, number][]; trees: [number, number, number][]; scooters: [number, number, number, string][];
  led: string;
  /** Toronto street furniture (StreetTO.tsx). `street` = the name on the blue street signs; `cross` = the cross streets at the west and east ends */
  street?: string; cross?: [string, string];
  /** Streetcar tracks down the middle, overhead wire, and a red TTC streetcar running along */
  streetcar?: boolean;
  /** Where the CN Tower stands on the skyline, as [x, z] far outside the street (leave out where you could not see it) */
  cnTower?: [number, number];
  /** A highway seen from this street: its number on the green signs (e.g. '401', '407', 'QEW', '427', 'Gardiner') and a place name for the sign */
  highway?: { num: string; to: string };
  /** No Canadian flags on the lamp posts (they are on by default) */
  noFlags?: boolean;
  /** Stars and Stripes on the lamp posts and the flag pole instead (Buffalo, USA — set together with noFlags) */
  usFlags?: boolean;
  /** Sidewalks: how wide on each side (default 2.6 on streets with a roadway, none on pedestrian streets) */
  sidewalk?: number;
  /** 南侧是海（安大略湖） */ sea?: boolean;
  /** 路中间画车道线（否则是步行街） */ road?: boolean;
  /** 地标：远处的特殊建筑 */ landmark?: 'flatiron' | 'distillery' | 'harbour' | 'freighter' |'pingan' | 'oldcityhall' |'casaloma' | 'lighthouse' | 'plane' | 'pickering' | 'steeple' | 'stack' |'station' | 'leuty' | 'guild' | 'outlets';
  /** 沙滩（铺沙、插遮阳伞） */ beach?: boolean;
  /** 四周空旷，远处不画一圈高楼（机场） */ open?: boolean;
  /** 不在楼里的场所：立一块牌子，走近就能进 */ placeAt?: Record<string, [number, number]>;
  /** 这是一个地标场景（spots.ts 里的编号）：没有沿街的楼，布景由 SpotScene 画 */ spot?: string;
  /** 不要街上那些市政小品（盲道、井盖、垃圾桶、消防栓、穿梭的外卖车） */ plain?: boolean;
  /** Where the far landmark stands ([x, z]); unused by most landmarks (each has its own spot) */ landmarkAt?: [number, number];
  /** Pacific Mall: these buildings (indexes into blds) are mall wings whose street-level front is a row of tiny open booths (drawn by HqbStreet.tsx) */ bays?: number[];
  /** No e-bikes on this street: no delivery riders, no bike-share rack at the station door (Pacific Mall's front drive) */ noBikes?: boolean;
  /** Pacific Mall: a parking lot full of cars beside the street, as [x0, x1, z0, z1] (drawn by HqbStreet.tsx; nobody walks there) */ lot?: [number, number, number, number];
};
export function seeded(seed: number) { let s = seed; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; }
/** 街景里那些随机小东西（空调外机、晾衣杆……）用的随机种子：同一个片区每次都一样 */
export const decoSeed = (district: string) => district.length * 7 + district.charCodeAt(0);
/**
 * 老公寓外墙上的空调外机：每栋楼正面 5 台（s[0] 是 0.9 的那些），两个侧面各 3 台。
 * 街景画它们、广告横幅找位置时让开它们，用的是同一份（rnd 传 seeded(decoSeed(片区)) 就和街上画的一模一样）。
 */
export function acUnits(L: Layout, rnd: () => number): { p: [number, number, number]; s: [number, number, number] }[] {
  const ac: { p: [number, number, number]; s: [number, number, number] }[] = [];
  for (const [i, b] of L.blds.entries()) {
    if (b.tex !== 'tan') continue;
    const zf = b.z + (b.face || 1) * (b.d / 2 + 0.3);
    const lo = L.bays?.includes(i) ? 6.45 : 5.3; /* 正面的外机挂在店招上面（店招顶 4.93 米，太古广场档口楼的副招牌顶 6.1 米）：以前最低挂到 4.6 米，压住店招的上沿和副招牌的字。随机数照旧一台取两个，别的摆设位置不跟着变 */
    for (let n = 0; n < 5; n++) ac.push({ p: [b.x - b.w / 2 + 0.8 + rnd() * (b.w - 1.6), lo + rnd() * Math.max(0, b.h - 2.4 - lo), zf], s: [0.9, 0.6, 0.5] });
    for (let n = 0; n < 3; n++) { ac.push({ p: [b.x + b.w / 2 + 0.25, 4.6 + rnd() * (b.h - 7), b.z - b.d / 2 + 0.8 + rnd() * (b.d - 1.6)], s: [0.5, 0.6, 0.9] }); ac.push({ p: [b.x - b.w / 2 - 0.25, 4.6 + rnd() * (b.h - 7), b.z - b.d / 2 + 0.8 + rnd() * (b.d - 1.6)], s: [0.5, 0.6, 0.9] }); }
  }
  return ac;
}

export type Spec = { w: number; h: number; d?: number; tex?: Bld['tex']; sign?: string; c?: string; place?: string; color?: string; roof?: Bld['roof'] };
/** 沿街排一排楼。zEdge 是街沿（北侧传 -half，南侧传 +half） */
export function strip(blds: Bld[], x0: number, zEdge: number, face: 1 | -1, specs: Spec[], gap = 1) {
  let x = x0;
  for (const s of specs) {
    const d = s.d ?? 10; const tex = s.tex ?? (s.color ? 'plain' : 'glass');
    blds.push({ x: x + s.w / 2, z: zEdge - face * (d / 2), w: s.w, d, h: s.h, tex, color: s.color, face, sign: s.sign, signColor: s.c, place: s.place, ...(s.roof ? { roof: s.roof } : {}) });
    x += s.w + gap;
  }
  return x;
}
export const crowd = (seed: number, n: number, x0: number, x1: number, zr: number): [number, number, number][] => {
  const r = seeded(seed); return Array.from({ length: n }, () => [x0 + r() * (x1 - x0), (r() - 0.5) * 2 * zr, r() * 6.28] as [number, number, number]);
};

/**
 * The block that closes the east end of the street (a building across the centre line, past where you can walk), or undefined on streets that end
 * in open view (the castle hill, the airport road, the lakefront). The street's name banner hangs on its wall; with no end block there is no banner
 * (it used to float in mid-air there). Returns where the banner goes: x just in front of the wall, y its centre height.
 */
export function endBanner(L: Layout): { x: number; y: number } | null {
  /* The wall has to be at least 9 m high: the banner is 3.4 m tall and hangs clear above the gateway the traffic drives through (3.4 m — streetEnds.ts).
     Buffalo's end block is a 7.5 m strip-mall box that already carries the green I-190 signs over its gateway (StreetEast.tsx): no banner there */
  const b = L.blds.find((q) => q.face === 0 && q.x - q.w / 2 >= L.bounds[1] && q.x - q.w / 2 <= L.bounds[1] + 12 && Math.abs(q.z) < q.d / 2 && q.d >= L.half * 2 + 6 && q.h >= 9);
  return b ? { x: b.x - b.w / 2 - 0.15, y: Math.min(12, b.h - 2.2) } : null;
}

/** Brick colours seen on Toronto's old main streets: red, dark red, buff (yellow), brown, and a few painted fronts */
export const BRICKS = { red: '#a4553f', dark: '#8a4536', buff: '#c9a36b', brown: '#7d5a45', cream: '#e6dcc6', grey: '#9c9a96', blue: '#5b7fa3', green: '#5e8a6a', pink: '#d39a94', black: '#3a3b40' } as const;
/** A brick storefront building for strip(): a shop at street level, flats above */
export const brick = (w: number, h: number, sign: string | undefined, c: string | undefined, o: Partial<Spec> = {}): Spec => ({ w, h, tex: 'brick', color: BRICKS.red, roof: 'cornice', sign, c, ...o });
