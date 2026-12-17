import { X, ZoomIn } from 'lucide-react';
import type { Conjunction } from '../types';

export default function ConjunctionPanel({ items, onZoom, onClose }: { items: Conjunction[]; onZoom: (c: Conjunction) => void; onClose: () => void }) {
  return (
    <section className="glass absolute bottom-32 left-72 z-10 max-h-56 w-80 overflow-y-auto p-3 text-xs">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-bold text-amber-300">Conjunction Alerts (&lt; 50 km)</h2>
        <button className="btn" onClick={onClose} aria-label="Close alerts"><X size={12} /></button>
      </div>
      {!items.length && <p className="text-slate-400">No close pairs at this timestamp.</p>}
      {items.slice(0, 50).map((c) => (
        <button key={`${c.a.sat.id}-${c.b.sat.id}`} onClick={() => onZoom(c)} className="mb-1 flex w-full items-center gap-2 rounded border border-white/10 bg-white/5 p-1 text-left hover:border-amber-400">
          <ZoomIn size={12} />
          <span className="flex-1">
            {c.a.sat.name} ↔ {c.b.sat.name}
            <span className="block font-mono text-slate-400">{c.distance.toFixed(1)} km · {c.relSpeed.toFixed(2)} km/s{c.coOrbiting ? ' · co-orbiting/docked' : ''}</span>
          </span>
        </button>
      ))}
      <p className="mt-2 text-[10px] text-slate-500">TLE-based screening only; position errors can be several km.</p>
    </section>
  );
}
