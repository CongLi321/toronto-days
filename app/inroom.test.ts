// 同屋的玩家（server/inroom.mjs；规格 spec-indoors 1.7、第 4 节、N7）：服务器回谁、不回谁、在用第几个点给不给；
// 客户端收到以后怎么洗、怎么接着演、站哪个空位、头上写什么、什么时候才问、什么时候报。
// 用假的连接表：不起服务器、不连网。整套自测（npm run server:test）里另有一段用真的连接走一遍。运行：npx tsx --test app/inroom.test.ts
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ASK_MS, KEEP_MS, MATES_MAX, MATES_SHOWN, MATES_SHOWN_LITE, REFRESH_MS, USE_MS, USE_TOP, askMates, cleanUse, markUse, mateTag, peersMsg, roomMates, seatMates, stepUse, takeMates, tellUse } from '../server/inroom.mjs';
import { normLook } from '../server/looks.mjs';
import { DO_MS } from './roomUi';

const T0 = 1_800_000_000_000;
const AT = 'p.dongmen.shaxian.0', AT2 = 'p.dongmen.shaxian.1', DM = 'street:dongmen';
/** 一条假的连接：和 index.mjs 里 ws 身上的那几个字段一个样子 */
type Conn = { uid: string; roomPose?: { x: number; z: number; ry: number }; scene?: string; at?: string; use?: unknown; useAt?: unknown; useKey?: unknown };
type User = { id: string; no: string; name: string; look: number; blocked: string[] };
type Seen = NonNullable<ReturnType<typeof takeMates>>[number];
type Act = NonNullable<ReturnType<typeof stepUse>>;
/** 搭一张假的连接表（账号 → 几条连接）和用户表；同一个 uid 的几条连接放进同一个 Set。用户表里带着枫信号，看它会不会漏出去 */
function world(conns: Conn[], blocked: Record<string, string[]> = {}) {
  const socks = new Map<string, Set<Conn>>(), users: Record<string, User> = {};
  for (const c of conns) {
    if (!socks.has(c.uid)) socks.set(c.uid, new Set());
    socks.get(c.uid)!.add(c);
    if (!users[c.uid]) users[c.uid] = { id: c.uid, no: '87654321', name: 'Player' + c.uid, look: 0, blocked: blocked[c.uid] || [] };
  }
  return { socks, users };
}
const inRoom = (uid: string, at = AT, scene = DM): Conn => ({ uid, scene, at });
const ids = (l: readonly { id: string }[]) => l.map((p) => p.id);
/** 过一遍网络：发出去的是 JSON，收到的也是 */
const wire = <T>(x: T): T => JSON.parse(JSON.stringify(x));

test('定死的几个数：8 秒、0–15、最多回 12 位、3 秒一问、平常画 6 位省电 3 位', () => {
  assert.equal(USE_MS, 8000); assert.equal(USE_TOP, 15); assert.equal(MATES_MAX, 12); assert.equal(ASK_MS, 3000);
  assert.equal(MATES_SHOWN, 6); assert.equal(MATES_SHOWN_LITE, 3);
  assert.ok(REFRESH_MS < USE_MS, '一直做着的事再报一次的间隔要比 8 秒短，同屋的人那里才不会断');
  assert.ok(KEEP_MS > ASK_MS, '每问到一次多留的时间要比问的间隔长，两问之间人才不会走回去');
  assert.ok(60000 / ASK_MS + 60000 / REFRESH_MS <= 240 / 4, '一分钟问 20 次、报 15 次，只占服务器“其他”那一档（每分钟 240 次）的一小块');
});

test('cleanUse：只认 0–15 的整数，别的一律 −1', () => {
  for (let i = 0; i <= 15; i++) assert.equal(cleanUse(i), i);
  assert.ok(Object.is(cleanUse(-0), 0), '-0 收成 0');
  for (const bad of [16, 99, -1, -16, 3.5, 0.1, NaN, Infinity, -Infinity, 1e308, '3', '', null, undefined, true, [], [3], {}, { i: 3 }, () => 3]) assert.equal(cleanUse(bad), -1, String(bad));
});

test('markUse（at.use 的处理）：记下编号、时刻、当时的门牌；乱七八糟的编号记成 −1；不在楼里报的门牌是空的', () => {
  const ws: Conn = { uid: 'a', scene: DM, at: AT };
  markUse(ws, 3, T0); assert.deepEqual([ws.use, ws.useAt, ws.useKey], [3, T0, AT]);
  for (const bad of [99, '3', 3.5, -2, null, undefined, { valueOf: () => 3 }]) { markUse(ws, bad, T0 + 1); assert.equal(ws.use, -1, String(bad)); assert.equal(ws.useAt, T0 + 1); }
  const out: Conn = { uid: 'b', scene: DM, at: '' }; markUse(out, 2, T0); assert.equal(out.useKey, '');
  const none: Conn = { uid: 'c', scene: DM }; markUse(none, 2, T0); assert.equal(none.useKey, '');
});

test('roomMates：同一个场景、同一个门牌的别的账号，按编号排；不含自己；只有编号、名字、形象、点四样，没有枫信号、没有坐标', () => {
  const A = inRoom('aaa'), w = world([A, inRoom('ccc'), inRoom('bbb'), { uid: 'ddd', scene: DM, at: AT2 }, { uid: 'eee', scene: DM }, { uid: 'fff', scene: 'map', at: AT }]);
  w.users.bbb.look = 123456789; w.users.ccc.name = '一个名字特别特别特别特别特别长的玩家叫阿明阿明阿明';
  const list = roomMates(w.socks, w.users, A, T0);
  assert.deepEqual(ids(list), ['bbb', 'ccc'], '别的楼、街上的、门牌一样但场景不一样的都不在');
  for (const p of list) assert.deepEqual(Object.keys(p).sort(), ['id', 'look', 'name', 'use']);
  assert.deepEqual([list[0].name, list[0].look, list[0].use], ['Playerbbb', normLook(123456789), -1]);
  assert.equal(list[1].name, '一个名字特别特别特别特别特别长的玩家叫阿', '名字最多 20 个字');
  const msg = wire(peersMsg(w.socks, w.users, A, T0));
  assert.deepEqual(Object.keys(msg).sort(), ['at', 'list', 't']); assert.equal(msg.t, 'at.peers'); assert.equal(msg.at, AT);
  assert.ok(!JSON.stringify(msg).includes('87654321') && !JSON.stringify(msg).includes('"no"'), '回话里没有枫信号');
});

test('roomMates：一个账号算一次——两个页面都在楼里只出现一次；一个在楼里、一个在地图上也算在；都不在这栋楼里就没有', () => {
  const A = inRoom('a1'), w = world([A, inRoom('b1'), inRoom('b1'), { uid: 'c1', scene: 'map' }, inRoom('c1'), { uid: 'd1', scene: 'map' }, { uid: 'd1', scene: DM }, inRoom('e1', AT2), { uid: 'e1', scene: DM }]);
  assert.equal(w.socks.get('b1')!.size, 2);
  assert.deepEqual(ids(roomMates(w.socks, w.users, A, T0)), ['b1', 'c1']);
  const A2 = inRoom('a1'); w.socks.get('a1')!.add(A2);
  assert.deepEqual(ids(roomMates(w.socks, w.users, A2, T0)), ['b1', 'c1'], '自己开的第二个页面问：也不含自己');
});

test('roomMates：提问的人自己不在楼里（没门牌、门牌写得不对）——空表', () => {
  for (const at of [undefined, '', ' ' + AT, AT + '\n', '<b>', '__proto__', 'P.DONGMEN.SHAXIAN.0', 'p.dongmen.shaxian', 5 as unknown as string]) {
    const me: Conn = { uid: 'a', scene: DM, at }, w = world([me, inRoom('b'), { uid: 'c', scene: DM, at }]);
    assert.deepEqual(roomMates(w.socks, w.users, me, T0), [], String(at));
    assert.deepEqual(peersMsg(w.socks, w.users, me, T0), { t: 'at.peers', at: '', list: [] }, String(at));
  }
});

test('roomMates：超过 12 位截到 12 位，截掉的是编号排在后面的；max 可以改小，乱给的 max 不出错', () => {
  const A = inRoom('m00'), crowd = Array.from({ length: 20 }, (_, k) => inRoom('m' + String(20 - k).padStart(2, '0')));
  const w = world([A, ...crowd]), want = Array.from({ length: 12 }, (_, k) => 'm' + String(k + 1).padStart(2, '0'));
  assert.deepEqual(ids(roomMates(w.socks, w.users, A, T0)), want);
  assert.deepEqual(ids(peersMsg(w.socks, w.users, A, T0).list), want);
  assert.deepEqual(ids(roomMates(w.socks, w.users, A, T0, 3)), want.slice(0, 3));
  assert.deepEqual(roomMates(w.socks, w.users, A, T0, 0), []); assert.deepEqual(roomMates(w.socks, w.users, A, T0, -5), []);
  assert.deepEqual(ids(roomMates(w.socks, w.users, A, T0, NaN)), want);
});

test('roomMates：拉黑了的，谁拉黑谁都一样，两个人互相都看不到；第三个人照样看得到他们俩', () => {
  for (const [who, whom] of [['a', 'b'], ['b', 'a']]) {
    const A = inRoom('a'), B = inRoom('b'), C = inRoom('c'), w = world([A, B, C], { [who]: [whom] });
    assert.deepEqual(ids(roomMates(w.socks, w.users, A, T0)), ['c'], `${who} 拉黑 ${whom}：a 问`);
    assert.deepEqual(ids(roomMates(w.socks, w.users, B, T0)), ['c'], `${who} 拉黑 ${whom}：b 问`);
    assert.deepEqual(ids(roomMates(w.socks, w.users, C, T0)), ['a', 'b']);
  }
});

test('roomMates：在用第几个点——8 秒以内、报的时候就在这栋楼里才给；过了 8 秒、换了楼、在楼外报的都是 −1', () => {
  const A = inRoom('a'), B = inRoom('b'), w = world([A, B]);
  const slotOf = (now: number, asker: Conn = A) => roomMates(w.socks, w.users, asker, now).find((p) => p.id === 'b')?.use;
  markUse(B, 3, T0);
  assert.equal(slotOf(T0), 3); assert.equal(slotOf(T0 + 1000), 3); assert.equal(slotOf(T0 + USE_MS), 3, '正好 8 秒还算');
  assert.equal(slotOf(T0 + USE_MS + 1), -1, '过了 8 秒');
  assert.equal(slotOf(T0 - 1), -1, '报的时刻在“现在”后面（钟对不上）的不算');
  const A2 = inRoom('a2', AT2); w.socks.set('a2', new Set([A2])); w.users.a2 = { ...w.users.a, id: 'a2' };
  B.at = AT2; assert.equal(slotOf(T0 + 1000, A2), -1, '换了一栋楼：刚才那个编号是那栋楼图纸里的，不作数');
  B.at = AT; assert.equal(slotOf(T0 + 1000), 3, '回到原来那栋楼、还在 8 秒以内：照旧');
  B.at = ''; markUse(B, 4, T0 + 2000); B.at = AT; assert.equal(slotOf(T0 + 2500), -1, '在楼外报的编号，进了楼也不作数');
  for (const junk of [99, '3', 2.5, null]) { B.use = junk; B.useAt = T0; B.useKey = AT; assert.equal(slotOf(T0 + 10), -1, '连接上记着的编号不对：' + String(junk)); }
  B.use = 3; B.useAt = String(T0); assert.equal(slotOf(T0 + 10), -1, '时刻不是数');
  B.useAt = T0; B.useKey = undefined; assert.equal(slotOf(T0 + 10), -1, '没记门牌');
});

test('roomMates：同一个账号两个页面都在楼里、都报过在用，给最近报的那一个', () => {
  const A = inRoom('a'), B1 = inRoom('b'), B2 = inRoom('b'), w = world([A, B1, B2]);
  markUse(B1, 1, T0); markUse(B2, 4, T0 + 500);
  assert.deepEqual(roomMates(w.socks, w.users, A, T0 + 1000).map((p) => [p.id, p.use]), [['b', 4]]);
  markUse(B1, 2, T0 + 900);
  assert.deepEqual(roomMates(w.socks, w.users, A, T0 + 1000).map((p) => [p.id, p.use]), [['b', 2]]);
  markUse(B1, 99, T0 + 950);
  assert.deepEqual(roomMates(w.socks, w.users, A, T0 + 1000).map((p) => [p.id, p.use]), [['b', 4]], '最近那一条是乱报的：用另一个页面还有效的那个');
});

test('roomMates：用户表里没有的连接不算（街坊不连服务器，也不会在这里）；空东西、原型链上的名字不出错', () => {
  const A = inRoom('a'), w = world([A, inRoom('b')]);
  w.socks.set('ghost', new Set([inRoom('ghost')]));
  w.socks.set('__proto__', new Set([inRoom('__proto__')]));
  w.socks.set('nul', new Set([null as unknown as Conn])); w.users.nul = { ...w.users.b, id: 'nul' };
  w.socks.set('bad', new Set([inRoom('bad')])); (w.users as Record<string, unknown>).bad = 'not a user';
  assert.deepEqual(ids(roomMates(w.socks, w.users, A, T0)), ['b']);
  assert.deepEqual(roomMates(null as never, w.users, A, T0), []); assert.deepEqual(roomMates(w.socks, null as never, A, T0), []);
  assert.deepEqual(roomMates(w.socks, w.users, null, T0), []);
  delete (w.users as Record<string, unknown>).a;
  assert.deepEqual(ids(roomMates(w.socks, w.users, A, T0)), ['b'], '提问的人自己不在用户表里：照样回（只是没有拉黑名单）');
});

test('takeMates：只认问的那栋楼的回话；旧楼的、不像回话的，返回 null（手上的表不动）', () => {
  const good = { t: 'at.peers', at: AT, list: [{ id: 'b', name: 'Ah Ming', look: 0, use: -1 }] };
  assert.deepEqual(ids(takeMates(good, AT, 'a', [], [], T0)!), ['b']);
  assert.equal(takeMates({ ...good, at: AT2 }, AT, 'a', [], [], T0), null, '出了门、换了楼以后才到的旧回话');
  assert.equal(takeMates({ ...good, at: '' }, AT, 'a', [], [], T0), null);
  for (const m of [null, undefined, 5, 'at.peers', [], { t: 'at.peers' }]) assert.equal(takeMates(m, AT, 'a', [], [], T0), null, JSON.stringify(m));
  assert.equal(takeMates(good, '', 'a', [], [], T0), null, '自己不在楼里：不收');
  assert.equal(takeMates({ ...good, at: '__proto__' }, '__proto__', 'a', [], [], T0), null);
  assert.deepEqual(takeMates({ ...good, list: 'x' }, AT, 'a', [], [], T0), [], 'list 不是数组：当没人');
});

test('takeMates：每一位重新洗——不像编号的、自己、拉黑的、重复的不要；名字最多 20 个字；形象、编号照服务器的规矩洗；最多 12 位，按编号排', () => {
  const list = [
    { id: 'zz', name: '  Ah Ming  ', look: 123, use: 3 }, { id: 'me', name: '我自己', look: 0, use: 1 }, { id: 'bad', name: '拉黑的', look: 0, use: 0 },
    { id: 'zz', name: '重复的', look: 0, use: 0 }, { id: 'a b', name: '编号带空格' }, { id: 5 }, null, 'x', [], { id: 'x'.repeat(41) }, { id: '__proto__', name: 'p' },
    { id: 'yy', name: 42, look: -5, use: '2' }, { id: 'xx', name: 'A'.repeat(30), look: 1e15 /* above LOOK_MAX (fourteen digits since the shape sliders): no real look is this big */, use: 99 },
    { id: 'ww', name: 'Tall', look: 1e12 + 4321 /* a legal look now: the 1e12 digit is the height slider */, use: -1 },
  ];
  const got = takeMates(wire({ t: 'at.peers', at: AT, list }), AT, 'me', ['bad'], [], T0)!;
  assert.deepEqual(got.map((p) => [p.id, p.name, p.look, p.use]), [['__proto__', 'p', 0, -1], ['ww', 'Tall', 1e12 + 4321, -1], ['xx', 'A'.repeat(20), 0, -1], ['yy', '', 0, -1], ['zz', 'Ah Ming', normLook(123), 3]]);
  assert.equal(got.find((p) => p.id === 'zz')!.act?.i, 3, '在用的那位带着一段“在用”');
  assert.equal(got.find((p) => p.id === 'yy')!.act, null);
  const many = Array.from({ length: 15 }, (_, k) => ({ id: 'p' + String(15 - k).padStart(2, '0'), name: 'x', look: 0, use: -1 }));
  assert.deepEqual(ids(takeMates({ at: AT, list: many }, AT, 'me', [], [], T0)!), Array.from({ length: 12 }, (_, k) => 'p' + String(k + 1).padStart(2, '0')));
});

test('stepUse：−1 照旧演完再扔；同一个点没演完就接着；换了点、演完了又报的从头走', () => {
  assert.equal(stepUse(null, -1, T0), null);
  const a = stepUse(null, 2, T0)!; assert.deepEqual(a, { i: 2, start: T0, until: T0 + USE_MS });
  assert.equal(stepUse(a, -1, T0 + 100), a, '回 −1：手上这一段照旧演完，不硬切');
  assert.equal(stepUse(a, -1, T0 + USE_MS + USE_MS - 1), a); assert.equal(stepUse(a, -1, T0 + USE_MS + USE_MS), null, '演完 8 秒以后扔掉');
  assert.deepEqual(stepUse(a, 2, T0 + 3000), { i: 2, start: T0, until: T0 + USE_MS }, '同一个点、还没演完：接着，不从门口重走');
  assert.deepEqual(stepUse(a, 2, T0 + 6000), { i: 2, start: T0, until: T0 + 6000 + KEEP_MS }, '快演完了还报着：至少再留 KEEP_MS');
  assert.deepEqual(stepUse(a, 4, T0 + 3000), { i: 4, start: T0 + 3000, until: T0 + 3000 + USE_MS }, '换了一个点：从现在起重新走过去');
  assert.deepEqual(stepUse(a, 2, T0 + USE_MS), { i: 2, start: T0 + USE_MS, until: T0 + 2 * USE_MS }, '演完了还报着同一个点：是新做的一次');
});

/** 一屋两人走一趟：b 按 sends 里的时刻报 at.use（服务器那一头），a 从 from 起每 3 秒问一次、收下回话（客户端那一头）。返回 a 每次收下以后看到的 b 的那一段 */
function watch(sends: [number, number][], from: number, to: number): { t: number; act: Act | null }[] {
  const A = inRoom('a'), B = inRoom('b'), w = world([A, B]), queue = [...sends].sort((x, y) => x[0] - y[0]), out: { t: number; act: Act | null }[] = [];
  let seen: Seen[] = [];
  for (let t = from; t <= to; t += ASK_MS) {
    while (queue.length && queue[0][0] <= t) { const [at, i] = queue.shift()!; markUse(B, i, at); }
    seen = takeMates(wire(peersMsg(w.socks, w.users, A, t)), AT, 'a', [], seen, t) ?? seen;
    out.push({ t, act: seen.find((p) => p.id === 'b')?.act ?? null });
  }
  return out;
}

test('走一趟：做一件 6 秒的事，同屋的人看到他过去做 8–10 秒，中间不重走，之后回到空位', () => {
  const seen = watch([[T0, 3]], T0 + 1000, T0 + 20000), acts = seen.map((x) => x.act).filter((x): x is Act => !!x);
  assert.equal(acts[0].start, T0 + 1000, '下一次问到的时候开始走过去');
  assert.ok(acts.every((x) => x.i === 3 && x.start === T0 + 1000), '一直是同一段，没有从门口重走');
  const last = acts[acts.length - 1], long = last.until - last.start;
  assert.ok(long >= USE_MS && long <= USE_MS + 2000, `看到的时长 ${long} 毫秒`);
  assert.equal(seen[seen.length - 1].act, null, '演完很久以后扔掉了');
});

test('走一趟：钓鱼那种一直做着（每 4 秒再报一次）——同屋的人看到他一直在那儿，不会走回去又走过来；关了面板报 −1，最多几秒就走回去', () => {
  const sends: [number, number][] = []; for (let t = T0; t < T0 + 60000; t += REFRESH_MS) sends.push([t, 0]);
  sends.push([T0 + 61000, -1]);
  const seen = watch(sends, T0 + 1000, T0 + 80000), during = seen.filter((x) => x.t < T0 + 61000);
  assert.ok(during.every((x) => x.act && x.act.i === 0 && x.act.start === T0 + 1000 && x.act.until > x.t + ASK_MS), '每一次问到，都还在钓位上，而且留到下一次问之后');
  const end = seen.find((x) => x.t >= T0 + 61000)!.act!;
  assert.ok(end.until <= T0 + 61000 + ASK_MS + KEEP_MS, `停了以后多久走回去：${end.until - T0 - 61000} 毫秒`);
});

test('走一趟：换了一件家具，从现在起重新走过去；做完一件又做同一件，是新的一趟', () => {
  const sw = watch([[T0, 1], [T0 + 4000, 2]], T0 + 1000, T0 + 7000);
  assert.deepEqual(sw.map((x) => [x.act?.i, x.act?.start]), [[1, T0 + 1000], [2, T0 + 4000], [2, T0 + 4000]]);
  const again = watch([[T0, 3], [T0 + 15000, 3]], T0 + 1000, T0 + 19000), starts = new Set(again.map((x) => x.act?.start).filter((x) => x !== undefined));
  assert.deepEqual([...starts], [T0 + 1000, T0 + 16000]);
});

test('seatMates：自己站第 0 个空位，别人按顺序站第 1、2、3……个；画几位 = 人数、上限、空位数减一里最小的', () => {
  const ten = Array.from({ length: 10 }, (_, k) => ({ id: 'p' + k }));
  assert.deepEqual(seatMates(ten, 7, MATES_SHOWN).map((p) => [p.id, p.home]), [['p0', 1], ['p1', 2], ['p2', 3], ['p3', 4], ['p4', 5], ['p5', 6]]);
  assert.equal(seatMates(ten, 7, MATES_SHOWN_LITE).length, 3, '省电模式 3 位');
  assert.equal(seatMates(ten, 4, MATES_SHOWN).length, 3, '只给得出 4 个空位：自己 1 个，别人 3 个');
  assert.deepEqual(seatMates(ten, 1, 6), []); assert.deepEqual(seatMates(ten, 0, 6), []); assert.deepEqual(seatMates([], 7, 6), []);
  assert.deepEqual(seatMates(ten.slice(0, 2), 13, 6).map((p) => p.home), [1, 2]);
  assert.deepEqual(seatMates(ten, NaN, 6), []); assert.deepEqual(seatMates(ten, 7, NaN), []);
  assert.deepEqual(ten[0], { id: 'p0' }, '不改传进来的东西');
});

test('askMates：连着、在有门牌的楼里、服务器数出这栋楼 ≥ 2 个在线玩家才问；只有自己、没连上、没门牌一句都不问', () => {
  assert.equal(askMates(true, AT, { [AT]: 2 }), true); assert.equal(askMates(true, AT, { [AT]: 5, [AT2]: 1 }), true);
  assert.equal(askMates(false, AT, { [AT]: 3 }), false, '没连上');
  assert.equal(askMates(true, AT, { [AT]: 1 }), false, '只有自己');
  assert.equal(askMates(true, AT, { [AT2]: 4 }), false, '别的楼有人，这栋楼没有');
  assert.equal(askMates(true, AT, {}), false); assert.equal(askMates(true, AT, null), false); assert.equal(askMates(true, AT, undefined), false);
  assert.equal(askMates(true, '', { '': 3 }), false, '买下的小楼没有门牌');
  assert.equal(askMates(true, AT, Object.create({ [AT]: 9 })), false, '原型链上的不算');
  assert.equal(askMates(true, AT, { [AT]: 2.5 }), false); assert.equal(askMates(true, AT, { [AT]: NaN }), false);
});

test('tellUse：开始做一件事报那个点；钓鱼那种一直做着的提前停了报 −1；6 秒那种做完了、没在做都不报', () => {
  assert.equal(DO_MS, 6000);
  assert.equal(tellUse(null, T0, DO_MS), null); assert.equal(tellUse(undefined, T0, DO_MS), null);
  assert.equal(tellUse({ i: 2, start: T0, until: T0 + DO_MS }, T0, DO_MS), 2);
  assert.equal(tellUse({ i: 2, start: T0, until: T0 + DO_MS }, T0 + DO_MS, DO_MS), null, '6 秒那种自己做完了：不报（服务器 8 秒后自己作废）');
  assert.equal(tellUse({ i: 0, start: T0, until: T0 + 6 * 3600e3 }, T0 + 1000, DO_MS), 0, '钓鱼：一直做着');
  assert.equal(tellUse({ i: 0, start: T0, until: T0 + 60000 }, T0 + 60000, DO_MS), -1, '钓鱼面板关了（roomUi 把 until 改成现在）：报 −1');
  assert.equal(tellUse({ i: 99, start: T0, until: T0 + DO_MS }, T0, DO_MS), -1, '编号不对的报 −1');
});

test('mateTag：名字牌上的字', () => {
  assert.equal(mateTag('Ah Ming', '🎤'), 'Ah Ming · 🎤'); assert.equal(mateTag('Ah Ming'), 'Ah Ming'); assert.equal(mateTag('Ah Ming', ''), 'Ah Ming');
  assert.equal(mateTag('', '🏃'), 'Online player · 🏃'); assert.equal(mateTag(''), 'Online player');
});

test('走一趟：服务器回的 → 过网络 → 客户端收下、排座、写名字牌；拉黑以后两边都空了；这边刚拉黑、服务器还没跟上也不画', () => {
  const A = inRoom('a'), B = inRoom('b'), C = inRoom('c'), w = world([A, B, C]); w.users.b.name = 'Ah Ming';
  markUse(B, 1, T0);
  const got = takeMates(wire(peersMsg(w.socks, w.users, A, T0 + 500)), AT, 'a', [], [], T0 + 500)!;
  const seated = seatMates(got, 7, MATES_SHOWN);
  assert.deepEqual(seated.map((p) => [p.id, p.home, p.act?.i ?? -1]), [['b', 1, 1], ['c', 2, -1]]);
  assert.equal(mateTag(seated[0].name, '🎤'), 'Ah Ming · 🎤');
  w.users.a.blocked = ['b'];
  assert.deepEqual(ids(takeMates(wire(peersMsg(w.socks, w.users, A, T0 + 600)), AT, 'a', [], got, T0 + 600)!), ['c']);
  assert.deepEqual(ids(takeMates(wire(peersMsg(w.socks, w.users, B, T0 + 600)), AT, 'b', [], [], T0 + 600)!), ['c']);
  w.users.a.blocked = [];
  assert.deepEqual(ids(takeMates(wire(peersMsg(w.socks, w.users, A, T0 + 700)), AT, 'a', ['b'], got, T0 + 700)!), ['c']);
});

// ── 接线：读源码核对。服务器那几行、屋里那几行由总装的人接；没接之前这两组跳过 ──
const SRC = (f: string): string => { try { return readFileSync(join(import.meta.dirname, '..', f), 'utf8'); } catch { return ''; } };

test('at.peers 登记在 Roomies.tsx 的 onMsg 上，net.ts 的 switch 里没有它（有的话永远走不到）', () => {
  assert.match(SRC('app/Roomies.tsx'), /onMsg\.set\('at\.peers',/);
  assert.ok(!/case 'at\.peers'/.test(SRC('app/net.ts')));
});

const server = SRC('server/index.mjs'), serverWired = server.includes("from './inroom.mjs'");
test('接上以后：index.mjs 的两个处理函数照老写法（两个空格缩进、一行一个），自测的轰炸找得到；不进 SPEECH（禁言的人也照样能用）', { skip: !serverWired && '服务器那几行还没接（总装做）' }, () => {
  assert.match(server, /^import \{ markUse, peersMsg, readRoomPose \} from '\.\/inroom\.mjs';$/m);
  assert.match(server, /^ {2}'at\.use'\(ws, u, m\) \{ markUse\(ws, m\.i, now\(\)\); \},$/m);
  assert.match(server, /^ {2}'at\.who'\(ws\) \{ send\(ws, peersMsg\(socks, db\.users, ws, now\(\)\)\); \},$/m);
  const types = [...server.matchAll(/^ {2}(?:'([a-z.]+)'|([a-z]+))\(ws/gm)].map((m) => m[1] || m[2]);
  assert.ok(types.includes('at.use') && types.includes('at.who'), '自测按这个写法找处理函数来轰炸');
  assert.ok(!(server.match(/const SPEECH = new Set\(\[([^\]]*)\]\)/)?.[1] ?? '').includes("'at."));
});

const extras = SRC('app/RoomExtras.tsx'), clientWired = extras.includes("from './Roomies'");
test('接上以后：屋里画同屋的人、背景人给他们让位置、钩子一直跑', { skip: !clientWired && '屋里那几行还没接（总装做）' }, () => {
  assert.match(extras, /<Roomies \{\.\.\.props\} \/>/);
  assert.match(extras, /SELF_SHOWN \+ roomiesShown\(\)/);
  const ix = SRC('app/InsideExtras.tsx');
  assert.match(ix, /import \{ useRoomies \} from '\.\/Roomies';/); assert.match(ix, /useRoomies\(v\);/);
});

test('venue positions are scoped to the room and malformed poses fall back to a visitor spot', () => {
  const me = inRoom('aaa'), pose = { x: 4, z: 7, ry: 1.3 };
  const other = { ...inRoom('bbb'), roomPose: pose };
  const elsewhere = { ...inRoom('ccc', AT2), roomPose: pose };
  const w = world([me, other, elsewhere]);
  const message = peersMsg(w.socks, w.users, me, T0);
  const seen = takeMates(message, AT, me.uid, [], [], T0)!;
  assert.deepEqual(ids(seen), ['bbb']); assert.deepEqual(seen[0].pos, pose);
  assert.deepEqual(takeMates(message, AT2, me.uid, [], [], T0), null);
  for (const bad of [undefined, { ...pose, x: Infinity }, { ...pose, z: 501 }, { ...pose, ry: '1' }]) {
    const list = [{ ...message.list[0], pos: bad }];
    assert.equal(takeMates({ at: AT, list }, AT, me.uid, [], [], T0)?.[0]?.pos, undefined);
  }
});
