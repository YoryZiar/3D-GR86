import type { System } from './index';

export const SYSTEMS: { id: System; name: string }[] = [
  { id: 'bodi', name: 'Bodi' },
  { id: 'kaki', name: 'Kaki-kaki' },
  { id: 'mesin', name: 'Mesin dan penggerak' },
  { id: 'interior', name: 'Interior' },
  { id: 'rangka', name: 'Rangka' },
];

type V = [x: number, y: number, z: number];

/** Jarak geser penuh tiap part. Z ditulis untuk sisi kanan dan dibalik untuk sisi kiri. */
const MOVES: Record<string, V> = {
  kap: [0.75, 1.75, 0], atap: [-0.05, 2.05, 0], bagasi: [-0.8, 1.35, 0], 'bumper-depan': [1.2, 0.1, 0], 'bumper-belakang': [-0.85, 0.1, 0],
  diffuser: [-1.2, 0, 0], cowl: [0.55, 1.35, 0], 'fender-depan': [0.35, 0.55, 1.05], pintu: [0, 0.6, 1.3], 'panel-belakang': [-0.55, 0.75, 1.0], sill: [0, 0.02, 1.0],
  'kaca-depan': [0.45, 1.75, 0], 'kaca-belakang': [-0.6, 1.6, 0], 'kaca-pintu': [0, 0.95, 1.55], 'kaca-samping': [-0.35, 1.15, 1.3], grille: [1.6, 0.1, 0],
  'lampu-depan': [1.0, 0.6, 0.55], 'lampu-belakang': [-0.95, 0.5, 0.45], spion: [0.3, 0.75, 1.6], wiper: [0.65, 2.0, 0], 'ujung-knalpot': [-1.45, 0, 0],
  'ruang-roda-depan': [0.35, 0.95, 0.55], 'ruang-roda-belakang': [-0.35, 0.95, 0.4],

  'ban-depan': [0, 0, 1.6], 'ban-belakang': [0, 0, 1.6], 'velg-depan': [0, 0, 1.25], 'velg-belakang': [0, 0, 1.25], 'cakram-depan': [0, 0, 0.85], 'cakram-belakang': [0, 0, 0.85],
  'kaliper-depan': [0, 0.32, 0.72], 'kaliper-belakang': [0, 0.32, 0.72], 'strut-depan': [0, 0.42, 0.3], 'knuckle-depan': [0, 0, 0.5], 'lengan-bawah-depan': [0, 0, 0.25],
  'stabilizer-depan': [0.3, 0, 0], 'rak-kemudi': [-0.05, 0.12, 0], 'subframe-depan': [0, 0, 0], 'knuckle-belakang': [0, 0, 0.5], 'lengan-atas-belakang': [0, 0.2, 0.28],
  'lengan-bawah-belakang': [0, 0, 0.28], 'peredam-belakang': [-0.05, 0.45, 0.25], 'stabilizer-belakang': [-0.32, 0, 0], 'subframe-belakang': [0, 0, 0],

  'blok-mesin': [0.45, 0.4, 0], 'kepala-silinder': [0.45, 0.4, 0.3], 'tutup-rantai': [0.68, 0.4, 0], 'karter-oli': [0.45, 0.2, 0], intake: [0.45, 0.8, 0], 'filter-udara': [0.6, 0.95, -0.15],
  'sabuk-puli': [0.85, 0.42, 0], alternator: [0.6, 0.62, 0.22], 'kompresor-ac': [0.6, 0.62, -0.2], radiator: [1.0, 0.12, 0], 'kipas-radiator': [0.84, 0.12, 0], 'selang-pendingin': [0.72, 0.3, 0],
  aki: [0.1, 0.75, 0.2], transmisi: [0.12, 0.08, 0], 'poros-kopel': [0, 0.02, 0], diferensial: [0, 0.32, 0], 'poros-roda-belakang': [0, 0.05, 0.16], header: [0.3, 0, 0],
  knalpot: [-0.45, 0, 0], tangki: [0.1, 0.22, 0],

  'jok-depan': [0, 1.0, 0.12], 'jok-belakang': [-0.1, 1.0, 0], dasbor: [0.15, 1.05, 0], instrumen: [0.05, 1.3, 0], 'layar-tengah': [-0.05, 1.35, 0], 'panel-ac': [-0.12, 1.05, 0],
  setir: [-0.15, 1.2, 0], konsol: [0, 0.9, 0], 'tuas-transmisi': [0, 1.12, 0], 'rem-tangan': [0, 1.05, 0], pedal: [0.1, 0.8, 0], 'panel-pintu': [0, 0.65, 0.85],

  lantai: [0, 0.6, 0], karpet: [0, 0.72, 0], 'ambang-samping': [0, 0.5, 0.2], 'dinding-mesin': [0.12, 0.75, 0], 'rel-depan': [0.15, 0.45, 0.22], 'menara-strut': [0.05, 0.75, 0.2],
  'palang-tumbukan': [1.0, 0.1, 0], 'rangka-atap': [0, 1.05, 0.12], 'palang-atap': [0, 1.35, 0], 'rak-belakang': [-0.25, 0.95, 0], 'rel-belakang': [-0.1, 0.6, 0.18], 'palang-belakang': [-0.6, 0.05, 0],
};

/** Urutan bongkar: bodi, interior, rangka, mesin, lalu kaki-kaki. */
const SPAN: Record<System, [number, number]> = { bodi: [0, 0.5], interior: [0.3, 0.68], rangka: [0.36, 0.74], mesin: [0.5, 0.88], kaki: [0.6, 1] };

export interface Move { offset: V; from: number; to: number }

export function moveOf(id: string, system: System): Move {
  const side = /-(kanan|kiri)$/.exec(id)?.[1];
  const base = side ? id.slice(0, -side.length - 1) : id;
  const m = MOVES[base];
  if (!m) throw new Error(`Arah urai belum ada: ${id}`);
  const [a, b] = SPAN[system];
  // Part yang bergerak paling jauh berangkat lebih dulu, jadi lapisan terluar membuka jalan.
  const late = (1 - Math.min(1, Math.hypot(...m) / 2.3)) * 0.35 * (b - a);
  return { offset: [m[0], m[1], side === 'kiri' ? -m[2] : m[2]], from: a + late, to: b };
}

/** Geser part pada tingkat urai e (0 utuh, 1 terurai). */
export function offsetAt(m: Move, e: number): V {
  const t = Math.min(1, Math.max(0, (e - m.from) / (m.to - m.from)));
  const k = t * t * (3 - 2 * t);
  return [m.offset[0] * k, m.offset[1] * k, m.offset[2] * k];
}
