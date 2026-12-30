import {
  ACESFilmicToneMapping, Box3, Color, FogExp2, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PCFShadowMap, PerspectiveCamera, Raycaster, Scene, Sphere, Vector2, Vector3,
  WebGLRenderer, type Material,
} from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCar, type Part, type System } from '../car';
import { CarBatch, lighten } from '../car/assemble';
import { moveOf, offsetAt, type Move } from '../car/registry';
import { simplifierReady } from '../geometry/simplify';
import { createMaterials, PAINTS, type Paint } from '../materials';
import { bakeEnvironment, buildContactShadow, buildSun } from './lighting';
import { buildRidges, buildSky, HAZE } from './sky';
import { buildTouge } from './touge';

interface Item extends Part { move: Move; box: Box3; meshes: { mesh: Mesh; own: Material }[]; solid: boolean; shown: boolean }

export interface Viewer {
  readonly parts: { id: string; system: System }[];
  setExplode(e: number): void;
  /** Gerakkan tingkat urai secara bertahap. `step` dipanggil di setiap langkah. */
  animateExplode(to: number, step: (e: number) => void): void;
  focus(system: System | null): void;
  select(id: string | null): void;
  setPaint(p: Paint): void;
  home(): void;
  /** Ruang yang tertutup panel, supaya mobil tetap di tengah area yang terlihat. */
  setInset(right: number, bottom: number): void;
  onPick(f: (id: string | null) => void): void;
  dispose(): void;
}

const CLIFF_Z = 8.6;
const OUTER = /^(ban|velg|cakram|kaliper)-/;
/** Ponsel dan tablet: layarnya rapat, tetapi GPU-nya lebih kecil. */
const touch = matchMedia('(pointer: coarse)');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const breathe = () => new Promise<void>((r) => setTimeout(r));

export async function createViewer(stage: HTMLElement, progress: (text: string) => void): Promise<Viewer> {
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const canvas = renderer.domElement;

  progress('Menyusun jalan dan pegunungan');
  await breathe();
  const scene = new Scene();
  const sun = buildSun(touch.matches ? 1024 : 2048);
  scene.fog = new FogExp2(HAZE.clone().multiplyScalar(0.72), 0.0062);
  scene.add(buildSky(), buildRidges(), buildTouge(), sun);
  // Dua kali: hasil pertama menerangi lereng sehingga pantulan akhir tidak terlalu gelap.
  scene.environment = bakeEnvironment(renderer, scene);
  scene.environment = bakeEnvironment(renderer, scene);
  scene.environmentIntensity = 1.6;
  // Matahari diam, jadi bayangan cukup dihitung ulang saat part bergerak.
  renderer.shadowMap.autoUpdate = false;

  progress('Merakit mobil');
  await Promise.all([breathe(), simplifierReady]);
  const car = new Group();
  const materials = createMaterials();
  const items = new Map<string, Item>();
  const parts = lighten(buildCar(materials), materials);
  for (const p of parts.values()) {
    const meshes: Item['meshes'] = [];
    p.group.traverse((o) => { if (o instanceof Mesh) meshes.push({ mesh: o, own: o.material as Material }); });
    // Mesh satuan hanya digambar saat part dipilih. Selebihnya mobil digambar oleh CarBatch.
    p.group.visible = false;
    items.set(p.id, { ...p, move: moveOf(p.id, p.system), box: new Box3().setFromObject(p.group), meshes, solid: true, shown: true });
    car.add(p.group);
  }
  const contact = buildContactShadow();
  const ghost = new MeshBasicMaterial({ color: '#d9cbe6', transparent: true, opacity: 0.045, depthWrite: false });
  const batch = new CarBatch(parts, ghost, materials.primer);
  scene.add(car, batch.group, contact);

  const camera = new PerspectiveCamera(32, 1, 0.1, 900);
  const controls = new OrbitControls(camera, canvas);
  controls.enablePan = false;
  controls.minDistance = 0.9;
  controls.maxDistance = 17;
  controls.maxPolarAngle = Math.PI * 0.495;

  let explode = 0;
  let system: System | null = null;
  let selected: Item | null = null;
  let blockers = new Set<Item>();
  const ray = new Raycaster();
  let inset = { right: 0, bottom: 0 };
  let pick: (id: string | null) => void = () => {};

  // Gambar hanya saat ada yang berubah.
  let queued = 0;
  // Beban terberat sejak halaman dibuka, dipakai uji anggaran.
  const peak = { calls: 0, triangles: 0 };
  const draw = () => {
    queued = 0;
    renderer.render(scene, camera);
    peak.calls = Math.max(peak.calls, renderer.info.render.calls);
    peak.triangles = Math.max(peak.triangles, renderer.info.render.triangles);
  };
  const render = () => { queued ||= requestAnimationFrame(draw); };

  let carTween = 0;
  let camTween = 0;
  const tween = (ms: number, step: (k: number) => void, set: (id: number) => void) => {
    if (calm.matches) { set(0); step(1); return; }
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - t0) / ms));
      set(t < 1 ? requestAnimationFrame(tick) : 0);
      step(t * t * (3 - 2 * t));
    };
    set(requestAnimationFrame(tick));
  };

  // Kamera
  const offset = (i: Item) => new Vector3(...offsetAt(i.move, explode));
  const sphereOf = (list: Iterable<Item>) => {
    const b = new Box3();
    for (const i of list) b.union(i.box.clone().translate(offset(i)));
    return b.getBoundingSphere(new Sphere());
  };
  const subject = () => sphereOf(system ? [...items.values()].filter((i) => i.system === system) : items.values());
  const reach = (radius: number, fill: number) => {
    const v = (camera.fov * Math.PI) / 360;
    const w = Math.max(200, stage.clientWidth - inset.right) / Math.max(200, stage.clientHeight - inset.bottom);
    const h = Math.atan(Math.tan(v) * w);
    // Kalau panel menutupi sebagian layar, bagian yang tersisa lebih kecil daripada sudut pandang penuh.
    const seen = Math.max(200, stage.clientHeight - inset.bottom) / stage.clientHeight;
    return (radius * fill) / Math.sin(Math.min(v, h)) / seen;
  };
  const keepClear = () => {
    // Tebing ada di z = 9,3. Tarik kamera mendekat sebelum menembusnya.
    if (camera.position.z > CLIFF_Z) camera.position.sub(controls.target).multiplyScalar((CLIFF_Z - controls.target.z) / (camera.position.z - controls.target.z)).add(controls.target);
    if (camera.position.y < 0.2) camera.position.y = 0.2;
  };
  const fly = (target: Vector3, dir: Vector3, distance: number) => {
    cancelAnimationFrame(camTween);
    const t0 = controls.target.clone();
    const from = camera.position.clone().sub(t0);
    const [r0, d0] = [from.length(), from.clone().normalize()];
    const d1 = dir.clone().normalize();
    const angle = d0.angleTo(d1);
    // Putar lewat sumbu tegak lurus, supaya kamera mengitari mobil dan tidak menembusnya.
    const axis = d0.clone().cross(d1);
    if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0);
    axis.normalize();
    tween(900, (k) => {
      controls.target.lerpVectors(t0, target, k);
      camera.position.copy(d0).applyAxisAngle(axis, angle * k).multiplyScalar(r0 + (distance - r0) * k).add(controls.target);
      controls.update();
      keepClear();
      camera.lookAt(controls.target);
      render();
    }, (id) => { camTween = id; });
  };
  // Mobil terurai banyak berisi ruang kosong, jadi boleh memenuhi bingkai lebih rapat.
  const fill = () => 0.82 - 0.2 * explode;
  const homeDir = () => (stage.clientWidth < stage.clientHeight ? new Vector3(10.5, 1.6, 4.6) : new Vector3(5.3, system || explode > 0.2 ? 1.7 : 0.7, 4.3));
  const frame = () => { const s = subject(); fly(s.center, homeDir(), reach(s.radius, fill())); };
  const frameSelected = (i: Item) => {
    const s = sphereOf([i]);
    const c = s.center;
    const from = camera.position.clone().sub(controls.target).normalize();
    // Lihat part sisi kiri dari kiri dan sebaliknya. Part tengah dilihat dari arah sekarang.
    if (Math.abs(c.z) > 0.25 && Math.sign(from.z) !== Math.sign(c.z)) from.z = Math.sign(c.z) * Math.max(0.55, Math.abs(from.z));
    // Part di ujung depan atau belakang bodi dilihat dari luar, bukan menembus kabin.
    if (i.system === 'bodi' && Math.abs(c.x) > 0.9 && from.x * Math.sign(c.x) < 0.5) from.x = Math.sign(c.x) * 0.7;
    // Di sisi kiri ada guardrail, jadi kamera naik sedikit untuk melihat dari atasnya.
    from.y = Math.min(0.8, Math.max(c.z < -0.25 ? 0.6 : 0.34, from.y));
    const distance = Math.max(1.5, reach(s.radius, 2));
    // Pudarkan part yang menghalangi pandangan dari posisi kamera yang dituju.
    from.normalize();
    scene.updateMatrixWorld();
    ray.set(c.clone().addScaledVector(from, distance), from.clone().negate());
    const own = ray.intersectObject(i.group, true)[0]?.distance ?? distance - s.radius;
    blockers = new Set();
    for (const o of items.values()) if (o !== i && o.solid && (ray.intersectObject(o.group, true)[0]?.distance ?? Infinity) < own - 0.004) blockers.add(o);
    if (blockers.size) restyle();
    fly(c, from, distance);
  };

  // Tampilan part
  let glow: Material[] = [];
  // Bayangan warna di atas part terpilih, supaya tetap terlihat di balik part lain.
  const xray = new MeshBasicMaterial({ color: '#ffa826', transparent: true, opacity: 0.1, depthTest: false, depthWrite: false, fog: false });
  let marks: Mesh[] = [];
  const restyle = () => {
    for (const m of glow) m.dispose();
    glow = [];
    for (const m of marks) m.removeFromParent();
    marks = [];
    if (selected) for (const { mesh } of selected.meshes) { const m = new Mesh(mesh.geometry, xray); m.renderOrder = 10; mesh.add(m); marks.push(m); }
    // Part dalam yang dipilih harus terlihat, jadi sistem lain dipudarkan.
    const peek = selected && !system && selected.system !== 'bodi' && !OUTER.test(selected.id) ? selected.system : null;
    const only = system ?? peek;
    const lit = new Map<Material, Material>();
    for (const i of items.values()) {
      i.solid = i === selected || ((!only || i.system === only) && !blockers.has(i));
      const alone = i === selected;
      i.group.visible = alone && i.shown;
      batch.show(i.id, !i.shown || alone ? 'none' : i.solid ? 'solid' : 'ghost');
      if (alone) for (const { mesh, own } of i.meshes) {
        let m = own;
        if (own instanceof MeshStandardMaterial) {
          m = lit.get(own) ?? own.clone();
          if (!lit.has(own)) {
            lit.set(own, m);
            glow.push(m);
            const s = m as MeshStandardMaterial;
            if (!s.emissiveMap) { s.emissive = new Color('#ff9a1f'); s.emissiveIntensity = 0.22; }
          }
        }
        mesh.material = m;
      }
    }
    batch.settle();
    brighten();
    renderer.shadowMap.needsUpdate = true;
    render();
  };
  // Bagian dalam menghadap sisi teduh, jadi cahaya langit dinaikkan saat mobil dibuka.
  const brighten = () => { scene.environmentIntensity = 1.6 + 1.1 * Math.max(explode, system || (selected && selected.system !== 'bodi') ? 0.8 : 0); };
  const place = () => {
    brighten();
    for (const i of items.values()) {
      const o = offset(i);
      i.group.position.copy(o);
      batch.move(i.id, o.x, o.y, o.z);
    }
    contact.material = Object.assign(contact.material as MeshBasicMaterial, { opacity: 0.86 * (1 - 0.65 * explode) });
    renderer.shadowMap.needsUpdate = true;
  };
  const setExplode = (e: number) => {
    const framing = () => { const s = selected ? sphereOf([selected]) : subject(); return { center: s.center, distance: reach(s.radius, selected ? 1 : fill()) }; };
    const before = framing();
    explode = Math.min(1, Math.max(0, e));
    camera.fov = lens();
    camera.updateProjectionMatrix();
    place();
    // Penghalang dihitung untuk posisi lama, jadi tidak berlaku lagi.
    if (blockers.size) { blockers = new Set(); restyle(); }
    // Kamera ikut bergeser dan mundur sebanding dengan ukuran mobil, dari arah yang sedang dipakai pengunjung.
    if (!camTween) {
      const after = framing();
      const arm = camera.position.clone().sub(controls.target).multiplyScalar(after.distance / before.distance);
      controls.target.add(after.center).sub(before.center);
      camera.position.copy(controls.target).add(arm);
      controls.update();
      keepClear();
    }
    render();
  };

  // Memilih di kanvas: bedakan klik dari putaran kamera.
  let down: { x: number; y: number; id: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => { down = e.isPrimary ? { x: e.clientX, y: e.clientY, id: e.pointerId } : null; });
  canvas.addEventListener('pointerup', (e) => {
    const d = down;
    down = null;
    if (!d || d.id !== e.pointerId || e.button !== 0 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) return;
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera);
    const hit = ray.intersectObjects([...items.values()].filter((i) => i.solid).map((i) => i.group), true)[0];
    let o: Object3D | null = hit?.object ?? null;
    while (o && !items.has(o.name)) o = o.parent;
    pick(o?.name ?? null);
  });

  // Putar dan perbesar dengan keyboard saat kanvas mendapat fokus.
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', 'Mobil 3D. Tombol panah memutar, plus dan minus memperbesar atau memperkecil.');
  canvas.addEventListener('keydown', (e) => {
    const turn: Record<string, [number, number, number]> = { ArrowLeft: [-0.12, 0, 1], ArrowRight: [0.12, 0, 1], ArrowUp: [0, -0.08, 1], ArrowDown: [0, 0.08, 1], '+': [0, 0, 0.9], '=': [0, 0, 0.9], '-': [0, 0, 1.11] };
    const t = turn[e.key];
    if (!t || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    stopCamera();
    const arm = camera.position.clone().sub(controls.target);
    const r = Math.min(controls.maxDistance, Math.max(controls.minDistance, arm.length() * t[2]));
    const polar = Math.min(controls.maxPolarAngle, Math.max(0.15, Math.acos(arm.y / arm.length()) + t[1]));
    camera.position.setFromSphericalCoords(r, polar, Math.atan2(arm.x, arm.z) + t[0]).add(controls.target);
    controls.update();
    keepClear();
    render();
  });
  const stopCamera = () => { cancelAnimationFrame(camTween); camTween = 0; };
  controls.addEventListener('start', stopCamera);
  controls.addEventListener('change', () => { if (!camTween) keepClear(); render(); });

  // Lensa sedikit melebar saat terurai, karena tebing membatasi seberapa jauh kamera bisa mundur.
  const lens = () => (stage.clientWidth < stage.clientHeight ? 40 : 32) + 8 * explode;

  const size = () => {
    const w = Math.max(1, stage.clientWidth), h = Math.max(1, stage.clientHeight);
    renderer.setPixelRatio(Math.min(devicePixelRatio, touch.matches ? 1.5 : 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = lens();
    if (inset.right || inset.bottom) camera.setViewOffset(w, h, inset.right / 2, inset.bottom / 2, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  };
  // Mengubah ukuran mengosongkan kanvas, jadi gambar langsung di langkah yang sama.
  let tall = stage.clientWidth < stage.clientHeight;
  const observer = new ResizeObserver(() => {
    size();
    draw();
    // Ponsel diputar: bingkai lama tidak cocok lagi.
    const now = stage.clientWidth < stage.clientHeight;
    if (now !== tall && !selected) frame();
    tall = now;
  });

  progress('Mengatur cahaya senja');
  await breathe();
  stage.append(canvas);
  size();
  place();
  restyle();
  const s = subject();
  controls.target.copy(s.center);
  camera.position.copy(homeDir()).setLength(reach(s.radius, 0.82)).add(s.center);
  controls.update();
  keepClear();
  draw();
  observer.observe(stage);

  if (import.meta.env.DEV) {
    Object.assign(window, {
      __look: (p: number[], t = [0, 0.6, 0], fov = 28) => {
        stopCamera();
        controls.maxDistance = 100;
        camera.fov = fov;
        camera.position.set(p[0], p[1], p[2]);
        controls.target.set(t[0], t[1], t[2]);
        camera.updateProjectionMatrix();
        controls.update();
        draw();
      },
      __show: (keys?: string[]) => { for (const i of items.values()) i.shown = !keys || keys.includes(i.system) || keys.includes(i.id); restyle(); },
      __info: () => ({ ...renderer.info.render, peak }),
      __state: () => ({ explode, system, selected: selected?.id ?? null, moving: !!(camTween || carTween), solid: [...items.values()].filter((i) => i.solid).length, camera: camera.position.toArray(), paint: (materials.paint as MeshStandardMaterial).color.getHexString() }),
      /** Titik layar tempat sebuah part terlihat, untuk uji klik. */
      __screen: (id: string) => { const c = sphereOf([items.get(id)!]).center.project(camera); const r = canvas.getBoundingClientRect(); return [r.left + ((c.x + 1) / 2) * r.width, r.top + ((1 - c.y) / 2) * r.height]; },
    });
  }

  return {
    parts: [...items.values()].map(({ id, system: s }) => ({ id, system: s })),
    setExplode: (e) => { cancelAnimationFrame(carTween); carTween = 0; setExplode(e); },
    animateExplode(to, step) {
      cancelAnimationFrame(carTween);
      const from = explode;
      tween(1600 * Math.abs(to - from) + 200, (k) => { const e = from + (to - from) * k; setExplode(e); step(e); }, (id) => { carTween = id; });
    },
    focus(next) { system = next; restyle(); frame(); },
    select(id) {
      const next = id ? items.get(id) ?? null : null;
      if (next === selected) return;
      selected = next;
      blockers = new Set();
      restyle();
      if (selected) frameSelected(selected);
    },
    setPaint(p) { (materials.paint as MeshStandardMaterial).color.set(PAINTS[p]); restyle(); },
    home: frame,
    setInset(right, bottom) {
      if (right === inset.right && bottom === inset.bottom) return;
      inset = { right, bottom };
      size();
      draw();
    },
    onPick(f) { pick = f; },
    dispose() { observer.disconnect(); renderer.dispose(); },
  };
}
