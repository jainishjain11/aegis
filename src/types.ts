import type { SatRec } from 'satellite.js';

export type OrbitClass = 'LEO' | 'MEO' | 'GEO';
export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Critical';
export type Constellation = 'ISS' | 'Starlink' | 'GPS' | 'GOES' | 'NOAA' | 'Other';

export interface Tle { name: string; line1: string; line2: string; }

export interface Satellite {
  id: string;
  name: string;
  constellation: Constellation;
  satrec: SatRec;
  tle: Tle;
}

export interface Vec3 { x: number; y: number; z: number; }

export interface RiskBreakdown {
  altitude: number;
  belt: number;
  saa: number;
  multiplier: number;
  total: number;
  level: RiskLevel;
  lShell: number;
  magLat: number;
  beltName: 'Inner' | 'Outer' | 'None';
  inSaa: boolean;
}

export interface SatState {
  sat: Satellite;
  lat: number;
  lon: number;
  alt: number; // km
  speed: number; // km/s
  eci: Vec3; // km
  vel: Vec3; // km/s
  ecf: Vec3; // km
  orbit: OrbitClass;
  risk: RiskBreakdown;
}

export interface Conjunction {
  a: SatState;
  b: SatState;
  distance: number; // km
  relSpeed: number; // km/s
  coOrbiting: boolean;
}

export interface KpSample { time: number; kp: number; }

export interface SpaceWeather {
  kp: number;
  windSpeed: number;
  bz: number | null;
  density: number | null; // protons per cm^3
  forecast: KpSample[];
  live: { kp: boolean; wind: boolean; forecast: boolean };
}
