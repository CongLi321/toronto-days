'use client';
// 进了屋以后屏幕上多出来的东西的“挂载点”（左下角那一块：屋里能做的事、钓鱼的面板……）。InsideBar.tsx 在屋里的时候画它。
// 以后谁要往屋里的屏幕上加东西，都只在这个文件里加自己的那一行，不用再碰 InsideBar.tsx。
// 为什么用 createPortal 挂到 body 上：顶上那一条（.inside-bar）带着 transform，写在它里面的 position: fixed 会跟着它走，
// 不再是贴着屏幕；挂出去以后，.rx-root 才真的在屏幕的左下角。
// 这里的东西永远不改 panel：在场所的屋里，谁把 panel 改掉或清掉，人就被弹出屋（见 InsideBar.tsx）。
// 2026-11-27 建的时候是空的；同一天挂上了 RoomUseBar（左下角的「🖐」和选中以后那一条）。
import { createPortal } from 'react-dom';
import type { Inside } from './households';
import RoomUseBar from './RoomUseBar'; import FishGame from './FishGame'; import { onRun } from './roomDo'; import { registerFish } from './fishUi'; import { holdThing, letGo } from './roomUi'; import { registerAirport } from './airportFlow';
import GalleryGuide from './GalleryGuide';
import CamModes from './CamModes';
import { useAirportPass } from './airportFlow'; import { useArriveInto } from './mapGo'; import './roomx.css'; import './onpost.css'; import { useMove } from './moveDo'; import { useRoomies } from './Roomies';

/* 交给别的文件处理的家具（钓鱼的 fish / fishinfo、机场的 pass / security / board）：各专题导出一个登记函数，在这里拿 roomDo.ts 的 onRun 登记一次 */ registerFish(onRun, { hold: holdThing, free: letGo }); registerAirport(onRun); /* 钓鱼的时候小人坐在钓位上，一直到关面板（roomUi.ts 的 holdThing） */

/**
 * 不管在不在屋里都会跑的钩子（InsideBar.tsx 每次画都先调它，在“不在屋里就什么都不画”那一句的前面）。
 * 给“到了那条街自动进屋”这一类要一直看着的事用。v 是现在在哪间屋，不在屋里是 null。
 */
export function useInsideExtras(v: Inside | null): void {
  useArriveInto(); useAirportPass(); useMove(); useRoomies(v); /* 各项在这里加自己的那一行（只能加钩子或者不带条件的调用：钩子的先后不能变）。到了机场自动进出发大厅；离开机场作废登机牌；回家、上班两条规矩要一直看着的，见 moveDo.ts */
}

export default function InsideExtras({ v, onExit }: { v: Inside; onExit: () => void }) {
  if (typeof document === 'undefined') return null; /* 服务器上没有 body 可挂 */
  return createPortal(
    <div className="rx-root">
      <RoomUseBar v={v} onExit={onExit} />
      {v.place === 'trip_guanlan' && <GalleryGuide />}
      <FishGame v={v} />{/* 各项在这里挂自己的那一行 */}
      <CamModes />{/* the view switch on the right edge: Above / Inside (RoomCam.tsx) */}
    </div>,
    document.querySelector('main') || document.body, /* 挂在 <main> 里，不挂 body：<main> 是 position: fixed，自成一层，分享面板、手机、成就卡都在它里面；挂在 body 上的这一块会盖在它们上面（钓鱼面板压着“存成图片”） */
  );
}
