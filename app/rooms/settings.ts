import { torontoLetters } from './nathanPhillips';
import { portCreditMarina } from '../portCreditMarina';
// Where each place is: the real landmark that stands behind it and what is on its skyline (2026-11-28, owner: "look up what each place really looks like").
// Every district and landmark gets a backdrop built from what the real place is known for — the red-brick market hall behind the St. Lawrence stalls, the two curved
// towers and the saucer of City Hall, the castle at Casa Loma, the Hearn's single stack over the Port Lands — standing on the strip of pad behind the room, with the
// far landmarks (CN Tower, the lake) further off. Parts for the "beyond" layer (RoomBeyond.tsx): drawn, never walked on, no furniture rules.
// What was looked up for each is in the comment beside it; where the search did not confirm a detail, the piece is generic (a brick warehouse, a storefront row), not a named building.
import { terminalApron } from '../pearsonApron';
import { bx, cy, el, sp, type Part } from '../roomKit';

const P = Math.PI;
const BRICK = '#a8553e', BRICK2 = '#8f4636', STONE = '#c9c2b4', GLASS = '#7fa3bd', DARK = '#2b3038', WHITE = '#f4f4f1', SLATE = '#5f6770', WATER = '#2c6f93', LIT = '@lit:#cfe3ef';
/** A lit window band or pane (warm at night, pale glass by day) */
const win = (x: number, y: number, z: number, w: number, h: number): Part => bx(x, y, z, w, h, 0.06, LIT, { glow: true });
/** A row of window panes across a front at z, centred on x */
const wins = (x: number, y: number, z: number, n: number, gap: number, w: number, h: number): Part[] => Array.from({ length: n }, (_, k) => win(x + (k - (n - 1) / 2) * gap, y, z, w, h));
/** A box turned about the vertical (ry) */
const tb = (x: number, y: number, z: number, w: number, h: number, dp: number, c: string, ry: number, o: Partial<Part> = {}): Part => ({ g: 'box', p: [x, y + h / 2, z], s: [w, h, dp], c, ry, ...o });
/** The CN Tower on the skyline: shaft, pod, antenna, the red light on top */
const cnTower = (x: number, z: number, k = 1): Part[] => [cy(x, 0, z, 2.6 * k, 34 * k, '#cfd2d2'), cy(x, 34 * k, z, 1.9 * k, 22 * k, '#cfd2d2'), cy(x, 56 * k, z, 5.4 * k, 4.6 * k, '#e6e9ec'), cy(x, 60.6 * k, z, 1.6 * k, 12 * k, '#cfd2d2'), cy(x, 72.6 * k, z, 0.4 * k, 20 * k, '#e6e9ec'), sp(x, 93 * k, z, 0.6, '#ff5a4d', { glow: true })];
/** A red and white streetcar on the street behind */
const streetcar = (x: number, z: number): Part[] => [bx(x, 0.3, z, 12, 2.4, 2.3, '#c62828'), bx(x, 1.5, z, 12.05, 0.9, 2.35, '#22252b'), bx(x, 2.7, z, 11.6, 0.3, 2.1, WHITE), bx(x, 3.0, z, 0.1, 1.6, 0.1, DARK)];
/** A gabled brick building: body, a darker roof block, a row of windows on the front (z + d/2) */
const shed = (x: number, z: number, w: number, h: number, dp: number, c: string, roof = SLATE): Part[] => [bx(x, 0, z, w, h, dp, c), bx(x, h, z, w * 0.72, h * 0.22, dp + 0.2, roof), ...wins(x, h * 0.55, z + dp / 2 + 0.02, Math.max(2, Math.round(w / 2.6)), w / Math.max(2, Math.round(w / 2.6)), 1.0, 1.4)];
/** A glass tower with lit floors */
const tower = (x: number, z: number, w: number, h: number, c = GLASS): Part[] => [bx(x, 0, z, w, h, w, c), ...Array.from({ length: Math.floor(h / 4.2) }, (_, k) => bx(x, 2.6 + k * 4.2, z, w + 0.1, 1.0, w + 0.1, LIT, { glow: true }))];

type Make = (w: number, d: number) => Part[];
/** By district or landmark id. w, d = the floor of the room you are in; the backdrop stands just behind its back edge (z < -d/2) */
const SETTINGS: Record<string, Make> = {
  baoan(_w,d) {
    const z=-d/2-12;
    return [bx(-12,0,z,13,6,5,'#cbb39a'),bx(-14,6,z,2.3,8,2.3,'#b89a7c'),bx(-14,11.8,z+1.18,1.18,1.18,.06,'#f9edcd'),
      ...tower(9,z-10,5,19),...tower(17,z-7,4.5,16,'#a1b4bb'),...tower(-21,z-8,5.5,17)];
  },
  velodrome(_w,d) {
    const z=-d/2-12;
    return [bx(0,-.15,z,80,.15,19,'#82996d'),...[-23,-16,-3,7,21].map((x,i)=>el(x,1,z-6,7+i%2,2.8+i%3,4,'#72916d'))];
  },
  motormuseum(_w,d) {
    const z=-d/2-9;
    return [-14,-7,0,7,14].flatMap((x,i)=>[bx(x,0,z,6.85,5+i%2,4,i%2?'#bc8a70':'#a96854'),
      ...wins(x,2.95,z+2.04,3,1.7,.92,1.2),bx(x,1.9,z+2.32,6.1,.22,.8,'#6a6964')]);
  },
  casino(_w,d) {
    const z = -d/2 - 13;
    const out = [bx(0,-.12,z,70,.12,13,'#68a06d'),bx(0,.01,z,69,.09,4.6,'#b99b75'),bx(-14,0,z-12,18,7.5,5,'#69828b')];
    for (const line of [-1,1]) {
      out.push(bx(0,.84,z+line*2.75,69,.085,.075,'#f1e9d4'));
      for (let x=-33;x<=33;x+=3) out.push(bx(x,0,z+line*2.75,.09,.84,.09,'#e1d9c4'));
    }
    return out;
  },
  // Polson Pier: the city skyline sits across the water from the main room.
  rebel(w,d) {
    const z = -d/2-9;
    return [bx(0,-.35,z,68,.3,8,'#4890a7'),bx(0,0,z+4.2,w+9,.3,1.15,'#8d7460'),
      ...[-8,-4,0,4,8].map(x=>cy(x,.29,z+4.2,.11,.65,'#595852')),
      ...cnTower(-19,z-30,.33),...[-10,-5,0,7,12].map((x,i)=>bx(x,0,z-30,3.2,5+i%3*2.4,3.8,'#7895a6'))];
  },
  // John Street: street-facing storefronts between taller Entertainment District blocks.
  ballroom(w,d) {
    const z = -d/2-8;
    return [bx(0,0,z,w+9,5.2,5.7,BRICK2),bx(0,5.22,z,w+9.3,.23,5.9,STONE),
      ...wins(0,1.0,z+2.88,7,3.4,2.25,2.4),...wins(0,3.8,z+2.88,10,2.52,.9,1.05),
      bx(12,0,z-13,8,13,7,GLASS),bx(-13,0,z-19,9,17,7,SLATE)];
  },
  // Bloorcourt: narrow two-storey shops with individual doors and awnings.
  comedy(_w,d) {
    const z = -d/2-7, out: Part[] = [];
    for (const [i,brick] of [BRICK,STONE,BRICK2,'#b58f73'].entries()) {
      const x=(i-1.5)*5.8;
      out.push(bx(x,0,z,5.68,5.2,5,brick),bx(x,2.26,z+2.75,5.12,.22,1.15,i%2?DARK:'#885756'),
        bx(x-1.4,0,z+2.54,1.2,2.15,.09,DARK),win(x+.9,.4,z+2.56,2.7,1.65),...wins(x,3.42,z+2.56,2,2.08,1.12,1.18));
    }
    return out;
  },
  /* St. Lawrence Market — looked up: a 1902 red-brick market building, the main hall running its full length under a big roof with windows down each side.
     The gable end of the hall with its great arched window stands behind the stalls; the CN Tower is on the skyline to the west. */
  dongmen: (w, d) => { const z = -d / 2 - 3.4, W = w + 5; return [bx(0, 0, z, W, 7.5, 3.2, BRICK), bx(0, 7.5, z, W * 0.74, 1.6, 3.2, BRICK), bx(0, 9.1, z, W * 0.46, 1.5, 3.2, BRICK), bx(0, 10.6, z, W * 0.2, 1.2, 3.2, BRICK2), bx(0, 11.8, z, 1.4, 2.2, 1.4, WHITE), bx(0, 14, z, 1.8, 0.4, 1.8, '#3f7d5a'),
    { g: 'cyl', p: [0, 6.2, z + 1.64], s: [W * 0.19, 0.08, W * 0.19], c: LIT, rx: P / 2, glow: true }, win(0, 2.2, z + 1.64, W * 0.38, 4.0), ...wins(-W * 0.36, 2.6, z + 1.64, 2, 2.6, 1.6, 3.0), ...wins(W * 0.36, 2.6, z + 1.64, 2, 2.6, 1.6, 3.0), bx(0, 6.9, z + 1.7, W * 0.5, 0.5, 0.1, WHITE), ...cnTower(-78, -64)]; },
  /* Pacific Mall — looked up: red brick, steel beams and glass outside; a market-style hall with exposed roof trusses inside; hallways laid out as a grid of named "streets".
     The brick front with its glass entrance and the truss roof line stand behind; green street-name signs hang over the aisles of the pad strip. */
  hqb: (w, d) => { const z = -d / 2 - 3.6, W = w + 8; return [bx(0, 0, z, W, 6.2, 3.4, BRICK), bx(0, 6.2, z, W + 0.4, 0.5, 3.8, '#2f8f83'), bx(0, 0, z + 1.2, 7, 8.4, 2.4, GLASS), bx(0, 8.4, z + 1.2, 5, 1.4, 2.0, GLASS), bx(0, 9.8, z + 1.2, 2.6, 1.2, 1.4, '#9fd8ff'), ...wins(-W * 0.3, 3.4, z + 1.74, 3, 3, 2.2, 2.6), ...wins(W * 0.3, 3.4, z + 1.74, 3, 3, 2.2, 2.6),
    ...[-1, 1].flatMap((s) => [bx(s * W * 0.3, 7.0, z, W * 0.3, 0.2, 0.2, '#8a9099'), tb(s * W * 0.3 - 1.5, 6.7, z, 3.6, 0.16, 0.16, '#8a9099', 0, { rz: 0.5 }), tb(s * W * 0.3 + 1.5, 6.7, z, 3.6, 0.16, 0.16, '#8a9099', 0, { rz: -0.5 })]),
    ...[-6, 0, 6].map((x) => bx(x, 3.6, -d / 2 - 1.2, 2.6, 0.5, 0.08, '#1b6b3a'))]; },
  /* Casa Loma — looked up: grey Credit Valley sandstone, white stone battlements and chimneys, two towers: the enclosed Scottish Tower (the highest point) and the open Norman Tower; five acres of gardens. */
  oct: (w, d) => { const z = -d / 2 - 3.6, S = '#b9b5a8', TILE = '#8a5a44'; const battle = (x: number, y: number, zz: number, ww: number): Part[] => Array.from({ length: Math.round(ww / 1.2) }, (_, k) => bx(x - ww / 2 + 0.6 + k * 1.2, y, zz, 0.6, 0.6, 0.6, WHITE));
    return [bx(0, 0, z, w + 6, 8, 3.4, S), bx(0, 8, z, w + 6.4, 1.6, 3.8, TILE), ...battle(0, 9.6, z + 1.6, w + 6), ...wins(0, 3.4, z + 1.74, 7, (w + 2) / 7, 1.0, 2.6), bx(0, 0, z + 1.74, 2.2, 3.2, 0.1, '#5d4037'),
      cy(-(w / 2 + 1.5), 0, z + 0.4, 2.6, 15, S), cy(-(w / 2 + 1.5), 15, z + 0.4, 3.0, 0.8, WHITE), cy(-(w / 2 + 1.5), 15.8, z + 0.4, 2.0, 3.0, TILE), cy(-(w / 2 + 1.5), 18.8, z + 0.4, 0.9, 2.6, TILE), cy(-(w / 2 + 1.5), 21.4, z + 0.4, 0.1, 2.2, DARK),
      cy(w / 2 + 1.5, 0, z + 0.4, 2.9, 11.5, S), cy(w / 2 + 1.5, 11.5, z + 0.4, 3.3, 0.7, WHITE), ...Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * P * 2; return bx(w / 2 + 1.5 + Math.cos(a) * 2.9, 12.2, z + 0.4 + Math.sin(a) * 2.9, 0.7, 0.8, 0.7, WHITE); }),
      ...[-0.3, 0.25].map((k) => bx(k * w, 9.6, z - 0.6, 1.0, 3.2, 1.0, WHITE)), ...[-1, 1].flatMap((s) => [sp(s * (w / 2 + 5), 0.9, -d / 2 - 1.2, 1.1, '#c2185b'), sp(s * (w / 2 + 3.4), 0.7, -d / 2 - 0.9, 0.9, '#f9a825')])]; },
  /* Distillery District — looked up: the Gooderham & Worts distillery, the largest collection of Victorian industrial buildings in North America: red brick, cobblestone lanes, pedestrians only. */
  nantou: (w, d) => { const z = -d / 2 - 3.4; return [...shed(-w * 0.34, z, w * 0.42, 8.5, 3.2, BRICK), ...shed(w * 0.1, z - 0.2, w * 0.36, 10.5, 3.2, BRICK2, '#3f6b55'), ...shed(w * 0.46, z, w * 0.3, 7.2, 3.2, BRICK),
    cy(w * 0.3, 0, z - 2.4, 1.1, 22, BRICK2), cy(w * 0.3, 22, z - 2.4, 1.3, 0.8, DARK), bx(-w * 0.12, 6.4, z + 0.4, w * 0.22, 2.0, 1.2, '#3f6b55'), bx(-w * 0.12, 5.9, z + 1.1, w * 0.2, 0.5, 0.08, WHITE),
    ...[-1, 1].flatMap((s) => [bx(s * (w / 2 + 2.2), 0, -d / 2 - 1.0, 0.5, 0.9, 0.5, '#6d4c41'), cy(s * (w / 2 + 2.2), 0.9, -d / 2 - 1.0, 0.55, 0.9, '#8a6442')]),
    sp(-w / 2 - 3.0, 1.9, -d / 2 - 1.2, 0.8, '#d32f2f'), sp(-w / 2 - 1.9, 1.9, -d / 2 - 1.2, 0.8, '#d32f2f'), tb(-w / 2 - 2.45, 0.4, -d / 2 - 1.2, 1.5, 1.5, 0.5, '#d32f2f', 0, { rz: P / 4 }), ...cnTower(-92, -30, 0.9)]; },
  /* City Hall and Nathan Phillips Square — looked up: two towers curved in plan, of different heights (27 and 20 storeys), cradling the saucer of the council chamber on its podium;
     a large reflecting pool crossed by three concrete arches (a rink in winter). */
  cbd: (w, d) => { const z = -d / 2 - 4.6, out: Part[] = [bx(0, 0, z, w + 10, 3.2, 5.6, '#d9d6cf'), cy(0, 3.2, z, 4.6, 1.0, '#cfccc4'), { g: 'sph', p: [0, 4.2, z], s: [6.2, 2.4, 6.2], c: WHITE }];
    for (const [side, h] of [[-1, 34], [1, 26]] as [number, number][]) for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.22, R = 13, x = side * (R - Math.cos(a) * R + w / 2 + 2.6), zz = z - 1 + Math.sin(a) * R * 0.9; out.push(tb(x, 3.2, zz, 3.3, h, 1.4, '#e3e0d8', side * a), tb(x - side * 0.72, 4.4, zz, 3.2, h - 2.4, 0.2, LIT, side * a, { glow: true })); }
    const pz = -d / 2 - 1.3; out.push(bx(0, -0.02, pz, w * 0.7, 0.06, 1.7, '#5aa6c4'));
    for (const k of [-1, 0, 1]) out.push(tb(k * w * 0.2 - 1.3, 0.9, pz, 3.0, 0.22, 0.6, WHITE, 0, { rz: 0.7 }), tb(k * w * 0.2 + 1.3, 0.9, pz, 3.0, 0.22, 0.6, WHITE, 0, { rz: -0.7 }));
    // The smaller district backdrop uses the same open letters as the walkable square.
    for (const part of torontoLetters()) {
      const [x,y,z]=part.p, [a,b,h]=part.s, scale=.34;
      out.push({...part,p:[w*.36+2.75+x*scale,y*scale,-d/2-2.6+z*scale],s:[a*scale,b*scale,h*scale]});
    }
    return out; },
  /* Guild Park — looked up: a sculpture garden of fragments saved from demolished downtown buildings; the open-air Greek Theatre is built from eight columns of the old Bank of Toronto. */
  dafen: (w, d) => { const z = -d / 2 - 3.2, out: Part[] = [bx(0, 0, z, 15, 0.7, 4.4, STONE), bx(0, 0.7, z - 0.3, 13.6, 0.3, 3.2, '#d8d2c6')];
    for (let k = 0; k < 8; k++) { const x = -6.3 + k * 1.8; out.push(cy(x, 1.0, z - 1.0, 0.36, 5.4, WHITE), bx(x, 1.0, z - 1.0, 0.9, 0.3, 0.9, WHITE), bx(x, 6.3, z - 1.0, 0.95, 0.3, 0.95, WHITE)); }
    out.push(bx(0, 6.6, z - 1.0, 14.4, 0.9, 1.2, WHITE), bx(0, 7.5, z - 1.0, 14.8, 0.3, 1.5, STONE));
    out.push(bx(-w / 2 - 3, 0, -d / 2 - 1.4, 0.8, 3.6, 0.8, STONE), bx(-w / 2 - 0.4, 0, -d / 2 - 1.4, 0.8, 3.6, 0.8, STONE), bx(-w / 2 - 1.7, 3.6, -d / 2 - 1.4, 3.6, 0.8, 0.9, STONE), bx(w / 2 + 2.4, 0, -d / 2 - 1.6, 1.6, 1.2, 1.6, STONE), cy(w / 2 + 2.4, 1.2, -d / 2 - 1.6, 0.5, 1.6, WHITE));
    for (const [x, zz, s] of [[-w / 2 - 6, z - 4, 2.6], [w / 2 + 6, z - 3, 3.0], [0, z - 6, 3.2], [-9, z - 5, 2.4], [10, z - 6, 2.8]]) out.push(cy(x, 0, zz, 0.3, s * 1.4, '#6d4c41'), sp(x, s * 2.1, zz, s, '#3f8a47'));
    return out; },
  /* Port Credit — looked up: at the mouth of the Credit River; the white lighthouse (the symbol of Mississauga) on the west bank, a marina, and the grounded freighter Ridgetown as the harbour's breakwater. */
  shekou: (w, d) => { const z = -d / 2 - 2.6, lx = -w / 2 - 2.6, out: Part[] = [cy(lx, 0, z, 1.7, 2.2, WHITE), cy(lx, 2.2, z, 1.4, 4.2, WHITE), cy(lx, 6.4, z, 1.8, 0.3, '#c62828'), cy(lx, 6.7, z, 0.9, 1.6, '#fff3c4', { glow: true }), cy(lx, 8.3, z, 1.1, 0.9, '#c62828'), bx(lx, 0, z + 1.74, 0.9, 1.8, 0.06, '#c62828')];
    out.push(bx(20, -0.3, -d / 2 - 46, 58, 4.2, 7, '#7a2f2a'), bx(20, 3.9, -d / 2 - 46, 58, 0.5, 7, DARK), bx(42, 4.4, -d / 2 - 46, 9, 5.5, 6, WHITE), bx(42, 9.9, -d / 2 - 46, 2.2, 3.4, 2.2, '#c62828'), bx(-2, 4.4, -d / 2 - 46, 5, 2.6, 5, WHITE));
    const shore = -d / 2 - 0.12;
    out.push(bx(0, -0.14, shore - 56, 230, 0.13, 112, '#49859a'));
    // A continuous boardwalk connects the four piers with the existing quay.
    out.push(bx(0, -0.02, shore - .60, 71, .5, 1.2, '#957b63'));
    for (const part of portCreditMarina()) out.push({ ...part, p: [part.p[0], part.p[1], part.p[2] + shore - 1.2] });
    return out; },
  /* Unionville Main Street — looked up: a preserved 19th-century village main street (a heritage district of old storefronts in many styles), with a bandstand and Toogood Pond at the north end. */
  gankeng: (w, d) => { const z = -d / 2 - 3.2, cols = ['#e8dcc0', '#c96f5a', '#8fb39a', '#e6c66a', '#9fb7cf', '#d9a37f'], out: Part[] = [];
    for (let k = 0; k < 6; k++) { const x = -w / 2 - 2 + k * ((w + 4) / 5), h = 5 + (k % 3) * 0.9; out.push(bx(x, 0, z, 4.4, h, 3.0, cols[k]), tb(x, h + 0.9, z, 3.4, 3.4, 3.1, k % 2 ? SLATE : '#7a5548', 0, { rz: P / 4 }), bx(x, 2.6, z + 1.9, 4.6, 0.2, 0.9, k % 2 ? '#2e5d4b' : '#8d1c1c'), win(x - 1, 1.3, z + 1.52, 1.4, 1.6), win(x + 1, 1.3, z + 1.52, 1.4, 1.6), win(x, 3.9, z + 1.52, 1.2, 1.3)); }
    const bxs = w / 2 + 4.4, bz = -d / 2 - 1.2; out.push(cy(bxs, 0, bz, 2.0, 0.5, '#d8d2c6'), ...Array.from({ length: 6 }, (_, k) => { const a = (k / 6) * P * 2; return cy(bxs + Math.cos(a) * 1.7, 0.5, bz + Math.sin(a) * 1.7, 0.08, 2.6, WHITE); }), cy(bxs, 3.1, bz, 2.3, 0.3, '#2e5d4b'), cy(bxs, 3.4, bz, 1.3, 0.8, '#2e5d4b'), cy(bxs, 4.2, bz, 0.4, 0.8, '#2e5d4b'));
    out.push({ g: 'sph', p: [0, -0.5, z - 26], s: [26, 0.9, 12], c: WATER });
    return out; },
  /* Woodbine Beach — looked up: a wide sand beach beside Ashbridges Bay with a boardwalk and dozens of beach-volleyball courts; a clapboard lifeguard station is the landmark of the Beaches. */
  meisha: (w, d) => { const out: Part[] = [], z = -d / 2 - 2.4, x = w / 2 + 2.8;
    out.push(...[-1, 1].flatMap((s) => [-1, 1].map((t) => bx(x + s * 1.2, 0, z + t * 1.2, 0.16, 1.6, 0.16, WHITE))), bx(x, 1.6, z, 3.4, 2.2, 3.4, WHITE), bx(x, 3.8, z, 3.9, 0.3, 3.9, '#c62828'), bx(x, 4.1, z, 2.4, 0.9, 2.4, '#c62828'), bx(x, 5.0, z, 1.2, 1.0, 1.2, WHITE), bx(x, 6.0, z, 1.5, 0.25, 1.5, '#c62828'), win(x, 2.4, z + 1.74, 1.4, 0.9));
    for (let k = 0; k < 5; k++) { const nx = -w / 2 - 4 - k * 9; out.push(cy(nx, 0, 3, 0.07, 2.4, WHITE), cy(nx, 0, -3, 0.07, 2.4, WHITE), bx(nx, 1.5, 0, 0.04, 0.8, 6, '#f4f4f1'), bx(nx, -0.02, 0, 8, 0.05, 9, '#e6d3a3')); }
    out.push(bx(0, -0.01, d / 2 + 4.6, w + 60, 0.08, 2.6, '#b08a5a'));
    return out; },
  /* Port Lands — looked up: the decommissioned Hearn Generating Station, whose single chimney (about 213 m) is the symbol of the Port Lands; the Ship Channel; docks and silos. */
  yantian: (w, d) => { const z = -d / 2 - 22; return [bx(-10, 0, z, 46, 14, 12, '#9c6a55'), bx(-10, 14, z, 46.4, 0.8, 12.4, DARK), ...wins(-10, 7, z + 6.04, 9, 4.6, 1.6, 9), cy(16, 0, z - 2, 2.8, 62, '#b9a08a'), cy(16, 62, z - 2, 3.0, 1.2, DARK), sp(16, 63.8, z - 2, 0.5, '#ff5a4d', { glow: true }),
    bx(0, -0.35, -d / 2 - 8, 220, 0.2, 9, WATER), ...[-1, 1].flatMap((s) => [bx(s * 30, 0, -d / 2 - 8, 2.2, 13, 2.2, '#2e7d32'), bx(s * 30, 13, -d / 2 - 8, 3.2, 1.4, 3.2, '#2e7d32')]), bx(0, 6.5, -d / 2 - 8, 58, 1.2, 4, '#2e7d32'),
    /* silos and a stack of containers across the channel (not on the pad: they dwarfed the place) */
    ...[0, 1, 2, 3].map((k) => cy(-w / 2 - 14 - k * 4.4, 0, -d / 2 - 16, 2.0, 10, '#d8d2c6')), bx(w / 2 + 14, 0, -d / 2 - 15, 6, 2.6, 2.4, '#c62828'), bx(w / 2 + 14, 2.6, -d / 2 - 15, 6, 2.6, 2.4, '#1565c0'), bx(w / 2 + 20.4, 0, -d / 2 - 15, 6, 2.6, 2.4, '#f9a825'),
    /* on the pad behind the market: crates of ice and a row of bollards along the dock edge */
    ...[-2, -1, 0, 1, 2].map((k) => cy(k * (w / 5), 0, -d / 2 - 4.6, 0.22, 0.7, '#22252b')), bx(-w / 2 - 2.4, 0, -d / 2 - 1.6, 1.6, 1.0, 1.2, '#e3f2fd'), bx(w / 2 + 2.6, 0, -d / 2 - 1.8, 1.4, 0.8, 1.0, '#1e88e5')]; },
  /* Pearson Airport — from general knowledge (not looked up this round): the long curved roof of Terminal 1, the control tower, aircraft at the gates. */
  airport: (w, d) => {
    const z = -d / 2;
    return [
      ...terminalApron(d),
      // Enclosed jet bridge from the gate door to the port side of the nearest aircraft.
      bx(-7.3, 1.3, z - 11.5, 2.0, 1.9, 23, '#a6b4bc'),
      bx(-6.28, 2.05, z - 11.5, 0.06, 0.68, 22.7, '#638aa1'),
      bx(-7.3, 0, z - 20, 0.5, 1.3, 0.5, DARK),
      bx(3, -0.22, z - 40, 116, 0.18, 74, '#aab0b3'),
      bx(3, 0, z - 42, 110, 0.02, 0.2, '#e5ba40'),
      bx(0, 0, z - 82, w + 45, 4.4, 6, '#dfe6ea'),
      { g: 'cyl', p: [0, 4.4, z - 82], s: [3.6, w + 47, 3.6], c: WHITE, rz: P / 2 },
      ...wins(0, 2.2, z - 78.95, 9, (w + 40) / 9, 3.2, 3.0),
      cy(w / 2 + 20, 0, z - 73, 1.6, 22, '#cfd3d8'),
      cy(w / 2 + 20, 22, z - 73, 3.4, 2.6, '#3d5a73'),
      cy(w / 2 + 20, 24.6, z - 73, 2.4, 0.8, WHITE),
    ];
  },
  /* Harbourfront — from general knowledge: the lake in front, the skyline and the CN Tower behind the boardwalk. */
  bay: () => [...cnTower(-46, 70), ...tower(-70, 62, 9, 44, '#5d7f96'), ...tower(-24, 74, 8, 36), ...tower(8, 70, 10, 52, '#3d5a73'), ...tower(34, 78, 8, 30, '#8ea2b2'), ...tower(58, 66, 9, 40)],
  /* Liberty Village — from general knowledge: brick factory lofts with sawtooth roofs, a tall brick chimney, a water tank on a roof. */
  tech: (w, d) => { const z = -d / 2 - 3.4, out: Part[] = [bx(0, 0, z, w + 8, 8.5, 3.2, BRICK), ...wins(0, 2.4, z + 1.64, 8, (w + 4) / 8, 1.8, 2.4), ...wins(0, 5.8, z + 1.64, 8, (w + 4) / 8, 1.8, 2.0)];
    for (let k = 0; k < 6; k++) out.push(tb(-w / 2 - 2 + k * ((w + 4) / 5), 8.5, z, 2.6, 1.8, 3.2, SLATE, 0, { rz: 0.5 }));
    out.push(cy(w / 2 + 2.6, 0, z - 1, 1.0, 19, BRICK2), cy(w / 2 + 2.6, 19, z - 1, 1.2, 0.6, DARK), cy(-w / 2 - 1, 8.5, z, 0.12, 2.2, DARK), cy(-w / 2 - 1, 10.7, z, 1.3, 2.0, '#6d4c41'), cy(-w / 2 - 1, 12.7, z, 0.7, 0.9, '#6d4c41'), ...cnTower(96, -30, 0.9));
    return out; },
  /* Parkdale — from general knowledge: Queen Street West, three-storey Victorian brick storefronts with gables, the red streetcar running past. */
  village: (w, d) => { const z = -d / 2 - 3.2, cols = [BRICK, '#c9a27c', BRICK2, '#b5654a', '#8f6b55', '#c96f5a'], out: Part[] = [];
    for (let k = 0; k < 6; k++) { const x = -w / 2 - 2 + k * ((w + 4) / 5), h = 7.4 + (k % 2) * 0.8; out.push(bx(x, 0, z, 4.4, h, 3.0, cols[k]), tb(x, h + 0.5, z + 0.9, 2.0, 2.0, 1.4, cols[k], 0, { rz: P / 4 }), bx(x, 2.8, z + 1.8, 4.5, 0.25, 0.8, ['#2e5d4b', '#8d1c1c', '#1e3765'][k % 3]), win(x, 1.3, z + 1.52, 3.2, 1.8), win(x - 1, 4.4, z + 1.52, 1.0, 1.6), win(x + 1, 4.4, z + 1.52, 1.0, 1.6), win(x, 6.5, z + 1.52, 1.0, 1.0)); }
    return [...out, ...streetcar(4, -d / 2 - 10.4)]; },
  /* North York Centre — from general knowledge: a wall of glass condo and office towers along Yonge Street. */
  longhua: (w, d) => { const z = -d / 2 - 6; return [...tower(-w * 0.55, z, 7, 46, '#7d97aa'), ...tower(-w * 0.18, z - 2, 8, 58, '#5d7f96'), ...tower(w * 0.2, z, 7, 40), ...tower(w * 0.58, z - 3, 8, 52, '#8ea2b2'), bx(0, 0, -d / 2 - 2.6, w * 0.5, 4, 2, '#d9d6cf'), ...wins(0, 2, -d / 2 - 1.58, 5, w * 0.09, 1.6, 2.2)]; },
  /* Little India (Gerrard India Bazaar) — from general knowledge: a strip of bright storefronts with awnings, strings of lights across the street. */
  shuibei: (w, d) => { const z = -d / 2 - 3.2, cols = ['#e91e63', '#ff9800', '#009688', '#fdd835', '#7e57c2', '#e53935'], out: Part[] = [];
    for (let k = 0; k < 6; k++) { const x = -w / 2 - 2 + k * ((w + 4) / 5); out.push(bx(x, 0, z, 4.4, 5.6 + (k % 2), 3.0, '#e8dcc0'), bx(x, 3.0, z + 1.5, 4.5, 1.0, 0.08, cols[k]), bx(x, 2.4, z + 2.0, 4.5, 0.16, 1.0, cols[(k + 2) % 6]), win(x, 1.2, z + 1.52, 3.2, 1.8), win(x, 4.6, z + 1.52, 2.4, 1.0)); }
    for (let k = 0; k < 14; k++) out.push(sp(-w / 2 - 3 + k * ((w + 6) / 13), 4.6 - Math.sin((k / 13) * P) * 0.9, -d / 2 - 1.0, 0.14, ['#fdd835', '#e53935', '#43a047', '#1e88e5'][k % 4], { glow: true }));
    return out; },
  /* Pickering — from general knowledge: the nuclear station on the lakeshore (a row of reactor domes), a wind turbine, the lake. */
  dapeng: (w, d) => { const z = -d / 2 - 30, out: Part[] = [bx(0, -0.4, z - 60, 400, 0.2, 100, WATER), bx(0, 0, z, 70, 9, 12, '#b8bec6')];
    for (let k = 0; k < 6; k++) { const x = -30 + k * 12; out.push(cy(x, 0, z + 9, 4.4, 10, '#d8dde2'), { g: 'sph', p: [x, 10, z + 9], s: [4.4, 3.4, 4.4], c: '#d8dde2' }); }
    const tx = w / 2 + 16, tz = -d / 2 - 14; out.push(cy(tx, 0, tz, 0.9, 36, WHITE), bx(tx, 36, tz, 1.6, 1.4, 3, WHITE), ...[0, 1, 2].map((k) => tb(tx, 29.2, tz + 1.6, 0.9, 15, 0.2, WHITE, 0, { rz: k * ((P * 2) / 3) + 0.3 })));
    return out; },
  /* Buffalo — from general knowledge: the stepped art-deco tower of Buffalo City Hall, and the bridge across the river on the skyline. */
  hk: (w, d) => { const z = -d / 2 - 7; return [bx(0, 0, z, 26, 12, 7, '#d6c7a6'), bx(0, 12, z, 16, 14, 6.4, '#d6c7a6'), bx(0, 26, z, 10, 12, 5.6, '#cbbb98'), bx(0, 38, z, 6.4, 5, 4.6, '#cbbb98'), cy(0, 43, z, 2.6, 3.4, '#c0563a'), ...wins(0, 6, z + 3.54, 7, 3.2, 1.2, 8), ...wins(0, 19, z + 3.24, 4, 3.2, 1.2, 10),
    bx(60, 9, -d / 2 - 60, 90, 1.0, 4, '#5f6770'), ...[30, 60, 90].map((x) => bx(x, 0, -d / 2 - 60, 2.4, 9, 4, '#5f6770')), tb(60, 9, -d / 2 - 60, 40, 0.8, 0.8, '#5f6770', 0, { rz: 0.28 }), tb(60, 9, -d / 2 - 60, 40, 0.8, 0.8, '#5f6770', 0, { rz: -0.28 })]; },
  /* Bay Street — from general knowledge: the bank towers of the Financial District: black steel and glass, one in gold glass. */
  bankhall: (w, d) => { const z = -d / 2 - 6; return [...tower(-w * 0.5, z, 8, 60, '#22262e'), ...tower(-w * 0.14, z - 3, 8, 48, '#22262e'), ...tower(w * 0.24, z, 9, 54, '#b48a3a'), ...tower(w * 0.62, z - 2, 8, 66, '#eef1f3')]; },
  /* Sunnybrook — from general knowledge: a large hospital campus: long wings in brick and glass, an emergency sign, a helipad on a roof. */
  hospital: (w, d) => { const z = -d / 2 - 3.6; return [bx(0, 0, z, w + 10, 12, 3.4, '#c9a27c'), ...[2.4, 5.6, 8.8].flatMap((y) => wins(0, y, z + 1.74, 9, (w + 6) / 9, 1.8, 1.6)), bx(-w / 2 - 2, 12, z, 6, 0.3, 3.2, '#5f6770'), cy(-w / 2 - 2, 12.3, z, 1.4, 0.06, '#fdd835'), bx(w * 0.3, 9.8, z + 1.78, 3.2, 1.2, 0.1, '#c62828', { glow: true }), bx(w * 0.3 - 0.0, 10.1, z + 1.86, 0.5, 0.6, 0.04, WHITE), ...tower(w / 2 + 10, z - 6, 9, 30, '#8ea2b2')]; },
  /* 24h Gym — a neighbourhood gym: nothing to look up; a plaza of shops behind it. */
  fitness: (w, d) => { const z = -d / 2 - 3.2; return [bx(0, 0, z, w + 8, 5.4, 3.0, '#d9d6cf'), bx(0, 5.4, z, w + 8.4, 0.5, 3.4, '#ff7043'), ...wins(0, 1.6, z + 1.54, 6, (w + 4) / 6, 2.6, 2.4)]; },
};

/** The district or landmark a room id belongs to ("p:<district>:<place>:…"); '' for homes and anything else */
export const districtOfRoom = (id: string): string => { const p = id.split(':'); return p[0] === 'p' && p[1] ? p[1] : ''; };
/** The real-place backdrop for a room in this district; none for a district without one, and none for rooms that bring their own surroundings whole (the CN Tower deck) */
export function settingOf(district: string, w: number, d: number): Part[] {
  return Object.hasOwn(SETTINGS, district) ? SETTINGS[district](w, d) : [];
}
export const SETTING_IDS: string[] = Object.keys(SETTINGS);
