import { catmull, polySdf, type P2 } from '../geometry/math';
import { split, type Field, type Surface } from '../geometry/surface';
import { AXLE_F, AXLE_R, SPEC } from './spec';
import { deckHeight } from './shell';

/** Poligon membulat: sudut dihaluskan dengan Catmull. */
const soft = (p: P2[]) => polySdf(catmull(p, 8, true) as P2[]);
const and = (...f: Field[]): Field => (x, y, z) => Math.max(...f.map((g) => g(x, y, z)));

const side = (p: P2[], round = false): Field => { const s = round ? soft(p) : polySdf(p); return (x, y) => s(x, y); };
const face = (p: P2[], round = false): Field => { const s = round ? soft(p) : polySdf(p); return (_x, y, z) => s(z, y); };
const plan = (p: P2[], round = false): Field => { const s = round ? soft(p) : polySdf(p); return (x, _y, z) => s(x, z); };
const front = (x0: number): Field => (x) => x0 - x;
const behind = (x0: number): Field => (x) => x - x0;
const outer = (z0: number): Field => (_x, _y, z) => z0 - z;
const above = (dy: number): Field => (x, y, z) => deckHeight(x, z) + dy - y;

const arch = (cx: number): Field => and((x, y) => Math.hypot(x - cx, y - 0.322) - SPEC.archRadius, outer(0.45));

const GRILLE: P2[] = [[-0.5, 0.505], [0, 0.515], [0.455, 0.505], [0.515, 0.33], [0.47, 0.25], [0, 0.245], [-0.5, 0.245]];
const CORNER: P2[] = [[0.595, 0.515], [0.80, 0.555], [0.80, 0.47], [0.725, 0.43], [0.78, 0.26], [0.61, 0.25], [0.635, 0.40]];
const HEADLIGHT: P2[] = [[0.455, 0.662], [0.6, 0.73], [0.7, 0.772], [0.765, 0.79], [0.762, 0.715], [0.735, 0.652], [0.7, 0.632], [0.56, 0.596], [0.425, 0.588], [0.42, 0.606]];
const TAIL: P2[] = [[0.445, 0.892], [0.62, 0.9], [0.8, 0.915], [0.8, 0.865], [0.735, 0.785], [0.68, 0.745], [0.6, 0.722], [0.385, 0.702]];
const HOOD: P2[] = [
  [0.955, -0.4], [0.955, 0], [0.93, 0.3], [0.865, 0.55], [0.79, 0.7], [0.83, 0.752], [1.1, 0.758], [1.45, 0.742], [1.6, 0.69],
  [1.75, 0.585], [1.875, 0.44], [1.93, 0.25], [1.95, 0], [1.95, -0.4],
];
const WINDSHIELD: P2[] = [[0.165, -0.3], [0.165, 0], [0.178, 0.47], [0.2, 0.56], [0.27, 0.608], [0.6, 0.706], [0.668, 0.68], [0.755, 0.42], [0.812, 0], [0.812, -0.3]];
const COWL: P2[] = [[0.79, -0.3], [0.79, 0], [0.72, 0.42], [0.6, 0.67], [0.62, 0.77], [0.8, 0.77], [0.88, 0.55], [0.96, 0.3], [0.99, 0], [0.99, -0.3]];
const DOOR_GLASS: P2[] = [[-0.6, 0.912], [-0.632, 1.198], [-0.32, 1.222], [-0.08, 1.2], [0.12, 1.128], [0.46, 0.925], [0.47, 0.905]];
const QUARTER_GLASS: P2[] = [[-0.645, 0.918], [-0.677, 1.192], [-0.84, 1.142], [-1.03, 1.045], [-0.975, 0.97]];
const DOOR: P2[] = [
  [0.5, 0.96], [0.64, 0.8], [0.7, 0.62], [0.715, 0.42], [0.69, 0.285], [0.62, 0.236], [0.4, 0.222], [-0.25, 0.235], [-0.45, 0.29],
  [-0.58, 0.42], [-0.665, 0.58], [-0.68, 0.74], [-0.605, 0.93], [-0.6, 0.97],
];
const REAR_GLASS: P2[] = [[-0.93, -0.3], [-0.93, 0], [-0.925, 0.47], [-0.97, 0.53], [-1.38, 0.5], [-1.47, 0.42], [-1.52, 0], [-1.52, -0.3]];
const ROOF: P2[] = [[0.15, -0.3], [0.15, 0], [0.16, 0.5], [0.1, 0.578], [-0.3, 0.592], [-0.75, 0.575], [-0.9, 0.52], [-0.915, 0], [-0.915, -0.3]];
const TRUNK_TOP: P2[] = [[-1.555, -0.3], [-1.555, 0], [-1.53, 0.4], [-1.57, 0.53], [-1.8, 0.56], [-2.2, 0.56], [-2.2, -0.3]];
const TRUNK_BACK: P2[] = [[-0.4, 1.1], [0.6, 1.1], [0.52, 0.9], [0.425, 0.905], [0.39, 0.7], [0.36, 0.655], [-0.4, 0.655]];
const DIFFUSER: P2[] = [[-0.7, 0.37], [0.29, 0.37], [0.34, 0.415], [0.56, 0.415], [0.64, 0.335], [0.7, 0.2], [0.7, 0.1], [-0.7, 0.1]];
const VENT: P2[] = [[0.755, 0.62], [0.835, 0.64], [0.805, 0.5], [0.735, 0.33], [0.725, 0.45]];

// Seluruh bukaan kaca samping plus karet di sekelilingnya.
const DLO: P2[] = [[-0.98, 0.95], [-1.052, 1.047], [-0.85, 1.157], [-0.66, 1.212], [-0.32, 1.237], [-0.07, 1.214], [0.13, 1.14], [0.5, 0.92], [0.5, 0.888], [-0.6, 0.896]];

const GAP = 0.0045;

export interface PanelSet { [name: string]: Surface }

/** Urutan penting: setiap potongan mengambil bagiannya, sisanya diteruskan ke potongan berikutnya. */
export function cutPanels(shell: Surface): PanelSet {
  const out: PanelSet = {};
  let rest = shell;
  const take = (name: string, field: Field, gap = GAP) => {
    const [a, b] = split(rest, field, gap);
    out[name] = a;
    rest = b;
  };
  take('_archF', arch(AXLE_F), 0);
  take('_archR', arch(AXLE_R), 0);
  take('grille', and(face(GRILLE), front(1.8)), 0.002);
  take('intake', and(face(CORNER), front(1.6)), 0.002);
  take('headlight', and(face(HEADLIGHT), front(1.53)), 0.004);
  take('taillight', and(face(TAIL), behind(-1.62)), 0.004);
  take('windshield', and(plan(WINDSHIELD, true), above(-0.01)), 0.003);
  take('hood', plan(HOOD));
  take('cowl', plan(COWL), 0.002);
  take('doorGlass', and(side(DOOR_GLASS, false), outer(0.5)), 0.003);
  take('quarterGlass', and(side(QUARTER_GLASS, false), outer(0.45)), 0.003);
  take('trim', and(side(DLO), outer(0.45)), 0.002);
  take('rearGlass', and(plan(REAR_GLASS, true), above(-0.05)), 0.003);
  take('roof', and(plan(ROOF, true), above(0.1)));
  take('door', and(side(DOOR, true), outer(0.6), (x, y, z) => y - deckHeight(x, z) - 0.05));
  take('fenderVent', and(side(VENT, true), outer(0.6)), 0.002);
  const trunk = plan(TRUNK_TOP), back = face(TRUNK_BACK);
  const lidTop = and(trunk, (_x, y) => 0.9 - y);
  const lidBack = and(behind(-1.85), back);
  take('trunk', (x, y, z) => Math.min(lidTop(x, y, z), lidBack(x, y, z)));
  take('diffuser', and(face(DIFFUSER), behind(-1.75)), 0.002);
  take('bumperFront', and((x, y) => 1.665 + (y - 0.6) * 0.3 - x, (_x, y) => y - 0.78));
  take('bumperRear', and((x, y) => x + 1.6 - (y - 0.6) * 0.3, (_x, y) => y - 0.735));
  take('sill', and((_x, y) => y - 0.232, (x) => Math.abs(x) - 1.0));
  take('fenderFront', and(front(0.42), (x, y, z) => (x > 0.8 ? -1 : y - deckHeight(x, z) - 0.02)));
  out.quarter = rest;
  return out;
}
