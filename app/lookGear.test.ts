// 头上的小件（lookGear.ts、gearMesh.ts）：形象整数变成哪些小块，小块拼成的网格怎么挂、怎么释放。
// 和模型对不对得上（不戳进头里、帽子扣得住头发、每个动作都不穿）在 personModels.test.ts；这里只查不用读模型就能查的规矩。
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { FACE_WEAR, HAIR_STYLES, HEAD_WEAR, EYE_COLORS, packLook } from './lookCode';
import { HEADS, bitBounds, gearBits, hasGear, hatLow, insideBit, type GearBit } from './lookGear';
import { buildGear, gearCacheSize, hangGear } from './gearMesh';
import { lookOf } from './Person';
import { residents } from './residents';

const L = (sex: number, extra: { eye?: number; cut?: number; face?: number; hat?: number } = {}) => packLook({ skin: 2, shirt: 3, pants: 1, hair: 0, sex, ...extra });
const kinds = (bits: GearBit[]) => bits.map((b) => b.kind);
/* 所有组合：两种性别 × 7 种发型 × 5 种脸上 × 5 种帽子 */
const ALL: { sex: number; cut: number; face: number; hat: number }[] = [];
for (const sex of [0, 1]) for (let cut = 0; cut < HAIR_STYLES.length; cut++) for (let face = 0; face < FACE_WEAR.length; face++) for (let hat = 0; hat < HEAD_WEAR.length; hat++) ALL.push({ sex, cut, face, hat });

test('新的四位全是 0（老存档、没选过的人）：一块都没有，不多画一次', () => {
  for (let n = 0; n < 20000; n++) { assert.deepEqual(gearBits(n), [], String(n)); assert.equal(hasGear(n), false); }
});

test('两千个街坊（lookOf）和三百位居民：一块都没有', () => {
  for (let i = 0; i < 2000; i++) assert.equal(gearBits(lookOf(i)).length, 0, 'lookOf(' + i + ')');
  for (const r of residents()) assert.equal(gearBits(r.look).length, 0, r.id);
});

test('眼睛颜色、寸头只靠上色：不出块', () => {
  for (const sex of [0, 1]) {
    for (let eye = 1; eye < EYE_COLORS.length; eye++) assert.deepEqual(gearBits(L(sex, { eye })), []);
    assert.deepEqual(gearBits(L(sex, { cut: 1 })), []);
    assert.deepEqual(gearBits(L(sex, { cut: 1, eye: 3 })), []);
  }
});

test('每种发型（寸头除外）、脸上、帽子至少一块，块的种类对得上', () => {
  for (const sex of [0, 1]) {
    assert.deepEqual(kinds(gearBits(L(sex, { cut: 2 }))), ['tie', 'tail']);
    assert.deepEqual(kinds(gearBits(L(sex, { cut: 3 }))), ['bun']);
    assert.deepEqual(kinds(gearBits(L(sex, { cut: 4 }))), ['bangs']);
    assert.deepEqual(kinds(gearBits(L(sex, { cut: 5 }))), ['puff']);
    assert.deepEqual(kinds(gearBits(L(sex, { cut: 6 }))), ['tail', 'tail']);
    for (let face = 1; face < FACE_WEAR.length; face++) assert.ok(gearBits(L(sex, { face })).length >= 1, FACE_WEAR[face]);
    for (let hat = 1; hat < HEAD_WEAR.length; hat++) assert.ok(gearBits(L(sex, { hat })).length >= 1, HEAD_WEAR[hat]);
    /* 黑框眼镜：两只镜片各四根框，加鼻梁、两边各一个合页和一根镜腿 */
    const black = kinds(gearBits(L(sex, { face: 1 })));
    assert.equal(black.filter((k) => k === 'rim').length, 8); assert.equal(black.filter((k) => k === 'temple').length, 2); assert.equal(black.filter((k) => k === 'bridge').length, 1);
    assert.deepEqual(kinds(gearBits(L(sex, { face: 4 }))), ['mask']);
    assert.deepEqual(kinds(gearBits(L(sex, { hat: 3 }))), ['cuff', 'crown', 'pom']);
    assert.deepEqual(kinds(gearBits(L(sex, { hat: 4 }))), ['cup', 'cup', 'band', 'post', 'post']);
    for (const x of ALL.filter((a) => a.sex === sex)) assert.equal(hasGear(L(sex, x)), gearBits(L(sex, x)).length > 0);
  }
});

test('戴帽子（包括耳机）时没有丸子头和蓬蓬头的小块：帽子就在那个位置；别的发型照戴', () => {
  for (const sex of [0, 1]) for (let hat = 1; hat < HEAD_WEAR.length; hat++) {
    for (const cut of [3, 5]) { const k = kinds(gearBits(L(sex, { cut, hat }))); assert.ok(!k.includes('bun') && !k.includes('puff'), `${HEAD_WEAR[hat]}+${HAIR_STYLES[cut]}`); }
    for (const cut of [2, 4, 6]) assert.ok(gearBits(L(sex, { cut, hat })).some((b) => b.color === 'hair'), `${HEAD_WEAR[hat]}+${HAIR_STYLES[cut]}`);
  }
});

/* 2026-11-27 在画面上看到：马尾的球和辫子从渔夫帽、毛线帽的帽顶伸出来，双马尾、齐刘海从毛线帽的帽口钻出来，耳机的耳罩和竖杆插在双马尾里 */
test('戴帽子时头发小件都在帽子最低那一圈下面，扎马尾的球不画；戴耳机时双马尾不碰耳罩和竖杆', () => {
  for (const x of ALL.filter((a) => a.hat >= 1 && a.hat <= 3)) {
    const bits = gearBits(L(x.sex, x)), low = hatLow(x.hat, HEADS[x.sex]), tag = `${x.sex} ${HAIR_STYLES[x.cut]}+${HEAD_WEAR[x.hat]}`;
    assert.ok(Number.isFinite(low), tag);
    for (const b of bits.filter((b) => b.color === 'hair')) assert.ok(bitBounds(b).hi[1] <= low + 1e-9, `${tag} ${b.kind} 顶 ${bitBounds(b).hi[1].toFixed(3)} 高过帽子最低处 ${low.toFixed(3)}`);
    assert.ok(!kinds(bits).includes('tie'), tag);
  }
  for (const sex of [0, 1]) {
    assert.equal(hatLow(0, HEADS[sex]), Infinity); assert.equal(hatLow(4, HEADS[sex]), Infinity);
    const bits = gearBits(L(sex, { cut: 6, hat: 4 })), hard = bits.filter((b) => b.kind === 'cup' || b.kind === 'post');
    for (const t of bits.filter((b) => b.kind === 'tail')) for (const c of hard) { const p = bitBounds(t), q = bitBounds(c); assert.ok([0, 1, 2].some((k) => p.hi[k] <= q.lo[k] || q.hi[k] <= p.lo[k]), `${sex} 双马尾碰到了${c.kind}`); }
    /* 戴耳机时马尾照原样扎球：头梁在头顶正中，碰不到后脑勺 */
    assert.deepEqual(kinds(gearBits(L(sex, { cut: 2, hat: 4 }))).slice(0, 2), ['tie', 'tail']);
  }
});

test('所有小块都在头附近：|x| ≤ 0.2，−0.1 ≤ y ≤ 0.4，|z| ≤ 0.25（每种组合）', () => {
  for (const a of ALL) for (const b of gearBits(L(a.sex, a))) {
    const { lo, hi } = bitBounds(b), tag = JSON.stringify(a) + b.kind;
    assert.ok(lo[0] >= -0.2 && hi[0] <= 0.2 && lo[1] >= -0.1 && hi[1] <= 0.4 && lo[2] >= -0.25 && hi[2] <= 0.25, tag + ' ' + JSON.stringify({ lo, hi }));
    assert.ok(b.size.every((s) => s > 0), tag + ' 大小要是正数');
  }
});

test('眼镜在眼睛最前面的前方，男女都是；口罩在眼睛下面', () => {
  for (const sex of [0, 1]) {
    const h = HEADS[sex];
    for (const face of [1, 2, 3]) for (const b of gearBits(L(sex, { face })).filter((x) => x.kind === 'rim' || x.kind === 'lens' || x.kind === 'bridge')) assert.ok(bitBounds(b).lo[2] > h.eyeFront, `${sex} ${FACE_WEAR[face]} ${b.kind} ${bitBounds(b).lo[2]} 不在眼睛 ${h.eyeFront} 前面`);
    /* 镜腿在头两边，往后伸过耳朵 */
    for (const t of gearBits(L(sex, { face: 1 })).filter((x) => x.kind === 'temple')) { const { lo } = bitBounds(t); assert.ok(Math.abs(t.at[0]) - 0.003 > h.halfW && lo[2] < 0, '镜腿'); }
    const mask = bitBounds(gearBits(L(sex, { face: 4 }))[0]); assert.ok(mask.hi[1] < h.eyeLow, '口罩挡住眼睛了'); assert.ok(mask.hi[2] > h.nose, '口罩没盖住鼻尖');
  }
});

test('帽子最低处高过眼睛，也高过眉毛；耳机的耳罩在头两边、不挡脸', () => {
  for (const sex of [0, 1]) {
    const h = HEADS[sex];
    for (const hat of [1, 2, 3]) { const low = Math.min(...gearBits(L(sex, { hat })).map((b) => bitBounds(b).lo[1])); assert.ok(low > h.eyeTop && low > h.brow, `${sex} ${HEAD_WEAR[hat]} 最低 ${low}`); }
    for (const c of gearBits(L(sex, { hat: 4 })).filter((b) => b.kind === 'cup')) assert.ok(Math.min(Math.abs(bitBounds(c).lo[0]), Math.abs(bitBounds(c).hi[0])) > h.halfW, '耳罩戳进头里');
    /* 帽子跟着头发最高处走：女模型的头发矮，帽子跟着低 */
    const crown = (s: number) => gearBits(L(s, { hat: 1 })).find((b) => b.kind === 'crown')!.at[1];
    assert.ok(Math.abs(crown(0) - crown(1) - (HEADS[0].top - HEADS[1].top)) < 1e-9);
  }
});

test('颜色：帽子跟上衣，发型小件跟发色，耳机黑的，眼镜、口罩各有固定的色', () => {
  for (const sex of [0, 1]) {
    for (const hat of [1, 2]) assert.ok(gearBits(L(sex, { hat })).every((b) => b.color === 'shirt'));
    assert.deepEqual(gearBits(L(sex, { hat: 3 })).map((b) => b.color), ['shirt', 'shirt', '#f4f4f1']);
    assert.ok(gearBits(L(sex, { hat: 4 })).every((b) => b.color === '#15171c'));
    for (const cut of [2, 3, 4, 5, 6]) assert.ok(gearBits(L(sex, { cut })).every((b) => b.color === 'hair'));
    assert.ok(gearBits(L(sex, { face: 1 })).every((b) => b.color === '#15171c'));
    assert.ok(gearBits(L(sex, { face: 2 })).every((b) => b.color === '#b08d57'));
    assert.ok(gearBits(L(sex, { face: 3 })).every((b) => b.color === '#111111'));
    assert.deepEqual(gearBits(L(sex, { face: 4 })).map((b) => b.color), ['#e8f1f5']);
  }
});

test('insideBit 和 bitBounds 对得上：中心在里面，外框外面一点就不在了', () => {
  for (const a of ALL.filter((x) => x.hat === x.face && x.cut >= 2)) for (const b of gearBits(L(a.sex, a))) {
    const { lo, hi } = bitBounds(b);
    if (b.shape !== 'ring') assert.ok(insideBit(b, b.at), b.kind + ' 中心不在里面');
    for (const k of [0, 1, 2]) { const out = [...b.at]; out[k] = hi[k] + 0.001; assert.ok(!insideBit(b, out), b.kind + ' 外框外面还算里面'); out[k] = lo[k] - 0.001; assert.ok(!insideBit(b, out)); }
  }
  /* 圆环：圈上的点在里面，圈心是空的 */
  const ring = gearBits(L(0, { face: 2 })).find((b) => b.shape === 'ring')!;
  assert.ok(insideBit(ring, [ring.at[0] + ring.size[0], ring.at[1], ring.at[2]])); assert.ok(!insideBit(ring, ring.at));
});

test('拼网格：一个几何体，顶点色是帽子跟上衣、头发跟发色，大小和小块的外框一致', () => {
  const bits = gearBits(L(1, { cut: 2, face: 2, hat: 1 })), geo = buildGear(bits, { hair: '#3b2a20', shirt: '#1e88e5' });
  const P = geo.getAttribute('position'), C = geo.getAttribute('color');
  assert.ok(P.count > 100 && geo.index && geo.index.count % 3 === 0);
  geo.computeBoundingBox(); const box = geo.boundingBox!;
  const lo = [0, 1, 2].map((k) => Math.min(...bits.map((b) => bitBounds(b).lo[k]))), hi = [0, 1, 2].map((k) => Math.max(...bits.map((b) => bitBounds(b).hi[k])));
  for (const k of [0, 1, 2]) { assert.ok(Math.abs(box.min.getComponent(k) - lo[k]) < 0.004, 'min ' + k); assert.ok(Math.abs(box.max.getComponent(k) - hi[k]) < 0.004, 'max ' + k); }
  const want = new Set([new THREE.Color('#3b2a20'), new THREE.Color('#1e88e5'), new THREE.Color('#b08d57')].map((c) => c.getHexString()));
  const got = new Set<string>(); const c = new THREE.Color(); for (let i = 0; i < C.count; i++) got.add(c.setRGB(C.getX(i), C.getY(i), C.getZ(i)).getHexString());
  assert.deepEqual([...got].sort(), [...want].sort());
  /* 法线都是单位长度（非等比缩放以后重新归一过） */
  const N = geo.getAttribute('normal'); for (let i = 0; i < N.count; i += 7) assert.ok(Math.abs(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) - 1) < 1e-4);
  geo.dispose();
});

/** 搭一棵和模型一样的小树：根节点（Person 的 scale）→ RootNode → HumanArmature（放大 100 倍）→ … → Head */
function fakePerson(scale = 0.4) {
  const root = new THREE.Group(); root.scale.setScalar(scale);
  const node = new THREE.Object3D(), arm = new THREE.Object3D(); arm.scale.setScalar(100);
  const hips = new THREE.Bone(), neck = new THREE.Bone(), head = new THREE.Bone(); hips.name = 'Hips'; neck.name = 'Neck'; head.name = 'Head';
  root.add(node); node.add(arm); arm.add(hips); hips.add(neck); neck.add(head);
  return { root, head };
}

test('挂到 Head 骨头上：缩放是 1/(0.4×100)，人放大小件跟着放大；同样的长相共用一份网格，最后一个人摘下才释放', () => {
  const before = gearCacheSize(), look = L(0, { face: 1, hat: 2 }), colors = { hair: '#0d0b0a', shirt: '#43a047' };
  const a = fakePerson(0.4), b = fakePerson(0.42);
  const offA = hangGear(a.root, look, colors), offB = hangGear(b.root, look, colors);
  const gA = a.head.children.find((o) => o.name === 'lookGear') as THREE.Mesh, gB = b.head.children.find((o) => o.name === 'lookGear') as THREE.Mesh;
  assert.ok(gA && gB, '没挂上'); assert.ok(Math.abs(gA.scale.x - 1 / 40) < 1e-12); assert.equal(gB.scale.x, gA.scale.x);
  assert.equal(gA.geometry, gB.geometry, '同样的长相应该共用一份'); assert.equal(gearCacheSize(), before + 1);
  assert.equal((gA.material as THREE.Material).userData.keep, true, '材质要标 keep，切场景时不被释放'); assert.ok(!gA.geometry.userData.own, '网格不能标 own');
  /* 世界坐标里：0.4 倍的人，帽檐离头的关节就是表里写的米数；0.42 倍的人跟着大 5% */
  a.root.updateMatrixWorld(true); b.root.updateMatrixWorld(true);
  const brim = gearBits(look).find((x) => x.kind === 'brim')!, p = new THREE.Vector3(...brim.at), w = new THREE.Vector3();
  const off = (r: { head: THREE.Bone }, g: THREE.Mesh) => g.localToWorld(p.clone()).sub(r.head.getWorldPosition(w)).length();
  assert.ok(Math.abs(off(a, gA) - p.length()) < 1e-6, String(off(a, gA))); assert.ok(Math.abs(off(b, gB) - p.length() * 1.05) < 1e-6);
  let disposed = 0; gA.geometry.addEventListener('dispose', () => disposed++);
  offA(); assert.equal(disposed, 0, '还有人戴着就释放了'); assert.ok(!a.head.children.includes(gA));
  offA(); assert.equal(disposed, 0, '摘两次不能多减');
  offB(); assert.equal(disposed, 1); assert.equal(gearCacheSize(), before);
  /* 换个颜色就是另一份 */
  const o1 = hangGear(a.root, look, colors), o2 = hangGear(b.root, look, { ...colors, shirt: '#e53935' }); assert.equal(gearCacheSize(), before + 2); o1(); o2(); assert.equal(gearCacheSize(), before);
});

test('没有小件、找不到 Head 骨头：什么都不挂，摘的函数照样能调', () => {
  const a = fakePerson(); const off = hangGear(a.root, L(0), { hair: '#000', shirt: '#fff' }); assert.equal(a.head.children.length, 0); off();
  const bare = new THREE.Group(); const off2 = hangGear(bare, L(0, { hat: 1 }), { hair: '#000', shirt: '#fff' }); assert.equal(bare.children.length, 0); off2();
});
