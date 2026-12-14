// Shop-card thumbnails: draws a catalog piece's block parts (furnCatalog.ts) onto a small 2D canvas
// as a shaded 3/4 view, with no WebGL context. Same parts as the 3D prop, so the card matches the room.
import type { Part } from './furnCatalog';

type V = [number, number, number];
interface Poly { pts: V[]; n: V }
const SEG = 12;
function ring(y: number, r: number): V[] { return Array.from({ length: SEG }, (_, i) => { const a = (i / SEG) * Math.PI * 2; return [Math.cos(a) * r, y, Math.sin(a) * r] as V; }); }
const UNIT: Record<'box' | 'cyl' | 'cone' | 'sph', Poly[]> = {
  box: [
    { n: [1, 0, 0], pts: [[0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5], [0.5, -0.5, 0.5]] }, { n: [-1, 0, 0], pts: [[-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5], [-0.5, -0.5, -0.5]] },
    { n: [0, 1, 0], pts: [[-0.5, 0.5, -0.5], [-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5]] }, { n: [0, -1, 0], pts: [[-0.5, -0.5, 0.5], [-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5]] },
    { n: [0, 0, 1], pts: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] }, { n: [0, 0, -1], pts: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] },
  ],
  cyl: (() => { const t = ring(0.5, 0.5), b = ring(-0.5, 0.5); const out: Poly[] = [{ n: [0, 1, 0], pts: t }, { n: [0, -1, 0], pts: [...b].reverse() }]; for (let i = 0; i < SEG; i++) { const j = (i + 1) % SEG, a = ((i + 0.5) / SEG) * Math.PI * 2; out.push({ n: [Math.cos(a), 0, Math.sin(a)], pts: [b[i], t[i], t[j], b[j]] }); } return out; })(),
  cone: (() => { const b = ring(-0.5, 0.5); const out: Poly[] = [{ n: [0, -1, 0], pts: [...b].reverse() }]; for (let i = 0; i < SEG; i++) { const j = (i + 1) % SEG, a = ((i + 0.5) / SEG) * Math.PI * 2; out.push({ n: [Math.cos(a) * 0.9, 0.45, Math.sin(a) * 0.9], pts: [b[i], [0, 0.5, 0], b[j]] }); } return out; })(),
  sph: (() => { const out: Poly[] = [], R = 6, S2 = 10; const p = (i: number, j: number): V => { const th = (i / R) * Math.PI, ph = (j / S2) * Math.PI * 2; return [Math.sin(th) * Math.cos(ph) * 0.5, Math.cos(th) * 0.5, Math.sin(th) * Math.sin(ph) * 0.5]; };
    for (let i = 0; i < R; i++) for (let j = 0; j < S2; j++) { const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)]; const c = q.reduce((a, v) => [a[0] + v[0], a[1] + v[1], a[2] + v[2]] as V, [0, 0, 0] as V); out.push({ n: c, pts: q }); } return out; })(),
};
const shapeOf = (k: Part[0]) => (k === 'c' ? UNIT.cyl : k === 'k' ? UNIT.cone : k === 's' || k === 'o' ? UNIT.sph : UNIT.box);

/** Euler XYZ (three.js default order) rotation of v */
function rot(v: V, rx: number, ry: number, rz: number): V {
  let [x, y, z] = v; let c = Math.cos(rz), s = Math.sin(rz); [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry); s = Math.sin(ry); [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rx); s = Math.sin(rx); [y, z] = [y * c - z * s, y * s + z * c];
  return [x, y, z];
}
const norm = (v: V): V => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// camera like the home view: from the south-east, a little above
const YAW = 0.62, PITCH = 0.5;
const DIR: V = [Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH)];
const RIGHT: V = [Math.cos(YAW), 0, -Math.sin(YAW)];
const UP: V = [-Math.sin(YAW) * Math.sin(PITCH), Math.cos(PITCH), -Math.cos(YAW) * Math.sin(PITCH)];
const LIGHT = norm([0.5, 1, 0.7]);
function shade(hex: string, k: number): string {
  const h = hex.length === 4 ? hex.slice(1).split('').map((c) => c + c).join('') : hex.slice(1), n = parseInt(h, 16); const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

/** Flat list of projected polygons for a piece: [screen points, depth, fill, alpha] */
export function projectParts(parts: Part[]): { pts: [number, number][]; depth: number; fill: string; alpha: number }[] {
  const out: { pts: [number, number][]; depth: number; fill: string; alpha: number }[] = [];
  for (const p of parts) {
    const [k, x, y, z, sx, sy, sz, col] = p, rx = p[8] || 0, ry = p[9] || 0, rz = p[10] || 0;
    for (const poly of shapeOf(k)) {
      const n = norm(rot([poly.n[0] / (sx || 1e-3), poly.n[1] / (sy || 1e-3), poly.n[2] / (sz || 1e-3)], rx, ry, rz));
      if (dot(n, DIR) <= 0 && k !== 'g') continue;
      const w = poly.pts.map((v) => { const r = rot([v[0] * sx, v[1] * sy, v[2] * sz], rx, ry, rz); return [r[0] + x, r[1] + y, r[2] + z] as V; });
      const c = w.reduce((a, v) => [a[0] + v[0] / w.length, a[1] + v[1] / w.length, a[2] + v[2] / w.length] as V, [0, 0, 0] as V);
      const lit = k === 'e' || k === 'o' ? 1 : 0.62 + 0.45 * Math.max(0, dot(n, LIGHT));
      out.push({ pts: w.map((v) => [dot(v, RIGHT), -dot(v, UP)]), depth: dot(c, DIR), fill: shade(col, lit), alpha: k === 'g' ? 0.35 : 1 });
    }
  }
  return out.sort((a, b) => a.depth - b.depth);
}

/** Draw the piece centred and scaled to fit a canvas */
export function drawThumb(cv: HTMLCanvasElement, parts: Part[]) {
  const g = cv.getContext('2d'); if (!g) return;
  const W = cv.width, Hh = cv.height; g.clearRect(0, 0, W, Hh);
  const polys = projectParts(parts); if (!polys.length) return;
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of polys) for (const [x, y] of p.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const s = Math.min((W * 0.86) / (x1 - x0 || 1), (Hh * 0.86) / (y1 - y0 || 1)), ox = W / 2 - ((x0 + x1) / 2) * s, oy = Hh / 2 - ((y0 + y1) / 2) * s;
  g.lineJoin = 'round';
  for (const p of polys) {
    g.globalAlpha = p.alpha; g.fillStyle = p.fill; g.strokeStyle = p.fill; g.lineWidth = 0.6; g.beginPath();
    p.pts.forEach(([x, y], i) => (i ? g.lineTo(x * s + ox, y * s + oy) : g.moveTo(x * s + ox, y * s + oy))); g.closePath(); g.fill(); g.stroke();
  }
  g.globalAlpha = 1;
}
