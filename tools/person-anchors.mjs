// 量两个人物模型的头：眼睛、头发、头皮在「头」这根骨头自己的坐标里各在哪，Eyes 材质里有多少顶点跟着头走。
// 2026-11-27 夜里先用三个只读脚本量过（head-anchors、eyes-joints、eyes-runs），这里把它们合成一个留在项目里：
// app/personModels.test.ts 用这里的函数直接读 .glb，钉住 app/lookGear.ts 里的位置表；以后换了模型，那个测试会报。
// 单位和 lookGear.ts、Interior.tsx 的 HATS 是同一套：人按 0.4 倍画时的米，原点在头的关节，x 向右、y 向上、z 向前。
// 用法：node tools/person-anchors.mjs            （量 public/models 下的男、女两个模型）
//       node tools/person-anchors.mjs a.glb b.glb  （量别的文件）
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
/** 两个模型的文件，下标就是形象编码里的性别（0 男 1 女） */
export const PERSON_FILES = [join(ROOT, 'public', 'models', 'person.glb'), join(ROOT, 'public', 'models', 'woman.glb')];
/** 头上那几种材质：小件要躲开的就是它们 */
export const HEAD_MATS = ['Skin', 'Hair', 'HairBase', 'Eyebrows', 'Eyes'];

/* 下面几个类型只给 TypeScript 看（测试从 .ts 引这个文件，类型检查要知道回的是什么） */
/** @typedef {{ total: number, onHead: number, runs: number[][], pts: number[][], tris: number[][], joints: number[], weights: number[] }} MatCloud */
/** @typedef {{ file: string, bone: number, boneScale: number, K: number, mats: Record<string, MatCloud> }} HeadCloud */
/** @typedef {{ eye: number[], eyeFront: number, eyeTop: number, eyeLow: number, top: number, back: number, halfW: number, nose: number, hairX: number[], brow: number, fore: number, face: number }} Anchors */
/** @typedef {{ mat: string, p: number[] }} SurfacePoint */

const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const apply = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
/* glTF 节点的本地矩阵：有 matrix 用 matrix，否则由平移、旋转、缩放拼出来（列主序，和 three 一样） */
const trs = (n) => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, (2 * (x * y + z * w)) * sx, (2 * (x * z - y * w)) * sx, 0, (2 * (x * y - z * w)) * sy, (1 - 2 * (x * x + z * z)) * sy, (2 * (y * z + x * w)) * sy, 0, (2 * (x * z + y * w)) * sz, (2 * (y * z - x * w)) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
};

/**
 * 读一个 .glb：回 glTF 的 JSON 和一个按访问器取数的函数（每个元素一行数组）
 * @param {string} file
 * @returns {{ json: any, acc: (i: number) => number[][] }}
 */
export function readGlb(file) {
  const b = readFileSync(file); if (b.readUInt32LE(0) !== 0x46546c67) throw new Error(file + ' 不是 .glb');
  const jl = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + jl).toString('utf8')), bin = b.subarray(20 + jl + 8);
  const acc = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }[a.type];
    const size = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }[a.componentType], stride = v.byteStride || n * size, off = (v.byteOffset || 0) + (a.byteOffset || 0), out = [];
    for (let k = 0; k < a.count; k++) { const row = []; for (let c = 0; c < n; c++) { const p = off + k * stride + c * size; row.push(a.componentType === 5126 ? bin.readFloatLE(p) : a.componentType === 5123 ? bin.readUInt16LE(p) : a.componentType === 5121 ? bin.readUInt8(p) : a.componentType === 5125 ? bin.readUInt32LE(p) : 0); } out.push(row); }
    return out;
  };
  return { json, acc };
}

/** 这个顶点是不是跟着这根骨头走：压在它上面的权重占一半以上。和 app/lookCode.ts 的 onBone 是同一条规矩（Person.tsx 上色认的就是它） */
const headShare = (J, W, bone) => { let on = 0, all = 0; for (let k = 0; k < 4; k++) { all += W[k] || 0; if (J[k] === bone) on += W[k] || 0; } return all > 0 ? on / all : 0; };
const follows = (J, W, bone) => headShare(J, W, bone) >= 0.5;

/**
 * 量一个模型的头。回：
 * - bone：Head 在骨架里是第几根；boneScale：Head 骨头相对模型根节点放大了几倍（挂小件时要缩回来）；K：骨头坐标换成上面那套米要乘的数
 * - mats：每种材质的顶点总数 total、跟着头走的个数 onHead、跟着头走的顶点从第几个起连成几段 runs、
 *   跟着头走的顶点 pts：每个是 [x, y, z, 权重里头占几成]，位置是上面那套米。头占九成以上的点不管什么动作都和头一起转（脖子上一半一半的会拉伸）
 * - joints、weights：每种材质原样的关节和权重（给测试用 lookCode 的 onBone 再数一遍）
 * @param {string} file
 * @returns {HeadCloud}
 */
export function headCloud(file) {
  const { json: j, acc } = readGlb(file);
  const skin = j.skins[0], ibm = acc(skin.inverseBindMatrices), bone = skin.joints.findIndex((n) => j.nodes[n].name === 'Head');
  if (bone < 0) throw new Error(file + ' 里没有 Head 骨头');
  /* 从根一路乘到 Head，只为了量它被放大了多少倍 */
  const parent = new Map(); j.nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const chain = []; for (let at = skin.joints[bone]; at !== undefined; at = parent.get(at)) chain.unshift(at);
  let world = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; for (const i of chain) world = mul(world, trs(j.nodes[i]));
  const boneScale = Math.hypot(world[0], world[1], world[2]), K = boneScale * 0.4;
  const mesh = j.meshes.find((m) => m.primitives.some((p) => p.attributes.JOINTS_0 !== undefined)), mats = {};
  for (const p of mesh.primitives) {
    const name = j.materials[p.material].name, P = acc(p.attributes.POSITION), J = acc(p.attributes.JOINTS_0), W = acc(p.attributes.WEIGHTS_0);
    const m = mats[name] || (mats[name] = { total: 0, onHead: 0, runs: [], pts: [], tris: [], joints: [], weights: [] });
    let cur = null; const at = new Map();
    for (let i = 0; i < P.length; i++) {
      const on = follows(J[i], W[i], bone); m.joints.push(...J[i]); m.weights.push(...W[i]);
      if (on) { at.set(i, m.pts.length); m.onHead++; m.pts.push([...apply(ibm[bone], P[i]).map((v) => v * K), headShare(J[i], W[i], bone)]); if (!cur || cur.end !== m.total + i) { cur = { from: m.total + i, end: m.total + i }; m.runs.push(cur); } cur.end++; }
    }
    /* 三个角都跟着头走的三角形：模型很省面，光看顶点会漏掉大三角形中间的那一片，查碰撞要在面上取点 */
    const I = p.indices !== undefined ? acc(p.indices).map((r) => r[0]) : P.map((_, i) => i);
    for (let t = 0; t + 2 < I.length; t += 3) { const a = at.get(I[t]), b = at.get(I[t + 1]), c = at.get(I[t + 2]); if (a !== undefined && b !== undefined && c !== undefined) m.tris.push([a, b, c]); }
    m.total += P.length;
  }
  for (const m of Object.values(mats)) m.runs = m.runs.map((r) => [r.from, r.end - r.from]);
  return { file, bone, boneScale, K, mats };
}

/**
 * 头的表面上密密地取点（头占九成以上的三角形，每个三角形按边长切成不大于 step 米的小格）。
 * 回 { mat, p: [x, y, z] } 的数组：测试拿它查小件有没有戳进头里、头发和脸有没有从小件里钻出来。
 * @param {HeadCloud} cloud
 * @param {number} [step]
 * @returns {SurfacePoint[]}
 */
export function headSurface(cloud, step = 0.006) {
  const out = [];
  for (const mat of HEAD_MATS) {
    const m = cloud.mats[mat]; if (!m) continue;
    for (const [a, b, c] of m.tris) {
      const A = m.pts[a], B = m.pts[b], C = m.pts[c]; if (A[3] < 0.9 || B[3] < 0.9 || C[3] < 0.9) continue;
      const len = Math.max(Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), Math.hypot(B[0] - C[0], B[1] - C[1], B[2] - C[2]), Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]));
      const n = Math.max(1, Math.ceil(len / step));
      for (let i = 0; i <= n; i++) for (let k = 0; k <= n - i; k++) { const u = i / n, v = k / n, w = 1 - u - v; out.push({ mat, p: [0, 1, 2].map((d) => A[d] * w + B[d] * u + C[d] * v) }); }
    }
  }
  return out;
}

/**
 * 一组点在三个方向上的最小、最大
 * @type {(pts: number[][]) => { lo: number[], hi: number[] }}
 */
export const boundsOf = (pts) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const q of pts) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], q[k]); hi[k] = Math.max(hi[k], q[k]); } return { lo, hi }; };

/**
 * 头上的几个关键位置，和 lookGear.ts 的 HEADS 一一对应：
 * eye 两只眼睛中心的 |x|、y、z（左右平均），eyeFront 眼睛最靠前的 z，eyeTop / eyeLow 眼睛最高、最低的 y，
 * top 头发最高的 y，back 后脑勺的 z，halfW 头的半宽，nose 脸最靠前的 z，
 * brow 眉毛最高的 y，fore 额头（眉毛以上四厘米）最靠前的 z，face 眼镜框后面那片脸最靠前的 z。
 * @param {HeadCloud} cloud
 * @returns {Anchors}
 */
export function anchorsOf(cloud) {
  /* 只认头占九成以上的点：脖子上那些一半一半的点会被动作拉走，不算头的形状 */
  const rigid = (n) => (cloud.mats[n]?.pts || []).filter((p) => p[3] >= 0.9);
  const eyes = rigid('Eyes'), hair = [...rigid('Hair'), ...rigid('HairBase')], all = HEAD_MATS.flatMap(rigid), skin = rigid('Skin'), strands = rigid('Hair');
  const side = (s) => { const q = eyes.filter((p) => Math.sign(p[0]) === s), n = q.length; return [0, 1, 2].map((k) => q.reduce((t, p) => t + p[k], 0) / n); };
  const L = side(-1), R = side(1), e = boundsOf(eyes), h = boundsOf(hair), a = boundsOf(all), s = boundsOf(skin), st = boundsOf(strands);
  const eye = [(R[0] - L[0]) / 2, (L[1] + R[1]) / 2, (L[2] + R[2]) / 2];
  /* 下面三个要在面上取点量：区域的边会切过大三角形，最靠前的点不一定是顶点 */
  const surf = headSurface(cloud, 0.004), most = (sel, f) => surf.reduce((m, { mat, p }) => (sel(mat, p) ? Math.max(m, f(p)) : m), -9);
  /* 眉毛最高处：女模型有单独的 Eyebrows；男模型的眉毛画在 Hair 里，取脸前面（z > 0.125）、额头以下的那一截 */
  const brow = cloud.mats.Eyebrows ? most((m) => m === 'Eyebrows', (p) => p[1]) : most((m, p) => m === 'Hair' && p[2] > 0.125 && p[1] < 0.125 && Math.abs(p[0]) < 0.08, (p) => p[1]);
  /* 额头最靠前的 z：眉毛上面四厘米那一条（齐刘海贴在这里；女模型偏分的刘海就垂在这儿） */
  const fore = most((m, p) => Math.abs(p[0]) <= 0.1 && p[1] >= brow + 0.003 && p[1] <= brow + 0.046, (p) => p[2]);
  /* 眼镜框后面那一片脸最靠前的 z（鼻梁两边、眉毛、垂下来的刘海）：镜框要在它前面 */
  const face = most((m, p) => Math.abs(p[0]) >= 0.012 && Math.abs(p[0]) <= 0.08 && p[1] >= eye[1] - 0.025 && p[1] <= eye[1] + 0.03, (p) => p[2]);
  return { eye, eyeFront: e.hi[2], eyeTop: e.hi[1], eyeLow: e.lo[1], top: h.hi[1], back: a.lo[2], halfW: Math.max(-s.lo[0], s.hi[0]), nose: s.hi[2], hairX: [st.lo[0], st.hi[0]], brow, fore, face };
}
/**
 * 头上的顶点（头占九成以上的）
 * @type {(cloud: HeadCloud) => SurfacePoint[]}
 */
export const rigidHead = (cloud) => HEAD_MATS.flatMap((n) => (cloud.mats[n]?.pts || []).filter((p) => p[3] >= 0.9).map((p) => ({ mat: n, p: [p[0], p[1], p[2]] })));

/* 直接运行时：把两个模型量一遍打出来 */
if (process.argv[1] && fileURLToPath(import.meta.url) === join(process.argv[1])) {
  const files = process.argv.slice(2).length ? process.argv.slice(2) : PERSON_FILES;
  const f3 = (v) => v.map((x) => x.toFixed(3)).join(', ');
  for (const file of files) {
    const c = headCloud(file), a = anchorsOf(c);
    console.log('\n' + file, '| Head 是第', c.bone, '根骨头，相对根节点放大', c.boneScale.toFixed(3), '倍，换成米要乘', c.K.toFixed(3));
    for (const [name, m] of Object.entries(c.mats)) {
      const b = m.pts.length ? boundsOf(m.pts) : null;
      console.log(' ', name.padEnd(11), String(m.total).padStart(5), '个顶点，跟头走的', String(m.onHead).padStart(4), m.runs.length && m.runs.length <= 4 ? '（' + m.runs.map(([f, n]) => f + ' 起 ' + n + ' 个').join('，') + '）' : '', b ? '| x ' + b.lo[0].toFixed(3) + '…' + b.hi[0].toFixed(3) + ' y ' + b.lo[1].toFixed(3) + '…' + b.hi[1].toFixed(3) + ' z ' + b.lo[2].toFixed(3) + '…' + b.hi[2].toFixed(3) : '');
    }
    console.log('  眼睛中心 (±' + f3(a.eye) + ')，眼睛最前 z', a.eyeFront.toFixed(3), '，眼睛 y', a.eyeLow.toFixed(3), '…', a.eyeTop.toFixed(3));
    console.log('  头发最高 y', a.top.toFixed(3), '| 后脑勺 z', a.back.toFixed(3), '| 头的半宽', a.halfW.toFixed(3), '| 鼻尖 z', a.nose.toFixed(3), '| 头发 x', f3(a.hairX));
    console.log('  眉毛最高 y', a.brow.toFixed(3), '| 额头最前 z', a.fore.toFixed(3), '| 镜框后面的脸最前 z', a.face.toFixed(3));
  }
}
