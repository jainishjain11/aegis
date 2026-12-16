import type { Constellation, Tle } from '../types';
import { FALLBACK_TLES } from '../data/fallbackTles';

const URL = 'https://celestrak.org/NORAD/elements/gp.php?GROUP=active&FORMAT=tle';
const CACHE_KEY = 'svm.tle.v1';
const CACHE_MS = 2 * 60 * 60 * 1000; // CelesTrak refreshes about every 2 h and blocks repeat downloads
const LIMIT = 250;

export function parseTle(text: string): Tle[] {
  const lines = text.split(/\r?\n/).map((l) => l.trimEnd()).filter(Boolean);
  const out: Tle[] = [];
  for (let i = 0; i + 2 < lines.length; ) {
    if (lines[i + 1].startsWith('1 ') && lines[i + 2].startsWith('2 ')) {
      out.push({ name: lines[i].trim(), line1: lines[i + 1], line2: lines[i + 2] });
      i += 3;
    } else i += 1;
  }
  return out;
}

export function constellationOf(name: string): Constellation {
  const n = name.toUpperCase();
  if (n.startsWith('ISS (')) return 'ISS';
  if (n.startsWith('STARLINK')) return 'Starlink';
  if (n.startsWith('GPS ') || n.startsWith('NAVSTAR')) return 'GPS';
  if (n.startsWith('GOES')) return 'GOES';
  if (n.startsWith('NOAA')) return 'NOAA';
  return 'Other';
}

/** The file is ordered by catalog number, so a literal first-250 slice has no Starlink. Pick a mix. */
export function selectSatellites(all: Tle[], limit = LIMIT): Tle[] {
  const quota: Record<Constellation, number> = { ISS: 10, Starlink: 110, GPS: 32, GOES: 10, NOAA: 10, Other: 0 };
  const picked = new Set<Tle>();
  (Object.keys(quota) as Constellation[]).forEach((c) => {
    all.filter((t) => constellationOf(t.name) === c).slice(0, quota[c]).forEach((t) => picked.add(t));
  });
  for (const t of all) {
    if (picked.size >= limit) break;
    if (constellationOf(t.name) === 'Other') picked.add(t);
  }
  return [...picked].slice(0, limit);
}

export interface TleResult { tles: Tle[]; source: 'live' | 'cache' | 'fallback'; }

export async function loadTles(): Promise<TleResult> {
  let cached: { at: number; tles: Tle[] } | null = null;
  try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null'); } catch { cached = null; }
  if (cached && Date.now() - cached.at < CACHE_MS) return { tles: cached.tles, source: 'cache' };
  try {
    const res = await fetch(URL, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const tles = selectSatellites(parseTle(await res.text()));
    if (tles.length < FALLBACK_TLES.length) throw new Error('Unexpected TLE response');
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ at: Date.now(), tles })); } catch { /* storage unavailable */ }
    return { tles, source: 'live' };
  } catch (err) {
    console.warn('CelesTrak unavailable:', err);
    return cached ? { tles: cached.tles, source: 'cache' } : { tles: FALLBACK_TLES, source: 'fallback' };
  }
}
