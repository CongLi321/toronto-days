// 家里给的不算（headStart.ts）：每种出身开局时家里给了多少钱。“第一桶金”“十万元户”要减掉它。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTS } from './data';
import { ORIGINS, ORIGIN_ORDER } from './origins';
import { startCashOf } from './originCard';
import { headStart } from './headStart';

test('五种出身家里给的钱：白手起家 0、应届 4,000、背债 0、有点底 16,000、有矿 60,000', () => {
  assert.equal(headStart('poor'), 0); assert.equal(headStart('grad'), 4000); assert.equal(headStart('debt'), 0); assert.equal(headStart('rich'), 16000); assert.equal(headStart('wealthy'), 60000);
  assert.deepEqual(Object.keys(ORIGINS).sort(), ['debt', 'grad', 'poor', 'rich', 'wealthy'], '加了新出身的话，这里要补上它家里给多少');
});

test('认不出的出身（老存档、坏掉的字符串）算 0，结果和原来一样', () => {
  for (const bad of ['', 'toString', 'constructor', '__proto__', 'hasOwnProperty', '不存在', 'WEALTHY', ' wealthy']) assert.equal(headStart(bad), 0, JSON.stringify(bad));
});

test('和开局的钱对得上：开局的现金减掉家里给的，剩下的不会比白手起家在同一个落脚点多', () => {
  for (const id of ORIGIN_ORDER) for (const st of Object.keys(STARTS)) {
    const own = startCashOf(id, st) - headStart(id), poor = startCashOf('poor', st);
    if (id === 'debt') assert.equal(own, poor - 1200, 'The tool down payment is a starting expense.');
    else if (ORIGINS[id].home === null) assert.equal(own, poor, `${id} 在 ${st}：自己选落脚点的，减掉以后正好是落脚点那笔钱`);
    else assert.equal(own, 0, `${id}：住处和钱都是家里给的，减掉以后是 0`);
    assert.ok(own >= 0 && own <= 3000 && own < 10000, '谁也不会一落地就“靠自己”过万');
  }
  /* 家里给的只可能是整笔的钱，不会是负数 */
  for (const id of ORIGIN_ORDER) assert.ok(Number.isInteger(headStart(id)) && headStart(id) >= 0, id);
});
