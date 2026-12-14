// 相机：3D 画面的截图函数由 Canvas 里的组件挂上来
export const shot: { take: (() => string) | null; small: (() => string) | null; exhibit: ((id:string)=>string|null) | null } = { take: null, small: null, exhibit:null };
/** 头顶带绿灯的名字牌（Label.tsx 里 dot 的那种：街上、楼里的居民和在线的玩家），各自挂上来、卸下时摘掉。
    做分享图拍画面的那一帧要先把它们藏起来：图会离开游戏，绿灯在图上读起来像“这些人都在线”，可他们多半是游戏里的居民 */
export const nameTags = new Set<{ visible: boolean }>();
/** 不带这些名字牌拍一帧：先藏、拍、马上放回去。拍是同步的（渲染一帧再导出），屏幕上看不出闪 */
export function bare<T>(take: () => T): T {
  const hid = [...nameTags].filter((o) => o.visible); for (const o of hid) o.visible = false;
  try { return take(); } finally { for (const o of hid) o.visible = true; }
}
