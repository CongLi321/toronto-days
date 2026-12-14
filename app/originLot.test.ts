// 出身签的规矩（server/originLot.mjs）：比例和 origins.ts 是同一份；24 小时一支、有存档不出新签；
// 放下以后接不回来；给别人看的出身只可能是抽出的那支、白手起家或者不显示。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ORIGINS, ORIGIN_ORDER, ORIGIN_TOTAL, drawOrigin } from './origins';
import { LOT_W, REDRAW_MS, lotMark, lotView, nextLot, pickLot, takeLot, type Lot } from '../server/originLot.mjs';

const T0 = 1795000000000; /* 一个固定的时刻，免得测试跟着电脑的钟走 */
const IDS = LOT_W.map(([id]) => id);
const lot = (id: string, took = '', at = T0, n = 1): Lot => ({ id, at, n, took });
/** 把乱七八糟的东西当成签递进去（服务器上的记录可能坏掉，本机的记录玩家能改） */
const junk = (v: unknown) => v as Lot;

test('比例：顺序和数字跟 origins.ts 一模一样，加起来是 100；24 小时出一支', () => {
  assert.deepEqual(IDS, ORIGIN_ORDER, '抽签的顺序要和 ORIGIN_ORDER 一样');
  for (const [id, w] of LOT_W) assert.equal(w, ORIGINS[id].weight, id + ' 的比例要和 ORIGINS 里的一样');
  assert.equal(LOT_W.length, Object.keys(ORIGINS).length); assert.equal(LOT_W.reduce((a, [, w]) => a + w, 0), ORIGIN_TOTAL); assert.equal(ORIGIN_TOTAL, 100);
  assert.equal(LOT_W.find(([id]) => id === 'wealthy')![1], 2, '家里有矿是 2%');
  assert.equal(REDRAW_MS, 86400000);
});

test('抽一支：同一个数，服务器抽的和本机 drawOrigin 抽的永远是同一支；边上的数和坏掉的数也一样', () => {
  for (let i = 0; i < 1000; i++) for (const r of [i / 1000, (i + 0.5) / 1000]) assert.equal(pickLot(r), drawOrigin(r), String(r));
  let acc = 0; for (const [, w] of LOT_W) { acc += w; for (const r of [acc / 100, acc / 100 - 1e-9, acc / 100 + 1e-9]) assert.equal(pickLot(r), drawOrigin(r), '段与段的交界 ' + r); }
  for (const r of [0, 1, -1, NaN, Infinity, -Infinity, 2, 0.999999, 0.9999999, -0, 1e-12]) assert.equal(pickLot(r), drawOrigin(r), String(r));
  assert.equal(pickLot(0), 'rich'); assert.equal(pickLot(0.05), 'rich'); assert.equal(pickLot(0.11), 'wealthy'); assert.equal(pickLot(0.3), 'grad'); assert.equal(pickLot(0.45), 'debt'); assert.equal(pickLot(0.9), 'poor');
  assert.equal(pickLot(-1), 'rich', '负数算第一段'); assert.equal(pickLot(NaN), 'poor', '坏数算白手起家'); assert.equal(pickLot(1), 'poor'); assert.equal(pickLot(Infinity), 'poor');
  /* 抽很多次，家里有矿真的是 2% 上下（固定的随机数，结果每次一样） */
  let seed = 20261127; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000;
  const n = 40000, got: Record<string, number> = {}; for (let i = 0; i < n; i++) { const id = pickLot(rnd()); got[id] = (got[id] || 0) + 1; }
  for (const [id, w] of LOT_W) assert.ok(Math.abs((got[id] || 0) / n - w / 100) < 0.012, `${id}: 抽到 ${(((got[id] || 0) / n) * 100).toFixed(1)}%，应该是 ${w}%`);
});

test('新账号（没存档、没抽过）：马上出第一支，按随机数来，还没记按什么开的局', () => {
  assert.deepEqual(nextLot(undefined, T0, 0.11, false), { lot: { id: 'wealthy', at: T0, n: 1, took: '' }, fresh: true });
  assert.deepEqual(nextLot(null, T0, 0.9, false), { lot: { id: 'poor', at: T0, n: 1, took: '' }, fresh: true });
  for (const r of [0, 0.05, 0.11, 0.3, 0.45, 0.9, NaN, -1, 1]) assert.equal(nextLot(null, T0, r, false).lot!.id, drawOrigin(r));
});

test('24 小时内重开拿到的还是同一支；差 1 毫秒不出，刚满就出；时钟倒退按没满算', () => {
  const old = lot('debt', 'debt', T0, 3);
  for (const dt of [0, 1, 3600e3, REDRAW_MS - 1]) { const r = nextLot(old, T0 + dt, 0.11, false); assert.equal(r.lot, old, `过了 ${dt} 毫秒：回的就是原来那个对象`); assert.equal(r.fresh, false); }
  for (const dt of [-1, -3600e3, -REDRAW_MS * 30]) { const r = nextLot(old, T0 + dt, 0.11, false); assert.equal(r.lot, old, '时钟倒退不能换来新签'); assert.equal(r.fresh, false); }
  const a = nextLot(old, T0 + REDRAW_MS, 0.11, false);
  assert.deepEqual(a, { lot: { id: 'wealthy', at: T0 + REDRAW_MS, n: 4, took: '' }, fresh: true }, '刚满 24 小时：新抽一支，n 加一，took 清空');
  assert.notEqual(a.lot, old); assert.deepEqual(old, lot('debt', 'debt', T0, 3), '旧签那个对象不动，由调用的人换掉');
  assert.equal(nextLot(old, T0 + REDRAW_MS * 9, 0.9, false).lot!.id, 'poor');
  /* 新签也从它自己的时刻起算 24 小时 */
  const b = nextLot(a.lot, T0 + REDRAW_MS * 2 - 1, 0.9, false); assert.equal(b.lot, a.lot); assert.equal(b.fresh, false);
  assert.equal((nextLot(a.lot, T0 + REDRAW_MS * 2, 0.9, false).lot as Lot).n, 5);
});

test('有存档永远不出新签：有旧签回旧签，没有旧签给不出', () => {
  const old = lot('grad', '', T0, 1);
  for (const dt of [0, REDRAW_MS - 1, REDRAW_MS, REDRAW_MS * 400, -5]) for (const r of [0, 0.11, 0.9]) {
    const a = nextLot(old, T0 + dt, r, true); assert.equal(a.lot, old); assert.equal(a.fresh, false);
    assert.deepEqual(nextLot(null, T0 + dt, r, true), { lot: null, fresh: false }, '老玩家没有签的记录：给不出，客户端改用本机规则');
    assert.deepEqual(nextLot(undefined, T0 + dt, r, true), { lot: null, fresh: false });
  }
  /* 清掉存档以后（重开），满了 24 小时的那支才换 */
  assert.equal(nextLot(old, T0 + REDRAW_MS * 400, 0.11, false).fresh, true);
});

test('坏掉的记录当成没有签；钟坏了不出新签；本机那条只有 id 和 at 的记录也认', () => {
  for (const bad of [{}, 'poor', 42, [], { id: 'toString', at: T0 }, { id: '__proto__', at: T0 }, { id: 'poor' }, { id: 'poor', at: NaN }, { id: 'poor', at: '1' }, { id: 5, at: T0 }, { id: '', at: T0 }]) {
    const a = nextLot(junk(bad), T0, 0.11, false); assert.deepEqual(a, { lot: { id: 'wealthy', at: T0, n: 1, took: '' }, fresh: true }, JSON.stringify(bad));
    assert.deepEqual(nextLot(junk(bad), T0, 0.11, true), { lot: null, fresh: false }, JSON.stringify(bad));
    assert.equal(lotMark(junk(bad)), ''); assert.equal(takeLot(junk(bad), 'poor'), false); assert.equal(lotView(junk(bad), T0).id, '');
  }
  const old = lot('debt');
  for (const now of [NaN, Infinity, -Infinity]) { assert.deepEqual(nextLot(old, now, 0.11, false), { lot: old, fresh: false }); assert.deepEqual(nextLot(null, now, 0.11, false), { lot: null, fresh: false }); }
  /* 网页断线时用本机的记录调同一个函数：{ id, at, by, down } */
  const rec = { id: 'debt', at: T0, by: 'local', down: true };
  assert.equal(nextLot(rec, T0 + REDRAW_MS - 1, 0.11, false).lot, rec);
  assert.deepEqual(nextLot(rec, T0 + REDRAW_MS, 0.11, false), { lot: { id: 'wealthy', at: T0 + REDRAW_MS, n: 1, took: '' }, fresh: true });
  assert.deepEqual(rec, { id: 'debt', at: T0, by: 'local', down: true });
});

test('接下和放下：报白手起家记成放下；报抽出的那支记成接下；对不上的清掉标记', () => {
  const a = lot('wealthy');
  assert.equal(lotMark(a), '', '还没开局：不显示');
  assert.equal(takeLot(a, 'wealthy'), true); assert.equal(a.took, 'wealthy'); assert.equal(lotMark(a), 'wealthy'); assert.equal(lotView(a, T0).down, false);
  assert.equal(takeLot(a, 'wealthy'), false, '再报一遍一样的：没变'); assert.equal(a.took, 'wealthy');
  assert.equal(takeLot(a, 'grad'), true, '对不上：清掉标记'); assert.equal(a.took, ''); assert.equal(lotMark(a), '');
  assert.equal(takeLot(a, 'wealthy'), true, '没放下过的，对上了还能接'); assert.equal(lotMark(a), 'wealthy');
  assert.equal(takeLot(a, 'poor'), true, '报白手起家：记成放下'); assert.equal(a.took, 'poor'); assert.equal(lotMark(a), 'poor'); assert.equal(lotView(a, T0).down, true);
  assert.deepEqual({ id: a.id, at: a.at, n: a.n }, { id: 'wealthy', at: T0, n: 1 }, '只改 took，别的不动');
});

test('放下以后接不回来：再报原来那支、中间夹一次对不上的、报乱七八糟的，都还是放下', () => {
  for (const id of IDS.filter((x) => x !== 'poor')) {
    const a = lot(id); takeLot(a, 'poor'); assert.equal(lotMark(a), 'poor');
    assert.equal(takeLot(a, id), false, id + '：放下过的接不回来'); assert.equal(lotMark(a), 'poor');
    for (const w of ['grad', 'rich', 'wealthy', 'debt', '不存在', 'toString', '', undefined, null, 5, {}, []]) { takeLot(a, w); assert.equal(a.took, 'poor', `${id} 放下以后报 ${String(w)}`); }
    takeLot(a, id); assert.equal(lotMark(a), 'poor'); assert.equal(lotView(a, T0).down, true);
    /* 只有下一支新签才重新算 */
    const b = nextLot(a, T0 + REDRAW_MS, 0.11, false).lot as Lot; assert.equal(b.took, ''); assert.equal(lotMark(b), ''); assert.equal(lotView(b, T0 + REDRAW_MS).down, false);
  }
  /* 没放下过的，报乱七八糟的东西只是清掉标记，不会出错 */
  const c = lot('debt', 'debt'); for (const w of [undefined, null, 5, {}, [], 'toString', '__proto__']) { takeLot(c, 'debt'); assert.equal(takeLot(c, w), true); assert.equal(c.took, ''); }
  assert.equal(takeLot(null, 'poor'), false); assert.equal(takeLot(undefined, 'wealthy'), false);
});

test('给别人看的出身：不管怎么报，只可能是抽出的那支、白手起家或者不显示；放下过就一直是白手起家', () => {
  const wants = [...IDS, '乱报'];
  for (const id of IDS) {
    /* 每种签，把四次以内所有的报法都走一遍 */
    for (let code = 0; code < wants.length ** 4; code++) {
      const a = lot(id); let c = code, downed = false;
      for (let k = 0; k < 4; k++) {
        const w = wants[c % wants.length]; c = Math.floor(c / wants.length); takeLot(a, w);
        if (w === 'poor' && id !== 'poor') downed = true;
        const m = lotMark(a); assert.ok(m === id || m === 'poor' || m === '', `${id} 报 ${w} 以后显示成了 ${m}`);
        if (downed) assert.equal(m, 'poor', `${id} 放下以后又变了`);
        if (w === id && !downed) assert.equal(m, id); if (w !== id && w !== 'poor' && !downed) assert.equal(m, '');
        assert.equal(lotView(a, T0).down, downed);
      }
    }
  }
  /* 记录里的 took 被改成别的出身：不认 */
  assert.equal(lotMark(lot('debt', 'wealthy')), ''); assert.equal(lotMark(lot('poor', 'wealthy')), ''); assert.equal(lotMark(null), ''); assert.equal(lotMark(undefined), '');
  const t = lot('debt', 'wealthy'); takeLot(t, 'wealthy'); assert.equal(lotMark(t), '', '报一个没抽到的家里有矿，换不来标记');
});

test('回给客户端的样子：next 是抽的时刻加 24 小时；down 只在抽出的不是白手起家、记的是放下时为真', () => {
  assert.deepEqual(lotView(lot('debt', 'poor'), T0 + 7 * 3600e3), { id: 'debt', at: T0, next: T0 + REDRAW_MS, down: true, wait: 17 * 3600e3 });
  for (const id of IDS) for (const took of ['', id, 'poor', 'wealthy', '乱写']) {
    const v = lotView(lot(id, took), T0);
    assert.equal(v.id, id); assert.equal(v.at, T0); assert.equal(v.next, T0 + REDRAW_MS);
    assert.equal(v.down, id !== 'poor' && took === 'poor', `${id} / ${took}`);
  }
  assert.equal(lotView(lot('poor', 'poor'), T0).down, false, '抽到的就是白手起家：没有放下这回事');
  assert.deepEqual(lotView(null, T0), { id: '', at: 0, next: 0, down: false, wait: 0 }); assert.deepEqual(lotView(undefined, T0), { id: '', at: 0, next: 0, down: false, wait: 0 });
  /* wait：按调用的人的钟，离下一支还有多久；到了是 0，不会是负数 */
  const a = lot('grad');
  assert.equal(lotView(a, T0).wait, REDRAW_MS); assert.equal(lotView(a, T0 + REDRAW_MS - 1).wait, 1); assert.equal(lotView(a, T0 + REDRAW_MS).wait, 0); assert.equal(lotView(a, T0 + REDRAW_MS * 5).wait, 0);
  assert.equal(lotView(a, T0 - 1000).wait, REDRAW_MS + 1000, '时钟倒退：按没满算，等得更久'); assert.equal(lotView(a, NaN).wait, REDRAW_MS);
  /* 两头对得上：还要等的时候不出新签，等完了就出 */
  for (const dt of [0, 1, REDRAW_MS - 1, REDRAW_MS, REDRAW_MS + 1]) assert.equal(lotView(a, T0 + dt).wait === 0, nextLot(a, T0 + dt, 0.5, false).fresh, String(dt));
});
