import type { BufferGeometry } from 'three';
import type { P2 } from '../geometry/math';
import { beltPath, box, deform, join, lathe, mirrorZ, pillow, plate, rod, roundOutline, tube } from '../geometry/shapes';
import type { Materials } from '../materials';
import { PartBuilder, type PartMap } from './parts';

// Poros engkol berada di sepanjang sumbu X. Silinder mendatar ke kanan dan kiri.
const CX = 1.13;
const CY = 0.395;
const FRONT = 1.36;
const sym = (g: BufferGeometry) => join([g, mirrorZ(g)]);
const alongX = (g: BufferGeometry) => g.rotateZ(-Math.PI / 2);
const bolt = (x: number, y: number, z: number, axis: 'x' | 'y' | 'z', r = 0.006) =>
  rod([x, y, z], [x + (axis === 'x' ? 0.01 : 0), y + (axis === 'y' ? 0.01 : 0), z + (axis === 'z' ? Math.sign(z) * 0.01 : 0)], r, r, 6);

export function buildEngine(m: Materials): PartMap {
  const b = new PartBuilder();

  // Blok terbelah dua di garis tengah, dengan rusuk penguat.
  const half: BufferGeometry[] = [box(0.4, 0.2, 0.15, 0.02).translate(CX, CY, 0.078)];
  for (let i = 0; i < 6; i++) half.push(box(0.01, 0.216, 0.15, 0.003).translate(CX - 0.17 + i * 0.068, CY, 0.08));
  half.push(box(0.36, 0.17, 0.08, 0.012).translate(CX, CY, 0.18));
  b.add('blok-mesin', sym(join(half)), m.cast);
  b.add('blok-mesin', join([box(0.41, 0.23, 0.012, 0.004).translate(CX, CY, 0), alongX(lathe([[0, 0], [0.145, 0], [0.15, 0.02], [0.15, 0.03], [0, 0.03]], 48)).translate(CX - 0.23, CY, 0)]), m.iron);
  b.add('blok-mesin', join([rod([CX + 0.12, CY - 0.1, 0.06], [CX + 0.12, CY - 0.19, 0.06], 0.036, 0.034, 28)]), m.blackGloss);

  // Kepala silinder dan tutup klep, sedikit bergeser karena batang piston berselang-seling.
  for (const [side, s, dx] of [['kanan', 1, 0.012], ['kiri', -1, -0.012]] as const) {
    const flip = (g: BufferGeometry) => (s === 1 ? g : mirrorZ(g));
    b.add(`kepala-silinder-${side}`, flip(join([box(0.37, 0.19, 0.075, 0.012).translate(CX + dx, CY, 0.258), ...[-0.15, -0.05, 0.05, 0.15].map((o) => box(0.012, 0.2, 0.06, 0.003).translate(CX + dx + o, CY, 0.258))])), m.cast);
    b.add(`kepala-silinder-${side}`, flip(join([
      box(0.365, 0.085, 0.07, 0.022).translate(CX + dx, CY + 0.052, 0.328), box(0.365, 0.085, 0.07, 0.022).translate(CX + dx, CY - 0.05, 0.328),
      box(0.35, 0.03, 0.05, 0.008).translate(CX + dx, CY, 0.318),
    ])), m.armBlack);
    const bolts: BufferGeometry[] = [];
    for (const y of [-0.096, 0.098]) for (const x of [-0.165, -0.055, 0.055, 0.165]) bolts.push(bolt(CX + dx + x, CY + y, 0.3, 'z'));
    for (const x of [-0.09, 0.09]) bolts.push(rod([CX + dx + x, CY, 0.33], [CX + dx + x, CY, 0.372], 0.017, 0.015, 18));
    b.add(`kepala-silinder-${side}`, flip(join(bolts)), m.steel);
  }

  // Tutup rantai waktu di depan mesin
  const cover = roundOutline([[-0.34, 0.075], [-0.24, 0.1], [-0.1, 0.125], [0.1, 0.125], [0.24, 0.1], [0.34, 0.075], [0.34, -0.08], [0.2, -0.105], [0.08, -0.13], [-0.08, -0.13], [-0.2, -0.105], [-0.34, -0.08]], 5);
  b.add('tutup-rantai', join([plate(cover, 0.022, 0.004).rotateY(Math.PI / 2).translate(FRONT - 0.018, CY, 0),
    ...cover.filter((_, i) => i % 5 === 0).map(([z, y]) => bolt(FRONT - 0.004, CY + y * 0.9, z * 0.95, 'x'))]), m.cast);

  b.add('karter-oli', join([
    deform(box(0.34, 0.085, 0.34, 0.02), (x, y, z) => [x, y, z * (y < 0 ? 0.8 : 1)]).translate(CX - 0.01, CY - 0.145, 0),
    ...[-0.06, 0, 0.06].map((z) => box(0.3, 0.012, 0.008, 0.003).translate(CX - 0.01, CY - 0.191, z)),
  ]), m.iron);

  // Intake: plenum di atas blok, empat saluran turun ke kepala silinder.
  const runners: BufferGeometry[] = [];
  for (const x of [-0.1, 0.075]) runners.push(tube([[CX + x, 0.66, 0.05], [CX + x, 0.668, 0.13], [CX + x, 0.635, 0.21], [CX + x, 0.56, 0.25], [CX + x, 0.485, 0.262]], 0.025, 28, 14));
  b.add('intake', sym(join(runners)), m.cast);
  b.add('intake', join([pillow(0.31, 0.105, 0.17, 4, 12).translate(CX, 0.675, 0), ...[-0.09, -0.03, 0.03, 0.09].map((x) => box(0.012, 0.012, 0.13, 0.004).translate(CX + x, 0.726, 0)), sym(box(0.29, 0.02, 0.07, 0.006).translate(CX, CY + 0.103, 0.262))]), m.blackPlastic);
  b.add('intake', alongX(lathe([[0.034, 0], [0.042, 0], [0.042, 0.055], [0.034, 0.055]], 28)).translate(CX + 0.15, 0.675, 0), m.cast);
  b.add('intake', sym(tube([[CX - 0.13, 0.535, 0.215], [CX, 0.54, 0.215], [CX + 0.13, 0.535, 0.215]], 0.0075, 12, 8)), m.steel);

  // Kotak filter udara dan salurannya
  b.add('filter-udara', join([pillow(0.24, 0.15, 0.22, 6, 10).translate(1.52, 0.575, -0.36), box(0.25, 0.014, 0.23, 0.005).translate(1.52, 0.59, -0.36), tube([[1.64, 0.6, -0.36], [1.71, 0.63, -0.34], [1.78, 0.635, -0.3]], 0.03, 16, 12)]), m.blackPlastic);
  const duct: BufferGeometry[] = [tube([[CX + 0.2, 0.675, 0], [1.41, 0.672, -0.02], [1.47, 0.655, -0.13], [1.49, 0.62, -0.27]], 0.036, 36, 16)];
  b.add('filter-udara', join(duct), m.rubber);

  // Perangkat sabuk
  const pulley = (r: number, z: number, y: number, x = FRONT + 0.03) => alongX(lathe([[0, -0.012], [r * 0.55, -0.012], [r * 0.6, -0.004], [r * 0.86, -0.004], [r, -0.013], [r, 0.013], [r * 0.86, 0.006], [r * 0.3, 0.006], [r * 0.3, 0.014], [0, 0.014]], 40)).translate(x, y, z);
  const P: [number, number, number][] = [[0, CY, 0.07], [0.19, CY + 0.19, 0.032], [-0.2, CY + 0.17, 0.055], [0.02, CY + 0.155, 0.034]];
  b.add('sabuk-puli', join(P.map(([z, y, r]) => pulley(r, z, y))), m.armBlack);
  const loop = beltPath([P[0], P[1], P[2]]);
  const outer = beltPath([P[0], P[1], P[2]], 0.005);
  // Bidang (z, y) diputar ke bidang tegak lurus sumbu X; z berbalik tanda.
  b.add('sabuk-puli', plate(outer.map(([z, y]) => [-z, y] as P2), 0.022, 0, [loop.map(([z, y]) => [-z, y] as P2)]).rotateY(Math.PI / 2).translate(FRONT + 0.03, 0, 0), m.rubber);

  const alt: BufferGeometry[] = [alongX(lathe([[0, 0], [0.05, 0], [0.064, 0.014], [0.066, 0.05], [0.064, 0.09], [0.05, 0.106], [0, 0.106]], 36)).translate(FRONT - 0.1, CY + 0.19, 0.19)];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; alt.push(box(0.03, 0.006, 0.012, 0.002).translate(0, 0.064, 0).rotateX(a).translate(FRONT - 0.022, CY + 0.19, 0.19)); }
  b.add('alternator', join(alt), m.cast);
  b.add('alternator', alongX(lathe([[0.04, 0], [0.0665, 0], [0.0665, 0.03], [0.04, 0.03]], 36)).translate(FRONT - 0.07, CY + 0.19, 0.19), m.copper);
  b.add('kompresor-ac', join([alongX(lathe([[0, 0], [0.046, 0], [0.055, 0.012], [0.055, 0.13], [0.06, 0.135], [0.06, 0.155], [0, 0.155]], 32)).translate(FRONT - 0.145, CY + 0.17, -0.2), box(0.06, 0.04, 0.05).translate(FRONT - 0.08, CY + 0.222, -0.2)]), m.cast);

  // Radiator dan kipas
  b.add('radiator', box(0.026, 0.36, 0.62, 0.004).translate(1.765, 0.435, 0), m.iron);
  const fins: BufferGeometry[] = [];
  for (let i = 0; i < 26; i++) fins.push(box(0.03, 0.0035, 0.6, 0.001).translate(1.765, 0.27 + i * 0.0132, 0));
  b.add('radiator', join(fins), m.steel);
  b.add('radiator', join([sym(box(0.045, 0.38, 0.036, 0.01).translate(1.765, 0.435, 0.32)), rod([1.765, 0.61, 0.16], [1.765, 0.645, 0.16], 0.024, 0.024, 20)]), m.blackPlastic);
  const fan = (z: number) => {
    const g: BufferGeometry[] = [alongX(lathe([[0.136, -0.018], [0.145, -0.018], [0.145, 0.018], [0.136, 0.018], [0.136, -0.018]], 44)), alongX(lathe([[0, -0.02], [0.038, -0.02], [0.042, 0.02], [0, 0.02]], 28))];
    for (let i = 0; i < 7; i++) g.push(deform(box(0.005, 0.1, 0.05, 0.002), (x, y, w) => [x + w * (0.55 - y * 2.4), y, w * (0.8 + y * 3)]).translate(0, 0.084, 0).rotateX((i / 7) * Math.PI * 2));
    return join(g).translate(1.715, 0.435, z);
  };
  b.add('kipas-radiator', join([fan(0.155), fan(-0.155)]), m.blackPlastic);
  const ring = (z: number) => Array.from({ length: 40 }, (_, i): P2 => { const t = (i / 40) * Math.PI * 2; return [-z + Math.cos(t) * 0.145, Math.sin(t) * 0.145]; });
  b.add('kipas-radiator', plate([[-0.31, -0.17], [0.31, -0.17], [0.31, 0.17], [-0.31, 0.17]], 0.012, 0.002, [ring(0.155), ring(-0.155)]).rotateY(Math.PI / 2).translate(1.738, 0.435, 0), m.blackPlastic);
  b.add('selang-pendingin', join([
    tube([[1.745, 0.575, 0.29], [1.66, 0.6, 0.31], [1.5, 0.565, 0.3], [1.4, 0.52, 0.25], [1.3, 0.505, 0.14]], 0.018, 40, 12),
    tube([[1.745, 0.3, -0.29], [1.64, 0.285, -0.3], [1.5, 0.27, -0.22], [1.38, 0.29, -0.1]], 0.018, 40, 12),
  ]), m.rubber);

  // Aki di pojok kanan belakang ruang mesin
  b.add('aki', box(0.17, 0.17, 0.23, 0.008).translate(0.92, 0.655, 0.5), m.batteryCase);
  b.add('aki', join([box(0.174, 0.022, 0.234, 0.006).translate(0.92, 0.745, 0.5), box(0.03, 0.012, 0.25, 0.003).translate(0.92, 0.762, 0.5)]), m.blackPlastic);
  b.add('aki', join([rod([0.965, 0.75, 0.425], [0.965, 0.776, 0.425], 0.009), rod([0.965, 0.75, 0.575], [0.965, 0.776, 0.575], 0.009)]), m.steel);
  b.add('aki', tube([[0.965, 0.772, 0.425], [1.0, 0.77, 0.36], [1.09, 0.7, 0.3], [1.22, 0.62, 0.24]], 0.007, 30, 8), m.accent);
  return b.parts;
}
