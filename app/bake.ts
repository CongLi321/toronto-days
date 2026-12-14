// 「烤」：把一棵挂好以后不会再动的零件树，按材质分桶，每桶并成一个网格（颜色写进顶点），原来的零件藏起来。
// 大地图一帧画八九百次，九成是「一个小零件画一次」；并起来以后画的次数按桶算，不按零件算（spec-map2.md 三·3.2）。
// 藏起来的零件还在树上：three 的 Raycaster 不看 visible，点击照样落在它们身上；它们从第一帧起就不画，几何体也从没上传过显存。
// 只引 three，不碰 React 和浏览器：测试在 Node 里用真的 three 对象跑（app/bake.test.ts）。包装组件在 Baked.tsx。
import * as THREE from 'three';

/** 网址里 bake=0 一定不烤、bake=1 一定烤，别的照默认值。bake=00、bake=true 都不算：排查的时候只认这两个字，省得猜 */
export function bakeOn(search: string, dflt: boolean): boolean {
  const v = new URLSearchParams(search).get('bake');
  return v === '0' ? false : v === '1' ? true : dflt;
}

/** o 相对 root 的矩阵：从 root 往下把每一层的 .matrix 乘起来（不含 root 自己）。o 不在 root 下面回 null。
    不用逆矩阵：没动过的话两次算出来一模一样，自查拿它比「动没动」才不会被浮点误差冤枉 */
export function relMatrix(o: THREE.Object3D, root: THREE.Object3D, out: THREE.Matrix4 = new THREE.Matrix4()): THREE.Matrix4 | null {
  const chain: THREE.Object3D[] = []; let q: THREE.Object3D | null = o;
  for (; q && q !== root; q = q.parent) chain.push(q);
  if (q !== root) return null;
  out.identity(); for (let i = chain.length - 1; i >= 0; i--) out.multiply(chain[i].matrix);
  return out;
}

/** 能烤的三种材质。按 type 认（MeshPhysicalMaterial 也是 MeshStandardMaterial 的子类，但它的清漆、透射并不进顶点色，不算） */
type Plain = THREE.MeshLambertMaterial | THREE.MeshBasicMaterial | THREE.MeshStandardMaterial;
const TYPES = ['MeshLambertMaterial', 'MeshBasicMaterial', 'MeshStandardMaterial'];
function isPlain(m: THREE.Material): m is Plain {
  return TYPES.includes(m.type) && (m instanceof THREE.MeshLambertMaterial || m instanceof THREE.MeshBasicMaterial || m instanceof THREE.MeshStandardMaterial);
}
/* 这些贴图要按每个顶点自己的坐标去取，或者跟着镜头、光照变，写不进一个顶点色：带了就不烤 */
const NO_MAPS = ['alphaMap', 'lightMap', 'aoMap', 'envMap', 'bumpMap', 'normalMap', 'displacementMap', 'roughnessMap', 'metalnessMap', 'specularMap'];
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** 分桶的键；null = 这一块不烤。半透明、叠加发光、垫高（polygonOffset）、不写深度、排了画的顺序的，并进一块以后画的先后就变了，所以都不烤 */
export function bakeKey(mesh: THREE.Mesh, mat: THREE.Material): string | null {
  if (mesh.renderOrder !== 0 || mesh.layers.mask !== 1) return null;
  if (!isPlain(mat)) return null;
  if (!mat.visible || mat.transparent || mat.opacity < 1 || mat.alphaTest > 0 || mat.wireframe || mat.polygonOffset || !mat.depthTest || !mat.depthWrite || mat.blending !== THREE.NormalBlending) return null;
  /* 不写颜色的遮挡块、模板、裁切面、改过着色器的：并进去以后效果对不上，一律不碰 */
  if (!mat.colorWrite || mat.stencilWrite || (mat.clippingPlanes && mat.clippingPlanes.length) || own(mat, 'onBeforeCompile')) return null;
  if (mat.userData.night === 'glow') return null;
  const slots = mat as unknown as Record<string, unknown>; if (NO_MAPS.some((k) => slots[k])) return null;
  const emap = 'emissiveMap' in mat ? mat.emissiveMap : null;
  if (mat.map || emap) {
    /* 带贴图的只和用同一个材质对象的并（贴图坐标原样搬）。还开着顶点色的不烤：并出来的几何体不带 color，会画成黑的 */
    if (mat.vertexColors || (mat.map && mat.map.channel !== 0) || (emap && emap.channel !== 0)) return null;
    return 'same|' + mat.uuid + '|' + mesh.castShadow + '|' + mesh.receiveShadow;
  }
  const em = 'emissive' in mat ? mat.emissive : null, ei = 'emissiveIntensity' in mat ? mat.emissiveIntensity : 0;
  /* 发光色不是黑的时候强度要进键：复制出来的材质只抄第一块的强度，强度不一样的并在一起，后面几块的颜色就错了 */
  const glowing = !!em && em.r + em.g + em.b > 0;
  return [mat.type, mat.side, 'flatShading' in mat ? mat.flatShading : '', mat.fog, mat.toneMapped, em ? em.getHexString() : '', glowing ? ei.toFixed(3) : '', mat.userData.night ?? '', mat.userData.k ?? '',
    mat instanceof THREE.MeshStandardMaterial ? mat.roughness.toFixed(2) + '|' + mat.metalness.toFixed(2) : '', mat.depthFunc, mesh.castShadow, mesh.receiveShadow].join('|');
}

/** 一块被藏起来的原物：记下它、它当时的 relMatrix、材质、几何体，自查拿来比 */
export type Kept = { mesh: THREE.Mesh; rel: THREE.Matrix4; mat: THREE.Material | THREE.Material[]; geo: THREE.BufferGeometry };
/** 多材质网格只并走了一部分：记下原来的数组 was 和换上去的数组 now（并走的那一组换成 BAKED_AWAY） */
export type Swapped = Kept & { was: THREE.Material[]; now: THREE.Material[] };
export type BakeHandle = { root: THREE.Object3D; made: THREE.Mesh[]; own: THREE.Material[]; hidden: Kept[]; swapped: Swapped[]; pieces: number };

/** 多材质网格里被并走的那一组换成它：材质看不见，three 画这一组的时候整组跳过（阴影那一遍也跳过）。全局共用，场景卸载时不释放 */
export const BAKED_AWAY: THREE.MeshBasicMaterial = new THREE.MeshBasicMaterial({ visible: false });
BAKED_AWAY.name = 'bakedAway'; BAKED_AWAY.userData.keep = true;

/* 一块 = 一个网格的整个几何体，或者多材质网格里的一组。first / count 在有索引时数的是索引，没索引时数的是顶点 */
type Piece = { mesh: THREE.Mesh; mat: Plain; rel: THREE.Matrix4; slot: number; first: number; count: number };
type Attr = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
const attr = (g: THREE.BufferGeometry, k: string) => g.attributes[k] as Attr | undefined;

/** 一块用到了哪些顶点（照原来的先后）和它自己的三角形（按这些顶点重新编号）。整块的话顶点就是原样一个不少 */
function verts(p: Piece): { used: Uint32Array; tri: Uint32Array } {
  const g = p.mesh.geometry, ix = g.index, n = p.count - (p.count % 3);
  if (!ix) { const used = new Uint32Array(n), tri = new Uint32Array(n); for (let i = 0; i < n; i++) { used[i] = p.first + i; tri[i] = i; } return { used, tri }; }
  const nv = attr(g, 'position')!.count, map = new Int32Array(nv).fill(-1);
  for (let i = 0; i < n; i++) map[ix.getX(p.first + i)] = 0;
  let k = 0; for (let v = 0; v < nv; v++) if (map[v] === 0) map[v] = k++; else map[v] = -1;
  const used = new Uint32Array(k), tri = new Uint32Array(n);
  for (let v = 0; v < nv; v++) if (map[v] >= 0) used[map[v]] = v;
  for (let i = 0; i < n; i++) tri[i] = map[ix.getX(p.first + i)];
  return { used, tri };
}

/** 把一桶并成一个几何体：位置乘 relMatrix，法线乘它的法线矩阵再归一。普通桶写顶点色，'same|' 桶原样搬贴图坐标 */
function build(list: Piece[], same: boolean): THREE.BufferGeometry {
  const parts = list.map(verts); let nv = 0, ni = 0; for (const p of parts) { nv += p.used.length; ni += p.tri.length; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), ex = new Float32Array(nv * (same ? 2 : 3));
  const index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni), nm = new THREE.Matrix3();
  let v = 0, k = 0;
  list.forEach((p, pi) => {
    const { used, tri } = parts[pi], g = p.mesh.geometry, P = attr(g, 'position')!, N = attr(g, 'normal')!, e = p.rel.elements, n = nm.getNormalMatrix(p.rel).elements;
    const U = same ? attr(g, 'uv') : undefined, C = !same && p.mat.vertexColors ? attr(g, 'color') : undefined, c = p.mat.color;
    for (let i = 0; i < tri.length; i++) index[k++] = tri[i] + v;
    for (let j = 0; j < used.length; j++, v++) {
      const s = used[j], x = P.getX(s), y = P.getY(s), z = P.getZ(s), a = N.getX(s), b = N.getY(s), d = N.getZ(s);
      pos[v * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; pos[v * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; pos[v * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      const nx = n[0] * a + n[3] * b + n[6] * d, ny = n[1] * a + n[4] * b + n[7] * d, nz = n[2] * a + n[5] * b + n[8] * d, l = Math.hypot(nx, ny, nz) || 1;
      nor[v * 3] = nx / l; nor[v * 3 + 1] = ny / l; nor[v * 3 + 2] = nz / l;
      if (U) { ex[v * 2] = U.getX(s); ex[v * 2 + 1] = U.getY(s); }
      /* 材质的 color 已经是线性的颜色，顶点色在 three 里也按线性算：直接抄，不用转色彩空间 */
      else if (!same) { ex[v * 3] = c.r * (C ? C.getX(s) : 1); ex[v * 3 + 1] = c.g * (C ? C.getY(s) : 1); ex[v * 3 + 2] = c.b * (C ? C.getZ(s) : 1); }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute(same ? 'uv' : 'color', new THREE.BufferAttribute(ex, same ? 2 : 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1)); geo.userData.own = true; /* 手工建的：场景卸载时 SceneRoot 的 disposeTree 也会释放它 */
  geo.computeBoundingSphere();
  return geo;
}

/** 这个网格能不能当候选：普通的 Mesh（实例化的、带骨骼的、批量的不算），几何体有位置和法线、没有变形、画的范围是默认的 */
function plainMesh(o: THREE.Object3D): THREE.Mesh | null {
  const m = o as THREE.Mesh;
  if (!m.isMesh || (o as THREE.InstancedMesh).isInstancedMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || (o as THREE.BatchedMesh).isBatchedMesh || m.userData.baked) return null;
  if (own(o, 'onBeforeRender') || own(o, 'onAfterRender')) return null; /* 画之前要临时改东西的（比如镜面、文字），并进去就没人调它了 */
  const g = m.geometry; if (!g || !g.isBufferGeometry || (g as THREE.InstancedBufferGeometry).isInstancedBufferGeometry) return null;
  const P = attr(g, 'position'), N = attr(g, 'normal');
  if (!P || !N || P.itemSize !== 3 || N.itemSize !== 3 || Object.keys(g.morphAttributes).length || (m.morphTargetInfluences && m.morphTargetInfluences.length)) return null;
  if (g.drawRange.start !== 0 || g.drawRange.count !== Infinity) return null;
  return m;
}

/** 烤一棵树。每一桶都不到两块（一块都没并）回 null，什么都不改。只加在 three 这一层（root.add），不经过 React */
export function bakeTree(root: THREE.Object3D): BakeHandle | null {
  const buckets = new Map<string, Piece[]>(), rels = new Map<THREE.Mesh, THREE.Matrix4>();
  const consider = (mesh: THREE.Mesh) => {
    const rel = relMatrix(mesh, root); if (!rel || rel.determinant() <= 0) return; /* 镜像的：三角形绕的方向反了，并进去以后正反面会画反 */
    const g = mesh.geometry, ix = g.index, total = ix ? ix.count : attr(g, 'position')!.count;
    const add = (mat: THREE.Material | undefined, slot: number, first: number, count: number) => {
      const n = Math.min(count, total - first); if (!mat || !(n >= 3)) return;
      const key = bakeKey(mesh, mat); if (key === null || !isPlain(mat)) return;
      if (!key.startsWith('same|') && mat.vertexColors && !attr(g, 'color')) return; /* 开着顶点色却没有顶点色：今天画出来是黑的，烤了反而会变，不碰 */
      if (key.startsWith('same|')) { const U = attr(g, 'uv'); if (!U || U.itemSize !== 2) return; }
      const c = attr(g, 'color'); if (mat.vertexColors && c && c.itemSize < 3) return;
      let list = buckets.get(key); if (!list) buckets.set(key, (list = []));
      list.push({ mesh, mat, rel, slot, first, count: n });
    };
    const mm = mesh.material;
    /* 多材质：three 只按 geometry.groups 一组一组画，没有组的什么都不画；单材质：不管有没有组，整个几何体一次画完 */
    if (Array.isArray(mm)) g.groups.forEach((gr, i) => add(mm[gr.materialIndex ?? 0], i, gr.start, gr.count));
    else add(mm, -1, 0, total);
    rels.set(mesh, rel);
  };
  /* 看不见的、标了 live 的（会动的那一层）、套在里面的另一个 Baked（它自己烤自己）：整枝跳过 */
  const walk = (o: THREE.Object3D) => { for (const c of o.children) { if (!c.visible || c.userData.live || c.userData.bakeRoot) continue; const m = plainMesh(c); if (m) consider(m); walk(c); } };
  walk(root);
  const keep = [...buckets.entries()].filter(([, list]) => list.length >= 2);
  if (!keep.length) return null;
  /* 先把几何体都建好再动原物：建的时候出了错，树原样不变 */
  const built: { geo: THREE.BufferGeometry; list: Piece[]; same: boolean }[] = [];
  try { for (const [key, list] of keep) { const same = key.startsWith('same|'); built.push({ geo: build(list, same), list, same }); } }
  catch (e) { built.forEach((b) => b.geo.dispose()); throw e; }
  const h: BakeHandle = { root, made: [], own: [], hidden: [], swapped: [], pieces: 0 };
  const taken = new Map<THREE.Mesh, Set<number>>();
  for (const { geo, list, same } of built) {
    const first = list[0];
    let mat: THREE.Material = first.mat;
    if (!same) {
      /* 复制第一块的材质：类型、正反面、发光、userData（lit 的窗跟着天黑亮）都照抄；颜色挪进顶点，材质本身设白 */
      const c = first.mat.clone(); c.color.setRGB(1, 1, 1); c.vertexColors = true; delete c.userData.keep; /* 这一份是这次烤自己的，卸载时该释放 */
      h.own.push(c); mat = c;
    }
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = first.mesh.castShadow; mesh.receiveShadow = first.mesh.receiveShadow; mesh.userData.baked = true;
    /* 不起名字：检查工具按最近一层有名字的祖先归堆，看得出这一块是哪座地标、哪片路边的 */
    h.made.push(mesh); h.pieces += list.length;
    for (const p of list) { let s = taken.get(p.mesh); if (!s) taken.set(p.mesh, (s = new Set())); s.add(p.slot); }
  }
  for (const m of h.made) root.add(m);
  for (const [mesh, slots] of taken) {
    const rel = rels.get(mesh)!, geo = mesh.geometry;
    if (!Array.isArray(mesh.material)) { h.hidden.push({ mesh, rel, mat: mesh.material, geo }); mesh.visible = false; mesh.userData.bakedOff = true; continue; }
    const was = mesh.material, gone = new Set<number>(); slots.forEach((i) => gone.add(geo.groups[i].materialIndex ?? 0));
    /* 每一组（有材质的）都并走了：整块藏起来；只并走了一部分：换一个新数组，原来的数组一个元素都不改（大地图的楼把材质数组缓存着，下次进地图还要用） */
    if (geo.groups.every((gr) => gone.has(gr.materialIndex ?? 0) || !was[gr.materialIndex ?? 0])) { h.hidden.push({ mesh, rel, mat: was, geo }); mesh.visible = false; mesh.userData.bakedOff = true; continue; }
    const now = was.map((m, i) => (gone.has(i) ? BAKED_AWAY : m));
    mesh.material = now; mesh.userData.bakedWas = was; h.swapped.push({ mesh, rel, mat: now, geo, was, now });
  }
  return h;
}

/** 说是哪一块：最近一层有名字的祖先 + 几何体的种类（零件多半没名字） */
function who(o: THREE.Object3D): string {
  let n = ''; for (let q: THREE.Object3D | null = o; q && !n; q = q.parent) n = q.name;
  return (n || '(unnamed)') + '\'s ' + ((o as THREE.Mesh).geometry?.type || o.type);
}

/** 自查：'' = 都没变；不然是第一条原因。烤完以后原物被 React 挪了、换了、拿走了，烤好的那块就是旧样子，要整棵退回 */
export function bakeMoved(h: BakeHandle): string {
  const m = new THREE.Matrix4();
  const check = (k: Kept, mat: THREE.Material | THREE.Material[]): string => {
    const r = relMatrix(k.mesh, h.root, m); if (!r) return who(k.mesh) + ' was removed';
    for (let i = 0; i < 16; i++) if (Math.abs(r.elements[i] - k.rel.elements[i]) > 1e-5) return who(k.mesh) + ' moved';
    if (k.mesh.material !== mat) return who(k.mesh) + ' changed material';
    if (k.mesh.geometry !== k.geo) return who(k.mesh) + ' changed geometry';
    return '';
  };
  for (const k of h.hidden) { if (k.mesh.visible) return who(k.mesh) + ' is visible again'; const r = check(k, k.mat); if (r) return r; }
  for (const s of h.swapped) { const r = check(s, s.now); if (r) return r; }
  return '';
}

const undone = new WeakSet<BakeHandle>();
/** 退回原样：新网格拿掉、几何体和自己复制的材质释放（'same|' 桶用的是原来的材质，不释放），原物显示回来，多材质的换回原数组。调两次也不出错 */
export function unbake(h: BakeHandle): void {
  if (undone.has(h)) return; undone.add(h);
  for (const m of h.made) { m.removeFromParent(); m.geometry.dispose(); }
  for (const m of h.own) m.dispose();
  for (const k of h.hidden) { k.mesh.visible = true; delete k.mesh.userData.bakedOff; }
  /* 换上去的数组要是已经被别人换掉了（React 给了新的材质），就留着别人的，只把记号删掉 */
  for (const s of h.swapped) { if (s.mesh.material === s.now) s.mesh.material = s.was; delete s.mesh.userData.bakedWas; }
}
