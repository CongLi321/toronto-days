// 手机上跑不跑得动：用手机的屏幕大小、像素密度、触摸、手机的浏览器标识打开游戏，再把处理器放慢（1 倍、4 倍、6 倍），一个场景一个场景地量——
// 每秒几帧、一帧多久（中位数 / 95% / 99% / 最长）、卡住超过 50 毫秒的次数、一帧画多少次（draw call）和多少个三角形、显存里有多少几何体和贴图、
// 脚本占多少内存、从打开网址到能玩用了多久、第一次打开一共下载了多少字节、换场景的时候画面停多久。平常画质和省电模式（app/lite.ts）各量一遍。
// 再查界面：小屏上按钮够不够大（约 40 像素）、字有没有被切掉、卡片放不放得下、手指点和拖管不管用。
//
// 注意：看不见的浏览器用的是这台电脑的显卡（也可能是软件渲染，结果里会打出来是哪一种），所以“每秒几帧”不是手机上的帧数。
// 能搬到手机上的是：draw call、三角形、处理器放慢以后每帧花在脚本上的毫秒数、内存、下载量。开发版的脚本没压缩、组件会装两次，
// 所以“加载用了多久”“换场景停多久”是偏悲观的（2026-11-27 量过：进大地图，开发版比正式版慢 2 到 5 倍）；正式版的体积用 bundle 另算，加载用 url= 另量。
// “放慢 4 倍”也不是正好 4 倍：每次开头会用一段纯计算校准一遍（这台电脑上标 4 倍实际 4.1–5.2 倍），而画面多的场景放慢以后每帧的脚本时间涨得比这还多
// （画图指令那一截涨得最凶），所以放慢后的帧数当“最坏的情况”看，1 倍的数乘以校准倍数当“最好的情况”看，真手机在两者之间。
//
// pw.mjs 的 open() 设不了像素密度、触摸和浏览器标识，所以这里自己开浏览器（找 playwright-core 的办法和它一样）。每次都是一个全新的玩家、空的缓存，不留配置目录。
// 默认不连实时服务器（不在服务器上留测试账号）；要量联网以后的样子加 online，那时用固定的配置目录 szlife-headless/profile-mobile，始终是同一个测试玩家。
// 用法（在 shenzhen3d/ 下，开发服务器要开着；一次只跑一个，别和别的无头工具同时开）：
//   node tools/headless/mobile-perf.mjs                        大屏（844×390 @3）、平常画质：加载 + 每个场景 × 三档处理器
//   node tools/headless/mobile-perf.mjs mode=lite dev=small    省电模式、小屏（667×375 @2）。mode：normal / lite / auto（不指定，看手机默认进哪种）；dev：big / small / portrait
//   node tools/headless/mobile-perf.mjs mode=auto dev=small ui noscenes    只查界面（每一步拍一张）
//   node tools/headless/mobile-perf.mjs bundle                 不开浏览器：只算正式构建（.next/static）和模型文件有多大
//   还可以加：rates=1,4,6  secs=4  hour=11  switch=4（换场景时处理器放慢几倍）  noload（不量“再打开”）  name=后缀（结果文件另起名）
//             prof（用取样器看换场景的那一段、再看平稳以后的 3 秒：时间花在 three.js、React 还是游戏自己的代码上，哪几个函数最费）  calib=1,2,3,4,6（多校准几档“放慢几倍”）
//             soak=5（大地图 → 街 → 网吧 → 大地图来回几趟，看内存和显存里的东西涨不涨）  ui（界面体检，每一步拍一张；竖屏用 dev=portrait）
//             online（连实时服务器，用固定的测试玩家；默认不连）
//             budget（预算闸，要和 mode=lite 一起用：每个量过的场景一帧画了几次，和预算比——大地图 450、街 300、其余 120。屋里、地标、路上这一类超了，退出码是 1；
//                     大地图和街现在已知超标，只打出来、不算失败。例：mode=lite noload rates=1 scenes=room:netbar,plaza:lizhi budget）
//             scenes=map,street:village,plaza:lizhi,room:netbar,room:market,room:metro,ride:car
//             url=http://127.0.0.1:3100（指到正式版也行，比如另开一个 next start -p 3100：没有开发时的口子，只量加载）
//             dumpsave=文件（把这次的测试存档另存一份）  save=文件（量正式版时把那份存档放进去，直接进大地图）
// 结果打在屏幕上，同时存成 JSON：系统临时目录 szlife-headless/mobile-perf-<画质>-<屏幕>.json；截图在 szlife-headless/shots/mp-*.jpg
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { OUT } from './pw.mjs';

const args = process.argv.slice(2), has = (k) => args.includes(k), arg = (k, d) => { const a = args.find((s) => s.startsWith(k + '=')); return a ? a.slice(k.length + 1) : d; };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const ANDROID = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const DEVICES = {
  big: { w: 844, h: 390, dsf: 3, ua: IPHONE, note: '844×390 @3（大屏手机横着拿）' },
  small: { w: 667, h: 375, dsf: 2, ua: ANDROID, note: '667×375 @2（小屏手机横着拿）' },
  portrait: { w: 390, h: 844, dsf: 3, ua: IPHONE, note: '390×844 @3（竖着拿：从聊天软件里点开链接，多半先是这样）' },
};
const URL0 = arg('url', 'http://127.0.0.1:3000'), RATES = arg('rates', '1,4,6').split(',').map(Number).filter((n) => n >= 1), SECS = +arg('secs', 4), HOUR = +arg('hour', 11), SWITCH = +arg('switch', 4);
const SCENES = arg('scenes', 'map,street:village,plaza:lizhi,room:netbar,room:market,room:metro,ride:car').split(',').filter(Boolean);
const BASE = path.join(os.tmpdir(), 'szlife-headless');
const kb = (n) => (n / 1024).toFixed(0) + ' KB', mb = (n) => (n / 1048576).toFixed(2) + ' MB', f1 = (n) => (Math.round(n * 10) / 10).toFixed(1), f0 = (n) => String(Math.round(n));

// ── 预算闸（加 budget 才查）：省电模式下每个量过的场景一帧画了几次，和预算比。新加的屋子、机场、钓台都要过「其余」那一档 ──
/** 和 app/perfStats.ts 的 BUDGET 是同样三个数（游戏里 ?fps=1 的小条用那一份）：改一处要改两处，app/perfStats.test.ts 会核对两处一样 */
const BUDGET = { map: 450, street: 300, other: 120 };
/** 查一遍，打一张「预算 / 实际 / 过不过」的表，结果记在 res.budget（ok 为假 = 退出码该是 1）。大地图和街现在已知超标：只打出来，不算失败；没量成的场景不能算过 */
function checkBudget(res) {
  const out = (res.budget = { ok: false, why: '', rows: [] });
  if (res.mode !== 'lite') { out.why = '预算是给省电模式定的，这一遍不是（加 mode=lite）'; console.log('\n预算：没查（退出码 1）。' + out.why); return out; }
  for (const s of res.scenes) {
    const type = s.spec.split(':')[0], kind = type === 'map' ? 'map' : type === 'street' ? 'street' : 'other', limit = BUDGET[kind];
    if (s.failed || !s.rows || !s.rows.length) { out.rows.push({ spec: s.spec, name: s.name || s.spec, kind, limit, calls: null, skinned: null, verdict: '没量成', fail: true }); continue; }
    const calls = Math.round(Math.max(...s.rows.map((r) => r.calls))), over = calls > limit; /* 量了几档处理器就有几个数（一帧画几次和处理器快慢无关，本该一样）：取最大的那个 */
    out.rows.push({ spec: s.spec, name: s.name, kind, limit, calls, skinned: s.info ? s.info.skinned : null, verdict: !over ? '过' : kind === 'other' ? '超了' : '已知超标', fail: over && kind === 'other' });
  }
  const bad = out.rows.filter((r) => r.fail), known = out.rows.filter((r) => r.verdict === '已知超标').length;
  out.ok = out.rows.length > 0 && !bad.length;
  out.why = !out.rows.length ? '一个场景都没量（去掉 noscenes；指到正式版的时候没有开发口子，也量不了）' : bad.map((r) => `${r.name} ${r.verdict}`).join('；');
  console.log('\n══ 预算（省电模式，一帧最多画几次）══');
  if (out.rows.length) console.log('  ' + '场景'.padEnd(24) + '预算'.padEnd(7) + '实际'.padEnd(7) + '带骨骼的网格'.padEnd(9) + '过不过');
  for (const r of out.rows) console.log('  ' + r.name.padEnd(24) + String(r.limit).padEnd(7) + (r.calls === null ? '—' : String(r.calls)).padEnd(7) + (r.skinned === null ? '—' : String(r.skinned)).padEnd(9) + r.verdict + (r.verdict === '已知超标' ? '（大地图和街还没瘦下来：先记着，不算失败）' : ''));
  console.log(out.ok ? '预算：过。' + (known ? `已知超标的 ${known} 处没算进去。` : '') : '预算：没过（退出码 1）。' + out.why);
  return out;
}

// ── 正式构建有多大（不开浏览器）：.next/static 里每个文件的原始大小、压缩以后的大小；哪些是首页一打开就要的 ──
function bundle() {
  const root = process.cwd(), nx = path.join(root, '.next'), st = path.join(nx, 'static');
  if (!fs.existsSync(path.join(nx, 'BUILD_ID'))) { console.log('没有正式构建（.next/BUILD_ID 不在）：正式版的体积量不了。'); return null; }
  const gz = (b) => zlib.gzipSync(b, { level: 6 }).length, br = (b) => zlib.brotliCompressSync(b, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }).length;
  const html = (f) => { try { return fs.readFileSync(path.join(nx, 'server', 'app', f), 'utf8'); } catch { return ''; } };
  const refs = (s) => new Set([...s.matchAll(/\/_next\/static\/([A-Za-z0-9_.\/~-]+)/g)].map((m) => m[1]));
  const first = refs(html('index.html')), admin = refs(html('admin.html'));
  let poly = []; try { poly = JSON.parse(fs.readFileSync(path.join(nx, 'build-manifest.json'), 'utf8')).polyfillFiles.map((p) => p.replace(/^static\//, '')); } catch { /* 没有就当没有 */ }
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const files = walk(st).map((p) => {
    const rel = path.relative(st, p).replace(/\\/g, '/'), buf = fs.readFileSync(p), text = /\.(js|css|svg|json|html)$/.test(rel);
    const group = poly.includes(rel) ? '旧浏览器补丁（新手机不下载）' : first.has(rel) ? '首页一打开就要' : admin.has(rel) ? '只有管理后台用' : /\.woff2$/.test(rel) ? '字体（用到才下载）' : /\.(js|css)$/.test(rel) ? '按需加载（游戏本体在这里）' : '别的';
    return { rel, group, raw: buf.length, gzip: text ? gz(buf) : buf.length, br: text ? br(buf) : buf.length };
  }).sort((a, b) => b.raw - a.raw);
  const built = fs.statSync(path.join(nx, 'BUILD_ID')).mtime;
  console.log(`\n══ 正式构建的体积（.next/static，${built.toLocaleString()} 构建的；之后改过的代码不在里面）══`);
  for (const f of files.slice(0, 12)) console.log('  ' + f.rel.padEnd(46), ('原始 ' + kb(f.raw)).padEnd(14), ('gzip ' + kb(f.gzip)).padEnd(13), ('brotli ' + kb(f.br)).padEnd(15), f.group);
  const groups = {}; for (const f of files) { const g = (groups[f.group] ??= { n: 0, raw: 0, gzip: 0, br: 0 }); g.n++; g.raw += f.raw; g.gzip += f.gzip; g.br += f.br; }
  for (const [k, g] of Object.entries(groups)) console.log('  ' + k.padEnd(20), `${g.n} 个文件`.padEnd(10), ('原始 ' + mb(g.raw)).padEnd(14), ('gzip ' + mb(g.gzip)).padEnd(14), 'brotli ' + mb(g.br));
  const models = fs.existsSync(path.join(root, 'public', 'models')) ? walk(path.join(root, 'public', 'models')).map((p) => { const buf = fs.readFileSync(p); return { rel: path.relative(path.join(root, 'public'), p).replace(/\\/g, '/'), raw: buf.length, gzip: gz(buf) }; }).sort((a, b) => b.raw - a.raw) : [];
  console.log('  模型文件（public/models）', models.length, '个，原始', mb(models.reduce((n, m) => n + m.raw, 0)), '，要是服务器给它们开 gzip 是', mb(models.reduce((n, m) => n + m.gzip, 0)), '：', models.slice(0, 4).map((m) => m.rel + ' ' + kb(m.raw)).join('、'));
  return { built: built.toISOString(), files, groups, models };
}

// ── 下面几段是放进页面里跑的 ──
/** 页面一开始就装上：固定钟点、定下画质、把卡住超过 50 毫秒的任务都记下来 */
const INIT = (lite) => {
  window.__simClock = true;
  try { if (lite === null) localStorage.removeItem('szlife3d_lite'); else localStorage.setItem('szlife3d_lite', lite ? '1' : '0'); } catch { /* 存不了就靠它自己猜 */ }
  window.__lt = [];
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch { /* 没有这个接口就不记 */ }
};
/** 第一屏出来了没有：没建过角色的是建角色那一页（小人已经站在台子上），建过的是大地图（底下那一排按钮在、城市画了两帧）。正式版没有开发口子，只能看按钮和画布在不在 */
const READY = (kind) => {
  const w = window, done = (screen) => { w.__ready ??= { at: performance.now(), screen }; return w.__ready; };
  if (kind === 'prod') { const el = document.querySelector('.create, .bnav-tabs'); if (!el || !document.querySelector('canvas')) return false; w.__n = (w.__n || 0) + 1; return w.__n >= 3 ? done(document.querySelector('.create') ? 'create' : 'map') : false; }
  const gl = w.__gl; if (!w.__sz || !gl || !w.__scene) return false; const f = gl.info.render.frame;
  if (!w.__sz.get().created) { if (!document.querySelector('.create')) return false; let people = 0; w.__scene.traverse((o) => { if (o.isSkinnedMesh) people++; }); if (!people) return false; w.__f0 ??= f; return f >= w.__f0 + 2 ? done('create') : false; }
  if (!w.__map || !document.querySelector('.bnav-tabs')) return false; w.__f0 ??= f; return f >= w.__f0 + 2 ? done('map') : false;
};
const NAVINFO = (at) => {
  const n = performance.getEntriesByType('navigation')[0] || {}, fcp = performance.getEntriesByName('first-contentful-paint')[0], lts = (window.__lt || []).filter((x) => x[0] < at);
  return { ttfb: n.responseStart || 0, dcl: n.domContentLoadedEventEnd || 0, fcp: fcp ? fcp.startTime : 0, lt: lts.length, ltSum: lts.reduce((s, x) => s + x[1], 0), tbt: lts.reduce((s, x) => s + Math.max(0, x[1] - 50), 0), ltMax: lts.reduce((s, x) => Math.max(s, x[1]), 0) };
};
/** 量几秒：每一帧隔了多久、这几秒里画了多少次。给渲染器的 render 包一层，数每一帧真正提交的 draw call 和三角形（影子那一遍也算在里面），顺手量 render 本身花的时间 */
const SAMPLE = (ms) => new Promise((done) => {
  const gl = window.__gl;
  if (!window.__mp) { const st = (window.__mp = { calls: 0, tris: 0, renders: 0, ms: 0 }), orig = gl.render; gl.render = function (s, c) { const t = performance.now(); orig.call(this, s, c); st.ms += performance.now() - t; st.calls += gl.info.render.calls; st.tris += gl.info.render.triangles; st.renders++; }; }
  const a = { ...window.__mp }, lt0 = window.__lt.length, gaps = []; let last = 0, t0 = 0, peek = 0, peekT = 0;
  const f = (now) => {
    if (!t0) t0 = last = now; else { gaps.push(now - last); last = now; peek += gl.info.render.calls; peekT += gl.info.render.triangles; }
    if (now - t0 < ms) { requestAnimationFrame(f); return; }
    const b = window.__mp, s = gaps.slice().sort((x, y) => x - y), n = gaps.length || 1, q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))] || 0, wall = last - t0, lts = window.__lt.slice(lt0), wrapped = b.renders > a.renders;
    done({ frames: gaps.length, wall, fps: wall ? gaps.length / (wall / 1000) : 0, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: s[s.length - 1] || 0, over33: gaps.filter((g) => g > 34).length, over50: gaps.filter((g) => g > 50).length,
      calls: wrapped ? (b.calls - a.calls) / n : peek / n, tris: wrapped ? (b.tris - a.tris) / n : peekT / n, renders: (b.renders - a.renders) / n, renderMs: wrapped ? (b.ms - a.ms) / n : null,
      lt: lts.length, ltSum: lts.reduce((x, y) => x + y[1], 0), ltMax: lts.reduce((x, y) => Math.max(x, y[1]), 0) });
  };
  requestAnimationFrame(f);
});
/** 这个场景里有什么：多少网格、多少带骨骼的人、多少盏灯、显存里多少几何体和贴图（连同估出来的字节数）、画布实际多少像素 */
const INFO = () => {
  const gl = window.__gl, sc = window.__scene, cv = gl.domElement, geos = new Set(), mats = new Set(), texs = new Set(), arrs = new Set();
  const n = { objs: 0, meshes: 0, inst: 0, instCount: 0, skinned: 0, bones: 0, sprites: 0, points: 0, lights: 0, shadowLights: 0, casters: 0 }; let shadowMap = 0;
  sc.traverse((o) => {
    n.objs++; if (o.isLight) { n.lights++; if (o.castShadow) { n.shadowLights++; shadowMap = Math.max(shadowMap, o.shadow?.mapSize?.x || 0); } }
    if (o.isSprite) n.sprites++; if (o.isPoints) n.points++;
    if (o.isMesh) { n.meshes++; if (o.castShadow) n.casters++; if (o.isInstancedMesh) { n.inst++; n.instCount += o.count; } if (o.isSkinnedMesh) { n.skinned++; n.bones += o.skeleton ? o.skeleton.bones.length : 0; } }
    if (o.geometry) geos.add(o.geometry); const m = o.material; for (const x of Array.isArray(m) ? m : m ? [m] : []) mats.add(x);
  });
  for (const g of geos) { for (const k in g.attributes) { const at = g.attributes[k], arr = at.isInterleavedBufferAttribute ? at.data.array : at.array; if (arr) arrs.add(arr); } if (g.index) arrs.add(g.index.array); }
  let transparent = 0; for (const m of mats) { if (m.transparent) transparent++; for (const k in m) { const v = m[k]; if (v && v.isTexture) texs.add(v); } }
  let texBytes = 0, texMax = 0; for (const t of texs) { const im = t.image || {}, w = im.width || im.videoWidth || 0, h = im.height || im.videoHeight || 0; texBytes += w * h * 4 * (t.generateMipmaps ? 4 / 3 : 1); texMax = Math.max(texMax, w, h); }
  let geoBytes = 0; for (const a of arrs) geoBytes += a.byteLength;
  const c = gl.getContext(), dbg = c.getExtension('WEBGL_debug_renderer_info'), r = cv.getBoundingClientRect(), s = window.__sz.get(), st = window.__r3f ? window.__r3f() : null;
  return { ...n, mats: mats.size, transparent, sceneTex: texs.size, texBytes, texMax, geoBytes, glGeos: gl.info.memory.geometries, glTex: gl.info.memory.textures, programs: gl.info.programs ? gl.info.programs.length : 0,
    canvas: [cv.width, cv.height], css: [Math.round(r.width), Math.round(r.height)], dpr: gl.getPixelRatio(), deviceDpr: devicePixelRatio, antialias: !!c.getContextAttributes().antialias, shadows: !!gl.shadowMap.enabled, shadowMap,
    gpu: dbg ? c.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : '（读不到）', webgl2: !!gl.capabilities.isWebGL2, subs: st && st.internal ? st.internal.subscribers.length : null, dom: document.getElementsByTagName('*').length,
    lite: (() => { try { return localStorage.getItem('szlife3d_lite'); } catch { return null; } })(), mode: s.mode, district: s.district, inside: window.__inside.now() ? window.__inside.now().kind : null, riding: !!window.__trip.ride() };
};
/** 校准“处理器放慢几倍”：同一段纯计算，每帧做一小段（像游戏每帧的活），最后做一长段（像换场景时的活），各花了多久。和 1 倍时比，就是实际放慢了几倍——浏览器标的倍数在有的电脑上并不准 */
const CALIB = () => new Promise((done) => {
  const work = (n) => { let x = 0; for (let i = 0; i < n; i++) x += Math.sqrt(i ^ (x & 1023)); return x; }, N = 500000, small = []; let k = 0;
  const f = () => { const t = performance.now(); work(N); small.push(performance.now() - t); if (++k < 25) { requestAnimationFrame(f); return; } const t2 = performance.now(); work(N * 40); const big = performance.now() - t2; small.sort((a, b) => a - b); done({ small: small[12], big }); };
  requestAnimationFrame(f);
});
/** 这一帧的 draw call 都是谁画的：给 renderBufferDirect 包一层，数二十帧，按“哪一类东西 + 它（或者上面哪一层）的名字”归堆。影子那一遍单算 */
const BREAK = (frames) => new Promise((done) => {
  const gl = window.__gl, orig = gl.renderBufferDirect, tally = new Map(); let left = frames;
  const nm = (o) => { for (let p = o; p; p = p.parent) if (p.name) return p.name.split(':').slice(0, 2).join(':'); return ''; };
  gl.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    const kind = object.isSprite ? '标签（Sprite）' : object.isSkinnedMesh ? '带骨骼的人' : object.isInstancedMesh ? '实例化的一组' : object.isPoints ? '点' : object.isLine ? '线' : '单个网格';
    const key = (scene === null ? '影子那一遍 · ' : '') + kind + ' · ' + (nm(object) || geometry.type + ' / ' + material.type), t = tally.get(key) || [0, 0]; t[0]++;
    const cnt = group ? group.count : geometry.index ? geometry.index.count : geometry.attributes.position ? geometry.attributes.position.count : 0; t[1] += (cnt / 3) * (object.isInstancedMesh ? object.count : 1); tally.set(key, t);
    return orig.call(this, camera, scene, geometry, material, object, group);
  };
  const f = () => { if (--left > 0) { requestAnimationFrame(f); return; } gl.renderBufferDirect = orig; done([...tally].map(([k, t]) => [k, t[0] / frames, t[1] / frames]).sort((a, b) => b[1] - a[1]).slice(0, 120)); };
  requestAnimationFrame(f);
});
/** 换场景的时候从按下去那一刻起记每一帧：最长停了多久、一共停了多久、到哪一刻才顺下来 */
const REC = () => { if (window.__rec) window.__rec.stop = true; const r = (window.__rec = { t0: performance.now(), gaps: [], stop: false }); let last = r.t0; const f = (now) => { r.gaps.push([now - r.t0, now - last]); last = now; if (!r.stop) requestAnimationFrame(f); }; requestAnimationFrame(f); };
const REC_END = () => {
  const r = window.__rec; r.stop = true; const g = r.gaps, tail = g.slice(-30).map((x) => x[1]).sort((a, b) => a - b), med = tail[Math.floor(tail.length / 2)] || 16, lim = Math.max(100, med * 3); let doneAt = 0, frozen = 0, max = 0;
  for (const [t, d] of g) { if (d > lim) { doneAt = t; frozen += d; } if (d > max) max = d; }
  return { max, frozen, doneAt, steady: med };
};
const ENTER = ([type, id]) => {
  const s = window.__sz; s.set({ panel: null });
  if (type === 'map') s.go('map'); else if (type === 'street' || type === 'plaza') s.go('street', id);
  else if (type === 'room') { const [kind, v] = id.split('/'); window.__rooms.fill = true; window.__inside.enter({ kind, v: v || undefined, id: 'p:cbd:demo:3:20', title: kind + (v ? ' / ' + v : ''), sub: '样板间：每个位置都站上人', from: 'map' }); }
};
/** 界面体检：能点的东西有多大、出没出屏幕、字有没有被切、卡片放不放得下 */
const AUDIT = () => {
  const W = innerWidth, H = innerHeight, vis = (el) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility !== 'hidden' && +cs.opacity > 0.05; };
  const label = (el) => ((el.getAttribute('aria-label') || el.title || el.innerText || el.value || el.placeholder || '').replace(/\s+/g, ' ').trim().slice(0, 14) || '（没字）') + ' <' + el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '') + '>';
  const scrolls = (el) => { for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) { const cs = getComputedStyle(p); if (/auto|scroll/.test(cs.overflowY + cs.overflowX) && (p.scrollHeight > p.clientHeight + 2 || p.scrollWidth > p.clientWidth + 2)) return true; } return false; };
  /* 盒子不到 40 像素的，再探它中心上下左右各 20 像素的四个点：phone-fit.css 用看不见的 ::after 把可点的范围撑大了，盒子的大小量不出来，点下去落在谁身上才量得出来。
     四个点都还落在它身上，就是点得到的范围够 40 像素，不算“太小”。实际探的是 19.5：盒子左闭右开，正好 40 像素宽的话右边、下边第 20 个像素已经在盒子外面；
     探的点出了屏幕就收回到屏幕边上（手指也只能按到那里）。 */
  const hits = (el, x, y) => { const t = document.elementFromPoint(Math.min(W - 0.5, Math.max(0.5, x)), Math.min(H - 0.5, Math.max(0.5, y))); return !!t && (t === el || el.contains(t)); };
  const roomyAt = (el, cx, cy) => hits(el, cx - 19.5, cy) && hits(el, cx + 19.5, cy) && hits(el, cx, cy - 19.5) && hits(el, cx, cy + 19.5);
  const small = [], roomy = [], cut = [], away = []; let targets = 0, minSide = 999;
  for (const el of document.querySelectorAll('button, a[href], input, select, textarea, [role="button"], .stick')) {
    if (el.disabled || !vis(el)) continue; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (!(cx > 0 && cy > 0 && cx < W && cy < H)) { if (!scrolls(el)) away.push(label(el) + ' 在屏幕外 ' + Math.round(r.left) + ',' + Math.round(r.top)); continue; }
    const top = document.elementFromPoint(cx, cy); if (!top || !(top === el || el.contains(top))) continue; /* 这会儿被别的东西盖着（比如压在一张卡下面）：本来就点不到，不算 */
    targets++; const side = Math.min(r.width, r.height); minSide = Math.min(minSide, side);
    if (side < 40) (roomyAt(el, cx, cy) ? roomy : small).push(label(el) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
    if ((r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) && !scrolls(el)) cut.push(label(el) + ' 伸出屏幕 ' + [r.left, r.top, r.right, r.bottom].map(Math.round).join(','));
  }
  const clipped = [], dots = [];
  for (const el of document.querySelectorAll('body *')) {
    if (el.clientWidth < 2 || ![...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim()) || !vis(el)) continue;
    const cs = getComputedStyle(el), r = el.getBoundingClientRect(); if (r.bottom < 0 || r.top > H || r.right < 0 || r.left > W) continue;
    const ox = el.scrollWidth > el.clientWidth + 1 && /hidden|clip/.test(cs.overflowX), oy = el.scrollHeight > el.clientHeight + 3 && /hidden|clip/.test(cs.overflowY);
    if (ox || oy) (cs.textOverflow === 'ellipsis' ? dots : clipped).push(label(el) + ' 字要 ' + el.scrollWidth + '×' + el.scrollHeight + '，盒子只有 ' + el.clientWidth + '×' + el.clientHeight);
    else if ((r.right > W + 2 || r.left < -2) && !scrolls(el) && cs.position !== 'fixed') clipped.push(label(el) + ' 伸出屏幕左右 ' + Math.round(r.left) + '–' + Math.round(r.right));
  }
  const cards = [];
  for (const sel of ['.scrim .card', '.introcard', '.tvs', '.me', '.hc', '.inside-bar', '.create', '.ph-side', '.rh-top', '.top', '.rotate']) for (const el of document.querySelectorAll(sel)) {
    if (!vis(el)) continue; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const tall = el.scrollHeight > el.clientHeight + 2;
    cards.push({ sel, box: [r.left, r.top, r.right, r.bottom].map(Math.round), fits: r.left >= -1 && r.top >= -1 && r.right <= W + 1 && r.bottom <= H + 1, inner: !tall ? '' : /auto|scroll/.test(getComputedStyle(el).overflowY) ? '里面的东西比盒子高，能滚' : '里面的东西比盒子高，滚不了' });
  }
  return { W, H, targets, minSide: targets ? Math.round(minSide) : null, small, roomy, cut, away, clipped, dots, cards, page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight] };
};

// ── 开一个手机样子的浏览器，量一遍 ──
async function run(mode, devName) {
  const D = DEVICES[devName]; if (!D) throw new Error('没有这种屏幕：' + devName + '（有 ' + Object.keys(DEVICES).join(' / ') + '）');
  const tag = mode + '-' + devName, res = { tag, mode, device: { name: devName, ...D }, url: URL0, when: new Date().toISOString(), rates: RATES, secs: SECS, hour: HOUR, loads: [], scenes: [], ui: [], touch: null, errs: [] };
  console.log(`\n══════ ${mode === 'lite' ? '省电模式' : mode === 'normal' ? '平常画质' : '不指定画质（手机默认）'} · ${D.note} ══════`);
  /* 默认不联网：把连到实时服务器的那条线掐掉（只放行开发服务器自己的热更新）。不然每跑一次都是一个全新的游客，服务器上就多一个叫“巡检员”的测试账号和一份云存档，
     给了车的那几次还会带着十几万身家上排行榜。加 online 才真的连：这时改用一个固定的配置目录（profile-mobile），来回都是同一个测试玩家——代价是服务器会把它上次的进度还回来，第一屏多半直接是大地图 */
  const ONLINE = has('online'), phone = { viewport: { width: D.w, height: D.h }, deviceScaleFactor: D.dsf, isMobile: true, hasTouch: true, userAgent: D.ua }, launch = { channel: 'chrome', headless: true, args: ['--mute-audio', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] };
  let browser = null, ctx = null; res.online = ONLINE;
  try {
    if (ONLINE) ctx = await chromium.launchPersistentContext(path.join(BASE, 'profile-mobile'), { ...launch, ...phone });
    else { browser = await chromium.launch(launch); ctx = await browser.newContext(phone); await ctx.routeWebSocket((u) => u.host !== new URL(URL0).host, (ws) => ws.close()); }
    console.log(ONLINE ? '这次连实时服务器（固定的测试玩家）' : '这次不连实时服务器（顶栏会显示离线；大地图每 12 秒问一次“各处几个人”的那一下也就没有了，要量它加 online）');
    await ctx.addInitScript(INIT, mode === 'auto' ? null : mode === 'lite');
    const saveFile = arg('save', ''); if (saveFile) await ctx.addInitScript((v) => { try { if (!localStorage.getItem('szlife3d_v1')) localStorage.setItem('szlife3d_v1', v); } catch { /* 放不进去就算了 */ } }, fs.readFileSync(saveFile, 'utf8'));
    const page = ctx.pages()[0] || await ctx.newPage(), errs = res.errs;
    page.on('pageerror', (e) => errs.push('E:' + String(e).slice(0, 240))); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 240)); });
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Network.enable'); await cdp.send('Performance.enable'); if (ONLINE) await cdp.send('Network.clearBrowserCache'); /* 全新的浏览器，缓存本来就是空的（固定配置目录的那种先清一遍）；“再打开”那几次才关缓存（关着的时候开发版左下角会多一块提示，挡住界面） */
    /* 网络：每个请求在线路上多少字节（压缩以后的）、解开多少字节；还有几个没回来 */
    let net = new Map(); const open = new Set();
    cdp.on('Network.requestWillBeSent', (e) => { open.add(e.requestId); net.set(e.requestId, { url: e.request.url, type: e.type || 'Other', enc: 0, dec: 0 }); });
    cdp.on('Network.responseReceived', (e) => { const r = net.get(e.requestId); if (r) { r.type = e.type || r.type; r.zip = e.response.headers['content-encoding'] || e.response.headers['Content-Encoding'] || ''; } });
    cdp.on('Network.dataReceived', (e) => { const r = net.get(e.requestId); if (r) r.dec += e.dataLength; });
    cdp.on('Network.loadingFinished', (e) => { open.delete(e.requestId); const r = net.get(e.requestId); if (r) r.enc = e.encodedDataLength; });
    cdp.on('Network.loadingFailed', (e) => { open.delete(e.requestId); });
    res.sockets = []; cdp.on('Network.webSocketCreated', (e) => { res.sockets.push(e.url.replace(/\?.*$/, '')); }); /* 真的连出去的线：不联网的时候这里应该只有开发服务器自己的那一条 */
    const kindOf = (r) => (/\.(glb|gltf|bin)(\?|$)/.test(r.url) ? '模型' : r.type === 'Script' ? '脚本' : r.type === 'Stylesheet' ? '样式' : r.type === 'Font' ? '字体' : r.type === 'Document' ? '网页' : r.type === 'Image' ? '图片' : r.type === 'Media' ? '声音' : '数据请求');
    const netSum = () => { const by = {}, all = [...net.values()]; for (const r of all) { const g = (by[kindOf(r)] ??= { n: 0, enc: 0, dec: 0 }); g.n++; g.enc += r.enc; g.dec += r.dec; }
      return { n: all.length, enc: all.reduce((s, r) => s + r.enc, 0), dec: all.reduce((s, r) => s + r.dec, 0), by, zipped: all.filter((r) => r.zip).length, top: all.sort((a, b) => b.enc - a.enc).slice(0, 8).map((r) => ({ url: r.url.replace(/^https?:\/\/[^/]+/, '').split('?')[0].slice(-70), kind: kindOf(r), enc: r.enc, dec: r.dec, zip: r.zip })) }; };
    const quiet = async (ms, max) => { const t0 = Date.now(); let since = Date.now(); while (Date.now() - t0 < max) { if (open.size) since = Date.now(); else if (Date.now() - since >= ms) return true; await page.waitForTimeout(100); } return false; };
    const setRate = (rate) => cdp.send('Emulation.setCPUThrottlingRate', { rate });
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
    const heap = async () => { await cdp.send('HeapProfiler.collectGarbage'); const h = await cdp.send('Runtime.getHeapUsage'); return h.usedSize; };
    const shot = async (name, scale = 'css') => { const file = path.join(OUT, name + '.jpg'); await page.screenshot({ path: file, type: 'jpeg', quality: 74, scale }); return file; };
    const settle = async (max = 45000) => { const t0 = Date.now(); let same = 0, last = -1; await page.waitForTimeout(700);
      while (Date.now() - t0 < max) { const n = await page.evaluate(() => { let k = 0; window.__scene.traverse(() => { k++; }); return k; }); if (n === last && open.size === 0) { if (++same >= 3) return true; } else same = 0; last = n; await page.waitForTimeout(500); } return false; };

    // ── 加载：从打开网址到第一屏能玩 ──
    async function load(what, rate, how) {
      net = new Map(); open.clear(); await setRate(rate); const t0 = Date.now();
      if (how === 'goto') await page.goto(URL0, { waitUntil: 'commit', timeout: 180000 }); else await page.reload({ waitUntil: 'commit', timeout: 180000 });
      const kind = await (await page.waitForFunction(() => (window.__sz ? 'dev' : document.querySelector('.create, .bnav-tabs') && document.querySelector('canvas') ? 'prod' : false), null, { timeout: 300000 })).jsonValue();
      const ready = await (await page.waitForFunction(READY, kind, { timeout: 300000 })).jsonValue(), wall = Date.now() - t0;
      if (kind === 'prod') { /* 正式版看不到场景里面：按钮出来以后城市可能还在搭。等到连着几秒没有 400 毫秒以上的停顿，把最后一次大停顿结束的时刻当成“能玩了” */
        let last = -1, since = Date.now(); const t1 = Date.now();
        while (Date.now() - t1 < 150000) { const end = await page.evaluate(() => window.__lt.filter((x) => x[1] >= 400).reduce((m, x) => Math.max(m, x[0] + x[1]), 0)); if (end !== last) { last = end; since = Date.now(); } else if (Date.now() - since > 2500 + 700 * rate) break; await page.waitForTimeout(400); }
        ready.at = Math.max(ready.at, last);
      }
      await setRate(1); await quiet(1200, 25000); const nav = await page.evaluate(NAVINFO, ready.at), bytes = netSum(), row = { what, rate, kind, screen: ready.screen, at: ready.at, wall, ...nav, bytes };
      res.loads.push(row);
      console.log(`加载 · ${what} · 处理器 ${rate} 倍：到「${ready.screen === 'create' ? '建角色' : '大地图'}」能玩 ${f0(ready.at)} 毫秒（首个内容 ${f0(nav.fcp)} 毫秒）；这当中卡住的任务 ${nav.lt} 个，共 ${f0(nav.ltSum)} 毫秒，最长 ${f0(nav.ltMax)} 毫秒`);
      console.log(`  下载 ${bytes.n} 个请求，线路上 ${mb(bytes.enc)}（解开 ${mb(bytes.dec)}，${bytes.zipped} 个带压缩）：` + Object.entries(bytes.by).map(([k, g]) => `${k} ${g.n} 个 ${kb(g.enc)}`).join(' · '));
      return row;
    }
    const A = await load('第一次打开（没建过角色，缓存是空的）', 1, 'goto');
    if (A.bytes.top.length) console.log('  最大的几个：' + A.bytes.top.slice(0, 5).map((t) => `${t.url}（${t.kind} ${kb(t.enc)}）`).join('；'));
    if (has('ui') && A.screen === 'create') await look('create', '建角色那一页（新玩家看到的第一屏）');
    if (A.kind === 'prod') { console.log('这是正式版（没有开发时的口子）：只量加载。', await shot('mp-' + tag + '-prod-' + A.screen)); if (!has('noload')) { await cdp.send('Network.setCacheDisabled', { cacheDisabled: true }); for (const r of RATES.filter((x) => x > 1)) await load('再打开一次（正式版，缓存是空的）', r, 'reload'); } return res; }
    if (A.screen === 'create') {
      await page.evaluate(() => { window.__ready = null; window.__f0 = undefined; window.__sz.set({ created: true, name: '巡检员', seenIntro: true }); }); const t = Date.now();
      await page.waitForFunction(READY, 'dev', { timeout: 300000 }); res.createToMap = Date.now() - t; console.log(`建好角色 → 大地图出来：${res.createToMap} 毫秒（处理器 1 倍）`); await quiet(1000, 20000); await page.waitForTimeout(1500);
    }
    /* dumpsave=文件：把这个测试玩家的存档另存一份，量正式版的时候用 save= 放进去（正式版里没法用口子建角色） */
    if (arg('dumpsave', '')) fs.writeFileSync(arg('dumpsave', ''), await page.evaluate(() => localStorage.getItem('szlife3d_v1') || ''));
    if (!has('noload')) { await cdp.send('Network.setCacheDisabled', { cacheDisabled: true }); for (const r of RATES) { const B = await load('再打开（建过角色，直接进大地图；缓存是空的）', r, 'reload'); if (B.screen !== 'map') console.log('  【存档没留住，这一行量的还是建角色那一页】'); }
      await cdp.send('Network.setCacheDisabled', { cacheDisabled: false }); await page.reload({ waitUntil: 'commit', timeout: 180000 }); await page.waitForFunction(() => !!window.__sz && !!window.__gl, null, { timeout: 180000 }); }
    await page.evaluate(() => { const g = window.__sz.get(); if (!g.created) window.__sz.set({ created: true, name: '巡检员', seenIntro: true }); });
    await page.waitForFunction(() => !!window.__map, null, { timeout: 120000 }); await settle();
    const calm = () => page.evaluate((hh) => { const z = window.__sz, g = z.get(); z.set({ panel: null, cevNow: null, cev: { day: Math.floor(g.mins / 1440), n: 2, at: g.mins, seen: [] }, mins: Math.floor(g.mins / 1440) * 1440 + hh * 60, hunger: 90, energy: 90, bladder: 90, hygiene: 90, fun: 90, social: 90, sick: null, money: Math.max(g.money, 5000), dreamDone: true, endShow: false /* 量“路上”要给一辆车，身家一下过了十万，“梦想达成”的卡会弹出来盖住界面：先当它已经达成过 */ }); }, HOUR);
    /** 回到一个干净的起点：路上的那一趟收掉、出屋、关掉所有单子，站到大地图（或者老街区的街上） */
    const home = (toStreet = false) => page.evaluate((toStreet) => { const z = window; if (z.__keep) { clearInterval(z.__keep); z.__keep = 0; } if (z.__trip.ride()) z.__trip.arrive(); z.__rooms.fill = false; z.__inside.leave(); z.__trip.close(); z.__house.close(); z.__me.close(); const s = z.__sz; s.set({ panel: null, endShow: false }); if (s.get().district === 'hk') s.set({ district: 'cbd' }); if (toStreet) s.go('street', 'village'); else s.go('map'); }, toStreet);
    await calm();
    res.gpu = await page.evaluate(() => { const c = window.__gl.getContext(), d = c.getExtension('WEBGL_debug_renderer_info'); return d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : '（读不到）'; });
    console.log('浏览器这次用的显卡：' + res.gpu + '（不是手机的显卡；看不见的浏览器不等屏幕刷新，帧数没有 60 的封顶，“帧/秒”就是 1000 ÷ 一帧的毫秒数）');

    /* 校准：标的倍数实际是几倍（calib=1,2,3,4,6 可以多试几档） */
    { const list = arg('calib', '') ? arg('calib', '').split(',').map(Number) : [...new Set([1, ...RATES, SWITCH])].sort((a, b) => a - b); res.calib = []; let base = null;
      for (const rate of list) { await setRate(rate); await page.waitForTimeout(500); const c = await page.evaluate(CALIB); if (rate === 1 || !base) base = base || c; res.calib.push({ rate, ...c, kSmall: c.small / base.small, kBig: c.big / base.big }); }
      await setRate(1); console.log('处理器放慢校准（同一段计算实际慢了几倍）：' + res.calib.map((c) => `标 ${c.rate} 倍 → 每帧一小段 ${f1(c.kSmall)} 倍（${f1(c.small)} 毫秒）、一长段 ${f1(c.kBig)} 倍（${f0(c.big)} 毫秒）`).join('；')); }

    // ── 每个场景：进去（处理器放慢着进，量画面停多久），然后三档处理器各量几秒 ──
    const NAMES = { map: '大地图', street: '街', plaza: '地标', room: '屋里（站满人）', ride: '路上' };
    async function scene(spec) {
      const [type, id = ''] = spec.split(':'), name = NAMES[type] + (id ? ' ' + id : ''), row = { spec, name, rows: [] };
      /* 先站到别处（处理器不放慢）：量大地图就先上街，别的都从大地图出发 */
      await setRate(1); await calm();
      await home(type === 'map'); await settle();
      if (type === 'ride') {
        /* 单子上的两下点击不放慢，点“出发”之前才放慢 */
        await page.evaluate(() => { const s = window.__sz; s.set({ mode: 'map', district: 'village', panel: null, money: 5000, ebike: 2, quota: true, car: 'lux', energy: 90 }); window.__trip.open('hqb'); });
        await page.waitForSelector(`.tvs-ways [data-way="${id || 'car'}"]`, { timeout: 15000 }); await page.click(`.tvs-ways [data-way="${id || 'car'}"]`); await page.waitForTimeout(200);
        await page.evaluate(REC); await setRate(SWITCH); await page.click('.tvs-go');
        /* 一趟只有 5 到 15 秒：量的时候不让它走完 */
        await page.evaluate(() => { window.__keep = setInterval(() => { const L = window.__trip.live; if (L.progress > 0.5) L.progress = 0.2; }, 100); });
        await page.waitForFunction(() => window.__trip.ride() && window.__trip.live.phase === 'go', null, { timeout: 60000 }).catch(() => {});
      } else { if (has('prof')) await profStart(); await page.evaluate(REC); await setRate(SWITCH); await page.evaluate(ENTER, [type, id]); }
      const ok = await settle(); row.switch = { rate: SWITCH, settled: ok, ...(await page.evaluate(REC_END)) };
      if (has('prof') && type !== 'ride') row.switchProf = await profile(0);
      await setRate(1); await page.waitForTimeout(1200);
      row.info = await page.evaluate(INFO); row.heap = await heap(); row.shot = await shot('mp-' + tag + '-' + spec.replace(/[:/]/g, '-'));
      const I = row.info;
      console.log(`\n── ${name} ──（${I.inside ? '在屋里：' + I.inside : I.riding ? '在路上' : I.mode + ' ' + I.district}）换进来（处理器 ${SWITCH} 倍）：最长停 ${f0(row.switch.max)} 毫秒，一共停 ${f0(row.switch.frozen)} 毫秒，${f0(row.switch.doneAt)} 毫秒后顺下来${ok ? '' : '【等了很久场景还在变】'}`);
      console.log(`  场景：物体 ${I.objs}，网格 ${I.meshes}（实例化 ${I.inst} 组共 ${I.instCount} 份），带骨骼的人 ${I.skinned}（骨头 ${I.bones}），标签 ${I.sprites}，灯 ${I.lights}（投影子的 ${I.shadowLights}，影子图 ${I.shadowMap}），投影子的网格 ${I.casters}，材质 ${I.mats}（半透明 ${I.transparent}），每帧回调 ${I.subs}`);
      console.log(`  显存：几何体 ${I.glGeos} 份（约 ${mb(I.geoBytes)}），贴图 ${I.glTex} 张（场景里 ${I.sceneTex} 张约 ${mb(I.texBytes)}，最大边 ${I.texMax}），着色器 ${I.programs} 个；画布 ${I.canvas.join('×')}（页面 ${I.css.join('×')}，渲染倍率 ${I.dpr}，设备 ${I.deviceDpr}），抗锯齿 ${I.antialias ? '开' : '关'}，影子 ${I.shadows ? '开' : '关'}；脚本内存 ${mb(row.heap)}；页面元素 ${I.dom} 个`);
      console.log('  处理器  帧/秒  中位  95%   99%   最长  >50ms帧  卡住的任务      脚本/帧  主线程/帧  render/帧  排版/帧  主线程忙  draw call  三角形');
      for (const rate of RATES) {
        await setRate(rate); await page.waitForTimeout(900); const m0 = await metrics(), s = await page.evaluate(SAMPLE, SECS * 1000), m1 = await metrics(), n = s.frames || 1, d = (k) => (m1[k] - m0[k]) * 1000;
        const r = { rate, ...s, scriptMs: d('ScriptDuration') / n, taskMs: d('TaskDuration') / n, layoutMs: (d('LayoutDuration') + d('RecalcStyleDuration')) / n, busy: d('TaskDuration') / d('Timestamp') };
        row.rows.push(r);
        console.log('  ' + (rate + ' 倍').padEnd(7), f1(r.fps).padEnd(6), f1(r.p50).padEnd(5), f1(r.p95).padEnd(5), f1(r.p99).padEnd(5), f0(r.max).padEnd(5), String(r.over50).padEnd(8), (r.lt + ' 个 ' + f0(r.ltSum) + 'ms').padEnd(15), f1(r.scriptMs).padEnd(8), f1(r.taskMs).padEnd(10), (r.renderMs === null ? '—' : f1(r.renderMs)).padEnd(10), f1(r.layoutMs).padEnd(8), (f0(r.busy * 100) + '%').padEnd(9), f0(r.calls).padEnd(10), f0(r.tris));
      }
      await setRate(1);
      /* 影子那一遍占多少：先不让影子图每帧重画，再量一小会儿 */
      if (I.shadows && I.shadowLights) { await page.evaluate(() => { window.__gl.shadowMap.autoUpdate = false; }); await page.waitForTimeout(400); const s = await page.evaluate(SAMPLE, 1500); await page.evaluate(() => { window.__gl.shadowMap.autoUpdate = true; window.__gl.shadowMap.needsUpdate = true; });
        row.noShadow = { calls: s.calls, tris: s.tris, renderMs: s.renderMs }; console.log(`  影子图不重画的话：draw call ${f0(s.calls)}，三角形 ${f0(s.tris)}，render ${s.renderMs === null ? '—' : f1(s.renderMs)} 毫秒/帧（处理器 1 倍）`); }
      if (row.switchProf) showProf('换进来的那一段，处理器 ' + SWITCH + ' 倍', row.switchProf);
      if (has('prof')) { row.prof = {}; for (const rate of [...new Set([1, SWITCH])]) { await setRate(rate); await page.waitForTimeout(600); row.prof[rate] = await profile(3000); showProf('处理器 ' + rate + ' 倍', row.prof[rate]); } await setRate(1); }
      row.who = await page.evaluate(BREAK, 20); console.log('  draw call 是谁画的（每帧次数 / 三角形）：' + row.who.slice(0, 10).map(([k, c, t]) => `${k} ${f1(c)} / ${f0(t)}`).join('；'));
      { const kinds = {}; for (const [k, c, t] of row.who) { const g = (kinds[k.split(' · ').slice(0, -1).join(' · ')] ??= [0, 0]); g[0] += c; g[1] += t; } row.kinds = kinds; console.log('  按种类合计：' + Object.entries(kinds).sort((a, b) => b[1][0] - a[1][0]).map(([k, g]) => `${k} ${f0(g[0])} 次 / ${f0(g[1])} 个三角形`).join('；')); }
      res.scenes.push(row); console.log('  ' + row.shot);
    }

    // ── 时间花在哪：用浏览器自带的取样器看几秒，按“谁的代码”和“哪个函数”归堆（加 prof 才做；开发版的函数名是原样的，行号是打包以后的） ──
    const profStart = async () => { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); };
    async function profile(ms) {
      if (ms) { await profStart(); await page.waitForTimeout(ms); } /* ms 是 0：取样器已经在外面开着了（量换场景的那一段），这里只收 */
      const p = (await cdp.send('Profiler.stop')).profile; await cdp.send('Profiler.disable');
      const byId = new Map(p.nodes.map((n) => [n.id, n])), self = new Map(), total = new Map();
      for (let i = 0; i < p.samples.length; i++) self.set(p.samples[i], (self.get(p.samples[i]) || 0) + (p.timeDeltas[i] || 0) / 1000);
      const sum = (n) => { let t = self.get(n.id) || 0; for (const c of n.children || []) t += sum(byId.get(c)); total.set(n.id, t); return t; }; const all = sum(p.nodes[0]);
      const file = (u) => (u || '').split('?')[0].split('/').pop().replace(/^node_modules_/, '').slice(0, 44), whose = (u) => (!u ? '浏览器自己（画图指令、回收内存、空等）' : /three_build|three_examples|three\.(module|core)/.test(u) ? 'three.js' : /react-three|@react-three|fiber|drei/.test(u) ? 'react-three-fiber / drei' : /react-dom|scheduler|react_|next_dist|next-devtools|turbopack/.test(u) ? 'React / Next（开发版偏慢）' : /\/app[_/]|app_/.test(u) ? '游戏自己的代码' : '别的库');
      const key = (n) => (n.callFrame.functionName || '（没名字的函数）') + (n.callFrame.url ? ' @' + file(n.callFrame.url) + ':' + (n.callFrame.lineNumber + 1) : '');
      const idle = (n) => n.callFrame.functionName === '(idle)', buckets = {}, selfBy = new Map(), incl = new Map(), roots = new Map(); let idleMs = 0;
      for (const n of p.nodes) { const t = self.get(n.id) || 0; if (!t) continue; if (idle(n)) { idleMs += t; continue; } const b = n.callFrame.functionName === '(garbage collector)' ? '回收内存' : whose(n.callFrame.url); buckets[b] = (buckets[b] || 0) + t; if (n.callFrame.url) selfBy.set(key(n), (selfBy.get(key(n)) || 0) + t); }
      /* 连同它调用的东西一共多久：只算游戏自己的函数；同一个函数套着自己的时候不重复算 */
      const walk = (n, seen) => { const k = n.callFrame.url && whose(n.callFrame.url) === '游戏自己的代码' ? key(n) : null, fresh = k && !seen.has(k); if (fresh) { incl.set(k, (incl.get(k) || 0) + total.get(n.id)); seen.add(k); } for (const c of n.children || []) walk(byId.get(c), seen); if (fresh) seen.delete(k); }; walk(p.nodes[0], new Set());
      /* 最上面一层是谁起的头：每帧那一圈（loop）、定时器、React 的调度、事件 */
      const top = (n) => { for (const c of n.children || []) { const x = byId.get(c), f = x.callFrame.functionName; if (f === '(idle)') continue; if (f === '(root)' || f === '(program)' && !(x.children || []).length) { roots.set(f, (roots.get(f) || 0) + total.get(x.id)); continue; } roots.set(key(x), (roots.get(key(x)) || 0) + total.get(x.id)); } }; top(p.nodes[0]);
      const busy = all - idleMs, secs = all / 1000, rank = (m, k) => [...m].sort((a, b) => b[1] - a[1]).slice(0, k).map(([name, t]) => [name, t / secs]);
      return { secs, busyPerSec: busy / secs, buckets: Object.fromEntries(Object.entries(buckets).map(([k, t]) => [k, t / secs])), self: rank(selfBy, 14), game: rank(incl, 14), roots: rank(roots, 8) };
    }
    const showProf = (label, pr) => {
      console.log(`  取样 ${f1(pr.secs)} 秒（${label}）：每秒里主线程忙 ${f0(pr.busyPerSec)} 毫秒 = ` + Object.entries(pr.buckets).sort((a, b) => b[1] - a[1]).map(([k, t]) => `${k} ${f0(t)}`).join(' + '));
      console.log('    起头的：' + pr.roots.map(([k, t]) => `${k} ${f0(t)}`).join('；'));
      console.log('    自己最费时间的函数（毫秒/秒）：' + pr.self.slice(0, 10).map(([k, t]) => `${k} ${f0(t)}`).join('；'));
      console.log('    游戏代码里连同调用一共最久的（毫秒/秒）：' + pr.game.slice(0, 10).map(([k, t]) => `${k} ${f0(t)}`).join('；'));
    };

    // ── 界面：每一步拍一张（按设备像素拍，字看得清），顺手体检 ──
    async function look(name, what) {
      await page.waitForTimeout(700); const a = await page.evaluate(AUDIT), file = await shot('mp-ui-' + tag + '-' + name, 'device'); res.ui.push({ name, what, ...a, file });
      console.log(`\n· ${what}：能点的 ${a.targets} 个，最小的一边 ${a.minSide} 像素；小于 40 的 ${a.small.length} 个（另有 ${a.roomy.length} 个盒子不到 40、可点的范围够 40）；伸出屏幕 ${a.cut.length}；够不着 ${a.away.length}；字被切 ${a.clipped.length}（另有 ${a.dots.length} 处用省略号收尾）`);
      if (a.small.length) console.log('  小：' + a.small.slice(0, 14).join('；')); if (a.cut.length) console.log('  伸出屏幕：' + a.cut.slice(0, 6).join('；')); if (a.away.length) console.log('  够不着：' + a.away.slice(0, 6).join('；'));
      if (a.clipped.length) console.log('  字被切：' + a.clipped.slice(0, 8).join('；')); if (a.dots.length) console.log('  省略号：' + a.dots.slice(0, 6).join('；'));
      const bad = a.cards.filter((c) => !c.fits || c.inner); if (bad.length) console.log('  卡片：' + bad.map((c) => `${c.sel} [${c.box.join(',')}]${c.fits ? '' : ' 出了屏幕'}${c.inner ? ' ' + c.inner : ''}`).join('；'));
      if (a.page[0] > a.W + 1 || a.page[1] > a.H + 1) console.log('  整页比屏幕大：', a.page.join('×'));
      console.log('  ' + file);
    }
    async function ui() {
      const ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms);
      await setRate(1); await calm(); await home(); await settle(); await look('map', '大地图');
      /* 手指：点一下底下的手机按钮；在地图上拖一下 */
      const T = (res.touch = {}), mid = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return b ? [b.x + b.width / 2, b.y + b.height / 2] : null; };
      const drag = async (x, y, dx, dy, hold = 0) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); for (let k = 1; k <= 6; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * k) / 6, y: y + (dy * k) / 6 }] }); await wait(40); } if (hold) await wait(hold); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
      const tgt = () => ev(() => { const c = window.__r3f().controls; return c ? [c.target.x, c.target.z] : null; }); const t0 = await tgt(); await drag(D.w / 2, D.h / 2, 90, 30); await wait(500); const t1 = await tgt();
      T.mapDrag = t0 && t1 ? Math.hypot(t1[0] - t0[0], t1[1] - t0[1]) : null; console.log('手指在地图上拖 90 像素：镜头看的地方挪了', T.mapDrag === null ? '（没有镜头控制器，量不了）' : f1(T.mapDrag) + ' 米');
      const ph = await mid('.bnav-phone'); if (ph) { await page.touchscreen.tap(ph[0], ph[1]); await wait(700); T.phoneTap = await ev(() => window.__sz.get().panel === 'phone'); console.log('手指点底下的手机按钮：', T.phoneTap ? '手机打开了' : '【没打开】'); await look('phone', '手机桌面'); await ev(() => window.__sz.set({ panel: null })); }
      await ev(() => window.__me.open()); await look('me', '我的资料'); await ev(() => window.__me.close());
      await ev(() => window.__trip.open('hqb')); await look('travel', '“怎么去”的单子'); await ev(() => window.__trip.close());
      await ev(() => { const hs = window.__map.homes, k = Math.min(hs.length - 1, 320); window.__house.open(k, hs[k][0], hs[k][1]); }); await look('house', '空房的卡片'); await ev(() => window.__house.close());
      await ev(() => window.__sz.go('street', 'village')); await settle(); await look('street', '街上（摇杆、跑、表情）');
      /* 摇杆：手指按住往上推，看游戏收没收到方向（store 的 input）、镜头跟着人走了多远 */
      const cam = () => ev(() => { const p = window.__r3f().camera.position; return [p.x, p.z]; }), sk = await mid('.stick');
      if (sk) { const p0 = await cam(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: sk[0], y: sk[1] }] }); for (let k = 1; k <= 4; k++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: sk[0], y: sk[1] - 10 * k }] }); await wait(40); }
        await wait(1500); const inp = await ev(() => ({ x: window.__sz.input.x, y: window.__sz.input.y })); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await wait(300); const p1 = await cam(), back = await ev(() => window.__sz.input.y);
        T.stick = { input: inp, moved: Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), released: back === 0 }; console.log(`手指推摇杆 1.5 秒：游戏收到的方向 y=${f1(inp.y)}，镜头跟着走了 ${f1(T.stick.moved)} 米，松手以后${T.stick.released ? '停了' : '【没停】'}`); } else console.log('【街上没有摇杆】');
      await ev(() => window.__sz.go('street', 'tech')); await settle(); await ev(() => window.__sz.set({ panel: 'office' })); await wait(2000); await look('venue', '街上进一个场所：卡片靠右，左边是屋里'); await ev(() => { const x = document.querySelector('.scrim .card .x'); if (x) x.click(); }); await wait(1500);
      await ev(() => window.__sz.go('street', 'fitness')); await settle(); await look('indoor', '本身是一栋楼的地标（健身房）：一到就在屋里'); await ev(() => { document.querySelector('.inside-bar .inside-out')?.click(); }); await wait(1500);
      await ev(() => { window.__inside.leave(); window.__sz.set({ panel: null }); window.__sz.go('street', 'lizhi'); }); await settle(); await look('plaza', '露天的地标（艾伦花园）');
      await ev(() => { const s = window.__sz; s.set({ mode: 'map', district: 'village', panel: null, money: 5000, car: 'lux', energy: 90 }); window.__trip.open('hqb'); }); await page.waitForSelector('.tvs-ways [data-way="car"]', { timeout: 15000 }); await page.click('.tvs-ways [data-way="car"]'); await wait(200); await page.click('.tvs-go');
      await ev(() => { window.__keep = setInterval(() => { const L = window.__trip.live; if (L.progress > 0.5) L.progress = 0.2; }, 100); }); await page.waitForFunction(() => window.__trip.ride() && window.__trip.live.phase === 'go', null, { timeout: 30000 }).catch(() => {}); await wait(1200);
      await look('ride', '开车在路上（方向、油门、刹车）'); await ev(() => { clearInterval(window.__keep); window.__keep = 0; window.__trip.arrive(); }); await wait(1500);
    }

    /* soak=6：大地图 → 街 → 网吧 → 大地图，来回几趟，每趟回到地图记一次内存和显存里的东西：一直涨就是有东西没放掉 */
    if (+arg('soak', 0)) { res.soak = []; await setRate(1); await calm();
      for (let k = 0; k <= +arg('soak', 0); k++) {
        if (k) { await page.evaluate(ENTER, ['street', 'village']); await settle(); await page.evaluate(ENTER, ['room', 'netbar']); await settle(); }
        await home(); await settle(); const g = await page.evaluate(() => { const m = window.__gl.info.memory; let n = 0; window.__scene.traverse(() => { n++; }); return { geos: m.geometries, tex: m.textures, programs: window.__gl.info.programs.length, objs: n, dom: document.getElementsByTagName('*').length }; }), h = await heap();
        res.soak.push({ k, heap: h, ...g }); console.log(`来回第 ${k} 趟后回到大地图：脚本内存 ${mb(h)}，显存里几何体 ${g.geos} 份、贴图 ${g.tex} 张、着色器 ${g.programs} 个，场景里物体 ${g.objs}，页面元素 ${g.dom}`);
      }
      /* 来回跑完再拍一张大地图：换场景时释放过的贴图、材质要是没有重新传上去，这张图上会缺一片、变黑或者变白（数字看不出来，得看图） */
      res.soakShot = await shot('mp-' + tag + '-soak-map'); console.log('来回跑完以后的大地图（看楼、窗、屋顶的颜色还在不在）：' + res.soakShot); }
    if (!has('noscenes')) for (const s of SCENES) { try { await scene(s); } catch (e) { console.log('【' + s + ' 没量成】', String(e).slice(0, 300)); res.scenes.push({ spec: s, failed: String(e).slice(0, 300) }); } }
    if (has('ui')) { try { await ui(); } catch (e) { console.log('【界面体检中途断了】', String(e).slice(0, 300)); } }
    console.log('\n页面报错', errs.length, errs.slice(0, 4).join(' | '));
    { const out = [...new Set(res.sockets)].filter((u) => { try { return new URL(u).host !== new URL(URL0).host; } catch { return true; } }); console.log(out.length ? '连到别处的线：' + out.join('、') : '没有连到实时服务器（只有开发服务器自己的线）'); }
    if (has('budget')) checkBudget(res); /* 在这里查，结果才进得了下面存的那份 JSON */
    return res;
  } finally {
    if (ctx) await ctx.close().catch(() => {}); if (browser) await browser.close(); const file = path.join(BASE, 'mobile-perf-' + tag + (arg('name', '') ? '-' + arg('name', '') : '') + '.json'); fs.writeFileSync(file, JSON.stringify(res, null, 1)); console.log('结果存在', file);
  }
}

if (has('bundle')) { const b = bundle(); if (b) { const file = path.join(BASE, 'mobile-perf-bundle.json'); fs.writeFileSync(file, JSON.stringify(b, null, 1)); console.log('结果存在', file); } }
else for (const mode of arg('mode', 'normal').split(',')) for (const dev of arg('dev', 'big').split(',')) { const res = await run(mode, dev); if (has('budget') && !(res.budget || checkBudget(res)).ok) process.exitCode = 1; /* 中途就回来的那几种（比如指到了正式版）没查过预算：在这里补查，一个场景都没量也不能算过 */ }
