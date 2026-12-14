// 一间屋子摆得规不规矩：家具不出墙、不互相插进去、不挡门，人不站进家具里，两个颜色不一样的面不贴在同一个平面上（会闪），路线不穿家具，会动的东西不出屋。
// 这四组判断是照着 venues.test.ts 里「不穿模」「不闪」「人站的位置」「走动的人和会动的东西」四个测试原样搬过来的（那个文件不动）：
// 写在测试里的判断只有测试用得上，而“装扮”要对成千上万份加了摆设、左右对调过的图纸逐份查，所以要有一个能调用的函数。
// 句子和数字都和那四个测试一样；roomChecks.test.ts 盯着两边没有走样（原装图纸查出来是空的、一样样做坏的图纸都查得出来、那四个测试的原文一改就报警）。
// 另有一个指纹：两份图纸画出来是不是同一间屋子，可以选带不带颜色。纯算术，不碰 three、不碰浏览器。
import { ROOM_INFO } from './venues';
import { boxOf, type Item, type Mover, type Part, type RoomPlan, type Stand } from './venueRooms';

/** 外包盒 [x0, y0, z0, x1, y1, z1]；占地 [x0, z0, x1, z1] */
export type Box6 = [number, number, number, number, number, number];
export type Foot4 = [number, number, number, number];

export interface CheckOpts {
  /** 门在左墙上：整间屋子左右对调以后，和门有关的三条（家具挡门、人堵门、路线堵门）要对着左墙查 */
  doorLeft?: boolean;
  /**
   * 只查和这几件东西有关的（必须就是 plan.items 里的那几个对象）：它们自己出没出屋、挡没挡门、陷没陷进地板、顶没顶穿天花、贴墙贴地挂高处的规矩，
   * 它们和别的家具插没插在一起，它们的面和别的面（包括地板和墙）贴没贴在一起，有没有人站进它们里面、有没有路线撞上它们。
   * 和家具无关的（位置够不够、人贴不贴墙、互相挤不挤、路线长短、会动的东西）不查。往一份查过的图纸里添东西的时候用，快得多。
   */
  only?: readonly Item[];
}

export const planName = (p: RoomPlan): string => p.kind + (p.v ? '/' + p.v : '');

// ── 几何：外包盒算一次就记着 ──
// 一间大屋子五百多个零件，整间查一遍要量好几轮；穷举的时候同一份底子还要被查几十次。零件按规矩是不改的（at、lift 都是另出一份），
// 但万一有人原地改了，记着的旧数会让检查漏掉毛病，所以连同当时的九个数一起记，对不上就重算。
const SEEN = new WeakMap<Part, { g: Part['g']; n: number[]; b: Box6 }>();
/** 一个零件的外包盒，和 venueRooms 的 boxOf 是同一组数。返回的数组是记着的那一份，不要改它 */
export function partBox(p: Part): Box6 {
  const hit = SEEN.get(p), rx = p.rx || 0, ry = p.ry || 0, rz = p.rz || 0;
  if (hit) { const n = hit.n; if (hit.g === p.g && n[0] === p.p[0] && n[1] === p.p[1] && n[2] === p.p[2] && n[3] === p.s[0] && n[4] === p.s[1] && n[5] === p.s[2] && n[6] === rx && n[7] === ry && n[8] === rz) return hit.b; }
  const b = boxOf(p); SEEN.set(p, { g: p.g, n: [p.p[0], p.p[1], p.p[2], p.s[0], p.s[1], p.s[2], rx, ry, rz], b }); return b;
}
/** 一件家具占的地，和 venueRooms 的 footOf 是同一组数 */
export function itemFoot(it: Item): Foot4 {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const part of it.parts) { const b = partBox(part); if (b[0] < x0) x0 = b[0]; if (b[2] < z0) z0 = b[2]; if (b[3] > x1) x1 = b[3]; if (b[5] > z1) z1 = b[5]; }
  return [x0, z0, x1, z1];
}
/** 一个点离一块占地有多远（在里面是 0） */
export const gapTo = (x: number, z: number, f: readonly number[]): number => Math.hypot(Math.max(f[0] - x, 0, x - f[2]), Math.max(f[1] - z, 0, z - f[3]));

const square = (p: Part) => !p.rx && !p.rz && Math.abs(Math.sin((p.ry || 0) * 2)) < 1e-6;
/* 只查镜头看得到的面：顶面、朝镜头的正面、左右两个侧面。底面和背面永远看不到 */
const FACES: [number, number][] = [[1, 3], [2, 3], [0, 0], [0, 3]];
const nums = (...v: (number | undefined)[]) => v.every((n) => n === undefined || Number.isFinite(n));
const partOk = (x: Part) => x.p.length === 3 && x.s.length === 3 && [...x.p, ...x.s].every((n) => Number.isFinite(n)) && nums(x.rx, x.ry, x.rz);

/**
 * 这份图纸有哪些毛病：一句一条，句子和 venues.test.ts 里的一模一样；没毛病是空的。
 * 比那四个测试多查一样：数不是数（NaN、没填）。大小比较碰到 NaN 一律是“没问题”，一件位置算坏了的摆设会悄悄混过去，所以先把它拦下来。
 */
export function faults(p: RoomPlan, o: CheckOpts = {}): string[] {
  const bad: string[] = [], nm = planName(p), only = o.only ? new Set(o.only) : null, wide = !only, mine = (it: Item) => !only || only.has(it), side = o.doorLeft ? -1 : 1;
  if (only) for (const it of only) if (!p.items.includes(it)) bad.push(`${nm}: ${it.n}, listed for its own check, is not in this plan`); /* 传错了对象会什么都不查、看上去全是好的，所以明说 */
  const std = p.items.filter((it) => it.layer === 'std').map((it) => ({ it, n: it.n, f: itemFoot(it), mine: mine(it) })), hot = std.filter((t) => t.mine);
  const all = [...p.stand, ...p.extras];

  // 〇、数不是数
  for (const it of p.items) if (mine(it) && !it.parts.every(partOk)) bad.push(`${nm}: the position or size of ${it.n} is not a number`);
  if (wide) {
    if (![p.w, p.d, p.h, p.door].every((n) => Number.isFinite(n))) bad.push(`${nm}: the room size is not a number`);
    all.forEach((s, i) => { if (!Number.isFinite(s.x) || !Number.isFinite(s.z) || !nums(s.y, s.ry, s.bar, ...(s.walk || []))) bad.push(`${nm}: spot ${i} is not a number`); });
    for (const m of p.movers) if (!m.parts.every(partOk) || !nums(...m.a, ...m.b) || m.a.length !== 3 || m.b.length !== 3) bad.push(`${nm}: a mover's position or size is not a number`);
  }

  // 一、不穿模：家具在屋里、不互相插进去、不挡门；贴墙的贴着墙；贴地的够薄
  { const X = p.w / 2, Z = p.d / 2, e = 0.002;
    for (const { it, f } of hot) {
      if (f[0] < -X - e || f[2] > X + e || f[1] < -Z - e || f[3] > Z + e) bad.push(`${nm}: ${it.n} is outside the room [${f.map((n) => n.toFixed(2))}]`);
      if ((o.doorLeft ? -f[0] : f[2]) > X - 0.9 && f[1] < p.door + 0.6 && f[3] > p.door - 0.6) bad.push(`${nm}: ${it.n} blocks the door`);
      for (const part of it.parts) { const b = partBox(part); if (b[1] < -e) bad.push(`${nm}: ${it.n} sinks into the floor`); if (b[4] > p.h + e) bad.push(`${nm}: ${it.n} pokes through the ceiling`); }
    }
    for (let i = 0; i < std.length; i++) for (let k = i + 1; k < std.length; k++) { if (!std[i].mine && !std[k].mine) continue; const a = std[i].f, b = std[k].f;
      if (a[0] < b[2] - e && b[0] < a[2] - e && a[1] < b[3] - e && b[1] < a[3] - e) bad.push(`${nm}: ${std[i].n} and ${std[k].n} overlap`); }
    for (const it of p.items) { if (!mine(it)) continue; for (const part of it.parts) {
      const b = partBox(part);
      if (b[0] < -X - e || b[3] > X + e || b[2] < -Z - e || b[5] > Z + 0.3) bad.push(`${nm}: ${it.n} (${it.layer}) is outside the room`);
      if (it.layer === 'wall' && !(b[2] <= -Z + 0.2 || b[0] <= -X + 0.2 || b[3] >= X - 0.2)) bad.push(`${nm}: ${it.n} is marked as a wall item but is not against a wall`);
      if (it.layer === 'wall' && Math.min(b[3] - b[0], b[5] - b[2]) > 0.2) bad.push(`${nm}: ${it.n} is too thick for a wall item`);
      if (it.layer === 'flat' && b[4] > 0.07) bad.push(`${nm}: ${it.n} is too tall for a floor item`);
      if (it.layer === 'ceil' && b[1] < 1.9) bad.push(`${nm}: ${it.n} hangs too low and would hit people`);
    } }
  }

  // 二、不闪：两个颜色不一样的面不会贴在同一个平面上
  { type Bx = { n: string; c: string; b: readonly number[]; mine: boolean }; const boxes: Bx[] = [];
    for (const it of p.items) { const m = mine(it); for (const x of it.parts) if (x.g === 'box' && square(x)) boxes.push({ n: it.n, c: x.c + (x.glow ? '*' : ''), b: partBox(x), mine: m }); }
    /* 再把地板和三面墙也算进去 */
    boxes.push({ n: 'floor', c: 'floor', b: [-p.w / 2, -0.2, -p.d / 2, p.w / 2, 0, p.d / 2], mine: wide }, { n: 'back wall', c: 'wall', b: [-p.w / 2 - 0.2, 0, -p.d / 2 - 0.2, p.w / 2 + 0.2, p.h, -p.d / 2], mine: wide },
      { n: 'left wall', c: 'wall', b: [-p.w / 2 - 0.2, 0, -p.d / 2, -p.w / 2, p.h, p.d / 2], mine: wide }, { n: 'right wall', c: 'wall', b: [p.w / 2, 0, -p.d / 2, p.w / 2 + 0.2, p.h, p.d / 2], mine: wide });
    const pair = (A: Bx, B: Bx) => {
      if (A.c === B.c) return;
      for (const [ax, sd] of FACES) {
        if (Math.abs(A.b[ax + sd] - B.b[ax + sd]) > 0.0025) continue;
        if (ax === 0 && Math.abs(Math.abs(A.b[ax + sd]) - p.w / 2) < 0.003) continue; /* 贴在左右墙上的那一面，也看不到 */
        const [u, w] = [0, 1, 2].filter((x) => x !== ax), ou = Math.min(A.b[u + 3], B.b[u + 3]) - Math.max(A.b[u], B.b[u]), ow = Math.min(A.b[w + 3], B.b[w + 3]) - Math.max(A.b[w], B.b[w]);
        if (ou > 0.02 && ow > 0.02) bad.push(`${nm}: ${A.n} and ${B.n} share a touching face (${'xyz'[ax]}=${A.b[ax + sd].toFixed(3)})`);
      }
    };
    /* 单查几件东西的时候不必两两都比：只拿它们的面去和所有的面比，排在前面的那个仍然写在句子的前头 */
    if (wide) { for (let i = 0; i < boxes.length; i++) for (let k = i + 1; k < boxes.length; k++) pair(boxes[i], boxes[k]); }
    else boxes.forEach((A, i) => { if (!A.mine) return; for (let k = 0; k < boxes.length; k++) { if (k === i || (k < i && boxes[k].mine)) continue; if (k < i) pair(boxes[k], A); else pair(A, boxes[k]); } });
  }

  // 三、人站的位置：在屋里、不在家具里、互相不挤；上班的有自己的位置
  const Xi = p.w / 2 - 0.25, Zi = p.d / 2 - 0.25, atDoor = (x: number, z: number) => side * x > p.w / 2 - 1.0 && Math.abs(z - p.door) < 0.6;
  if (wide) { const staff = p.stand.filter((s) => s.staff).length, guest = p.stand.length - staff;
    if (ROOM_INFO[p.kind].roles.length && staff < 2) bad.push(`${nm}: staff need two spots`); if (guest < 4) bad.push(`${nm}: fewer than four customer spots`); }
  /* 背景人和有名有姓的人一起查：都得在屋里、不在家具里、互相不叠在一起 */
  all.forEach((s, i) => {
    if (wide && (Math.abs(s.x) > Xi || Math.abs(s.z) > Zi)) bad.push(`${nm}: spot ${i} is against a wall or outside the room (${s.x}, ${s.z})`);
    if (!s.on) for (const t of hot) if (gapTo(s.x, s.z, t.f) < 0.24) bad.push(`${nm}: spot ${i} (${s.x}, ${s.z}) stands inside ${t.n}`);
    if (!wide) return;
    if (s.on && !std.some((t) => gapTo(s.x, s.z, t.f) < 0.3) && !(s.y && s.y > 2)) bad.push(`${nm}: spot ${i} is marked as on furniture, but there is no furniture next to it`);
    if (!s.on && atDoor(s.x, s.z)) bad.push(`${nm}: spot ${i} blocks the door`);
    for (let k = i + 1; k < all.length; k++) { const t = all[k]; if (Math.abs((s.y || 0) - (t.y || 0)) < 1 && Math.hypot(s.x - t.x, s.z - t.z) < 0.5) bad.push(`${nm}: spots ${i} and ${k} are crowded together (${s.x}, ${s.z}) (${t.x}, ${t.z})`); }
  });

  // 四、走动的人和会动的东西：路线在屋里、不穿家具；流水线上的货、叉车不出屋子，数量不多
  for (const s of all) {
    if (!s.walk) continue; const [x2, z2] = s.walk, len = Math.hypot(x2 - s.x, z2 - s.z);
    if (wide) { if (len < 1.5) bad.push(`${nm}: the route from (${s.x}, ${s.z}) is too short`); if (s.on || s.a === 'Sitting' || s.a === 'Squat') bad.push(`${nm}: people who sit or are on furniture cannot have a route`); }
    for (let d = 0; d <= len; d += 0.2) { const x = s.x + ((x2 - s.x) * d) / len, z = s.z + ((z2 - s.z) * d) / len;
      if (wide && (Math.abs(x) > Xi || Math.abs(z) > Zi)) { bad.push(`${nm}: the route from (${s.x}, ${s.z}) leaves the room`); break; }
      const hit = hot.find((t) => gapTo(x, z, t.f) < 0.24); if (hit) { bad.push(`${nm}: the route from (${s.x}, ${s.z}) runs into ${hit.n}`); break; }
      if (wide && atDoor(x, z)) { bad.push(`${nm}: the route from (${s.x}, ${s.z}) blocks the door`); break; } }
  }
  if (wide) {
    if (p.movers.length > 14) bad.push(`${nm}: too many movers (${p.movers.length})`);
    if (p.movers.reduce((n, m) => n + m.parts.length * (m.n || 1), 0) > 90) bad.push(`${nm}: the movers have too many meshes`);
    for (const m of p.movers) { if (!(m.t > 0)) bad.push(`${nm}: a mover has no trip time set`);
      for (const at of [m.a, m.b]) for (const part of m.parts) { const b = partBox(part), x0 = b[0] + at[0], x1 = b[3] + at[0], z0 = b[2] + at[2], z1 = b[5] + at[2];
        if (x0 < -p.w / 2 - 0.01 || x1 > p.w / 2 + 0.01 || z0 < -p.d / 2 - 0.01 || z1 > p.d / 2 + 0.3 || b[1] + at[1] < -0.01) bad.push(`${nm}: a mover leaves the room`); } }
  }
  return [...new Set(bad)];
}

// ── 指纹：两份图纸画出来是不是同一间屋子 ──
const r3 = (n: number | undefined) => Math.round((n || 0) * 1000) / 1000;
const partLine = (x: Part, col: boolean) => `${x.g} ${x.p.map(r3)} ${x.s.map(r3)} rot ${r3(x.rx)},${r3(x.ry)},${r3(x.rz)}` + (col ? ` ${x.c}${x.glow ? '*' : ''}` : '');
const whoLine = (tag: string, s: Stand, col: boolean) => `${tag} ${r3(s.x)},${r3(s.y)},${r3(s.z)} facing ${s.ry === undefined ? '' : r3(s.ry)} ${s.a || ''}${s.staff ? ' working' : ''}${s.on ? ' on furniture' : ''}${s.bar ? ' barbell' + r3(s.bar) : ''}`
  + (s.walk ? ` walks to ${r3(s.walk[0])},${r3(s.walk[1])},${s.walk[2] === undefined ? '' : r3(s.walk[2])}` : '') + (s.hold ? ' holding ' + s.hold : '') + (s.hat ? ' hat ' + (col ? s.hat : s.hat.split(':')[0]) : '') + (col && s.wear !== undefined ? ' wearing ' + s.wear : '');
const moverLine = (m: Mover, col: boolean) => `move ${m.a.map(r3)}→${m.b.map(r3)} ${r3(m.t)}s ${m.mode || ''} ×${m.n || 1} spin ${r3(m.spin)} offset ${r3(m.off)}:` + m.parts.map((x) => partLine(x, col)).sort().join('；');
/**
 * 把一份图纸写成一行行字，排好序：屋子的尺寸和门，每个零件（形状、位置、大小、转角），每个人的位置和姿势，每样会动的东西。
 * 只写画得出来的：家具叫什么、算哪一层、零件写在前面还是后面，都不算（名字不同、画出来一样的两间屋子，算同一间）。数取到毫米。
 * colours 不写就是带颜色；写 false 就去掉一切只和颜色、明暗有关的：零件的颜色和发不发亮、墙和地板的颜色、灯、工服的颜色、帽子的颜色。
 * 指纹不一样的时候，拿两边的这些行一比就知道差在哪。
 */
export function planLines(p: RoomPlan, o: { colours?: boolean } = {}): string[] {
  const col = o.colours !== false;
  const out = [`room ${r3(p.w)}×${r3(p.d)}×${r3(p.h)} door ${r3(p.door)} walls ${p.walls}` + (col ? ` ${p.wall} ${p.floor} light ${r3(p.light.amb)},${r3(p.light.point)},${p.light.tint}` : '')];
  for (const it of p.items) for (const x of it.parts) out.push(partLine(x, col));
  for (const s of p.stand) out.push(whoLine('person', s, col)); for (const s of p.extras) out.push(whoLine('extra', s, col));
  for (const m of p.movers) out.push(moverLine(m, col));
  return out.sort();
}
/* 两路各 32 位的散列拼成 16 个十六进制字。只在浏览器也能跑的算术里做，不用 node 的 crypto（这个文件会跟着装扮一起打进网页） */
function digest(s: string): string {
  let a = 0x811c9dc5, b = 0x9e3779b9;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(((b << 5) | (b >>> 27)) ^ c, 0x9e3779b1); }
  const mix = (h: number) => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };
  return mix(a).toString(16).padStart(8, '0') + mix(b ^ s.length).toString(16).padStart(8, '0');
}
/**
 * 整间图纸的指纹：一小段字（行数 + 16 个十六进制字），不是整份图纸，几十万个放进一个集合也不占地方。
 * 两份图纸的 planLines 一样，指纹就一样；指纹不一样，图纸一定不一样。所以“一批指纹个个不同”就证明了这批图纸个个不同。
 * 反过来，两份不同的图纸撞上同一个指纹的机会极小（两路散列各 32 位），真撞上了也只会让“个个不同”的测试误报，不会让重样的混过去。
 */
export function fingerprint(p: RoomPlan, o: { colours?: boolean } = {}): string {
  const lines = planLines(p, o); return lines.length + '.' + digest(lines.join('\n'));
}
