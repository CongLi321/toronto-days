// 街坊回不回话（replyOdds.ts、residentChat.ts）：不是每个人、每一句都回；话多的回得多，话少的回得少，熟了以后好说话；
// 没回的那一句不调模型、窗口里出一行小字；发给模型的记录里不带小字、不带没人接的那一句；熟悉度只数聊成了的。
// 另外守住主人 2026-11-27 的要求：界面上不写“对话由 AI 生成”；同时守住底线：认真问是不是真人，照实说。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALOOF_MAX, SILENT_NOTES, chattiness, hash01, replyChance, silentNote, willReply } from './replyOdds';
import { RESIDENT_COUNT, RESIDENT_RULES, people, residents } from './residents';
import { familiarity, hauntNames } from './residentProfile';
import { closeResident, forModel, getResidentChat, openResident, repliesFrom, sayToResident, type Turn } from './residentChat';

const R = (temper: string, id = 'r7') => ({ id, temper });

test('掷骰子用的数：同样的字得到同样的数，落在 0 到 1 之间，分布大致均匀', () => {
  assert.equal(hash01('r7|3:0'), hash01('r7|3:0')); assert.notEqual(hash01('r7|3:0'), hash01('r7|3:1'));
  const xs = Array.from({ length: 4000 }, (_, i) => hash01('k' + i)); for (const x of xs) assert.ok(x >= 0 && x < 1);
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length; assert.ok(mean > 0.46 && mean < 0.54, '平均 ' + mean);
  assert.ok(xs.filter((x) => x < 0.1).length > 300 && xs.filter((x) => x > 0.9).length > 300);
});

test('脾气不一样，爱不爱搭话不一样：话多、热心的差不多句句回；话少、慢热的经常不接话', () => {
  const plain = (t: string) => { for (let k = 0; k < 400; k++) { const r = R(t, 'x' + k); if (hash01(r.id + ':aloof') >= 0.125) return chattiness(r); } return -1; };
  assert.ok(plain('Chatty, loves small talk') > 0.9); assert.ok(plain('Helpful, always has advice for you') > 0.9);
  assert.ok(plain('Quiet, answers only what\'s asked') < 0.5); assert.ok(plain('Slow to warm up, opens up once you\'re friends') <= 0.5);
  assert.ok(plain('Chatty, loves small talk') > plain('Easygoing, says "not bad" to everything') && plain('Easygoing, says "not bad" to everything') > plain('Quiet, answers only what\'s asked'));
  assert.ok(plain('没见过的脾气') > 0.7 && plain('没见过的脾气') < 0.85, '认不出的脾气按中间的数算');
  /* 残留的名单里每一种脾气都认得出来（不落到默认值上的至少十种） */
  const seen = new Set(residents().map((r) => r.temper)); assert.ok(seen.size >= 10);
});

test('三百位街坊里，大约八分之一不太理生人；整体上不是人人都回，也不是没人回', () => {
  const all = residents(); assert.equal(all.length, RESIDENT_COUNT);
  const aloof = all.filter((r) => chattiness(r) <= ALOOF_MAX).length; assert.ok(aloof >= 20 && aloof <= 60, '不太理生人的有 ' + aloof + ' 位');
  const day = all.map((r) => replyChance(r, 0, 20)), avg = day.reduce((a, b) => a + b, 0) / day.length;
  assert.ok(avg > 0.6 && avg < 0.86, '晚上八点，生人搭话平均回 ' + avg.toFixed(2));
  assert.ok(day.some((p) => p < 0.4) && day.some((p) => p > 0.9)); assert.ok(day.every((p) => p >= 0.1 && p <= 0.98), '没有人永远回，也没有人永远不回');
  /* 真的掷一遍：第一句话就没人接的，大约两成到四成 */
  const first = all.filter((r) => !willReply(r, 0, 20, '100:0')).length; assert.ok(first > all.length * 0.12 && first < all.length * 0.42, '头一句没回的有 ' + first + ' 位');
});

test('熟了以后好说话（话少的人涨得多）；半夜多半不回；上班的钟点回得少一点；怎么算都在一成到九成八之间', () => {
  const shy = R('Quiet, answers only what\'s asked', 'x2'), chatty = R('Chatty, loves small talk', 'x2');
  for (let k = 0; k < 5; k++) assert.ok(replyChance(shy, k + 1, 20) > replyChance(shy, k, 20));
  assert.ok(replyChance(shy, 5, 20) - replyChance(shy, 0, 20) > replyChance(chatty, 5, 20) - replyChance(chatty, 0, 20));
  assert.ok(replyChance(chatty, 0, 3) < replyChance(chatty, 0, 20) - 0.2); assert.ok(replyChance(chatty, 0, 10) < replyChance(chatty, 0, 20));
  assert.equal(replyChance(chatty, 0, 12.5), replyChance(chatty, 0, 20), '午休和晚上一样');
  for (const k of [-3, 0, 2.7, 99, NaN]) for (const h of [0, 5.9, 9, 13, 23.9]) { const p = replyChance(shy, k, h); assert.ok(p >= 0.1 && p <= 0.98, `熟悉度 ${k},${h} 点：${p}`); }
});

test('回不回是定下来的：同一位、同一天、同一句，结果一样；长期看和概率对得上', () => {
  const r = R('Easygoing, says "not bad" to everything', 'x9'), p = replyChance(r, 0, 20);
  assert.equal(willReply(r, 0, 20, '7:3'), willReply(r, 0, 20, '7:3'));
  const n = 3000, yes = Array.from({ length: n }, (_, k) => willReply(r, 0, 20, '7:' + k)).filter(Boolean).length;
  assert.ok(Math.abs(yes / n - p) < 0.04, `掷 ${n} 次回了 ${yes} 次，概率是 ${p}`);
});

test('没回的时候那一行小字：是写好的几句里的一句，半夜有半夜的说法，不提 AI、机器人、系统', () => {
  for (const h of [2, 10, 20]) for (let k = 0; k < 40; k++) { const s = silentNote({ id: 'r' + k }, h, '5:' + k); assert.ok(SILENT_NOTES.includes(s)); }
  assert.match(silentNote({ id: 'r1' }, 3, 'a'), /late|eyes open/);
  assert.ok(new Set(Array.from({ length: 60 }, (_, k) => silentNote({ id: 'r' + k }, 20, 'b'))).size >= 3, '说法要有变化');
  for (const s of SILENT_NOTES) { assert.ok(!/\bAI\b|robot|\bbot\b|system|model|\bAPI\b/i.test(s), s); assert.ok(s.length >= 12 && s.length <= 60); }
});

test('发给模型的记录：不带小字；连着两句都是你说的（前一句没人接），只留后一句', () => {
  const log: Turn[] = [{ role: 'user', content: 'Hello' }, { role: 'note', content: 'They smile at you but don\'t reply' }, { role: 'user', content: '在吗' }, { role: 'assistant', content: '在的。' }, { role: 'user', content: '吃了吗' }];
  assert.deepEqual(forModel(log), [{ role: 'user', content: '在吗' }, { role: 'assistant', content: '在的。' }, { role: 'user', content: '吃了吗' }]);
  assert.deepEqual(forModel([{ role: 'note', content: 'x' }]), []); assert.deepEqual(forModel([{ role: 'assistant', content: '  ' }, { role: 'user', content: 'a' }]), [{ role: 'user', content: 'a' }]);
  assert.equal(repliesFrom(log), 1);
});

test('熟悉度只数聊成了的：你说了十句、TA 一句没接，还是“还没聊上”', () => {
  const ignored: Turn[] = Array.from({ length: 10 }, (_, k) => [{ role: 'user' as const, content: 'q' + k }, { role: 'note' as const, content: 'TA 没接话' }]).flat();
  assert.equal(familiarity(ignored).lit, 0); assert.equal(familiarity(ignored).label, 'Haven\'t talked');
  const talk = (n: number): Turn[] => Array.from({ length: n }, (_, k) => [{ role: 'user' as const, content: 'q' + k }, { role: 'assistant' as const, content: 'a' + k }]).flat();
  assert.deepEqual([0, 1, 3, 8, 20, 50].map((n) => familiarity(talk(n)).lit), [0, 1, 2, 3, 4, 5]);
  assert.ok(familiarity(talk(2)).label !== familiarity(talk(3)).label);
  /* 常去的地方：街上的居民才有，楼里的人是空的 */
  assert.ok(hauntNames(people()[0]).length >= 1 && hauntNames(people()[0]).length <= 3); assert.deepEqual(hauntNames(people()[RESIDENT_COUNT + 5]), []);
});

test('真的发一句：TA 不回的时候不去调模型，窗口里多一行小字；TA 回的时候照常', async () => {
  let calls = 0; const sent: unknown[] = [];
  const post = async (body: unknown) => { calls++; sent.push(body); return new Response('好啊，一起去。'); };
  const noWait = async () => {};
  openResident(12);
  assert.equal(await sayToResident('Hello', '名字叫测试', [], post, { decide: () => false, pause: noWait }), 'silent');
  assert.equal(calls, 0, '没回的那一句不调模型');
  let log = getResidentChat().logs.r12; assert.equal(log.length, 2); assert.equal(log[0].role, 'user'); assert.equal(log[1].role, 'note'); assert.ok(SILENT_NOTES.includes(log[1].content));
  assert.equal(getResidentChat().busy, false);
  assert.equal(await sayToResident('在吗', '名字叫测试', [], post, { decide: () => true, pause: noWait }), 'ok');
  assert.equal(calls, 1); log = getResidentChat().logs.r12; assert.equal(log[log.length - 1].content, '好啊，一起去', '末尾的句号去掉了（见 replyPace.ts）');
  const body = sent[0] as { rid: string; messages: Turn[] }; assert.equal(body.rid, 'r12');
  assert.deepEqual(body.messages, [{ role: 'user', content: '在吗' }], '发给模型的只有后一句，没有小字');
  /* 按真的概率走：三百位各说一句，有人回、有人不回 */
  let silent = 0;
  for (let i = 100; i < 160; i++) { openResident(i); const res = await sayToResident('Hi there', '', [], post, { pause: noWait, now: Date.UTC(2026, 10, 27, 12, 0, 0) }); if (res === 'silent') silent++; else assert.equal(res, 'ok'); }
  assert.ok(silent >= 3 && silent <= 40, '六十位里没回的有 ' + silent + ' 位');
  closeResident();
});

test('界面上不写“对话由 AI 生成”（主人的要求）；但认真问是不是真人，照实说（这条不动）', () => {
  const sheet = readFileSync(join(import.meta.dirname, 'ResidentSheet.tsx'), 'utf8');
  const shown = sheet.split('\n').filter((l) => !l.trim().startsWith('/**') && !l.trim().startsWith('*') && !l.trim().startsWith('//')).join('\n');
  assert.ok(!/AI[- ]generated|generated by (an? )?AI|by (an? )?AI\b/i.test(shown), '资料卡和聊天窗里不该再出现“AI 生成”');
  assert.match(sheet, /RESIDENT_NOTE = 'AI neighbour'/, '留着“游戏里的街坊”：玩家分得清这是游戏角色，不是在线的真人');
  assert.match(RESIDENT_RULES, /seriously ask whether you are a real person/); assert.match(RESIDENT_RULES, /answer honestly/); assert.match(RESIDENT_RULES, /Never say you are a real person/);
});
