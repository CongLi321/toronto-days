// 街景两头的门洞：开在堵着街尽头的那栋楼上，车道都在门洞里，车整辆进去了才不画。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAYOUTS, endBanner, type Layout } from './layouts';
import { STREET_IDS } from './data';
import { trafficOf } from './residentLanes';
import { STREET_HALF, endWalls, mouthOf, shownAt } from './streetEnds';

const all = Object.entries(LAYOUTS).map(([id, mk]) => [id, (mk as () => Layout)()] as const);

test('有车的街：门洞开在人走不到的地方，车道都在门洞里，门洞比那栋楼窄、比车高', () => {
  let streets = 0, mouths = 0;
  for (const [id, L] of all) {
    const m = mouthOf(L), lanes = trafficOf(L), walls = endWalls(L);
    if (!lanes.length) { assert.equal(m, null, id + ' 没有车就不该有门洞'); continue; }
    streets++; assert.ok(m, id);
    for (const [z, hw] of lanes) assert.ok(Math.abs(z) + hw <= m!.w / 2 - 0.5, `${id} 的车道 ${z} 贴着门洞的边了`);
    assert.ok(m!.h >= 3 && m!.h <= 6);
    walls.forEach((x, i) => {
      if (x === null) return; mouths++;
      assert.ok(i ? x >= L.bounds[1] : x <= L.bounds[0], `${id}：门洞要在人走得到的范围外面`);
      assert.ok(Math.abs(x - (i ? L.bounds[1] : L.bounds[0])) < 12, `${id}：堵头的楼离街太远，不像是这条街的尽头`);
      const cap = L.blds.find((b) => b.face === 0 && Math.abs(b.z) < b.d / 2 && Math.abs(b.x - (i ? 1 : -1) * (b.w / 2) - x) < 1e-6);
      assert.ok(cap && cap.d >= m!.w + 2 && cap.h > m!.h + 2 && cap.w >= 4, `${id}：门洞比楼还宽、还高，或者楼太薄藏不住车`);
      /* 车开到街外面 20（巴士 35）才掉头：这段路都得在楼里面或者楼后面，不能从楼前面绕 */
      assert.ok(cap!.w + Math.abs(x - (i ? L.bounds[1] : L.bounds[0])) >= 4);
    });
  }
  assert.ok(streets >= 15 && mouths >= 18, `有车的街 ${streets} 条，门洞 ${mouths} 个`);
});

test('主要的几条街两头都有门洞；湖边、公园那几条敞着的街没有', () => {
  const walls = (id: string) => endWalls((LAYOUTS as Record<string, () => Layout>)[id]());
  for (const id of ['village', 'hqb', 'tech', 'cbd', 'longhua', 'shuibei', 'hk']) { const w = walls(id); assert.ok(w[0] !== null && w[1] !== null, id); assert.ok(w[0]! < 0 && w[1]! > 0); }
  for (const id of ['bay', 'oct', 'airport', 'yantian']) assert.deepEqual(walls(id), [null, null], id);
});

test('车：整辆进了门洞才不画，露着一点都要画；敞着的那一头一直画', () => {
  const w: [number, number] = [-75, 75];
  for (const half of Object.values(STREET_HALF)) {
    assert.equal(shownAt(w, 0, half), true);
    assert.equal(shownAt(w, 75 + half - 0.01, half), true); assert.equal(shownAt(w, 75 + half + 0.01, half), false);
    assert.equal(shownAt(w, -75 - half + 0.01, half), true); assert.equal(shownAt(w, -75 - half - 0.01, half), false);
  }
  assert.equal(shownAt([null, 75], -500, 1.2), true); assert.equal(shownAt([-75, null], 500, 1.2), true); assert.equal(shownAt([null, null], 1e6, 1.2), true);
  assert.ok(STREET_HALF.bus > STREET_HALF.scooter);
});

test('the street-name banner hangs on the wall of the block that closes the east end; streets that end in open view have none (it used to float in mid-air)', () => {
  const of = (id: string) => endBanner((LAYOUTS as Record<string, () => Layout>)[id]());
  /* open-ended: the lakefront streets, the beach, the castle hill, the airport road, the heritage village, the park road, the pedestrian lanes of the Distillery */
  for (const id of ['bay', 'meisha', 'oct', 'airport', 'dapeng', 'dafen', 'nantou', 'yantian', 'zhongying']) assert.equal(of(id), null, id);
  /* Buffalo has an end block, but it is a 7.5 m strip-mall box whose wall already carries the green I-190 signs: too low for the banner as well */
  assert.equal(of('hk'), null); assert.ok(endWalls((LAYOUTS as Record<string, () => Layout>).hk())[1] !== null);
  let hung = 0;
  for (const id of STREET_IDS) {
    const L = (LAYOUTS as Record<string, () => Layout>)[id](), at = endBanner(L), east = endWalls(L)[1];
    if (!at) continue; hung++;
    assert.ok(east !== null, id + ': a banner needs an end wall'); assert.ok(Math.abs(at.x - (east! - 0.15)) < 1e-6, id + ': it hangs just in front of that wall');
    const cap = L.blds.find((b) => b.face === 0 && Math.abs(b.z) < b.d / 2 && Math.abs(b.x - b.w / 2 - east!) < 1e-6)!;
    /* the banner is 3.4 tall and as wide as the street plus 6: all of it on the wall, above the gateway the traffic drives through */
    assert.ok(at.y + 1.7 <= cap.h + 1e-6 && at.y - 1.7 >= (mouthOf(L)?.h ?? 0), `${id}: banner at ${at.y} on a ${cap.h} m wall`);
    assert.ok(cap.d >= L.half * 2 + 6, id + ': the wall is wider than the banner'); assert.ok(at.x > L.bounds[1], id + ': past where you can walk');
  }
  assert.equal(hung, 9); for (const id of ['village', 'cbd', 'longhua', 'gankeng']) assert.ok(of(id), id);
  /* landmark scenes have no street, so no banner (Street.tsx also skips them) */
  for (const [id, mk] of Object.entries(LAYOUTS)) if (!(STREET_IDS as string[]).includes(id)) assert.equal(endBanner((mk as () => Layout)()), null, id);
});
