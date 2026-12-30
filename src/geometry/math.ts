export type P2 = [number, number];

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const gauss = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2));

/** Minimum dan maksimum halus. k adalah lebar peralihan dalam meter. */
export const smin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
export const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);

/** Interpolasi kubik monoton (Fritsch-Carlson): tidak melewati titik kunci. */
export function curve(points: P2[]): (x: number) => number {
  const p = [...points].sort((a, b) => a[0] - b[0]);
  const n = p.length;
  const d = p.slice(1).map((q, i) => (q[1] - p[i][1]) / (q[0] - p[i][0]));
  const m = p.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    if (d[i - 1] * d[i] <= 0) return 0;
    const h0 = p[i][0] - p[i - 1][0];
    const h1 = p[i + 1][0] - p[i][0];
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / d[i - 1] + (h1 + 2 * h0) / d[i]);
  });
  return (x) => {
    if (x <= p[0][0]) return p[0][1] + m[0] * (x - p[0][0]);
    if (x >= p[n - 1][0]) return p[n - 1][1] + m[n - 1] * (x - p[n - 1][0]);
    let i = 0;
    while (x > p[i + 1][0]) i++;
    const h = p[i + 1][0] - p[i][0];
    const t = (x - p[i][0]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * p[i][1] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (3 * t2 - 2 * t3) * p[i + 1][1] +
      (t3 - t2) * h * m[i + 1]
    );
  };
}

/** Catmull-Rom sentripetal terbuka, dicuplik ulang dengan jarak busur seragam. */
export function resample<T extends number[]>(pts: T[], count: number): T[] {
  const len = [0];
  for (let i = 1; i < pts.length; i++) {
    len.push(len[i - 1] + Math.hypot(...pts[i].map((v, k) => v - pts[i - 1][k])));
  }
  const total = len[len.length - 1];
  const out: T[] = [];
  let j = 0;
  for (let i = 0; i < count; i++) {
    const s = (total * i) / (count - 1);
    while (j < pts.length - 2 && len[j + 1] < s) j++;
    const t = clamp((s - len[j]) / (len[j + 1] - len[j] || 1));
    out.push(pts[j].map((v, k) => lerp(v, pts[j + 1][k], t)) as T);
  }
  return out;
}

export function catmull(pts: number[][], perSpan: number, closed = false): number[][] {
  const n = pts.length;
  const at = (i: number): number[] => {
    if (closed) return pts[((i % n) + n) % n];
    if (i < 0) return pts[0].map((v, k) => 2 * v - pts[1][k]);
    if (i >= n) return pts[n - 1].map((v, k) => 2 * v - pts[n - 2][k]);
    return pts[i];
  };
  const spans = closed ? n : n - 1;
  const out: number[][] = [];
  for (let i = 0; i < spans; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const dist = (p: number[], q: number[]) => Math.max(1e-5, Math.sqrt(Math.hypot(...p.map((v, k) => v - q[k]))));
    const t1 = dist(a, b);
    const t2 = t1 + dist(b, c);
    const t3 = t2 + dist(c, d);
    for (let s = 0; s < perSpan; s++) {
      const t = lerp(t1, t2, s / perSpan);
      out.push(
        a.map((_, k) => {
          const mix = (p: number, q: number, u: number, v: number) => ((v - t) * p + (t - u) * q) / (v - u);
          const A1 = mix(a[k], b[k], 0, t1);
          const A2 = mix(b[k], c[k], t1, t2);
          const A3 = mix(c[k], d[k], t2, t3);
          return mix(mix(A1, A2, 0, t2), mix(A2, A3, t1, t3), t1, t2);
        }),
      );
    }
  }
  if (!closed) out.push([...pts[n - 1]]);
  return out;
}

/** Jarak bertanda ke poligon 2D. Negatif berarti di dalam. */
export function polySdf(poly: P2[]): (x: number, y: number) => number {
  const n = poly.length;
  return (x, y) => {
    let d = Infinity;
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const [ax, ay] = poly[i];
      const [bx, by] = poly[j];
      const ex = bx - ax;
      const ey = by - ay;
      const t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1));
      d = Math.min(d, Math.hypot(x - ax - ex * t, y - ay - ey * t));
      if (ay > y !== by > y && x < (ex * (y - ay)) / ey + ax) inside = !inside;
    }
    return inside ? -d : d;
  };
}

/** Derau nilai 2D berbenih tetap, hasil 0 sampai 1. */
export function noise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const h = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const u = smoothstep(0, 1, x - xi), v = smoothstep(0, 1, y - yi);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
export const fbm = (x: number, y: number, octaves = 4) => {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < octaves; i++) { s += a * noise(x, y); n += a; x *= 2.03; y *= 2.03; a *= 0.5; }
  return s / n;
};
export function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
