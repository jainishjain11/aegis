import { Search } from 'lucide-react';
import type { Constellation, OrbitClass, RiskLevel, SatState } from '../types';
import { RISK_COLORS } from '../lib/risk';
import type { Overlays } from './Globe';

export interface Filters { text: string; orbit: OrbitClass | 'All'; risk: RiskLevel | 'All'; constellation: Constellation | 'All'; }

interface Props {
  filters: Filters; setFilters: (f: Filters) => void;
  overlays: Overlays; setOverlays: (o: Overlays) => void;
  results: SatState[]; selectedId: string | null; onPick: (id: string) => void;
}

const OPTIONS = {
  orbit: ['All', 'LEO', 'MEO', 'GEO'],
  risk: ['All', 'Low', 'Moderate', 'High', 'Critical'],
  constellation: ['All', 'ISS', 'Starlink', 'GPS', 'GOES', 'NOAA', 'Other'],
} as const;

export default function Sidebar({ filters, setFilters, overlays, setOverlays, results, selectedId, onPick }: Props) {
  return (
    <aside className="glass absolute bottom-32 left-3 top-24 z-10 flex w-64 flex-col gap-2 p-3">
      <label className="relative block">
        <Search size={13} className="absolute left-2 top-1.5 text-slate-500" />
        <input className="field pl-7" placeholder="Search name or NORAD ID" value={filters.text} onChange={(e) => setFilters({ ...filters, text: e.target.value })} />
      </label>
      {(Object.keys(OPTIONS) as (keyof typeof OPTIONS)[]).map((key) => (
        <label key={key} className="flex items-center justify-between gap-2 text-xs capitalize text-slate-400">
          {key}
          <select className="field !w-36" value={filters[key]} onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}>
            {OPTIONS[key].map((o) => <option key={o}>{o}</option>)}
          </select>
        </label>
      ))}
      <div className="border-t border-slate-800 pt-2 text-xs">
        {([['saa', 'South Atlantic Anomaly'], ['inner', 'Inner Van Allen belt'], ['outer', 'Outer Van Allen belt']] as const).map(([k, label]) => (
          <label key={k} className="flex items-center gap-2 py-0.5">
            <input type="checkbox" checked={overlays[k]} onChange={(e) => setOverlays({ ...overlays, [k]: e.target.checked })} /> {label}
          </label>
        ))}
      </div>
      <div className="text-[10px] uppercase tracking-widest text-slate-500">{results.length} shown</div>
      <ul className="min-h-0 flex-1 overflow-y-auto text-xs">
        {results.map((s) => (
          <li key={s.sat.id}>
            <button onClick={() => onPick(s.sat.id)} className={`flex w-full items-center gap-2 rounded px-1 py-1 text-left hover:bg-slate-800 ${selectedId === s.sat.id ? 'bg-cyan-900/50' : ''}`}>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: RISK_COLORS[s.risk.level] }} />
              <span className="flex-1 truncate">{s.sat.name}</span>
              <span className="font-mono text-slate-400">{s.risk.total.toFixed(2)}</span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
