import { Bot, CloudSun, Globe2, Table2 } from 'lucide-react';
import { navigate, type Route } from '../lib/router';

interface Props { active: number; kp: number; kpLabel: string; highRisk: number; conjunctions: number; source: string; }

const LINKS: { route: Route; title: string; text: string; Icon: typeof Bot }[] = [
  { route: '/weather', title: 'Space Weather', text: 'Kp, solar wind, storm scale and the 72-hour outlook.', Icon: CloudSun },
  { route: '/analytics', title: 'Risk Analytics', text: 'Sortable risk table, close approaches and CSV export.', Icon: Table2 },
  { route: '/copilot', title: 'AI Copilot', text: 'Ask about the live picture and read the methodology.', Icon: Bot },
];

export default function Overview({ active, kp, kpLabel, highRisk, conjunctions, source }: Props) {
  const cards = [
    ['Active satellites', active, `TLE: ${source}`],
    ['Kp index', kp.toFixed(2), kpLabel],
    ['High-risk assets', highRisk, 'High + Critical'],
    ['Active conjunctions', conjunctions, 'pairs within 50 km'],
  ];
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 text-center">
      <p className="text-xs uppercase tracking-[0.4em] text-cyan-400">Mission Control</p>
      <h1 className="mt-3 bg-gradient-to-r from-white via-cyan-200 to-indigo-300 bg-clip-text text-5xl font-black tracking-tight text-transparent sm:text-7xl">AEGIS-Orbital</h1>
      <p className="mx-auto mt-4 max-w-xl text-slate-300">See which satellites are exposed to radiation and space weather, now and over the next 72 hours.</p>
      <button onClick={() => navigate('/tracker')} className="mt-8 inline-flex items-center gap-2 rounded-full bg-cyan-400 px-6 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-cyan-500/30 transition hover:bg-cyan-300">
        <Globe2 size={18} /> Launch Live 3D Globe
      </button>
      <div className="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([label, value, sub]) => (
          <div key={label} className="glass p-4">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">{label}</div>
            <div className="mt-1 font-mono text-3xl font-bold text-cyan-300">{value}</div>
            <div className="mt-1 truncate text-[10px] text-slate-500">{sub}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-3 text-left md:grid-cols-3">
        {LINKS.map(({ route, title, text, Icon }) => (
          <a key={route} href={`#${route}`} className="glass block p-5 transition hover:-translate-y-0.5 hover:!border-cyan-300/60">
            <Icon size={20} className="text-cyan-300" />
            <h2 className="mt-2 font-semibold">{title}</h2>
            <p className="mt-1 text-xs text-slate-400">{text}</p>
          </a>
        ))}
      </div>
    </div>
  );
}
