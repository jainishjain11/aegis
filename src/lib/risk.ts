import type { OrbitClass, RiskBreakdown, RiskLevel } from '../types';

export const EARTH_RADIUS_KM = 6371;
// Geomagnetic north pole of the centred-dipole approximation
const POLE_LAT = (80.8 * Math.PI) / 180;
const POLE_LON = (-72.7 * Math.PI) / 180;

export const RISK_COLORS: Record<RiskLevel, string> = {
  Low: '#22c55e', Moderate: '#eab308', High: '#f97316', Critical: '#ef4444',
};

export function magneticLatitude(latDeg: number, lonDeg: number): number {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const s = Math.sin(lat) * Math.sin(POLE_LAT) + Math.cos(lat) * Math.cos(POLE_LAT) * Math.cos(lon - POLE_LON);
  return (Math.asin(Math.max(-1, Math.min(1, s))) * 180) / Math.PI;
}

export function orbitClass(altKm: number): OrbitClass {
  if (altKm < 2000) return 'LEO';
  return altKm <= 35000 ? 'MEO' : 'GEO';
}

export function kpMultiplier(kp: number): number {
  if (kp >= 5) return 2.5;
  if (kp >= 4) return 2.0;
  if (kp >= 3) return 1.5;
  return 1.0;
}

export function riskLevel(score: number): RiskLevel {
  if (score >= 0.85) return 'Critical';
  if (score >= 0.6) return 'High';
  if (score >= 0.35) return 'Moderate';
  return 'Low';
}

export const inSouthAtlanticAnomaly = (lat: number, lon: number): boolean =>
  lat >= -50 && lat <= -5 && lon >= -90 && lon <= 40;

export function assessRisk(lat: number, lon: number, altKm: number, kp: number): RiskBreakdown {
  const cls = orbitClass(altKm);
  const altitude = cls === 'LEO' ? 0.1 : cls === 'MEO' ? 0.4 : 0.3;
  const magLat = magneticLatitude(lat, lon);
  const r = (EARTH_RADIUS_KM + altKm) / EARTH_RADIUS_KM;
  const lShell = r / Math.max(Math.cos((magLat * Math.PI) / 180) ** 2, 1e-6);
  const beltName = lShell >= 1.2 && lShell <= 3 ? 'Inner' : lShell > 3 && lShell <= 10 ? 'Outer' : 'None';
  const belt = beltName === 'Inner' ? 0.8 : beltName === 'Outer' ? 0.6 : 0;
  const inSaa = inSouthAtlanticAnomaly(lat, lon);
  const saa = inSaa ? 0.4 : 0;
  const multiplier = kpMultiplier(kp);
  const total = Math.min(1, Math.round((altitude + belt + saa) * multiplier * 1000) / 1000);
  return { altitude, belt, saa, multiplier, total, level: riskLevel(total), lShell, magLat, beltName, inSaa };
}
