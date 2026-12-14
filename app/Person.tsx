'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { shareSkeleton } from './Models';
import { EYE_COLORS, onBone, packLook, unpackLook } from './lookCode';
import { hangGear } from './gearMesh';
import ContactShadow from './ContactShadow';

// 男、女两个模型出自同一套素材：骨骼一样，动画名只差前缀（Man_ / Female_）
const MODELS = [{ url: '/models/person.glb', clip: 'Man_' }, { url: '/models/woman.glb', clip: 'Female_' }];
/**
 * 可选的颜色。形象编码成一个整数：肤色 + 上衣×10 + 裤子×100 + 发色×1000 + 性别×10000（0 男 1 女），
 * 2026-11-27 起在上面再加四位：眼睛×10万 + 发型×100万 + 脸上×1000万 + 帽子×1亿（拼、拆在 lookCode.ts，头上的小件在 lookGear.ts）
 */
export const PALETTE = {
  skin: ['#f6d3b3', '#eab98f', '#d39c6e', '#b37a4c', '#8a5a35', '#5d3b22'],
  shirt: ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#5e35b1', '#f5f5f5', '#263238', '#ec407a', '#00897b'],
  pants: ['#263238', '#1a237e', '#5d4037', '#757575', '#c5a880', '#0d0d0d'],
  hair: ['#0d0b0a', '#3b2a20', '#6d4c41', '#b08d57', '#9e9e9e', '#c62828'],
};
/* 拼、拆形象整数搬到了 lookCode.ts（服务器那一份 looks.mjs 对着它测）；这里原名导出，Create、Face、Hud、测试照旧从这里引 */
export { packLook, unpackLook, type Look } from './lookCode';
/** 给 NPC 用：按编号生成一个固定的随机形象 */
export function lookOf(seed: number): number {
  let s = (seed + 7) * 2654435761 % 2147483647; const r = () => (s = (s * 48271) % 2147483647) / 2147483647;
  return packLook({ skin: Math.floor(r() * 4), shirt: Math.floor(r() * 10), pants: Math.floor(r() * 6), hair: Math.floor(r() * 3), sex: r() < 0.46 ? 1 : 0 });
}
export type Anim = 'Idle' | 'Walk' | 'Run' | 'Sitting' | 'Clapping' | 'Standing' | 'Jump';

// ── 把一个人的所有子网格并成一个 ──
// 模型里一个人拆成六到八块（皮肤、上衣、裤子、头发……各一种材质），每块都要单独画一次；街上三十个人就是两百次。
// 这些块用的是同一副骨架，所以可以把顶点接在一起，颜色写进顶点色：一个人只画一次。
type Base = { pos: THREE.BufferAttribute; nor: THREE.BufferAttribute; si: THREE.BufferAttribute; sw: THREE.BufferAttribute; index: THREE.BufferAttribute; count: number; ranges: Record<string, [number, number]>; defaults: Record<string, string>; eyes: number[] };
const bases = new Map<string, Base | null>();
/** 所有人共用的一份材质：颜色都在顶点上 */
const PERSON_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.9 }); PERSON_MAT.userData.keep = true;
const same = (a: THREE.Matrix4, b: THREE.Matrix4) => a.elements.every((v, i) => Math.abs(v - b.elements[i]) < 1e-5);
/** 量一次：这个模型能不能并；能的话把并好的顶点数据存起来给所有人共用。不能并（各块的摆放或绑定不一致）就返回 null，走老办法 */
function baseOf(url: string, parts: THREE.SkinnedMesh[]): Base | null {
  if (bases.has(url)) return bases.get(url)!;
  let ok = parts.length > 1;
  for (const p of parts) { p.updateMatrix(); if (!same(p.matrix, parts[0].matrix) || !same(p.bindMatrix, parts[0].bindMatrix) || p.skeleton !== parts[0].skeleton || Array.isArray(p.material)) ok = false; const g = p.geometry; if (!g.getAttribute('skinIndex') || !g.getAttribute('skinWeight') || !g.getAttribute('normal')) ok = false; }
  if (!ok) { bases.set(url, null); return null; }
  const total = parts.reduce((n, p) => n + p.geometry.getAttribute('position').count, 0);
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), si = new Uint16Array(total * 4), sw = new Float32Array(total * 4); const idx: number[] = [];
  const ranges: Record<string, [number, number]> = {}, defaults: Record<string, string> = {}; let at = 0;
  // 「Eyes」材质里跟着 Head 骨头走的顶点才是眼睛：男模型这种材质里还有 263 个顶点长在脚上（就是鞋），给眼睛上色时不能连鞋一起染
  const head = parts[0].skeleton.bones.findIndex((b) => b.name === 'Head'), eyes: number[] = [];
  for (const p of parts) {
    const g = p.geometry, P = g.getAttribute('position'), N = g.getAttribute('normal'), I = g.getAttribute('skinIndex'), W = g.getAttribute('skinWeight'), n = P.count; const mat = p.material as THREE.MeshStandardMaterial;
    for (let i = 0; i < n; i++) {
      pos.set([P.getX(i), P.getY(i), P.getZ(i)], (at + i) * 3); nor.set([N.getX(i), N.getY(i), N.getZ(i)], (at + i) * 3);
      si.set([I.getX(i), I.getY(i), I.getZ(i), I.getW(i)], (at + i) * 4); sw.set([W.getX(i), W.getY(i), W.getZ(i), W.getW(i)], (at + i) * 4);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(g.index.getX(i) + at); else for (let i = 0; i < n; i++) idx.push(at + i);
    // 同一种材质可能有不止一块：记成一段连续的范围不够，就各记各的
    const key = ranges[mat.name] ? mat.name + '#' + at : mat.name; ranges[key] = [at, n]; defaults[key] = '#' + mat.color.getHexString();
    if (mat.name === 'Eyes' && head >= 0) for (let i = at; i < at + n; i++) if (onBone(si, sw, i, head)) eyes.push(i);
    at += n;
  }
  const b: Base = { pos: new THREE.BufferAttribute(pos, 3), nor: new THREE.BufferAttribute(nor, 3), si: new THREE.BufferAttribute(si, 4), sw: new THREE.BufferAttribute(sw, 4), index: new THREE.BufferAttribute(total > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1), count: total, ranges, defaults, eyes };
  bases.set(url, b); return b;
}

/** 带骨骼动画、可换颜色的人物。每个实例有自己的骨架；能并成一个网格的模型只画一次 */
export default function Person({ look = 0, anim = 'Idle', scale = 0.4, blob = true }: { look?: number; anim?: Anim; scale?: number; /** draw the contact shadow under the feet */ blob?: boolean }) {
  const model = MODELS[unpackLook(look).sex] || MODELS[0];
  const { scene, animations } = useGLTF(model.url);
  const { obj, mats, mixer, skeletons, paint, own } = useMemo(() => {
    const o = cloneSkinned(scene); const m: Record<string, THREE.MeshStandardMaterial> = {}; const skeletons = shareSkeleton(o);
    // 先试着并成一个网格
    const parts: THREE.SkinnedMesh[] = []; o.traverse((n) => { if ((n as THREE.SkinnedMesh).isSkinnedMesh) parts.push(n as THREE.SkinnedMesh); });
    const base = parts.length ? baseOf(model.url, parts) : null;
    if (base && parts[0].parent) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', base.pos); geo.setAttribute('normal', base.nor); geo.setAttribute('skinIndex', base.si); geo.setAttribute('skinWeight', base.sw); geo.setIndex(base.index);
      const col = new THREE.BufferAttribute(new Float32Array(base.count * 3), 3); geo.setAttribute('color', col);
      const first = parts[0], one = new THREE.SkinnedMesh(geo, PERSON_MAT); one.frustumCulled = false;
      one.position.copy(first.position); one.quaternion.copy(first.quaternion); one.scale.copy(first.scale);
      first.parent!.add(one); one.bind(first.skeleton, first.bindMatrix);
      for (const p of parts) p.parent?.remove(p);
      const c = new THREE.Color();
      const paint = (colors: Record<string, THREE.Color | string | undefined>) => {
        for (const [key, [start, n]] of Object.entries(base.ranges)) {
          const name = key.split('#')[0]; const want = colors[name]; c.set(want !== undefined ? want : base.defaults[key]);
          for (let i = start; i < start + n; i++) col.setXYZ(i, c.r, c.g, c.b);
        }
        // 眼睛另外上色：只染 baseOf 记下的那些跟着头走的顶点（'@' 开头的名字不会和材质名撞）
        const eye = colors['@eyes']; if (eye !== undefined) { c.set(eye); for (const i of base.eyes) col.setXYZ(i, c.r, c.g, c.b); }
        col.needsUpdate = true;
      };
      return { obj: o, mats: m, mixer: new THREE.AnimationMixer(o), skeletons, paint, own: geo as THREE.BufferGeometry | null };
    }
    o.traverse((n) => {
      const mesh = n as THREE.Mesh; if (!mesh.isMesh) return;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone(); mat.userData = { ...mat.userData, keep: false }; mat.metalness = 0; mat.roughness = 0.9; // 原材质带金属度，没有环境贴图会发黑
      mesh.material = mat; m[mat.name] = mat; mesh.frustumCulled = false;
    });
    return { obj: o, mats: m, mixer: new THREE.AnimationMixer(o), skeletons, paint: null as null | ((colors: Record<string, THREE.Color | string | undefined>) => void), own: null as THREE.BufferGeometry | null };
  }, [scene, model.url]);
  useEffect(() => {
    const l = unpackLook(look);
    const shirt = PALETTE.shirt[l.shirt], hair = PALETTE.hair[l.hair];
    // 寸头只靠上色：头发取肤色往发色靠 45%，看上去是贴着头皮的一层短发。眉毛还是原来的发色
    const top: THREE.Color | string = l.cut === 1 ? new THREE.Color(PALETTE.skin[l.skin]).lerp(new THREE.Color(hair), 0.45) : hair;
    if (paint) {
      // 并成一个网格的：把颜色写进顶点色。女模型是外套 + 内搭，规则和下面老办法一样。眼睛选了颜色才另外染（只染头上那 480 个顶点，见 baseOf）
      const female = !!MODELS[l.sex] && l.sex === 1, eyes = l.eye ? { '@eyes': EYE_COLORS[l.eye] } : {};
      paint(female
        ? { Skin: PALETTE.skin[l.skin], Pants: PALETTE.pants[l.pants], Hair: top, Jacket: shirt, LightJacket: new THREE.Color(shirt).lerp(new THREE.Color('#ffffff'), 0.28), Shirt: l.shirt === 6 ? '#455a64' : '#f2f2f2', HairBase: new THREE.Color(top).multiplyScalar(0.8), Eyebrows: new THREE.Color(hair).multiplyScalar(0.6), ...eyes }
        : { Skin: PALETTE.skin[l.skin], Pants: PALETTE.pants[l.pants], Hair: top, Shirt: shirt, ...eyes });
      return;
    }
    // 老办法画的（并不成一个网格时）不染眼睛：男模型的 Eyes 材质连着鞋，整块染会把鞋一起染了
    mats.Skin?.color.set(PALETTE.skin[l.skin]); mats.Pants?.color.set(PALETTE.pants[l.pants]); mats.Hair?.color.set(top);
    if (mats.Jacket) {
      // 女模型是外套 + 内搭：外套用选的上衣色，袖口浅一号，内搭用中性色
      mats.Jacket.color.set(shirt); mats.LightJacket?.color.set(shirt).lerp(new THREE.Color('#ffffff'), 0.28);
      mats.Shirt?.color.set(l.shirt === 6 ? '#455a64' : '#f2f2f2');
      mats.HairBase?.color.set(top).multiplyScalar(0.8); mats.Eyebrows?.color.set(hair).multiplyScalar(0.6);
    } else mats.Shirt?.color.set(shirt);
  }, [look, mats, paint]);
  // 头上的小件（发型、眼镜或口罩、帽子）拼成一个网格挂到 Head 骨头上，跟着头动；帽子跟上衣色、发型小件跟发色。没戴的人（包括所有街坊）什么都不挂、不多画
  useEffect(() => { const l = unpackLook(look); return hangGear(obj, look, { hair: PALETTE.hair[l.hair], shirt: PALETTE.shirt[l.shirt] }); }, [obj, look]);
  const current = useRef<THREE.AnimationAction | null>(null);
  useEffect(() => {
    const clip = animations.find((a) => a.name.endsWith(model.clip + anim)) || animations.find((a) => a.name.endsWith(model.clip + 'Idle'));
    if (!clip) return;
    const next = mixer.clipAction(clip), previous = current.current;
    next.reset();
    const transition = clip.name.endsWith('_Sitting') || clip.name.endsWith('_Standing');
    next.setLoop(transition ? THREE.LoopOnce : THREE.LoopRepeat, transition ? 1 : Infinity);
    next.clampWhenFinished = transition;
    // Both rigs start their sitting clip upright. Someone already in a chair enters on a seated frame.
    if (transition && !previous) next.time = clip.duration;
    if (clip.name.endsWith('_Idle')) next.time = ((obj.id * 0.618033989) % 1) * clip.duration;
    if (previous && previous !== next) { previous.fadeOut(0.18); next.fadeIn(0.18); }
    next.play();
    current.current = next;
  }, [anim, animations, mixer, model.clip, obj]);
  useEffect(() => () => { current.current = null; mixer.stopAllAction(); mixer.uncacheRoot(obj); }, [mixer, obj]);
  // 每个人有自己的一套材质（为了能各穿各的颜色），人走了就释放
  useEffect(() => () => { for (const m of Object.values(mats)) m.dispose(); for (const k of skeletons) k.dispose(); own?.dispose(); }, [mats, skeletons, own]);
  /* Shape sliders from the avatar creator: the head bone is scaled after the animation has run (size, cheeks = width, chin = length); height and build stretch the whole figure */
  const shape = useMemo(() => { const l = unpackLook(look); return { head: 1 + l.hs * 0.03, wide: 1 + l.fw * 0.035, chin: 1 + l.ch * 0.03, tall: 1 + l.ht * 0.025, build: 1 + l.bd * 0.04, any: !!(l.hs || l.fw || l.ch) }; }, [look]);
  const headBone = useMemo(() => obj.getObjectByName('Head') || null, [obj]);
  useFrame((_, dt) => { mixer.update(Math.min(dt, 0.05)); if (headBone && shape.any) headBone.scale.set(shape.head * shape.wide, shape.head * shape.chin, shape.head); });
  useEffect(() => { if (headBone && !shape.any) headBone.scale.set(1, 1, 1); }, [headBone, shape.any]);
  /* the soft contact shadow under the feet (ContactShadow.tsx): one per person, sized to the figure */
  return <><primitive object={obj} scale={[scale * shape.build, scale * shape.tall, scale * shape.build]} />{blob && <ContactShadow r={1.2 * scale * shape.build} />}</>;
}
for (const m of MODELS) useGLTF.preload(m.url);
