import { Activity, AlertTriangle, Bot, Download, Pause, Play, Radio, Satellite, Wind } from 'lucide-react';
import type { ReactNode } from 'react';

interface Props {
  kp: number; kpLabel: string; wind: number; windLive: boolean; bz: number | null;
  active: number; highRisk: number; conjunctions: number; source: string;
  onCopilot: () => void; onConjunctions: () => void;
  spin: boolean; onSpin: () => void; onExport: () => void;
}

function Stat({ icon, label, value, tone = 'text-cyan-300', onClick }: { icon: ReactNode; label: string; value: ReactNode; tone?: string; onClick?: () => void }) {
  return (
    <button onClick={onClick} disabled={!onClick} className="flex shrink-0 items-center gap-2 border-l border-white/10 px-3 text-left enabled:hover:bg-white/5">
      <span className={tone}>{icon}</span>
      <span>
        <span className="block text-[10px] uppercase tracking-widest text-slate-400">{label}</span>
        <span className={`font-mono text-sm font-semibold ${tone}`}>{value}</span>
      </span>
    </button>
  );
}

export default function TopBar(p: Props) {
  return (
    <header className="glass absolute left-3 right-3 top-3 z-20 flex items-center overflow-x-auto whitespace-nowrap py-2">
      <Stat icon={<Activity size={16} />} label={`Kp (${p.kpLabel})`} value={p.kp.toFixed(2)} tone={p.kp >= 5 ? 'text-red-400' : p.kp >= 3 ? 'text-amber-300' : 'text-emerald-300'} />
      <Stat icon={<Wind size={16} />} label={`Solar wind${p.windLive ? '' : ' (fallback)'}`} value={`${Math.round(p.wind)} km/s${p.bz === null ? '' : ` · Bz ${p.bz.toFixed(1)}`}`} />
      <Stat icon={<Satellite size={16} />} label="Active satellites" value={p.active} />
      <Stat icon={<Radio size={16} />} label="High risk" value={p.highRisk} tone={p.highRisk ? 'text-orange-400' : 'text-emerald-300'} />
      <Stat icon={<AlertTriangle size={16} />} label="Conjunctions" value={p.conjunctions} tone={p.conjunctions ? 'text-amber-300' : 'text-emerald-300'} onClick={p.onConjunctions} />
      <span className="ml-auto px-2 text-[10px] uppercase text-slate-400">TLE: {p.source}</span>
      <button className="btn mr-2 shrink-0" onClick={p.onSpin} aria-pressed={p.spin}>{p.spin ? <Pause size={14} /> : <Play size={14} />} {p.spin ? 'Pause' : 'Rotate'}</button>
      <button className="btn mr-2 shrink-0" onClick={p.onExport}><Download size={14} /> Export CSV</button>
      <button className="btn mr-3 shrink-0" onClick={p.onCopilot}><Bot size={14} /> AI Copilot</button>
    </header>
  );
}
