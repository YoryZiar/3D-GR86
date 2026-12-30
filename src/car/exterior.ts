import { BoxGeometry, BufferGeometry, CylinderGeometry, Group, Mesh, RingGeometry, SphereGeometry, type Material } from 'three';
import type { P2 } from '../geometry/math';
import { join, lathe, mirrorZ, plate, roundOutline, tube } from '../geometry/shapes';
import { edges, merge, mirror, offset, reverse, split, toGeometry, withEdges, type Surface } from '../geometry/surface';
import type { Materials } from '../materials';
import type { PartMap } from './parts';
import { cutPanels, type PanelSet } from './panels';
import { buildShell, deckHeight, topHeight } from './shell';
import { AXLE_F, AXLE_R, SPEC, TYRE_RADIUS } from './spec';
import { buildWheel, wheelGeometries } from './wheels';

export function buildExterior(m: Materials): PartMap {
  const parts: PartMap = new Map();
  const p: PanelSet = cutPanels(buildShell());
  const group = (id: string) => { let g = parts.get(id); if (!g) { g = new Group(); g.name = id; parts.set(id, g); } return g; };
  const add = (id: string, g: BufferGeometry, mat: Material, shadow = true, inner = g) => {
    const mesh = new Mesh(g, mat);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    group(id).add(mesh);
    // Sisi dalam panel bercat memakai warna gelap, seperti bagian dalam yang tertutup trim.
    if (mat === m.paint) { const back = new Mesh(inner, m.primer); back.receiveShadow = true; group(id).add(back); }
    return mesh;
  };
  const both = (s: Surface) => merge(s, mirror(s));
  const EDGE = 0.014;

  // Dinding tepi panel bercat ikut warna gelap sisi dalam, supaya celah antarpanel tidak memantulkan langit.
  const outer = (s: Surface, mat: Material, edge: number) => (edge && mat !== m.paint ? withEdges(s, edge) : s);
  const inside = (s: Surface, mat: Material, edge: number) => (mat === m.paint ? toGeometry(merge(s, reverse(edges(s, edge)))) : undefined);

  /** Panel tengah menjadi satu part, panel samping menjadi part kanan dan kiri. */
  const centre = (id: string, s: Surface, mat: Material, edge = EDGE, shadow = true) => add(id, toGeometry(both(outer(s, mat, edge))), mat, shadow, inside(both(s), mat, edge));
  const pair = (id: string, s: Surface, mat: Material, edge = EDGE, shadow = true) => {
    const e = outer(s, mat, edge);
    add(`${id}-kanan`, toGeometry(e), mat, shadow, inside(s, mat, edge));
    add(`${id}-kiri`, toGeometry(mirror(e)), mat, shadow, inside(mirror(s), mat, edge));
  };
  const pairGeo = (id: string, g: BufferGeometry, mat: Material, shadow = true) => {
    add(`${id}-kanan`, g, mat, shadow);
    add(`${id}-kiri`, mirrorZ(g), mat, shadow);
  };

  centre('kap', p.hood, m.paint);
  centre('atap', p.roof, m.paint);
  centre('bagasi', p.trunk, m.paint);
  centre('bumper-depan', p.bumperFront, m.paint);
  centre('bumper-belakang', p.bumperRear, m.paint);
  centre('diffuser', offset(p.diffuser, 0.018), m.blackPlastic);
  centre('cowl', offset(p.cowl, 0.012), m.blackPlastic, 0);
  pair('fender-depan', p.fenderFront, m.paint);
  pair('fender-depan', offset(p.fenderVent, 0.012), m.blackPlastic);
  pair('pintu', p.door, m.paint);
  pair('panel-belakang', p.quarter, m.paint);
  pair('sill', p.sill, m.blackGloss);
  pair('panel-belakang', offset(p.trim, 0.003), m.blackGloss, 0.006);

  centre('kaca-depan', offset(p.windshield, 0.003), m.glass, 0.005, false);
  centre('kaca-belakang', offset(p.rearGlass, 0.003), m.glass, 0.005, false);
  pair('kaca-pintu', offset(p.doorGlass, 0.004), m.glass, 0.004, false);
  pair('kaca-samping', offset(p.quarterGlass, 0.004), m.glass, 0.004, false);
  // Bingkai hitam di tepi kaca depan dan belakang.
  for (const [id, s] of [['kaca-depan', p.windshield], ['kaca-belakang', p.rearGlass]] as const) {
    const inner = split(s, (x, y, z) => frit(id, x, y, z), 0)[1];
    centre(id, offset(inner, 0.0055), m.blackGloss, 0, false);
  }

  // Grille: jaring heksagonal di atas rongga gelap.
  add('grille', toGeometry(both(offset(p.grille, 0.035)), (_x, y, z) => [z * 22, y * 22]), m.grille);
  centre('grille', offset(p.grille, 0.075), m.void, 0);
  centre('grille', withEdges(offset(split(p.grille, (_x, y, z) => grilleRim(y, z), 0)[1], 0.004), 0.08), m.blackGloss, 0);
  pair('bumper-depan', offset(p.intake, 0.004), m.blackPlastic);
  // part kanan dan kiri dari ventilasi sudut disatukan ke bumper
  for (const s of ['kanan', 'kiri']) { const g = parts.get(`bumper-depan-${s}`)!; group('bumper-depan').add(...g.children); parts.delete(`bumper-depan-${s}`); }

  buildLights(p, m, add, pair, pairGeo);

  // Spion
  const cap = new SphereGeometry(1, 32, 20);
  // Dari bola ke bentuk bersudut tumpul.
  bend(cap, (x, y, z) => [x, y, z].map((v) => Math.sign(v) * Math.abs(v) ** 0.78));
  cap.scale(0.075, 0.07, 0.108);
  bend(cap, (x, y, z) => [x < 0 ? Math.max(x, -0.03) : x * (1 - 0.25 * Math.abs(z / 0.105)), y * (1 - 0.18 * (z / 0.105)), z]);
  cap.translate(0.42, 0.975, 0.905);
  pairGeo('spion', cap, m.blackGloss);
  pairGeo('spion', new SphereGeometry(1, 24, 16).scale(0.003, 0.055, 0.09).translate(0.388, 0.975, 0.908), m.chrome);
  pairGeo('spion', tube([[0.44, 0.905, 0.79], [0.435, 0.925, 0.84], [0.425, 0.95, 0.875]], 0.017, 12, 10), m.blackPlastic);

  // Gagang pintu
  pairGeo('pintu', plate(roundOutline([[-0.105, 0.004], [-0.085, 0.015], [0, 0.018], [0.085, 0.013], [0.105, 0], [0.085, -0.011], [0, -0.013], [-0.085, -0.01]]), 0.008, 0.005).translate(-0.46, 0.742, sideZ(p.door, -0.46, 0.742) + 0.008), m.paint);

  // Wiper
  const wiper = (x0: number, z0: number, x1: number, z1: number) => {
    const pts = Array.from({ length: 8 }, (_, i) => { const t = i / 7; const x = x0 + (x1 - x0) * t; const z = z0 + (z1 - z0) * t; return [x, topHeight(x, z) + 0.014, z]; });
    return tube(pts, 0.0055, 24, 6);
  };
  add('wiper', join([wiper(0.83, 0.42, 0.745, -0.18), wiper(0.84, -0.12, 0.7, -0.6)]), m.blackPlastic);

  // Emblem polos: oval tanpa logo.
  const oval = (rx: number, ry: number) => lathe([[0, 0.006], [0.85, 0.005], [1, 0]], 40).scale(rx, 1, ry);
  add('kap', oval(0.034, 0.05).rotateZ(-0.62).translate(2.006, deckHeight(2.006, 0) + 0.005, 0), m.chrome);
  add('bagasi', oval(0.034, 0.05).rotateZ(Math.PI / 2).translate(-2.006, 0.82, 0), m.chrome);

  // Antena sirip
  const fin = plate(roundOutline([[-0.085, 0], [-0.075, 0.042], [-0.045, 0.038], [0.02, 0.012], [0.07, 0]]), 0.014, 0.006);
  add('atap', fin.translate(-0.83, topHeight(-0.83, 0), 0), m.paint);

  // Pelat nomor kosong
  add('bumper-belakang', new BoxGeometry(0.008, 0.115, 0.34).translate(-2.09, 0.54, 0), m.plate);

  // Ujung knalpot
  const tip = lathe([[0.046, 0], [0.05, 0.004], [0.05, 0.13], [0.044, 0.13], [0.044, 0.006], [0.046, 0]], 40).rotateZ(-Math.PI / 2).translate(-2.105, 0.31, 0.45);
  add('ujung-knalpot', join([tip, mirrorZ(tip)]), m.chrome);
  const plug = new CylinderGeometry(0.044, 0.044, 0.004, 32).rotateZ(Math.PI / 2).translate(-2.03, 0.31, 0.45);
  add('ujung-knalpot', join([plug, mirrorZ(plug)]), m.void);

  // Ruang roda
  for (const [id, cx] of [['ruang-roda-depan', AXLE_F], ['ruang-roda-belakang', AXLE_R]] as const) {
    const liner = new CylinderGeometry(SPEC.archRadius + 0.012, SPEC.archRadius + 0.012, 0.355, 48, 1, true, -Math.PI * 0.62, Math.PI * 1.24)
      .rotateX(Math.PI / 2).rotateZ(Math.PI).translate(cx, 0.322, 0.6775);
    const wall = new RingGeometry(0.13, SPEC.archRadius + 0.012, 40, 1, -Math.PI * 0.12, Math.PI * 1.24).translate(cx, 0.322, 0.5);
    pairGeo(id, join([liner, wall]), m.blackPlastic);
  }

  addWheels(m, parts);
  return parts;
}

function frit(id: string, x: number, _y: number, z: number): number {
  const az = Math.abs(z);
  if (id === 'kaca-depan') {
    const lo = 0.755 - 0.42 * az * az;
    return Math.max(x - lo, 0.225 - x, az - (0.545 + 0.17 * (x - 0.2) / 0.5));
  }
  return Math.max(-1.42 + 0.35 * az * az - x, x + 0.975, az - 0.46);
}

function grilleRim(y: number, z: number): number {
  const az = Math.abs(z);
  const half = 0.44 + 0.055 * Math.max(0, 1 - Math.abs(y - 0.33) / 0.17);
  return Math.max(az - half, y - 0.488, 0.268 - y);
}

type Add = (id: string, g: BufferGeometry, mat: Material, shadow?: boolean) => Mesh;
type Pair = (id: string, s: Surface, mat: Material, edge?: number, shadow?: boolean) => void;

function buildLights(p: PanelSet, m: Materials, _add: Add, pair: Pair, pairGeo: (id: string, g: BufferGeometry, mat: Material, shadow?: boolean) => void) {
  pair('lampu-depan', p.headlight, m.lens, 0.003, false);
  pair('lampu-depan', withEdges(offset(p.headlight, 0.05), -0.046), m.blackPlastic, 0);
  // Lampu jalan siang berbentuk L: garis bawah lalu naik di sisi luar.
  const on = (pts: P2[], depth: number) => pts.map(([z, y]) => { const q = nearest(p.headlight, z, y); return [q[0] - depth * 0.9, q[1] - depth * 0.35, q[2]]; });
  pairGeo('lampu-depan', tube(on([[0.47, 0.618], [0.56, 0.612], [0.655, 0.636], [0.7, 0.668], [0.722, 0.72]], 0.02), 0.0055, 40, 8), m.lampOn, false);
  for (const [z, y] of [[0.545, 0.668], [0.635, 0.698]] as P2[]) {
    const [q] = on([[z, y]], 0.045);
    pairGeo('lampu-depan', new SphereGeometry(0.027, 24, 16).scale(0.7, 1, 1).translate(q[0], q[1], q[2]), m.chrome, false);
    pairGeo('lampu-depan', new SphereGeometry(0.019, 20, 14).translate(q[0] + 0.012, q[1] + 0.003, q[2]), m.lampOn, false);
  }

  pair('lampu-belakang', p.taillight, m.tailLens, 0.003, false);
  pair('lampu-belakang', withEdges(offset(p.taillight, 0.05), -0.046), m.blackPlastic, 0);
  const back = (pts: P2[]) => pts.map(([z, y]) => { const q = nearest(p.taillight, z, y); return [q[0] + 0.012, q[1], q[2] - 0.004]; });
  // Garis menyala berbentuk C.
  pairGeo('lampu-belakang', tube(back([[0.46, 0.862], [0.6, 0.866], [0.7, 0.864], [0.728, 0.84], [0.69, 0.79], [0.6, 0.757], [0.46, 0.742]]), 0.0075, 56, 8), m.tailOn, false);
}

/** Titik permukaan terdekat pada proyeksi depan (z, y). */
function nearest(s: Surface, z: number, y: number): number[] {
  let best = 0, bd = Infinity;
  for (let i = 0; i < s.pos.length; i += 3) {
    const d = (s.pos[i + 2] - z) ** 2 + (s.pos[i + 1] - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return [s.pos[best], y, z];
}

function sideZ(s: Surface, x: number, y: number): number {
  let best = 0, bd = Infinity;
  for (let i = 0; i < s.pos.length; i += 3) {
    const d = (s.pos[i] - x) ** 2 + (s.pos[i + 1] - y) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return s.pos[best + 2];
}

function bend(g: BufferGeometry, f: (x: number, y: number, z: number) => number[]) {
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const [x, y, z] = f(a.getX(i), a.getY(i), a.getZ(i)); a.setXYZ(i, x, y, z); }
  g.computeVertexNormals();
}

function addWheels(m: Materials, parts: PartMap) {
  const F = wheelGeometries(SPEC.discFront);
  const Rr = wheelGeometries(SPEC.discRear);
  for (const [pos, x, track, geo, ang] of [
    ['depan', AXLE_F, SPEC.trackFront, F, Math.PI * 0.95], ['belakang', AXLE_R, SPEC.trackRear, Rr, 0.1],
  ] as const) {
    for (const side of ['kanan', 'kiri'] as const) {
      const right = side === 'kanan';
      const w = buildWheel(geo, m, right ? ang : Math.PI - ang);
      for (const [k, name] of [['tyre', 'ban'], ['rim', 'velg'], ['disc', 'cakram'], ['caliper', 'kaliper']] as const) {
        const o = new Group();
        const inner = w[k];
        inner.position.set(x, TYRE_RADIUS, (right ? 1 : -1) * (track / 2));
        if (!right) inner.rotation.y = Math.PI;
        o.add(inner);
        o.name = `${name}-${pos}-${side}`;
        parts.set(o.name, o);
      }
    }
  }
}
