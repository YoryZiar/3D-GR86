import { CanvasTexture, DirectionalLight, Mesh, MeshBasicMaterial, PlaneGeometry, PMREMGenerator, Vector3, type Scene, type Texture, type WebGLRenderer } from 'three';
import { SUN } from './sky';

export function buildSun(shadowSize: number): DirectionalLight {
  const sun = new DirectionalLight('#ffb27a', 3.4);
  sun.position.copy(SUN).multiplyScalar(14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 4.2, bottom: -3.4, near: 2, far: 34 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.028;
  sun.shadow.radius = 3;
  return sun;
}

/** Pantulan diambil dari adegan sendiri, dari posisi mobil. Panggil sebelum mobil dimasukkan. */
export function bakeEnvironment(renderer: WebGLRenderer, scene: Scene): Texture {
  const pmrem = new PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0, 0.1, 500, { size: 256, position: new Vector3(0, 0.9, 0) });
  pmrem.dispose();
  return target.texture;
}

/** Bayangan kontak lembut di kolong mobil, karena cahaya langit tidak ikut dihitung di peta bayangan. */
export function buildContactShadow(): Mesh {
  const el = document.createElement('canvas');
  el.width = 512;
  el.height = 256;
  const c = el.getContext('2d')!;
  c.filter = 'blur(17px)';
  c.fillStyle = 'rgba(0,0,0,.9)';
  c.beginPath();
  c.roundRect(52, 50, 408, 156, 56);
  c.fill();
  const m = new Mesh(new PlaneGeometry(5.3, 2.65).rotateX(-Math.PI / 2), new MeshBasicMaterial({
    map: new CanvasTexture(el), color: '#000', transparent: true, opacity: 0.86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  }));
  m.position.set(0.015, 0.008, 0);
  return m;
}
