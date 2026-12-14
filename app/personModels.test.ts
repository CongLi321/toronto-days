// 两个人物模型和头上小件（lookGear.ts）对不对得上（2026-11-27）。直接读 public/models 下的两个 .glb，不开浏览器。
// 为什么要这样查：小件是按量出来的数拼的，没人在画面上看过；以后换了模型或者有人改了位置表，这里会先报。
// 查四样：① Eyes 材质的顶点数（男模型的眼睛和鞋是同一种材质，Person.tsx 只染跟着 Head 走的那 480 个）；② 位置表 HEADS 和模型量的差不超过 0.005；
// ③ 在两个模型真的头表面上密密地取点：小件不戳进头里、该贴着的贴着、头发和脸不从帽子和口罩里钻出来、眼睛不被挡住；
// ④ 把每个动作（站、走、跑、坐……）都摆一遍：跟着头走的顶点在头的坐标里一动不动（所以③在什么姿势下都成立），脖子、肩膀也不撞进小件里。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { PERSON_FILES, anchorsOf, headCloud, headSurface, rigidHead } from '../tools/person-anchors.mjs';
import { framePortrait } from './portraitCamera';
import { HEAD_WEAR, FACE_WEAR, HAIR_STYLES, onBone, packLook } from './lookCode';
import { HEADS, bitBounds, gearBits, insideBit, type GearBit, type GearKind } from './lookGear';

const clouds = PERSON_FILES.map((f) => headCloud(f));
const surfaces = clouds.map((c) => headSurface(c));
const lookOf = (sex: number, extra: { cut?: number; face?: number; hat?: number }) => packLook({ skin: 1, shirt: 4, pants: 0, hair: 1, sex, ...extra });
/** 每个性别要查的形象：每种发型、脸上、帽子单戴一次，再加上帽子配每种发型、眼镜配帽子 */
const LOOKS: { name: string; extra: { cut?: number; face?: number; hat?: number } }[] = [
  ...HAIR_STYLES.map((n, cut) => ({ name: n, extra: { cut } })).slice(2),
  ...FACE_WEAR.map((n, face) => ({ name: n, extra: { face } })).slice(1),
  ...HEAD_WEAR.map((n, hat) => ({ name: n, extra: { hat } })).slice(1),
  ...HEAD_WEAR.slice(1).flatMap((h, i) => HAIR_STYLES.slice(2).map((c, k) => ({ name: h + '+' + c, extra: { hat: i + 1, cut: k + 2 } }))),
  ...HEAD_WEAR.slice(1).flatMap((h, i) => FACE_WEAR.slice(1).map((f, k) => ({ name: h + '+' + f, extra: { hat: i + 1, face: k + 1 } }))),
];
const SEX = ['Male', 'Female'];
const f3 = (p: readonly number[]) => '(' + p.map((v) => v.toFixed(3)).join(', ') + ')';

/** 在一块里面取点（格子取样，圆环按圆周取） */
function samples(b: GearBit, n = 9): number[][] {
  if (b.shape === 'ring') { const out: number[][] = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; out.push([b.at[0] + Math.cos(a) * b.size[0], b.at[1] + Math.sin(a) * b.size[1], b.at[2]]); } return out; }
  const { lo, hi } = bitBounds(b), out: number[][] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) { const q = [lo[0] + ((hi[0] - lo[0]) * (i + 0.5)) / n, lo[1] + ((hi[1] - lo[1]) * (j + 0.5)) / n, lo[2] + ((hi[2] - lo[2]) * (k + 0.5)) / n]; if (insideBit(b, q)) out.push(q); }
  return out;
}

/**
 * 头朝某个方向的「外皮」：沿另外两根轴把头表面分成 3 毫米一格，每格记下朝这个方向最外面的那一点。
 * 一块小件从哪边贴上去，就从哪边量：眼镜从前面，镜腿和耳机从两边，帽檐、头梁、丸子头从上面，马尾从后面。
 * 某一点比同一格的外皮还靠里，就是戳进头里了；比外皮靠外多少，就是离头多远。那一格没有头表面（比如脖子底下），就不算。
 */
type Side = { axis: 0 | 1 | 2; sign: 1 | -1 };
function shellOf(surface: { p: number[] }[], { axis, sign }: Side, cell = 0.003) {
  const [u, w] = [0, 1, 2].filter((k) => k !== axis), out = new Map<string, number>();
  for (const { p } of surface) { const key = Math.floor(p[u] / cell) + ',' + Math.floor(p[w] / cell), v = sign * p[axis], o = out.get(key); if (o === undefined || v > o) out.set(key, v); }
  /** 这一点比外皮靠外多少（负数是在头里面）；周围 3×3 格里都没有头表面就回 null */
  return (q: readonly number[]) => { const cu = Math.floor(q[u] / cell), cw = Math.floor(q[w] / cell); let e = -Infinity; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const o = out.get(cu + a + ',' + (cw + b)); if (o !== undefined && o > e) e = o; } return e === -Infinity ? null : sign * q[axis] - e; };
}
/** 每种小件从哪边贴到头上 */
const sideOf = (b: GearBit): Side => {
  if (b.kind === 'temple' || b.kind === 'cup' || b.kind === 'post' || (b.kind === 'tail' && b.at[0] !== 0)) return { axis: 0, sign: b.at[0] < 0 ? -1 : 1 };
  if (b.kind === 'band' || b.kind === 'pom' || b.kind === 'bun' || b.kind === 'brim') return { axis: 1, sign: 1 };
  if (b.kind === 'tie' || b.kind === 'tail') return { axis: 2, sign: -1 };
  return { axis: 2, sign: 1 };
};
const shells = surfaces.map((s) => { const m = new Map<string, ReturnType<typeof shellOf>>(); return (side: Side) => { const k = side.axis + ':' + side.sign; if (!m.has(k)) m.set(k, shellOf(s, side)); return m.get(k)!; }; });

test('Eyes 材质：男模型 743 个顶点里跟着 Head 的正好 480 个（第 80 到 559 个，其余是鞋），女模型 480 个全在头上', () => {
  const count = (sex: number) => { const m = clouds[sex].mats.Eyes, on: number[] = []; for (let i = 0; i < m.total; i++) if (onBone(m.joints, m.weights, i, clouds[sex].bone)) on.push(i); return { total: m.total, on }; };
  const man = count(0), woman = count(1);
  assert.equal(man.total, 743); assert.equal(man.on.length, 480); assert.equal(man.on[0], 80); assert.equal(man.on[479], 559);
  assert.equal(woman.total, 480); assert.equal(woman.on.length, 480);
  /* 两个模型的 Head 都是第 7 根骨头，相对模型根节点放大 100 倍：gearMesh.ts 挂小件时缩回 1/(0.4×100) */
  for (const c of clouds) { assert.equal(c.bone, 7); assert.ok(Math.abs(c.boneScale - 100) < 1e-3, String(c.boneScale)); }
});

test('位置表 HEADS 和两个模型量出来的差不超过 0.005', () => {
  for (const sex of [0, 1]) {
    const got = anchorsOf(clouds[sex]), want = HEADS[sex], bad: string[] = [];
    const near = (k: string, a: number, b: number) => { if (!(Math.abs(a - b) <= 0.005)) bad.push(`${k} 表里 ${b} 量出来 ${a.toFixed(4)}`); };
    got.eye.forEach((v, i) => near('eye' + i, v, want.eye[i])); got.hairX.forEach((v, i) => near('hairX' + i, v, want.hairX[i]));
    for (const k of ['eyeFront', 'eyeTop', 'eyeLow', 'top', 'back', 'halfW', 'nose', 'brow', 'fore', 'face'] as const) near(k, got[k], want[k]);
    assert.deepEqual(bad, [], SEX[sex] + '模型：' + bad.join('；'));
  }
});

/* 这几种要整块露在头外面：戳进头里的那一截就看不见了，或者头皮从它中间穿出来 */
const OUTSIDE: GearKind[] = ['rim', 'lens', 'bridge', 'hinge', 'temple', 'cup', 'band', 'post', 'pom', 'bangs', 'brim', 'tie', 'tail', 'bun'];
/* 这几种要贴着头（离头的外皮不超过这么远），不能飘在半空。马尾的辫子挂在扎头发的那个球上，不单查 */
const NEAR: Partial<Record<GearKind, number>> = { temple: 0.008, cup: 0.008, bangs: 0.008, tie: 0.006, bun: 0.006, band: 0.012, bridge: 0.012 };
/* 头发小件可以埋进头发一点（扎得紧），但不超过这么深 */
const SINK: Partial<Record<GearKind, number>> = { tie: 0.015, bun: 0.02, tail: 0.004 };
/* 戴帽子时帽顶、帽口罩住的地方：帽檐伸进去的那一截、马尾埋在帽子里的那一截藏在里面，不算 */
const inCrown = (crowns: GearBit[], q: readonly number[]) => crowns.some((c) => insideBit(c, q));

test('小件戴在两个模型头上：不戳进头里，该贴着的贴着，眼睛不被挡住', () => {
  const bad: string[] = [];
  for (const sex of [0, 1]) {
    const surface = surfaces[sex], eyes = surface.filter((s) => s.mat === 'Eyes' || s.mat === 'Eyebrows'), seen = new Set<string>();
    for (const { name, extra } of LOOKS) {
      const bits = gearBits(lookOf(sex, extra)), crowns = bits.filter((b) => b.kind === 'crown' || b.kind === 'cuff');
      for (const b of bits) {
        const key = JSON.stringify(b) + crowns.length; if (seen.has(key)) continue; seen.add(key);
        const tag = `${SEX[sex]}·${name}·${b.kind}${f3(b.at)}`, every = samples(b), pts = every.filter((q) => !inCrown(crowns, q)), shell = shells[sex](sideOf(b));
        if (!pts.length) continue;
        /* 有一截伸进帽子里的（帽檐、戴帽子时扎马尾的球），是挂在帽子上的，不用再贴着头 */
        const onHat = pts.length < every.length;
        /* 眼睛和眉毛不被任何一块挡住 */
        const hidden = eyes.find(({ p }) => insideBit(b, p, 0.001)); if (hidden) bad.push(`${tag} 挡住了${hidden.mat} ${f3(hidden.p)}`);
        if (OUTSIDE.includes(b.kind)) {
          const deep = SINK[b.kind] ?? 0.0005;
          /* 头表面从这一块中间穿出来（藏在帽子里的不算） */
          if (deep <= 0.001) { const pierced = surface.find(({ p }) => insideBit(b, p, -0.0005) && !inCrown(crowns, p)); if (pierced) bad.push(`${tag} 被头表面穿过 ${pierced.mat} ${f3(pierced.p)}`); }
          const gaps = pts.map(shell).filter((g): g is number => g !== null);
          const sunk = Math.min(...gaps); if (gaps.length && sunk < -deep) bad.push(`${tag} 有一截在头里面，深 ${(-sunk).toFixed(4)}`);
          const near = NEAR[b.kind];
          if (near !== undefined && !onHat) { if (!gaps.length) bad.push(`${tag} 那个方向上碰不到头`); else if (sunk > near) bad.push(`${tag} 离头 ${sunk.toFixed(4)}，飘着`); }
        }
      }
    }
  }
  assert.deepEqual(bad, [], '\n' + bad.slice(0, 60).join('\n') + (bad.length > 60 ? `\n……一共 ${bad.length} 条` : ''));
});

test('马尾的辫子挂在扎头发的球上；双马尾在头两边，不挡脸', () => {
  for (const sex of [0, 1]) {
    const pony = gearBits(lookOf(sex, { cut: 2 })), tie = pony.find((b) => b.kind === 'tie')!, tail = pony.find((b) => b.kind === 'tail')!;
    assert.ok(bitBounds(tail).hi[1] > tie.at[1] - tie.size[1] && Math.abs(tail.at[2] - tie.at[2]) < tie.size[2] + tail.size[2], `${SEX[sex]}：辫子 ${f3(tail.at)} 没接上球 ${f3(tie.at)}`);
    for (const t of gearBits(lookOf(sex, { cut: 6 }))) assert.ok(bitBounds(t).hi[2] < HEADS[sex].eye[2] - 0.05, `${SEX[sex]}：双马尾太靠前`);
  }
});

test('戴帽子：帽子扣在头上，帽口以上的头发和头皮一点都不从帽子里钻出来', () => {
  const bad: string[] = [];
  for (const sex of [0, 1]) {
    for (let hat = 1; hat < HEAD_WEAR.length; hat++) {
      const crowns = gearBits(lookOf(sex, { hat })).filter((b) => b.kind === 'crown' || b.kind === 'cuff'), tag = `${SEX[sex]}·${HEAD_WEAR[hat]}`;
      if (!crowns.length) continue;
      const low = Math.min(...crowns.map((b) => bitBounds(b).lo[1]));
      const out = surfaces[sex].filter(({ p }) => p[1] >= low + 0.004 && !crowns.some((b) => insideBit(b, p, 0.001)));
      if (out.length) bad.push(`${tag}:${out.length} 个点钻出来，例如 ${out.slice(0, 3).map((o) => o.mat + f3(o.p)).join(' ')}`);
      /* 帽口要压到头发最高处下面足够深，不是顶在头上 */
      if (low > HEADS[sex].top - 0.03) bad.push(`${tag}：帽口 ${low.toFixed(3)} 太高，头发最高 ${HEADS[sex].top}`);
    }
  }
  assert.deepEqual(bad, [], '\n' + bad.join('\n'));
});

test('戴口罩：鼻子、嘴不从口罩前面钻出来', () => {
  for (const sex of [0, 1]) {
    const m = gearBits(lookOf(sex, { face: 4 })).find((b) => b.kind === 'mask')!, { lo, hi } = bitBounds(m);
    const out = surfaces[sex].filter(({ p }) => Math.abs(p[0]) <= hi[0] - 0.004 && p[1] >= lo[1] + 0.004 && p[1] <= hi[1] - 0.004 && p[2] > hi[2] - 0.001);
    assert.deepEqual(out.map((o) => o.mat + f3(o.p)).slice(0, 5), [], SEX[sex] + '模型的脸从口罩前面露出来');
    /* 口罩真盖住了鼻尖那一块：口罩前面在鼻尖前面 */
    assert.ok(hi[2] > HEADS[sex].nose, `${SEX[sex]}：口罩前面 ${hi[2]} 没过鼻尖 ${HEADS[sex].nose}`);
  }
});

// ── 摆每个动作 ──
const ANIMS = ['Idle', 'Walk', 'Run', 'Sitting', 'Clapping', 'Standing', 'Jump'];
async function load(file: string) {
  const buf = readFileSync(file), ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] }>((res, rej) => new GLTFLoader().parse(ab as ArrayBuffer, '', (g) => res(g), rej));
}

test('the selfie keeps the face centred and the whole head inside a circular share avatar', async () => {
  for (const sex of [0, 1]) {
    const { scene, animations } = await load(PERSON_FILES[sex]);
    const head = scene.getObjectByName('Head')!;
    const mixer = new THREE.AnimationMixer(scene);
    const idle = animations.find(clip => clip.name.endsWith('_Idle'))!;
    mixer.clipAction(idle).play();
    const cloud = clouds[sex], vertices = rigidHead(cloud);
    const camera = new THREE.OrthographicCamera();
    const project = (x: number, y: number, z: number) =>
      head.localToWorld(new THREE.Vector3(x, y, z).divideScalar(cloud.K)).project(camera);
    for (const slider of [-4, 0, 4]) {
      const hat = slider === 4 ? 3 : 0, cut = slider === -4 ? 3 : 0;
      const look = packLook({ skin: 1, shirt: 4, pants: 0, hair: 1, sex, hat, cut, ht: slider });
      scene.scale.set(.4, .4 * (1 + slider * .025), .4);
      mixer.setTime(idle.duration * (slider + 5) / 10);
      framePortrait(camera, head, look);
      const [, eyeY, eyeZ] = HEADS[sex].eye, eyes = project(0, eyeY, eyeZ);
      assert.ok(Math.abs(eyes.x) < .02 && eyes.y > 0 && eyes.y < .13, 'eyes centred, just above the midpoint');
      for (const { p } of vertices) {
        const q = project(p[0], p[1], p[2]);
        assert.ok(Math.hypot(q.x, q.y) < .98, 'face and hair fit inside the circular rim');
      }
      for (const bit of gearBits(look)) {
        const { lo, hi } = bitBounds(bit);
        for (const x of [lo[0], hi[0]]) for (const y of [lo[1], hi[1]]) for (const z of [lo[2], hi[2]]) {
          const q = project(x, y, z);
          assert.ok(Math.hypot(q.x, q.y) < 1, 'headwear fits inside the circular rim');
        }
      }
    }
  }
});

test('每个动作摆一遍：只跟着头走的顶点在头的坐标里不动，其余的（脖子、下巴、肩膀、衣领）每个姿势都不撞进小件、不从口罩前面钻出来', async () => {
  /* 只认 Head 一根骨头的顶点（头上大部分）不管什么动作都和小件一起转；带一点脖子权重的（下巴、后颈）会被拉动几毫米，所以每个姿势都要拿它们去撞一遍小件 */
  const bad: string[] = []; let drift = 0, soft = 0;
  for (const sex of [0, 1]) {
    const { scene, animations } = await load(PERSON_FILES[sex]);
    const meshes: THREE.SkinnedMesh[] = []; let head: THREE.Bone | null = null;
    scene.traverse((n) => { if ((n as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(n as THREE.SkinnedMesh); if ((n as THREE.Bone).isBone && n.name === 'Head') head = n as THREE.Bone; });
    assert.ok(head, '找不到 Head 骨头');
    const hd = head as THREE.Bone, mixer = new THREE.AnimationMixer(scene), v = new THREE.Vector3(), inv = new THREE.Matrix4();
    /* 所有要查的小块：每个形象的每一块，按块去重 */
    const bits = new Map<string, GearBit>(); for (const { extra } of LOOKS) for (const b of gearBits(lookOf(sex, extra))) bits.set(JSON.stringify(b), b);
    const all = [...bits.values()].filter((b) => b.kind !== 'crown' && b.kind !== 'cuff' && b.kind !== 'puff' && b.kind !== 'mask');
    const mask = bitBounds(gearBits(lookOf(sex, { face: 4 })).find((b) => b.kind === 'mask')!);
    /** 这个姿势下，每个顶点在头的坐标里（换成小件那套米）在哪 */
    const pose = () => {
      scene.updateMatrixWorld(true); const K = hd.getWorldScale(v).x * 0.4; inv.copy(hd.matrixWorld).invert();
      return meshes.map((m) => { const P = m.geometry.getAttribute('position'), out: number[][] = []; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); m.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv).multiplyScalar(K); out.push([v.x, v.y, v.z]); } return out; });
    };
    /* 先量静止姿势（模型绑定时的样子），后面每个动作和它比 */
    const share = meshes.map((m) => { const I = m.geometry.getAttribute('skinIndex'), W = m.geometry.getAttribute('skinWeight'), s: number[] = []; for (let i = 0; i < I.count; i++) { let on = 0, tot = 0; for (let k = 0; k < 4; k++) { const w = W.getComponent(i, k); tot += w; if (m.skeleton.bones[I.getComponent(i, k)] === hd) on += w; } s.push(tot ? on / tot : 0); } return s; });
    const rest = pose();
    for (const name of ANIMS) {
      const clip = animations.find((a) => a.name.endsWith('_' + name)); assert.ok(clip, SEX[sex] + '模型没有动作 ' + name);
      mixer.stopAllAction(); const act = mixer.clipAction(clip!); act.reset().play();
      for (const f of [0, 0.2, 0.4, 0.6, 0.8]) {
        mixer.setTime(clip!.duration * f); const now = pose();
        meshes.forEach((m, mi) => now[mi].forEach((q, i) => {
          const tag = `${SEX[sex]}·${name}·${(f * 100).toFixed(0)}%:${(m.material as THREE.Material).name} 第 ${i} 个顶点`;
          if (share[mi][i] >= 0.999) { const d = Math.hypot(q[0] - rest[mi][i][0], q[1] - rest[mi][i][1], q[2] - rest[mi][i][2]); if (d > 1e-4) bad.push(`${tag}只跟着头走却动了 ${d.toFixed(5)}`); return; }
          if (share[mi][i] > 0) { soft++; drift = Math.max(drift, Math.hypot(q[0] - rest[mi][i][0], q[1] - rest[mi][i][1], q[2] - rest[mi][i][2])); }
          const hit = all.find((b) => insideBit(b, q, -0.002)); if (hit) bad.push(`${tag} ${f3(q)} 撞进了 ${hit.kind}${f3(hit.at)}`);
          if (Math.abs(q[0]) <= mask.hi[0] - 0.004 && q[1] >= mask.lo[1] + 0.004 && q[1] <= mask.hi[1] - 0.004 && q[2] > mask.hi[2] - 0.001) bad.push(`${tag} ${f3(q)} 从口罩前面钻出来`);
        }));
      }
    }
  }
  assert.deepEqual(bad.slice(0, 30), [], '\n' + bad.slice(0, 30).join('\n') + `\n一共 ${bad.length} 条`);
  /* 防白查：真摆上了动作，下巴、后颈那些一半一半的顶点确实动过 */
  assert.ok(soft > 1000 && drift > 0.003, `动作没摆上：查了 ${soft} 个、最多动了 ${drift}`);
});
