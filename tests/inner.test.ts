import { Mesh, Vector3 } from 'three';
import { beforeAll, expect, test, vi } from 'vitest';
import { buildCar, type Part } from '../src/car';
import { topHeight } from '../src/car/shell';
import { createMaterials } from '../src/materials';

let car: Map<string, Part>;
beforeAll(() => {
  const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  car = buildCar(createMaterials());
});

test('semua part dalam muat di bawah kulit bodi', () => {
  const bad: Record<string, string> = {};
  const v = new Vector3();
  for (const p of car.values()) {
    if (p.system === 'bodi' || /^(ban|velg|cakram|kaliper)-/.test(p.id)) continue;
    let worst = 0;
    let at = '';
    p.group.updateMatrixWorld(true);
    p.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld);
        if (!Number.isFinite(v.x + v.y + v.z)) throw new Error(`NaN di ${p.id}`);
        const over = Math.max(v.y - topHeight(v.x, v.z), Math.abs(v.z) - 0.8, 0.12 - v.y, v.x - 2.05, -2.08 - v.x);
        if (over > worst) { worst = over; at = `${(over * 1000).toFixed(0)} mm di ${v.toArray().map((n) => n.toFixed(2))}`; }
      }
    });
    if (worst > 0.002) bad[p.id] = at;
  }
  expect(bad).toEqual({});
});

test('jumlah part yang bisa dipilih', () => {
  const n: Record<string, number> = {};
  for (const p of car.values()) n[p.system] = (n[p.system] ?? 0) + 1;
  console.log(JSON.stringify(n), car.size);
  expect(car.size).toBeGreaterThanOrEqual(60);
});
