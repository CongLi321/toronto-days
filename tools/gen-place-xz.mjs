// 生成 app/placeXZ.ts：每条街、每个地标在大地图上的位置（拉开之前的坐标），出行算远近用。
// 位置是从 CityMap.tsx 里读出来的（顺着代码把每个地名最后落在哪算出来，包括 move / unmove 的整块搬家），
// 再用 spots.ts 把地名对到地标的编号上。地图上挪了地方以后重新跑一遍：node tools/gen-place-xz.mjs
// （app/placeXZ.test.ts 会核对这张表和地图是不是还一致，不一致就提醒你来跑这个。）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const app = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');

/** 从 CityMap.tsx 读出：地名 → 位置，地名 → 点了去哪条街 */
export function readPins(src) {
  const pos = new Map(), to = new Map(); let tf = { s: 1, ox: 0, oz: 0 }, until = Infinity;
  const num = (v) => Number(v.replace(/\s/g, ''));
  const STR = String.raw`(?:'((?:[^'\\]|\\.)+)'|"((?:[^"\\]|\\.)+)")`;
  const re = new RegExp(String.raw`\bmove\(([^)]*)\)|\bunmove\(\)|\bat\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*\(\) =>|\bpin\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*,\s*` + STR + String.raw`(?:\s*,\s*[^,)]+\s*,\s*'([a-z]+)')?`, 'g');
  for (const m of src.matchAll(re)) {
    if (m.index > until) { tf = { s: 1, ox: 0, oz: 0 }; until = Infinity; }
    if (m[0].startsWith('unmove')) tf = { s: 1, ox: 0, oz: 0 };
    else if (m[0].startsWith('move')) { const a = m[1].split(',').map(num); if (a.length >= 4 && a.every(Number.isFinite)) { const s = a[4] ?? 1; tf = { s, ox: a[2] - s * a[0], oz: a[3] - s * a[1] }; } }
    else if (m[0].startsWith('at(')) {
      /* at(x, z, () => …, scale): things drawn around (0, 0) and put at (x, z). A one-line call ends on its own line; a block ends at the first line that is just "    }…);" */
      const eol = src.indexOf('\n', m.index), line = src.slice(m.index, eol < 0 ? src.length : eol);
      let end = eol < 0 ? src.length : eol, tail = line;
      if (!/\);\s*(\/\*.*\*\/)?\s*$/.test(line) || /\(\) => \{\s*$/.test(line)) { const close = src.slice(end).match(/\n {4}\}[^\n]*/); if (close) { end += close.index + close[0].length; tail = close[0]; } }
      const sc = tail.match(/,\s*([\d.]+)\);\s*(\/\*.*\*\/)?\s*$/); const s = sc ? Number(sc[1]) : 1;
      tf = { s, ox: num(m[2]), oz: num(m[3]) }; until = end;
    } else { const name = (m[6] ?? m[7]).replace(/\\(.)/g, '$1'); pos.set(name, [Math.round((num(m[4]) * tf.s + tf.ox) * 10) / 10, Math.round((num(m[5]) * tf.s + tf.oz) * 10) / 10]); if (m[8]) to.set(name, m[8]); }
  }
  return { pos, to };
}
/** 每个编号（街或者地标）在哪 */
export function placeTable(mapSrc, spotsSrc, budgetSrc) {
  const { pos, to } = readPins(mapSrc), out = {};
  for (const [name, id] of to) if (!out[id]) out[id] = pos.get(name); /* 一条街有好几个地名指过去的话，用头一个（最主要的那个） */
  /* 撤下来的地标（spots.ts 的 REMOVED_SPOTS）不进表：它们的资料还在文件里，但游戏里去不了 */
  /* Since the enter budget (app/budget.ts): the landmarks still in the game are the ones listed in MAP_LANDMARKS; every other one is out of the table */
  const kept = new Set(((budgetSrc ?? fs.readFileSync(path.join(app, 'budget.ts'), 'utf8')).match(/MAP_LANDMARKS: readonly string\[\] = \[([^\]]*)\]/)?.[1] || '').split(',').map((s) => s.trim().replace(/'/g, '')).filter(Boolean));
  for (const m of spotsSrc.matchAll(/\{ id: '([a-z]+)', pin: (?:'((?:[^'\\]|\\.)+)'|"((?:[^"\\]|\\.)+)")/g)) { const p = pos.get((m[2] ?? m[3]).replace(/\\(.)/g, '$1')); if (p && kept.has(m[1])) out[m[1]] = p; }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const table = placeTable(fs.readFileSync(path.join(app, 'CityMap.tsx'), 'utf8'), fs.readFileSync(path.join(app, 'spots.ts'), 'utf8'));
  const ids = Object.keys(table).sort();
  const body = ids.map((id) => `  ${id}: [${table[id][0]}, ${table[id][1]}],`).join('\n');
  fs.writeFileSync(path.join(app, 'placeXZ.ts'), [
    '// 每条街、每个地标在大地图上的位置（拉开之前的坐标）：出行的时候按它算两地有多远（transit.ts）。',
    '// 这个文件是 tools/gen-place-xz.mjs 从 CityMap.tsx 里读出来生成的，不要手改；地图上挪了地方以后重新跑一遍那个脚本。',
    'export const PLACE_XZ: Record<string, [number, number]> = {',
    body,
    '};',
    '',
  ].join('\n'));
  console.log('写好了', ids.length, '个地方 →', path.join(app, 'placeXZ.ts'));
}
