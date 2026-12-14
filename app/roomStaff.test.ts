// 屋里上班的人名副其实（venues.ts 的 VARIANT_INFO、infoOf、VARIANT_ROLES、roleSlot、roleAtSlot）：音乐厅里不是“影院检票员”，机场货运仓库里不是“驿站店员”，
// 书店里不是图书馆“管理员”，候车大厅里没人叫你“取号”。今晚搭的每一间变体都过了一遍：要么有自己的行当和话，要么写明种类那一套就说得过去。
// 还钉着一件要紧的：加了变体的行当，原来每一位上班的人编号、行当都不变（residents.ts 按编号算名字，玩家交过的朋友不会变成别人）。
// 最后一组等总装的人把 households.ts、residents.ts 那几行接上才跑（认的是那两个文件里的 infoOf(、roleAtSlot(），没接时跳过。
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as households from './households';
import type { Inside } from './households';
import { insideOfPlace } from './placeInside';
import { PEOPLE_TOTAL, WORKER_BASE, WORKER_EACH, people } from './residents';
import { ROLE_TOTAL, ROOM_INFO, ROOM_KINDS, ROOM_REFS, VARIANT_INFO, VARIANT_ROLES, VENUE_ROLES, infoOf, roleAtSlot, roleSlot, type RoomKind, type RoomRef } from './venues';
import { roomPlan } from './venueRooms';

const key = (r: RoomRef) => r.kind + '/' + (r.v || '');
const split = (k: string): RoomRef => { const [kind, v] = k.split('/'); return { kind: kind as RoomKind, v }; };
/** 今晚搭的、种类那一套原来就说得过去的变体（太古广场六栋电子楼还是档口老板和伙计；面馆是门上的招牌今晚才指过去的；地图上的居民楼大堂用的是楼里那一拨保安、前台） */
const FITS = ['market/seg', 'market/used', 'market/hqew', 'market/yuanwang', 'market/acc', 'market/drone', 'eatery/noodle', 'lobby/home', 'arena/pits' /* Christie Pits: the sports hall's own coach and attendant are the park staff here */];
/** 今晚以前就有、这一回没动的变体 */
const OLD = ['eatery/steam', 'eatery/fastfood', 'cafe/tea', 'shop/fruit', 'shop/super', 'shop/clothes', 'showroom/furniture', 'showroom/ebike', 'clinic/hospital', 'hall/jobs', 'office/finance', 'office/trade', 'office/tech',
  'workshop/drone', 'museum/old', 'museum/expo', 'factory/car', 'market/phones', 'studio/pottery', 'studio/design', 'temple/shrine'];
/** 只属于一种地方的说法：别的地方的人说出来就是“名不副实”。后面是允许说它的屋子（种类本身，或者「种类/变体」） */
const ONLY: [RegExp, string[]][] = [
  [/popcorn|Which theatre|Cinema|Concession/, ['cinema']], [/take a number first|all your documents/, ['hall', 'hall/jobs']], [/pickup code|Parcel depot/, ['depot']], [/pick up a few parts/, ['market', 'market/seg', 'market/used', 'market/hqew', 'market/yuanwang', 'market/acc', 'market/drone', 'market/phones']],
  [/Less sugar|30% sugar|less ice/, ['cafe', 'cafe/tea']], [/Just a bottle of water|fifty cents cheaper/, ['shop', 'shop/fruit', 'shop/super']], [/borrow a book|study area/, ['library', 'library/grand']], [/log on|overnight rate/, ['netbar']],
];
/** 一间屋子（种类/变体）里人说的、做的全部字 */
const words = (k: string): string => { const { kind, v } = split(k), x = infoOf(kind, v); return [...x.roles, ...x.staff, ...x.guest, x.doing].join('｜'); };

test('原来的行当表一个字没动：还是 39 种屋子的那 69 个，原来每一位上班的人编号、行当都不变', () => {
  assert.equal(VENUE_ROLES.length, 69); assert.deepEqual(VENUE_ROLES, [...new Set(ROOM_KINDS.flatMap((k) => ROOM_INFO[k].roles as string[]))]);
  const L = VENUE_ROLES.length;
  for (let s = 0; s < L * WORKER_EACH; s++) assert.equal(roleAtSlot(s, WORKER_EACH), VENUE_ROLES[s % L], `第 ${s} 位`); /* 和加变体以前 residents.ts 那一句一模一样 */
  VENUE_ROLES.forEach((r, a) => { for (let k = 0; k < WORKER_EACH; k++) assert.equal(roleSlot(r, k, WORKER_EACH), a + L * k, r); });
  /* 种类那一层还是原样：几处别的测试钉着的行当 */
  assert.deepEqual(ROOM_INFO.cinema.roles, ['Cinema Usher', 'Concession clerk']); assert.deepEqual(ROOM_INFO.depot.roles, ['Parcel depot clerk', 'Sorter']); assert.deepEqual(ROOM_INFO.library.roles, ['Moderator', 'Clerk']);
  for (const k of ROOM_KINDS) { assert.equal(infoOf(k), ROOM_INFO[k], k); assert.equal(infoOf(k, ''), ROOM_INFO[k], k); assert.equal(infoOf(k, '没有这个变体'), ROOM_INFO[k], k); }
});

test('变体的行当另排一段：不和原来的重名、不重样，排在原来那批人后面；编号和行当一一对得上', () => {
  assert.ok(VARIANT_ROLES.length >= 40, `变体的行当 ${VARIANT_ROLES.length} 个`); assert.equal(new Set(VARIANT_ROLES).size, VARIANT_ROLES.length);
  for (const r of VARIANT_ROLES) assert.ok(!VENUE_ROLES.includes(r), r);
  assert.equal(ROLE_TOTAL, VENUE_ROLES.length + VARIANT_ROLES.length);
  /* 每一行、每一位都有一个编号，编号从 0 排到 ROLE_TOTAL × 每行几位 − 1，不重、不漏；反过来查回去是同一行 */
  const all = [...VENUE_ROLES, ...VARIANT_ROLES], seen = new Set<number>();
  for (const r of all) for (let k = 0; k < WORKER_EACH; k++) { const s = roleSlot(r, k, WORKER_EACH); assert.ok(s >= 0 && s < ROLE_TOTAL * WORKER_EACH, `${r} ${k}`); assert.ok(!seen.has(s), `${r} ${k} 撞号`); seen.add(s); assert.equal(roleAtSlot(s, WORKER_EACH), r); }
  assert.equal(seen.size, ROLE_TOTAL * WORKER_EACH);
  for (const r of VARIANT_ROLES) assert.ok(roleSlot(r, 0, WORKER_EACH) >= VENUE_ROLES.length * WORKER_EACH, r + ' 排在原来那批后面');
  assert.equal(roleSlot('没有这一行', 0, WORKER_EACH), -1); assert.equal(roleSlot('', 0, WORKER_EACH), -1);
  /* 变体里借用的原来的行当（服务员、店员、馆员……）用的是原来那批人 */
  assert.equal(roleSlot('Server', 2, WORKER_EACH), VENUE_ROLES.indexOf('Server') + VENUE_ROLES.length * 2);
  /* 编号最多四位数（聊天、好友用 r 加编号认人） */
  assert.ok(WORKER_BASE + ROLE_TOTAL * WORKER_EACH < 10000);
});

test('表的写法：键都是用得到的屋子；行当两个、话三句以上；话是短短的中文整句', () => {
  const refs = new Set(ROOM_REFS.map(key));
  for (const [k, x] of Object.entries(VARIANT_INFO)) {
    assert.ok(x && refs.has(k), `${k} 不是一间用得到的屋子`); const { kind, v } = split(k); assert.ok(v && /^[a-z]{2,12}$/.test(v), k);
    if (x.roles) { assert.equal(x.roles.length, 2, k); for (const r of x.roles) assert.ok(r.length >= 3 && r.length <= 32 && r.trim() === r, `${k}:${r}`); }
    for (const list of [x.staff, x.guest]) if (list) { assert.ok(list.length >= 3, k); assert.equal(new Set(list).size, list.length, k); for (const s of list) assert.ok(s.length >= 4 && s.length <= 95 && !/[<>{}[\]\\/]/.test(s) && /[.?!…]["']?$/.test(s) && !/[\u3000-\u303f\uff00-\uffef\u4e00-\u9fff]/.test(s), `${k}:${s}`); }
    if (x.doing !== undefined) assert.match(x.doing, /^(at|in|on|busy|[a-z]+ing)\b/, `${k}:${x.doing}（接在“你在某某里，”后面）`);
    /* infoOf：写了的用变体的，没写的跟种类走 */
    const got = infoOf(kind, v), base = ROOM_INFO[kind];
    assert.deepEqual(got, { ...base, ...x }); assert.equal(got.icon, base.icon);
    if (!x.staff) assert.equal(got.staff, base.staff); if (!x.roles) assert.equal(got.roles, base.roles);
  }
});

test('今晚搭的每一间变体都看过：要么有自己的行当和话，要么写明种类那一套说得过去；没人说别的地方的话', () => {
  const variants = ROOM_REFS.filter((r) => r.v).map(key), own = Object.keys(VARIANT_INFO);
  for (const k of [...FITS, ...OLD]) { assert.ok(variants.includes(k), `${k} 不在用得到的屋子里`); assert.ok(!own.includes(k), `${k} 两边都写了`); }
  assert.equal(new Set([...FITS, ...OLD]).size, FITS.length + OLD.length);
  /* 以后再加一间变体，这里会红：先想好那一间上班的是谁、说什么，再写进 VARIANT_INFO 或 FITS */
  for (const k of variants) assert.ok(own.includes(k) || FITS.includes(k) || OLD.includes(k), `${k}：新屋子上班的是谁、说什么，还没人看过`);
  assert.ok(own.length >= 70, `有自己一套的变体 ${own.length} 间`);
  for (const k of [...own, ...FITS]) {
    const text = words(k), kind = k.split('/')[0];
    for (const [re, ok] of ONLY) if (re.test(text)) assert.ok(ok.includes(k) || (ok.includes(kind) && FITS.includes(k)),`${k} 里有人说“${text.match(re)?.[0]}”，那是${ok.join('、')}的话`);
  }
  /* 种类本身说这些话是对的：表没写错方向 */
  for (const [re, ok] of ONLY) assert.ok(ok.some((k) => re.test(words(k.includes('/') ? k : k + '/'))), `${re} 谁都不说，这一条白写`);
});

test('点了名的几处：音乐厅、机场货运仓库、书店、车站和机场的大厅、地标的大堂', () => {
  const concert = infoOf('cinema', 'concert'); assert.deepEqual(concert.roles, ['Ticket taker', 'Usher']); assert.ok(!/cinema|concession|popcorn/i.test(words('cinema/concert'))); assert.equal(concert.doing, 'at a concert');
  const cargo = infoOf('depot', 'warehouse'); assert.deepEqual(cargo.roles, ['Warehouse keeper', 'Stock clerk']); assert.ok(!/parcel depot|pickup code/i.test(words('depot/warehouse')));
  const books = infoOf('library', 'store'); assert.ok(!(books.roles as string[]).includes('Moderator') && (books.roles as string[]).every((r) => r.startsWith('Bookstore'))); assert.ok(!/borrow a book|study area/i.test(words('library/store')));
  assert.ok(!(infoOf('library', 'grand').roles as string[]).includes('Clerk'), '图书馆里没有“店员”');
  for (const v of ['station', 'luohu', 'bus', 'minitrain', 'airport', 'arrivals', 'security', 'gate', 'border', 'stocks', 'labor']) {
    const x = infoOf('hall', v); assert.ok(!(x.roles as string[]).some((r) => ROOM_INFO.hall.roles.includes(r as never)), `hall/${v} 上班的还是办事大厅的人`); assert.ok(!/take a number first|all your documents/i.test(words('hall/' + v)), `hall/${v}`);
  }
  assert.deepEqual(infoOf('hall', 'bus').roles, ['Bus ticket agent', 'Bus dispatcher']); assert.equal(infoOf('hall', 'bus').doing, 'waiting for the shuttle bus');
  /* 地标的大堂原来用的是楼里随机的一拨人：现在平安是卖观光票的、物业中心是保安和物业前台 */
  assert.deepEqual(infoOf('lobby', 'pingan').roles, ['Observation deck ticket agent', 'Observation deck ticket agent']); assert.deepEqual(infoOf('lobby', 'estate').roles, ['Condo Security Guard', 'management desk']); assert.deepEqual(infoOf('lobby').roles, []);
});

test('写了行当的变体，图纸里有两个上班的位置给他们站（行当的先后照位置的先后）', () => {
  for (const [k, x] of Object.entries(VARIANT_INFO)) {
    if (!x?.roles) continue; const plan = roomPlan(split(k), 0);
    assert.ok(plan.stand.filter((s) => s.staff).length >= 2, `${k}：上班的位置不到两个，${x.roles.join('、')} 没地方站`);
  }
});

/* ── 接上以后（总装的人改完 households.ts、residents.ts、InsideBar.tsx、Interior.tsx）──
   venueStaff、hello 多一个变体参数；接之前它们的参数少一个，所以这里按接上以后的样子取，不让类型检查卡住 */
const src = (f: string) => readFileSync(join(import.meta.dirname, f), 'utf8');
const wired = src('households.ts').includes('infoOf(') && src('residents.ts').includes('roleAtSlot(');
const H = households as unknown as {
  venueStaff: (kind: RoomKind, key: string, ms: number, v?: string) => number[];
  hello: (kind: RoomKind, i: number, title: string, shut?: boolean, v?: string) => string;
  insideCtx: (v: Inside, i: number, shut?: boolean) => string;
  peopleFor: (v: Inside, ms: number, shown: number, shut?: boolean) => number[];
};
const DAY = Date.UTC(2026, 10, 25, 16, 0), NIGHT = Date.UTC(2026, 10, 26, 4, 0); /* 多伦多时间星期三上午 11 点、晚上 11 点（冬令时，UTC−5） */

test('接上以后 · 人：编号排到变体的行当为止，每一位干的就是编号对着的那一行；原来的人一个没变', { skip: !wired }, () => {
  const all = people(); assert.equal(PEOPLE_TOTAL, WORKER_BASE + ROLE_TOTAL * WORKER_EACH); assert.equal(all.length, PEOPLE_TOTAL);
  for (let s = 0; s < ROLE_TOTAL * WORKER_EACH; s++) assert.equal(all[WORKER_BASE + s].job, roleAtSlot(s, WORKER_EACH), `r${WORKER_BASE + s}`);
  for (let s = 0; s < VENUE_ROLES.length * WORKER_EACH; s++) assert.equal(all[WORKER_BASE + s].job, VENUE_ROLES[s % VENUE_ROLES.length]);
});

test('接上以后 · 屋里：上班的是这一行的人、说这一行的话，客人干的是这儿的事；没写变体的照旧', { skip: !wired }, () => {
  const all = people();
  for (const [k, x] of Object.entries(VARIANT_INFO)) {
    if (!x) continue; const { kind, v } = split(k), info = infoOf(kind, v), roles = info.roles as string[];
    if (roles.length) {
      const d = H.venueStaff(kind, 'p:x:y:3:20', DAY, v), n = H.venueStaff(kind, 'p:x:y:3:20', NIGHT, v);
      assert.deepEqual(d.map((i) => all[i].job), roles, `${k} 白天`); assert.deepEqual(n.map((i) => all[i].job), [roles[0]], `${k} 夜里留下值班的是第一位`);
      assert.equal(new Set(d).size, 2, `${k}：两个位置站的是两个人`);
      for (const i of [...d, ...n]) assert.ok(info.staff.includes(H.hello(kind, i, '某处', false, v)), `${k}:${all[i].name} 说的不是这一行的话`);
    }
    if (x.guest) assert.ok(x.guest.includes(H.hello(kind, 7, '某处', false, v)), `${k} 的客人说的话`);
    if (x.doing && kind !== 'lobby') assert.ok(H.insideCtx({ kind, v, id: `p:x:${k}:0:1`, title: '某处', sub: '', from: 'street' }, 7).includes(x.doing), k);
  }
  /* 没写变体的、种类本身：和原来一样 */
  assert.deepEqual(H.venueStaff('cinema', 'p:x:y:3:20', DAY).map((i) => all[i].job), ROOM_INFO.cinema.roles);
  assert.ok(ROOM_INFO.cinema.staff.includes(H.hello('cinema', H.venueStaff('cinema', 'p:x:y:3:20', DAY)[0], '某处')));
  assert.deepEqual(H.venueStaff('lobby', 't:1:2', DAY), H.venueStaff('lobby', 't:1:2', DAY, 'home'), '居民楼大堂还是楼里那一拨人');
  /* 真走进去：音乐厅排在最前面的两位是检票员、引座员 */
  const hall = insideOfPlace('library', 'concert'); assert.ok(hall); assert.deepEqual([hall.kind, hall.v], ['cinema', 'concert']);
  assert.deepEqual(H.peopleFor(hall, DAY, 10).slice(0, 2).map((i) => all[i].job), ['Ticket taker', 'Usher']);
});
