import { BufferAttribute, BufferGeometry } from 'three';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

/** Tunggu ini sebelum memanggil `simplify`. */
export const simplifierReady: Promise<void> = MeshoptSimplifier.ready;

const STRIDE = 8; // posisi 3, normal 3, uv 2

interface Packed { data: Float32Array; index: Uint32Array }

/** Satukan titik yang posisi, normal, dan uv-nya persis sama. `keys` 3 berarti cukup posisinya saja. */
function weld(g: BufferGeometry, keys: number): Packed {
  const { position, normal, uv } = g.attributes;
  const n = position.count;
  const raw = new Float32Array(n * STRIDE);
  for (let i = 0; i < n; i++) {
    // Tambah nol supaya -0 dan 0 dianggap sama.
    raw.set([position.getX(i) + 0, position.getY(i) + 0, position.getZ(i) + 0, normal.getX(i) + 0, normal.getY(i) + 0, normal.getZ(i) + 0, uv ? uv.getX(i) + 0 : 0, uv ? uv.getY(i) + 0 : 0], i * STRIDE);
  }
  const bits = new Uint32Array(raw.buffer);
  let size = 1024;
  while (size < n * 2) size *= 2;
  const table = new Int32Array(size).fill(-1);
  const remap = new Uint32Array(n);
  let used = 0;
  for (let i = 0; i < n; i++) {
    let h = 2166136261;
    for (let k = 0; k < keys; k++) { h = Math.imul(h ^ bits[i * STRIDE + k], 16777619); h ^= h >>> 15; }
    let slot = h & (size - 1);
    for (;;) {
      const at = table[slot];
      if (at < 0) {
        // `used` tidak pernah melewati i, jadi data boleh dipadatkan di tempat.
        raw.copyWithin(used * STRIDE, i * STRIDE, (i + 1) * STRIDE);
        table[slot] = used;
        remap[i] = used++;
        break;
      }
      let same = true;
      for (let k = 0; same && k < keys; k++) same = bits[at * STRIDE + k] === bits[i * STRIDE + k];
      if (same) { remap[i] = at; break; }
      slot = (slot + 1) & (size - 1);
    }
  }
  const src = g.index;
  const index = new Uint32Array(src ? src.count : n);
  for (let i = 0; i < index.length; i++) index[i] = remap[src ? src.getX(i) : i];
  return { data: raw.slice(0, used * STRIDE), index };
}

/**
 * Buang segitiga yang tidak mengubah bentuk. `error` adalah penyimpangan terbesar dalam meter.
 * Normal ikut dihitung, supaya pantulan di permukaan melengkung tidak pecah.
 * Bobot normal 0 berarti sudut tajam boleh dihaluskan, untuk permukaan gelap yang kusam.
 */
export function simplify(g: BufferGeometry, error: number, normalWeight: number): BufferGeometry {
  const { data, index } = weld(g, normalWeight ? STRIDE : 3);
  const n = data.length / STRIDE;
  const normals = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) normals.set(data.subarray(i * STRIDE + 3, i * STRIDE + 6), i * 3);
  // Meshopt bekerja dalam satuan relatif terhadap ukuran benda, jadi keduanya dibagi skala.
  const scale = MeshoptSimplifier.getScale(data, STRIDE);
  const w = normalWeight / scale;
  const [kept] = MeshoptSimplifier.simplifyWithAttributes(index, data, STRIDE, normals, 3, [w, w, w], null, 0, error / scale);
  const slot = new Int32Array(data.length / STRIDE).fill(-1);
  const order: number[] = [];
  const idx = new Uint32Array(kept.length);
  for (let i = 0; i < kept.length; i++) {
    if (slot[kept[i]] < 0) { slot[kept[i]] = order.length; order.push(kept[i]); }
    idx[i] = slot[kept[i]];
  }
  const pick = (from: number, width: number) => {
    const a = new Float32Array(order.length * width);
    order.forEach((v, i) => { for (let k = 0; k < width; k++) a[i * width + k] = data[v * STRIDE + from + k]; });
    return new BufferAttribute(a, width);
  };
  const out = new BufferGeometry();
  out.setAttribute('position', pick(0, 3));
  out.setAttribute('normal', pick(3, 3));
  out.setAttribute('uv', pick(6, 2));
  out.setIndex(new BufferAttribute(idx, 1));
  return out;
}
