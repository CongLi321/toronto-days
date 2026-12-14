'use client';
// 商业广告在游戏里的样子：大地图路边的电子广告屏、街口头顶的横幅、点开以后的详情。
// 广告位的清单在 server/adslots.mjs；哪条广告挂在哪、挂多久，由运营在后台（/admin 的“广告”页）定。
// 每一条付费广告上都带着“广告”两个字（广告要让人一眼看得出是广告）。
import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { openPromo, sawPromo, setNet, useNet, usePromo, type Promo } from './net';
import type { Layout } from './layouts';
import { bannerSpot } from './promoSpot';
import { spreadXZ } from './spread';
import Baked from './Baked';
import { POSTERS, POSTER_ROTATION_MS } from './billboardPosters';
import { slotOf } from '../server/adslots.mjs';
import { posterTexture } from './billboardTexture';
import PosterGallery, { AdvertiseHere, boardName } from './PosterGallery';
import { MapBillboards, StreetBoards } from './BillboardsView';

export const FONT = '"PingFang SC","Microsoft YaHei",sans-serif';
/** 把一行字缩到放得下为止，返回用的字号 */
export function fit(g: CanvasRenderingContext2D, text: string, max: number, size: number, weight = 'bold'): number {
  let s = size; g.font = `${weight} ${s}px ${FONT}`;
  while (s > 12 && g.measureText(text).width > max) { s -= 2; g.font = `${weight} ${s}px ${FONT}`; }
  return s;
}
/** 一条广告的牌面：底色、大字、小字，底下一条写着广告主和“广告”二字 */
export function promoTex(p: Pick<Promo, 'title' | 'sub' | 'adv' | 'bg' | 'fg'>, w: number, h: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
  const strip = Math.max(18, Math.round(h * 0.17)), body = h - strip;
  g.fillStyle = p.fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  const big = p.sub ? body * 0.5 : body * 0.62;
  fit(g, p.title, w * 0.92, big); g.fillText(p.title, w / 2, p.sub ? body * 0.36 : body * 0.5);
  if (p.sub) { fit(g, p.sub, w * 0.9, body * 0.26, '600'); g.globalAlpha = 0.92; g.fillText(p.sub, w / 2, body * 0.78); g.globalAlpha = 1; }
  g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(0, body, w, strip);
  g.fillStyle = '#ffffff'; g.textAlign = 'left'; fit(g, p.adv, w * 0.7, strip * 0.62, '600'); g.fillText(p.adv, strip * 0.5, body + strip / 2);
  g.textAlign = 'right'; g.font = `bold ${Math.round(strip * 0.62)}px ${FONT}`; g.fillText('Ads', w - strip * 0.5, body + strip / 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** 圆角矩形（老浏览器没有 roundRect 的话就退成直角） */
export function pill(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); g.fill();
}
/** 屏幕右上角的小标签：付费的写“广告”（广告要让人一眼看得出是广告），空着的写“招租” */
function cornerTag(g: CanvasRenderingContext2D, w: number, h: number, text: string) {
  const th = Math.round(h * 0.09), tw = Math.round(th * 2.25), x = w - tw - h * 0.04, y = h * 0.04;
  g.fillStyle = 'rgba(255,255,255,.95)'; pill(g, x, y, tw, th, th * 0.3);
  g.fillStyle = '#1b2033'; g.font = `bold ${Math.round(th * 0.6)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + tw / 2, y + th / 2 + 1);
}
/** 大地图上的电子屏放一条付费广告：左边大标题、一句副标题和一个“点一下看详情”的按钮，右边一块是广告主的标志（取名字的头一个字）和名字 */
export function screenTex(p: Pick<Promo, 'title' | 'sub' | 'adv' | 'bg' | 'fg'>, w: number, h: number): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.fillStyle = p.bg; g.fillRect(0, 0, w, h);
  const shade = g.createLinearGradient(0, 0, w, h); shade.addColorStop(0, 'rgba(255,255,255,.14)'); shade.addColorStop(0.55, 'rgba(255,255,255,0)'); shade.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = shade; g.fillRect(0, 0, w, h);
  /* 右边：广告主 */
  const rx = Math.round(w * 0.68); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(rx, 0, w - rx, h);
  const s = Math.round(h * 0.42), cx = (rx + w) / 2, cy = h * 0.46; g.fillStyle = p.fg; pill(g, cx - s / 2, cy - s / 2, s, s, s * 0.24);
  g.fillStyle = p.bg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${Math.round(s * 0.62)}px ${FONT}`; g.fillText([...p.adv.trim()][0]?.toUpperCase() || 'Ad', cx, cy + s * 0.03);
  g.fillStyle = p.fg; fit(g, p.adv, (w - rx) * 0.86, h * 0.085, '600'); g.fillText(p.adv, cx, cy + s / 2 + h * 0.1);
  /* 左边：标题、副标题、按钮 */
  const lx = h * 0.1, room = rx - lx - h * 0.08; g.textAlign = 'left'; g.fillStyle = p.fg;
  fit(g, p.title, room, h * (p.sub ? 0.24 : 0.28)); g.fillText(p.title, lx, h * (p.sub ? 0.33 : 0.4));
  if (p.sub) { fit(g, p.sub, room, h * 0.11, '600'); g.globalAlpha = 0.92; g.fillText(p.sub, lx, h * 0.55); g.globalAlpha = 1; }
  const bh = h * 0.15, label = 'Tap for details ›'; g.font = `bold ${Math.round(bh * 0.5)}px ${FONT}`; const bw = g.measureText(label).width + bh * 1.1, by = h * (p.sub ? 0.7 : 0.62);
  g.fillStyle = p.fg; pill(g, lx, by, bw, bh, bh / 2); g.fillStyle = p.bg; g.fillText(label, lx + bh * 0.55, by + bh / 2 + 1);
  cornerTag(g, w, h, 'Ads');
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** 没人投广告的屏：放游戏自己的一条形象广告（渐变底色、城市的剪影、游戏的名字），底下一行小字写怎么在这里打广告。几块屏轮着用不同的颜色 */
export const HOUSE_SKINS: string[][] = [['#0e9a8d', '#1a6fd0'], ['#e23b7a', '#8a2be2', '#2a3fb5'], ['#f28a1e', '#d6336c'], ['#2f9e57', '#0b7fab'], ['#5b3fd1', '#1a9fd0']];
// ── 大地图：路边的电子广告屏 ──
/* 以前是立在二十多米高的独立柱上的“高炮”牌：从大地图那个斜着往下看的角度，牌面是竖着的、又高又远，像插在地图上的一面小旗，
   空着的时候还是白底红字的“广告位招租”，很扎眼。现在换成矮的大屏：屏幕往后仰一点、正对着镜头（大地图的镜头不能转，方向是固定的），
   深色的细边框，底下一排小灯，两条斜腿站在地上；空着的时候放游戏自己的形象广告。 */
/** 屏幕正对镜头时要转的角度（大地图的镜头在看的那个点的东南偏南） */
export const SCREEN_YAW = 0.41;
/** 往后仰多少（弧度） */
export const SCREEN_TILT = 0.24;
/** 每块屏在哪。位置写的是地图拉开之前的坐标；都在路边的空地上，CityMap 的 ex 表里给它们留了空，周围不会长出楼和小楼来。
    位置不是随手写的：node tools/headless/map-check.mjs suggest 会检查每块屏有没有压到东西、屏面从镜头那边看过来有没有被树、路灯、高架挡住，
    有的话给出离得最近的干净位置。改了这张表以后要再跑一遍 */
export const MAP_BOARDS: { slot: string; p: [number, number] }[] = [
  { slot: 'map.ave.c', p: [-110, -80] },   /* Midtown, north of Bloor */
  { slot: 'map.ave.w', p: [-562, -62] },   /* Mississauga side, by the 401 */
  { slot: 'map.ave.e', p: [262, -60] },    /* East York */
  { slot: 'map.bay', p: [460, 60] },       /* Scarborough, above the Beaches */
  { slot: 'map.airport', p: [-452, -262] }, /* beside Pearson */
];
/** 普通屏的宽、高，和屏幕下沿离地多高。2026-11-27 主人嫌小，从 44 × 18.7 加大到 66 × 28（三栋小楼那么宽、九层楼那么高） */
export const SCREEN_W = 84, SCREEN_H = 36, SCREEN_LEG = 9; /* 2026-11-27 地图拉开以后又加大了一档（原来 66×28） */
/** 一块屏连腿带斜撑占的地（沿屏的方向半宽、垂直方向半深），CityMap 按它给每块屏留空 */
export const screenKeepOut = (w: number = SCREEN_W): [number, number] => [w / 2 + 6, w * 0.2 + 12];

/**
 * 一块站在地上的电子屏的架子：斜腿、深色边框、底下一排小灯、地上的影子。屏幕上放什么由 children 定——
 * children 画在“屏幕平面”上：原点是屏幕中心，x 向右、y 向上，z = SCREEN_FACE 是屏幕表面。
 */
/* 以前是 0.58：边框的正面在 0.55，屏面只比它靠前 0.03，从大地图那么远看过去显卡分不清谁在前，一拖地图屏面就闪 */
export const SCREEN_FACE = 0.9;
export function ScreenFrame({ w, h, leg = SCREEN_LEG, children }: { w: number; h: number; leg?: number; children: React.ReactNode }) {
  const M = useMemo(() => ({
    bezel: new THREE.MeshLambertMaterial({ color: '#141a2c' }), leg: new THREE.MeshLambertMaterial({ color: '#1c2233' }), pad: new THREE.MeshLambertMaterial({ color: '#b9b6ae' }),
    lamp: new THREE.MeshBasicMaterial({ color: '#ffe7ad' }), shadow: new THREE.MeshBasicMaterial({ color: '#0b1020', transparent: true, opacity: 0.17, depthWrite: false }),
  }), []);
  const cy = leg + (h / 2) * Math.cos(SCREEN_TILT), legH = leg + 2.4;
  /* 腿、墩子、灯的粗细跟着屏的大小走：屏大了腿还那么细，看着像牙签 */
  const t = Math.max(1.25, w * 0.028), pad = t * 2.7;
  /* 背后的斜撑：从地上（屏后面 back 米）顶到屏幕背面的中间。长度和角度按这两个点算，短一点，别从屏幕正面戳出来 */
  const back = Math.max(6, h * 0.34), rise = cy - 1.2, strut = Math.hypot(back, rise) - 0.6, lean = Math.atan2(back, rise);
  /* 架子挂上以后不动：腿、墩子、斜撑、边框并成一块，三盏小灯并成一块（Baked.tsx）。屏面垫高了一点（polygonOffset）、影子是半透明的，都不烤，照原样画；
     屏面换广告只换贴图，不碰架子 */
  return (
    <Baked>
      {/* 影子：太阳在东南，往屏幕背后拖 */}
      <mesh position={[-1.5, 0.14, -(h * 0.3 + 1)]} rotation={[-Math.PI / 2, 0, 0]} material={M.shadow}><planeGeometry args={[w + 4, h * 0.6 + 2]} /></mesh>
      {/* 两条往外撇的腿，各踩一块水泥墩；背后一根斜撑 */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * w * 0.25, legH / 2 - 0.2, -0.7]} rotation={[0.1, 0, -s * 0.09]} material={M.leg}><boxGeometry args={[t, legH, t]} /></mesh>
          <mesh position={[s * (w * 0.25 + 0.3), 0.3, -0.9]} material={M.pad}><boxGeometry args={[pad, 0.6, pad]} /></mesh>
        </group>
      ))}
      <mesh position={[0, rise / 2, -back / 2 - 1.0]} rotation={[lean, 0, 0]} material={M.leg}><boxGeometry args={[t * 0.8, strut, t * 0.8]} /></mesh>
      <mesh position={[0, 0.3, -back - 1.0]} material={M.pad}><boxGeometry args={[pad * 0.9, 0.6, pad * 0.9]} /></mesh>
      <group position={[0, cy, 0]} rotation={[-SCREEN_TILT, 0, 0]}>
        <mesh material={M.bezel}><boxGeometry args={[w + 1.8, h + 1.8, 1.1]} /></mesh>
        {[-0.3, 0, 0.3].map((k) => <mesh key={k} position={[k * w, -(h / 2 + 0.62), 0.75]} material={M.lamp}><boxGeometry args={[Math.max(1.7, w * 0.04), 0.5, 0.4]} /></mesh>)}
        {children}
      </group>
    </Baked>
  );
}

function ScreenBoard({ slot, p: p0, skin }: { slot: string; p: [number, number]; skin: number }) {
  /* MAP_BOARDS 里写的是地图拉开之前的位置（和 CityMap 里给它留的空对得上）；真正立在哪要跟着街区平移 */
  const p = useMemo(() => spreadXZ(p0[0], p0[1]), [p0]);
  const promo = usePromo(slot);
  const booked = useMemo(() => promo ? screenTex(promo, 1024, 436) : null, [promo]);
  useEffect(() => () => booked?.dispose(), [booked]);
  const tex = booked || posterTexture(skin);
  // 屏真的出现在画面里才算一次曝光：隔一秒多看一眼它在不在视野内
  const last = useRef(0), at = useMemo(() => new THREE.Vector3(p[0], SCREEN_LEG + SCREEN_H / 2, p[1]), [p]), v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, clock }) => {
    if (!promo || clock.elapsedTime - last.current < 1.5) return; last.current = clock.elapsedTime;
    v.copy(at).project(camera); if (Math.abs(v.x) < 0.95 && Math.abs(v.y) < 0.95 && v.z < 1 && camera.position.distanceTo(at) < 900) sawPromo(promo, slot);
  });
  return (
    <group name={'ext:screen:' + slot} userData={{ shift: [p[0] - p0[0], p[1] - p0[1]] }} position={[p[0], 0.9, p[1]]} rotation={[0, SCREEN_YAW, 0]} onClick={(e) => { e.stopPropagation(); openPromo(promo, skin, slot); }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
      <ScreenFrame w={SCREEN_W} h={SCREEN_H}>
        <mesh userData={{live:true}} position={[0, 0, SCREEN_FACE]}><planeGeometry args={[SCREEN_W, SCREEN_H]} /><meshBasicMaterial map={tex} toneMapped={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
      </ScreenFrame>
    </group>
  );
}
export function MapPromos() {
  const [turn,setTurn] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTurn(n => (n + 1) % POSTERS.length), POSTER_ROTATION_MS);
    return () => clearInterval(timer);
  }, []);
  return <group>{MAP_BOARDS.map((b, i) => <ScreenBoard key={b.slot} {...b} skin={(i + turn) % POSTERS.length} />)}<MapBillboards yaw={SCREEN_YAW} tilt={SCREEN_TILT} /></group>;
}

// ── 街景：街口头顶的横幅 ──
/**
 * 玩家一走进这条街，前面十来步、头顶上就是它：一块拉在街道上空的牌子，两头用钢索固定在街边的楼上
 * （楼矮就拉到楼顶的小桅杆上，没有楼就拉到街沿的立杆上）。挂在哪、怎么让开树和路灯，见 promoSpot.ts。
 * 没有投放的时候什么都不挂。
 */
export function StreetPromo({ district, L }: { district: string; L: Layout }) {
  /* besides the bookable banner, every street has its scenery boards: rooftop boards, wall posters, a bus-shelter ad (BillboardsView.tsx) */
  return <><StreetBanner district={district} L={L} /><StreetBoards district={district} L={L} /></>;
}
function StreetBanner({ district, L }: { district: string; L: Layout }) {
  const slot = 'street.' + district, promo = usePromo(slot);
  const spot = useMemo(() => bannerSpot(L, district), [L, district]);
  const tex = useMemo(() => (promo && spot ? promoTex(promo, Math.min(2048, Math.round((256 * spot.w) / spot.h)), 256) : null), [promo, spot]);
  useEffect(() => () => tex?.dispose(), [tex]);
  useEffect(() => { if (promo && spot) sawPromo(promo, slot); }, [promo, slot, spot]);
  const steel = useMemo(() => new THREE.MeshLambertMaterial({ color: '#59626e' }), []), cable = useMemo(() => new THREE.MeshLambertMaterial({ color: '#2b3038' }), []);
  if (!promo || !tex || !spot) return null;
  const { x, w, h, y, ends } = spot;
  return (
    <group position={[x, 0, 0]} onClick={(e) => { e.stopPropagation(); openPromo(promo); }}>
      <mesh position={[0, y, 0]} material={steel}><boxGeometry args={[0.14, h + 0.14, w + 0.14]} /></mesh>
      {/* 店名标签是“永远画在最上面”的小牌子，会盖住远处的东西。横幅排在它们后面画（renderOrder 更大、照常比较远近），
          这样更远处那些店的标签不会盖在广告上，而横幅自己照样会被近处的楼挡住 */}
      <mesh position={[-0.08, y, 0]} rotation={[0, -Math.PI / 2, 0]} renderOrder={11}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} transparent /></mesh>
      <mesh position={[0.08, y, 0]} rotation={[0, Math.PI / 2, 0]} renderOrder={11}><planeGeometry args={[w, h]} /><meshBasicMaterial map={tex} transparent /></mesh>
      {ends.map((e, i) => {
        const s = Math.sign(e.z), cz = s * (w / 2 + 0.07), az = e.kind === 'wall' ? e.z - s * 0.05 : e.z;
        return (
          <group key={i}>
            {/* 上下两个角各一根钢索，拉到同一个固定点 */}
            {[y + h / 2, y - h / 2].map((cy) => {
              const dz = az - cz, dy = e.y - cy;
              return <mesh key={cy} position={[0, (cy + e.y) / 2, (cz + az) / 2]} rotation={[Math.atan2(-dy, dz), 0, 0]} material={cable}><boxGeometry args={[0.04, 0.04, Math.hypot(dz, dy)]} /></mesh>;
            })}
            {e.kind === 'wall'
              ? <mesh position={[0, e.y, e.z - s * 0.03]} material={steel}><boxGeometry args={[0.3, 0.3, 0.06]} /></mesh>
              : <mesh position={[0, (e.from + e.y + 0.1) / 2, e.z]} material={steel}><boxGeometry args={[0.14, e.y + 0.1 - e.from, 0.14]} /></mesh>}
          </group>
        );
      })}
    </group>
  );
}

// ── 点开广告以后的详情（也用来显示“广告位招租”） ──
export function PromoSheet() {
  const open = useNet((s) => s.promoOpen), list = useNet((s) => s.promos), contact = useNet((s) => s.promoContact);
  useEffect(() => {
    const url = new URL(window.location.href);
    const ad = POSTERS.findIndex(p => p.id === url.searchParams.get('billboardAd'));
    if (ad < 0) return;
    const board = url.searchParams.get('billboard') || '';
    openPromo(null, ad, slotOf(board) ? board : '');
    url.searchParams.delete('billboardAd');
    url.searchParams.delete('billboard');
    window.history.replaceState(window.history.state, '', url);
  }, []);
  const index = useNet(s => s.promoPoster), location = useNet(s => s.promoLocation);
  useEffect(() => {
    if (!open) return;
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setNet({ promoOpen: '' }); };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [open]);
  if (!open) return null;
  const close = () => setNet({ promoOpen: '' }); const p = list.find((x) => x.id === open) || null;
  return (
    <div className="board-overlay" onClick={close}>
      <div className="card promo-sheet" role="dialog" aria-label={p ? p.title : 'Billboard posters'} onClick={(e) => e.stopPropagation()}>
        {p ? (
          <>
            <div className="promo-face" style={{ background: p.bg, color: p.fg }}><b>{p.title}</b>{p.sub && <span>{p.sub}</span>}</div>
            <div className="card-b">
              <p className="promo-adv"><em className="badge ad">Ad</em> {p.adv}</p>
              {p.detail && <p className="promo-detail">{p.detail}</p>}
              {p.url && <p className="promo-url">{p.url}</p>}
              <div className="promo-btns">
                {p.url && <button onClick={() => window.open(p.url, '_blank', 'noopener,noreferrer')}>Open this link</button>}
                <button className="ghost" onClick={close}>Close</button>
              </div>
              <div className="note">This is a paid ad. The content is provided by the advertiser.</div>
            </div>
          </>
        ) : (
          <div className="board-gallery-wrap">
            <header className="board-gallery-header"><div><small>{boardName(location)}</small><h2>Billboard posters</h2></div><button type="button" aria-label="Close billboards" onClick={close}>×</button></header>
            <PosterGallery key={location + index} initial={index} board={location} />
          </div>
        )}
        <AdvertiseHere location={boardName(location)} contact={contact} />
      </div>
    </div>
  );
}
