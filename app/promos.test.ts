// 商业广告：广告位清单、同一个位置几条广告怎么轮、服务器发来的广告怎么检查。运行：npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AD_CATS, AD_SLOTS, STREET_SLOTS, pickPromo, slotOf } from '../server/adslots.mjs';
import { ABROAD, DISTRICTS, STREET_IDS } from './data';
import { LAYOUTS, acUnits, decoSeed, seeded } from './layouts';
import { BANNER_SIDE, bannerSpot } from './promoSpot';
import { cleanContact, cleanPromos } from './promoClean';

test('广告位：编号不重复，每个都有名字、分组和参考价；除了水牛城每个片区都有一个街口横幅', () => {
  const ids = new Set<string>();
  for (const s of AD_SLOTS as { id: string; group: string; name: string; rate: number }[]) {
    assert.ok(!ids.has(s.id), '重复的广告位 ' + s.id); ids.add(s.id);
    assert.ok(s.name && ['City map', 'Street', 'Phone', 'Map billboards', 'Street boards', 'Bus shelters', 'Scene billboards'].includes(s.group) && s.rate > 0, s.id + ' 不完整'); assert.equal(slotOf(s.id), s);
  }
  for (const d of STREET_IDS) { if ((ABROAD as string[]).includes(d)) { assert.equal(slotOf('street.' + d), null, '水牛城那条街不挂横幅'); continue; } assert.ok(slotOf('street.' + d), d + ' 没有街口横幅广告位'); }
  for (const d of Object.keys(DISTRICTS)) if (!(STREET_IDS as string[]).includes(d)) assert.equal(slotOf('street.' + d), null, d + ' 是地标场景，不卖街口横幅');
  for (const [id] of STREET_SLOTS as [string, string][]) assert.ok(DISTRICTS[id as keyof typeof DISTRICTS], '广告位里的片区 ' + id + ' 不存在');
  assert.equal(slotOf('nope'), null); assert.equal(slotOf('__proto__'), null); assert.ok((AD_CATS as string[]).length >= 8 && !(AD_CATS as string[]).some((c) => /医|药|保健|金融|烟|酒/.test(c)), '类别里不放要专门审批的行业');
});

test('街口横幅：每条卖得出去的街都找得到位置，在出生点前面十来步，不碰雨棚、店招、树、路灯和空调外机', () => {
  for (const [d] of STREET_SLOTS as [string, string][]) {
    const L = LAYOUTS[d as keyof typeof LAYOUTS](); const s = bannerSpot(L, d);
    assert.ok(s, d + ' 找不到挂横幅的位置（这个广告位是要卖钱的）'); if (!s) continue;
    assert.ok(s.x >= L.start[0] + 8 && s.x <= L.start[0] + 18 && s.x < L.bounds[1] - 5, d + ' 的横幅离出生点太远');
    assert.ok(s.w >= 5.5 && s.h >= 1.3 && s.h <= 1.7, d + ' 的牌面太小，放不下字');
    assert.ok(s.y - s.h / 2 - 0.07 > 3.6, d + ' 的横幅太低，会碰到雨棚（最高 3.34 米）'); assert.ok(s.y + s.h / 2 + 0.07 < 6.2, d + ' 的横幅太高，会碰到头顶的电线和灯笼');
    assert.ok(Math.abs(L.half - s.w / 2 - BANNER_SIDE) < 1e-9, d + ' 的牌面两头没有离开墙');
    for (const [tx, tz, sc] of L.trees) if (Math.abs(tz) - 2.2 * sc < L.half) assert.ok(Math.abs(s.x - tx) >= 2.2 * sc + 0.4, d + ' 的横幅碰到了行道树');
    for (const [lx, lz] of L.lamps) if (Math.abs(lz) < L.half + 0.5) assert.ok(Math.abs(s.x - lx) >= 0.8, d + ' 的横幅碰到了路灯');
    const ac = acUnits(L, seeded(decoSeed(d))).filter((a) => a.s[0] === 0.9);
    s.ends.forEach((e, i) => {
      const side = i ? 1 : -1; assert.equal(Math.sign(e.z), side, d + ' 的两个固定点应该一北一南');
      const wall = L.blds.find((b) => b.face === -side && Math.abs(b.z + b.face * (b.d / 2) - side * L.half) < 0.3 && s.x >= b.x - b.w / 2 + 0.7 && s.x <= b.x + b.w / 2 - 0.7);
      if (e.kind === 'post') { assert.ok(!wall && e.from === 0 && Math.abs(e.z) < L.half, d + ' 没有楼的一侧才立杆子，杆子立在街沿以内'); return; }
      assert.ok(wall, d + ' 的钢索要固定在楼上，这个位置得真的有一栋楼'); if (!wall) return;
      if (e.kind === 'wall') assert.ok(wall.h >= e.y + 0.4 && Math.abs(e.z) === L.half, d + ' 的墙不够高，固定点悬空了');
      else { assert.ok(e.from === wall.h && e.y >= wall.h + 1.3 && Math.abs(e.z) > L.half, d + ' 的桅杆要立在楼顶上'); const yb = s.y - s.h / 2, t = BANNER_SIDE / (BANNER_SIDE + 0.3); assert.ok(yb + t * (e.y - yb) > wall.h + 0.15, d + ' 下面那根钢索会蹭到屋檐'); }
      for (const a of ac) if (Math.abs(a.p[2] - side * (L.half - 0.3)) < 0.05 && a.p[1] < e.y + 0.6) assert.ok(Math.abs(a.p[0] - s.x) >= 0.75, d + ' 的钢索碰到了空调外机');
    });
  }
});

test('空调外机的位置每次算出来都一样（街上画的和横幅让开的是同一份）', () => {
  const L = LAYOUTS.village(); const a = acUnits(L, seeded(decoSeed('village'))), b = acUnits(L, seeded(decoSeed('village')));
  assert.deepEqual(a, b); assert.equal(a.length, L.blds.filter((x) => x.tex === 'tan').length * 11); assert.ok(a.every((u) => u.p[1] >= 4.6));
});

test('同一个广告位有几条广告：每 20 秒轮一条，所有人同一时刻看到的是同一条；没有就是空', () => {
  const list = [{ id: 'a', slots: ['feed', 'map.civic'] }, { id: 'b', slots: ['feed'] }, { id: 'c', slots: ['map.bay'] }];
  assert.equal(pickPromo(list, 'street.village', 0), null); assert.equal(pickPromo([], 'feed', 0), null); assert.equal(pickPromo(null as never, 'feed', 0), null);
  assert.equal(pickPromo(list, 'map.bay', 123456)?.id, 'c'); assert.equal(pickPromo(list, 'map.civic', 999999)?.id, 'a');
  assert.equal(pickPromo(list, 'feed', 0)?.id, 'a'); assert.equal(pickPromo(list, 'feed', 19999)?.id, 'a'); assert.equal(pickPromo(list, 'feed', 20000)?.id, 'b'); assert.equal(pickPromo(list, 'feed', 40000)?.id, 'a');
  const seen = new Set<string>(); for (let t = 0; t < 200000; t += 5000) seen.add(pickPromo(list, 'feed', t)!.id); assert.deepEqual([...seen].sort(), ['a', 'b']);
});

test('服务器发来的广告先检查再用：坏的整条丢掉，颜色只认 #rrggbb，网址只认 https，字数截到规定长度', () => {
  const good = { id: 'x1', adv: '阿明奶茶', title: '第二杯半价', sub: '老街区巷口', detail: '凭截图到店', url: 'https://example.com/a?b=1', bg: '#E60012', fg: '#ffffff', slots: ['feed', 5, '', 'map.civic'], price: 800, contact: '不该出现' };
  const out = cleanPromos([good, null, 'x', { id: 5, title: 't' }, { id: 'y', title: '  ' }, { id: 'z'.repeat(41), title: 't' },
    { id: 'c1', title: 't', bg: 'red', fg: 'javascript:alert(1)', url: 'javascript:alert(1)', slots: 'feed' }, { id: 'c2', title: '字'.repeat(30), adv: '名'.repeat(30), sub: '副'.repeat(40), detail: '详'.repeat(400), url: 'http://example.com', bg: '#12345', fg: '#1234567' },
    { id: 'c3', title: 't', url: 'https://exa mple.com' }, { id: 'c4', title: 't', url: 'https://a.com/"onmouseover="x' }]);
  assert.deepEqual(out.map((p) => p.id), ['x1', 'c1', 'c2', 'c3', 'c4']);
  assert.deepEqual(out[0], { id: 'x1', adv: '阿明奶茶', title: '第二杯半价', sub: '老街区巷口', detail: '凭截图到店', url: 'https://example.com/a?b=1', bg: '#E60012', fg: '#ffffff', slots: ['feed', 'map.civic'] });
  assert.ok(!('price' in out[0]) && !('contact' in out[0]), '多出来的字段不带进来');
  assert.deepEqual([out[1].bg, out[1].fg, out[1].url, out[1].slots], ['#1f2a44', '#ffffff', '', []]);
  assert.deepEqual([[...out[2].title].length, [...out[2].adv].length, [...out[2].sub].length, [...out[2].detail].length, out[2].url, out[2].bg, out[2].fg], [14, 20, 24, 300, '', '#1f2a44', '#ffffff']);
  assert.equal(out[3].url, ''); assert.equal(out[4].url, '');
  assert.deepEqual(cleanPromos('nope'), []); assert.deepEqual(cleanPromos(undefined), []); assert.equal(cleanPromos(Array.from({ length: 500 }, (_, i) => ({ id: 'p' + i, title: 't' }))).length, 200);
  assert.equal(cleanContact(5), ''); assert.equal(cleanContact('联'.repeat(60)).length, 40);
});
