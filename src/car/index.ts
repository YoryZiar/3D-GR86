import type { Group } from 'three';
import type { Materials } from '../materials';
import { buildChassis } from './chassis';
import { buildDrivetrain } from './drivetrain';
import { buildEngine } from './engine';
import { buildExterior } from './exterior';
import { buildInterior } from './interior';
import { buildSuspension } from './suspension';

export type System = 'bodi' | 'kaki' | 'mesin' | 'interior' | 'rangka';
export interface Part { id: string; system: System; group: Group }

const WHEEL = /^(ban|velg|cakram|kaliper)-/;

export function buildCar(m: Materials): Map<string, Part> {
  const car = new Map<string, Part>();
  const put = (parts: Map<string, Group>, system: (id: string) => System) => {
    for (const [id, group] of parts) {
      if (car.has(id)) throw new Error(`Id part ganda: ${id}`);
      car.set(id, { id, system: system(id), group });
    }
  };
  put(buildExterior(m), (id) => (WHEEL.test(id) ? 'kaki' : 'bodi'));
  put(buildSuspension(m), () => 'kaki');
  put(buildEngine(m), () => 'mesin');
  put(buildDrivetrain(m), () => 'mesin');
  put(buildInterior(m), () => 'interior');
  put(buildChassis(m), () => 'rangka');
  return car;
}
