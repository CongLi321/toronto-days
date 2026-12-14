// 大地图打开的时候镜头先对着哪儿（2026-11-27）。纯算术，CityMap.tsx 装上的那一刻调一次。
// 以前没有存着的镜头就一律对着市中心：住北约克的人刷新以后，家的绿牌挂在屏幕右上角、一半压在顶栏底下，「你在这里」也常常在画面外面。
// 现在按这个次序：刚从一栋楼里出来 → 回到进去之前的镜头；不然 → 对着人站的那一片；那一片在地图上找不到地名 → 对着家那一片；都没有 → 老的默认（市中心）。
// 高度和斜度不变（还是原来那个镜头往看的点东南上方退的那么多），只是整个平移过去，所以远近、能看见多大一片都和以前一样。

export type V3 = [number, number, number];
export interface MapView { pos: V3; target: V3 }
/** 地图上一个地名的位置（只用得到平面上的 x、z） */
export interface PlaceXZ { x: number; z: number }

/** 老的默认：看着市中心这一点 */
export const MAP_LOOK0: V3 = [-60, 0, -30];
/** 镜头在看的那一点的东南上方多远（原来写死的镜头 [150, 480, 456] 减去看的点 [-60, 0, -30]）：站高一点、远一点，平安、CN 塔这些高楼要整栋看得见 */
export const MAP_EYE: V3 = [210, 480, 486];

const ok = (p: PlaceXZ | undefined): p is PlaceXZ => !!p && Number.isFinite(p.x) && Number.isFinite(p.z);

/**
 * back：进楼之前存着的镜头（inside.ts 的 peekMapView），有就原样回去；
 * here：人站的那一片在地图上的地名；home：家那一片的地名（MyPlaces.tsx 的 pinOf / homePin 找出来的，找不到是 undefined）。
 * 回的都是新数组，改了不会动到存着的那一份。
 */
export function mapStart(back: MapView | null, here?: PlaceXZ, home?: PlaceXZ): MapView {
  if (back) return { pos: [...back.pos], target: [...back.target] };
  const at = ok(here) ? here : ok(home) ? home : null;
  const target: V3 = at ? [at.x, 0, at.z] : [...MAP_LOOK0];
  return { pos: [target[0] + MAP_EYE[0], target[1] + MAP_EYE[1], target[2] + MAP_EYE[2]], target };
}
