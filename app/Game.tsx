'use client';
import { DISTRICTS, type DistrictId } from './data';
import { pushCards } from './achUi';
import { SPOTS, spotPlace } from './spots';
import { goPlace } from './placeGo';
import { goStreet } from './moveDo';
import TrialResults from './TrialResults';
import { TrialClock, TrialOpening, TrialTools } from './Trial';
import { config } from './trialMetrics';
import { PromoSheet } from './Promos'; import SheetBits from './SheetBits';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import CityLoading from './CityLoading';
import { useFrame } from '@react-three/fiber';
import GameCanvas from './GameCanvas';
import CityScene from './CityMap';
import StreetScene from './Street';
import RoomScene from './Room';
import DayNight from './DayNight';
import Hud from './Hud';
import Phone from './phone/Phone';
import MeetupSync from './MeetupSync';
import { CallBar } from './Social';
import { startClock, useGame } from './store';
import { cloudSave, connect, reportScene, send, setNet, useNet } from './net';
import { get } from './store';
import { JOBS } from './data';
import './voice';
import { shot } from './shot';
import Rain from './Rain';
import Sky from './Sky';
import SceneRoot from './SceneRoot';
import { isLite } from './lite';
import { worthOf } from './store';
import { CreatePanel, CreateScene } from './Create';
import { checkAchievements, checkDream } from './store';
import { useThree } from '@react-three/fiber';
import ResidentSheet from './ResidentSheet';
import TravelSheet from './TravelSheet'; import GovSheet from './GovSheet';
import MeSheet from './MeSheet';
import PortraitMaker from './PortraitMaker';
import HouseCard from './HouseCard';
import RideScene from './RideScene';
import RideHud from './RideHud';
import MapWalkHud from './MapWalkHud';
import { useRide } from './trip';
import InteriorScene from './Interior';
import InsideBar from './InsideBar';
import LocalPlay from './LocalPlay';
import { currentDestination } from './budget';
import { useInside } from './inside'; import PerfProbe from './PerfProbe';

/** 给手机「相机」用：渲染一帧并导出图片 */
function Shot() {
  const { gl, scene, camera } = useThree(); const r3f = useThree((s) => s.get);
  useEffect(() => {
    shot.take = () => { const vo = camera.view?.enabled ? { ...camera.view } : null; if (vo) camera.clearViewOffset(); gl.render(scene, camera); const url = gl.domElement.toDataURL('image/jpeg', 0.9); if (vo) camera.setViewOffset(vo.fullWidth, vo.fullHeight, vo.offsetX, vo.offsetY, vo.width, vo.height); return url; }; /* 屋里卡靠右时镜头是往左偏着的（Interior.tsx 的 frame）：拍照那一帧先摆正再拍，不然图上屋子挤在左边、右边空一大块 */
    // 发动态用的小图：缩到 480 宽，压到几十 KB
    shot.small = () => {
      gl.render(scene, camera); const src = gl.domElement; const w = 480, h = Math.round((src.height / src.width) * w);
      const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d')!.drawImage(src, 0, 0, w, h);
      return c.toDataURL('image/jpeg', 0.6);
    };
    // 显卡把画面收回去了（手机切到后台久了、显存紧张时会这样）：画布会变成一片空白，告诉外面一声
    const el = gl.domElement; const lost = (e: Event) => { e.preventDefault(); window.dispatchEvent(new Event('sz-gl-lost')); };
    el.addEventListener('webglcontextlost', lost);
    // 开发时把场景挂到 window 上，方便在控制台里查材质（正式构建不暴露）
    if (process.env.NODE_ENV !== 'production') { const w = window as unknown as Record<string, unknown>; w.__scene = scene; w.__gl = gl; w.__r3f = r3f; /* __r3f().camera / .controls：检查的时候把镜头挪到指定的地方 */ }
    return () => { shot.take = null; shot.small = null; el.removeEventListener('webglcontextlost', lost); };
  }, [gl, scene, camera, r3f]);
  return null;
}

function FirstSceneFrame({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame(({ gl }) => {
    if (!gl.getContext().isContextLost() && ++frames.current === 2) onReady();
  });
  return null;
}

const FOG: Record<string, [number, number]> = { map: [9000, 20000] /* 大地图不要雾：整座城要看得清清楚楚 */, street: [60, 230], room: [26, 95] /* rooms: a light haze in the far half of the big halls, in the room's own background colour (RoomShell.tsx) */, create: [9000, 20000] /* 开场也不要雾 */ };

export default function Game() {
  if (config().enabled && new URLSearchParams(location.search).has('results')) return <TrialResults />;
  return <GameScene />;
}
function GameScene() {
  const mode = useGame((s) => s.mode); const lite = isLite();
  const inside = useInside((s) => !!s.at); /* 进了某栋楼：画屋里，不画外面 */
  const ride = useRide(); /* 在路上：只画路上那一段（RideScene），别的场景先不画 */
  const wall = useGame((s) => s.wall), floor = useGame((s) => s.floor);
  const district = useGame((s) => s.district);
  const status = useNet((s) => s.status); const created = useGame((s) => s.created); const friends = useNet((s) => s.friends.length);
  useEffect(() => {
    if (!created) return;
    const address = new URL(location.href), target = currentDestination(address.searchParams.get('visit'));
    if (!target || !Object.hasOwn(DISTRICTS, target)) return;
    address.searchParams.delete('visit');
    window.history.replaceState(null, '', address.pathname + address.search + address.hash);
    if (SPOTS[target]) goPlace(spotPlace(SPOTS[target]));
    else goStreet(target as DistrictId);
  }, [created]);
  const isMap = created && !ride && !inside && mode === 'map';
  const visit = useMemo(() => ({ isMap }), [isMap]);
  const [admitted, setAdmitted] = useState<typeof visit | null>(null);
  const [presented, setPresented] = useState<typeof visit | null>(null);
  const needsGate = isMap || !presented;
  const allowScene = !needsGate || admitted === visit;
  const loading = needsGate && presented !== visit;
  useEffect(() => {
    if (allowScene) return;
    // Let the HTML transition paint before mounting the city geometry on the main thread.
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => setAdmitted(visit)); });
    return () => cancelAnimationFrame(frame);
  }, [allowScene, visit]);
  const onReady = useCallback(() => setPresented(visit), [visit]);
  const hasPartner = useNet((s) => !!s.love.partner), married = useNet((s) => s.love.married);
  useEffect(() => { const h = setInterval(() => { checkDream(friends); pushCards(checkAchievements(friends, { partner: hasPartner, married })); }, 4000); return () => clearInterval(h); }, [friends, hasPartner, married]);
  useEffect(() => startClock(), []);
  useEffect(() => { connect(); }, []);
  const furn = useGame((s) => s.furn), home = useGame((s) => s.home);
  const ext = useGame((s) => s.ext[s.home] || 0);
  useEffect(() => { if (status === 'on' && created) send({ t: 'room.put', furn, home, wall, floor, ext }); }, [furn, home, wall, floor, ext, status, created]);
  useEffect(() => {
    if (status !== 'on' || !created) return;
    const put = () => { const g = get(); send({ t: 'rank.put', worth: worthOf(g), day: Math.floor(g.mins / 1440) + 1, job: g.job ? JOBS[g.job].name : 'Unemployed' }); };
    put(); cloudSave(); const h = setInterval(() => { put(); cloudSave(); }, 45000); return () => clearInterval(h);
  }, [status, created]);
  // 串门只在“屋里”这个画面有意义：不管怎么离开的（按 M、按 H、点地图），出了屋就算告辞，
  // 不然下次回自己家，看到的还是别人的房间
  const visiting = useNet((s) => s.visit?.id || '');
  useEffect(() => { if (visiting && mode !== 'room') setNet({ visit: null }); }, [mode, visiting]);
  // 街上的位置由街景每帧上报；地图和出租屋只报“我在哪”
  useEffect(() => { if (status === 'on' && !inside && mode !== 'street') reportScene(mode); }, [mode, status, visiting, inside]);
  // 画面被显卡收回：盖一层提示，点一下重新加载（存档在本机，接着玩）
  const [glLost, setGlLost] = useState(false);
  useEffect(() => { const h = () => setGlLost(true); window.addEventListener('sz-gl-lost', h); return () => window.removeEventListener('sz-gl-lost', h); }, []);
  return (
    <main>
      <TrialClock />
      {glLost && <button className="gl-lost" onClick={() => location.reload()}><b>The screen took a break</b><span>The game was in the background too long and the system reclaimed the display. Tap to restore; your progress is safe.</span></button>}
      <GameCanvas camera={{ position: [110, 300, 300], fov: 42, near: 1, far: 9000 }} shadows={!lite}>
        <Shot /><PerfProbe />
        <PortraitMaker />{/* 拍头像：把小人的上半身画成一张小图，界面上的头像用它（portrait.ts） */}
        {created && !inside && <Rain />}{/* 省电模式下雨丝少一半，见 Rain.tsx */}
        {/* 天空只在平视的场景里画：大地图是俯视，看不到天；出租屋在室内 */}
        {!lite && (!created || (mode === 'street' && !inside)) && <Sky far={created ? 420 : 480} />}
        <DayNight fog={created ? FOG[inside ? 'room' : mode] : FOG.create} ambient={inside ? 0.35 : !created || mode !== 'map' ? 1.3 : 1} sunK={inside && created ? 0 : 1} shadow={!lite && created && !inside && (mode === 'street' || mode === 'room')} />{/* inside a room the sky light is turned down and the sun off: RoomShell.tsx lights the room */}
        <Suspense fallback={null}>
          {allowScene && <>
          {/* 每个场景包在 SceneRoot 里：换场景时把上一个场景占的显存释放掉 */}
          {!created && <SceneRoot key="create"><CreateScene /></SceneRoot>}
          {created && ride && <SceneRoot key="ride"><RideScene ride={ride} /></SceneRoot>}
          {created && !ride && inside && <SceneRoot key="inside"><InteriorScene /></SceneRoot>}
          {created && !ride && !inside && mode === 'map' && <SceneRoot key="map"><CityScene /></SceneRoot>}
          {created && !ride && !inside && mode === 'street' && <SceneRoot key={'street:' + district}><StreetScene district={district} /></SceneRoot>}
          {created && !ride && !inside && mode === 'room' && <SceneRoot key="room"><RoomScene /></SceneRoot>}
          {loading && <FirstSceneFrame onReady={onReady} />}
          </>}
        </Suspense>
      </GameCanvas>
      {!glLost && loading && <CityLoading stage={isMap ? 'map' : 'scene'} />}
      {created ? <><Hud />{config().arm !== 'control' && <TrialTools />}<InsideBar /><LocalPlay /><MeSheet /><HouseCard /><ResidentSheet /><MeetupSync /><Phone /><TravelSheet /><GovSheet /><RideHud /><MapWalkHud /><CallBar /><PromoSheet /><SheetBits /></> : config().on('opening') && config().arm !== 'control' ? <TrialOpening /> : <CreatePanel />}
    </main>
  );
}
