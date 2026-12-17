import type { KpSample, SpaceWeather } from '../types';

const BASE = 'https://services.swpc.noaa.gov';
const KP_URL = `${BASE}/json/planetary_k_index_1m.json`;
const WIND_URL = `${BASE}/json/rtsw/rtsw_wind_1m.json`; // solar wind speed
const MAG_URL = `${BASE}/json/rtsw/rtsw_mag_1m.json`; // interplanetary magnetic field (Bz)
const FORECAST_URL = `${BASE}/products/noaa-planetary-k-index-forecast.json`;
const HOUR = 3600000;

type Row = Record<string, unknown>;

const parseTime = (v: unknown): number => {
  const s = String(v).replace(' ', 'T');
  return Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(s) ? s : `${s}Z`);
};

const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) && n > -9000 ? n : null;
};

/** Accepts both the current object rows and the older header-row array layout, any key casing. */
export function toRows(data: unknown): Row[] {
  if (!Array.isArray(data) || data.length === 0) return [];
  const rows: Row[] = Array.isArray(data[0])
    ? data.slice(1).map((r: unknown[]) => Object.fromEntries((data[0] as string[]).map((k, i) => [k, r[i]])))
    : (data as Row[]);
  return rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.toLowerCase(), v])));
}

/** Newest usable value of `key`, preferring the spacecraft flagged active. */
export function latest(rows: Row[], key: string): number | null {
  const usable = rows.filter((r) => num(r[key]) !== null);
  const active = usable.filter((r) => r.active === true);
  let best: number | null = null;
  let bestTime = -Infinity;
  for (const r of active.length ? active : usable) {
    const t = parseTime(r.time_tag);
    if (t > bestTime) { bestTime = t; best = num(r[key]); }
  }
  return best;
}

export function parseForecast(data: unknown): KpSample[] {
  return toRows(data)
    .map((r) => ({ time: parseTime(r.time_tag), kp: num(r.kp) }))
    .filter((s): s is KpSample => Number.isFinite(s.time) && s.kp !== null)
    .sort((a, b) => a.time - b.time);
}

export function fallbackForecast(now = Date.now()): KpSample[] {
  const start = Math.floor(now / (3 * HOUR)) * 3 * HOUR - 9 * HOUR;
  const pattern = [2, 2.33, 1.67, 2.33, 2, 2.67, 3, 3.33, 2.67, 2, 2.33, 3, 3.67, 4.33, 5, 4.33, 3.33, 2.67, 2.33, 2, 1.67, 2, 2.33, 2, 1.67, 2, 2.33, 2, 2];
  return pattern.map((kp, i) => ({ time: start + i * 3 * HOUR, kp }));
}

export const fallbackWeather = (): SpaceWeather => ({
  kp: 2.33, windSpeed: 420, bz: null, density: null, forecast: fallbackForecast(),
  live: { kp: false, wind: false, forecast: false },
});

async function getJson(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(12000), cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  // SWPC files occasionally contain NUL bytes or bare NaN
  return JSON.parse((await res.text()).replace(/\u0000/g, '').replace(/\bNaN\b/g, 'null'));
}

export async function loadSpaceWeather(): Promise<SpaceWeather> {
  const [kp, wind, mag, forecast] = await Promise.allSettled([KP_URL, WIND_URL, MAG_URL, FORECAST_URL].map(getJson));
  const out = fallbackWeather();
  if (kp.status === 'fulfilled') {
    const rows = toRows(kp.value);
    const v = latest(rows, 'estimated_kp') ?? latest(rows, 'kp_index');
    if (v !== null) { out.kp = v; out.live.kp = true; }
  }
  if (wind.status === 'fulfilled') {
    const v = latest(toRows(wind.value), 'proton_speed');
    if (v !== null) { out.windSpeed = v; out.live.wind = true; }
    out.density = latest(toRows(wind.value), 'proton_density');
  }
  if (mag.status === 'fulfilled') out.bz = latest(toRows(mag.value), 'bz_gsm');
  if (forecast.status === 'fulfilled') {
    const samples = parseForecast(forecast.value);
    if (samples.length) { out.forecast = samples; out.live.forecast = true; }
  }
  return out;
}

/** Kp in force at `time`: live value near now, otherwise the 3-hour forecast/observed bin. */
export function kpAt(weather: SpaceWeather, time: number, offsetHours: number): number {
  if (offsetHours === 0) return weather.kp;
  let kp = weather.kp;
  for (const s of weather.forecast) {
    if (s.time > time) break;
    kp = time - s.time < 3 * HOUR ? s.kp : weather.kp;
  }
  return kp;
}
