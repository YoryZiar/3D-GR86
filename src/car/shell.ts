import { catmull, clamp, curve, gauss, lerp, polySdf, resample, smax, smin, smoothstep, type P2 } from '../geometry/math';
import { gridSurface, type Surface } from '../geometry/surface';

/*
 * Kulit luar mobil sebagai satu permukaan (separuh kanan, z >= 0).
 * u berjalan dari hidung ke samping lalu ke buntut, v dari bawah ambang ke garis tengah atas.
 */

const OUTLINE: P2[] = [
  [2.147, 0], [2.138, 0.22], [2.088, 0.46], [1.985, 0.63], [1.835, 0.765], [1.62, 0.858], [1.4, 0.886],
  [1.1, 0.8875], [0.78, 0.878], [0.45, 0.857], [0, 0.85], [-0.5, 0.853], [-0.8, 0.868], [-1.05, 0.884],
  [-1.3, 0.8875], [-1.55, 0.876], [-1.75, 0.808], [-1.92, 0.7], [-2.03, 0.56], [-2.09, 0.39], [-2.116, 0.16], [-2.118, 0],
];

// Profil tegak pada titik kunci garis luar: [tinggi, masuk ke dalam].
type Profile = P2[];
const KEYS: { at: number; p: Profile }[] = [
  { at: 0, p: [[0.2, 0.06], [0.215, 0.018], [0.25, 0.05], [0.36, 0.03], [0.46, 0.008], [0.535, 0], [0.578, 0.022], [0.612, 0.062], [0.638, 0.108]] },
  { at: 2, p: [[0.19, 0.06], [0.205, 0.012], [0.25, 0.035], [0.36, 0.018], [0.46, 0.004], [0.545, 0.004], [0.6, 0.032], [0.645, 0.085], [0.675, 0.14]] },
  { at: 4, p: [[0.18, 0.06], [0.195, 0.01], [0.25, 0.014], [0.36, 0.004], [0.48, 0], [0.58, 0.006], [0.655, 0.028], [0.715, 0.07], [0.75, 0.125]] },
  { at: 6, p: [[0.175, 0.07], [0.19, 0.022], [0.26, 0.012], [0.38, 0.004], [0.52, 0], [0.64, 0.002], [0.735, 0.02], [0.795, 0.062], [0.822, 0.125]] },
  { at: 8, p: [[0.17, 0.09], [0.18, 0.045], [0.24, 0.022], [0.36, 0.034], [0.5, 0.022], [0.655, 0], [0.765, 0.014], [0.838, 0.045], [0.872, 0.086]] },
  { at: 10, p: [[0.17, 0.09], [0.18, 0.03], [0.24, 0.006], [0.34, 0.03], [0.48, 0.034], [0.66, 0], [0.77, 0.012], [0.848, 0.038], [0.888, 0.066]] },
  { at: 12, p: [[0.17, 0.09], [0.18, 0.03], [0.24, 0.006], [0.35, 0.026], [0.49, 0.03], [0.67, 0], [0.785, 0.014], [0.872, 0.045], [0.912, 0.085]] },
  { at: 14, p: [[0.18, 0.09], [0.195, 0.04], [0.26, 0.012], [0.38, 0.006], [0.53, 0], [0.69, 0], [0.805, 0.018], [0.888, 0.058], [0.928, 0.12]] },
  { at: 16, p: [[0.2, 0.08], [0.215, 0.032], [0.27, 0.012], [0.4, 0.002], [0.53, 0], [0.665, 0.014], [0.8, 0.042], [0.91, 0.068], [0.95, 0.115]] },
  { at: 18, p: [[0.235, 0.1], [0.25, 0.055], [0.3, 0.032], [0.42, 0.01], [0.56, 0], [0.665, 0.02], [0.77, 0.09], [0.915, 0.092], [0.968, 0.085]] },
  { at: 21, p: [[0.25, 0.12], [0.26, 0.075], [0.31, 0.045], [0.43, 0.014], [0.6, 0], [0.665, 0.03], [0.74, 0.112], [0.9, 0.118], [0.978, 0.088]] },
];

const DECK = curve([
  [2.147, 0.535], [2.06, 0.622], [1.909, 0.706], [1.724, 0.78], [1.5, 0.845], [1.166, 0.898], [0.944, 0.912], [0.825, 0.91],
  [0.4, 0.895], [-0.5, 0.905], [-1.0, 0.925], [-1.35, 0.965], [-1.6, 0.992], [-1.8, 0.992], [-1.95, 0.986], [-2.03, 0.984], [-2.118, 0.98],
]);
const DECK_DROP = curve([[2.1, 0.02], [1.9, 0.05], [1.5, 0.1], [1.0, 0.09], [0.5, 0.02], [-0.8, 0.02], [-1.3, 0.08], [-1.7, 0.09], [-2.1, 0.06]]);
const ROOF = curve([
  [1.0, 0.8], [0.825, 0.906], [0.66, 1.006], [0.498, 1.1], [0.33, 1.186], [0.163, 1.253], [-0.022, 1.293], [-0.319, 1.308],
  [-0.639, 1.287], [-0.84, 1.255], [-1.137, 1.174], [-1.36, 1.1], [-1.55, 1.028], [-1.75, 0.945], [-1.95, 0.86],
]);
const CABIN_HALF = curve([[1.0, 0.77], [0.6, 0.79], [0, 0.79], [-0.5, 0.785], [-0.9, 0.765], [-1.2, 0.715], [-1.5, 0.63], [-1.8, 0.5]]);

export function deckHeight(x: number, z: number): number {
  const az = Math.abs(z);
  const hood = smoothstep(0.9, 1.35, x);
  // Punggung fender dan dua garis lipat kap khas GR86.
  const crown = 0.02 * gauss(az, 0.72, 0.09) * smoothstep(0.75, 1.1, x) * (1 - smoothstep(1.5, 1.8, x));
  const creaseZ = lerp(0.56, 0.36, smoothstep(0.9, 1.9, x));
  const crease = -0.013 * smoothstep(creaseZ - 0.015, creaseZ + 0.05, az) * hood * (1 - smoothstep(1.8, 2.0, x));
  return DECK(x) - DECK_DROP(x) * az * az * 1.25 + crown + crease;
}

export function cabinHeight(x: number, z: number): number {
  const az = Math.abs(z);
  const wrap = 0.42 * smoothstep(0.12, 0.75, x) - 0.16 * smoothstep(-0.9, -1.5, x);
  const top = ROOF(x + wrap * az * az) - 0.075 * az * az;
  const lean = CABIN_HALF(x) - az;
  const side = 0.875 + lean * 1.95 + Math.max(0, lean) ** 2 * 2.2;
  return smin(top, side, 0.085);
}

export function topHeight(x: number, z: number): number {
  const k = lerp(0.012, 0.09, smoothstep(-0.75, -1.35, x));
  return smax(deckHeight(x, z), cabinHeight(x, z), k);
}

const outlinePts = catmull(OUTLINE, 24);
const PER = 24;

function profileAt(k: number): Profile {
  let i = 0;
  while (i < KEYS.length - 2 && k > KEYS[i + 1].at) i++;
  const at = (n: number) => KEYS[clamp(n, 0, KEYS.length - 1)];
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const h = c.at - b.at;
  const t = clamp((k - b.at) / h);
  return b.p.map((_, r) =>
    [0, 1].map((q) => {
      const m0 = a === b ? 0 : ((c.p[r][q] - a.p[r][q]) / (c.at - a.at)) * h;
      const m1 = c === d ? 0 : ((d.p[r][q] - b.p[r][q]) / (d.at - b.at)) * h;
      const t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * b.p[r][q] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c.p[r][q] + (t3 - t2) * m1;
    }),
  ) as Profile;
}

// Cekungan bodi, digambar pada proyeksi depan (z, y), belakang (z, y), atau samping (x, y).
const CORNER = polySdf([[0.595, 0.515], [0.80, 0.555], [0.80, 0.47], [0.725, 0.43], [0.78, 0.26], [0.61, 0.25], [0.635, 0.40]]);
const PLATE = polySdf([[-0.33, 0.625], [0.33, 0.625], [0.27, 0.44], [-0.27, 0.44]]);

function sculpt(x: number, y: number, z: number): number {
  let d = 0;
  if (x > 1.6) d -= 0.03 * smoothstep(0.012, -0.03, CORNER(z, y));
  if (x < -1.7) d -= 0.045 * smoothstep(0.012, -0.018, PLATE(z, y));
  if (z > 0.6 && y < 0.85) {
    // Garis bahu dari lampu depan yang memudar di pintu, lalu garis bawah yang naik ke roda belakang.
    const shoulderY = 0.715 + 0.02 * smoothstep(0.3, -1.2, x);
    d += 0.007 * gauss(y, shoulderY, 0.045) * smoothstep(1.7, 1.1, x) * smoothstep(-0.55, 0.1, x);
    const sweep = lerp(0.265, 0.36, smoothstep(0.55, -0.85, x));
    d += 0.012 * smoothstep(sweep + 0.012, sweep - 0.018, y) * smoothstep(0.8, 0.55, x) * smoothstep(-0.98, -0.8, x);
    // Lekuk di belakang roda depan tempat ventilasi fender.
    d -= 0.013 * smoothstep(0.86, 0.72, x) * smoothstep(0.5, 0.7, x) * smoothstep(0.22, 0.34, y) * smoothstep(0.66, 0.5, y);
    // Bibir lengkung roda sedikit melebar.
    for (const cx of [1.2875, -1.2875]) d += 0.007 * gauss(Math.hypot(x - cx, y - 0.325), 0.36, 0.022);
  }
  return d;
}

export function buildShell(nu = 300, nv = 124): Surface {
  // Kerapatan u mengikuti panjang busur garis luar.
  const withK = outlinePts.map((p, i) => [p[0], p[1], (i / PER) * 1e-6]);
  const ring = resample(withK, nu);
  const rows = ring.map(([px, pz, kk], i) => {
    const a = ring[Math.max(0, i - 1)];
    const b = ring[Math.min(nu - 1, i + 1)];
    let tx = b[0] - a[0];
    let tz = b[1] - a[1];
    if (i === 0 || i === nu - 1) { tx = 0; tz = i === 0 ? 1 : -1; }
    const l = Math.hypot(tx, tz);
    const nx = tz / l;
    const nz = -tx / l;
    const prof = profileAt(kk * 1e6);
    const ctrl: number[][] = prof.map(([y, inset]) => [px - nx * inset, y, Math.max(0, pz - nz * inset)]);
    const edge = ctrl[ctrl.length - 1];
    // Titik tujuan di garis tengah: tersebar dari kap depan ke bagasi supaya jaring tidak menumpuk.
    const target = clamp(edge[0], -1.75, 1.75);
    const lift = edge[1] - topHeight(edge[0], edge[2]);
    const steps = 130;
    const top: number[][] = [];
    for (let j = 1; j <= steps; j++) {
      const t = j / steps;
      const x = lerp(edge[0], target, t);
      const z = lerp(edge[2], 0, t);
      const dist = Math.hypot(x - edge[0], z - edge[2]);
      top.push([x, topHeight(x, z) + lift * Math.exp(-dist / 0.07), z]);
    }
    const side = catmull(ctrl, 16);
    const low = resample(side, Math.round(nv * 0.44));
    const high = resample([edge, ...top], nv - low.length + 1);
    return [...low, ...high.slice(1)];
  });
  const base = gridSurface(rows);
  for (let i = 0; i < base.pos.length; i += 3) {
    const [x, y, z] = [base.pos[i], base.pos[i + 1], base.pos[i + 2]];
    const d = sculpt(x, y, z);
    if (d) for (let k = 0; k < 3; k++) base.pos[i + k] += base.nor[i + k] * d;
    if (z < 1e-6) base.pos[i + 2] = 0;
  }
  const g = gridSurface(chunk(base.pos, nv));
  // Garis tengah harus simetris, kalau tidak pantulannya patah.
  for (let i = 0; i < g.pos.length; i += 3) {
    if (g.pos[i + 2] !== 0) continue;
    // Di atas kap dan bagasi beberapa baris jaring bertemu di titik yang sama, jadi normalnya diambil dari kemiringan permukaan.
    const [x, y] = [g.pos[i], g.pos[i + 1]];
    if (Math.abs(x) <= 1.7501 && y > 0.6) { g.nor[i] = topHeight(x - 0.01, 0) - topHeight(x + 0.01, 0); g.nor[i + 1] = 0.02; }
    const l = Math.hypot(g.nor[i], g.nor[i + 1]) || 1;
    g.nor[i] /= l; g.nor[i + 1] /= l; g.nor[i + 2] = 0;
  }
  return g;
}

function chunk(pos: number[], w: number): number[][][] {
  const rows: number[][][] = [];
  for (let i = 0; i < pos.length; i += w * 3) {
    const row: number[][] = [];
    for (let j = 0; j < w; j++) row.push(pos.slice(i + j * 3, i + j * 3 + 3));
    rows.push(row);
  }
  return rows;
}
