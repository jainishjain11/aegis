import { RotateCcw } from 'lucide-react';
import type { KpSample } from '../types';
import { RISK_COLORS } from '../lib/risk';

interface Props { offset: number; setOffset: (h: number) => void; time: Date; kp: number; forecast: KpSample[]; now: number; live: boolean; simKp: number | null; onClearSim: () => void; }

export default function Scrubber({ offset, setOffset, time, kp, forecast, now, live, simKp, onClearSim }: Props) {
  const bars = forecast.filter((s) => s.time + 3 * 3600000 > now - 6 * 3600000 && s.time < now + 72 * 3600000);
  return (
    <footer className="glass absolute bottom-3 left-3 right-3 z-20 px-4 py-2">
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className="font-bold text-cyan-300">Time-Travel Forecast</span>
        <span className="font-mono">{time.toISOString().replace('T', ' ').slice(0, 19)} UTC</span>
        <span className="font-mono">{offset === 0 ? 'NOW' : `${offset > 0 ? '+' : ''}${offset} h`} · Kp {kp.toFixed(2)}</span>
        {!live && <span className="text-amber-300">synthetic fallback forecast</span>}
        {simKp !== null && <button className="btn text-red-300" onClick={onClearSim}>Simulated Kp {simKp} · clear</button>}
        <button className="btn ml-auto" onClick={() => setOffset(0)}><RotateCcw size={12} /> Live</button>
      </div>
      <div className="relative mt-1 h-8">
        {bars.map((s) => {
          const left = Math.max(0, ((s.time - now) / 3600000 + 6) / 78) * 100;
          const right = Math.min(1, ((s.time - now) / 3600000 + 9) / 78) * 100;
          const color = s.kp >= 5 ? RISK_COLORS.Critical : s.kp >= 4 ? RISK_COLORS.High : s.kp >= 3 ? RISK_COLORS.Moderate : RISK_COLORS.Low;
          return <div key={s.time} title={`Kp ${s.kp}`} className="absolute bottom-0 border-r border-slate-950 opacity-70" style={{ left: `${left}%`, width: `${right - left}%`, height: `${Math.max(10, (s.kp / 9) * 100)}%`, background: color }} />;
        })}
      </div>
      <input type="range" min={-6} max={72} step={0.25} value={offset} onChange={(e) => setOffset(Number(e.target.value))} className="w-full accent-cyan-400" aria-label="Forecast time offset in hours" />
      <div className="flex justify-between text-[10px] text-slate-500"><span>-6h</span><span>+72h</span></div>
    </footer>
  );
}
