// 把一张分享卡画成一张竖版的图（1080 × 1440，3:4）。全在玩家自己的浏览器里画，不经过服务器，图也不上传。
// 字和格子画在哪，由 shareLayout.ts 的 planPoster 先算成一张清单（那一半在 node 里有测试）；
// 这里管的是清单以外的四样：底色和剪影、街景、白卡、头像，然后照清单一条一条画。
// 街景或头像的图加载不出来就当没有，不抛错。这个文件自己不引 three。
import { FONT, HOUSE_SKINS, fit, pill } from './Promos';
import type { ShareCard } from './shareCard';
import { POSTER, POSTER_CARD, POSTER_FACE, cover, liftPoster, planPoster, type Op } from './shareLayout';

/** 画一张图要的东西：卡的内容、名字、头像（没拍好是 null）、头像没拍好时的底色（上衣的颜色）、街景（不带是 null） */
export interface PosterIn { card: ShareCard; name: string; face: string | null; faceBg: string; photo: string | null }

/** 导出的地址超过这么多个字符，就用低一档的质量再压一次（有说法是微信里长按很大的图会存不下来，没核实，先留这一手） */
const URL_MAX = 300000;

/** 把一个地址读成图；读不出来（地址是空的、图是坏的）给 null */
const load = (url: string | null): Promise<HTMLImageElement | null> => new Promise((done) => {
  if (!url) { done(null); return; }
  const im = new Image(); im.onload = () => done(im.naturalWidth > 0 && im.naturalHeight > 0 ? im : null); im.onerror = () => done(null); im.src = url;
});

/** 底：这种卡的那一套渐变色，顶上那一块（街景的位置，高 photoH：白卡往下挪了就跟着变高）照 houseTex 的样子加一个太阳、十栋楼、一个塔尖 */
function backdrop(g: CanvasRenderingContext2D, skin: number, photoH: number = POSTER.photoH) {
  const { w, h } = POSTER, n = HOUSE_SKINS.length, cols = HOUSE_SKINS[((Math.floor(skin) % n) + n) % n] || HOUSE_SKINS[0], bg = g.createLinearGradient(0, 0, w, h * 0.9);
  cols.forEach((col, i) => bg.addColorStop(cols.length === 1 ? 0 : i / (cols.length - 1), col)); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.16)'; g.beginPath(); g.arc(w * 0.8, photoH * 0.34, photoH * 0.2, 0, Math.PI * 2); g.fill();
  /* 楼从图的中间往右排，左边留给游戏的名字和头像；最高那一栋顶上加一个塔尖 */
  const towers = [0.2, 0.34, 0.5, 0.28, 0.74, 0.42, 0.6, 0.3, 0.46, 0.22], top = Math.max(...towers); let x = w * 0.5, peak = x;
  g.fillStyle = 'rgba(255,255,255,.2)';
  towers.forEach((t, i) => { const tw = w * (0.036 + (i % 3) * 0.01); g.fillRect(x, photoH * (1 - t), tw, photoH * t); if (t === top) peak = x + tw / 2; x += tw + w * 0.01; });
  g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(peak - w * 0.014, photoH * (1 - top)); g.lineTo(peak, photoH * (1 - top - 0.17)); g.lineTo(peak + w * 0.014, photoH * (1 - top)); g.fill();
}
/** 街景：居中裁成 1080 × photoH（平常是 16:9；白卡往下挪了就更高一些）铺在顶上，底下 160 px 压一条由透明到 45% 黑的渐变（头像和白卡的上沿压在这一条上） */
function street(g: CanvasRenderingContext2D, im: HTMLImageElement, photoH: number = POSTER.photoH) {
  const { w } = POSTER, s = cover(im.naturalWidth, im.naturalHeight, w, photoH);
  g.drawImage(im, s.sx, s.sy, s.sw, s.sh, 0, 0, w, photoH);
  const shade = g.createLinearGradient(0, photoH - 160, 0, photoH); shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = shade; g.fillRect(0, photoH - 160, w, 160);
}
/** 没有街景的时候，左上角写游戏的名字和那句话 */
function masthead(g: CanvasRenderingContext2D) {
  g.fillStyle = '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle';
  fit(g, 'Toronto Days', POSTER.w - 144, 96); g.fillText('Toronto Days', 72, 152);
  g.globalAlpha = 0.95; fit(g, 'You\'re a Torontonian now', POSTER.w - 144, 40, '600'); g.fillText('You\'re a Torontonian now', 76, 244); g.globalAlpha = 1;
}
/** 白卡（位置在 shareLayout.ts 的 POSTER_CARD，清单上的字都是绕着它排的）：白底，带一点影子。dy：上沿往下挪了多少（liftPoster），底不动 */
function whiteCard(g: CanvasRenderingContext2D, dy = 0) {
  const { x, y, w, h, r } = POSTER_CARD;
  g.save(); g.shadowColor = 'rgba(20,16,40,.28)'; g.shadowBlur = 36; g.shadowOffsetY = 12; g.fillStyle = '#ffffff'; pill(g, x, y + dy, w, h - dy, r); g.restore();
}
/** 照清单画一条：字（y 是这一行字的中线），或者一个圆角的框 */
function paint(g: CanvasRenderingContext2D, op: Op) {
  if (op.t === 'box') { g.fillStyle = op.fill; pill(g, op.x, op.y, op.w, op.h, op.r); return; }
  g.font = `${op.weight} ${op.size}px ${FONT}`; g.fillStyle = op.color; g.textAlign = op.align; g.textBaseline = 'middle'; g.fillText(op.text, op.x, op.y);
}
/** 头像：一个圆，圆心压在白卡的上沿，外面一圈白边（位置在 POSTER_FACE）。有头像图就垫一层浅蓝再画图（头像图的底是透明的）；
    没拍好就照 Face.tsx 的样子，上衣的颜色做底、写名字的头一个字 */
function avatar(g: CanvasRenderingContext2D, face: HTMLImageElement | null, bg: string, name: string, dy = 0) {
  const x = POSTER_FACE.cx, y = POSTER_FACE.cy + dy, r = POSTER_FACE.d / 2, rim = POSTER_FACE.ring;
  g.save(); g.shadowColor = 'rgba(20,16,40,.25)'; g.shadowBlur = 18; g.shadowOffsetY = 6; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r + rim, 0, Math.PI * 2); g.fill(); g.restore();
  g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
  if (face) {
    const sky = g.createLinearGradient(x, y - r, x, y + r); sky.addColorStop(0, '#eaf3ff'); sky.addColorStop(1, '#cfe0f5'); g.fillStyle = sky; g.fillRect(x - r, y - r, r * 2, r * 2);
    const s = cover(face.naturalWidth, face.naturalHeight, r * 2, r * 2); g.drawImage(face, s.sx, s.sy, s.sw, s.sh, x - r, y - r, r * 2, r * 2);
  } else {
    g.fillStyle = bg || '#5b8fd0'; g.fillRect(x - r, y - r, r * 2, r * 2);
    const ch = [...(name || 'T')][0]; g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 6; g.shadowOffsetY = 2;
    fit(g, ch, r * 1.5, Math.round(r * 0.86), '800'); g.fillText(ch, x, y + r * 0.04);
  }
  g.restore();
}

/** 画一张分享图。先排版（字排完白卡里还空着一大截，就把白卡的上半截往下挪：liftPoster），再画：底色和剪影 → 街景（没有就写游戏的名字）→ 白卡 → 头像（一半压在街景上、一半压在白卡上）→ 清单上的字和框 */
export async function drawPoster(v: PosterIn): Promise<HTMLCanvasElement> {
  const [photo, face] = await Promise.all([load(v.photo), load(v.face)]);
  const c = document.createElement('canvas'); c.width = POSTER.w; c.height = POSTER.h;
  const g = c.getContext('2d'); if (!g) throw new Error('This browser can\'t provide a 2D canvas');
  const measure = (text: string, size: number, weight: string) => { g.font = `${weight} ${size}px ${FONT}`; return g.measureText(text).width; };
  const { ops, dy } = liftPoster(planPoster(v.card, v.name, measure));
  backdrop(g, v.card.skin, POSTER.photoH + dy);
  if (photo) street(g, photo, POSTER.photoH + dy); else masthead(g);
  whiteCard(g, dy); avatar(g, face, v.faceBg, v.name, dy);
  for (const op of ops) paint(g, op);
  return c;
}
/** 图的地址（JPEG，质量 0.86）；太长就用 0.7 再压一次 */
export function posterUrl(c: HTMLCanvasElement): string {
  const url = c.toDataURL('image/jpeg', 0.86);
  return url.length > URL_MAX ? c.toDataURL('image/jpeg', 0.7) : url;
}
/** 图做成一个文件，交给手机自带的分享用。name 是不带扩展名的文件名；做不出来给 null */
export function posterFile(c: HTMLCanvasElement, name: string): Promise<File | null> {
  return new Promise((done) => {
    const file = /\.jpe?g$/i.test(name) ? name : name + '.jpg';
    try { c.toBlob((b) => { try { done(b ? new File([b], file, { type: 'image/jpeg' }) : null); } catch { done(null); } }, 'image/jpeg', 0.86); } catch { done(null); }
  });
}
