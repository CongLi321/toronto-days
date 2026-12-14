'use client';
// 屋里 3D 的“挂载点”：Interior.tsx 把它画在屋子那个组里（摆设、会动的东西、街坊、背景人的后面）。
// 以后往屋里多画什么（能用的家具上的小标、玩家自己的小人、同屋的真人……），都只在这个文件里加自己的那一行，不用再碰 Interior.tsx。
// 2026-11-27 建的时候是空的；同一天挂上了 RoomSpots（家具上的小标和自己的小人）。
import ExhibitCamera from './ExhibitCamera';
import MiltonTrack from './MiltonTrack';
import StadiumView from './StadiumView';
import NiagaraFallsLandscape from './NiagaraFallsLandscape';
import PineLakeLandscape from './PineLakeLandscape';
import WoodbineGround from './WoodbineGround';
import { insideNow } from './inside';
import type { Inside } from './households';
import RoomSpots, { SELF_SHOWN } from './RoomSpots'; import WorkSelf, { useOnPost } from './WorkSelf'; import Roomies, { roomiesShown } from './Roomies';
import type { RoomPlan, Stand } from './roomKit';
import ShowroomBits from './ShowroomBits';

/** v 是哪间屋；plan 是这间屋的图纸（Interior.tsx 画的就是它）；taken 是这会儿屋里画出来的人各占着哪个位置（有名有姓的街坊在前，背景人在后） */
export interface RoomExtrasProps { v: Inside; plan: RoomPlan; taken: Stand[] }

/**
 * 这会儿屋里多画了几个玩家（自己的小人、同屋的真人）。
 * Interior.tsx 用它给背景人让位置：省电模式下屋里带骨骼的人有上限，多画一个玩家就少画一个背景人。
 * 自己的小人每间屋都画（RoomSpots.tsx），所以在屋里是 1；同屋的真人（Roomies.tsx）画出来几位，再加几位。
 */
export function playersShown(): number { return insideNow() ? SELF_SHOWN + roomiesShown() : 0; }

export default function RoomExtras(props: RoomExtrasProps) {
  const onPost = useOnPost(props.v, props.plan); /* 上班的时候自己坐在工位上、穿工服（WorkSelf.tsx），不站门口 */
  /* 各项在这里挂自己的那一行 */
  return (
    <>
      {onPost ? <WorkSelf {...props} /> : <RoomSpots {...props} />}
      <Roomies {...props} />{/* 同屋的真人（Roomies.tsx）：和自己的小人分开画，上班的时候也画在空位上 */}
      {props.plan.kind === 'arena' && (props.plan.v === 'raptors' || props.plan.v === 'ballpark') && <StadiumView venue={props.plan.v} />}
      {props.plan.kind === 'pier' && props.plan.v === 'beach' && <WoodbineGround />}
      {props.plan.kind === 'pier' && props.plan.v === 'niagara' && <NiagaraFallsLandscape />}
      {props.plan.kind === 'pier' && props.plan.v === 'pinelake' && <PineLakeLandscape />}
      {props.plan.v === 'motor' && <ExhibitCamera />}
      {props.plan.v === 'velodrome' && <MiltonTrack />}
      <ShowroomBits {...props} />{/* the Auto Mall hall only: price tags over the cars, the delivery bay (ShowroomBits.tsx) */}
    </>
  );
}
