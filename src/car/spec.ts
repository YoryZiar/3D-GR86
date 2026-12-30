// Semua ukuran dalam meter. X = depan, Y = atas, Z = kanan. Titik nol ada di tanah, di tengah jarak sumbu roda.
export const SPEC = {
  length: 4.265,
  width: 1.775,
  height: 1.31,
  wheelbase: 2.575,
  trackFront: 1.52,
  trackRear: 1.55,
  tyre: { width: 0.215, aspect: 0.4, rim: 18 * 0.0254 },
  discFront: 0.295,
  discRear: 0.29,
  archRadius: 0.352,
} as const;

export const TYRE_RADIUS = SPEC.tyre.rim / 2 + SPEC.tyre.width * SPEC.tyre.aspect;
export const AXLE_F = SPEC.wheelbase / 2;
export const AXLE_R = -SPEC.wheelbase / 2;
export const NOSE_X = 2.147;
export const TAIL_X = NOSE_X - SPEC.length;
