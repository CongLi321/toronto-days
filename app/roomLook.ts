'use client';
// How a room LOOKS (2026-11-28): the shared visual layer under every interior (Interior.tsx draws it; the furniture comes from venueRooms.ts / app/rooms/*).
//
// ── Hooks for room authors ──────────────────────────────────────────────────────────────────────────────────────────────
// Nothing here is required: every room already gets a look picked from its kind (LOOK_BY_KIND). To change one room, either
//   1. add an entry to ROOM_LOOKS keyed 'kind' or 'kind:v' (e.g. 'eatery:momo'), or
//   2. put `look: { ... }` on the RoomPlan itself (the optional RoomPlan.look field in roomKit.ts) when you build the plan.
// The plan's own `look` wins over ROOM_LOOKS['kind:v'], which wins over ROOM_LOOKS['kind'], which wins over LOOK_BY_KIND.
// A RoomLook may set any of:
//   lighting  - 'warm' | 'cool' | 'bright' | 'dim' | 'neon': the key light, the fill and the background tint (LIGHTING below).
//   floor     - floor texture: 'wood' | 'planks' | 'tile' | 'terrazzo' | 'carpet' | 'concrete' | 'pavers' | 'plain'.
//   wall      - wall texture: 'plaster' | 'brick' | 'concrete' | 'panel' | 'tile' | 'plain'.
//               Textures are near-white greyscale and multiplied by the plan's own `floor` / `wall` colours, so palettes still apply.
//   lights    - extra point lights: [{ p: [x, y, z], c: '#ffd9a0', i: 4, r: 7 }] (position in room metres, colour, intensity, reach).
//               Without them up to two lamps are found automatically: glowing parts on 'ceil' items (lampsOf).
//   casters   - which furniture casts real shadows: item names (or name fragments) e.g. ['sofa', 'counter']. Default: every 'std' item.
//               People always cast. Walls never cast (they would darken the whole room).
// Lite mode (lite.ts) ignores shadows and the extra point lights.
// ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
import * as THREE from 'three';
import type { Item, Part, RoomPlan } from './roomKit';
import type { RoomKind } from './venues';

export type Lighting = 'warm' | 'cool' | 'bright' | 'dim' | 'neon';
export type FloorTex = 'resortCarpet' | 'wood' | 'planks' | 'tile' | 'terrazzo' | 'carpet' | 'concrete' | 'pavers' | 'plain';
export type WallTex = 'plaster' | 'brick' | 'concrete' | 'panel' | 'tile' | 'plain';
export interface RoomLamp { p: [number, number, number]; c?: string; i?: number; r?: number }
export interface RoomLook { lighting?: Lighting; floor?: FloorTex; wall?: WallTex; lights?: RoomLamp[]; casters?: string[] }

/** The look every kind of room gets unless something more specific is set */
export const LOOK_BY_KIND: Record<RoomKind, Required<Pick<RoomLook, 'lighting' | 'floor' | 'wall'>>> = {
  home: { lighting: 'warm', floor: 'wood', wall: 'plaster' }, lobby: { lighting: 'cool', floor: 'terrazzo', wall: 'panel' },
  office: { lighting: 'cool', floor: 'carpet', wall: 'plaster' }, gym: { lighting: 'bright', floor: 'concrete', wall: 'concrete' },
  netbar: { lighting: 'neon', floor: 'tile', wall: 'plaster' }, bank: { lighting: 'cool', floor: 'terrazzo', wall: 'panel' },
  clinic: { lighting: 'cool', floor: 'tile', wall: 'plaster' }, mall: { lighting: 'bright', floor: 'terrazzo', wall: 'panel' },
  hotel: { lighting: 'warm', floor: 'carpet', wall: 'panel' }, court: { lighting: 'bright', floor: 'planks', wall: 'concrete' },
  eatery: { lighting: 'warm', floor: 'tile', wall: 'brick' }, cafe: { lighting: 'warm', floor: 'wood', wall: 'brick' },
  shop: { lighting: 'bright', floor: 'tile', wall: 'plaster' }, market: { lighting: 'bright', floor: 'concrete', wall: 'brick' },
  library: { lighting: 'warm', floor: 'wood', wall: 'panel' }, class: { lighting: 'cool', floor: 'tile', wall: 'plaster' },
  factory: { lighting: 'bright', floor: 'concrete', wall: 'concrete' }, salon: { lighting: 'warm', floor: 'tile', wall: 'plaster' },
  ktv: { lighting: 'neon', floor: 'carpet', wall: 'panel' }, bar: { lighting: 'dim', floor: 'planks', wall: 'brick' },
  mahjong: { lighting: 'warm', floor: 'tile', wall: 'panel' }, depot: { lighting: 'bright', floor: 'concrete', wall: 'concrete' },
  hall: { lighting: 'warm', floor: 'terrazzo', wall: 'panel' }, studio: { lighting: 'warm', floor: 'planks', wall: 'brick' },
  workshop: { lighting: 'bright', floor: 'concrete', wall: 'brick' }, showroom: { lighting: 'bright', floor: 'terrazzo', wall: 'plaster' },
  pet: { lighting: 'bright', floor: 'tile', wall: 'plaster' }, inn: { lighting: 'warm', floor: 'wood', wall: 'plaster' },
  dorm: { lighting: 'warm', floor: 'tile', wall: 'plaster' }, temple: { lighting: 'warm', floor: 'pavers', wall: 'plaster' },
  museum: { lighting: 'warm', floor: 'terrazzo', wall: 'plaster' }, control: { lighting: 'cool', floor: 'tile', wall: 'panel' },
  bath: { lighting: 'cool', floor: 'tile', wall: 'tile' }, garage: { lighting: 'bright', floor: 'concrete', wall: 'concrete' },
  cinema: { lighting: 'dim', floor: 'carpet', wall: 'panel' }, arena: { lighting: 'bright', floor: 'planks', wall: 'concrete' },
  metro: { lighting: 'cool', floor: 'terrazzo', wall: 'tile' }, nightmkt: { lighting: 'warm', floor: 'pavers', wall: 'brick' },
  pier: { lighting: 'bright', floor: 'planks', wall: 'brick' },
};
/** Per-room overrides, keyed 'kind' or 'kind:v' (see the header). Room authors add lines here */
export const ROOM_LOOKS: Record<string, RoomLook> = {
  'arena:cedarfarm': {lighting:'bright', floor:'plain'},
  'arena:nathan': {lighting:'bright',floor:'pavers'},
  'arena:celebration': {lighting:'bright',floor:'pavers'},
  'arena:velodrome': {lighting:'bright',floor:'concrete',wall:'panel'},
  'museum:motor': {lighting:'warm',floor:'planks',wall:'brick'},
  'lobby:casino': { lighting:'warm', floor:'resortCarpet', wall:'panel' },
  'pier:niagara': {lighting:'bright', floor:'pavers'},
  'pier:pinelake': {lighting:'bright', floor:'plain'},
  'pier:beach': {lighting:'bright', floor:'plain'},
  'arena:ballpark': {lighting:'bright', floor:'plain'},
  'hall:airport': { lighting: 'bright' },
  'hall:gate': { lighting: 'bright' },
};

/** The light rig of each lighting preset. key: the shadow-casting light from above the front; hemi: sky / ground fill; amb: scale on the plan's own ambient; bg: the colour behind the room (top, bottom) */
export interface LightRig { key: string; keyI: number; sky: string; ground: string; hemiI: number; amb: number; bg: [string, string] }
export const LIGHTING: Record<Lighting, LightRig> = {
  warm: { key: '#ffe2b8', keyI: 1.5, sky: '#fff1dc', ground: '#8a6a52', hemiI: 0.75, amb: 0.42, bg: ['#f7e7d2', '#e9cfae'] },
  cool: { key: '#f2f7ff', keyI: 1.45, sky: '#eef6ff', ground: '#7d8794', hemiI: 0.8, amb: 0.45, bg: ['#e8f0f7', '#cfdbe6'] },
  bright: { key: '#fffaf0', keyI: 1.7, sky: '#ffffff', ground: '#8f8c86', hemiI: 0.85, amb: 0.48, bg: ['#eef3f7', '#d8e2ea'] },
  dim: { key: '#ffcf9a', keyI: 1.15, sky: '#ffe0bd', ground: '#4a3328', hemiI: 0.55, amb: 0.36, bg: ['#c5dced', '#e3d7c8'] },
  neon: { key: '#e4dcff', keyI: 1.2, sky: '#d8d4ff', ground: '#3d3150', hemiI: 0.6, amb: 0.4, bg: ['#bed7ed', '#ddd7e7'] },
};

/** The look this room really gets (see the header for the order) */
export function lookOf(plan: Pick<RoomPlan, 'kind' | 'v'> & { look?: RoomLook }): Required<Pick<RoomLook, 'lighting' | 'floor' | 'wall'>> & RoomLook {
  return { ...LOOK_BY_KIND[plan.kind], ...ROOM_LOOKS[plan.kind], ...(plan.v ? ROOM_LOOKS[`${plan.kind}:${plan.v}`] : undefined), ...plan.look };
}
/** Does this piece of furniture cast a real shadow? (`casters` from the look, else every standing item) */
export function castsShadow(it: Item, casters?: string[]): boolean {
  if (casters) return casters.some((c) => it.n.includes(c));
  return it.layer === 'std';
}
/**
 * The lamps a room already has: glowing parts of items hung up high ('ceil' layer, or anything above 2.2 m that glows).
 * At most `max`, picked far apart (the first is the one nearest the middle, then the farthest from those already picked).
 */
export function lampsOf(plan: Pick<RoomPlan, 'items' | 'h'>, max = 2): RoomLamp[] {
  const glow: [number, number, number][] = [];
  for (const it of plan.items) for (const p of it.parts as Part[]) if (p.glow && p.c !== '@sky' && (it.layer === 'ceil' || p.p[1] > 2.2) && p.p[1] > 1.6) glow.push([p.p[0], Math.min(p.p[1] - 0.3, plan.h - 0.4), p.p[2]]);
  if (!glow.length || max <= 0) return [];
  const out: [number, number, number][] = [glow.reduce((a, b) => (Math.hypot(b[0], b[2]) < Math.hypot(a[0], a[2]) ? b : a))];
  while (out.length < max) {
    let best: [number, number, number] | null = null, bd = 2.5;
    for (const g of glow) { const d = Math.min(...out.map((o) => Math.hypot(o[0] - g[0], o[2] - g[2]))); if (d > bd) { bd = d; best = g; } }
    if (!best) break; out.push(best);
  }
  return out.map((p) => ({ p }));
}

// ── Procedural textures (drawn once on a canvas, shared; each room uses a clone with its own repeat) ──
/** Metres of floor / wall one texture tile covers */
export const TILE_M: Record<FloorTex | WallTex, number> = { resortCarpet: 4.7, wood: 2, planks: 3, tile: 1.2, terrazzo: 2.5, carpet: 2, concrete: 4, pavers: 2, plain: 4, plaster: 3, brick: 1.6, panel: 2.4 };
const BASE = new Map<string, THREE.CanvasTexture>();
function rand(seed: number) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function draw(kind: FloorTex | WallTex): HTMLCanvasElement {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d')!, r = rand(kind.length * 7919 + 13);
  const grey = (v: number, a = 1) => `rgba(${v},${v},${v},${a})`;
  g.fillStyle = grey(236); g.fillRect(0, 0, N, N);
  const speckle = (n: number, lo: number, hi: number, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = grey(Math.floor(lo + r() * (hi - lo)), 0.55); g.fillRect(r() * N, r() * N, s, s); } };
  if (kind === 'wood' || kind === 'planks') {
    const rows = kind === 'wood' ? 8 : 6, h = N / rows;
    for (let y = 0; y < rows; y++) {
      let x = -r() * N * 0.5;
      while (x < N) { const L = N * (0.45 + r() * 0.5), v = 205 + Math.floor(r() * 40); g.fillStyle = grey(v); g.fillRect(x, y * h, L, h); for (let k = 0; k < 6; k++) { g.fillStyle = grey(v - 14 - Math.floor(r() * 16), 0.35); g.fillRect(x, y * h + r() * h, L, 1); } g.fillStyle = grey(150, 0.8); g.fillRect(x, y * h, 1.5, h); x += L; }
      g.fillStyle = grey(140, 0.9); g.fillRect(0, y * h, N, 1.5);
    }
  } else if (kind === 'tile') {
    const n = 4, s = N / n;
    for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) { g.fillStyle = grey(226 + Math.floor(r() * 22)); g.fillRect(i * s, k * s, s, s); }
    g.fillStyle = grey(165); for (let i = 0; i <= n; i++) { g.fillRect(i * s - 1.5, 0, 3, N); g.fillRect(0, i * s - 1.5, N, 3); }
  } else if (kind === 'terrazzo') {
    g.fillStyle = grey(232); g.fillRect(0, 0, N, N);
    for (let i = 0; i < 900; i++) { g.fillStyle = grey(Math.floor(150 + r() * 100), 0.8); const s = 1 + r() * 3.5; g.beginPath(); g.ellipse(r() * N, r() * N, s, s * (0.5 + r() * 0.5), r() * 3, 0, 7); g.fill(); }
    g.fillStyle = grey(190, 0.8); g.fillRect(0, 0, N, 2); g.fillRect(0, 0, 2, N);
  } else if (kind === 'resortCarpet') {
    g.fillStyle = '#655466'; g.fillRect(0,0,N,N);
    const colours = ['#bb7166','#ba985e','#497b91','#b98b99','#665580','#c4b79a'];
    // Overlapping woven darts repeat seamlessly across the gaming floor.
    for (let i=0;i<220;i++) {
      const x=r()*N, y=r()*N, len=9+r()*28, width=2+r()*5;
      g.fillStyle=colours[i%colours.length];
      for (const dx of [-N,0,N]) for (const dy of [-N,0,N]) {
        g.beginPath(); g.moveTo(x+dx,y+dy); g.lineTo(x+dx+len*.55,y+dy-len);
        g.lineTo(x+dx+width,y+dy+4); g.fill();
      }
    }
  } else if (kind === 'carpet') {
    speckle(9000, 200, 245, 1.5);
    g.strokeStyle = grey(205, 0.5); g.lineWidth = 2; for (let i = 0; i < N; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, N); g.stroke(); }
  } else if (kind === 'concrete' || kind === 'plaster') {
    for (let i = 0; i < 40; i++) { g.fillStyle = grey(Math.floor(214 + r() * 30), 0.25); g.beginPath(); g.arc(r() * N, r() * N, 10 + r() * 40, 0, 7); g.fill(); }
    speckle(kind === 'concrete' ? 2500 : 900, 190, 250);
    if (kind === 'concrete') { g.fillStyle = grey(175, 0.8); g.fillRect(0, 0, N, 1.5); g.fillRect(0, 0, 1.5, N); }
  } else if (kind === 'pavers') {
    const n = 4, s = N / n;
    for (let y = 0; y < n * 2; y++) for (let x = -1; x < n; x++) { const ox = (y % 2) * s * 0.5; g.fillStyle = grey(212 + Math.floor(r() * 34)); g.fillRect(x * s + ox + 1.5, y * (s / 2) + 1.5, s - 3, s / 2 - 3); }
  } else if (kind === 'brick') {
    g.fillStyle = grey(200); g.fillRect(0, 0, N, N);
    const rows = 10, h = N / rows, w = N / 4;
    for (let y = 0; y < rows; y++) for (let x = -1; x < 5; x++) { const ox = (y % 2) * w * 0.5; g.fillStyle = grey(212 + Math.floor(r() * 40)); g.fillRect(x * w + ox + 2, y * h + 2, w - 4, h - 4); }
  } else if (kind === 'panel') {
    g.fillStyle = grey(240); g.fillRect(0, 0, N, N);
    g.fillStyle = grey(200); g.fillRect(0, N * 0.62, N, 3); for (let x = 0; x < N; x += N / 4) g.fillRect(x, N * 0.62, 3, N * 0.38);
    g.fillStyle = grey(226); g.fillRect(0, N * 0.625, N, N * 0.375); speckle(500, 215, 245);
  } else { speckle(300, 225, 245); }
  return c;
}
/** A texture for this surface, repeated to cover `w` x `h` metres. Null on the server (no canvas) */
export function surfaceTex(kind: FloorTex | WallTex, w: number, h: number): THREE.Texture | null {
  if (typeof document === 'undefined' || kind === 'plain') return null;
  let base = BASE.get(kind);
  if (!base) { base = new THREE.CanvasTexture(draw(kind)); base.colorSpace = THREE.SRGBColorSpace; base.wrapS = base.wrapT = THREE.RepeatWrapping; base.anisotropy = 4; base.userData.keep = true; BASE.set(kind, base); }
  const t = base.clone(); t.repeat.set(Math.max(1, w / TILE_M[kind]), Math.max(1, h / TILE_M[kind])); t.needsUpdate = true; return t;
}
let SHADE: THREE.CanvasTexture | null = null;
/** A vertical dark-to-clear strip (for the soft dark band at the foot of every wall). Shared, never disposed */
export function shadeTex(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (!SHADE) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 64; const g = c.getContext('2d')!, gr = g.createLinearGradient(0, 64, 0, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.42)'); gr.addColorStop(0.35, 'rgba(0,0,0,0.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 4, 64);
    SHADE = new THREE.CanvasTexture(c); SHADE.userData.keep = true;
  }
  return SHADE;
}
let BLOB: THREE.CanvasTexture | null = null;
/** A soft round shadow (radial gradient) for under people: the contact shadow. Shared, never disposed */
export function blobTex(): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  if (!BLOB) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    BLOB = new THREE.CanvasTexture(c); BLOB.userData.keep = true;
  }
  return BLOB;
}
/** A top-to-bottom gradient for scene.background (two colours). Reuses one canvas texture per key */
const BG = new Map<string, THREE.CanvasTexture>();
export function gradientTex(top: string, bottom: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const key = top + bottom; let t = BG.get(key);
  if (!t) {
    const c = document.createElement('canvas'); c.width = 2; c.height = 128; const g = c.getContext('2d')!, gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 2, 128);
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.keep = true; BG.set(key, t);
  }
  return t;
}
