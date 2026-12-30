import { BoxGeometry, BufferGeometry, CylinderGeometry, Group, Mesh, TorusGeometry } from 'three';
import type { P2 } from '../geometry/math';
import { join, lathe, plate, roundOutline } from '../geometry/shapes';
import type { Materials } from '../materials';
import { SPEC, TYRE_RADIUS } from './spec';

const R = SPEC.tyre.rim / 2;
const W = SPEC.tyre.width;

function tyreGeometry(): BufferGeometry {
  const T = TYRE_RADIUS;
  const h = W / 2;
  const prof: P2[] = [
    [R - 0.004, -h + 0.022], [R + 0.01, -h + 0.008], [R + 0.03, -h], [R + 0.055, -h + 0.004], [T - 0.016, -h + 0.014], [T - 0.005, -h + 0.026],
  ];
  // Empat alur memanjang di telapak.
  for (const c of [-0.052, -0.018, 0.018, 0.052]) {
    prof.push([T, c - 0.0055], [T - 0.007, c - 0.0045], [T - 0.007, c + 0.0045], [T, c + 0.0055]);
  }
  prof.push([T - 0.005, h - 0.026], [T - 0.016, h - 0.014], [R + 0.055, h - 0.004], [R + 0.03, h], [R + 0.01, h - 0.008], [R - 0.004, h - 0.022]);
  return lathe(prof, 80).rotateX(Math.PI / 2);
}

function rimGeometry(): BufferGeometry {
  const h = W / 2;
  const barrel = lathe([
    [R + 0.004, h - 0.012], [R + 0.006, h - 0.02], [R - 0.012, h - 0.024], [R - 0.022, h - 0.05], [R - 0.03, 0], [R - 0.022, -h + 0.05],
    [R - 0.012, -h + 0.024], [R + 0.006, -h + 0.02], [R - 0.002, -h + 0.014], [R - 0.018, -h + 0.03], [R - 0.036, 0], [R - 0.03, h - 0.05], [R - 0.016, h - 0.016], [R + 0.004, h - 0.012],
  ], 64).rotateX(Math.PI / 2);
  const parts: BufferGeometry[] = [barrel];
  // Sepuluh palang tunggal, melebar di pangkal dan di ujung.
  const spoke = roundOutline([[0.045, 0.017], [0.09, 0.0125], [0.15, 0.0105], [0.198, 0.013], [0.214, 0.02], [0.214, -0.02], [0.198, -0.013], [0.15, -0.0105], [0.09, -0.0125], [0.045, -0.017]], 2);
  for (let i = 0; i < 10; i++) {
    const g = plate(spoke, 0.02, 0.004);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const r = p.getX(k);
      p.setZ(k, p.getZ(k) + 0.066 + 0.026 * ((r - 0.05) / 0.17) ** 2);
    }
    g.computeVertexNormals();
    parts.push(g.rotateZ((i / 10) * Math.PI * 2));
  }
  parts.push(lathe([[0.0, 0.082], [0.028, 0.082], [0.032, 0.078], [0.036, 0.074], [0.066, 0.078], [0.074, 0.07], [0.074, 0.03], [0.0, 0.03]], 40).rotateX(Math.PI / 2));
  return join(parts);
}

function discGeometry(d: number): BufferGeometry {
  const r = d / 2;
  const face = (z: number) => lathe([[r * 0.6, z - 0.004], [r, z - 0.004], [r, z + 0.004], [r * 0.6, z + 0.004], [r * 0.6, z - 0.004]], 72).rotateX(Math.PI / 2);
  const parts: BufferGeometry[] = [face(0.009), face(-0.009), lathe([[0.03, 0.045], [0.078, 0.045], [0.08, 0.012], [r * 0.62, 0.012], [r * 0.62, 0.004], [0.03, 0.004]], 48).rotateX(Math.PI / 2)];
  for (let i = 0; i < 36; i++) parts.push(new BoxGeometry(r * 0.36, 0.004, 0.011).translate(r * 0.79, 0, 0).rotateZ((i / 36) * Math.PI * 2));
  return join(parts);
}

function caliperGeometry(d: number): BufferGeometry {
  const r = d / 2;
  const arc: P2[] = [];
  const a = 0.48;
  for (let i = 0; i <= 12; i++) { const t = -a + (2 * a * i) / 12; arc.push([Math.cos(t) * (r + 0.022), Math.sin(t) * (r + 0.022)]); }
  for (let i = 12; i >= 0; i--) { const t = -a * 0.85 + (2 * a * 0.85 * i) / 12; arc.push([Math.cos(t) * (r - 0.045), Math.sin(t) * (r - 0.045)]); }
  const bridge = arc.map(([x, y]) => [Math.max(x, r * 0.86 + 0.012), y] as P2);
  return join([
    plate(arc, 0.026, 0.004).translate(0, 0, 0.034), plate(arc, 0.034, 0.004).translate(0, 0, -0.04), plate(bridge, 0.06, 0.002),
    new CylinderGeometry(0.026, 0.026, 0.03, 24).rotateX(Math.PI / 2).translate(r - 0.018, 0, -0.066),
  ]);
}

export interface WheelParts { tyre: BufferGeometry; rim: BufferGeometry; disc: BufferGeometry; caliper: BufferGeometry; nuts: BufferGeometry }

export function wheelGeometries(discDiameter: number): WheelParts {
  const nuts = join(Array.from({ length: 5 }, (_, i) => new CylinderGeometry(0.0095, 0.0095, 0.02, 6).rotateX(Math.PI / 2).translate(0.05, 0, 0.078).rotateZ((i / 5) * Math.PI * 2)));
  return { tyre: tyreGeometry(), rim: rimGeometry(), disc: discGeometry(discDiameter), caliper: caliperGeometry(discDiameter), nuts };
}

/** Roda menghadap +Z. Untuk sisi kiri, putar 180 derajat pada sumbu Y. */
export function buildWheel(g: WheelParts, m: Materials, caliperAngle: number): Record<'tyre' | 'rim' | 'disc' | 'caliper', Group> {
  const wrap = (...meshes: Mesh[]) => { const o = new Group(); for (const x of meshes) { x.castShadow = x.receiveShadow = true; o.add(x); } return o; };
  const cal = new Mesh(g.caliper, m.caliper);
  cal.rotation.z = caliperAngle;
  const cap = new Mesh(new TorusGeometry(0.024, 0.002, 8, 32).translate(0, 0, 0.083), m.steel);
  return { tyre: wrap(new Mesh(g.tyre, m.rubber)), rim: wrap(new Mesh(g.rim, m.rim), new Mesh(g.nuts, m.steel), cap), disc: wrap(new Mesh(g.disc, m.steel)), caliper: wrap(cal) };
}
