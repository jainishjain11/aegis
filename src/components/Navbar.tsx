import { Bot, CloudSun, Globe2, Home, Shield, Table2 } from 'lucide-react';
import type { Route } from '../lib/router';

const TABS = [
  { route: '/', label: 'Overview', Icon: Home },
  { route: '/tracker', label: '3D Tracker', Icon: Globe2 },
  { route: '/weather', label: 'Space Weather', Icon: CloudSun },
  { route: '/analytics', label: 'Analytics', Icon: Table2 },
  { route: '/copilot', label: 'AI Copilot', Icon: Bot },
] as const;

export default function Navbar({ route, kp, kpLabel }: { route: Route; kp: number; kpLabel: string }) {
  const tone = kp >= 5 ? 'border-red-400/40 text-red-300' : kp >= 3 ? 'border-amber-400/40 text-amber-300' : 'border-emerald-400/40 text-emerald-300';
  return (
    <nav className="fixed inset-x-0 top-0 z-50 flex h-14 items-center gap-3 border-b border-cyan-400/20 bg-slate-950/65 px-4 backdrop-blur-xl">
      <a href="#/" className="flex shrink-0 items-center gap-2 text-sm font-bold tracking-widest">
        <Shield size={18} className="text-cyan-400" />
        <span>AEGIS<span className="text-cyan-400">-Orbital</span></span>
      </a>
      <div className="flex min-w-0 flex-1 justify-center gap-1 overflow-x-auto">
        {TABS.map(({ route: r, label, Icon }) => (
          <a key={r} href={`#${r}`} aria-current={route === r ? 'page' : undefined} aria-label={label}
            className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs transition ${route === r ? 'bg-cyan-400/15 text-cyan-300' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'}`}>
            <Icon size={14} /> <span className="hidden md:inline">{label}</span>
          </a>
        ))}
      </div>
      <span className={`shrink-0 rounded-full border bg-white/5 px-3 py-1 font-mono text-xs ${tone}`}>Kp {kp.toFixed(2)} · {kpLabel}</span>
    </nav>
  );
}
