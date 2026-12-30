import type { BufferGeometry } from 'three';
import { smoothstep, type P2 } from '../geometry/math';
import { box, join, lathe, mirrorZ, plate, rod, tube } from '../geometry/shapes';
import { gridSurface, toGeometry } from '../geometry/surface';
import type { Materials } from '../materials';
import { PartBuilder, type PartMap } from './parts';
import { cabinHeight, topHeight } from './shell';
import { AXLE_F, AXLE_R } from './spec';

const sym = (g: BufferGeometry) => join([g, mirrorZ(g)]);

/** Lembar lantai sebagai bidang tinggi y(x, z). */
function sheet(x0: number, x1: number, half: number, nx: number, nz: number, f: (x: number, z: number) => number): BufferGeometry {
  const rows = Array.from({ length: nx }, (_, i) => Array.from({ length: nz }, (_, j) => {
    const x = x0 + ((x1 - x0) * i) / (nx - 1);
    const z = -half + (2 * half * j) / (nz - 1);
    return [x, f(x, z), z];
  }));
  const g = toGeometry(gridSurface(rows), (x, _y, z) => [x * 6, z * 6]);
  return g;
}

export function buildChassis(m: Materials): PartMap {
  const b = new PartBuilder();

  // Lantai kabin dengan terowongan tengah, naik ke dudukan jok belakang.
  const floor = (x: number, z: number) => {
    const az = Math.abs(z);
    const tunnel = 0.265 * (1 - smoothstep(0.11, 0.165, az));
    const kick = 0.225 * smoothstep(-0.62, -0.72, x);
    const beads = 0.006 * Math.max(0, Math.sin(az * 70)) * smoothstep(0.17, 0.2, az);
    return 0.225 + Math.max(tunnel * (1 - 0.1 * smoothstep(0, -0.9, x)), kick) + beads;
  };
  b.add('lantai', sheet(-1.1, 0.72, 0.7, 90, 81, floor), m.frame);
  b.add('karpet', sheet(-0.6, 0.6, 0.66, 40, 61, (x, z) => floor(x, z) + 0.012), m.carpet);
  b.add('lantai', sheet(-1.98, -1.42, 0.5, 20, 25, () => 0.45), m.frame);
  b.add('lantai', join([sym(box(1.5, 0.05, 0.07, 0.01).translate(-0.12, 0.205, 0.44)), box(0.09, 0.06, 1.36, 0.01).translate(-0.1, 0.205, 0), sym(box(0.09, 0.045, 0.5, 0.01).translate(-0.34, 0.255, 0.42))]), m.frame);

  b.pair('ambang-samping', plate([[0.68, 0.19], [0.755, 0.205], [0.768, 0.3], [0.745, 0.36], [0.69, 0.36]], 1.72, 0.004).rotateY(-Math.PI / 2).translate(-0.04, 0, 0), m.frame);

  // Dinding mesin
  const wall = [[-0.7, 0.24], [-0.17, 0.24], [-0.15, 0.5], [0.15, 0.5], [0.17, 0.24], [0.7, 0.24], [0.7, 0.72], [0.6, 0.835], [-0.6, 0.835], [-0.7, 0.72]] as P2[];
  const circle = (x: number, y: number, r: number) => Array.from({ length: 24 }, (_, i): P2 => [x + Math.cos((i / 24) * Math.PI * 2) * r, y + Math.sin((i / 24) * Math.PI * 2) * r]);
  b.add('dinding-mesin', join([plate(wall, 0.008, 0.002, [circle(-0.35, 0.52, 0.03)]).rotateY(Math.PI / 2).translate(0.745, 0, 0), box(0.1, 0.045, 1.24, 0.012).translate(0.79, 0.825, 0), ...[-0.5, 0, 0.5].map((z) => box(0.012, 0.16, 0.03, 0.004).translate(0.752, 0.68, z))]), m.frame);

  // Rel depan, menara strut, dan palang tumbukan
  b.pair('rel-depan', join([
    box(1.02, 0.1, 0.06, 0.008).translate(1.33, 0.43, 0.425), rod([0.86, 0.42, 0.425], [0.72, 0.24, 0.44], 0.04, 0.035, 8),
    tube([[0.78, 0.76, 0.69], [1.1, 0.75, 0.69], [1.45, 0.69, 0.66], [1.72, 0.6, 0.55]], 0.024, 30, 8),
  ]), m.frame);
  b.pair('menara-strut', join([
    lathe([[0.03, 0.0], [0.088, 0.0], [0.1, -0.012], [0.115, -0.19], [0.108, -0.19], [0.094, -0.016], [0.03, -0.008], [0.03, 0]], 36).translate(AXLE_F - 0.035, 0.79, 0.565),
    // Pelat apron menyambung menara ke rel depan.
    plate([[-0.2, 0.42], [0.2, 0.42], [0.13, 0.76], [-0.13, 0.76]], 0.01, 0.002).translate(AXLE_F - 0.035, 0, 0.462),
  ]), m.frame);
  b.add('palang-tumbukan', tube([[1.8, 0.45, -0.62], [1.9, 0.45, -0.4], [1.935, 0.45, 0], [1.9, 0.45, 0.4], [1.8, 0.45, 0.62]], 0.034, 40, 6), m.steel);
  b.add('palang-tumbukan', sym(box(0.09, 0.07, 0.07, 0.008).translate(1.85, 0.45, 0.42)), m.frame);

  // Rangka atap mengikuti kulit luar, 4,5 cm di bawahnya.
  const under = (x: number, z: number, d = 0.045) => [x, cabinHeight(x, z) - d, z];
  const rail = [[0.735, 0.34, 0.725], [0.74, 0.6, 0.735], [0.7, 0.8, 0.705], under(0.56, 0.7), under(0.36, 0.655), under(0.14, 0.61), under(-0.2, 0.6), under(-0.6, 0.585), under(-0.95, 0.54), under(-1.25, 0.49), [-1.5, topHeight(-1.5, 0.5) - 0.07, 0.5], [-1.74, 0.82, 0.55], [-1.88, 0.66, 0.53], [-1.93, 0.52, 0.5]];
  b.pair('rangka-atap', tube(rail, 0.021, 80, 8), m.frame);
  b.pair('rangka-atap', tube([[-0.64, 0.34, 0.735], [-0.64, 0.7, 0.745], [-0.635, 0.95, 0.69], under(-0.63, 0.59, 0.05)], 0.024, 36, 8), m.frame);
  for (const [x, w] of [[0.13, 0.6], [-0.35, 0.59], [-0.88, 0.55]]) {
    b.add('palang-atap', tube(Array.from({ length: 9 }, (_, i) => under(x, -w + (2 * w * i) / 8, 0.04)), 0.014, 30, 6), m.frame);
  }

  // Bagian belakang: rak, rumah roda, dan rel
  b.add('rak-belakang', join([box(0.36, 0.012, 1.0, 0.004).translate(-1.38, 0.87, 0), box(0.02, 0.4, 0.95, 0.004).rotateZ(0.3).translate(-1.24, 0.68, 0)]), m.frame);
  b.pair('rel-belakang', join([box(0.75, 0.08, 0.06, 0.008).translate(AXLE_R - 0.3, 0.44, 0.52), rod([AXLE_R + 0.08, 0.44, 0.52], [-0.88, 0.25, 0.55], 0.04, 0.036, 8), lathe([[0.02, 0], [0.07, 0], [0.08, -0.08], [0.072, -0.08], [0.062, -0.01], [0.02, -0.01]], 28).translate(AXLE_R - 0.075, 0.762, 0.47)]), m.frame);
  b.add('palang-belakang', tube([[-1.93, 0.52, -0.5], [-1.99, 0.52, -0.25], [-2.005, 0.52, 0], [-1.99, 0.52, 0.25], [-1.93, 0.52, 0.5]], 0.03, 36, 6), m.steel);
  return b.parts;
}
