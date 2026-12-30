import { BatchedMesh, Group, Matrix4, Mesh, type BufferGeometry, type Material } from 'three';
import { join } from '../geometry/shapes';
import { simplify } from '../geometry/simplify';
import type { Materials } from '../materials';
import type { Part } from './index';

/** Bodi mengilap menunjukkan cacat pantulan paling jelas, jadi normalnya dijaga lebih ketat. */
const PAINT = { error: 0.0003, normal: 0.02 };
// Sisi dalam panel gelap dan kusam, jadi arah normalnya hampir tidak terlihat.
const DULL = { error: 0.0004, normal: 0 };
const REST = { error: 0.0007, normal: 0.004 };

/**
 * Ringankan part: mesh dengan material dan bayangan yang sama digabung per part,
 * lalu segitiga yang tidak terlihat bedanya dibuang.
 */
export function lighten(car: Map<string, Part>, m: Materials): Map<string, Part> {
  const smooth = new Set<Material>([m.paint, m.glass]);
  const out = new Map<string, Part>();
  for (const [id, part] of car) {
    part.group.updateMatrixWorld(true);
    const sets = new Map<string, Mesh[]>();
    part.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const key = `${(o.material as Material).uuid}/${o.castShadow}/${o.receiveShadow}`;
      sets.set(key, [...(sets.get(key) ?? []), o]);
    });
    const group = new Group();
    group.name = id;
    for (const list of sets.values()) {
      const baked = list.map((x) => (x.geometry as BufferGeometry).clone().applyMatrix4(x.matrixWorld));
      const mat = list[0].material as Material;
      const q = smooth.has(mat) ? PAINT : mat === m.primer || mat === m.void ? DULL : REST;
      const mesh = new Mesh(simplify(baked.length > 1 ? join(baked) : baked[0], q.error, q.normal), mat);
      mesh.castShadow = list[0].castShadow;
      mesh.receiveShadow = list[0].receiveShadow;
      group.add(mesh);
    }
    out.set(id, { ...part, group });
  }
  return out;
}

/** Seluruh mobil digambar dengan satu panggilan per material. Setiap part tetap bisa digerakkan dan disembunyikan sendiri. */
export class CarBatch {
  readonly group = new Group();
  private readonly slots = new Map<string, { batch: BatchedMesh; id: number }[]>();
  private readonly ghosts = new Map<string, number>();
  private readonly ghost: BatchedMesh;
  private readonly matrix = new Matrix4();

  constructor(car: Map<string, Part>, ghost: Material, primer: Material) {
    const sets = new Map<string, { id: string; mesh: Mesh }[]>();
    for (const [id, p] of car) {
      this.slots.set(id, []);
      for (const mesh of p.group.children as Mesh[]) {
        const key = `${(mesh.material as Material).uuid}/${mesh.castShadow}/${mesh.receiveShadow}`;
        sets.set(key, [...(sets.get(key) ?? []), { id, mesh }]);
      }
    }
    const batch = (geos: BufferGeometry[], mat: Material) => {
      const b = new BatchedMesh(geos.length, geos.reduce((n, g) => n + g.attributes.position.count, 0), geos.reduce((n, g) => n + g.index!.count, 0), mat);
      b.sortObjects = mat.transparent;
      // Part bergerak saat diurai, jadi pemeriksaan bingkai dilakukan per part, bukan untuk seluruh mobil.
      b.frustumCulled = false;
      this.group.add(b);
      return { b, ids: geos.map((g) => b.addInstance(b.addGeometry(g))) };
    };
    for (const list of sets.values()) {
      const first = list[0].mesh;
      const { b, ids } = batch(list.map((x) => x.mesh.geometry as BufferGeometry), first.material as Material);
      b.castShadow = first.castShadow;
      b.receiveShadow = first.receiveShadow;
      list.forEach((x, i) => this.slots.get(x.id)!.push({ batch: b, id: ids[i] }));
    }
    // Versi transparan setiap part: posisi saja, tanpa sisi dalam panel.
    const all = [...car];
    const shapes = all.map(([, p]) => {
      const g = join((p.group.children as Mesh[]).filter((x) => x.material !== primer).map((x) => x.geometry as BufferGeometry));
      g.deleteAttribute('normal');
      g.deleteAttribute('uv');
      return g.setIndex([...Array(g.attributes.position.count).keys()]);
    });
    const { b, ids } = batch(shapes, ghost);
    this.ghost = b;
    all.forEach(([id], i) => this.ghosts.set(id, ids[i]));
  }

  move(id: string, x: number, y: number, z: number) {
    this.matrix.makeTranslation(x, y, z);
    for (const s of this.slots.get(id)!) s.batch.setMatrixAt(s.id, this.matrix);
    this.ghost.setMatrixAt(this.ghosts.get(id)!, this.matrix);
  }

  show(id: string, look: 'solid' | 'ghost' | 'none') {
    for (const s of this.slots.get(id)!) s.batch.setVisibleAt(s.id, look === 'solid');
    this.ghost.setVisibleAt(this.ghosts.get(id)!, look === 'ghost');
  }

  /** Batch tanpa part yang terlihat tidak perlu dipanggil sama sekali. */
  settle() {
    const live = new Set<BatchedMesh>();
    for (const list of this.slots.values()) for (const s of list) if (s.batch.getVisibleAt(s.id)) live.add(s.batch);
    for (const id of this.ghosts.values()) if (this.ghost.getVisibleAt(id)) live.add(this.ghost);
    for (const b of this.group.children) b.visible = live.has(b as BatchedMesh);
  }
}
