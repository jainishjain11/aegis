import type { SpaceWeather } from '../types';
import { kpMultiplier, RISK_COLORS } from '../lib/risk';

const HOUR = 3600000;
const G_NAMES = ['Quiet (no storm)', 'G1 Minor', 'G2 Moderate', 'G3 Strong', 'G4 Severe', 'G5 Extreme'];
// NOAA G-scale: G1 starts at Kp 5- and G5 needs Kp 9
export const gLevel = (kp: number) => (kp >= 9 ? 5 : Math.min(4, Math.max(0, Math.round(kp) - 4)));
const kpColor = (kp: number) => (kp >= 5 ? RISK_COLORS.Critical : kp >= 4 ? RISK_COLORS.High : kp >= 3 ? RISK_COLORS.Moderate : RISK_COLORS.Low);
const fmt = (t: number) => `${new Date(t).toISOString().slice(5, 16).replace('T', ' ')}Z`;

export default function Weather({ weather, now }: { weather: SpaceWeather; now: number }) {
  const bins = weather.forecast.filter((s) => s.time + 3 * HOUR > now && s.time < now + 72 * HOUR);
  const g = gLevel(weather.kp);
  const peak = bins.reduce((m, s) => Math.max(m, s.kp), 0);
  const stats: [string, string, boolean][] = [
    ['Planetary Kp', weather.kp.toFixed(2), weather.live.kp],
    ['Solar wind speed', `${Math.round(weather.windSpeed)} km/s`, weather.live.wind],
    ['Proton density', weather.density === null ? 'n/a' : `${weather.density.toFixed(1)} /cm³`, weather.density !== null],
    ['IMF Bz (GSM)', weather.bz === null ? 'n/a' : `${weather.bz.toFixed(1)} nT`, weather.bz !== null],
  ];
  const impacts = [
    ['Radiation belts', `Scores for satellites in L 1.2–10 are multiplied by ${kpMultiplier(weather.kp)}× now (${kpMultiplier(peak)}× at the forecast peak). Storms can raise trapped particle flux, charging and upset rates, especially in MEO and GEO.`],
    ['South Atlantic Anomaly', 'The weak field over South America and the South Atlantic lets trapped protons reach LEO altitudes. Expect more single-event upsets during passes; operators often pause sensitive operations.'],
    ['LEO drag', `Storm heating expands the upper atmosphere and increases drag, lowering orbits and growing position errors. ${peak >= 5 ? 'Storm-level Kp is forecast: expect faster TLE ageing.' : 'No storm-level Kp is forecast.'} Drag is not part of the numeric score.`],
  ];
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
      <h1 className="text-2xl font-bold">Space Weather &amp; Forecast</h1>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(([label, value, live]) => (
          <div key={label} className="glass p-4">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">{label}</div>
            <div className="mt-1 font-mono text-2xl font-bold text-cyan-300">{value}</div>
            <div className={`text-[10px] ${live ? 'text-emerald-400' : 'text-amber-300'}`}>{live ? 'NOAA SWPC' : 'fallback / unavailable'}</div>
          </div>
        ))}
      </div>
      <section className="glass p-4">
        <h2 className="text-sm font-semibold">Geomagnetic storm status: <span style={{ color: kpColor(weather.kp) }}>{G_NAMES[g]}</span></h2>
        <div className="mt-3 grid grid-cols-6 gap-1">
          {['G0', 'G1', 'G2', 'G3', 'G4', 'G5'].map((label, i) => (
            <div key={label}>
              <div className="h-3 rounded" style={{ background: i <= g ? kpColor(i === 0 ? 0 : i + 4) : 'rgba(255,255,255,0.08)' }} />
              <div className={`mt-1 text-center text-[10px] ${i === g ? 'font-bold text-white' : 'text-slate-500'}`}>{label}</div>
            </div>
          ))}
        </div>
      </section>
      <section className="glass p-4">
        <h2 className="text-sm font-semibold">72-hour Kp forecast {weather.live.forecast ? '' : <span className="text-amber-300">(synthetic fallback, not a real forecast)</span>}</h2>
        <div className="mt-3 flex h-40 items-end gap-0.5" role="img" aria-label={`Kp forecast, peak ${peak.toFixed(2)}`}>
          {bins.map((s) => <div key={s.time} title={`${fmt(s.time)}  Kp ${s.kp.toFixed(2)}`} className="flex-1 rounded-t" style={{ height: `${Math.max(3, (s.kp / 9) * 100)}%`, background: kpColor(s.kp) }} />)}
        </div>
        {!bins.length && <p className="text-xs text-slate-400">No forecast bins available.</p>}
        <div className="mt-3 max-h-64 overflow-y-auto">
          <table className="data">
            <thead><tr><th>Window start (UTC)</th><th>Kp</th><th>G-scale</th><th>Risk multiplier</th></tr></thead>
            <tbody>
              {bins.map((s) => <tr key={s.time}><td>{fmt(s.time)}</td><td style={{ color: kpColor(s.kp) }}>{s.kp.toFixed(2)}</td><td>{G_NAMES[gLevel(s.kp)]}</td><td>{kpMultiplier(s.kp)}×</td></tr>)}
            </tbody>
          </table>
        </div>
      </section>
      <div className="grid gap-3 md:grid-cols-3">
        {impacts.map(([title, text]) => <section key={title} className="glass p-4"><h3 className="text-sm font-semibold text-cyan-300">{title}</h3><p className="mt-2 text-xs text-slate-300">{text}</p></section>)}
      </div>
    </div>
  );
}
