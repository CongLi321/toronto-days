// 屋里能做的事：表里的字和数字对得上规格，每件事都守“比卡上的事弱”那几条规矩；算出来的点（用家具时站哪、玩家平常站哪）不进家具、不挤人、不堵门，左右对调过的屋子也一样。
import test from 'node:test';
import assert from 'node:assert/strict';
import { ACTS, NEEDS, PLACE_DEFS, type Need } from './data';
import { PLACE_ROOM, ROOM_KINDS, ROOM_REFS } from './venues';
import { boxOf, footOf, roomPlan, type Item, type Mover, type Part, type RoomPlan, type Stand } from './venueRooms';
import { BIG_PROPS, SMALL_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { dressPlan, dressSpots } from './roomDress';
import { ANY, DRESS_USE, ROOM_USE, afterThing, barLine, busyLine, canDo, lineOf, spotsOf, thingsOf, visitorSpots, type Nums, type Thing } from './roomUse';

const name = (p: { kind: string; v?: string }) => p.kind + (p.v ? '/' + p.v : '');
const rectGap = (x: number, z: number, f: number[]) => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));
const segGap = (x: number, z: number, a: number[], b: number[]) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, u = L ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)) : 0; return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u); };
/* 量出来的数留一丝余地：刚好卡在线上的点，开方出来可能差在最后一位 */
const T = 1e-6;
const SEEDS = [0, 1, 5];
/** 表里全部的事（每个对象只算一次），连装扮的摆设那几行 */
const everything = (): Thing[] => [...new Set([...Object.values(ROOM_USE).flat(), ...ANY, ...DRESS_USE])];
/** 哪间屋子都认的：通用的几件，后面跟着装扮的摆设 */
const GENERIC = [...ANY, ...DRESS_USE];
const stdNames = (p: RoomPlan) => new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n));

/** 左右对调一间屋子（请求 1 的装扮会这么做）：零件的 x、ry、rz 取反，人的 x 和朝向取反，路线跟着翻 */
const flipPart = (p: Part): Part => ({ ...p, p: [-p.p[0], p.p[1], p.p[2]], ...(p.ry !== undefined ? { ry: -p.ry } : {}), ...(p.rz !== undefined ? { rz: -p.rz } : {}) });
const flipWho = (s: Stand): Stand => { const o: Stand = { ...s, x: -s.x }; if (s.ry !== undefined) o.ry = -s.ry; if (s.walk) o.walk = s.walk[2] === undefined ? [-s.walk[0], s.walk[1]] : [-s.walk[0], s.walk[1], -s.walk[2]]; return o; };
const mirror = (p: RoomPlan): RoomPlan => ({ ...p, items: p.items.map((it): Item => ({ ...it, parts: it.parts.map(flipPart) })), stand: p.stand.map(flipWho), extras: p.extras.map(flipWho),
  movers: p.movers.map((m): Mover => ({ ...m, parts: m.parts.map(flipPart), a: [-m.a[0], m.a[1], m.a[2]], b: [-m.b[0], m.b[1], m.b[2]] })) });
/** 每间屋子配色 0、1、5，再各左右对调一遍 */
const plans = (): { p: RoomPlan; tag: string }[] => ROOM_REFS.flatMap((r) => SEEDS.flatMap((s) => { const p = roomPlan(r, s); return [{ p, tag: `${name(p)}#${s}` }, { p: mirror(p), tag: `${name(p)}#${s} 对调` }]; }));
/** 两侧的门口（屋子测试里“堵着门”的那一块，左右墙都算） */
const inDoor = (p: RoomPlan, x: number, z: number) => Math.abs(x) > p.w / 2 - 1.0 && Math.abs(z - p.door) < 0.6;

// ── 一、表 ──
/* 规格 1.4 的十一行，原样抄在这里：谁改了表里的字或者数字，这里就会红 */
const ROWS: { at: string[]; n: string[]; label: string; cost: number; mins: number; need: Partial<Record<Need, number>>; skill?: [string, number]; pose?: string; hold?: string; tryOn?: boolean; say: string[] }[] = [
  { at: ['gym'], n: ['treadmill'], label: 'Run 10 min', cost: 3, mins: 10, need: { fun: 2, energy: -4, hygiene: -3 }, skill: ['fit', 0.04], pose: 'Run', say: ['Ran ten minutes. Bumped the incline to 3 and started gasping.', 'The person beside you has already done five K. You pretend not to notice.'] },
  { at: ['netbar'], n: ['computer station'], label: 'Play a round', cost: 3, mins: 20, need: { fun: 6 }, pose: 'Sitting', say: ['Started a match. A teammate said "stay calm", then went down first.', 'You won. Too bad nobody saw.'] },
  { at: ['ktv'], n: ['karaoke console'], label: 'Pick a song', cost: 5, mins: 6, need: { fun: 3, social: 2 }, hold: 'mic', say: ['You hit the chorus of "Livin\' on a Prayer" and someone in the next room belts along.', 'Halfway through skipping the song, a friend grabs your hand.'] },
  { at: ['mall', 'shop/clothes'], n: ['mannequin', 'clothing rack'], label: 'Try one on', cost: 0, mins: 8, need: { fun: 2 }, tryOn: true, say: ['Fits not bad. The price on the tag, not so much.', 'One spin in front of the mirror: maybe after next payday.'] },
  { at: ['netbar', 'eatery', 'shop'], n: ['drink cooler', 'drink fridge', 'freezer case'], label: 'Buy water', cost: 4, mins: 2, need: { hunger: 3, energy: 1 }, hold: 'cup', say: ['Ice cold. Half the bottle gone in one gulp.', 'Tap, beep, four bucks.'] },
  { at: ['eatery', 'pet', 'market'], n: ['fish tank'], label: 'Watch the fish', cost: 0, mins: 5, need: { fun: 1 }, say: ['One presses up to the glass and stares at you. You stare back.', 'You count up to seven, then they all scramble again.'] },
  { at: ['arena'], n: ['ping pong table'], label: 'Hit a few balls', cost: 0, mins: 10, need: { fun: 3, energy: -3 }, hold: 'racket', say: ['Two serves. The second clipped the edge, and the other side says it doesn\'t count.', 'You can\'t return the old guy\'s spin. Respect.'] },
  { at: ['library', 'cafe'], n: ['bookshelf'], label: 'Flip a few pages', cost: 0, mins: 10, need: { fun: 3 }, say: ['Read two pages, remembered one line. Good enough.', 'Pulled one out, then carefully put it back.'] },
  { at: ['mahjong'], n: ['Community game table'], label: 'Watch a few rounds', cost: 0, mins: 10, need: { fun: 2, social: 1 }, say: ['A neighbour slides over a chair and explains the opening move.', '"Just for fun, no betting, eh." The owner says it again.'] },
  /* 2026-11-27, the sixty places: five more seat names, the benches / seat rows of the new rooms in rooms/sixtyRooms.ts (same button, same numbers) */
  { at: ['*'], n: ['Sofa', 'waiting room seat', 'gate seat', 'waiting chair', 'clinic chair', 'bench', 'seating bench', 'platform seat', 'plastic stool', 'waiting bench', 'boardwalk bench', 'viewing bench', 'dugout bench', 'lawn bench', 'team bench', 'park bench'], label: 'Sit a while', cost: 0, mins: 15, need: { energy: 2, fun: 1 }, pose: 'Sitting', say: ['You sit down. Your legs finally feel like your own again.', 'Zoned out for a bit. Nobody rushed you.'] },
  { at: ['*'], n: ['Potted plant'], label: 'Water it', cost: 0, mins: 4, need: { fun: 1 }, say: ['There was dust on the leaves, so you wiped it off.', 'It looks a little taller than last time.'] },
];
/* 规格 1.5 第二批，一样原样抄在这里：屋子的键、家具、按钮、钱、分钟、结果、姿势、手里拿的、做完说的话。两档：看一看 = 免费 · 5 · 娱乐 +1；上手 = 免费 · 8 · 娱乐 +2 */
type Row2 = { at: string; n: string; label: string; cost: number; mins: number; need: Partial<Record<Need, number>>; pose: string; hold?: string; say: string[] };
const look = (at: string, n: string, label: string, say: string): Row2 => ({ at, n, label, cost: 0, mins: 5, need: { fun: 1 }, pose: 'Idle', say: [say] });
const hands = (at: string, n: string, label: string, say: string): Row2 => ({ at, n, label, cost: 0, mins: 8, need: { fun: 2 }, pose: 'Idle', say: [say] });
const ROWS2: Row2[] = [
  { at: 'court', n: 'public gallery', label: 'Sit in 10 min', cost: 0, mins: 10, need: { fun: 1 }, pose: 'Sitting', say: ['The gavel comes down and nobody dares to cough.'] },
  look('market', 'repair bench', 'Watch the repair', 'One blast of the heat gun and the screen lifts right off, like a magic trick.'),
  { at: 'class', n: 'classroom desk', label: 'Sit in a while', cost: 0, mins: 10, need: { fun: 1 }, pose: 'Sitting', say: ['Sat in the back row for ten minutes and took two lines of notes.'] },
  look('factory', 'assembly line', 'Watch the line', 'Board after board, not one second of pause.'), look('factory', 'robot arm', 'Watch the robot arms', 'Four robot arms turn at once and sparks spray across the floor.'),
  { at: 'bar', n: 'stage', label: 'Listen to a song', cost: 0, mins: 6, need: { fun: 1 }, pose: 'Idle', hold: 'phone', say: ['The singer hits the chorus and someone up front holds up a phone light.'] },
  { at: 'depot', n: 'roll cage', label: 'Lend a hand', cost: 0, mins: 5, need: { social: 1 }, pose: 'Idle', hold: 'box', say: ['Helped the clerk lift two big boxes onto the shelf. He said thanks.'] }, look('depot', 'conveyor belt', 'Watch the conveyor', 'The boxes line up and move along, more orderly than rush hour.'),
  look('studio', 'easel', 'Watch them paint', 'A few strokes and there\'s a sunflower standing tall.'), hands('studio/pottery', 'pottery wheel', 'Try the clay', 'The clay spun crooked. The teacher says: crooked is still yours.'),
  /* 规格原话是「焊锡冒了一缕烟」：语言包不许出现烟字，换成白气 */
  look('workshop', 'workbench', 'Watch the soldering', 'A wisp of white smoke off the solder, and the light comes on.'), look('workshop/drone', 'test flight cage', 'Watch a test flight', 'The drone hovers in the cage, steady as if nailed to the air.'),
  { at: 'dorm', n: 'bunk bed', label: 'Rest on the bunk', cost: 0, mins: 15, need: { energy: 2 }, pose: 'Sitting', say: ['The mattress is a bit hard, but you can lie flat.'] },
  { at: 'temple', n: 'bell', label: 'Ring the bell', cost: 0, mins: 4, need: { fun: 1 }, pose: 'Idle', say: ['"Dong—" The sound hangs in the air a while before it fades.'] },
  { at: 'temple', n: 'donation box', label: 'Donate', cost: 5, mins: 2, need: { fun: 2, social: 1 }, pose: 'Idle', say: ['Dropped in five bucks. Didn\'t say what you wished for. You know.'] },
  look('control', 'operator console', 'Watch the big screen', 'A wall of numbers flickering. The shift supervisor doesn\'t even look back.'), look('metro', 'route map', 'Check the map', 'You count it out: two transfers to get home.'), look('nightmkt', 'sidewalk stall', 'Crouch for a look', 'Hair ties, three for a buck. You pick through them forever and buy none.'),
  look('cafe/tea', 'sandwich board', 'See today\'s deal', '"Second cup half price." But there\'s only one of you.'), look('shop/pharmacy', 'glass case', 'Look', 'You look over everything and still only recognize the Tylenol.'), hands('showroom/ebike', 'E-bike', 'Hop on and try', 'Squeezed the brakes, twisted the throttle. Fun even with the power off.'),
  look('hall/jobs', 'job board', 'Read job postings', '"Cash daily, day shifts, no experience needed." All three flyers say the same thing.'), look('hall/border', 'self-serve lane', 'Watch people cross', 'Beep. The gate opens, and the people behind are already pushing.'),
  hands('museum/expo', 'exhibitor booth', 'Visit a booth', 'The guy at the booth hands you a flyer and a pen.'), { at: 'museum/old', n: 'millstone', label: 'Push the millstone', cost: 0, mins: 4, need: { fun: 1 }, pose: 'Idle', say: ['Pushed it half a turn. Heavier than it looks.'] },
];
/** 装扮的七件摆设认成什么事（规格 1.5 最后一段） */
const DRESS_ROWS: [string, string][] = [['vending machine', 'Buy water'], ['fish tank cabinet', 'Watch the fish'], ['Money tree', 'Water it'], ['areca palm', 'Water it'], ['pothos plant stand', 'Water it'], ['newspaper rack', 'Flip a few pages'], ['guitar stand', 'Strum it']];

test('第一批的表：哪种屋子的哪件家具、按钮上的字、钱、分钟、结果、做完说的话，都和规格一样', () => {
  for (const row of ROWS) {
    const where = new Map<string, Thing[]>([...Object.entries(ROOM_USE).map(([k, list]): [string, Thing[]] => [k, list.filter((t) => t.label === row.label)]), ['*', ANY.filter((t) => t.label === row.label)]]);
    assert.deepEqual([...where].filter(([, list]) => list.length).map(([k]) => k).sort(), [...row.at].sort(), `"${row.label}」放在哪几种屋子`);
    const got = [...where.values()].flat();
    assert.deepEqual([...new Set(got.map((t) => t.n))].sort(), [...row.n].sort(), `"${row.label}」认哪几件家具`);
    for (const t of got) {
      const tag = `${t.n} → ${t.label}`;
      assert.equal(t.cost, row.cost, tag + ' 的钱'); assert.equal(t.mins, row.mins, tag + ' 的分钟'); assert.deepEqual(t.need, row.need, tag + ' 的结果'); assert.deepEqual(t.skill, row.skill, tag + ' 的技能');
      assert.equal(t.pose || 'Idle', row.pose || 'Idle', tag + ' 的姿势'); assert.equal(t.hold, row.hold, tag + ' 手里拿的'); assert.equal(!!t.tryOn, !!row.tryOn, tag + ' 换不换上衣'); assert.deepEqual(t.say, row.say, tag + ' 说的话');
      assert.equal(t.act, undefined); assert.equal(t.run, undefined); assert.ok(t.icon, tag + ' 没有图标');
    }
  }
  /* 机场、钓台和第二批的行加进来以后不在这张对照表里也行（它们过下面“数字的规矩”那一项），但第一批这十一行不许走样 */
  /* 键都是真有的屋子：种类在 ROOM_KINDS 里，带变体的那一间真的搭得出来 */
  for (const k of Object.keys(ROOM_USE)) { const [kind, v] = k.split('/'); assert.ok((ROOM_KINDS as readonly string[]).includes(kind), k + ' 不是一种屋子'); if (v) assert.ok(ROOM_REFS.some((r) => r.kind === kind && r.v === v), k + ' 没有这个变体'); }
  /* 同一个按钮在哪儿都是同一组数字（一间屋里按“做什么”限数，靠的就是这个） */
  const byLabel = new Map<string, Thing>();
  for (const t of everything()) { const o = byLabel.get(t.label); if (!o) { byLabel.set(t.label, t); continue; } assert.deepEqual([t.cost, t.mins, t.need, t.skill, t.say, t.max], [o.cost, o.mins, o.need, o.skill, o.say, o.max], `"${t.label}」在两处写得不一样`); }
  for (const t of ANY) assert.equal(t.max, t.label === 'Sit a while' ? 1 : undefined, '一间屋里“坐一会儿”只排一处');
  assert.equal(ANY.find((t) => t.n === 'Sofa')?.icon, '🛋️'); assert.equal(ROOM_USE.gym[0].icon, '🏃'); assert.equal(ANY.find((t) => t.n === 'Potted plant')?.icon, '🪴');
});

test('这间屋子认哪些家具：种类/变体的排最前，再是种类的，再是通用的，最后是装扮的摆设；同一个家具名只认最前面那一条', () => {
  const sea = thingsOf('eatery', 'seafood'); assert.deepEqual(sea.slice(0, 2).map((t) => t.n), ['drink cooler', 'fish tank']); assert.deepEqual(sea.slice(2), GENERIC);
  /* 电子市场：种类的两行（鱼缸、维修台）都认；电子厂和汽车厂共用一张表，各认各的家具 */
  assert.deepEqual(thingsOf('market', 'phones').slice(0, 2).map((t) => t.n), ['fish tank', 'repair bench']); assert.deepEqual(thingsOf('factory', 'car').slice(0, 2).map((t) => t.n), ['assembly line', 'robot arm']);
  assert.deepEqual(thingsOf('studio', 'pottery').slice(0, 2).map((t) => t.n), ['pottery wheel', 'easel']); assert.deepEqual(thingsOf('workshop', 'drone').slice(0, 2).map((t) => t.n), ['test flight cage', 'workbench']);
  const cl = thingsOf('shop', 'clothes'); assert.deepEqual(cl.slice(0, 4).map((t) => t.n), ['mannequin', 'clothing rack', 'drink fridge', 'freezer case']); assert.equal(cl[0], ROOM_USE['shop/clothes'][0]);
  assert.deepEqual(thingsOf('shop', '').map((t) => t.n).slice(0, 2), ['drink fridge', 'freezer case']); assert.deepEqual(thingsOf('shop'), thingsOf('shop', undefined));
  /* 没有这种屋子、名字撞上对象自带的东西：只认通用的，不出错 */
  for (const k of ['没有这种屋子', 'constructor', '__proto__', 'toString', '']) { assert.deepEqual(thingsOf(k), GENERIC, k); assert.deepEqual(thingsOf(k, 'constructor'), GENERIC, k); }
  /* 每一间真的屋子：自己的行排在前面，后面跟着通用的和装扮的摆设；没有自己的行的屋子（大堂、办公室、银行、旅馆……）拿到的就是通用的那几条，靠椅子、绿植和装扮的摆设 */
  let bare = 0;
  for (const r of ROOM_REFS) {
    const list = thingsOf(r.kind, r.v), ns = list.map((t) => t.n), own = [...(r.v ? ROOM_USE[r.kind + '/' + r.v] || [] : []), ...(ROOM_USE[r.kind] || [])];
    assert.equal(new Set(ns).size, ns.length, name(r) + ' 有重复的家具名');
    if (!own.length) { bare++; assert.deepEqual(list, GENERIC, name(r)); continue; }
    assert.equal(list[0], own[0], name(r) + ' 自己的行排最前'); for (const t of GENERIC) assert.ok(ns.includes(t.n), `${name(r)} 认不出通用的「${t.n}"`);
  }
  assert.ok(bare >= 1, '大堂、办公室这些屋子没有自己的行，靠通用的那几件');
});

test('表里每个家具名，在它那种屋子的图纸里真的找得到；通用的至少在一间里找得到', () => {
  const all = ROOM_REFS.map((r) => ({ r, names: stdNames(roomPlan(r, 0)) }));
  for (const [k, list] of Object.entries(ROOM_USE)) {
    const [kind, v] = k.split('/'), rooms = all.filter((x) => x.r.kind === kind && (!v || x.r.v === v));
    for (const t of list) assert.ok(rooms.some((x) => x.names.has(t.n)), `${k} 的图纸里没有一件叫「${t.n}」的占地家具`);
  }
  /* 通用的每一件都至少在一间屋子里找得到（候机椅在登机口那间屋里） */
  for (const t of ANY) assert.ok(all.some((x) => x.names.has(t.n)), `没有一间屋子里有「${t.n}"`);
});

test('数字的规矩：是“一口”不是一顿，比卡上的事弱；涨饱腹、涨技能的一定花钱；每句话 6–40 个字', () => {
  /* 这间屋子卡上的事：键对得上的场所（PLACE_ROOM）在 PLACE_DEFS 里挂的那些 */
  const cardActs = (key: string) => { const [kind, v] = key.split('/'); return Object.entries(PLACE_ROOM).filter(([, r]) => r.kind === kind && (!v || r.v === v)).flatMap(([id]) => PLACE_DEFS[id]?.acts || []).map((id) => ACTS[id]).filter(Boolean); };
  const keyed: [string, Thing][] = [...Object.entries(ROOM_USE).flatMap(([k, list]) => list.map((t): [string, Thing] => [k, t])), ...GENERIC.map((t): [string, Thing] => ['*', t])];
  for (const [key, t] of keyed) {
    const tag = `${key}"${t.n} → ${t.label}"`;
    assert.ok(t.n && t.icon && [...t.label].length >= 4 && [...t.label].length <= 20, tag + ' 的名字、图标、按钮（按钮上的字 4–20 个）');
    assert.ok(t.say.length >= 1 || !!t.run, tag + ' 没有做完说的话（交给别的文件处理的事可以不写）');
    for (const line of [...t.say, ...(t.ing ? [t.ing] : [])]) assert.ok(!/\bsmoking|cigarette/i.test(line) && !/gambl|\bbets?\b/i.test(line), `${tag}: "${line}」里有不该出现的字`); /* 麻将馆老板那句“只玩不赌”是在说不赌，游戏里本来就有 */
    for (const line of t.say) { const n = [...line].length; assert.ok(n >= 12 && n <= 90 && line === line.trim(), `${tag}: "${line}"${n} 个字`); }
    if (t.ing) assert.match(t.ing, /^[A-Z][a-z]+( [a-z]+){0,2}…$/, tag);
    if (t.act || t.run) continue; /* 用的是现成那件事的数字，或者根本不改数字 */
    assert.ok(Number.isInteger(t.cost) && t.cost >= 0 && Number.isInteger(t.mins) && t.mins >= 2 && t.mins <= 30, tag + ' 的钱和分钟');
    const need = Object.entries(t.need || {}) as [Need, number][], up = need.reduce((n, [, v]) => n + Math.max(0, v), 0), e = t.need?.energy || 0;
    for (const [k, v] of need) assert.ok(NEEDS[k] && Number.isInteger(v) && v !== 0 && v >= -6, `${tag} 的 ${k}`);
    assert.ok(up <= 6, `${tag} 涨了 ${up} 点，超过 6`);
    assert.ok(up / t.mins <= 0.3 + 1e-9 || t.cost >= up, `${tag} 每分钟涨 ${(up / t.mins).toFixed(2)}，又没花够钱`);
    /* 精力：不花钱的每分钟最多 0.15（回家睡觉是每小时 12）；花了钱的，一块钱最多换一点（买瓶水那一行靠的是这半句） */
    if (e > 0) assert.ok(e / t.mins <= 0.15 + 1e-9 || t.cost >= up, `${tag} 的精力涨得比回家睡觉还快`);
    if ((t.need?.hunger || 0) > 0) assert.ok(t.cost > 0 && t.cost >= up, `${tag} 涨饱腹却不花钱（或者花得比涨的少）`);
    if (t.skill) {
      assert.ok(t.cost > 0, tag + ' 涨技能却不花钱'); assert.notEqual(key, '*', tag + '：通用的事不涨技能（没有哪张卡可以比）');
      const same = cardActs(key).filter((a) => a.skill && a.skill[0] === t.skill![0]); assert.ok(same.length, tag + '：这间屋子的卡上没有涨这个技能的事');
      for (const a of same) assert.ok(t.skill[1] / t.mins <= a.skill![1] / a.mins + 1e-9, `${tag} 涨技能比卡上的「${a.name}」还快`);
    }
  }
  /* 跑步机和撸铁比：十分钟 0.04，一小时 0.3 */
  const run = ROOM_USE.gym[0]; assert.deepEqual(ACTS.gym.skill, ['fit', 0.3]); assert.equal(ACTS.gym.mins, 60); assert.ok(run.skill![1] / run.mins < ACTS.gym.skill![1] / ACTS.gym.mins);
  /* 网吧打一把和卡上的开黑比：每分钟 0.3 对 0.39 */
  assert.ok(6 / 20 < (ACTS.netbar.need?.fun || 0) / ACTS.netbar.mins);
});

test('左下角那一条上的字、做完说的话、做不了的原因', () => {
  const run = ROOM_USE.gym[0], sofa = ANY[0], water = ROOM_USE.shop[0];
  assert.equal(barLine(run), '🏃 treadmill · Run 10 min · $3 · 10 min'); assert.equal(barLine(sofa), '🛋️ Sofa · Sit a while · Free · 15 min'); assert.equal(barLine(water), '🥤 drink fridge · Buy water · $4 · 2 min');
  assert.equal(barLine({ ...run, n: 'gate counter', icon: '🛫', label: 'Board · Fly home', mins: 720, act: 'flyhome' }, 600), '🛫 gate counter · Board · Fly home · $600 · 720 min');
  assert.equal(busyLine(run), 'Running…'); assert.equal(busyLine(water), 'One moment…');
  assert.deepEqual([0, 1, 2, 3, -1, 2.7].map((k) => lineOf(run, k)), [run.say[0], run.say[1], run.say[0], run.say[1], run.say[1], run.say[0]], '轮着来');
  /* 钱：刚好够就能做，差一块不行；不花钱的事身上没钱也能做 */
  assert.equal(canDo(run, { money: 3, energy: 80 }), ''); assert.equal(canDo(run, { money: 2, energy: 80 }), 'Not enough money'); assert.equal(canDo(sofa, { money: 0, energy: 0 }), '');
  /* 精力：会掉精力的事，精力不够掉的这个数就不让做；先看钱再看精力 */
  assert.equal(canDo(run, { money: 100, energy: 4 }), ''); assert.equal(canDo(run, { money: 100, energy: 3.9 }), 'Too tired. Rest first'); assert.equal(canDo(run, { money: 0, energy: 0 }), 'Not enough money');
  assert.equal(canDo(ROOM_USE.arena[0], { money: 0, energy: 2 }), 'Too tired. Rest first'); assert.equal(canDo(water, { money: 4, energy: 0 }), '', '涨精力的事再累也能做');
  /* 带 act 的事用现成那件事的钱和精力门槛 */
  assert.equal(canDo(sofa, { money: 599, energy: 50 }, { cost: 600, needEnergy: 10 }), 'Not enough money'); assert.equal(canDo(sofa, { money: 600, energy: 9 }, { cost: 600, needEnergy: 10 }), 'Too tired. Rest first'); assert.equal(canDo(sofa, { money: 600, energy: 10 }, { cost: 600, needEnergy: 10 }), '');
});

test('机场和钓台的动作按规格登记，各场馆的互动使用已知的 run 名称', () => {
  const pick = (key: string) => ROOM_USE[key].map((t) => ({ n: t.n, label: t.label, cost: t.cost, mins: t.mins, need: t.need, act: t.act, run: t.run, say: t.say }));
  /* 出发大厅：柜台办十分钟，自助值机机两分钟（规格 3.4 的「10 / 2」）；按钮字不一样，因为同一个按钮在哪儿都得是同一组数字 */
  assert.deepEqual(pick('hall/airport'), [{ n: 'check-in counter', label: 'Get boarding pass', cost: 0, mins: 10, need: undefined, act: undefined, run: 'pass', say: [] }, { n: 'check-in kiosk', label: 'Self check-in', cost: 0, mins: 2, need: undefined, act: undefined, run: 'pass', say: [] }]);
  assert.deepEqual(pick('hall/security'), [{ n: 'metal detector', label: 'Go through security', cost: 0, mins: 5, need: undefined, act: undefined, run: 'security', say: [] }]);
  assert.deepEqual(pick('hall/gate'), [
    { n: 'gate counter', label: 'Board · Fly home', cost: 600, mins: 720, need: undefined, act: 'flyhome', run: 'board', say: [] },
    { n: 'floor-to-ceiling window', label: 'Watch the planes', cost: 0, mins: 30, need: undefined, act: 'planes', run: undefined, say: ['One after another. Who knows which one is carrying someone just arriving in Toronto.'] },
    { n: 'charging station', label: 'Charge up', cost: 0, mins: 15, need: { energy: 2, fun: 1 }, act: undefined, run: undefined, say: ['Crouched by the charging station while the battery crawls from 12% to 31%.'] }]);
  assert.deepEqual(pick('hall/arrivals'), [
    { n: 'baggage carousel', label: 'Wait for bags', cost: 0, mins: 8, need: { fun: 1, social: 1 }, act: undefined, run: undefined, say: ['The carousel goes around three times. The first bag out is never yours.', 'Helped the auntie beside you lift her suitcase off.'] },
    { n: 'info desk', label: 'Ask directions', cost: 0, mins: 4, need: { social: 1 }, act: undefined, run: undefined, say: ['"For downtown, take the UP Express. Out the door and turn right."'] }]);
  assert.deepEqual(pick('pier'), [{ n: 'fishing spot', label: 'Start fishing', cost: 3, mins: 30, need: undefined, act: undefined, run: 'fish', say: [] }, { n: 'fishing report board', label: 'Check the report', cost: 0, mins: 0, need: undefined, act: undefined, run: 'fishinfo', say: [] }]);
  /* 登机就是「飞回老家看爸妈」、看飞机就是「看飞机起降」：表里抄的钱和分钟和 ACTS 对得上，话也是那句 */
  const board = ROOM_USE['hall/gate'][0], planes = ROOM_USE['hall/gate'][1];
  assert.deepEqual([board.cost, board.mins], [ACTS.flyhome.cost, ACTS.flyhome.mins]); assert.deepEqual([planes.cost, planes.mins], [ACTS.planes.cost, ACTS.planes.mins]); assert.equal(planes.say[0], ACTS.planes.text);
  assert.equal(barLine(board, 600), '🛫 gate counter · Board · Fly home · $600 · 720 min'); assert.equal(barLine(ROOM_USE.pier[0]), '🎣 fishing spot · Start fishing · $3 · 30 min'); assert.equal(barLine(ROOM_USE.pier[1]), '📋 fishing report board · Check the report · Free', '不费时间的不写分钟');
  /* 钱不够买饵就开不了钓；看鱼讯牌身上没钱也行。登机按「飞回老家」的钱和精力门槛拦 */
  assert.equal(canDo(ROOM_USE.pier[0], { money: 2, energy: 50 }), 'Not enough money'); assert.equal(canDo(ROOM_USE.pier[1], { money: 0, energy: 0 }), '');
  assert.equal(canDo(board, { money: 599, energy: 50 }, { cost: 600, needEnergy: ACTS.flyhome.needEnergy }), 'Not enough money'); assert.equal(canDo(board, { money: 600, energy: 9 }, { cost: 600, needEnergy: ACTS.flyhome.needEnergy }), 'Too tired. Rest first');
  /* 名称要与处理这些互动的组件一致。 */
  assert.deepEqual([...new Set(everything().flatMap((t) => (t.run ? [t.run] : [])))].sort(), ['board', 'carlook', 'exhibitBricklin', 'exhibitGalt', 'exhibitSpecial', 'fish', 'fishinfo', 'miltonLap', 'nathanMeet', 'nathanPhoto', 'pass', 'practice21', 'security', 'squareMeet', 'squarePhoto']);
  /* 每间屋子排在第一个的是自己的事；规格点了名的事都排得上；开钓坐得上钓位（图纸里钓位上那个现成的座） */
  const want: Record<string, string[]> = { 'hall/airport': ['Get boarding pass', 'Self check-in'], 'hall/security': ['Go through security'], 'hall/gate': ['Board · Fly home', 'Watch the planes', 'Charge up', 'Sit a while'], 'hall/arrivals': ['Wait for bags', 'Ask directions', 'Sit a while', 'Water it'], pier: ['Start fishing', 'Check the report', 'Sit a while'] };
  for (const [k, labels] of Object.entries(want)) {
    const ref = ROOM_REFS.find((r) => name(r) === k); assert.ok(ref, k + ' 不在屋子名单里'); const got = spotsOf(roomPlan(ref, 0)).map((s) => s.thing.label);
    assert.equal(got[0], labels[0], k + ' 的第 0 个点'); for (const l of labels) assert.ok(got.includes(l), `${k} 里排不上「${l}"`);
  }
  const fish = spotsOf(roomPlan({ kind: 'pier' }, 0)).filter((s) => s.thing.label === 'Start fishing'); assert.equal(fish.length, 2, '五个钓位排两个');
  for (const s of fish) assert.ok(s.seat && s.seat.a === 'Sitting' && s.seat.on && !s.seat.staff, '开钓的人坐到钓位上');
});

test('从新角色的数字出发随手做 500 件事：钱不为负，各项需求在 0–100 之间', () => {
  const KEYS = Object.keys(NEEDS) as Need[], all = everything().filter((t) => !t.act && !t.run);
  let seed = 20261127; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  /* 两个人：一个是刚建好的角色（store.ts 的 fresh：$1100），一个身上只有 $10——后一个会真的碰到“钱不够” */
  for (const start of [1100, 10]) {
    let s: Nums = { money: start, hunger: 70, energy: 80, fun: 60, social: 55, hygiene: 75, bladder: 80 }, done = 0, broke = 0;
    for (let step = 0; step < 500; step++) {
      const t = all[Math.floor(rnd() * all.length)], why = canDo(t, s);
      if (why) { if (why === 'Not enough money') { broke++; assert.ok(s.money < t.cost); } else { assert.equal(why, 'Too tired. Rest first'); assert.ok(s.energy < -(t.need?.energy || 0)); } continue; }
      const before = s;
      for (const k of KEYS) s = { ...s, [k]: Math.max(0, s[k] - (NEEDS[k].perHour * t.mins) / 60) }; /* 做事的时候时间在走，各项需求照常往下掉 */
      s = afterThing(t, s); done++;
      assert.equal(s.money, before.money - t.cost); assert.ok(s.money >= 0, `第 ${step} 步「${t.label}」之后钱是 ${s.money}`);
      for (const k of KEYS) assert.ok(Number.isFinite(s[k]) && s[k] >= 0 && s[k] <= 100, `第 ${step} 步「${t.label}」之后 ${k} 是 ${s[k]}`);
    }
    assert.ok(done >= 100, `$${start} 起步只做成了 ${done} 件`);
    if (start === 10) { assert.ok(broke > 0, '身上只有十块的人该碰到过“钱不够”'); assert.ok(s.money < 3, '最后连最便宜的三块也付不起了'); } else assert.equal(broke, 0, '一千一百块够做这 500 件小事');
  }
  /* 一直跑步机：跑到精力不够 4 点就说太累了，之后一分钱也不再扣，精力不会掉成负数 */
  { const run = ROOM_USE.gym[0]; let s: Nums = { money: 1100, hunger: 70, energy: 80, fun: 60, social: 55, hygiene: 75, bladder: 80 }, done = 0, stopped = 0;
    for (let k = 0; k < 40; k++) { const why = canDo(run, s); if (why) { assert.equal(why, 'Too tired. Rest first'); stopped++; continue; } assert.equal(stopped, 0, '说了太累以后不会又让跑'); s = afterThing(run, { ...s, energy: Math.max(0, s.energy - (NEEDS.energy.perHour * run.mins) / 60) }); done++; assert.ok(s.energy >= 0); }
    assert.equal(done, 17, '从 80 点精力出发，一次掉 4 点、十分钟自己再掉三分之二点'); assert.equal(stopped, 23); assert.equal(s.money, 1100 - 3 * 17); assert.ok(s.energy < 4); assert.equal(s.hygiene, 75 - 3 * 17); assert.equal(s.fun, 60 + 2 * 17); }
  /* 结算不动原来那份数字；需求夹在 0–100 */
  const s0: Nums = { money: 5, hunger: 99, energy: 1, fun: 98, social: 0, hygiene: 2, bladder: 50 }, s1 = afterThing(ROOM_USE.gym[0], s0);
  assert.deepEqual(s0, { money: 5, hunger: 99, energy: 1, fun: 98, social: 0, hygiene: 2, bladder: 50 }); assert.deepEqual(s1, { money: 2, hunger: 99, energy: 0, fun: 100, social: 0, hygiene: 0, bladder: 50 });
  assert.deepEqual(afterThing(ROOM_USE.shop[0], s0), { ...s0, money: 1, hunger: 100, energy: 2 });
});

// ── 二、点位 ──
/** 一份图纸上算出来的点守不守规矩：不超过上限，在屋里、不进家具、不挤人、不堵两侧的门，点和点隔得开；能坐上去的位置是真的。返回毛病的清单（原装的、对调的、装扮过的图纸都用它查） */
function spotFaults(p: RoomPlan, tag: string): string[] {
  const bad: string[] = [];
  {
    const std = p.items.filter((it) => it.layer === 'std').map((it) => ({ it, f: footOf(it) })), who = [...p.stand, ...p.extras], sp = spotsOf(p), things = thingsOf(p.kind, p.v);
    if (sp.length > 6) bad.push(`${tag}：点太多（${sp.length})`);
    /* 省电模式只要 4 个：拿到的就是那 6 个的前 4 个，编号不变 */
    assert.deepEqual(spotsOf(p, 4), sp.slice(0, 4), tag); assert.deepEqual(spotsOf(p, 0), [], tag); assert.deepEqual(spotsOf(p, 99), sp, tag); assert.deepEqual(spotsOf(p, NaN), [], tag);
    const perLabel = new Map<string, number>();
    sp.forEach((s, i) => {
      const [x, z] = s.at, me = `${tag}：第 ${i} 个点「${s.thing.n} → ${s.thing.label}"(${x}, ${z})`;
      if (s.i !== i) bad.push(me + ' 的编号不是下标'); if (!things.includes(s.thing)) bad.push(me + ' 不是这间屋子认的家具');
      perLabel.set(s.thing.label, (perLabel.get(s.thing.label) || 0) + 1);
      if (Math.abs(x * 10 - Math.round(x * 10)) > 1e-9 || Math.abs(z * 10 - Math.round(z * 10)) > 1e-9) bad.push(me + ' 不在 0.1 米的格子上');
      if (Math.abs(x) > p.w / 2 - 0.25 + T || Math.abs(z) > p.d / 2 - 0.25 + T) bad.push(me + ' 贴墙或者在屋外');
      for (const o of std) if (rectGap(x, z, o.f) < 0.24 - T) bad.push(`${me} 站进了${o.it.n}`);
      for (const w of who) if (Math.hypot(w.x - x, w.z - z) < 0.5 - T) bad.push(`${me} 和 (${w.x}, ${w.z}) 的人挤在一起`);
      if (inDoor(p, x, z)) bad.push(me + ' 堵着门（左右两侧都算）');
      /* 它说的那件家具：名字对、中心对，人就站在它外沿 0.45–0.9 米的一圈里，面朝着它 */
      const own = std.find((o) => o.it.n === s.thing.n && Math.abs((o.f[0] + o.f[2]) / 2 - s.c[0]) < T && Math.abs((o.f[1] + o.f[3]) / 2 - s.c[1]) < T);
      if (!own) { bad.push(me + ' 找不到它说的那件家具'); return; }
      const d = rectGap(x, z, own.f); if (d < 0.45 - T || d > 0.9 + T) bad.push(`${me} 离家具 ${d.toFixed(2)} 米，不在 0.45–0.9 那一圈里`);
      const nx = Math.max(own.f[0], Math.min(own.f[2], x)), nz = Math.max(own.f[1], Math.min(own.f[3], z)); if ((Math.sin(s.ry) * (nx - x) + Math.cos(s.ry) * (nz - z)) / d < 0.999) bad.push(me + ' 没有面朝家具');
      const high = Math.max(...own.it.parts.map((part) => boxOf(part)[4])); if (!(Math.abs(s.top - high) < 0.006 && s.top > 0.05 && s.top <= p.h + 0.01)) bad.push(`${me} 的高度不对（${s.top}，家具最高处 ${high.toFixed(3)})`);
      if (s.seat) {
        if (!who.includes(s.seat)) bad.push(me + ' 的座位不是图纸里的位置'); if (s.seat.on !== true || s.seat.staff) bad.push(me + ' 的座位不是能坐的位置（要在家具上、不是给店员留的）');
        if (rectGap(s.seat.x, s.seat.z, own.f) >= 0.3) bad.push(me + ' 的座位离这件家具太远'); if (s.seat.a !== s.thing.pose || !(s.thing.pose === 'Sitting' || s.thing.pose === 'Run')) bad.push(me + ' 的座位和这件事的姿势对不上');
      }
      for (let k = i + 1; k < sp.length; k++) { const o = sp[k];
        if (Math.hypot(o.at[0] - x, o.at[1] - z) < 1.2 - T) bad.push(`${tag}：第 ${i},${k} 两个点挨得太近`); if (o.c[0] === s.c[0] && o.c[1] === s.c[1] && o.thing.n === s.thing.n) bad.push(`${tag}：第 ${i},${k} 两个点是同一件家具`);
        if (s.seat && o.seat === s.seat) bad.push(`${tag}：第 ${i},${k} 两个点抢同一个座位`); }
    });
    for (const [label, n] of perLabel) { const max = things.find((t) => t.label === label)?.max ?? 2; if (n > max) bad.push(`${tag}: "${label}」排了 ${n} 处，最多 ${max}`); }
  }
  return bad;
}
test('用家具时站的点：不超过上限，在屋里、不进家具、不挤人、不堵两侧的门，点和点隔得开；能坐上去的位置是真的', () => {
  const bad: string[] = [];
  for (const { p, tag } of plans()) bad.push(...spotFaults(p, tag));
  assert.deepEqual([...new Set(bad)], []);
});

/* 还在重搭的屋子：站位先只要求不少于 3 个；搭完由接手的人把它从这里拿掉。出发大厅（F8）、钓台和机场另外三间都搭好了，和别的屋子一样要 6 个，所以现在是空的 */
const BUILDING = new Set<string>();
/* 给不出 6 个站位的屋子，点名写在这里：屋子 → 给得出几个（不许少于 3）。现在一间都没有 */
const FEWER: Record<string, number> = {};

test('玩家站的空地：每间屋子给得出 6 个，离家具、离人和他们的路线、离能用的点都够远，不堵门，互相隔得开；算两次一样', () => {
  const bad: string[] = [];
  for (const { p, tag } of plans()) {
    const std = p.items.filter((it) => it.layer === 'std').map((it) => ({ it, f: footOf(it) })), who = [...p.stand, ...p.extras], ats = spotsOf(p).map((s) => s.at), vs = visitorSpots(p), flipped = tag.endsWith('对调');
    const want = FEWER[name(p)] ?? 6; assert.ok(want >= 3 && want <= 6);
    if (BUILDING.has(name(p))) { if (vs.length < 3) bad.push(`${tag}：只给得出 ${vs.length} 个站位`); } else if (vs.length !== want) bad.push(`${tag}：给得出 ${vs.length} 个站位，该是 ${want} 个`); /* 左右对调过的也要给得出这么多 */
    assert.deepEqual(visitorSpots(p, 3), vs.slice(0, 3), tag); assert.deepEqual(visitorSpots(p, 12).slice(0, 6), vs, tag); assert.deepEqual(visitorSpots(p, 0), [], tag); assert.ok(visitorSpots(p, 99).length <= 12, tag);
    /* 再量一遍（换一份一模一样的图纸，不让它拿记着的那份）：结果一样 */
    if (!flipped) { const twin = structuredClone(p); assert.deepEqual(visitorSpots(twin), vs, tag + ' 两次算的站位不一样'); assert.deepEqual(spotsOf(twin).map((s) => [s.thing.n, s.at, s.c, s.top]), spotsOf(p).map((s) => [s.thing.n, s.at, s.c, s.top]), tag + ' 两次算的点不一样'); }
    visitorSpots(p, 12).forEach(([x, z], i, all) => {
      const me = `${tag}：第 ${i} 个站位 (${x}, ${z})`;
      if (Math.abs(x * 5 - Math.round(x * 5)) > 1e-9 || Math.abs(z * 5 - Math.round(z * 5)) > 1e-9) bad.push(me + ' 不在 0.2 米的格子上');
      if (Math.abs(x) > p.w / 2 - 0.25 + T || Math.abs(z) > p.d / 2 - 0.25 + T) bad.push(me + ' 贴墙或者在屋外');
      for (const o of std) if (rectGap(x, z, o.f) < 0.3 - T) bad.push(`${me} 离${o.it.n}太近`);
      for (const w of who) { if (Math.hypot(w.x - x, w.z - z) < 0.7 - T) bad.push(`${me} 离 (${w.x}, ${w.z}) 的人太近`); if (w.walk && segGap(x, z, [w.x, w.z], [w.walk[0], w.walk[1]]) < 0.7 - T) bad.push(`${me} 站在 (${w.x}, ${w.z}) 那个人走的路上`); }
      for (const a of ats) if (Math.hypot(a[0] - x, a[1] - z) < 0.7 - T) bad.push(`${me} 离能用的点 (${a}) 太近`);
      if (inDoor(p, x, z)) bad.push(me + ' 堵着门（左右两侧都算）');
      for (let k = i + 1; k < all.length; k++) if (Math.hypot(all[k][0] - x, all[k][1] - z) < 0.9 - T) bad.push(`${tag}：第 ${i},${k} 两个站位挨得太近`);
    });
    /* 第 0 个在门这一侧的前半间：对调过的屋子门在左墙，就在左边 */
    if (vs.length && p.walls === 'all' && !(vs[0][0] * (flipped ? -1 : 1) > 0 && vs[0][1] > 0)) bad.push(`${tag}：第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
  }
  assert.deepEqual([...new Set(bad)], []);
});

test('和配色无关：同一间屋子 12 种配色，算出来的点和站位都一样', () => {
  const shape = (p: RoomPlan) => ({ spots: spotsOf(p).map((s) => [s.i, s.thing.n, s.thing.label, s.at, Math.round(s.ry * 1e6), s.top, s.c, s.seat ? [s.seat.x, s.seat.z, s.seat.y || 0] : null]), stand: visitorSpots(p, 12) });
  for (const r of ROOM_REFS) { const first = shape(roomPlan(r, 0)); for (let s = 1; s < 12; s++) assert.deepEqual(shape(roomPlan(r, s)), first, `${name(r)} 配色 ${s}`); }
});

/*
 * 还没有自己那一行、原装图纸里也没有一件认得出的家具的屋子：点了名才许空着，写明为什么、谁来填。
 * 今晚这 82 间一间都不许空。这两间是太古广场档口楼（Q1 搭的，还没接进 venueRooms.ts），接进来以后才算在屋子名单里；它们能做的事 spec-hqb 第六节第 6 条留到以后（「逗机器狗」「看试飞」）。
 */
const LATER: Record<string, string> = { 'market/yuanwang': '远望：玻璃岛、机器人展台都还没有行', 'market/drone': '无人机配件：试飞网、整机柜台都还没有行' };

test('每间屋子都有事可做（第一批加第二批）；点了名的屋子排得上自己那件事，该坐的坐得上去', () => {
  const got = new Map(ROOM_REFS.map((r) => [name(r), spotsOf(roomPlan(r, 0))])), idle = [...got].filter(([k, sp]) => !sp.length && !Object.hasOwn(LATER, k)).map(([k]) => k);
  assert.deepEqual(idle, [], '这几间屋子一件能做的事都没有：照 spec-indoors 1.5 的写法在 roomUse.ts 里给它们加一行');
  assert.ok(ROOM_REFS.length >= 82, `屋子名单只有 ${ROOM_REFS.length} 间`);
  const want: Record<string, string> = { gym: 'Run 10 min', netbar: 'Play a round', ktv: 'Pick a song', mall: 'Try one on', 'shop/clothes': 'Try one on', shop: 'Buy water', 'shop/super': 'Buy water', 'shop/fruit': 'Buy water', pet: 'Watch the fish', 'eatery/seafood': 'Watch the fish', 'market/fish': 'Watch the fish', 'market/veg': 'Watch the fish',
    arena: 'Hit a few balls', library: 'Flip a few pages', cafe: 'Flip a few pages', mahjong: 'Watch a few rounds', lobby: 'Sit a while', hotel: 'Sit a while', bank: 'Sit a while', clinic: 'Sit a while', hall: 'Sit a while', 'hall/station': 'Sit a while', 'hall/jobs': 'Sit a while', museum: 'Sit a while', metro: 'Sit a while', home: 'Water it', office: 'Water it', bath: 'Water it' };
  for (const v of ['', 'noodle', 'steam', 'fastfood', 'bbq', 'chaa', 'seafood', 'tearoom']) want['eatery' + (v ? '/' + v : '')] ??= 'Buy water';
  for (const [k, label] of Object.entries(want)) assert.ok(got.get(k)?.some((s) => s.thing.label === label), `${k} 里排不上「${label}"`);
  assert.ok(got.get('eatery/seafood')?.some((s) => s.thing.label === 'Buy water'), '海鲜大排档两件事都排得上');
  /* 屋子自己的事排在通用的前面：进健身房第一个看到的是跑步机，不是沙发 */
  for (const k of ['gym', 'netbar', 'ktv', 'mall', 'arena', 'library', 'mahjong', 'pet']) assert.equal(got.get(k)?.[0].thing.label, want[k], k + ' 的第 0 个点');
  /* 表里的十一件事，每一件都至少在一间屋里真的排得上（不是只写在表里） */
  const seen = new Set([...got.values()].flat().map((s) => s.thing.label)); for (const row of ROWS) assert.ok(seen.has(row.label), `"${row.label}」哪间屋子都排不上`);
  /* 跑步机站得上去、电脑位坐得下去（用的是图纸里现成的位置）；看牌、买水是站在旁边，不占别人的座 */
  const gym = got.get('gym')!.filter((s) => s.thing.n === 'treadmill'); assert.equal(gym.length, 2, '健身房三台跑步机，排两台'); for (const s of gym) assert.ok(s.seat && s.seat.a === 'Run' && s.seat.on, '跑步机上有现成的位置');
  const pcs = got.get('netbar')!.filter((s) => s.thing.n === 'computer station'); assert.equal(pcs.length, 2); for (const s of pcs) assert.ok(s.seat && s.seat.a === 'Sitting');
  assert.notEqual(pcs[0].seat, pcs[1].seat);
  for (const sp of got.values()) for (const s of sp) { if (s.thing.pose !== 'Sitting' && s.thing.pose !== 'Run') assert.equal(s.seat, undefined, `"${s.thing.label}」不该有座位`); if (s.thing.label === 'Sit a while') assert.equal(sp.filter((o) => o.thing.label === 'Sit a while').length, 1); }
  assert.equal(got.get('mahjong')!.filter((s) => s.thing.label === 'Watch a few rounds').length, 2); assert.ok(got.get('netbar')!.some((s) => s.thing.n === 'drink cooler'));
  /* 第二批的二十几间：进门第一个看到的是这间屋子自己的事，规格点了名的都排得上（种类共用一张表的，各间认各间的家具） */
  const want2: Record<string, string[]> = { court: ['Sit in 10 min'], market: ['Watch the repair'], 'market/phones': ['Watch the repair'], class: ['Sit in a while'], factory: ['Watch the line'], 'factory/car': ['Watch the robot arms'], bar: ['Order at the bar', 'Listen to a song'],
    depot: ['Lend a hand'], 'depot/sf': ['Lend a hand'], 'depot/warehouse': ['Lend a hand', 'Watch the conveyor'], studio: ['Watch them paint'], 'studio/pottery': ['Try the clay'], workshop: ['Watch the soldering'], 'workshop/drone': ['Watch a test flight', 'Watch the soldering'], dorm: ['Rest on the bunk'],
    temple: ['Ring the bell', 'Donate'], 'temple/shrine': ['Ring the bell', 'Donate'], control: ['Watch the big screen'], metro: ['Check the map', 'Sit a while'], nightmkt: ['Crouch for a look'], 'cafe/tea': ['See today\'s deal'],
    'shop/pharmacy': ['Look'], 'showroom/ebike': ['Hop on and try'], 'hall/jobs': ['Read job postings', 'Sit a while'], 'hall/border': ['Watch people cross'], 'museum/expo': ['Visit a booth'], 'museum/old': ['Push the millstone'], 'hall/airport': ['Get boarding pass', 'Self check-in'] };
  for (const [k, labels] of Object.entries(want2)) { const sp = got.get(k); assert.ok(sp && sp.length, k + ' 不在屋子名单里或者一件事都没有'); assert.equal(sp[0].thing.label, labels[0], k + ' 的第 0 个点'); for (const l of labels) assert.ok(sp.some((s) => s.thing.label === l), `${k} 里排不上「${l}"`); }
  for (const row of ROWS2) assert.ok(seen.has(row.label), `第二批的「${row.label}」哪间屋子都排不上`);
  /* 旁听坐得上去：法院的旁听席、教室的课桌，坐的是图纸里现成的空座 */
  for (const k of ['court', 'class']) { const sp = got.get(k)!; assert.ok(sp.some((s) => s.seat && s.seat.a === 'Sitting' && s.seat.on && !s.seat.staff), k + ' 的旁听没有现成的座位'); }
});

test('第二批的表：哪种屋子的哪件家具、按钮上的字、钱、分钟、结果、姿势、做完说的话，都和规格 1.5 一样', () => {
  for (const row of ROWS2) {
    const list: Thing[] = Object.hasOwn(ROOM_USE, row.at) ? ROOM_USE[row.at] : [], got = list.filter((t) => t.n === row.n), tag = `${row.at}"${row.n} → ${row.label}"`;
    assert.equal(got.length, 1, tag + ' 该正好一行'); const t = got[0];
    assert.deepEqual({ label: t.label, cost: t.cost, mins: t.mins, need: t.need, pose: t.pose || 'Idle', hold: t.hold, say: t.say }, { label: row.label, cost: row.cost, mins: row.mins, need: row.need, pose: row.pose, hold: row.hold, say: row.say }, tag);
    assert.equal(t.act, undefined, tag); assert.equal(t.run, undefined, tag); assert.equal(t.skill, undefined, tag + '：第二批都不涨技能'); assert.ok(t.icon, tag + ' 没有图标');
  }
  /* 这二十几个按钮，表里每个只出现在这一处（不会有第二间屋子把同一个按钮写成别的数字） */
  const labels = new Set(ROWS2.map((r) => r.label)); assert.equal(labels.size, ROWS2.length, '第二批的按钮各不相同');
  assert.equal(Object.values(ROOM_USE).flat().filter((t) => labels.has(t.label)).length, ROWS2.length, '第二批的按钮只在表里写一次');
  /* 左下角那一条：随喜五块写在钱那一栏；看一看是免费、五分钟 */
  const box = ROOM_USE.temple.find((t) => t.n === 'donation box')!, see = ROOM_USE['shop/pharmacy'][0];
  assert.equal(barLine(box), '🙏 donation box · Donate · $5 · 2 min'); assert.equal(barLine(see), '💊 glass case · Look · Free · 5 min');
  assert.equal(canDo(box, { money: 4, energy: 50 }), 'Not enough money'); assert.equal(canDo(box, { money: 5, energy: 0 }), ''); assert.equal(busyLine(box), 'One moment…'); assert.equal(busyLine(see), 'Looking…');
  /* 随喜之后：钱少五块，娱乐 +2、社交 +1；坐床沿：精力 +2，十五分钟，和“坐一会儿”一样慢 */
  const s0: Nums = { money: 20, hunger: 50, energy: 50, fun: 50, social: 50, hygiene: 50, bladder: 50 };
  assert.deepEqual(afterThing(box, s0), { ...s0, money: 15, fun: 52, social: 51 }); assert.deepEqual(afterThing(ROOM_USE.dorm[0], s0), { ...s0, energy: 52 });
});

test('装扮的摆设：认的就是规格点名的七件，数字和同名的事一样；摆进合适的屋子就排得上，点位照样守规矩', () => {
  assert.deepEqual(DRESS_USE.map((t) => [t.n, t.label]), DRESS_ROWS);
  const props = new Map([...BIG_PROPS, ...SMALL_PROPS].map((p) => [p.name, p] as const)), names = new Set(DRESS_USE.map((t) => t.n));
  for (const t of DRESS_USE) { const p = props.get(t.n); assert.ok(p && p.layer === 'std', `"${t.n}」不是 roomProps.ts 里一件占地的摆设`); assert.ok(!t.act && !t.run && !t.skill, t.n); }
  /* 同名的事一模一样（钱、分钟、结果、话）：买瓶水就是冷柜那一行，看鱼就是鱼缸那一行……吉他架是新的一件“看一看” */
  const first = new Map(everything().filter((t) => !names.has(t.n)).map((t): [string, Thing] => [t.label, t]));
  for (const t of DRESS_USE) { const o = first.get(t.label); if (o) assert.deepEqual([t.cost, t.mins, t.need, t.pose, t.hold, t.say], [o.cost, o.mins, o.need, o.pose, o.hold, o.say], t.n); }
  const guitar = DRESS_USE.find((t) => t.n === 'guitar stand')!; assert.deepEqual([guitar.cost, guitar.mins, guitar.need, guitar.say], [0, 5, { fun: 1 }, ['Strummed it twice. The strings are a bit loose and out of tune.']]); assert.ok(!first.has('Strum it'));
  /* 原装的图纸里没有这七个名字：只有装扮摆了才排得上 */
  for (const r of ROOM_REFS) for (const it of roomPlan(r, 0).items) assert.ok(!names.has(it.n), `${name(r)} 原装就有「${it.n}"`);
  /* 照装扮的摆法（大件放第一个贴墙空位，小件放第一个地面空位），每件摆进每间合适的屋子，原样、对调各查一遍点位；每件在一半以上合适的屋子里排得上 */
  const bad: string[] = [];
  for (const n of names) {
    let fit = 0, used = 0;
    for (const r of ROOM_REFS) {
      const big = bigPropsFor(r.kind).find((p) => p.name === n), prop = big || smallPropsFor(r.kind).find((p) => p.name === n); if (!prop) continue;
      const S = dressSpots(r), s = big ? S.wall[0] : S.floor[0]; if (!s) continue;
      const base = roomPlan(r, 0), p: RoomPlan = { ...base, items: [...base.items, propItem(prop, s.x, s.z, s.ry)] }, tag = `${name(r)} 摆了${n}`; fit++;
      bad.push(...spotFaults(p, tag), ...spotFaults(mirror(p), tag + ' 对调'));
      if (spotsOf(p).some((x) => x.thing.n === n)) used++;
    }
    assert.ok(fit >= 10 && used * 2 >= fit, `"${n}」合适的屋子 ${fit} 间，排得上的只有 ${used} 间`);
  }
  /* 真的装扮（每间屋子前三种）：点位守规矩；一半以上的楼里多出来的那件摆设是能用的 */
  let dressed = 0, withProp = 0;
  for (const r of ROOM_REFS) for (const k of [0, 1, 2]) { const p = dressPlan(r, k); dressed++; bad.push(...spotFaults(p, `${name(r)} 第 ${k} 种装扮`)); if (spotsOf(p).some((x) => names.has(x.thing.n))) withProp++; }
  assert.deepEqual([...new Set(bad)], []);
  assert.ok(withProp * 2 >= dressed, `${dressed} 份装扮里只有 ${withProp} 份排上了摆设`);
});
