'use client';
// 盖在游戏画面上面的几层（分享面板、成就卡、下一步的条）都挂在这里：Game.tsx 是 CRLF 文件，少碰一次是一次。
import ShareSheet from './ShareSheet'; import LoopBits from './LoopBits'; import AchLayer from './AchCard'; import CarShop from './AutoMallSheets';
/* AutoMallSheets (2026-11-28): the Auto Mall's inspect / compare / checkout sheets and the key handover; under the share sheet and the achievement cards, which sit higher */
export default function SheetBits() { return <><CarShop /><ShareSheet /><AchLayer /><LoopBits /></>; }
