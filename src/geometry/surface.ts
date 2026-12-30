import { BufferAttribute, BufferGeometry } from 'three';

/** Permukaan segitiga berindeks dengan normal per titik. */
export interface Surface {
  pos: number[];
  nor: number[];
  idx: number[];
}
export type Field = (x: number, y: number, z: number) => number;

export function gridSurface(rows: number[][][]): Surface {
  const w = rows[0].length;
  const pos = rows.flat(2);
  const idx: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < w - 1; j++) {
      const a = i * w + j;
      idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  }
  return { pos, idx, nor: vertexNormals(pos, idx) };
}

export function vertexNormals(pos: number[], idx: number[]): number[] {
  const nor = new Array<number>(pos.length).fill(0);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) nor[v + k] += n[k];
  }
  for (let i = 0; i < nor.length; i += 3) {
    const l = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1;
    nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l;
  }
  return nor;
}

/** Ambil bagian permukaan tempat field < iso (sign = 1) atau field > iso (sign = -1). Tepi dipotong halus. */
export function clip(s: Surface, values: number[], iso: number, sign: 1 | -1): Surface {
  const out: Surface = { pos: [], nor: [], idx: [] };
  const kept = new Map<number, number>();
  const cuts = new Map<string, number>();
  const f = (i: number) => sign * (values[i] - iso);
  const keep = (i: number) => {
    let k = kept.get(i);
    if (k === undefined) {
      k = out.pos.length / 3;
      kept.set(i, k);
      for (let a = 0; a < 3; a++) { out.pos.push(s.pos[i * 3 + a]); out.nor.push(s.nor[i * 3 + a]); }
    }
    return k;
  };
  const cut = (i: number, j: number) => {
    const key = i < j ? `${i}_${j}` : `${j}_${i}`;
    let k = cuts.get(key);
    if (k === undefined) {
      const t = f(i) / (f(i) - f(j));
      k = out.pos.length / 3;
      cuts.set(key, k);
      const n = [0, 1, 2].map((a) => s.nor[i * 3 + a] * (1 - t) + s.nor[j * 3 + a] * t);
      const l = Math.hypot(...n) || 1;
      for (let a = 0; a < 3; a++) {
        out.pos.push(s.pos[i * 3 + a] * (1 - t) + s.pos[j * 3 + a] * t);
        out.nor.push(n[a] / l);
      }
    }
    return k;
  };
  for (let t = 0; t < s.idx.length; t += 3) {
    const tri = [s.idx[t], s.idx[t + 1], s.idx[t + 2]];
    const poly: number[] = [];
    for (let e = 0; e < 3; e++) {
      const i = tri[e];
      const j = tri[(e + 1) % 3];
      if (f(i) < 0) poly.push(keep(i));
      if (f(i) < 0 !== f(j) < 0) poly.push(cut(i, j));
    }
    for (let k = 2; k < poly.length; k++) out.idx.push(poly[0], poly[k - 1], poly[k]);
  }
  return out;
}

/** Belah permukaan menjadi [dalam, luar] dengan celah panel selebar gap. */
export function split(s: Surface, field: Field, gap = 0): [Surface, Surface] {
  const v: number[] = [];
  for (let i = 0; i < s.pos.length; i += 3) v.push(field(s.pos[i], s.pos[i + 1], s.pos[i + 2]));
  return [clip(s, v, -gap / 2, 1), clip(s, v, gap / 2, -1)];
}

export function offset(s: Surface, depth: number): Surface {
  return { ...s, pos: s.pos.map((p, i) => p - s.nor[i] * depth) };
}

/** Tambahkan bibir tepi ke arah dalam supaya panel punya ketebalan. Tepi di garis tengah dilewati. */
export const withEdges = (s: Surface, depth: number): Surface => merge(s, edges(s, depth));

/** Balik arah hadap permukaan. */
export function reverse(s: Surface): Surface {
  const idx: number[] = [];
  for (let i = 0; i < s.idx.length; i += 3) idx.push(s.idx[i], s.idx[i + 2], s.idx[i + 1]);
  return { pos: s.pos, nor: s.nor.map((v) => -v), idx };
}

/** Dinding tipis di sepanjang tepi terbuka sebuah panel. */
export function edges(s: Surface, depth: number): Surface {
  const count = new Map<string, [number, number, number]>();
  for (let t = 0; t < s.idx.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const a = s.idx[t + e];
      const b = s.idx[t + ((e + 1) % 3)];
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      const c = count.get(key);
      if (c) c[2]++;
      else count.set(key, [a, b, 1]);
    }
  }
  const out: Surface = { pos: [], nor: [], idx: [] };
  for (const [a, b, c] of count.values()) {
    if (c !== 1) continue;
    const A = s.pos.slice(a * 3, a * 3 + 3), B = s.pos.slice(b * 3, b * 3 + 3);
    if (Math.abs(A[2]) < 1e-4 && Math.abs(B[2]) < 1e-4) continue;
    const na = s.nor.slice(a * 3, a * 3 + 3), nb = s.nor.slice(b * 3, b * 3 + 3);
    const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
    const n = [e[1] * na[2] - e[2] * na[1], e[2] * na[0] - e[0] * na[2], e[0] * na[1] - e[1] * na[0]];
    const l = Math.hypot(...n);
    if (l < 1e-9) continue;
    const k = out.pos.length / 3;
    out.pos.push(...A, ...B, ...A.map((v, i) => v - na[i] * depth), ...B.map((v, i) => v - nb[i] * depth));
    for (let i = 0; i < 4; i++) out.nor.push(n[0] / l, n[1] / l, n[2] / l);
    out.idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  return out;
}

export function mirror(s: Surface): Surface {
  const flip = (v: number, i: number) => (i % 3 === 2 ? -v : v);
  const idx: number[] = [];
  for (let i = 0; i < s.idx.length; i += 3) idx.push(s.idx[i], s.idx[i + 2], s.idx[i + 1]);
  return { pos: s.pos.map(flip), nor: s.nor.map(flip), idx };
}

export function merge(...list: Surface[]): Surface {
  const out: Surface = { pos: [], nor: [], idx: [] };
  for (const s of list) {
    const k = out.pos.length / 3;
    for (const v of s.pos) out.pos.push(v);
    for (const v of s.nor) out.nor.push(v);
    for (const v of s.idx) out.idx.push(v + k);
  }
  return out;
}

export function toGeometry(s: Surface, uv?: (x: number, y: number, z: number) => [number, number]): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(s.pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(s.nor), 3));
  const uvs = new Float32Array((s.pos.length / 3) * 2);
  if (uv) {
    for (let i = 0; i < s.pos.length / 3; i++) uvs.set(uv(s.pos[i * 3], s.pos[i * 3 + 1], s.pos[i * 3 + 2]), i * 2);
  }
  g.setAttribute('uv', new BufferAttribute(uvs, 2));
  g.setIndex(s.idx);
  return g;
}
