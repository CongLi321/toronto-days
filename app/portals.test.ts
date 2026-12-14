// 大地图的隧道口：车只在两个洞口之间看得见，进洞以后藏得住，洞口和山不伸到路上、不出海。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AVE_Z, COAST, RAIL_Z, RING_Z, ROADS_X } from './geo';
import { CAR_GAP, FOOT, HALF_LEN, HILL, MOUNTAINS, PORTALS, ROOF, RUNS, SIGNS, TRAIN_CARS, WALL, boxFull, inPortal, insideXZ, moundDepth, mouthXZ, portalKeepOut, portalPieces, portalSigns, runOf, runPos, trainPos } from './portals';

/** 每条跑道上跑的是哪些车、各在离路中线多远的车道上（和 CityExtras.tsx 里排的一样） */
const ON: Record<string, { kind: keyof typeof HALF_LEN; lanes: number[]; wide: number; tall: number }[]> = {
  ave: [{ kind: 'car', lanes: [4.6, -4.6], wide: 2.3, tall: 4.8 }, { kind: 'bus', lanes: [9.7, -9.7], wide: 2.6, tall: 7.3 }, { kind: 'scooter', lanes: [10.5, -10.5], wide: 0.8, tall: 4.2 }],
  ring: [{ kind: 'car', lanes: [1.5, -1.5, 3.7, -3.7, 6.6, -6.6, 8.6, -8.6], wide: 1, tall: 2.9 }], /* 2026-11-27: the 401's traffic is the instanced cars and trucks of MapHighways.tsx (highways.ts LANES_401; a truck is 3 wide and stands 4.2 above the ground on the finished map, i.e. 1 and 2.8 here). highways.test.ts checks the same against the real numbers */
  rail: [{ kind: 'train', lanes: [0], wide: 2.4, tall: 5.5 }],
};
const onRun = (id: string) => ON[id] || [{ kind: 'car' as const, lanes: [4.6, -4.6], wide: 2.3, tall: 4.8 }, { kind: 'scooter' as const, lanes: [-4.6], wide: 0.8, tall: 4.2 }];

test('跑道：两条横向大道、一条高架、五条竖向路，各有两个洞口；洞口开在路上', () => {
  assert.deepEqual(RUNS.map((r) => r.id), ['ave', 'ring', 'rail', 'v0', 'v1', 'v2', 'v3', 'v4']);
  assert.equal(PORTALS.length, RUNS.length * 2);
  assert.equal(runOf('ave').lane, AVE_Z); assert.equal(runOf('ring').lane, RING_Z); assert.equal(runOf('rail').lane, RAIL_Z);
  ROADS_X.forEach((rx, i) => { const r = runOf('v' + i); assert.equal(r.lane, rx); assert.equal(r.axis, 'z'); assert.ok(r.a >= -190 && r.b + r.len[1] <= 196.01, '竖向路从 -190 到 196，洞口和筒都要在这一段里'); });
  for (const r of RUNS) { assert.ok(r.b - r.a > 300, r.id + ' 两个洞口之间要有足够长的一段看得见的路'); assert.ok(r.w > 0 && r.h > 0 && r.pad > 0); }
  assert.throws(() => runOf('None'));
  for (const p of PORTALS) { const [x, z] = mouthXZ(p), [ix, iz] = insideXZ(p, 5); assert.ok(Math.hypot(ix - x, iz - z) === 5); assert.equal(p.into, p.end ? 1 : -1); }
});

test('洞口装得下车：每条车道都在洞口的宽度里，车比洞口矮；筒比最长的车长', () => {
  for (const r of RUNS) for (const v of onRun(r.id)) {
    for (const lane of v.lanes) assert.ok(Math.abs(lane) + v.wide <= r.w / 2, `${r.id} 的 ${v.kind} 车道 ${lane} 超出洞口`);
    assert.ok(v.tall <= r.h - 0.3, `${r.id} 的 ${v.kind} 比洞口高`);
    for (const end of [0, 1] as const) {
      const style = r.style[end], room = style === 'box' ? boxFull(r.len[end]) : r.len[end];
      assert.ok(2 * HALF_LEN[v.kind] + 0.5 <= room, `${r.id} ${end ? '东/南' : '西/北'}头的筒（整高的一段 ${room}）装不下 ${v.kind}`);
      if (v.kind !== 'train') assert.ok(r.pad + HALF_LEN[v.kind] <= r.len[end], `${r.id}:${v.kind} 藏起来以后会跑到筒外面`);
    }
  }
});

test('车：只在两个洞口之间看得见；看不见的时候整辆都在洞口里面；挪到另一头的那一下也是看不见的', () => {
  for (const r of RUNS.filter((x) => x.id !== 'rail')) for (const v of onRun(r.id)) for (const dir of [1, -1] as const) {
    const half = HALF_LEN[v.kind], speed = 17, L = r.b - r.a + 2 * r.pad; let prev: number | null = null, shown = 0, hidden = 0;
    for (let t = 0; t < (2.2 * L) / speed; t += 0.05) {
      const { p, show } = runPos(r, dir, 37, speed, t, half);
      assert.ok(p >= r.a - r.pad - 1e-6 && p <= r.b + r.pad + 1e-6);
      if (show) { shown++; assert.ok(p + half > r.a && p - half < r.b); } else { hidden++; assert.ok(p + half <= r.a || p - half >= r.b, '不画的时候不能还有一截露在外面'); }
      if (prev !== null) { const d = (p - prev) * dir; if (Math.abs(d - speed * 0.05) > 1e-6) { assert.ok(Math.abs(Math.abs(p - prev) - (L - speed * 0.05)) < 1e-6, '不连续的地方只能是挪回另一头'); assert.ok(!show && !runPos(r, dir, 37, speed, t - 0.05, half).show, '挪的那一下前后都得是看不见的'); } }
      prev = p;
    }
    assert.ok(shown > hidden * 5, '绝大部分时间在路上');
    assert.ok(hidden > 0, '总有进洞的时候');
  }
  /* 时间往回走、出发点是负的，也不出格 */
  const r = runOf('ring'); for (const t of [-1000, -1, 0, 1e6]) { const { p } = runPos(r, 1, -500, 19, t, 5.2); assert.ok(p >= r.a - r.pad && p <= r.b + r.pad); }
});

test('同一条车道上速度一样的车，隔多远出发就一直隔多远（不会越跑越近）', () => {
  const r = runOf('ave'), L = r.b - r.a + 2 * r.pad;
  for (const t of [0, 13.7, 250, 9999]) {
    const a = runPos(r, 1, 0, 24, t, 5.2).p, b = runPos(r, 1, 197, 24, t, 5.2).p, gap = (((b - a) % L) + L) % L;
    assert.ok(Math.abs(gap - 197) < 1e-6);
  }
  /* 公交和它旁边的电鸡是同一个速度、同一个圈长：出发时不重叠，就一直不重叠 */
  const offs = { bus: [0, 600], scooter: [130, 205, 420, 520, 800, 980] };
  for (const b of offs.bus) for (const s of offs.scooter) { const d = Math.min((((s - b) % L) + L) % L, (((b - s) % L) + L) % L); assert.ok(d > HALF_LEN.bus + HALF_LEN.scooter + 5, `公交 ${b} 和电鸡 ${s} 挨得太近`); }
});

test('地铁：一节一节地进洞、出洞；每一节只在两个洞口之间看得见；整列挪回去的时候一节都看不见', () => {
  const r = runOf('rail'), speed = 46, span = (TRAIN_CARS - 1) * CAR_GAP, L = r.b - r.a + span + 2 * r.pad; let prev: number | null = null, all = 0, some = 0, none = 0;
  for (let t = 0; t < (2.1 * L) / speed; t += 0.02) {
    const { x, show } = trainPos(r, speed, t); assert.equal(show.length, TRAIN_CARS);
    show.forEach((s, i) => { const c = x + i * CAR_GAP; if (s) assert.ok(c + HALF_LEN.train > r.a && c - HALF_LEN.train < r.b); else assert.ok(c + HALF_LEN.train <= r.a || c - HALF_LEN.train >= r.b); });
    const n = show.filter(Boolean).length; if (n === TRAIN_CARS) all++; else if (n) some++; else none++;
    if (prev !== null && Math.abs(x - prev - speed * 0.02) > 1e-6) assert.equal(n, 0, '挪回去的时候不能有车厢露着');
    prev = x;
  }
  assert.ok(all > some && some > 0 && none > 0, '大部分时间整列都在外面，也有只露几节、一节不露的时候');
  /* 一节车厢露着一半的时候，另一半在筒里：筒要比一节车厢长 */
  for (const end of [0, 1] as const) assert.ok(r.len[end] >= 2 * HALF_LEN.train + 2);
});

test('零件：每个洞口一截筒、一道檐、一块黑、一条灯；筒在洞口那个面的里面，黑的那块贴在面上', () => {
  const P = portalPieces();
  assert.equal(P.dark.length, PORTALS.length); assert.equal(P.light.length, PORTALS.length);
  assert.equal(P.mound.length, PORTALS.filter((p) => p.mound).length + MOUNTAINS.length);
  assert.ok(P.concrete.length >= PORTALS.length * 2); assert.ok(P.grass.length >= PORTALS.filter((p) => p.style === 'box').length);
  for (const list of Object.values(P)) for (const it of list) { for (const v of [...it.p, ...it.s]) assert.ok(Number.isFinite(v)); for (const s of it.s) assert.ok(s > 0, '大小都要是正的'); }
  PORTALS.forEach((p, i) => {
    const dark = P.dark[i], [mx, mz] = mouthXZ(p), along = p.run.axis === 'x' ? 0 : 2, across = p.run.axis === 'x' ? 2 : 0;
    assert.ok(Math.abs(dark.p[along] - (along === 0 ? mx : mz)) < 0.1 && Math.abs(dark.p[across] - (across === 0 ? mx : mz)) < 1e-9, p.id + ' 的黑要贴在洞口那个面上');
    assert.ok(Math.abs(dark.s[across] - p.run.w) < 1e-9 && dark.s[1] <= p.run.h && dark.s[along] <= 0.2);
    assert.ok(dark.p[1] - dark.s[1] / 2 >= p.run.base - 1e-9 && dark.p[1] + dark.s[1] / 2 <= p.run.base + p.run.h + 1e-9);
  });
  /* 所有混凝土零件都在洞口那个面的里面（檐往外探不到 1） */
  for (const p of PORTALS) {
    const mine = P.concrete.filter((it) => (p.run.axis === 'x' ? Math.abs(it.p[2] - p.run.lane) < 1e-6 && Math.abs(it.p[0] - p.at) < p.len + 2 : Math.abs(it.p[0] - p.run.lane) < 1e-6 && Math.abs(it.p[2] - p.at) < p.len + 2) && Math.abs(it.p[1] - (p.run.base + p.run.h / 2)) < p.run.h);
    assert.ok(mine.length >= 2, p.id);
    for (const it of mine) { const c = p.run.axis === 'x' ? it.p[0] : it.p[2], s = p.run.axis === 'x' ? it.s[0] : it.s[2], front = (c - p.at) * p.into - s / 2; assert.ok(front >= -0.71, `${p.id} 的混凝土伸到路上了：${front}`); }
  }
  assert.ok(WALL > 0 && ROOF > 0 && FOOT > 0);
});

test('土包和山：不往洞口外面的路上伸；盖得住筒的后半截；不出海', () => {
  for (const p of PORTALS.filter((x) => x.mound)) {
    const m = p.mound!, d = moundDepth(m); assert.ok(d - m[0] > 0, p.id + ' 的土包伸到洞口外面了');
    /* 筒的最里头那两个上角要埋在土里（横向离路中线 W/2，往里 len） */
    const W = p.run.w / 2 + WALL, top = p.run.base + p.run.h + ROOF, u = (p.len - d) / m[0], v = W / m[1];
    assert.ok(u * u + v * v < 1 && m[2] * Math.sqrt(1 - u * u - v * v) > top - 1.5, p.id + ' 的土包盖不住筒尾');
  }
  assert.deepEqual(HILL, [16, 22, 13]);
  /* 山：在每个开在山上的洞口那里，山的前沿都在洞口那个面的里面（沿路方向），筒尾埋在山里 */
  for (const p of PORTALS.filter((x) => x.style === 'mountain')) {
    const [px, pz] = mouthXZ(p), m = MOUNTAINS.find((q) => Math.abs(q.x - px) < q.ax + 40 && Math.abs(q.z - pz) < q.az); assert.ok(m, p.id + ' 找不到它的山');
    const half = p.run.w / 2 + WALL;
    for (const dz of [-half, 0, half]) { const v = (pz + dz - m!.z) / m!.az; if (Math.abs(v) >= 1) continue; const reach = m!.ax * Math.sqrt(1 - v * v), front = p.into > 0 ? m!.x - reach : m!.x + reach; assert.ok((front - px) * p.into >= -0.01, `${p.id}：山伸到洞口外面的路上了`); }
    const [tx, tz] = insideXZ(p, p.len), u = (tx - m!.x) / m!.ax, v = (tz - m!.z) / m!.az; assert.ok(u * u + v * v < 1, p.id + ' 的筒尾露在山外面');
    assert.ok(m!.h * Math.sqrt(1 - u * u - v * v) > p.run.base + p.run.h + ROOF, p.id + ' 的筒尾比山高');
  }
  /* 都在陆地上：湖岸线那一圈点围出来的范围以内，而且南边不过 196（湖边） */
  const inLand = (x: number, z: number) => { let c = false; for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) { const [xi, zi] = COAST[i], [xj, zj] = COAST[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  for (const r of portalKeepOut(0)) { assert.ok(r[3] <= 196.5, '占的地伸进海里了'); for (const [x, z] of [[r[0], r[1]], [r[2], r[1]], [r[0], Math.min(r[3], 195)], [r[2], Math.min(r[3], 195)]]) assert.ok(inLand(x, z), `(${x}, ${z}) 不在陆地上`); }
});

test('占地：每个洞口、每个土包、每座山都在留空的范围里；除了本来就挨着的，互相不重叠', () => {
  const keep = portalKeepOut(0), P = portalPieces();
  for (const list of [P.concrete, P.mound]) for (const it of list) { const x0 = it.p[0] - it.s[0] / (list === P.mound ? 1 : 2), x1 = it.p[0] + it.s[0] / (list === P.mound ? 1 : 2), z0 = it.p[2] - it.s[2] / (list === P.mound ? 1 : 2), z1 = it.p[2] + it.s[2] / (list === P.mound ? 1 : 2);
    assert.ok(keep.some((r) => x0 >= r[0] - 2.01 && x1 <= r[2] + 2.01 && z0 >= r[1] - 2.01 && z1 <= r[3] + 2.01), `(${it.p[0]}, ${it.p[2]}) 这一块不在留空的范围里`); }
  assert.equal(keep.length, PORTALS.length + MOUNTAINS.length);
  assert.ok(inPortal(runOf('ave').a - 10, AVE_Z) && inPortal(MOUNTAINS[0].x, MOUNTAINS[0].z) && !inPortal(0, AVE_Z) && !inPortal(0, 0));
  /* 开在山上的洞口和它的山、东头布鲁尔街的土包和旁边高架的山，是有意挨着的；其余的洞口之间要分开 */
  const lone = PORTALS.map((p, i) => ({ p, r: keep[i] })).filter((x) => x.p.style !== 'mountain' && x.p.id !== 'ave:b');
  for (let i = 0; i < lone.length; i++) for (let j = i + 1; j < lone.length; j++) { const a = lone[i].r, b = lone[j].r; assert.ok(!(a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]), `${lone[i].p.id} 和 ${lone[j].p.id} 的地重叠了`); }
});

test('牌子：布鲁尔街两头各一块，立在洞口上面、朝着路', () => {
  const s = portalSigns(), ave = runOf('ave'); assert.equal(s.length, 2); assert.deepEqual(s.map((x) => x.text), SIGNS);
  assert.ok(s[0].p[0] > ave.a && s[0].p[0] < ave.a + 2 && s[1].p[0] < ave.b && s[1].p[0] > ave.b - 2, '牌子要在洞口那个面的外面一点点');
  for (const x of s) { assert.equal(x.p[2], AVE_Z); assert.ok(x.p[1] > ave.base + ave.h + ROOF); }
  assert.ok(s[0].rotY > 0 && s[1].rotY < 0);
});
