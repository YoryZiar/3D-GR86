import { PlaneGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { clamp, smoothstep, type P2 } from '../geometry/math';
import { box, deform, join, lathe, mirrorZ, pillow, plate, rod, roundOutline, tube } from '../geometry/shapes';
import { gridSurface, toGeometry } from '../geometry/surface';
import type { Materials } from '../materials';
import { PartBuilder, type PartMap } from './parts';

// Setir kanan, sesuai pasar Jepang.
const DRIVER = 0.36;

export function buildInterior(m: Materials): PartMap {
  const b = new PartBuilder();
  seats(b, m);
  dashboard(b, m);
  steering(b, m);
  consoleAndControls(b, m);
  doorCards(b, m);
  return b.parts;
}

function seats(b: PartBuilder, m: Materials) {
  // Digambar di titik asal: x ke depan, dudukan di y = 0.
  const lean = 0.36;
  const back = (g: BufferGeometry) => g.rotateZ(lean).translate(-0.2, 0.05, 0);
  const shell = join([
    deform(pillow(0.5, 0.13, 0.5, 4, 12), (x, y, z) => [x, y + 0.05 * smoothstep(0.15, 0.25, Math.abs(z)) + 0.03 * smoothstep(0, 0.25, x), z]),
    back(deform(pillow(0.13, 0.66, 0.49, 4, 14), (x, y, z) => {
      const up = clamp((y + 0.33) / 0.66);
      const w = 1 - 0.22 * smoothstep(0.62, 1, up);
      return [x + 0.075 * smoothstep(0.13, 0.24, Math.abs(z)) * (1 - smoothstep(0.6, 0.95, up)), y, z * w];
    }).translate(0, 0.35, 0)),
    back(pillow(0.1, 0.17, 0.27, 3.5, 10).translate(0.015, 0.765, 0)),
  ]);
  const inner = join([
    pillow(0.43, 0.06, 0.28, 5, 10).translate(0.02, 0.052, 0),
    ...[0, 1, 2, 3].map((i) => back(pillow(0.05, 0.118, 0.265, 5, 8).translate(0.052, 0.13 + i * 0.122, 0))),
  ]);
  const seams = join([1, -1].flatMap((s) => [
    tube([[-0.18, 0.082, 0.148 * s], [0, 0.083, 0.148 * s], [0.2, 0.086, 0.148 * s]], 0.003, 12, 5),
    back(tube([[0.072, 0.07, 0.142 * s], [0.074, 0.3, 0.142 * s], [0.066, 0.6, 0.138 * s]], 0.003, 16, 5)),
  ]));
  const rails = join([1, -1].flatMap((s) => [box(0.46, 0.03, 0.035, 0.004).translate(0, -0.105, 0.19 * s), box(0.05, 0.05, 0.04, 0.006).translate(0.17, -0.075, 0.19 * s), box(0.05, 0.05, 0.04, 0.006).translate(-0.17, -0.075, 0.19 * s)]));
  for (const [side, z] of [['kanan', DRIVER], ['kiri', -DRIVER]] as const) {
    const at = (g: BufferGeometry) => g.clone().translate(-0.3, 0.385, z);
    b.add(`jok-depan-${side}`, at(shell), m.leather).add(`jok-depan-${side}`, at(inner), m.suede);
    b.add(`jok-depan-${side}`, at(seams), m.accent).add(`jok-depan-${side}`, at(rails), m.iron);
  }
  const rear = (z: number) => join([
    deform(pillow(0.4, 0.13, 0.44, 5, 10), (x, y, w) => [x, y + 0.03 * smoothstep(0, 0.2, x) - 0.02 * (1 - smoothstep(0, 0.16, Math.abs(w))), w]).translate(-0.9, 0.53, z),
    pillow(0.11, 0.45, 0.45, 5, 10).rotateZ(0.5).translate(-1.13, 0.735, z),
  ]);
  b.add('jok-belakang', join([rear(0.27), rear(-0.27)]), m.leather);
  b.add('jok-belakang', join([0.27, -0.27].flatMap((z) => [pillow(0.05, 0.32, 0.24, 5, 8).rotateZ(0.5).translate(-1.082, 0.745, z), pillow(0.28, 0.04, 0.24, 5, 8).translate(-0.88, 0.587, z)])), m.suede);
}

function dashboard(b: PartBuilder, m: Materials) {
  // Penampang dasbor pada bidang x-y, dibuat selebar kabin lalu ujungnya ditekuk mengikuti kaca depan.
  const prof = roundOutline([[0.7, 0.835], [0.56, 0.868], [0.42, 0.855], [0.365, 0.805], [0.385, 0.745], [0.41, 0.68], [0.43, 0.6], [0.5, 0.54], [0.66, 0.55], [0.71, 0.68]], 5);
  const wrap = (x: number, y: number, z: number) => [x - 0.16 * z * z - 0.02, y - 0.05 * z * z, z];
  const loop = [...prof, prof[0]];
  const loft = toGeometry(gridSurface(Array.from({ length: 41 }, (_, i) => loop.map(([x, y]) => wrap(x, y, -0.69 + (i * 1.38) / 40)))), (_x, y, z) => [z * 5, y * 5]);
  const cap = deform(plate(prof, 0.002).translate(0, 0, 0.689), wrap);
  b.add('dasbor', loft, m.softTouch).add('dasbor', join([cap, mirrorZ(cap)]), m.softTouch);
  // Lis lurus mendatar, ciri dasbor GR86
  b.add('dasbor', deform(box(0.02, 0.05, 1.3, 0.006).translate(0.392, 0.735, 0), wrap), m.blackGloss);
  b.add('dasbor', deform(tube([[0.38, 0.763, -0.65], [0.38, 0.763, 0], [0.38, 0.763, 0.65]], 0.003, 24, 6), wrap), m.accent);
  const vent = (z: number, w: number) => join([box(0.03, 0.062, w, 0.01).translate(0.365, 0.795, z), ...[-0.016, 0, 0.016].map((y) => box(0.034, 0.003, w * 0.84, 0.001).translate(0.36, 0.795 + y, z))]);
  b.add('dasbor', deform(join([vent(0.59, 0.1), vent(-0.59, 0.1), vent(0.135, 0.075), vent(-0.135, 0.075)]), wrap), m.blackPlastic);

  // Kelopak instrumen
  b.add('instrumen', deform(pillow(0.17, 0.1, 0.36, 4, 14), (x, y, z) => [x, y * (y < 0 ? 0.6 : 1) - z * z * 0.5, z]).translate(0.4, 0.865, DRIVER), m.softTouch);
  b.add('instrumen', box(0.012, 0.115, 0.25, 0.006).rotateZ(-0.22).translate(0.325, 0.845, DRIVER), m.blackGloss);
  b.add('instrumen', new PlaneGeometry(0.21, 0.105).rotateY(-Math.PI / 2).rotateZ(-0.22).translate(0.3165, 0.846, DRIVER), m.cluster);

  // Layar tengah
  b.add('layar-tengah', box(0.022, 0.125, 0.215, 0.008).rotateZ(-0.12).translate(0.352, 0.8, 0), m.blackGloss);
  b.add('layar-tengah', new PlaneGeometry(0.185, 0.104).rotateY(-Math.PI / 2).rotateZ(-0.12).translate(0.3395, 0.801, 0), m.nav);
  // Tiga kenop pengatur suhu
  const knob = (z: number) => lathe([[0, 0.024], [0.019, 0.024], [0.022, 0.018], [0.023, 0], [0, 0]], 28).rotateZ(Math.PI / 2 - 0.15).translate(0.346, 0.665, z);
  b.add('panel-ac', join([box(0.03, 0.065, 0.24, 0.01).rotateZ(-0.12).translate(0.361, 0.665, 0), ...[-0.08, 0, 0.08].map(knob)]), m.blackPlastic);
  b.add('panel-ac', join([-0.08, 0, 0.08].map((z) => new TorusGeometry(0.023, 0.002, 8, 32).rotateY(Math.PI / 2).rotateZ(-0.15).translate(0.344, 0.665, z))), m.steel);
  b.add('panel-ac', join([-0.06, -0.03, 0, 0.03, 0.06].map((z) => box(0.02, 0.03, 0.02, 0.004).translate(0.37, 0.605, z))), m.steel);
}

function steering(b: PartBuilder, m: Materials) {
  const place = (g: BufferGeometry) => g.rotateZ(-0.42).translate(0.17, 0.785, DRIVER);
  const R = 0.181;
  // Lingkar setir digambar pada bidang y-z, menghadap pengemudi (-x).
  const rim = Array.from({ length: 40 }, (_, i) => { const a = (i / 40) * Math.PI * 2; return [0, Math.max(Math.sin(a) * R, -R * 0.96), Math.cos(a) * R]; });
  b.add('setir', place(tube(rim, 0.0155, 90, 14, true)), m.leather);
  const spoke = (p: P2[], z = 0.018) => plate(roundOutline(p, 4), z, 0.004).rotateY(Math.PI / 2).translate(0.018, 0, 0);
  b.add('setir', place(join([
    spoke([[0.03, 0.03], [0.1, 0.022], [0.176, 0.016], [0.176, -0.016], [0.1, -0.026], [0.03, -0.03]]), spoke([[-0.03, 0.03], [-0.1, 0.022], [-0.176, 0.016], [-0.176, -0.016], [-0.1, -0.026], [-0.03, -0.03]]),
    spoke([[-0.03, -0.02], [-0.022, -0.1], [-0.024, -0.17], [0.024, -0.17], [0.022, -0.1], [0.03, -0.02]]),
  ])), m.armBlack);
  b.add('setir', place(pillow(0.05, 0.115, 0.125, 3.2, 12).translate(0.004, 0, 0)), m.leather);
  b.add('setir', place(lathe([[0, 0.003], [0.02, 0.002], [0.023, 0]], 32).rotateZ(Math.PI / 2).scale(1, 0.72, 1).translate(-0.0225, 0.005, 0)), m.chrome);
  b.add('setir', place(join([rod([0.02, 0, 0], [0.17, 0, 0], 0.034, 0.045, 24), rod([0.07, 0.01, 0.02], [0.065, 0.045, 0.2], 0.0065), rod([0.07, 0.01, -0.02], [0.065, 0.045, -0.2], 0.0065)])), m.blackPlastic);
}

function consoleAndControls(b: PartBuilder, m: Materials) {
  const side = roundOutline([[0.42, 0.6], [0.3, 0.56], [0.12, 0.53], [-0.1, 0.525], [-0.2, 0.56], [-0.55, 0.565], [-0.6, 0.53], [-0.6, 0.4], [0.42, 0.4]], 4);
  b.add('konsol', plate(side, 0.19, 0.012), m.softTouch);
  b.add('konsol', box(0.3, 0.008, 0.17, 0.003).rotateZ(0.05).translate(0.07, 0.541, 0), m.blackGloss);
  b.add('konsol', pillow(0.33, 0.035, 0.17, 5, 8).translate(-0.39, 0.578, 0), m.leather);

  b.add('tuas-transmisi', deform(lathe([[0.048, 0], [0.05, 0.006], [0.036, 0.03], [0.02, 0.062], [0.011, 0.078]], 28), (x, y, z) => [x * (1 + 0.07 * Math.cos(6 * Math.atan2(z, x))), y, z * (1 + 0.07 * Math.cos(6 * Math.atan2(z, x)))]).translate(0.1, 0.54, 0), m.leather);
  b.add('tuas-transmisi', join([rod([0.1, 0.61, 0], [0.09, 0.665, 0], 0.006), new TorusGeometry(0.05, 0.004, 8, 36).rotateX(Math.PI / 2).translate(0.1, 0.545, 0)]), m.steel);
  b.add('tuas-transmisi', lathe([[0, 0.05], [0.014, 0.05], [0.021, 0.042], [0.022, 0.026], [0.014, 0.006], [0.009, 0], [0, 0]], 28).translate(0.089, 0.662, 0), m.leather);

  b.add('rem-tangan', rod([-0.16, 0.555, 0.055], [0.0, 0.625, 0.055], 0.0135, 0.0155, 20), m.leather);
  b.add('rem-tangan', rod([0.0, 0.625, 0.055], [0.014, 0.631, 0.055], 0.0085), m.steel);

  // Pedal: kopling, rem, gas, dan pijakan kaki
  const pad = (z: number, w: number, h: number, y: number) => box(0.012, h, w, 0.004).rotateZ(-0.5).translate(0.585, y, z);
  b.add('pedal', join([pad(0.27, 0.062, 0.062, 0.385), pad(0.365, 0.072, 0.058, 0.39), pad(0.462, 0.046, 0.15, 0.36), pad(0.165, 0.055, 0.16, 0.35)]), m.steel);
  const studs: BufferGeometry[] = [];
  for (const [z, w, h, y] of [[0.27, 2, 2, 0.385], [0.365, 3, 2, 0.39], [0.462, 1, 5, 0.36]]) for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
    const dy = (j - (h - 1) / 2) * 0.026;
    studs.push(rod([0.582 + dy * 0.48, y + dy * 0.88, z + (i - (w - 1) / 2) * 0.024], [0.572 + dy * 0.48, y + dy * 0.88 - 0.004, z + (i - (w - 1) / 2) * 0.024], 0.006, 0.006, 10));
  }
  b.add('pedal', join(studs), m.rubber);
  b.add('pedal', join([0.27, 0.365].map((z) => tube([[0.592, 0.39, z], [0.65, 0.47, z], [0.665, 0.58, z]], 0.008, 16, 8)).concat(tube([[0.592, 0.4, 0.462], [0.65, 0.5, 0.462], [0.665, 0.6, 0.462]], 0.006, 16, 8))), m.iron);
}

function doorCards(b: PartBuilder, m: Materials) {
  const card = roundOutline([[0.42, 0.85], [0.56, 0.68], [0.58, 0.42], [0.5, 0.3], [-0.25, 0.3], [-0.45, 0.38], [-0.58, 0.58], [-0.585, 0.76], [-0.55, 0.865], [0, 0.862]], 5);
  b.pair('panel-pintu', plate(card, 0.022, 0.008).translate(0, 0, 0.742), m.softTouch);
  b.pair('panel-pintu', deform(pillow(0.5, 0.055, 0.07, 5, 12), (x, y, z) => [x, y + 0.03 * x, z]).translate(-0.12, 0.635, 0.705), m.leather);
  b.pair('panel-pintu', join([pillow(0.62, 0.1, 0.025, 5, 10).translate(-0.05, 0.745, 0.727)]), m.suede);
  b.pair('panel-pintu', join([lathe([[0.078, 0], [0.084, 0.004], [0.084, 0.01], [0.07, 0.012], [0, 0.004]], 36).rotateX(-Math.PI / 2).translate(0.36, 0.46, 0.733), box(0.46, 0.09, 0.05, 0.015).translate(-0.02, 0.385, 0.718)]), m.blackPlastic);
  b.pair('panel-pintu', tube([[0.2, 0.735, 0.712], [0.17, 0.74, 0.7], [0.09, 0.738, 0.7], [0.07, 0.733, 0.712]], 0.006, 20, 8), m.chrome);
}
