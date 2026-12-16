import { Crosshair, X } from 'lucide-react';
import type { SatState } from '../types';
import { RISK_COLORS } from '../lib/risk';

export default function Inspector({ state, onClose, onFocus }: { state: SatState; onClose: () => void; onFocus: () => void }) {
  const r = state.risk;
  const rows: [string, string][] = [
    ['NORAD ID', state.sat.id],
    ['Constellation', state.sat.constellation],
    ['Orbit', state.orbit],
    ['Latitude', `${state.lat.toFixed(2)}°`],
    ['Longitude', `${state.lon.toFixed(2)}°`],
    ['Altitude', `${state.alt.toFixed(0)} km`],
    ['Speed', `${state.speed.toFixed(2)} km/s`],
    ['Magnetic latitude', `${r.magLat.toFixed(1)}°`],
    ['L-shell', r.lShell.toFixed(2)],
  ];
  const factors: [string, string][] = [
    ['Altitude', `+${r.altitude.toFixed(1)}`],
    [`Van Allen (${r.beltName})`, `+${r.belt.toFixed(1)}`],
    ['SAA transit', `+${r.saa.toFixed(1)}`],
    ['Space weather', `× ${r.multiplier.toFixed(1)}`],
  ];
  const table = (data: [string, string][]) => (
    <dl className="space-y-1 text-xs">
      {data.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-2"><dt className="text-slate-400">{k}</dt><dd className="font-mono">{v}</dd></div>
      ))}
    </dl>
  );
  return (
    <aside className="glass absolute bottom-32 right-3 top-24 z-20 w-72 space-y-3 overflow-y-auto p-3">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-sm font-bold">{state.sat.name}</h2>
        <button className="btn" onClick={onClose} aria-label="Close inspector"><X size={12} /></button>
      </div>
      <div>
        <div className="font-mono text-3xl font-bold" style={{ color: RISK_COLORS[r.level] }}>{r.total.toFixed(2)}</div>
        <div className="text-xs" style={{ color: RISK_COLORS[r.level] }}>{r.level} risk</div>
      </div>
      {table(factors)}
      <hr className="border-slate-800" />
      {table(rows)}
      <button className="btn w-full" onClick={onFocus}><Crosshair size={12} /> Zoom to satellite</button>
      <pre className="overflow-x-auto rounded bg-black/40 p-2 text-[9px] text-slate-400">{`${state.sat.tle.line1}\n${state.sat.tle.line2}`}</pre>
    </aside>
  );
}
