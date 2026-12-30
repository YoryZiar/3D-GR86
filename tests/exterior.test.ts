import { Box3, Mesh, type Group } from 'three';
import { beforeAll, expect, test, vi } from 'vitest';
import { buildExterior } from '../src/car/exterior';
import { AXLE_F, SPEC, TYRE_RADIUS } from '../src/car/spec';
import { createMaterials } from '../src/materials';

let parts: Map<string, Group>;
beforeAll(() => {
  // Node tidak punya canvas; tekstur tidak dipakai dalam uji bentuk.
  const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  parts = buildExterior(createMaterials());
});

const BODY = ['kap', 'bumper-depan', 'bumper-belakang', 'bagasi', 'pintu-kanan', 'pintu-kiri', 'fender-depan-kanan', 'fender-depan-kiri', 'panel-belakang-kanan', 'panel-belakang-kiri'];

test('geometri tidak kosong dan tidak berisi NaN', () => {
  for (const [id, g] of parts) {
    g.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const p = o.geometry.attributes.position.array;
      expect(p.length, id).toBeGreaterThan(0);
      expect(p.every(Number.isFinite), id).toBe(true);
    });
  }
});

test('ukuran bodi sesuai spesifikasi dalam 1%', () => {
  const b = new Box3();
  for (const id of BODY) b.expandByObject(parts.get(id)!);
  const roof = new Box3();
  roof.expandByObject((parts.get('atap')!.children[0] as Mesh));
  expect(Math.abs((b.max.x - b.min.x) / SPEC.length - 1)).toBeLessThan(0.01);
  expect(Math.abs((b.max.z - b.min.z) / SPEC.width - 1)).toBeLessThan(0.01);
  expect(Math.abs(roof.max.y / SPEC.height - 1)).toBeLessThan(0.01);
});

test('ban menyentuh tanah dan tidak menembus fender', () => {
  const tyre = new Box3().setFromObject(parts.get('ban-depan-kanan')!);
  expect(tyre.min.y).toBeCloseTo(0, 2);
  expect(tyre.max.z).toBeLessThan(SPEC.width / 2);
  const fender = (parts.get('fender-depan-kanan')!.children[0] as Mesh).geometry.attributes.position;
  let min = Infinity;
  for (let i = 0; i < fender.count; i++) {
    if (fender.getZ(i) > 0.7) min = Math.min(min, Math.hypot(fender.getX(i) - AXLE_F, fender.getY(i) - TYRE_RADIUS));
  }
  expect(min).toBeGreaterThan(TYRE_RADIUS);
});
