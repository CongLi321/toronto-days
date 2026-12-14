// 云存档版本号的测试（app/saveSync.ts）：规格 accounts 3.6 那张表的七行、老服务器照老办法、save.ok / save.stale 之后拦不拦、
// 「用这台的」只强传一次、没有 localStorage 也不报错。运行：npx tsx --test app/saveSync.test.ts
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SAVE_AT_KEY, STALE_TIP, clearToken, decide, gotSave, pushAnyway, saveBase, saveBlocked, saveWelcome, staleNow } from './saveSync';

/** 假的 localStorage：一张表；broken 为真时写不进去（无痕模式满了） */
const fakeStorage = (init: Record<string, string> = {}, broken = false) => {
  const m = new Map(Object.entries(init));
  return { map: m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { if (broken) throw new Error('QuotaExceededError'); m.set(k, String(v)); }, removeItem: (k: string) => { if (broken) throw new Error('QuotaExceededError'); m.delete(k); } };
};
const ORIGINAL = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
const putStorage = (s: unknown) => { Object.defineProperty(globalThis, 'localStorage', { value: s, configurable: true, writable: true }); }; /* 名字不以 use 开头：以 use 开头的函数 eslint 会当成 React 钩子，在循环里调就报错 */
after(() => { if (ORIGINAL) Object.defineProperty(globalThis, 'localStorage', ORIGINAL); else Reflect.deleteProperty(globalThis, 'localStorage'); });
/* 每条测试从干净的状态开始：模块里的状态是整页共用的 */
beforeEach(() => { putStorage(fakeStorage()); clearToken(); });

const D40 = 39 * 1440 + 600;

test('3.6 那张表：本机没角色时不看记着的版本号，云端有就拉、没有就记 0', () => {
  assert.deepEqual(decide({ created: false, mins: 0, token: null, hasSave: true, saveAt: 5000, saveMins: D40 }), { act: 'pull', token: 5000 });
  assert.deepEqual(decide({ created: false, mins: 0, token: 999, hasSave: true, saveAt: 5000, saveMins: D40 }), { act: 'pull', token: 5000 }, '记着的旧版本号不看');
  assert.deepEqual(decide({ created: false, mins: 0, token: null, hasSave: false, saveAt: 0, saveMins: 0 }), { act: 'idle', token: 0 });
  assert.deepEqual(decide({ created: false, mins: 0, token: 999, hasSave: false, saveAt: 0, saveMins: 0 }), { act: 'idle', token: 0 });
});

test('3.6 那张表：升级前的老玩家（没记过版本号）', () => {
  assert.deepEqual(decide({ created: true, mins: 3000, token: null, hasSave: false, saveAt: 0, saveMins: 0 }), { act: 'push', token: 0 }, '云端没存档：记 0，照常传');
  assert.deepEqual(decide({ created: true, mins: 3000, token: null, hasSave: true, saveAt: 5000, saveMins: 2000 }), { act: 'push', token: 5000 }, '本机分钟数更大：当成自己传的');
  assert.deepEqual(decide({ created: true, mins: 2000, token: null, hasSave: true, saveAt: 5000, saveMins: 2000 }), { act: 'push', token: 5000 }, '一样大也当成自己传的');
  assert.deepEqual(decide({ created: true, mins: 1999, token: null, hasSave: true, saveAt: 5000, saveMins: 2000 }), { act: 'ask', token: null }, '本机分钟数更小：问玩家，什么都不记');
});

test('3.6 那张表：记着的版本号和云端一样就照常传，不一样就问（包括云端被别的设备清掉了）', () => {
  assert.deepEqual(decide({ created: true, mins: 100, token: 5000, hasSave: true, saveAt: 5000, saveMins: D40 }), { act: 'push', token: 5000 });
  assert.deepEqual(decide({ created: true, mins: 100, token: 0, hasSave: false, saveAt: 0, saveMins: 0 }), { act: 'push', token: 0 }, '两边都是「没有存档」');
  assert.deepEqual(decide({ created: true, mins: 100, token: 5000, hasSave: true, saveAt: 7000, saveMins: 50 }), { act: 'ask', token: 5000 }, '别的设备传过；本机分钟数更大也要问（那边可能重新开始了）');
  assert.deepEqual(decide({ created: true, mins: 100, token: 5000, hasSave: false, saveAt: 0, saveMins: 0 }), { act: 'ask', token: 5000 }, '云端被别的设备清掉了');
  assert.deepEqual(decide({ created: true, mins: 100, token: 0, hasSave: true, saveAt: 7000, saveMins: 50 }), { act: 'ask', token: 0 }, '记着「没有」，云端却有了');
});

test('老服务器（welcome 里没有 saveAt）：照老办法，版本号一个不动', () => {
  assert.deepEqual(decide({ created: true, mins: 100, token: 5000, hasSave: true }), { act: 'push', token: 5000 });
  assert.deepEqual(decide({ created: true, mins: 100, token: null, hasSave: false }), { act: 'push', token: null });
  assert.deepEqual(decide({ created: false, mins: 0, token: null, hasSave: true }), { act: 'pull', token: null });
  assert.deepEqual(decide({ created: false, mins: 0, token: 7, hasSave: false, saveAt: 'x' }), { act: 'idle', token: 7 });
  assert.deepEqual(decide({ created: true, mins: 0, token: 7, hasSave: true, saveAt: -1 }), { act: 'push', token: 7 }, '乱给的版本号当没给');
});

test('saveWelcome 读写 szlife3d_saveat：对得上照常传并带 base；对不上停止上传、记下云端那份的天数', () => {
  const ls = fakeStorage({ [SAVE_AT_KEY]: '5000' }); putStorage(ls);
  assert.equal(saveWelcome({ created: true, mins: 100, hasSave: true, saveAt: 5000, saveMins: 90 }), 'push');
  assert.deepEqual([saveBlocked(), staleNow(), saveBase()], [false, null, { base: 5000 }]);
  assert.equal(saveWelcome({ created: true, mins: 100, hasSave: true, saveAt: 7000, saveMins: D40 }), 'ask');
  assert.equal(saveBlocked(), true);
  assert.deepEqual(staleNow(), { at: 7000, mins: D40, day: 40 }, '账号页那一行：云端有第 40 天的进度');
  assert.equal(ls.map.get(SAVE_AT_KEY), '5000', '问玩家之前不改记着的版本号');
  const fresh = fakeStorage(); putStorage(fresh);
  assert.equal(saveWelcome({ created: true, mins: 100, hasSave: false, saveAt: 0, saveMins: 0 }), 'push');
  assert.equal(fresh.map.get(SAVE_AT_KEY), '0', '没记过、云端没存档：记 0');
  assert.equal(saveBlocked(), false, '新的一次登录重新判断，不再拦');
  const pulled = fakeStorage({ [SAVE_AT_KEY]: '12' }); putStorage(pulled);
  assert.equal(saveWelcome({ created: false, mins: 0, hasSave: true, saveAt: 8000, saveMins: 60 }), 'pull');
  assert.equal(pulled.map.get(SAVE_AT_KEY), '8000');
  putStorage(fakeStorage({ [SAVE_AT_KEY]: 'garbage' }));
  assert.equal(saveWelcome({ created: true, mins: 10, hasSave: true, saveAt: 8000, saveMins: 60 }), 'ask', '记坏了当没记过；本机分钟数更小就问');
});

test('save.ok 之后不再拦、版本号跟上；save.stale 之后停止上传，只提示一次', () => {
  const ls = fakeStorage({ [SAVE_AT_KEY]: '5000' }); putStorage(ls);
  saveWelcome({ created: true, mins: 100, hasSave: true, saveAt: 5000, saveMins: 90 });
  assert.equal(gotSave({ t: 'save.ok', at: 6000 }), false);
  assert.deepEqual([ls.map.get(SAVE_AT_KEY), saveBase()], ['6000', { base: 6000 }]);
  assert.equal(gotSave({ t: 'save.stale', at: 9000, mins: 2000 }), true, '刚停下：弹提示');
  assert.deepEqual([saveBlocked(), staleNow()], [true, { at: 9000, mins: 2000, day: 2 }]);
  assert.equal(gotSave({ t: 'save.stale', at: 9000, mins: 2000 }), false, '已经停着：不重复弹');
  assert.equal(ls.map.get(SAVE_AT_KEY), '6000', '被拒的那次不改版本号');
  assert.equal(gotSave({ t: 'save.ok', at: 9500 }), false);
  assert.deepEqual([saveBlocked(), staleNow(), saveBase()], [false, null, { base: 9500 }], 'save.ok 之后不再拦');
  assert.equal(STALE_TIP, 'The cloud has a different save, so this device won\'t upload for now. Go to Phone → Settings → Account to choose which one to keep');
});

test('拉下来的存档导入以后（save.data）记下它的版本号；点过「重新开始」清完云端回 save.ok { at: 0 }', () => {
  const ls = fakeStorage(); putStorage(ls);
  assert.equal(gotSave({ t: 'save.data', at: 1234, data: '{}' }), false);
  assert.deepEqual(saveBase(), { base: 1234 });
  gotSave({ t: 'save.ok', at: 0 });
  assert.deepEqual([ls.map.get(SAVE_AT_KEY), saveBase()], ['0', { base: 0 }]);
});

test('乱来的回话不改任何东西', () => {
  putStorage(fakeStorage({ [SAVE_AT_KEY]: '5000' }));
  for (const m of [null, undefined, 42, 'save.ok', [], { t: 'save.ok' }, { t: 'save.ok', at: -1 }, { t: 'save.ok', at: '6000' }, { t: 'save.ok', at: Infinity }, { t: 'other', at: 6000 }, { t: 'save.stale' }]) {
    assert.equal(gotSave(m), false, JSON.stringify(m));
  }
  assert.deepEqual([saveBase(), saveBlocked()], [{ base: 5000 }, false]);
});

test('「用这台的」：不再拦，下一次上传带 force，只带一次', () => {
  putStorage(fakeStorage({ [SAVE_AT_KEY]: '5000' }));
  gotSave({ t: 'save.stale', at: 9000, mins: 2000 });
  pushAnyway();
  assert.deepEqual([saveBlocked(), staleNow()], [false, null]);
  assert.deepEqual(saveBase(), { base: 5000, force: true });
  assert.deepEqual(saveBase(), { base: 5000 }, '只强传一次');
  pushAnyway(); gotSave({ t: 'save.ok', at: 9100 });
  assert.deepEqual(saveBase(), { base: 9100 }, '传成功了就不用再强传');
});

test('没记过版本号：上传不带 base（服务器照旧收下）；clearToken 忘掉记着的版本号', () => {
  const ls = fakeStorage({ [SAVE_AT_KEY]: '5000' }); putStorage(ls);
  clearToken();
  assert.equal(ls.map.has(SAVE_AT_KEY), false);
  assert.deepEqual(saveBase(), {});
  pushAnyway();
  assert.deepEqual(saveBase(), {}, '没有 base 时 force 没有意义，不带');
});

test('没有 localStorage（Node 里、浏览器禁了）也不抛错，这一页照样按内存里的版本号走', () => {
  for (const s of [undefined, null, {}, 'x']) {
    putStorage(s); clearToken();
    assert.equal(saveWelcome({ created: true, mins: 100, hasSave: false, saveAt: 0, saveMins: 0 }), 'push');
    assert.deepEqual(saveBase(), { base: 0 });
    assert.equal(gotSave({ t: 'save.ok', at: 77 }), false);
    assert.deepEqual(saveBase(), { base: 77 });
    assert.equal(gotSave({ t: 'save.stale', at: 99, mins: 10 }), true);
    assert.equal(saveBlocked(), true);
  }
  Reflect.deleteProperty(globalThis, 'localStorage');
  clearToken();
  assert.equal(saveWelcome({ created: true, mins: 100, hasSave: true, saveAt: 300, saveMins: 50 }), 'push');
  assert.deepEqual(saveBase(), { base: 300 });
});

test('写不进去（无痕模式满了）但读得出旧值：不会拿旧值去传', () => {
  putStorage(fakeStorage({ [SAVE_AT_KEY]: '5000' }, true));
  assert.equal(saveWelcome({ created: true, mins: 100, hasSave: true, saveAt: 5000, saveMins: 90 }), 'push');
  gotSave({ t: 'save.ok', at: 6000 });
  assert.deepEqual(saveBase(), { base: 6000 }, '用内存里刚收到的版本号');
});

test('这个文件不引 ./net（以后 net.ts 引它，反过来就成环了）', () => {
  const src = readFileSync(join(import.meta.dirname, 'saveSync.ts'), 'utf8');
  const froms = [...src.matchAll(/^\s*import\b[^;]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  assert.deepEqual(froms, ['react']);
});
