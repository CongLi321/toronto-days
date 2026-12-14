'use client';
// 上班的时候自己的小人：坐在工位上、站在柜台后面，穿着和旁边同事一样的工服，头上写「名字 · 上班中」。
// 挂在 RoomExtras.tsx 里：正在上班、而且人就在自己公司这间屋的时候，代替 RoomSpots.tsx（平常那个站在门口前排、会去用家具的自己）。
// 站哪、什么姿势、穿什么、手里拿什么，全抄那个位置（workPost.ts），摆法和 Interior.tsx 画街坊的那一段一样——同一个位置怎么摆人，自己就怎么摆。
// 原来站那儿的街坊由 Interior.tsx 用 workPost.ts 的 seatPlan 请到别处，这里不管。
// 不引任何样式表：Interior.tsx → RoomExtras.tsx → 这里，有测试会在 Node 里引 Interior.tsx，Node 读不了 .css。
// 挂上的时候给 body 加 is-onpost：onpost.css 靠它把上班的卡靠到右边（由 InsideExtras.tsx 引进来），左边看得见自己在干活。
import { useEffect, useMemo } from 'react';
import type { Inside } from './households';
import { Body } from './Interior';
import type { RoomExtrasProps } from './RoomExtras';
import type { RoomPlan } from './roomKit';
import { useGame } from './store';
import { isWorkRoom, postIndex, postLook, postStand } from './workPost';

/**
 * 这会儿是不是该画上班的自己：正在上班，而且 v 就是这份工打卡进的那间屋（同一栋楼里的别家、同一家店别的门都不算）。
 * plan：这间屋的图纸，传了就再看一眼图纸里找不找得到位置——找不到就照画平常的自己（今晚每间都找得到，workPost.test.ts 核过）。
 */
export function useOnPost(v: Inside, plan?: RoomPlan): boolean {
  return useGame((s) => !!s.shift && isWorkRoom(v, s.job) && (!plan || postIndex(plan, s.job) >= 0));
}

export default function WorkSelf({ plan }: RoomExtrasProps) {
  const look = useGame((s) => s.look), job = useGame((s) => s.job);
  const s = useMemo(() => postStand(plan, job), [plan, job]);
  const shown = !!s;
  /* 卡靠右的记号跟着自己的小人走：小人画出来了才挂，下班、出门、换屋子（这个组件卸下）就摘掉 */
  useEffect(() => { if (!shown) return; document.body.classList.add('is-onpost'); return () => document.body.classList.remove('is-onpost'); }, [shown]);
  if (!s) return null;
  return (
    <group position={[s.x, s.y || 0, s.z]} name="me">
      <group rotation={[0, s.ry ?? Math.atan2(-s.x * 0.12, 1), 0]}><Body s={s} look={postLook(look, s)} idle="Idle" /></group>
      {/* 脚下的蓝色圆片和平常的自己一样，好认；坐在椅子上、站在柜台圈里（on）的时候不画，免得贴在家具上 */}
      {!s.on && <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.42, 20]} /><meshBasicMaterial color="#1e88e5" transparent opacity={0.55} depthWrite={false} /></mesh>}
    </group>
  );
}
