import { TorusGeometry } from 'three';
import type { P2 } from '../geometry/math';
import { box, join, lathe, mirrorZ, plate, rod, roundOutline, spring, tube } from '../geometry/shapes';
import type { Materials } from '../materials';
import { PartBuilder, type PartMap } from './parts';
import { AXLE_F, AXLE_R, TYRE_RADIUS } from './spec';

const F = AXLE_F;
const R = AXLE_R;
const HY = TYRE_RADIUS;
const sym = (g: ReturnType<typeof join>) => join([g, mirrorZ(g)]);
const bush = (x: number, y: number, z: number, axis: 'x' | 'y' | 'z' = 'x') => {
  const h = 0.024;
  const d = axis === 'x' ? [h, 0, 0] : axis === 'y' ? [0, h, 0] : [0, 0, h];
  return rod([x - d[0], y - d[1], z - d[2]], [x + d[0], y + d[1], z + d[2]], 0.023, 0.023, 18);
};
/** Lengan pelat datar, digambar pada bidang x-z lalu diletakkan di ketinggian y. */
const flatArm = (p: P2[], y: number, t: number, holes: P2[][] = []) => plate(roundOutline(p, 5), t, 0.004, holes).rotateX(Math.PI / 2).translate(0, y, 0);

export function buildSuspension(m: Materials): PartMap {
  const b = new PartBuilder();
  const hub = lathe([[0, 0.05], [0.032, 0.05], [0.036, 0.03], [0.07, 0.03], [0.07, 0.016], [0.042, 0.012], [0.042, -0.045], [0, -0.045]], 36).rotateX(Math.PI / 2);

  // Depan: strut MacPherson
  const low = [F, 0.52, 0.615];
  const top = [F - 0.035, 0.785, 0.565];
  b.pair('strut-depan', join([rod([F + 0.003, 0.33, 0.632], low, 0.027, 0.025), rod(low, top, 0.0105), lathe([[0.02, 0], [0.074, 0.004], [0.078, 0.014], [0.024, 0.012]], 32).translate(low[0], low[1] + 0.02, low[2])]), m.armBlack);
  b.pair('strut-depan', spring([low[0] - 0.004, low[1] + 0.035, low[2] - 0.006], [top[0], top[1] - 0.02, top[2]], 0.062, 0.0062, 5.2), m.springPaint);
  b.pair('strut-depan', join([lathe([[0, 0.02], [0.03, 0.02], [0.072, 0.002], [0.078, -0.012], [0, -0.012]], 32).translate(top[0], top[1], top[2]), ...[0, 1, 2].map((i) => { const a = i * 2.094; const x = top[0] + Math.cos(a) * 0.056, z = top[2] + Math.sin(a) * 0.056; return rod([x, top[1], z], [x, top[1] + 0.026, z], 0.0045); })]), m.steel);

  b.pair('knuckle-depan', join([
    hub.clone().translate(F, HY, 0.655),
    plate(roundOutline([[-0.045, -0.1], [0.045, -0.1], [0.058, 0], [0.036, 0.13], [-0.036, 0.13], [-0.058, 0]], 5), 0.03, 0.006).translate(F, HY, 0.628),
    rod([F - 0.03, HY - 0.02, 0.62], [F - 0.14, HY - 0.03, 0.585], 0.014, 0.011),
  ]), m.cast);
  b.pair('lengan-bawah-depan', flatArm([[F - 0.035, 0.635], [F + 0.035, 0.635], [F + 0.05, 0.5], [F + 0.03, 0.34], [F - 0.05, 0.34], [F - 0.1, 0.41], [F - 0.3, 0.42], [F - 0.34, 0.36], [F - 0.385, 0.38], [F - 0.37, 0.46], [F - 0.15, 0.53]], 0.2, 0.02,
    [roundOutline([[F - 0.02, 0.54], [F + 0.015, 0.5], [F - 0.01, 0.43], [F - 0.07, 0.48]], 4)]), m.armBlack);
  b.pair('lengan-bawah-depan', join([bush(F - 0.01, 0.2, 0.345), bush(F - 0.355, 0.2, 0.385, 'y'), rod([F, 0.2, 0.625], [F, 0.245, 0.632], 0.017, 0.012)]), m.rubber);

  const barF: number[][] = [[F + 0.03, 0.255, 0.555], [F + 0.13, 0.25, 0.52], [F + 0.22, 0.235, 0.44], [F + 0.235, 0.232, 0.3], [F + 0.235, 0.232, 0], [F + 0.235, 0.232, -0.3], [F + 0.22, 0.235, -0.44], [F + 0.13, 0.25, -0.52], [F + 0.03, 0.255, -0.555]];
  b.add('stabilizer-depan', tube(barF, 0.0095, 90, 10), m.armBlack);
  b.add('stabilizer-depan', sym(join([rod([F + 0.03, 0.255, 0.562], [F + 0.018, 0.44, 0.585], 0.006), box(0.04, 0.036, 0.034).translate(F + 0.235, 0.232, 0.27)])), m.steel);

  b.add('rak-kemudi', join([rod([F - 0.14, 0.27, -0.33], [F - 0.14, 0.27, 0.33], 0.026, 0.026, 20), box(0.08, 0.075, 0.1, 0.015).translate(F - 0.14, 0.285, 0.22), rod([F - 0.14, 0.3, 0.3], [F - 0.22, 0.36, 0.31], 0.018)]), m.cast);
  // Batang kemudi menembus dinding mesin sampai ke setir kanan.
  b.add('rak-kemudi', join([sym(rod([F - 0.14, 0.27, 0.43], [F - 0.14, HY - 0.03, 0.585], 0.0085)), rod([F - 0.22, 0.36, 0.31], [0.74, 0.52, 0.35], 0.011), rod([0.74, 0.52, 0.35], [0.42, 0.7, 0.36], 0.014)]), m.steel);
  const boot = lathe(Array.from({ length: 17 }, (_, i): P2 => [(i % 2 ? 0.021 : 0.03) - i * 0.0004, i * 0.0068]), 24).rotateX(Math.PI / 2).translate(F - 0.14, 0.27, 0.325);
  b.add('rak-kemudi', sym(boot), m.rubber);

  b.add('subframe-depan', join([
    plate(roundOutline([[-0.4, 0], [-0.33, 0.045], [-0.2, 0.0], [0.2, 0.0], [0.33, 0.045], [0.4, 0], [0.33, -0.032], [0.2, -0.045], [-0.2, -0.045], [-0.33, -0.032]], 5), 0.1, 0.008).rotateY(Math.PI / 2).translate(F - 0.02, 0.205, 0),
    sym(box(0.38, 0.032, 0.055, 0.01).translate(F - 0.19, 0.185, 0.335)),
    box(0.05, 0.03, 0.66, 0.01).translate(F - 0.36, 0.178, 0),
  ]), m.iron);

  // Belakang: double wishbone
  b.pair('knuckle-belakang', join([
    hub.clone().translate(R, HY, 0.67),
    plate(roundOutline([[-0.05, -0.11], [0.05, -0.11], [0.056, 0], [0.03, 0.15], [-0.03, 0.15], [-0.056, 0]], 5), 0.032, 0.006).translate(R, HY, 0.64),
  ]), m.cast);
  b.pair('lengan-atas-belakang', tube([[R + 0.11, 0.455, 0.36], [R + 0.07, 0.468, 0.46], [R + 0.01, 0.466, 0.615], [R - 0.06, 0.468, 0.46], [R - 0.11, 0.455, 0.36]], 0.0145, 40, 10), m.armBlack);
  b.pair('lengan-atas-belakang', join([bush(R + 0.11, 0.455, 0.352), bush(R - 0.11, 0.455, 0.352), bush(R, 0.46, 0.625, 'y')]), m.rubber);
  b.pair('lengan-bawah-belakang', join([
    flatArm([[R - 0.03, 0.645], [R - 0.16, 0.6], [R - 0.2, 0.31], [R - 0.13, 0.3], [R - 0.055, 0.5], [R + 0.03, 0.645]], 0.205, 0.026),
    rod([R + 0.05, 0.215, 0.63], [R + 0.13, 0.215, 0.31], 0.012),
    rod([R + 0.05, 0.27, 0.635], [R + 0.42, 0.27, 0.56], 0.015),
  ]), m.armBlack);
  b.pair('lengan-bawah-belakang', join([bush(R - 0.165, 0.205, 0.3), bush(R + 0.13, 0.215, 0.305), bush(R + 0.43, 0.27, 0.558, 'z'), bush(R, 0.205, 0.645)]), m.rubber);
  const dl = [R - 0.12, 0.225, 0.52];
  const dt = [R - 0.075, 0.75, 0.47];
  const mid = [R - 0.1, 0.46, 0.498];
  b.pair('peredam-belakang', join([rod(dl, mid, 0.024, 0.023), rod(mid, dt, 0.009), lathe([[0.02, 0], [0.058, 0.004], [0.06, 0.012], [0.022, 0.012]], 32).translate(mid[0], mid[1] - 0.03, mid[2])]), m.armBlack);
  b.pair('peredam-belakang', spring([mid[0], mid[1] - 0.012, mid[2]], [dt[0], dt[1] - 0.015, dt[2]], 0.05, 0.0062, 5.5), m.springPaint);
  b.pair('peredam-belakang', lathe([[0, 0.018], [0.028, 0.018], [0.062, 0.002], [0.062, -0.012], [0, -0.012]], 32).translate(dt[0], dt[1], dt[2]), m.steel);

  const barR: number[][] = [[R - 0.1, 0.27, 0.5], [R - 0.2, 0.28, 0.47], [R - 0.27, 0.3, 0.38], [R - 0.275, 0.3, 0.2], [R - 0.275, 0.3, -0.2], [R - 0.27, 0.3, -0.38], [R - 0.2, 0.28, -0.47], [R - 0.1, 0.27, -0.5]];
  b.add('stabilizer-belakang', tube(barR, 0.0075, 80, 8), m.armBlack);
  b.add('stabilizer-belakang', sym(rod([R - 0.1, 0.27, 0.5], [R - 0.1, 0.215, 0.505], 0.006)), m.steel);

  b.add('subframe-belakang', join([
    sym(tube([[R + 0.31, 0.36, 0.44], [R + 0.17, 0.33, 0.35], [R, 0.34, 0.325], [R - 0.17, 0.33, 0.35], [R - 0.27, 0.36, 0.44]], 0.027, 40, 12)),
    box(0.075, 0.055, 0.68, 0.014).translate(R + 0.165, 0.33, 0), box(0.075, 0.055, 0.68, 0.014).translate(R - 0.195, 0.33, 0),
    sym(box(0.36, 0.022, 0.05, 0.008).translate(R - 0.02, 0.22, 0.29)), sym(box(0.05, 0.11, 0.03).translate(R - 0.17, 0.27, 0.3)), sym(box(0.05, 0.11, 0.03).translate(R + 0.13, 0.27, 0.3)),
    sym(box(0.05, 0.12, 0.03).translate(R + 0.11, 0.4, 0.335)), sym(box(0.05, 0.12, 0.03).translate(R - 0.11, 0.4, 0.335)),
  ]), m.iron);
  b.add('subframe-belakang', sym(join([new TorusGeometry(0.03, 0.01, 8, 20).rotateX(Math.PI / 2).translate(R + 0.31, 0.36, 0.45), new TorusGeometry(0.03, 0.01, 8, 20).rotateX(Math.PI / 2).translate(R - 0.27, 0.36, 0.45)])), m.rubber);
  return b.parts;
}
