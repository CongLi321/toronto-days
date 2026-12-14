'use client';
// 家门口停着的车（2026-11-27）：买了车以前只有赶路的时候看得见，现在停在自己家门口，来串门的好友先看到它。
// 车就是赶路时那辆方块车（RideScene.tsx 的 BoxCar），颜色按车的档次（showOff.ts 的 CAR_COLOR）；停在哪、牌子写什么在 homeSpot.ts。
// 只有真人玩家的家门口有车：自己家读自己的存档，好友家读房主报上来的那一份（没报、或者不公开，就没有车）。
import Label from './Label';
import { BoxCar } from './RideScene';
import { isLite } from './lite';
import { CAR_COLOR } from './showOff';
import { PLATE_Y, carPlate, carSpot, isCar } from './homeSpot';

/** 省电模式的车：只画车身和车顶两块（轮子、尾灯不画，少六次绘制）。车身往下多画一截，离地只留十二公分，看不出少了轮子，也不飘 */
function LiteCar({ color }: { color: string }) {
  return (
    <group>
      <mesh position={[0, 0.49, 0]}><boxGeometry args={[1.8, 0.74, 4.1]} /><meshLambertMaterial color={color} /></mesh>
      <mesh position={[0, 1.08, 0.15]}><boxGeometry args={[1.62, 0.5, 2.1]} /><meshLambertMaterial color="#1e2a38" /></mesh>
    </group>
  );
}

/**
 * w、d：屋子的宽和深（扩建过的按扩建后的传）。car：车的编号，没有车或者不认识的编号就什么都不画。
 * owner：去好友家串门时传房主的名字，牌子写「名字的车」；自己家不传，写「我的车」。
 */
export default function HomeCar({ w, d, car, owner }: { w: number; d: number; car?: string | null; owner?: string }) {
  if (!isCar(car)) return null;
  const s = carSpot(w, d), color = CAR_COLOR[car] || CAR_COLOR.mini;
  return (
    <group position={[s.x, s.y, s.z]}>
      <group rotation={[0, s.ry, 0]}>{isLite() ? <LiteCar color={color} /> : <BoxCar color={color} />}</group>
      {/* 牌子是贴在屏幕上的字（不是一块板子），不占地方，镜头怎么转都正对着 */}
      <Label position={[0, PLATE_Y, 0]} kind={owner ? 'tag' : 'mine'} px={22} text={carPlate(car, owner)} />
    </group>
  );
}
