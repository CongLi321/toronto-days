'use client';
// Highway 401 and Highway 407 on the city map, drawn on top of the roads CityMap.tsx lays (data and arithmetic: highways.ts).
// Scenery and labels only — nothing here can be tapped. Draw calls: one merged mesh for all the asphalt, barriers, decks, ramps, gantry frames and lamp masts,
// one for the green sign faces (one atlas texture), one for the route shields (instanced billboards, one atlas), one for the cars, one for the trucks,
// and at night one for the lamp heads.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { Pt } from './geo';
import { ARC_W, ASPHALT_Y, CAR, DECKS, DECK_SLOPE, DECK_Y, EDGE_401, EDGE_407, GANTRIES, H401, H401_EAST, H407, HWY_LANES, LANES_401, LANES_407, LANES_EAST, SHIELDS, TRUCK, X401, X407,
  lampMasts, laneCount, rampArcs, slips, vehicleAt, type Gantry, type ShieldKind } from './highways';
import { isLite } from './lite';
import { glowMat } from './night';
import { MAP_K } from './spread';

const K = MAP_K;
/* Colours: the asphalt is darker than any arterial (C_ROAD is #7c7985), the concrete brighter than their edges */
const ASPHALT = '#34363e', ASPHALT_407 = '#41434c', CONCRETE = '#f1eee4', BARRIER = '#fbf9f2', PAINT = '#f7f5ee', GRASS = '#7fbf62', DECK_ROAD = '#7c7985', DECK_ART = '#8a8793', DARK = '#2a2c34', STEEL = '#8d949b', RAMP = '#5a5c66';
/** The asphalt of the 401 east of the Rouge lies on a ribbon whose top is at 1.19 */
const EAST_Y = 1.28;
/** How high the lamp heads are, the centre of a green sign and its size (final units) */
const MAST_Y = 13, SIGN_Y = 17.5, SIGN_W = 50, SIGN_H = 13.5, SIGN_TILT = 0.42;
/** The green signs that are drawn: all of them, or only the core ones in lite mode */
const signs = (lite: boolean): Gantry[] => (lite ? GANTRIES.filter((g) => g.core) : GANTRIES);

/** Gathers flat pieces and boxes into one geometry with a colour per vertex. Everything is given in map coordinates (x, z before the spread; y as it is) */
class Mesher {
  pos: number[] = []; nor: number[] = []; col: number[] = []; private c = new THREE.Color();
  /** a four-cornered face; the corners go round it. Normals point up for anything that is not vertical */
  quad(a: number[], b: number[], c: number[], d: number[], color: string) {
    const ux = (b[0] - a[0]) * K, uy = b[1] - a[1], uz = (b[2] - a[2]) * K, vx = (d[0] - a[0]) * K, vy = d[1] - a[1], vz = (d[2] - a[2]) * K;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const flip = ny < -1e-6, pts = flip ? [a, d, c, a, c, b] : [a, b, c, a, c, d]; if (flip) { nx = -nx; ny = -ny; nz = -nz; }
    this.c.set(color);
    for (const p of pts) { this.pos.push(p[0] * K, p[1], p[2] * K); this.nor.push(nx, ny, nz); this.col.push(this.c.r, this.c.g, this.c.b); }
  }
  /** a flat rectangle at height y */
  rect(x0: number, x1: number, z0: number, z1: number, y: number, color: string) { this.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], color); }
  /** an upright box (no bottom) */
  box(x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, color: string, side = color) {
    this.rect(x0, x1, z0, z1, y1, color);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], side); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], side);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], side); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], side);
  }
  /** the two edges of a strip w wide whose centre runs `lat` to the right of a path */
  private edges(path: Pt[], lat: number, w: number): [Pt, Pt][] {
    return path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L;
      return [[p[0] + nx * (lat - w / 2), p[1] + nz * (lat - w / 2)], [p[0] + nx * (lat + w / 2), p[1] + nz * (lat + w / 2)]] as [Pt, Pt]; });
  }
  /** a flat strip along a path */
  strip(path: Pt[], lat: number, w: number, y: number, color: string) { const e = this.edges(path, lat, w); for (let i = 1; i < e.length; i++) this.quad([e[i - 1][0][0], y, e[i - 1][0][1]], [e[i - 1][1][0], y, e[i - 1][1][1]], [e[i][1][0], y, e[i][1][1]], [e[i][0][0], y, e[i][0][1]], color); }
  /** a low wall along a path: a top and two sides */
  wall(path: Pt[], lat: number, w: number, y0: number, y1: number, color: string) {
    const e = this.edges(path, lat, w); this.strip(path, lat, w, y1, color);
    for (let i = 1; i < e.length; i++) for (const s of [0, 1]) this.quad([e[i - 1][s][0], y0, e[i - 1][s][1]], [e[i][s][0], y0, e[i][s][1]], [e[i][s][0], y1, e[i][s][1]], [e[i - 1][s][0], y1, e[i - 1][s][1]], color);
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere(); return g;
  }
}

/** Everything that does not move: asphalt, barriers, lane marks, shoulders, decks, ramps, gantry frames, lamp masts */
function buildRoads(lite: boolean): THREE.BufferGeometry {
  const m = new Mesher(), Y = ASPHALT_Y;
  // ── the 401: express and collector, four bands of dark asphalt between concrete barriers ──
  { const { x0, x1, z } = H401;
    m.rect(x0, x1, z - H401.half, z + H401.half, Y, ASPHALT);
    for (const s of [-1, 1]) m.rect(x0, x1, z + s * H401.half, z + s * EDGE_401, Y, CONCRETE);
    m.box(x0, x1, z - X401.median, z + X401.median, Y, Y + 1.15, BARRIER);
    for (const s of [-1, 1]) { const d = X401.divider, e = X401.edge;
      m.box(x0, x1, z + s * d[0], z + s * d[1], Y, Y + 0.95, BARRIER); m.box(x0, x1, z + s * e[0], z + s * e[1], Y, Y + 0.95, BARRIER);
      /* the line between the two lanes of each band: dashes (one long line in lite mode) */
      for (const mid of [(LANES_401[0] + LANES_401[1]) / 2, (LANES_401[2] + LANES_401[3]) / 2]) {
        if (lite) m.rect(x0, x1, z + s * mid - 0.11, z + s * mid + 0.11, Y + 0.07, PAINT);
        else for (let x = x0 + 4; x < x1 - 4; x += 9) m.rect(x, x + 3.4, z + s * mid - 0.14, z + s * mid + 0.14, Y + 0.07, PAINT);
      } }
  }
  // ── the 407 ETR: two clean carriageways, a grass median between concrete curbs, wide pale shoulders (drawn wider than the road underneath, so it gets a skirt down to the ground) ──
  { const { x0, x1, z } = H407, r = X407.road, e = X407.edge;
    for (const s of [-1, 1]) {
      m.rect(x0, x1, z + s * r[0], z + s * r[1], Y, ASPHALT_407); m.rect(x0, x1, z + s * e[0], z + s * e[1], Y, CONCRETE);
      m.box(x0, x1, z + s * (X407.median - 0.3), z + s * X407.median, Y, Y + 0.5, BARRIER);
      m.quad([x0, 0, z + s * e[1]], [x1, 0, z + s * e[1]], [x1, Y, z + s * e[1]], [x0, Y, z + s * e[1]], CONCRETE);
      const mid = (LANES_407[0] + LANES_407[1]) / 2;
      if (lite) m.rect(x0, x1, z + s * mid - 0.11, z + s * mid + 0.11, Y + 0.07, PAINT); else for (let x = x0 + 4; x < x1 - 4; x += 10) m.rect(x, x + 3.6, z + s * mid - 0.13, z + s * mid + 0.13, Y + 0.07, PAINT);
      m.rect(x0, x1, z + s * (r[1] - 0.35), z + s * (r[1] - 0.1), Y + 0.07, PAINT);
    }
    m.rect(x0, x1, z - (X407.median - 0.3), z + (X407.median - 0.3), Y + 0.3, GRASS);
    for (const x of [x0, x1]) m.quad([x, 0, z - e[1]], [x, 0, z + e[1]], [x, Y, z + e[1]], [x, Y, z - e[1]], CONCRETE);
  }
  // ── the 401 east of the Rouge: two carriageways and a concrete median along the curve ──
  if (H401_EAST.length > 1) {
    m.strip(H401_EAST, 0, 10, EAST_Y, ASPHALT); m.wall(H401_EAST, 0, 0.7, EAST_Y, EAST_Y + 1.05, BARRIER);
    for (const s of [-1, 1]) { m.strip(H401_EAST, s * 5.65, 1.3, EAST_Y, CONCRETE); m.strip(H401_EAST, s * (LANES_EAST[0] + LANES_EAST[1]) / 2, 0.24, EAST_Y + 0.07, PAINT); }
  }
  // ── overpasses: the crossing road on a low deck, a slope down at each end, parapets; the sides are dark (the opening the highway runs through) ──
  for (const d of DECKS) {
    const dx = d.b[0] - d.a[0], dz = d.b[1] - d.a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, nx = -uz, nz = ux, h = d.half + 0.7, top = d.kind === 'art' ? DECK_ART : DECK_ROAD;
    const at = (t: number, side: number): [number, number] => [d.a[0] + ux * t + nx * side, d.a[1] + uz * t + nz * side];
    const P = (t: number, side: number, y: number) => { const [x, z] = at(t, side); return [x, y, z]; };
    m.quad(P(0, -h, DECK_Y), P(0, h, DECK_Y), P(L, h, DECK_Y), P(L, -h, DECK_Y), top);
    for (const s of [-1, 1]) {
      m.quad(P(0, s * h, 0.2), P(L, s * h, 0.2), P(L, s * h, DECK_Y), P(0, s * h, DECK_Y), DARK);
      /* parapet */
      m.quad(P(0, s * (h - 0.5), DECK_Y + 1.1), P(L, s * (h - 0.5), DECK_Y + 1.1), P(L, s * h, DECK_Y + 1.1), P(0, s * h, DECK_Y + 1.1), CONCRETE);
      m.quad(P(0, s * h, DECK_Y), P(L, s * h, DECK_Y), P(L, s * h, DECK_Y + 1.1), P(0, s * h, DECK_Y + 1.1), CONCRETE); m.quad(P(0, s * (h - 0.5), DECK_Y), P(L, s * (h - 0.5), DECK_Y), P(L, s * (h - 0.5), DECK_Y + 1.1), P(0, s * (h - 0.5), DECK_Y + 1.1), CONCRETE);
      /* the embankment under each slope: a triangle of concrete on each side */
      for (const [t0, t1] of [[0, -DECK_SLOPE], [L, L + DECK_SLOPE]]) m.quad(P(t0, s * h, 0.2), P(t1, s * h, 0.2), P(t1, s * h, 1), P(t0, s * h, DECK_Y), CONCRETE);
    }
    for (const [t0, t1] of [[0, -DECK_SLOPE], [L, L + DECK_SLOPE]]) m.quad(P(t0, -h, DECK_Y), P(t0, h, DECK_Y), P(t1, h, 1.02), P(t1, -h, 1.02), top);
    /* the yellow centre line of a main road, the pale median and shoulders of an expressway */
    if (d.kind === 'road') m.quad(P(-DECK_SLOPE * 0.2, -0.3, DECK_Y + 0.06), P(-DECK_SLOPE * 0.2, 0.3, DECK_Y + 0.06), P(L + DECK_SLOPE * 0.2, 0.3, DECK_Y + 0.06), P(L + DECK_SLOPE * 0.2, -0.3, DECK_Y + 0.06), '#ffd23f');
    if (d.kind === 'hwy') m.quad(P(0, -0.4, DECK_Y + 0.06), P(0, 0.4, DECK_Y + 0.06), P(L, 0.4, DECK_Y + 0.06), P(L, -0.4, DECK_Y + 0.06), PAINT);
  }
  // ── ramps: the slip ramps of each diamond (rising along the highway's edge to the deck), and the loops and turns that found room ──
  for (const r of slips()) {
    const z0 = r.z - r.w / 2, z1 = r.z + r.w / 2;
    m.quad([r.x0, DECK_Y, z0], [r.x0, DECK_Y, z1], [r.x1, Y + 0.05, z1], [r.x1, Y + 0.05, z0], RAMP);
    for (const z of [z0, z1]) m.quad([r.x0, 0.2, z], [r.x1, 0.2, z], [r.x1, Y + 0.05, z], [r.x0, DECK_Y, z], CONCRETE);
    for (const [za, zb] of [[z0, z0 + 0.3], [z1 - 0.3, z1]]) m.quad([r.x0, DECK_Y + 0.05, za], [r.x0, DECK_Y + 0.05, zb], [r.x1, Y + 0.1, zb], [r.x1, Y + 0.1, za], PAINT);
  }
  for (const a of rampArcs()) {
    const n = a.loop ? 30 : 12, pts: Pt[] = []; for (let i = 0; i <= n; i++) { const t = a.a0 + ((a.a1 - a.a0) * i) / n; pts.push([a.cx + Math.cos(t) * a.r, a.cz + Math.sin(t) * a.r]); }
    m.strip(pts, 0, ARC_W + 0.8, 1.0, CONCRETE); m.strip(pts, 0, ARC_W, 1.07, RAMP);
  }
  // ── the frames of the green signs, and the lamp masts ──
  for (const g of signs(lite)) {
    const z = g.over === '401' ? H401.z : H407.z, e = (g.over === '401' ? EDGE_401 : EDGE_407) + 0.5;
    for (const s of [-1, 1]) m.box(g.x - 0.35, g.x + 0.35, z + s * e - 0.35, z + s * e + 0.35, 0.2, SIGN_Y - SIGN_H / 2, STEEL);
    m.box(g.x - 0.4, g.x + 0.4, z - e, z + e, SIGN_Y - SIGN_H / 2 - 0.9, SIGN_Y - SIGN_H / 2, STEEL);
  }
  for (const [x, z] of lampMasts(lite)) { const zc = Math.abs(z - H401.z) < 40 ? H401.z : H407.z, s = Math.sign(zc - z);
    m.box(x - 0.2, x + 0.2, z - 0.2, z + 0.2, Y, MAST_Y, STEEL); m.box(x - 0.2, x + 0.2, Math.min(z, z + s * 2.2), Math.max(z, z + s * 2.2), MAST_Y - 0.35, MAST_Y, STEEL); }
  return m.geometry();
}
const FONT = '"Plus Jakarta Sans","Segoe UI","Helvetica Neue",Arial,sans-serif';
/** The faces of the green signs: one texture (512 × 170 cells, two columns), one mesh. Each board stands on its frame over the middle of the highway, along the road and leaning back, so it reads from the map's fixed camera in the south */
function buildSigns(lite: boolean): { geo: THREE.BufferGeometry; tex: THREE.CanvasTexture } {
  const list = signs(lite), CW = 512, CH = 170, c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d')!;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  list.forEach((s, i) => {
    const ox = (i % 2) * CW, oy = Math.floor(i / 2) * CH;
    g.fillStyle = '#0a6a3a'; g.fillRect(ox, oy, CW, CH); g.strokeStyle = '#ffffff'; g.lineWidth = 6; g.beginPath(); g.roundRect(ox + 8, oy + 8, CW - 16, CH - 16, 16); g.stroke();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let size = 76; g.font = `800 ${size}px ${FONT}`; while (g.measureText(s.top).width > CW - 56 && size > 30) { size -= 4; g.font = `800 ${size}px ${FONT}`; }
    g.fillText(s.top, ox + CW / 2, oy + 66);
    let sub = 40; g.font = `600 ${sub}px ${FONT}`; while (g.measureText(s.sub).width > CW - 56 && sub > 20) { sub -= 2; g.font = `600 ${sub}px ${FONT}`; }
    g.fillText(s.sub, ox + CW / 2, oy + 126);
    /* the board: centre over the highway's centre line, width along the road, leaning back */
    const x = s.x * K, z = (s.over === '401' ? H401.z : H407.z) * K, hw = SIGN_W / 2, uy = (Math.cos(SIGN_TILT) * SIGN_H) / 2, uz = (-Math.sin(SIGN_TILT) * SIGN_H) / 2, n = pos.length / 3;
    pos.push(x - hw, SIGN_Y - uy, z - uz, x + hw, SIGN_Y - uy, z - uz, x + hw, SIGN_Y + uy, z + uz, x - hw, SIGN_Y + uy, z + uz);
    const u0 = ox / 1024, u1 = (ox + CW) / 1024, v1 = 1 - oy / 1024, v0 = 1 - (oy + CH) / 1024; uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeBoundingSphere();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { geo, tex };
}

// ── Route shields ──
const SHIELD_ORDER: ShieldKind[] = ['401', '400', '427', '404', '407', 'DVP', 'QEW', 'GARDINER'], CELL_W = 192, CELL_H = 128;
/** One texture with every kind of shield: the King's Highway crown shield (white, black number, a crown on top), the blue-and-white 407 ETR marker, the blue QEW shield, green text shields for the DVP and the Gardiner */
function shieldAtlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = CELL_W * 4; c.height = CELL_H * 2; const g = c.getContext('2d')!;
  const shield = () => { g.beginPath(); g.moveTo(54, 30); g.lineTo(138, 30); g.lineTo(138, 78); g.quadraticCurveTo(138, 108, 96, 124); g.quadraticCurveTo(54, 108, 54, 78); g.closePath(); };
  const crown = () => { g.beginPath(); g.moveTo(72, 30); g.lineTo(67, 9); g.lineTo(81, 19); g.lineTo(96, 4); g.lineTo(111, 19); g.lineTo(125, 9); g.lineTo(120, 30); g.closePath(); g.fillStyle = '#f2c230'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#15171c'; g.stroke();
    g.fillStyle = '#c62828'; for (const [x, y] of [[81, 24], [96, 22], [111, 24]]) { g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill(); } };
  const soft = (on: boolean) => { g.shadowColor = on ? 'rgba(10,14,24,.4)' : 'transparent'; g.shadowBlur = on ? 5 : 0; g.shadowOffsetY = on ? 2 : 0; };
  const text = (t: string, y: number, px: number, color: string, weight = 800) => { g.font = `${weight} ${px}px ${FONT}`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 96, y); };
  SHIELD_ORDER.forEach((kind, i) => {
    g.save(); g.translate((i % 4) * CELL_W, Math.floor(i / 4) * CELL_H);
    if (kind === '407') {
      soft(true); g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(34, 10, 124, 110, 14); g.fill(); soft(false); g.lineWidth = 6; g.strokeStyle = '#1b4f9c'; g.stroke();
      g.fillStyle = '#1b4f9c'; g.beginPath(); g.roundRect(37, 13, 118, 28, [11, 11, 0, 0]); g.fill(); text('EXPRESS TOLL', 28, 14, '#ffffff', 700); text('407', 68, 46, '#1b4f9c'); text('ETR', 102, 24, '#1b4f9c');
    } else if (kind === 'DVP' || kind === 'GARDINER') {
      const w = kind === 'DVP' ? 124 : 176, x = 96 - w / 2;
      soft(true); g.fillStyle = '#0a6a3a'; g.beginPath(); g.roundRect(x, 28, w, 72, 12); g.fill(); soft(false); g.lineWidth = 4; g.strokeStyle = '#ffffff'; g.beginPath(); g.roundRect(x + 5, 33, w - 10, 62, 8); g.stroke();
      if (kind === 'DVP') text('DVP', 66, 44, '#ffffff'); else { text('GARDINER', 56, 28, '#ffffff'); text('EXPRESSWAY', 81, 14, '#ffffff', 700); }
    } else {
      const blue = kind === 'QEW';
      soft(true); shield(); g.fillStyle = blue ? '#17479e' : '#ffffff'; g.fill(); soft(false); g.lineWidth = 5; g.strokeStyle = blue ? '#f2c230' : '#15171c'; shield(); g.stroke(); crown();
      text(kind, 70, blue ? 34 : 42, blue ? '#ffd23f' : '#15171c'); if (!blue) text('ONTARIO', 100, 11, '#15171c', 700);
    }
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
/** How tall a shield is on the screen (pixels), and how high above the road it floats */
const SHIELD_PX = 30, SHIELD_Y = 9, /** camera height (world units) under which the shields appear */ SHIELD_NEAR = 240;
/** All the shields as one instanced mesh of screen-facing quads that keep their size on the screen (like Label.tsx's sprites, but one draw for all of them) */
function buildShields(): THREE.Mesh {
  const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute('position', quad.getAttribute('position')); geo.setAttribute('uv', quad.getAttribute('uv')); geo.setIndex(quad.getIndex());
  const at = new Float32Array(SHIELDS.length * 3), cell = new Float32Array(SHIELDS.length * 2);
  SHIELDS.forEach(([kind, x, z], i) => { const k = SHIELD_ORDER.indexOf(kind); at.set([x * K, SHIELD_Y, z * K], i * 3); cell.set([(k % 4) / 4, 1 - (Math.floor(k / 4) + 1) / 2], i * 2); });
  geo.setAttribute('iAt', new THREE.InstancedBufferAttribute(at, 3)); geo.setAttribute('iCell', new THREE.InstancedBufferAttribute(cell, 2)); geo.instanceCount = SHIELDS.length;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: shieldAtlas() }, uSize: { value: new THREE.Vector2(0.1, 0.1) } }, transparent: true, depthTest: false, depthWrite: false,
    vertexShader: 'attribute vec3 iAt; attribute vec2 iCell; uniform vec2 uSize; varying vec2 vUv;\nvoid main() { vUv = iCell + uv * vec2(0.25, 0.5); vec4 p = projectionMatrix * viewMatrix * vec4(iAt, 1.0); p.xy += vec2(position.x, position.y + 0.5) * uSize * p.w; gl_Position = p; }',
    fragmentShader: 'uniform sampler2D map; varying vec2 vUv;\nvoid main() { vec4 c = texture2D(map, vUv); if (c.a < 0.03) discard; gl_FragColor = c;\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.name = 'hwy:shields'; return mesh;
}

// ── Traffic ──
const PAINTS = ['#f4f6f7', '#1f2329', '#b8bec4', '#c62828', '#1e63b8', '#6d7a84', '#e7e2d4', '#2e7d5b', '#f0b429', '#7a4a2a'], TRAILERS = ['#f4f6f7', '#e7e2d4', '#c62828', '#1e63b8', '#f0b429', '#2e7d5b'];
/** A few boxes as one geometry; shade = how dark this box is (the instance's colour is multiplied by it): [width, height, length, y of its bottom, z of its centre, shade] */
function boxes(parts: [number, number, number, number, number, number][]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  for (const [w, h, l, y, z, shade] of parts) {
    const b = new THREE.BoxGeometry(w, h, l).toNonIndexed(); b.translate(0, y + h / 2, z); const P = b.getAttribute('position'), N = b.getAttribute('normal');
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(shade, shade, shade); }
    b.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
type Veh = { lane: number; i: number; n: number; truck: boolean; slot: number };

export default function MapHighways({ labels }: { labels: boolean }) {
  const lite = useMemo(() => isLite(), []);
  const roads = useMemo(() => buildRoads(lite), [lite]);
  const roadMat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), []);
  const sign = useMemo(() => { const s = buildSigns(lite); return { geo: s.geo, mat: new THREE.MeshBasicMaterial({ map: s.tex, side: THREE.DoubleSide }) }; }, [lite]);
  const shields = useMemo(() => buildShields(), []);
  /* the vehicles: which lane each is in and which instance of which mesh it is */
  const fleet = useMemo(() => {
    const list: Veh[] = []; let cars = 0, trucks = 0;
    HWY_LANES.forEach((l, lane) => { const n = laneCount(l, lite); for (let i = 0; i < n; i++) { const truck = l.truck > 0 && i % l.truck === l.truck - 1; list.push({ lane, i, n, truck, slot: truck ? trucks++ : cars++ }); } });
    /* at night the bodies glow faintly (night.ts raises emissiveIntensity on materials marked 'lit'), so the stream of traffic still shows on the dark asphalt */
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: new THREE.Color('#b9c4d6'), emissiveIntensity: 0 }); mat.userData.night = 'lit'; mat.userData.k = 0.24;
    const car = new THREE.InstancedMesh(boxes([[CAR.w, 1.05, CAR.l, 0.15, 0, 1], [CAR.w * 0.86, CAR.h - 1.2, CAR.l * 0.5, 1.2, -0.3, 0.42]]), mat, Math.max(1, cars));
    const truck = new THREE.InstancedMesh(boxes([[TRUCK.w, TRUCK.h - 0.3, TRUCK.l * 0.72, 0.3, -TRUCK.l * 0.14, 1], [TRUCK.w * 0.94, 2.2, TRUCK.l * 0.2, 0.3, TRUCK.l * 0.38, 0.6]]), mat, Math.max(1, trucks));
    const c = new THREE.Color();
    for (const v of list) (v.truck ? truck : car).setColorAt(v.slot, c.set((v.truck ? TRAILERS : PAINTS)[(v.i * 7 + v.lane * 3) % (v.truck ? TRAILERS : PAINTS).length]));
    for (const m of [car, truck]) { m.frustumCulled = false; m.userData.live = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    car.name = 'hwy:cars'; truck.name = 'hwy:trucks'; car.count = cars; truck.count = trucks;
    return { list, car, truck, mat };
  }, [lite]);
  /* the lamp heads: only seen at night (night.ts turns the glow on) */
  const lamps = useMemo(() => {
    const pts = lampMasts(lite), m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), glowMat('#ffe2a0', 1, true, true), pts.length), d = new THREE.Object3D();
    pts.forEach(([x, z], i) => { const zc = Math.abs(z - H401.z) < 40 ? H401.z : H407.z; d.position.set(x * K, MAST_Y - 0.4, (z + Math.sign(zc - z) * 2.2) * K); d.scale.setScalar(1.5); d.updateMatrix(); m.setMatrixAt(i, d.matrix); });
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.name = 'hwy:lamps'; return m;
  }, [lite]);
  useEffect(() => () => { roads.dispose(); roadMat.dispose(); sign.geo.dispose(); sign.mat.map?.dispose(); sign.mat.dispose(); }, [roads, roadMat, sign]);
  const dummy = useRef(new THREE.Object3D());
  useFrame((st) => {
    const t = st.clock.elapsedTime, d = dummy.current;
    for (const v of fleet.list) {
      const l = HWY_LANES[v.lane], p = vehicleAt(l, v.i, v.n, t);
      d.position.set(p.x * K, l.road === '401e' ? EAST_Y : ASPHALT_Y, p.z * K); d.rotation.set(0, p.yaw, 0); d.scale.setScalar(Math.max(0.001, p.show)); d.updateMatrix();
      (v.truck ? fleet.truck : fleet.car).setMatrixAt(v.slot, d.matrix);
    }
    fleet.car.instanceMatrix.needsUpdate = true; fleet.truck.instanceMatrix.needsUpdate = true;
    /* a shield keeps its size on the screen: SHIELD_PX tall, CELL_W : CELL_H wide */
    shields.visible = st.camera.position.y < SHIELD_NEAR; /* route shields only show once the map is zoomed in close; from farther out the highways speak for themselves */
    (shields.material as THREE.ShaderMaterial).uniforms.uSize.value.set((SHIELD_PX * (CELL_W / CELL_H) * 2) / st.size.width, (SHIELD_PX * 2) / st.size.height);
  });
  return (
    <group name="highways">
      <mesh name="hwy:roads" geometry={roads} material={roadMat} />
      <mesh name="hwy:signs" geometry={sign.geo} material={sign.mat} />
      <primitive object={fleet.car} /><primitive object={fleet.truck} />
      <primitive object={lamps} />
      {labels && <primitive object={shields} />}
    </group>
  );
}
