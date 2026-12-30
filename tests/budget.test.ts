import { Box3, Mesh } from 'three';
import { beforeAll, expect, test, vi } from 'vitest';
import { buildCar, type Part } from '../src/car';
import { CarBatch, lighten } from '../src/car/assemble';
import { simplifierReady } from '../src/geometry/simplify';
import { createMaterials } from '../src/materials';

let raw: Map<string, Part>;
let car: Map<string, Part>;
let batch: CarBatch;
const tris = (p: Part) => { let n = 0; p.group.traverse((o) => { if (o instanceof Mesh) n += (o.geometry.index ?? o.geometry.attributes.position).count / 3; }); return n; };
beforeAll(async () => {
  const ctx = new Proxy({}, { get: () => () => undefined, set: () => true });
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ctx }) });
  await simplifierReady;
  const m = createMaterials();
  raw = buildCar(m);
  const t = performance.now();
  car = lighten(raw, m);
  batch = new CarBatch(car, m.glass, m.primer);
  console.log('ringankan', Math.round(performance.now() - t), 'ms');
});

test('mobil muat di anggaran segitiga dan panggilan gambar', () => {
  const sys: Record<string, number> = {};
  for (const p of car.values()) sys[p.system] = (sys[p.system] ?? 0) + tris(p);
  const total = Object.values(sys).reduce((a, b) => a + b, 0);
  console.log(JSON.stringify(sys), total, 'batch', batch.group.children.length, [...car.values()].sort((a, b) => tris(b) - tris(a)).slice(0, 14).map((p) => `${p.id}:${tris(p)}/${tris(raw.get(p.id)!)}`).join(' '));
  let cast = 0;
  for (const p of car.values()) p.group.traverse((o) => { if (o instanceof Mesh && o.castShadow) cast += o.geometry.index!.count / 3; });
  console.log('bayangan', cast);
  // Bayangan menggambar ulang mobil. Sisa dari 600 ribu untuk jalan, pohon, dan guardrail.
  expect(total + cast).toBeLessThan(455_000);
  expect(batch.group.children.length * 2).toBeLessThan(150);
});

test('bentuk part tidak berubah setelah diringankan', () => {
  for (const [id, p] of car) {
    const a = new Box3().setFromObject(raw.get(id)!.group, true);
    const b = new Box3().setFromObject(p.group, true);
    expect(Math.max(a.min.distanceTo(b.min), a.max.distanceTo(b.max)), id).toBeLessThan(0.002);
    expect(tris(p), id).toBeGreaterThan(0);
  }
});
