'use client';
// 屋里后墙顶上的名字牌：第一行是店名（就是街上招牌上的那几个字，跟着 brands.ts 的开关走，不另写一套），第二行是地址——
// 「圣劳伦斯市场 · 第 18 家」「地块 41-17」「第 301 栋」，地铁站写这一片的线路；整栋楼的地标地址就是它自己的名字，只写一行。
// 为什么要有它：装扮（roomDress.ts）多出来的那件摆设在手机上只有二十来个像素，光看东西认不出是哪一家；牌子上写着，在屋里截的图也自己写着这是哪。
// 牌子立在后墙的顶上，不挡屋里任何东西；镜头为它多让出 PLATE_TOP 米（Interior.tsx 的 frame）。自己发亮，白天黑夜一样看得清；不跟着屋子左右对调，字不会反。
// 一块贴图、一次绘制；换了屋子、出了门，贴图释放掉（材质和形状由 three 的场景收拾）。
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { addressOf } from './buildings';
import type { Inside } from './households';
import type { RoomPlan } from './venueRooms';

/** 名字牌占后墙上面多高（米）：镜头要多让出这么多，不然牌子被切掉 */
export const PLATE_TOP = 0.9;
/** 牌子多大（米）、底边离墙顶多高；贴图多少像素。4 比 1 的长条，贴图和牌子一个比例，字不会被拉扁 */
export const PLATE = { w: 3.2, h: 0.8, lift: 0.05, px: 768, py: 192 } as const;

/**
 * 名字牌上的字：[店名, 地址]。地址认不出来、或者店名里已经有它（整栋楼的地标：地址就是「第一加拿大广场」）只写一行。
 * 店名空着的（不该有，开发工具里随手编的）写「这里」，牌子上不出现空白和 undefined。
 */
export function plateLines(v: Inside): string[] {
  const title = String(v.title || '').trim() || 'here', addr = addressOf(v).trim();
  return !addr || title.includes(addr) ? [title] : [title, addr];
}

/** 牌子放哪、多大：正中对着镜头，立在后墙顶上（底边比墙顶高 lift），厚度方向落在后墙的正上方。屋子再窄也左右各留半米 */
export function plateBox(plan: Pick<RoomPlan, 'w' | 'd' | 'h'>): { pos: [number, number, number]; w: number; h: number } {
  const w = Math.min(PLATE.w, plan.w - 1), h = (w * PLATE.h) / PLATE.w;
  return { pos: [0, plan.h + PLATE.lift + h / 2, -plan.d / 2 - 0.1], w, h };
}

/* 深色木底、金边、暖白的字：和屋里的灯光无关，自己亮 */
const INK = { bg: '#2a2420', edge: '#c9a04a', name: '#ffe7b0', addr: '#e0d2b4' };
const FONT = (px: number): string => `bold ${px}px "PingFang SC","Microsoft YaHei",sans-serif`;
/**
 * 画牌子：两行的时候店名大、地址小（店名是一眼要认的，地址是看清了再读的），一行的时候店名更大。
 * 和 night.ts 的 textTex 不同的地方就在这里：那个函数每行一样大，店名会被地址那一行拖小一半。字太长就缩到放得进框里。
 */
function plateTex(lines: readonly string[]): THREE.CanvasTexture {
  const W = PLATE.px, H = PLATE.py, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = INK.bg; g.fillRect(0, 0, W, H); g.strokeStyle = INK.edge; g.lineWidth = 6; g.strokeRect(9, 9, W - 18, H - 18);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const put = (t: string, px: number, y: number, col: string) => { g.font = FONT(px); const m = g.measureText(t).width, max = W - 72; if (m > max) g.font = FONT(Math.floor((px * max) / m)); g.fillStyle = col; g.fillText(t, W / 2, y); };
    if (lines.length > 1) { put(lines[0], 84, H * 0.39, INK.name); put(lines[1], 44, H * 0.77, INK.addr); } else put(lines[0] || '', 100, H / 2 + 3, INK.name);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/** The Bloor mainspace has a framed wordmark behind the microphone. Anchor the
 * lettering to the dressed sign so it also follows the larger walkable room. */
export function VenueSign({ plan, item, text, left=false }: { plan: RoomPlan; item: string; text: string; left?: boolean }) {
  const face = plan.items.find(part => part.n === item)?.parts[0];
  const texture = useMemo(() => plateTex([text]), [text]);
  useEffect(() => () => texture.dispose(), [texture]);
  if (!face) return null;
  const [x,y,z] = face.p;
  return <mesh position={left ? [x+face.s[0]/2+.004,y,z] : [x,y,z+face.s[2]/2+.004]} rotation={[0,left ? Math.PI/2 : 0,0]}>
    <planeGeometry args={[(left ? face.s[2] : face.s[0]) * .92, face.s[1] * .83]} />
    <meshBasicMaterial map={texture} toneMapped={false} />
  </mesh>;
}

/** 屋里后墙顶上那块名字牌 */
export default function RoomPlate({ v, plan }: { v: Inside; plan: RoomPlan }) {
  const text = plateLines(v).join('\n'), b = plateBox(plan);
  const tex = useMemo(() => plateTex(text.split('\n')), [text]);
  useEffect(() => () => tex.dispose(), [tex]); /* 换了一块牌子（进了别的屋）或者出门：旧贴图释放掉 */
  return (
    <mesh name="room-plate" position={b.pos}>
      <planeGeometry args={[b.w, b.h]} /><meshBasicMaterial map={tex} toneMapped={false} />
    </mesh>
  );
}
