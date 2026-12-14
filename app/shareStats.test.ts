// 分享次数统计的测试：只记次数，认名单、防乱传、每人每天有上限。运行：npx tsx --test app/shareStats.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHARE_DAILY_CAP, SHARE_HOW, SHARE_KINDS, shareStats } from '../server/sharelog.mjs';

type U = { sh?: { d: string; n: number } };
const DAY = '2026-11-27', NEXT = '2026-11-28';
/** 故意传错类型的时候用：服务器收到的东西是别人发来的，什么样都有 */
const bad = <T,>(v: unknown) => v as T;

test('名单和上限就是说好的那几样', () => {
  assert.deepEqual(SHARE_HOW, ['open', 'save', 'hold', 'sys', 'copy']);
  assert.deepEqual(SHARE_KINDS, ['origin', 'ach', 'dream', 'life', 'photo', 'fish']);
  assert.equal(SHARE_DAILY_CAP, 30);
});

test('打开面板记一次打开，再记是哪种卡；别的动作只记动作', () => {
  assert.deepEqual(shareStats({}, { how: 'open', kind: 'ach' }, DAY), ['sh_open', 'shk_ach']);
  assert.deepEqual(shareStats({}, { how: 'save', kind: 'ach' }, DAY), ['sh_save']);
  for (const kind of SHARE_KINDS) assert.deepEqual(shareStats({}, { how: 'open', kind }, DAY), ['sh_open', 'shk_' + kind]);
  for (const how of SHARE_HOW) if (how !== 'open') assert.deepEqual(shareStats({}, { how, kind: 'origin' }, DAY), ['sh_' + how], how);
});

test('不认的动作一律不记：不在名单里、不是字符串、数组、原型上的名字', () => {
  const u: U = {};
  for (const how of ['share', 'OPEN', ' save', '', '__proto__', 'constructor', 'toString', ['save'], ['open', 'save'], 1, 0, null, undefined, true, { toString: () => 'save' }]) {
    assert.deepEqual(shareStats(u, { how, kind: 'ach' }, DAY), [], `不该记：${JSON.stringify(how)}`);
  }
  assert.deepEqual(shareStats(u, {}, DAY), []);
  assert.equal(u.sh, undefined, '不算数的消息不占今天的名额');
});

test('打开时卡的种类不认得：打开照样算，只是不记种类', () => {
  for (const kind of ['house', '', '__proto__', 'toString', ['ach'], 7, null, undefined, {}]) assert.deepEqual(shareStats({}, { how: 'open', kind }, DAY), ['sh_open'], `种类：${JSON.stringify(kind)}`);
  assert.deepEqual(shareStats({}, { how: 'copy', kind: ['ach'] }, DAY), ['sh_copy']);
});

test('每个玩家每天最多记 30 次，第 31 次起不记；换了一天重新数', () => {
  const u: U = {};
  for (let i = 1; i <= SHARE_DAILY_CAP; i++) assert.deepEqual(shareStats(u, { how: 'save', kind: 'life' }, DAY), ['sh_save'], `第 ${i} 次`);
  assert.deepEqual(u.sh, { d: DAY, n: 30 });
  assert.deepEqual(shareStats(u, { how: 'save', kind: 'life' }, DAY), [], '第 31 次');
  assert.deepEqual(shareStats(u, { how: 'open', kind: 'origin' }, DAY), [], '记满以后打开也不记');
  assert.deepEqual(u.sh, { d: DAY, n: 30 }, '记满以后不再往上加');
  assert.deepEqual(shareStats(u, { how: 'open', kind: 'origin' }, NEXT), ['sh_open', 'shk_origin'], '第二天');
  assert.deepEqual(u.sh, { d: NEXT, n: 1 });
});

test('一条消息算一次（打开时记两项也只占一个名额）；各人数各人的', () => {
  const a: U = {}, b: U = {};
  for (let i = 0; i < SHARE_DAILY_CAP; i++) assert.equal(shareStats(a, { how: 'open', kind: 'photo' }, DAY).length, 2);
  assert.deepEqual(shareStats(a, { how: 'open', kind: 'photo' }, DAY), []);
  assert.deepEqual(shareStats(b, { how: 'hold', kind: 'photo' }, DAY), ['sh_hold'], '别人记满了不影响我');
  assert.deepEqual(b.sh, { d: DAY, n: 1 });
});

test('玩家身上的记录坏了就从零数起，不会因此永远记不上，也不会因此不设上限', () => {
  for (const sh of [null, 'x', 5, [], { d: DAY }, { d: DAY, n: 'many' }, { d: DAY, n: NaN }, { d: DAY, n: -4 }, { d: 20261127, n: 3 }]) {
    const u = bad<U>({ sh });
    assert.deepEqual(shareStats(u, { how: 'sys', kind: 'dream' }, DAY), ['sh_sys'], `坏记录：${JSON.stringify(sh)}`);
    assert.deepEqual(u.sh, { d: DAY, n: 1 });
  }
  assert.deepEqual(shareStats({ sh: { d: DAY, n: Infinity } }, { how: 'save' }, DAY), ['sh_save'], '无穷大当成坏记录');
  assert.deepEqual(shareStats({ sh: { d: DAY, n: 1e9 } }, { how: 'save' }, DAY), [], '比上限大的数就是记满了');
  const half: U = { sh: { d: DAY, n: 29.5 } };
  assert.deepEqual(shareStats(half, { how: 'save' }, DAY), ['sh_save']); assert.deepEqual(half.sh, { d: DAY, n: 30 });
});

test('缺了玩家、消息或者日期：不记，也不出错', () => {
  assert.deepEqual(shareStats(bad<U>(null), { how: 'save' }, DAY), []);
  assert.deepEqual(shareStats(bad<U>(undefined), { how: 'save' }, DAY), []);
  assert.deepEqual(shareStats({}, bad<{ how?: unknown }>(null), DAY), []);
  assert.deepEqual(shareStats({}, bad<{ how?: unknown }>('save'), DAY), []);
  const u: U = {};
  assert.deepEqual(shareStats(u, { how: 'save' }, ''), []); assert.deepEqual(shareStats(u, { how: 'save' }, bad<string>(undefined)), []);
  assert.equal(u.sh, undefined);
});

test('返回的名字只有固定的那十一个，除了次数什么都不带', () => {
  const allowed = new Set([...SHARE_HOW.map((h) => 'sh_' + h), ...SHARE_KINDS.map((k) => 'shk_' + k)]);
  assert.equal(allowed.size, 11);
  for (const how of SHARE_HOW) for (const kind of [...SHARE_KINDS, 'x', '__proto__']) {
    const u: U = {}, got = shareStats(u, { how, kind, id: '73821578', name: 'Ah Ming', to: 'wechat' } as { how: string; kind: string }, DAY);
    for (const k of got) assert.ok(allowed.has(k), `多出来的名字：${k}`);
    assert.deepEqual(Object.keys(u), ['sh'], '玩家身上只多一个 sh'); assert.deepEqual(Object.keys(u.sh!).sort(), ['d', 'n']);
  }
});
