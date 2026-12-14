// 语料包（docs/shenzhen/）接进游戏以后的规矩：词条都对得上、粗口和旧事不乱出现、限时内容会过期、事件不重复结算。运行：npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { areaOf, CORPUS_EVENTS, DIALOGUES, HOT_UNTIL, TERMS, TERM_BY_ID, TERM_CATS, TERM_SOURCES, corpusLines, fitsDistrict, glossOf, isHistory, isHot, isRough, termOk } from './corpus';
import { CEV_FX, cevFits, pickCev } from './cev';
import { ABROAD, DISTRICTS, NPC_LINES } from './data';
import { streetLines } from './talk';
import { createCharacter, exportSave, get, go, importSave, resetGame, set } from './store';

const BEFORE = Date.UTC(2026, 10, 27), AFTER = HOT_UNTIL + 1000;
const realRandom = Math.random;
beforeEach(() => { resetGame(); Math.random = () => 0.9; createCharacter({ name: '测试', look: 0, traits: [], dream: 'house', start: 'baishizhou' }); Math.random = realRandom; });

test('词库：282 条，编号不重复；同一个词可以有几条（按编号算，不按词合并）；类别和来源都对得上', () => {
  assert.equal(TERMS.length, 282); assert.equal(TERM_BY_ID.size, 282, '编号有重复');
  assert.equal(TERMS.filter((t) => t.term === 'tap').length, 2, '“打卡”有两种意思，要留两条');
  for (const t of TERMS) {
    assert.ok(t.id && t.term && t.meaning, t.id + ' 不完整'); assert.ok(TERM_CATS[t.category], t.id + ' 的类别 ' + t.category + ' 不存在');
    for (const s of t.source_ids) assert.ok(TERM_SOURCES[s], t.id + ' 引的来源 ' + s + ' 不存在');
    assert.equal(t.evidence === 'context_supported', t.source_ids.length > 0, t.id + '：有来源的才算“有公开来源”');
  }
});

test('台词和事件里引用的词条全部找得到；每个事件至少两个不一样的选项，而且都配了效果', () => {
  for (const d of DIALOGUES) for (const id of d.slang_ids) assert.ok(TERM_BY_ID.get(id), d.id + ' 引用了不存在的词条 ' + id);
  assert.equal(CORPUS_EVENTS.length, 24);
  for (const e of CORPUS_EVENTS) {
    for (const id of e.slang_ids) assert.ok(TERM_BY_ID.get(id), e.id + ' 引用了不存在的词条 ' + id);
    assert.ok(e.choices.length >= 2 && new Set(e.choices.map((c) => c.text)).size === e.choices.length && new Set(e.choices.map((c) => c.id)).size === e.choices.length, e.id + ' 的选项不够两个，或者有重复');
    const fx = CEV_FX[e.id]; assert.ok(fx && fx.length === 2, e.id + ' 没有配效果');
    for (const f of fx) {
      assert.ok(f.text.length >= 8, e.id + ' 选完以后没有话说'); assert.ok(Math.abs(f.money || 0) <= 40 && (f.mins || 0) <= 90 && (f.skill?.[1] || 0) <= 0.2, e.id + ' 的效果太大');
      for (const v of Object.values(f.need || {})) assert.ok(Math.abs(v as number) <= 40, e.id + ' 的效果太大');
    }
    assert.notDeepEqual(fx[0], fx[1], e.id + ' 的两个选项效果一模一样，等于没得选');
  }
  assert.deepEqual(Object.keys(CEV_FX).sort(), CORPUS_EVENTS.map((e) => e.id).sort(), '效果表和事件表对不上');
});

test('粗口、敏感词默认不出现在任何一条街的台词和事件里；芬治旧事只出现在北约克“老居民”的回忆里', () => {
  assert.deepEqual(TERMS.filter(isRough).map((t) => t.term).sort(), ['the Yonge Street Strip', 'Hogtown', 'Scarberia', 'the Mistake by the Lake', 'loosies', 'hoser', 'keener'].sort());
  for (const t of TERMS) if (isRough(t)) { assert.equal(termOk(t, { now: BEFORE }), false, t.term); assert.equal(termOk(t, { now: BEFORE, history: true }), false, t.term + '：打开历史语境也不放粗口'); }
  for (const d of Object.keys(DISTRICTS)) {
    for (const line of corpusLines(d, { now: BEFORE })) { assert.equal(line.historical_only, false, d + ' 的街上不该有历史回忆'); for (const id of line.slang_ids) { const t = TERM_BY_ID.get(id)!; assert.ok(!isRough(t) && !isHistory(t), d + ' 的台词用了 ' + t.term); } }
    for (const e of CORPUS_EVENTS) if (cevFits(e, { district: d, inRoom: false, today: 'rain', seen: [], now: BEFORE })) for (const id of e.slang_ids) { const t = TERM_BY_ID.get(id)!; assert.ok(!isRough(t) && !isHistory(t), e.id + ' 用了 ' + t.term); }
  }
  const old = corpusLines('longhua', { role: 'long-time resident', now: BEFORE });
  assert.equal(old.length, 1); assert.ok(old[0].historical_only && old[0].text.includes('Back then'));
  assert.equal(corpusLines('cbd', { role: 'long-time resident', now: BEFORE }).length, 0, '别的区没有这段回忆');
});

test('限时热点过了期就下线：词、台词、事件都一样', () => {
  const hot = TERMS.filter(isHot); assert.equal(hot.length, 3);
  for (const t of hot) { assert.equal(termOk(t, { now: BEFORE }), true); assert.equal(termOk(t, { now: AFTER }), false, t.term + ' 过期了还在'); }
  const has = (now: number, id: string) => corpusLines('cbd', { now }).some((d) => d.id === id);
  assert.equal(has(BEFORE, 'npc_032'), true); assert.equal(has(AFTER, 'npc_032'), false); assert.equal(has(AFTER, 'npc_015'), false, '“科技地陪”是限时词，带它的台词也要下线');
  const ctx = (now: number) => ({ district: 'cbd', inRoom: false, today: null, seen: [], now });
  const ev = (id: string) => CORPUS_EVENTS.find((e) => e.id === id)!;
  assert.equal(cevFits(ev('event_020'), ctx(BEFORE)), true); assert.equal(cevFits(ev('event_020'), ctx(AFTER)), false);
  assert.equal(cevFits(ev('event_021'), { ...ctx(AFTER), district: 'hqb' }), false); assert.equal(cevFits(ev('event_021'), { ...ctx(BEFORE), district: 'hqb' }), true);
  assert.deepEqual(glossOf(['commerce_039'], 2, { now: AFTER }), []);
});

test('事件要在对的地方、对的天气碰上：屋里的事只在屋里，冰雨天和暴雨要当天真是那个天气，太古广场的事不会跑到皮克灵', () => {
  const ev = (id: string) => CORPUS_EVENTS.find((e) => e.id === id)!; const base = { seen: [] as string[], now: BEFORE };
  assert.equal(cevFits(ev('event_017'), { ...base, district: 'village', inRoom: true, today: 'huinan' }), true);
  assert.equal(cevFits(ev('event_017'), { ...base, district: 'village', inRoom: true, today: null }), false);
  assert.equal(cevFits(ev('event_017'), { ...base, district: 'village', inRoom: false, today: 'huinan' }), false);
  assert.equal(cevFits(ev('event_018'), { ...base, district: 'village', inRoom: false, today: 'rain' }), true);
  assert.equal(cevFits(ev('event_018'), { ...base, district: 'village', inRoom: false, today: 'heat' }), false);
  assert.equal(cevFits(ev('event_009'), { ...base, district: 'hqb', inRoom: false, today: null }), true);
  assert.equal(cevFits(ev('event_009'), { ...base, district: 'dapeng', inRoom: false, today: null }), false);
  assert.equal(cevFits(ev('event_008'), { ...base, district: 'dapeng', inRoom: false, today: null }), true, '全市通用的事哪儿都能碰上');
  assert.equal(cevFits(ev('event_008'), { ...base, district: 'dapeng', inRoom: false, today: null, seen: ['event_008'] }), false, '刚碰到过的不再来');
  for (const d of Object.keys(DISTRICTS)) { let s = 7; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; for (let k = 0; k < 30; k++) { const e = pickCev({ ...base, district: d, inRoom: false, today: null }, rnd); if (e) assert.ok(fitsDistrict(e, d), e.id + ' 不该出现在 ' + d); } }
  assert.equal(pickCev({ ...base, district: 'hk', inRoom: false, today: null }), null, '人在水牛城不碰多伦多的事');
});

test('每条街的路人台词 = 原来写的那些 + 语料包里合适的；水牛城不搬多伦多的话；每个片区都登记了属于哪个区', () => {
  for (const d of Object.keys(DISTRICTS) as (keyof typeof DISTRICTS)[]) {
    assert.ok(areaOf(d), d + ' 没有登记属于哪个区');
    const lines = streetLines(d); assert.ok(lines.length >= NPC_LINES[d].length); for (const l of NPC_LINES[d]) assert.ok(lines.includes(l));
    assert.equal(new Set(lines).size, lines.length, d + ' 的台词有重复');
    if ((ABROAD as string[]).includes(d)) assert.equal(lines.length, NPC_LINES[d].length); else assert.ok(lines.length > NPC_LINES[d].length, d + ' 没有用上语料包');
  }
  assert.ok(streetLines('hqb').some((l) => l.includes('In stock')) && !streetLines('dapeng').some((l) => l.includes('In stock')));
  for (const d of DIALOGUES) assert.ok([...d.slang_ids].length <= 3 && d.text.length <= 40, d.id + '：一句话里黑话不能堆太多');
});

test('old street moments are ignored on load and are never offered when travelling', () => {
  const oldSave = {...JSON.parse(exportSave()), cev:{day:2,n:1,at:4000,seen:['event_014']}, cevNow:'event_014'};
  assert.ok(importSave(JSON.stringify(oldSave)));
  for (const mode of ['room', 'street'] as const) {
    go(mode, 'hqb');
    assert.equal('cevNow' in get(), false);
  }
  assert.equal('cev' in JSON.parse(exportSave()), false);
});
