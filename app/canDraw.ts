// 这个浏览器画不画得了 3D。
// three.js 从 r163 起只认 WebGL 2（我们用的是 0.187）。没有 WebGL 2 的浏览器以前会掉进「出了点问题」那一页，下面跟一行英文报错；
// 聊天软件里点开链接用的内置浏览器有没有 WebGL 2，没人试过。所以进游戏之前先问一句，画不了就说人话（NoWebGL.tsx）。
// 这里只放问法和那一页的原话，不碰浏览器：画布由调用的人递进来，所以能测（canDraw.test.ts）。

/** 能要到 webgl2 上下文的东西：浏览器里就是一块 <canvas> */
export type CanvasLike = { getContext(kind: 'webgl2'): unknown };
type GlLike = { getExtension?: (name: string) => { loseContext?: () => void } | null | undefined };

let answer: boolean | null = null;

/**
 * make() 给一块画布：要得到 webgl2 的上下文就是画得了，要不到或者中途抛错就是画不了。
 * 要到的那个上下文马上还回去（手机上同时能开的上下文很少，不能占着一个不用）。
 * 结果在这一页里只问一次，后面直接用记下的答案。
 */
export function canDraw3D(make: () => CanvasLike): boolean {
  if (answer !== null) return answer;
  let ok = false;
  try {
    const gl = make().getContext('webgl2') as GlLike | null | undefined;
    ok = !!gl;
    if (gl) { try { gl.getExtension?.('WEBGL_lose_context')?.loseContext?.(); } catch { /* 还不回去不要紧：这块画布没人拿着，浏览器自己会收 */ } }
  } catch { ok = false; }
  answer = ok;
  return ok;
}

/** 只给测试用：忘掉记下的答案，下一次重新问 */
export function forgetCanDraw() { answer = null; }

/** 开发时网址带 ?nogl=1 就装作画不了，好看一眼那一页长什么样。正式版里这个参数不起作用，免得有人拿一条链接让别人以为游戏坏了。 */
export function pretendNoGL(search: string, dev: boolean): boolean {
  if (!dev) return false;
  try { return new URLSearchParams(search).get('nogl') === '1'; } catch { return false; }
}

/**
 * 「画不了 3D」那一页的原话。
 * 不写「点右上角的菜单」：各家应用的菜单在哪没核实过。不写「进度不会丢」：换了浏览器，存档不会跟过去。
 */
export const NOGL_TEXT = {
  title: 'This browser can\'t draw 3D graphics',
  body: 'The game is in 3D and this browser can\'t draw it. Copy the address and try another browser, such as the one that came with your phone.',
  copy: 'Copy address',
  copied: 'Copied',
  /* 用局域网地址打开时浏览器不给复制的权限，只能请人自己长按 */
  manual: 'Can\'t copy: long-press the address above, select all, copy',
} as const;
