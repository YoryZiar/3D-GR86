import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Object3D, RepeatWrapping, SRGBColorSpace, SphereGeometry, TorusGeometry, type Material,
} from 'three';
import { fbm, lerp, noise, random, smoothstep, type P2 } from '../geometry/math';
import { box, join, rod } from '../geometry/shapes';
import { gridSurface, toGeometry } from '../geometry/surface';

/*
 * Jalan mengikuti lereng. s = jarak sepanjang jalan, d = jarak menyamping dari as jalan.
 * d positif ke arah tebing (+Z), d negatif ke arah lembah. Mobil parkir di s = 0, d = -4,7.
 */
const CAR_D = -4.7;
const HALF = 3.1;
const STEP = 0.5;
const S0 = -130;
const S1 = 130;

// As jalan sebagai lintasan dengan kelengkungan yang berubah, diintegralkan sekali di awal.
const path: { x: number; z: number; a: number }[] = [];
{
  const curvature = (s: number) => 0.0125 * smoothstep(-10, -34, s) - 0.016 * smoothstep(-70, -90, s) - 0.013 * smoothstep(12, 36, s);
  const walk = (dir: 1 | -1, end: number) => {
    let x = 0, z = -CAR_D, a = 0;
    const out: { x: number; z: number; a: number }[] = [];
    for (let s = 0; Math.abs(s) <= Math.abs(end); s += STEP * dir) {
      out.push({ x, z, a });
      a += curvature(s) * STEP * dir;
      x += Math.cos(a) * STEP * dir;
      z += Math.sin(a) * STEP * dir;
    }
    return out;
  };
  path.push(...walk(-1, S0).reverse().slice(0, -1), ...walk(1, S1));
}

const roadY = (s: number) => 0.045 * Math.max(0, -s - 14) ** 1.08 - 0.05 * Math.max(0, s - 14) ** 1.05;

/** Lebar bahu sisi lembah: melebar menjadi tempat berhenti di sekitar mobil. */
const railD = (s: number) => -lerp(HALF + 0.75, 8.0, smoothstep(17, 8.5, Math.abs(s)));

function place(s: number, d: number, y = 0): [number, number, number] {
  const f = Math.min(path.length - 1.001, Math.max(0, (s - S0) / STEP));
  const i = Math.floor(f);
  const t = f - i;
  const p = path[i], q = path[i + 1];
  const a = lerp(p.a, q.a, t);
  return [lerp(p.x, q.x, t) - Math.sin(a) * d, roadY(s) + y, lerp(p.z, q.z, t) + Math.cos(a) * d];
}
const heading = (s: number) => path[Math.min(path.length - 1, Math.max(0, Math.round((s - S0) / STEP)))].a;

const WALL_D = HALF + 1.5;
const WALL_H = 2.3;

function groundY(s: number, d: number): number {
  const r = railD(s) - 0.35;
  if (d < r) { const k = r - d; return -0.05 - 0.72 * k - 2.2 * (fbm(s * 0.12, d * 0.12, 3) - 0.5) * smoothstep(0, 5, k); }
  if (d > WALL_D) { const k = Math.max(0, d - WALL_D - 0.7); return WALL_H + 0.62 * k + 2.4 * (fbm(s * 0.1 + 40, d * 0.1, 3) - 0.5) * smoothstep(0, 4, k); }
  return 0;
}

const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));

/** Pita sepanjang jalan dengan penampang (d, y) yang boleh bergantung pada s. */
function strip(ss: number[], section: (s: number) => P2[], uv: [number, number]): BufferGeometry {
  const rows = ss.map((s) => section(s).map(([d, y]) => place(s, d, y)));
  const g = toGeometry(gridSurface(rows));
  const u = g.attributes.uv as BufferAttribute;
  let k = 0;
  for (const s of ss) for (const [d] of section(s)) u.setXY(k++, s * uv[0], d * uv[1]);
  return g;
}

function texture(size: number, repeat: number, draw: (c: CanvasRenderingContext2D, rnd: () => number) => void, srgb = true): CanvasTexture {
  const el = document.createElement('canvas');
  el.width = el.height = size;
  draw(el.getContext('2d')!, random(11));
  const t = new CanvasTexture(el);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
}

function speckle(base: string, light: string, dark: string, count: number, r: number) {
  return (c: CanvasRenderingContext2D, rnd: () => number) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < count; i++) {
      c.fillStyle = rnd() > 0.5 ? light : dark;
      c.globalAlpha = 0.15 + rnd() * 0.5;
      const x = rnd() * 512, y = rnd() * 512, q = r * (0.4 + rnd());
      c.fillRect(x, y, q, q);
    }
    c.globalAlpha = 1;
  };
}

export function buildTouge(): Group {
  const g = new Group();
  const add = (geo: BufferGeometry, mat: Material, shadow = false) => { const m = new Mesh(geo, mat); m.receiveShadow = true; m.castShadow = shadow; g.add(m); return m; };
  const std = (color: string, roughness = 0.9, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
  const fine = [...steps(-130, -30, 50), ...steps(-30, 30, 90).slice(1), ...steps(30, 130, 50).slice(1)];

  // Aspal
  const grit = texture(512, 1, speckle('#6f6c6b', '#aaa6a2', '#3a3838', 16000, 3));
  const bump = texture(512, 1, speckle('#808080', '#fff', '#000', 16000, 3), false);
  const asphalt = new MeshStandardMaterial({ color: '#7d7a7c', map: grit, bumpMap: bump, bumpScale: 0.45, roughness: 0.86 });
  add(strip(fine, (s) => steps(railD(s) - 0.4, WALL_D, 14).map((d): P2 => [d, 0]), [0.85, 0.85]), asphalt);

  // Marka: garis tengah kuning (dilarang mendahului) dan garis tepi putih.
  const line = (d: number, w: number, color: string) => {
    const wear = texture(512, 1, speckle(color, color, '#5c5856', 2600, 9));
    const m = new MeshStandardMaterial({ map: wear, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    add(strip(fine, () => [[d - w / 2, 0.004], [d + w / 2, 0.004]], [0.5, 2]), m);
  };
  line(0, 0.15, '#d99a2b');
  line(HALF - 0.2, 0.13, '#d9d4cc');
  line(-HALF + 0.2, 0.13, '#d9d4cc');
  // Bekas ban
  const mark = new MeshBasicMaterial({ color: '#0b0a0c', transparent: true, opacity: 0.32, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: false });
  for (const [o, a0, a1] of [[0, -34, 12], [1.45, -31, 9]]) {
    const ss = steps(a0, a1, 60);
    add(strip(ss, (s) => { const c = -1.6 + o + 1.1 * Math.sin((s + 34) * 0.07); const w = 0.1 * smoothstep(a0, a0 + 6, s) * smoothstep(a1, a1 - 8, s); return [[c - w, 0.006], [c + w, 0.006]]; }, [1, 1]), mark);
  }

  // Parit dan tebing beton dengan sambungan
  const concrete = texture(512, 1, (c, rnd) => {
    speckle('#8d8782', '#a59f98', '#6d6863', 9000, 5)(c, rnd);
    // Rembesan air dari atas
    for (let i = 0; i < 26; i++) { const x = rnd() * 512; const h = 120 + rnd() * 330; c.fillStyle = `rgba(40,36,34,${0.05 + rnd() * 0.16})`; c.fillRect(x, 0, 4 + rnd() * 20, h); }
    c.fillStyle = 'rgba(30,28,28,.75)';
    c.fillRect(0, 0, 4, 512);
    for (let y = 0; y < 512; y += 128) c.fillRect(0, y, 512, 2);
  });
  const wall = strip(fine, () => [[WALL_D, -0.02], [WALL_D + 0.42, WALL_H], [WALL_D + 0.72, WALL_H + 0.02], [WALL_D + 0.74, WALL_H - 0.3]], [0.25, 1]);
  const wu = wall.attributes.uv as BufferAttribute;
  for (let i = 0; i < wu.count; i++) wu.setY(i, [0, 1, 1.1, 1.2][i % 4]);
  add(wall, new MeshStandardMaterial({ map: concrete, roughness: 0.95, side: DoubleSide }));
  add(strip(fine, () => [[WALL_D - 0.62, 0.005], [WALL_D - 0.6, 0.1], [WALL_D - 0.46, 0.1], [WALL_D - 0.44, 0.0]], [0.5, 1]), std('#86807b'));

  // Lereng lembah dan lereng tebing
  const soil = texture(512, 1, speckle('#5d5a45', '#8a8456', '#2d3024', 15000, 7));
  const slope = new MeshStandardMaterial({ map: soil, color: '#8b8878', roughness: 1 });
  const coarse = steps(-130, 130, 130);
  add(strip(coarse, (s) => { const r = railD(s) - 0.35; return [0, 0.5, 1.2, 2.2, 3.6, 5.5, 8, 11.5, 16, 22, 30, 42].map((k): P2 => [r - k, groundY(s, r - k)]).reverse(); }, [0.22, 0.22]), slope);
  add(strip(coarse, (s) => [0.7, 1.4, 2.4, 4, 6.5, 10, 15, 22, 32, 46].map((k): P2 => [WALL_D + k, groundY(s, WALL_D + k)]), [0.22, 0.22]), slope);

  buildGuardrail(g);
  buildTrees(g);
  buildGrass(g);
  buildRoadside(g);
  return g;
}

function buildGuardrail(g: Group) {
  const white = new MeshStandardMaterial({ color: '#cfcac4', roughness: 0.45, metalness: 0.35, side: DoubleSide });
  // Profil W khas guardrail
  const prof: P2[] = [[0, 0.42], [0.03, 0.44], [0.075, 0.485], [0.075, 0.515], [0.02, 0.56], [0.02, 0.59], [0.075, 0.635], [0.075, 0.665], [0.03, 0.71], [0, 0.73]];
  const ss = [...steps(-120, -20, 60), ...steps(-20, 20, 70).slice(1), ...steps(20, 120, 60).slice(1)];
  const beam = new Mesh(strip(ss, (s) => prof.map(([d, y]): P2 => [railD(s) + d, y]), [1, 1]), white);
  beam.castShadow = beam.receiveShadow = true;
  g.add(beam);
  const posts = new InstancedMesh(new CylinderGeometry(0.057, 0.057, 0.95, 12), white, 121);
  const studs = new InstancedMesh(new CylinderGeometry(0.035, 0.035, 0.02, 14).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#d26a1e', emissive: new Color('#ff7a1a'), emissiveIntensity: 0.55, roughness: 0.3 }), 121);
  const o = new Object3D();
  for (let i = 0; i < 121; i++) {
    const s = -120 + i * 2;
    const [x, y, z] = place(s, railD(s) - 0.07, 0.31);
    o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.updateMatrix(); posts.setMatrixAt(i, o.matrix);
    const [a, b, c] = place(s, railD(s) + 0.035, 0.575);
    o.position.set(a, b, c); o.rotation.set(0, -heading(s), 0); o.updateMatrix(); studs.setMatrixAt(i, o.matrix);
  }
  posts.castShadow = posts.receiveShadow = true;
  posts.frustumCulled = studs.frustumCulled = false;
  g.add(posts, studs);
}

/** Cedar Jepang (sugi): batang lurus, tajuk kerucut bertumpuk dengan tepi tak rata. */
function cedar(layers: number, radial: number, seed: number): { crown: BufferGeometry; trunk: BufferGeometry } {
  const rnd = random(seed);
  const cones: BufferGeometry[] = [];
  for (let i = 0; i < layers; i++) {
    const t = i / (layers - 1);
    const r = lerp(1.75, 0.4, t ** 0.9) * (0.88 + rnd() * 0.24);
    const h = lerp(3.0, 2.2, t);
    const c = new ConeGeometry(r, h, radial, 1, true);
    const p = c.attributes.position;
    const jag = new Map<string, number>();
    for (let k = 0; k < p.count; k++) {
      if (p.getY(k) > -h / 2 + 0.01) continue;
      const key = `${p.getX(k).toFixed(3)},${p.getZ(k).toFixed(3)}`;
      const j = jag.get(key) ?? rnd();
      jag.set(key, j);
      const m = 0.78 + j * 0.4;
      p.setXYZ(k, p.getX(k) * m, p.getY(k) - j * 0.4, p.getZ(k) * m);
    }
    c.rotateY(rnd() * 6).translate((rnd() - 0.5) * 0.2, 2.0 + i * (10.3 / layers), (rnd() - 0.5) * 0.2);
    cones.push(c);
  }
  const crown = join(cones);
  // Bagian bawah dan dalam tajuk lebih gelap.
  const p = crown.attributes.position;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = lerp(0.42, 1.0, smoothstep(0.1, 1.5, Math.hypot(p.getX(i), p.getZ(i)))) * lerp(0.7, 1.1, smoothstep(2, 12, p.getY(i)));
    col.set([v, v, v], i * 3);
  }
  crown.setAttribute('color', new BufferAttribute(col, 3));
  return { crown, trunk: new CylinderGeometry(0.1, 0.24, 7, 6, 1, true).translate(0, 2.6, 0) };
}

/** Ranting sugi yang menjuntai: rapat di pangkal, robek di ujung. */
function needles(): CanvasTexture {
  return texture(512, 1, (c, rnd) => {
    c.clearRect(0, 0, 512, 512);
    c.lineCap = 'round';
    for (let i = 0; i < 1500; i++) {
      const top = rnd() ** 1.15 * 400 - 40;
      const x = rnd() * 512;
      const len = 60 + rnd() * 110;
      const l = 105 + rnd() * 130;
      c.strokeStyle = `rgb(${l * 0.94},${l},${l * 0.82})`;
      c.lineWidth = 3 + rnd() * 6;
      for (const wrap of [-512, 0, 512]) {
        c.beginPath();
        c.moveTo(x + wrap, top);
        c.quadraticCurveTo(x + wrap + (rnd() - 0.5) * 20, top + len * 0.6, x + wrap + (rnd() - 0.5) * 46, top + len);
        c.stroke();
      }
    }
  });
}

function buildTrees(g: Group) {
  const rnd = random(97);
  const near: number[][] = [];
  const far: number[][] = [];
  const spot = (s: number, d: number) => {
    const [x, y, z] = place(s, d, groundY(s, d) - 0.3);
    const it = [x, y, z, 0.75 + rnd() * 0.6, rnd() * 6.28, rnd()];
    (Math.hypot(x, z) < 30 ? near : far).push(it);
  };
  for (let i = 0; i < 330; i++) spot(-125 + rnd() * 250, WALL_D + 2.4 + rnd() ** 1.3 * 34);
  // Di sisi lembah pohon ditanam lebih rendah dan menyisakan bukaan pemandangan di depan mobil.
  for (let i = 0; i < 260; i++) {
    const s = -125 + rnd() * 250;
    const open = smoothstep(46, 24, Math.abs(s - 8));
    spot(s, railD(s) - 4 - 15 * open - rnd() * 24);
  }
  const bark = new MeshStandardMaterial({ color: '#4b382e', roughness: 1 });
  const leaf = new MeshStandardMaterial({ map: needles(), alphaTest: 0.45, color: '#ffffff', vertexColors: true, roughness: 1, side: DoubleSide });
  const o = new Object3D();
  const tint = new Color();
  for (const [list, shape] of [[near, cedar(15, 13, 5)], [far, cedar(8, 7, 9)]] as const) {
    const crown = new InstancedMesh(shape.crown, leaf, list.length);
    const trunk = new InstancedMesh(shape.trunk, bark, list.length);
    list.forEach(([x, y, z, k, r, t], i) => {
      o.position.set(x, y, z);
      o.rotation.set((t - 0.5) * 0.06, r, (0.5 - t) * 0.06);
      o.scale.set(k, k * (0.95 + t * 0.3), k);
      o.updateMatrix();
      crown.setMatrixAt(i, o.matrix);
      trunk.setMatrixAt(i, o.matrix);
      crown.setColorAt(i, tint.setHSL(lerp(0.2, 0.33, t), 0.24, lerp(0.24, 0.36, t)));
    });
    crown.frustumCulled = trunk.frustumCulled = false;
    g.add(crown, trunk);
  }
}

function buildGrass(g: Group) {
  const rnd = random(31);
  // Satu rumpun: tujuh helai segitiga.
  const pos: number[] = [];
  const nor: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = rnd() * 6.28, h = 0.2 + rnd() * 0.32, lean = 0.08 + rnd() * 0.2, w = 0.012;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    pos.push(cx * 0.05 - cz * w, 0, cz * 0.05 + cx * w, cx * 0.05 + cz * w, 0, cz * 0.05 - cx * w, cx * (0.05 + lean), h, cz * (0.05 + lean));
    // Sisi balik dibuat sebagai segitiga sendiri supaya kedua sisi disinari seperti rumput, bukan hitam.
    const p = pos.slice(-9);
    pos.push(...p.slice(3, 6), ...p.slice(0, 3), ...p.slice(6));
    for (let k = 0; k < 6; k++) nor.push(0, 1, 0);
  }
  const tuft = new BufferGeometry();
  tuft.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  tuft.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  const n = 1500;
  const mesh = new InstancedMesh(tuft, new MeshStandardMaterial({ color: '#ffffff', roughness: 1 }), n);
  const o = new Object3D();
  const tint = new Color();
  for (let i = 0; i < n; i++) {
    const s = (rnd() - 0.5) * 74;
    const valley = rnd() < 0.62;
    const d = valley ? railD(s) - 0.2 - rnd() ** 2 * 3.2 : WALL_D + 0.75 + rnd() * 2.2;
    const [x, y, z] = place(s, d, d < railD(s) - 0.35 || !valley ? groundY(s, d) : 0);
    o.position.set(x, y - 0.02, z);
    o.rotation.set(0, rnd() * 6.28, 0);
    o.scale.setScalar(0.7 + rnd() * 1.1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    mesh.setColorAt(i, tint.setHSL(lerp(0.11, 0.2, noise(s * 0.4, d)), 0.34, lerp(0.2, 0.36, rnd())));
  }
  mesh.frustumCulled = false;
  g.add(mesh);
}

function buildRoadside(g: Group) {
  // Cermin tikungan: benda yang selalu ada di jalan pegunungan Jepang.
  const orange = new MeshStandardMaterial({ color: '#c8541a', roughness: 0.5 });
  const [x, y, z] = place(-15.5, HALF + 0.72);
  const mirror = new Group();
  const pole = new Mesh(join([rod([0, 0, 0], [0, 2.9, 0], 0.038, 0.038, 16), rod([0, 2.45, 0], [0.12, 2.45, 0], 0.02)]), orange);
  const rim = new Mesh(join([new TorusGeometry(0.4, 0.028, 10, 44).rotateY(Math.PI / 2).translate(0.14, 2.45, 0), new CylinderGeometry(0.41, 0.36, 0.05, 40).rotateZ(Math.PI / 2).translate(0.11, 2.45, 0)]), orange);
  const dome = new Mesh(new SphereGeometry(1.1, 40, 12, 0, Math.PI * 2, 0, 0.37).rotateZ(-Math.PI / 2).translate(0.14 - 1.02, 2.45, 0), new MeshStandardMaterial({ color: '#dfe3e6', roughness: 0.03, metalness: 1 }));
  mirror.add(pole, rim, dome);
  mirror.position.set(x, y, z);
  mirror.rotation.y = 0.32;
  mirror.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  g.add(mirror);

  // Patok reflektor di sisi tebing
  const post = new MeshStandardMaterial({ color: '#dcd8d2', roughness: 0.7 });
  const eye = new MeshStandardMaterial({ color: '#d26a1e', emissive: new Color('#ff7a1a'), emissiveIntensity: 0.7 });
  const posts = join(steps(-60, 60, 12).map((s) => { const p = place(s, HALF + 0.5); return box(0.07, 0.9, 0.05, 0.015).rotateY(-heading(s)).translate(p[0], p[1] + 0.45, p[2]); }));
  const eyes = join(steps(-60, 60, 12).map((s) => { const p = place(s, HALF + 0.5); return box(0.076, 0.07, 0.054, 0.01).rotateY(-heading(s)).translate(p[0], p[1] + 0.8, p[2]); }));
  g.add(new Mesh(posts, post), new Mesh(eyes, eye));
}
