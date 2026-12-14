// 钓鱼的算术（fishing.ts）：占比、提竿、遛鱼、鱼多长、卖多少，还有面板上的原话。
// 这里钉住的是对主人说过的几件事：占比写出来的和算的一样；上不上得来只看手；手最稳的人一个游戏小时也赚不到日结工的一半。
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS } from './data';
import { CAST, CATCHES, FIGHT, FISH_SPOT, FISH_TEXT, FREE_FUN, JUNK, LAND_FUN, TRASH_FUN, catchOf, caughtLine, fightProgress, fightShare, hookAt, hookOk, isEvening, junkLine, junkOf, landedLine, lengthOf, netPerCast, newCast, newFight, oddsLine, perfectNetPerHour, pickCatch, priceOf, sellLabel, shareOfLength, sizeText, skunkLine, soldLine, stepFight, type Catch, type CatchId, type Fight } from './fishing';

const by = (id: CatchId): Catch => catchOf(id)!;
/** 可以重放的随机数（和 layouts.ts 的 seeded 同一个写法），测试里每次都从同一个种子出发 */
const seeded = (seed: number) => { let s = seed; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; };
/** 照一个脚本遛到有结果为止（最多 120 秒，免得写错了死循环）。hold：看着张力决定按不按 */
function play(c: Catch, hold: (f: Fight, was: boolean) => boolean, seed: number, dt = 0.05): Fight {
  const rnd = seeded(seed); let f = newFight(c, rnd), held = false;
  for (let i = 0; f.out === 'on' && i < 120 / dt; i++) { held = hold(f, held); f = stepFight(f, dt, held, rnd); }
  return f;
}
/** “在绿段外就纠正”：高过绿段就松手，低于绿段就按住，在绿段里手不动 */
const correct = (f: Fight, was: boolean): boolean => (f.tension > FIGHT.green[1] ? false : f.tension < FIGHT.green[0] ? true : was);
/** 手最稳的人：一直把指针压在绿段中间 */
const steady = (f: Fight): boolean => f.tension < (FIGHT.green[0] + FIGHT.green[1]) / 2;

test('鱼获表：五种，数字和设计稿的表一样', () => {
  assert.deepEqual(CATCHES.map((c) => [c.id, c.name, c.day, c.eve, c.hook, c.fight, c.len, c.price, c.cook]), [
    ['tiny', 'Small Fry', 50, 38, 1.0, 4, [8, 14], 2, false],
    ['palm', 'Palm Fish', 30, 30, 0.9, 7, [15, 22], 6, false],
    ['jin', 'One-Pounder', 13, 20, 0.8, 10, [25, 38], 14, true],
    ['big', 'Big One', 4, 8, 0.6, 14, [40, 60], 25, true],
    ['junk', 'Junk', 3, 4, 1.2, 0, null, 0, false],
  ]);
  assert.deepEqual(JUNK, ['an old flip-flop', 'a plastic bag']);
  assert.equal(catchOf('palm')?.name, 'Palm Fish'); assert.equal(catchOf('shark'), undefined);
});

test('两列占比各自加起来是 100，而且夜里大的多、小的少', () => {
  assert.equal(CATCHES.reduce((a, c) => a + c.day, 0), 100);
  assert.equal(CATCHES.reduce((a, c) => a + c.eve, 0), 100);
  assert.ok(by('big').eve > by('big').day && by('jin').eve > by('jin').day && by('tiny').eve < by('tiny').day);
  for (const c of CATCHES) assert.ok(Number.isInteger(c.day) && Number.isInteger(c.eve) && c.day > 0 && c.eve > 0, c.id);
});

test('抛一竿：$3、半个游戏小时、娱乐 +8 社交 +2；上一条鱼娱乐 +4，放生和带走垃圾各 +2', () => {
  assert.deepEqual(CAST, { cost: 3, mins: 30, fun: 8, social: 2 });
  assert.equal(LAND_FUN, 4); assert.equal(FREE_FUN, 2); assert.equal(TRASH_FUN, 2);
});

test('傍晚到夜里是多伦多时间 18 点到早上 6 点', () => {
  for (const h of [18, 18.01, 21, 23.99, 0, 3, 5.99]) assert.equal(isEvening(h), true, String(h));
  for (const h of [6, 6.5, 9, 12, 17, 17.99]) assert.equal(isEvening(h), false, String(h));
});

test('pickCatch：0–1 上每一段落到对的鱼', () => {
  const ids = (u: number, eve: boolean) => pickCatch(u, eve).id;
  /* 白天的分界：50、80、93、97 */
  for (const [u, id] of [[0, 'tiny'], [0.25, 'tiny'], [0.4999, 'tiny'], [0.5, 'palm'], [0.7999, 'palm'], [0.8, 'jin'], [0.9299, 'jin'], [0.93, 'big'], [0.9699, 'big'], [0.97, 'junk'], [0.9999, 'junk']] as [number, CatchId][]) assert.equal(ids(u, false), id, `白天 ${u}`);
  /* 夜里的分界：38、68、88、96 */
  for (const [u, id] of [[0, 'tiny'], [0.3799, 'tiny'], [0.38, 'palm'], [0.6799, 'palm'], [0.68, 'jin'], [0.8799, 'jin'], [0.88, 'big'], [0.9599, 'big'], [0.96, 'junk'], [0.9999, 'junk']] as [number, CatchId][]) assert.equal(ids(u, true), id, `夜里 ${u}`);
  /* 把 0–1 均匀切成一万份：落到每种鱼的份数正好是表里的占比 */
  for (const eve of [false, true]) {
    const n: Record<string, number> = {}; for (let i = 0; i < 10000; i++) { const id = ids((i + 0.5) / 10000, eve); n[id] = (n[id] || 0) + 1; }
    for (const c of CATCHES) assert.equal(n[c.id], (eve ? c.eve : c.day) * 100, `${eve ? '夜里' : '白天'} ${c.id}`);
  }
});

test('pickCatch 只看那个随机数和白天黑夜：问多少次、先问什么都一样；出了界的数也有着落', () => {
  const first = [0.1, 0.6, 0.85, 0.95, 0.99].map((u) => pickCatch(u, false).id);
  for (let k = 0; k < 50; k++) pickCatch((k * 0.37) % 1, k % 2 === 0); /* 中间插着问别的 */
  assert.deepEqual([0.1, 0.6, 0.85, 0.95, 0.99].map((u) => pickCatch(u, false).id), first);
  assert.deepEqual(first, ['tiny', 'palm', 'jin', 'big', 'junk']);
  assert.equal(pickCatch(1, false).id, 'junk'); assert.equal(pickCatch(7, true).id, 'junk');
  assert.equal(pickCatch(-1, false).id, 'tiny'); assert.equal(pickCatch(NaN, true).id, 'tiny');
});

test('newCast：等 2–6 秒；假动 0–2 次，不贴着开头，离真咬钩和彼此都隔 0.8 秒以上', () => {
  const seen = new Set<number>(); let lo = 9, hi = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const c = newCast(seeded(seed)); seen.add(c.fakes.length); lo = Math.min(lo, c.wait); hi = Math.max(hi, c.wait);
    assert.ok(c.wait >= 2 && c.wait <= 6, `种子 ${seed}：等 ${c.wait} 秒`);
    assert.ok(c.fakes.length <= 2);
    c.fakes.forEach((t, k) => {
      assert.ok(t >= 0.5 - 1e-9, `种子 ${seed}：第 ${k} 次假动在 ${t} 秒，太早`);
      assert.ok(t <= c.wait - 0.8 + 1e-9, `种子 ${seed}：第 ${k} 次假动在 ${t} 秒，离真咬钩（${c.wait}）太近`);
      if (k) assert.ok(t - c.fakes[k - 1] >= 0.8 - 1e-9, `种子 ${seed}：两次假动只隔 ${t - c.fakes[k - 1]} 秒`);
    });
  }
  assert.deepEqual([...seen].sort(), [0, 1, 2]); /* 三种次数都出现过 */
  assert.ok(lo < 2.3 && hi > 5.7, `等口的时间没铺满 2–6 秒：${lo}–${hi}`);
  /* 同样的随机数，同样的一竿 */
  assert.deepEqual(newCast(seeded(42)), newCast(seeded(42)));
  /* 最短的那种（只等 2 秒）放不下两次假动：只给一次 */
  const seq = (list: number[]) => { let i = 0; return () => list[i++ % list.length]; };
  const short = newCast(seq([0, 0.99, 0.99, 0.99])); assert.equal(short.wait, 2); assert.equal(short.fakes.length, 1); assert.ok(short.fakes[0] <= 1.2 + 1e-9);
  const long = newCast(seq([0.999999, 0.99, 0, 0])); assert.equal(long.fakes.length, 2); assert.deepEqual(long.fakes.map((t) => +t.toFixed(3)), [0.5, 1.3]);
  assert.deepEqual(newCast(seq([0.5, 0])).fakes, []);
});

test('提竿：浮漂沉下去以后、在这种鱼的窗口里才算数', () => {
  for (const c of CATCHES) {
    assert.equal(hookAt(c, -0.01), 'early', c.id); assert.equal(hookAt(c, -3), 'early', c.id);
    assert.equal(hookAt(c, 0), 'ok', c.id); assert.equal(hookAt(c, c.hook / 2), 'ok', c.id); assert.equal(hookAt(c, c.hook), 'ok', c.id);
    assert.equal(hookAt(c, c.hook + 0.01), 'late', c.id); assert.equal(hookAt(c, 99), 'late', c.id);
    assert.equal(hookAt(c, NaN), 'early', c.id);
    assert.equal(hookOk(c, c.hook / 2), true); assert.equal(hookOk(c, -0.2), false); assert.equal(hookOk(c, c.hook + 0.2), false);
  }
  /* 大货的窗口最短，杂物的最长 */
  assert.equal(hookOk(by('big'), 0.7), false); assert.equal(hookOk(by('tiny'), 0.7), true); assert.equal(hookOk(by('junk'), 1.2), true);
});

test('遛鱼的数：收线 +38、放线 −30、猛拽 +12（1.2–2.2 秒一次）、绿段 35–70、断线 90 / 0.6 秒、脱钩 15 / 1.2 秒', () => {
  assert.deepEqual(FIGHT, { start: 50, reel: 38, slack: 30, yank: 12, yankMin: 1.2, yankMax: 2.2, green: [35, 70], snapAt: 90, snapSecs: 0.6, slipAt: 15, slipSecs: 1.2, maxDt: 0.05 });
  /* 一步：按住 0.05 秒涨 1.9，松开掉 1.5；没到猛拽的时候不多不少 */
  const f0 = newFight(by('palm'), () => 0.999999); assert.equal(f0.out, 'on'); assert.equal(f0.tension, 50); assert.ok(Math.abs(f0.yank - 2.2) < 1e-4);
  const up = stepFight(f0, 0.05, true, () => 0), down = stepFight(f0, 0.05, false, () => 0);
  assert.ok(Math.abs(up.tension - 51.9) < 1e-9); assert.ok(Math.abs(down.tension - 48.5) < 1e-9);
  assert.equal(f0.tension, 50); assert.equal(f0.t, 0); /* 传进去的那个没被改 */
  assert.ok(Math.abs(up.t - 0.05) < 1e-12 && Math.abs(up.green - 0.05) < 1e-12);
  /* 进度条：巴掌鱼要遛 7 秒，在绿段里待了 3.5 秒就是一半；一步没走是 0 */
  assert.equal(fightProgress(f0), 0); assert.equal(fightShare(f0), 0); assert.equal(fightProgress({ ...f0, t: 5, green: 3.5 }), 0.5); assert.equal(fightShare({ ...f0, t: 5, green: 3.5 }), 0.7);
  /* 猛拽：随机数是 0 时每 1.2 秒一次，每次比“只算收放线”多出 12 */
  let f = newFight(by('big'), () => 0), yanks = 0;
  for (let i = 0; i < 60; i++) { const before = f.tension, held = f.tension < 50; f = stepFight(f, 0.05, held, () => 0); if (f.tension - before > 5) { yanks++; assert.ok(Math.abs(f.tension - before - (held ? 1.9 : -1.5) - 12) < 1e-9); } }
  assert.equal(yanks, 2); /* 3 秒里拽了两次：第 1.2 秒和第 2.4 秒 */
  /* 随机数顶到头时是 2.2 秒一次 */
  f = newFight(by('big'), () => 0.999999); yanks = 0;
  for (let i = 0; i < 60; i++) { const before = f.tension; f = stepFight(f, 0.05, f.tension < 50, () => 0.999999); if (f.tension - before > 5) yanks++; }
  assert.equal(yanks, 1);
});

test('照“在绿段外就纠正”去遛：四种鱼都上得了岸，杂物不用遛', () => {
  for (const c of CATCHES) for (let seed = 1; seed <= 40; seed++) {
    const f = play(c, correct, seed);
    assert.equal(f.out, 'land', `${c.id} 种子 ${seed}:${f.out}，张力 ${f.tension}`);
    if (c.fight) { assert.ok(f.green >= c.fight - 1e-6 && f.t >= c.fight - 1e-6); assert.ok(fightShare(f) > 0.6 && fightShare(f) <= 1, `${c.id} 份额 ${fightShare(f)}`); assert.equal(fightProgress(f), 1); }
  }
  const junk = newFight(by('junk'), seeded(1)); assert.equal(junk.out, 'land'); assert.equal(junk.t, 0); assert.equal(fightProgress(junk), 1);
  assert.equal(stepFight(junk, 0.05, true, seeded(1)), junk); /* 已经有结果：原样返回 */
});

test('手最稳的人（指针一直压在绿段中间）：份额是 1，鱼是最长的、最贵的', () => {
  for (const c of CATCHES.filter((x) => x.fight)) for (let seed = 1; seed <= 20; seed++) {
    const f = play(c, steady, seed);
    assert.equal(f.out, 'land', `${c.id} 种子 ${seed}`); assert.equal(fightShare(f), 1);
    assert.ok(f.t < c.fight + 0.2, `${c.id}：遛了 ${f.t} 秒，比要的 ${c.fight} 秒多出太多`);
    assert.equal(lengthOf(c, fightShare(f)), c.len![1]);
  }
});

test('一直按住一定断线；一直不按一定脱钩（不管鱼什么时候拽）', () => {
  const rnds = [() => 0, () => 0.5, () => 0.999999];
  for (const c of CATCHES.filter((x) => x.fight)) {
    for (let seed = 1; seed <= 40; seed++) { assert.equal(play(c, () => true, seed).out, 'snap', `${c.id} 按住 种子 ${seed}`); assert.equal(play(c, () => false, seed).out, 'slip', `${c.id} 不按 种子 ${seed}`); }
    for (const rnd of rnds) for (const held of [true, false]) {
      let f = newFight(c, rnd); for (let i = 0; f.out === 'on' && i < 2400; i++) f = stepFight(f, 0.05, held, rnd);
      assert.equal(f.out, held ? 'snap' : 'slip', `${c.id} ${held ? '按住' : '不按'}`);
      assert.ok(f.t < 6, `${c.id}:${f.t} 秒才出结果`); assert.ok(f.green < c.fight);
    }
  }
  /* 断线要连着 0.6 秒：绷到 90 以上只有 0.5 秒就松手，不断 */
  let f: Fight = { ...newFight(by('big'), () => 0.999999), tension: 95 };
  for (let i = 0; i < 10; i++) f = stepFight(f, 0.05, true, () => 0.999999);
  assert.equal(f.out, 'on'); assert.ok(f.over > 0.45);
  f = stepFight({ ...f, tension: 91 }, 0.05, false, () => 0.999999); assert.equal(f.over, 0); assert.equal(f.out, 'on'); /* 掉回 90 以下：重新数 */
});

test('手机掉帧不冤枉人：一步最多按 0.05 秒算；不往回走的时间', () => {
  const f0: Fight = { ...newFight(by('big'), () => 0.999999), tension: 89 };
  const f1 = stepFight(f0, 5, true, () => 0.999999); /* 卡了 5 秒的一帧 */
  assert.equal(f1.out, 'on'); assert.ok(Math.abs(f1.t - 0.05) < 1e-12); assert.ok(Math.abs(f1.tension - 90.9) < 1e-9);
  assert.equal(stepFight(f0, 0, true, () => 0), f0); assert.equal(stepFight(f0, -1, true, () => 0), f0); assert.equal(stepFight(f0, NaN, true, () => 0), f0);
  /* 画得快（每步 1/120 秒）和画得慢（每步 0.05 秒）结果是一回事：纠正着遛都能上岸 */
  for (const dt of [1 / 120, 1 / 60, 1 / 30, 0.05]) assert.equal(play(by('big'), correct, 7, dt).out, 'land', `dt ${dt}`);
});

test('鱼多长：落在表里的范围内，份额越大越长；杂物没有长度', () => {
  for (const c of CATCHES.filter((x) => x.len)) {
    const [a, b] = c.len!; let last = 0;
    assert.equal(lengthOf(c, 0), a); assert.equal(lengthOf(c, 1), b);
    for (let i = 0; i <= 100; i++) { const cm = lengthOf(c, i / 100); assert.ok(Number.isInteger(cm) && cm >= a && cm <= b, `${c.id} ${cm}`); assert.ok(cm >= last); last = cm; }
    assert.equal(lengthOf(c, -3), a); assert.equal(lengthOf(c, 9), b); assert.equal(lengthOf(c, NaN), a);
    assert.ok(Math.abs(shareOfLength(c, lengthOf(c, 0.5)) - 0.5) < 0.08); assert.equal(shareOfLength(c, a), 0); assert.equal(shareOfLength(c, b), 1);
  }
  assert.equal(lengthOf(by('junk'), 1), 0); assert.equal(shareOfLength(by('junk'), 20), 0);
  assert.equal(sizeText(18), '18 cm'); assert.equal(sizeText(lengthOf(by('big'), 1)), '60 cm');
});

test('卖多少：基础价 × 0.8–1.1，整块钱；份额越大越贵；最贵的一条二十几块；杂物不收', () => {
  assert.deepEqual(CATCHES.map((c) => [priceOf(c, 0), priceOf(c, 1)]), [[2, 2], [5, 7], [11, 15], [20, 28], [0, 0]]);
  for (const c of CATCHES.filter((x) => x.price)) {
    let last = 0; for (let i = 0; i <= 100; i++) { const p = priceOf(c, i / 100); assert.ok(Number.isInteger(p) && p >= 1); assert.ok(p >= last, `${c.id} 份额 ${i}%:${p} < ${last}`); assert.ok(p >= c.price * 0.8 - 0.5 && p <= c.price * 1.1 + 0.5); last = p; }
  }
  for (const id of ['palm', 'jin', 'big'] as CatchId[]) assert.ok(priceOf(by(id), 1) > priceOf(by(id), 0), id);
  assert.ok(Math.max(...CATCHES.map((c) => priceOf(c, 1))) < 30);
  /* 设计稿里的例子：18 厘米的巴掌鱼卖 $6 */
  assert.equal(priceOf(by('palm'), shareOfLength(by('palm'), 18)), 6);
});

test('算账：手最稳的人一个游戏小时净赚不超过 13，夜里比白天多，而且不到日结工的一半', () => {
  const day = perfectNetPerHour(false), night = perfectNetPerHour(true);
  assert.ok(day > 0 && night > day && night <= 13, `白天 ${day}，夜里 ${night}`);
  /* 设计稿手算的是白天约 6.4、夜里约 10.2 */
  assert.ok(Math.abs(day - 6.4) < 0.15, `白天 ${day}`); assert.ok(Math.abs(night - 10.2) < 0.15, `夜里 ${night}`);
  /* 日结工：6 小时 $130（数字在 data.ts 那件事的说明里；它要是改了，这里跟着红） */
  assert.equal(ACTS.temp.mins, 360); assert.ok(ACTS.temp.sub.includes('$130'));
  assert.ok(night < 130 / 6 / 2, `夜里 ${night} 不到日结工每小时 ${(130 / 6).toFixed(1)} 的一半`);
  /* 一般的手（十竿上六竿、长度中等）：夜里一竿净赚一块多，白天几乎打平 */
  const soDay = netPerCast(false, 0.6, 0.5), soNight = netPerCast(true, 0.6, 0.5);
  assert.ok(soNight > 1 && soNight < 2, `夜里 ${soNight}`); assert.ok(soDay > 0 && soDay < 0.6, `白天 ${soDay}`);
  /* 一条都上不来：每竿正好亏掉饵钱，不会更多 */
  assert.equal(netPerCast(true, 0, 1), -CAST.cost);
  /* 最好的一竿（夜里的大货遛到最长）也只是二十几块，一竿的输赢有上限 */
  assert.equal(Math.max(...CATCHES.map((c) => priceOf(c, 1))) - CAST.cost, 25);
});

test('面板上的原话，一字不差', () => {
  assert.deepEqual(FISH_TEXT, {
    title: '🎣 Harbourfront Fishing Deck · One rod each',
    before: 'Bait is $3 a portion, one per cast (the rod is borrowed from the stand). A cast takes about half an hour.',
    tips: 'Bigger fish come out from evening into the night. Landing one is up to your hands: lift the rod once the float sinks, and keep the line neither too tight nor too slack.',
    cast: 'Cast $3', broke: 'Not enough for bait',
    wait: 'Waiting for a bite…', early: 'Too early. The fish hadn\'t taken it yet.', late: 'Too slow. The bait\'s all gone.',
    bite: 'A bite!', hook: 'Lift rod',
    fight: 'Hold to reel in, release to let line out: keep the needle in the green zone.',
    snap: 'Too tight. The line snapped.', slip: 'Too slack. It slipped the hook.',
    cook: 'Take home to cook', cooked: 'Cleaned and bagged. It\'ll come in handy when you cook at home.', full: 'Your food storage at home is full',
    free: 'Release it', freed: 'You let it go. A flick of the tail and it was gone.',
    bin: 'Take it to a bin', binned: 'You took it with you. One less piece of garbage in the lake.',
    skunk: 'Skunked. The fish off the deck are small; what you really caught was the afternoon.',
    save: 'Save as image',
  });
  assert.equal(FISH_SPOT, 'Harbourfront Fishing Deck');
  assert.equal(landedLine(by('palm'), 18), 'You caught a Palm Fish, 18 cm!');
  assert.equal(sellLabel(6), 'Sell to the tackle stand $6'); assert.equal(soldLine(6), 'The tackle stand owner weighed it: $6.');
  assert.equal(junkLine(junkOf(0)), 'You reeled in an old flip-flop.'); assert.equal(junkLine(junkOf(0.99)), 'You reeled in a plastic bag.'); assert.equal(junkOf(1), 'a plastic bag'); assert.equal(junkOf(NaN), 'an old flip-flop');
  /* 只有一斤货和大货能带回家做菜 */
  assert.deepEqual(CATCHES.filter((c) => c.cook).map((c) => c.id), ['jin', 'big']);
});

test('占比那句话里的数字和表一致', () => {
  assert.equal(oddsLine(false), 'Likely biting now: Small Fry 50% · Palm Fish 30% · One-Pounder 13% · Big One 4% · Junk 3%');
  assert.equal(oddsLine(true), 'Likely biting now: Small Fry 38% · Palm Fish 30% · One-Pounder 20% · Big One 8% · Junk 4%');
  for (const eve of [false, true]) {
    const nums = [...oddsLine(eve).matchAll(/(\d+)%/g)].map((m) => +m[1]);
    assert.deepEqual(nums, CATCHES.map((c) => (eve ? c.eve : c.day))); assert.equal(nums.reduce((a, b) => a + b, 0), 100);
  }
});

test('“空军”那句：抛了三竿以上、一条鱼没上才说', () => {
  assert.equal(skunkLine(3, 0), 'Skunked. The fish off the deck are small; what you really caught was the afternoon.'); assert.equal(skunkLine(9, 0), FISH_TEXT.skunk);
  assert.equal(skunkLine(2, 0), null); assert.equal(skunkLine(0, 0), null); assert.equal(skunkLine(3, 1), null); assert.equal(skunkLine(12, 5), null);
});

test('“你钓到过”那一行：只列钓到过的鱼，按表的顺序，杂物不算', () => {
  assert.equal(caughtLine({ tiny: 12, palm: 3 }), 'You\'ve caught: Small Fry 12 · Palm Fish 3');
  assert.equal(caughtLine({ big: 1, tiny: 2, junk: 9, jin: 0 }), 'You\'ve caught: Small Fry 2 · Big One 1');
  assert.equal(caughtLine({}), ''); assert.equal(caughtLine({ junk: 4 }), '');
});

test('每句话里没有真鱼名，没有赌的说法，也不写没核实过的规定', () => {
  const all = [...Object.values(FISH_TEXT), FISH_SPOT, ...JUNK, ...JUNK.map(junkLine), oddsLine(false), oddsLine(true), sellLabel(6), soldLine(6), caughtLine({ tiny: 1, palm: 1, jin: 1, big: 1 }),
    ...CATCHES.map((c) => c.name), ...CATCHES.filter((c) => c.len).map((c) => landedLine(c, c.len![0]))];
  assert.ok(all.length > 40);
  for (const s of all) {
    assert.equal(typeof s, 'string'); assert.ok(s.length > 0 && s.length <= 180, s);
    assert.ok(!/grouper|bass|bream|mullet|carp|catfish|tilapia|perch|pike|trout|salmon|walleye|pomfret|croaker|\beel|squid|shrimp|crab/i.test(s), `真鱼名：${s}`);
    assert.ok(!/gambl|\bbets?\b|wager|stake|jackpot|payout|prize|lottery|\bluck/i.test(s), `像赌的说法：${s}`);
    assert.ok(!/\bfine[sd]?\b|penalt|opening hours|deadline|expir|closed season|\d\s*(o'clock|a\.?m\.?|p\.?m\.?)\b/i.test(s), `没核实的规定：${s}`);
    assert.ok(!/undefined|NaN|null/.test(s), s);
  }
  /* 核实过的只有这三件：南桥能钓、北桥禁钓（那句在场所的卡上，不在这里）、一人一杆 */
  assert.ok(FISH_TEXT.title.includes('Harbourfront Fishing Deck') && FISH_TEXT.title.includes('One rod each'));
});
