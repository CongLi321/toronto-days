'use client';
import { useEffect, useMemo, useState } from 'react';
import { rigid } from './spread';
import { textTex } from './night';
import { SCREEN_FACE, SCREEN_YAW, ScreenFrame } from './Promos';
import { openPromo, sawPromo, useNet, usePromo } from './net';
import { set, useGame } from './store';

import { posterTexture } from './billboardTexture';
import { POSTERS } from './billboardPosters';
import { AD_INVITE } from './billboardCopy';

/** 全城大屏的宽和高（路边的普通屏是 66 × 28）。2026-11-27 跟着普通屏一起加大，以前是 60 × 26 */
export const BIG_W = 100, BIG_H = 43; /* 2026-11-27 又加大了一档（原来 88×38；再宽就碰到路边的树和灯了） */
/** 立在哪（地图拉开之前的坐标）：市中心中心区那块地的南半边。整块屏都在地块上——再往南，西头会压到露出来的那段竖向路；再往西会碰到市政厅大屋顶的翘角 */
const AT: [number, number] = [24, 62];
/** 大屏在地图上的位置（拉开以后的）：CityMap 按它在四周留空，不让小楼和楼长到屏里去 */
export function adBoardXZ(): [number, number] { const [dx, dz] = rigid(AT[0], AT[1]); return [AT[0] + dx, AT[1] + dz]; }
/** 弥敦菲腊广场上的全城大屏：谁订了就显示谁的广告词，全服的人都看得到。没人订的时候显示招租。点一下去订 */
export default function AdBoard() {
  const ad = useNet((s) => (s.ad && s.ad.until > Date.now() ? s.ad : null));
  // 没人订的时候放公益广告：多伦多十大观念，按游戏里的日子一天换一句
  const day = useGame((s) => Math.floor(s.mins / 1440));
  /* 商业广告（运营在后台投的）和玩家自己订的广告词都有的时候，每 10 秒轮一次；只有一样就一直显示那一样 */
  const promo = usePromo('map.civic'); const [turn, setTurn] = useState(0);
  useEffect(() => { if (!promo || !ad) return; const h = setInterval(() => setTurn((x) => x + 1), 10000); return () => clearInterval(h); }, [promo, ad]);
  const show = promo && (!ad || turn % 2 === 0) ? promo : null;
  useEffect(() => { if (show) sawPromo(show, 'map.civic'); }, [show]);
  const text = show ? (show.sub ? `${show.title}\n${show.sub}` : show.title) : ad ? ad.text : '';
  const index = day % POSTERS.length;
  const by = show ? `Ad · ${show.adv}` : ad ? `—— ${ad.by}` : AD_INVITE;
  const tx = useMemo(() => !show && !ad ? posterTexture(index) : textTex(show ? show.bg : ad ? '#101a3a' : '#8e1c1c', text, show ? show.fg : ad ? '#ffe082' : '#fff3c4', 1024, 320), [text, ad, show, index]);
  const sub = useMemo(() => textTex('#0b1026', by, '#90caf9', 1024, 80), [by]);
  // 字每天换一句（或者有人订了广告）：换下来的那张贴图要释放
  useEffect(() => () => { if (show || ad) tx.dispose(); }, [tx, show, ad]); useEffect(() => () => sub.dispose(), [sub]);
  return (
    <group name="ext:adboard" userData={{ shift: rigid(AT[0], AT[1]) }} position={[AT[0] + rigid(AT[0], AT[1])[0], 0.9, AT[1] + rigid(AT[0], AT[1])[1]]} rotation={[0, SCREEN_YAW, 0]} onClick={(e) => { e.stopPropagation(); if (!show && ad) set({ panel: 'ad' }); else openPromo(show, index, 'map.civic'); }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
      {/* 和路边那些屏是同一种架子（见 Promos.tsx 的 ScreenFrame），大一号：上面八成是正文，底下一条是落款 */}
      {/* the screen stands on the roof of a low building on Yonge-Dundas Square (a podium with a band of shop windows), not on bare ground */}
      <mesh position={[0, 4.6, -7]}><boxGeometry args={[BIG_W * 0.94, 9.2, 13]} /><meshLambertMaterial color="#b9b2a4" /></mesh>
      <mesh position={[0, 3.4, -0.4]}><boxGeometry args={[BIG_W * 0.9, 3.6, 0.3]} /><meshLambertMaterial color="#3f5566" /></mesh>
      <mesh position={[0, 9.5, -7]}><boxGeometry args={[BIG_W * 0.96, 0.7, 14]} /><meshLambertMaterial color="#8d949b" /></mesh>
      <ScreenFrame w={BIG_W} h={BIG_H} leg={10}>
        <mesh position={[0, show || ad ? BIG_H * 0.1 : 0, SCREEN_FACE]}><planeGeometry args={[BIG_W, show || ad ? BIG_H * 0.8 : BIG_H]} /><meshBasicMaterial map={tx} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
        {(show || ad) && <mesh position={[0, -BIG_H * 0.4, SCREEN_FACE]}><planeGeometry args={[BIG_W, BIG_H * 0.2]} /><meshBasicMaterial map={sub} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>}
      </ScreenFrame>
    </group>
  );
}
