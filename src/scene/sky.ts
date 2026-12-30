import { BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { fbm, noise } from '../geometry/math';

/** Matahari rendah di atas lembah, sedikit ke arah depan mobil. */
export const SUN = new Vector3(0.66, 0.16, -0.74).normalize();
export const HAZE = new Color('#c58a78');

export function buildSky(): Mesh {
  const mat = new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { sun: { value: SUN } },
    vertexShader: /* glsl */ `
      varying vec3 dir;
      void main() {
        dir = position;
        vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 sun;
      varying vec3 dir;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
      void main() {
        vec3 d = normalize(dir);
        float h = max(d.y, 0.0);
        float toward = dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(sun.x, 0.0, sun.z))) * 0.5 + 0.5;
        // Ufuk hangat di sisi matahari, merah muda keunguan di sisi seberangnya.
        vec3 horizon = mix(vec3(0.40, 0.27, 0.36), vec3(1.55, 0.62, 0.22), pow(toward, 2.2));
        vec3 middle = mix(vec3(0.22, 0.22, 0.38), vec3(0.72, 0.42, 0.38), pow(toward, 1.6));
        vec3 zenith = vec3(0.075, 0.115, 0.245);
        vec3 c = mix(horizon, middle, smoothstep(0.0, 0.2, h));
        c = mix(c, zenith, smoothstep(0.12, 0.78, h));
        float a = max(dot(d, sun), 0.0);
        c += vec3(1.9, 0.85, 0.3) * pow(a, 14.0) * 0.55 + vec3(3.2, 1.7, 0.7) * pow(a, 160.0);
        c += vec3(26.0, 15.0, 7.0) * smoothstep(0.99955, 0.9998, a);
        // Awan tipis memanjang, tersinari dari bawah.
        vec2 q = d.xz / (h + 0.11);
        float cl = fbm(q * vec2(0.55, 1.5) + 3.0);
        cl = smoothstep(0.5, 0.78, cl) * smoothstep(0.02, 0.16, h) * (1.0 - smoothstep(0.5, 0.95, h));
        vec3 lit = mix(vec3(0.46, 0.33, 0.44), vec3(2.0, 0.85, 0.42), pow(toward, 2.0));
        c = mix(c, lit, cl * 0.62);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sky = new Mesh(new SphereGeometry(400, 48, 32), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -10;
  return sky;
}

/** Punggung gunung berlapis di seberang lembah. Makin jauh makin menyatu dengan ufuk. */
export function buildRidges(): Group {
  const g = new Group();
  const layers = [
    { r: 360, base: 16, amp: 40, color: '#9c7a88', seed: 3, tree: 0 },
    { r: 290, base: 2, amp: 40, color: '#6f5b78', seed: 11, tree: 0.6 },
    { r: 220, base: -12, amp: 38, color: '#47415d', seed: 23, tree: 1.4 },
    { r: 155, base: -24, amp: 32, color: '#2a2d3d', seed: 41, tree: 2.6 },
  ];
  for (const l of layers) {
    const n = 420;
    const pos: number[] = [];
    const col: number[] = [];
    const idx: number[] = [];
    const top = new Color(l.color);
    const low = top.clone().lerp(HAZE, 0.42);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      const [x, z] = [Math.cos(a), Math.sin(a)];
      const u = x * 2.4 + l.seed, v = z * 2.4 + l.seed * 1.7;
      const y = l.base + l.amp * (fbm(u, v, 4) * 1.5 - 0.35) + l.tree * noise(i * 1.9, l.seed);
      pos.push(x * l.r, y, z * l.r, x * l.r, -70, z * l.r);
      col.push(top.r, top.g, top.b, low.r, low.g, low.b);
      if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3));
    geo.setIndex(idx);
    const m = new Mesh(geo, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide, fog: false }));
    g.add(m);
  }
  return g;
}
