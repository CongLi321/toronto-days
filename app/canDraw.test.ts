// 画不了 3D 的浏览器要看到人话，画得了的不能被误拦：这里钉住问法的四种结果、只问一次，和那一页的原话。
import test from 'node:test';
import assert from 'node:assert/strict';
import { NOGL_TEXT, canDraw3D, forgetCanDraw, pretendNoGL } from './canDraw';

/** 一块假画布：记下被要了几次上下文、还回去几次 */
function fake(gl: unknown) {
  const seen = { made: 0, asked: [] as string[] };
  const make = () => { seen.made++; return { getContext: (kind: 'webgl2') => { seen.asked.push(kind); return gl; } }; };
  return { make, seen };
}

test('要得到 webgl2 的上下文：画得了，而且马上把上下文还回去', () => {
  forgetCanDraw();
  let lost = 0; const names: string[] = [];
  const f = fake({ getExtension: (name: string) => { names.push(name); return { loseContext: () => { lost++; } }; } });
  assert.equal(canDraw3D(f.make), true);
  assert.deepEqual(f.seen.asked, ['webgl2'], '问的是 WebGL 2，不是 1（three.js 已经不认 1 了）');
  assert.deepEqual(names, ['WEBGL_lose_context']);
  assert.equal(lost, 1, '试完就还，不占着一个上下文');
});

test('要不到（给的是 null）：画不了', () => {
  forgetCanDraw();
  assert.equal(canDraw3D(fake(null).make), false);
  forgetCanDraw();
  assert.equal(canDraw3D(fake(undefined).make), false);
});

test('中途抛错：画不了，错不往外漏', () => {
  forgetCanDraw();
  assert.equal(canDraw3D(() => { throw new Error('这个浏览器连画布都造不出来'); }), false);
  forgetCanDraw();
  assert.equal(canDraw3D(() => ({ getContext: () => { throw new Error('显卡被禁用了'); } })), false);
});

test('还不回去不算画不了：没有那个扩展、扩展抛错、上下文上根本没有 getExtension', () => {
  forgetCanDraw();
  assert.equal(canDraw3D(fake({ getExtension: () => null }).make), true);
  forgetCanDraw();
  assert.equal(canDraw3D(fake({ getExtension: () => { throw new Error('不给'); } }).make), true);
  forgetCanDraw();
  assert.equal(canDraw3D(fake({}).make), true);
});

test('只问一次：第二次不再造画布，答案也不变', () => {
  forgetCanDraw();
  const yes = fake({ getExtension: () => null }), no = fake(null);
  assert.equal(canDraw3D(yes.make), true);
  assert.equal(canDraw3D(yes.make), true);
  assert.equal(yes.seen.made, 1, '第二次没有再调 make');
  assert.equal(canDraw3D(no.make), true, '已经记下「画得了」，换一块要不到上下文的画布也不再问');
  assert.equal(no.seen.made, 0);

  forgetCanDraw();
  const bad = fake(null);
  assert.equal(canDraw3D(bad.make), false);
  assert.equal(canDraw3D(yes.make), false, '「画不了」同样只问一次');
  assert.equal(bad.seen.made, 1);
  assert.equal(yes.seen.made, 1);
  forgetCanDraw();
});

test('?nogl=1 只在开发时管用', () => {
  assert.equal(pretendNoGL('?nogl=1', true), true);
  assert.equal(pretendNoGL('?fps=1&nogl=1', true), true);
  assert.equal(pretendNoGL('?nogl=1', false), false, '正式版里这个参数不起作用');
  assert.equal(pretendNoGL('', true), false);
  assert.equal(pretendNoGL('?nogl=0', true), false);
  assert.equal(pretendNoGL('?nogl', true), false, '要写明 =1');
  assert.equal(pretendNoGL('?noglx=1', true), false);
});

test('那一页的原话', () => {
  assert.equal(NOGL_TEXT.title, 'This browser can\'t draw 3D graphics');
  assert.equal(NOGL_TEXT.body, 'The game is in 3D and this browser can\'t draw it. Copy the address and try another browser, such as the one that came with your phone.');
  assert.equal(NOGL_TEXT.copy, 'Copy address');
  assert.equal(NOGL_TEXT.copied, 'Copied');
  assert.equal(NOGL_TEXT.manual, 'Can\'t copy: long-press the address above, select all, copy');
  const all = Object.values(NOGL_TEXT).join('');
  assert.ok(!/top[- ]right|corner|menu/i.test(all), '各家应用的菜单在哪没核实过，不指路');
  assert.ok(!/progress|save/i.test(all), '换了浏览器存档不会跟过去，不许诺');
  assert.ok(!/WebGL|GPU|context|shader|driver|error|\b[A-Z]{3,}\b/.test(all), '不出现报错或术语（WebGL 这种词玩家看不懂）');
  assert.ok(!/[㐀-鿿]/.test(all), 'no Chinese left');
});
