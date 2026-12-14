'use client';
import * as THREE from 'three';

// Scenery materials are created in their daylight state.
/** 光晕材质：白天不可见，夜里按 k 的强度叠加发亮 */
/** oneSide：球这类闭合的形状只画正面就够了。双面的半透明材质 three.js 会画两遍（先背面再正面） */
export function glowMat(color: string, k = 1, additive = true, oneSide = false): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: oneSide ? THREE.FrontSide : THREE.DoubleSide });
  m.userData.k = k; m.userData.night = 'glow'; m.visible = false; return m;
}
/** 带窗楼身材质：夜里窗户亮灯 */
export function litMat(map: THREE.Texture | null, emissiveMap: THREE.Texture | null, color = '#ffffff', k = 1, emissive = '#ffd58a'): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map, color, emissive: new THREE.Color(emissive), emissiveMap, emissiveIntensity: 0 });
  m.userData.k = k; m.userData.night = 'lit'; return m;
}

// ── 贴图 ──
export function winTex(base: string, win: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d')!; g.fillStyle = base; g.fillRect(0, 0, 64, 64);
  g.fillStyle = win; for (let y = 7; y < 64; y += 13) for (let x = 7; x < 64; x += 13) g.fillRect(x, y, 7, 8);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** 夜里亮灯的窗（黑底，约六成窗亮，暖黄/冷白混杂），格子和 winTex 对齐 */
export function litTex(seed = 7): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64);
  let s = seed; const rnd = () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const cols = ['#ffd27a', '#ffe9b0', '#ffc35a', '#dfefff'];
  for (let y = 7; y < 64; y += 13) for (let x = 7; x < 64; x += 13) { if (rnd() < 0.42) continue; g.fillStyle = cols[(rnd() * cols.length) | 0]; g.fillRect(x, y, 7, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function textTex(color: string, text: string, fg = '#fff', w = 256, h = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!; g.fillStyle = color; g.fillRect(0, 0, w, h);
  /* 字号：最宽的一行占满九成宽。量真的字宽（按 100px 量，折成几个字高）：英文字母比汉字窄，按字数算字会小一半 */
  const lines = text.split('\n'); g.font = 'bold 100px "PingFang SC","Microsoft YaHei",sans-serif';
  const ems = Math.max(0.01, ...lines.map((l) => g.measureText(l).width / 100)), size = Math.min(h / (lines.length + 0.6), (w / ems) * 0.9);
  g.fillStyle = fg; g.font = `bold ${size}px "PingFang SC","Microsoft YaHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, i) => g.fillText(t, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.12));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** 一对贴图克隆（底图 + 亮灯图），同样的重复次数 */
export function winPair(base: THREE.Texture, lit: THREE.Texture, rx: number, ry: number): [THREE.Texture, THREE.Texture] {
  const a = base.clone(), b = lit.clone();
  a.repeat.set(rx, ry); b.repeat.set(rx, ry); a.needsUpdate = true; b.needsUpdate = true;
  return [a, b];
}
