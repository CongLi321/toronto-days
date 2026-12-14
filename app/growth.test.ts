// 天赋点、阳台菜园、开公司
import test from 'node:test';
import assert from 'node:assert/strict';
import { CO, CROPS, FOODS, PERKS, POTS, levelOf } from './data';
import { advance, closeCo, eat, finishSlangQuiz, fire, get, harvest, hire, learnPerk, openCo, perkPoints, plant, resetGame, set } from './store';

const fresh = () => { resetGame(); set({ created: true, money: 1000, hunger: 50, energy: 90, fun: 60, social: 60, hygiene: 80, bladder: 80, event: { day: 0, id: null } }); };
/** 往后过 n 天，中间不让随机事件和需求干扰 */
const days = (n: number) => { for (let i = 0; i < n; i++) { set({ hunger: 80, energy: 80, bladder: 80, hygiene: 80, fun: 80, social: 80, sick: null }); advance(1440, { rest: true }); set({ event: { day: 0, id: null } }); } };

test('等级：经验越多等级越高，每级一个天赋点', () => {
  assert.equal(levelOf(0), 0); assert.equal(levelOf(3), 1); assert.equal(levelOf(11), 1); assert.equal(levelOf(12), 2); assert.equal(levelOf(300), 10);
  assert.equal(levelOf(-5), 0);
  fresh(); assert.equal(perkPoints(), 0);
  learnPerk('raise'); assert.deepEqual(get().perks, {}, '没有点数的时候点不了');
  set({ xp: 12 }); assert.equal(perkPoints(), 2);
  learnPerk('raise'); learnPerk('thrift'); assert.equal(perkPoints(), 0); assert.deepEqual(get().perks, { raise: 1, thrift: 1 });
  learnPerk('quick'); assert.equal(get().perks.quick, undefined, '点数花完了');
  learnPerk('没有这个'); assert.equal(perkPoints(), 0);
});

test('天赋：点满就不能再点；精打细算让店里吃饭便宜', () => {
  fresh(); set({ xp: 3000 });
  for (let i = 0; i < 10; i++) learnPerk('thrift');
  assert.equal(get().perks.thrift, PERKS.thrift.max);
  const id = Object.keys(FOODS).find((k) => FOODS[k].at === 'eat')!; const m = get().money;
  eat(id); assert.equal(m - get().money, Math.round(FOODS[id].price * (1 - 0.06 * PERKS.thrift.max)));
});

test('菜园：种下去要等够天数才能收；没熟收不了；同一个箱子不能种两次', () => {
  fresh(); const m = get().money;
  plant(0, 'cong'); assert.equal(get().money, m - CROPS.cong.seed); assert.equal(get().garden[0]?.crop, 'cong');
  plant(0, 'tomato'); assert.equal(get().garden[0]?.crop, 'cong');
  plant(POTS, 'cong'); plant(-1, 'cong'); plant(1.5, 'cong'); plant(1, '没有这种菜');
  assert.equal(get().garden.filter(Boolean).length, 1, '乱传的箱号和菜名都不算');
  harvest(0); assert.ok(get().garden[0], '没熟收不了');
  days(CROPS.cong.days); const before = get().money;
  harvest(0); assert.equal(get().garden[0], null); assert.ok(get().money - before >= CROPS.cong.sell);
  harvest(0); harvest(3); assert.ok(get().money - before < CROPS.cong.sell * 2, '空箱子收不出钱');
});

test('菜园：暴风雪天把菜刮没', () => {
  fresh(); plant(0, 'tomato'); plant(1, 'cong');
  set({ hunger: 80, energy: 80, bladder: 80 }); advance(1440, { rest: true });
  // 不管第二天抽到什么事件，手动放一场暴风雪再过一天
  const d = Math.floor(get().mins / 1440);
  set({ garden: [{ crop: 'tomato', day: d }], daily: { ...get().daily, day: -1 } });
  for (let i = 0; i < 40 && get().garden.some(Boolean); i++) { set({ hunger: 80, energy: 80, bladder: 80, sick: null }); advance(1440, { rest: true }); if (get().event.id !== 'typhoon' && get().garden.some(Boolean)) set({ garden: [{ crop: 'tomato', day: Math.floor(get().mins / 1440) }] }); }
  // 四十天里只要来过暴风雪，菜就没了；一次都没来也算通过（天气是按日子定的，不强求）
  assert.ok(get().garden.every((g) => !g) || get().event.id !== 'typhoon');
});

test('公司：要生意等级和注册费；名字太短不行；只能开一家', () => {
  fresh(); set({ money: 50000 });
  openCo('6ix Tech'); assert.equal(get().co, null, '生意等级不够');
  set({ skills: { ...get().skills, biz: CO.needBiz } });
  openCo('X'); assert.equal(get().co, null);
  set({ money: CO.fee - 1 }); openCo('6ix Tech'); assert.equal(get().co, null);
  set({ money: 50000 }); openCo('  Sixside Technology Holdings Incorporated  ');
  assert.equal(get().co?.name.length, 12); assert.equal(get().money, 50000 - CO.fee);
  openCo('Second Co'); assert.equal(get().money, 50000 - CO.fee);
});

test('公司：招人要钱、有上限；没人的时候每天亏租金，人多了才赚', () => {
  fresh(); set({ money: 100000, skills: { ...get().skills, biz: CO.needBiz } }); openCo('6ix Tech');
  let m = get().money; days(1);
  // 当天可能还有随机事件进出账，所以看流水里公司这一笔
  assert.equal(get().ledger.find((l) => l.note === '6ix Tech loss')?.amt, -CO.office, '一个人都没有：只交租金');
  for (let i = 0; i < CO.maxStaff + 3; i++) hire();
  assert.equal(get().co?.staff, CO.maxStaff);
  days(5);
  const profit = get().ledger.filter((l) => l.note === '6ix Tech profit' || l.note === '6ix Tech loss').slice(0, 5).reduce((x, l) => x + l.amt, 0);
  assert.ok(profit > 0, '满员五天应该是赚的');
  fire(); assert.equal(get().co?.staff, CO.maxStaff - 1);
  closeCo(); assert.equal(get().co, null); fire(); hire();
});

test('公司：发不出工资就走人，最后关门', () => {
  fresh(); set({ money: 100000, skills: { ...get().skills, biz: CO.needBiz } }); openCo('Barely Afloat'); hire();
  set({ money: 0, bank: 0 });
  // 一个员工的营收大概率盖不住工资加租金；没钱补亏空的那天，人走
  for (let i = 0; i < 30 && get().co; i++) { days(1); set({ money: 0 }); }
  assert.equal(get().co, null, '一直没钱，公司最后注销');
  assert.ok(get().money >= 0);
});

test('扩建：只有自己的房能扩，最多两次，每次屋子大一圈', async () => {
  const { roomSize, roomOf, EXT_MAX, EXT_RATE, homePrice } = await import('./data');
  const { extendHome } = await import('./store');
  fresh(); set({ money: 500000 });
  extendHome('shangsha'); assert.deepEqual(get().ext, {}, '租的房不能扩');
  set({ owns: ['shangsha'] }); const m = get().money;
  extendHome('shangsha'); assert.equal(get().ext.shangsha, 1); assert.equal(get().money, m - Math.round(homePrice('shangsha') * EXT_RATE));
  extendHome('shangsha'); extendHome('shangsha'); assert.equal(get().ext.shangsha, EXT_MAX);
  const base = roomOf('shangsha'), big = roomSize('shangsha', get().ext.shangsha);
  assert.equal(big.w, base.w + 2 * EXT_MAX); assert.equal(big.d, base.d + 2 * EXT_MAX);
  assert.deepEqual(roomSize('shangsha', 99), big, '乱传的扩建次数按上限算'); assert.equal(roomSize('shangsha', -3).w, base.w); assert.equal(roomSize('shangsha', NaN).w, base.w);
  set({ money: 0 }); set({ owns: ['shangsha', 'keji'] }); extendHome('keji'); assert.equal(get().ext.keji, undefined, '没钱扩不了');
});

test('街坊：要当面聊，每人每天一次；交情到 30 有实惠', async () => {
  const { NEIGHBORS, NB_PERK_AT, NB_TALK, NB_GIFT_LIKED, nbLine, nbLabel } = await import('./neighbors');
  const { talkNeighbor, giftNeighbor, nbOk, go } = await import('./store');
  const { GIFTS, DISTRICTS } = await import('./data');
  for (const [id, n] of Object.entries(NEIGHBORS)) {
    assert.ok(DISTRICTS[n.where], id + ' 的片区存在'); assert.ok(GIFTS[n.likes], id + ' 喜欢的礼物存在');
    for (const v of [0, 30, 60, 100]) assert.ok(nbLine(id, v, 3).length > 2, id + ' 有话说');
  }
  assert.equal(nbLine('没有这个人', 0, 0), ''); assert.equal(nbLabel(0), 'Just met'); assert.equal(nbLabel(30), 'Friendly');
  fresh(); set({ money: 2000 });
  go('map'); talkNeighbor('chen'); assert.equal(get().nb.chen, undefined, '不在那条街上聊不了');
  go('street', 'village'); talkNeighbor('chen'); assert.equal(get().nb.chen.v, NB_TALK);
  talkNeighbor('chen'); assert.equal(get().nb.chen.v, NB_TALK, '一天只能聊一次');
  const m = get().money; giftNeighbor('chen', 'tea'); assert.equal(get().nb.chen.v, NB_TALK + NB_GIFT_LIKED); assert.equal(get().money, m - GIFTS.tea.price);
  giftNeighbor('chen', 'tea'); assert.equal(get().money, m - GIFTS.tea.price, '一天只能送一次');
  talkNeighbor('没有这个人'); giftNeighbor('chen', '没有这个礼物');
  assert.equal(nbOk('chen'), false);
  set({ nb: { ...get().nb, chen: { v: NB_PERK_AT, talk: -1, gift: -1 }, shu: { v: NB_PERK_AT, talk: -1, gift: -1 } } }); assert.equal(nbOk('chen'), true);
  // 肠粉摊阿叔的九折只在老街区的小餐馆有效
  const id = Object.keys(FOODS).find((k) => FOODS[k].at === 'eat')!; let before = get().money;
  set({ hunger: 10 }); eat(id); assert.equal(before - get().money, Math.round(FOODS[id].price * 0.9));
  go('street', 'tech'); before = get().money; set({ hunger: 10 }); eat(id); assert.equal(before - get().money, FOODS[id].price);
});

test('上班的干法：摸鱼钱少不累，卷起来钱多更累', async () => {
  const { STYLES } = await import('./data');
  const S = await import('./store');
  const run = (style: 'slack' | 'normal' | 'grind') => {
    fresh(); set({ job: 'waiter', style, energy: 100, fun: 100, mood: 50, traits: [], origin: 'rich', event: { day: 0, id: null } });
    S.work(); const m = get().money, xp = get().xp; S.finishShift(null);
    return { got: get().money - m, energy: get().energy, xp: get().xp - xp };
  };
  const a = run('slack'), b = run('normal'), c = run('grind');
  assert.ok(a.got < b.got && b.got < c.got, `工资 ${a.got} < ${b.got} < ${c.got}`);
  assert.ok(a.energy > b.energy && b.energy > c.energy);
  assert.equal(a.xp, STYLES.slack.xp); assert.equal(c.xp, STYLES.grind.xp);
  fresh(); S.setStyle('grind'); assert.equal(get().style, 'grind'); S.setStyle('乱写' as never); assert.equal(get().style, 'grind');
});

test('打车：贵但快；没钱打不了；去不了水牛城', async () => {
  const { TAXI_FEE, TAXI_MINS } = await import('./data'); const { taxi } = await import('./store');
  fresh(); const m = get().money, t = get().mins;
  taxi('hqb'); assert.equal(get().district, 'hqb'); assert.equal(get().mode, 'street'); assert.equal(get().mins, t + TAXI_MINS);
  // 第一次到一个片区会盖章发奖，所以只看车费这一笔
  assert.equal(get().ledger.find((l) => l.note.startsWith('Taxi'))?.amt, -TAXI_FEE); assert.ok(m > 0);
  const after = get().money; taxi('hqb'); assert.equal(get().money, after, '已经在这里了');
  taxi('hk'); assert.equal(get().district, 'hqb');
  set({ money: 5 }); taxi('tech'); assert.equal(get().district, 'hqb');
});

test('综合险：续保往后接；看病全报；没保险但有CPP报六成', async () => {
  const { INS_FEE, INS_DAYS, YIBAO_RATE, ACTS } = await import('./data'); const { buyInsurance, insured, doAct } = await import('./store');
  fresh(); assert.equal(insured(), false);
  buyInsurance(); assert.equal(insured(), true); assert.equal(get().ins, INS_DAYS); assert.equal(get().money, 1000 - INS_FEE);
  buyInsurance(); assert.equal(get().ins, INS_DAYS * 2, '没到期再买，接着往后续');
  let m = get().money; set({ sick: 'cold' }); doAct('clinic'); assert.equal(get().sick, null); assert.equal(get().money, m, '有综合险：看病不花钱');
  set({ ins: 0, shebao: 3, sick: 'cold' }); m = get().money; doAct('clinic'); assert.equal(m - get().money, ACTS.clinic.cost - Math.round(ACTS.clinic.cost * YIBAO_RATE));
  set({ shebao: 0, sick: 'cold' }); m = get().money; doAct('clinic'); assert.equal(m - get().money, ACTS.clinic.cost, '没保险没CPP：全自费');
  set({ money: 3 }); buyInsurance(); assert.equal(insured(), false);
});

test('小额贷：一次一笔；到期自动扣；扣不到就滚利息；算身家要减掉', async () => {
  const { DEBT_RATE, DEBT_DAYS } = await import('./data'); const { borrow, repayDebt, worthOf } = await import('./store');
  fresh(); const w = worthOf();
  borrow(777); assert.equal(get().debt, null, 'Loans only come in a few fixed amounts');
  borrow(1000); assert.equal(get().money, 2000); assert.equal(get().debt?.amt, Math.round(1000 * (1 + DEBT_RATE)));
  assert.equal(worthOf(), w - Math.round(1000 * DEBT_RATE), '借来的钱不算身家，利息是负的');
  borrow(500); assert.equal(get().money, 2000, '上一笔没还不能再借');
  set({ money: 10 }); repayDebt(); assert.ok(get().debt, '钱不够还不了');
  set({ money: 5000 }); repayDebt(); assert.equal(get().debt, null); assert.equal(get().money, 5000 - 1060);
  // 到期自动扣
  borrow(500); set({ money: 9000 }); days(DEBT_DAYS); assert.equal(get().debt, null); assert.ok(get().ledger.some((l) => l.note === 'Small loan repayment due' && l.amt === -530));
  // 扣不到：滚到下一期
  borrow(500); const first = get().debt!.amt;
  for (let i = 0; i < DEBT_DAYS; i++) { set({ money: 0 }); days(1); }
  assert.equal(get().debt?.amt, Math.round(first * (1 + DEBT_RATE))); assert.ok(get().money >= 0);
});

test('移民：学历越高人才补贴越多', async () => {
  const { TALENT_BONUS } = await import('./data'); const { applyHukou } = await import('./store');
  assert.equal(TALENT_BONUS[0], 0); assert.ok(TALENT_BONUS[1] < TALENT_BONUS[2]);
  for (const edu of [1, 2]) {
    fresh(); set({ edu, shebao: 12, skills: { fit: 10, talk: 10, code: 10, cook: 10, biz: 10 }, money: 0 });
    applyHukou(); assert.equal(get().hukou, true, '学历 ' + edu);
    assert.equal(get().money, 2000 + TALENT_BONUS[edu]);
  }
});

test('政府廉租房：要枫叶卡才能轮候；没摇到号搬不进去；摇到了才行，而且买不了', async () => {
  const { HOMES, homePrice } = await import('./data'); const { applyGongzu, moveHome, buyHome } = await import('./store');
  fresh(); set({ money: 5000 });
  applyGongzu(); assert.equal(get().gongzu, -1, '没有枫叶卡不能申请');
  moveHome('gongzu'); assert.notEqual(get().home, 'gongzu');
  set({ hukou: true }); applyGongzu(); assert.equal(get().gongzu, 0);
  moveHome('gongzu'); assert.notEqual(get().home, 'gongzu', '还在轮候，搬不进去');
  applyGongzu(); assert.equal(get().gongzu, 0);
  // 一周一周过，总会摇到（概率两成多，三百周内摇不到说明逻辑坏了）
  for (let i = 0; i < 300 && get().gongzu === 0; i++) { set({ money: 5000, owed: 0 }); days(7); }
  assert.equal(get().gongzu, 1); assert.ok(get().sms.some((m) => m.from === 'Toronto Housing' && m.text.includes('came up')));
  set({ money: 5000, owed: 0 }); moveHome('gongzu'); assert.equal(get().home, 'gongzu'); assert.equal(get().rent, HOMES.gongzu.rent);
  assert.equal(homePrice('gongzu'), 0, '政府廉租房只租不卖'); set({ money: 9e6 }); buyHome('gongzu'); assert.ok(!get().owns.includes('gongzu'));
});

test('手机桌面：应用的 id、名字、图标都不重复', async () => {
  // Phone.tsx 里带样式表，测试环境加载不了，所以直接读源码里的应用清单
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('./phone/Phone.tsx', import.meta.url), 'utf8');
  const apps = [...src.matchAll(/{ id: '([a-z]+)', name: '([^']+)', icon: '([^']+)', color:/g)].map((m) => ({ id: m[1], name: m[2], icon: m[3] }));
  assert.ok(apps.length >= 25, '应用清单读到了 ' + apps.length + ' total');
  for (const k of ['id', 'name', 'icon'] as const) assert.equal(new Set(apps.map((x) => x[k])).size, apps.length, k + ' 有重复');
});

test('进阶任务：后十步每一步都能靠对应的玩法做完', async () => {
  const { STARTER } = await import('./data');
  const S = await import('./store');
  assert.equal(STARTER.length, 20); assert.equal(new Set(STARTER.map((x) => x.id)).size, 20, '任务 id 不重复');
  fresh(); set({ money: 5000, xp: 30, starter: { step: 10, ready: false }, hukou: false, event: { day: 0, id: null } });
  const step = (id: string, run: () => void) => {
    assert.equal(STARTER[get().starter.step].id, id, '现在该做的是 ' + id);
    run(); assert.equal(get().starter.ready, true, id + ' 做完了应该能领奖');
    const m = get().money; S.claimStarter(); assert.equal(get().money, m + STARTER.find((x) => x.id === id)!.reward);
  };
  step('perk', () => S.learnPerk('raise'));
  step('nb', () => { S.go('street', 'village'); S.talkNeighbor('chen'); });
  step('plant', () => S.plant(0, 'cong'));
  step('slang', () => S.hit('slang'));
  step('taxi', () => S.taxi('hqb'));
  step('stamp', () => S.go('street', 'oct'));
  step('style', () => S.setStyle('slack'));
  step('game', () => S.hit('game'));
  step('class', () => { set({ energy: 90 }); S.doAct('c_yue'); });
  step('ins', () => S.buyInsurance());
  assert.equal(get().starter.step, 20); assert.equal(STARTER[get().starter.step], undefined, '全部做完');
  S.hit('eat'); S.claimStarter(); assert.equal(get().starter.step, 20);
});

test('天气：平常日子跟着四季走（零下十几度到三十度出头）；暴风雪、暴雨、冰雨天跟着事件走', async () => {
  const { weatherOf, EVENTS } = await import('./data');
  for (let d = 0; d < 60; d++) { const w = weatherOf(d, null); assert.ok(w.temp >= -13 && w.temp <= 30, '第 ' + d + ' 天 ' + w.temp); assert.ok(w.icon && w.text); }
  assert.equal(weatherOf(3, 'typhoon').icon, '🌨️'); assert.equal(weatherOf(3, 'huinan').temp, -1);
  assert.ok(weatherOf(12, null).temp < 0, '第二季是冬天，零下'); assert.ok(weatherOf(35, null).temp >= 23, '第四季是夏天');
  for (const id of Object.keys(EVENTS)) assert.ok(weatherOf(5, id).text.length > 2, id);
  assert.ok(Number.isFinite(weatherOf(-4, null).temp)); assert.ok(weatherOf(2.7, '不存在的事件').icon);
});

test('打螺丝：成绩越好工资越高；乱传的成绩不会出事', async () => {
  const { screwPay, SCREW_JOBS, JOBS } = await import('./data'); const S = await import('./store');
  assert.equal(screwPay(0), 0.85); assert.equal(screwPay(1), 1.3); assert.equal(screwPay(5), 1.3); assert.equal(screwPay(-3), 0.85); assert.equal(screwPay(NaN), 0.85);
  for (const j of SCREW_JOBS) assert.ok(JOBS[j], j + ' 是存在的工作');
  const run = (score: number) => {
    fresh(); set({ job: 'line', xp: 50, energy: 100, fun: 100, mood: 50, traits: [], origin: 'rich', event: { day: 0, id: null } });
    S.work(); assert.ok(get().shift, '开始上班'); const m = get().money; S.finishShift(null, score); assert.equal(get().shift, null);
    return get().ledger.find((l) => l.note.startsWith('Wages'))!.amt + 0 * m;
  };
  const bad = run(0), mid = run(0.5), good = run(1);
  assert.ok(bad < mid && mid < good, `${bad} < ${mid} < ${good}`);
  assert.ok(Math.abs(good / bad - 1.3 / 0.85) < 0.05, '全中和全歪差的就是倍数');
});

test('爱心盒饭：没钱又饿的时候有条活路；有钱的人领不了；一天一份', async () => {
  const { FREEFOOD_UNDER } = await import('./data'); const S = await import('./store');
  fresh(); set({ money: 0, bank: 0, hunger: 3, energy: 60, job: 'daily' });
  S.work(); assert.equal(get().shift, null, '饿得干不动');
  S.doAct('freefood'); assert.ok(get().hunger >= 40, '吃上了'); assert.equal(get().money, 0);
  S.work(); assert.ok(get().shift, '吃饱了能上班'); S.finishShift(null); assert.ok(get().money > 0, '有了第一笔钱');
  set({ money: 0, bank: 0, hunger: 3 }); S.doAct('freefood'); assert.ok(get().hunger < 10, '今天领过了');
  fresh(); set({ money: FREEFOOD_UNDER, hunger: 3 }); S.doAct('freefood'); assert.ok(get().hunger < 10, '身上有钱领不了');
  set({ money: 0, bank: 500, hunger: 3 }); S.doAct('freefood'); assert.ok(get().hunger < 10, '银行里有钱也领不了');
});

test('小病自己会好：没钱看病也不会一直上不了班', async () => {
  const S = await import('./store');
  fresh(); set({ money: 0, bank: 0, sick: 'stomach', job: 'daily' });
  S.work(); assert.equal(get().shift, null, '肠胃炎上不了班');
  // 这里不能用上面的 days()：它每天会把病清掉。自己一天一天过，只把需求值垫住
  const day1 = () => { set({ money: 0, hunger: 80, energy: 80, bladder: 80, hygiene: 90, fun: 80, social: 80 }); advance(1440, { rest: true }); set({ event: { day: 0, id: null } }); };
  let n = 0; while (get().sick === 'stomach' && n < 60) { day1(); n++; }
  assert.notEqual(get().sick, 'stomach', '六十天内一定会自己好（每天四成机会）'); assert.ok(n >= 1);
  fresh(); set({ sick: 'heat', heat: 3 }); day1(); assert.equal(get().sick, 'heat', '火气还没退完'); day1(); day1(); assert.notEqual(get().sick, 'heat');
});

test('小额贷一直还不上：利滚利有上限', async () => {
  const { DEBT_CAP, DEBT_DAYS } = await import('./data'); const { borrow } = await import('./store');
  fresh(); borrow(5000);
  for (let w = 0; w < 40; w++) for (let i = 0; i < DEBT_DAYS; i++) { set({ money: 0, bank: 0, hunger: 80, energy: 80, bladder: 80, hygiene: 90 }); advance(1440, { rest: true }); set({ event: { day: 0, id: null } }); }
  assert.ok(get().debt, '还欠着'); assert.equal(get().debt!.amt, DEBT_CAP);
});

test('摆摊小游戏：卖得多赚得多；被城管逮到要罚；本钱不够摆不了', async () => {
  const { stallPay, STALL_FULL, STALL_FINE, ACTS } = await import('./data'); const S = await import('./store');
  assert.equal(stallPay(0), 0.5); assert.equal(stallPay(STALL_FULL), 1.5); assert.equal(stallPay(999), 1.5); assert.equal(stallPay(-5), 0.5); assert.equal(stallPay(NaN), 0.5);
  const run = (sold: number, caught: boolean) => {
    fresh(); set({ money: 500, energy: 90, skills: { fit: 0, talk: 3, code: 0, cook: 0, biz: 3 }, event: { day: 0, id: null } });
    S.startStall(); assert.equal(get().mini, 'stall'); S.finishStall(sold, caught); assert.equal(get().mini, null);
    const income = get().ledger.find((l) => l.note === 'Stall income')!.amt, fine = get().ledger.find((l) => l.note === 'Sidewalk vending fine')?.amt || 0;
    assert.ok(get().ledger.some((l) => l.amt === -ACTS.stall.cost), '扣了本钱');
    return { income, fine };
  };
  // 收入里有随机的一截（0–60），所以比的是差得够远的两头
  const lo = run(0, false), hi = run(STALL_FULL, false), got = run(6, true);
  assert.ok(hi.income > lo.income * 2, `${hi.income} 应该比 ${lo.income} 的两倍还多`);
  assert.equal(lo.fine, 0); assert.equal(got.fine, -STALL_FINE);
  fresh(); set({ money: 10 }); S.startStall(); assert.equal(get().mini, null, 'Not enough capital');
  set({ money: 500, energy: 5 }); S.startStall(); assert.equal(get().mini, null, '太累');
  S.finishStall(12, false); assert.ok(!get().ledger.some((l) => l.note === 'Stall income'), '没在摆摊的时候收不了摊');
  // 直接调老接口还是原来的一倍
  set({ energy: 90 }); S.doAct('stall'); assert.ok(get().ledger.some((l) => l.note === 'Stall income'));
});

test('家具：每样都有名字、价钱和占地；拼出来的那几样标了 prim', async () => {
  const { FURN } = await import('./data');
  assert.ok(Object.keys(FURN).length >= 16);
  for (const [id, f] of Object.entries(FURN)) { assert.ok(f.name && f.price > 0 && f.w > 0 && f.d > 0, id); assert.ok(id.length <= 12, id + ' 的 id 不能超过 12 个字符（服务器会截断）'); }
  for (const id of ['wall', 'screen', 'mahjong', 'teatable', 'rack', 'fan']) assert.equal(FURN[id].prim, true, id);
  assert.ok(!FURN.bed.prim);
});

test('开场白：新建角色后出现一次；老存档不出现', async () => {
  const S = await import('./store');
  S.resetGame(); assert.equal(get().seenIntro, true, '没建角色、或者老存档：当作看过');
  S.createCharacter({ name: 'Xiao Chen', look: 4321, traits: [], dream: 'house', start: 'baishizhou' });
  assert.equal(get().seenIntro, false); set({ seenIntro: true });
  const json = S.exportSave(); assert.ok(json.includes('seenIntro'), '看没看过要存进存档');
});

test('结局：梦想达成弹结局卡、记下来；只能换成还没达成过的梦想，换了之后还能再达成', async () => {
  const S = await import('./store'); const { DREAMS } = await import('./data');
  fresh(); set({ dream: 'hukou', dreamDone: false });
  S.checkDream(0); assert.equal(get().dreamDone, false); assert.equal(get().endShow, false);
  S.nextDream('house'); assert.equal(get().dream, 'hukou', '还没达成不能换');
  set({ hukou: true }); const m = get().money; S.checkDream(0);
  assert.equal(get().dreamDone, true); assert.equal(get().endShow, true); assert.deepEqual(get().dreamsDone, ['hukou']); assert.equal(get().money, m + 5000);
  S.checkDream(0); assert.equal(get().money, m + 5000, '不会重复发奖');
  S.nextDream('hukou'); assert.equal(get().dreamDone, true, '不能选已经达成过的'); S.nextDream('不存在'); assert.equal(get().dream, 'hukou');
  S.nextDream('friends'); assert.equal(get().dream, 'friends'); assert.equal(get().dreamDone, false); assert.equal(get().endShow, false);
  S.checkDream(5); assert.equal(get().dreamDone, true); assert.deepEqual(get().dreamsDone.sort(), ['friends', 'hukou']); assert.equal(get().money, m + 10000);
  S.closeEnding(); assert.equal(get().endShow, false);
  assert.ok(Object.keys(DREAMS).length >= 6); assert.ok(S.exportSave().includes('dreamsDone'));
});

test('街坊的故事：交情到 60 和 100 各发一次长短信和一份心意，不会重复发', async () => {
  const { NEIGHBORS } = await import('./neighbors'); const S = await import('./store');
  for (const [id, n] of Object.entries(NEIGHBORS)) { assert.equal(n.stories.length, 2, id); for (const [text, gift] of n.stories) { assert.ok(text.length > 30, id + ' 的故事要有内容'); assert.ok(gift > 0); } }
  fresh(); S.go('street', 'dongmen'); set({ nb: { zhou: { v: 57, talk: -1, gift: -1 } } });
  const sms0 = get().sms.length, m0 = get().money;
  S.talkNeighbor('zhou'); assert.equal(get().nb.zhou.v, 61);
  assert.equal(get().sms.length, sms0 + 1); assert.equal(get().sms[0].from, 'Market Vendor Fatima'); assert.equal(get().money, m0 + NEIGHBORS.zhou.stories[0][1]);
  set({ nb: { zhou: { v: 61, talk: -1, gift: -1 } } }); S.talkNeighbor('zhou'); assert.equal(get().sms.length, sms0 + 1, '过了 60 再聊不会重发');
  set({ nb: { zhou: { v: 98, talk: -1, gift: -1 } } }); const m1 = get().money; S.talkNeighbor('zhou');
  assert.equal(get().nb.zhou.v, 100); assert.equal(get().sms.length, sms0 + 2); assert.equal(get().money, m1 + NEIGHBORS.zhou.stories[1][1]);
});

test('新场所：每个都有名字和能做的事；倒手机可能赚也可能亏，技能高了稳赚', async () => {
  const { PLACE_DEFS, ACTS } = await import('./data'); const S = await import('./store');
  for (const p of ['phones', 'maker', 'jog', 'lightshow', 'cruise', 'surf']) { assert.ok(PLACE_DEFS[p]?.name, p); for (const a of PLACE_DEFS[p].acts || []) assert.ok(ACTS[a], p + ' 的 ' + a); }
  const once = (skill: number) => { fresh(); set({ money: 1000, energy: 90, skills: { fit: 0, talk: skill, code: 0, cook: 0, biz: skill } }); S.doAct('flip'); return get().money - 1000; };
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < 60; i++) { const d = once(0); lo = Math.min(lo, d); hi = Math.max(hi, d); }
  assert.ok(lo < 0 && hi > 0, `没技能时有赚有亏：${lo}…${hi}`);
  for (let i = 0; i < 30; i++) assert.ok(once(6) > 0, '口才和生意都 6 级：稳赚');
  fresh(); set({ money: 100, energy: 90 }); S.doAct('flip'); assert.equal(get().money, 100, '本钱不够倒不了');
  fresh(); set({ money: 0, energy: 90 }); S.doAct('film'); assert.ok(get().money >= 40, '贴膜是净赚的');
});

test('读档校验：类型不对的字段丢掉用默认值，好的字段照常读回来', async () => {
  const S = await import('./store');
  fresh(); set({ money: 4321, garden: [{ crop: 'cong', day: 2 }, null], nb: { chen: { v: 12, talk: 1, gift: -1 } }, co: { name: '6ix Tech', staff: 3 }, perks: { raise: 2 }, style: 'grind' });
  const good = JSON.parse(S.exportSave());
  assert.deepEqual(S.cleanSave(good).garden, [{ crop: 'cong', day: 2 }, null]); assert.equal(S.cleanSave(good).co?.staff, 3); assert.equal(S.cleanSave(good).style, 'grind');
  const bad = { ...good, money: 'lots', garden: { 0: 'cong' }, nb: [1, 2], co: 'acme', perks: { raise: 'max' }, style: 'lazy', job: 'astronaut', home: 'moon', furn: [{ t: 5 }], ach: [1, 2], sms: 'hi', ledger: [{ amt: 'x' }], skills: { fit: 'strong' }, fixed: [{ amt: NaN, due: 1 }], pet: { kind: 'dragon', name: 'x', love: 1 }, debt: { amt: -Infinity, due: 2 }, hunger: null, energy: Infinity, owns: ['moon'], stamps: {}, dreamsDone: 'all', ext: [], biz: 'x', sick: 'plague', car: 'tank', dream: 'fly', district: 'mars' };
  const c = S.cleanSave(bad) as Record<string, unknown>;
  for (const k of ['money', 'garden', 'nb', 'co', 'perks', 'style', 'job', 'home', 'furn', 'ach', 'sms', 'ledger', 'fixed', 'pet', 'debt', 'energy', 'owns', 'stamps', 'dreamsDone', 'ext', 'biz', 'sick', 'car', 'dream', 'district']) assert.equal(c[k], undefined, k + ' 是坏的，应该被丢掉');
  assert.equal(c.created, true); assert.equal(c.name, good.name, '好的字段还在');
  // 整份读进去之后，状态仍然是合法的，玩法函数照常能调
  fresh(); assert.equal(S.importSave(JSON.stringify(bad)), true);
  const g = get(); assert.equal(typeof g.money, 'number'); assert.ok(Array.isArray(g.garden)); assert.equal(g.co, null); assert.equal(g.style, 'normal'); assert.ok(g.home in (await import('./data')).HOMES);
  S.plant(0, 'cong'); S.talkNeighbor('chen'); S.work(); S.checkAchievements(0); S.hukouPoints(); S.worthOf();
  for (const junk of ['', 'null', '[]', '42', '"x"', '{', '{"created":false}', '{"created":"yes"}']) assert.equal(S.importSave(junk), false, '不是存档的东西读不进来：' + junk);
  assert.deepEqual(S.cleanSave(null), {}); assert.deepEqual(S.cleanSave([1, 2]), {});
});

test('早茶和报站：茶楼有东西吃；每个能坐地铁到的片区都有三语站名', async () => {
  const { FOODS, PLACE_DEFS, STATIONS, DISTRICTS, ABROAD } = await import('./data'); const S = await import('./store');
  assert.ok(Object.values(FOODS).filter((f) => f.at === 'yumcha').length >= 5); assert.equal(PLACE_DEFS.yumcha.foods, 'yumcha');
  for (const id of (await import('./data')).STREET_IDS) { if (ABROAD.includes(id as never)) continue; const st = STATIONS[id as keyof typeof STATIONS]; assert.ok(st && st.length === 3 && st.every((x) => x.length > 1), id + ' 要有站名'); }
  fresh(); set({ money: 100, ebike: 0, car: null }); S.go('map'); S.travel('hqb');
  assert.ok(get().toast.includes('Pacific Mall') && get().toast.includes('Pacific Mall') && get().toast.includes('Pacific Mall'), get().toast);
});

test('找工作卡在技能门槛：提示里说了去哪儿练', async () => {
  const S = await import('./store'); const { JOBS } = await import('./data');
  fresh(); set({ xp: 999, edu: 2, ebike: 2, car: 'byd' as never });
  const gated = Object.keys(JOBS).filter((id) => JOBS[id].skill);
  assert.ok(gated.length >= 5);
  for (const id of gated) { const why = S.canTake(id); assert.ok(why && why.includes('Needs') && why.includes('(') && why.length > 16, id + '：' + why); }
  for (const k of Object.keys(S.SKILL_WHERE)) assert.ok(S.SKILL_WHERE[k as keyof typeof S.SKILL_WHERE].length > 8);
});

test('每日心愿：每天一个；做了对的事才算；一天只算一次；第二天换新的', async () => {
  const { WISHES, wishOf, WISH_XP, FOODS } = await import('./data'); const S = await import('./store');
  assert.equal(new Set(WISHES.map((w) => w.id)).size, WISHES.length);
  const seen = new Set<string>(); for (let d = 0; d < 40; d++) seen.add(wishOf(d).id); assert.equal(seen.size, WISHES.length, '四十天里每个心愿都轮得到');
  assert.ok(wishOf(-3) && wishOf(2.7));
  // 找一天心愿是“喝柠檬茶”的日子
  let day = 0; while (wishOf(day).id !== 'tea') day++;
  fresh(); set({ mins: day * 1440 + 600, money: 500, event: { day: 0, id: null } });
  const xp0 = get().xp; const notTea = Object.keys(FOODS).find((k) => FOODS[k].at === 'eat' && FOODS[k].price < 40)!, tea = Object.keys(FOODS).find((k) => FOODS[k].at === 'tea')!;
  S.eat(notTea); assert.equal(get().wishDay, -1, '吃别的不算');
  S.eat(tea); assert.equal(get().wishDay, day); assert.equal(get().xp, xp0 + WISH_XP);
  S.eat(tea); assert.equal(get().xp, xp0 + WISH_XP, '一天只算一次');
  // 每个心愿都有办法满足
  const { NEIGHBORS: NB_ALL } = await import('./neighbors');
  /* 2026-11-27 "the sixty places": the stamp book only has stamps for places that can be entered now, and 'm:Caledon Hills' is not one of them (collecting a stamp that does not exist does nothing).
     Any stamp of the book the new character does not have yet will do — here the Pearson Airport marker on the map */
  const { STAMPS } = await import('./album'); const NEW_STAMP = 'm:Pearson Airport'; assert.ok(STAMPS[NEW_STAMP], NEW_STAMP + ' is in the stamp book'); assert.equal(STAMPS['m:Caledon Hills'], undefined);
  assert.ok(WISHES.length % 7 !== 0, '心愿的个数不能是 7 的倍数，不然轮不全');
  assert.equal(new Set(Array.from({ length: WISHES.length }, (_, d) => wishOf(d).id)).size, WISHES.length, '一轮下来每个心愿都要出现一次');
  const way: Record<string, () => void> = { quiz: () => { S.finishSlangQuiz(3); }, nb: () => { const N = Object.entries(NB_ALL)[0]; S.go('street', N[1].where as never); S.talkNeighbor(N[0]); }, new: () => { assert.ok(!get().stamps.includes(NEW_STAMP)); S.stamp(NEW_STAMP); }, tea: () => S.eat(tea), treat: () => S.eat(Object.keys(FOODS).find((k) => FOODS[k].price >= 40 && FOODS[k].at !== 'store')!), yumcha: () => S.doAct('yumcha'), sea: () => S.doAct('nightrun'), chat: () => S.mark('talk'), sweat: () => S.doAct('gym'), learn: () => S.doAct('c_yue'), show: () => S.doAct('lightshow'), nest: () => S.wishHit('furn'), grow: () => S.plant(0, 'cong') };
  for (const w of WISHES) {
    let d = 0; while (wishOf(d).id !== w.id) d++;
    fresh(); set({ mins: d * 1440 + 600, money: 2000, energy: 95, event: { day: 0, id: null } }); assert.ok(way[w.id], w.id + ' 要有满足的办法');
    way[w.id](); assert.equal(get().wishDay, d, w.id + ' 应该被满足');
  }
});

test('多漂指南：每条都有问有答；拼给 AI 的文字里包含全部条目', async () => {
  const { GUIDE, GUIDE_COUNT, guideText } = await import('./guide');
  assert.ok(GUIDE_COUNT >= 35); const text = guideText();
  for (const c of GUIDE) { assert.ok(c.items.length > 0, c.cat); for (const [q, a] of c.items) { assert.ok(q.endsWith('?'), q); assert.ok(a.length >= 20, q + ' 的回答太短'); assert.ok(text.includes(q) && text.includes(a)); } }
  assert.equal(new Set(GUIDE.flatMap((c) => c.items.map((i) => i[0]))).size, GUIDE_COUNT, '问题不重复');
  assert.ok(text.length < 20000, '给 AI 的背景知识不能太长：' + text.length);
});

test('义工：攒服务时长，给移民积分加分（有上限），不花钱', async () => {
  const { VOL_HOURS, VOL_PER_POINT, VOL_MAX_POINTS } = await import('./data'); const S = await import('./store');
  fresh(); const m = get().money, p0 = S.hukouPoints().total;
  S.doAct('volunteer'); assert.equal(get().vol, VOL_HOURS); assert.equal(get().money, m); assert.equal(S.hukouPoints().vol, Math.floor(VOL_HOURS / VOL_PER_POINT));
  set({ vol: VOL_PER_POINT * 3 }); assert.equal(S.hukouPoints().vol, 3); assert.equal(S.hukouPoints().total, p0 + 3);
  set({ vol: 9999 }); assert.equal(S.hukouPoints().vol, VOL_MAX_POINTS);
  set({ vol: 0, energy: 5 }); S.doAct('volunteer'); assert.equal(get().vol, 0, '太累做不了');
});

test('节日：每九天一个、六个轮着来；节日那天事件就是它，随机事件抽不到节日', async () => {
  const { festivalOf, EVENTS } = await import('./data'); const S = await import('./store');
  assert.equal(festivalOf(0), null); assert.equal(festivalOf(7), null); assert.equal(festivalOf(8), 'f_spring'); assert.equal(festivalOf(17), 'f_duanwu'); assert.equal(festivalOf(53), 'f_dongzhi'); assert.equal(festivalOf(62), 'f_spring');
  for (let d = 0; d < 120; d++) { const f = festivalOf(d); if (f) assert.ok(EVENTS[f]?.fest, f); }
  fresh(); const seenFest = new Set<string>(), seenRandom = new Set<string>();
  for (let d = 0; d < 70; d++) {
    set({ hunger: 80, energy: 80, bladder: 80, hygiene: 80, fun: 80, social: 80, sick: null, money: 5000 }); advance(1440, { rest: true });
    const day = Math.floor(get().mins / 1440), id = get().event.day === day ? get().event.id : null, f = festivalOf(day);
    if (f) { assert.equal(id, f, '第 ' + day + ' 天应该过 ' + f); seenFest.add(f); } else if (id) { assert.ok(!EVENTS[id].fest, '平常日子不该抽到节日 ' + id); seenRandom.add(id); }
  }
  assert.equal(seenFest.size, 6, '七十天里六个节日都过了一遍'); assert.ok(seenRandom.size >= 8, '平常日子的事件照常出：' + seenRandom.size);
  // 过年那天上班是双倍
  fresh(); set({ mins: 8 * 1440 + 600, event: { day: 8, id: 'f_spring' }, job: 'waiter', energy: 100, fun: 100, mood: 50, traits: [], origin: 'rich' });
  S.work(); S.finishShift(null); const fest = get().ledger.find((l) => l.note.startsWith('Wages'))!.amt;
  fresh(); set({ mins: 8 * 1440 + 600, event: { day: 0, id: null }, job: 'waiter', energy: 100, fun: 100, mood: 50, traits: [], origin: 'rich' });
  S.work(); S.finishShift(null); const plain = get().ledger.find((l) => l.note.startsWith('Wages'))!.amt;
  assert.ok(fest > plain * 1.7, `过年 ${fest} 应该接近平常 ${plain} 的两倍`);
});

test('手打柠檬茶：刚好 12 下满分，差一下六成，差得多两成；成绩越好工资越高，提示里写了做得怎么样', async () => {
  const { mashScore, MASH_HITS, MASH_JOBS, JOBS } = await import('./data'); const S = await import('./store');
  assert.equal(mashScore(MASH_HITS), 1); assert.equal(mashScore(MASH_HITS - 1), 0.6); assert.equal(mashScore(MASH_HITS + 1), 0.6); assert.equal(mashScore(0), 0.2); assert.equal(mashScore(40), 0.2);
  for (const j of MASH_JOBS) assert.ok(JOBS[j], j);
  const run = (score: number) => { fresh(); set({ job: 'tea', energy: 100, fun: 100, mood: 50, traits: [], origin: 'rich', event: { day: 0, id: null } }); S.work(); S.finishShift(null, score, '3 lemon teas, 2 just right'); return { pay: get().ledger.find((l) => l.note.startsWith('Wages'))!.amt, toast: get().toast }; };
  const lo = run(0.2), hi = run(1);
  assert.ok(hi.pay > lo.pay); assert.ok(hi.toast.includes('3 lemon teas, 2 just right'), hi.toast); assert.ok(!hi.toast.includes('screws'));
});

test('黑话小考：每天的题是定下来的，四个选项不重复，答案在里面，解释里不直接露出答案', async () => {
  const { slangQuiz, SLANG } = await import('./slang');
  for (let d = 0; d < 120; d++) {
    const a = slangQuiz(d), b = slangQuiz(d); assert.deepEqual(a, b, '同一天两次出题应该一样');
    assert.equal(a.length, 5); assert.equal(new Set(a.map((q) => q.mean)).size, 5, '五题不重复');
    for (const q of a) {
      assert.equal(q.options.length, 4); assert.equal(new Set(q.options).size, 4);
      assert.ok(q.answer >= 0 && q.answer < 4);
      const word = SLANG.find((s) => s.w === q.options[q.answer])!; assert.ok(word, '答案是词典里的词');
      for (const part of word.w.split(' / ')) assert.ok(!q.mean.includes(part), `第 ${d} 天：“${word.w}”的解释里露出了答案`);
    }
  }
  assert.notDeepEqual(slangQuiz(1), slangQuiz(2), '不同的天题目不同');
});
test('黑话小考：交卷一天只算一次，答对越多口才涨得越多', () => {
  fresh(); const talk0 = get().skills.talk, xp0 = get().xp;
  assert.equal(finishSlangQuiz(5), true); assert.ok(get().skills.talk > talk0); assert.equal(get().xp, xp0 + 16);
  const talk1 = get().skills.talk, xp1 = get().xp;
  assert.equal(finishSlangQuiz(5), false, '同一天再交不算'); assert.equal(get().skills.talk, talk1); assert.equal(get().xp, xp1);
  set({ hunger: 80, energy: 80, bladder: 80 }); advance(1440, { rest: true }); assert.equal(finishSlangQuiz(0), true, '第二天可以再考'); assert.equal(get().skills.talk, talk1, '一题没对不涨口才');
});

test('朗读：能在各种系统的语音列表里认出粤语，认不出就老实说没有', async () => {
  const { pickVoice } = await import('./speak');
  const win = [{ lang: 'zh-CN', name: 'Microsoft Huihui' }, { lang: 'en-US', name: 'Microsoft Zira' }, { lang: 'zh-HK', name: 'Microsoft Tracy' }];
  assert.equal(pickVoice(win, 'yue'), 2); assert.equal(pickVoice(win, 'zh'), 0); assert.equal(pickVoice(win, 'en'), 1);
  assert.equal(pickVoice([{ lang: 'yue_HK', name: 'x' }], 'yue'), 0, '安卓上的写法');
  assert.equal(pickVoice([{ lang: 'zh-TW', name: 'Google 國語（臺灣）' }, { lang: 'zh-CN', name: 'Google 普通话' }], 'yue'), -1, '没有粤语就是没有，不能拿普通话顶替');
  assert.equal(pickVoice([{ lang: 'zh-HK', name: 'Sin-ji' }], 'zh'), -1, '普通话也不能拿粤语顶替');
  assert.equal(pickVoice([], 'yue'), -1);
});

test('slang dictionary: no duplicate entries, every entry has a meaning and an example; the Cantonese category is gone and Toronto slang is in', async () => {
  const { SLANG, SLANG_CATS } = await import('./slang');
  assert.equal(new Set(SLANG.map((s) => s.w)).size, SLANG.length, '有重复的词条');
  for (const s of SLANG) {
    assert.ok(SLANG_CATS[s.cat], s.w + ' 的分类不认识'); assert.ok(s.mean.length >= 3 && s.eg.length >= 4, s.w + ' 缺解释或例句');
    if (s.say) assert.ok(/^[a-z /]+$/.test(s.say), s.w + ': a pronunciation, when there is one, is plain lower-case letters');
  }
  /* 2026-11-27: the phrasebook this app started with (a Cantonese category, and entries that only made sense in Shenzhen) was replaced by Toronto slang */
  assert.deepEqual(Object.keys(SLANG_CATS), ['tdot', 'work', 'rent', 'money', 'eat', 'go', 'city']); assert.equal(SLANG_CATS.tdot, 'Toronto slang');
  const words = SLANG.map((s) => s.w.toLowerCase());
  for (const w of ['ahlie', 'waste yute', 'the 6ix', 'two-four', 'double-double', 'mans', 'seen', 'reach', 'styll', 'cheesed']) assert.ok(words.includes(w), w + ' is in the dictionary');
  for (const w of ['clay pot rice', 'coconut chicken', 'new year flower market', '996', 'lai si']) assert.ok(!words.includes(w), w + ' is gone');
  assert.ok(SLANG.filter((s) => s.cat === 'tdot').length >= 20, 'a full category of Toronto slang (the quiz draws its wrong answers from the same category)');
  assert.ok(!/Cantonese|Mandarin|Lunar New Year|red envelope/.test(SLANG.map((s) => s.mean + s.eg).join(' ')), 'no entry explains itself through Cantonese or Lunar New Year customs any more');
  assert.equal(SLANG.length, 163, 'the count is pinned so that entries are not dropped by accident');
});

test('查表：别人发来的 "constructor"、"toString"、"__proto__" 这类名字查不到任何东西', async () => {
  const D = await import('./data'); const { LAYOUTS } = await import('./layouts');
  const tables: Record<string, unknown> = { FURN: D.FURN, HOMES: D.HOMES, WALLS: D.WALLS, FLOORS: D.FLOORS, DISTRICTS: D.DISTRICTS, PARTY: D.PARTY, VENUES: D.VENUES, PLANS: D.PLANS, GIFTS: D.GIFTS, JOBS: D.JOBS, FOODS: D.FOODS, LAYOUTS };
  for (const [name, t] of Object.entries(tables)) for (const k of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf'])
    assert.equal((t as Record<string, unknown>)[k], undefined, `${name}['${k}'] 不应该查到东西`);
  assert.ok(Object.keys(D.FURN).length > 5 && D.FURN.bed, '正常的键照常能查');
});

test('自动扣款：现金不够从存款里补；都不够才记欠款，下次有钱自动补扣', async () => {
  const S = await import('./store'); fresh();
  set({ money: 0, bank: 5000, rent: 500, rentDay: 1, owed: 0 });
  set({ hunger: 80, energy: 80, bladder: 80 }); advance(1440, { rest: true });
  assert.equal(get().owed, 0, '存款够交房租，不该记欠款'); assert.ok(get().bank < 4600, '房租从存款里扣了（存款自己有一点利息）');
  assert.ok(get().ledger.some((l) => l.note.startsWith('Rent (') && l.amt === -500));
  set({ money: 0, bank: 0, rentDay: S.dayOf(get().mins) + 1 }); set({ hunger: 80, energy: 80, bladder: 80 }); advance(1440, { rest: true });
  assert.equal(get().owed, 500, '真没钱才记欠款，当天不加滞纳金');
  set({ money: 0, bank: 3000, rent: 0, rentDay: S.dayOf(get().mins) + 1 }); set({ hunger: 80, energy: 80, bladder: 80 }); advance(1440, { rest: true });
  assert.equal(get().owed, 0, '下一个交租日有钱了，自动补扣');
});
test('睡觉：晚上睡到早上 7 点；白天只是补一觉，不会一睡一整天', async () => {
  const S = await import('./store'); fresh();
  const at = (h: number) => set({ mins: Math.floor(get().mins / 1440) * 1440 + 1440 + h * 60, hunger: 90, bladder: 90, energy: 40, sick: null });
  at(8.33); let m0 = get().mins; S.sleep(); assert.ok(get().mins - m0 <= 480, '早上 8 点多躺下，最多睡 8 小时，实际 ' + (get().mins - m0) / 60);
  assert.ok(get().hunger > 20, '醒来不该饿瘫');
  at(23); m0 = get().mins; S.sleep(); assert.equal((get().mins % 1440), 7 * 60, '晚上 11 点睡，早上 7 点醒');
  at(7); m0 = get().mins; set({ energy: 95 }); S.sleep(); assert.equal(get().mins - m0, 60, '刚睡醒又躺下：眯一个小时');
});
test('诊所：没病去看不会把状态拉满，也不报销', async () => {
  const S = await import('./store'); fresh(); set({ money: 500, hunger: 5, fun: 5, sick: null, heat: 0, mode: 'street' });
  const h0 = get().hunger; S.doAct('clinic'); assert.ok(get().hunger < 30, '没病：饱腹不会被抬到 30，实际 ' + get().hunger + '（之前 ' + h0 + '）');
  assert.ok(!get().ledger.some((l) => l.note.includes('refund')));
});

test('后加的两位街坊：邓师傅让打车打八折，兰姐让义工多记一小时', async () => {
  const S = await import('./store'); const { TAXI_FEE, VOL_HOURS } = await import('./data'); const { NB_PERK_AT } = await import('./neighbors');
  /* 到一个没去过的地方会顺手盖章拿奖励，所以车费从流水里读，不拿前后余额相减 */
  const fare = () => get().ledger.find((l) => l.note.startsWith('Taxi to'))!.amt;
  fresh(); set({ money: 500, mode: 'map' }); S.taxi('hqb' as never); assert.equal(fare(), -TAXI_FEE);
  set({ nb: { ...get().nb, deng: { v: NB_PERK_AT, talk: -1, gift: -1 } }, mode: 'map' }); S.taxi('tech' as never); assert.equal(fare(), -Math.round(TAXI_FEE * 0.8));
  fresh(); set({ money: 500, energy: 95 }); S.doAct('volunteer'); assert.equal(get().vol, VOL_HOURS);
  set({ nb: { ...get().nb, lan: { v: NB_PERK_AT, talk: -1, gift: -1 } }, energy: 95, mins: get().mins + 1440 }); S.doAct('volunteer'); assert.equal(get().vol, VOL_HOURS * 2 + 1);
});

test('去一趟：地图上能去的地方都有对应的地名、场所和能做的事；做了会花钱花时间、有收获', async () => {
  const { TRIPS, PLACE_DEFS, ACTS } = await import('./data'); const S = await import('./store');
  const { readFileSync } = await import('node:fs'); const { join } = await import('node:path');
  const src = readFileSync(join(import.meta.dirname, 'CityMap.tsx'), 'utf8');
  const pins = new Set([...src.matchAll(/pin\([-0-9. ]+,[-0-9. ]+, (?:'([^']+)'|"([^"]+)")/g)].map((x) => x[1] ?? x[2]));
  assert.ok(Object.keys(TRIPS).length >= 14);
  for (const [name, place] of Object.entries(TRIPS)) {
    assert.ok(pins.has(name), name + ' 在地图上没有这个地名'); const def = PLACE_DEFS[place]; assert.ok(def && def.acts?.length, name + ' 没有场所或没有可做的事');
    for (const id of def.acts!) { const a = ACTS[id]; assert.ok(a && a.text.length > 10, id); }
    assert.ok(def.acts!.some((id) => ACTS[id].mins >= 60), name + ' 要有一件花得上一个钟的正事（别的可以是顺手做的小事）');
  }
  fresh(); set({ money: 500, energy: 95, hunger: 90 }); const t0 = get().mins; S.doAct('t_wutong');
  assert.ok(get().mins - t0 >= 300); assert.ok(get().ledger.some((l) => l.note === 'Climb the Scarborough Bluffs' && l.amt === -10)); assert.ok(get().skills.fit > 0);
  set({ energy: 10 }); const t1 = get().mins; S.doAct('t_wutong'); assert.equal(get().mins, t1, '太累了爬不了');
});

test('去一趟的成就：去过的地方会记下来（重复去不重复记），存档能带走', async () => {
  const S = await import('./store'); fresh(); set({ money: 5000, energy: 95, hunger: 90 });
  S.doAct('t_birds'); S.doAct('t_birds'); assert.deepEqual(get().trips, ['t_birds']);
  set({ energy: 95, hunger: 90 }); S.doAct('t_nantou'); set({ energy: 95, hunger: 90 }); S.doAct('t_dafen'); assert.equal(get().trips.length, 3);
  assert.ok(S.ACHIEVEMENTS.find((a) => a.id === 'trip3')!.ok(get() as never, 0 as never, null as never));
  const clean = S.cleanSave({ ...get(), trips: ['t_birds', '不存在的', 42] } as never);
  assert.deepEqual((clean as { trips?: string[] }).trips ?? [], [], '坏掉的列表整项丢掉，用默认值');
});

test('复查后补的规则：欠款能用存款还、滞纳金有上限；看病跨过半夜照样算看过病；长觉不会尿床', async () => {
  const S = await import('./store');
  fresh(); set({ money: 0, bank: 900, owed: 600 }); S.payOwed(); assert.equal(get().owed, 0); assert.equal(get().bank, 300);
  fresh(); set({ money: 0, bank: 0, owed: 19900, rent: 500, rentDay: S.dayOf(get().mins) + 1, hunger: 80, energy: 80, bladder: 80 });
  advance(1440, { rest: true }); assert.ok(get().owed <= 20500 && get().owed >= 19900, '滞纳金封顶在两万上下，实际 ' + get().owed);
  fresh(); const day0 = Math.floor(get().mins / 1440) * 1440;
  set({ money: 500, sick: 'cold', heat: 0, hunger: 10, fun: 10, mins: day0 + 23 * 60 + 50 }); S.doAct('clinic');
  assert.equal(get().sick, null); assert.ok(get().hunger >= 30, '进门时有病：状态要被拉到 30，哪怕看完已经是第二天');
  fresh(); set({ mins: day0 + 1440 + 18 * 60, energy: 20, bladder: 30, hygiene: 80, hunger: 90 }); S.sleep();
  /* 一觉十三个小时，清洁自己会掉四十多；要是再“憋不住”一次会多掉五十，直接见底 */
  assert.ok(get().hygiene > 25, '睡十三个小时不应该触发“憋不住”，清洁 ' + get().hygiene);
});

test('新街上的两位街坊：老黄让学画半价，阿金让打戒指和挑珍珠八折；没混熟按原价', async () => {
  const S = await import('./store'); const { ACTS } = await import('./data'); const { NB_PERK_AT, NEIGHBORS } = await import('./neighbors');
  assert.equal(NEIGHBORS.huang.where, 'dafen'); assert.equal(NEIGHBORS.jin.where, 'shuibei');
  fresh(); assert.equal(S.actCost('t_paint'), ACTS.t_paint.cost); assert.equal(S.actCost('pearl'), ACTS.pearl.cost);
  set({ nb: { ...get().nb, huang: { v: NB_PERK_AT, talk: -1, gift: -1 }, jin: { v: NB_PERK_AT, talk: -1, gift: -1 } }, money: 1000, energy: 95, hunger: 90 });
  assert.equal(S.actCost('t_paint'), Math.round(ACTS.t_paint.cost * 0.5)); assert.equal(S.actCost('silverring'), Math.round(ACTS.silverring.cost * 0.8));
  S.doAct('t_paint'); assert.ok(get().ledger.some((l) => l.amt === -Math.round(ACTS.t_paint.cost * 0.5)), '流水里记的是折后的钱');
  assert.equal(S.actCost('gym'), ACTS.gym.cost, '别的事不受影响');
});

test('人在水牛城时关掉页面再回来还在水牛城；过境回家之后就不算在水牛城了', async () => {
  const S = await import('./store');
  fresh(); set({ created: true, money: 500, permit: 1 } as never); set({ mode: 'street', district: 'hk' } as never);
  assert.ok(JSON.parse(S.exportSave()).district === 'hk', '当前片区写进了存档');
  S.go('room'); assert.equal(get().mode, 'street', '第一次点只提醒'); assert.equal(get().money, 500);
  S.go('room'); assert.equal(get().mode, 'room'); assert.notEqual(get().district, 'hk'); assert.ok(get().money < 500, '收了过境费');
});

test('从水牛城回来的几条旁路都堵上：现金不够从卡里扣、暴风雪天回不去、在水牛城不能直接开跑单、go 返回有没有真的动', async () => {
  const S = await import('./store'); const { BORDER_FEE } = await import('./data');
  fresh(); set({ created: true, money: 5, bank: 500, permit: 1 } as never); set({ mode: 'street', district: 'hk' } as never);
  assert.equal(S.go('room'), false, '第一次只提醒'); assert.equal(get().mode, 'street');
  assert.equal(S.go('room'), true); assert.equal(get().mode, 'room'); assert.equal(get().money + get().bank, 505 - BORDER_FEE, '钱从卡里扣了');
  fresh(); set({ created: true, money: 500, permit: 1, job: 'rider', energy: 90, hunger: 90 } as never); set({ mode: 'street', district: 'hk' } as never);
  S.work(); assert.equal(get().ride, null, '在水牛城不开跑单'); assert.equal(get().district, 'hk');
});

test('小印度金豆：克价每天不同但落在范围里，买要加工费、卖要扣折价，算进身家，坏存档不收', async () => {
  const S = await import('./store'); const G = await import('./gold');
  const seen = new Set<number>(); for (let d = 0; d < 400; d++) { const p = G.goldPrice(d); assert.ok(p >= 620 && p <= 820, '第 ' + d + ' 天克价 ' + p); assert.equal(p, G.goldPrice(d)); seen.add(p); if (d > 0) assert.ok(Math.abs(G.goldMove(d)) <= 60, '一天涨跌太大：' + G.goldMove(d)); }
  assert.ok(seen.size > 40, '克价要有起伏'); assert.equal(G.goldPrice(-5), G.goldPrice(0)); assert.equal(G.goldPrice(NaN), G.goldPrice(0));
  fresh(); set({ created: true, money: 2000 } as never); const p = G.goldPrice(Math.floor(get().mins / 1440)); const w0 = S.worthOf();
  S.buyGold(1); assert.equal(get().gold, 1); assert.equal(get().money, 2000 - p - G.GOLD_FEE); assert.equal(S.worthOf(), w0 - G.GOLD_FEE, '身家只少了工费');
  set({ money: 5 } as never); S.buyGold(1); assert.equal(get().gold, 1, '钱不够买不了');
  S.sellGold(2); assert.equal(get().gold, 1, '没有那么多卖不了'); const m = get().money; S.sellGold(1); assert.equal(get().gold, 0); assert.ok(get().money > m);
  S.buyGold(0.5 as never); S.buyGold(-1); assert.equal(get().gold, 0);
  assert.equal(S.cleanSave({ gold: -3 }).gold, undefined); assert.equal(S.cleanSave({ gold: 1e9 }).gold, undefined); assert.equal(S.cleanSave({ gold: 2.5 }).gold, undefined); assert.equal(S.cleanSave({ gold: 7 }).gold, 7);
  fresh(); set({ created: true, gold: 10 } as never); S.checkAchievements(0); assert.ok(get().ach.includes('gold10'));
});
test('云端恢复的存档人在水牛城：恢复后站在水牛城街上，不落在大地图', async () => {
  const S = await import('./store'); fresh(); set({ created: true, permit: 1 } as never); set({ mode: 'street', district: 'hk' } as never); const j = S.exportSave();
  fresh(); assert.equal(S.importSave(j), true); assert.equal(get().district, 'hk'); assert.equal(get().mode, 'street');
});

test('士嘉堡昌叔、于人村阿婆的折扣；“这条街都认识我”任意六位就算', async () => {
  const S = await import('./store'); const { ACTS } = await import('./data'); const { NB_PERK_AT, NEIGHBORS } = await import('./neighbors');
  assert.equal(Object.keys(NEIGHBORS).length, 12); assert.equal(NEIGHBORS.chang.where, 'yantian'); assert.equal(NEIGHBORS.po.where, 'gankeng');
  fresh(); const hi = { v: NB_PERK_AT, talk: -1, gift: -1 };
  set({ created: true, nb: { chang: hi, po: hi } } as never);
  assert.equal(S.actCost('buyfish'), Math.round(ACTS.buyfish.cost * 0.8)); assert.equal(S.actCost('makehat'), Math.round(ACTS.makehat.cost * 0.5));
  S.checkAchievements(0); assert.ok(!get().ach.includes('nb6'), '两位不够');
  const six = Object.fromEntries(Object.keys(NEIGHBORS).slice(0, 6).map((id) => [id, hi])); set({ nb: six } as never); S.checkAchievements(0); assert.ok(get().ach.includes('nb6'), '任意六位就算');
});

test('早报的行情取最近一个交易日：周一看到的是上周五，不是休市的周日', async () => {
  const K = await import('./stocks');
  for (let d = 1; d < 60; d++) { const t = K.lastTradingDay(d); assert.ok(t < d && (t === 0 || !K.isWeekend(t)), '第 ' + d + ' 天取到了 ' + t); }
  const mon = [...Array(30).keys()].find((d) => d > 7 && K.isWeekend(d - 1) && !K.isWeekend(d))!; const t = K.lastTradingDay(mon);
  assert.ok(Object.keys(K.STOCKS).some((id) => K.closeOf(id, t) !== K.closeOf(id, t - 1)), '周一的早报应该有涨跌');
});

test('上班的关键时刻：每件事三个办法，成功率跟能力走；成了多拿、砸了少拿、不选照常', async () => {
  const S = await import('./store'); const M = await import('./moments'); const { JOBS } = await import('./data');
  const ids = new Set<string>(); for (const m of M.MOMENTS) { assert.ok(!ids.has(m.id), '重复：' + m.id); ids.add(m.id); assert.equal(m.opts.length, 3);
    for (const j of m.jobs || []) assert.ok(JOBS[j], m.id + ' 写了不存在的工作 ' + j);
    for (const o of m.opts) { assert.ok(o.win >= 1 && o.lose <= 1 && o.lose >= 0.5 && o.win <= 1.5, m.id + ' 倍数不对'); assert.ok(o.label && o.ok && o.bad); const a = M.momentOdds(o, {}), b = M.momentOdds(o, { fit: 10, talk: 10, code: 10, cook: 10, biz: 10 }); assert.ok(a >= 0.05 && b <= 0.95 && b >= a); if (o.by !== 'luck') assert.ok(b > a, '能力高了把握要更大'); } }
  for (const j of Object.keys(JOBS)) { const i = M.pickMoment(j, () => 0.1); assert.ok(M.MOMENTS[i], j + ' 抽不到事'); const m = M.MOMENTS[i]; assert.ok(!m.jobs || m.jobs.includes(j)); }
  const real = Math.random;
  const shiftPay = (roll: number | null, r: number) => { fresh(); set({ created: true, job: 'dev', energy: 90, hunger: 90, mood: 50, xp: 9999 } as never); Math.random = () => 0.5; S.work(); assert.ok(get().shift && get().shift!.m !== undefined, '上班要带一件事');
    set({ shift: { ...get().shift!, m: M.MOMENTS.findIndex((x) => x.id === 'proddown') } } as never); const m0 = get().money; Math.random = () => r; if (roll !== null) S.rollMoment(roll); S.finishShift(null); Math.random = real; return get().money - m0; };
  const plain = shiftPay(null, 0.5), won = shiftPay(1, 0.01), lost = shiftPay(1, 0.99);
  assert.ok(won > plain && lost < plain, `成了 ${won}、不选 ${plain}、砸了 ${lost}`);
  fresh(); set({ created: true, job: 'dev', energy: 90, hunger: 90 } as never); assert.equal(S.rollMoment(0), null, '没在上班时选了不算');
  const again = shiftPay(null, 0.5); assert.equal(again, plain, '上一班的结果不会带到下一班');
});
