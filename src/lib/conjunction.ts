import type { Conjunction, SatState } from '../types';

export const CONJUNCTION_KM = 50;

export function findConjunctions(states: SatState[], thresholdKm = CONJUNCTION_KM): Conjunction[] {
  const out: Conjunction[] = [];
  for (let i = 0; i < states.length; i++) {
    for (let j = i + 1; j < states.length; j++) {
      const a = states[i];
      const b = states[j];
      const dx = a.eci.x - b.eci.x;
      if (Math.abs(dx) >= thresholdKm) continue;
      const distance = Math.hypot(dx, a.eci.y - b.eci.y, a.eci.z - b.eci.z);
      if (distance >= thresholdKm) continue;
      const relSpeed = Math.hypot(a.vel.x - b.vel.x, a.vel.y - b.vel.y, a.vel.z - b.vel.z);
      // docked modules and formation flyers are close by design
      out.push({ a, b, distance, relSpeed, coOrbiting: relSpeed < 0.05 });
    }
  }
  return out.sort((p, q) => Number(p.coOrbiting) - Number(q.coOrbiting) || p.distance - q.distance);
}
