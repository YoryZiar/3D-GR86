import { CanvasTexture, Color, DoubleSide, FrontSide, BackSide, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';

export const PAINTS = { merah: '#b3121a', putih: '#e9e7e1', abu: '#5a6066' } as const;
export type Paint = keyof typeof PAINTS;

function canvas(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true): CanvasTexture {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  draw(el.getContext('2d')!);
  const t = new CanvasTexture(el);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
}

export function createMaterials() {
  const paint = new MeshPhysicalMaterial({
    color: PAINTS.merah, metalness: 0.25, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04, side: FrontSide, shadowSide: DoubleSide,
  });
  const std = (color: string, roughness: number, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness, side: DoubleSide });
  const glass = new MeshPhysicalMaterial({
    color: '#0b1013', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.62, side: DoubleSide, clearcoat: 1, depthWrite: false,
  });
  const lens = new MeshPhysicalMaterial({
    color: '#dfe8ee', roughness: 0.02, transparent: true, opacity: 0.16, side: DoubleSide, clearcoat: 1, depthWrite: false,
  });
  const tailLens = new MeshPhysicalMaterial({
    color: '#7d0508', roughness: 0.08, transparent: true, opacity: 0.55, side: DoubleSide, clearcoat: 1,
  });
  const mesh = canvas(128, 128, (c) => {
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = '#fff';
    c.fillRect(0, 0, 128, 128);
    c.globalCompositeOperation = 'destination-out';
    const hole = (x: number, y: number) => {
      c.beginPath();
      for (let i = 0; i < 6; i++) c.lineTo(x + 36 * Math.cos((i * Math.PI) / 3), y + 22 * Math.sin((i * Math.PI) / 3));
      c.fill();
    };
    hole(64, 32); hole(0, 96); hole(128, 96);
  }, false);
  const grille = new MeshStandardMaterial({ color: '#3a3e43', roughness: 0.45, metalness: 0.2, map: mesh, alphaTest: 0.5, side: DoubleSide });
  const grain = canvas(256, 256, (c) => {
    c.fillStyle = '#808080';
    c.fillRect(0, 0, 256, 256);
    // Bintik acak berbenih tetap, untuk serat kulit.
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 5200; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.2)';
      c.beginPath();
      c.arc(rnd() * 256, rnd() * 256, 0.8 + rnd() * 1.8, 0, 7);
      c.fill();
    }
  }, false);
  const skin = (color: string, roughness: number) => new MeshStandardMaterial({ color, roughness, bumpMap: grain, bumpScale: 0.6, side: DoubleSide });
  const cluster = canvas(512, 256, (c) => {
    c.fillStyle = '#05070a';
    c.fillRect(0, 0, 512, 256);
    c.translate(256, 138);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (0.8 + (1.4 * i) / 8);
      c.strokeStyle = i >= 7 ? '#ff4030' : '#e8edf0';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(Math.cos(a) * 104, Math.sin(a) * 104);
      c.lineTo(Math.cos(a) * 120, Math.sin(a) * 120);
      c.stroke();
      c.fillStyle = c.strokeStyle;
      c.font = '600 21px sans-serif';
      c.fillText(String(i), Math.cos(a) * 84, Math.sin(a) * 84);
    }
    c.fillStyle = '#e8edf0';
    c.font = '700 54px sans-serif';
    c.fillText('N', 0, 4);
    c.font = '500 16px sans-serif';
    c.fillText('x1000 r/min', 0, 56);
  });
  const nav = canvas(512, 288, (c) => {
    c.fillStyle = '#0b1116';
    c.fillRect(0, 0, 512, 288);
    c.strokeStyle = '#31424d';
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(0, 230); c.bezierCurveTo(150, 260, 90, 90, 230, 130); c.bezierCurveTo(360, 170, 300, 20, 512, 50);
    c.stroke();
    c.strokeStyle = '#e08a3c';
    c.lineWidth = 5;
    c.stroke();
  });
  const screen = (map: CanvasTexture) => new MeshStandardMaterial({ color: '#000', emissive: new Color('#fff'), emissiveMap: map, emissiveIntensity: 0.9, roughness: 0.2 });
  return {
    leather: skin('#2c2e31', 0.55),
    suede: skin('#4a4d52', 0.95),
    softTouch: skin('#313438', 0.75),
    carpet: skin('#232528', 1),
    accent: skin('#8e1016', 0.7),
    cluster: screen(cluster),
    nav: screen(nav),
    cast: std('#9a9d9f', 0.58, 0.7),
    iron: std('#63676b', 0.62, 0.7),
    armBlack: std('#3b3f44', 0.48, 0.45),
    springPaint: std('#a3181c', 0.4, 0.1),
    frame: std('#767b80', 0.62, 0.3),
    exhaust: std('#a39a8c', 0.4, 0.9),
    copper: std('#8a4f2a', 0.45, 0.8),
    batteryCase: std('#3c4248', 0.5),
    paint,
    primer: new MeshStandardMaterial({ color: '#1d1f21', roughness: 0.85, side: BackSide }),
    glass, lens, tailLens, grille,
    blackGloss: std('#0a0b0c', 0.18),
    blackPlastic: std('#26292c', 0.62),
    rubber: std('#1c1d1f', 0.88),
    void: std('#050506', 1),
    plate: std('#d8d8d2', 0.6),
    rim: std('#54585d', 0.34, 0.8),
    steel: std('#8d9196', 0.38, 0.9),
    alloy: std('#b4b8bb', 0.42, 0.75),
    chrome: std('#d5d9dc', 0.12, 1),
    caliper: std('#3a3d41', 0.5, 0.6),
    lampOn: new MeshStandardMaterial({ color: '#fff', emissive: new Color('#fff1dc'), emissiveIntensity: 3 }),
    tailOn: new MeshStandardMaterial({ color: '#400', emissive: new Color('#ff1a12'), emissiveIntensity: 2.6 }),
    amber: std('#b85a10', 0.3),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
