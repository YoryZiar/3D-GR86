import type { BufferGeometry } from 'three';
import type { P2 } from '../geometry/math';
import { box, join, lathe, mirrorZ, pillow, rod, tube } from '../geometry/shapes';
import type { Materials } from '../materials';
import { PartBuilder, type PartMap } from './parts';
import { AXLE_R, TYRE_RADIUS } from './spec';

const sym = (g: BufferGeometry) => join([g, mirrorZ(g)]);
const alongX = (g: BufferGeometry) => g.rotateZ(-Math.PI / 2);
const boot = (r0: number, r1: number, len: number): P2[] => Array.from({ length: 15 }, (_, i): P2 => { const t = i / 14; return [(r0 + (r1 - r0) * t) * (i % 2 ? 0.86 : 1), t * len]; });

export function buildDrivetrain(m: Materials): PartMap {
  const b = new PartBuilder();

  // Transmisi manual enam percepatan, membujur di dalam terowongan.
  const gearbox: BufferGeometry[] = [
    alongX(lathe([[0, 0], [0.036, 0], [0.042, 0.05], [0.062, 0.07], [0.066, 0.22], [0.084, 0.235], [0.086, 0.42], [0.1, 0.44], [0.15, 0.6], [0.158, 0.605], [0.158, 0.625], [0, 0.625]], 44)).translate(0.265, 0.385, 0),
    box(0.17, 0.05, 0.12, 0.012).translate(0.6, 0.3, 0),
  ];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; gearbox.push(box(0.17, 0.008, 0.02, 0.002).rotateZ(0.3).translate(0.775, 0.132, 0).rotateX(a).translate(0, 0.385, 0)); }
  for (let i = 0; i < 6; i++) gearbox.push(alongX(lathe([[0.06, 0], [0.072, 0], [0.072, 0.007], [0.06, 0.007]], 32)).translate(0.35 + i * 0.024, 0.385, 0));
  b.add('transmisi', join(gearbox), m.cast);
  b.add('transmisi', join([box(0.07, 0.022, 0.36, 0.006).translate(0.42, 0.29, 0), box(0.1, 0.03, 0.08, 0.008).translate(0.34, 0.455, 0)]), m.armBlack);

  // Poros kopel dua bagian dengan bantalan tengah
  const a0 = [0.262, 0.385, 0], a1 = [-0.42, 0.35, 0], a2 = [-1.1, 0.325, 0];
  b.add('poros-kopel', join([rod(a0, a1, 0.032, 0.032, 24), rod(a1, a2, 0.032, 0.032, 24)]), m.steel);
  b.add('poros-kopel', join([a0, a1, a2].flatMap(([x, y]) => [rod([x - 0.03, y, 0], [x + 0.03, y, 0], 0.045, 0.045, 24), rod([x, y - 0.045, 0], [x, y + 0.045, 0], 0.012), rod([x, y, -0.045], [x, y, 0.045], 0.012)])), m.iron);
  b.add('poros-kopel', join([box(0.05, 0.03, 0.17, 0.008).translate(-0.33, 0.4, 0), alongX(lathe([[0.034, 0], [0.056, 0], [0.056, 0.03], [0.034, 0.03]], 28)).translate(-0.345, 0.355, 0)]), m.rubber);

  // Diferensial Torsen
  const R = AXLE_R, Y = TYRE_RADIUS;
  const diff: BufferGeometry[] = [
    pillow(0.2, 0.2, 0.23, 3, 14).translate(R - 0.015, Y, 0), alongX(lathe([[0, 0], [0.085, 0], [0.06, 0.06], [0.044, 0.13], [0, 0.13]], 36)).translate(R + 0.04, Y, 0),
    sym(rod([R, Y, 0.09], [R, Y, 0.155], 0.05, 0.043, 28)), box(0.05, 0.04, 0.34, 0.01).translate(R - 0.11, Y + 0.03, 0),
  ];
  for (const y of [-0.05, -0.017, 0.017, 0.05]) diff.push(box(0.05, 0.008, 0.18, 0.002).translate(R - 0.112, Y + y - 0.02, 0));
  b.add('diferensial', join(diff), m.cast);

  b.pair('poros-roda-belakang', rod([R, Y, 0.16], [R, Y, 0.635], 0.0135, 0.0135, 18), m.steel);
  b.pair('poros-roda-belakang', join([lathe(boot(0.046, 0.02, 0.08), 26).rotateX(Math.PI / 2).translate(R, Y, 0.18), lathe(boot(0.02, 0.046, 0.08), 26).rotateX(Math.PI / 2).translate(R, Y, 0.53)]), m.rubber);

  // Header di bawah mesin, digabung menjadi satu pipa
  const header: BufferGeometry[] = [];
  for (const [x, dx] of [[1.04, 0], [1.22, 0.05]]) header.push(tube([[x, 0.31, 0.27], [x, 0.225, 0.26], [x - 0.02, 0.185, 0.17], [0.96 + dx, 0.172, 0.05], [0.88, 0.172, 0.015]], 0.019, 34, 12));
  b.add('header', sym(join(header)), m.exhaust);
  b.add('header', alongX(lathe([[0.024, 0], [0.036, 0.02], [0.05, 0.05], [0.05, 0.17], [0.036, 0.2], [0.026, 0.225]], 32)).translate(0.665, 0.172, 0), m.steel);

  b.add('knalpot', join([
    tube([[0.67, 0.172, 0], [0.45, 0.178, 0.03], [0.1, 0.185, 0.1], [-0.4, 0.185, 0.12], [-0.85, 0.185, 0.12], [-1.15, 0.165, 0.14], [-1.42, 0.17, 0.16], [-1.62, 0.26, 0.12], [-1.72, 0.31, 0.08]], 0.027, 100, 14),
    alongX(lathe([[0.027, 0], [0.058, 0.02], [0.062, 0.05], [0.062, 0.3], [0.058, 0.33], [0.027, 0.35]], 32)).translate(-0.72, 0.186, 0.12),
  ]), m.exhaust);
  b.add('knalpot', deform4(pillow(0.24, 0.17, 0.84, 5, 14)).translate(-1.83, 0.325, 0), m.steel);
  b.add('knalpot', sym(rod([-1.93, 0.312, 0.38], [-2.035, 0.31, 0.45], 0.028, 0.04, 24)), m.steel);

  // Tangki di depan poros belakang, berbentuk pelana di atas kopel
  b.add('tangki', join([sym(pillow(0.3, 0.2, 0.36, 6, 12).translate(-0.93, 0.36, 0.27)), pillow(0.28, 0.07, 0.3, 6, 10).translate(-0.93, 0.445, 0)]), m.blackPlastic);
  b.add('tangki', join([sym(box(0.32, 0.004, 0.03, 0.001).translate(-0.93, 0.257, 0.27)), tube([[-0.98, 0.42, 0.42], [-1.0, 0.56, 0.52], [-1.12, 0.68, 0.64], [-1.2, 0.735, 0.78]], 0.021, 30, 10)]), m.steel);
  return b.parts;
}

/** Peredam belakang sedikit menyempit di bagian bawah. */
function deform4(g: BufferGeometry): BufferGeometry {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setX(i, p.getX(i) * (1 + p.getY(i) * 1.6));
  return g;
}
