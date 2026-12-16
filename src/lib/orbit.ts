import { degreesLat, degreesLong, eciToEcf, eciToGeodetic, gstime, propagate, twoline2satrec } from 'satellite.js';
import type { Satellite, SatState, Tle, Vec3 } from '../types';
import { assessRisk, orbitClass } from './risk';
import { constellationOf } from './tle';

export function buildSatellites(tles: Tle[]): Satellite[] {
  const byId = new Map<string, Satellite>();
  for (const tle of tles) {
    const satrec = twoline2satrec(tle.line1, tle.line2);
    if (satrec.error) continue;
    const id = tle.line1.slice(2, 7).trim();
    byId.set(id, { id, name: tle.name, constellation: constellationOf(tle.name), satrec, tle });
  }
  return [...byId.values()];
}

function positionAt(sat: Satellite, date: Date): { position: Vec3; velocity: Vec3 } | null {
  const pv = propagate(sat.satrec, date);
  if (!pv) return null;
  const { position, velocity } = pv;
  if (!position || !velocity || typeof position !== 'object' || typeof velocity !== 'object') return null;
  if (!Number.isFinite(position.x) || !Number.isFinite(velocity.x)) return null;
  return { position, velocity };
}

export function computeState(sat: Satellite, date: Date, kp: number): SatState | null {
  const pv = positionAt(sat, date);
  if (!pv) return null;
  const gmst = gstime(date);
  const geo = eciToGeodetic(pv.position, gmst);
  const lat = degreesLat(geo.latitude);
  const lon = degreesLong(geo.longitude);
  const alt = geo.height;
  if (!(alt > 80)) return null; // decayed
  const v = pv.velocity;
  return {
    sat, lat, lon, alt,
    speed: Math.hypot(v.x, v.y, v.z),
    eci: pv.position,
    vel: v,
    ecf: eciToEcf(pv.position, gmst),
    orbit: orbitClass(alt),
    risk: assessRisk(lat, lon, alt, kp),
  };
}

/** One full revolution, frozen into the Earth frame of `date` so the orbit draws as a closed ellipse. */
export function orbitTrail(sat: Satellite, date: Date, samples = 180): Vec3[] {
  const periodMin = (2 * Math.PI) / sat.satrec.no; // `no` is radians per minute
  const gmst = gstime(date);
  const points: Vec3[] = [];
  for (let i = 0; i <= samples; i++) {
    const pv = positionAt(sat, new Date(date.getTime() + (i / samples) * periodMin * 60000));
    if (pv) points.push(eciToEcf(pv.position, gmst));
  }
  return points;
}
