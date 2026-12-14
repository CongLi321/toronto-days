// 「烤」的纯逻辑（bake.ts）：哪些零件能并、并出来的几何体和原物画得一模一样、自查认得出被动过、退回以后一点不剩。
// 全用真的 three 对象在 Node 里跑（建几何体、材质、贴图都不要浏览器）。规则见 spec-map2.md 三·3.2，条目和四 MP1 ① 的 15 条一一对应。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BAKED_AWAY, bakeKey, bakeMoved, bakeOn, bakeTree, relMatrix, unbake, type BakeHandle } from './bake';

const lam = (c: string, o: THREE.MeshLambertMaterialParameters = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const cube = (mat: THREE.Material | THREE.Material[], geo: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1)) => new THREE.Mesh(geo, mat);
const near = (a: number, b: number, e = 1e-6, what = '') => assert.ok(Math.abs(a - b) <= e, `${what} ${a} 和 ${b} 差了 ${Math.abs(a - b)}`);
const made = (root: THREE.Object3D) => root.children.filter((c) => c.userData.baked) as THREE.Mesh[];
const ready = <T extends THREE.Object3D>(root: T) => { root.updateWorldMatrix(true, true); return root; };
const pos = (g: THREE.BufferGeometry) => g.attributes.position as THREE.BufferAttribute;
/** 照抄 Models.tsx 的 wallsRoofBox：四面墙一组（材质 0），顶和底一组（材质 1）。大地图的带窗楼就是这样两组 */
function wallsRoofBox(w: number, h: number, d: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d); const src = g.index!.array; const out = new Uint16Array(36);
  [0, 1, 4, 5, 2, 3].forEach((face, i) => { for (let k = 0; k < 6; k++) out[i * 6 + k] = src[face * 6 + k]; });
  g.setIndex(new THREE.BufferAttribute(out, 1)); g.clearGroups(); g.addGroup(0, 24, 0); g.addGroup(24, 12, 1); return g;
}

test('1 bakeOn：bake=0 一定关、bake=1 一定开，别的照默认（bake=00、bake=true 不算）', () => {
  assert.equal(bakeOn('?bake=0', true), false);
  assert.equal(bakeOn('?fps=1&bake=0', true), false);
  assert.equal(bakeOn('?bake=1', false), true);
  assert.equal(bakeOn('?fps=1&bake=1', false), true);
  for (const d of [true, false]) {
    assert.equal(bakeOn('', d), d);
    assert.equal(bakeOn('?bake=00', d), d);
    assert.equal(bakeOn('?bake=true', d), d);
    assert.equal(bakeOn('?fps=1', d), d);
  }
});

test('2 两块颜色不同的方块（一块平移，一块转 30° 再按 (2, 1, 0.5) 缩放）并成一块：顶点、颜色、法线都对，原物藏起来', () => {
  const root = new THREE.Group(); root.position.set(50, 0, 0); /* root 自己在世界里的位置不算进去 */
  const g = new THREE.Group(); g.position.set(10, 2, -3); root.add(g);
  const ma = lam('#d9d4c8'), mb = lam('#1565c0');
  const a = cube(ma); a.position.set(1, 2, 3); g.add(a);
  const b = cube(mb); b.position.set(-4, 0, 1); b.rotation.set(0, Math.PI / 6, 0); b.scale.set(2, 1, 0.5); g.add(b);
  ready(root);
  const ra = relMatrix(a, root)!.clone(), rb = relMatrix(b, root)!.clone();
  const h = bakeTree(root)!; assert.ok(h);
  const m = made(root); assert.equal(m.length, 1); assert.equal(h.made[0], m[0]); assert.equal(h.pieces, 2);
  const geo = m[0].geometry, P = pos(geo), N = geo.attributes.normal, C = geo.attributes.color;
  assert.equal(P.count, 48); assert.equal(geo.index!.count, 72); assert.equal(geo.userData.own, true);
  assert.ok(!geo.attributes.uv, '普通桶不带贴图坐标');
  for (let i = 0; i < 48; i++) {
    const col = i < 24 ? ma.color : mb.color; near(C.getX(i), col.r); near(C.getY(i), col.g); near(C.getZ(i), col.b);
    const src = i < 24 ? a : b, v = new THREE.Vector3().fromBufferAttribute(pos(src.geometry), i % 24).applyMatrix4(i < 24 ? ra : rb);
    near(P.getX(i), v.x, 1e-6, 'x'); near(P.getY(i), v.y, 1e-6, 'y'); near(P.getZ(i), v.z, 1e-6, 'z');
    near(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)), 1, 1e-5, '法线长');
  }
  /* 每个三角形：三个角的法线都和它的叉积同向（转了、拉扁了以后法线还朝外） */
  const ix = geo.index!, p = [0, 1, 2].map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3();
  for (let t = 0; t < ix.count; t += 3) {
    for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(P, ix.getX(t + k));
    const cr = e1.subVectors(p[1], p[0]).cross(e2.subVectors(p[2], p[0]));
    for (let k = 0; k < 3; k++) assert.ok(n.fromBufferAttribute(N, ix.getX(t + k)).dot(cr) > 0, '第 ' + t / 3 + ' 个三角形的法线朝里了');
  }
  for (const o of [a, b]) { assert.equal(o.visible, false); assert.equal(o.userData.bakedOff, true); }
  assert.equal(m[0].material instanceof THREE.MeshLambertMaterial, true);
  const mm = m[0].material as THREE.MeshLambertMaterial; assert.equal(mm.vertexColors, true); assert.deepEqual([mm.color.r, mm.color.g, mm.color.b], [1, 1, 1]);
  assert.notEqual(mm, ma); assert.equal(ma.color.getHexString(), 'd9d4c8', '原来的材质一点没改');
  assert.equal(m[0].name, '', '新网格不起名字：工具按上一层的名字归堆');
});

test('3 不烤的每种各放一块，各配一块能并的方块：只并方块，它们原样', () => {
  const root = new THREE.Group(); const boxes: THREE.Mesh[] = []; const odd: THREE.Mesh[] = []; let sprite: THREE.Sprite | null = null;
  const pair = (o: THREE.Object3D, inner?: THREE.Mesh) => { root.add(o); if (inner) odd.push(inner); else if ((o as THREE.Mesh).isMesh) odd.push(o as THREE.Mesh); const b = cube(lam('#8899aa')); root.add(b); boxes.push(b); };
  pair(cube(lam('#ff0000', { transparent: true })));
  pair(cube(lam('#ff0000', { wireframe: true })));
  { const m = lam('#ff0000'); m.userData.night = 'glow'; pair(cube(m)); }
  pair(cube(lam('#ff0000', { polygonOffset: true, polygonOffsetFactor: -2 })));
  pair(cube(lam('#ff0000', { depthWrite: false })));
  { const o = cube(lam('#ff0000')); o.renderOrder = 1; pair(o); }
  pair(new THREE.InstancedMesh(new THREE.BoxGeometry(), lam('#ff0000'), 3));
  { sprite = new THREE.Sprite(); pair(sprite); }
  for (const flag of ['live', 'bakeRoot', 'hidden'] as const) {
    const gr = new THREE.Group(); if (flag === 'hidden') gr.visible = false; else gr.userData[flag] = true;
    const inner = cube(lam('#8899aa')); gr.add(inner); pair(gr, inner); /* 和能并的方块一模一样的材质，只是挂错了地方 */
  }
  { const o = cube(lam('#8899aa')); o.scale.x = -1; pair(o); }
  pair(cube(new THREE.MeshPhongMaterial({ color: '#8899aa' })));
  ready(root);
  const before = odd.map((o) => [o.visible, o.material] as const), spriteMat = sprite!.material;
  const h = bakeTree(root)!; assert.ok(h);
  assert.equal(h.made.length, 1); assert.equal(h.pieces, boxes.length); assert.equal(boxes.length, 13);
  assert.equal(pos(h.made[0].geometry).count, 13 * 24, '新网格里只有那 13 块方块');
  for (const b of boxes) assert.equal(b.visible, false);
  odd.forEach((o, i) => { assert.equal(o.visible, before[i][0]); assert.equal(o.material, before[i][1]); assert.equal(o.userData.bakedOff, undefined); });
  assert.equal(sprite!.visible, true); assert.equal(sprite!.material, spriteMat);
  assert.equal(h.hidden.length, 13); assert.equal(h.swapped.length, 0);
});

test('4 一桶只有一块不动；整棵树没有能并的回 null，什么都没改', () => {
  const r1 = new THREE.Group(), a = cube(lam('#111111')), b = cube(lam('#222222')), c = cube(new THREE.MeshBasicMaterial({ color: '#333333' }));
  r1.add(a, b, c); ready(r1);
  const h = bakeTree(r1)!; assert.equal(h.pieces, 2); assert.equal(c.visible, true); assert.equal(c.userData.bakedOff, undefined);
  const r2 = new THREE.Group(), list = [cube(lam('#111111')), cube(new THREE.MeshBasicMaterial({ color: '#333333' })), cube(new THREE.MeshStandardMaterial({ color: '#444444' })), cube(lam('#555555', { transparent: true }))];
  r2.add(...list); ready(r2);
  const mats = list.map((o) => o.material), kids = r2.children.length;
  assert.equal(bakeTree(r2), null);
  assert.equal(r2.children.length, kids);
  list.forEach((o, i) => { assert.equal(o.visible, true); assert.equal(o.material, mats[i]); assert.equal(o.userData.bakedOff, undefined); });
});

test('5 三块共用一个带贴图的材质：并成一块，用的还是那个材质对象，贴图坐标原样，不带顶点色；各用各的不并', () => {
  const root = new THREE.Group(), tm = new THREE.MeshBasicMaterial({ map: new THREE.Texture() });
  const list = [0, 1, 2].map((i) => { const o = cube(tm, new THREE.PlaneGeometry(2, 1)); o.position.set(i * 3, 1, 0); o.rotation.y = i * 0.4; root.add(o); return o; });
  ready(root);
  const h = bakeTree(root)!; assert.ok(h); assert.equal(h.made.length, 1); assert.equal(h.pieces, 3);
  const m = h.made[0]; assert.equal(m.material, tm); assert.equal(h.own.length, 0, '没有复制材质');
  const uv = m.geometry.attributes.uv; assert.ok(uv); assert.ok(!m.geometry.attributes.color);
  assert.equal(uv.count, 12);
  for (let i = 0; i < 12; i++) { const src = list[Math.floor(i / 4)].geometry.attributes.uv; assert.equal(uv.getX(i), src.getX(i % 4)); assert.equal(uv.getY(i), src.getY(i % 4)); }
  const r2 = new THREE.Group();
  for (let i = 0; i < 2; i++) r2.add(cube(new THREE.MeshBasicMaterial({ map: new THREE.Texture() }), new THREE.PlaneGeometry(2, 1)));
  ready(r2); assert.equal(bakeTree(r2), null);
});

test('6 多材质（像 wallsRoofBox 那样两组）：纯色那组并走，换一个新数组 [原组 0, BAKED_AWAY]，原数组一个字都不改', () => {
  const root = new THREE.Group(), wall = lam('#ffffff', { map: new THREE.Texture() }), roof = lam('#a33a2a');
  const arr: THREE.Material[] = [wall, roof]; const bld = cube(arr, wallsRoofBox(4, 10, 4)); bld.position.set(5, 5, 0);
  const plain = cube(lam('#336699')); root.add(bld, plain); ready(root);
  const h = bakeTree(root)!; assert.ok(h);
  assert.equal(h.made.length, 1); assert.equal(h.pieces, 2, '纯色那桶并了 2 块（楼顶那一组 + 纯色方块）');
  assert.equal(pos(h.made[0].geometry).count, 8 + 24, '楼顶那一组只用到 8 个顶点'); assert.equal(h.made[0].geometry.index!.count, 12 + 36);
  assert.equal(bld.visible, true); assert.ok(Array.isArray(bld.material)); assert.notEqual(bld.material, arr);
  const now = bld.material as THREE.Material[]; assert.equal(now.length, 2); assert.equal(now[0], wall); assert.equal(now[1], BAKED_AWAY);
  assert.equal(arr[0], wall); assert.equal(arr[1], roof); assert.equal(arr.length, 2);
  assert.equal(bld.userData.bakedWas, arr); assert.equal(plain.visible, false);
  assert.equal(BAKED_AWAY.visible, false); assert.equal(BAKED_AWAY.userData.keep, true);
  assert.deepEqual(h.swapped.map((s) => s.mesh), [bld]);
  /* 两组都是纯色、键一样：整块并走，原物整个藏起来，不换数组 */
  const r2 = new THREE.Group(), arr2: THREE.Material[] = [lam('#eeeeee'), lam('#a33a2a')], b2 = cube(arr2, wallsRoofBox(4, 10, 4)); r2.add(b2); ready(r2);
  const h2 = bakeTree(r2)!; assert.equal(h2.pieces, 2); assert.equal(b2.visible, false); assert.equal(b2.material, arr2); assert.equal(h2.swapped.length, 0);
  assert.equal(pos(h2.made[0].geometry).count, 16 + 8, '四面墙 16 个顶点 + 顶和底 8 个');
});

test('7 材质开着顶点色、几何体自带 color：并出来的颜色 = 材质色 × 顶点色', () => {
  const root = new THREE.Group(), g = new THREE.BoxGeometry(1, 1, 1), n = g.attributes.position.count, vc = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { vc[i * 3] = 0.5; vc[i * 3 + 1] = 0.25 + (i % 3) * 0.25; vc[i * 3 + 2] = 1; }
  g.setAttribute('color', new THREE.BufferAttribute(vc, 3));
  const mv = lam('#808040', { vertexColors: true }), a = cube(mv, g), b = cube(lam('#ffffff')); b.position.x = 3; root.add(a, b); ready(root);
  const h = bakeTree(root)!; assert.ok(h); const C = h.made[0].geometry.attributes.color;
  for (let i = 0; i < n; i++) { near(C.getX(i), mv.color.r * vc[i * 3]); near(C.getY(i), mv.color.g * vc[i * 3 + 1]); near(C.getZ(i), mv.color.b * vc[i * 3 + 2]); }
  for (let i = n; i < n + 24; i++) { near(C.getX(i), 1); near(C.getY(i), 1); near(C.getZ(i), 1); }
});

test('8 不带贴图的亮窗材质和普通方块分两桶；亮窗那桶的新材质照样跟着天黑亮', () => {
  const win = () => { const m = lam('#2f3b52', { emissive: new THREE.Color('#ffe7a6'), emissiveIntensity: 0 }); m.userData.night = 'lit'; m.userData.k = 0.9; return m; };
  const root = new THREE.Group(); [win(), win(), lam('#ffffff'), lam('#12a05c')].forEach((m, i) => { const o = cube(m); o.position.x = i * 2; root.add(o); }); ready(root);
  const h = bakeTree(root)!; assert.equal(h.made.length, 2); assert.equal(h.pieces, 4);
  const lit = h.made.find((m) => (m.material as THREE.Material).userData.night === 'lit')!; assert.ok(lit);
  const lm = lit.material as THREE.MeshLambertMaterial;
  assert.equal(lm.userData.k, 0.9); assert.equal(lm.emissive.getHexString(), 'ffe7a6'); assert.deepEqual([lm.color.r, lm.color.g, lm.color.b], [1, 1, 1]); assert.equal(lm.vertexColors, true);
  assert.equal(lm.userData.keep, undefined, '复制出来的材质归这次烤，不带 keep');
  const other = h.made.find((m) => m !== lit)!; assert.equal((other.material as THREE.Material).userData.night, undefined);
  assert.equal(h.own.length, 2);
});

test('9 castShadow 不同的不进同一桶', () => {
  const root = new THREE.Group(); [true, false, true, false].forEach((c, i) => { const o = cube(lam('#999999')); o.castShadow = c; o.position.x = i * 2; root.add(o); }); ready(root);
  const h = bakeTree(root)!; assert.equal(h.made.length, 2); assert.equal(h.pieces, 4);
  assert.deepEqual(h.made.map((m) => m.castShadow).sort(), [false, true]);
  for (const m of h.made) assert.equal(pos(m.geometry).count, 48);
  const r2 = new THREE.Group(); [true, false].forEach((c) => { const o = cube(lam('#999999')); o.castShadow = c; r2.add(o); }); ready(r2);
  assert.equal(bakeTree(r2), null);
});

test('10 有索引的方块和 toNonIndexed() 的方块并在一桶：索引 36 + 36，三角形一个不少', () => {
  const root = new THREE.Group(), a = cube(lam('#aaaaaa')), b = cube(lam('#bbbbbb'), new THREE.BoxGeometry(1, 2, 3).toNonIndexed()); b.position.set(4, 0, 0); b.rotation.x = 0.7;
  root.add(a, b); ready(root); const rb = relMatrix(b, root)!.clone();
  const h = bakeTree(root)!; const geo = h.made[0].geometry, ix = geo.index!, P = pos(geo);
  assert.equal(ix.count, 72); assert.equal(P.count, 24 + 36);
  for (let i = 0; i < ix.count; i++) assert.ok(ix.getX(i) < P.count);
  /* 没索引的那块：第 t 个三角形的三个角，就是原来第 t 个三角形的三个角搬过去 */
  const src = pos(b.geometry), v = new THREE.Vector3();
  for (let t = 0; t < 12; t++) for (let k = 0; k < 3; k++) {
    const j = ix.getX(36 + t * 3 + k); v.fromBufferAttribute(src, t * 3 + k).applyMatrix4(rb);
    near(P.getX(j), v.x, 1e-5); near(P.getY(j), v.y, 1e-5); near(P.getZ(j), v.z, 1e-5);
  }
});

test('11 顶点超过 65535 用 Uint32Array，两块小方块用 Uint16Array', () => {
  const big = new THREE.Group(); for (let i = 0; i < 2; i++) { const o = cube(lam('#cccccc'), new THREE.SphereGeometry(1, 256, 128)); o.position.x = i * 3; big.add(o); } ready(big);
  /* 每块 257 × 129 = 33153 个顶点；两极那一圈各有一个顶点没有三角形用到，并的时候不搬（画不出来的顶点不占地方） */
  const one = (big.children[0] as THREE.Mesh).geometry, usedPer = new Set(Array.from(one.index!.array)).size;
  assert.equal(pos(one).count, 257 * 129); assert.ok(usedPer >= 257 * 129 - 2);
  const h = bakeTree(big)!; assert.equal(pos(h.made[0].geometry).count, 2 * usedPer); assert.ok(2 * usedPer > 65535);
  assert.equal(h.made[0].geometry.index!.count, 2 * one.index!.count); assert.ok(h.made[0].geometry.index!.array instanceof Uint32Array);
  const small = new THREE.Group(); small.add(cube(lam('#cccccc')), cube(lam('#dddddd'))); ready(small);
  assert.ok(bakeTree(small)!.made[0].geometry.index!.array instanceof Uint16Array);
});

/** 自查用的一棵小树：一个组里两块能并的方块 */
function pairTree() {
  const root = new THREE.Group(), g = new THREE.Group(); g.name = 'ext:1,2'; g.position.set(3, 0, 1); root.add(g);
  const a = cube(lam('#123123')), b = cube(lam('#321321')); b.position.set(2, 0, 0); g.add(a, b); ready(root);
  return { root, g, a, b, h: bakeTree(root)! };
}

test('12 bakeMoved：刚烤完是空的；动了、又显示了、拿走了、换了材质、换了几何体都认得出', () => {
  { const { h } = pairTree(); assert.equal(bakeMoved(h), ''); }
  { const { h, a } = pairTree(); a.position.x += 1; a.updateMatrix(); const why = bakeMoved(h); assert.match(why, / moved$/); assert.match(why, /ext:1,2/, '说得出是哪一块'); }
  { const { h, b } = pairTree(); b.visible = true; assert.match(bakeMoved(h), / is visible again$/); }
  { const { h, g, a } = pairTree(); g.remove(a); assert.match(bakeMoved(h), / was removed$/); }
  { const { h, b } = pairTree(); b.material = lam('#000000'); assert.match(bakeMoved(h), / changed material$/); }
  { const { h, a } = pairTree(); a.geometry = new THREE.BoxGeometry(1, 1, 1); assert.match(bakeMoved(h), / changed geometry$/); }
  /* 只是整棵树一起挪（车开起来、船漂起来）：相对 root 没动，不算 */
  { const { h, root } = pairTree(); root.position.set(100, 5, -40); root.rotation.y = 2; root.updateMatrixWorld(true); assert.equal(bakeMoved(h), ''); }
  /* 多材质被换掉的数组又被换了一个 */
  { const root = new THREE.Group(), bld = cube([lam('#fff', { map: new THREE.Texture() }), lam('#a33a2a')], wallsRoofBox(1, 2, 1)), o = cube(lam('#336699')); root.add(bld, o); ready(root);
    const h = bakeTree(root)!; assert.equal(bakeMoved(h), ''); bld.material = [lam('#000'), lam('#111')]; assert.match(bakeMoved(h), / changed material$/); }
});

test('13 unbake：新网格拿掉并释放，复制的材质释放、原来的不释放，原物原样；调两次不出错；再烤一次和第一次一样', () => {
  const build = () => {
    const root = new THREE.Group(), tm = new THREE.MeshBasicMaterial({ map: new THREE.Texture() });
    const a = cube(lam('#123456')), b = cube(lam('#654321')); b.position.set(2, 1, 0);
    const s1 = cube(tm, new THREE.PlaneGeometry(1, 1)), s2 = cube(tm, new THREE.PlaneGeometry(1, 1)); s2.position.y = 3;
    const arr: THREE.Material[] = [lam('#fff', { map: new THREE.Texture() }), lam('#a33a2a')], bld = cube(arr, wallsRoofBox(2, 6, 2)); bld.position.z = -5;
    root.add(a, b, s1, s2, bld); ready(root); return { root, tm, a, b, s1, s2, arr, bld };
  };
  const t = build(); const h = bakeTree(t.root)!; assert.ok(h);
  assert.equal(h.made.length, 2); assert.equal(h.own.length, 1); assert.equal(h.hidden.length, 4); assert.equal(h.swapped.length, 1);
  const kidsBaked = t.root.children.length;
  const snap = (hh: BakeHandle) => hh.made.map((m) => [m.material === t.tm ? 'same' : 'own', Array.from(pos(m.geometry).array), Array.from(m.geometry.index!.array)]);
  const first = snap(h);
  let geoGone = 0, ownGone = 0, sameGone = 0;
  h.made.forEach((m) => m.geometry.addEventListener('dispose', () => { geoGone++; }));
  h.own.forEach((m) => m.addEventListener('dispose', () => { ownGone++; }));
  t.tm.addEventListener('dispose', () => { sameGone++; });
  unbake(h);
  assert.equal(made(t.root).length, 0); assert.equal(t.root.children.length, kidsBaked - 2);
  for (const m of h.made) assert.equal(m.parent, null);
  assert.equal(geoGone, 2); assert.equal(ownGone, 1); assert.equal(sameGone, 0, "'same|' 桶用的是原来的材质，不归烤释放");
  for (const o of [t.a, t.b, t.s1, t.s2]) { assert.equal(o.visible, true); assert.equal(o.userData.bakedOff, undefined); }
  assert.equal(t.bld.material, t.arr); assert.equal(t.bld.userData.bakedWas, undefined); assert.equal(t.bld.visible, true);
  unbake(h); assert.equal(geoGone, 2, '第二次什么都不做');
  const again = bakeTree(t.root)!; assert.ok(again);
  assert.deepEqual(snap(again), first); assert.equal(again.pieces, h.pieces); assert.equal(again.hidden.length, h.hidden.length); assert.equal(again.swapped.length, 1);
  assert.equal(made(t.root).length, 2);
});

test('14 套着的：先烤里面、再烤外面，各管各的；外面的退回也不碰里面', () => {
  const outer = new THREE.Group(), inner = new THREE.Group(); inner.userData.bakeRoot = true; inner.position.set(10, 0, 0); outer.add(inner);
  const ia = cube(lam('#111111')), ib = cube(lam('#222222')); ib.position.y = 2; inner.add(ia, ib);
  const oa = cube(lam('#333333')), ob = cube(lam('#444444')); ob.position.z = 2; outer.add(oa, ob); ready(outer);
  const hi = bakeTree(inner)!, ho = bakeTree(outer)!;
  assert.equal(hi.made.length, 1); assert.equal(ho.made.length, 1);
  assert.equal(hi.made[0].parent, inner); assert.equal(ho.made[0].parent, outer);
  assert.deepEqual(hi.hidden.map((k) => k.mesh), [ia, ib]); assert.deepEqual(ho.hidden.map((k) => k.mesh), [oa, ob]);
  assert.equal(pos(ho.made[0].geometry).count, 48, '外面的只并了自己那两块');
  unbake(ho);
  assert.equal(hi.made[0].parent, inner); assert.equal(ia.visible, false); assert.equal(ib.visible, false); assert.equal(oa.visible, true);
  assert.equal(bakeMoved(hi), '');
});

test('15 relMatrix：三层各有平移、旋转、缩放，等于 root.matrixWorld 的逆 × o.matrixWorld；不在 root 下面回 null', () => {
  const world = new THREE.Group(); world.position.set(3, -2, 7); world.rotation.set(0.3, 0.2, 0.1);
  const root = new THREE.Group(); root.position.set(1, 2, 3); root.rotation.set(0.1, 0.5, -0.2); root.scale.set(1.5, 1, 2); world.add(root);
  let p: THREE.Object3D = root;
  [[[2, 0, 1], [0.4, 0, 0.1], [1, 2, 1]], [[-1, 3, 0], [0, 1.1, 0], [0.5, 0.5, 0.5]], [[0, 0, -4], [0.2, -0.3, 0.9], [2, 1, 3]]].forEach(([t, r, s]) => {
    const g = new THREE.Group(); g.position.set(t[0], t[1], t[2]); g.rotation.set(r[0], r[1], r[2]); g.scale.set(s[0], s[1], s[2]); p.add(g); p = g;
  });
  const o = cube(lam('#ffffff')); o.position.set(0.5, -0.5, 2); o.rotation.set(1, 0, 0.3); p.add(o);
  world.updateMatrixWorld(true);
  const want = root.matrixWorld.clone().invert().multiply(o.matrixWorld), out = new THREE.Matrix4(), got = relMatrix(o, root, out)!;
  assert.equal(got, out, '给了 out 就写进 out');
  want.elements.forEach((w, i) => near(got.elements[i], w, 1e-6, '第 ' + i + ' 个数'));
  const stray = new THREE.Object3D(); assert.equal(relMatrix(stray, root), null);
  const sibling = new THREE.Object3D(); world.add(sibling); assert.equal(relMatrix(sibling, root), null);
});

test('bakeKey：发光色一样、强度不一样的分开；同一个 k 的亮窗强度一样就同桶；带贴图又开顶点色的、MeshPhysicalMaterial 不烤', () => {
  const m = new THREE.Mesh(new THREE.BoxGeometry());
  const lit = (i: number) => { const x = lam('#2f3b52', { emissive: new THREE.Color('#ffe7a6'), emissiveIntensity: i }); x.userData.night = 'lit'; x.userData.k = 0.9; return x; };
  assert.notEqual(bakeKey(m, lit(0.5)), bakeKey(m, lit(0.9)));
  assert.equal(bakeKey(m, lit(0.9)), bakeKey(m, lit(0.9)));
  /* 发光色是黑的：强度不影响颜色，不进键 */
  assert.equal(bakeKey(m, lam('#123456', { emissiveIntensity: 3 })), bakeKey(m, lam('#654321', { emissiveIntensity: 1 })));
  assert.equal(bakeKey(m, lam('#fff', { map: new THREE.Texture(), vertexColors: true })), null);
  assert.equal(bakeKey(m, new THREE.MeshPhysicalMaterial({ color: '#fff' })), null);
  assert.equal(bakeKey(m, new THREE.MeshStandardMaterial({ color: '#fff', roughnessMap: new THREE.Texture() })), null);
  assert.equal(bakeKey(m, lam('#fff', { opacity: 0.99 })), null);
  assert.equal(bakeKey(m, lam('#fff', { alphaTest: 0.5 })), null);
  assert.equal(bakeKey(m, new THREE.MeshBasicMaterial({ color: '#fff', blending: THREE.AdditiveBlending })), null);
  assert.equal(bakeKey(m, lam('#fff', { depthTest: false })), null);
  assert.notEqual(bakeKey(m, lam('#fff', { side: THREE.DoubleSide })), bakeKey(m, lam('#fff')));
  assert.notEqual(bakeKey(m, new THREE.MeshStandardMaterial({ roughness: 0.9 })), bakeKey(m, new THREE.MeshStandardMaterial({ roughness: 0.5 })));
  const tm = lam('#fff', { map: new THREE.Texture() }); assert.equal(bakeKey(m, tm), 'same|' + tm.uuid + '|false|false');
  const hid = lam('#fff'); hid.visible = false; assert.equal(bakeKey(m, hid), null);
  const lay = new THREE.Mesh(new THREE.BoxGeometry()); lay.layers.set(2); assert.equal(bakeKey(lay, lam('#fff')), null);
});

test('Baked.tsx 在没有浏览器的地方也能 import（不在模块顶上读 location），默认值是个开关', async () => {
  assert.equal(typeof (globalThis as { location?: unknown }).location, 'undefined', '这里本来就没有 location');
  const mod = await import('./Baked');
  assert.equal(typeof mod.default, 'function'); assert.equal(typeof mod.BAKE_DEFAULT, 'boolean');
});
