import { beforeAll, expect, test, vi } from 'vitest';
import { Box3 } from 'three';
import { buildCar, type Part } from '../src/car';
import { moveOf, offsetAt } from '../src/car/registry';
import { ENTRIES, partInfo } from '../src/data/parts';
import { createMaterials } from '../src/materials';

let car: Map<string, Part>;
beforeAll(() => {
  const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  car = buildCar(createMaterials());
});

test('setiap part punya nama unik, fungsi, dan arah urai', () => {
  const names = new Set<string>();
  const used = new Set<string>();
  for (const p of car.values()) {
    const i = partInfo(p.id);
    expect(i.use.length).toBeGreaterThan(20);
    expect(names.has(i.label), i.label).toBe(false);
    names.add(i.label);
    used.add(i.base);
    expect(offsetAt(moveOf(p.id, p.system), 0)).toEqual([0, 0, 0].map((v) => expect.closeTo(v)));
  }
  const unused = Object.keys(ENTRIES).filter((k) => !used.has(k) && k !== 'velg' && k !== 'kaliper');
  expect(unused).toEqual([]);
});

test('part terurai tidak menembus tanah dan guardrail', () => {
  for (const p of car.values()) {
    const m = moveOf(p.id, p.system);
    const b = new Box3().setFromObject(p.group);
    for (const e of [0.25, 0.5, 0.75, 1]) {
      const o = offsetAt(m, e);
      expect(b.min.y + o[1], p.id).toBeGreaterThan(-0.005);
      expect(b.min.z + o[2], p.id).toBeGreaterThan(-3.15);
    }
  }
});
