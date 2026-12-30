import { BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, LatheGeometry, Quaternion, Shape, TubeGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { catmull, type P2 } from './math';

export const tube = (pts: number[][], radius: number, seg = 32, radial = 10, closed = false): BufferGeometry =>
  new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(p[0], p[1], p[2])), closed, 'centripetal'), seg, radius, radial, closed);

export const lathe = (pts: P2[], seg = 48): BufferGeometry => new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), seg);

export function plate(outline: P2[], depth: number, bevel = 0, holes: P2[][] = []): BufferGeometry {
  const toShape = (p: P2[]) => new Shape(p.map(([x, y]) => new Vector2(x, y)));
  const s = toShape(outline);
  s.holes.push(...holes.map(toShape));
  const g = new ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -depth / 2);
  return g;
}

export const roundOutline = (p: P2[], per = 6) => catmull(p, per, true) as P2[];

export function join(list: BufferGeometry[]): BufferGeometry {
  const ready = list.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(ready, false)!;
}

export function mirrorZ(g: BufferGeometry): BufferGeometry {
  const m = (g.index ? g.toNonIndexed() : g.clone()) as BufferGeometry;
  m.scale(1, 1, -1);
  // Skala negatif membalik arah segitiga, jadi urutannya ditukar lagi.
  for (const a of Object.values(m.attributes)) {
    const s = a.itemSize;
    const arr = a.array as Float32Array;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < s; k++) {
        const t = arr[(i + 1) * s + k];
        arr[(i + 1) * s + k] = arr[(i + 2) * s + k];
        arr[(i + 2) * s + k] = t;
      }
    }
  }
  return m;
}

/** Kotak bersudut tumpul (superelipsoid). p besar = lebih kotak. */
export function pillow(w: number, h: number, d: number, p = 5, seg = 12): BufferGeometry {
  const g = new BoxGeometry(2, 2, 2, seg, seg, seg);
  deform(g, (x, y, z) => {
    const l = (Math.abs(x) ** p + Math.abs(y) ** p + Math.abs(z) ** p) ** (1 / p);
    return [((x / l) * w) / 2, ((y / l) * h) / 2, ((z / l) * d) / 2];
  });
  return g;
}

/** Ubah posisi titik lalu hitung ulang normal secara halus, juga di sambungan UV. */
export function deform(g: BufferGeometry, f: (x: number, y: number, z: number) => number[]): BufferGeometry {
  const a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const [x, y, z] = f(a.getX(i), a.getY(i), a.getZ(i));
    a.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const sum = new Map<string, number[]>();
  const key = (i: number) => `${a.getX(i).toFixed(5)},${a.getY(i).toFixed(5)},${a.getZ(i).toFixed(5)}`;
  for (let i = 0; i < a.count; i++) {
    const s = sum.get(key(i)) ?? [0, 0, 0];
    s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i);
    sum.set(key(i), s);
  }
  for (let i = 0; i < a.count; i++) {
    const s = sum.get(key(i))!;
    const l = Math.hypot(...s) || 1;
    n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l);
  }
  return g;
}

export const box = (w: number, h: number, d: number, r = 0.006): BufferGeometry => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

/** Silinder antara dua titik. */
export function rod(a: number[], b: number[], r: number, r2 = r, seg = 16): BufferGeometry {
  const A = new Vector3(a[0], a[1], a[2]);
  const B = new Vector3(b[0], b[1], b[2]);
  const dir = B.clone().sub(A);
  const g = new CylinderGeometry(r2, r, dir.length(), seg);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()));
  const m = A.add(B).multiplyScalar(0.5);
  return g.translate(m.x, m.y, m.z);
}

/** Pegas ulir di antara dua titik. */
export function spring(a: number[], b: number[], radius: number, wire: number, turns: number): BufferGeometry {
  const pts: number[][] = [];
  const n = Math.ceil(turns * 14);
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  for (let i = 0; i <= n; i++) { const t = (i / n) * turns * Math.PI * 2; pts.push([Math.cos(t) * radius, (i / n) * len, Math.sin(t) * radius]); }
  const g = tube(pts, wire, n * 2, 7);
  g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()));
  return g.translate(a[0], a[1], a[2]);
}

/** Selubung cembung dari beberapa lingkaran, untuk jalur sabuk mesin. */
export function beltPath(circles: [number, number, number][], pad = 0): P2[] {
  const pts = circles.flatMap(([x, y, r]) => Array.from({ length: 40 }, (_, i): P2 => { const t = (i / 40) * Math.PI * 2; return [x + Math.cos(t) * (r + pad), y + Math.sin(t) * (r + pad)]; }));
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const half = (list: P2[]) => {
    const h: P2[] = [];
    for (const p of list) {
      while (h.length > 1) {
        const [a, b] = [h[h.length - 2], h[h.length - 1]];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        h.pop();
      }
      h.push(p);
    }
    return h.slice(0, -1);
  };
  return [...half(pts), ...half([...pts].reverse())];
}
