// 太古广场的六栋档口楼（rooms/hqbHalls.ts）和档口积木（rooms/stallKit.ts）：接线以前就能查。
// 查的和接线以后 venues.test.ts、roomChecks.test.ts、roomDress.test.ts、roomUse.test.ts 对每间屋子查的是同一套（不穿模、不闪、人站的位置、装扮的空位、玩家的站位），
// 再加这六间自己的：一栋一个样子、招牌性的东西都在、人对得上档口（spec-hqb.md 第三节和第四节 Q1）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { shapeOf, refKey } from './buildings';
import { HQB_HALLS } from './rooms/hqbHalls';
import { IN_Y, LIT, OPEN_SELL, STALL_SELL, counter1m, reels, stall, stallOpen, stallRow } from './rooms/stallKit';
import { Rm, P, bx } from './roomKit';
import { faults, fingerprint, itemFoot, partBox } from './roomChecks';
import { FLOOR_MIX, FLOOR_TINTS, WALL_MIX, WALL_TINTS, floorSpots, mirrorPlan, tint, wallSpots } from './roomDress';
import { SIGN_PROPS, bigPropsFor, propItem, smallPropsFor } from './roomProps';
import { spotsOf, visitorSpots } from './roomUse';
import { ROOM_REFS } from './venues';
import { roomPlan, type Item, type RoomPlan } from './venueRooms';

const VARIANTS = ['seg', 'hqew', 'used', 'acc', 'yuanwang', 'drone'];
/** 照 roomPlan 的最后两步：右墙上的门、要的话一盏顶灯，拼成一份图纸 */
function planFrom(r: Rm, v: string): RoomPlan {
  if (r.walls === 'all') r.right('door', r.door, 1.1, 1.1, 2.2, '#8a6442', {}, 0.1); if (r.lamp) r.ceil('overhead light', [bx(0, r.h - 0.08, 0.6, 1.6, 0.06, 0.5, '#ffe9b8', { glow: true })]);
  return { kind: 'market', v, w: r.w, d: r.d, h: r.h, wall: r.wall, floor: r.floor, door: r.door, items: r.items, stand: r.stand, extras: r.extras, light: r.light, movers: r.movers, walls: r.walls };
}
/* 每间只搭一次：玩家站位、能用的点都按图纸对象记着，同一份才不重算 */
const BUILT = new Map<string, RoomPlan>();
const planOf = (v: string): RoomPlan => { let p = BUILT.get(v); if (!p) { p = planFrom(HQB_HALLS[v](), v); BUILT.set(v, p); } return p; };
const count = (p: RoomPlan, n: string, layer?: Item['layer']) => p.items.filter((it) => it.n === n && (!layer || it.layer === layer)).length;
const stdSig = (p: RoomPlan) => [...new Set(p.items.filter((it) => it.layer === 'std').map((it) => it.n))].sort().join('|');
const partsOf = (p: RoomPlan) => p.items.reduce((n, it) => n + it.parts.length, 0);
/** 招租柜：一个档口，里面没有一个发亮的零件，贴着那张白纸条 */
const forRent = (it: Item) => !it.parts.some((x) => x.glow) && it.parts.some((x) => x.c === '#fafafa');

test('表里正好六间，名字和规格一样；每次搭出来都是同一间', () => {
  assert.deepEqual(Object.keys(HQB_HALLS).sort(), [...VARIANTS].sort());
  for (const v of VARIANTS) assert.equal(fingerprint(planFrom(HQB_HALLS[v](), v)), fingerprint(planOf(v)), v + ' 两次搭出来不一样');
});

test('守规矩：原样和左右对调都不穿模、不闪、人站得对；大小、件数、零件数在限度里', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'market/' + v;
    assert.deepEqual(faults(p), [], nm); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), [], nm + '（左右对调）');
    assert.ok(p.w >= 8 && p.w <= 17 && p.d >= 6.5 && p.d <= 10.5 && p.h >= 3 && p.h <= 7, nm + ' 的大小');
    assert.ok(p.items.length >= 8, nm + ' 摆设太少'); assert.ok(partsOf(p) <= 900 - 26, `${nm} 零件 ${partsOf(p)}，装扮还要再加 26 个（一间屋子最多 900）`);
    assert.ok(p.movers.length <= 6, nm + ' 会动的东西太多'); assert.ok(p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) <= 40, nm + ' 会动的东西零件太多');
    assert.equal(p.door, p.d / 2 - 2, nm + ' 的门在右墙 d/2 − 2'); assert.equal(p.walls, 'all');
    /* 装扮要混墙色和地板色：颜色得是 #rrggbb，混出来六个墙色、五个地板色各不相同（roomDress.test.ts 对每间屋子查的同一条） */
    assert.match(p.wall, /^#[0-9a-f]{6}$/i); assert.match(p.floor, /^#[0-9a-f]{6}$/i);
    assert.equal(new Set(WALL_TINTS.map((t) => tint(p.wall, t, WALL_MIX))).size, 6, nm); assert.equal(new Set(FLOOR_TINTS.map((t) => tint(p.floor, t, FLOOR_MIX))).size, 5, nm);
    /* 没有一间是左右对称的：对调出来是另一个样子，装扮的“对调”才算数 */
    assert.notEqual(fingerprint(mirrorPlan(p), { colours: false }), fingerprint(p, { colours: false }), nm + ' 对调以后和原来一样');
  }
});

test('一栋一个样子：六间的摆法两两不同，也不同于别的街上那间电子市场和手机城；占地家具的名字也各是各的', () => {
  const shapes = VARIANTS.map((v) => shapeOf(planOf(v)));
  assert.equal(new Set(shapes).size, 6, '六间里有两间摆得一样');
  for (const old of [roomPlan({ kind: 'market' }, 0), roomPlan({ kind: 'market', v: 'phones' }, 0)]) assert.ok(!shapes.includes(shapeOf(old)), '和原来的 market' + (old.v ? '/' + old.v : '') + ' 一样');
  const sigs = VARIANTS.map((v) => stdSig(planOf(v)));
  assert.equal(new Set(sigs).size, 6, '六间里有两间摆的家具名字一模一样：' + sigs.join(' / '));
  /* 和全城别的屋子比（接线以后名单里也有这六间，跳过它们自己） */
  const mine = new Set(VARIANTS.map((v) => 'market/' + v));
  for (const r of ROOM_REFS) { if (mine.has(refKey(r))) continue; const s = stdSig(roomPlan(r, 0)); assert.ok(!sigs.includes(s), `${refKey(r)} 摆的家具名字和一间档口楼一模一样：${s}`); }
});

test('招牌性的东西：锦绣的田字块和新品柜台，华强的屏墙和装机台，二手手机的大岛和修手机的台子，数码广场的手机壳墙，远望的批发档口和机器人展台，无人机的试飞网', () => {
  const seg = planOf('seg'), hqew = planOf('hqew'), used = planOf('used'), acc = planOf('acc'), yw = planOf('yuanwang'), dr = planOf('drone');
  const has = (p: RoomPlan, ...names: string[]) => { for (const n of names) assert.ok(count(p, n) >= 1, `market/${p.v} 里没有${n}`); };
  const spin = (p: RoomPlan) => p.movers.filter((m) => m.spin).length;
  /* 锦绣：后墙九家 + 三个田字块各四家；三节新品柜台；分拣芯片的台子、小推车、休息区；贴墙的货梯；至少一节关灯的招租柜 */
  assert.ok(count(seg, 'stall') >= 20, '锦绣的档口 ' + count(seg, 'stall')); assert.equal(count(seg, 'new arrivals counter'), 3); has(seg, 'sorting table', 'small cart', 'seating bench', 'charging station'); assert.ok(count(seg, 'elevator', 'wall') >= 1, '锦绣要有贴墙的货梯');
  assert.ok(seg.items.some((it) => it.n === 'stall' && forRent(it)), '锦绣要有一节招租柜');
  assert.ok(count(hqew, 'stall') >= 20); has(hqew, 'PC build bench', 'trade-in counter', 'service desk'); assert.ok(count(hqew, 'screen', 'wall') >= 12, '华强后墙的屏 ' + count(hqew, 'screen', 'wall'));
  assert.ok(count(used, 'counter') >= 8, '二手手机的大岛'); assert.equal(count(used, 'repair bench'), 3); assert.ok(count(used, 'stall') >= 6); has(used, 'black bag');
  assert.ok(count(acc, 'low counter') >= 18); has(acc, 'screen protector station'); assert.ok(count(acc, 'Phone Cases', 'wall') >= 60, '手机壳墙 ' + count(acc, 'Phone Cases', 'wall')); assert.ok(spin(acc) >= 3, '台面上的小风扇在转');
  assert.equal(count(yw, 'wholesale stall'), 4); assert.equal(count(yw, 'glass island'), 2); has(yw, 'robot display'); assert.ok(yw.movers.length >= 2, '展台上的机器狗在走');
  assert.ok(count(dr, 'stall') >= 7); has(dr, 'test flight net', 'packing table', 'accessories counter'); assert.equal(count(dr, 'drone counter'), 2); assert.equal(spin(dr), 1, '试飞网里那架在打转');
});

test('升级：六间都是一排排日光灯（灯罩加灯管）、没有普通顶灯', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), tubes = p.items.filter((it) => it.n === 'light tube');
    assert.equal(tubes.length, 1, v + ' 的灯管'); assert.equal(tubes[0].layer, 'ceil'); assert.equal(count(p, 'overhead light'), 0, v + ' 不要普通的顶灯');
    /* 每排 ⌊(w − 2) / 1.5⌋ 盏，锦绣和华强三排、别的两排；每盏一根 1.2 米、自己发亮的灯管，正上方一个更宽、不发亮的灯罩（光秃秃的白杠远看像飘着的白条） */
    const rows = v === 'seg' || v === 'hqew' ? 3 : 2, lamps = tubes[0].parts.filter((x) => x.glow), hoods = tubes[0].parts.filter((x) => !x.glow);
    assert.equal(lamps.length, rows * Math.floor((p.w - 2) / 1.5), v + ' 的灯管根数'); assert.equal(hoods.length, lamps.length, v + '：每根灯管一个灯罩');
    for (const x of lamps) { assert.equal(x.s[0], 1.2, v); assert.ok(hoods.some((h) => h.p[0] === x.p[0] && h.p[2] === x.p[2] && h.p[1] > x.p[1] && h.s[0] > x.s[0] && h.s[2] > x.s[2]), v + ' 的灯管上面没有灯罩'); }
    for (const x of tubes[0].parts) assert.ok(x.p[1] + x.s[1] / 2 <= p.h, v + ' 的灯顶穿了天花');
  }
});

/** 卖货的家具（档口、各种柜台、玻璃岛）：每节开着的玻璃柜有一块亮底（2 厘米厚、底在 0.48 的发亮方块）；招租柜的底是暗的，不算 */
const SELLING = ['stall', 'counter', 'low counter', 'new arrivals counter', 'wholesale stall', 'glass island', 'drone counter', 'accessories counter', 'propeller counter', 'new phone counter'];
const floorsOf = (it: Item) => it.parts.filter((x) => x.g === 'box' && x.glow && Math.abs(x.s[1] - 0.02) < 1e-9 && Math.abs(partBox(x)[1] - 0.48) < 1e-6);
const covers = (a: readonly number[], b: readonly number[]) => a[0] <= b[0] + 1e-9 && a[1] <= b[1] + 1e-9 && a[2] <= b[2] + 1e-9 && a[3] >= b[3] - 1e-9 && a[4] >= b[4] - 1e-9 && a[5] >= b[5] - 1e-9;

test('加密：每节开着的柜台里至少五件货、落在亮底上、看得见（没有一整块东西把货包住）；每节都有亮着的号牌和台面上的价目牌；有背架的档口背板五种颜色以上', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), sell = p.items.filter((it) => SELLING.includes(it.n)); let cases = 0, tags = 0, boards = 0; const marks = new Set<string>();
    for (const it of sell) {
      for (const fl of floorsOf(it)) {
        cases++; const fb = partBox(fl);
        const goods = it.parts.filter((x) => { const b = partBox(x), cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2; return x !== fl && x.c !== fl.c && Math.abs(b[1] - IN_Y) < 0.01 && cx > fb[0] && cx < fb[3] && cz > fb[2] && cz < fb[5]; });
        assert.ok(goods.length >= 5, `market/${v} 的${it.n}柜里只有 ${goods.length} 件货`);
        /* 原来的玻璃柜是一整块不透明的亮块（0.5–0.92 高），放在“里面”的货全被它包住、看不见：现在不许有任何一块把货整个包进去 */
        for (const g of goods) { const gb = partBox(g); assert.ok(!it.parts.some((x) => x !== g && covers(partBox(x), gb)), `market/${v} 的${it.n}里有货被包在别的东西里面`); }
      }
      const tg = it.parts.filter((x) => x.glow && x.c === '#fff7e0'); tags += tg.length;
      /* 号牌上那两个“字”的宽窄跟着号变：一间屋子里不能全是一个样 */
      for (const t of tg) marks.add(it.parts.filter((x) => !x.glow && Math.abs(x.s[1] - 0.06) < 1e-9 && Math.hypot(x.p[0] - t.p[0], x.p[2] - t.p[2]) < 0.1).map((x) => x.s[0] === 0.05 || x.s[2] === 0.05 ? 'W' : 'n').join(''));
      boards += it.parts.filter((x) => x.c === '#1f2227' && x.s[0] === 0.22 && x.s[1] === 0.17).length;
    }
    assert.ok(cases >= 12, `market/${v} 开着的柜台只有 ${cases} 节`);
    assert.equal(tags, cases, `market/${v}：每节开着的柜台一块亮着的号牌`); assert.equal(boards, cases, `market/${v}：每节开着的柜台台面上一块价目牌`);
    assert.ok(marks.size >= 3, `market/${v} 的号牌只有 ${marks.size} 种样子`);
    /* 背架的背板：0.04 厚、1 米以上高的那块；数码广场全是没有背架的矮柜台（背后是手机壳墙），不算 */
    const panels = new Set(sell.flatMap((it) => it.parts.filter((x) => x.g === 'box' && !x.glow && Math.abs(x.s[2] - 0.04) < 1e-9 && x.s[1] >= 1.0).map((x) => x.c)));
    if (v === 'acc') assert.equal(panels.size, 0, '数码广场的柜台没有背架'); else assert.ok(panels.size >= 5, `market/${v} 的背板只有 ${panels.size} 种颜色`);
  }
});

test('加密：空地多的四间多摆了档口——二手手机右墙三家、数码广场前排七节、远望左墙三家和前排四节新机柜台、无人机两节配件柜台和两节桨叶柜台', () => {
  const used = planOf('used'), acc = planOf('acc'), yw = planOf('yuanwang'), dr = planOf('drone');
  assert.equal(count(used, 'stall'), 9); assert.equal(count(acc, 'low counter'), 20); assert.equal(count(yw, 'stall'), 3); assert.equal(count(yw, 'new phone counter'), 4); assert.equal(count(dr, 'accessories counter'), 2); assert.equal(count(dr, 'propeller counter'), 2);
  /* 二手手机右墙那三家面朝屋里（朝 -x），让开门口：门在右墙 z = d/2 − 2，档口最靠前的一边离门中心 0.6 米以上 */
  for (const it of used.items.filter((x) => x.n === 'stall' && itemFoot(x)[0] > 4)) { const f = itemFoot(it); assert.ok(f[2] <= used.w / 2 + 1e-6 && f[3] <= used.door - 0.6, `右墙的档口挡了门 ${f}`); }
});

test('升级：锦绣货梯口排队的快递戴着工帽，左墙挂着楼层牌', () => {
  const seg = planOf('seg'), caps = seg.extras.filter((s) => s.hold === 'box' && s.hat?.startsWith('cap:'));
  assert.ok(caps.length >= 3, '戴工帽、抱纸箱的快递 ' + caps.length); assert.ok(caps.filter((s) => s.wear === 7).length >= 2, '两个穿深色衣服');
  assert.equal(count(seg, 'floor directory', 'wall'), 1); assert.equal(count(seg, 'floor directory lettering', 'wall'), 4);
  /* 楼层牌在左墙上、比人高（底边 2.4 米以上） */
  for (const it of seg.items.filter((x) => x.n.startsWith('floor directory'))) for (const x of it.parts) { assert.ok(x.p[0] < -seg.w / 2 + 0.1, '楼层牌贴在左墙'); assert.ok(x.p[1] - x.s[1] / 2 >= 2.4, '楼层牌挂得够高'); }
});

test('升级：华强、二手手机也各有一节招租柜，招租柜里没有人', () => {
  for (const v of ['seg', 'hqew', 'used']) {
    const p = planOf(v), dark = p.items.filter((it) => it.n === 'stall' && forRent(it));
    assert.equal(dark.length, 1, v + ' 的招租柜'); const f = itemFoot(dark[0]);
    for (const s of [...p.stand, ...p.extras]) assert.ok(!(s.x > f[0] && s.x < f[2] && s.z > f[1] && s.z < f[3]), `${v}：招租柜里站着人 (${s.x}, ${s.z})`);
  }
});

test('升级：二手手机两台吊扇在转，修手机的三个人穿白衣服坐在维修台前', () => {
  const p = planOf('used'), rods = p.items.filter((it) => it.n === 'ceiling fan rod'), fans = p.movers.filter((m) => m.spin === 4);
  assert.equal(rods.length, 2); assert.ok(rods.every((it) => it.layer === 'ceil')); assert.equal(fans.length, 2, '两台吊扇的叶片');
  for (const m of fans) assert.ok(rods.some((it) => Math.abs(it.parts[0].p[0] - m.a[0]) < 1e-9 && Math.abs(it.parts[0].p[2] - m.a[2]) < 1e-9), '叶片挂在吊杆下面');
  const techs = [...p.stand, ...p.extras].filter((s) => s.wear === 6); assert.ok(techs.length >= 3, '穿白衣服的 ' + techs.length);
  const benches = p.items.filter((it) => it.n === 'repair bench').map(itemFoot);
  for (const s of techs) assert.ok(s.a === 'Sitting' && benches.some((f) => s.x >= f[0] - 0.01 && s.x <= f[2] + 0.01 && s.z >= f[1] && s.z <= f[3]), `修手机的 (${s.x}, ${s.z}) 不在维修台前坐着`);
});

test('升级：远望门口两板缠膜的整箱货，1.24 米高，在左前、不挡门', () => {
  const p = planOf('yuanwang'), pal = p.items.filter((it) => it.n === 'pallet');
  assert.equal(pal.length, 2);
  for (const it of pal) { const f = itemFoot(it), top = Math.max(...it.parts.map((x) => x.p[1] + x.s[1] / 2)); assert.ok(Math.abs(top - 1.24) < 1e-9, '栈板连货 1.24 米高'); assert.ok(f[2] < 0 && f[1] > 2.5, `栈板在左前 ${f}`); }
});

test('升级：无人机那间后墙一面桨墙，上面 15 副交叉的桨，都斜着贴在墙上', () => {
  const p = planOf('drone'), wall = p.items.filter((it) => it.n === 'propeller wall'), props = p.items.filter((it) => it.n === 'propeller');
  assert.equal(wall.length, 1); assert.equal(wall[0].layer, 'wall'); assert.equal(props.length, 30, '3 行 × 5 副 × 两片');
  for (const it of props) { assert.equal(it.layer, 'wall'); assert.ok(Math.abs(Math.abs(it.parts[0].rz || 0) - P / 4) < 1e-9, '桨叶斜 45 度'); assert.ok(!it.parts[0].ry, '贴墙的不用 ry 斜'); }
  assert.equal(new Set(props.map((it) => it.parts[0].c)).size, 3, '橙、黑、白三种颜色');
});

test('人：上班的正好两个、排在最前面；客人、背景人够数；有走动的；手里拿着袋子、纸箱或手机；背景人里不少在档口里、柜台后', () => {
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'market/' + v, all = [...p.stand, ...p.extras];
    assert.equal(p.stand.filter((s) => s.staff).length, 2, nm + ' 上班的'); assert.ok(p.stand[0].staff && p.stand[1].staff, nm + '：上班的两个位置排在最前面（行当和上班位置按这个顺序认）');
    assert.ok(p.stand.length - 2 >= 4, nm + ' 客人的位置'); assert.ok(p.extras.length >= 8 && p.extras.length <= 24, `${nm} 背景人 ${p.extras.length}（屋里最多画 24 个）`);
    assert.ok(all.some((s) => s.walk), nm + ' 要有走动的'); assert.ok(all.some((s) => s.hold === 'bag'), nm + ' 要有拎袋子的'); assert.ok(all.some((s) => s.hold === 'box' || s.hold === 'phone'), nm + ' 要有抱纸箱或拿手机的');
    assert.ok(p.extras.filter((s) => s.on || s.a === 'Sitting').length >= 4, nm + ' 档口里、柜台后的背景人');
  }
  /* 锦绣、华强各有一个橙马甲的志愿者（人民日报 2026-08-26：每层一个） */
  for (const v of ['seg', 'hqew']) assert.ok([...planOf(v).stand, ...planOf(v).extras].some((s) => s.wear === 1), v + ' 要有橙马甲');
});

test('装扮的空位和玩家的站位：贴墙、地面都找得到；合适的每件摆设放上去都守规矩；玩家有六个站位，第 0 个在门这一侧的前排', () => {
  const bigs = [...bigPropsFor('market'), ...SIGN_PROPS], smalls = smallPropsFor('market');
  for (const v of VARIANTS) {
    const p = planOf(v), nm = 'market/' + v, ws = wallSpots(p), fs = floorSpots(p);
    assert.ok(ws.length >= 1, nm + ' 找不到贴墙的空位'); assert.ok(fs.length >= 4, `${nm} 的地面空位只有 ${fs.length} 个`);
    for (const s of ws.slice(0, 4)) for (const prop of bigs) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    for (const s of fs.slice(0, 4)) for (const prop of smalls) { const it = propItem(prop, s.x, s.z, s.ry); assert.deepEqual(faults({ ...p, items: [...p.items, it] }, { only: [it] }), [], `${nm}:${prop.name} 摆在 (${s.x}, ${s.z})`); }
    const vs = visitorSpots(p), m = mirrorPlan(p), vm = visitorSpots(m);
    assert.equal(vs.length, 6, nm + ' 的玩家站位'); assert.ok(vs[0][0] > 0 && vs[0][1] > 0, `${nm} 的第 0 个站位 (${vs[0]}) 不在门这一侧的前排`);
    assert.equal(vm.length, 6, nm + ' 对调以后的玩家站位'); assert.ok(vm[0][0] < 0 && vm[0][1] > 0, `${nm} 对调以后第 0 个站位 (${vm[0]}) 不在左边的前排`);
    assert.ok(spotsOf(p).length <= 6 && spotsOf(m).length <= 6);
  }
});

test('积木自己：并排、背靠背的档口和开放柜台摆在一起不闪不插；档口正好 1.5 米深；招租柜关着灯、贴着纸条', () => {
  const r = new Rm(10, 8, 3.4); r.own = true;
  const side = stallRow(r, 2, 1.2, -3.0, -3.0, 1, (k) => stall(1.2, LIT[k], 2.0, 3, reels(['#1e88e5', '#e53935', '#43a047'])));
  r.put('stall', stall(1.2, LIT[2], 1.4, 2, reels(['#fdd835'])), 2.0, -1.0).put('stall', stall(1.2, LIT[3], 1.4, 2, reels(['#8a9099'])), 2.0, -2.5, P);
  const open = stallRow(r, 2, 1.2, -2.6, 1.5, 1, (k) => stallOpen(1.2, LIT[k + 1]), '开放柜台');
  r.who(side[0], -3.0 + STALL_SELL, { staff: true, on: true }).who(open[1], 1.5 + OPEN_SELL, { staff: true, on: true, a: 'Sitting' });
  r.who(side[0], -1.9, { ry: P }).who(side[1], -1.9, { ry: P }).who(open[0], 2.45, { ry: P }).who(2.0, 0.1, { ry: P });
  const p = planFrom(r, 'toy');
  assert.deepEqual(faults(p), []); assert.deepEqual(faults(mirrorPlan(p), { doorLeft: true }), []);
  /* 一个档口占地 w × 1.5：背板贴在 -0.75，柜台的抽屉面在 +0.75 */
  const f = itemFoot({ n: 'stall', layer: 'std', parts: stall(1.2, LIT[0], 2.2, 3, reels(['#1e88e5'])) });
  for (const [got, want] of [[f[0], -0.6], [f[1], -0.75], [f[2], 0.6], [f[3], 0.75]]) assert.ok(Math.abs(got - want) < 0.001, `档口的占地 ${f}`);
  const dark = counter1m(1.2, ''); assert.ok(!dark.some((x) => x.glow), '招租柜关着灯'); assert.ok(dark.some((x) => x.c === '#fafafa'), '招租柜贴着纸条');
  assert.ok(counter1m(1.2, LIT[0]).some((x) => x.glow), '开着的柜台亮着灯');
});
