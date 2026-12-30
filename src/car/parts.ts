import { Group, Mesh, type BufferGeometry, type Material } from 'three';
import { mirrorZ } from '../geometry/shapes';

export type PartMap = Map<string, Group>;

/** Pengumpul part: setiap id menjadi satu grup yang bisa dipilih dan digerakkan. */
export class PartBuilder {
  readonly parts: PartMap = new Map();

  add(id: string, g: BufferGeometry, mat: Material): this {
    let group = this.parts.get(id);
    if (!group) {
      group = new Group();
      group.name = id;
      this.parts.set(id, group);
    }
    const mesh = new Mesh(g, mat);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return this;
  }

  /** Geometri digambar di sisi kanan (z > 0), sisi kiri dicerminkan. */
  pair(id: string, g: BufferGeometry, mat: Material): this {
    return this.add(`${id}-kanan`, g, mat).add(`${id}-kiri`, mirrorZ(g), mat);
  }
}
