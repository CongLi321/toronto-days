// 地标场景：大地图上的地名一个不落都能进，每个有自己的属性和能做的事，布景不摆进人走路的地方。运行：npm test
import { test, beforeEach } from 'node:test';
import { GONE } from './mapGone';
import { REMOVED_SPOTS } from './spots';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ABROAD, ACTS, DISTRICTS, NEEDS, NPC_LINES, PLACE_DEFS, SKILLS, STREET_IDS, isStreet } from './data';
import { LAYOUTS } from './layouts';
import { COST_TEXT, SPOTS, SPOT_ACTS, SPOT_BY_PIN, SPOT_IDS, SPOT_LIST, SPOT_OF_PLACE, hoursText, isSpot, spotOpen, spotPlace } from './spots';
import { FEAT_NAMES, PLAZA, boardX, sceneryOf, type Prim } from './spotScenery';
import { areaOf, corpusLines } from './corpus';
import { streetLines } from './talk';
import { createCharacter, doAct, enterPlace, get, go, resetGame, set } from './store';

const realRandom = Math.random;
/** 一个几何体转过角度以后，在三个方向上各占多宽的一半（和画的时候一样按 XYZ 的顺序转） */
function halfBox(p: Prim): [number, number, number] {
  const k = 0.70711; let e: [number, number, number] = p.g === 'box' ? [p.s[0] / 2, p.s[1] / 2, p.s[2] / 2] : p.g === 'pyr' ? [p.s[0] * k, p.s[1] / 2, p.s[2] * k] : p.g === 'sph' ? [p.s[0], p.s[1], p.s[2]] : p.g === 'dome' ? [p.s[0], p.s[1], p.s[2]] : [p.s[0], p.s[1] / 2, p.s[2]];
  if (p.g === 'dome') e = [e[0], e[1], e[2]];
  if (!p.r || p.g === 'sph') return e;
  const [x, y, z] = p.r, a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), E = Math.cos(z), f = Math.sin(z), A = Math.abs;
  return [A(c * E) * e[0] + A(c * f) * e[1] + A(d) * e[2], A(a * f + b * E * d) * e[0] + A(a * E - b * f * d) * e[1] + A(b * c) * e[2], A(b * f - a * E * d) * e[0] + A(b * E + a * f * d) * e[1] + A(a * c) * e[2]];
}
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });
/** 大地图上所有的地名（从 CityMap.tsx 里读出来） */
/* 英文版：地名里有撇号（"Queen's Park"），所以单引号、双引号两种写法都要认，反斜杠转义的撇号也认 */
const PINS = [...readFileSync(new URL('./CityMap.tsx', import.meta.url), 'utf8').matchAll(/\bpin\(\s*-?[\d.]+,\s*-?[\d.]+,\s*(?:'((?:[^'\\]|\\.)+)'|"((?:[^"\\]|\\.)+)")(?:,\s*(true|false))?(?:,\s*(?:'([a-z]+)'|undefined))?/g)].map((m) => ({ name: (m[1] ?? m[2]).replace(/\\(.)/g, '$1'), to: m[4] || '' }));

test('大地图上的地名：除了对岸的水牛城，每一个都能点进去（要么是一条街，要么是一个地标）', () => {
  assert.ok(PINS.length >= 70, '没读到地图上的地名：' + PINS.length);
  /* 2026-11-27, the enter budget (budget.ts): a marker on the map is a way in. pin() itself drops every name that leads nowhere (the retired landmarks, the town names, the islands):
     their buildings are scenery. So the names that reach the map are exactly the districts and the landmarks still in the game (sixty.test.ts counts them). */
  assert.ok(readFileSync(new URL('./CityMap.tsx', import.meta.url), 'utf8').includes('!muted && !GONE.has(name) && (!!to || !!SPOT_BY_PIN[name]) && rawPins.push('), 'pin() only keeps names you can enter');
  const live = PINS.filter((p) => (p.to || SPOT_BY_PIN[p.name]) && !GONE.has(p.name)); assert.equal(live.length, 18 + SPOT_LIST.length, 'one marker for each district on this side of the border, one for each landmark');
  for (const p of PINS) if (p.to) assert.ok(isStreet(p.to), p.name + ' 指向的 ' + p.to + ' 不是一条街');
  for (const s of SPOT_LIST) assert.ok(PINS.some((p) => p.name === s.pin), s.id + ' 写的地名“' + s.pin + '”在地图上找不到');
  assert.equal(new Set(SPOT_LIST.map((s) => s.pin)).size, SPOT_LIST.length, '两个地标指着同一个地名');
});

test('地标的编号：和清单一一对上；两到十二个小写字母（服务器的场景名只认这种）；不和街的编号重', () => {
  assert.deepEqual(SPOT_LIST.map((s) => s.id).sort(), SPOT_IDS.filter((id) => !REMOVED_SPOTS.has(id)).sort()); assert.equal(SPOT_LIST.length, 29); /* the seven landmarks of the enter budget (budget.ts MAP_LANDMARKS); there were 53 before 2026-11-27 */
  for (const id of REMOVED_SPOTS) { assert.ok((SPOT_IDS as readonly string[]).includes(id), id + ' 不是一个地标的编号'); assert.equal(isSpot(id), false, id + ' 撤下来了，不该还进得去'); }
  /* 撤下来的地标，地图上的名字也得一起撤（不然牌子还挂着，点了进不去） */
  for (const p of PINS) if (GONE.has(p.name)) assert.ok(!SPOT_BY_PIN[p.name], p.name + ' 地图上撤了，地标的单子里也要撤');
  for (const s of SPOT_LIST) { assert.match(s.id, /^[a-z]{2,12}$/, s.id); assert.ok(!isStreet(s.id), s.id + ' 和一条街重名'); assert.ok(isSpot(s.id) && SPOTS[s.id] === s); }
  assert.equal(Object.keys(DISTRICTS).length, STREET_IDS.length + SPOT_LIST.length); assert.equal(isSpot('__proto__'), false); assert.equal(isSpot('village'), false);
});

test('每个地标都有自己的属性：一句话、至少两条事实、开门时间、消费、最养什么、人气、自己的台词', () => {
  for (const s of SPOT_LIST) {
    assert.ok(s.name && s.icon && s.blurb.length >= 20 && s.line.length >= 4 && s.area, s.id + ' 的基本信息不全');
    assert.ok(s.facts.length >= 2 && s.facts.length <= 4 && s.facts.every(([k, v]) => k.length >= 2 && k.length <= 14 && v.length >= 2 && v.length <= 60) /* 英文版的长度：项目名最多 14 个字母，内容最多 60 个（属性牌会把字缩小到放得下） */, s.id + ' 的事实要两到四条，每条不能太长（属性牌上放不下）');
    assert.equal(new Set(s.facts.map(([k]) => k)).size, s.facts.length, s.id + ' 的事实有重复的项');
    assert.ok(s.hours[0] >= 0 && s.hours[1] <= 24 && s.hours[1] - s.hours[0] >= 8, s.id + ' 的开门时间不对'); assert.ok(COST_TEXT[s.cost] && s.good.length >= 2 && s.hot >= 1 && s.hot <= 5);
    assert.ok(s.lines.length >= 2 && s.lines.every((l) => l.length >= 8 && l.length <= 90), s.id + ' 要有至少两句自己的台词');
    assert.deepEqual(DISTRICTS[s.id], { name: s.name, line: s.line, blurb: s.blurb }); assert.deepEqual(NPC_LINES[s.id], s.lines);
    assert.ok(areaOf(s.id)?.area === s.area, s.id + ' 没有登记行政区'); assert.ok(streetLines(s.id).length > s.lines.length, s.id + ' 的路人只有两句话可说');
  }
  const blurbs = new Set(SPOT_LIST.map((s) => s.blurb)); assert.equal(blurbs.size, SPOT_LIST.length, '有两个地标的介绍一模一样');
  assert.equal(hoursText(SPOTS.fitness), 'Open 24 hours'); assert.equal(hoursText(SPOTS.chunsun), '9:00 – 22:00');
  assert.equal(spotOpen(SPOTS.chunsun, 3 * 1440 + 8 * 60 + 59), false); assert.equal(spotOpen(SPOTS.chunsun, 3 * 1440 + 9 * 60), true); assert.equal(spotOpen(SPOTS.chunsun, 3 * 1440 + 22 * 60), false); assert.equal(spotOpen(SPOTS.fitness, 3 * 1440 + 3 * 60), true);
});

test('每个地标都有只在它那里才有的事可做；能做的事都真的存在，数值在正常范围里', () => {
  const usedBy = new Map<string, string[]>();
  for (const s of SPOT_LIST) {
    const pid = spotPlace(s), def = PLACE_DEFS[pid]; assert.ok(def, s.id + ' 的主场所 ' + pid + ' 不存在'); assert.deepEqual(def.acts, s.acts); assert.equal(SPOT_OF_PLACE[pid], s);
    assert.ok(s.acts.length >= 1 && s.acts.length <= 4 && new Set(s.acts).size === s.acts.length, s.id);
    for (const a of s.acts) { assert.ok(ACTS[a], s.id + ' 的动作 ' + a + ' 不存在'); usedBy.set(a, [...(usedBy.get(a) || []), s.id]); }
    for (const m of s.more || []) assert.ok(PLACE_DEFS[m], s.id + ' 另外立牌子的场所 ' + m + ' 不存在');
  }
  for (const s of SPOT_LIST) assert.ok((s.more || []).length > 0 || s.acts.some((a) => usedBy.get(a)!.length === 1), s.id + ' 没有一件只有它才有的事（口岸靠过境算）');
  for (const [id, a] of Object.entries(SPOT_ACTS)) {
    assert.ok(usedBy.has(id), '动作 ' + id + ' 写了没人用'); assert.ok(id.startsWith('k_') || id.startsWith('u_')); if (id.startsWith('u_')) assert.equal(usedBy.get(id)!.length, 1, id + ' 是独有的动作，只该有一个地标用');
    assert.ok(a.name.length >= 3 && a.sub.length >= 3 && a.text.length >= 12 && a.cost >= 0 && a.cost <= 200 && a.mins >= 10 && a.mins <= 200, id);
    for (const [k, v] of Object.entries(a.need || {})) { assert.ok(NEEDS[k as keyof typeof NEEDS], id + ' 用了不存在的需求 ' + k); assert.ok(Math.abs(v) <= 45, id); }
    if (a.skill) { assert.ok(SKILLS[a.skill[0] as keyof typeof SKILLS], id + ' 用了不存在的技能'); assert.ok(a.skill[1] > 0 && a.skill[1] <= 0.3, id); }
    assert.equal(a.cost === 0, a.sub.startsWith('Free'), id + '：不花钱的要写明“免费”，花钱的不能写');
  }
});

test('每个地标的场地：有地方进、有牌子可以走过去、出生点在场地里；除了山顶都有地铁站的牌子', () => {
  for (const s of SPOT_LIST) {
    const L = LAYOUTS[s.id](); assert.equal(L.spot, s.id); assert.equal(L.blds.length, 0);
    assert.ok(L.start[0] > L.bounds[0] && L.start[0] < L.bounds[1] && L.start[1] > L.bounds[2] && L.start[1] < L.bounds[3], s.id + ' 的出生点在场地外面');
    const at = L.placeAt || {}; assert.ok(at[spotPlace(s)], s.id + ' 的主场所没有立牌子'); assert.equal(at.metro, undefined, s.id + ': no transit signpost in a landmark scene any more — the only name there is the landmark itself'); assert.deepEqual(Object.keys(at), [spotPlace(s)]);
    const spots = Object.entries(at);
    for (const [id, [x, z]] of spots) { assert.ok(PLACE_DEFS[id], id); assert.ok(x >= L.bounds[0] && x <= L.bounds[1] && z >= L.bounds[2] && z <= L.bounds[3], s.id + ' 的牌子 ' + id + ' 立到场地外面去了'); }
    for (let i = 0; i < spots.length; i++) for (let k = i + 1; k < spots.length; k++) assert.ok(Math.hypot(spots[i][1][0] - spots[k][1][0], spots[i][1][1] - spots[k][1][1]) >= 10, s.id + ' 有两块牌子挨得太近，走过去分不清进哪个');
    assert.equal(!!L.sea, !!s.look.sea); assert.ok(L.people.length >= 5 && L.people.every(([x, z]) => Math.abs(x) < 34 && Math.abs(z) < 10));
  }
});

test('布景不摆进人走路的地方，也不压住名字牌和属性牌；每个地标身后都有一个“主角”', () => {
  const heroes = new Map<string, string>();
  for (const s of SPOT_LIST) {
    assert.ok(s.look.hero || (s.look.feat && FEAT_NAMES.includes(s.look.feat)), s.id + ' 身后什么都没有'); if (s.look.hero) { assert.ok(!heroes.has(s.look.hero), s.look.hero + ' 被两个地标用了'); heroes.set(s.look.hero, s.id); }
    const sc = sceneryOf(s); assert.ok(sc.prims.length > 20, s.id);
    for (const p of sc.prims) {
      if (p.flat) { assert.ok(p.p[1] < 0.2 && p.s[1] <= 0.1, s.id + '：贴地的东西不能有厚度'); continue; }
      const [rx, ry, rz] = halfBox(p), tall = p.p[1] + ry, low = p.g === 'dome' ? p.p[1] : p.p[1] - ry;
      const inWalk = Math.abs(p.p[0]) - rx < PLAZA.walkX + 0.6 && Math.abs(p.p[2]) - rz < PLAZA.walkZ + 0.6;
      assert.ok(!inWalk || tall < 0.25, `${s.id}：有东西摆进了人走路的地方（在 ${p.p.map((v) => Math.round(v)).join(',')}，大小 ${p.s.map((v) => Math.round(v)).join('×')})`);
      /* 名字牌宽 10.4、属性牌宽 6.3，都贴着广场北边线外侧（z -13.2…-11.7），高不过 5 米 */
      const bx = boardX(s), near = (cx: number, half: number) => p.p[0] + rx > cx - half && p.p[0] - rx < cx + half;
      const onBoards = low < 5.2 && (near(bx.name, 5.4) || near(bx.facts, 3.4)) && p.p[2] + rz > -13.3 && p.p[2] - rz < -11.6;
      assert.ok(!onBoards, `${s.id}：有东西压住了名字牌或者属性牌（在 ${p.p.map((v) => Math.round(v)).join(',')})`);
    }
    for (const t of sc.towers) assert.ok(Math.abs(t.p[1]) - t.d / 2 > PLAZA.z + 6 || Math.abs(t.p[0]) - t.w / 2 > PLAZA.x + 4, s.id + ' 的楼压到广场上了');
    for (const g of sc.signs) assert.ok(g.text.length >= 2 && g.p[2] < -PLAZA.z - 1, s.id);
  }
  assert.ok(heroes.size >= 1); /* of the seven landmarks left, the CN Tower has a hero model of its own; the rest use a feature scene */
});

test('走进一个地标：人到了那里，报的是它的名字；在那里能做它的事；关门的时候做不了的由界面拦（数据上有开门时间）', () => {
  Math.random = () => 0.9;
  try {
    assert.equal(go('street', 'chunsun'), true); assert.equal(get().mode, 'street'); assert.equal(get().district, 'chunsun'); assert.ok(get().toast.includes('CN Tower'));
    set({ money: 500, fun: 20, mins: 2 * 1440 + 10 * 60 }); enterPlace('sp_chunsun'); assert.equal(get().panel, 'sp_chunsun');
    const m0 = get().money; doAct('k_photo'); assert.equal(get().money, m0); assert.ok(get().fun > 20);
    go('street', 'ballcourt'); doAct('u_hoops'); assert.equal(get().district, 'ballcourt');
    go('street', 'pingan' as never); assert.equal(get().district, 'ballcourt', 'a retired landmark is not somewhere you can go: the player stays where they were');
    go('street', 'village'); assert.equal(get().district, 'village');
    for (const s of SPOT_LIST) { assert.equal(go('street', s.id), true, s.id); assert.equal(get().district, s.id); }
  } finally { Math.random = realRandom; }
});

test('地标不是街：没有街口横幅的广告位，地铁的站名表里不列它们；语料里同一个区的台词用得上', () => {
  for (const s of SPOT_LIST) { assert.equal(isStreet(s.id), false); assert.ok(!(ABROAD as string[]).includes(s.id)); }
  /* the lines of a landmark's own area are heard there (the CN Tower is registered under Downtown with "Lake Ontario"), and other areas' places are not */
  assert.ok(corpusLines('chunsun').length > 0); assert.ok(!corpusLines('chunsun').some((d) => d.place === 'Port Credit'));
});
