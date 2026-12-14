import { CatmullRomCurve3, Vector3 } from 'three';
import { bx, cy, type Part } from '../roomKit';

// A compact park model of Leviathan's lift, first drop and sweeping return.
const course = new CatmullRomCurve3([
  [-23, 2.5, -16], [-17, 7, -16], [-8, 14.8, -17], [-6, 14.9, -17],
  [-2, 4.2, -17], [2, 2.7, -17], [8, 7.6, -17.8], [14, 5, -19],
  [20, 3.2, -20], [22, 5.3, -24], [16, 5.8, -27], [7, 2.8, -26],
  [-2, 3.5, -25], [-11, 2.4, -25], [-22, 2.4, -24], [-26, 2.7, -20],
].map(([x,y,z]) => new Vector3(x,y,z)), true);
const rail = '#00a5aa', support = '#284771';
function beam(a: Vector3, b: Vector3, width: number, height: number, color: string): Part {
  const dir = b.clone().sub(a), mid = a.clone().lerp(b, .5);
  return { g: 'box', p: [mid.x, mid.y, mid.z], s: [width, height, dir.length() + .05],
    c: color, ry: Math.atan2(dir.x, dir.z), rx: -Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) };
}
export function wonderCoaster(): Part[] {
  const out: Part[] = [], sections = 88;
  const points = Array.from({length: sections}, (_, i) => {
    const u = i / sections, mid = course.getPointAt(u), tangent = course.getTangentAt(u);
    const side = new Vector3(tangent.z, 0, -tangent.x).normalize();
    return { mid, left: mid.clone().addScaledVector(side,-.61), right: mid.clone().addScaledVector(side,.61) };
  });
  points.forEach((p,i) => {
    const next = points[(i+1) % sections];
    out.push(beam(p.left, next.left, .21, .22, rail), beam(p.right, next.right, .21, .22, rail),
      beam(p.left, p.right, .23, .24, '#78d8cc'));
    if (i % 4 === 0) {
      const x = p.mid.x, z = p.mid.z;
      out.push(cy(x, 0, z, .23, p.mid.y - .2, support), bx(x, 0, z, .9, .28, .9, '#b9afa2'));
    }
  });
  // A linked train follows the tangent of the crest, including the pitch on either side.
  for (let i=0; i<4; i++) {
    const u=.14+i*.009, p=course.getPointAt(u), t=course.getTangentAt(u);
    const above=p.clone().add(new Vector3(0,.48,0));
    out.push(beam(above.clone().addScaledVector(t,-.56),above.clone().addScaledVector(t,.56),1.25,.52,'#ffb63f'));
    for (const side of [-.32,.32]) out.push(bx(p.x+side*t.z,p.y+.72,p.z-side*t.x,.32,.36,.38,'#182e46'));
  }
  return out;
}
