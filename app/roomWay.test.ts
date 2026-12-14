// 自己的小人在屋里走的路：每间屋、每个能用的点，从平常站的空位走过去，一路不穿家具、不穿站着的人；直线走得通就还是直线；照着路走，头尾对得上。
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_REFS } from './venues';
import { roomPlan, type RoomPlan } from './venueRooms';
import { dressPlan } from './roomDress';
import { spotsOf, visitorSpots } from './roomUse';
import { BODY, BODY_TIGHT, END_FREE, alongWay, freeOf, wayLen, wayOf, type P2 } from './roomWay';

const name = (p: RoomPlan) => p.kind + (p.v ? '/' + p.v : '');
/** 这条路上（两头 END_FREE 以内不算）第一个站不下人的地方；都站得下返回 null */
function firstBad(plan: RoomPlan, w: readonly P2[], people: RoomPlan['stand'], body = BODY): [number, number] | null {
  const free = freeOf(plan, people, body), a = w[0], b = w[w.length - 1];
  for (let i = 1; i < w.length; i++) {
    const p = w[i - 1], q = w[i], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05));
    for (let k = 0; k <= n; k++) {
      const x = p[0] + ((q[0] - p[0]) * k) / n, z = p[1] + ((q[1] - p[1]) * k) / n;
      if (Math.hypot(x - a[0], z - a[1]) < END_FREE || Math.hypot(x - b[0], z - b[1]) < END_FREE) continue;
      if (!free(x, z)) return [+x.toFixed(2), +z.toFixed(2)];
    }
  }
  return null;
}

test('每间屋（配色 0、1，和装扮过的三种）、每个能用的点：从平常站的空位走过去，一路不穿落地的家具；绝大多数也不穿站着的人（屋里的人全站满来算）', () => {
  const bad: string[] = [], rubs: string[] = []; let ways = 0, bent = 0;
  /* 原样的配色 0、1，加上画面里真用的装扮过的三种（会左右对调、多几件摆设，见 roomDress.ts） */
  for (const r of ROOM_REFS) for (const seed of [0, 1, -1, -2, -3]) {
    const plan: RoomPlan = seed >= 0 ? roomPlan(r, seed) : dressPlan(r, -seed - 1), home = visitorSpots(plan, 1)[0]; if (!home) continue;
    const people = [...plan.stand, ...plan.extras];
    for (const sp of spotsOf(plan)) {
      const w = wayOf(plan, home, sp.at, people); ways++; if (w.length > 2) bent++;
      assert.deepEqual(w[0], [home[0], home[1]], `${name(plan)} 第 ${sp.i} 个点：路的头不是平常站的地方`);
      assert.deepEqual(w[w.length - 1], [sp.at[0], sp.at[1]], `${name(plan)} 第 ${sp.i} 个点：路的尾不是用家具时站的地方`);
      const tag = `${name(plan)}#${seed} 第 ${sp.i} 个点（${sp.thing.n})`;
      const at = firstBad(plan, w, [], BODY_TIGHT); if (at) bad.push(`${tag}在 ${at.join(',')}`);
      else if (firstBad(plan, w, people)) rubs.push(tag); /* 过道被人堵死、或者窄得只能侧身挤过去的：从人身边擦过、贴着家具走，不算穿 */
    }
  }
  assert.ok(ways > 100, `一共只量了 ${ways} 条路`);
  assert.ok(bent > 0, '一条拐弯的路都没有：直线走不通的时候没有绕');
  assert.deepEqual(bad, [], `这些路穿过了家具：\n${bad.join('\n')}`);
  assert.ok(rubs.length * 10 <= ways, `擦着人、贴着家具走的路太多了（${rubs.length} / ${ways}): \n${rubs.join('\n')}`);
});

test('直线走得通就是直线；照着路走，头尾和全长对得上', () => {
  const empty: RoomPlan = { ...roomPlan(ROOM_REFS[0], 0), items: [], stand: [], extras: [], movers: [] };
  assert.deepEqual(wayOf(empty, [-2, 1], [2, -1]), [[-2, 1], [2, -1]]);
  const w: P2[] = [[0, 0], [3, 0], [3, 4]];
  assert.equal(wayLen(w), 7);
  assert.deepEqual(alongWay(w, 0), { x: 0, z: 0, dx: 3, dz: 0 });
  assert.deepEqual(alongWay(w, 1), { x: 3, z: 4, dx: 0, dz: 4 });
  const mid = alongWay(w, 5 / 7); assert.ok(Math.abs(mid.x - 3) < 1e-9 && Math.abs(mid.z - 2) < 1e-9 && mid.dz === 4, JSON.stringify(mid));
});
